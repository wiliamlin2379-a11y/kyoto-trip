/* ============================================================
   編輯模式：新增 / 修改 / 刪除 行程內容
   所有改動都透過 App.commit() 存回雲端（或本機）。
   ============================================================ */
(function () {
  'use strict';
  const A = window.App;
  const { esc, $, $$ } = A;
  const T = () => A.trip;
  const LIB = !!window.__libMode;
  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  const ART = [['pagoda', '五重塔'], ['torii', '鳥居'], ['ume', '梅花'], ['train', '電車'], ['kinkaku', '金閣'], ['plane', '飛機']];
  const COLOR = [['coral', '珊瑚粉'], ['yellow', '山吹黃'], ['aqua', '水藍'], ['green', '抹茶綠']];
  const MODES = [['walk', '步行'], ['bus', '市巴士'], ['subway', '地鐵'], ['train', '電車'], ['jr', 'JR'], ['scenic', '小火車'], ['special', '特快']];
  const CATS = [['sight', '景點'], ['start', '起點'], ['hotel', '住宿'], ['station', '車站']];
  const TZ = [['+09:00', '日本・韓國（UTC+9）'], ['+08:00', '台灣・香港・新加坡・中國（UTC+8）'], ['+07:00', '泰國・越南（UTC+7）'], ['+01:00', '歐洲中部（UTC+1）'], ['+00:00', '英國（UTC+0）'], ['-05:00', '美東（UTC-5）'], ['-08:00', '美西（UTC-8）']];
  const MEALS = [['早餐', '早餐'], ['午餐', '午餐'], ['晚餐', '晚餐'], ['點心', '點心']];

  /* ---------- 彈出表單 ---------- */
  let open = 0;
  let overlay = null, lastFocus = null;

  function fieldHtml(f, v) {
    const id = 'f-' + f.k;
    const val = v === undefined || v === null ? '' : v;
    const lab = `<label for="${id}">${esc(f.label)}${f.req ? ' <b class="req">*</b>' : ''}</label>`;
    const hint = f.hint ? `<small class="fh">${esc(f.hint)}</small>` : '';
    if (f.t === 'area') return `<div class="fld">${lab}<textarea id="${id}" name="${f.k}" rows="${f.rows || 3}">${esc(val)}</textarea>${hint}</div>`;
    if (f.t === 'select') return `<div class="fld">${lab}<select id="${id}" name="${f.k}">${f.opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>${hint}</div>`;
    if (f.t === 'check') return `<div class="fld fld-check"><label><input type="checkbox" id="${id}" name="${f.k}" ${val ? 'checked' : ''}> ${esc(f.label)}</label>${hint}</div>`;
    if (f.t === 'modes') {
      const rows = (Array.isArray(val) && val.length ? val : [['walk', '']]).map(modeRow).join('');
      return `<div class="fld" data-modes>${lab.replace('<label for', '<span class="lab-like" data-for')}<div class="mode-rows">${rows}</div><button type="button" class="pill" data-add-mode>＋ 加一個標籤</button>${hint}</div>`;
    }
    const type = f.t === 'date' ? 'date' : f.t === 'num' ? 'number' : 'text';
    return `<div class="fld">${lab}<input id="${id}" name="${f.k}" type="${type}" value="${esc(val)}" ${f.t === 'num' ? 'inputmode="numeric" min="0"' : ''} ${f.max ? `maxlength="${f.max}"` : ''}>${hint}</div>`;
  }
  function modeRow(m) {
    return `<div class="mode-row"><select aria-label="交通種類">${MODES.map(([a, b]) => `<option value="${a}" ${a === m[0] ? 'selected' : ''}>${b}</option>`).join('')}</select><input type="text" aria-label="標籤文字" placeholder="例如：阪急京都線特急" value="${esc(m[1])}"><button type="button" class="pill danger" data-del-mode aria-label="移除這個標籤">✕</button></div>`;
  }

  function closeForm() {
    if (!overlay) return;
    overlay.remove(); overlay = null; open = 0;
    document.body.classList.remove('modal-open');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    A.flushPending();
  }

  // 例：form({title, fields:[...], values:{...}, save(vals){...}, del(){...}})
  function form(o) {
    if (overlay) closeForm();
    lastFocus = document.activeElement;
    open = 1;
    overlay = document.createElement('div');
    overlay.className = 'modal';
    overlay.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="m-title">
      <h2 id="m-title">${esc(o.title)}</h2>
      <form novalidate>${o.fields.map((f) => fieldHtml(f, o.values[f.k])).join('')}
        <p class="form-err" role="alert" hidden></p>
        <div class="modal-actions">
          <button type="submit" class="btn-main">儲存</button>
          <button type="button" class="btn-sub" data-cancel>取消</button>
          ${o.del ? '<button type="button" class="btn-sub danger" data-del style="margin-left:auto">刪除</button>' : ''}
        </div></form></div>`;
    document.body.appendChild(overlay);
    document.body.classList.add('modal-open');
    const f = $('form', overlay), err = $('.form-err', overlay);
    const first = $('input:not([type=checkbox]), textarea, select', f);
    if (first) first.focus();

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-cancel]')) return closeForm();
      if (e.target.closest('[data-del]')) { if (confirm(o.delMsg || '確定要刪除嗎？')) { o.del(); closeForm(); } return; }
      const add = e.target.closest('[data-add-mode]');
      if (add) { $('.mode-rows', overlay).insertAdjacentHTML('beforeend', modeRow(['walk', ''])); return; }
      const dm = e.target.closest('[data-del-mode]');
      if (dm) { const rows = $('.mode-rows', overlay); if ($$('.mode-row', rows).length > 1) dm.closest('.mode-row').remove(); }
    });
    overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeForm(); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const vals = {};
      for (const fd of o.fields) {
        if (fd.t === 'modes') {
          vals[fd.k] = $$('.mode-row', f).map((r) => [$('select', r).value, $('input', r).value.trim()]).filter((m) => m[1]);
          if (fd.req && !vals[fd.k].length) return fail(`請至少填一個「${fd.label}」`, null);
          continue;
        }
        const el = f.elements[fd.k];
        let v = fd.t === 'check' ? el.checked : el.value.trim();
        if (fd.req && !v) return fail(`「${fd.label}」不能空白`, el);
        if (fd.t === 'date' && fd.req && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return fail(`「${fd.label}」請選日期`, el);
        if (fd.t === 'num') v = v === '' ? 0 : Math.max(0, Math.round(+v) || 0);
        vals[fd.k] = v;
      }
      o.save(vals);
      closeForm();
    });
    function fail(msg, el) { err.textContent = msg; err.hidden = false; if (el) el.focus(); return false; }
  }

  /* ---------- 各種項目的欄位 ---------- */
  const fPlace = [
    { k: 'name', label: '景點名稱', t: 'text', req: 1, max: 60 },
    { k: 'jp', label: '地圖搜尋字', t: 'text', max: 60, hint: '按「地圖」時用這個搜尋，可填日文店名；空白就用景點名稱' },
    { k: 'cat', label: '種類', t: 'select', opts: CATS },
    { k: 'must', label: '必去（蓋「必去」章）', t: 'check' },
    { k: 'time', label: '時間', t: 'text', max: 20, hint: '例如 16:30，可不填' },
    { k: 'blurb', label: '一句話簡介', t: 'text', max: 120 },
    { k: 'feature', label: '特色', t: 'area' },
    { k: 'caution', label: '注意事項', t: 'area' }
  ];
  const fMove = [
    { k: 'modes', label: '交通方式', t: 'modes', req: 1 },
    { k: 'desc', label: '怎麼搭', t: 'area', req: 1, rows: 4 },
    { k: 'time', label: '出發時間', t: 'text', max: 20, hint: '可不填' },
    { k: 'dur', label: '所需時間', t: 'text', max: 40 },
    { k: 'fare', label: '費用', t: 'text', max: 60, hint: '例如 230 日圓' }
  ];
  const fMeal = [
    { k: 'kind', label: '哪一餐', t: 'select', opts: MEALS },
    { k: 'name', label: '店名或想吃的', t: 'text', req: 1, max: 60 },
    { k: 'jp', label: '地圖搜尋字', t: 'text', max: 60 },
    { k: 'time', label: '時間', t: 'text', max: 20 }
  ];
  const FIELDS = { place: fPlace, move: fMove, meal: fMeal };
  const TYPE_NAME = { place: '景點', move: '交通', meal: '用餐' };

  function pickStop(vals, type) {
    const s = { type };
    Object.keys(vals).forEach((k) => { if (vals[k] !== '' && vals[k] !== false) s[k] = vals[k]; });
    if (type === 'place') { s.cat = vals.cat; if (!s.jp) s.jp = s.name; }
    if (type === 'meal' && !s.jp) s.jp = s.name;
    if (type === 'move') { s.dur = vals.dur || ''; s.fare = vals.fare || ''; }
    return s;
  }

  const dayOpts = () => T().days.map((d) => [d.n, `Day ${d.n}（${d.date.slice(5).replace('-', '/')}）`]);
  const findTodo = (id) => T().todos.find((t) => t.id === id);

  /* ---------- 動作 ---------- */
  const ACT = {
    'trip-edit'() {
      const t = T();
      form({
        title: '修改標題與城市', values: { title: t.title, sub: t.sub, cities: t.cities.join('、'), tz: t.tz },
        fields: [{ k: 'title', label: '行程名稱', t: 'text', req: 1, max: 30 }, { k: 'sub', label: '副標題', t: 'text', max: 60 }, { k: 'cities', label: '城市', t: 'text', hint: '用頓號或逗號分開，例如 京都、大阪' }, { k: 'tz', label: '目的地時區（倒數用）', t: 'select', opts: TZ }],
        save(v) { t.title = v.title; t.sub = v.sub; t.tz = v.tz; t.cities = v.cities.split(/[、,，\s]+/).filter(Boolean); A.commit(); document.title = t.title; }
      });
    },
    'flight-edit'(b) {
      const f = T().flights[+b.dataset.i];
      form({
        title: `修改航班（${f.dir}）`,
        values: { dir: f.dir, date: f.date, no: f.no, ft: f.from.time, fp: f.from.place, fc: f.from.code, tt: f.to.time, tp: f.to.place, tc: f.to.code, dur: f.dur, note: f.note },
        fields: [
          { k: 'dir', label: '去程或回程', t: 'text', req: 1, max: 10 }, { k: 'date', label: '日期', t: 'text', max: 20, hint: '例如 12/17（四）' }, { k: 'no', label: '航班編號', t: 'text', max: 20 },
          { k: 'ft', label: '出發時間', t: 'text', max: 10 }, { k: 'fp', label: '出發地', t: 'text', max: 30 }, { k: 'fc', label: '出發機場代碼', t: 'text', max: 5 },
          { k: 'tt', label: '抵達時間', t: 'text', max: 10 }, { k: 'tp', label: '目的地', t: 'text', max: 30 }, { k: 'tc', label: '抵達機場代碼', t: 'text', max: 5 },
          { k: 'dur', label: '飛行時間', t: 'text', max: 20 }, { k: 'note', label: '備註', t: 'area' }
        ],
        save(v) {
          Object.assign(f, { dir: v.dir, date: v.date, no: v.no, dur: v.dur, note: v.note });
          f.from = { time: v.ft, place: v.fp, code: v.fc }; f.to = { time: v.tt, place: v.tp, code: v.tc };
          A.commit();
        }
      });
    },
    'strategy-edit'() {
      const s = T().strategy;
      form({
        title: '修改交通策略',
        values: { headline: s.headline, points: s.points.join('\n'), must: s.mustBook.map((m) => `${m.day}|${m.text}`).join('\n') },
        fields: [
          { k: 'headline', label: '標題', t: 'text', max: 60 },
          { k: 'points', label: '重點（一行一點）', t: 'area', rows: 6 },
          { k: 'must', label: '要先訂的（一行一項：第幾天|內容）', t: 'area', rows: 3, hint: '例如 4|嵯峨野觀光小火車：搭乘日前 1 個月搶票' }
        ],
        save(v) {
          s.headline = v.headline; s.points = lines(v.points);
          s.mustBook = lines(v.must).map((l) => { const i = l.indexOf('|'); return i > 0 && /^\d+$/.test(l.slice(0, i).trim()) ? { day: +l.slice(0, i), text: l.slice(i + 1).trim() } : { day: 0, text: l }; });
          A.commit();
        }
      });
    },

    /* --- 天 --- */
    'day-add'() {
      const t = T(), last = t.days[t.days.length - 1];
      const next = last ? new Date(new Date(last.date + 'T00:00:00Z').getTime() + 86400000).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
      dayForm('新增一天', { date: next, title: '', art: 'pagoda', color: 'coral', fareNote: '', lo: 0, hi: 0, extra: 0 }, (v) => {
        t.days.push({ n: 0, date: v.date, title: v.title, art: v.art, color: v.color, fare: [v.lo, Math.max(v.lo, v.hi)], fareNote: v.fareNote, extra: v.extra || undefined, stops: [] });
        A.commit(); A.curDay = t.days.length; A.commit();
        location.hash = '#plan-' + t.days.length;
      });
    },
    'day-edit'(b) {
      const d = T().days[+b.dataset.d - 1];
      dayForm(`修改 Day ${d.n}`, { date: d.date, title: d.title, art: d.art, color: d.color, fareNote: d.fareNote || '', lo: d.fare[0], hi: d.fare[1], extra: d.extra || 0 }, (v) => {
        Object.assign(d, { date: v.date, title: v.title, art: v.art, color: v.color, fare: [v.lo, Math.max(v.lo, v.hi)], fareNote: v.fareNote, extra: v.extra || undefined });
        A.commit();
      });
    },
    'day-del'(b) {
      const n = +b.dataset.d, t = T();
      if (!confirm(`確定要刪除 Day ${n}？這一天的景點、交通、用餐和待辦都會一起刪掉。`)) return;
      t.days.splice(n - 1, 1);
      t.todos = t.todos.filter((x) => x.day !== n);
      t.todos.forEach((x) => { if (x.day > n) x.day--; });
      t.strategy.mustBook = t.strategy.mustBook.filter((m) => m.day !== n);
      t.strategy.mustBook.forEach((m) => { if (m.day > n) m.day--; });
      A.curDay = Math.max(1, n - 1);
      A.commit();
      location.hash = '#plan-' + A.curDay;
    },

    /* --- 景點 / 交通 / 用餐 --- */
    'stop-add'(b) {
      const d = T().days[+b.dataset.d - 1], type = b.dataset.type;
      const base = type === 'place' ? { cat: 'sight' } : type === 'meal' ? { kind: '午餐' } : {};
      form({ title: `新增${TYPE_NAME[type]}（Day ${d.n}）`, fields: FIELDS[type], values: base, save(v) { d.stops.push(pickStop(v, type)); A.commit(); } });
    },
    'stop-edit'(b) {
      const d = T().days[+b.dataset.d - 1], i = +b.dataset.i, s = d.stops[i];
      form({ title: `修改${TYPE_NAME[s.type]}`, fields: FIELDS[s.type], values: s, save(v) { d.stops[i] = pickStop(v, s.type); A.commit(); }, del() { d.stops.splice(i, 1); A.commit(); } });
    },
    'stop-del'(b) {
      const d = T().days[+b.dataset.d - 1], i = +b.dataset.i;
      if (confirm('確定要刪除這一項嗎？')) { d.stops.splice(i, 1); A.commit(); }
    },
    'stop-up'(b) { moveStop(b, -1); },
    'stop-down'(b) { moveStop(b, 1); },

    /* --- 清單 --- */
    'prep-add'() {
      form({ title: '新增出發前清單項目', fields: [{ k: 'text', label: '要做的事', t: 'text', req: 1, max: 100 }, { k: 'hint', label: '補充說明', t: 'text', max: 150 }], values: {}, save(v) { T().prep.push({ id: uid('pre'), text: v.text, hint: v.hint }); A.commit(); } });
    },
    'prep-edit'(b) {
      const p = T().prep.find((x) => x.id === b.dataset.id);
      form({ title: '修改項目', fields: [{ k: 'text', label: '要做的事', t: 'text', req: 1, max: 100 }, { k: 'hint', label: '補充說明', t: 'text', max: 150 }], values: p, save(v) { p.text = v.text; p.hint = v.hint; A.commit(); }, del() { delById('prep', p.id); } });
    },
    'prep-del'(b) { if (confirm('確定要刪除這一項嗎？')) delById('prep', b.dataset.id); },
    'todo-add'(b) {
      const d = +b.dataset.d;
      form({ title: '新增旅途待辦', fields: [{ k: 'text', label: '內容', t: 'text', req: 1, max: 120 }, { k: 'day', label: '哪一天', t: 'select', opts: dayOpts() }], values: { day: d }, save(v) { T().todos.push({ id: uid('t'), day: +v.day, text: v.text }); A.commit(); } });
    },
    'todo-edit'(b) {
      const t = findTodo(b.dataset.id);
      form({ title: '修改待辦', fields: [{ k: 'text', label: '內容', t: 'text', req: 1, max: 120 }, { k: 'day', label: '哪一天', t: 'select', opts: dayOpts() }], values: t, save(v) { t.text = v.text; t.day = +v.day; A.commit(); }, del() { delById('todos', t.id); } });
    },
    'todo-del'(b) { if (confirm('確定要刪除這一項嗎？')) delById('todos', b.dataset.id); },

    /* --- 行李 --- */
    'bag-add'(b) {
      const gi = +b.dataset.g, g = T().bags[gi];
      form({ title: `新增行李項目（${g.group}）`, fields: [{ k: 'text', label: '物品', t: 'text', req: 1, max: 100 }], values: {}, save(v) { g.items.push({ id: uid('b'), text: v.text }); A.commit(); } });
    },
    'bag-edit'(b) {
      const it = bagItem(b.dataset.id);
      form({ title: '修改物品', fields: [{ k: 'text', label: '物品', t: 'text', req: 1, max: 100 }], values: it.item, save(v) { it.item.text = v.text; A.commit(); }, del() { it.group.items.splice(it.group.items.indexOf(it.item), 1); A.commit(); } });
    },
    'bag-del'(b) { const it = bagItem(b.dataset.id); if (it && confirm('確定要刪除這一項嗎？')) { it.group.items.splice(it.group.items.indexOf(it.item), 1); A.commit(); } },
    'bag-group-add'() {
      form({ title: '新增行李分類', fields: [{ k: 'group', label: '分類名稱', t: 'text', req: 1, max: 20 }], values: {}, save(v) { T().bags.push({ group: v.group, items: [] }); A.commit(); } });
    },
    'bag-group-edit'(b) {
      const g = T().bags[+b.dataset.g];
      form({ title: '修改分類名稱', fields: [{ k: 'group', label: '分類名稱', t: 'text', req: 1, max: 20 }], values: g, save(v) { g.group = v.group; A.commit(); } });
    },
    'bag-group-del'(b) {
      const gi = +b.dataset.g, g = T().bags[gi];
      if (confirm(`確定要刪除「${g.group}」和裡面的 ${g.items.length} 個物品嗎？`)) { T().bags.splice(gi, 1); A.commit(); }
    },

    /* --- 住宿 --- */
    'stay-add'() { stayForm('新增住宿', { color: 'aqua' }, (v) => { T().stays.push(Object.assign({ id: uid('stay') }, v)); A.commit(); }); },
    'stay-edit'(b) {
      const s = T().stays[+b.dataset.i], i = +b.dataset.i;
      stayForm('修改住宿', Object.assign({}, s, { notes: s.notes.join('\n') }), (v) => { Object.assign(s, v); A.commit(); }, () => { T().stays.splice(i, 1); A.commit(); });
    },
    'stay-del'(b) { if (confirm('確定要刪除這筆住宿嗎？')) { T().stays.splice(+b.dataset.i, 1); A.commit(); } }
  };

  function delById(key, id) { const t = T(); t[key] = t[key].filter((x) => x.id !== id); A.commit(); }
  function bagItem(id) { for (const g of T().bags) { const item = g.items.find((x) => x.id === id); if (item) return { group: g, item }; } return null; }
  function moveStop(b, dir) {
    const d = T().days[+b.dataset.d - 1], i = +b.dataset.i, j = i + dir;
    if (j < 0 || j >= d.stops.length) return;
    [d.stops[i], d.stops[j]] = [d.stops[j], d.stops[i]];
    A.commit();
  }
  function dayForm(title, values, save) {
    form({
      title, values, save,
      fields: [
        { k: 'date', label: '日期', t: 'date', req: 1 }, { k: 'title', label: '當日主題', t: 'text', req: 1, max: 80 },
        { k: 'art', label: '插圖', t: 'select', opts: ART }, { k: 'color', label: '代表色', t: 'select', opts: COLOR },
        { k: 'lo', label: '交通費（最低，日圓）', t: 'num' }, { k: 'hi', label: '交通費（最高，日圓）', t: 'num' },
        { k: 'extra', label: '另加的費用（日圓，例如小火車）', t: 'num' }, { k: 'fareNote', label: '交通費備註', t: 'text', max: 60 }
      ]
    });
  }
  function stayForm(title, values, save, del) {
    form({
      title, values, del, delMsg: '確定要刪除這筆住宿嗎？',
      fields: [
        { k: 'city', label: '城市', t: 'text', req: 1, max: 20 }, { k: 'area', label: '地區', t: 'text', max: 30 }, { k: 'name', label: '飯店名稱', t: 'text', max: 60 },
        { k: 'range', label: '住宿日期', t: 'text', max: 40 }, { k: 'nights', label: '晚數', t: 'text', max: 10 }, { k: 'color', label: '卡片顏色', t: 'select', opts: COLOR },
        { k: 'address', label: '住址', t: 'text', max: 100 }, { k: 'booking', label: '訂房編號', t: 'text', max: 40 },
        { k: 'checkin', label: '入住時間', t: 'text', max: 30 }, { k: 'checkout', label: '退房時間', t: 'text', max: 30 }, { k: 'phone', label: '電話', t: 'text', max: 30 },
        { k: 'notes', label: '備註（一行一點）', t: 'area', rows: 4 }
      ],
      save(v) { v.notes = lines(v.notes); save(v); }
    });
  }

  /* ---------- 底部工具列：編輯開關與同步狀態 ---------- */
  function buildBar() {
    const bar = document.createElement('div');
    bar.className = 'edbar';
    bar.innerHTML = `<span class="sync" id="sync" role="status"></span>
      <button type="button" class="edbar-btn main" id="ed-toggle" aria-pressed="false">${LIB ? '✎ 管理' : '✎ 編輯'}</button>`;
    document.body.appendChild(bar);
    $('#ed-toggle').addEventListener('click', () => setEditing(!document.body.classList.contains('editing')));
  }
  function setEditing(on) {
    document.body.classList.toggle('editing', on);
    const t = $('#ed-toggle');
    t.setAttribute('aria-pressed', on ? 'true' : 'false');
    t.textContent = on ? '✓ 完成' : LIB ? '✎ 管理' : '✎ 編輯';
    try { sessionStorage.setItem('kyoto-editing', on ? '1' : ''); } catch (e) { /* 忽略 */ }
  }
  const STATUS_CLS = { local: 'is-local', cloud: 'is-cloud', connecting: 'is-wait', error: 'is-err' };
  function setStatus(st, msg) {
    const el = $('#sync'); if (!el) return;
    el.className = 'sync ' + (STATUS_CLS[st] || '');
    el.textContent = (st === 'cloud' ? '☁ ' : st === 'error' ? '⚠ ' : '') + (msg || '');
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ed]');
    if (!b || b.classList.contains('off')) return;
    const fn = ACT[b.dataset.ed];
    if (fn) { e.preventDefault(); fn(b); }
  });

  buildBar();
  if (window.__cloudStatus) setStatus(...window.__cloudStatus);
  try { if (sessionStorage.getItem('kyoto-editing')) setEditing(true); } catch (e) { /* 忽略 */ }

  window.Editor = { busy: () => !!open, setStatus, form, TZ, ART, COLOR, uid };
})();
