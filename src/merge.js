import { cardTime, dayKey } from './srs.js';

// 端末ごとに持つ設定（同期しない）
export const LOCAL_ONLY = ['theme', 'tts'];

const stripLocal = (settings) => Object.fromEntries(Object.entries(settings).filter(([k]) => !LOCAL_ONLY.includes(k)));

/** Gist に載せる内容（トークンなどの認証情報は含まない） */
export function syncPayload(state) {
  return {
    app: 'radio-drill', version: 1,
    cards: state.cards, log: state.log,
    settings: stripLocal(state.settings), settingsUpdatedAt: state.settingsUpdatedAt || 0, resetAt: state.resetAt || 0,
  };
}

/**
 * 2つの状態をマージ（純関数・冪等・可換に近い）
 * - カード: updatedAt（無ければ last の日付）が新しい方
 * - 学習ログ: 日ごと・項目ごとに大きい方（同じ日に2端末で解いても二重計上しない）
 * - 設定: settingsUpdatedAt が新しい方の値（theme / tts は端末ごと）
 * - リセット: resetAt より古いカードとログは捨てる
 */
export function mergeStates(local, remote) {
  const resetAt = Math.max(local.resetAt || 0, remote.resetAt || 0);
  const cards = {};
  for (const id of new Set([...Object.keys(local.cards), ...Object.keys(remote.cards)])) {
    const a = local.cards[id], b = remote.cards[id];
    const pick = !a ? b : !b ? a : cardTime(b) > cardTime(a) ? b : a;
    if (cardTime(pick) >= resetAt) cards[id] = { ...pick, updatedAt: cardTime(pick) };
  }
  const minDay = resetAt ? dayKey(new Date(resetAt)) : '';
  const log = {};
  for (const day of new Set([...Object.keys(local.log), ...Object.keys(remote.log)])) {
    if (day < minDay) continue;
    const a = local.log[day] || {}, b = remote.log[day] || {};
    log[day] = Object.fromEntries(['done', 'correct', 'newCards', 'sessions'].map((k) => [k, Math.max(a[k] | 0, b[k] | 0)]));
  }
  const remoteWins = (remote.settingsUpdatedAt || 0) > (local.settingsUpdatedAt || 0);
  const settings = remoteWins ? { ...local.settings, ...stripLocal(remote.settings) } : { ...local.settings };
  return {
    app: 'radio-drill', version: 1, cards, log, settings,
    settingsUpdatedAt: Math.max(local.settingsUpdatedAt || 0, remote.settingsUpdatedAt || 0), resetAt,
  };
}

/** キー順に依存しない比較用の文字列 */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
