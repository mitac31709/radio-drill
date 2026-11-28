import { describe, it, expect } from 'vitest';
import { buildSession } from '../src/session.js';
import { allDefs } from '../src/questions.js';

const defs = allDefs();
const T = '2026-11-28';
const seeded = () => { let x = 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); };

describe('buildSession', () => {
  it('初日は新規だけで size 問、3デッキが混ざる', () => {
    const ids = buildSession({ defs, cards: {}, today: T, size: 10, newPerDay: 6, rng: seeded() });
    expect(ids).toHaveLength(10);
    expect(new Set(ids.map((d) => d.id)).size).toBe(10);
    expect(new Set(ids.map((d) => d.deck)).size).toBe(3);
  });
  it('期限切れが優先され、新規は上限まで', () => {
    const cards = {};
    defs.slice(0, 4).forEach((d) => (cards[d.id] = { ef: 2.5, interval: 1, reps: 1, lapses: 0, due: '2026-11-27', last: null }));
    const ids = buildSession({ defs, cards, today: T, size: 10, newPerDay: 3, rng: seeded() });
    expect(ids).toHaveLength(10);
    const due = ids.filter((d) => cards[d.id]);
    expect(due).toHaveLength(4);
  });
  it('今日すでに新規を上限まで出していたら、先取り復習で埋める', () => {
    const cards = {};
    defs.slice(0, 20).forEach((d) => (cards[d.id] = { ef: 2.5, interval: 6, reps: 2, lapses: 0, due: '2026-12-05', last: null }));
    const ids = buildSession({ defs, cards, today: T, size: 10, newPerDay: 5, newToday: 5, rng: seeded() });
    expect(ids).toHaveLength(10);
    expect(ids.every((d) => cards[d.id])).toBe(true);
  });
  it('デッキ絞り込み', () => {
    const ids = buildSession({ defs, cards: {}, today: T, size: 8, decks: ['morse'], rng: seeded() });
    expect(ids.every((d) => d.deck === 'morse')).toBe(true);
  });
  it('カードが足りなければ余らせる', () => {
    const few = defs.filter((d) => d.deck === 'nato').slice(0, 3);
    expect(buildSession({ defs: few, cards: {}, today: T, size: 10, rng: seeded() })).toHaveLength(3);
  });
});
