/* ============================================================
   匯入：把一般的行程筆記（純文字）或備份檔轉成行程資料。
   文字格式不用很嚴格，能認出來的：
     第一行 = 行程名稱
     「待辦事項／機票／住宿／交通／行程：」這類標題（前面有沒有 emoji 都可以）
     「2/06（六）初一」這種日期列 = 新的一天
     🍱 午餐：xxx、🥐 早餐：xxx = 用餐；其餘空行隔開的段落 = 景點
     ⭕️ / ✅️ 開頭 = 待辦（✅ 會自動打勾）
   認不出來的內容不會丟掉，會放進景點說明或交通策略裡，匯入後再手動整理即可。
   ============================================================ */
(function () {
  'use strict';
  const WK = ['日', '一', '二', '三', '四', '五', '六'];
  const ART = ['pagoda', 'torii', 'ume', 'train', 'kinkaku', 'plane'];
  const COLORS = ['coral', 'yellow', 'aqua', 'green'];
  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);
  const pad = (n) => String(n).padStart(2, '0');

  const MARK = /^[\s\u200d\ufe0f]*(✅|⭕|✔|☑|❌|⬜|☐)\ufe0f?\s*/u;
  const EMOJI_LEAD = /^[\s\u200d\ufe0f]*(?:\p{Extended_Pictographic}[\ufe0f\u200d]*)+\s*/u;
  const stripEmoji = (s) => s.replace(EMOJI_LEAD, '').trim();
  const SECTIONS = [
    [/^(待辦事項|待辦|準備事項|出發前|出發前準備)$/, 'prep'],
    [/^(機票|航班|班機)$/, 'flight'],
    [/^(住宿|飯店|訂房)$/, 'stay'],
    [/^(行程|每日行程|行程表)$/, 'days'],
    [/^(交通|交通策略)$/, 'transport'],
    [/^(行李|行李清單|攜帶物品)$/, 'bag']
  ];
  function sectionOf(line) {
    const t = stripEmoji(line).replace(/[：:\s]+$/, '');
    if (t.length > 8) return null;
    for (const [re, key] of SECTIONS) if (re.test(t)) return { key, name: t };
    return null;
  }
  const DAY_RE = /^(?:(\d{4})[\/.\-])?(\d{1,2})[\/.\-](\d{1,2})\s*[（(]([一二三四五六日])[）)]\s*(.*)$/;
  const TIME_RE = /^(\d{1,2})[:：](\d{2})\s*/;
  const URL_RE = /https?:\/\/\S+/;
  const isMap = (l) => /maps\.app\.goo\.gl|google\.[a-z.]+\/maps/.test(l);

  function parseText(raw, opt) {
    opt = opt || {};
    const today = opt.today ? new Date(opt.today + 'T00:00:00Z') : new Date();
    const lines = String(raw || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/[\u200b\ufeff]/g, '').trimEnd());
    let i = 0;
    while (i < lines.length && !lines[i].trim()) i++;
    let title = (lines[i] || '').trim().replace(/^[#\s]+/, '');
    const hasTitle = title && !sectionOf(title) && !DAY_RE.test(stripEmoji(title));
    if (hasTitle) i++; else title = '';
    title = stripEmoji(title).slice(0, 30) || (opt.title || '匯入的行程');

    const trip = {
      title, sub: '', cities: [], tz: opt.tz || '+09:00', start: '', end: '',
      flights: [], strategy: { headline: '', points: [], mustBook: [] },
      days: [], prep: [], todos: [], stays: [], bags: []
    };
    const checks = {};
    const stat = { days: 0, stops: 0, prep: 0, flights: 0, stays: 0, todos: 0, notes: 0 };
    let sec = null, curDay = null, block = [], flight = null, stayLines = [], extraSecs = [];
    let prevMD = null, year = null;

    function pushTodo(text, done, dayN) {
      text = text.trim(); if (!text) return;
      const id = uid(dayN ? 't' + dayN : 'pre');
      if (dayN) { trip.todos.push({ id, day: dayN, text }); stat.todos++; } else { trip.prep.push({ id, text, hint: '' }); stat.prep++; }
      if (done) checks[id] = true;
    }

    function flushBlock() {
      if (!curDay || !block.length) { block = []; return; }
      let place = null;
      const endPlace = () => { if (place) { curDay.stops.push(place); stat.stops++; place = null; } };
      for (let raw of block) {
        let line = raw.trim(); if (!line) continue;
        const mk = MARK.exec(line);
        if (mk) { pushTodo(line.replace(MARK, ''), mk[1] === '✅' || mk[1] === '✔' || mk[1] === '☑', curDay.n); continue; }
        if (isMap(line) && !/\s/.test(line)) { if (place) place.jp = place.jp || ''; continue; }
        const meal = /^[\s\ufe0f\u200d]*(🍱|🍜|🍣|🍙|🥐|🍞|☕|🍰|🍡)/u.exec(line);
        if (meal) {
          endPlace();
          let t = stripEmoji(line), time = '';
          const tm = TIME_RE.exec(t); if (tm) { time = pad(+tm[1]) + ':' + tm[2]; t = t.slice(tm[0].length); }
          const km = /^(早餐|早午餐|午餐|晚餐|宵夜|點心|下午茶)[：:\s]*(.*)$/.exec(t);
          const kind = km ? km[1] : (meal[1] === '🥐' || meal[1] === '🍞' ? '早餐' : '用餐');
          const name = (km ? km[2] : t).trim() || '（待補）';
          curDay.stops.push({ type: 'meal', kind, name: name.slice(0, 60), jp: name.slice(0, 60), time }); stat.stops++;
          continue;
        }
        let t = line;
        const warn = /^[\s\ufe0f\u200d]*(⚠|❗|‼)/u.test(t);
        t = stripEmoji(t) || t;
        if (!warn && /^(早上|上午|中午|下午|傍晚|晚上)$/.test(t.replace(/[：:]/g, ''))) continue; // 只是時段標籤
        if (warn && place) { place.caution = (place.caution ? place.caution + '\n' : '') + t; continue; }
        if (URL_RE.test(t) && place) { place.feature = (place.feature ? place.feature + '\n' : '') + t; continue; }
        if (place) { place.feature = (place.feature ? place.feature + '\n' : '') + t; continue; }
        // 新景點
        let time = '';
        const tm = TIME_RE.exec(t); if (tm) { time = pad(+tm[1]) + ':' + tm[2]; t = t.slice(tm[0].length); }
        let name = t, feature = '';
        if (name.length > 28) { const cut = name.search(/[，。！？、；;,!?]/); name = cut > 3 && cut <= 28 ? name.slice(0, cut) : name.slice(0, 26) + '…'; feature = t; }
        place = { type: 'place', cat: 'sight', name: name.trim() || '（待補）', jp: name.trim(), blurb: '', time, feature, caution: warn ? t : '' };
        if (warn) { place.caution = t; place.feature = ''; }
      }
      endPlace();
      block = [];
    }

    function startDay(m) {
      flushBlock();
      let y = m[1] ? +m[1] : null; const mo = +m[2], d = +m[3];
      if (y) year = y;
      else if (year === null) { year = today.getUTCFullYear(); if (Date.UTC(year, mo - 1, d) < today.getTime() - 60 * 86400000) year++; }
      else if (prevMD && (mo < prevMD[0] || (mo === prevMD[0] && d < prevMD[1]))) year++;
      prevMD = [mo, d];
      const n = trip.days.length + 1;
      const rest = (m[5] || '').trim();
      curDay = { n, date: `${year}-${pad(mo)}-${pad(d)}`, title: rest ? rest.slice(0, 40) : `第 ${n} 天`, art: ART[(n - 1) % ART.length], color: COLORS[(n - 1) % COLORS.length], fare: [0, 0], fareNote: '', stops: [] };
      trip.days.push(curDay); stat.days++;
    }

    function endFlight() { flight = null; }
    function addFlightLine(line) {
      const f = flight; if (!f) return;
      const tr = /(?:(\d{1,2}\/\d{1,2})\s*)?(\d{1,2}:\d{2})\s*[～~\-–—到至]\s*(\d{1,2}:\d{2})/.exec(line);
      if (tr && !f.from.time) { if (tr[1]) f.date = tr[1]; f.from.time = pad(+tr[2].split(':')[0]) + ':' + tr[2].split(':')[1]; f.to.time = pad(+tr[3].split(':')[0]) + ':' + tr[3].split(':')[1]; return; }
      const t = stripEmoji(line.replace(MARK, '')); if (t) f._notes.push(t);
    }

    for (; i < lines.length; i++) {
      const line = lines[i];
      const t = line.trim();
      const s = t ? sectionOf(t) : null;
      if (s) { flushBlock(); endFlight(); if (sec === 'stay') flushStay(); sec = s.key; curDay = sec === 'days' ? curDay : curDay; if (s.key === 'transport' || s.key === 'bag') extraSecs.push({ name: s.name, lines: [] }); continue; }
      const dm = t ? DAY_RE.exec(stripEmoji(t) || t) : null;
      if (dm && (sec === 'days' || sec === null || curDay)) { sec = 'days'; startDay(dm); continue; }
      if (sec === 'prep') { if (!t) continue; const mk = MARK.exec(t); pushTodo(t.replace(MARK, '').replace(EMOJI_LEAD, ''), !!mk && (mk[1] === '✅' || mk[1] === '✔' || mk[1] === '☑'), 0); continue; }
      if (sec === 'flight') {
        if (!t) continue;
        const body = stripEmoji(t.replace(MARK, '')).trim();
        const fm = /^(.+?)(到|回|飛)(.+?)\s*[（(]([^）)]+)[）)]\s*$/.exec(body);
        if (fm && MARK.test(t)) {
          const idx = trip.flights.length;
          flight = { dir: idx === 0 ? '去程' : idx === 1 ? '回程' : '航班', date: '', no: '', from: { time: '', place: fm[1].trim(), code: '' }, to: { time: '', place: fm[3].trim(), code: '' }, dur: '', note: '', _notes: [fm[4].trim()] };
          trip.flights.push(flight); stat.flights++;
        } else addFlightLine(t);
        continue;
      }
      if (sec === 'stay') { if (t) stayLines.push(t); continue; }
      if (sec === 'transport' || sec === 'bag') { if (t) extraSecs[extraSecs.length - 1].lines.push(t); continue; }
      if (sec === 'days' || sec === null) {
        if (!curDay) { if (t) { trip.strategy.points.push(stripEmoji(t) || t); stat.notes++; } continue; }
        if (!t) { flushBlock(); continue; }
        block.push(t);
        continue;
      }
    }
    flushBlock(); flushStay();

    function flushStay() {
      if (!stayLines.length) return;
      const notes = stayLines.map((l) => stripEmoji(l.replace(MARK, '')) || l).filter(Boolean);
      const url = notes.find((l) => URL_RE.test(l) && /^https?:\/\/\S+$/.test(l));
      trip.stays.push({ id: uid('stay'), city: '住宿', area: '', name: '', range: '', nights: '', color: 'aqua', address: url || '', booking: '', checkin: '', checkout: '', phone: '', notes: notes.filter((l) => l !== url) });
      stat.stays++; stayLines = [];
    }

    trip.flights.forEach((f) => { f.note = f._notes.join('　·　'); delete f._notes; });
    while (trip.flights.length < 2) trip.flights.push({ dir: trip.flights.length ? '回程' : '去程', date: '', no: '', from: { time: '', place: '', code: '' }, to: { time: '', place: '', code: '' }, dur: '', note: '' });
    extraSecs.forEach((x, k) => {
            x.lines.forEach((l) => trip.strategy.points.push((k === 0 ? '' : `【${x.name}】`) + (stripEmoji(l.replace(MARK, '')) || l)));
      stat.notes += x.lines.length;
    });
    if (trip.days.length) { trip.start = trip.days[0].date; trip.end = trip.days[trip.days.length - 1].date; }
    return { trip, checks, stat };
  }

  // 備份檔（JSON）
  function parseBackup(text) {
    let o; try { o = JSON.parse(text); } catch (e) { return null; }
    if (o && o.format === 'trip-backup' && o.trip && Array.isArray(o.trip.days)) return { trip: o.trip, checks: o.checks || {} };
    if (o && Array.isArray(o.days) && o.title !== undefined) return { trip: o, checks: {} };   // 直接是行程資料
    return null;
  }

  window.TripImport = { parseText, parseBackup };
})();
