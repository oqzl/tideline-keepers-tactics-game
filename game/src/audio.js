// audio.js — synthesized sounds for TIDELINE KEEPERS, no audio files.
// Every effect is built from the webaudio-sfx recipes: oscillators and a
// shared noise buffer shaped by ADSR envelopes, layered (thump + crack +
// tail for a hit, never one fat waveform), with a little pitch and level
// variation per play so the tenth hit does not sound stamped out.
//
// Lifecycle: one AudioContext, created on the first user gesture (browsers
// refuse one before that), feeding master -> sfx buses and never a node
// straight to the destination. Mute is sacred and persistent: it is kept
// in localStorage, applies to the master bus instantly, and the M key
// toggles it.

let ctx = null;
let master = null;
let sfxBus = null;
let noiseBuffer = null;
let playCount = 0;

const MUTE_KEY = 'tideline-muted';
let muted = false;
try { muted = window.localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

export function isMuted() { return muted; }

export function setMuted(value) {
  muted = Boolean(value);
  try { window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* private mode */ }
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.01);
}

export function toggleMuted() { setMuted(!muted); return muted; }

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8; // headroom: the mix never clips
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.9;
  sfxBus.connect(master);
  // One shared white-noise buffer, reused by every noise layer.
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let s = 22222;
  for (let i = 0; i < data.length; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    data[i] = (s / 1073741824) - 1;
  }
}

// Per-play variation: pitch wanders ±5%, level ±1.5 dB, from a counter so
// consecutive plays never match. Audio only — the game never hears it.
function vary() {
  playCount += 1;
  const w = Math.sin(playCount * 127.1) * 43758.5453;
  return 0.95 + (w - Math.floor(w)) * 0.1;
}

function tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'sine', peak = 0.25, attack = 0.003, when = 0, filterHz = null }) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const v = vary();
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq * v), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, (freqEnd ?? freq) * v), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak * (0.9 + (v - 0.95) * 2), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = osc;
  if (filterHz) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterHz;
    osc.connect(f); node = f;
  }
  node.connect(g); g.connect(sfxBus);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise({ dur = 0.15, peak = 0.2, attack = 0.002, when = 0, type = 'lowpass', freq = 1200, freqEnd = null, q = 0.8 }) {
  if (!ctx || !noiseBuffer) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  src.playbackRate.value = 0.9 + vary() * 0.2;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(sfxBus);
  src.start(t); src.stop(t + dur + 0.05);
}

// A step: a soft filtered noise scuff under a low triangle tap.
export function playMoveSound() {
  noise({ dur: 0.07, peak: 0.1, freq: 700 });
  tone({ freq: 260, freqEnd: 180, dur: 0.08, type: 'triangle', peak: 0.1 });
}

// A hit, layered: sine thump + noise crack + a short square tail.
export function playHitSound() {
  tone({ freq: 160, freqEnd: 55, dur: 0.16, type: 'sine', peak: 0.3 });
  noise({ dur: 0.06, peak: 0.16, type: 'highpass', freq: 1800 });
  tone({ freq: 95, freqEnd: 48, dur: 0.18, type: 'square', peak: 0.1, when: 0.012, filterHz: 700 });
}

// A kill: the hit, then a falling saw and a delayed sub thump.
export function playKillSound() {
  playHitSound();
  tone({ freq: 520, freqEnd: 65, dur: 0.42, type: 'sawtooth', peak: 0.13, filterHz: 1600 });
  tone({ freq: 70, freqEnd: 38, dur: 0.34, type: 'sine', peak: 0.26, when: 0.05 });
  noise({ dur: 0.3, peak: 0.08, freq: 900, freqEnd: 200, when: 0.03 });
}

// A miss: the gale takes it — a bandpass whoosh sweeping up.
export function playMissSound() {
  noise({ dur: 0.18, peak: 0.12, type: 'bandpass', freq: 600, freqEnd: 1900, q: 1.6, attack: 0.03 });
}

// A mend: two lamp chimes and a faint sparkle above them.
export function playHealSound() {
  tone({ freq: 660, dur: 0.14, type: 'sine', peak: 0.12 });
  tone({ freq: 880, dur: 0.2, type: 'sine', peak: 0.12, when: 0.09 });
  tone({ freq: 1320, dur: 0.24, type: 'sine', peak: 0.05, when: 0.16 });
}

// The tide coming in: a low swell, a wave wash over it, and a deep
// undertow as it settles — the biggest sound in the game, kept quiet.
export function playTideSound() {
  tone({ freq: 68, freqEnd: 128, dur: 0.95, type: 'sine', peak: 0.26, attack: 0.08 });
  tone({ freq: 52, freqEnd: 96, dur: 1.15, type: 'triangle', peak: 0.16, attack: 0.1, when: 0.07 });
  noise({ dur: 1.25, peak: 0.14, freq: 480, freqEnd: 240, attack: 0.22, when: 0.05 });
}

export function playSelectSound() { tone({ freq: 540, freqEnd: 640, dur: 0.06, type: 'triangle', peak: 0.08 }); }

// A splash: water over rock, a short bright wash that falls away —
// played as the surge crosses a tile a unit is standing on.
export function playSplashSound() {
  noise({ dur: 0.4, peak: 0.15, freq: 1500, freqEnd: 420, attack: 0.015 });
  tone({ freq: 300, freqEnd: 140, dur: 0.22, type: 'sine', peak: 0.06, when: 0.03 });
}

export function playEndSound(won) {
  if (won) {
    [523, 659, 784, 1046].forEach((f, i) =>
      tone({ freq: f, dur: i === 3 ? 0.42 : 0.18, type: 'triangle', peak: 0.15, when: i * 0.13 }));
    tone({ freq: 1568, dur: 0.5, type: 'sine', peak: 0.05, when: 0.4 });
  } else {
    tone({ freq: 392, dur: 0.22, type: 'sine', peak: 0.15 });
    tone({ freq: 330, dur: 0.22, type: 'sine', peak: 0.15, when: 0.17 });
    tone({ freq: 262, freqEnd: 185, dur: 0.5, type: 'sine', peak: 0.16, when: 0.34 });
    noise({ dur: 0.9, peak: 0.07, freq: 400, freqEnd: 160, attack: 0.15, when: 0.3 });
  }
}
