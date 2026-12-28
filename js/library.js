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

  async function createAndGo(trip, btn) {
    if (btn) btn.disabled = true;
    try {
      const id = await Cloud.createTrip(trip);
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
      <div class="ed-row ed"><button type="button" class="pill ed danger" data-lib-del="${esc(t.id)}">刪除這個行程</button></div>
    </article>`;
  }

  function render() {
    const root = $('#view-lib');
    if (!items) { root.innerHTML = '<p class="muted">載入中…</p>'; return; }
    const sorted = items.slice().sort((a, b) => (a.start || '9999') < (b.start || '9999') ? 1 : -1);
    root.innerHTML = `
      <div class="page-h"><h1>旅遊行程</h1><span class="sub">每個行程都是獨立的一份，點進去看或編輯</span></div>
      <div class="lib-actions"><button type="button" class="btn-main" id="lib-new">＋ 新增行程</button></div>
      ${sorted.length ? `<div class="trip-grid">${sorted.map(card).join('')}</div>` : `<div class="card msg"><h2>還沒有任何行程</h2><p class="muted">按「新增行程」開始規劃，或先複製一份京都範例來看看。</p></div>`}
      <p class="foot"><button type="button" class="linkish" id="lib-sample">＋ 複製一份「京都晚秋追楓」範例行程</button></p>`;
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#lib-new')) { newForm(); return; }
    const sm = e.target.closest('#lib-sample');
    if (sm) { createAndGo(JSON.parse(JSON.stringify(window.DEFAULT_TRIP)), sm); return; }
    const del = e.target.closest('[data-lib-del]');
    if (del) {
      const t = items.find((x) => x.id === del.dataset.libDel);
      if (!t || !confirm(`確定要刪除「${t.title}」嗎？這個行程的所有內容和勾選紀錄都會消失，所有人都看不到，而且無法復原。`)) return;
      Cloud.removeTrip(t.id).then(() => {
        if (!Cloud.configured) { items = items.filter((x) => x.id !== t.id); render(); }
      }).catch(() => alert('刪除失敗，請檢查網路或 Firestore 規則。'));
    }
  });

  render();
  Cloud.watchList((list) => { items = list; render(); }, (st, msg) => { if (window.Editor) Editor.setStatus(st, msg); });
})();
