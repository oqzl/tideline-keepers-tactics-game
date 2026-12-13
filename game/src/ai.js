// ai.js — how the storm fights, and the simple keeper heuristic the balance
// simulator and the autoplay scene use. Deliberately plain, as designed: a
// spirit strikes the weakest foe in reach, heals nothing, and otherwise
// walks at the nearest keeper, preferring dry rock and high ground.

import {
  livingUnits, reachableTiles, attackTargets, healTargets, canStrike,
  isFlooded, heightAt, manhattan, effectiveRange,
} from './engine.js';

function weakest(units) {
  return [...units].sort((a, b) => a.hp - b.hp || a.id - b.id)[0] ?? null;
}
function nearest(from, units) {
  return [...units].sort(
    (a, b) => manhattan(from.x, from.y, a.x, a.y) - manhattan(from.x, from.y, b.x, b.y) || a.id - b.id,
  )[0] ?? null;
}

// Score a destination tile for a unit hunting `foes`: closer to a foe is
// better, a tile it can strike from is best, flooded rock is never chosen,
// and higher dry rock breaks ties (the storm has learned that much).
function scoreDestination(state, unit, x, y, foes) {
  if (isFlooded(state, x, y)) return -Infinity;
  let best = Infinity;
  for (const f of foes) {
    const d = manhattan(x, y, f.x, f.y);
    const range = effectiveRange(state, { ...unit, x, y });
    const inReach = d >= unit.minRange && d <= range ? 0 : 100;
    best = Math.min(best, inReach + d);
  }
  return -best + heightAt(state, x, y) * 0.1;
}

function chooseMove(state, unit, foes) {
  const options = [{ x: unit.x, y: unit.y }, ...reachableTiles(state, unit)];
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const t of options) {
    const s = scoreDestination(state, unit, t.x, t.y, foes);
    if (s > bestScore) { bestScore = s; bestTile = t; }
  }
  return bestTile;
}

// One full action for a unit of either side: heal a hurt ally when that is
// worth more than a shot (the Lantern), else move, then strike the weakest
// target in reach. Returns the plan; the caller applies it step by step.
export function planUnitAction(state, unit) {
  const foes = livingUnits(state, unit.side === 'keeper' ? 'storm' : 'keeper');
  if (foes.length === 0) return { moveTo: null, targetId: null, healId: null };

  if (unit.heal > 0) {
    const hurt = healTargets(state, unit).sort((a, b) => a.hp - b.hp)[0];
    if (hurt && hurt.hp <= hurt.maxHp - unit.heal) {
      return { moveTo: null, targetId: null, healId: hurt.id };
    }
  }

  const moveTo = chooseMove(state, unit, foes);
  const movedUnit = { ...unit, x: moveTo.x, y: moveTo.y };
  const targets = livingUnits(state).filter((t) => canStrike(state, movedUnit, t));
  const target = weakest(targets);
  return {
    moveTo: (moveTo.x === unit.x && moveTo.y === unit.y) ? null : moveTo,
    targetId: target ? target.id : null,
    healId: null,
  };
}
