'use strict';

/* ================= settings ================= */
const CONFIG = {
  start: '2026-12-15',   // first day in the app
  startTarget: 215,      // target weight on the first day (lbs)
  goalWeight: 165,       // target weight on the goal date (lbs)
  goalDate: '2027-07-20',// target falls in a straight line to the goal; rows end here
  calMax: 1900,          // calories above this are red
  proteinMin: 170,       // protein (g) below this is red
  stepsMin: 10000,       // steps below this are red
  priorStreak: [0],      // days already in each chain before the start date, by column
  longPressMs: 450,
  storageKey: 'tracker.v2',
  oldStorageKey: 'tracker.v1',
};

/* Number columns. red(v, row) says when a value is off target. */
const METRICS = [
  { key: 'w', label: 'WEIGHT', unit: '(lbs)', title: 'Weight', dec: true, min: 50, max: 600,
    fmt: v => v.toFixed(1), red: (v, r) => v > r1(r.target) },
  { key: 'cal', label: 'CAL', unit: '(kcal)', title: 'Calories', min: 0, max: 20000,
    fmt: v => String(v), red: v => v > CONFIG.calMax },
  { key: 'pro', label: 'PROT', unit: '(g)', title: 'Protein (g)', min: 0, max: 1000,
    fmt: v => String(v), red: v => v < CONFIG.proteinMin },
  { key: 'steps', label: 'STEPS', unit: '', title: 'Steps', min: 0, max: 200000,
    fmt: v => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v), red: v => v < CONFIG.stepsMin },
];

const ROW_H = 46;  // keep in sync with --rh in styles.css

/* habit cell states */
const NONE = 0, HIT = 1, MISS = 2, SKIP = 3;

/* ================= icons ================= */
/* Habits, identified only by position and icon. */
const ICONS = [
  '<svg viewBox="0 0 24 24">' +
    '<rect x="2.2" y="9.6" width="2.6" height="4.8" rx="1" fill="#cfd6dd"/>' +
    '<rect x="4.6" y="7.2" width="3.4" height="9.6" rx="1.2" fill="#cfd6dd"/>' +
    '<rect x="8" y="11" width="8" height="2" rx=".6" fill="#8b96a2"/>' +
    '<rect x="16" y="7.2" width="3.4" height="9.6" rx="1.2" fill="#cfd6dd"/>' +
    '<rect x="19.2" y="9.6" width="2.6" height="4.8" rx="1" fill="#cfd6dd"/>' +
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
// { "YYYY-MM-DD": { w, cal, pro, steps: number|null, h: [state, ...] } }  (one state per habit)
let data = load();

function load() {
  try {
    const cur = localStorage.getItem(CONFIG.storageKey);
    if (cur) return JSON.parse(cur) || {};
    // one-time move from the old layout: keep weights, drop the old habits
    const old = JSON.parse(localStorage.getItem(CONFIG.oldStorageKey) || 'null');
    const out = {};
    if (old) for (const k in old) {
      if (k >= CONFIG.start && old[k] && typeof old[k].w === 'number') out[k] = { w: old[k].w };
    }
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(out));
    localStorage.removeItem(CONFIG.oldStorageKey);
    localStorage.removeItem(CONFIG.oldStorageKey + '.view');
    return out;
  } catch { return {}; }
}
function save() {
  try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(data)); }
  catch { toast('Could not save'); }
}
function getDay(k) {
  const d = data[k] || {};
  const day = { h: Array.isArray(d.h) ? d.h.slice(0, ICONS.length) : [] };
  METRICS.forEach(m => { day[m.key] = typeof d[m.key] === 'number' ? d[m.key] : null; });
  return day;
}
function putDay(k, d) {
  while (d.h.length < ICONS.length) d.h.push(NONE);
  if (METRICS.every(m => d[m.key] == null) && d.h.every(s => s === NONE)) delete data[k];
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
  goalIdx = daysBetween(start, parseKey(CONFIG.goalDate));
  const last = Math.max(todayIdx, goalIdx);
  rows = [];
  for (let i = 0; i <= last; i++) {
    const d = addDays(start, i);
    const k = keyOf(d);
    const day = getDay(k);
    rows.push({
      i, d, k,
      target: Math.max(CONFIG.goalWeight, CONFIG.startTarget - (CONFIG.startTarget - CONFIG.goalWeight) * i / goalIdx),
      goal: i === goalIdx,
      ...Object.fromEntries(METRICS.map(m => [m.key, day[m.key]])),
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
  html += '<div class="lbl">TARGET<small>(lbs)</small></div>';
  METRICS.forEach(m => { html += `<div class="lbl">${m.label}<small>${m.unit || '&nbsp;'}</small></div>`; });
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
      html += '<div class="c"></div>';
      html += `<div class="goaltag">${FLAG}GOAL ${CONFIG.goalWeight}</div>`;
      html += '</div></div>';
      return;
    }
    METRICS.forEach(m => {
      const v = r[m.key];
      if (r.future) html += '<div class="c"></div>';
      else if (v == null) html += `<div class="c num none" data-act="m" data-m="${m.key}" data-i="${i}">-</div>`;
      else html += `<div class="c num${m.red(v, r) ? ' over' : ''}" data-act="m" data-m="${m.key}" data-i="${i}">${m.fmt(v)}</div>`;
    });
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
    else if (el.dataset.act === 'm') openNumber(+el.dataset.i, el.dataset.m);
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

function openNumber(i, key) {
  const r = rows[i];
  const m = METRICS.find(x => x.key === key);
  ctx = { i, key };
  const v = r[key];
  const sub = key === 'w' ? `target ${r1(r.target).toFixed(1)}` : '';
  openSheet(
    `<form class="wform">
      <h3><span>${m.title} · ${DOW[r.d.getDay()]} ${shortDate(r.d)}</span><span class="sub">${sub}</span></h3>
      <input id="win" type="text" inputmode="${m.dec ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" placeholder="-" value="${v != null ? (m.dec ? v.toFixed(1) : v) : ''}">
      <div class="btns">
        <button type="button" data-cmd="cancel">Cancel</button>
        <button type="button" data-cmd="clearm">Clear</button>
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
  } else if (b.dataset.cmd === 'clearm') {
    day[ctx.key] = null;
    putDay(r.k, day);
  }
  closeSheet();
  render();
});

panel.addEventListener('submit', e => {
  e.preventDefault();
  if (!ctx) return;
  const inp = $('#win');
  const m = METRICS.find(x => x.key === ctx.key);
  const raw = m.dec ? inp.value.trim().replace(',', '.') : inp.value.trim().replace(/[,\s]/g, '');
  const r = rows[ctx.i];
  const day = getDay(r.k);
  if (raw === '') {
    day[m.key] = null;
  } else {
    const v = Number(raw);
    if (!isFinite(v) || v < m.min || v > m.max) { inp.classList.add('bad'); return; }
    day[m.key] = m.dec ? r1(v) : Math.round(v);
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
