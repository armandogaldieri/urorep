import * as store from './store.js';
import { schedule, nextInterval, formatInterval } from './srs.js';
import * as sync from './sync.js';
import { t, lang, setLang, loc } from './i18n.js';

const VERSION = '1.6.0';
const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

let remoteDecks = store.cachedRemoteDecks();
let route = { name: 'home' };
let session = null;
let sheet = null;
let installPrompt = null;
let syncStatus = { busy: false, error: null };
let zoom = null;
let doubtSheet = null; // { key } quando è aperto il foglio "Segnala un dubbio"
// contenuti cifrati (decks/vault.json): chiave ricavata dalla password, salvata solo sul dispositivo
let vault = null, vaultKey = null, manifest = null, unlock = { busy: false, error: null };
let locked = !!store.local.vaultSeen && !store.local.vaultKey;
const imgURLs = new Map(), imgLoading = new Map();

// ---------------------------------------------------------------- icone
const ic = (d, fill = false) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.startsWith('<') ? d : `<path d="${d}"/>`}</svg>`;
const I = {
  flame: ic('M12 2.5c.6 3.2 4.6 5.4 5.6 9.3A6 6 0 0 1 12 21.5a6 6 0 0 1-6-6.2c0-2.6 1.4-4.4 2.8-5.6-.1 1.7.6 3 1.8 3.6C10.3 10 10.6 5.6 12 2.5z', true),
  bolt: ic('M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13z', true),
  home: ic('M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z'),
  chart: ic('M5 20V11M12 20V4M19 20v-6'),
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  back: ic('M15 18l-6-6 6-6'),
  close: ic('M6 6l12 12M18 6 6 18'),
  check: ic('M5 12.5l4.5 4.5L19 7.5'),
  star: ic('M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.8l6.1-.9z', true),
  book: ic('M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19'),
  cards: ic('<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>'),
  sync: ic('M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18.5 3v4.5H14M5.5 21v-4.5H10'),
  dumbbell: ic('M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11'),
  trophy: ic('M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3'),
  x: ic('M7 7l10 10M17 7 7 17'),
  lock: ic('<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  notes: ic('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M9.5 9.5V20"/>'),
  image: ic('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8 8.5"/>'),
  down: ic('M6 9l6 6 6-6'),
  next: ic('M9 6l6 6-6 6'),
  flag: ic('M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11'),
  copy: ic('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>'),
};

// ---------------------------------------------------------------- utilità
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const plural = (n, one, many) => `${n} ${n === 1 ? t(one) : t(many)}`;
// Colore per argomento: tonalità calde/verdi che stanno bene col giallo (niente blu/viola).
const HUES = [28, 152, 192, 345, 172, 8, 120];
const hue = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 997; return HUES[h % HUES.length]; };

let toastTimer;
function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $toast.classList.remove('show'), 2600);
}

let audioCtx;
function sfx(kind) {
  if (store.local.haptics && navigator.vibrate) {
    if (kind === 'bad') navigator.vibrate([40, 40, 40]);
    if (kind === 'ok') navigator.vibrate(15);
  }
  if (!store.local.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = { ok: [[660, 0], [880, 0.09]], bad: [[220, 0], [180, 0.12]], done: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]] }[kind];
    for (const [f, at] of seq) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = kind === 'bad' ? 'square' : 'sine';
      o.frequency.value = f;
      const t = audioCtx.currentTime + at;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.05 : 0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.18);
    }
  } catch { /* audio non disponibile */ }
}

// ---------------------------------------------------------------- mazzi
function validateDeck(d) {
  if (!d || typeof d !== 'object') throw new Error('Il file non contiene un mazzo valido.');
  const errs = [];
  for (const f of ['id', 'title', 'topic']) if (!d[f] || typeof d[f] !== 'string') errs.push(`manca "${f}"`);
  if (!Array.isArray(d.lessons) || !d.lessons.length) errs.push('nessuna lezione');
  const ids = new Set();
  (d.lessons || []).forEach((l, li) => {
    if (!l.id) l.id = 'l' + (li + 1);
    if (!l.title) l.title = `Lezione ${li + 1}`;
    if (!Array.isArray(l.cards) || !l.cards.length) errs.push(`lezione ${li + 1} senza carte`);
    (l.cards || []).forEach((c, ci) => {
      const w = `lezione ${li + 1}, carta ${ci + 1}`;
      if (!c.id) errs.push(`${w}: manca id`);
      else if (ids.has(c.id)) errs.push(`${w}: id "${c.id}" ripetuto`);
      else ids.add(c.id);
      if (c.type === 'flashcard') { if (!c.front || !c.back) errs.push(`${w}: servono front e back`); }
      else if (c.type === 'mcq') { if (!c.question || !Array.isArray(c.options) || c.options.length < 2 || !(c.answer >= 0 && c.answer < c.options.length)) errs.push(`${w}: domanda a scelta multipla incompleta`); }
      else if (c.type === 'truefalse') { if (!c.statement || typeof c.answer !== 'boolean') errs.push(`${w}: vero/falso incompleto`); }
      else if (c.type === 'cloze') { if (!c.text || !/\{\{.+?\}\}/.test(c.text)) errs.push(`${w}: manca lo spazio {{...}}`); }
      else errs.push(`${w}: tipo "${c.type}" sconosciuto`);
    });
  });
  if (errs.length) throw new Error(errs.slice(0, 4).join('; ') + (errs.length > 4 ? ` (e altri ${errs.length - 4})` : ''));
  // schede di ripasso: facoltative, quelle malformate vengono scartate senza bloccare il mazzo
  d.review = (Array.isArray(d.review) ? d.review : []).filter((r) => r && r.id && r.title && Array.isArray(r.blocks));
  return d;
}

// ---------------------------------------------------------------- schede di ripasso
const sheetsOf = (deck) => deck.review || [];
const findSheet = (deck, id) => sheetsOf(deck).find((r) => r.id === id);
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', gif: 'image/gif' };

// figure: in chiaro (sviluppo) è un percorso; con i contenuti cifrati la figura va scaricata e decifrata
function loadImage(src) {
  if (imgURLs.has(src)) return Promise.resolve(imgURLs.get(src));
  if (!imgLoading.has(src)) {
    imgLoading.set(src, fetchDecrypt(manifest.images[src]).then((buf) => {
      const url = URL.createObjectURL(new Blob([buf], { type: MIME[src.split('.').pop().toLowerCase()] || 'application/octet-stream' }));
      imgURLs.set(src, url);
      return url;
    }).finally(() => imgLoading.delete(src)));
  }
  return imgLoading.get(src);
}

function imageURL(src) {
  if (/^(https?:|data:)/.test(src)) return src;
  if (!store.local.vaultSeen) return 'decks/' + src;
  if (imgURLs.has(src)) return imgURLs.get(src);
  if (manifest?.images[src]) {
    loadImage(src).then(() => {
      // ridisegno solo se la figura è ancora sullo schermo (non perdo ciò che si sta scrivendo altrove)
      if ([...document.querySelectorAll('[data-img]')].some((el) => el.dataset.img === src)) render();
    }).catch((e) => console.warn('Figura non disponibile', src, e));
  }
  return null;
}

// ---------------------------------------------------------------- cifratura
const b64 = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};
const parseJSON = (buf) => JSON.parse(new TextDecoder().decode(buf));

async function deriveVaultKey(pw, v) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64.dec(v.salt), iterations: v.iter }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
}

async function fetchDecrypt(path, key = vaultKey) {
  const res = await fetch('decks/' + path, { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const u = new Uint8Array(await res.arrayBuffer());
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12));
}

async function storedKey(v) {
  if (!store.local.vaultKey || store.local.vaultSalt !== v.salt) return null;
  try { return await crypto.subtle.importKey('raw', b64.dec(store.local.vaultKey), 'AES-GCM', true, ['decrypt']); } catch { return null; }
}

function lockDevice() {
  delete store.local.vaultKey;
  delete store.local.vaultSalt;
  store.saveLocal();
  vaultKey = null; manifest = null; locked = true;
  for (const u of imgURLs.values()) URL.revokeObjectURL(u);
  imgURLs.clear();
  remoteDecks = [];
  store.cacheRemoteDecks([]);
}

function renderBlocks(blocks) {
  return blocks.map((b) => {
    switch (b.type) {
      case 'text': return `<p class="rv-text">${fmt(b.text)}</p>`;
      case 'key': return `<div class="rv-key">${fmt(b.text)}</div>`;
      case 'list': return `${b.title ? `<div class="rv-sub">${fmt(b.title)}</div>` : ''}<ul class="rv-list">${(b.items || []).map((x) => `<li>${fmt(x)}</li>`).join('')}</ul>`;
      case 'table': return `${b.title ? `<div class="rv-sub">${fmt(b.title)}</div>` : ''}<div class="rv-table-wrap"><table class="rv-table">
        ${b.head ? `<thead><tr>${b.head.map((h) => `<th scope="col">${fmt(h)}</th>`).join('')}</tr></thead>` : ''}
        <tbody>${(b.rows || []).map((r) => `<tr>${r.map((cell, i) => (i === 0 ? `<th scope="row">${fmt(cell)}</th>` : `<td>${fmt(cell)}</td>`)).join('')}</tr>`).join('')}</tbody>
      </table></div>${b.note ? `<p class="rv-note">${fmt(b.note)}</p>` : ''}`;
      case 'image': {
        const url = imageURL(b.src);
        const pic = url
          ? `<button class="rv-img" data-action="zoom" data-src="${esc(url)}" data-alt="${esc(b.alt || '')}" aria-label="${t('Ingrandisci immagine')}"><img src="${esc(url)}" alt="${esc(b.alt || '')}"><span class="rv-zoom">${I.image}${t('Ingrandisci')}</span></button>`
          : `<div class="rv-img rv-loading" data-img="${esc(b.src)}">${I.image}<span>${t('Caricamento figura…')}</span></div>`;
        return `<figure class="rv-fig">${pic}${b.caption ? `<figcaption>${fmt(b.caption)}</figcaption>` : ''}</figure>`;
      }
      default: return '';
    }
  }).join('');
}

function sheetKinds(sh) {
  const ty = new Set(sh.blocks.map((b) => b.type));
  return `${ty.has('table') ? `<span class="kind">${I.notes}${t('tabella')}</span>` : ''}${ty.has('image') ? `<span class="kind">${I.image}${t('figura')}</span>` : ''}`;
}

// scarica in anticipo le figure, così restano disponibili anche offline
function prefetchImages(decks) {
  for (const d of decks) for (const r of sheetsOf(d)) for (const b of r.blocks) {
    if (b.type !== 'image' || !b.src || /^(https?:|data:)/.test(b.src)) continue;
    if (manifest?.images[b.src]) loadImage(b.src).catch(() => {});
    else if (!store.local.vaultSeen) fetch('decks/' + b.src).catch(() => {});
  }
}

function setRemoteDecks(list) {
  remoteDecks = list;
  store.cacheRemoteDecks(list);
  if (!session) render();
  prefetchImages(list);
}

async function loadRemoteDecks() {
  let vr = null;
  try { vr = await fetch('decks/vault.json', { cache: 'no-cache' }); } catch (e) { console.warn('Offline: uso la copia salvata dei mazzi', e); return; }
  if (vr.ok) {
    try {
      vault = await vr.json();
      if (!store.local.vaultSeen) { store.local.vaultSeen = true; store.saveLocal(); }
      vaultKey = vaultKey || await storedKey(vault);
      if (!vaultKey) {
        // password cambiata o mai inserita su questo dispositivo
        lockDevice();
        if (!session) render();
        return;
      }
      try { manifest = parseJSON(await fetchDecrypt(vault.manifest)); }
      catch (e) { if (e.name === 'OperationError') { lockDevice(); if (!session) render(); return; } throw e; }
      locked = false;
      const list = [];
      const en = lang === 'en' ? manifest.decks_en || {} : {};
      for (const p of manifest.decks) {
        try {
          const d = validateDeck(parseJSON(await fetchDecrypt(p)));
          if (en[d.id]) {
            try { list.push(validateDeck(parseJSON(await fetchDecrypt(en[d.id])))); continue; }
            catch (e) { console.warn('Traduzione non valida', d.id, e); }
          }
          if (lang === 'en') d.untranslated = true;
          list.push(d);
        }
        catch (e) { console.warn('Mazzo non valido', p, e); }
      }
      setRemoteDecks(list);
    } catch (e) {
      console.warn('Mazzi cifrati non raggiungibili, uso la copia salvata', e);
    }
    return;
  }
  // nessun vault: mazzi in chiaro (solo per sviluppo locale)
  try {
    const idx = await (await fetch('decks/index.json', { cache: 'no-cache' })).json();
    const files = idx.decks || [];
    const list = [];
    for (const f of files) {
      try { list.push(validateDeck(await (await fetch('decks/' + f, { cache: 'no-cache' })).json())); }
      catch (e) { console.warn('Mazzo non valido', f, e); }
    }
    setRemoteDecks(list);
  } catch (e) {
    console.warn('Mazzi online non raggiungibili, uso la copia salvata', e);
  }
}

function allDecks() {
  const map = new Map();
  for (const d of remoteDecks) map.set(d.id, { ...d, origin: 'online' });
  for (const { deck } of Object.values(store.imported.decks)) map.set(deck.id, { ...deck, origin: 'importato' });
  return [...map.values()];
}

const ck = (deck, card) => `${deck.id}:${card.id}`;
const untranslated = () => remoteDecks.some((d) => d.untranslated);

const CATS = ['Anatomia', 'Linee guida', 'Chirurgia'];
const catOf = (d) => (typeof d.category === 'string' && d.category.trim()) || 'Altro';
const tkey = (d) => `${catOf(d)} › ${d.topic}`;

function topics() {
  const m = new Map();
  for (const d of allDecks()) {
    const k = tkey(d);
    const t = m.get(k) || { key: k, name: d.topic, cat: catOf(d), decks: [], lessons: [], items: [] };
    t.decks.push(d);
    if (typeof d.topicOrder === 'number') t.order = Math.min(t.order ?? Infinity, d.topicOrder);
    for (const l of d.lessons) {
      t.lessons.push({ deck: d, lesson: l, key: `${d.id}/${l.id}` });
      for (const c of l.cards) t.items.push({ deck: d, lesson: l, card: c, key: ck(d, c) });
    }
    m.set(k, t);
  }
  return [...m.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'it'));
}

const allItems = () => topics().flatMap((t) => t.items);
const isSeen = (it) => !!store.state.cards[it.key];
const findItem = (key) => allItems().find((it) => it.key === key) || null;

// ---------------------------------------------------------------- dubbi sulle domande
const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\s*\n\s*/g, ' ').trim();
function cardQuestion(c) {
  if (c.type === 'mcq') return c.question;
  if (c.type === 'truefalse') return c.statement;
  if (c.type === 'flashcard') return c.front;
  if (c.type === 'cloze') { const z = parseCloze(c.text); return `${z.before}____${z.after}`; }
  return '';
}
function cardAnswer(c) {
  if (c.type === 'mcq') return c.options[c.answer];
  if (c.type === 'truefalse') return c.answer ? t('Vero') : t('Falso');
  if (c.type === 'flashcard') return c.back;
  if (c.type === 'cloze') return parseCloze(c.text).answer;
  return '';
}
function openDoubt(key) { doubtSheet = { key }; render(); }
function renderDoubtSheet() {
  const it = findItem(doubtSheet.key);
  const d = store.getDoubt(doubtSheet.key);
  return `<div class="sheet-backdrop" data-action="doubt-close"></div>
  <div class="sheet doubt-sheet" role="dialog" aria-label="${t('Segnala un dubbio')}">
    <div class="sheet-grip"></div>
    <div class="eyebrow">${d ? t('Dubbio segnalato') : t('Segnala un dubbio')}</div>
    ${it ? `<p class="doubt-q small">${fmt(cardQuestion(it.card))}</p>` : ''}
    <label class="row-label" for="doubt-text">${t('Cosa non ti convince?')}</label>
    <textarea id="doubt-text" class="text-input doubt-text" rows="4" placeholder="${t('Es. la risposta mi sembra diversa da quella del documento, la domanda è ambigua…')}">${esc(d?.note || '')}</textarea>
    <p class="muted small">${t('Lo ritrovi in <b>Impostazioni → Dubbi sulle domande</b>, pronto da mandare a Claude.')}</p>
    <button class="btn primary block" data-action="doubt-save">${d ? t('Aggiorna dubbio') : t('Salva dubbio')}</button>
    <div class="btn-row center">
      <button class="link" data-action="doubt-close">${t('Annulla')}</button>
      ${d ? `<button class="link danger" data-action="doubt-remove">${t('Elimina dubbio')}</button>` : ''}
    </div>
  </div>`;
}
function doubtsText(list) {
  const lines = [t('Dubbi urorep: {n} ({date})', { n: plural(list.length, 'domanda', 'domande'), date: new Date().toLocaleDateString(loc()) }), ''];
  list.forEach((d, i) => {
    const it = findItem(d.key);
    lines.push(`${i + 1}. [${d.key}]${it ? ` ${it.deck.title} · ${it.lesson.title}${it.card.ref ? ` (${it.card.ref})` : ''}` : t(' (carta non più presente)')}`);
    if (it) {
      lines.push(`${t('D: ')}${plain(cardQuestion(it.card))}`);
      lines.push(`${t('R: ')}${plain(cardAnswer(it.card))}`);
    }
    lines.push(`${t('Dubbio: ')}${d.note ? plain(d.note) : t('(nessuna nota)')}`, '');
  });
  return lines.join('\n').trim();
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const ta = Object.assign(document.createElement('textarea'), { value: text });
  ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  return ok;
}
function renderDoubts() {
  const all = store.doubtList().sort((a, b) => b.ts - a.ts);
  const open = all.filter((d) => !d.done), done = all.filter((d) => d.done);
  const item = (d) => {
    const it = findItem(d.key);
    return `<li class="doubt-item ${d.done ? 'done' : ''}">
      <div class="doubt-src">${it ? `${esc(it.deck.title)} · ${esc(it.lesson.title)}` : esc(d.key)} · ${new Date(d.ts).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}</div>
      ${it ? `<div class="doubt-q">${fmt(cardQuestion(it.card))}</div><div class="doubt-a">${t('Risposta:')} <b>${fmt(cardAnswer(it.card))}</b></div>` : `<div class="doubt-q muted">${t('Questa carta non è più nei quiz.')}</div>`}
      <div class="doubt-note">${d.note ? fmt(d.note) : `<span class="muted">${t('Nessuna nota')}</span>`}</div>
      <div class="doubt-actions">
        <button class="link" data-action="doubt-edit" data-key="${esc(d.key)}">${t('Modifica')}</button>
        <button class="link" data-action="doubt-done" data-key="${esc(d.key)}" data-v="${d.done ? '' : '1'}">${d.done ? t('Riapri') : t('Risolto')}</button>
        <button class="link danger" data-action="doubt-delete" data-key="${esc(d.key)}">${t('Elimina')}</button>
      </div>
    </li>`;
  };
  return `${backBar(t('Dubbi sulle domande'))}
  <main class="screen">
    ${all.length ? '' : `<div class="card center"><div class="empty-icon">${I.flag}</div><p><b>${t('Nessun dubbio segnalato')}</b></p><p class="muted small">${t('Durante un quiz tocca la bandierina in alto per segnalare una domanda che non ti convince.')}</p></div>`}
    ${open.length ? `<section class="card">
      <p class="small">${t('Quando vuoi che Claude li ricontrolli, tocca <b>Copia per Claude</b> e incolla il testo nella chat.')}</p>
      <button class="btn primary block" data-action="doubts-copy">${I.copy}${t('Copia per Claude ({n})', { n: open.length })}</button>
    </section>
    <h2 class="section-title">${t('Da chiarire')}</h2>
    <ul class="doubt-list">${open.map(item).join('')}</ul>` : ''}
    ${done.length ? `<h2 class="section-title">${t('Risolti')}</h2><ul class="doubt-list">${done.map(item).join('')}</ul>` : ''}
  </main>`;
}
function dueItems(items) {
  const now = Date.now();
  return items.filter((it) => { const c = store.state.cards[it.key]; return c && c.due <= now; });
}

// ---------------------------------------------------------------- sessione
function begin(opts) {
  if (!opts.items.length) { toast(t('Nessuna carta disponibile.')); return; }
  session = {
    ...opts,
    queue: [...opts.items],
    pos: 0,
    total: opts.items.length,
    doneCount: 0,
    first: {},
    xp: 0,
    combo: 0,
    started: Date.now(),
    streakBefore: store.streakInfo(),
    goalBefore: store.xpToday() >= store.state.prefs.goal,
  };
  sheet = null;
  present();
  render();
  window.scrollTo(0, 0);
}

function startLesson(key, practice) {
  const entry = topics().flatMap((t) => t.lessons).find((l) => l.key === key);
  if (!entry) return;
  const items = entry.lesson.cards.map((card) => ({ deck: entry.deck, lesson: entry.lesson, card, key: ck(entry.deck, card) }));
  begin({ mode: practice ? 'practice' : 'lesson', title: entry.lesson.title, lessonKey: key, items: practice ? shuffle(items) : items });
}

function startReview(topicName) {
  const pool = topicName ? topics().find((t) => t.key === topicName)?.items || [] : allItems();
  const due = dueItems(pool).sort((a, b) => store.state.cards[a.key].due - store.state.cards[b.key].due);
  if (!due.length) { toast(t('Niente da ripassare: sei in pari!')); return; }
  begin({ mode: 'review', title: t('Ripasso'), items: shuffle(due.slice(0, store.state.prefs.reviewSize)) });
}

function startExtra(topicName) {
  const pool = (topicName ? topics().find((t) => t.key === topicName)?.items || [] : allItems()).filter(isSeen);
  if (!pool.length) { toast(t('Prima completa almeno una lezione.')); return; }
  begin({ mode: 'practice', title: t('Allenamento extra'), items: shuffle(pool).slice(0, 10) });
}

function parseCloze(text) {
  const m = text.match(/\{\{(.+?)\}\}/);
  const alts = m[1].split('|').map((x) => x.trim()).filter(Boolean);
  const rest = (s) => s.replace(/\{\{(.+?)\}\}/g, (_, x) => x.split('|')[0]);
  return { before: rest(text.slice(0, m.index)), after: rest(text.slice(m.index + m[0].length)), answer: alts[0], alts };
}

function present() {
  const s = session;
  const c = s.queue[s.pos].card;
  s.retry = s.queue[s.pos].key in s.first;
  s.sel = null;
  s.checked = null;
  s.revealed = false;
  s.peekOpen = null;
  s.peekScrolled = false;
  if (c.type === 'mcq') s.order = shuffle(c.options.map((_, i) => i));
  if (c.type === 'cloze' && Array.isArray(c.options) && c.options.length) s.bank = shuffle([...new Set([parseCloze(c.text).answer, ...c.options])]);
  else s.bank = null;
}

function record(it, correct, grade) {
  const s = session, now = Date.now();
  const prev = store.state.cards[it.key];
  const first = !(it.key in s.first);
  if (first) {
    s.first[it.key] = correct;
    const dueOrNew = !prev || prev.due <= now;
    if (s.mode !== 'practice' || !correct || dueOrNew) store.state.cards[it.key] = schedule(prev, grade, now);
  } else if (correct) {
    // recuperata nella stessa sessione: si rivede domani, senza penalizzare di nuovo la facilità
    store.state.cards[it.key] = { ...schedule(prev, 1, now), ease: prev?.ease ?? 2.5 };
  }
  if (correct) {
    const gain = first ? 2 : 1;
    s.xp += gain;
    store.addXP(gain);
    s.doneCount++;
    s.combo++;
  } else {
    s.combo = 0;
    s.queue.push(it);
  }
  store.save({ silent: true });
}

function check() {
  const s = session;
  if (!s || s.sel == null || s.sel === '' || s.checked) return;
  const it = s.queue[s.pos], c = it.card;
  let correct = false;
  if (c.type === 'mcq') correct = Number(s.sel) === c.answer;
  else if (c.type === 'truefalse') correct = (s.sel === 'true') === c.answer;
  else if (c.type === 'cloze') correct = parseCloze(c.text).alts.some((a) => norm(a) === norm(s.sel));
  s.checked = { correct };
  record(it, correct, correct ? 2 : 0);
  sfx(correct ? 'ok' : 'bad');
  render();
}

function next() {
  const s = session;
  s.pos++;
  if (s.pos >= s.queue.length) { finish(); window.scrollTo(0, 0); return; }
  present();
  render();
  window.scrollTo(0, 0);
}

function grade(g) {
  const s = session;
  if (!s || !s.revealed) return;
  const correct = g > 0;
  record(s.queue[s.pos], correct, g);
  sfx(correct ? 'ok' : 'bad');
  next();
}

function finish() {
  const s = session, now = Date.now();
  const firsts = Object.values(s.first);
  s.acc = firsts.length ? Math.round((firsts.filter(Boolean).length / firsts.length) * 100) : 100;
  s.bonus = 5 + (s.acc === 100 ? 5 : 0);
  s.xp += s.bonus;
  store.addXP(s.bonus);
  if (s.lessonKey) {
    const p = store.state.lessons[s.lessonKey];
    store.state.lessons[s.lessonKey] = { done: p?.done || now, best: Math.max(p?.best || 0, s.acc), t: now };
  }
  store.save({ silent: true });
  s.done = true;
  s.elapsed = now - s.started;
  s.streakAfter = store.streakInfo();
  s.goalAfter = store.xpToday() >= store.state.prefs.goal;
  sfx('done');
  render();
  backgroundSync();
}

// ---------------------------------------------------------------- render: comuni
function topbar() {
  const st = store.streakInfo();
  const today = store.xpToday();
  return `<header class="topbar">
    <div class="brand">uro<span>rep</span></div>
    <div class="chips">
      <span class="chip chip-flame ${st.doneToday ? '' : 'dim'}" title="${t('Serie di giorni')}">${I.flame}${st.current}</span>
      <span class="chip chip-xp" title="${t('XP di oggi')}">${I.bolt}${today}</span>
    </div>
  </header>`;
}

function nav(active) {
  const item = (to, icon, label) => `<button class="nav-item ${active === to ? 'active' : ''}" data-action="nav" data-to="${to}">${icon}<span>${t(label)}</span></button>`;
  return `<nav class="nav">${item('home', I.home, 'Impara')}${item('notes', I.notes, 'Schede')}${item('stats', I.chart, 'Statistiche')}${item('settings', I.gear, 'Impostazioni')}</nav>`;
}

function backBar(title) {
  return `<header class="topbar">
    <button class="icon-btn" data-action="back" aria-label="${t('Indietro')}">${I.back}</button>
    <h1 class="topbar-title">${esc(title)}</h1>
    <span class="spacer"></span>
  </header>`;
}

function catNav(ts, badge) {
  const ui = uiState();
  const cats = [...CATS, ...[...new Set(ts.map((t) => t.cat))].filter((c) => !CATS.includes(c))];
  const cat = cats.includes(ui.cat) ? ui.cat : (cats.find((c) => ts.some((t) => t.cat === c)) || cats[0]);
  const inCat = ts.filter((t) => t.cat === cat);
  const cur = inCat.find((t) => t.key === ui.topic[cat]) || inCat[0];
  const tabs = `<div class="cat-tabs" role="tablist">${cats.map((c) => {
    const n = ts.filter((t) => t.cat === c).reduce((a, t) => a + badge(t), 0);
    return `<button class="cat-tab${c === cat ? ' on' : ''}" data-action="cat" data-cat="${esc(c)}">${esc(t(c))}${n ? `<i>${n}</i>` : ''}</button>`;
  }).join('')}</div>`;
  return { cats, cat, inCat, cur, tabs };
}

function topicChips(inCat, cur, meta, pct) {
  return inCat.map((t) => `<button class="topic-chip${t === cur ? ' on' : ''}" data-action="topic" data-topic="${esc(t.key)}" style="--h:${hue(t.name)}">
      <span class="topic-badge">${esc(t.name.trim().charAt(0).toUpperCase())}</span>
      <span class="topic-name">${esc(t.name)}</span>
      <span class="topic-meta">${meta(t)}</span>
      ${pct ? `<span class="mini-bar"><span style="width:${pct(t)}%"></span></span>` : ''}
    </button>`).join('');
}

const openNoteLessons = new Set();

// ---------------------------------------------------------------- render: schede
function renderNotes() {
  const ts = topics();
  const { cat, inCat, cur, tabs } = catNav(ts, () => 0);
  const chips = topicChips(inCat, cur, (t) => plural(t.decks.reduce((a, d) => a + sheetsOf(d).length, 0), 'scheda', 'schede'));
  let body = '';
  if (cur) {
    body = cur.decks.map((d) => {
      const sh = sheetsOf(d);
      if (!sh.length) return '';
      const groups = d.lessons.map((l, li) => ({ l, li, items: sh.filter((r) => r.lesson === l.id) })).filter((g) => g.items.length);
      const loose = sh.filter((r) => !d.lessons.some((l) => l.id === r.lesson));
      if (loose.length) groups.push({ l: { id: '', title: t('Generale') }, li: -1, items: loose });
      return `<div class="doc-head">${I.book}<span>${esc(d.title)}</span></div>
        <div class="card note-list">${groups.map((g) => {
          const k = `${d.id}/${g.l.id}`, open = openNoteLessons.has(k) || groups.length === 1;
          return `<button class="note-lesson${open ? ' open' : ''}" data-action="note-lesson" data-key="${esc(k)}" aria-expanded="${open}">
            <span class="nl-n">${g.li >= 0 ? g.li + 1 : '·'}</span>
            <span class="note-name">${esc(g.l.title)}</span>
            <span class="nl-count">${g.items.length}</span>${I.next}
          </button>${open ? g.items.map((r) => `
          <button class="note-item" data-action="note" data-deck="${esc(d.id)}" data-id="${esc(r.id)}">
            <span class="note-name">${esc(r.title)}</span>
            <span class="note-kinds">${sheetKinds(r)}</span>
            ${I.next}
          </button>`).join('') : ''}`;
        }).join('')}</div>`;
    }).join('');
  }
  const empty = `<div class="card empty"><div class="empty-icon">${I.notes}</div><p><b>${inCat.length ? t('Nessuna scheda in questo argomento.') : t('Nessuna scheda in {cat}.', { cat: esc(t(cat)) })}</b></p><p class="muted small">${t('Le schede arrivano insieme ai quiz preparati da Claude.')}</p></div>`;

  return `${route.back ? backBar(t('Schede')) : topbar()}
  <main class="screen">
    ${route.back ? '' : `<h2 class="section-title first">${t('Schede di ripasso')}</h2>`}
    ${tabs}
    ${inCat.length ? `<div class="topic-scroll">${chips}</div>` : ''}
    ${body || empty}
  </main>
  ${route.back ? '' : nav('notes')}`;
}

function renderNote() {
  const deck = allDecks().find((d) => d.id === route.deck);
  const list = deck ? sheetsOf(deck) : [];
  const i = list.findIndex((r) => r.id === route.id);
  if (i < 0) { route = { name: 'notes' }; return renderNotes(); }
  const sh = list[i];
  const lesson = deck.lessons.find((l) => l.id === sh.lesson);
  const prev = list[i - 1], nxt = list[i + 1];
  const cards = deck.lessons.flatMap((l) => l.cards).filter((c) => c.see === sh.id).length;
  return `${backBar(sh.title)}
  <main class="screen note-screen">
    <div class="eyebrow">${esc(deck.title)}${lesson ? ` · ${esc(lesson.title)}` : ''}</div>
    <article class="card note-card">
      <h2 class="note-title">${esc(sh.title)}</h2>
      ${renderBlocks(sh.blocks)}
      ${sh.ref ? `<div class="ref">${t('Fonte: {ref}', { ref: esc(sh.ref) })}</div>` : ''}
    </article>
    ${lesson ? `<button class="btn ghost block" data-action="start" data-key="${esc(`${deck.id}/${lesson.id}`)}" data-practice="${store.state.lessons[`${deck.id}/${lesson.id}`] ? '1' : ''}">${I.dumbbell}${t('Esercitati: {title}', { title: esc(lesson.title) })}</button>
    ${cards ? `<p class="muted small center">${plural(cards, 'domanda collegata', 'domande collegate')} ${t('a questa scheda')}</p>` : ''}` : ''}
    <div class="note-nav">
      ${prev ? `<button class="btn ghost sm" data-action="note" data-deck="${esc(deck.id)}" data-id="${esc(prev.id)}" data-replace="1" data-swipe="prev">${I.back}${t('Precedente')}</button>` : '<span></span>'}
      <span class="muted small">${i + 1} / ${list.length}</span>
      ${nxt ? `<button class="btn ghost sm" data-action="note" data-deck="${esc(deck.id)}" data-id="${esc(nxt.id)}" data-replace="1" data-swipe="next">${t('Successiva')}${I.next}</button>` : '<span></span>'}
    </div>
  </main>`;
}

function renderLock() {
  return `<main class="lock">
    <div class="lock-badge">${I.lock}</div>
    <div class="brand lock-brand">uro<span>rep</span></div>
    <p class="muted">${t('Inserisci la password per accedere a quiz e schede.')}</p>
    <form class="lock-form" data-submit="unlock" autocomplete="on">
      <input type="text" name="username" value="urorep" autocomplete="username" hidden>
      <input id="vault-pw" name="password" class="text-input" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required ${unlock.busy ? 'disabled' : ''}>
      ${unlock.error ? `<p class="small error">${esc(unlock.error)}</p>` : ''}
      <button class="btn primary block" type="submit" ${unlock.busy ? 'disabled' : ''}>${unlock.busy ? t('Verifico…') : t('Entra')}</button>
    </form>
    <p class="muted small">${t('Serve una sola volta su questo dispositivo. I tuoi progressi restano solo tuoi.')}</p>
    <button class="link lang-link" data-action="lang" data-v="${lang === 'en' ? 'it' : 'en'}">${lang === 'en' ? 'Italiano' : 'English'}</button>
  </main>`;
}

async function tryUnlock(pw) {
  unlock = { busy: true, error: null };
  render();
  try {
    if (!vault) {
      const r = await fetch('decks/vault.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error('vault');
      vault = await r.json();
    }
    const key = await deriveVaultKey(pw, vault);
    manifest = parseJSON(await fetchDecrypt(vault.manifest, key));
    vaultKey = key;
    store.local.vaultKey = b64.enc(await crypto.subtle.exportKey('raw', key));
    store.local.vaultSalt = vault.salt;
    store.local.vaultSeen = true;
    store.saveLocal();
    locked = false;
    unlock = { busy: false, error: null };
    route = { name: 'home' };
    await loadRemoteDecks();
    render();
    backgroundSync();
  } catch (e) {
    unlock = { busy: false, error: e.name === 'OperationError' ? t('Password errata, riprova.') : t('Non riesco a verificare la password: controlla la connessione.') };
    render();
    document.getElementById('vault-pw')?.focus();
  }
}

function renderZoom() {
  return `<div class="lightbox ${zoom.big ? 'big' : ''}" role="dialog" aria-label="${t('Immagine')}">
    <div class="lb-bar">
      <button class="icon-btn lb-btn" data-action="zoom-toggle" aria-label="${zoom.big ? t('Adatta allo schermo') : t('Ingrandisci')}">${zoom.big ? '−' : '+'}</button>
      <button class="icon-btn lb-btn" data-action="zoom-close" aria-label="${t('Chiudi')}">${I.close}</button>
    </div>
    <div class="lb-scroll" data-action="zoom-bg"><img src="${esc(zoom.src)}" alt="${esc(zoom.alt)}" data-action="zoom-toggle"></div>
    <div class="lb-hint">${zoom.big ? t('Tocca l\'immagine per rimpicciolire · scorri per esplorare') : t('Tocca l\'immagine per ingrandire')}</div>
  </div>`;
}

function ring(value, max, size = 64) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r, p = Math.min(1, max ? value / max : 0);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>`;
}

