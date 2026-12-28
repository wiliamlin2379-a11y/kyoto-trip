/* ============================================================
   行程列表（網址沒有 ?trip= 時顯示）：看所有行程、新增、刪除
   ============================================================ */
(function () {
  'use strict';
  if (!window.__libMode) return;
  const { esc, $, $$ } = window.App;
  const E = window.Editor;
  const ART = ['pagoda', 'torii', 'ume', 'train', 'kinkaku', 'plane'];
  const COLORS = ['coral', 'yellow', 'aqua', 'green'];
  const md = (iso) => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };
  let items = null;

  document.title = '旅遊行程';

  /* ---------- 建立新行程的資料 ---------- */
  function addDays(iso, n) { return new Date(new Date(iso + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10); }
  function blankTrip(v) {
    const n = Math.min(Math.max(1, Math.round(+v.days) || 1), 30);
    const days = [];
    for (let i = 0; i < n; i++) days.push({ n: i + 1, date: addDays(v.start, i), title: '第 ' + (i + 1) + ' 天', art: ART[i % ART.length], color: COLORS[i % COLORS.length], fare: [0, 0], fareNote: '', stops: [] });
    return {
      title: v.title, sub: v.sub, cities: v.cities.split(/[、,，\s]+/).filter(Boolean), tz: v.tz,
      start: days[0].date, end: days[n - 1].date,
      flights: [
        { dir: '去程', date: '', no: '', from: { time: '', place: '', code: '' }, to: { time: '', place: '', code: '' }, dur: '', note: '' },
        { dir: '回程', date: '', no: '', from: { time: '', place: '', code: '' }, to: { time: '', place: '', code: '' }, dur: '', note: '' }
      ],
      strategy: { headline: '', points: [], mustBook: [] },
      days, prep: [], todos: [], stays: [], bags: []
    };
  }

  async function createAndGo(trip, btn, checks) {
    if (btn) btn.disabled = true;
    try {
      const id = await Cloud.createTrip(trip, checks);
      location.href = '?trip=' + encodeURIComponent(id);
    } catch (e) {
      if (btn) btn.disabled = false;
      alert('建立失敗：' + (e && e.message ? e.message : '雲端連不上') + '。請檢查網路或 Firestore 規則後再試。');
    }
  }

  function newForm() {
    const today = new Date().toISOString().slice(0, 10);
    E.form({
      title: '新增行程',
      values: { title: '', sub: '', cities: '', start: today, days: 3, tz: '+08:00' },
      fields: [
        { k: 'title', label: '行程名稱', t: 'text', req: 1, max: 30 },
        { k: 'sub', label: '副標題', t: 'text', max: 60 },
        { k: 'cities', label: '城市', t: 'text', hint: '用頓號或逗號分開，例如 京都、大阪' },
        { k: 'start', label: '出發日期', t: 'date', req: 1 },
        { k: 'days', label: '天數', t: 'num', hint: '1～30 天，之後還能在行程裡增減' },
        { k: 'tz', label: '目的地時區（倒數用）', t: 'select', opts: E.TZ }
      ],
      save(v) { createAndGo(blankTrip(v), null); }
    });
  }

  /* ---------- 畫面 ---------- */
  function card(t) {
    const range = t.start ? (t.start === t.end ? md(t.start) : `${md(t.start)}–${md(t.end)}`) : '';
    return `<article class="card trip-card">
      <a class="trip-link" href="?trip=${encodeURIComponent(t.id)}" aria-label="打開行程 ${esc(t.title)}">
        <div class="trip-art">${dayArt(t.art)}</div>
        <div class="trip-body">
          <div class="tags">${range ? `<span class="tag t-yellow">${range}</span>` : ''}<span class="tag">${t.nDays} 天</span><span class="tag">${t.nStops} 個景點</span></div>
          <h2>${esc(t.title)}</h2>
          ${t.sub ? `<p class="muted">${esc(t.sub)}</p>` : ''}
          ${t.cities.length ? `<p class="trip-cities">${t.cities.map(esc).join('・')}</p>` : ''}
        </div>
      </a>
      <div class="card-tools"><button type="button" class="pill" data-lib-bk="${esc(t.id)}">⬇ 備份</button></div>
      <div class="ed-row ed"><button type="button" class="pill ed danger" data-lib-del="${esc(t.id)}">刪除這個行程</button></div>
    </article>`;
  }

  const fmt = (ms) => { const d = new Date(ms + 8 * 3600000); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

  function render() {
    const root = $('#view-lib');
    if (!items) { root.innerHTML = '<p class="muted">載入中…</p>'; return; }
    const trash = items.filter((x) => x.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);
    const live = items.filter((x) => !x.deletedAt);
    const sorted = live.slice().sort((a, b) => (a.start || '9999') < (b.start || '9999') ? 1 : -1);
    root.innerHTML = `
      <div class="page-h"><h1>旅遊行程</h1><span class="sub">每個行程都是獨立的一份，點進去看或編輯</span></div>
      <div class="lib-actions"><button type="button" class="btn-main" id="lib-new">＋ 新增行程</button> <button type="button" class="btn-sub" id="lib-import">⬆ 匯入</button></div>
      ${sorted.length ? `<div class="trip-grid">${sorted.map(card).join('')}</div>` : `<div class="card msg"><h2>還沒有任何行程</h2><p class="muted">按「新增行程」開始規劃，或先複製一份京都範例來看看。</p></div>`}
      ${trash.length ? `<section class="trash" aria-labelledby="h-trash"><h2 class="sec-h" id="h-trash">🗑 垃圾桶（${trash.length}）</h2>
        <p class="muted trash-tip">刪掉的行程先放在這裡，按「還原」就會回到列表。按「永久刪除」才會真的消失。</p>
        <ul class="trash-list">${trash.map((t) => `<li class="card trash-item"><div><b>${esc(t.title)}</b><small>${t.nDays} 天 · 刪除於 ${fmt(t.deletedAt)}</small></div>
          <div class="trash-btns"><button type="button" class="pill" data-lib-restore="${esc(t.id)}">↩ 還原</button><button type="button" class="pill danger" data-lib-purge="${esc(t.id)}">永久刪除</button></div></li>`).join('')}</ul></section>` : ''}
      <p class="foot"><button type="button" class="linkish" id="lib-sample">＋ 複製一份「京都晚秋追楓」範例行程</button></p>`;
  }

  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name.replace(/[^\p{L}\p{N} _-]/gu, '') + '-備份.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- 匯入：備份檔或行程文字 ---------- */
  function importModal() {
    const ov = document.createElement('div'); ov.className = 'modal';
    ov.innerHTML = `<div class="modal-card imp-card" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">匯入行程</h2>
      <form novalidate>
        <div class="fld"><label for="imp-file">選擇檔案</label><input id="imp-file" type="file" accept=".json,.txt,text/plain,application/json"><small class="fh">備份檔（.json）或行程筆記（.txt）都可以</small></div>
        <div class="fld"><label for="imp-text">或直接貼上行程文字</label><textarea id="imp-text" rows="9" placeholder="過年快樂大阪行&#10;&#10;🌼待辦事項：&#10;⭕️旅遊險&#10;&#10;🌼行程：&#10;2/05（五）除夕&#10;預計 7:00 出發&#10;🍱午餐：美食街"></textarea>
          <small class="fh imp-tip">第一行是行程名稱；「2/05（五）」這種日期列會分成每一天；🍱 🥐 開頭是用餐；空行隔開的段落是景點；⭕️ ✅️ 開頭是待辦。認不出的內容會放進說明，匯入後再整理。</small></div>
        <div class="fld"><label for="imp-tz">目的地時區（倒數用）</label><select id="imp-tz">${E.TZ.map(([a, b]) => `<option value="${a}">${esc(b)}</option>`).join('')}</select></div>
        <p class="form-err" role="alert" hidden></p>
        <div class="modal-actions"><button type="submit" class="btn-main">匯入</button><button type="button" class="btn-sub" data-cancel>取消</button></div>
      </form></div>`;
    document.body.appendChild(ov); document.body.classList.add('modal-open');
    const f = $('form', ov), err = $('.form-err', ov);
    const close = () => { ov.remove(); document.body.classList.remove('modal-open'); };
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-cancel]')) close(); });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err.hidden = true;
      const file = $('#imp-file', ov).files[0];
      let text = $('#imp-text', ov).value;
      if (file) { try { text = await file.text(); } catch (x) { return fail('讀不到這個檔案'); } }
      if (!text.trim()) return fail('請選擇檔案，或貼上行程文字');
      let trip, checks = {};
      const bk = TripImport.parseBackup(text);
      if (bk) { trip = window.App.norm(bk.trip); checks = bk.checks; }
      else {
        const r = TripImport.parseText(text, { tz: $('#imp-tz', ov).value });
        const st = r.stat;
        if (!st.days && !confirm('沒有認出任何一天（日期列要像「2/06（六）初一」）。\n還是要把這些文字匯入成一個空行程嗎？')) return;
        if (st.days && !confirm(`認出「${r.trip.title}」：${st.days} 天、${st.stops} 個景點／用餐、${st.prep + st.todos} 個待辦、${st.flights} 段航班。\n匯入後可以再修改，要匯入嗎？`)) return;
        trip = window.App.norm(r.trip); checks = r.checks;
      }
      if (JSON.stringify(trip).length > 190000) return fail('內容太大了（超過 19 萬字），請分成幾個行程');
      close();
      createAndGo(trip, null, checks);
    });
    $('#imp-text', ov).focus();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#lib-import')) { importModal(); return; }
    const bk = e.target.closest('[data-lib-bk]');
    if (bk) { const t = items.find((x) => x.id === bk.dataset.libBk); if (t) download(t.title, JSON.stringify({ format: 'trip-backup', v: 1, savedAt: new Date().toISOString(), trip: t.raw, checks: t.checks || {} }, null, 1)); return; }
    if (e.target.closest('#lib-new')) { newForm(); return; }
    const sm = e.target.closest('#lib-sample');
    if (sm) { createAndGo(JSON.parse(JSON.stringify(window.DEFAULT_TRIP)), sm); return; }
    const act = (btn, fn, errMsg) => fn().catch(() => alert(errMsg));
    const del = e.target.closest('[data-lib-del]');
    if (del) {
      const t = items.find((x) => x.id === del.dataset.libDel);
      if (!t || !confirm(`把「${t.title}」移到垃圾桶嗎？\n所有人的列表都會看不到它，但可以在最下面的「垃圾桶」還原。`)) return;
      act(del, () => Cloud.removeTrip(t.id), '刪除失敗，請檢查網路或 Firestore 規則（規則要允許 deletedAt 欄位）。');
      return;
    }
    const rs = e.target.closest('[data-lib-restore]');
    if (rs) { act(rs, () => Cloud.restoreTrip(rs.dataset.libRestore), '還原失敗，請檢查網路或 Firestore 規則。'); return; }
    const pg = e.target.closest('[data-lib-purge]');
    if (pg) {
      const t = items.find((x) => x.id === pg.dataset.libPurge);
      if (!t || !confirm(`永久刪除「${t.title}」？這個行程的所有內容和勾選紀錄會真的消失，無法復原。\n（建議先按列表上的「⬇ 備份」存一份）`)) return;
      act(pg, () => Cloud.purgeTrip(t.id), '永久刪除失敗，請檢查網路或 Firestore 規則。');
    }
  });

  render();
  Cloud.watchList((list) => { items = list; render(); }, (st, msg) => { if (window.Editor) Editor.setStatus(st, msg); });
})();
