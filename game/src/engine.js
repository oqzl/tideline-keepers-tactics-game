// engine.js — the rules of TIDELINE KEEPERS as pure state and functions.
// No canvas, no DOM, no timers: main.js drives turns, render.js draws the
// state, ai.js plans with these same functions, and the balance simulator
// plays whole games by calling them in Node.

import {
  COLS, ROWS, HEIGHT_MAP, ROUNDS_PER_TIDE, FLOOD_DAMAGE, DROWN_DAMAGE,
  HIGH_GROUND_HEIGHT, HIGH_GROUND_RANGE_BONUS, RANGED_HIT_CHANCE,
  UNIT_CLASSES, KEEPER_DEPLOYMENT, STORM_DEPLOYMENT,
} from './config.js';

// A small seeded generator (mulberry32) so a game named by ?seed= replays
// exactly: the same gusts, the same AI tie-breaks, the same screenshots.
export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileIndex(x, y) { return y * COLS + x; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function heightAt(state, x, y) { return HEIGHT_MAP[y][x]; }

// The water level is the tide stage: stage 0 floods nothing, stage 1 floods
// height 0, and so on. A tile "will flood" when the next rise takes it.
export function isFlooded(state, x, y) { return heightAt(state, x, y) < state.tideStage; }
export function willFloodNext(state, x, y) {
  return !isFlooded(state, x, y) && heightAt(state, x, y) === state.tideStage;
}
export function roundsUntilTide(state) {
  return ROUNDS_PER_TIDE - ((state.round - 1) % ROUNDS_PER_TIDE);
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}
export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (side === undefined || u.side === side));
}

// Turn order is fixed for the whole game: fastest first, keepers winning
// ties so the player plans around a stable bar. Dead units drop out.
export function turnOrder(state) {
  return [...state.units]
    .filter((u) => u.alive)
    .sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? a.id - b.id : a.side === 'keeper' ? -1 : 1));
}
export function activeUnit(state) {
  const order = turnOrder(state);
  return order[state.turnPos % order.length] ?? null;
}

function makeUnit(id, cls, x, y) {
  const c = UNIT_CLASSES[cls];
  return {
    id, cls, name: c.name, title: c.title, side: c.side, silhouette: c.silhouette,
    x, y, hp: c.hp, maxHp: c.hp, move: c.move, minRange: c.minRange, range: c.range,
    attack: c.attack, speed: c.speed, heal: c.heal ?? 0, alive: true, hasMoved: false, hasActed: false,
  };
}

export function createGame(seed) {
  const state = {
    seed, rng: createRng(seed), round: 1, tideStage: 0, turnPos: 0,
    units: [], log: [], winner: null, lastEvent: null, turnsTaken: 0,
  };
  let id = 1;
  for (const d of KEEPER_DEPLOYMENT) state.units.push(makeUnit(id++, d.cls, d.x, d.y));
  for (const d of STORM_DEPLOYMENT) state.units.push(makeUnit(id++, d.cls, d.x, d.y));
  pushLog(state, 'The storm reaches the rock. Hold the lighthouse!');
  return state;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

// Range grows by one on high rock. The preview and the real attack both use
// this, so what the player is shown is what the game will do.
export function effectiveRange(state, unit) {
  const high = heightAt(state, unit.x, unit.y) >= HIGH_GROUND_HEIGHT;
  return unit.range + (high ? HIGH_GROUND_RANGE_BONUS : 0);
}
export function onHighGround(state, unit) {
  return heightAt(state, unit.x, unit.y) >= HIGH_GROUND_HEIGHT;
}
export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

// Every tile a unit may step onto this turn: a breadth-first walk that never
// enters flooded rock or a tile another unit stands on.
export function reachableTiles(state, unit) {
  const seen = new Map();
  const start = tileIndex(unit.x, unit.y);
  seen.set(start, 0);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.cost >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny) || isFlooded(state, nx, ny)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const key = tileIndex(nx, ny);
      if (seen.has(key)) continue;
      seen.set(key, cur.cost + 1);
      queue.push({ x: nx, y: ny, cost: cur.cost + 1 });
    }
  }
  seen.delete(start);
  return [...seen.entries()].map(([key, cost]) => ({ x: key % COLS, y: Math.floor(key / COLS), cost }));
}

// Tiles a unit could strike from where it stands now (used for the range
// overlay) — flooded or not, occupied or not: it is a threat map, not a path.
export function rangeTiles(state, unit) {
  const range = effectiveRange(state, unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit.x, unit.y, x, y);
    if (d >= unit.minRange && d <= range) tiles.push({ x, y });
  }
  return tiles;
}

