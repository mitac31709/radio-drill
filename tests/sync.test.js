import { describe, it, expect } from 'vitest';
import { mergeStates, syncPayload, canon } from '../src/merge.js';
import { createStore, validateImport } from '../src/store.js';
import { createSync, GIST_FILE } from '../src/sync.js';
import { cardTime, review, newCard } from '../src/srs.js';

const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, m }; };
const card = (over = {}) => ({ ef: 2.5, interval: 1, reps: 1, lapses: 0, due: '2026-12-01', last: '2026-11-30', ...over });
const st = (over = {}) => ({ app: 'radio-drill', version: 1, cards: {}, log: {}, settings: { size: 10, newPerDay: 6, decks: ['nato', 'morse', 'phr'], wpm: 15, farnsworth: 8, freq: 600, tts: true, autoJudge: false, theme: 'auto' }, settingsUpdatedAt: 0, resetAt: 0, ...over });

describe('mergeStates', () => {
  it('カードは updatedAt が新しい方、片方にしか無いカードは両方残る', () => {
    const a = st({ cards: { x: card({ reps: 5, updatedAt: 200 }), onlyA: card({ updatedAt: 1 }) } });
    const b = st({ cards: { x: card({ reps: 2, updatedAt: 300 }), onlyB: card({ updatedAt: 1 }) } });
    const m = mergeStates(a, b);
    expect(m.cards.x.reps).toBe(2);
    expect(Object.keys(m.cards).sort()).toEqual(['onlyA', 'onlyB', 'x']);
    expect(mergeStates(b, a).cards.x.reps).toBe(2); // 順序に依存しない
  });
  it('updatedAt が無い旧データは last の日付で比較できる', () => {
    expect(cardTime(card())).toBe(Date.parse('2026-11-30T23:59:59'));
    expect(cardTime(undefined)).toBe(0);
    const old = card({ reps: 1, last: '2026-11-20' });
    const fresh = card({ reps: 3, last: '2026-11-25' });
    expect(mergeStates(st({ cards: { x: old } }), st({ cards: { x: fresh } })).cards.x.reps).toBe(3);
  });
  it('新しい更新（updatedAt あり）が旧データ（なし）に勝つ', () => {
    const legacy = card({ reps: 1, last: '2026-11-20' });
    const upd = card({ reps: 4, last: '2026-11-21', updatedAt: Date.parse('2026-11-21T10:00:00') });
    expect(mergeStates(st({ cards: { x: legacy } }), st({ cards: { x: upd } })).cards.x.reps).toBe(4);
  });
  it('マージは冪等', () => {
    const a = st({ cards: { x: card({ updatedAt: 5 }) }, log: { '2026-11-29': { done: 3, correct: 2, newCards: 1, sessions: 1 } } });
    const b = st({ cards: { y: card({ updatedAt: 6 }) }, log: { '2026-11-29': { done: 10, correct: 7, newCards: 4, sessions: 1 } } });
    const m = mergeStates(a, b);
    expect(canon(mergeStates(m, b))).toBe(canon(m));
    expect(canon(mergeStates(m, a))).toBe(canon(m));
  });
  it('学習ログは日ごと・項目ごとの最大値（二重計上しない）', () => {
    const a = st({ log: { '2026-11-29': { done: 3, correct: 3, newCards: 0, sessions: 1 } } });
    const b = st({ log: { '2026-11-29': { done: 10, correct: 6, newCards: 5, sessions: 1 }, '2026-11-28': { done: 4, correct: 4, newCards: 4, sessions: 1 } } });
    const m = mergeStates(a, b);
    expect(m.log['2026-11-29']).toEqual({ done: 10, correct: 6, newCards: 5, sessions: 1 });
    expect(m.log['2026-11-28'].done).toBe(4);
  });
  it('設定は新しい方が勝つが theme / tts は端末ごと', () => {
    const a = st({ settingsUpdatedAt: 100 }); a.settings.theme = 'dark'; a.settings.tts = false; a.settings.size = 10;
    const b = st({ settingsUpdatedAt: 200 }); b.settings.theme = 'light'; b.settings.tts = true; b.settings.size = 20;
    const m = mergeStates(a, b);
    expect(m.settings.size).toBe(20);
    expect(m.settings.theme).toBe('dark'); expect(m.settings.tts).toBe(false);
    expect(m.settingsUpdatedAt).toBe(200);
    expect(mergeStates(b, a).settings.size).toBe(20); // 古い側は上書きしない
  });
  it('リセット(resetAt)より古いカード・ログは復活しない', () => {
    const reset = st({ resetAt: Date.parse('2026-11-29T12:00:00') });
    const old = st({ cards: { x: card({ updatedAt: Date.parse('2026-11-28T12:00:00') }) }, log: { '2026-11-28': { done: 5, correct: 5, newCards: 5, sessions: 1 } } });
    const m = mergeStates(reset, old);
    expect(m.cards).toEqual({}); expect(m.log).toEqual({});
    const after = st({ cards: { y: card({ updatedAt: Date.parse('2026-11-29T13:00:00') }) } });
    expect(Object.keys(mergeStates(reset, after).cards)).toEqual(['y']);
  });
  it('syncPayload にトークン類や端末設定は入らない', () => {
    const p = syncPayload(st());
    expect(JSON.stringify(p)).not.toMatch(/token|theme|tts/i);
  });
});

