// Moonpetal Garden — tiny WebAudio synth: plucks and chimes, no audio files.
let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playPlant() { tone(392, 0.18, 'triangle', 0.12); tone(523, 0.22, 'triangle', 0.1, 0.06); }
export function playWater() { tone(880, 0.1, 'sine', 0.07); tone(660, 0.12, 'sine', 0.06, 0.07); tone(990, 0.1, 'sine', 0.05, 0.14); }
export function playHarvest() { tone(523, 0.15, 'triangle', 0.12); tone(659, 0.15, 'triangle', 0.12, 0.07); tone(784, 0.25, 'triangle', 0.12, 0.14); }
export function playCoin() { tone(1046, 0.12, 'square', 0.05); tone(1318, 0.2, 'square', 0.05, 0.08); }
export function playTill() { tone(220, 0.12, 'sawtooth', 0.06); }
export function playError() { tone(160, 0.2, 'sawtooth', 0.08); }
export function playDay() { tone(330, 0.2, 'sine', 0.08); tone(440, 0.2, 'sine', 0.08, 0.12); tone(554, 0.3, 'sine', 0.08, 0.24); }
export function playBee() { tone(1200, 0.08, 'sine', 0.03); }
