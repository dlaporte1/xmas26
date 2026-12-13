// Christmas 2026 itinerary – app logic (advent-calendar layout).
// All personal content lives in Firebase behind the family PIN, not in this file.

const SLOTS = {
  allday: { label: 'All day', icon: '📅', order: 0 },
  morning: { label: 'Morning', icon: '🌅', order: 1 },
  afternoon: { label: 'Afternoon', icon: '☀️', order: 2 },
  evening: { label: 'Evening', icon: '🌙', order: 3 },
};
const SLOT_KEYS = ['morning', 'afternoon', 'evening'];
const MODES = {
  big: { label: 'Big day', short: 'Big', icon: '🚀' },
  easy: { label: 'Easy day', short: 'Easy', icon: '🌿' },
  home: { label: 'Home day', short: 'Home', icon: '🏠' },
};
const CATS = {
  trains: { label: 'Trains', icon: '🚂' },
  lights: { label: 'Lights', icon: '✨' },
  sf: { label: 'San Francisco', icon: '🌉' },
  wine: { label: 'Wine & beer', icon: '🍷' },
  views: { label: 'Views & nature', icon: '🌲' },
  kids: { label: 'Kids & museums', icon: '🧸' },
  local: { label: 'Close to home', icon: '🏡' },
  custom: { label: 'Family ideas', icon: '💡' },
};
const PACKING = [
  'Layers: Bay Area December days are usually mild (roughly 50–60°F) but evenings get chilly, especially by the coast.',
  'A waterproof jacket – December is part of the rainy season here.',
  'Comfy walking shoes that can cope with a muddy trail or wet rocks.',
  'A warm hat and gloves for the evening light shows and train rides.',
  'Sunglasses – the winter sun can still be bright.',
  'A small day bag for snacks, water and spare layers on the big days out.',
];
const HOME = { lat: 37.5485, lng: -121.9886 }; // Fremont city centre, for weather
const FAR_KM = 45;
const HEAVY_IMG = new Set(['cal-academy', 'wine-livermore']); // very large photos – use the illustrated tile

