// audio.js — small synthesized sounds, no audio files. A WebAudio context is
// created on the first user gesture (browsers refuse one before that), and
// every effect is a few oscillators shaped by hand: a step, a hit, a chime
// for the lamp, a low swell when the tide comes in.

let ctx = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) ctx = new AC();
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, when = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export function playMoveSound() { tone(300, 210, 0.09, 'triangle', 0.12); }
export function playHitSound() { tone(160, 60, 0.16, 'square', 0.16); tone(90, 45, 0.2, 'sine', 0.2, 0.01); }
export function playKillSound() { tone(520, 70, 0.4, 'sawtooth', 0.14); }
export function playMissSound() { tone(700, 1150, 0.14, 'sine', 0.07); }
export function playHealSound() { tone(660, 660, 0.12, 'sine', 0.1); tone(880, 880, 0.16, 'sine', 0.1, 0.1); }
export function playTideSound() { tone(70, 130, 0.9, 'sine', 0.22); tone(55, 98, 1.1, 'triangle', 0.16, 0.08); }
export function playSelectSound() { tone(520, 620, 0.06, 'triangle', 0.08); }
export function playEndSound(won) {
  if (won) { tone(523, 523, 0.16, 'triangle', 0.14); tone(659, 659, 0.16, 'triangle', 0.14, 0.14); tone(784, 784, 0.3, 'triangle', 0.14, 0.28); }
  else { tone(392, 392, 0.2, 'sine', 0.14); tone(330, 330, 0.2, 'sine', 0.14, 0.16); tone(262, 196, 0.42, 'sine', 0.14, 0.32); }
}
