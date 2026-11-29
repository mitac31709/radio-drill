import { canon } from './merge.js';

export const GIST_FILE = 'radio-drill-progress.json';
const CRED_KEY = 'radio-drill-sync-v1'; // 進捗とは別キー（バックアップJSONにトークンが入らないように）
const API = 'https://api.github.com';

/**
 * GitHub Gist 同期: 取得 → マージ → 必要なら書き戻し
 * トークンは localStorage（この端末）にだけ置く。ログやエラーメッセージには出さない。
 */
export function createSync({ store, storage, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  let cred = { token: '', gistId: '', lastSync: 0, lastError: '', offline: false };
  try { cred = { ...cred, ...JSON.parse(storage.getItem(CRED_KEY)) }; } catch { /* 初回 */ }
  const persist = () => { try { storage.setItem(CRED_KEY, JSON.stringify(cred)); } catch { /* 無視 */ } };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(status()));
  let inflight = null;
  let timer = null;

  const status = () => ({ configured: !!cred.token, gistId: cred.gistId, lastSync: cred.lastSync, lastError: cred.lastError, offline: cred.offline, busy: !!inflight });

  const headers = () => ({
    Authorization: `Bearer ${cred.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  });

  class SyncError extends Error {}
  async function api(method, path, body) {
    let res;
    try {
      res = await fetchImpl(`${API}${path}`, { method, headers: { ...headers(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch { const e = new SyncError('offline'); e.offline = true; throw e; }
    if (res.status === 401) throw new SyncError('トークンが無効か期限切れだよ（401）');
    if (res.status === 403) throw new SyncError('権限が足りないか、アクセス制限中（403）。トークンの Gists 権限を確認してね');
    if (res.status === 404) throw new SyncError('Gistが見つからないよ（404）。Gist IDとトークンの持ち主を確認してね');
    if (!res.ok) throw new SyncError(`同期に失敗（HTTP ${res.status}）`);
    return res.json();
  }

  async function readRemote(g) {
    const f = g.files?.[GIST_FILE];
    if (!f) throw new SyncError(`Gistに ${GIST_FILE} が無いよ`);
    let text = f.content;
    if (f.truncated && f.raw_url) {
      const r = await fetchImpl(f.raw_url, { headers: headers() });
      if (!r.ok) throw new SyncError(`同期に失敗（HTTP ${r.status}）`);
      text = await r.text();
    }
    try { return JSON.parse(text); } catch { throw new SyncError('Gistの中身が壊れてるみたい'); }
  }

  async function run() {
    if (!cred.token) throw new SyncError('トークン未設定');
    if (!cred.gistId) {
      const g = await api('POST', '/gists', { description: 'Radio Drill progress (auto-generated)', public: false, files: { [GIST_FILE]: { content: JSON.stringify(store.syncPayload()) } } });
      cred.gistId = g.id;
      persist();
      return;
    }
    const g = await api('GET', `/gists/${encodeURIComponent(cred.gistId)}`);
    const remote = await readRemote(g);
    store.mergeRemote(remote);
    const merged = store.syncPayload();
    let remoteNorm;
    try { remoteNorm = store.normalizeRemote(remote); } catch { remoteNorm = null; }
    if (!remoteNorm || canon(remoteNorm) !== canon(merged))
      await api('PATCH', `/gists/${encodeURIComponent(cred.gistId)}`, { files: { [GIST_FILE]: { content: JSON.stringify(merged) } } });
  }

  function syncNow() {
    if (inflight) return inflight;
    if (!cred.token) return Promise.resolve(false);
    inflight = (async () => {
      try {
        await run();
        cred.lastSync = now(); cred.lastError = ''; cred.offline = false;
        return true;
      } catch (e) {
        if (e.offline) { cred.offline = true; cred.lastError = ''; } // オフラインは静かに失敗（次回再試行）
        else { cred.offline = false; cred.lastError = e instanceof SyncError ? e.message : '同期に失敗したよ'; }
        return false;
      } finally { inflight = null; persist(); emit(); }
    })();
    emit();
    return inflight;
  }

  return {
    status,
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    syncNow,
    /** 連続呼び出しをまとめて、少し待ってから同期 */
    schedule(ms = 3000) { if (!cred.token) return; clearTimeout(timer); timer = setTimeout(syncNow, ms); },
    configure({ token, gistId }) {
      if (token !== undefined) cred.token = token.trim();
      if (gistId !== undefined) cred.gistId = gistId.trim();
      cred.lastError = ''; persist(); emit();
    },
    disconnect() { cred = { token: '', gistId: cred.gistId, lastSync: 0, lastError: '', offline: false }; persist(); emit(); },
  };
}
