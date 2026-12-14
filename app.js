'use strict';

/* ================= settings ================= */
const CONFIG = {
  start: '2026-12-14',   // first day in the app
  startTarget: 210,      // target weight on the first day (lbs)
  lossPerWeek: 2,        // target falls this much per week, a little each day
  goalWeight: 165,       // rows run until the target reaches this weight
  priorStreak: [0, 2, 0, 0], // days already in each chain before the start date, by column
  longPressMs: 450,
  storageKey: 'tracker.v1',
};

const ROW_H = 46;  // keep in sync with --rh in styles.css

/* habit cell states */
const NONE = 0, HIT = 1, MISS = 2, SKIP = 3;

/* ================= icons ================= */
const NO = '<circle cx="12" cy="12" r="10.6" fill="none" stroke="#e05a52" stroke-width="1.9"/>' +
           '<line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#e05a52" stroke-width="1.9"/>';

/* Four habits, identified only by position and icon. */
const ICONS = [
  '<svg viewBox="0 0 24 24">' +
    '<path d="M3.6 10.6C4 5.9 9.2 3.3 14.1 4.3c4.8 1 6.9 4.8 5.6 8.8-1 3.3-2 7.2-6.6 7.3-3.1.1-4.8-1.9-6.7-3.4-2-1.7-3-3.3-2.8-6.4z" fill="#8a3427" stroke="#efd2b2" stroke-width="1.7"/>' +
    '<path d="M7.6 9.4c2.1-1 3.7.5 5.8-.5M8.6 13.6c1.9-.6 3.1.6 5.2-.2" stroke="#c36f5c" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '<circle cx="15.8" cy="14.3" r="2" fill="#f6ead8" stroke="#d6bf9f" stroke-width=".8"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="7" y="8.6" width="8" height="9.6" rx="1.4" fill="#f3c25b"/>' +
    '<path d="M15 10.8h1.3a1.8 1.8 0 0 1 0 3.6H15" fill="none" stroke="#f3c25b" stroke-width="1.2"/>' +
    '<path d="M6.7 9.1c-.2-1.5 1-2.3 2.1-2 .5-1 2-1.2 2.8-.5.9-.6 2.5-.1 2.6 1.1.8.1 1.2.7 1.1 1.4z" fill="#fff"/>' +
    NO +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="8.3" y="4.9" width="7.4" height="14.2" rx="1.6" fill="#cfd6dd"/>' +
    '<rect x="9.2" y="6.5" width="5.6" height="10.4" rx=".5" fill="#5f87ad"/>' +
    NO +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="14.7" text-anchor="middle" font-size="6.9" font-weight="800" font-family="-apple-system,system-ui,sans-serif" fill="#cfd6dd">18+</text>' +
    NO +
  '</svg>',
];

const MARK = {
  [HIT]: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#7fa37f"/>' +
         '<path d="M7.4 12.3l3.1 3.1 6.1-6.4" fill="none" stroke="#14181d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  [MISS]: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6" fill="#14181d" stroke="#ff6b66" stroke-width="2"/>' +
          '<path d="M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8" stroke="#ff6b66" stroke-width="2.4" stroke-linecap="round"/></svg>',
  [SKIP]: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.3" fill="#14181d" stroke="#56616c" stroke-width="1.5"/>' +
          '<path d="M9.6 12h4.8" stroke="#56616c" stroke-width="1.5" stroke-linecap="round"/></svg>',
  [NONE]: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6" fill="none" stroke="#56616c" stroke-width="1.5" stroke-dasharray="3 3"/></svg>',
};

const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M5 4h12l-2.5 4L17 12H5z" fill="currentColor"/></svg>';

