'use strict';

/* Bump with every release, together with VERSION in sw.js. */
const APP_VERSION = '29';
const APP_DATE = '2027-01-01';

/* ================= settings ================= */
const CONFIG = {
  start: '2027-01-01',   // first day in the app; entries before it are cleared
  startTarget: 215,      // target weight on the first day (lbs)
  goalWeight: 165,       // target weight on the goal date (lbs)
  goalDate: '2027-07-20',// target falls in a straight line to the goal; rows end here
  proteinMin: 150,       // grams; only used to turn an old protein number into a check or X
  priorStreak: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // days already in each habit chain before the start date, by habit
  longPressMs: 450,
  storageKey: 'tracker.v2',
  oldStorageKey: 'tracker.v1',
};

/* Number columns. red(v, row) says when a value is off target. */
const METRICS = [
  { key: 'w', label: 'WEIGHT', unit: '(lbs)', title: 'Weight', dec: true, min: 50, max: 600,
    fmt: v => v.toFixed(1), red: (v, r) => v > r1(r.target) },
];

const ROW_H = 46;  // keep in sync with --rh in styles.css
const DATE_W = 84; // keep in sync with --dw in styles.css

/* habit cell states */
const NONE = 0, HIT = 1, MISS = 2, SKIP = 3;

/* ================= icons ================= */
/* Habits, identified only by position and icon. */
const ICONS = [
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="16.4" text-anchor="middle" font-size="11.5" font-weight="600" font-family="Barlow Condensed, Arial Narrow, sans-serif" fill="#cfd6dd">150G</text>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="2.2" y="9.6" width="2.6" height="4.8" rx="1" fill="#cfd6dd"/>' +
    '<rect x="4.6" y="7.2" width="3.4" height="9.6" rx="1.2" fill="#cfd6dd"/>' +
    '<rect x="8" y="11" width="8" height="2" rx=".6" fill="#8b96a2"/>' +
    '<rect x="16" y="7.2" width="3.4" height="9.6" rx="1.2" fill="#cfd6dd"/>' +
    '<rect x="19.2" y="9.6" width="2.6" height="4.8" rx="1" fill="#cfd6dd"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="16.4" text-anchor="middle" font-size="12.5" font-weight="600" font-family="Barlow Condensed, Arial Narrow, sans-serif" fill="#cfd6dd">10K</text>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="7" y="8.6" width="8" height="9.6" rx="1.4" fill="#f3c25b"/>' +
    '<path d="M15 10.8h1.3a1.8 1.8 0 0 1 0 3.6H15" fill="none" stroke="#f3c25b" stroke-width="1.2"/>' +
    '<path d="M6.7 9.1c-.2-1.5 1-2.3 2.1-2 .5-1 2-1.2 2.8-.5.9-.6 2.5-.1 2.6 1.1.8.1 1.2.7 1.1 1.4z" fill="#fff"/>' +
    '<circle cx="12" cy="12" r="10.6" fill="none" stroke="#e05a52" stroke-width="1.9"/>' +
    '<line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#e05a52" stroke-width="1.9"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="16.4" text-anchor="middle" font-size="11.5" font-weight="600" font-family="Barlow Condensed, Arial Narrow, sans-serif" fill="#cfd6dd">\u226425G</text>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="16.2" text-anchor="middle" font-size="10.5" font-weight="600" font-family="Barlow Condensed, Arial Narrow, sans-serif" fill="#cfd6dd">1900</text>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<text x="12" y="14.7" text-anchor="middle" font-size="6.9" font-weight="800" font-family="system-ui, sans-serif" fill="#cfd6dd">18+</text>' +
    '<circle cx="12" cy="12" r="10.6" fill="none" stroke="#e05a52" stroke-width="1.9"/>' +
    '<line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#e05a52" stroke-width="1.9"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="6.5" y="10.5" width="11" height="8.5" rx="1.6" fill="#cfd6dd"/>' +
    '<path d="M8.8 10.5V8.2a3.2 3.2 0 0 1 6.4 0v2.3" fill="none" stroke="#cfd6dd" stroke-width="1.8"/>' +
    '<circle cx="12" cy="14.6" r="1.3" fill="#14181d"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<rect x="8.3" y="4.9" width="7.4" height="14.2" rx="1.6" fill="#cfd6dd"/>' +
    '<rect x="9.2" y="6.5" width="5.6" height="10.4" rx=".5" fill="#5f87ad"/>' +
    '<circle cx="12" cy="12" r="10.6" fill="none" stroke="#e05a52" stroke-width="1.9"/>' +
    '<line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#e05a52" stroke-width="1.9"/>' +
  '</svg>',
  '<svg viewBox="0 0 24 24">' +
    '<path d="M3.6 10.6C4 5.9 9.2 3.3 14.1 4.3c4.8 1 6.9 4.8 5.6 8.8-1 3.3-2 7.2-6.6 7.3-3.1.1-4.8-1.9-6.7-3.4-2-1.7-3-3.3-2.8-6.4z" fill="#8a3427" stroke="#efd2b2" stroke-width="1.7"/>' +
    '<path d="M7.6 9.4c2.1-1 3.7.5 5.8-.5M8.6 13.6c1.9-.6 3.1.6 5.2-.2" stroke="#c9786a" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '<circle cx="15.8" cy="14.3" r="2" fill="#f6ead8"/>' +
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

const TARGET_ICON = '<svg viewBox="0 0 24 24" aria-label="Target"><circle cx="12" cy="12" r="8.5" fill="none" stroke="#cfd6dd" stroke-width="1.8"/>' +
  '<circle cx="12" cy="12" r="4.6" fill="none" stroke="#cfd6dd" stroke-width="1.8"/><circle cx="12" cy="12" r="1.6" fill="#ff6b66"/></svg>';
const WEIGHT_ICON = '<svg viewBox="0 0 24 24" aria-label="Weight"><rect x="3.5" y="4.5" width="17" height="15" rx="4" fill="none" stroke="#cfd6dd" stroke-width="1.8"/>' +
  '<path d="M8.4 10.6a3.6 3.6 0 0 1 7.2 0" fill="none" stroke="#cfd6dd" stroke-width="1.8" stroke-linecap="round"/><path d="M12 10.6l1.8-2" stroke="#ff6b66" stroke-width="1.6" stroke-linecap="round"/></svg>';

/* Screen order of the columns after Target. Habits are stored by index in ICONS;
   this only decides where each one is shown. */
const PAGES = [
  [{ t: 1 }, { m: 'w' }, { h: 3 }, { h: 9 }, { h: 2 }, { h: 1 }], // swipe left for the next page
  [{ h: 5 }, { h: 0 }, { h: 4 }, { h: 6 }, { h: 7 }, { h: 8 }],
];
/* Short text labels shown instead of the icon, by habit index. */
const LABELS = { 5: 'CAL', 0: 'PROT', 4: 'CARB', 6: 'NP', 7: 'NF', 8: 'PH' };
const habitHead = h => LABELS[h] ? `<span class="htext">${LABELS[h]}</span>` : ICONS[h];
const HABIT_ORDER = PAGES.flat().filter(c => 'h' in c).map(c => c.h);
const colWidth = c => ('h' in c ? 'minmax(0, .82fr)' : 'minmax(0, 1.15fr)');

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
// { "YYYY-MM-DD": { w, cal: number|null, h: [state, ...] } }  (one state per habit)
let data = load();

function load() {
  try {
    const cur = localStorage.getItem(CONFIG.storageKey);
    if (cur) {
      const d = JSON.parse(cur) || {};
      let changed = false;
      for (const k in d) if (k < CONFIG.start) { delete d[k]; changed = true; }
      // one-time change of layout: protein moves from a number to the first habit column
      if (localStorage.getItem(CONFIG.storageKey + '.layout') !== '3') {
        for (const k in d) {
          const day = d[k];
          const h = Array.isArray(day.h) ? day.h : [];
          const p = typeof day.pro === 'number' ? (day.pro >= CONFIG.proteinMin ? HIT : MISS) : NONE;
          day.h = [p, ...h.slice(0, 3)];
          delete day.pro;
        }
        localStorage.setItem(CONFIG.storageKey + '.layout', '3');
        changed = true;
      }
      if (changed) localStorage.setItem(CONFIG.storageKey, JSON.stringify(d));
      return d;
    }
    // one-time move from the old layout: keep weights, drop the old habits
    const old = JSON.parse(localStorage.getItem(CONFIG.oldStorageKey) || 'null');
    const out = {};
    if (old) for (const k in old) {
      if (k >= CONFIG.start && old[k] && typeof old[k].w === 'number') out[k] = { w: old[k].w };
    }
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(out));
    localStorage.setItem(CONFIG.storageKey + '.layout', '3');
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

/* A number column as chain states: met = hit, missed = miss, blank past day = skip. */
function effMetric(r, m) {
  if (r.future) return -1;
  const v = r[m.key];
  if (v == null) return r.past ? SKIP : NONE;
  return m.red(v, r) ? MISS : HIT;
}

/* Chain: a hit links to the next hit when only skips lie between. */
function chainOf(state, prior = 0) {
  const n = rows.length;
  const up = new Array(n).fill(false), dn = new Array(n).fill(false);
  const st = rows.map(state);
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
  if (prior > 0) {
    let j = 0;
    while (j < n && st[j] === SKIP) j++;
    if (j < n && st[j] === HIT) {
      for (let m = 0; m < j; m++) up[m] = dn[m] = true;
      up[j] = true;
    }
  }
  return { up, dn };
}

function streakOf(state, prior = 0) {
  let count = 0;
  for (let i = Math.min(todayIdx, rows.length - 1); i >= 0; i--) {
    const s = state(rows[i]);
    if (s === HIT) count++;
    else if (s === SKIP || s === NONE) continue; // NONE only happens on today
    else return count;
  }
  return count + prior; // unbroken back to the start
}

const chain = h => chainOf(r => eff(r, h), CONFIG.priorStreak[h] || 0);
const streak = h => streakOf(r => eff(r, h), CONFIG.priorStreak[h] || 0);

/* ================= render ================= */
const $ = s => document.querySelector(s);
const scroller = $('#scroller');

function render() {
  const keepTop = scroller.scrollTop, keepLeft = scroller.scrollLeft;
  const pw = Math.max(240, $('.app').clientWidth - DATE_W);
  document.documentElement.style.setProperty('--pw', pw + 'px');
  buildRows();
  const chains = ICONS.map((_, h) => chain(h));
  const tpl = PAGES.map(p => p.map(colWidth).join(' '));

  // header
  let html = '<div class="head"><div class="corner" data-act="info">DATE<span class="dots"><i class="on"></i><i></i></span></div>';
  PAGES.forEach((page, pi) => {
    html += `<div class="grid page" style="grid-template-columns: ${tpl[pi]}">`;
    page.forEach(col => {
      if (col.t) { html += `<div class="hicon">${TARGET_ICON}<span class="streak">lbs</span></div>`; return; }
      if (col.m) { html += `<div class="hicon">${WEIGHT_ICON}<span class="streak">lbs</span></div>`; return; }
      const s = streak(col.h);
      html += `<div class="hicon">${habitHead(col.h)}<span class="streak${s ? ' live' : ''}">${s}</span></div>`;
    });
    html += '</div>';
  });
  html += '</div>';

  // rows
  rows.forEach((r, i) => {
    const cls = (r.today ? ' today' : r.future ? ' future' : '') + (r.goal ? ' goal' : '') + (i === 0 ? ' start' : '');
    const tgt = r1(r.target);
    html += `<div class="row${cls}">`;
    html += i === 0
      ? `<div class="date"><span class="startdate"><small>START</small><span><b>${DOW[r.d.getDay()]}</b>${shortDate(r.d)}</span></span></div>`
      : `<div class="date"><b>${DOW[r.d.getDay()]}</b>${shortDate(r.d)}</div>`;
    PAGES.forEach((page, pi) => {
      html += `<div class="grid" style="grid-template-columns: ${tpl[pi]}">`;
      if (r.future && r.goal && pi === 0) {
        html += `<div class="c tgt">${tgt.toFixed(1)}</div><div class="c"></div>`;
        html += `<div class="goaltag">${FLAG}GOAL ${CONFIG.goalWeight}</div></div>`;
        return;
      }
      page.forEach(col => {
        if (col.t) { html += `<div class="c tgt">${r.goal && !r.future ? FLAG : ''}${tgt.toFixed(1)}</div>`; return; }
        if (col.m) {
          const m = METRICS.find(x => x.key === col.m);
          const v = r[m.key];
          if (r.future) { html += '<div class="c"></div>'; return; }
          const attrs = `data-act="m" data-m="${m.key}" data-i="${i}"`;
          if (v == null) html += `<div class="c num none" ${attrs}>-</div>`;
          else html += `<div class="c num${m.red(v, r) ? ' over' : ''}" ${attrs}>${m.fmt(v)}</div>`;
          return;
        }
        const h = col.h;
        if (r.future) { html += '<div class="c hb"></div>'; return; }
        const c = chains[h];
        const s = eff(r, h);
        const k = (c.up[i] ? ' up' : '') + (c.dn[i] ? ' dn' : '');
        const mark = s > 0 ? `<span class="mark${s === SKIP && r.h[h] === NONE ? ' auto' : ''}">${MARK[s]}</span>` : '';
        html += `<div class="c hb${k}" data-act="h" data-i="${i}" data-h="${h}">${mark}</div>`;
      });
      html += '</div>';
    });
    html += '</div>';
  });

  scroller.innerHTML = html;
  scroller.scrollTop = keepTop;
  scroller.scrollLeft = keepLeft;
  updateDots();
}

function updateDots() {
  const pw = $('.app').clientWidth - DATE_W;
  const p = scroller.scrollLeft > pw / 2 ? 1 : 0;
  scroller.querySelectorAll('.corner .dots i').forEach((d, i) => d.classList.toggle('on', i === p));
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
    else if (el.dataset.act === 'info') openInfo();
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
scroller.addEventListener('scroll', () => { if (lp && !lp.fired) clearLp(); updateDots(); }, { passive: true });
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
  openSheet(`<h3>${habitHead(h)}<span>${DOW[r.d.getDay()]} ${shortDate(r.d)}</span></h3><div class="opts">${opts}</div>`);
}

function openInfo() {
  ctx = { info: true };
  const d = parseKey(APP_DATE);
  const days = Object.keys(data).length;
  openSheet(
    `<h3><span>Tracker</span><span class="sub">Version ${APP_VERSION}</span></h3>
    <div class="info">
      <div><span>Released</span><b>${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}</b></div>
      <div><span>Days logged</span><b>${days}</b></div>
      <div><span>Goal</span><b>${CONFIG.goalWeight} by ${shortDate(parseKey(CONFIG.goalDate))}</b></div>
      <div class="diag"><span>Screen</span><b>${screenInfo.innerH}/${screenInfo.screenH}/${screenInfo.lvh} ${screenInfo.standalone ? 'app' : 'web'}${screenInfo.strip ? ' strip' : ''}</b></div>
    </div>
    <div class="btns">
      <button type="button" data-cmd="cancel">Close</button>
      <button type="button" class="primary" data-cmd="update">Check for updates</button>
    </div>`);
}

async function checkForUpdate() {
  toast('Checking…');
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  } catch {}
  location.reload();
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
  if (ctx.info) {
    closeSheet();
    if (b.dataset.cmd === 'update') checkForUpdate();
    return;
  }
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

let view = null;      // visible window in day indexes: { a, b }
let preset = '1M';    // quick range in effect, or null after a manual pan/zoom
let tipIdx = null;    // day whose details are showing
const MIN_SPAN = 6;   // narrowest zoom: one week

const PRESET_DAYS = { '1W': 7, '1M': 30, '3M': 90 };

function clampView(a, b) {
  const lastI = rows.length - 1;
  let span = Math.min(Math.max(b - a, MIN_SPAN), lastI);
  a = Math.min(Math.max(a, 0), lastI - span);
  return { a, b: a + span };
}

function presetView(p) {
  const lastI = rows.length - 1;
  if (p === 'ALL') return { a: 0, b: lastI };
  const span = PRESET_DAYS[p] - 1;
  const t = Math.min(Math.max(todayIdx, 0), lastI);
  const end = t + Math.max(1, Math.round(span * 0.12)); // a little room past today
  return clampView(end - span, end);
}

function niceStep(range) {
  for (const s of [0.5, 1, 2, 5, 10, 20]) if (range / s <= 7) return s;
  return 50;
}

let geom = null; // last drawn layout, for gestures

function renderChart() {
  if (chartView.hidden) return;
  buildRows();
  const W = chartbox.clientWidth, H = chartbox.clientHeight;
  if (!W || !H) return;
  const lastI = rows.length - 1;
  if (!view) view = presetView(preset || '1M');
  view = clampView(view.a, view.b);
  const { a, b } = view;
  const span = b - a;

  const tgt = i => rows[i].target;
  const pts = rows.filter(r => !r.future && r.w != null).map(r => ({ i: r.i, w: r.w, over: r.w > r1(r.target) }));

  // fit the weight axis to what is on screen
  const i0 = Math.max(0, Math.floor(a)), i1 = Math.min(lastI, Math.ceil(b));
  const vis = [tgt(i0), tgt(i1), tgt(i0) - BAND, tgt(i1) - BAND];
  pts.forEach(p => { if (p.i >= i0 && p.i <= i1) vis.push(p.w); });
  let vmin = Math.min(...vis), vmax = Math.max(...vis);
  const step = niceStep(vmax - vmin + 2);
  const room = Math.max(0.5, (vmax - vmin) * 0.04);
  const lo = Math.floor((vmin - room) / step) * step;
  const hi = Math.ceil((vmax + room) / step) * step;

  const pad = { l: 38, r: 14, t: 12, b: 26 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const wph = ph;
  const base = pad.t + ph;
  const X = i => pad.l + (i - a) / span * pw;
  const Y = v => pad.t + (hi - v) / (hi - lo) * wph;
  const f = n => n.toFixed(1);
  geom = { pad, pw, X };

  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight chart">`;
  s += `<defs><clipPath id="plot"><rect x="${pad.l}" y="${pad.t - 6}" width="${pw}" height="${wph + 12}"/></clipPath>` +
       `<clipPath id="full"><rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;

  // weight gridlines
  for (let v = lo; v <= hi + 1e-9; v += step) {
    s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="#20262d"/>`;
    s += `<text x="${pad.l - 6}" y="${f(Y(v) + 4)}" text-anchor="end" font-size="12" fill="#6f7a86">${step < 1 ? v.toFixed(1) : v}</text>`;
  }

  // date ticks: months when zoomed out, then weeks, then days
  const dayStep = span <= 10 ? 1 : span <= 21 ? 2 : 0;
  s += '<g clip-path="url(#full)">';
  let labels = '';
  for (let i = i0; i <= i1; i++) {
    const d = rows[i].d;
    let lab = null;
    if (span > 75) { if (d.getDate() === 1) lab = MON[d.getMonth()]; }
    else if (!dayStep) { if (d.getDay() === 1) lab = shortDate(d); }
    else if ((i - i0) % dayStep === 0) lab = shortDate(d);
    if (lab == null) continue;
    const x = X(i);
    s += `<line x1="${f(x)}" x2="${f(x)}" y1="${pad.t}" y2="${H - pad.b}" stroke="#1d2329"/>`;
    if (x >= pad.l + 12 && x <= W - pad.r - 14) labels += `<text x="${f(x)}" y="${H - pad.b + 17}" text-anchor="middle" font-size="12" fill="#6f7a86">${lab}</text>`;
  }

  // today
  if (todayIdx >= 0 && todayIdx <= lastI) {
    const x = f(X(todayIdx));
    s += `<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${base}" stroke="#7fb2e0" stroke-width="1" stroke-dasharray="3 4" opacity=".7"/>`;
  }
  s += '</g>';

  s += '<g clip-path="url(#plot)">';

  // target range
  const keys = [...new Set([0, Math.min(goalIdx, lastI), lastI])];
  const upper = keys.map(i => `${f(X(i))},${f(Y(tgt(i)))}`);
  const lower = keys.map(i => `${f(X(i))},${f(Y(tgt(i) - BAND))}`);
  s += `<polygon points="${upper.join(' ')} ${lower.slice().reverse().join(' ')}" fill="#1e2a35"/>`;
  s += `<polyline points="${upper.join(' ')}" fill="none" stroke="#ff6b66" stroke-width="1.25" stroke-dasharray="5 4" opacity=".85"/>`;
  s += `<polyline points="${lower.join(' ')}" fill="none" stroke="#7fa37f" stroke-width="1.25" stroke-dasharray="5 4" opacity=".85"/>`;


  // goal marker
  if (goalIdx <= lastI) {
    const gx = X(goalIdx), gy = Y(CONFIG.goalWeight);
    s += `<circle cx="${f(gx)}" cy="${f(gy)}" r="4" fill="#e9c46a"/>`;
    s += `<text x="${f(gx - 8)}" y="${f(gy - 9)}" text-anchor="end" font-size="13" font-weight="600" fill="#e9c46a">${shortDate(rows[goalIdx].d)} · ${CONFIG.goalWeight}</text>`;
  }

  // actual weight
  const showDots = span <= 45;
  if (pts.length) {
    const line = pts.map(p => `${f(X(p.i))},${f(Y(p.w))}`).join(' ');
    s += `<polyline points="${line}" fill="none" stroke="#14181d" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<polyline points="${line}" fill="none" stroke="#f2f5f8" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round"/>`;
    const last = pts[pts.length - 1];
    pts.forEach(p => {
      if (p.i < i0 - 1 || p.i > i1 + 1) return;
      const isLast = p === last, sel = p.i === tipIdx;
      if (showDots || isLast || sel) {
        const r = sel ? 6 : isLast ? 4.5 : 3.2;
        s += `<circle cx="${f(X(p.i))}" cy="${f(Y(p.w))}" r="${r}" fill="${p.over ? '#ff6b66' : '#7fa37f'}" stroke="#f2f5f8" stroke-width="${sel || isLast ? 2 : 1.5}"/>`;
      }
    });
  }
  s += '</g>' + labels + '</svg>';
  chartbox.innerHTML = s + '<div id="tip" class="tip" hidden></div>';

  // header: the dates on screen, latest weight vs today's target
  const d0 = rows[i0].d, d1 = rows[i1].d;
  $('#crange').textContent = `${MON[d0.getMonth()]} ${d0.getDate()} – ${MON[d1.getMonth()]} ${d1.getDate()}`;
  const last = pts[pts.length - 1];
  const tIdx = Math.min(Math.max(todayIdx, 0), lastI);
  $('#cstat').innerHTML = last
    ? `<b class="${last.over ? 'over' : ''}">${last.w.toFixed(1)}</b><span>target ${r1(tgt(tIdx)).toFixed(1)}</span>`
    : `<b>–</b><span>target ${r1(tgt(tIdx)).toFixed(1)}</span>`;
  document.querySelectorAll('.rng').forEach(btn => btn.classList.toggle('on', btn.dataset.r === preset));

  if (tipIdx != null) showTip(tipIdx, X, Y, W);
}

function showTip(i, X, Y, W) {
  const r = rows[i];
  if (!r || r.future) return;
  const tip = $('#tip');
  const line = (label, m) => {
    const v = r[m.key];
    return `<div><span>${label}</span><b class="${v != null && m.red(v, r) ? 'over' : ''}">${v == null ? '-' : m.fmt(v)}</b></div>`;
  };
  tip.innerHTML = `<h4>${DOW[r.d.getDay()]} ${shortDate(r.d)}</h4>` +
    line('Weight', METRICS[0]) +
    `<div><span>Target</span><b>${r1(r.target).toFixed(1)}</b></div>` +

    `<div class="tiph">${HABIT_ORDER.map(h => {
      const svg = habitHead(h);
      const s = eff(r, h);
      return `<span>${svg}<b class="${s === MISS ? 'over' : ''}">${s === HIT ? '✓' : s === MISS ? '✗' : '–'}</b></span>`;
    }).join('')}</div>`;
  tip.hidden = false;
  const x = X(i), y = r.w != null ? Y(r.w) : geom.pad.t + 20;
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let left = Math.min(Math.max(x - tw / 2, 6), W - tw - 6);
  let top = y - th - 14;
  if (top < 4) top = y + 14;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}

/* ---- chart gestures: drag to pan, pinch to zoom, tap a dot, double-tap to reset ---- */
const ptrs = new Map();
let gest = null, lastTap = { t: 0, x: 0, y: 0 }, raf = 0;

function redraw() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; renderChart(); });
}
function dayAt(px) { return view.a + (px - geom.pad.l) / geom.pw * (view.b - view.a); }

