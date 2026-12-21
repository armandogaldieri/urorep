// Cifratura dei contenuti di urorep.
//
// I mazzi in chiaro stanno in decks-src/ (escluso da Git). Su GitHub va solo la versione cifrata in decks/:
//   decks/vault.json      parametri pubblici (sale, iterazioni) e nome del manifesto
//   decks/enc/*.bin       file cifrati: 12 byte di IV + testo cifrato AES-256-GCM (tag incluso)
// La chiave si ricava dalla password con PBKDF2-SHA256; l'app fa lo stesso calcolo nel browser.
//
// Traduzioni inglesi (facoltative): decks-src/en/<id>.json, cifrate e decifrate insieme ai mazzi.
//
// Uso:
//   node tools/vault.mjs encrypt   cifra decks-src/ in decks/ (password in .vault-password o in URO_PASSWORD)
//   node tools/vault.mjs decrypt   ricostruisce decks-src/ dai file cifrati
//   node tools/vault.mjs rekey     come encrypt, ma con un sale nuovo (da usare quando si cambia password)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv, createHmac } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'decks-src');
const OUT = join(root, 'decks');
const ENC = join(OUT, 'enc');
const VAULT = join(OUT, 'vault.json');
const ITER = 310000;

function password() {
  if (process.env.URO_PASSWORD) return process.env.URO_PASSWORD;
  const f = join(root, '.vault-password');
  if (!existsSync(f)) throw new Error('Password mancante: crea .vault-password (escluso da Git) o imposta URO_PASSWORD.');
  return readFileSync(f, 'utf8').trim();
}

const deriveKey = (pw, salt, iter) => pbkdf2Sync(pw, salt, iter, 32, 'sha256');

function encrypt(key, data) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}

function decrypt(key, buf) {
  const d = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(buf.length - 16));
  return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]);
}

// nome opaco e stabile per ogni file, così su GitHub non compaiono titoli o argomenti
const opaque = (key, path) => createHmac('sha256', key).update('name:' + path).digest('hex').slice(0, 20) + '.bin';

function readVault() {
  return existsSync(VAULT) ? JSON.parse(readFileSync(VAULT, 'utf8')) : null;
}