// One-time upgrades: turn family-added ideas into full entries. Public info only.
const PATCH_IDEAS = [{
  id: 'crippsmas',
  match: /cripps/i,
  data: {
    name: 'Crippsmas Place lights, Fremont', emoji: '🎄', cat: 'lights', slot: 'evening', fit: ['easy', 'home'],
    drive: 'In Fremont (Cripps Place / Wellington Place)', kids: true, grownups: true,
    booking: 'Free – donations to charity welcome',
    when: 'Lights on about 6–10 PM nightly, through Christmas night',
    desc: "A Fremont tradition since the 1960s: dozens of neighbouring homes on several streets around Cripps Place and Wellington Place go all-out with lights and giant cartoon cut-outs. It began as a fundraiser for the Leukemia & Lymphoma Society and still raises money for charity. Santa and music visit on some evenings.",
    tips: ['Walk round rather than drive – it is best on foot with the boys.', 'Candy canes are handed out to visitors.', 'Busiest on weekends close to Christmas – park a street or two away and walk in.', "Check the Crippsmas Place website or Facebook group for Santa and music nights."],
    url: null, img: null, mapq: 'Wellington Place, Fremont, CA', lat: null, lng: null, suggest: '2026-12-24', order: 50,
    avail: { to: '2026-12-25', msg: 'is lit until Christmas night (25 Dec)' },
  },
}, {
  id: 'faction',
  match: null,
  data: {
    name: 'Faction Brewing, Alameda Point', emoji: '🍺', cat: 'wine', slot: 'afternoon', fit: ['easy'],
    drive: '~40 min (Alameda)', kids: true, grownups: true,
    booking: 'No booking needed',
    when: 'Usually Wed–Thu 2–9 PM, Fri–Sat noon–9 PM, Sun noon–7 PM; closed Mon & Tue – check holiday hours',
    desc: 'A brewery in an old Navy helicopter hangar at Alameda Point, with a huge patio looking straight across the water at the San Francisco skyline and Bay Bridge. Families and kids are welcome – there is room to run and scooter, Skee-Ball, and food trucks.',
    tips: ['Lovely around sunset (about 5 PM) – the city lights come on across the Bay.', 'Food trucks on site; reports differ on outside food, so check first.', 'Usually closed Mondays and Tuesdays.'],
    url: 'https://www.factionbrewing.com', img: null, mapq: 'Faction Brewing, 2501 Monarch St, Alameda, CA', lat: null, lng: null, suggest: '2026-12-27', order: 51,
    avail: { weekdays: { days: [1, 2], msg: 'is usually closed on Mondays and Tuesdays' } },
  },
}, {
  id: 'spark-sj',
  match: null,
  data: {
    name: 'SPARK Social San José (food trucks)', emoji: '🌮', cat: 'local', slot: 'afternoon', fit: ['easy', 'big'],
    drive: '~25 min (downtown San José, near SAP Center)', kids: true, grownups: true,
    booking: 'No booking needed',
    when: 'Lunch and evenings – check opening hours (especially Christmas Eve)',
    desc: 'An outdoor food truck park near the SAP Center with a rotating line-up of local food trucks, a full bar, mini golf, fire pits and live music. Plenty of choice for everyone and space for the boys.',
    tips: ['Handy lunch stop on the way to Santa Cruz or Henry Cowell via Highway 17.', 'About a mile from Christmas in the Park – easy to pair for an evening.', 'Fire pits help on a chilly evening.'],
    url: 'https://sparksocialsf.com/eat-and-drink-san-jose', img: null, mapq: '140 S Montgomery St, San Jose, CA', lat: null, lng: null, suggest: '2026-12-23', order: 52,
    avail: {},
  },
}];
let patching = false;
async function applyPatches() {
  if (patching || !S.meta || !S.ideasLoaded) return;
  const done = S.meta.patches || [];
  const todo = PATCH_IDEAS.filter(p => !done.includes(p.id));
  if (!todo.length) return;
  patching = true;
  try {
    for (const p of todo) {
      const data = { ...p.data };
      const custom = p.match ? Object.values(S.ideas).find(i => i.cat === 'custom' && p.match.test(i.name || '')) : null;
      if (custom) { data.day = custom.day || ''; data.slot = custom.slot || data.slot; data.addedBy = custom.addedBy || null; }
      else if (!S.ideas[p.id]) { data.day = ''; }
      else { data.day = S.ideas[p.id].day || ''; }
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(data.mapq)}`);
        const j = await r.json();
        if (j[0]) { data.lat = Number(j[0].lat); data.lng = Number(j[0].lon); }
      } catch { /* map pin optional */ }
      await fb.set(`ideas/${p.id}`, data);
      if (custom) await fb.del(`ideas/${custom.id}`);
      done.push(p.id);
      await fb.set('trip/meta', { patches: done });
    }
  } catch (e) { console.warn('patch', e); }
  patching = false;
}

let fb;
const S = {
  user: undefined,
  meta: null, metaLoaded: false,
  days: {}, ideas: {}, log: [],
  who: safeGet('xmas26-who') || '',
  tab: 'plan',
  sel: '',
  topic: 'all', fit: 'all',
  weather: {}, weatherStatus: 'idle',
  unsub: [], pending: false,
  map: null, mapEl: null, mapLayer: null, mapFitted: false,
};

// ---------- helpers ----------
function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
function safeUrl(u) { return typeof u === 'string' && u.startsWith('https://') ? u : null; }

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'href' || k === 'src') { const u = safeUrl(v); if (u) el.setAttribute(k, u); }
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'selected' || k === 'disabled') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
function parts(date) { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
function dayLabel(date, long) {
  if (!date) return '';
  const dt = parts(date);
  const wd = dt.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', timeZone: 'UTC' });
  const mo = dt.toLocaleDateString('en-GB', { month: long ? 'long' : 'short', timeZone: 'UTC' });
  return `${wd} ${dt.getUTCDate()} ${mo}`;
}
function weekday(date) { return parts(date).getUTCDay(); }
const TEST_DAY = (() => { try { const v = new URLSearchParams(location.search).get('today'); return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null; } catch { return null; } })();
function todayLA() { return TEST_DAY || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); }
function hourLA() { const v = new URLSearchParams(location.search).get('hour'); return v ? Number(v) : Number(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hour12: false })); }
function currentSlotOrder() { const hr = hourLA(); return hr < 12 ? 1 : hr < 17 ? 2 : 3; }
function sortedDays() { return Object.values(S.days).sort((a, b) => a.date.localeCompare(b.date)); }
function planFor(date) {
  return Object.values(S.ideas).filter(i => i.day === date)
    .sort((a, b) => (SLOTS[a.slot]?.order ?? 9) - (SLOTS[b.slot]?.order ?? 9) || (a.order ?? 0) - (b.order ?? 0));
}
function modeOf(date) { const d = S.days[date]; return d && MODES[d.mode] ? d.mode : 'easy'; }
function catOf(i) { return CATS[i.cat] || CATS.custom; }
function toast(msg, bad) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status', text: msg });
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2800);
}
function undoToast(msg, undo) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const btn = h('button', { class: 'toast-undo', text: 'Undo' });
  const t = h('div', { class: 'toast with-undo', role: 'status' }, h('span', { text: msg }), btn);
  let done = false;
  btn.addEventListener('click', () => { if (done) return; done = true; t.remove(); undo(); });
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 6000);
}
async function saveUndo(promise, msg, undoFn) {
  try { await promise; undoToast(msg, async () => { if (await save(undoFn(), 'Undone')) logChange('undid their last change'); }); return true; }
  catch (e) { console.error(e); toast("Couldn't save – check your internet connection and try again.", true); return false; }
}
async function save(promise, okMsg) {
  try { await promise; if (okMsg) toast(okMsg); return true; }
  catch (e) { console.error(e); toast("Couldn't save – check your internet connection and try again.", true); return false; }
}
function logChange(text) { fb.add('log', { who: S.who || 'Someone', text }).catch(e => console.error(e)); }
function toDate(at) {
  if (!at) return null;
  if (at instanceof Date) return at;
  if (typeof at.toDate === 'function') return at.toDate();
  if (typeof at.seconds === 'number') return new Date(at.seconds * 1000);
  return null;
}
function timeAgo(d) {
  if (!d) return 'just now';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function hasPos(i) { return typeof i.lat === 'number' && typeof i.lng === 'number'; }
function shortName(i) { return i.name.split(/ [–(+:]/)[0]; }

// ---------- warnings ----------
function availIssue(i, date) {
  const a = i.avail || {};
  if (a.closed && a.closed.includes(date)) return `${shortName(i)} is closed on ${dayLabel(date)}.`;
  if (a.to && date > a.to) return `${shortName(i)} ${a.msg || 'has finished by then'}.`;
  if (a.from && date < a.from) return `${shortName(i)} ${a.msg || "hasn't started by then"}.`;
  if (a.weekdays && a.weekdays.days.includes(weekday(date))) return `${shortName(i)}: ${a.weekdays.msg}.`;
  if (a.check && (a.check[date] || a.check['*'])) return `${shortName(i)}: ${a.check[date] || a.check['*']}.`;
  return null;
}
// Warnings for a day, optionally as if `extra` were added at `extraSlot`.
function dayWarnings(date, extra, extraSlot) {
  let items = planFor(date);
  if (extra) items = items.filter(i => i.id !== extra.id).concat([{ ...extra, day: date, slot: extraSlot }]);
  const out = [];
  const warn = (text) => out.push({ text, level: 'warn' });
  const hint = (text) => out.push({ text, level: 'hint' });
  const day = S.days[date] || {};
  const mode = modeOf(date);
  const outings = items.filter(i => !i.fixed);
  for (const i of outings) {
    const iss = availIssue(i, date); if (iss) warn(iss);
    const bs = i.slot === 'allday' ? 'afternoon' : i.slot;
    if (day.blocked && day.blocked[bs]) warn(`${shortName(i)}: ${day.blocked[bs]}.`);
    if (i.fit && !i.fit.includes(mode)) {
      if (mode !== 'big') hint(`${shortName(i)} is a bigger outing than a${mode === 'easy' ? 'n easy' : ' home'} day usually has.`);
    }
  }
  const placed = outings.filter(hasPos);
  let farDone = false;
  for (let a = 0; a < placed.length && !farDone; a++) {
    for (let b = a + 1; b < placed.length; b++) {
      const d = km(placed[a], placed[b]);
      if (d > FAR_KM) {
        warn(`${shortName(placed[a])} and ${shortName(placed[b])} are about ${Math.round(d / 1.609)} miles apart – a lot of driving for one day. Best grouped with nearby things on different days.`);
        farDone = true; break;
      }
    }
  }
  const bigs = outings.filter(i => i.fit && i.fit.length === 1 && i.fit[0] === 'big');
  const slotsUsed = {};
  for (const i of bigs) { if (i.slot !== 'allday') slotsUsed[i.slot] = (slotsUsed[i.slot] || 0) + 1; }
  if (Object.values(slotsUsed).some(n => n > 1)) warn('Two big outings in the same part of the day – that may be a squeeze.');
  if (outings.length > 4) warn("That's a lot for one day with little ones – maybe move something?");
  const seen = new Set();
  return out.filter(o => !seen.has(o.text) && seen.add(o.text));
}
const warnsOnly = (list) => list.filter(o => o.level === 'warn');
const hintsOnly = (list) => list.filter(o => o.level === 'hint');
function warnBox(list, title) {
  const w = warnsOnly(list), hs = hintsOnly(list);
  return [
    w.length ? h('div', { class: 'warns', role: 'note' }, h('p', { class: 'warns-title', text: '⚠️ ' + title }), h('ul', {}, w.map(o => h('li', { text: o.text })))) : null,
    hs.length ? h('div', { class: 'hints' }, hs.map(o => h('p', { text: 'ℹ️ ' + o.text }))) : null,
  ];
}

// ---------- rendering control ----------
function scheduleRender() {
  const a = document.activeElement;
  const root = document.getElementById('app');
  if (a && root.contains(a) && ['SELECT', 'INPUT', 'TEXTAREA'].includes(a.tagName)) { S.pending = true; return; }
  requestAnimationFrame(() => { render(); refreshSheet(); });
}
document.addEventListener('focusout', () => { if (S.pending) { S.pending = false; setTimeout(render, 0); } });

function render() {
  const root = document.getElementById('app');
  root.replaceChildren();
  if (S.user === undefined) { root.append(splash('Opening…')); return; }
  if (!S.user) { root.append(loginScreen()); return; }
  if (!S.metaLoaded) { root.append(splash('Loading the plan…')); return; }
  if (!S.meta) { root.append(setupScreen()); return; }
  if (!S.who || !(S.meta.family || []).includes(S.who)) { root.append(whoScreen()); return; }
  document.title = S.meta.title || 'Christmas 2026';
  const days = sortedDays();
  if (!S.days[S.sel]) {
    const t = todayLA();
    S.sel = S.days[t] ? t : (days[0] ? days[0].date : '');
  }
  root.append(header(), mainView(), navBar());
}
function splash(text) {
  return h('div', { class: 'center-screen' }, h('div', { class: 'big-emoji', text: '🎄' }), h('p', { class: 'on-dark', text }));
}

// ---------- pictures ----------
function pic(i, cls) {
  const fallback = () => h('div', { class: `pic fallback cat-${i.cat || 'custom'} ${cls || ''}`, 'aria-hidden': 'true' }, h('span', { text: i.emoji || catOf(i).icon }));
  const src = HEAVY_IMG.has(i.id) ? null : safeUrl(i.img);
  if (!src) return fallback();
  const img = h('img', { class: `pic ${cls || ''}`, src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(fallback()));
  return img;
}

// ---------- login / setup / who ----------
function loginScreen() {
  const input = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'current-password', placeholder: 'Family PIN', 'aria-label': 'Family PIN', class: 'pin-input' });
  const err = h('p', { class: 'error', role: 'alert' });
  const btn = h('button', { class: 'btn primary wide', type: 'submit', text: 'Open the plan' });
  const form = h('form', {
    class: 'card login-card',
    onsubmit: async (e) => {
      e.preventDefault();
      const pin = input.value.trim();
      if (!pin) { err.textContent = 'Please type the family PIN.'; return; }
      btn.disabled = true; btn.textContent = 'Checking…'; err.textContent = '';
      try { await fb.signIn(pin); }
      catch (e2) {
        const c = (e2 && e2.code) || '';
        err.textContent = c.includes('too-many') ? 'Too many tries – please wait a few minutes and try again.'
          : c.includes('network') ? 'No internet connection – please check and try again.'
          : "That PIN didn't work – please try again.";
        btn.disabled = false; btn.textContent = 'Open the plan'; input.select();
      }
    },
  },
    h('div', { class: 'big-emoji', text: '🎄' }),
    h('h1', { class: 'login-title', text: 'Christmas 2026' }),
    h('p', { class: 'muted', text: 'This page is private to our family. Enter the family PIN to see the plan.' }),
    input, btn, err,
    h('p', { class: 'tiny muted', text: 'You only need to do this once on each phone, tablet or computer.' }),
  );
  setTimeout(() => input.focus(), 50);
  return h('div', { class: 'center-screen' }, form);
}
function readPlanFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const plan = JSON.parse(r.result);
        if (plan.format !== 'xmas26-plan' || !plan.meta || !Array.isArray(plan.days) || !Array.isArray(plan.ideas)) throw new Error('bad');
        resolve(plan);
      } catch { reject(new Error("That doesn't look like the plan file.")); }
    };
    r.onerror = () => reject(new Error("Couldn't read that file."));
    r.readAsText(file);
  });
}
function planFilePicker(onDone, label) {
  const status = h('p', { class: 'muted' });
  const input = h('input', {
    type: 'file', accept: '.json,application/json', class: 'file-input',
    onchange: async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      status.textContent = 'Loading the plan…';
      try {
        const plan = await readPlanFile(f);
        await fb.replaceAll(plan);
        status.textContent = 'Done!';
        if (onDone) onDone();
      } catch (e) {
        console.error(e);
        status.textContent = e.message && !e.code ? e.message : "Couldn't load the plan – check your connection and try again.";
        input.value = '';
      }
    },
  });
  return h('div', {}, h('label', { class: 'btn primary wide file-label' }, label || '📂 Choose the plan file', input), status);
}
function setupScreen() {
  return h('div', { class: 'center-screen' }, h('div', { class: 'card login-card' },
    h('div', { class: 'big-emoji', text: '🎁' }),
    h('h1', { class: 'login-title', text: 'One-time setup' }),
    h('p', { text: 'The plan is empty. Choose the file called xmas26-plan.json (the one Claude sent you) to load the starting itinerary. You only do this once – after that everyone sees it.' }),
    planFilePicker(),
    h('button', { class: 'btn ghost', text: 'Sign out', onclick: () => fb.signOut() }),
  ));
}
function whoScreen() {
  const names = (S.meta && S.meta.family) || [];
  return h('div', { class: 'center-screen' }, h('div', { class: 'card login-card' },
    h('div', { class: 'big-emoji', text: '👋' }),
    h('h1', { class: 'login-title', text: "Who's planning?" }),
    h('p', { class: 'muted', text: 'Pick your name so everyone can see who changed what. This device will remember it.' }),
    h('div', { class: 'who-grid' }, names.map(n => h('button', {
      class: 'btn who-btn', text: n,
      onclick: () => { S.who = n; safeSet('xmas26-who', n); render(); },
    }))),
  ));
}

// ---------- header / nav ----------
function countdownText() {
  const arr = S.meta && S.meta.arrival ? new Date(S.meta.arrival) : null;
  const days = sortedDays();
  const last = days.length ? days[days.length - 1].date : null;
  const today = todayLA();
  if (arr && Date.now() < arr.getTime()) {
    const n = Math.ceil((arr.getTime() - Date.now()) / 86400000);
    return n <= 1 ? 'Grandma & Grandpa arrive today!' : `${n} sleeps until Grandma & Grandpa arrive!`;
  }
  if (last && today <= last) {
    const idx = days.findIndex(d => d.date === today);
    return idx >= 0 ? `Day ${idx + 1} of ${days.length} of the visit` : 'Enjoy the visit!';
  }
  return 'Thank you for a wonderful Christmas!';
}
function titleLines(t) {
  const m = t.match(/^(.*\bhost)\s+(.+)$/);
  if (!m) return [t];
  return [h('span', { class: 't-line', text: m[1] }), h('span', { class: 't-line nowrap', text: m[2] })];
}
function header() {
  return h('header', { class: 'top' + (S.tab === 'plan' ? '' : ' compact') },
    h('div', { class: 'snow', 'aria-hidden': 'true' }, Array.from({ length: 16 }, (_, i) => h('span', { style: `left:${(i * 61) % 100}%;animation-delay:${(i * 0.9) % 10}s;animation-duration:${9 + (i % 5) * 2}s;font-size:${9 + (i % 4) * 3}px`, text: '❄' }))),
    h('div', { class: 'top-inner' },
      h('h1', { class: 'title' }, ...titleLines(S.meta.title || 'Christmas 2026')),
      h('div', { class: 'top-row' },
        h('span', { class: 'count-chip', text: '🎅 ' + countdownText() }),
        h('button', { class: 'who-chip', onclick: () => { S.who = ''; render(); }, title: 'Change who is planning' }, `Planning as ${S.who} ▾`),
      ),
    ),
    h('div', { class: 'lights', 'aria-hidden': 'true' }),
  );
}
function navBar() {
  const tabs = [['plan', '🗓️', 'Plan'], ['ideas', '💡', 'Ideas'], ['map', '🗺️', 'Map'], ['info', '✈️', 'Info']];
  return h('nav', { class: 'bottom-nav', 'aria-label': 'Sections' }, tabs.map(([k, ic, lb]) => h('button', {
    class: 'nav-btn' + (S.tab === k ? ' active' : ''), 'aria-current': S.tab === k ? 'page' : null,
    onclick: () => { S.tab = k; safeSet('xmas26-tab', k); render(); window.scrollTo({ top: 0 }); },
  }, h('span', { class: 'nav-ic', text: ic }), h('span', { text: lb }))));
}
function mainView() {
  const main = h('main', { class: 'view' });
  if (S.tab === 'ideas') main.append(ideasView());
  else if (S.tab === 'map') main.append(mapView());
  else if (S.tab === 'info') { if (S.weatherStatus === 'failed' || S.weatherStatus === 'idle') setTimeout(loadWeather, 0); main.append(infoView()); }
  else main.append(planView());
  return main;
}

// ---------- weather ----------
const WMO = (c) => c === 0 ? ['☀️', 'Sunny'] : c <= 2 ? ['🌤️', 'Partly cloudy'] : c === 3 ? ['☁️', 'Cloudy'] : c <= 48 ? ['🌫️', 'Fog'] : c <= 57 ? ['🌦️', 'Drizzle'] : c <= 67 ? ['🌧️', 'Rain'] : c <= 77 ? ['🌨️', 'Snow'] : c <= 82 ? ['🌧️', 'Showers'] : ['⛈️', 'Storms'];
function nwsCode(txt) {
  const t = (txt || '').toLowerCase();
  if (t.includes('thunder')) return 95;
  if (t.includes('snow')) return 71;
  if (t.includes('shower')) return 80;
  if (t.includes('rain')) return 61;
  if (t.includes('drizzle')) return 51;
  if (t.includes('fog')) return 45;
  if (t.includes('partly') || t.includes('mostly sunny') || t.includes('mostly clear')) return 2;
  if (t.includes('cloudy')) return 3;
  if (t.includes('sunny') || t.includes('clear')) return 0;
  return 2;
}
async function fromOpenMeteo() {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FLos_Angeles&forecast_days=16`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('open-meteo ' + r.status);
  const d = (await r.json()).daily || {};
  const out = {};
  (d.time || []).forEach((t, i) => {
    const max = d.temperature_2m_max && d.temperature_2m_max[i];
    if (max == null) return;
    out[t] = { code: (d.weather_code || d.weathercode || [])[i], max, min: d.temperature_2m_min ? d.temperature_2m_min[i] : null, pop: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null };
  });
  return out;
}
async function fromNWS() {
  // US National Weather Service: about 7 days ahead.
  const p = await fetch(`https://api.weather.gov/points/${HOME.lat.toFixed(4)},${HOME.lng.toFixed(4)}`, { headers: { Accept: 'application/geo+json' } });
  if (!p.ok) throw new Error('nws points ' + p.status);
  const fUrl = (await p.json()).properties.forecast;
  const f = await fetch(fUrl, { headers: { Accept: 'application/geo+json' } });
  if (!f.ok) throw new Error('nws forecast ' + f.status);
  const out = {};
  for (const per of (await f.json()).properties.periods || []) {
    if (!per.isDaytime) continue;
    const date = per.startTime.slice(0, 10);
    const tF = per.temperatureUnit === 'F' ? per.temperature : per.temperature * 9 / 5 + 32;
    out[date] = { code: nwsCode(per.shortForecast), max: (tF - 32) * 5 / 9, min: null, pop: per.probabilityOfPrecipitation ? per.probabilityOfPrecipitation.value : null };
  }
  return out;
}
async function loadWeather() {
  if (S.weatherStatus === 'loading' || S.weatherStatus === 'ok') return;
  S.weatherStatus = 'loading';
  let data = {};
  try { data = await fromOpenMeteo(); } catch (e) { console.warn('weather (open-meteo)', e); }
  if (!Object.keys(data).length) {
    try { data = await fromNWS(); } catch (e) { console.warn('weather (nws)', e); }
  }
  S.weather = data;
  S.weatherStatus = Object.keys(data).length ? 'ok' : 'failed';
  scheduleRender();
}
function weatherText(date) {
  const w = S.weather[date];
  if (!w || w.max == null) return null;
  const [ic, word] = WMO(w.code);
  const f = Math.round(w.max * 9 / 5 + 32);
  const rain = w.pop != null && w.pop >= 20 ? ` · ${w.pop}% rain` : '';
  return { ic, word, text: `${f}°F / ${Math.round(w.max)}°C${rain}` };
}

// ---------- plan view ----------
function planView() {
  const days = sortedDays();
  const today = todayLA();
  const doors = h('div', { class: 'doors', role: 'tablist', 'aria-label': 'Days of the visit' }, days.map((d, n) => {
    const count = planFor(d.date).filter(i => !i.fixed).length;
    const m = MODES[modeOf(d.date)];
    const warn = warnsOnly(dayWarnings(d.date)).length > 0;
    const isXmas = d.date.endsWith('-12-25');
    return h('button', {
      class: 'door' + (d.date === S.sel ? ' on' : '') + (d.date === today ? ' today' : '') + (isXmas ? ' xmas' : '') + ` door-${n % 4}`,
      role: 'tab', 'aria-selected': d.date === S.sel ? 'true' : 'false',
      'aria-label': `${dayLabel(d.date, true)}, ${m.label}${count ? `, ${count} planned` : ''}${warn ? ', has a warning' : ''}`,
      onclick: () => { S.sel = d.date; safeSet('xmas26-day', d.date); safeSet('xmas26-tip', '1'); render(); },
    },
      h('span', { class: 'door-mode', title: m.label, text: m.icon }),
      warn ? h('span', { class: 'door-warn', text: '!' }) : null,
      h('span', { class: 'door-wd', text: dayLabel(d.date).split(' ')[0].toUpperCase() }),
      h('span', { class: 'door-num', text: String(parts(d.date).getUTCDate()) }),
      h('span', { class: 'door-dots', text: count ? '●'.repeat(Math.min(count, 4)) : ' ' }),
    );
  }));
  const tip = safeGet('xmas26-tip') ? null : h('div', { class: 'tip', role: 'note' },
    h('p', {}, h('strong', { text: '👋 How it works: ' }), 'tap a date door to see that day, then tap + Add in the morning, afternoon or evening to plan something. Everyone sees changes straight away.'),
    h('button', { class: 'btn small', text: 'Got it', onclick: () => { safeSet('xmas26-tip', '1'); render(); } }));
  const legend = h('p', { class: 'legend-line' }, '🚀 Big · 🌿 Easy · 🏠 Home · ', h('span', { class: 'lg-dot', text: '●' }), ' planned · ', h('span', { class: 'lg-warn', text: '!' }), ' check this day');
  return h('div', { class: 'stack' }, todayCard(), tip, doors, legend, S.sel ? dayPanel(S.days[S.sel]) : null);
}

// During the visit: what's next today, with one-tap directions.
function todayCard() {
  const t = todayLA();
  if (!S.days[t]) return null;
  const cur = currentSlotOrder();
  const items = planFor(t);
  const upcoming = items.filter(i => (SLOTS[i.slot] || SLOTS.allday).order === 0 || (SLOTS[i.slot] || SLOTS.allday).order >= cur);
  const next = upcoming[0];
  const later = upcoming.slice(1);
  const days = sortedDays();
  const idx = days.findIndex(d => d.date === t);
  const tomorrow = days[idx + 1];
  const tmrItems = tomorrow ? planFor(tomorrow.date) : [];
  const dir = next && next.mapq ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(next.mapq)}` : null;
  const w = weatherText(t);
  return h('section', { class: 'today', 'aria-label': 'Today' },
    h('div', { class: 'today-head' },
      h('p', { class: 'today-label', text: `📍 Today · ${dayLabel(t, true)}` }),
      w ? h('span', { class: 'today-wx', text: `${w.ic} ${w.text.split(' · ')[0]}` }) : null,
    ),
    next ? h('div', { class: 'today-next' },
      h('button', { class: 'today-item', onclick: () => detailSheet(next) },
        pic(next, 'thumb'),
        h('span', { class: 'pi-body' },
          h('span', { class: 'today-when', text: `Next up · ${(SLOTS[next.slot] || SLOTS.allday).label}` }),
          h('span', { class: 'pi-name', text: next.name }),
          next.when ? h('span', { class: 'pi-meta', text: next.when }) : null,
        ),
      ),
      h('div', { class: 'today-actions' },
        dir ? h('a', { class: 'btn primary', href: dir, target: '_blank', rel: 'noopener', text: '🧭 Directions' }) : null,
        safeUrl(next.url) ? h('a', { class: 'btn', href: next.url, target: '_blank', rel: 'noopener', text: '🌐 Website' }) : null,
      ),
    ) : h('div', { class: 'today-next' },
      h('p', { class: 'today-empty', text: items.length ? 'Nothing else planned for today – enjoy the rest of the day!' : 'Nothing planned for today yet.' }),
      h('button', { class: 'btn', text: '+ Plan something for today', onclick: () => pickIdeaSheet(t, ['morning', 'afternoon', 'evening'][cur - 1]) }),
    ),
    later.length ? h('p', { class: 'today-later' }, h('strong', { text: 'Later today: ' }), later.map(i => `${(SLOTS[i.slot] || SLOTS.allday).icon} ${shortName(i)}`).join(' · ')) : null,
    tomorrow ? h('p', { class: 'today-later' }, h('strong', { text: 'Tomorrow: ' }), tmrItems.length ? tmrItems.map(i => shortName(i)).join(' · ') : 'nothing planned yet') : null,
  );
}

function dayPanel(d) {
  const mode = modeOf(d.date);
  const items = planFor(d.date);
  const warns = dayWarnings(d.date);
  const wx = weatherText(d.date);
  const allday = items.filter(i => i.slot === 'allday');
  return h('section', { class: 'card day' },
    h('div', { class: 'day-head' },
      h('div', {},
        h('h2', { class: 'day-date', text: dayLabel(d.date, true) }),
        h('p', { class: 'day-title', text: (() => { const n = items.filter(i => !i.fixed).length; return n ? `${n} thing${n > 1 ? 's' : ''} planned` : (items.length ? 'Nothing else planned yet' : 'Nothing planned yet'); })() }),
      ),
      wx ? h('span', { class: 'weather', title: wx.word + ' in Fremont' }, h('span', { class: 'wx-ic', text: wx.ic }), ' ' + wx.text) : null,
    ),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Type of day' }, Object.entries(MODES).map(([k, m]) => h('button', {
      class: 'seg-btn' + (mode === k ? ' on' : ''), 'aria-pressed': mode === k ? 'true' : 'false',
      onclick: () => { if (mode === k) return; const prev = mode; saveUndo(fb.set(`days/${d.date}`, { mode: k }), `${dayLabel(d.date)} is now a ${m.label.toLowerCase()}`, () => fb.set(`days/${d.date}`, { mode: prev })); logChange(`set ${dayLabel(d.date)} to a ${m.label.toLowerCase()}`); },
    }, `${m.icon} ${m.label}`))),
    d.note ? h('p', { class: 'day-note', text: '📝 ' + d.note }) : null,
    warnBox(warns, 'Worth a look'),
    allday.length ? slotBlock(d, 'allday', allday) : null,
    SLOT_KEYS.map(s => slotBlock(d, s, items.filter(i => i.slot === s))),
    h('div', { class: 'day-actions' },
      h('button', { class: 'btn ghost', text: d.note ? '📝 Edit note' : '📝 Add a note', onclick: () => noteSheet(d) }),
    ),
  );
}

function slotBlock(d, slot, items) {
  const s = SLOTS[slot];
  const blocked = d.blocked && d.blocked[slot];
  return h('div', { class: 'slot' + (items.length ? '' : ' empty-slot') },
    h('div', { class: 'slot-head' },
      h('h3', { class: 'slot-title' }, h('span', { text: s.icon }), ' ', s.label.toUpperCase()),
      slot !== 'allday' ? h('button', { class: 'add-pill' + (blocked ? ' quiet' : ''), onclick: () => pickIdeaSheet(d.date, slot), 'aria-label': `Add something for the ${s.label.toLowerCase()}` }, '+ Add') : null,
    ),
    blocked && !items.length ? h('p', { class: 'slot-note', text: blocked }) : null,
    items.map(i => planItem(i)),
  );
}

function planItem(i) {
  return h('button', { class: 'plan-item' + (i.fixed ? ' fixed' : ''), onclick: () => detailSheet(i) },
    pic(i, 'thumb'),
    h('span', { class: 'pi-body' },
      h('span', { class: 'pi-name', text: i.name }),
      h('span', { class: 'pi-meta', text: [i.drive ? '🚗 ' + i.drive : null, i.when].filter(Boolean).join(' · ') }),
    ),
    h('span', { class: 'pi-chev', 'aria-hidden': 'true', text: '›' }),
  );
}

// ---------- sheets (bottom panels) ----------
let sheetRefresh = null;
function openSheet(title, buildBody, live = true) {
  closeSheet();
  const root = document.getElementById('modal-root');
  const close = h('button', { class: 'sheet-x', 'aria-label': 'Close', text: '✕', onclick: closeSheet });
  const body = h('div', { class: 'sheet-body' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', { text: title }), close), body);
  const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) closeSheet(); } }, sheet);
  const fill = () => { const st = sheet.scrollTop; body.replaceChildren(buildBody()); sheet.scrollTop = st; };
  fill();
  sheetRefresh = live ? fill : null;
  root.append(overlay);
  document.body.classList.add('modal-open');
  setTimeout(() => close.focus({ preventScroll: true }), 30);
  return fill;
}
function closeSheet() {
  sheetRefresh = null;
  document.getElementById('modal-root').replaceChildren();
  document.body.classList.remove('modal-open');
}
function refreshSheet() {
  const a = document.activeElement;
  if (a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName)) return;
  if (sheetRefresh) sheetRefresh();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function detailSheet(i0) {
  openSheet(i0.name, () => {
    const i = S.ideas[i0.id] || i0;
    const url = safeUrl(i.url);
    const dir = i.mapq ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(i.mapq)}` : null;
    return h('div', { class: 'stack' },
      pic(i, 'hero'),
      i.img && url ? h('p', { class: 'tiny muted credit' }, 'Photo from ', h('a', { href: url, target: '_blank', rel: 'noopener', text: new URL(url).hostname.replace(/^www\./, '') })) : null,
      i.day ? h('p', { class: 'status in', text: `✓ In the plan: ${dayLabel(i.day)} · ${(SLOTS[i.slot] || SLOTS.allday).label}` })
        : i.suggest ? h('p', { class: 'status', text: `💡 Suggested for ${dayLabel(i.suggest)}` }) : null,
      i.desc ? h('p', { text: i.desc }) : null,
      h('div', { class: 'facts' },
        i.when ? h('p', {}, h('strong', { text: '🕒 When: ' }), i.when) : null,
        i.booking ? h('p', {}, h('strong', { text: '🎟️ Tickets: ' }), i.booking) : null,
        i.drive ? h('p', {}, h('strong', { text: '🚗 Getting there: ' }), i.drive) : null,
        i.fit ? h('p', {}, h('strong', { text: '👍 Good for: ' }), i.fit.map(f => `${MODES[f].icon} ${MODES[f].label}s`).join(', ')) : null,
      ),
      i.tips && i.tips.length ? h('ul', { class: 'tips' }, i.tips.map(t => h('li', { text: t }))) : null,
      h('div', { class: 'links' },
        url ? h('a', { class: 'btn small', href: url, target: '_blank', rel: 'noopener', text: '🌐 Website' }) : null,
        dir ? h('a', { class: 'btn small', href: dir, target: '_blank', rel: 'noopener', text: '🧭 Directions' }) : null,
      ),
      i.fixed ? h('p', { class: 'muted', text: '📌 This one is fixed in the plan.' }) : h('div', { class: 'stack' },
        h('button', { class: 'btn primary wide', text: i.day ? '📅 Change day or time' : '+ Add to the plan', onclick: () => addSheet(i) }),
        i.day ? h('button', {
          class: 'btn ghost wide', text: 'Remove from the plan',
          onclick: async () => {
            const from = i.day, fromSlot = i.slot;
            closeSheet();
            if (await saveUndo(fb.update(`ideas/${i.id}`, { day: '' }), 'Removed from the plan', () => fb.update(`ideas/${i.id}`, { day: from, slot: fromSlot }))) logChange(`removed “${i.name}” from ${dayLabel(from)}`);
          },
        }) : null,
        i.cat === 'custom' ? h('button', {
          class: 'btn small danger', text: '🗑️ Delete this idea for everyone',
          onclick: () => { if (confirm(`Delete “${i.name}” for everyone?`)) { closeSheet(); save(fb.del(`ideas/${i.id}`), 'Deleted'); logChange(`deleted the idea “${i.name}”`); } },
        }) : null,
      ),
      i.addedBy ? h('p', { class: 'tiny muted', text: `Idea added by ${i.addedBy}` }) : null,
    );
  });
}

