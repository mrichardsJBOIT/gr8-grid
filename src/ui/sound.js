// Synthesised sound effects (Web Audio). No audio files. The context is
// created on the first user gesture, as browsers require.
let ctx = null;
let on = true;

function ensure() {
  if (!on) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, start, dur, type = 'triangle', gain = 0.08) {
  const ac = ensure();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + start;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    /* sound is optional */
  }
}

const SCALE = [392, 494, 587, 698, 784, 988, 1175];

export const sound = {
  setOn(v) { on = !!v; },
  isOn() { return on; },
  unlock() { ensure(); },
  pick() { tone(520, 0, 0.05, 'sine', 0.04); },
  place() { tone(196, 0, 0.09, 'triangle', 0.1); tone(294, 0.02, 0.07, 'sine', 0.05); },
  swap() { tone(440, 0, 0.07, 'sine', 0.06); tone(660, 0.06, 0.09, 'sine', 0.06); },
  bad() { tone(110, 0, 0.12, 'sawtooth', 0.04); },
  clear(lines, streak) {
    const n = Math.min(SCALE.length, 2 + lines + Math.min(2, streak - 1));
    for (let i = 0; i < n; i++) tone(SCALE[i], i * 0.055, 0.16, 'triangle', 0.08);
  },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.28, 'sine', 0.08)); },
  // Drop mode, as in the mock.
  lock() { tone(196, 0, 0.08, 'triangle', 0.08); },
  line() { [392, 494, 587].forEach((f, i) => tone(f, i * 0.06, 0.16, 'triangle', 0.09)); },
  near() { [392, 494, 587, 698].forEach((f, i) => tone(f, i * 0.06, 0.18, 'triangle', 0.09)); },
  magic() {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.075, 0.34, 'triangle', 0.11));
    tone(262, 0, 0.7, 'sine', 0.07);
  },
};
