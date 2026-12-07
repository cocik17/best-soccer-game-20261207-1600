// audio.js — one job: tiny WebAudio sounds, made from oscillators and
// noise, no audio files. A kick thump, a referee whistle, and a crowd
// cheer. Audio starts only after a user gesture, so it never blocks the
// staged screenshots.

let ctx = null;

/** Create the audio context on first user gesture. Safe to call anytime. */
export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

/** A low thump for a kick or a shot. */
export function playKick() {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, ac.currentTime + 0.12);
    gain.gain.setValueAtTime(0.5, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.15);
  } catch (err) { /* audio is best-effort */ }
}

/** Two blasts of the referee's whistle. */
export function playWhistle(long = false) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const dur = long ? 0.9 : 0.35;
    for (let i = 0; i < (long ? 3 : 1); i++) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2200, ac.currentTime + i * 0.35);
      gain.gain.setValueAtTime(0.12, ac.currentTime + i * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.35 + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(ac.currentTime + i * 0.35);
      osc.stop(ac.currentTime + i * 0.35 + dur);
    }
  } catch (err) { /* audio is best-effort */ }
}

/** A swell of crowd noise for a goal. */
export function playCheer() {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const len = ac.sampleRate * 1.2;
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.5;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.4, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 1.2);
    src.connect(gain).connect(ac.destination);
    src.start();
  } catch (err) { /* audio is best-effort */ }
}
