import './style.css';
import { h, clear } from './ui.js';
import { createStore } from './store.js';
import { dayKey, addDays, gradeFrom } from './srs.js';
import { buildSession, DECKS } from './session.js';
import { allDefs, makeQuestion } from './questions.js';
import { MORSE, MORSE_CHARS, MORSE_DECODE, patternToText } from './data/morse.js';
import { NATO } from './data/nato.js';
import { TERMS, CATS } from './data/phraseology.js';
import { playMorse, stopMorse, toneOn } from './audio.js';
import { speak, ttsAvailable } from './tts.js';
import { createSync } from './sync.js';

const store = createStore(window.localStorage);
const sync = createSync({ store, storage: window.localStorage });
const DEFS = allDefs();
let inSession = false;
let screen = 'other'; // 'home' のときだけ同期後に描画し直す
const app = document.getElementById('app');
let cleanup = () => {};

function applyTheme() { document.documentElement.dataset.theme = store.settings().theme; }
applyTheme();

const morseOpts = () => { const s = store.settings(); return { wpm: s.wpm, farnsworth: s.farnsworth, freq: s.freq }; };

/* ---------- 共通レイアウト ---------- */
function shell(active, title, ...content) {
  screen = 'other';
  cleanup(); cleanup = () => {}; stopMorse();
  const tab = (id, icon, label) => h('a', { href: `#${id}`, class: active === id ? 'on' : '' }, h('b', {}, icon), label);
  clear(app).append(
    h('header', { class: 'top' }, h('h1', {}, title), h('small', {}, new Date().toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' }))),
    ...content,
    h('nav', { class: 'tabs' }, tab('home', '🏠', 'ホーム'), tab('ref', '📖', '一覧'), tab('settings', '⚙️', '設定')),
  );
  window.scrollTo(0, 0);
}

/* ---------- ホーム ---------- */
function viewHome() {
  const s = store.settings();
  const tl = store.todayLog();
  const t = dayKey();
  const hist = Array.from({ length: 14 }, (_, i) => store.state.log[addDays(t, i - 13)]?.done || 0);
  const maxH = Math.max(10, ...hist);
  const deckCard = (k) => {
    const st = store.deckStats(DEFS, k);
    return h('div', { class: 'card' },
      h('div', { class: 'deck' },
        h('div', {}, h('b', {}, `${DECKS[k].icon} ${DECKS[k].long}`), h('div', { class: 'small mute' }, `復習待ち ${st.due} ・ 未学習 ${st.fresh} ・ 学習中 ${st.learning} ・ 習得 ${st.mature}`)),
        h('button', { onClick: () => startSession([k]) }, 'これだけ')),
      h('div', { class: 'bar', style: { marginTop: '8px' } },
        h('i', { class: 'm', style: { width: `${(st.mature / st.total) * 100}%` } }),
        h('i', { class: 'l', style: { width: `${(st.learning / st.total) * 100}%` } })));
  };
  shell('home', 'Radio Drill',
    h('div', { class: 'card' },
      h('div', { class: 'stats' },
        h('div', {}, h('b', {}, `${tl.done}`), h('span', { class: 'small mute' }, '今日の回答数')),
        h('div', {}, h('b', {}, tl.done ? `${Math.round((tl.correct / tl.done) * 100)}%` : '-'), h('span', { class: 'small mute' }, '正答率')),
        h('div', {}, h('b', {}, `🔥${store.streak()}`), h('span', { class: 'small mute' }, '連続日数'))),
      h('button', { class: 'primary big', style: { marginTop: '12px' }, onClick: () => startSession() }, tl.sessions ? `もう1セット（${s.size}問）` : `今日の${s.size}問を始める`),
      h('div', { class: 'small mute', style: { marginTop: '6px' } }, '復習が来てるカード → 新しいカード の順で、3つのデッキを混ぜて出すよ。約5分。')),
    h('h2', {}, 'デッキ'),
    ...Object.keys(DECKS).map(deckCard),
    h('h2', {}, '直近14日の回答数'),
    h('div', { class: 'card' }, h('div', { class: 'hist' }, ...hist.map((n) => h('span', { class: n ? '' : 'z', style: { height: `${Math.max(4, (n / maxH) * 100)}%` }, title: `${n}` })))),
  );
  screen = 'home';
}

/* ---------- セッション ---------- */
function startSession(decks) {
  const s = store.settings();
  const ids = buildSession({ defs: DEFS, cards: store.state.cards, today: dayKey(), size: s.size, newPerDay: s.newPerDay, newToday: store.todayLog().newCards, decks: decks || s.decks });
  if (!ids.length) { alert('出せるカードがなかったよ（設定でデッキを確認してね）'); return; }
  inSession = true;
  const queue = ids.map((def) => ({ def, retry: false }));
  const total = ids.length;
  const res = { correct: 0, wrong: [], byDeck: {} };
  let idx = 0;

  const next = () => {
    if (idx >= queue.length) return finish();
    const item = queue[idx];
    ask(item, idx, total, queue.length, (correct) => {
      if (!item.retry) {
        res.byDeck[item.def.deck] ||= [0, 0];
        res.byDeck[item.def.deck][1]++;
        if (correct) { res.correct++; res.byDeck[item.def.deck][0]++; }
        else { res.wrong.push(item.def); queue.push({ def: item.def, retry: true }); }
      }
      idx++; next();
    });
  };
  const finish = () => {
    store.endSession();
    inSession = false;
    sync.schedule();
    const pct = Math.round((res.correct / total) * 100);
    shell('home', 'おつかれ！',
      h('div', { class: 'card q' },
        h('div', { class: 'p big' }, `${res.correct} / ${total}`),
        h('div', { class: 'sub' }, `正答率 ${pct}% ・ 連続 🔥${store.streak()}日`),
        ...Object.entries(res.byDeck).map(([k, [c, n]]) => h('div', { class: 'small' }, `${DECKS[k].icon} ${DECKS[k].name}: ${c}/${n}`))),
      res.wrong.length ? h('div', { class: 'card' }, h('b', {}, '間違えたところ'), ...res.wrong.map((d) => { const q = makeQuestion(d); return h('div', { class: 'small', style: { marginTop: '4px' } }, `・${q.play ? '🔊 聞き取り（' + q.play + '）' : q.prompt.replace(/^ATC: /, '')} → ${q.answerLabel}`); })) : h('div', { class: 'card' }, '全問正解！すごい 🎉'),
      h('div', { class: 'row' }, h('button', { class: 'primary grow', onClick: () => startSession(decks) }, 'もう1セット'), h('button', { class: 'grow', onClick: () => (location.hash = '#home', viewHome()) }, 'ホームへ')));
  };
  next();
}

function ask(item, idx, total, qlen, done) {
  const q = makeQuestion(item.def);
  const s = store.settings();
  const t0 = Date.now();
  const ac = new AbortController();
  let answered = false;
  const fbBox = h('div', {});
  const body = h('div', {});

  const finishAnswer = (correct, given) => {
    if (answered) return; answered = true;
    if (!item.retry) store.record(q.cardId, gradeFrom(correct, Date.now() - t0), correct);
    stopMorse();
    const fb = h('div', { class: `fb ${correct ? 'ok' : 'ng'}` },
      h('h3', {}, correct ? '⭕ 正解！' : `❌ 正解は「${q.answerLabel}」`),
      q.explain.tag && h('span', { class: 'tag' }, q.explain.tag),
      ...q.explain.lines.map((l) => h('p', {}, l)),
      item.retry && h('p', { class: 'small mute' }, '（復習用の出し直し。記録には影響しないよ）'),
      h('div', { class: 'actions' },
        q.explain.speak && ttsAvailable() && h('button', { onClick: () => speak(q.explain.speak), 'aria-label': '読み上げ' }, '🔊'),
        q.explain.morse && h('button', { onClick: () => playMorse(q.explain.morse, morseOpts()), 'aria-label': '符号を再生' }, '📡'),
        h('button', { class: 'primary', id: 'next', onClick: () => { ac.abort(); done(correct); } }, idx + 1 >= qlen ? '結果を見る' : '次へ →')));
    fbBox.append(fb);
    if (s.tts && q.explain.speak && q.deck !== 'morse') speak(q.explain.speak);
    fb.querySelector('#next').focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return given;
  };

  // 本体
  const promptEl = h('div', { class: 'card q' },
    h('div', { class: `p ${q.big ? 'big' : ''} ${q.mono ? 'mono' : ''}` }, q.prompt),
    q.sub && h('div', { class: 'sub' }, q.sub),
    q.play && h('div', { style: { marginTop: '8px' } }, h('button', { onClick: () => playMorse(q.play, morseOpts()) }, '🔁 もう一度聞く')),
    q.speakPrompt && ttsAvailable() && h('div', { style: { marginTop: '8px' } }, h('button', { onClick: () => speak(q.speakPrompt) }, '🔊 聞く')));
  body.append(promptEl);

  if (q.kind === 'choice') {
    const btns = q.choices.map((c, i) => h('button', { onClick: () => pick(c.value, btns[i]) }, `${i + 1}. ${c.label}`));
    const pick = (v, btn) => {
      if (answered) return;
      const ok = v === q.answer;
      btn.classList.add(ok ? 'ok' : 'ng');
      if (!ok) btns[q.choices.findIndex((c) => c.value === q.answer)].classList.add('ok');
      btns.forEach((b) => (b.disabled = true));
      finishAnswer(ok, v);
    };
    body.append(h('div', { class: `choices ${q.stack ? 'stack' : ''}` }, ...btns));
    document.addEventListener('keydown', (e) => { const i = +e.key - 1; if (!answered && btns[i]) pick(q.choices[i].value, btns[i]); }, { signal: ac.signal });
  }

  if (q.kind === 'pad') {
    const chars = [...MORSE_CHARS.filter((c) => /[A-Z]/.test(c)), ...'0123456789'];
    const btns = Object.fromEntries(chars.map((c) => [c, h('button', { onClick: () => pick(c) }, c)]));
    const pick = (c) => {
      if (answered) return;
      const ok = c === q.answer;
      btns[c].classList.add(ok ? 'ok' : 'ng');
      btns[q.answer].classList.add('ok');
      Object.values(btns).forEach((b) => (b.disabled = true));
      finishAnswer(ok, c);
    };
    body.append(h('div', { class: 'pad' }, ...chars.map((c) => btns[c])));
    document.addEventListener('keydown', (e) => { const c = e.key.toUpperCase(); if (!answered && btns[c] && !e.ctrlKey && !e.metaKey) pick(c); }, { signal: ac.signal });
    if (q.play) setTimeout(() => playMorse(q.play, morseOpts()), 250);
  }

  if (q.kind === 'send') {
    let input = '';
    let idleTimer = null;
    const view = h('div', { class: 'pat card' }, '');
    const unit = 1200 / Math.min(s.wpm, 15);
    const render = () => { view.textContent = input ? patternToText(input) : '　'; };
    const judge = () => {
      if (answered || !input) return;
      clearTimeout(idleTimer);
      const ok = input === q.answer;
      view.classList.add('pat');
      view.style.color = ok ? 'var(--ok)' : 'var(--ng)';
      finishAnswer(ok, input);
    };
    const add = (sym) => {
      if (answered) return;
      input += sym; render();
      clearTimeout(idleTimer);
      if (s.autoJudge) idleTimer = setTimeout(judge, unit * 7);
    };
    const back = () => { if (!answered) { input = input.slice(0, -1); render(); } };
    const tap = h('button', { class: 'tapkey' }, '👆 モールスキー（短く＝・ 長押し＝ー）');
    let stopTone = null, downAt = 0;
    const down = (e) => { e.preventDefault(); if (answered || stopTone) return; downAt = Date.now(); stopTone = toneOn(s.freq); tap.classList.add('down'); };
    const up = (e) => {
      e.preventDefault();
      if (!stopTone) return;
      stopTone(); stopTone = null; tap.classList.remove('down');
      add(Date.now() - downAt < unit * 2 ? '.' : '-');
    };
    tap.addEventListener('pointerdown', down);
    tap.addEventListener('pointerup', up);
    tap.addEventListener('pointercancel', up);
    tap.addEventListener('contextmenu', (e) => e.preventDefault());
    body.append(view,
      h('div', { class: 'keys' },
        h('button', { onClick: () => add('.') }, '・'), h('button', { onClick: () => add('-') }, 'ー'),
        h('button', { onClick: back }, '⌫'), h('button', { class: 'primary', onClick: judge }, '判定')),
      tap);
    render();
    document.addEventListener('keydown', (e) => {
      if (answered) return;
      if (e.key === '.' ) add('.'); else if (e.key === '-') add('-');
      else if (e.key === 'Backspace') back(); else if (e.key === 'Enter') judge();
    }, { signal: ac.signal });
  }

  // Enter/Space で次へ（回答後）
  document.addEventListener('keydown', (e) => { if (answered && (e.key === 'Enter' || e.key === ' ') && document.activeElement?.id !== 'next') { e.preventDefault(); document.getElementById('next')?.click(); } }, { signal: ac.signal });

  shell('home', 'ドリル',
    h('div', { class: 'qhead' }, h('span', {}, q.label), h('span', {}, `${Math.min(idx + 1, qlen)} / ${qlen}${item.retry ? '（復習）' : ''}`), h('button', { class: 'ghost small', style: { minHeight: '28px', padding: '2px 8px' }, onClick: () => { if (confirm('中断してホームに戻る？（ここまでの記録は残るよ）')) { ac.abort(); inSession = false; sync.schedule(); viewHome(); } } }, '✕')),
    h('div', { class: 'prog' }, h('i', { style: { width: `${(idx / qlen) * 100}%` } })),
    body, fbBox);
  cleanup = () => ac.abort();
}

/* ---------- 一覧（リファレンス） ---------- */
let refTab = 'nato';
function viewRef() {
  const seg = h('div', { class: 'seg' }, ...Object.entries(DECKS).map(([k, d]) => h('button', { class: refTab === k ? 'on' : '', onClick: () => { refTab = k; viewRef(); } }, `${d.icon} ${d.name}`)));
  const list = h('div', { class: 'card' });
  if (refTab === 'nato') {
    list.append(h('div', { class: 'small mute' }, 'タップで読み上げ。大文字が強く読むところ。'),
      ...NATO.map((n) => h('div', { class: 'refrow', onClick: () => speak(n.say) }, h('span', { class: 'k' }, n.sym), h('b', { class: 'grow' }, n.word), h('span', { class: 'mono mute' }, n.pron))));
  } else if (refTab === 'morse') {
    const input = h('input', { type: 'text', placeholder: 'CQ DE JA1ABC など', value: 'CQ' });
    list.append(h('div', { class: 'row' }, input, h('button', { class: 'primary', style: { whiteSpace: 'nowrap' }, onClick: () => playMorse(input.value, morseOpts()) }, '▶ 再生')),
      h('div', { class: 'small mute', style: { margin: '4px 0 8px' } }, `速度は設定で変更（今: 文字${store.settings().wpm}WPM / 全体${store.settings().farnsworth}WPM）。下の文字をタップすると鳴るよ。`),
      ...MORSE_CHARS.map((c) => h('div', { class: 'refrow', onClick: () => playMorse(c, morseOpts()) }, h('span', { class: 'k' }, c), h('span', { class: 'mono grow', style: { fontSize: '18px' } }, patternToText(MORSE[c])), h('span', { class: 'mute small' }, NATO.find((n) => n.sym === c).word))));
  } else {
    for (const [ck, cn] of Object.entries(CATS)) {
      list.append(h('h2', { style: { margin: '10px 0 2px' } }, cn),
        ...TERMS.filter((t) => t.cat === ck).map((t) => h('details', { class: 'term' },
          h('summary', {}, h('b', {}, t.term), h('span', { class: 'mute' }, t.ja)),
          h('p', { class: 'small' }, t.note),
          h('p', { class: 'small' }, h('b', {}, t.ex.en), h('br'), t.ex.ja),
          ttsAvailable() && h('button', { class: 'small', onClick: () => speak(t.ex.en) }, '🔊 例文を聞く'))));
    }
    list.append(h('p', { class: 'small mute' }, '出典・注意は設定 → クレジットを見てね。'));
  }
  shell('ref', '一覧', seg, list);
}

/* ---------- 設定 ---------- */
function viewSettings() {
  const s = store.settings();
  const num = (key, lo, hi, step = 1) => h('input', { type: 'number', min: lo, max: hi, step, value: s[key], onChange: (e) => { store.setSettings({ [key]: +e.target.value }); viewSettings(); } });
  const chk = (key) => h('input', { type: 'checkbox', checked: !!s[key], onChange: (e) => store.setSettings({ [key]: e.target.checked }) });
  const deckChk = (k) => h('input', { type: 'checkbox', checked: s.decks.includes(k), onChange: (e) => { const set = new Set(store.settings().decks); e.target.checked ? set.add(k) : set.delete(k); store.setSettings({ decks: [...set] }); viewSettings(); } });
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onChange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { if (!confirm('今の進捗をこのバックアップで置き換える？')) return; store.importJson(await f.text()); applyTheme(); alert('読み込んだよ'); viewSettings(); }
    catch (err) { alert(`読み込めなかった: ${err.message}`); }
  } });
  shell('settings', '設定',
    h('div', { class: 'card' },
      h('label', { class: 'f' }, '1セットの問題数', num('size', 3, 50)),
      h('label', { class: 'f' }, '1日の新規カード上限', num('newPerDay', 0, 50)),
      ...Object.entries(DECKS).map(([k, d]) => h('label', { class: 'f' }, `${d.icon} ${d.long}`, deckChk(k)))),
    h('h2', {}, 'モールス音'),
    h('div', { class: 'card' },
      h('label', { class: 'f' }, '文字の速さ (WPM)', num('wpm', 5, 40)),
      h('label', { class: 'f' }, '全体の速さ (Farnsworth)', num('farnsworth', 2, 40)),
      h('label', { class: 'f' }, '音の高さ (Hz)', num('freq', 300, 1000, 10)),
      h('label', { class: 'f' }, '手打ちは無入力で自動判定', chk('autoJudge')),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { onClick: () => playMorse('PARIS', morseOpts()) }, '▶ PARISで試聴')),
      h('div', { class: 'small mute' }, 'Farnsworth は文字は速いまま、文字の間隔だけ延ばす練習法。全体速度を文字速度以下にしてね。')),
    h('h2', {}, '表示・音声'),
    h('div', { class: 'card' },
      h('label', { class: 'f' }, 'テーマ', h('select', { onChange: (e) => { store.setSettings({ theme: e.target.value }); applyTheme(); } },
        ...[['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']].map(([v, l]) => h('option', { value: v, selected: s.theme === v }, l)))),
      h('label', { class: 'f' }, `回答後に英語を読み上げ（TTS）${ttsAvailable() ? '' : '※この端末は非対応'}`, chk('tts'))),
    h('h2', {}, 'Gist同期（複数端末）'),
    gistCard(),
    h('h2', {}, 'バックアップ'),
    h('div', { class: 'card' },
      h('div', { class: 'row' },
        h('button', { class: 'grow', onClick: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' })), download: `radio-drill-${dayKey()}.json` });
          document.body.append(a); a.click(); a.remove();
        } }, '⬇ 書き出し'),
        h('button', { class: 'grow', onClick: () => file.click() }, '⬆ 読み込み'), file),
      h('div', { class: 'small mute', style: { marginTop: '6px' } }, '進捗はこの端末のブラウザ（localStorage）にだけ保存されるよ。機種変更やブラウザのデータ削除の前に書き出しておこう。'),
      h('button', { class: 'ghost', style: { marginTop: '8px', color: 'var(--ng)' }, onClick: () => { if (confirm('進捗を全部消す？元に戻せないよ')) { store.reset(); viewSettings(); } } }, '進捗をリセット')),
    h('p', { class: 'center small' }, h('a', { href: '#credits' }, '出典・クレジット')));
}


