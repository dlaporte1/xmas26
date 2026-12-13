// Christmas 2026 itinerary – app logic.
// All personal content lives in Firebase (behind the family PIN), not in this file.

const SLOTS = {
  allday: { label: 'All day', icon: '📅', order: 0 },
  morning: { label: 'Morning', icon: '🌅', order: 1 },
  afternoon: { label: 'Afternoon', icon: '☀️', order: 2 },
  evening: { label: 'Evening', icon: '🌙', order: 3 },
};
const MODES = {
  big: { label: 'Big day', icon: '🚀' },
  easy: { label: 'Easy day', icon: '🌿' },
  home: { label: 'At home', icon: '🏠' },
};
const CATS = {
  trains: { label: 'Trains', icon: '🚂' },
  lights: { label: 'Christmas lights', icon: '✨' },
  sf: { label: 'San Francisco', icon: '🌉' },
  wine: { label: 'Wine country', icon: '🍷' },
  views: { label: 'Views & nature', icon: '🌲' },
  kids: { label: 'Kids & museums', icon: '🧸' },
  local: { label: 'Close to home', icon: '🏡' },
  custom: { label: 'Family ideas', icon: '💡' },
  home: { label: 'At home', icon: '🎁' },
  travel: { label: 'Travel', icon: '✈️' },
};
const PACKING = [
  'Layers: Bay Area December days are usually mild (roughly 10–16°C / 50–60°F) but evenings get chilly, especially at the coast.',
  'A waterproof jacket – December is part of the rainy season.',
  'Comfy walking shoes that can cope with a muddy trail or wet rocks.',
  'A warm hat and gloves for the evening light shows and train rides.',
  'Sunglasses – winter sun can still be bright.',
  'US plug adapters (two flat pins) for phones and chargers.',
  'A small day bag for snacks, water and spare layers on the big days out.',
];
const HOME = { lat: 37.5485, lng: -121.9886 }; // Fremont (city centre) for the weather forecast

let fb;
const S = {
  user: undefined,
  meta: null, metaLoaded: false,
  days: {}, ideas: {}, log: [],
  who: safeGet('xmas26-who') || '',
  tab: safeGet('xmas26-tab') || 'plan',
  open: new Set(),
  bankCat: 'all', bankAll: false,
  weather: {}, weatherTried: false,
  unsub: [],
  pending: false,
  map: null, mapEl: null, mapLayer: null,
};

// ---------- small helpers ----------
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
      else if (k === 'href') { const u = safeUrl(v); if (u) el.setAttribute('href', u); }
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

function dayLabel(date, long) {
  if (!date) return 'Ideas bank';
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', timeZone: 'UTC' });
  const mo = dt.toLocaleDateString('en-GB', { month: long ? 'long' : 'short', timeZone: 'UTC' });
  return `${wd} ${d} ${mo}`;
}
function todayLA() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}
function sortedDays() { return Object.values(S.days).sort((a, b) => a.date.localeCompare(b.date)); }
function ideasFor(date) {
  return Object.values(S.ideas)
    .filter(i => (i.day || '') === date)
    .sort((a, b) => (SLOTS[a.slot]?.order ?? 9) - (SLOTS[b.slot]?.order ?? 9) || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}
function toast(msg, bad) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status', text: msg });
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2600);
}
async function save(promise, okMsg) {
  try { await promise; if (okMsg) toast(okMsg); }
  catch (e) { console.error(e); toast("Couldn't save – check your internet connection and try again.", true); }
}
function logChange(text) {
  fb.add('log', { who: S.who || 'Someone', text }).catch(e => console.error(e));
}
function timeAgo(d) {
  if (!d) return 'just now';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
function toDate(at) {
  if (!at) return null;
  if (at instanceof Date) return at;
  if (typeof at.toDate === 'function') return at.toDate();
  if (typeof at.seconds === 'number') return new Date(at.seconds * 1000);
  return null;
}

// ---------- rendering control ----------
function scheduleRender() {
  const a = document.activeElement;
  const root = document.getElementById('app');
  if (a && root.contains(a) && ['SELECT', 'INPUT', 'TEXTAREA'].includes(a.tagName)) { S.pending = true; return; }
  requestAnimationFrame(render);
}
document.addEventListener('focusout', () => {
  if (S.pending) { S.pending = false; setTimeout(render, 0); }
});

function render() {
  const root = document.getElementById('app');
  root.replaceChildren();
  if (S.user === undefined) { root.append(splash('Opening…')); return; }
  if (!S.user) { root.append(loginScreen()); return; }
  if (!S.metaLoaded) { root.append(splash('Loading the plan…')); return; }
  if (!S.meta) { root.append(setupScreen()); return; }
  if (!S.who || !(S.meta.family || []).includes(S.who)) { root.append(whoScreen()); return; }
  document.title = S.meta.title || 'Christmas 2026';
  root.append(header(), mainView(), navBar());
}

function splash(text) {
  return h('div', { class: 'center-screen' }, h('div', { class: 'big-emoji', text: '🎄' }), h('p', { class: 'muted', text }));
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
        const c = e2 && e2.code || '';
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
        logChange('loaded the starting plan');
        status.textContent = 'Done!';
        onDone && onDone();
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
    h('p', { text: "The plan is empty. Choose the file called xmas26-plan.json (the one Claude sent you) to load the starting itinerary. You only do this once – after that everyone sees it." }),
    planFilePicker(),
    h('button', { class: 'btn ghost', text: 'Sign out', onclick: () => fb.signOut() }),
  ));
}

