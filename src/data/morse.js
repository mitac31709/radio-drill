// 国際モールス符号（文字・数字）
export const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....',
  6: '-....', 7: '--...', 8: '---..', 9: '----.',
};

export const MORSE_CHARS = Object.keys(MORSE);
export const MORSE_DECODE = Object.fromEntries(Object.entries(MORSE).map(([c, p]) => [p, c]));

// Koch法に近い導入順（音の違いがはっきりした文字から）
export const KOCH_ORDER = 'KMRSUAPTLOWINJEF0YVG5QZH38B427C1D6X9'.split('');

export const patternToText = (p) => p.replace(/\./g, '・').replace(/-/g, 'ー');

/**
 * 再生タイムライン（純関数）
 * wpm = 文字の速さ（PARIS基準）、farnsworth = 全体の速さ（wpm以下なら文字間・語間を延ばす）
 * 返り値: [{ on: boolean, ms: number }]
 */
export function morseTimeline(text, wpm = 15, farnsworth = wpm) {
  const c = Math.max(5, wpm);
  const s = Math.min(c, Math.max(2, farnsworth));
  const unit = 1200 / c; // ms
  // ARRL式 Farnsworth: ta = (60c - 37.2s) / (19cs) 秒（3ta=文字間, 7ta=語間）
  const ta = s < c ? ((60 * c - 37.2 * s) / (19 * c * s)) * 1000 : unit;
  const out = [];
  const words = text.toUpperCase().trim().split(/\s+/).filter(Boolean);
  words.forEach((w, wi) => {
    if (wi > 0) out.push({ on: false, ms: 7 * ta });
    [...w].filter((ch) => MORSE[ch]).forEach((ch, ci) => {
      if (ci > 0) out.push({ on: false, ms: 3 * ta });
      [...MORSE[ch]].forEach((sym, si) => {
        if (si > 0) out.push({ on: false, ms: unit });
        out.push({ on: true, ms: sym === '.' ? unit : 3 * unit });
      });
    });
  });
  return out;
}

export const timelineMs = (tl) => tl.reduce((a, b) => a + b.ms, 0);

// 似た符号（距離が近いもの）を誤答候補にする
export function similarChars(ch, n = 3) {
  const p = MORSE[ch];
  const dist = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 0; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  return MORSE_CHARS.filter((c) => c !== ch)
    .map((c) => [c, dist(p, MORSE[c])])
    .sort((x, y) => x[1] - y[1])
    .slice(0, n * 2)
    .map((x) => x[0]);
}

export function morseDefs() {
  const defs = [];
  for (const ch of KOCH_ORDER) {
    defs.push({ id: `morse:${ch}:ear`, deck: 'morse', ref: ch, dir: 'ear' });
    defs.push({ id: `morse:${ch}:read`, deck: 'morse', ref: ch, dir: 'read' });
    defs.push({ id: `morse:${ch}:send`, deck: 'morse', ref: ch, dir: 'send' });
  }
  return defs;
}
