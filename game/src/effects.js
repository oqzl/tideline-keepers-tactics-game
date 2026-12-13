// effects.js — the game-feel layer for TIDELINE KEEPERS, and nothing else.
// It owns the visual-only state render.js paints and main.js feeds: trauma
// screen shake, hit flashes, attack lunges, particles, the tide-surge sweep
// and the end-banner age. It never touches the game state: shake moves the
// camera, flashes tint a sprite, particles fall where a blow landed — the
// engine's numbers are exactly what they were without any of this.
//
// Everything is aged in frames by updateEffects, which main.js calls once
// per frame with real time, so a shake decays even while a hit-stop holds
// the picture. Frozen screenshot scenes never call the triggers, so their
// frames stay exactly reproducible.

export function createEffects() {
  return {
    trauma: 0,        // 0..1, shake = trauma^2 (light hits barely move)
    shakeTime: 0,     // real frames, drives the summed-sine shake
    flashes: new Map(), // unitId -> frames since the unit was struck
    lunges: new Map(),  // unitId -> {dx, dy, age} slide toward the target
    particles: [],      // {x, y, vx, vy, age, life, color, size, gravity}
    surgeAge: 999,      // frames since the tide last rose (999 = long past)
    bannerAge: 999,     // frames since the end banner appeared
  };
}

export function addTrauma(fx, amount) {
  fx.trauma = Math.min(1, fx.trauma + amount);
}

// The camera offset for this frame: summed sines at unrelated rates under
// a decaying trauma value, so it punches and settles instead of buzzing.
export function shakeOffset(fx) {
  if (fx.trauma <= 0) return { x: 0, y: 0 };
  const s = fx.trauma * fx.trauma;
  const t = fx.shakeTime;
  return {
    x: 11 * s * (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 1.7) * 0.4),
    y: 8 * s * (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.3) * 0.4),
  };
}

export function flashUnit(fx, unitId) {
  fx.flashes.set(unitId, 0);
}

// 0 at the moment of the hit, fading to nothing over 9 frames. render.js
// uses it as the white-silhouette overlay's alpha.
export function flashAlpha(fx, unitId) {
  const age = fx.flashes.get(unitId);
  if (age === undefined || age > 9) return 0;
  return 1 - age / 9;
}

export function lungeUnit(fx, unit, target) {
  const dx = Math.sign(target.x - unit.x);
  const dy = Math.sign(target.y - unit.y);
  fx.lunges.set(unit.id, { dx, dy, age: 0 });
}

// The lunge offset in px: out fast, back with an ease, done in 14 frames.
export function lungeOffset(fx, unitId) {
  const l = fx.lunges.get(unitId);
  if (!l || l.age > 14) return { x: 0, y: 0 };
  const k = l.age / 14;
  const reach = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k * k);
  return { x: l.dx * 13 * reach, y: l.dy * 13 * reach };
}

// A burst of hard square sparks — pixel squares, never circles, so the
// particles sit in the same art as the sprites. Seeded by a plain counter
// mix so a burst is varied without touching the game's own randomness.
let burstSeed = 7;
export function burst(fx, px, py, { count = 8, color = '#ffd94d', speed = 2.6, size = 4, gravity = 0.12, life = 26 } = {}) {
  for (let i = 0; i < count; i++) {
    burstSeed = (burstSeed * 1103515245 + 12345) % 2147483648;
    const a = (burstSeed / 2147483648) * Math.PI * 2;
    burstSeed = (burstSeed * 1103515245 + 12345) % 2147483648;
    const v = speed * (0.35 + (burstSeed / 2147483648) * 0.85);
    fx.particles.push({
      x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      age: 0, life: life * (0.6 + (burstSeed % 50) / 100), color, size, gravity,
    });
  }
  if (fx.particles.length > 240) fx.particles.splice(0, fx.particles.length - 240);
}

export function startSurge(fx) { fx.surgeAge = 0; }
export function startBanner(fx) { fx.bannerAge = 0; }

// easeOutBack: pops overshoot past their rest size and settle — the
// number pops and the end banner both ride it.
export function easeOutBack(k) {
  const c = 1.70158;
  const u = Math.min(1, Math.max(0, k)) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

export function updateEffects(fx) {
  fx.shakeTime += 1;
  fx.trauma = Math.max(0, fx.trauma - 0.045); // gone in ~22 real frames
  for (const [id, age] of fx.flashes) {
    if (age > 9) fx.flashes.delete(id); else fx.flashes.set(id, age + 1);
  }
  for (const [id, l] of fx.lunges) {
    l.age += 1;
    if (l.age > 14) fx.lunges.delete(id);
  }
  for (const p of fx.particles) {
    p.age += 1;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
  }
  fx.particles = fx.particles.filter((p) => p.age < p.life);
  fx.surgeAge += 1;
  fx.bannerAge += 1;
}