chartbox.addEventListener('pointerdown', e => {
  try { chartbox.setPointerCapture(e.pointerId); } catch {}
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const rect = chartbox.getBoundingClientRect();
  if (ptrs.size === 1) {
    gest = { kind: 'pan', x0: e.clientX, y0: e.clientY, t0: performance.now(), v0: { ...view }, moved: false, rect };
  } else if (ptrs.size === 2) {
    const [p, q] = [...ptrs.values()];
    const cx = (p.x + q.x) / 2 - rect.left;
    gest = { kind: 'pinch', d0: Math.abs(p.x - q.x) || 1, day: dayAt(cx), frac: (cx - geom.pad.l) / geom.pw, v0: { ...view }, moved: true, rect };
  }
});

chartbox.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId) || !gest) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gest.kind === 'pan' && ptrs.size === 1) {
    const dx = e.clientX - gest.x0;
    if (!gest.moved && Math.hypot(dx, e.clientY - gest.y0) < 8) return;
    gest.moved = true;
    const span = gest.v0.b - gest.v0.a;
    const shift = -dx / geom.pw * span;
    view = clampView(gest.v0.a + shift, gest.v0.b + shift);
  } else if (gest.kind === 'pinch' && ptrs.size === 2) {
    const [p, q] = [...ptrs.values()];
    const d = Math.abs(p.x - q.x) || 1;
    const span = (gest.v0.b - gest.v0.a) * gest.d0 / d;
    const cx = (p.x + q.x) / 2 - gest.rect.left;
    const frac = (cx - geom.pad.l) / geom.pw;
    const s = Math.min(Math.max(span, MIN_SPAN), rows.length - 1);
    view = clampView(gest.day - frac * s, gest.day - frac * s + s);
  } else return;
  preset = null;
  tipIdx = null;
  redraw();
});