// ---------------------------------------------------------------- render: home
function renderHome() {
  const ts = topics();
  const goal = store.state.prefs.goal, today = store.xpToday();
  const st = store.streakInfo();
  const due = dueItems(ts.flatMap((t) => t.items)).length;
  const seen = ts.flatMap((t) => t.items).filter(isSeen).length;
  const goalMsg = today >= goal ? t('Obiettivo raggiunto, ottimo lavoro!') : today === 0 ? (st.current ? t('Studia oggi per non perdere la serie di {n} giorni.', { n: st.current }) : t('Inizia una lezione per avviare la tua serie.')) : t('Ancora {n} XP per l\'obiettivo.', { n: goal - today });

  const { cat, inCat, cur, tabs } = catNav(ts, (t) => dueItems(t.items).length);
  const topicCards = topicChips(inCat, cur, (t) => {
    const d = dueItems(t.items).length;
    return `${plural(t.lessons.length, 'lezione', 'lezioni')}${d ? ` · <b class="due">${d}</b>` : ''}`;
  }, (t) => t.items.length ? Math.round((t.items.filter(isSeen).length / t.items.length) * 100) : 0);

  return `${topbar()}
  <main class="screen">
    <section class="card goal-card">
      <div class="goal-ring">${ring(today, goal, 72)}<span class="goal-num">${Math.min(100, Math.round((today / goal) * 100))}%</span></div>
      <div>
        <div class="eyebrow">${t('Obiettivo di oggi')}</div>
        <div class="goal-value">${today} / ${goal} XP</div>
        <div class="muted small">${goalMsg}</div>
      </div>
    </section>

    <section class="card review-card">
      <div class="review-icon">${I.cards}</div>
      <div class="review-body">
        <div class="eyebrow">${t('Ripasso')}</div>
        <div class="review-title">${due ? plural(due, 'carta da ripassare', 'carte da ripassare') : t('Sei in pari')}</div>
        <div class="muted small">${due ? t('Le carte tornano quando stai per dimenticarle.') : seen ? t('Nessuna carta in scadenza adesso.') : t('Le carte arrivano qui dopo le lezioni.')}</div>
      </div>
      ${due ? `<button class="btn primary sm" data-action="review">${t('Ripassa')}</button>` : seen ? `<button class="btn ghost sm" data-action="extra">${I.dumbbell}Extra</button>` : ''}
    </section>

    ${tabs}
    ${inCat.length ? `<div class="topic-scroll">${topicCards}</div>${topicPath(cur)}` : `
      <div class="card empty">
        <div class="empty-icon">${I.book}</div>
        <p><b>${t('Ancora niente in {cat}.', { cat: esc(t(cat)) })}</b></p>
        <p class="muted small">${t('Manda i tuoi PDF a Claude: preparerà i quiz e li troverai qui. Puoi anche importare un file di quiz da Impostazioni.')}</p>
      </div>`}
  </main>
  ${nav('home')}
  ${sheet ? renderSheet() : ''}`;
}