function whoScreen() {
  const names = (S.meta && S.meta.family) || [];
  return h('div', { class: 'center-screen' }, h('div', { class: 'card login-card' },
    h('div', { class: 'big-emoji', text: '👋' }),
    h('h1', { class: 'login-title', text: "Who's planning?" }),
    h('p', { class: 'muted', text: 'Pick your name so everyone can see who changed what. This phone will remember it.' }),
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
    return n <= 1 ? '✈️ Grandma & Grandpa arrive today!' : `🎅 ${n} sleeps until Grandma & Grandpa arrive!`;
  }
  if (last && today <= last) {
    const idx = days.findIndex(d => d.date === today);
    return idx >= 0 ? `🎄 Day ${idx + 1} of ${days.length} – ${dayLabel(today, true)}` : '🎄 Enjoy the visit!';
  }
  return '❤️ Thank you for a wonderful Christmas!';
}

function header() {
  return h('header', { class: 'top' },
    h('div', { class: 'snow', 'aria-hidden': 'true' }, Array.from({ length: 18 }, (_, i) => h('span', { style: `left:${(i * 53) % 100}%;animation-delay:${(i * 0.7) % 9}s;animation-duration:${8 + (i % 5) * 2}s;font-size:${8 + (i % 4) * 3}px`, text: '❄' }))),
    h('div', { class: 'top-inner' },
      h('p', { class: 'eyebrow', text: S.meta.subtitle || '' }),
      h('h1', { class: 'title', text: S.meta.title || 'Christmas 2026' }),
      h('p', { class: 'countdown', text: countdownText() }),
      h('button', { class: 'who-chip', onclick: () => { S.who = ''; render(); }, title: 'Change who is planning' }, `Planning as ${S.who} `, h('span', { class: 'chev', text: '▾' })),
    ),
  );
}

function navBar() {
  const tabs = [['plan', '📅', 'Plan'], ['ideas', '💡', 'Ideas'], ['map', '🗺️', 'Map'], ['info', 'ℹ️', 'Info']];
  return h('nav', { class: 'bottom-nav', 'aria-label': 'Sections' }, tabs.map(([k, ic, lb]) => h('button', {
    class: 'nav-btn' + (S.tab === k ? ' active' : ''), 'aria-current': S.tab === k ? 'page' : null,
    onclick: () => { S.tab = k; safeSet('xmas26-tab', k); render(); window.scrollTo({ top: 0 }); },
  }, h('span', { class: 'nav-ic', text: ic }), h('span', { text: lb }))));
}

function mainView() {
  const main = h('main', { class: 'view' });
  if (S.tab === 'ideas') main.append(ideasView());
  else if (S.tab === 'map') main.append(mapView());
  else if (S.tab === 'info') main.append(infoView());
  else main.append(planView());
  return main;
}

// ---------- weather ----------
const WMO = (c) => c === 0 ? ['☀️', 'Sunny'] : c <= 2 ? ['🌤️', 'Partly cloudy'] : c === 3 ? ['☁️', 'Cloudy'] : c <= 48 ? ['🌫️', 'Fog'] : c <= 57 ? ['🌦️', 'Drizzle'] : c <= 67 ? ['🌧️', 'Rain'] : c <= 77 ? ['🌨️', 'Snow'] : c <= 82 ? ['🌧️', 'Showers'] : ['⛈️', 'Storms'];
async function loadWeather() {
  if (S.weatherTried) return;
  S.weatherTried = true;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FLos_Angeles&forecast_days=16`;
    const r = await fetch(url);
    if (!r.ok) return;
    const j = await r.json();
    const d = j.daily || {};
    (d.time || []).forEach((t, i) => {
      S.weather[t] = { code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], pop: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null };
    });
    scheduleRender();
  } catch (e) { console.warn('weather', e); }
}
function weatherChip(date) {
  const w = S.weather[date];
  if (!w || w.max == null) return null;
  const [ic, word] = WMO(w.code);
  const f = Math.round(w.max * 9 / 5 + 32);
  const rain = w.pop != null && w.pop >= 20 ? ` · ${w.pop}% rain` : '';
  return h('span', { class: 'weather', title: `${word} in Fremont`, text: `${ic} ${Math.round(w.max)}°C / ${f}°F${rain}` });
}

// ---------- plan view ----------
function planView() {
  const wrap = h('div', { class: 'stack' });
  wrap.append(h('p', { class: 'intro', text: 'Tap ✓ to put an option in the plan, or use "Move to…" to shift it to another day. Every change saves straight away for the whole family.' }));
  const today = todayLA();
  for (const d of sortedDays()) wrap.append(dayCard(d, d.date === today));
  return wrap;
}

function dayCard(d, isToday) {
  const items = ideasFor(d.date);
  const chosen = items.filter(i => i.chosen);
  const options = items.filter(i => !i.chosen);
  const mode = MODES[d.mode] ? d.mode : 'easy';
  let hint = null;
  if (mode === 'easy' && chosen.some(i => i.effort === 'big' && !i.fixed)) hint = "Heads up: there's a big outing in the plan on an easy day.";
  if (mode === 'home' && chosen.some(i => !i.fixed && i.cat !== 'local' && i.cat !== 'home')) hint = 'This day is marked "At home" but has an outing in the plan.';

  return h('section', { class: 'card day mode-' + mode + (isToday ? ' today' : ''), id: 'day-' + d.date },
    h('div', { class: 'day-head' },
      h('div', {},
        h('p', { class: 'day-date', text: dayLabel(d.date, true) + (isToday ? ' · Today' : '') }),
        h('h2', { class: 'day-title', text: d.title || '' }),
      ),
      weatherChip(d.date),
    ),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Type of day' }, Object.entries(MODES).map(([k, m]) => h('button', {
      class: 'seg-btn' + (mode === k ? ' on' : ''), 'aria-pressed': mode === k ? 'true' : 'false',
      onclick: () => {
        if (mode === k) return;
        save(fb.set(`days/${d.date}`, { mode: k }));
        logChange(`set ${dayLabel(d.date)} to “${m.label}”`);
      },
    }, `${m.icon} ${m.label}`))),
    d.note ? h('p', { class: 'day-note', text: '📝 ' + d.note }) : null,
    hint ? h('p', { class: 'hint', text: hint }) : null,
    h('h3', { class: 'sec', text: 'The plan' }),
    chosen.length ? h('div', { class: 'items' }, chosen.map(i => ideaCard(i))) : h('p', { class: 'empty', text: 'Nothing chosen yet – tap ✓ on an option below.' }),
    options.length ? h('h3', { class: 'sec', text: `Options (${options.length})` }) : null,
    options.length ? h('div', { class: 'items' }, options.map(i => ideaCard(i))) : null,
    h('div', { class: 'day-actions' },
      h('button', { class: 'btn ghost', text: '➕ Add an idea', onclick: () => addToDayModal(d.date) }),
      h('button', { class: 'btn ghost', text: d.note ? '📝 Edit note' : '📝 Add note', onclick: () => noteModal(d) }),
    ),
  );
}

function tagsFor(i) {
  const t = [];
  if (i.kids && i.grownups) t.push(['👨‍👩‍👦 Everyone', 'tag']);
  else if (i.kids) t.push(['🧒 Great for the boys', 'tag']);
  else if (i.grownups) t.push(['🍷 Grown-ups', 'tag']);
  if (i.booking && /book|reserv|ticket|sells out/i.test(i.booking) && !/^free/i.test(i.booking)) t.push(['🎟️ Book ahead', 'tag warn']);
  if (i.effort === 'big') t.push(['🚀 Big outing', 'tag']);
  return t.map(([x, c]) => h('span', { class: c, text: x }));
}

function moveSelect(i, compact) {
  const cur = i.day || '';
  const sel = h('select', {
    class: 'move', 'aria-label': `Move ${i.name} to another day`,
    onchange: () => {
      const to = sel.value;
      if (to === '__') return;
      save(fb.update(`ideas/${i.id}`, { day: to, chosen: false }), to ? `Moved to ${dayLabel(to)}` : 'Moved to the ideas bank');
      logChange(`moved “${i.name}” to ${to ? dayLabel(to) : 'the ideas bank'}`);
    },
  }, h('option', { value: '__', text: cur ? 'Move to…' : 'Add to a day…', selected: true, disabled: true }),
    sortedDays().filter(d => d.date !== cur).map(d => h('option', { value: d.date, text: `${dayLabel(d.date)} – ${d.title || ''}` })),
    cur ? h('option', { value: '', text: '💡 Back to the ideas bank' }) : null,
  );
  return sel;
}

function ideaCard(i, opts = {}) {
  const open = S.open.has(i.id);
  const slot = SLOTS[i.slot] || SLOTS.allday;
  const url = safeUrl(i.url);
  const dir = i.mapq ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(i.mapq)}` : null;
  const toggleOpen = () => { open ? S.open.delete(i.id) : S.open.add(i.id); render(); };

  const details = open ? h('div', { class: 'details' },
    i.desc ? h('p', { text: i.desc }) : null,
    i.when ? h('p', {}, h('strong', { text: '🕒 When: ' }), i.when) : null,
    i.booking ? h('p', {}, h('strong', { text: '🎟️ Tickets: ' }), i.booking) : null,
    i.drive ? h('p', {}, h('strong', { text: '🚗 Getting there: ' }), i.drive) : null,
    i.tips && i.tips.length ? h('ul', { class: 'tips' }, i.tips.map(t => h('li', { text: t }))) : null,
    h('div', { class: 'links' },
      url ? h('a', { class: 'btn small', href: url, target: '_blank', rel: 'noopener', text: '🌐 Website' }) : null,
      dir ? h('a', { class: 'btn small', href: dir, target: '_blank', rel: 'noopener', text: '🧭 Directions' }) : null,
    ),
    !i.fixed ? h('label', { class: 'slot-row' }, 'Time of day: ', h('select', {
      class: 'slot-sel',
      onchange: (e) => { save(fb.update(`ideas/${i.id}`, { slot: e.target.value })); logChange(`set “${i.name}” to ${SLOTS[e.target.value].label.toLowerCase()}`); },
    }, Object.entries(SLOTS).map(([k, s]) => h('option', { value: k, text: `${s.icon} ${s.label}`, selected: (i.slot || 'allday') === k })))) : null,
    i.cat === 'custom' ? h('button', {
      class: 'btn small danger', text: '🗑️ Delete this idea',
      onclick: () => { if (confirm(`Delete “${i.name}” for everyone?`)) { save(fb.del(`ideas/${i.id}`), 'Deleted'); logChange(`deleted the idea “${i.name}”`); } },
    }) : null,
    i.addedBy ? h('p', { class: 'tiny muted', text: `Added by ${i.addedBy}` }) : null,
  ) : null;

  return h('article', { class: 'idea' + (i.chosen ? ' chosen' : '') + (i.fixed ? ' fixed' : '') },
    h('div', { class: 'idea-top' },
      h('div', { class: 'idea-emoji', 'aria-hidden': 'true', text: i.emoji || '📍' }),
      h('div', { class: 'idea-body' },
        h('h4', { class: 'idea-name' }, h('button', { class: 'linkish', onclick: toggleOpen, 'aria-expanded': open ? 'true' : 'false', text: i.name })),
        h('p', { class: 'idea-meta' },
          h('span', { class: 'slot', text: `${slot.icon} ${slot.label}` }),
          opts.showDay && i.day ? h('span', { class: 'slot', text: `📅 ${dayLabel(i.day)}` }) : null,
          i.drive ? h('span', { class: 'drive', text: `🚗 ${i.drive}` }) : null,
        ),
        !open && i.desc ? h('p', { class: 'idea-desc', text: i.desc }) : null,
        h('div', { class: 'tags' }, tagsFor(i)),
      ),
    ),
    details,
    h('div', { class: 'idea-actions' },
      i.fixed ? h('span', { class: 'fixed-label', text: '📌 Fixed' })
        : i.day ? h('button', {
          class: 'btn choose' + (i.chosen ? ' on' : ''), 'aria-pressed': i.chosen ? 'true' : 'false',
          text: i.chosen ? '✓ In the plan' : '✓ Choose',
          onclick: () => {
            save(fb.update(`ideas/${i.id}`, { chosen: !i.chosen }));
            logChange(i.chosen ? `took “${i.name}” out of the plan for ${dayLabel(i.day)}` : `chose “${i.name}” for ${dayLabel(i.day)}`);
          },
        }) : h('span'),
      !i.fixed ? moveSelect(i) : h('span'),
      h('button', { class: 'btn small ghost more', onclick: toggleOpen, text: open ? 'Less ▴' : 'More ▾' }),
    ),
  );
}

// ---------- modals ----------
function openModal(title, body) {
  closeModal();
  const root = document.getElementById('modal-root');
  const close = h('button', { class: 'modal-x', 'aria-label': 'Close', text: '✕', onclick: closeModal });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', { text: title }), close), body);
  const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) closeModal(); } }, sheet);
  root.append(overlay);
  document.body.classList.add('modal-open');
  setTimeout(() => { const f = sheet.querySelector('input,textarea,select'); (f || close).focus(); }, 30);
}
function closeModal() {
  document.getElementById('modal-root').replaceChildren();
  document.body.classList.remove('modal-open');
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

function noteModal(d) {
  const ta = h('textarea', { rows: 4, class: 'field', placeholder: 'e.g. Pack a picnic, leave by 9 AM…', value: d.note || '' });
  openModal(`Note for ${dayLabel(d.date)}`, h('div', { class: 'stack' }, ta,
    h('button', {
      class: 'btn primary wide', text: 'Save note',
      onclick: () => { const v = ta.value.trim(); save(fb.set(`days/${d.date}`, { note: v }), 'Note saved'); logChange(`updated the note for ${dayLabel(d.date)}`); closeModal(); },
    })));
}

function addToDayModal(date) {
  const bank = Object.values(S.ideas).filter(i => !i.day).sort((a, b) => a.name.localeCompare(b.name));
  const list = bank.length ? h('div', { class: 'pick-list' }, bank.map(i => h('button', {
    class: 'pick',
    onclick: () => { save(fb.update(`ideas/${i.id}`, { day: date, chosen: false }), `Added to ${dayLabel(date)}`); logChange(`added “${i.name}” to ${dayLabel(date)}`); closeModal(); },
  }, h('span', { class: 'pick-emoji', text: i.emoji || '📍' }), h('span', {}, h('strong', { text: i.name }), h('br'), h('span', { class: 'tiny muted', text: (CATS[i.cat] || CATS.custom).label + (i.drive ? ' · ' + i.drive : '') }))))) : h('p', { class: 'muted', text: 'The ideas bank is empty – every idea is already on a day.' });
  openModal(`Add to ${dayLabel(date)}`, h('div', { class: 'stack' },
    h('p', { class: 'muted', text: 'Pick something from the ideas bank, or create your own.' }),
    h('button', { class: 'btn primary wide', text: '✏️ Create a new idea', onclick: () => newIdeaModal(date) }),
    list));
}

function newIdeaModal(date) {
  const name = h('input', { class: 'field', placeholder: 'e.g. Breakfast at the diner', maxlength: 80 });
  const emoji = h('select', { class: 'field' }, ['📍', '🍽️', '☕', '🛍️', '🎄', '🚂', '🌲', '🌊', '🍷', '🧸', '🎭', '⛪', '🏖️', '🎳'].map(e => h('option', { value: e, text: e })));
  const day = h('select', { class: 'field' }, h('option', { value: '', text: '💡 Ideas bank (no day yet)' }), sortedDays().map(d => h('option', { value: d.date, text: dayLabel(d.date), selected: d.date === date })));
  const slot = h('select', { class: 'field' }, Object.entries(SLOTS).map(([k, s]) => h('option', { value: k, text: `${s.icon} ${s.label}` })));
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
      const data = { name: n, emoji: emoji.value, cat: 'custom', day: day.value, slot: slot.value, chosen: false, effort: 'easy', drive: null, kids: true, grownups: true, booking: null, when: null, desc: desc.value.trim(), tips: [], url: l || null, lat, lng, mapq: p || null, order: 99, addedBy: S.who };
      await save(fb.set(`ideas/${id}`, data), 'Idea added');
      logChange(`added a new idea “${n}”${day.value ? ' to ' + dayLabel(day.value) : ' to the ideas bank'}`);
      closeModal();
    },
  });
  openModal('New idea', h('div', { class: 'stack form' },
    h('label', {}, 'Name', name),
    h('div', { class: 'row2' }, h('label', {}, 'Icon', emoji), h('label', {}, 'Time of day', slot)),
    h('label', {}, 'Day', day),
    h('label', {}, 'Details', desc),
    h('label', {}, 'Website', link),
    h('label', {}, 'Place', place),
    err, go));
}

