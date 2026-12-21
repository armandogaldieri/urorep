// Controlla tutti i mazzi in chiaro elencati in decks-src/index.json.  Uso: node tools/validate-decks.mjs
// Con argomenti controlla solo quei file (anche se non ancora in index.json): node tools/validate-decks.mjs decks-src/x.json
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(root, 'decks-src', 'index.json'), 'utf8'));
let failed = false;
const deckIds = new Set();

const files = process.argv.length > 2 ? process.argv.slice(2).map((f) => basename(f)) : index.decks;
for (const file of files) {
  const errs = [];
  const warn = [];
  const path = join(root, 'decks-src', file);
  if (!existsSync(path)) { console.log(`✗ ${file}: file mancante`); failed = true; continue; }
  let d;
  try { d = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { console.log(`✗ ${file}: JSON non valido (${e.message})`); failed = true; continue; }
  for (const f of ['id', 'title', 'topic']) if (!d[f] || typeof d[f] !== 'string') errs.push(`manca "${f}"`);
  if (!['Anatomia', 'Linee guida', 'Chirurgia', 'Guida'].includes(d.category)) errs.push(`"category" deve essere Anatomia, Linee guida, Chirurgia (o Guida): trovato ${JSON.stringify(d.category)}`);
  if (d.topicOrder !== undefined && typeof d.topicOrder !== 'number') errs.push('"topicOrder" deve essere un numero');
  if (deckIds.has(d.id)) errs.push(`id mazzo "${d.id}" già usato da un altro file`);
  deckIds.add(d.id);
  if (!Array.isArray(d.lessons) || !d.lessons.length) errs.push('nessuna lezione');
  const ids = new Set(), lessonIds = new Set();
  let n = 0;
  (d.lessons || []).forEach((l, li) => {
    if (!l.id) errs.push(`lezione ${li + 1}: manca id`);
    else if (lessonIds.has(l.id)) errs.push(`lezione ${li + 1}: id "${l.id}" ripetuto`);
    lessonIds.add(l.id);
    if (!l.title) errs.push(`lezione ${li + 1}: manca title`);
    if (!Array.isArray(l.cards) || !l.cards.length) { errs.push(`lezione ${li + 1}: nessuna carta`); return; }
    if (l.cards.length > 15) warn.push(`lezione "${l.title}" ha ${l.cards.length} carte (consigliate 8-12)`);
    l.cards.forEach((c, ci) => {
      n++;
      const w = `lezione ${li + 1}, carta ${ci + 1}`;
      if (!c.id) errs.push(`${w}: manca id`);
      else if (ids.has(c.id)) errs.push(`${w}: id "${c.id}" ripetuto`);
      ids.add(c.id);
      switch (c.type) {
        case 'flashcard': if (!c.front || !c.back) errs.push(`${w}: servono front e back`); break;
        case 'mcq':
          if (!c.question || !Array.isArray(c.options) || c.options.length < 2) errs.push(`${w}: servono question e almeno 2 options`);
          else if (!Number.isInteger(c.answer) || c.answer < 0 || c.answer >= c.options.length) errs.push(`${w}: answer deve essere un indice valido`);
          else if (new Set(c.options).size !== c.options.length) errs.push(`${w}: opzioni duplicate`);
          break;
        case 'truefalse': if (!c.statement || typeof c.answer !== 'boolean') errs.push(`${w}: servono statement e answer true/false`); break;
        case 'cloze': {
          const m = (c.text || '').match(/\{\{(.+?)\}\}/g) || [];
          if (m.length !== 1) errs.push(`${w}: serve esattamente uno spazio {{...}} (trovati ${m.length})`);
          if (c.options && !Array.isArray(c.options)) errs.push(`${w}: options deve essere una lista`);
          if (m.length === 1 && Array.isArray(c.options)) {
            const ans = m[0].slice(2, -2).split('|')[0].trim();
            if (c.options.includes(ans)) errs.push(`${w}: options deve contenere solo distrattori, non la risposta`);
          }
          break;
        }
        default: errs.push(`${w}: tipo "${c.type}" sconosciuto`);
      }
    });
  });
  // schede di ripasso
  const sheetIds = new Set();
  let images = 0;
  if (d.review !== undefined && !Array.isArray(d.review)) errs.push('"review" deve essere una lista');
  (Array.isArray(d.review) ? d.review : []).forEach((r, ri) => {
    const w = `scheda ${ri + 1}${r.id ? ` (${r.id})` : ''}`;
    if (!r.id) errs.push(`${w}: manca id`);
    else if (sheetIds.has(r.id)) errs.push(`${w}: id ripetuto`);
    sheetIds.add(r.id);
    if (!r.title) errs.push(`${w}: manca title`);
    if (r.lesson && !lessonIds.has(r.lesson)) errs.push(`${w}: lezione "${r.lesson}" inesistente`);
    if (!Array.isArray(r.blocks) || !r.blocks.length) { errs.push(`${w}: nessun blocco`); return; }
    r.blocks.forEach((b, bi) => {
      const bw = `${w}, blocco ${bi + 1}`;
      switch (b.type) {
        case 'text': case 'key': if (!b.text) errs.push(`${bw}: manca text`); break;
        case 'list': if (!Array.isArray(b.items) || !b.items.length) errs.push(`${bw}: servono items`); break;
        case 'table':
          if (!Array.isArray(b.rows) || !b.rows.length || !b.rows.every(Array.isArray)) errs.push(`${bw}: rows deve essere una lista di righe`);
          else if (b.head && b.rows.some((row) => row.length !== b.head.length)) errs.push(`${bw}: righe con numero di celle diverso da head`);
          break;
        case 'image':
          images++;
          if (!b.src) errs.push(`${bw}: manca src`);
          else if (!/^https?:/.test(b.src) && !existsSync(join(root, 'decks-src', b.src))) errs.push(`${bw}: immagine "${b.src}" non trovata in decks-src/`);
          if (!b.alt) warn.push(`${bw}: manca alt (testo alternativo)`);
          break;
        default: errs.push(`${bw}: tipo "${b.type}" sconosciuto`);
      }
    });
  });
  let linked = 0;
  for (const l of d.lessons || []) for (const c of l.cards || []) {
    if (c.see === undefined) continue;
    if (!sheetIds.has(c.see)) errs.push(`carta ${c.id}: "see" punta alla scheda "${c.see}" che non esiste`);
    else linked++;
  }

  if (errs.length) { failed = true; console.log(`✗ ${file}\n  - ${errs.join('\n  - ')}`); }
  else console.log(`✓ ${file}: "${d.title}" [${d.category} › ${d.topic}] — ${d.lessons.length} lezioni, ${n} carte${sheetIds.size ? `, ${sheetIds.size} schede (${images} figure), ${linked} carte collegate` : ''}`);
  for (const x of warn) console.log(`  ! ${x}`);
}

// traduzioni inglesi (decks-src/en/<id>.json): stessa struttura del mazzo italiano, testi tradotti
const enDir = join(root, 'decks-src', 'en');
if (existsSync(enDir)) for (const file of readdirSync(enDir).filter((f) => f.endsWith('.json')).sort()) {
  if (process.argv.length > 2 && !files.includes(file)) continue;
  const errs = [];
  const itPath = join(root, 'decks-src', file);
  if (!existsSync(itPath)) { console.log(`✗ en/${file}: manca il mazzo italiano corrispondente`); failed = true; continue; }
  let it, en;
  try { it = JSON.parse(readFileSync(itPath, 'utf8')); en = JSON.parse(readFileSync(join(enDir, file), 'utf8')); }
  catch (e) { console.log(`✗ en/${file}: JSON non valido (${e.message})`); failed = true; continue; }
  for (const f of ['id', 'category', 'topicOrder']) if (it[f] !== en[f]) errs.push(`"${f}" diverso dall'italiano (${JSON.stringify(en[f])} invece di ${JSON.stringify(it[f])})`);
  for (const f of ['title', 'topic']) if (!en[f]) errs.push(`manca "${f}"`);
  if ((it.lessons || []).length !== (en.lessons || []).length) errs.push('numero di lezioni diverso');
  (it.lessons || []).forEach((l, li) => {
    const m = (en.lessons || [])[li];
    if (!m || m.id !== l.id) { errs.push(`lezione ${li + 1}: id diverso`); return; }
    if (!m.title) errs.push(`lezione ${l.id}: manca title`);
    if (l.cards.length !== (m.cards || []).length) { errs.push(`lezione ${l.id}: numero di carte diverso`); return; }
    l.cards.forEach((c, ci) => {
      const e = m.cards[ci], w = `carta ${c.id}`;
      if (e.id !== c.id || e.type !== c.type) { errs.push(`${w}: id o tipo diverso in posizione ${ci + 1}`); return; }
      if (e.see !== c.see) errs.push(`${w}: "see" diverso`);
      if (c.type === 'mcq' && (e.answer !== c.answer || (e.options || []).length !== c.options.length || !e.question)) errs.push(`${w}: domanda, opzioni o risposta non corrispondono`);
      if (c.type === 'truefalse' && (e.answer !== c.answer || !e.statement)) errs.push(`${w}: risposta vero/falso diversa`);
      if (c.type === 'flashcard' && (!e.front || !e.back)) errs.push(`${w}: servono front e back`);
      if (c.type === 'cloze' && ((e.text || '').match(/\{\{.+?\}\}/g) || []).length !== 1) errs.push(`${w}: serve esattamente uno spazio {{...}}`);
      if (c.type === 'cloze' && (e.options || []).length !== (c.options || []).length) errs.push(`${w}: numero di distrattori diverso`);
      for (const f of ['explain', 'ref']) if (!!c[f] !== !!e[f]) errs.push(`${w}: "${f}" presente in una sola lingua`);
    });
  });
  const ir = it.review || [], er = en.review || [];
  if (ir.length !== er.length) errs.push('numero di schede diverso');
  else ir.forEach((r, ri) => {
    const q = er[ri];
    if (q.id !== r.id || q.lesson !== r.lesson || !q.title) { errs.push(`scheda ${r.id}: id, lezione o titolo non corrispondono`); return; }
    if ((q.blocks || []).length !== r.blocks.length) { errs.push(`scheda ${r.id}: numero di blocchi diverso`); return; }
    r.blocks.forEach((b, bi) => {
      const x = q.blocks[bi];
      if (x.type !== b.type) errs.push(`scheda ${r.id}, blocco ${bi + 1}: tipo diverso`);
      else if (b.type === 'image' && x.src !== b.src) errs.push(`scheda ${r.id}, blocco ${bi + 1}: immagine diversa`);
      else if (b.type === 'table' && ((x.rows || []).length !== (b.rows || []).length || (x.head || []).length !== (b.head || []).length)) errs.push(`scheda ${r.id}, blocco ${bi + 1}: tabella con righe o colonne diverse`);
      else if (b.type === 'list' && (x.items || []).length !== (b.items || []).length) errs.push(`scheda ${r.id}, blocco ${bi + 1}: elenco con punti diversi`);
    });
  });
  if (errs.length) { failed = true; console.log(`✗ en/${file}\n  - ${errs.slice(0, 12).join('\n  - ')}${errs.length > 12 ? `\n  - … e altri ${errs.length - 12}` : ''}`); }
  else console.log(`✓ en/${file}: "${en.title}" [${en.topic}] — traduzione allineata`);
}

console.log(failed ? '\nCi sono errori da correggere.' : '\nOK');
process.exit(failed ? 1 : 0);