// ---------------------------------------------------------------- render: argomento
const OFFSETS = [0, 52, 78, 52, 0, -52, -78, -52];

const UI_KEY = 'urorep.ui';
function uiState() {
  try { const u = JSON.parse(localStorage.getItem(UI_KEY)) || {}; return { cat: u.cat, topic: u.topic || {} }; } catch { return { topic: {} }; }
}
function setUi(fn) { const u = uiState(); fn(u); localStorage.setItem(UI_KEY, JSON.stringify(u)); }

function topicPath(tp) {
  const due = dueItems(tp.items).length;
  const seen = tp.items.filter(isSeen).length;
  const firstTodo = tp.lessons.find((l) => !store.state.lessons[l.key]?.done);
  let n = 0;
  const path = tp.decks.map((d) => {
    const nodes = tp.lessons.filter((l) => l.deck.id === d.id).map((l) => {
      const done = !!store.state.lessons[l.key]?.done;
      const current = firstTodo && firstTodo.key === l.key;
      const off = OFFSETS[n++ % OFFSETS.length];
      return `<div class="node-wrap" style="--x:${off}px">
        <button class="node ${done ? 'done' : current ? 'current' : 'todo'}" data-action="lesson" data-key="${esc(l.key)}" aria-label="${esc(l.lesson.title)}">
          ${done ? I.check : current ? I.star : `<span class="node-n">${n}</span>`}
        </button>
        <div class="node-label">${esc(l.lesson.title)}</div>
      </div>`;
    }).join('');
    const ns = sheetsOf(d).length;
    return `<div class="doc-head">${I.book}<span>${esc(d.title)}</span>${ns ? `<button class="doc-notes" data-action="notes-topic" data-topic="${esc(tp.key)}">${I.notes}${t('{n} schede', { n: ns })}</button>` : ''}</div><div class="path">${nodes}</div>`;
  }).join('');
  return `<div style="--h:${hue(tp.name)}">
    <section class="card topic-hero">
      <div><div class="eyebrow">${esc(tp.name)}</div><div class="goal-value">${t('{a} / {b} carte', { a: seen, b: tp.items.length })}</div>
      <div class="muted small">${plural(tp.lessons.filter((l) => store.state.lessons[l.key]?.done).length, 'lezione completata', 'lezioni completate')} ${t('su {n}', { n: tp.lessons.length })}</div></div>
      ${due ? `<button class="btn primary sm" data-action="review" data-topic="${esc(tp.key)}">${t('Ripassa {n}', { n: due })}</button>` : seen ? `<button class="btn ghost sm" data-action="extra" data-topic="${esc(tp.key)}">${I.dumbbell}Extra</button>` : ''}
    </section>
    ${path}
  </div>`;
}