// ---------- ideas view ----------
function ideasView() {
  const all = Object.values(S.ideas).filter(i => !i.fixed && i.cat !== 'home');
  const pool = S.bankAll ? all : all.filter(i => !i.day);
  const cats = ['all', ...Object.keys(CATS).filter(k => pool.some(i => i.cat === k))];
  if (!cats.includes(S.bankCat)) S.bankCat = 'all';
  const shown = pool.filter(i => S.bankCat === 'all' || i.cat === S.bankCat).sort((a, b) => a.name.localeCompare(b.name));
  return h('div', { class: 'stack' },
    h('p', { class: 'intro', text: S.bankAll ? 'Every idea, including the ones already on a day.' : 'Spare ideas not on any day yet. Use "Add to a day…" to put one into the plan.' }),
    h('div', { class: 'seg' },
      h('button', { class: 'seg-btn' + (!S.bankAll ? ' on' : ''), text: '💡 Ideas bank', onclick: () => { S.bankAll = false; render(); } }),
      h('button', { class: 'seg-btn' + (S.bankAll ? ' on' : ''), text: '📚 All ideas', onclick: () => { S.bankAll = true; render(); } }),
    ),
    h('div', { class: 'chips' }, cats.map(k => h('button', {
      class: 'chip' + (S.bankCat === k ? ' on' : ''), text: k === 'all' ? 'Everything' : `${CATS[k].icon} ${CATS[k].label}`,
      onclick: () => { S.bankCat = k; render(); },
    }))),
    h('button', { class: 'btn primary wide', text: '✏️ Add your own idea', onclick: () => newIdeaModal('') }),
    shown.length ? h('div', { class: 'items' }, shown.map(i => ideaCard(i, { showDay: true }))) : h('p', { class: 'empty', text: 'Nothing here right now.' }),
  );
}