function endPointer(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (gest && gest.kind === 'pan' && !gest.moved && e.type === 'pointerup' && performance.now() - gest.t0 < 350) {
    const x = e.clientX - gest.rect.left, y = e.clientY - gest.rect.top;
    const now = performance.now();
    if (now - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) {
      // double-tap: back to the whole run
      preset = 'ALL'; view = presetView('ALL'); tipIdx = null; lastTap.t = 0;
      redraw();
    } else {
      lastTap = { t: now, x, y };
      tapAt(x, y);
    }
  }
  if (ptrs.size === 1) {
    // one finger left after a pinch: carry on panning from here
    const [p] = [...ptrs.values()];
    gest = { kind: 'pan', x0: p.x, y0: p.y, t0: 0, v0: { ...view }, moved: true, rect: chartbox.getBoundingClientRect() };
  } else if (ptrs.size === 0) gest = null;
}
chartbox.addEventListener('pointerup', endPointer);
chartbox.addEventListener('pointercancel', endPointer);

function tapAt(x, y) {
  // nearest weigh-in within reach of the finger
  let best = null, bestD = 28;
  const span = view.b - view.a;
  rows.forEach(r => {
    const has = METRICS.some(m => r[m.key] != null) || r.h.some(s => s !== NONE);
    if (r.future || !has || r.i < view.a - 1 || r.i > view.b + 1) return;
    const px = geom.X(r.i);
    const dx = Math.abs(px - x);
    if (dx < bestD) { bestD = dx; best = r.i; }
  });
  tipIdx = best === tipIdx ? null : best;
  renderChart();
}