function renderSheet() {
  const entry = topics().flatMap((t) => t.lessons).find((l) => l.key === sheet.key);
  if (!entry) return '';
  const info = store.state.lessons[entry.key];
  const counts = {};
  for (const c of entry.lesson.cards) counts[c.type] = (counts[c.type] || 0) + 1;
  const names = { flashcard: t('flashcard'), mcq: t('scelta multipla'), truefalse: t('vero/falso'), cloze: t('completamento') };
  return `<div class="sheet-backdrop" data-action="sheet-close"></div>
  <div class="sheet" role="dialog" aria-label="${esc(entry.lesson.title)}">
    <div class="sheet-grip"></div>
    <div class="eyebrow">${esc(entry.deck.title)}</div>
    <h2 class="sheet-title">${esc(entry.lesson.title)}</h2>
    <p class="muted small">${plural(entry.lesson.cards.length, 'esercizio', 'esercizi')}: ${Object.entries(counts).map(([k, v]) => `${v} ${names[k]}`).join(', ')}</p>
    ${info ? `<p class="small">${t('Completata · migliore precisione <b>{n}%</b>', { n: info.best })}</p>` : ''}
    <button class="btn primary block" data-action="start" data-key="${esc(entry.key)}" ${info ? 'data-practice="1"' : ''}>${info ? t('Ripeti lezione') : t('Inizia lezione')}</button>
    ${(() => {
      const ls = sheetsOf(entry.deck).filter((r) => r.lesson === entry.lesson.id);
      return ls.length ? `<button class="btn ghost block sheet-notes" data-action="note" data-deck="${esc(entry.deck.id)}" data-id="${esc(ls[0].id)}">${I.notes}${ls.length === 1 ? t('Scheda: {title}', { title: esc(ls[0].title) }) : t('Ripassa le {n} schede', { n: ls.length })}</button>` : '';
    })()}
  </div>`;
}

