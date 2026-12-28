/* ============================================================
   資料層：有設定 Firebase 就同步到 Firestore，沒有就存在 localStorage。
   每個行程是 Firestore 裡獨立的一份文件：trips/<行程代號>。網址 ?trip=<代號> 開啟。
   對外介面：
     Cloud.tripId                      目前網址指定的行程代號（沒有就是 null，代表在行程列表）
     Cloud.start({onData,onMissing,onStatus})   載入並監聽目前行程
     Cloud.saveTrip(trip) / setCheck(id,bool)   存目前行程 / 勾選
     Cloud.watchList(cb, onStatus)     監聽所有行程，cb(陣列)
     Cloud.createTrip(trip) -> Promise<代號>
     Cloud.removeTrip(id) -> Promise      移到垃圾桶（可還原）
     Cloud.restoreTrip(id) / Cloud.purgeTrip(id)   從垃圾桶還原 / 永久刪除
   ============================================================ */
(function () {
  'use strict';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const cfg = window.FIREBASE_CONFIG || {};
  const COL = (window.FIREBASE_DOC && window.FIREBASE_DOC.collection) || 'trips';
  const configured = !!(cfg.apiKey && cfg.projectId && cfg.appId);
  const LS_INDEX = 'kyoto-trip-index-v1';
  const LS_TRASH = 'kyoto-trip-trash-v1';   // 本機模式的垃圾桶：{ 代號: 刪除時間 }

  const mem = {};
  const lsGet = (k) => { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch (e) { return mem[k] ?? null; } };
  const lsSet = (k, v) => { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } };
  const lsDel = (k) => { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { /* 忽略 */ } };
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };

  // 舊版（單一行程）的本機資料沿用在代號 kyoto 底下
  const kTrip = (id) => id === 'kyoto' ? 'kyoto-trip-data-v2' : 'kyoto-trip-data-v2:' + id;
  const kCheck = (id) => id === 'kyoto' ? 'kyoto-trip-checks-v1' : 'kyoto-trip-checks-v1:' + id;

  const q = new URLSearchParams(location.search).get('trip');
  const tripId = q && /^[A-Za-z0-9_-]{1,40}$/.test(q) ? q : null;
  const newId = () => 't' + Math.random().toString(36).slice(2, 10);

  let handlers = { onData() {}, onMissing() {}, onStatus() {} };
  let checks = {};
  let fs = null, db = null, ref = null, initP = null;

  function fail(err) {
    const denied = err && (err.code === 'permission-denied');
    handlers.onStatus('error', denied ? '沒有寫入權限（檢查 Firestore 規則）' : '雲端寫入失敗，稍後會再試');
  }

  // 連上 Firestore（只做一次）；沒設定或失敗回傳 null
  function ensure() {
    if (!configured) return Promise.resolve(null);
    if (!initP) {
      initP = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]).then(([a, f]) => {
        db = f.getFirestore(a.initializeApp(cfg)); fs = f; return f;
      }).catch(() => null);
    }
    return initP;
  }

  /* ----- 本機模式的行程索引 ----- */
  function localIds() {
    const ids = parse(lsGet(LS_INDEX), null);
    const list = Array.isArray(ids) ? ids.slice() : [];
    if (!list.includes('kyoto') && lsGet(kTrip('kyoto')) && !trashMap().kyoto) list.unshift('kyoto'); // 舊版留下的資料
    return list;
  }
  const saveIds = (list) => lsSet(LS_INDEX, JSON.stringify(list));
  const trashMap = () => parse(lsGet(LS_TRASH), {}) || {};
  const saveTrash = (m) => lsSet(LS_TRASH, JSON.stringify(m));
  let relist = null;   // 本機模式：資料變動後重畫列表

  const summary = (id, trip, updatedAt, checks, deletedAt) => ({
    deletedAt: deletedAt || 0, raw: trip, checks: checks || {}, id, title: trip.title || '(未命名)', sub: trip.sub || '', cities: trip.cities || [],
    start: (trip.days && trip.days[0] && trip.days[0].date) || trip.start || '',
    end: (trip.days && trip.days.length && trip.days[trip.days.length - 1].date) || trip.end || '',
    nDays: (trip.days || []).length, art: (trip.days && trip.days[0] && trip.days[0].art) || 'pagoda',
    nStops: (trip.days || []).reduce((n, d) => n + (d.stops || []).filter((s) => s.type !== 'move' && s.type !== 'meal').length, 0),
    updatedAt: updatedAt || 0
  });

  const Cloud = {
    mode: 'local',   // 'local' | 'cloud'
    tripId,
    configured,

    async start(h) {
      handlers = h;
      checks = parse(lsGet(kCheck(tripId)), {}) || {};
      if (!configured && trashMap()[tripId]) { handlers.onStatus('local', '本機模式'); handlers.onMissing(true); return; }
      const cached = parse(lsGet(kTrip(tripId)), null);
      if (!configured) {
        handlers.onStatus('local', '本機模式');
        if (cached) handlers.onData({ trip: cached, checks: Object.assign({}, checks) }); else handlers.onMissing();
        return;
      }
      if (cached) handlers.onData({ trip: cached, checks: Object.assign({}, checks) });
      handlers.onStatus('connecting', '連線中…');
      const f = await ensure();
      if (!f) { Cloud.mode = 'local'; handlers.onStatus('error', '雲端連不上，目前用本機模式'); if (!cached) handlers.onMissing(); return; }
      ref = f.doc(db, COL, tripId);
      Cloud.mode = 'cloud';
      f.onSnapshot(ref, (snap) => {
        if (!snap.exists()) {
          if (snap.metadata.fromCache) return;   // 還沒問到伺服器，先用快取的
          lsDel(kTrip(tripId)); lsDel(kCheck(tripId));
          handlers.onMissing();
          return;
        }
        const data = snap.data() || {};
        if (data.deletedAt) { handlers.onMissing(true); return; }
        const trip = parse(data.trip, null);
        checks = {};
        Object.keys(data.checks || {}).forEach((k) => { if (data.checks[k]) checks[k] = true; });
        if (trip) lsSet(kTrip(tripId), JSON.stringify(trip));
        lsSet(kCheck(tripId), JSON.stringify(checks));
        handlers.onData({ trip, checks: Object.assign({}, checks) });
        handlers.onStatus('cloud', snap.metadata.hasPendingWrites ? '同步中…' : '雲端同步中');
      }, (err) => fail(err));
    },

    saveTrip(trip) {
      lsSet(kTrip(tripId), JSON.stringify(trip));
      if (ref) fs.setDoc(ref, { trip: JSON.stringify(trip), updatedAt: Date.now() }, { merge: true }).catch(fail);
    },

    setCheck(id, on) {
      if (on) checks[id] = true; else delete checks[id];
      lsSet(kCheck(tripId), JSON.stringify(checks));
      if (ref) fs.setDoc(ref, { checks: { [id]: !!on } }, { merge: true }).catch(fail);
    },

    /* ----- 行程列表 ----- */
    async watchList(cb, onStatus) {
      onStatus = onStatus || function () {};
      const local = () => {
        const tm = trashMap();
        const ids = localIds().concat(Object.keys(tm));
        cb(ids.map((id) => { const t = parse(lsGet(kTrip(id)), null); return t ? summary(id, t, 0, parse(lsGet(kCheck(id)), {}), tm[id] || 0) : null; }).filter(Boolean));
      };
      if (!configured) { onStatus('local', '本機模式'); relist = local; local(); return; }
      onStatus('connecting', '連線中…');
      const f = await ensure();
      if (!f) { onStatus('error', '雲端連不上，目前用本機模式'); local(); return; }
      Cloud.mode = 'cloud';
      f.onSnapshot(f.collection(db, COL), (snap) => {
        const out = [];
        snap.forEach((d) => { const t = parse((d.data() || {}).trip, null); if (t) out.push(summary(d.id, t, (d.data() || {}).updatedAt, (d.data() || {}).checks, (d.data() || {}).deletedAt)); });
        cb(out);
        onStatus('cloud', '雲端同步中');
      }, (err) => { onStatus('error', err && err.code === 'permission-denied' ? '沒有讀取權限（檢查 Firestore 規則）' : '雲端讀取失敗'); });
    },

    async createTrip(trip, chk) {
      const id = newId();
      chk = chk || {};
      if (!configured) {
        lsSet(kTrip(id), JSON.stringify(trip)); lsSet(kCheck(id), JSON.stringify(chk));
        const ids = localIds(); ids.push(id); saveIds(ids);
        return id;
      }
      const f = await ensure();
      if (!f) throw new Error('雲端連不上');
      const write = f.setDoc(f.doc(db, COL, id), { trip: JSON.stringify(trip), checks: chk, updatedAt: Date.now() });
      await Promise.race([write, new Promise((_, rej) => setTimeout(() => rej(new Error('逾時')), 10000))]);
      return id;
    },

    // 刪除 = 移到垃圾桶（資料還在，只是標記時間）
    async removeTrip(id) {
      if (!configured) { const m = trashMap(); m[id] = Date.now(); saveTrash(m); saveIds(localIds().filter((x) => x !== id)); if (relist) relist(); return; }
      const f = await ensure();
      if (!f) throw new Error('雲端連不上');
      await f.setDoc(f.doc(db, COL, id), { deletedAt: Date.now() }, { merge: true });
    },

    async restoreTrip(id) {
      if (!configured) {
        const m = trashMap(); delete m[id]; saveTrash(m);
        const ids = localIds(); if (!ids.includes(id)) { ids.push(id); saveIds(ids); }
        if (relist) relist(); return;
      }
      const f = await ensure();
      if (!f) throw new Error('雲端連不上');
      await f.setDoc(f.doc(db, COL, id), { deletedAt: 0 }, { merge: true });
    },

    // 永久刪除（垃圾桶裡再按一次才會真的刪）
    async purgeTrip(id) {
      if (!configured) {
        lsDel(kTrip(id)); lsDel(kCheck(id));
        const m = trashMap(); delete m[id]; saveTrash(m);
        saveIds(localIds().filter((x) => x !== id));
        if (relist) relist(); return;
      }
      const f = await ensure();
      if (!f) throw new Error('雲端連不上');
      await f.deleteDoc(f.doc(db, COL, id));
      lsDel(kTrip(id)); lsDel(kCheck(id));
    }
  };

  window.Cloud = Cloud;
})();
