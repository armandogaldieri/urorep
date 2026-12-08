// Riscrive un mazzo nel formato compatto del repository: una carta per riga, un blocco di scheda per riga.
// Uso: node tools/format-deck.mjs decks/<id>.json [altri file…]
import { readFileSync, writeFileSync } from 'node:fs';

// JSON su una riga con spazi leggibili: { "a": 1, "b": [1, 2] }
const one = (v) => {
  if (Array.isArray(v)) return `[${v.map(one).join(', ')}]`;
  if (v && typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${one(x)}`).join(', ')} }`;
  return JSON.stringify(v);
};
const ind = (n) => ' '.repeat(n);

function format(d) {
  const top = Object.keys(d).filter((k) => k !== 'lessons' && k !== 'review');
  const lines = ['{'];
  const parts = top.map((k) => `${ind(2)}${JSON.stringify(k)}: ${JSON.stringify(d[k])}`);
  parts.push(`${ind(2)}"lessons": [\n` + d.lessons.map((l) => {
    const head = Object.keys(l).filter((k) => k !== 'cards').map((k) => `${ind(6)}${JSON.stringify(k)}: ${JSON.stringify(l[k])}`);
    return `${ind(4)}{\n${head.join(',\n')},\n${ind(6)}"cards": [\n${l.cards.map((c) => ind(8) + one(c)).join(',\n')}\n${ind(6)}]\n${ind(4)}}`;
  }).join(',\n') + `\n${ind(2)}]`);
  if (Array.isArray(d.review)) {
    parts.push(`${ind(2)}"review": [\n` + d.review.map((r) => {
      const head = Object.keys(r).filter((k) => k !== 'blocks').map((k) => `${ind(6)}${JSON.stringify(k)}: ${JSON.stringify(r[k])}`);
      return `${ind(4)}{\n${head.join(',\n')},\n${ind(6)}"blocks": [\n${r.blocks.map((b) => ind(8) + one(b)).join(',\n')}\n${ind(6)}]\n${ind(4)}}`;
    }).join(',\n') + `\n${ind(2)}]`);
  }
  lines.push(parts.join(',\n'), '}');
  return lines.join('\n') + '\n';
}

for (const f of process.argv.slice(2)) {
  const d = JSON.parse(readFileSync(f, 'utf8'));
  const text = format(d);
  if (JSON.stringify(JSON.parse(text)) !== JSON.stringify(d)) throw new Error(`${f}: la formattazione ha alterato i dati`);
  writeFileSync(f, text);
  console.log(`formattato ${f}`);
}