// ---------------------------------------------------------------- render: sessione
function renderSession() {
  const s = session;
  if (s.done) return renderSummary();
  const it = s.queue[s.pos], c = it.card;
  const pct = Math.round((s.doneCount / s.total) * 100);
  const retry = s.retry;
  let body = '', foot = '';

  if (c.type === 'mcq') {
    body = `<div class="q-kind">${t('Scegli la risposta corretta')}</div>
      <h2 class="q-text">${fmt(c.question)}</h2>
      <div class="opts">${s.order.map((oi, k) => {
        let cls = '';
        if (s.checked) cls = oi === c.answer ? 'ok' : Number(s.sel) === oi ? 'bad' : 'off';
        else if (Number(s.sel) === oi && s.sel !== null) cls = 'sel';
        return `<button class="opt ${cls}" data-action="pick" data-v="${oi}" ${s.checked ? 'disabled' : ''}><span class="opt-key">${k + 1}</span><span class="opt-text">${fmt(c.options[oi])}</span></button>`;
      }).join('')}</div>`;
  } else if (c.type === 'truefalse') {
    const b = (v, label) => {
      let cls = '';
      if (s.checked) cls = (v === 'true') === c.answer ? 'ok' : s.sel === v ? 'bad' : 'off';
      else if (s.sel === v) cls = 'sel';
      return `<button class="opt tf ${cls}" data-action="pick" data-v="${v}" ${s.checked ? 'disabled' : ''}>${v === 'true' ? I.check : I.x}<span>${label}</span></button>`;
    };
    body = `<div class="q-kind">${t('Vero o falso?')}</div><h2 class="q-text">${fmt(c.statement)}</h2><div class="tf-row">${b('true', t('Vero'))}${b('false', t('Falso'))}</div>`;
  } else if (c.type === 'cloze') {
    const z = parseCloze(c.text);
    const blankCls = s.checked ? (s.checked.correct ? 'ok' : 'bad') : s.sel ? 'filled' : '';
    const filled = s.bank ? (s.sel ? esc(s.sel) : '&nbsp;') : null;
    body = `<div class="q-kind">${t('Completa la frase')}</div>
      <p class="cloze">${fmt(z.before)}${s.bank ? `<span class="blank ${blankCls}">${filled}</span>` : `<span class="blank ${blankCls}">${s.checked ? esc(s.sel) : '…'}</span>`}${fmt(z.after)}</p>
      ${s.bank
        ? `<div class="bank">${s.bank.map((w, i) => `<button class="word ${s.sel === w ? 'used' : ''}" data-action="word" data-i="${i}" ${s.checked ? 'disabled' : ''}>${esc(w)}</button>`).join('')}</div>`
        : `<input id="cloze-input" class="answer-input ${blankCls}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('Scrivi la parola mancante')}" value="${esc(s.sel || '')}" ${s.checked ? 'disabled' : ''}>`}`;
  } else if (c.type === 'flashcard') {
    body = `<div class="q-kind">${t('Flashcard')}</div>
      <div class="flash ${s.revealed ? 'revealed' : ''}" ${s.revealed ? '' : 'data-action="reveal"'}>
        <div class="flash-front">${fmt(c.front)}</div>
        ${s.revealed ? `<div class="flash-back">${fmt(c.back)}${c.explain ? `<div class="flash-explain">${fmt(c.explain)}</div>` : ''}${c.ref ? `<div class="ref">${esc(c.ref)}</div>` : ''}</div>` : `<div class="flash-hint">${t('Pensa alla risposta, poi tocca la carta')}</div>`}
      </div>`;
  }

  if (c.type === 'flashcard') {
    if (!s.revealed) foot = `<button class="btn primary block" data-action="reveal">${t('Mostra risposta')}</button>`;
    else {
      const prev = store.state.cards[it.key];
      const lbl = ['Non sapevo', 'Difficile', 'Bene', 'Facile'].map((x) => t(x));
      foot = `<div class="grades">${lbl.map((l, g) => `<button class="grade g${g}" data-action="grade" data-g="${g}"><b>${l}</b><small>${formatInterval(nextInterval(prev && prev.reps ? prev : null, g))}</small></button>`).join('')}</div>`;
    }
  } else if (!s.checked) {
    foot = `<button class="btn primary block" data-action="check" id="check-btn" ${s.sel == null || s.sel === '' ? 'disabled' : ''}>${t('Verifica')}</button>`;
  } else {
    const ok = s.checked.correct;
    let answer = '';
    if (!ok) {
      if (c.type === 'mcq') answer = fmt(c.options[c.answer]);
      if (c.type === 'truefalse') answer = c.answer ? t('Vero') : t('Falso');
      if (c.type === 'cloze') answer = esc(parseCloze(c.text).answer);
    }
    const praise = t(pick(['Ottimo!', 'Esatto!', 'Perfetto!', 'Bravo!', 'Giusto!']));
    foot = `<div class="feedback ${ok ? 'ok' : 'bad'}">
      <div class="fb-head">${ok ? I.check : I.x}<span>${ok ? praise : t('Non proprio')}</span></div>
      ${!ok ? `<div class="fb-answer">${t('Risposta corretta:')} <b>${answer}</b></div>` : ''}
      ${c.explain ? `<div class="fb-explain">${fmt(c.explain)}</div>` : ''}
      ${c.ref ? `<div class="ref">${esc(c.ref)}</div>` : ''}
      <button class="btn ${ok ? 'ok' : 'bad'} block" data-action="next" id="next-btn">${t('Continua')}</button>
    </div>`;
  }

  // mini ripasso: la scheda collegata alla carta, dopo la risposta
  let peek = '';
  const sh = c.see ? findSheet(it.deck, c.see) : null;
  const answered = c.type === 'flashcard' ? s.revealed : !!s.checked;
  s.peekAuto = false;
  if (sh && answered) {
    const mode = store.state.prefs.peek || 'always';
    const auto = mode === 'always' || (mode === 'wrong' && !!s.checked && !s.checked.correct);
    const open = s.peekOpen ?? auto;
    s.peekAuto = open && s.peekOpen == null;
    peek = `<section class="peek ${open ? 'open' : ''}" id="peek">
      <button class="peek-head" data-action="peek-toggle" aria-expanded="${open}">
        <span class="peek-ic">${I.notes}</span>
        <span class="peek-title"><small>${t('Mini ripasso')}</small><b>${esc(sh.title)}</b></span>
        <span class="peek-chev">${I.down}</span>
      </button>
      ${open ? `<div class="peek-body">${renderBlocks(sh.blocks)}${sh.ref ? `<div class="ref">${esc(sh.ref)}</div>` : ''}</div>` : ''}
    </section>`;
  }

  return `<div class="session">
    <header class="s-top">
      <button class="icon-btn" data-action="quit" aria-label="${t('Esci')}">${I.close}</button>
      <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="bar-fill" style="width:${pct}%"></div></div>
      <button class="icon-btn flag-btn ${store.getDoubt(it.key) ? 'on' : ''}" data-action="doubt" aria-label="${t('Segnala un dubbio su questa domanda')}" title="${t('Segnala un dubbio')}">${I.flag}</button>
      ${s.combo >= 3 ? `<span class="combo">${I.flame}${s.combo}</span>` : `<span class="combo ghost"></span>`}
    </header>
    <main class="s-body">
      ${retry ? `<div class="retry-tag">${t('Riproviamo')}</div>` : ''}
      ${body}
      ${peek}
      <div class="s-src">${esc(it.deck.title)} · ${esc(it.lesson.title)}</div>
    </main>
    <footer class="s-foot">${foot}</footer>
  </div>`;
}

