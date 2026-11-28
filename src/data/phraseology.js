// 航空無線の標準用語（ICAO Doc 9432 Manual of Radiotelephony / FAA AIM・Pilot/Controller Glossary を参考に、
// 説明は自分の言葉でまとめたもの。実運用では必ず最新の公式資料・国のAIPを確認すること。）
// cat: basic=基本, atc=管制指示, emg=緊急・特殊, num=数字・単位
const T = (id, cat, term, ja, note, en, exja, say) => ({ id, cat, term, ja, note, ex: { en, ja: exja }, say: say || term.toLowerCase() });

export const CATS = { basic: '基本', atc: '管制指示', emg: '緊急・特殊', num: '数字・単位' };

export const TERMS = [
  T('roger', 'basic', 'ROGER', '直前の送信を全部受信した', '「受信した」だけの意味。「はい」でも「従う」でもない。許可や質問への返事には使わない。', 'Traffic at your two o\'clock, five miles. — Roger, looking.', '「2時方向5マイルに他機」「受信、探します」'),
  T('wilco', 'basic', 'WILCO', '了解、その指示に従う', 'will comply の略。受信 + 実行する意思。ROGER を含むので「Roger, wilco」とは言わない。', 'Report passing KAMBA. — Wilco.', '「KAMBA通過時に報告せよ」「従います」'),
  T('affirm', 'basic', 'AFFIRM', 'はい（Yes）', 'ICAO標準の「はい」。米国では AFFIRMATIVE もよく使う。', 'Do you have the field in sight? — Affirm.', '「飛行場は見えるか」「見えています」'),
  T('negative', 'basic', 'NEGATIVE', 'いいえ／許可しない／その通りではない', '「No」「許可できない」「それは違う」を表す。', 'Do you have the traffic in sight? — Negative, looking.', '「その機は見えるか」「見えません、探します」'),
  T('sayagain', 'basic', 'SAY AGAIN', 'もう一度言って', '聞き取れなかった時に使う。REPEAT は軍事で「もう一度射撃」の意味になるので避ける。', 'Say again altimeter setting.', '「高度計規正値をもう一度」'),
  T('standby', 'basic', 'STANDBY', '待て（こちらから呼ぶ）', '相手を待たせる。待たせた側が後で呼び返す。', 'ANA456, request FL360. — ANA456, standby.', '「FL360を要求」「待て」'),
  T('readback', 'basic', 'READ BACK', '受けた内容をそのまま復唱せよ', '指示を正しく受け取ったか確認するため、復唱を求める言葉。', 'Read back runway and altimeter.', '「滑走路と高度計規正値を復唱せよ」'),
  T('correction', 'basic', 'CORRECTION', '間違えた。今から訂正する', '言い間違いに気づいた時に使い、正しい内容を続ける。', 'Descend to 5000 feet, correction, 6000 feet.', '「5000ftへ降下…訂正、6000ft」'),
  T('disregard', 'basic', 'DISREGARD', '直前の送信は無視して', '前の内容を取り消す。', 'Turn left, disregard, continue present heading.', '「左旋回…取り消し、現針路を維持」'),
  T('unable', 'basic', 'UNABLE', 'その指示には従えない', '従えない時にはっきり伝える。できれば代案も添える。', 'Climb to FL380. — Unable, request FL360.', '「FL380へ上昇」「できません、FL360を要求」'),
  T('confirm', 'basic', 'CONFIRM', '〜で合っているか確認したい', '自分が受けた内容が正しいかを相手に確かめる言い方。', 'Confirm cleared to land runway 34 left?', '「34Lへの着陸許可で間違いないか？」'),
  T('verify', 'basic', 'VERIFY', '確かめて知らせて（米国）', 'FAA系で「確認して」の意味。高度などをチェックしてほしい時。', 'Verify you are level at 5000 feet.', '「5000ftで水平飛行しているか確認せよ」'),
  T('request', 'basic', 'REQUEST', '〜を希望する', '許可や変更をお願いする時の最初の言葉。', 'Request direct KAMBA.', '「KAMBAへの直行を要求」'),
  T('goahead', 'basic', 'GO AHEAD', 'どうぞ送信して', '呼ばれた側が「用件をどうぞ」と返す時。', 'JAL123, Tokyo Control. — Go ahead.', '「JAL123、東京コントロール」「どうぞ」'),
  T('acknowledge', 'basic', 'ACKNOWLEDGE', '受信して理解したか知らせよ', '内容を受信して理解したか返事を求める。', 'Acknowledge frequency change.', '「周波数変更を受領したか返答せよ」'),
  T('out', 'basic', 'OUT', 'この交信は終わり。返事は要らない', '交信終了の合図。VHFの航空通信では通常あまり使わない。OVER も ICAO では通常不要。', 'Tokyo Control, JAL123, out.', '「東京コントロール、JAL123、交信終了」'),
  T('wordstwice', 'basic', 'WORDS TWICE', '各語を2回ずつ送って', '通信状態が悪い時に、読みやすくするための要求。', 'Communications difficulty, send words twice.', '「通信状態不良、各語を2回送れ」'),
  T('radiocheck', 'basic', 'RADIO CHECK', '無線の聞こえ具合を教えて', '感明度の確認。1（聞こえない）〜5（非常によく聞こえる）の5段階で答える。', 'Radio check 118.1. — Readability five.', '「118.1で無線チェック」「感度5（よく聞こえる）」'),
  T('contact', 'atc', 'CONTACT', '指定の周波数で〜を呼べ', '次の管制機関に周波数を切り替えて交信を始めよ、という指示。', 'Contact Tokyo Approach on 119.7.', '「東京アプローチ119.7を呼べ」'),
  T('monitor', 'atc', 'MONITOR', 'その周波数を聴取せよ（呼ばなくてよい）', '聞いているだけでよい。コンタクトと違い、こちらから呼び出さない。', 'Monitor Tokyo Control 126.9.', '「126.9を聴取せよ」'),
  T('maintain', 'atc', 'MAINTAIN', '指定の高度・速度などを維持せよ', '高度や速度を保つ指示。', 'Maintain 5000 feet.', '「5000ftを維持せよ」'),
  T('heading', 'atc', 'HEADING', '機首方位（針路）', '磁方位で示す。左右どちらに旋回するかも一緒に言うことが多い。', 'Turn left heading 270.', '「左旋回、機首方位270」'),
  T('direct', 'atc', 'PROCEED DIRECT', '指定の地点へ直行せよ', '経路上の点へ最短で向かう指示。', 'Proceed direct KAMBA.', '「KAMBAへ直行せよ」'),
  T('expedite', 'atc', 'EXPEDITE', '急いで実施せよ', '上昇・降下などを通常より速やかに行う指示。', 'Expedite descent to 5000 feet.', '「5000ftへ急いで降下」'),
  T('cleared', 'atc', 'CLEARED', '〜を許可する', '示した条件の範囲でのみ有効な許可。', 'ANA456, cleared to Osaka via flight planned route.', '「ANA456、フライトプラン経路で大阪へ許可」'),
  T('squawk', 'atc', 'SQUAWK', 'トランスポンダーをそのコードにセットせよ', '4桁の数字（各桁0〜7）を設定する。', 'Squawk 4521.', '「スコーク4521」'),
  T('ident', 'atc', 'SQUAWK IDENT', 'IDENTボタンを押せ', 'レーダー上で自機を識別させるために押す。', 'Squawk ident.', '「IDENTを押せ」'),
  T('holdshort', 'atc', 'HOLD SHORT', '指定位置の手前で止まって待て', '滑走路手前などで停止。必ず復唱する重要な指示。', 'Hold short runway 34 left.', '「滑走路34Lの手前で待て」'),
  T('lineup', 'atc', 'LINE UP AND WAIT', '滑走路に入って離陸位置で待機せよ', '離陸許可ではない。米国では POSITION AND HOLD。', 'Runway 34L, line up and wait.', '「34L、滑走路に入って待機」'),
  T('takeoff', 'atc', 'CLEARED FOR TAKEOFF', '離陸してよい', '滑走路と風を添えて出されるのが普通。許可が出るまで離陸しない。', 'Runway 34L, wind 340 at 8, cleared for takeoff.', '「34L、風340度8kt、離陸を許可」'),
  T('land', 'atc', 'CLEARED TO LAND', '着陸してよい', '着陸許可。滑走路を明示する。', 'Runway 28, cleared to land.', '「滑走路28、着陸を許可」'),
  T('goaround', 'atc', 'GO AROUND', '着陸をやり直せ（復行）', '着陸を中止して上昇し、もう一度回る。', 'Go around, aircraft on the runway.', '「滑走路に航空機あり、復行せよ」'),
  T('vacate', 'atc', 'VACATE', '滑走路から出よ', '着陸後に滑走路を空ける指示。', 'Vacate runway left.', '「滑走路から左へ離脱せよ」'),
  T('taxihp', 'atc', 'TAXI TO HOLDING POINT', '待機位置まで地上走行せよ', '滑走路手前の待機点まで、指示された誘導路で進む。', 'Taxi to holding point runway 16R via Alfa, Bravo.', '「16R待機点へ、Alfa・Bravo経由で地上走行」'),
  T('touchgo', 'atc', 'TOUCH AND GO', '接地してそのまま離陸する', '場周経路での練習。止まらずに再び離陸する。', 'Request touch and go.', '「タッチアンドゴーを要求」'),
  T('fullstop', 'atc', 'FULL STOP', '完全に止まる着陸', 'タッチアンドゴーではなく、停止まで行う着陸。', 'Request full stop landing.', '「完全停止の着陸を要求」'),
  T('insight', 'atc', 'TRAFFIC IN SIGHT', '指摘された他機が見えている', '他機を目視できたことを管制官に知らせる。', 'Traffic in sight.', '「その機、見えています」'),
  T('negcontact', 'atc', 'NEGATIVE CONTACT', '指摘された他機は見えていない', 'まだ見つけられない時に返す。', 'Negative contact, looking.', '「見えません、探しています」'),
  T('mayday', 'emg', 'MAYDAY', '遭難（重大かつ差し迫った危険）', '3回繰り返して宣言する。仏語 m\'aider（助けて）が由来。', 'MAYDAY MAYDAY MAYDAY, JAL123, engine fire.', '「メーデー×3、JAL123、エンジン火災」'),
  T('panpan', 'emg', 'PAN-PAN', '緊急（安全に関わるが差し迫ってはいない）', '3回繰り返す。遭難より一段軽い状況。仏語 panne（故障）が由来。', 'PAN-PAN PAN-PAN PAN-PAN, passenger needs medical assistance.', '「パンパン×3、乗客に医療対応が必要」', 'pan pan'),
  T('minfuel', 'emg', 'MINIMUM FUEL', '燃料に余裕がなく、遅延は受けられない', '緊急宣言ではないが、これ以上の遅れは危険という知らせ。', 'ANA456, minimum fuel.', '「ANA456、ミニマムフューエル」'),
  T('maydayfuel', 'emg', 'MAYDAY FUEL', '燃料が危機的（燃料の遭難）', '最小燃料を超え、燃料が緊急事態になった時の宣言。', 'MAYDAY MAYDAY MAYDAY FUEL, ANA456.', '「メーデー×3 フューエル」'),
  T('sq7700', 'emg', 'SQUAWK 7700', '一般的な緊急', 'トランスポンダーのコード。機内の緊急事態を示す。', 'Squawking 7700.', '「7700を設定中」'),
  T('sq7600', 'emg', 'SQUAWK 7600', '無線機の故障（通信不能）', 'ラジオが使えない時のコード。', 'Squawking 7600.', '「7600を設定中」'),
  T('sq7500', 'emg', 'SQUAWK 7500', 'ハイジャック（不法妨害）', '機内への不法な介入を知らせるコード。', 'Squawking 7500.', '「7500を設定中」'),
  T('decimal', 'num', 'DECIMAL', '小数点（周波数の読み）', '周波数や気圧の小数点。118.1 は「one one eight decimal one」と読む。', 'Contact Tokyo Control one two six decimal nine.', '「126.9で東京コントロールを呼べ」'),
  T('hundred', 'num', 'HUNDRED / THOUSAND', '高度・雲高の読み方', '3500 は「three thousand five hundred」。数字は一桁ずつ読むが、千と百はこの形。', 'Descend to two thousand five hundred feet.', '「2500ftまで降下」'),
  T('flightlevel', 'num', 'FLIGHT LEVEL', '標準気圧面での高度（100ft単位）', 'FL280 は約28,000ft。基準面は1013.25hPaに固定されている。', 'Climb to flight level two eight zero.', '「FL280へ上昇」'),
  T('qnh', 'num', 'QNH', '海面気圧に合わせた高度計規正値', 'これに合わせると標高が実際の海抜に近い値で表示される。hPaで言う（米国は inHg）。', 'QNH one zero one three.', '「QNH 1013」', 'Q N H'),
];