/* ---------- Gist同期カード ---------- */
function gistCard() {
  const st0 = sync.status();
  const statusEl = h('div', { class: 'small', style: { marginTop: '6px' } });
  const idBox = h('input', { type: 'text', placeholder: '空のままなら新しいGistを作るよ', value: st0.gistId, autocomplete: 'off', spellcheck: false });
  const tokenBox = h('input', { type: 'password', placeholder: st0.configured ? '（設定済み・変更するときだけ入力）' : 'github_pat_… / ghp_…', autocomplete: 'off', spellcheck: false });
  const fmt = (t) => new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const showStatus = (st) => {
    idBox.value = st.gistId || idBox.value;
    statusEl.style.color = st.lastError ? 'var(--ng)' : 'var(--mute)';
    statusEl.textContent = st.busy ? '同期中…'
      : st.lastError ? `⚠ ${st.lastError}`
      : st.offline ? '📴 オフラインのため同期できなかったよ（次に開いたときや、つながったときに再試行）'
      : st.lastSync ? `✅ 最終同期 ${fmt(st.lastSync)}`
      : st.configured ? 'まだ同期していないよ' : 'トークンを入れると同期できるよ';
  };
  showStatus(st0);
  const off = sync.onChange((st) => { if (!statusEl.isConnected) return off(); showStatus(st); });
  const save = () => { sync.configure({ token: tokenBox.value || undefined, gistId: idBox.value }); tokenBox.value = ''; tokenBox.placeholder = '（設定済み・変更するときだけ入力）'; };
  return h('div', { class: 'card' },
    h('div', { class: 'small mute' }, '進捗を GitHub の非公開Gist（secret gist）に保存して、端末どうしでそろえるよ。'),
    h('label', { class: 'f', style: { gridTemplateColumns: '1fr' } }, 'GitHubトークン', tokenBox),
    h('label', { class: 'f', style: { gridTemplateColumns: '1fr' } }, 'Gist ID（2台目以降は1台目のIDを貼る）', idBox),
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { class: 'primary grow', onClick: async () => { save(); await sync.syncNow(); } }, '保存して今すぐ同期'),
      h('button', { onClick: () => { sync.disconnect(); tokenBox.value = ''; tokenBox.placeholder = 'github_pat_… / ghp_…'; } }, '解除')),
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { class: 'grow', onClick: () => idBox.value && navigator.clipboard?.writeText(idBox.value).then(() => alert('Gist IDをコピーしたよ')).catch(() => {}) }, 'Gist IDをコピー')),
    statusEl,
    h('details', { class: 'small', style: { marginTop: '8px' } }, h('summary', {}, 'トークンの作り方'),
      h('ol', { class: 'cr' },
        h('li', {}, h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'GitHubのトークン作成ページ'), 'を開く'),
        h('li', {}, 'Token name は「radio-drill」など、Expiration は好きな期間（長めがラク）'),
        h('li', {}, 'Repository access は「Public repositories」でOK（Gistには関係ないよ）'),
        h('li', {}, 'Permissions → Account permissions → ', h('b', {}, 'Gists: Read and write'), ' にする'),
        h('li', {}, 'Generate token で出たトークンをコピーして、上の欄に貼る（クラシックトークンなら gist スコープだけ）')),
      h('p', {}, '🔒 トークンはこの端末のブラウザ（localStorage）にだけ保存されて、サーバーや書き出しJSONには入らないよ。Gist内には進捗だけが入る。端末ごとに入力が必要。'),
      h('p', {}, '同期は「取得 → マージ → 書き戻し」。カードごとに新しく更新された方を採用するよ。アプリを開いたとき・セット終了後・ボタンで実行。')));
}