// Choose day + time for an idea.
function addSheet(i0, presetDay, presetSlot) {
  const first = sortedDays()[0];
  let day = presetDay || i0.day || i0.suggest || S.sel || (first && first.date);
  if (!S.days[day] && first) day = first.date;
  let slot = presetSlot || i0.slot || 'morning';
  if (!SLOTS[slot]) slot = 'morning';
  let fill;
  fill = openSheet(i0.day ? 'Change day or time' : 'Add to the plan', () => {
    const i = S.ideas[i0.id] || i0;
    const warns = dayWarnings(day, i, slot);
    return h('div', { class: 'stack' },
      h('div', { class: 'add-head' }, pic(i, 'thumb'), h('div', {}, h('p', { class: 'pi-name', text: i.name }), i.fit ? h('p', { class: 'tiny muted', text: 'Good for: ' + i.fit.map(f => MODES[f].icon + ' ' + MODES[f].short).join('   ') }) : null)),
      h('h3', { class: 'sheet-sub', text: 'Which day?' }),
      h('div', { class: 'mini-doors' }, sortedDays().map(d => {
        const m = MODES[modeOf(d.date)];
        return h('button', {
          class: 'mini-door' + (d.date === day ? ' on' : ''), 'aria-pressed': d.date === day ? 'true' : 'false',
          'aria-label': `${dayLabel(d.date, true)}, ${m.label}`, onclick: () => { day = d.date; fill(); },
        }, h('span', { class: 'md-wd', text: dayLabel(d.date).split(' ')[0] }), h('span', { class: 'md-num', text: String(parts(d.date).getUTCDate()) }), h('span', { class: 'md-mode', text: m.icon }));
      })),
      h('h3', { class: 'sheet-sub', text: 'What time?' }),
      h('div', { class: 'seg seg4' }, ['morning', 'afternoon', 'evening', 'allday'].map(s => h('button', {
        class: 'seg-btn' + (slot === s ? ' on' : ''), 'aria-pressed': slot === s ? 'true' : 'false', onclick: () => { slot = s; fill(); },
      }, `${SLOTS[s].icon} ${SLOTS[s].label}`))),
      warnsOnly(warns).length ? warnBox(warns, 'Before you add it') : [h('p', { class: 'ok-note', text: '✓ Fits nicely with the rest of that day.' }), warnBox(warns, '')[1]],
      h('button', {
        class: 'btn primary wide', text: `Add to ${dayLabel(day)} · ${SLOTS[slot].label}`,
        onclick: async () => {
          closeSheet();
          const moved = !!i.day, prevDay = i.day || '', prevSlot = i.slot || 'morning';
          if (await saveUndo(fb.update(`ideas/${i.id}`, { day, slot }), `${moved ? 'Moved' : 'Added'} to ${dayLabel(day)}`, () => fb.update(`ideas/${i.id}`, { day: prevDay, slot: prevSlot }))) {
            logChange(moved ? `moved “${i.name}” to ${dayLabel(day)} (${SLOTS[slot].label.toLowerCase()})` : `added “${i.name}” to ${dayLabel(day)} (${SLOTS[slot].label.toLowerCase()})`);
            S.sel = day; safeSet('xmas26-day', day);
            if (S.tab !== 'plan') { S.tab = 'plan'; safeSet('xmas26-tab', 'plan'); render(); window.scrollTo({ top: 0 }); }
          }
        },
      }),
    );
  });
}

