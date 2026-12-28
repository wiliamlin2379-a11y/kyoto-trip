/* ============================================================
   資料層：有設定 Firebase 就同步到 Firestore，沒有就存在 localStorage。
   對外介面：Cloud.start({onData, onStatus}) / saveTrip(trip) / setCheck(id, bool) / mode
   onData({trip, checks}) 在載入與每次雲端變動時呼叫。
   ============================================================ */
(function () {
  'use strict';
  const LS_TRIP = 'kyoto-trip-data-v2';
  const LS_CHECK = 'kyoto-trip-checks-v1';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const cfg = window.FIREBASE_CONFIG || {};
  const configured = !!(cfg.apiKey && cfg.projectId && cfg.appId);

  const mem = {};
  const lsGet = (k) => { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch (e) { return mem[k] ?? null; } };
  const lsSet = (k, v) => { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } };
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };

  let checks = parse(lsGet(LS_CHECK), {}) || {};
  let handlers = { onData() {}, onStatus() {} };
  let fs = null, ref = null;

  const Cloud = {
    mode: 'local',   // 'local' | 'cloud'

    async start(h) {
      handlers = h;
      // 先用本機資料立刻畫出畫面
      const t = parse(lsGet(LS_TRIP), null);
      handlers.onData({ trip: t, checks: Object.assign({}, checks) });
      if (!configured) { handlers.onStatus('local', '本機模式'); return; }
      handlers.onStatus('connecting', '連線中…');
      try {
        const [appMod, fsMod] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]);
        const app = appMod.initializeApp(cfg);
        const db = fsMod.getFirestore(app);
        const d = window.FIREBASE_DOC || { collection: 'trips', id: 'kyoto' };
        fs = fsMod; ref = fsMod.doc(db, d.collection, d.id);
        Cloud.mode = 'cloud';
        fsMod.onSnapshot(ref, (snap) => {
          if (!snap.exists()) {
            // 第一次使用：把目前（預設或本機）的行程寫進雲端
            const base = parse(lsGet(LS_TRIP), null) || window.DEFAULT_TRIP;
            fsMod.setDoc(ref, { trip: JSON.stringify(base), checks: {}, updatedAt: Date.now() }).catch(fail);
            return;
          }
          const data = snap.data() || {};
          const trip = parse(data.trip, null);
          checks = {};
          Object.keys(data.checks || {}).forEach((k) => { if (data.checks[k]) checks[k] = true; });
          if (trip) lsSet(LS_TRIP, JSON.stringify(trip));
          lsSet(LS_CHECK, JSON.stringify(checks));
          handlers.onData({ trip, checks: Object.assign({}, checks) });
          handlers.onStatus('cloud', snap.metadata.hasPendingWrites ? '同步中…' : '雲端同步中');
        }, fail);
      } catch (e) {
        Cloud.mode = 'local';
        handlers.onStatus('error', '雲端連不上，目前用本機模式');
      }
    },

    saveTrip(trip) {
      lsSet(LS_TRIP, JSON.stringify(trip));
      if (ref) fs.setDoc(ref, { trip: JSON.stringify(trip), updatedAt: Date.now() }, { merge: true }).catch(fail);
    },

    resetTrip() {
      try { localStorage.removeItem(LS_TRIP); } catch (e) { /* 忽略 */ }
      delete mem[LS_TRIP];
    },

    setCheck(id, on) {
      if (on) checks[id] = true; else delete checks[id];
      lsSet(LS_CHECK, JSON.stringify(checks));
      if (ref) fs.setDoc(ref, { checks: { [id]: !!on } }, { merge: true }).catch(fail);
    }
  };

  function fail(err) {
    const denied = err && (err.code === 'permission-denied');
    handlers.onStatus('error', denied ? '沒有寫入權限（檢查 Firestore 規則）' : '雲端寫入失敗，稍後會再試');
  }

  window.Cloud = Cloud;
})();