/* ================= dates ================= */
const DOW = ['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((b - a) / 864e5);
const shortDate = d => `${d.getMonth() + 1}/${d.getDate()}`;

/* ?today=YYYY-MM-DD lets you preview the app as if it were another day */
const TODAY_OVERRIDE = (() => {
  const v = new URLSearchParams(location.search).get('today');
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
})();
function today() {
  if (TODAY_OVERRIDE) return parseKey(TODAY_OVERRIDE);
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

/* ================= data ================= */
// { "YYYY-MM-DD": { w: number|null, h: [state, state, state, state] } }
let data = load();

function load() {
  try { return JSON.parse(localStorage.getItem(CONFIG.storageKey)) || {}; }
  catch { return {}; }
}
function save() {
  try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(data)); }
  catch { toast('Could not save'); }
}
function getDay(k) {
  const d = data[k];
  return { w: d && typeof d.w === 'number' ? d.w : null, h: d && Array.isArray(d.h) ? d.h.slice(0, ICONS.length) : [] };
}
function putDay(k, d) {
  while (d.h.length < ICONS.length) d.h.push(NONE);
  if (d.w == null && d.h.every(s => s === NONE)) delete data[k];
  else data[k] = d;
  save();
}

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ================= model ================= */
let rows = [], todayIdx = -1, todayKey = '', goalIdx = 0;

function buildRows() {
  const start = parseKey(CONFIG.start);
  const t = today();
  todayKey = keyOf(t);
  todayIdx = daysBetween(start, t);
  goalIdx = Math.ceil((CONFIG.startTarget - CONFIG.goalWeight) * 7 / CONFIG.lossPerWeek);
  const last = Math.max(todayIdx, goalIdx);
  rows = [];
  for (let i = 0; i <= last; i++) {
    const d = addDays(start, i);
    const k = keyOf(d);
    const day = getDay(k);
    rows.push({
      i, d, k,
      target: Math.max(CONFIG.goalWeight, CONFIG.startTarget - CONFIG.lossPerWeek * i / 7),
      goal: i === goalIdx,
      w: day.w,
      h: ICONS.map((_, j) => day.h[j] || NONE),
      past: i < todayIdx,
      today: i === todayIdx,
      future: i > todayIdx,
    });
  }
}

const r1 = v => Math.round(v * 10) / 10;

/* Untouched past days count as skips; today stays open; future is blank. */
function eff(r, h) {
  if (r.future) return -1;
  const s = r.h[h];
  return s === NONE && r.past ? SKIP : s;
}

/* Chain: a hit links to the next hit when only skips lie between. */
function chain(h) {
  const n = rows.length;
  const up = new Array(n).fill(false), dn = new Array(n).fill(false);
  const st = rows.map(r => eff(r, h));
  for (let i = 0; i < n; i++) {
    if (st[i] !== HIT) continue;
    let j = i + 1;
    while (j < n && st[j] === SKIP) j++;
    if (j < n && st[j] === HIT) {
      dn[i] = true;
      for (let m = i + 1; m < j; m++) up[m] = dn[m] = true;
      up[j] = true;
    }
  }
  // a chain carried in from before the start date enters at the top
  if (CONFIG.priorStreak[h] > 0) {
    let j = 0;
    while (j < n && st[j] === SKIP) j++;
    if (j < n && st[j] === HIT) {
      for (let m = 0; m < j; m++) up[m] = dn[m] = true;
      up[j] = true;
    }
  }
  return { up, dn };
}

function streak(h) {
  let count = 0;
  for (let i = Math.min(todayIdx, rows.length - 1); i >= 0; i--) {
    const s = eff(rows[i], h);
    if (s === HIT) count++;
    else if (s === SKIP || s === NONE) continue; // NONE only happens on today
    else return count;
  }
  return count + (CONFIG.priorStreak[h] || 0); // unbroken back to the start
}

/* ================= render ================= */
const $ = s => document.querySelector(s);
const scroller = $('#scroller');