describe('後方互換', () => {
  it('旧形式（updatedAt/resetAt なし）のJSONを読める', () => {
    const v = validateImport({ app: 'radio-drill', version: 1, cards: { a: { ef: 2.5, interval: 1, reps: 1, lapses: 0, due: '2026-12-01', last: '2026-11-30' } }, log: {}, settings: {} });
    expect(v.cards.a.updatedAt).toBeUndefined(); expect(v.resetAt).toBe(0); expect(v.settingsUpdatedAt).toBe(0);
  });
  it('review は updatedAt を付ける', () => expect(review(newCard(), 5, '2026-11-29', 1234).updatedAt).toBe(1234));
  it('書き出しJSONにトークンは入らない', () => {
    const storage = mem();
    const store = createStore(storage);
    const sync = createSync({ store, storage });
    sync.configure({ token: 'ghp_SECRETSECRET', gistId: 'abc' });
    expect(store.exportJson()).not.toContain('SECRET');
    expect(storage.getItem('radio-drill-v1') || '').not.toContain('SECRET');
  });
});

/** 偽の Gist API */
function fakeGist() {
  const db = { gists: {}, calls: [] };
  const fetchImpl = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    db.calls.push([method, url]);
    const j = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (!/Bearer ghp_ok/.test(opts.headers?.Authorization || '')) return j(401, {});
    const m = url.match(/\/gists\/?([^/]*)$/);
    if (method === 'POST') { const id = `g${Object.keys(db.gists).length + 1}`; db.gists[id] = JSON.parse(opts.body).files[GIST_FILE].content; return j(201, { id }); }
    const id = m[1];
    if (!db.gists[id]) return j(404, {});
    if (method === 'PATCH') { db.gists[id] = JSON.parse(opts.body).files[GIST_FILE].content; return j(200, {}); }
    return j(200, { id, files: { [GIST_FILE]: { content: db.gists[id] } } });
  };
  return { db, fetchImpl };
}

describe('Gist 同期（偽API）', () => {
  const device = (g) => { const storage = mem(); const store = createStore(storage); return { store, sync: createSync({ store, storage, fetchImpl: g.fetchImpl }), storage }; };

  it('端末A作成 → 端末B参加 → 双方向に進捗が伝わる', async () => {
    const g = fakeGist();
    const A = device(g), B = device(g);
    A.store.record('nato:A:l2w', 5, true);
    A.sync.configure({ token: 'ghp_ok' });
    expect(await A.sync.syncNow()).toBe(true);
    const id = A.sync.status().gistId;
    expect(id).toBe('g1');
    expect(g.db.gists[id]).not.toContain('ghp_ok');

    B.store.record('morse:K:ear', 5, true);
    B.sync.configure({ token: 'ghp_ok', gistId: id });
    await B.sync.syncNow();
    expect(Object.keys(B.store.state.cards).sort()).toEqual(['morse:K:ear', 'nato:A:l2w']);
    await A.sync.syncNow();
    expect(Object.keys(A.store.state.cards).sort()).toEqual(['morse:K:ear', 'nato:A:l2w']);
  });
  it('変更が無ければ書き戻さない', async () => {
    const g = fakeGist(); const A = device(g);
    A.store.record('nato:A:l2w', 5, true);
    A.sync.configure({ token: 'ghp_ok' });
    await A.sync.syncNow(); await A.sync.syncNow(); // 1回目: 作成, 2回目: GET + (正規化差があれば PATCH)
    g.db.calls.length = 0;
    await A.sync.syncNow();
    expect(g.db.calls.map((c) => c[0])).toEqual(['GET']);
  });
  it('401 / 404 はエラー表示、トークンはメッセージに出ない', async () => {
    const g = fakeGist(); const A = device(g);
    A.sync.configure({ token: 'ghp_bad' });
    expect(await A.sync.syncNow()).toBe(false);
    expect(A.sync.status().lastError).toMatch(/401/);
    expect(A.sync.status().lastError).not.toContain('ghp_bad');
    A.sync.configure({ token: 'ghp_ok', gistId: 'nope' });
    await A.sync.syncNow();
    expect(A.sync.status().lastError).toMatch(/404/);
  });
  it('オフラインは静かに失敗して、次回成功すれば回復', async () => {
    const g = fakeGist(); const A = device(g);
    let online = false;
    const storage = mem(); const store = createStore(storage);
    const sync = createSync({ store, storage, fetchImpl: (...a) => (online ? g.fetchImpl(...a) : Promise.reject(new TypeError('Failed to fetch'))) });
    sync.configure({ token: 'ghp_ok' });
    expect(await sync.syncNow()).toBe(false);
    expect(sync.status()).toMatchObject({ offline: true, lastError: '' });
    online = true;
    expect(await sync.syncNow()).toBe(true);
    expect(sync.status()).toMatchObject({ offline: false, lastError: '' });
    expect(A).toBeTruthy();
  });
  it('トークン未設定なら何もしない', async () => {
    const g = fakeGist(); const A = device(g);
    expect(await A.sync.syncNow()).toBe(false);
    expect(g.db.calls).toHaveLength(0);
  });
  it('一方でリセットすると同期後に他端末の進捗も消える', async () => {
    const g = fakeGist(); const A = device(g), B = device(g);
    A.store.record('nato:A:l2w', 5, true);
    A.sync.configure({ token: 'ghp_ok' }); await A.sync.syncNow();
    B.sync.configure({ token: 'ghp_ok', gistId: 'g1' }); await B.sync.syncNow();
    expect(Object.keys(B.store.state.cards)).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 5));
    A.store.reset(); await A.sync.syncNow(); await B.sync.syncNow();
    expect(Object.keys(B.store.state.cards)).toHaveLength(0);
  });
});