function renderSummary() {
  const s = session;
  const mm = Math.floor(s.elapsed / 60000), ss = String(Math.floor((s.elapsed % 60000) / 1000)).padStart(2, '0');
  const streakUp = !s.streakBefore.doneToday && s.streakAfter.doneToday;
  const goalUp = !s.goalBefore && s.goalAfter;
  const title = t(s.mode === 'review' ? 'Ripasso completato!' : s.mode === 'practice' ? 'Allenamento completato!' : 'Lezione completata!');
  return `<div class="summary">
    <div class="sum-badge">${I.trophy}</div>
    <h1>${title}</h1>
    <p class="muted">${esc(s.title)}</p>
    <div class="tiles">
      <div class="tile t-xp"><div class="tile-label">XP</div><div class="tile-val">${I.bolt}+${s.xp}</div></div>
      <div class="tile t-acc"><div class="tile-label">${t('Precisione')}</div><div class="tile-val">${s.acc}%</div></div>
      <div class="tile t-time"><div class="tile-label">${t('Tempo')}</div><div class="tile-val">${mm}:${ss}</div></div>
    </div>
    ${streakUp ? `<div class="banner flame">${I.flame}<span>${t('Serie di <b>{n}</b>!', { n: plural(s.streakAfter.current, 'giorno', 'giorni') })}</span></div>` : ''}
    ${goalUp ? `<div class="banner goal">${I.star}<span>${t('Obiettivo giornaliero raggiunto!')}</span></div>` : ''}
    ${s.acc === 100 ? `<p class="muted small">${t('Tutto giusto al primo colpo: +5 XP bonus.')}</p>` : ''}
    <button class="btn primary block" data-action="summary-done" id="next-btn">${t('Continua')}</button>
  </div>`;
}

// ---------------------------------------------------------------- render: statistiche
function renderStats() {
  const st = store.streakInfo();
  const items = allItems();
  const cards = items.map((it) => store.state.cards[it.key]).filter(Boolean);
  const mature = cards.filter((c) => c.ivl >= 21).length;
  const byDay = store.xpByDay();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const ts = Date.now() - i * store.DAY;
    days.push({ key: store.dayKey(ts), label: new Date(ts).toLocaleDateString(loc(), { weekday: 'short' }).slice(0, 3), xp: byDay[store.dayKey(ts)] || 0, today: i === 0 });
  }
  const week = days.reduce((a, d) => a + d.xp, 0);

  const W = 320, H = 150, padB = 22, padT = 18, bw = 30, gap = (W - bw * 7) / 6;
  const max = Math.max(store.state.prefs.goal, ...days.map((d) => d.xp));
  const goalY = padT + (H - padT - padB) * (1 - store.state.prefs.goal / max);
  const bars = days.map((d, i) => {
    const h = d.xp ? Math.max(4, (H - padT - padB) * (d.xp / max)) : 0;
    const x = i * (bw + gap), y = H - padB - h;
    const r = Math.min(4, h);
    const path = h ? `M${x},${H - padB} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - padB} Z` : '';
    return `<g class="bar-g ${d.today ? 'today' : ''}" tabindex="0"><title>${d.label}: ${d.xp} XP</title>
      <rect x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}" fill="transparent"/>
      ${h ? `<path d="${path}" class="xp-bar"/>` : `<rect x="${x}" y="${H - padB - 2}" width="${bw}" height="2" rx="1" class="xp-zero"/>`}
      ${d.today || d.xp === Math.max(...days.map((z) => z.xp)) && d.xp > 0 ? `<text x="${x + bw / 2}" y="${y - 5}" class="bar-val">${d.xp}</text>` : ''}
      <text x="${x + bw / 2}" y="${H - 6}" class="bar-lbl">${d.label}</text></g>`;
  }).join('');

  const upcoming = [];
  for (let i = 0; i < 7; i++) {
    const end = store.dayStart(Date.now()) + (i + 1) * store.DAY;
    const start = i === 0 ? -Infinity : end - store.DAY;
    upcoming.push({ label: i === 0 ? t('Oggi') : i === 1 ? t('Domani') : new Date(end - 1).toLocaleDateString(loc(), { weekday: 'long' }), n: cards.filter((c) => c.due >= start && c.due < end).length });
  }

  return `${topbar()}
  <main class="screen">
    <h2 class="section-title first">${t('Statistiche')}</h2>
    <div class="stat-grid">
      <div class="card stat"><div class="stat-ic flame">${I.flame}</div><div class="stat-val">${st.current}</div><div class="stat-lbl">${t('serie attuale')}</div></div>
      <div class="card stat"><div class="stat-ic flame">${I.trophy}</div><div class="stat-val">${st.best}</div><div class="stat-lbl">${t('record serie')}</div></div>
      <div class="card stat"><div class="stat-ic xp">${I.bolt}</div><div class="stat-val">${store.totalXP()}</div><div class="stat-lbl">${t('XP totali')}</div></div>
      <div class="card stat"><div class="stat-ic pr">${I.cards}</div><div class="stat-val">${cards.length}<small>/${items.length}</small></div><div class="stat-lbl">${t('carte studiate')}</div></div>
    </div>
    <section class="card">
      <div class="chart-head"><div><div class="eyebrow">${t('XP ultimi 7 giorni')}</div><div class="goal-value">${week} XP</div></div><span class="legend-goal">${t('obiettivo {n}', { n: store.state.prefs.goal })}</span></div>
      <svg class="chart" viewBox="-4 0 ${W + 8} ${H}" role="img" aria-label="${t('XP degli ultimi 7 giorni')}">
        <line x1="-4" x2="${W + 4}" y1="${goalY}" y2="${goalY}" class="goal-line"/>
        <line x1="-4" x2="${W + 4}" y1="${H - padB}" y2="${H - padB}" class="base-line"/>
        ${bars}
      </svg>
    </section>
    <section class="card">
      <div class="eyebrow">${t('Prossimi ripassi')}</div>
      <ul class="upcoming">${upcoming.map((u) => `<li><span>${u.label}</span><b>${u.n ? plural(u.n, 'carta', 'carte') : '—'}</b></li>`).join('')}</ul>
      <p class="muted small">${plural(mature, 'carta consolidata', 'carte consolidate')} ${t('(intervallo di 3+ settimane).')}</p>
    </section>
  </main>
  ${nav('stats')}`;
}

