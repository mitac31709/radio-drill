import { describe, it, expect } from 'vitest';
import { newCard, review, gradeFrom, addDays, dayNum, isDue, isMature } from '../src/srs.js';

describe('日付', () => {
  it('addDays は月・年またぎを正しく扱う', () => {
    expect(addDays('2026-11-28', 3)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('dayNum は1日ずつ増える', () => expect(dayNum('2026-11-29') - dayNum('2026-11-28')).toBe(1));
});

describe('SM-2', () => {
  const T = '2026-11-28';
  it('初回正解→1日、2回目→6日、3回目→EF倍', () => {
    let c = review(newCard(), 5, T);
    expect(c.interval).toBe(1); expect(c.due).toBe('2026-11-29');
    c = review(c, 5, '2026-11-29');
    expect(c.interval).toBe(6);
    c = review(c, 4, '2026-12-05');
    expect(c.interval).toBe(16); // round(6 × EF 2.7)
    expect(c.reps).toBe(3);
  });
  it('不正解はリセットされ lapses が増える', () => {
    let c = review(review(newCard(), 5, T), 5, T);
    c = review(c, 1, T);
    expect(c.reps).toBe(0); expect(c.interval).toBe(1); expect(c.lapses).toBe(1); expect(c.due).toBe('2026-11-29');
  });
  it('EF は 1.3 を下回らない', () => {
    let c = newCard();
    for (let i = 0; i < 20; i++) c = review(c, 0, T);
    expect(c.ef).toBe(1.3);
  });
  it('元のカードを破壊しない', () => {
    const c = newCard(); review(c, 5, T);
    expect(c).toEqual(newCard());
  });
  it('gradeFrom: 速い正解ほど高い', () => {
    expect(gradeFrom(true, 1000)).toBe(5); expect(gradeFrom(true, 8000)).toBe(4);
    expect(gradeFrom(true, 20000)).toBe(3); expect(gradeFrom(false, 100)).toBe(1);
  });
  it('isDue / isMature', () => {
    expect(isDue(null, T)).toBe(false);
    expect(isDue({ due: T }, T)).toBe(true);
    expect(isDue({ due: '2026-11-29' }, T)).toBe(false);
    expect(isMature({ interval: 21 })).toBe(true);
  });
});