function render() {
  const keepTop = scroller.scrollTop;
  buildRows();
  const chains = ICONS.map((_, h) => chain(h));

  let html = '<div class="head"><div class="corner">DATE</div><div class="grid">';
  html += '<div class="lbl">TARGET<small>(lbs)</small></div><div class="lbl">WEIGHT<small>(lbs)</small></div>';
  ICONS.forEach((svg, h) => {
    const s = streak(h);
    html += `<div class="hicon">${svg}<span class="streak${s ? ' live' : ''}">${s}</span></div>`;
  });
  html += '</div></div>';

  rows.forEach((r, i) => {
    const cls = (r.today ? ' today' : r.future ? ' future' : '') + (r.goal ? ' goal' : '');
    const tgt = r1(r.target);
    html += `<div class="row${cls}">`;
    html += `<div class="date"><b>${DOW[r.d.getDay()]}</b>${shortDate(r.d)}</div>`;
    html += '<div class="grid">';
    html += `<div class="c tgt">${r.goal && !r.future ? FLAG : ''}${tgt.toFixed(1)}</div>`;
    if (r.future && r.goal) {
      html += '<div class="c wt"></div>';
      html += `<div class="goaltag">${FLAG}GOAL ${CONFIG.goalWeight}</div>`;
      html += '</div></div>';
      return;
    }
    if (r.future) {
      html += '<div class="c wt"></div>';
    } else if (r.w == null) {
      html += `<div class="c wt none" data-act="w" data-i="${i}">-</div>`;
    } else {
      html += `<div class="c wt${r.w > tgt ? ' over' : ''}" data-act="w" data-i="${i}">${r.w.toFixed(1)}</div>`;
    }
    ICONS.forEach((_, h) => {
      if (r.future) { html += '<div class="c hb"></div>'; return; }
      const c = chains[h];
      const s = eff(r, h);
      const k = (c.up[i] ? ' up' : '') + (c.dn[i] ? ' dn' : '');
      const mark = s > 0 ? `<span class="mark${s === SKIP && r.h[h] === NONE ? ' auto' : ''}">${MARK[s]}</span>` : '';
      html += `<div class="c hb${k}" data-act="h" data-i="${i}" data-h="${h}">${mark}</div>`;
    });
    html += '</div></div>';
  });

  scroller.innerHTML = html;
  scroller.scrollTop = keepTop;
}

function scrollToToday() {
  const r = scroller.querySelector('.row.today');
  if (!r) { scroller.scrollTop = 0; return; }
  scroller.scrollTop = r.offsetTop + ROW_H / 2 - scroller.clientHeight * 0.75;
}

/* ================= long press ================= */
let lp = null, pendingFocus = null;

function clearLp() {
  if (!lp) return;
  clearTimeout(lp.t);
  lp.el.classList.remove('pressing');
  lp = null;
}

scroller.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const el = e.target.closest('[data-act]');
  if (!el) return;
  clearLp();
  el.classList.add('pressing');
  const p = { el, x: e.clientX, y: e.clientY, fired: false };
  p.t = setTimeout(() => {
    p.fired = true;
    el.classList.remove('pressing');
    if (el.dataset.act === 'h') openHabit(+el.dataset.i, +el.dataset.h);
    else if (el.dataset.act === 'w') openWeight(+el.dataset.i);
  }, CONFIG.longPressMs);
  lp = p;
});
scroller.addEventListener('pointermove', e => {
  if (lp && !lp.fired && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) clearLp();
}, { passive: true });
window.addEventListener('pointerup', () => {
  // iOS only raises the keyboard from inside a touch, so focus on release
  if (lp && lp.fired && pendingFocus) { pendingFocus.focus(); pendingFocus.select(); pendingFocus = null; }
  clearLp();
});
window.addEventListener('pointercancel', clearLp);
scroller.addEventListener('scroll', () => { if (lp && !lp.fired) clearLp(); }, { passive: true });
document.addEventListener('contextmenu', e => e.preventDefault());

/* ================= editors ================= */
const sheet = $('#sheet'), panel = $('#panel');
let ctx = null, openedAt = 0;

function openSheet(html, top) {
  panel.innerHTML = html;
  sheet.classList.toggle('top', !!top);
  sheet.hidden = false;
  openedAt = performance.now();
}
function closeSheet() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  sheet.hidden = true;
  panel.innerHTML = '';
  pendingFocus = null;
  ctx = null;
}