// ---------------------------------------------------------------- render: impostazioni
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function renderSettings() {
  const p = store.state.prefs;
  const seg = (action, values, current, suffix = '') => `<div class="seg">${values.map((v) => `<button class="${v === current ? 'on' : ''}" data-action="${action}" data-v="${v}">${v}${suffix}</button>`).join('')}</div>`;
  const imported = Object.values(store.imported.decks);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const last = store.local.lastSync ? new Date(store.local.lastSync).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' }) : t('mai');

  return `${topbar()}
  <main class="screen">
    <h2 class="section-title first">${t('Impostazioni')}</h2>

    <section class="card">
      <div class="row-label">${t('Lingua')}</div>
      <div class="seg">${[['it', 'Italiano'], ['en', 'English']].map(([v, l]) => `<button class="${lang === v ? 'on' : ''}" data-action="lang" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="small muted">${t('La lingua vale per l\'app e per i contenuti già tradotti; i progressi sono gli stessi nelle due lingue.')}${lang === 'en' && untranslated() ? ' ' + t('Contenuti non ancora tradotti in inglese: restano in italiano.') : ''}</p>
    </section>

    <section class="card">
      <div class="row-label">${t('Obiettivo giornaliero')}</div>
      ${seg('goal', [10, 20, 30, 50, 80], p.goal, ' XP')}
      <div class="row-label">${t('Carte per ripasso')}</div>
      ${seg('review-size', [10, 20, 30, 50], p.reviewSize)}
      <div class="row-label">${t('Mini ripasso dopo la risposta')}</div>
      <div class="seg">${[['always', 'Sempre'], ['wrong', 'Se sbaglio'], ['manual', 'A richiesta']].map(([v, l]) => `<button class="${(p.peek || 'always') === v ? 'on' : ''}" data-action="peek" data-v="${v}">${t(l)}</button>`).join('')}</div>
      <label class="switch-row"><span>${t('Suoni')}</span><input type="checkbox" data-change="sound" ${store.local.sound ? 'checked' : ''}><i></i></label>
      <label class="switch-row"><span>${t('Vibrazione')}</span><input type="checkbox" data-change="haptics" ${store.local.haptics ? 'checked' : ''}><i></i></label>
    </section>

    ${(() => {
      const ds = store.doubtList(), n = ds.filter((d) => !d.done).length;
      return `<section class="card">
      <div class="card-title">${I.flag}<span>${t('Dubbi sulle domande')}</span></div>
      <p class="small muted">${ds.length ? `${plural(n, 'dubbio da chiarire', 'dubbi da chiarire')}${ds.length > n ? `, ${t('{n} risolti', { n: ds.length - n })}` : ''}.` : t('Durante un quiz tocca la bandierina in alto per segnalare una domanda che non ti convince.')}</p>
      ${ds.length ? `<button class="btn ghost sm" data-action="nav-doubts">${t('Vedi i dubbi')}</button>` : ''}
    </section>`;
    })()}

    <section class="card">
      <div class="card-title">${I.sync}<span>${t('Sincronizzazione')}</span></div>
      ${sync.isConfigured() ? `
        <p class="small">${t('Collegato come <b>{user}</b>. Ultima sincronizzazione: {last}.', { user: esc(store.local.ghUser || 'GitHub'), last })}</p>
        ${syncStatus.error ? `<p class="small error">${esc(syncStatus.error)}</p>` : ''}
        <div class="btn-row">
          <button class="btn primary sm" data-action="sync-now" ${syncStatus.busy ? 'disabled' : ''}>${syncStatus.busy ? t('Sincronizzo…') : t('Sincronizza ora')}</button>
          <button class="btn ghost sm" data-action="sync-off">${t('Scollega')}</button>
        </div>` : `
        <p class="small">${t('Stessi progressi su telefono e computer, salvati in un file privato sul tuo GitHub.')}</p>
        <ol class="steps small">
          <li>${t('Apri <a href="{url}" target="_blank" rel="noopener">questa pagina di GitHub</a> (già impostata con il solo permesso <b>gist</b>).', { url: 'https://github.com/settings/tokens/new?scopes=gist&description=urorep' })}</li>
          <li>${t('Scegli la scadenza (es. "No expiration"), premi <b>Generate token</b> e copia il codice.')}</li>
          <li>${t('Incollalo qui sotto. Ripeti su ogni dispositivo con lo stesso codice.')}</li>
        </ol>
        <input id="gh-token" class="text-input" type="password" autocomplete="off" placeholder="ghp_…">
        <button class="btn primary sm" data-action="sync-on">${t('Collega')}</button>`}
    </section>

    <section class="card">
      <div class="card-title">${I.book}<span>${t('Quiz importati')}</span></div>
      <p class="small muted">${t('I quiz preparati da Claude compaiono da soli. Qui puoi aggiungere un file .json ricevuto a parte.')}</p>
      ${imported.length ? `<ul class="deck-list">${imported.map(({ deck }) => `<li><span><b>${esc(deck.title)}</b><small>${esc(deck.topic)} · ${plural(deck.lessons.reduce((a, l) => a + l.cards.length, 0), 'carta', 'carte')}</small></span><button class="link danger" data-action="remove-deck" data-id="${esc(deck.id)}">${t('Rimuovi')}</button></li>`).join('')}</ul>` : ''}
      <input type="file" id="deck-file" accept=".json,application/json" multiple hidden data-change="import-deck">
      <button class="btn ghost sm" data-action="pick-file" data-for="deck-file">${t('Importa file di quiz')}</button>
    </section>

    <section class="card">
      <div class="card-title">${I.cards}<span>${t('Backup')}</span></div>
      <p class="small muted">${t('Salva o ripristina progressi e quiz importati (il ripristino unisce, non cancella).')}</p>
      <input type="file" id="backup-file" accept=".json,application/json" hidden data-change="restore">
      <div class="btn-row">
        <button class="btn ghost sm" data-action="export">${t('Esporta backup')}</button>
        <button class="btn ghost sm" data-action="pick-file" data-for="backup-file">${t('Ripristina')}</button>
      </div>
    </section>

    ${store.local.vaultKey ? `<section class="card">
      <div class="card-title">${I.lock}<span>${t('Accesso')}</span></div>
      <p class="small muted">${t('Questo dispositivo ricorda la password. Se lo presti o lo cambi, puoi farla dimenticare: i progressi restano salvati.')}</p>
      <button class="btn ghost sm" data-action="lock">${t('Dimentica la password qui')}</button>
    </section>` : ''}

    ${isStandalone() ? '' : `<section class="card">
      <div class="card-title">${I.home}<span>${t('Installa sul telefono')}</span></div>
      ${installPrompt ? `<button class="btn primary sm" data-action="install">${t('Installa urorep')}</button>` : ios
        ? `<p class="small">${t('In Safari tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>Aggiungi alla schermata Home</b>.')}</p>`
        : `<p class="small">${t('Nel menu del browser (⋮) scegli <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.')}</p>`}
    </section>`}

    <p class="muted small center">urorep ${VERSION}</p>
  </main>
  ${nav('settings')}`;
}

// ---------------------------------------------------------------- render principale
function render() {
  let html;
  if (locked && !session) {
    $app.innerHTML = renderLock();
    $app.classList.remove('in-session');
    document.body.classList.remove('no-scroll');
    const pw = document.getElementById('vault-pw');
    if (pw && !pw.disabled && !unlock.error) pw.focus({ preventScroll: true });
    return;
  }
  if (session) html = renderSession();
  else if (route.name === 'notes') html = renderNotes();
  else if (route.name === 'note') html = renderNote();
  else if (route.name === 'stats') html = renderStats();
  else if (route.name === 'settings') html = renderSettings();
  else if (route.name === 'doubts') html = renderDoubts();
  else html = renderHome();
  if (doubtSheet) html += renderDoubtSheet();
  if (zoom) html += renderZoom();
  $app.innerHTML = html;
  $app.classList.toggle('in-session', !!session);
  document.body.classList.toggle('no-scroll', !!zoom);
  if (doubtSheet) { document.getElementById('doubt-text')?.focus({ preventScroll: true }); return; }
  const input = document.getElementById('cloze-input');
  if (input && !input.disabled) input.focus({ preventScroll: true });
  const nextBtn = document.getElementById('next-btn');
  if (nextBtn && !input) nextBtn.focus({ preventScroll: true });
  // appena compare il mini ripasso, lo porto in vista una sola volta
  if (session && session.peekAuto && !session.peekScrolled && !zoom) {
    session.peekScrolled = true;
    const el = document.getElementById('peek');
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }
}

function go(r) { route = r; sheet = null; doubtSheet = null; render(); window.scrollTo(0, 0); }

// ---------------------------------------------------------------- azioni
async function backgroundSync() {
  if (!sync.isConfigured() || syncStatus.busy) return;
  syncStatus = { busy: true, error: null };
  try {
    await sync.sync();
    syncStatus = { busy: false, error: null };
  } catch (e) {
    syncStatus = { busy: false, error: e.message };
  }
  if (!session) render();
}

function download(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readJSONFile(file) {
  return JSON.parse(await file.text());
}

const actions = {
  nav: (el) => { route = { name: el.dataset.to }; sheet = null; render(); window.scrollTo(0, 0); },
  cat: (el) => { setUi((u) => { u.cat = el.dataset.cat; }); render(); },
  topic: (el) => {
    const t = topics().find((x) => x.key === el.dataset.topic);
    if (t) setUi((u) => { u.cat = t.cat; u.topic[t.cat] = t.key; });
    render();
    el = document.querySelector(`.topic-chip.on`);
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  },
  lesson: (el) => { sheet = { key: el.dataset.key }; render(); },
  'sheet-close': () => { sheet = null; render(); },
  start: (el) => startLesson(el.dataset.key, !!el.dataset.practice),
  review: (el) => startReview(el.dataset.topic),
  extra: (el) => startExtra(el.dataset.topic),
  pick: (el) => { if (session.checked) return; const v = el.dataset.v; session.sel = session.queue[session.pos].card.type === 'mcq' ? Number(v) : v; render(); },
  word: (el) => { if (session.checked) return; const w = session.bank[Number(el.dataset.i)]; session.sel = session.sel === w ? null : w; render(); },
  check,
  next,
  reveal: () => { session.revealed = true; render(); },
  'peek-toggle': () => {
    const el = document.getElementById('peek');
    session.peekOpen = !(el && el.classList.contains('open'));
    session.peekScrolled = true;
    render();
    if (session.peekOpen) document.getElementById('peek')?.scrollIntoView({ block: 'start' });
  },
  back: () => go(route.back || { name: 'home' }),
  note: (el) => go({ name: 'note', deck: el.dataset.deck, id: el.dataset.id, back: el.dataset.replace ? route.back : { ...route } }),
  'notes-topic': (el) => {
    const t = topics().find((x) => x.key === el.dataset.topic);
    if (t) setUi((u) => { u.cat = t.cat; u.topic[t.cat] = t.key; });
    go({ name: 'notes', back: { ...route } });
  },
  'note-lesson': (el) => { const k = el.dataset.key; openNoteLessons.has(k) ? openNoteLessons.delete(k) : openNoteLessons.add(k); render(); },
  zoom: (el) => { zoom = { src: el.dataset.src, alt: el.dataset.alt, big: false }; render(); },
  'zoom-toggle': (el, e) => { e.stopPropagation(); zoom.big = !zoom.big; render(); },
  'zoom-bg': (el, e) => { if (e.target === el) { zoom = null; render(); } },
  'zoom-close': () => { zoom = null; render(); },
  lang: (el) => {
    setLang(el.dataset.v);
    render();
    if (!locked) loadRemoteDecks();
  },
  peek: (el) => { store.setPref('peek', el.dataset.v); render(); backgroundSync(); },
  lock: () => { if (confirm(t('Dimenticare la password su questo dispositivo? Per rientrare dovrai inserirla di nuovo.'))) { lockDevice(); route = { name: 'home' }; render(); } },
  grade: (el) => grade(Number(el.dataset.g)),
  doubt: () => openDoubt(session.queue[session.pos].key),
  'doubt-edit': (el) => openDoubt(el.dataset.key),
  'doubt-close': () => { doubtSheet = null; render(); },
  'doubt-save': () => {
    const note = document.getElementById('doubt-text')?.value || '';
    const had = !!store.getDoubt(doubtSheet.key);
    store.setDoubt(doubtSheet.key, note);
    doubtSheet = null;
    toast(had ? t('Dubbio aggiornato') : t('Dubbio salvato'));
    render(); backgroundSync();
  },
  'doubt-remove': () => {
    if (!confirm(t('Eliminare questo dubbio?'))) return;
    store.removeDoubt(doubtSheet.key); doubtSheet = null; render(); backgroundSync();
  },
  'doubt-done': (el) => { store.setDoubtDone(el.dataset.key, !!el.dataset.v); render(); backgroundSync(); },
  'doubt-delete': (el) => { if (confirm(t('Eliminare questo dubbio?'))) { store.removeDoubt(el.dataset.key); render(); backgroundSync(); } },
  'nav-doubts': () => go({ name: 'doubts', back: { ...route } }),
  'doubts-copy': async () => {
    const list = store.doubtList().filter((d) => !d.done).sort((a, b) => a.ts - b.ts);
    toast(await copyText(doubtsText(list)) ? t('Copiato: incollalo nella chat con Claude') : t('Copia non riuscita'));
  },
  quit: () => {
    if (session.doneCount === 0 || confirm(t('Vuoi uscire? Le risposte già date restano salvate.'))) { session = null; doubtSheet = null; render(); backgroundSync(); }
  },
  'summary-done': () => { session = null; doubtSheet = null; render(); window.scrollTo(0, 0); },
  goal: (el) => { store.setPref('goal', Number(el.dataset.v)); render(); backgroundSync(); },
  'review-size': (el) => { store.setPref('reviewSize', Number(el.dataset.v)); render(); backgroundSync(); },
  'sync-on': async () => {
    const token = document.getElementById('gh-token').value.trim();
    if (!token) { toast(t('Incolla prima il codice.')); return; }
    syncStatus = { busy: true, error: null };
    try {
      const login = await sync.validateToken(token);
      store.local.ghToken = token;
      store.local.ghUser = login;
      store.saveLocal();
      await sync.sync();
      syncStatus = { busy: false, error: null };
      toast(t('Sincronizzazione attiva!'));
    } catch (e) {
      syncStatus = { busy: false, error: null };
      toast(e.message);
    }
    render();
  },
  'sync-now': async () => { await backgroundSync(); toast(syncStatus.error ? t('Sincronizzazione non riuscita') : t('Sincronizzato')); },
  'sync-off': () => { if (confirm(t('Scollegare questo dispositivo? I progressi restano qui e su GitHub.'))) { sync.disconnect(); render(); } },
  'pick-file': (el) => document.getElementById(el.dataset.for).click(),
  'remove-deck': (el) => {
    const d = store.imported.decks[el.dataset.id];
    if (d && confirm(t('Rimuovere "{title}"? I progressi delle sue carte restano salvati.', { title: d.deck.title }))) { store.removeImported(el.dataset.id); render(); backgroundSync(); }
  },
  export: () => download(`urorep-backup-${store.dayKey()}.json`, { app: 'urorep', exported: new Date().toISOString(), state: store.state, imported: store.imported }),
  install: async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; render(); },
};

const changes = {
  sound: (el) => { store.local.sound = el.checked; store.saveLocal(); },
  haptics: (el) => { store.local.haptics = el.checked; store.saveLocal(); },
  'import-deck': async (el) => {
    let ok = 0;
    for (const file of el.files) {
      try {
        const data = await readJSONFile(file);
        const list = Array.isArray(data) ? data : Array.isArray(data.decks) ? data.decks : [data];
        for (const d of list) { store.importDeck(validateDeck(d)); ok++; }
      } catch (e) {
        alert(t('"{file}" non importato: {msg}', { file: file.name, msg: e.message }));
      }
    }
    el.value = '';
    if (ok) { toast(`${plural(ok, 'quiz importato', 'quiz importati')}`); render(); backgroundSync(); }
  },
  restore: async (el) => {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    try {
      const data = await readJSONFile(file);
      if (!data.state) throw new Error(t('non è un backup di urorep'));
      store.replaceState(store.mergeState(store.state, data.state));
      if (data.imported) store.replaceImported(store.mergeImported(store.imported, data.imported));
      toast(t('Backup ripristinato'));
      render();
      backgroundSync();
    } catch (e) {
      alert(t('Ripristino non riuscito: ') + e.message);
    }
  },
};

$app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el, e);
});

// scorrimento orizzontale: cambia categoria (home, schede) o scheda (dettaglio)
let touch0 = null;
$app.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  touch0 = e.touches.length === 1 && !e.target.closest('.topic-scroll, .rv-table-wrap, .sheet, input, textarea') ? { x: t.clientX, y: t.clientY, at: Date.now() } : null;
}, { passive: true });
$app.addEventListener('touchend', (e) => {
  if (!touch0) return;
  const t = e.changedTouches[0], dx = t.clientX - touch0.x, dy = t.clientY - touch0.y;
  const ok = Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - touch0.at < 800;
  touch0 = null;
  if (!ok || sheet || doubtSheet) return;
  const dir = dx < 0 ? 1 : -1;
  if (route.name === 'home' || route.name === 'notes') {
    const tabs = [...document.querySelectorAll('.cat-tab')];
    const i = tabs.findIndex((b) => b.classList.contains('on'));
    const nb = tabs[i + dir];
    if (nb) { setUi((u) => { u.cat = nb.dataset.cat; }); render(); swipeIn(dir); }
  } else if (route.name === 'note') {
    const b = document.querySelector(dir > 0 ? '[data-swipe="next"]' : '[data-swipe="prev"]');
    if (b) { b.click(); swipeIn(dir); }
  }
}, { passive: true });
function swipeIn(dir) {
  const m = document.querySelector('main.screen');
  if (m) m.animate([{ transform: `translateX(${dir * 40}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
}

$app.addEventListener('submit', (e) => {
  if (e.target.dataset.submit !== 'unlock') return;
  e.preventDefault();
  const pw = document.getElementById('vault-pw')?.value || '';
  if (pw && !unlock.busy) tryUnlock(pw);
});

$app.addEventListener('change', (e) => {
  const fn = changes[e.target.dataset.change];
  if (fn) fn(e.target, e);
});

$app.addEventListener('input', (e) => {
  if (e.target.id === 'cloze-input' && session) {
    session.sel = e.target.value;
    const btn = document.getElementById('check-btn');
    if (btn) btn.disabled = !e.target.value.trim();
  }
});

document.addEventListener('keydown', (e) => {
  if (zoom) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); zoom = null; render(); } return; }
  if (doubtSheet) { if (e.key === 'Escape') { e.preventDefault(); doubtSheet = null; render(); } return; }
  if (!session) return;
  const s = session;
  if (e.key === 'Enter') {
    e.preventDefault();
    if (s.done) return actions['summary-done']();
    const c = s.queue[s.pos].card;
    if (c.type === 'flashcard') { if (!s.revealed) actions.reveal(); return; }
    return s.checked ? next() : check();
  }
  if (s.done || e.target.tagName === 'INPUT') return;
  const c = s.queue[s.pos].card;
  const n = Number(e.key);
  if (!n) { if (e.key === ' ' && c.type === 'flashcard' && !s.revealed) { e.preventDefault(); actions.reveal(); } return; }
  if (c.type === 'flashcard' && s.revealed && n <= 4) return grade(n - 1);
  if (s.checked) return;
  if (c.type === 'mcq' && n <= s.order.length) { s.sel = s.order[n - 1]; render(); }
  if (c.type === 'truefalse' && n <= 2) { s.sel = n === 1 ? 'true' : 'false'; render(); }
  if (c.type === 'cloze' && s.bank && n <= s.bank.length) { s.sel = s.bank[n - 1]; render(); }
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (!session && route.name === 'settings') render();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { backgroundSync(); if (!session) render(); }
});

// ---------------------------------------------------------------- avvio
setLang(lang);
render();
loadRemoteDecks().then(backgroundSync);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker non registrato', e));
}
