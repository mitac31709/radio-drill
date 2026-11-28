// ICAO スペリングアルファベット（Annex 10 / Doc 9432）
// pron: ICAO の発音表記（大文字の音節が強勢）。say: 音声合成用の読み。
const L = (sym, word, pron, say = word) => ({ sym, word, pron, say, kind: 'letter' });
const D = (sym, word, pron, say) => ({ sym, word, pron, say, kind: 'digit' });

export const NATO = [
  L('A', 'Alfa', 'AL-FAH'), L('B', 'Bravo', 'BRAH-VOH'), L('C', 'Charlie', 'CHAR-LEE'),
  L('D', 'Delta', 'DELL-TAH'), L('E', 'Echo', 'ECK-OH'), L('F', 'Foxtrot', 'FOKS-TROT'),
  L('G', 'Golf', 'GOLF'), L('H', 'Hotel', 'HOH-TELL'), L('I', 'India', 'IN-DEE-AH'),
  L('J', 'Juliett', 'JEW-LEE-ETT', 'Juliet'), L('K', 'Kilo', 'KEY-LOH'), L('L', 'Lima', 'LEE-MAH'),
  L('M', 'Mike', 'MIKE'), L('N', 'November', 'NO-VEM-BER'), L('O', 'Oscar', 'OSS-CAH'),
  L('P', 'Papa', 'PAH-PAH'), L('Q', 'Quebec', 'KEH-BECK'), L('R', 'Romeo', 'ROW-ME-OH'),
  L('S', 'Sierra', 'SEE-AIR-RAH'), L('T', 'Tango', 'TANG-GO'), L('U', 'Uniform', 'YOU-NEE-FORM'),
  L('V', 'Victor', 'VIK-TAH'), L('W', 'Whiskey', 'WISS-KEY'), L('X', 'X-ray', 'ECKS-RAY', 'x ray'),
  L('Y', 'Yankee', 'YANG-KEY'), L('Z', 'Zulu', 'ZOO-LOO'),
  D('0', 'Zero', 'ZE-RO', 'zero'), D('1', 'One', 'WUN', 'wun'), D('2', 'Two', 'TOO', 'too'),
  D('3', 'Three', 'TREE', 'tree'), D('4', 'Four', 'FOW-ER', 'fower'), D('5', 'Five', 'FIFE', 'fife'),
  D('6', 'Six', 'SIX', 'six'), D('7', 'Seven', 'SEV-EN', 'seven'), D('8', 'Eight', 'AIT', 'ait'),
  D('9', 'Nine', 'NIN-ER', 'niner'),
];

export const NATO_BY_SYM = Object.fromEntries(NATO.map((n) => [n.sym, n]));

// 正解判定: "alpha"/"alfa", "juliet"/"juliett" など表記ゆれを吸収
export function normalizeWord(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function natoDefs() {
  const defs = [];
  for (const n of NATO) {
    defs.push({ id: `nato:${n.sym}:l2w`, deck: 'nato', ref: n.sym, dir: 'l2w' });
    defs.push({ id: `nato:${n.sym}:w2l`, deck: 'nato', ref: n.sym, dir: 'w2l' });
  }
  return defs;
}
