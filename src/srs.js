// 間隔反復（SM-2 ベース）
const DAY = 86400000;

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function dayNum(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
export function addDays(key, n) {
  return new Date((dayNum(key) + n) * DAY).toISOString().slice(0, 10);
}
export const diffDays = (a, b) => dayNum(a) - dayNum(b);

export const newCard = () => ({ ef: 2.5, interval: 0, reps: 0, lapses: 0, due: null, last: null });

/** 正誤と所要時間(ms)から SM-2 の品質値(0-5)を決める */
export function gradeFrom(correct, ms = 0) {
  if (!correct) return 1;
  if (ms < 5000) return 5;
  if (ms < 12000) return 4;
  return 3;
}

/** q: 0-5。返り値は新しいカード状態（元は変更しない） */
export function review(card, q, today, now = Date.now()) {
  const c = { ...card };
  if (q < 3) {
    c.reps = 0;
    c.interval = 1;
    c.lapses += 1;
  } else {
    c.interval = c.reps === 0 ? 1 : c.reps === 1 ? 6 : Math.round(c.interval * c.ef);
    c.reps += 1;
  }
  c.ef = Math.max(1.3, +(c.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)).toFixed(4));
  c.due = addDays(today, c.interval);
  c.last = today;
  c.updatedAt = now;
  return c;
}

/** カードの最終更新時刻(ms)。updatedAt の無い旧データは last の日付末尾で代用 */
export function cardTime(c) {
  if (!c) return 0;
  if (Number.isFinite(c.updatedAt)) return c.updatedAt;
  const t = c.last ? Date.parse(`${c.last}T23:59:59`) : 0;
  return Number.isFinite(t) ? t : 0;
}

export const isDue = (card, today) => !!card && card.due !== null && card.due <= today;
export const isMature = (card) => !!card && card.interval >= 21;
