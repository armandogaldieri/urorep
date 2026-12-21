// Sincronizzazione dei progressi tramite un Gist segreto su GitHub.
import * as store from './store.js';
import { t } from './i18n.js';

const API = 'https://api.github.com';
const PROGRESS_FILE = 'urorep-progress.json';
const DECKS_FILE = 'urorep-decks.json';
const DESCRIPTION = 'urorep - sincronizzazione progressi (non modificare)';

let running = null;

async function gh(path, opts = {}) {
  const token = store.local.ghToken;
  const res = await fetch(API + path, {
    ...opts,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (res.status === 401) throw new Error(t('Codice GitHub non valido o scaduto.'));
  if (res.status === 403 || res.status === 404) {
    if (path.startsWith('/gists/')) throw Object.assign(new Error('gist-missing'), { code: 404 });
    throw new Error(t('Il codice GitHub non ha il permesso "gist".'));
  }
  if (!res.ok) throw new Error(t('GitHub ha risposto {n}.', { n: res.status }));
  return res.status === 204 ? null : res.json();
}

async function fileContent(file) {
  if (!file) return null;
  let text = file.content;
  if (file.truncated && file.raw_url) {
    text = await (await fetch(file.raw_url, { cache: 'no-store' })).text();
  }
  try { return JSON.parse(text); } catch { return null; }
}

async function findGist() {
  for (let page = 1; page <= 5; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`);
    const hit = list.find((g) => g.files && g.files[PROGRESS_FILE]);
    if (hit) return hit.id;
    if (list.length < 100) break;
  }
  return null;
}

function payload() {
  return {
    files: {
      [PROGRESS_FILE]: { content: JSON.stringify(store.state) },
      [DECKS_FILE]: { content: JSON.stringify(store.imported) },
    },
  };
}

export function isConfigured() {
  return !!store.local.ghToken;
}

export async function validateToken(token) {
  const res = await fetch(API + '/user', {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(t('Codice non valido.'));
  const scopes = res.headers.get('x-oauth-scopes');
  if (scopes !== null && scopes !== '' && !scopes.split(',').map((s) => s.trim()).includes('gist')) {
    throw new Error(t('Il codice non ha il permesso "gist".'));
  }
  const user = await res.json();
  return user.login;
}

export function sync() {
  if (!isConfigured()) return Promise.resolve({ skipped: true });
  if (running) return running;
  running = doSync().finally(() => { running = null; });
  return running;
}

async function doSync() {
  let gistId = store.local.gistId;
  let remote = null;
  if (gistId) {
    try {
      remote = await gh(`/gists/${gistId}`);
    } catch (e) {
      if (e.code !== 404) throw e;
      gistId = null;
    }
  }
  if (!gistId) {
    gistId = await findGist();
    if (gistId) remote = await gh(`/gists/${gistId}`);
  }
  if (!gistId) {
    const created = await gh('/gists', {
      method: 'POST',
      body: JSON.stringify({ description: DESCRIPTION, public: false, ...payload() }),
    });
    store.local.gistId = created.id;
    store.local.lastSync = Date.now();
    store.saveLocal();
    return { created: true };
  }
  store.local.gistId = gistId;

  const remoteState = await fileContent(remote.files[PROGRESS_FILE]);
  const remoteDecks = await fileContent(remote.files[DECKS_FILE]);
  const before = JSON.stringify([remoteState, remoteDecks]);
  if (remoteState) store.replaceState(store.mergeState(store.state, remoteState));
  if (remoteDecks) store.replaceImported(store.mergeImported(store.imported, remoteDecks));
  const after = JSON.stringify([store.state, store.imported]);
  if (after !== before) {
    await gh(`/gists/${gistId}`, { method: 'PATCH', body: JSON.stringify(payload()) });
  }
  store.local.lastSync = Date.now();
  store.saveLocal();
  return { ok: true };
}

export function disconnect() {
  delete store.local.ghToken;
  delete store.local.ghUser;
  delete store.local.gistId;
  delete store.local.lastSync;
  store.saveLocal();
}