export function canStrike(state, attacker, target) {
  if (!attacker.alive || !target.alive || attacker.side === target.side) return false;
  const d = manhattan(attacker.x, attacker.y, target.x, target.y);
  return d >= attacker.minRange && d <= effectiveRange(state, attacker);
}
export function attackTargets(state, unit) {
  return livingUnits(state).filter((t) => canStrike(state, unit, t));
}
export function healTargets(state, unit) {
  if (unit.heal <= 0) return [];
  return livingUnits(state, unit.side).filter(
    (t) => t.id !== unit.id && t.hp < t.maxHp && manhattan(unit.x, unit.y, t.x, t.y) <= effectiveRange(state, unit),
  );
}

// What an attack will do, worked out before it happens: the damage is fixed,
// the only doubt is the gale for ranged shots. The hover preview shows this.
export function previewAttack(state, attacker, target) {
  const ranged = manhattan(attacker.x, attacker.y, target.x, target.y) > 1;
  return {
    damage: attacker.attack,
    ranged,
    hitChance: ranged ? RANGED_HIT_CHANCE : 1,
    willKill: attacker.attack >= target.hp,
    highGround: onHighGround(state, attacker),
  };
}

function damageUnit(state, unit, amount, cause) {
  unit.hp -= amount;
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
    pushLog(state, `${unit.name} is ${cause === 'tide' ? 'taken by the sea' : 'scattered'}!`);
  }
}

export function applyMove(state, unit, x, y) {
  unit.x = x; unit.y = y; unit.hasMoved = true;
  state.lastEvent = { kind: 'move', unitId: unit.id, x, y };
  return true;
}

// One attack. Returns an event describing the outcome so the renderer can
// show a hit, a kill, or a miss the player can learn from ("MISS — the gale
// blew the shot wide"), never a silent nothing.
export function applyAttack(state, attacker, target) {
  const preview = previewAttack(state, attacker, target);
  attacker.hasActed = true;
  const roll = state.rng();
  if (preview.ranged && roll > preview.hitChance) {
    pushLog(state, `${attacker.name} shoots at ${target.name} — MISS, the gale blew it wide.`);
    state.lastEvent = { kind: 'miss', unitId: attacker.id, targetId: target.id };
    return state.lastEvent;
  }
  damageUnit(state, target, preview.damage, 'attack');
  pushLog(state, `${attacker.name} hits ${target.name} for ${preview.damage}.`);
  state.lastEvent = { kind: preview.willKill && !target.alive ? 'kill' : 'hit', unitId: attacker.id, targetId: target.id, damage: preview.damage };
  return state.lastEvent;
}

export function applyHeal(state, healer, target) {
  healer.hasActed = true;
  const amount = Math.min(healer.heal, target.maxHp - target.hp);
  target.hp += amount;
  pushLog(state, `${healer.name} mends ${target.name} for ${amount}.`);
  state.lastEvent = { kind: 'heal', unitId: healer.id, targetId: target.id, damage: -amount };
  return state.lastEvent;
}

export function applyWait(state, unit) {
  unit.hasActed = true;
  state.lastEvent = { kind: 'wait', unitId: unit.id };
  return state.lastEvent;
}

// The tide itself. Called when a round ends on a tide round: the water takes
// its band, and anyone standing in it is hurt once as it closes over them.
export function applyTideRise(state) {
  state.tideStage += 1;
  const victims = livingUnits(state).filter((u) => isFlooded(state, u.x, u.y));
  for (const v of victims) damageUnit(state, v, FLOOD_DAMAGE, 'tide');
  pushLog(state, victims.length > 0
    ? `The tide rises! ${victims.map((v) => v.name).join(', ')} caught in the surge (-${FLOOD_DAMAGE}).`
    : 'The tide rises and takes the low rock.');
  state.lastEvent = { kind: 'tide', victims: victims.map((v) => v.id) };
  return state.lastEvent;
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  const keepers = livingUnits(state, 'keeper').length;
  const storm = livingUnits(state, 'storm').length;
  if (storm === 0) state.winner = 'keepers';
  else if (keepers === 0) state.winner = 'storm';
  return state.winner;
}

// Advance to the next living unit. Crossing the end of the order starts a
// new round, and a round that ends a tide cycle raises the water first.
export function advanceTurn(state) {
  const order = turnOrder(state);
  if (order.length === 0) return;
  state.turnPos += 1;
  state.turnsTaken += 1;
  if (state.turnPos >= order.length) {
    state.turnPos = 0;
    if (state.round % ROUNDS_PER_TIDE === 0 && !checkWinner(state)) applyTideRise(state);
    state.round += 1;
  }
  checkWinner(state);
  const next = activeUnit(state);
  if (next && !state.winner) {
    next.hasMoved = false;
    next.hasActed = false;
    if (isFlooded(state, next.x, next.y)) {
      damageUnit(state, next, DROWN_DAMAGE, 'tide');
      pushLog(state, `${next.name} is in the sea and takes ${DROWN_DAMAGE}.`);
      checkWinner(state);
    }
  }
}
