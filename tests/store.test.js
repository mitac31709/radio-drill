import { describe, it, expect } from 'vitest';
import { createStore, validateImport } from '../src/store.js';

const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

describe('store', () => {
  it('記録・永続化・書き出し/読み込み', () => {
    const st = mem();
    const a = createStore(st);
    a.record('nato:A:l2w', 5, true);
    a.record('nato:B:l2w', 1, false);
    a.endSession();
    expect(a.todayLog()).toMatchObject({ done: 2, correct: 1, newCards: 2, sessions: 1 });
    expect(a.streak()).toBe(1);
    const b = createStore(st); // 再読込
    expect(Object.keys(b.state.cards)).toHaveLength(2);
    const json = a.exportJson();
    const c = createStore(mem());
    c.importJson(json);
    expect(c.state.cards['nato:A:l2w'].interval).toBe(1);
    expect(c.state.log).toEqual(a.state.log);
  });
  it('壊れたデータ・他アプリのJSONは拒否', () => {
    expect(() => validateImport({ app: 'other', cards: {} })).toThrow();
    expect(() => validateImport(null)).toThrow();
    const v = validateImport({ app: 'radio-drill', cards: { x: { ef: 'bad' }, y: { ef: 2.5, interval: 1, reps: 1, due: '2026-01-01' } } });
    expect(Object.keys(v.cards)).toEqual(['y']);
  });
  it('設定は範囲に丸められる', () => {
    const s = createStore(mem());
    s.setSettings({ wpm: 999, farnsworth: 100, size: 0, decks: [] });
    expect(s.settings().wpm).toBe(40);
    expect(s.settings().farnsworth).toBeLessThanOrEqual(40);
    expect(s.settings().size).toBe(3);
    expect(s.settings().decks.length).toBe(3);
  });
});