// From an empty slot: pick an idea, filtered to suit the day.
function pickIdeaSheet(date, slot) {
  const mode = modeOf(date);
  let fit = mode, topic = 'all', fill;
  fill = openSheet(`${dayLabel(date)} · ${SLOTS[slot].label}`, () => {
    const pool = Object.values(S.ideas).filter(i => !i.fixed && !i.day);
    const shown = pool.filter(i => (fit === 'all' || (i.fit || []).includes(fit)) && (topic === 'all' || i.cat === topic))
      .sort((a, b) => (b.suggest === date) - (a.suggest === date) || a.name.localeCompare(b.name));
    return h('div', { class: 'stack' },
      h('p', { class: 'muted', text: `This is a ${MODES[mode].icon} ${MODES[mode].label.toLowerCase()}, so ideas that suit it are shown. Ideas suggested for this day come first.` }),
      h('div', { class: 'chips' }, [['all', 'Any day'], ...Object.entries(MODES).map(([k, m]) => [k, `${m.icon} ${m.label}s`])].map(([k, lb]) => h('button', { class: 'chip' + (fit === k ? ' on' : ''), text: lb, onclick: () => { fit = k; fill(); } }))),
      h('div', { class: 'chips' }, [['all', 'All topics'], ...Object.entries(CATS).map(([k, c]) => [k, `${c.icon} ${c.label}`])].filter(([k]) => k === 'all' || pool.some(i => i.cat === k)).map(([k, lb]) => h('button', { class: 'chip' + (topic === k ? ' on' : ''), text: lb, onclick: () => { topic = k; fill(); } }))),
      shown.length ? h('div', { class: 'pick-list' }, shown.map(i => {
        const w = dayWarnings(date, i, slot);
        return h('button', { class: 'pick', onclick: () => addSheet(i, date, slot) },
          pic(i, 'thumb'),
          h('span', { class: 'pi-body' },
            h('span', { class: 'pi-name', text: i.name }),
            h('span', { class: 'pi-meta', text: [i.suggest === date ? '⭐ Suggested for this day' : null, i.drive ? '🚗 ' + i.drive : null].filter(Boolean).join(' · ') }),
            warnsOnly(w).length ? h('span', { class: 'pi-warn', text: '⚠️ ' + warnsOnly(w)[0].text }) : null,
          ));
      })) : h('p', { class: 'empty', text: 'Nothing matches – try "Any day" or "All topics".' }),
      h('button', { class: 'btn ghost wide', text: '✏️ Create your own idea instead', onclick: () => newIdeaSheet(date, slot) }),
    );
  });
}

