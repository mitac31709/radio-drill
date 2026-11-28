import { NATO, NATO_BY_SYM, natoDefs } from './data/nato.js';
import { MORSE, MORSE_CHARS, similarChars, patternToText, morseDefs } from './data/morse.js';
import { TERMS, SCENARIOS, phraseDefs, CATS } from './data/phraseology.js';

export const allDefs = () => [...natoDefs(), ...morseDefs(), ...phraseDefs()];

const pickN = (arr, n, rng) => {
  const a = [...arr];
  const out = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(rng() * a.length), 1)[0]);
  return out;
};
const shuffle = (a, rng) => pickN(a, a.length, rng);
const TERM = Object.fromEntries(TERMS.map((t) => [t.id, t]));
const SCEN = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

/**
 * 出題オブジェクトを作る
 * kind: choice（選択肢）| pad（A-Z0-9パッド）| send（符号入力）
 */
export function makeQuestion(def, rng = Math.random) {
  const base = { cardId: def.id, deck: def.deck };

  if (def.deck === 'nato') {
    const n = NATO_BY_SYM[def.ref];
    const explain = { lines: [`${n.sym} = ${n.word}`, `発音: ${n.pron}`], speak: n.say };
    if (def.dir === 'l2w') {
      const same = NATO.filter((x) => x.kind === n.kind && x.sym !== n.sym);
      const opts = shuffle([n, ...pickN(same, 3, rng)], rng);
      return { ...base, kind: 'choice', label: 'NATO ｜ 文字 → 単語', prompt: n.sym, big: true,
        choices: opts.map((o) => ({ value: o.sym, label: o.word })), answer: n.sym, answerLabel: n.word, explain };
    }
    return { ...base, kind: 'pad', label: 'NATO ｜ 単語 → 文字', prompt: n.word, sub: `（${n.pron}）`, big: true,
      answer: n.sym, answerLabel: n.sym, speakPrompt: n.say, explain };
  }

  if (def.deck === 'morse') {
    const ch = def.ref;
    const pat = MORSE[ch];
    const explain = { lines: [`${ch} = ${patternToText(pat)}`, `${ch} は NATO で ${NATO_BY_SYM[ch].word}`], morse: ch };
    if (def.dir === 'ear')
      return { ...base, kind: 'pad', label: 'モールス ｜ 耳で聞き取り', prompt: '🔊 音を聞いて文字を選ぼう', play: ch, answer: ch, answerLabel: ch, explain };
    if (def.dir === 'read')
      return { ...base, kind: 'pad', label: 'モールス ｜ 符号 → 文字', prompt: patternToText(pat), big: true, mono: true, answer: ch, answerLabel: ch, explain };
    return { ...base, kind: 'send', label: 'モールス ｜ 符号を打つ', prompt: ch, sub: `（${NATO_BY_SYM[ch].word}）`, big: true,
      answer: pat, answerLabel: patternToText(pat), explain };
  }

  // phraseology
  if (def.dir === 'rb') {
    const s = SCEN[def.ref];
    const opts = shuffle([s.correct, ...s.wrong], rng).map((o) => ({ value: o, label: o }));
    return { ...base, kind: 'choice', label: '航空無線 ｜ 正しい復唱は？', prompt: `ATC: “${s.atc}”`, sub: s.atcJa, stack: true,
      choices: opts, answer: s.correct, answerLabel: s.correct, explain: { lines: [s.note], speak: s.correct } };
  }
  const t = TERM[def.ref];
  const explain = { lines: [`${t.term}：${t.ja}`, t.note, `例: ${t.ex.en}`, `　 ${t.ex.ja}`], speak: t.ex.en, tag: CATS[t.cat] };
  const sameCat = TERMS.filter((x) => x.id !== t.id && x.cat === t.cat);
  const others = TERMS.filter((x) => x.id !== t.id && x.cat !== t.cat);
  const distract = [...pickN(sameCat, 2, rng), ...pickN(others, 1, rng)];
  const opts = shuffle([t, ...distract], rng);
  if (def.dir === 't2m')
    return { ...base, kind: 'choice', label: `航空無線 ｜ ${CATS[t.cat]} ｜ 用語 → 意味`, prompt: t.term, big: true, speakPrompt: t.say, stack: true,
      choices: opts.map((o) => ({ value: o.id, label: o.ja })), answer: t.id, answerLabel: t.ja, explain };
  return { ...base, kind: 'choice', label: `航空無線 ｜ ${CATS[t.cat]} ｜ 意味 → 用語`, prompt: t.ja, stack: true,
    choices: opts.map((o) => ({ value: o.id, label: o.term })), answer: t.id, answerLabel: t.term, explain };
}

export { MORSE_CHARS, similarChars };
