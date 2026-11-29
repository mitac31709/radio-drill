import { newCard, review, dayKey, addDays, isDue, isMature } from './srs.js';
import { mergeStates, syncPayload } from './merge.js';

const KEY = 'radio-drill-v1';
export const DEFAULT_SETTINGS = {
  size: 10, newPerDay: 6, decks: ['nato', 'morse', 'phr'],
  wpm: 15, farnsworth: 8, freq: 600, tts: true, autoJudge: false, theme: 'auto',
};
const blank = () => ({ app: 'radio-drill', version: 1, cards: {}, log: {}, settings: { ...DEFAULT_SETTINGS }, settingsUpdatedAt: 0, resetAt: 0 });

const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);

export function cleanSettings(s = {}) {
  const d = DEFAULT_SETTINGS;
  const decks = Array.isArray(s.decks) ? s.decks.filter((x) => d.decks.includes(x)) : d.decks;
  const wpm = num(s.wpm, 5, 40, d.wpm);
  return {
    size: Math.round(num(s.size, 3, 50, d.size)),
    newPerDay: Math.round(num(s.newPerDay, 0, 50, d.newPerDay)),
    decks: decks.length ? decks : d.decks,
    wpm, farnsworth: Math.min(wpm, num(s.farnsworth, 2, 40, d.farnsworth)),
    freq: Math.round(num(s.freq, 300, 1000, d.freq)),
    tts: s.tts !== false, autoJudge: !!s.autoJudge,
    theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto',
  };
}

export function validateImport(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'radio-drill' || typeof obj.cards !== 'object') throw new Error('radio-drill のバックアップじゃないみたい');
  const cards = {};
  for (const [id, c] of Object.entries(obj.cards)) {
    if (!c || typeof c !== 'object') continue;
    const ok = Number.isFinite(c.ef) && Number.isFinite(c.interval) && Number.isFinite(c.reps) && (c.due === null || /^\d{4}-\d{2}-\d{2}$/.test(c.due));
    if (!ok) continue;
    cards[id] = { ef: c.ef, interval: c.interval, reps: c.reps, lapses: c.lapses | 0, due: c.due, last: c.last ?? null };
    if (Number.isFinite(c.updatedAt)) cards[id].updatedAt = c.updatedAt;
  }
  const log = {};
  for (const [k, v] of Object.entries(obj.log || {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object') log[k] = { done: v.done | 0, correct: v.correct | 0, newCards: v.newCards | 0, sessions: v.sessions | 0 };
  }
  const ts = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  return { app: 'radio-drill', version: 1, cards, log, settings: cleanSettings(obj.settings), settingsUpdatedAt: ts(obj.settingsUpdatedAt), resetAt: ts(obj.resetAt) };
}

export function createStore(storage) {
  let state;
  try { state = validateImport(JSON.parse(storage.getItem(KEY))); } catch { state = blank(); }
  const save = () => { try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* 容量/プライベートモード */ } };
  const today = () => dayKey();
  return {
    get state() { return state; },
    save,
    settings: () => state.settings,
    setSettings(patch) { state.settings = cleanSettings({ ...state.settings, ...patch }); state.settingsUpdatedAt = Date.now(); save(); },
    /** 1問の結果を記録 */
    record(id, q, correct) {
      const t = today();
      const wasNew = !state.cards[id];
      state.cards[id] = review(state.cards[id] || newCard(), q, t);
      const l = (state.log[t] ||= { done: 0, correct: 0, newCards: 0, sessions: 0 });
      l.done++; if (correct) l.correct++; if (wasNew) l.newCards++;
      save();
    },
    endSession() { const l = (state.log[today()] ||= { done: 0, correct: 0, newCards: 0, sessions: 0 }); l.sessions++; save(); },
    todayLog() { return state.log[today()] || { done: 0, correct: 0, newCards: 0, sessions: 0 }; },
    streak() {
      let n = 0, d = today();
      if (!(state.log[d]?.done > 0)) d = addDays(d, -1);
      while (state.log[d]?.done > 0) { n++; d = addDays(d, -1); }
      return n;
    },
    deckStats(defs, deck) {
      const t = today();
      let fresh = 0, learning = 0, mature = 0, due = 0;
      for (const d of defs.filter((x) => x.deck === deck)) {
        const c = state.cards[d.id];
        if (!c) fresh++; else { if (isMature(c)) mature++; else learning++; if (isDue(c, t)) due++; }
      }
      return { fresh, learning, mature, due, total: fresh + learning + mature };
    },
    exportJson() { return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 1); },
    importJson(text) {
      state = validateImport(JSON.parse(text));
      // 取り込んだバックアップを同期でも優先させる（他端末の古い進捗に負けないよう更新時刻を現在に）
      const now = Date.now();
      for (const c of Object.values(state.cards)) c.updatedAt = Math.max(c.updatedAt || 0, now);
      state.settingsUpdatedAt = now;
      state.resetAt = now; // 置き換え扱い：他端末の古い進捗は同期で捨てられる
      save();
    },
    reset() { state = blank(); state.resetAt = Date.now(); save(); },
    /** Gist同期用 */
    syncPayload: () => syncPayload(state),
    normalizeRemote: (remote) => syncPayload({ ...validateImport(remote) }),
    mergeRemote(remote) { state = mergeStates(state, validateImport(remote)); save(); },
  };
}