function noteSheet(d) {
  const ta = h('textarea', { rows: 4, class: 'field', placeholder: 'e.g. Pack a picnic, leave by 9 AM…', value: d.note || '' });
  openSheet(`Note for ${dayLabel(d.date)}`, () => h('div', { class: 'stack' }, ta,
    h('button', {
      class: 'btn primary wide', text: 'Save note',
      onclick: () => { save(fb.set(`days/${d.date}`, { note: ta.value.trim() }), 'Note saved'); logChange(`updated the note for ${dayLabel(d.date)}`); closeSheet(); },
    })), false);
}

function newIdeaSheet(date, slot) {
  const name = h('input', { class: 'field', placeholder: 'e.g. Breakfast at the diner', maxlength: 80 });
  const emoji = h('select', { class: 'field' }, ['📍', '🍽️', '☕', '🛍️', '🎄', '🚂', '🌲', '🌊', '🍷', '🧸', '🎭', '⛪', '🏖️', '🎳'].map(e => h('option', { value: e, text: e })));
  const day = h('select', { class: 'field' }, h('option', { value: '', text: '💡 Just an idea for now' }), sortedDays().map(d => h('option', { value: d.date, text: dayLabel(d.date), selected: d.date === date })));
  const sl = h('select', { class: 'field' }, Object.entries(SLOTS).map(([k, s]) => h('option', { value: k, text: `${s.icon} ${s.label}`, selected: k === (slot || 'morning') })));
  const fitBoxes = Object.entries(MODES).map(([k, m]) => ({ k, cb: h('input', { type: 'checkbox', value: k, checked: k !== 'big' }), m }));
  const desc = h('textarea', { class: 'field', rows: 3, placeholder: 'Any details – what, where, why it would be fun', maxlength: 600 });
  const link = h('input', { class: 'field', type: 'url', placeholder: 'https://… (optional)' });
  const place = h('input', { class: 'field', placeholder: 'Place name and town, for the map (optional)', maxlength: 120 });
  const err = h('p', { class: 'error' });
  const go = h('button', {
    class: 'btn primary wide', text: 'Add idea',
    onclick: async () => {
      const n = name.value.trim();
      if (!n) { err.textContent = 'Please give the idea a name.'; return; }
      const l = link.value.trim();
      if (l && !l.startsWith('https://')) { err.textContent = 'Links need to start with https://'; return; }
      const fitVals = fitBoxes.filter(f => f.cb.checked).map(f => f.k);
      go.disabled = true; go.textContent = 'Adding…';
      const p = place.value.trim();
      let lat = null, lng = null;
      if (p) {
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(p)}`);
          const j = await r.json();
          if (j[0]) { lat = Number(j[0].lat); lng = Number(j[0].lon); }
        } catch { /* map pin is optional */ }
      }
      const id = 'custom-' + Date.now().toString(36);
      const data = { name: n, emoji: emoji.value, cat: 'custom', day: day.value, slot: sl.value, suggest: '', fit: fitVals.length ? fitVals : ['easy'], drive: null, kids: true, grownups: true, booking: null, when: null, desc: desc.value.trim(), tips: [], url: l || null, img: null, lat, lng, mapq: p || null, order: 99, addedBy: S.who, avail: {} };
      closeSheet();
      if (await save(fb.set(`ideas/${id}`, data), 'Idea added')) logChange(`added a new idea “${n}”${day.value ? ' to ' + dayLabel(day.value) : ''}`);
    },
  });
  openSheet('New idea', () => h('div', { class: 'stack form' },
    h('label', {}, 'Name', name),
    h('div', { class: 'row2' }, h('label', {}, 'Icon', emoji), h('label', {}, 'Time of day', sl)),
    h('label', {}, 'Day', day),
    h('div', {}, h('p', { class: 'label', text: 'Good for' }), h('div', { class: 'checks' }, fitBoxes.map(f => h('label', { class: 'check' }, f.cb, ` ${f.m.icon} ${f.m.label}s`)))),
    h('label', {}, 'Details', desc),
    h('label', {}, 'Website', link),
    h('label', {}, 'Place', place),
    err, go), false);
}

// ---------- ideas view ----------
function ideasView() {
  const all = Object.values(S.ideas).filter(i => !i.fixed);
  const topics = ['all', ...Object.keys(CATS).filter(k => all.some(i => i.cat === k))];
  if (!topics.includes(S.topic)) S.topic = 'all';
  const shown = all.filter(i => (S.topic === 'all' || i.cat === S.topic) && (S.fit === 'all' || (i.fit || []).includes(S.fit)))
    .sort((a, b) => (!!a.day - !!b.day) || (a.suggest || 'z').localeCompare(b.suggest || 'z') || a.name.localeCompare(b.name));
  const inPlan = all.filter(i => i.day).length;
  return h('div', { class: 'stack' },
    h('div', { class: 'ideas-head' },
      h('h2', { class: 'section-title', text: 'Ideas' }),
      h('p', { class: 'muted', text: `${all.length} things to do · ${inPlan} in the plan. Tap + Add to put one on a day.` }),
    ),
    h('div', { class: 'filter' }, h('p', { class: 'filter-label', text: 'Topic' }),
      h('div', { class: 'chips' }, topics.map(k => h('button', {
        class: 'chip' + (S.topic === k ? ' on' : ''), text: k === 'all' ? 'Everything' : `${CATS[k].icon} ${CATS[k].label}`,
        onclick: () => { S.topic = k; render(); },
      })))),
    h('div', { class: 'filter' }, h('p', { class: 'filter-label', text: 'Good for' }),
      h('div', { class: 'chips' }, [['all', 'Any day'], ...Object.entries(MODES).map(([k, m]) => [k, `${m.icon} ${m.label}s`])].map(([k, lb]) => h('button', {
        class: 'chip' + (S.fit === k ? ' on' : ''), text: lb, onclick: () => { S.fit = k; render(); },
      })))),
    shown.length ? h('div', { class: 'idea-grid' }, shown.map(ideaTile)) : h('p', { class: 'empty', text: 'Nothing matches those filters.' }),
    h('button', { class: 'btn ghost wide', text: '✏️ Add your own idea', onclick: () => newIdeaSheet('', 'morning') }),
  );
}
function ideaTile(i) {
  return h('article', { class: 'tile' + (i.day ? ' in-plan' : '') },
    h('button', { class: 'tile-main', onclick: () => detailSheet(i), 'aria-label': `More about ${i.name}` },
      pic(i, 'tile-pic'),
      h('span', { class: 'tile-name', text: i.name }),
      h('span', { class: 'tile-meta', text: (i.fit || []).map(f => MODES[f].icon).join(' ') + (i.drive ? '  ·  ' + i.drive.replace(/ \(.*\)/, '') : '') }),
    ),
    i.day ? h('button', { class: 'tile-status', onclick: () => addSheet(i), text: `✓ ${dayLabel(i.day).replace(/ Dec$/, '')} · ${(SLOTS[i.slot] || SLOTS.allday).label}` })
      : h('div', { class: 'tile-foot' },
        i.suggest ? h('span', { class: 'tile-sugg', text: `Idea for ${dayLabel(i.suggest).replace(/ Dec$/, '')}` }) : h('span'),
        h('button', { class: 'tile-add', onclick: () => addSheet(i), 'aria-label': `Add ${i.name} to the plan`, text: '+ Add' }),
      ),
  );
}

// ---------- map view ----------
function mapView() {
  const wrap = h('div', { class: 'stack' });
  if (!window.L) { wrap.append(h('p', { class: 'empty', text: "The map couldn't load – check your internet connection and reopen this tab." })); return wrap; }
  wrap.append(h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'dot chosen' }), 'In the plan'),
    h('span', {}, h('i', { class: 'dot bank' }), 'Idea'),
  ));
  if (!S.mapEl) S.mapEl = h('div', { class: 'map' });
  wrap.append(S.mapEl);
  wrap.append(h('p', { class: 'tiny muted', text: 'Tap a pin for details. Things far apart are best on different days.' }));
  setTimeout(drawMap, 0);
  return wrap;
}
function drawMap() {
  const L = window.L;
  if (!L || !S.mapEl || !S.mapEl.isConnected) return;
  if (!S.map) {
    S.map = L.map(S.mapEl, { scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(S.map);
    S.mapLayer = L.layerGroup().addTo(S.map);
  }
  S.map.invalidateSize();
  S.mapLayer.clearLayers();
  const pts = [];
  for (const i of Object.values(S.ideas)) {
    if (!hasPos(i)) continue;
    const planned = !!i.day;
    const m = L.circleMarker([i.lat, i.lng], { radius: planned ? 11 : 8, color: '#fff', weight: 2, fillColor: planned ? '#B0172E' : '#C9961A', fillOpacity: 0.95 });
    const pop = h('div', { class: 'pop' },
      h('strong', { text: `${i.emoji || '📍'} ${i.name}` }), h('br'),
      h('span', { text: planned ? `${dayLabel(i.day)} · ${(SLOTS[i.slot] || SLOTS.allday).label}` : 'Idea – not in the plan yet' }), h('br'),
      h('button', { class: 'linkish', text: 'More details', onclick: () => detailSheet(i) }),
    );
    m.bindPopup(pop);
    m.addTo(S.mapLayer);
    pts.push([i.lat, i.lng]);
  }
  if (!S.mapFitted && pts.length) { S.map.fitBounds(pts, { padding: [24, 24] }); S.mapFitted = true; }
  else if (!pts.length) S.map.setView([HOME.lat, HOME.lng], 9);
}

// ---------- info view ----------
function infoView() {
  const m = S.meta;
  const tripDays = sortedDays();
  const haveWeather = tripDays.some(d => S.weather[d.date]);
  return h('div', { class: 'stack' },
    h('section', { class: 'card' },
      h('h2', { text: '✈️ Flights' }),
      (m.flights || []).map(f => h('div', { class: 'flight' },
        h('p', { class: 'flight-label', text: `${f.label} · ${f.date}` }),
        h('p', { class: 'flight-no', text: f.flight }),
        h('p', { text: f.route }),
        h('p', { class: 'muted', text: `Departs ${f.depart} · Arrives ${f.arrive}` }),
        safeUrl(f.status) ? h('a', { class: 'btn small', href: f.status, target: '_blank', rel: 'noopener', text: '📡 Live flight status' }) : null,
      )),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '🌦️ Weather in Fremont' }),
      S.weatherStatus === 'failed' ? h('div', {}, h('p', { class: 'muted', text: "Couldn't load the forecast just now." }), h('button', { class: 'btn small', text: '🔄 Try again', onclick: () => { S.weatherStatus = 'idle'; loadWeather(); render(); } }))
        : S.weatherStatus !== 'ok' ? h('p', { class: 'muted', text: 'Loading the forecast…' })
        : !haveWeather ? h('p', { class: 'muted', text: 'The forecast covers the next week or two, so it will appear here closer to the visit.' })
        : h('div', { class: 'wx-list' }, tripDays.map(d => { const w = weatherText(d.date); return h('p', { class: 'wx-row' }, h('span', { text: dayLabel(d.date) }), h('span', { class: w ? '' : 'muted', text: w ? `${w.ic} ${w.text}` : 'Forecast coming soon' })); })),
    ),
    h('section', { class: 'card' }, h('h2', { text: '🧳 Packing tips' }), h('ul', { class: 'tips' }, PACKING.map(p => h('li', { text: p })))),
    h('section', { class: 'card' },
      h('h2', { text: '🕘 Recent changes' }),
      S.log.length ? h('ul', { class: 'log' }, S.log.map(e => h('li', {}, h('strong', { text: e.who || 'Someone' }), ' ', e.text || '', h('span', { class: 'tiny muted', text: ' · ' + timeAgo(toDate(e.at)) })))) : h('p', { class: 'muted', text: 'No changes yet.' }),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '🙋 How this works' }),
      h('ul', { class: 'tips' },
        h('li', { text: 'Tap a date door on the Plan to see that day.' }),
        h('li', { text: 'Each day is a 🚀 Big, 🌿 Easy or 🏠 Home day – change it any time. Ideas that suit the day are shown first.' }),
        h('li', { text: 'Tap "+ Add something" in a morning, afternoon or evening, or browse Ideas and tap + Add.' }),
        h('li', { text: 'A ⚠️ note appears if something is closed that day, or if two plans are far apart.' }),
        h('li', { text: 'Everyone sees changes straight away – no need to save or refresh.' }),
      ),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '⚙️ This device' }),
      h('p', {}, `Planning as ${S.who}. `, h('button', { class: 'linkish', text: 'Change name', onclick: () => { S.who = ''; render(); } })),
      h('button', { class: 'btn ghost', text: 'Sign out of this device', onclick: () => { if (confirm('Sign out? You will need the family PIN to get back in.')) fb.signOut(); } }),
      h('details', { class: 'danger-zone' },
        h('summary', { text: 'Start again from the original plan' }),
        h('p', { class: 'muted', text: "This wipes everyone's choices and reloads the plan file. Only use it if something has gone badly wrong." }),
        planFilePicker(() => { S.tab = 'plan'; render(); }, '⚠️ Choose the plan file to start again'),
      ),
    ),
  );
}

// ---------- start ----------
export function start(adapter) {
  fb = adapter;
  window.__xmasStarted = true;
  render();
  fb.onAuth((user) => {
    S.unsub.forEach(u => { try { u(); } catch { /* ignore */ } });
    S.unsub = [];
    S.user = user || null;
    S.meta = null; S.metaLoaded = false; S.days = {}; S.ideas = {}; S.log = []; S.ideasLoaded = false;
    if (user) {
      const onErr = (e) => { console.error(e); toast("Couldn't load the plan – check your connection.", true); };
      S.unsub.push(fb.watchDoc('trip/meta', (m) => { S.meta = m; S.metaLoaded = true; scheduleRender(); applyPatches(); }, onErr));
      S.unsub.push(fb.watchCol('days', (rows) => { S.days = Object.fromEntries(rows.map(r => [r.id, { ...r, date: r.date || r.id }])); scheduleRender(); }, onErr));
      S.unsub.push(fb.watchCol('ideas', (rows) => { S.ideas = Object.fromEntries(rows.map(r => [r.id, r])); S.ideasLoaded = true; scheduleRender(); applyPatches(); }, onErr));
      S.unsub.push(fb.watchCol('log', (rows) => { S.log = rows; scheduleRender(); }, onErr, { orderBy: 'at', dir: 'desc', limit: 40 }));
      loadWeather();
    }
    render();
  });
}
