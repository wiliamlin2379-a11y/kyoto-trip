/* ============================================================
   旅遊行程網站 — 頁面邏輯（單一行程）
   分頁：首頁 / 行程 / 清單 / 住宿 / 行李
   ============================================================ */

(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yen = (n) => n.toLocaleString('en-US');
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 儲存（localStorage 失敗時退回記憶體） ---------- */
  const Store = {
    mem: {},
    get(k) { try { const v = localStorage.getItem(k); return v === null ? (this.mem[k] ?? null) : v; } catch (e) { return this.mem[k] ?? null; } },
    set(k, v) { this.mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } }
  };
  const KEY_DAY = 'kyoto-trip-day-v1';
  let checks = {};   // 由 Cloud 提供（雲端同步或本機）
  const edBtn = (act, attrs, label, cls) => `<button type="button" class="pill ed ${cls || ''}" data-ed="${act}" ${attrs || ''}>${label}</button>`;

  // 整理資料：補齊缺少的欄位，依日期重新計算星期與起訖日
  const WK = ['日', '一', '二', '三', '四', '五', '六'];
  const wkOf = (iso) => WK[new Date(iso + 'T00:00:00Z').getUTCDay()];
  function normTrip(t) {
    t.cities = t.cities || []; t.flights = t.flights || []; t.days = t.days || [];
    t.prep = t.prep || []; t.todos = t.todos || []; t.stays = t.stays || []; t.bags = t.bags || [];
    t.strategy = t.strategy || { headline: '', points: [], mustBook: [] };
    t.strategy.points = t.strategy.points || []; t.strategy.mustBook = t.strategy.mustBook || [];
    t.tz = t.tz || '+09:00';
    t.days.forEach((d, i) => {
      d.n = i + 1; d.stops = d.stops || []; d.art = d.art || 'pagoda'; d.color = d.color || 'coral';
      d.fare = Array.isArray(d.fare) ? d.fare : [0, 0];
      if (d.date) d.wk = wkOf(d.date);
    });
    if (t.days.length) { t.start = t.days[0].date; t.end = t.days[t.days.length - 1].date; }
    return t;
  }
  TRIP = normTrip(TRIP);

  /* ---------- 日期工具（一律用日本時間） ---------- */
  const tzMin = () => { const m = /^([+-])(\d\d):(\d\d)$/.exec(TRIP.tz || '+09:00'); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 540; };
  const jstDate = () => new Date(Date.now() + tzMin() * 60000).toISOString().slice(0, 10);
  const startAt = () => new Date(TRIP.start + 'T00:00:00' + TRIP.tz);
  const endAt = () => new Date(TRIP.end + 'T23:59:59' + TRIP.tz);
  const md = (iso) => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };
  const MODE = { walk: 't-green', bus: 't-yellow', subway: 't-aqua', train: 't-coral', jr: 't-coral', scenic: 't-coral', special: 't-coral' };
  const MODE_NAME = { walk: '步行', bus: '市巴士', subway: '地鐵', train: '電車', jr: 'JR', scenic: '小火車', special: '特快' };
  const linkify = (h) => h.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  const mapUrl = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

  /* ---------- 首頁 ---------- */
  function flightCard(f, i) {
    const v = (x) => x ? esc(x) : '<span class="tbd">待補</span>';
    return `<article class="card flight">
      <header><span class="tag t-coral">${esc(f.dir)}</span><span>${f.date ? esc(f.date) : '<span class="tbd">日期待補</span>'}</span></header>
      <div class="route">
        <div class="pt"><b class="big">${f.from.time ? esc(f.from.time) : '--:--'}</b><span class="pl">${esc(f.from.place)}${f.from.code ? ' ' + esc(f.from.code) : ''}</span></div>
        <div class="mid">${planeIcon()}${f.dur ? esc(f.dur) : ''}</div>
        <div class="pt"><b class="big">${f.to.time ? esc(f.to.time) : '--:--'}</b><span class="pl">${esc(f.to.place)}${f.to.code ? ' ' + esc(f.to.code) : ''}</span></div>
      </div>
      <p class="note">航班：${v(f.no)}　${f.note ? '· ' + esc(f.note) : ''}</p>
      <div class="ed-row ed">${edBtn('flight-edit', `data-i="${i}"`, '修改航班')}</div>
    </article>`;
  }

  function renderHome() {
    const s = TRIP.strategy;
    const nDays = TRIP.days.length;
    $('#view-home').innerHTML = `
      <div class="home-grid">
        <section class="card hero" aria-label="行程封面">
          ${heroArt()}
          <div class="hero-body">
            <div class="tags">${TRIP.cities.map((c) => `<span class="tag t-coral">${esc(c)}</span>`).join('')}<span class="tag t-green">${nDays} 天</span></div>
            <h1>${esc(TRIP.title)}</h1>
            ${nDays ? `<p class="dates">${TRIP.start.slice(0, 4)}.${md(TRIP.start).replace('/', '.')}（${TRIP.days[0].wk}）– ${md(TRIP.end).replace('/', '.')}（${TRIP.days[nDays - 1].wk}）</p>` : '<p class="dates">還沒有排日期</p>'}
            ${TRIP.sub ? `<p class="dates">${esc(TRIP.sub)}</p>` : ''}
            <p class="cd-lab" id="cd-lab"></p>
            <div id="cd"></div>
            <div class="ed-row ed">${edBtn('trip-edit', '', '修改標題與城市')}</div>
            <p class="bk"><button type="button" class="linkish" id="bk-dl">⬇ 下載這個行程的備份檔</button></p>
          </div>
        </section>

        <section class="full" aria-labelledby="h-flight">
          <h2 class="sec-h" id="h-flight">航班資訊</h2>
          <div class="flights two">${TRIP.flights.map((f, i) => flightCard(f, i)).join('')}</div>
        </section>

        <section class="card strat full${s.headline || s.points.length || s.mustBook.length ? '' : ' only-ed'}" aria-labelledby="h-strat">
          <h3 id="h-strat">交通策略${s.headline ? '：' + esc(s.headline) : ''}</h3>
          <ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
          <div class="book"${s.mustBook.length ? '' : ' hidden'}>
            <p><span class="tag t-coral">要先訂</span></p>
            ${s.mustBook.map((b) => `<p>${TRIP.days[b.day - 1] ? `Day ${b.day}（${md(TRIP.days[b.day - 1].date)}）` : ''}${esc(b.text)}</p>`).join('')}
          </div>
          <div class="ed-row ed">${edBtn('strategy-edit', '', '修改交通策略')}</div>
        </section>

        <section class="full" aria-labelledby="h-ov">
          <h2 class="sec-h" id="h-ov">每日一覽</h2>
          <div class="ov-grid">
            ${TRIP.days.map((d) => `<button class="ov" data-go-day="${d.n}">${dayArt(d.art)}<span><small>Day ${d.n} · ${md(d.date)}（${d.wk}）</small>${esc(d.title)}</span></button>`).join('')}
          </div>
        </section>
      </div>
      <p class="foot">營業時間、點燈期間與票價以現場公告為準。</p>`;
    tickCountdown();
  }

  /* ---------- 倒數 ---------- */
  function tickCountdown() {
    const box = $('#cd'), lab = $('#cd-lab');
    if (!box) return;
    if (!TRIP.days.length) { lab.textContent = ''; box.innerHTML = ''; box.dataset.mode = ''; return; }
    const now = Date.now(), t0 = startAt().getTime(), t1 = endAt().getTime();
    if (now < t0) {
      const diff = Math.floor((t0 - now) / 1000);
      const d = Math.floor(diff / 86400), h = Math.floor(diff % 86400 / 3600), m = Math.floor(diff % 3600 / 60), s = diff % 60;
      lab.textContent = `距離第 1 天（${md(TRIP.start)}）出發`;
      const cells = [[d, '天'], [h, '時'], [m, '分'], [s, '秒']];
      if (box.dataset.mode !== 'count') {
        box.className = 'cd'; box.dataset.mode = 'count';
        box.innerHTML = cells.map((c) => `<div class="cd-box"><b></b><span>${c[1]}</span></div>`).join('');
      }
      $$('.cd-box b', box).forEach((b, i) => { b.textContent = String(cells[i][0]).padStart(2, '0'); });
    } else if (now <= t1) {
      const today = jstDate();
      const day = TRIP.days.find((d) => d.date === today) || TRIP.days[0];
      lab.textContent = '旅程進行中';
      if (box.dataset.mode !== 'live') {
        box.className = ''; box.dataset.mode = 'live';
        box.innerHTML = `<div class="cd-state"><b>今天是第 ${day.n} 天</b><br><span>${esc(day.title)}</span><br><button class="cd-link" data-go-day="${day.n}">看今天的行程</button></div>`;
      }
    } else {
      lab.textContent = '旅程已結束';
      if (box.dataset.mode !== 'done') {
        box.className = ''; box.dataset.mode = 'done';
        box.innerHTML = `<div class="cd-state"><b>${TRIP.days.length} 天的旅程，圓滿結束</b><br><span>行程和清單都還留著，隨時可以翻回來看。</span><br><button class="cd-link" data-go-day="1">重看行程</button></div>`;
      }
    }
  }

  /* ---------- 行程 ---------- */
  let curDay = 1;

  function stopTools(n, i, last) {
    return `<div class="ed-row ed">${edBtn('stop-edit', `data-d="${n}" data-i="${i}"`, '修改')}${edBtn('stop-up', `data-d="${n}" data-i="${i}"`, '↑', i === 0 ? 'off' : '')}${edBtn('stop-down', `data-d="${n}" data-i="${i}"`, '↓', last ? 'off' : '')}${edBtn('stop-del', `data-d="${n}" data-i="${i}"`, '刪除', 'danger')}</div>`;
  }

  function moveRow(m, tools) {
    return `<li class="tl move">
      <div class="tl-time">${m.time ? esc(m.time) : ''}</div>
      <div class="tl-rail"><span class="tl-dot"></span></div>
      <div class="tl-body"><div class="mv">
        <div class="tags">${m.modes.map(([k, label]) => `<span class="tag ${MODE[k] || 't-plain'}">${esc(label)}</span>`).join('')}</div>
        <p>${esc(m.desc)}</p>
        <p class="meta">${esc(m.dur)}　·　<b>${esc(m.fare)}</b></p>
        ${tools}
      </div></div>
    </li>`;
  }

  function placeRow(p, id, tools) {
    const hasMore = p.feature || p.caution;
    return `<li class="tl place cat-${p.cat || 'sight'}">
      <div class="tl-time">${p.time ? esc(p.time) : ''}</div>
      <div class="tl-rail"><span class="tl-dot"></span></div>
      <div class="tl-body"><div class="stop">
        <div class="stop-name">${p.must ? '<span class="stamp">必去</span>' : ''}${esc(p.name)}${p.blurb ? `<small>${esc(p.blurb)}</small>` : ''}</div>
        <div class="stop-actions">
          <a class="pill" href="${mapUrl(p.jp)}" target="_blank" rel="noopener noreferrer" aria-label="在地圖開啟${esc(p.name)}">${ICONS.pin}地圖</a>
          ${hasMore ? `<button class="pill tog" aria-expanded="false" aria-controls="${id}" aria-label="展開${esc(p.name)}的詳細說明">詳細說明${ICONS.chev}</button>` : ''}
        </div>
        ${hasMore ? `<div class="stop-more" id="${id}" hidden>
          ${p.feature ? `<p><span class="lab">特色</span>${linkify(esc(p.feature))}</p>` : ''}
          ${p.caution ? `<p><span class="lab warn">注意</span>${esc(p.caution)}</p>` : ''}
        </div>` : ''}
        ${tools}
      </div></div>
    </li>`;
  }

  function mealRow(m, tools) {
    return `<li class="tl place cat-meal">
      <div class="tl-time">${m.time ? esc(m.time) : ''}</div>
      <div class="tl-rail"><span class="tl-dot"></span></div>
      <div class="tl-body"><div class="stop"><div class="stop-top">
        <div class="stop-name meal"><span class="tag t-coral">${esc(m.kind)}</span>${esc(m.name)}</div>
        <a class="pill" href="${mapUrl(m.jp)}" target="_blank" rel="noopener noreferrer" aria-label="在地圖搜尋${esc(m.name)}">${ICONS.pin}地圖</a>
      </div>${tools}</div></div>
    </li>`;
  }

  function fareText(d) {
    const [lo, hi] = d.fare;
    return lo === hi ? `約 ${yen(lo)} 日圓` : `約 ${yen(lo)}～${yen(hi)} 日圓`;
  }

  function renderPlan() {
    const bar = TRIP.days.map((d) =>
      `<button class="chip" role="tab" id="chip-${d.n}" aria-selected="false" aria-controls="day-panel" data-day="${d.n}"><small>Day ${d.n} · ${d.wk}</small><b>${md(d.date)}</b></button>`).join('');
    const all = TRIP.days.reduce((a, d) => [a[0] + d.fare[0], a[1] + d.fare[1], a[2] + (d.extra || 0)], [0, 0, 0]);
    $('#view-plan').innerHTML = `
      <div class="days-bar"><div class="days-in" role="tablist" aria-label="選擇日期">${bar}</div></div>
      <div id="day-panel" role="tabpanel" class="tl-wrap"></div>
      <div class="ed-row ed center">${edBtn('day-add', '', '＋ 新增一天')}</div>
      ${all[1] || all[2] ? `<p class="foot">${TRIP.days.length} 天交通費合計約 ${yen(all[0])}${all[0] === all[1] ? '' : '～' + yen(all[1])} 日圓${all[2] ? `，另加 ${yen(all[2])} 日圓` : ''}。</p>` : ''}`;
  }

  function showDay(n, animate) {
    if (!TRIP.days.length) { $('#day-panel').innerHTML = '<p class="muted" style="padding:24px 0">還沒有任何一天，按「編輯」再新增。</p>'; return; }
    n = Math.min(Math.max(1, n), TRIP.days.length);
    curDay = n;
    Store.set(KEY_DAY, String(n));
    const d = TRIP.days[n - 1];
    $$('.chip').forEach((c) => {
      const on = +c.dataset.day === n;
      c.setAttribute('aria-selected', on ? 'true' : 'false');
      c.tabIndex = on ? 0 : -1;
      if (on) {
        c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
        if (animate) { c.classList.remove('bounce'); void c.offsetWidth; c.classList.add('bounce'); }
      }
    });
    const rows = d.stops.map((s, i) => {
      const tools = stopTools(n, i, i === d.stops.length - 1);
      return s.type === 'move' ? moveRow(s, tools) : s.type === 'meal' ? mealRow(s, tools) : placeRow(s, `more-${n}-${i}`, tools);
    }).join('');
    const panel = $('#day-panel');
    panel.setAttribute('aria-labelledby', 'chip-' + n);
    panel.innerHTML = `<div class="day-pop">
      <div class="day-head">${dayArt(d.art)}<div>
        <div class="tags"><span class="tag t-${d.color}">Day ${d.n}</span><span class="tag">${md(d.date)}（${d.wk}）</span></div>
        <h2>${esc(d.title)}</h2>
        <div class="ed-row ed">${edBtn('day-edit', `data-d="${n}"`, '修改當日主題')}${edBtn('day-del', `data-d="${n}"`, '刪除這一天', 'danger')}</div></div></div>
      <ol class="timeline">${rows}</ol>
      <div class="ed-row ed center add-bar">${edBtn('stop-add', `data-d="${n}" data-type="place"`, '＋ 景點')}${edBtn('stop-add', `data-d="${n}" data-type="move"`, '＋ 交通')}${edBtn('stop-add', `data-d="${n}" data-type="meal"`, '＋ 用餐')}</div>
      <div class="fare-sum${d.fare[1] || d.extra ? '' : ' only-ed'}"><span>今日交通費${d.fareNote ? '（' + esc(d.fareNote) + '）' : ''}</span><b>${fareText(d)}</b></div>
      <div class="day-nav">
        <button data-day="${n - 1}" ${n === 1 ? 'hidden' : ''}>← 前一天</button>
        <button data-day="${n + 1}" ${n === TRIP.days.length ? 'hidden' : ''} style="margin-left:auto">下一天 →</button>
      </div>
    </div>`;
    if (animate && !reduceMotion()) {
      const pop = $('.day-pop', panel);
      pop.classList.add('pop');
      pop.addEventListener('animationend', () => pop.classList.remove('pop'), { once: true });
    }
  }

  /* ---------- 清單 ---------- */
  function chkItem(id, text, hint, kind) {
    return `<div class="chk-wrap"><label class="chk"><input type="checkbox" data-id="${esc(id)}" ${checks[id] ? 'checked' : ''}>
      <span class="row"><span class="box"></span><span class="tx">${esc(text)}${hint ? `<small>${esc(hint)}</small>` : ''}</span></span></label>
      <div class="ed-row ed">${edBtn(kind + '-edit', `data-id="${esc(id)}"`, '修改')}${edBtn(kind + '-del', `data-id="${esc(id)}"`, '刪除', 'danger')}</div></div>`;
  }
  const progHtml = (key) => `<div class="prog"><div class="bar" role="progressbar" aria-label="${key}完成進度" aria-valuemin="0" aria-valuemax="100"><i></i></div><span></span></div>`;

  function renderCheck() {
    const groups = TRIP.days.map((d) => {
      const items = TRIP.todos.filter((t) => t.day === d.n);
      return `<div class="ed-hide-empty${items.length ? '' : ' is-empty'}"><h3 class="group-h"><span class="tag t-${d.color}">Day ${d.n}</span>${md(d.date)}（${d.wk}）<span class="ed">${edBtn('todo-add', `data-d="${d.n}"`, '＋')}</span></h3>${items.map((t) => chkItem(t.id, t.text, '', 'todo')).join('')}</div>`;
    }).join('');
    $('#view-check').innerHTML = `
      <div class="page-h"><h1>清單</h1><span class="sub">${Cloud.mode === 'cloud' ? '勾選狀態會同步給所有打開這個網站的人' : '勾起來的狀態會記在這支手機或瀏覽器裡'}</span></div>
      <div class="two">
        <section class="card" data-prog="prep" aria-labelledby="h-prep">
          <h2 class="sec-h" id="h-prep" style="margin-top:0">出發前清單</h2>
          ${progHtml('出發前')}
          ${TRIP.prep.map((p) => chkItem(p.id, p.text, p.hint, 'prep')).join('')}
          <div class="ed-row ed">${edBtn('prep-add', '', '＋ 新增項目')}</div>
        </section>
        <section class="card" data-prog="todo" aria-labelledby="h-todo">
          <h2 class="sec-h" id="h-todo" style="margin-top:0">旅途待辦</h2>
          ${progHtml('旅途待辦')}
          ${groups}
        </section>
      </div>`;
    updateProg();
  }

  function updateProg() {
    $$('[data-prog]').forEach((sec) => {
      const boxes = $$('input[type=checkbox]', sec);
      const done = boxes.filter((b) => b.checked).length;
      const pct = boxes.length ? Math.round(done / boxes.length * 100) : 0;
      const bar = $('.bar', sec);
      if (!bar) return;
      bar.setAttribute('aria-valuenow', pct);
      $('i', bar).style.width = pct + '%';
      $('.prog span', sec).textContent = `${done} / ${boxes.length}`;
    });
  }

  /* ---------- 住宿 ---------- */
  function stayCard(s, i) {
    const v = (x) => x ? esc(x) : '<span class="tbd">待補</span>';
    return `<article class="card stay ${s.color}">
      <header><div><span class="tag t-plain">${[s.city, s.area].filter(Boolean).map(esc).join(' · ') || '住宿'}</span></div><span>${esc(s.range)}${s.nights ? ' · ' + esc(s.nights) : ''}</span></header>
      <div class="stay-body">
        <h2>${s.name ? esc(s.name) : '飯店名稱 <span class="tbd">待補</span>'}</h2>
        <dl class="info" style="margin-top:10px">
          <dt>住址</dt><dd>${s.address ? linkify(esc(s.address)) : v('')}</dd>
          <dt>訂房編號</dt><dd>${v(s.booking)}</dd>
          <dt>入住</dt><dd>${v(s.checkin)}</dd>
          <dt>退房</dt><dd>${v(s.checkout)}</dd>
          <dt>電話</dt><dd>${v(s.phone)}</dd>
        </dl>
        <ul>${s.notes.map((n) => `<li>${linkify(esc(n))}</li>`).join('')}</ul>
        <div class="ed-row ed">${edBtn('stay-edit', `data-i="${i}"`, '修改')}${edBtn('stay-del', `data-i="${i}"`, '刪除', 'danger')}</div>
      </div>
    </article>`;
  }
  function renderStay() {
    $('#view-stay').innerHTML = `
      <div class="page-h"><h1>住宿資訊</h1></div>
      <div class="stay-grid">${TRIP.stays.map((s, i) => stayCard(s, i)).join('')}</div>
      <div class="ed-row ed center">${edBtn('stay-add', '', '＋ 新增住宿')}</div>`;
  }

  /* ---------- 行李 ---------- */
  function renderBag() {
    $('#view-bag').innerHTML = `
      <div class="page-h"><h1>行李清單</h1><span class="sub">依這趟行程整理的建議，可以自己增減</span></div>
      <div class="warn-box"><span class="tag t-coral">注意</span><span>${esc(TRIP.bagWarn || '')}</span></div>
      <section data-prog="bag" aria-label="行李清單">
        ${progHtml('行李')}
        <div class="bag-grid">${TRIP.bags.map((g, gi) => `<div class="card"><h2>${esc(g.group)}</h2>${g.items.map((i) => chkItem(i.id, i.text, '', 'bag')).join('')}
          <div class="ed-row ed">${edBtn('bag-add', `data-g="${gi}"`, '＋ 新增項目')}${edBtn('bag-group-edit', `data-g="${gi}"`, '改分類名')}${edBtn('bag-group-del', `data-g="${gi}"`, '刪除分類', 'danger')}</div></div>`).join('')}</div>
        <div class="ed-row ed center">${edBtn('bag-group-add', '', '＋ 新增分類')}</div>
      </section>`;
    updateProg();
  }

  /* ---------- 分頁與路由（只用 #名稱） ---------- */
  const TABS = ['home', 'plan', 'check', 'stay', 'bag'];
  const TAB_LABEL = { home: '首頁', plan: '行程', check: '清單', stay: '住宿', bag: '行李' };
  const TAB_ICON = { home: 'home', plan: 'plan', check: 'check', stay: 'stay', bag: 'bag' };
  let curTab = 'home';

  function parseHash() {
    const h = (location.hash || '').replace(/^#/, '');
    const m = /^plan-(\d)$/.exec(h);
    if (m) return { tab: 'plan', day: +m[1] };
    return { tab: TABS.includes(h) ? h : 'home', day: null };
  }

  function defaultDay() {
    const t = TRIP.days.find((d) => d.date === jstDate());
    if (t) return t.n;
    const saved = +Store.get(KEY_DAY);
    return saved >= 1 && saved <= TRIP.days.length ? saved : 1;
  }

  function go(tab, day, opts = {}) {
    const wasPlan = curTab === 'plan';
    curTab = tab;
    TABS.forEach((t) => { $('#view-' + t).hidden = t !== tab; });
    $$('.nav button').forEach((b) => b.toggleAttribute('aria-current', false));
    $$('.nav button').forEach((b) => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.title = (tab === 'home' ? '' : TAB_LABEL[tab] + '｜') + TRIP.title;
    if (tab === 'plan') {
      const n = day || (wasPlan ? curDay : defaultDay());
      showDay(n, !!opts.animate);
    }
    const want = tab === 'plan' ? 'plan-' + curDay : tab;
    if (location.hash.replace(/^#/, '') !== want) { try { history.replaceState(null, '', '#' + want); } catch (e) { location.hash = want; } }
    if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 全部重畫（資料變動或雲端更新時） ---------- */
  function renderAll() {
    renderHome(); renderPlan(); renderCheck(); renderStay(); renderBag();
    if (TRIP.days.length) curDay = Math.min(Math.max(1, curDay), TRIP.days.length);
    showDay(curDay, false);
    $$('.nav button').forEach((b) => { if (b.dataset.tab === curTab) b.setAttribute('aria-current', 'page'); });
  }

  // 修改資料後呼叫：整理、重畫、存到雲端（或本機）
  function commit() {
    TRIP = normTrip(TRIP);
    renderAll();
    Cloud.saveTrip(TRIP);
  }

  let pending = null;
  function applyRemote(data) {
    if (data.checks) checks = Object.assign({}, data.checks);
    if (data.trip && JSON.stringify(normTrip(JSON.parse(JSON.stringify(data.trip)))) !== JSON.stringify(TRIP)) {
      TRIP = normTrip(data.trip);
    }
    renderAll();
  }
  let loaded = false;
  function onData(data) {
    if (!data.trip) return;
    if (loaded && window.Editor && Editor.busy()) { pending = data; return; }
    applyRemote(data);
    document.body.classList.remove('trip-loading');
    if (!loaded) {
      loaded = true;
      const p = parseHash();
      go(p.tab, p.day, { keepScroll: true });
    } else {
      document.title = (curTab === 'home' ? '' : TAB_LABEL[curTab] + '｜') + TRIP.title;
    }
  }
  function onMissing(trashed) {
    loaded = false; pending = null;
    document.body.classList.add('trip-loading');
    TABS.forEach((t) => { $('#view-' + t).hidden = t !== 'home'; });
    $('#view-home').innerHTML = `<div class="card msg"><h1>${trashed ? '這個行程在垃圾桶裡' : '找不到這個行程'}</h1><p class="muted">${trashed ? '到行程列表最下面的「垃圾桶」就能還原。' : '可能已經被永久刪除，或網址有誤。'}</p><p><a class="cd-link" href="./">回到所有行程</a></p></div>`;
    document.title = trashed ? '行程在垃圾桶' : '找不到行程';
  }
  function flushPending() { if (pending) { const d = pending; pending = null; applyRemote(d); } }

  window.App = {
    get trip() { return TRIP; },
    set trip(t) { TRIP = t; },
    get curDay() { return curDay; },
    set curDay(n) { curDay = n; },
    commit, flushPending, norm: normTrip, wkOf, esc, $, $$
  };

  /* ---------- 啟動 ---------- */
  function init() {
    document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${LEAF_DEFS}</svg>`);
    if (!Cloud.tripId) { document.body.classList.add('lib-mode'); window.__libMode = true; return; }
    document.body.classList.add('trip-mode', 'trip-loading');
    $('#view-home').innerHTML = '<div class="card msg"><p class="muted">載入行程中…</p></div>';
    $('#nav-in').innerHTML = TABS.map((t) => `<button data-tab="${t}">${ICONS[TAB_ICON[t]]}<span>${TAB_LABEL[t]}</span></button>`).join('');

    document.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (tab) return go(tab.dataset.tab, null);
      const goDay = e.target.closest('[data-go-day]');
      if (goDay) return go('plan', +goDay.dataset.goDay, { animate: true });
      const chip = e.target.closest('.chip, .day-nav button');
      if (chip && chip.dataset.day) {
        showDay(+chip.dataset.day, true);
        try { history.replaceState(null, '', '#plan-' + curDay); } catch (err) { /* 忽略 */ }
        if (chip.closest('.day-nav')) window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
        return;
      }
      const tog = e.target.closest('.tog');
      if (tog) {
        const open = tog.getAttribute('aria-expanded') === 'true';
        tog.setAttribute('aria-expanded', open ? 'false' : 'true');
        $('#' + tog.getAttribute('aria-controls')).hidden = open;
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bk-dl')) return;
      const blob = new Blob([JSON.stringify({ format: 'trip-backup', v: 1, savedAt: new Date().toISOString(), trip: TRIP, checks }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = (TRIP.title || '行程').replace(/[^\p{L}\p{N} _-]/gu, '') + '-備份.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });

    document.addEventListener('change', (e) => {
      const cb = e.target.closest('input[type=checkbox][data-id]');
      if (!cb) return;
      if (cb.checked) checks[cb.dataset.id] = true; else delete checks[cb.dataset.id];
      Cloud.setCheck(cb.dataset.id, cb.checked);
      updateProg();
    });

    // 日期列：左右鍵切換
    $('#view-plan').addEventListener('keydown', (e) => {
      if (!e.target.classList.contains('chip')) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const n = curDay + (e.key === 'ArrowRight' ? 1 : -1);
      if (n < 1 || n > TRIP.days.length) return;
      showDay(n, true);
      $('#chip-' + n).focus();
    });

    window.addEventListener('hashchange', () => {
      if (!loaded) return;
      const p = parseHash();
      if (p.tab === curTab && (p.tab !== 'plan' || p.day === null || p.day === curDay)) return;
      go(p.tab, p.day, { keepScroll: true });
    });

    setInterval(tickCountdown, 1000);
    Cloud.start({ onData, onMissing, onStatus: (st, msg) => { window.__cloudStatus = [st, msg]; if (window.Editor) Editor.setStatus(st, msg); } });
  }

  init();
})();