function doEncrypt(newSalt) {
  if (!existsSync(join(SRC, 'index.json'))) throw new Error('decks-src/index.json non trovato: niente da cifrare.');
  const old = readVault();
  const salt = !newSalt && old ? Buffer.from(old.salt, 'base64') : randomBytes(16);
  const key = deriveKey(password(), salt, ITER);
  const sameKey = old && !newSalt;
  if (sameKey) {
    // la password deve essere quella usata finora, altrimenti chi ha già sbloccato l'app resterebbe fuori
    try { decrypt(key, readFileSync(join(OUT, old.manifest))); }
    catch { throw new Error('La password non corrisponde a quella dei file già cifrati. Per cambiarla usa "rekey".'); }
  }

  const index = JSON.parse(readFileSync(join(SRC, 'index.json'), 'utf8'));
  const files = new Map(); // percorso relativo a decks-src -> contenuto in chiaro
  for (const f of index.decks) {
    const raw = readFileSync(join(SRC, f));
    files.set(f, raw);
    const deck = JSON.parse(raw);
    for (const r of deck.review || []) for (const b of r.blocks || []) {
      if (b.type === 'image' && b.src && !/^https?:/.test(b.src)) files.set(b.src, readFileSync(join(SRC, b.src)));
    }
  }

  // traduzioni inglesi facoltative: decks-src/en/<id>.json (stessi id di mazzo, lezioni, carte e schede)
  const enFiles = [];
  const EN_DIR = join(SRC, 'en');
  if (existsSync(EN_DIR)) for (const f of readdirSync(EN_DIR).sort()) {
    if (!f.endsWith('.json') || !index.decks.includes(f)) continue;
    files.set('en/' + f, readFileSync(join(EN_DIR, f)));
    enFiles.push('en/' + f);
  }

  mkdirSync(ENC, { recursive: true });
  const keep = new Set();
  const manifest = { decks: [], images: {}, decks_en: {} };
  let written = 0, unchanged = 0;
  for (const [path, data] of files) {
    const name = opaque(key, path);
    const dest = join(ENC, name);
    keep.add(name);
    let same = false;
    if (sameKey && existsSync(dest)) { try { same = decrypt(key, readFileSync(dest)).equals(data); } catch { same = false; } }
    if (same) unchanged++; else { writeFileSync(dest, encrypt(key, data)); written++; }
    if (index.decks.includes(path)) manifest.decks.push('enc/' + name);
    else if (enFiles.includes(path)) manifest.decks_en[JSON.parse(data).id] = 'enc/' + name;
    else manifest.images[path] = 'enc/' + name;
  }
  const manifestName = opaque(key, '__manifest__');
  keep.add(manifestName);
  const mBuf = Buffer.from(JSON.stringify(manifest));
  const mDest = join(ENC, manifestName);
  let mSame = false;
  if (sameKey && existsSync(mDest)) { try { mSame = decrypt(key, readFileSync(mDest)).equals(mBuf); } catch { mSame = false; } }
  if (!mSame) writeFileSync(mDest, encrypt(key, mBuf));

  let removed = 0;
  for (const f of readdirSync(ENC)) if (!keep.has(f)) { rmSync(join(ENC, f)); removed++; }
  writeFileSync(VAULT, JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: salt.toString('base64'), manifest: 'enc/' + manifestName }, null, 2) + '\n');
  console.log(`Cifrati ${files.size} file (${manifest.decks.length} mazzi, ${enFiles.length} traduzioni inglesi, ${Object.keys(manifest.images).length} immagini): ${written} riscritti, ${unchanged} invariati, ${removed} rimossi.`);
}

function doDecrypt() {
  const v = readVault();
  if (!v) throw new Error('decks/vault.json non trovato.');
  const key = deriveKey(password(), Buffer.from(v.salt, 'base64'), v.iter);
  let manifest;
  try { manifest = JSON.parse(decrypt(key, readFileSync(join(OUT, v.manifest)))); }
  catch { throw new Error('Password errata.'); }
  const names = [];
  for (const p of manifest.decks) {
    const deck = decrypt(key, readFileSync(join(OUT, p)));
    const id = JSON.parse(deck).id;
    mkdirSync(SRC, { recursive: true });
    writeFileSync(join(SRC, id + '.json'), deck);
    names.push(id + '.json');
  }
  for (const [id, p] of Object.entries(manifest.decks_en || {})) {
    mkdirSync(join(SRC, 'en'), { recursive: true });
    writeFileSync(join(SRC, 'en', id + '.json'), decrypt(key, readFileSync(join(OUT, p))));
  }
  for (const [src, p] of Object.entries(manifest.images)) {
    mkdirSync(dirname(join(SRC, src)), { recursive: true });
    writeFileSync(join(SRC, src), decrypt(key, readFileSync(join(OUT, p))));
  }
  writeFileSync(join(SRC, 'index.json'), JSON.stringify({ decks: names }, null, 2) + '\n');
  console.log(`Ricostruiti in decks-src/: ${names.length} mazzi, ${Object.keys(manifest.decks_en || {}).length} traduzioni inglesi e ${Object.keys(manifest.images).length} immagini.`);
}

const cmd = process.argv[2];
try {
  if (cmd === 'encrypt') doEncrypt(false);
  else if (cmd === 'rekey') doEncrypt(true);
  else if (cmd === 'decrypt') doDecrypt();
  else { console.log('Uso: node tools/vault.mjs encrypt | decrypt | rekey'); process.exit(1); }
} catch (e) { console.error('✗ ' + e.message); process.exit(1); }
