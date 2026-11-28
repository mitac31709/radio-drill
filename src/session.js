import { isDue, diffDays } from './srs.js';

export const DECKS = {
  nato: { name: 'NATO', long: 'NATOフォネティック', icon: '🔤' },
  morse: { name: 'モールス', long: 'モールス信号', icon: '📡' },
  phr: { name: '航空無線', long: '航空無線の用語・交信', icon: '🛩️' },
};

function shuffle(a, rng = Math.random) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * 今日の出題を組む（純関数）
 * 1) 期限切れ（古い順） 2) 新規（1日の上限まで・デッキ交互） 3) 先取り復習 4) 上限超えの新規で埋める
 */
export function buildSession({ defs, cards, today, size = 10, newPerDay = 6, newToday = 0, decks, rng = Math.random }) {
  const enabled = new Set(decks && decks.length ? decks : Object.keys(DECKS));
  const pool = defs.filter((d) => enabled.has(d.deck));
  const picked = [];
  const used = new Set();
  const take = (d) => { picked.push(d); used.add(d.id); };

  const due = pool.filter((d) => isDue(cards[d.id], today)).sort((a, b) => cards[a.id].due.localeCompare(cards[b.id].due));
  due.slice(0, size).forEach(take);

  const fresh = pool.filter((d) => !cards[d.id]);
  const byDeck = {};
  fresh.forEach((d) => (byDeck[d.deck] ||= []).push(d));
  const interleave = (limit) => {
    const keys = Object.keys(byDeck).filter((k) => byDeck[k].length);
    let n = 0;
    while (n < limit && keys.some((k) => byDeck[k].length)) {
      for (const k of keys) {
        if (n >= limit) break;
        const d = byDeck[k].shift();
        if (d) { take(d); n++; }
      }
    }
    return n;
  };
  const quota = Math.max(0, Math.min(size - picked.length, newPerDay - newToday));
  interleave(quota);

  if (picked.length < size) {
    pool.filter((d) => cards[d.id] && !used.has(d.id))
      .sort((a, b) => diffDays(cards[a.id].due, cards[b.id].due))
      .slice(0, size - picked.length).forEach(take);
  }
  if (picked.length < size) interleave(size - picked.length);

  return shuffle(picked, rng);
}
