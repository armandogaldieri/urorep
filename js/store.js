// Stato locale, persistenza e unione (merge) per la sincronizzazione.
const STATE_KEY = 'urorep:state:v1';
const DECKS_KEY = 'urorep:decks:v1';
const LOCAL_KEY = 'urorep:local:v1'; // impostazioni del solo dispositivo (token, ecc.)
const REMOTE_CACHE_KEY = 'urorep:remote-decks:v1';

export const DAY = 86400000;

export function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayStart(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error('Salvataggio non riuscito', e);
    return false;
  }
}

function randomId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

// ---------- Impostazioni del dispositivo ----------
export const local = read(LOCAL_KEY, {});
if (!local.deviceId) local.deviceId = randomId();
if (local.sound === undefined) local.sound = true;
if (local.haptics === undefined) local.haptics = true;
write(LOCAL_KEY, local);
export function saveLocal() { write(LOCAL_KEY, local); }

// ---------- Stato sincronizzato (progressi) ----------
function emptyState() {
  return {
    v: 1,
    cards: {},       // "deckId:cardId" -> { due, ivl, ease, reps, lapses, first, t }
    xp: {},          // deviceId -> { "YYYY-MM-DD": xp }
    lessons: {},     // "deckId/lessonId" -> { done: ts, best: 0..100, t }
    prefs: { goal: 30, reviewSize: 20, peek: 'always', t: 0 },
    doubts: {},      // "deckId:cardId" -> { note, ts, done, t } oppure { del: true, t } se eliminato
  };
}

export let state = Object.assign(emptyState(), read(STATE_KEY, {}));
state.prefs = Object.assign(emptyState().prefs, state.prefs);

let listeners = [];
export function onChange(fn) { listeners.push(fn); }

export function save({ silent = false } = {}) {
  write(STATE_KEY, state);
  if (!silent) listeners.forEach((fn) => fn('state'));
}

export function replaceState(next) {
  state = Object.assign(emptyState(), next);
  state.prefs = Object.assign(emptyState().prefs, state.prefs);
  save();
}

export function setPref(key, value) {
  state.prefs[key] = value;
  state.prefs.t = Date.now();
  save();
}

export function addXP(amount) {
  const id = local.deviceId;
  const today = dayKey();
  state.xp[id] = state.xp[id] || {};
  state.xp[id][today] = (state.xp[id][today] || 0) + amount;
}

export function xpByDay() {
  const out = {};
  for (const dev of Object.values(state.xp)) {
    for (const [day, xp] of Object.entries(dev)) out[day] = (out[day] || 0) + xp;
  }
  return out;
}

export function xpToday() { return xpByDay()[dayKey()] || 0; }

export function totalXP() {
  return Object.values(xpByDay()).reduce((a, b) => a + b, 0);
}

export function streakInfo() {
  const days = xpByDay();
  const active = (ts) => (days[dayKey(ts)] || 0) > 0;
  let cursor = Date.now();
  const doneToday = active(cursor);
  if (!doneToday) cursor -= DAY;
  let current = 0;
  while (active(cursor)) { current++; cursor -= DAY; }
  // record
  const sorted = Object.keys(days).filter((d) => days[d] > 0).sort();
  let best = 0, run = 0, prev = null;
  for (const d of sorted) {
    const ts = new Date(d + 'T12:00:00').getTime();
    run = prev !== null && Math.round((ts - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = ts;
  }
  return { current, best: Math.max(best, current), doneToday };
}

// ---------- Dubbi segnalati sulle domande ----------
export function doubtList() {
  return Object.entries(state.doubts || {}).filter(([, d]) => d && !d.del).map(([key, d]) => ({ key, ...d }));
}
export function getDoubt(key) {
  const d = state.doubts?.[key];
  return d && !d.del ? d : null;
}
export function setDoubt(key, note) {
  const now = Date.now();
  const prev = getDoubt(key);
  state.doubts[key] = { note: String(note || '').trim(), ts: prev?.ts || now, done: false, t: now };
  save();
}
export function setDoubtDone(key, done) {
  const d = getDoubt(key);
  if (!d) return;
  state.doubts[key] = { ...d, done: !!done, t: Date.now() };
  save();
}
export function removeDoubt(key) {
  state.doubts[key] = { del: true, t: Date.now() };
  save();
}

// ---------- Mazzi importati a mano (sincronizzati anche loro) ----------
// { decks: { id: { deck, t } }, removed: { id: t } }
export let imported = read(DECKS_KEY, { decks: {}, removed: {} });

export function saveImported({ silent = false } = {}) {
  write(DECKS_KEY, imported);
  if (!silent) listeners.forEach((fn) => fn('decks'));
}

export function importDeck(deck) {
  const now = Date.now();
  imported.decks[deck.id] = { deck, t: now };
  delete imported.removed[deck.id];
  saveImported();
}

export function removeImported(id) {
  delete imported.decks[id];
  imported.removed[id] = Date.now();
  saveImported();
}

export function replaceImported(next) {
  imported = { decks: next.decks || {}, removed: next.removed || {} };
  saveImported();
}

export function cachedRemoteDecks() { return read(REMOTE_CACHE_KEY, []); }
export function cacheRemoteDecks(list) { write(REMOTE_CACHE_KEY, list); }

// ---------- Merge ----------
export function mergeState(a, b) {
  const out = emptyState();
  const keys = new Set([...Object.keys(a.cards || {}), ...Object.keys(b.cards || {})]);
  for (const k of keys) {
    const x = a.cards?.[k], y = b.cards?.[k];
    out.cards[k] = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x;
  }
  const devs = new Set([...Object.keys(a.xp || {}), ...Object.keys(b.xp || {})]);
  for (const d of devs) {
    const x = a.xp?.[d] || {}, y = b.xp?.[d] || {};
    out.xp[d] = {};
    for (const day of new Set([...Object.keys(x), ...Object.keys(y)])) {
      out.xp[d][day] = Math.max(x[day] || 0, y[day] || 0);
    }
  }
  const lk = new Set([...Object.keys(a.lessons || {}), ...Object.keys(b.lessons || {})]);
  for (const k of lk) {
    const x = a.lessons?.[k], y = b.lessons?.[k];
    if (!x || !y) { out.lessons[k] = x || y; continue; }
    out.lessons[k] = {
      done: Math.min(x.done || Infinity, y.done || Infinity),
      best: Math.max(x.best || 0, y.best || 0),
      t: Math.max(x.t || 0, y.t || 0),
    };
  }
  for (const k of new Set([...Object.keys(a.doubts || {}), ...Object.keys(b.doubts || {})])) {
    const x = a.doubts?.[k], y = b.doubts?.[k];
    out.doubts[k] = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x;
  }
  const pa = a.prefs || {}, pb = b.prefs || {};
  out.prefs = Object.assign(emptyState().prefs, (pb.t || 0) > (pa.t || 0) ? pb : pa);
  return out;
}

export function mergeImported(a, b) {
  const out = { decks: {}, removed: {} };
  for (const id of new Set([...Object.keys(a.removed || {}), ...Object.keys(b.removed || {})])) {
    out.removed[id] = Math.max(a.removed?.[id] || 0, b.removed?.[id] || 0);
  }
  for (const id of new Set([...Object.keys(a.decks || {}), ...Object.keys(b.decks || {})])) {
    const x = a.decks?.[id], y = b.decks?.[id];
    const pick = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x;
    if ((out.removed[id] || 0) >= (pick.t || 0)) continue;
    out.decks[id] = pick;
    delete out.removed[id];
  }
  return out;
}