document.querySelectorAll('.rng').forEach(btn => btn.addEventListener('click', () => {
  preset = btn.dataset.r;
  view = presetView(preset);
  tipIdx = null;
  renderChart();
}));

/* ================= views ================= */
const VIEW_KEY = CONFIG.storageKey + '.view';
function setView(v) {
  listView.hidden = v !== 'list';
  chartView.hidden = v !== 'chart';
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.view === v)));
  try { localStorage.setItem(VIEW_KEY, v); } catch {}
  if (v === 'chart') { preset = '1M'; view = null; tipIdx = null; renderChart(); }
  else { render(); scrollToToday(); }
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => setView(t.dataset.view)));

/* ================= screen size ================= */
// A Home Screen app on iPhone can get a window shorter than the screen, leaving a
// strip under the app. The page behind is the footer's color, so the strip reads as
// part of the footer; in that case the footer needs no extra room for the home bar.
const screenInfo = {};
function fitScreen() {
  const standalone = navigator.standalone === true ||
    matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  const screenH = innerHeight >= innerWidth ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const lvh = probe.offsetHeight;
  probe.remove();
  const strip = standalone && (screenH - innerHeight > 20 || lvh - innerHeight > 20);
  document.documentElement.classList.toggle('short-window', strip);
  Object.assign(screenInfo, { standalone, screenH, innerH: innerHeight, lvh, strip });
}
fitScreen();
addEventListener('resize', fitScreen);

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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  });
  // check for a new version whenever the app comes back to the screen
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
  });
}