function openHabit(i, h) {
  const r = rows[i];
  ctx = { i, h };
  const cur = r.h[h];
  const opts = [[HIT, 'Hit'], [MISS, 'Miss'], [SKIP, 'Skip'], [NONE, 'Clear']]
    .map(([s, l]) => `<button class="opt${cur === s && s !== NONE ? ' on' : ''}" data-cmd="set" data-s="${s}">${MARK[s]}<span>${l}</span></button>`)
    .join('');
  openSheet(`<h3>${ICONS[h]}<span>${DOW[r.d.getDay()]} ${shortDate(r.d)}</span></h3><div class="opts">${opts}</div>`);
}

function openWeight(i) {
  const r = rows[i];
  ctx = { i };
  openSheet(
    `<form class="wform">
      <h3><span>Weight · ${DOW[r.d.getDay()]} ${shortDate(r.d)}</span><span class="sub">target ${r1(r.target).toFixed(1)}</span></h3>
      <input id="win" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="-" value="${r.w != null ? r.w.toFixed(1) : ''}">
      <div class="btns">
        <button type="button" data-cmd="cancel">Cancel</button>
        <button type="button" data-cmd="clearw">Clear</button>
        <button type="submit" class="primary">Save</button>
      </div>
    </form>`, true);
  const inp = $('#win');
  pendingFocus = inp;
  inp.focus();
}

sheet.addEventListener('click', e => {
  if (performance.now() - openedAt < 350) return; // ignore the finger lifting from the long press
  if (e.target.classList.contains('backdrop')) return closeSheet();
  const b = e.target.closest('[data-cmd]');
  if (!b || !ctx) return;
  const r = rows[ctx.i];
  const day = getDay(r.k);
  if (b.dataset.cmd === 'set') {
    day.h[ctx.h] = +b.dataset.s;
    putDay(r.k, day);
  } else if (b.dataset.cmd === 'clearw') {
    day.w = null;
    putDay(r.k, day);
  }
  closeSheet();
  render();
});

panel.addEventListener('submit', e => {
  e.preventDefault();
  if (!ctx) return;
  const inp = $('#win');
  const raw = inp.value.trim().replace(',', '.');
  const r = rows[ctx.i];
  const day = getDay(r.k);
  if (raw === '') {
    day.w = null;
  } else {
    const v = Number(raw);
    if (!isFinite(v) || v < 50 || v > 600) { inp.classList.add('bad'); return; }
    day.w = r1(v);
  }
  putDay(r.k, day);
  closeSheet();
  render();
});


/* ================= chart ================= */
const chartView = $('#chart'), listView = $('#list'), chartbox = $('#chartbox');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BAND = 10; // target range extends this far below the target

