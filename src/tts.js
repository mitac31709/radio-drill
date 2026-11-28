let voice = null;
const supported = () => typeof speechSynthesis !== 'undefined';

function pickVoice() {
  if (!supported()) return;
  const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  voice = vs.find((v) => /en[-_]US/i.test(v.lang)) || vs.find((v) => /en[-_]GB/i.test(v.lang)) || vs[0] || null;
}
if (supported()) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export function speak(text, rate = 0.85) {
  if (!supported() || !text) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang || 'en-US';
  if (voice) u.voice = voice;
  u.rate = rate;
  speechSynthesis.speak(u);
  return true;
}
export const ttsAvailable = supported;