// ---------- map view ----------
function mapView() {
  const wrap = h('div', { class: 'stack' });
  if (!window.L) {
    wrap.append(h('p', { class: 'empty', text: "The map couldn't load – check your internet connection and reopen this tab." }));
    return wrap;
  }
  wrap.append(h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'dot chosen' }), 'In the plan'),
    h('span', {}, h('i', { class: 'dot option' }), 'Option on a day'),
    h('span', {}, h('i', { class: 'dot bank' }), 'Ideas bank'),
  ));
  if (!S.mapEl) S.mapEl = h('div', { class: 'map' });
  wrap.append(S.mapEl);
  wrap.append(h('p', { class: 'tiny muted', text: 'Tap a pin for the day and directions. Drive times in the plan are from Fremont and approximate.' }));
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
    if (typeof i.lat !== 'number' || typeof i.lng !== 'number') continue;
    const kind = i.chosen ? 'chosen' : i.day ? 'option' : 'bank';
    const color = kind === 'chosen' ? '#b3261e' : kind === 'option' ? '#1d6b4f' : '#c9961a';
    const m = L.circleMarker([i.lat, i.lng], { radius: kind === 'chosen' ? 10 : 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.95 });
    const pop = h('div', { class: 'pop' },
      h('strong', { text: `${i.emoji || '📍'} ${i.name}` }), h('br'),
      h('span', { text: i.day ? `${dayLabel(i.day)}${i.chosen ? ' · in the plan' : ' · option'}` : 'Ideas bank' }), h('br'),
      i.mapq ? h('a', { href: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(i.mapq)}`, target: '_blank', rel: 'noopener', text: '🧭 Directions' }) : null,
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
      haveWeather ? h('div', { class: 'wx-list' }, tripDays.map(d => h('p', { class: 'wx-row' }, h('span', { text: dayLabel(d.date) }), weatherChip(d.date) || h('span', { class: 'muted', text: '–' }))))
        : h('p', { class: 'muted', text: 'The forecast appears here about two weeks before each day.' }),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '🧳 Packing tips' }),
      h('ul', { class: 'tips' }, PACKING.map(p => h('li', { text: p }))),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '🕘 Recent changes' }),
      S.log.length ? h('ul', { class: 'log' }, S.log.map(e => h('li', {}, h('strong', { text: e.who || 'Someone' }), ' ', e.text || '', h('span', { class: 'tiny muted', text: ' · ' + timeAgo(toDate(e.at)) })))) : h('p', { class: 'muted', text: 'No changes yet.' }),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '🙋 How this works' }),
      h('ul', { class: 'tips' },
        h('li', { text: 'Each day has options. Tap ✓ Choose to put one in the plan.' }),
        h('li', { text: 'Use "Move to…" to shift an idea to a different day or back to the ideas bank.' }),
        h('li', { text: 'Switch a day between Big day, Easy day and At home to suit how everyone feels.' }),
        h('li', { text: 'Everyone sees changes straight away – no need to save or refresh.' }),
      ),
    ),
    h('section', { class: 'card' },
      h('h2', { text: '⚙️ This device' }),
      h('p', {}, `Planning as ${S.who}. `, h('button', { class: 'linkish', text: 'Change name', onclick: () => { S.who = ''; render(); } })),
      h('button', { class: 'btn ghost', text: 'Sign out of this device', onclick: () => { if (confirm('Sign out? You will need the family PIN to get back in.')) fb.signOut(); } }),
      h('details', { class: 'danger-zone' },
        h('summary', { text: 'Start again from the original plan' }),
        h('p', { class: 'muted', text: "This wipes everyone's choices and changes and reloads the plan file. Only use it if something has gone badly wrong." }),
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
    S.meta = null; S.metaLoaded = false; S.days = {}; S.ideas = {}; S.log = [];
    if (user) {
      const onErr = (e) => { console.error(e); toast("Couldn't load the plan – check your connection.", true); };
      S.unsub.push(fb.watchDoc('trip/meta', (m) => { S.meta = m; S.metaLoaded = true; scheduleRender(); }, onErr));
      S.unsub.push(fb.watchCol('days', (rows) => { S.days = Object.fromEntries(rows.map(r => [r.id, { ...r, date: r.date || r.id }])); scheduleRender(); }, onErr));
      S.unsub.push(fb.watchCol('ideas', (rows) => { S.ideas = Object.fromEntries(rows.map(r => [r.id, r])); scheduleRender(); }, onErr));
      S.unsub.push(fb.watchCol('log', (rows) => { S.log = rows; scheduleRender(); }, onErr, { orderBy: 'at', dir: 'desc', limit: 40 }));
      loadWeather();
    }
    render();
  });
}