function renderChart() {
  if (chartView.hidden) return;
  buildRows();
  const W = chartbox.clientWidth, H = chartbox.clientHeight;
  if (!W || !H) return;

  const lastI = rows.length - 1;
  const pts = rows.filter(r => !r.future && r.w != null).map(r => ({ i: r.i, w: r.w, over: r.w > r1(r.target) }));
  const ws = pts.map(p => p.w);
  const lo = Math.floor((Math.min(CONFIG.goalWeight - BAND, ...ws) - 2) / 10) * 10;
  const hi = Math.ceil((Math.max(CONFIG.startTarget, ...ws) + 2) / 5) * 5;

  const pad = { l: 34, r: 14, t: 14, b: 26 };
  const X = i => pad.l + (i / lastI) * (W - pad.l - pad.r);
  const Y = v => pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b);
  const f = n => n.toFixed(1);
  const tgt = i => rows[i].target;

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight chart">`;

  // grid + y labels
  for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) {
    s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="#20262d"/>`;
    s += `<text x="${pad.l - 6}" y="${f(Y(v) + 4)}" text-anchor="end" font-size="12" fill="#6f7a86">${v}</text>`;
  }
  // month ticks
  rows.forEach(r => {
    if (r.d.getDate() !== 1) return;
    const x = f(X(r.i));
    s += `<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${H - pad.b}" stroke="#1d2329"/>`;
    s += `<text x="${x}" y="${H - pad.b + 17}" text-anchor="middle" font-size="12" fill="#6f7a86">${MON[r.d.getMonth()]}</text>`;
  });

  // target range: corners at start, goal and end
  const keys = [...new Set([0, Math.min(goalIdx, lastI), lastI])];
  const upper = keys.map(i => `${f(X(i))},${f(Y(tgt(i)))}`);
  const lower = keys.map(i => `${f(X(i))},${f(Y(tgt(i) - BAND))}`);
  s += `<polygon points="${upper.join(' ')} ${lower.reverse().join(' ')}" fill="#1e2a35"/>`;
  s += `<polyline points="${upper.join(' ')}" fill="none" stroke="#ff6b66" stroke-width="1.25"/>`;
  s += `<polyline points="${keys.map(i => `${f(X(i))},${f(Y(tgt(i) - BAND))}`).join(' ')}" fill="none" stroke="#7fa37f" stroke-width="1.25"/>`;

  // today
  if (todayIdx >= 0 && todayIdx <= lastI) {
    const x = f(X(todayIdx));
    s += `<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${H - pad.b}" stroke="#7fb2e0" stroke-width="1" stroke-dasharray="3 4" opacity=".7"/>`;
  }

  // goal marker
  if (goalIdx <= lastI) {
    const gx = X(goalIdx), gy = Y(CONFIG.goalWeight);
    s += `<circle cx="${f(gx)}" cy="${f(gy)}" r="4" fill="#e9c46a"/>`;
    s += `<text x="${f(gx - 8)}" y="${f(gy - 9)}" text-anchor="end" font-size="13" font-weight="600" fill="#e9c46a">${shortDate(rows[goalIdx].d)} · ${CONFIG.goalWeight}</text>`;
  }

  // actual weight
  if (pts.length) {
    const line = pts.map(p => `${f(X(p.i))},${f(Y(p.w))}`).join(' ');
    s += `<polyline points="${line}" fill="none" stroke="#14181d" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<polyline points="${line}" fill="none" stroke="#f2f5f8" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round"/>`;
    const last = pts[pts.length - 1];
    s += `<circle cx="${f(X(last.i))}" cy="${f(Y(last.w))}" r="4.5" fill="${last.over ? '#ff6b66' : '#7fa37f'}" stroke="#f2f5f8" stroke-width="2"/>`;
  }
  s += '</svg>';
  chartbox.innerHTML = s;

  // latest weight vs today's target
  const last = pts[pts.length - 1];
  const tIdx = Math.min(Math.max(todayIdx, 0), lastI);
  $('#cstat').innerHTML = last
    ? `<b class="${last.over ? 'over' : ''}">${last.w.toFixed(1)}</b><span>target ${r1(tgt(tIdx)).toFixed(1)}</span>`
    : `<b>–</b><span>target ${r1(tgt(tIdx)).toFixed(1)}</span>`;
}

/* ================= views ================= */
const VIEW_KEY = CONFIG.storageKey + '.view';
function setView(v) {
  listView.hidden = v !== 'list';
  chartView.hidden = v !== 'chart';
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.view === v)));
  try { localStorage.setItem(VIEW_KEY, v); } catch {}
  if (v === 'chart') renderChart();
  else { render(); scrollToToday(); }
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => setView(t.dataset.view)));

/* ================= misc ================= */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

// new day while the app was in the background
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && keyOf(today()) !== todayKey) { render(); scrollToToday(); renderChart(); }
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { render(); renderChart(); }, 120);
});

let startView = 'list';
try { if (localStorage.getItem(VIEW_KEY) === 'chart') startView = 'chart'; } catch {}
render();
requestAnimationFrame(() => setView(startView));

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