/* ---------- クレジット ---------- */
function viewCredits() {
  const li = (...x) => h('li', {}, ...x);
  shell('settings', 'クレジット',
    h('div', { class: 'card' },
      h('b', {}, '航空無線の用語について'),
      h('p', { class: 'small' }, 'このアプリの用語解説・例文は、下の公式資料を参考に自分の言葉でまとめた学習用の要約で、公式文書の転載ではないよ。実際の運用や試験では、最新の公式資料と国・空港ごとの規定（日本はAIP）を必ず確認してね。'),
      h('ul', { class: 'cr small' },
        li('ICAO Doc 9432 ', h('i', {}, 'Manual of Radiotelephony'), '（ICAO）'),
        li('ICAO Annex 10 Vol. II / Doc 4444 PANS-ATM'),
        li('FAA ', h('a', { href: 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/', target: '_blank', rel: 'noopener' }, 'Aeronautical Information Manual (AIM)'), ' Chapter 4 Section 2: Radio Communications Phraseology and Techniques'),
        li('FAA ', h('a', { href: 'https://www.faa.gov/air_traffic/publications/atpubs/pcg_html/', target: '_blank', rel: 'noopener' }, 'Pilot/Controller Glossary')),
        li(h('a', { href: 'https://aisjapan.mlit.go.jp/', target: '_blank', rel: 'noopener' }, '国土交通省 航空情報センター AIS Japan'), '（AIP Japan）')),
      h('p', { class: 'small' }, 'ICAOとFAAで言い方が違うもの（LINE UP AND WAIT / POSITION AND HOLD、AFFIRM / AFFIRMATIVE など）は、ICAO側を基本にして注記してあるよ。')),
    h('div', { class: 'card' },
      h('b', {}, 'その他'),
      h('ul', { class: 'cr small' },
        li('NATOフォネティック（ICAOスペリングアルファベット）と国際モールス符号は公開された標準。'),
        li('間隔反復は SM-2 アルゴリズムをベースに実装。'),
        li('Farnsworth 間隔は ARRL の定義式（ta = (60c − 37.2s) / (19cs)）を使用。'),
        li('音声読み上げはブラウザの Web Speech API（speechSynthesis）、モールス音は Web Audio API。'))),
    h('p', { class: 'small' }, h('a', { href: '#settings' }, '← 設定に戻る')));
}

/* ---------- ルーティング ---------- */
function route() {
  const r = location.hash.slice(1);
  ({ ref: viewRef, settings: viewSettings, credits: viewCredits }[r] || viewHome)();
}
window.addEventListener('hashchange', route);
route();

// 自動同期: 起動時 / 画面に戻ったとき（前回から5分以上）。同期でホームの数字が変わったら描画し直す
sync.onChange((st) => {
  if (st.busy || inSession) return;
  if (screen === 'home') viewHome();
});
sync.syncNow();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !inSession && Date.now() - sync.status().lastSync > 5 * 60 * 1000) sync.syncNow();
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
