// Controlla tutti i mazzi in chiaro elencati in decks-src/index.json.  Uso: node tools/validate-decks.mjs
// Con argomenti controlla solo quei file (anche se non ancora in index.json): node tools/validate-decks.mjs decks-src/x.json
import { readFileSync, existsSync } from 'node:fs';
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

console.log(failed ? '\nCi sono errori da correggere.' : '\nOK');
process.exit(failed ? 1 : 0);
