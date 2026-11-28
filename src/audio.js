import { morseTimeline } from './data/morse.js';

let ctx = null;
let current = null; // { stop() }

function ac() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** モールスを再生。返り値の Promise は再生終了で解決、.stop() で中断 */
export function playMorse(text, { wpm = 15, farnsworth = 8, freq = 600 } = {}) {
  stopMorse();
  const a = ac();
  const tl = morseTimeline(text, wpm, farnsworth);
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.value = 0;
  osc.connect(gain).connect(a.destination);
  const t0 = a.currentTime + 0.08;
  let t = t0;
  const ramp = 0.005;
  for (const seg of tl) {
    const d = seg.ms / 1000;
    if (seg.on) {
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.4, t + ramp);
      gain.gain.setValueAtTime(0.4, t + d - ramp);
      gain.gain.linearRampToValueAtTime(0, t + d);
    }
    t += d;
  }
  osc.start(t0);
  osc.stop(t + 0.05);
  let done;
  const p = new Promise((res) => { done = res; osc.onended = () => { if (current === handle) current = null; res(); }; });
  const handle = { stop() { try { osc.stop(); } catch { /* 既に停止 */ } done(); } };
  current = handle;
  p.stop = handle.stop;
  return p;
}

export function stopMorse() { current?.stop(); current = null; }

/** 手打ちキー用のサイドトーン */
export function toneOn(freq = 600) {
  const a = ac();
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, a.currentTime);
  gain.gain.linearRampToValueAtTime(0.35, a.currentTime + 0.005);
  osc.connect(gain).connect(a.destination);
  osc.start();
  return () => {
    gain.gain.cancelScheduledValues(a.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, a.currentTime);
    gain.gain.linearRampToValueAtTime(0, a.currentTime + 0.008);
    osc.stop(a.currentTime + 0.02);
  };
}
