import { describe, it, expect } from 'vitest';
import { NATO, normalizeWord } from '../src/data/nato.js';
import { MORSE, MORSE_DECODE, KOCH_ORDER, morseTimeline, timelineMs, similarChars } from '../src/data/morse.js';
import { TERMS, SCENARIOS } from '../src/data/phraseology.js';
import { allDefs, makeQuestion } from '../src/questions.js';

describe('NATO', () => {
  it('36 記号、語・符号が重複しない', () => {
    expect(NATO).toHaveLength(36);
    expect(new Set(NATO.map((n) => n.word)).size).toBe(36);
  });
  it('ICAO の数字の発音', () => {
    const p = Object.fromEntries(NATO.map((n) => [n.sym, n.pron]));
    expect(p[3]).toBe('TREE'); expect(p[5]).toBe('FIFE'); expect(p[9]).toBe('NIN-ER'); expect(p[4]).toBe('FOW-ER');
  });
  it('表記ゆれを吸収', () => expect(normalizeWord('Juliett ')).toBe('juliett'));
});

describe('モールス', () => {
  it('36 文字、符号が一意で逆引きできる', () => {
    expect(Object.keys(MORSE)).toHaveLength(36);
    expect(Object.keys(MORSE_DECODE)).toHaveLength(36);
    expect([...KOCH_ORDER].sort().join('')).toBe(Object.keys(MORSE).sort().join(''));
  });
  it('PARIS は 50 ユニット（標準の WPM 定義）', () => {
    const ms = timelineMs(morseTimeline('PARIS ', 20));
    // 末尾の語間を含まないので 43 ユニット + 語間7 = 50 → 'PARIS' 単体は 43
    expect(Math.round(timelineMs(morseTimeline('PARIS', 20)) / (1200 / 20))).toBe(43);
    expect(ms).toBeGreaterThan(0);
  });
  it('Farnsworth: 全体速度を落とすと総時間が伸び、符号内は変わらない', () => {
    const fast = morseTimeline('SOS', 20, 20);
    const slow = morseTimeline('SOS', 20, 8);
    expect(timelineMs(slow)).toBeGreaterThan(timelineMs(fast));
    expect(slow.filter((x) => x.on).map((x) => x.ms)).toEqual(fast.filter((x) => x.on).map((x) => x.ms));
  });
  it('PARIS 1語の Farnsworth 全体速度が指定値になる（ARRL式）', () => {
    // 全体 s WPM のとき PARIS(+語間) 1語 = 60/s 秒
    const tl = morseTimeline('PARIS PARIS', 20, 10);
    const total = timelineMs(tl) / 1000; // 2語 = 語1 + 語間 + 語2（末尾の語間なし）
    const oneWordWithGap = 60 / 10;
    expect(total).toBeCloseTo(2 * oneWordWithGap - (7 * ((60 * 20 - 37.2 * 10) / (19 * 20 * 10))), 1);
  });
  it('似た符号の誤答候補は自分を含まない', () => {
    const s = similarChars('A', 3);
    expect(s).not.toContain('A'); expect(s.length).toBeGreaterThanOrEqual(3);
  });
});

describe('航空無線データ', () => {
  it('用語 ID が一意で、必要項目が揃っている', () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    for (const t of TERMS) { expect(t.term && t.ja && t.note && t.ex.en && t.ex.ja).toBeTruthy(); }
    expect(TERMS.length).toBeGreaterThanOrEqual(40);
  });
  it('復唱問題: 正解は誤答と異なる', () => {
    for (const s of SCENARIOS) { expect(s.wrong).toHaveLength(2); expect(s.wrong).not.toContain(s.correct); }
  });
});

describe('出題生成', () => {
  it('全カードで問題が作れ、正解が選択肢に含まれ重複しない', () => {
    const defs = allDefs();
    expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
    for (const d of defs) {
      const q = makeQuestion(d);
      expect(q.prompt).toBeTruthy();
      expect(q.explain.lines.length).toBeGreaterThan(0);
      if (q.kind === 'choice') {
        const vals = q.choices.map((c) => c.value);
        expect(new Set(vals).size).toBe(vals.length);
        expect(vals).toContain(q.answer);
        expect(q.choices.length).toBe(4 - (d.dir === 'rb' ? 1 : 0));
      }
      if (q.kind === 'send') expect(MORSE_DECODE[q.answer]).toBe(d.ref);
    }
  });
});