// 復唱（リードバック）問題
const S = (id, atc, atcJa, correct, wrong, note) => ({ id, atc, atcJa, correct, wrong, note });
export const SCENARIOS = [
  S('hs34', 'Japan Air 123, hold short runway 34 left.', '「JAL123、34L手前で待て」',
    'Hold short runway 34 left, Japan Air 123.', ['Roger, Japan Air 123.', 'Holding short runway 16 left, Japan Air 123.'],
    'HOLD SHORT は必ず復唱。ROGER だけでは足りない。滑走路番号も合わせる。'),
  S('sq', 'Cessna 5AB, squawk 4521.', '「5AB、スコーク4521」',
    'Squawk 4521, Cessna 5AB.', ['Squawk 4512, Cessna 5AB.', 'Squawk 4251, Cessna 5AB.'],
    'コードの数字の並びを一桁ずつ正確に。'),
  S('fl', 'Japan Air 123, climb and maintain flight level 280.', '「JAL123、FL280へ上昇し維持せよ」',
    'Climb and maintain flight level 280, Japan Air 123.', ['Descend and maintain flight level 280, Japan Air 123.', 'Climb and maintain flight level 208, Japan Air 123.'],
    '上昇/降下と高度を取り違えない。'),
  S('qnh', 'All Nippon 456, descend to 5000 feet, QNH 1013.', '「ANA456、5000ftへ降下、QNH1013」',
    'Descend to 5000 feet, QNH 1013, All Nippon 456.', ['Descend to 5000 feet, QNH 1031, All Nippon 456.', 'Descend to 15000 feet, QNH 1013, All Nippon 456.'],
    '高度と高度計規正値は復唱の対象。'),
  S('hdg', 'Cessna 3AB, turn left heading 270.', '「3AB、左旋回、方位270」',
    'Left heading 270, Cessna 3AB.', ['Right heading 270, Cessna 3AB.', 'Left heading 072, Cessna 3AB.'],
    '旋回方向と方位の両方を確認。'),
  S('freq', 'All Nippon 456, contact Tokyo Control on 126.9.', '「ANA456、東京コントロール126.9を呼べ」',
    'Tokyo Control on 126.9, All Nippon 456.', ['Tokyo Control on 129.6, All Nippon 456.', 'Tokyo Approach on 126.9, All Nippon 456.'],
    '周波数と相手局名を復唱。'),
  S('taxi', 'All Nippon 789, taxi to holding point runway 16R via Alfa, Bravo.', '「ANA789、16R待機点へAlfa・Bravo経由」',
    'Taxi to holding point runway 16R via Alfa, Bravo, All Nippon 789.', ['Taxi to holding point runway 16L via Alfa, Bravo, All Nippon 789.', 'Taxi to holding point runway 16R via Bravo, Alfa, All Nippon 789.'],
    '誘導路は順番も大切。'),
  S('lu', 'Japan Air 123, runway 34 left, line up and wait.', '「JAL123、34L、滑走路に入って待機」',
    'Line up and wait runway 34 left, Japan Air 123.', ['Cleared for takeoff runway 34 left, Japan Air 123.', 'Line up and wait runway 16 right, Japan Air 123.'],
    'LINE UP AND WAIT は離陸許可ではない。取り違えると重大事故につながる。'),
  S('ld', 'Japan Air 123, wind 280 at 10 knots, runway 28, cleared to land.', '「JAL123、風280度10kt、滑走路28、着陸許可」',
    'Cleared to land runway 28, Japan Air 123.', ['Cleared for takeoff runway 28, Japan Air 123.', 'Cleared to land runway 82, Japan Air 123.'],
    '着陸許可は滑走路番号つきで復唱。'),
  S('spd', 'All Nippon 456, reduce speed to 210 knots.', '「ANA456、速度を210ktに減らせ」',
    'Reduce speed to 210 knots, All Nippon 456.', ['Increase speed to 210 knots, All Nippon 456.', 'Reduce speed to 120 knots, All Nippon 456.'],
    '増速/減速と数値を確認。'),
];

export function phraseDefs() {
  // 用語5つごとに復唱問題を1つ混ぜて導入する
  const defs = [];
  let si = 0;
  TERMS.forEach((t, i) => {
    defs.push({ id: `phr:${t.id}:t2m`, deck: 'phr', ref: t.id, dir: 't2m' });
    defs.push({ id: `phr:${t.id}:m2t`, deck: 'phr', ref: t.id, dir: 'm2t' });
    if ((i + 1) % 5 === 0 && si < SCENARIOS.length) {
      defs.push({ id: `phr:s-${SCENARIOS[si].id}:rb`, deck: 'phr', ref: SCENARIOS[si].id, dir: 'rb' });
      si++;
    }
  });
  for (; si < SCENARIOS.length; si++) defs.push({ id: `phr:s-${SCENARIOS[si].id}:rb`, deck: 'phr', ref: SCENARIOS[si].id, dir: 'rb' });
  return defs;
}
