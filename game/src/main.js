// main.js — the driver. It owns the live game and the view, wires input.js
// to engine.js, steps the storm's turns with ai.js, renders through
// render.js, and reads ?seed= and ?scene= so any board — including the
// screenshot scenes and a full autoplay game — can be reproduced exactly.

import {
  createGame, activeUnit, advanceTurn, unitAt, reachableTiles, rangeTiles,
  attackTargets, healTargets, canStrike, previewAttack, applyMove, applyAttack,
  applyHeal, applyWait, checkWinner, isFlooded, heightAt,
} from './engine.js';
import { planUnitAction } from './ai.js';
import { drawScene, tileCenter } from './render.js';
import { buildScene } from './scenes.js';
import { attachInput } from './input.js';
import {
  unlockAudio, playMoveSound, playHitSound, playKillSound, playMissSound,
  playHealSound, playTideSound, playSelectSound, playEndSound, playSplashSound,
  toggleMuted,
} from './audio.js';
import {
  createEffects, updateEffects, addTrauma, flashUnit, lungeUnit, burst,
  startSurge, startBanner,
} from './effects.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const sceneName = params.get('scene');
const autoplay = sceneName === 'autoplay';
const frozenFrame = Boolean(sceneName) && !autoplay;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = createGame(seed);
let inspectedOverride = null;
let busy = false;
let autoplaySteps = 0;

const view = {
  time: 24, hoverTile: null, cursorTile: null, moveTiles: [], rangeTiles: [],
  targetTiles: [], inspectedUnit: null, preview: null, hint: '', buttons: [],
  floaters: [], isPlayerTurn: false, fx: createEffects(),
};
let endFxFired = false;

function announce(text) { statusEl.textContent = text; }

function currentUnit() { return activeUnit(state); }

function refreshView() {
  const unit = currentUnit();
  view.isPlayerTurn = Boolean(unit && unit.side === 'keeper' && !state.winner && !busy);
  view.moveTiles = [];
  view.rangeTiles = [];
  view.targetTiles = [];
  view.preview = null;
  if (unit && !state.winner && (unit.side === 'keeper' || autoplay)) {
    if (!unit.hasMoved) view.moveTiles = reachableTiles(state, unit);
    view.rangeTiles = rangeTiles(state, unit);
    view.targetTiles = [
      ...attackTargets(state, unit).map((t) => ({ x: t.x, y: t.y })),
      ...healTargets(state, unit).map((t) => ({ x: t.x, y: t.y })),
    ];
  }
  const hoverUnit = view.hoverTile ? unitAt(state, view.hoverTile.x, view.hoverTile.y) : null;
  view.inspectedUnit = hoverUnit ?? inspectedOverride ?? unit;
  if (unit && unit.side === 'keeper' && hoverUnit && !state.winner) {
    if (canStrike(state, unit, hoverUnit)) {
      const p = previewAttack(state, unit, hoverUnit);
      view.preview = { kind: 'attack', attackerName: unit.name, targetName: hoverUnit.name, ...p };
    } else if (healTargets(state, unit).some((t) => t.id === hoverUnit.id)) {
      view.preview = { kind: 'heal', targetName: hoverUnit.name, amount: unit.heal };
    }
  }
  view.hint = state.winner
    ? 'The game is over. Click or press R to play again.'
    : unit && unit.side === 'storm'
      ? 'The storm is moving…'
      : 'Blue tiles: where this keeper can step. Red: what they can reach. Amber tiles flood when the tide rises — height 2 rock shoots one tile farther.';
}

function addFloater(x, y, text, color) {
  view.floaters.push({ x, y, text, color, age: 0 });
}

function floaterForEvent(event, target) {
  if (!event || !target) return;
  if (event.kind === 'hit') addFloater(target.x, target.y, `-${event.damage}`, '#ff8a7a');
  else if (event.kind === 'kill') addFloater(target.x, target.y, 'DOWN', '#ffd94d');
  else if (event.kind === 'miss') addFloater(target.x, target.y, 'MISS', '#cfd8e3');
  else if (event.kind === 'heal') addFloater(target.x, target.y, `+${-event.damage}`, '#7dd069');
}

function soundForEvent(event) {
  if (!event) return;
  if (event.kind === 'hit') playHitSound();
  else if (event.kind === 'kill') playKillSound();
  else if (event.kind === 'miss') playMissSound();
  else if (event.kind === 'heal') playHealSound();
}

// The feel bundle for one resolved action, fired together so the blow
// reads in ~100 ms: sound (above) plus the attacker's lunge, the target's
// white flash, a burst of pixel sparks and trauma by tier — medium for a
// hit, large for a kill, a whisper for a miss or a mend. All of it lives
// in effects.js and changes nothing the engine decided.
function feedbackForEvent(event, attacker, target) {
  soundForEvent(event);
  if (!event || !target) return;
  const c = tileCenter(target.x, target.y);
  if (event.kind === 'hit' || event.kind === 'kill') {
    if (attacker) lungeUnit(view.fx, attacker, target);
    flashUnit(view.fx, target.id);
    burst(view.fx, c.x, c.y - 6, {
      count: event.kind === 'kill' ? 22 : 9,
      color: event.kind === 'kill' ? '#ffd94d' : '#ffb59d',
      speed: event.kind === 'kill' ? 3.6 : 2.6, size: 4, life: 28,
    });
    addTrauma(view.fx, event.kind === 'kill' ? 0.55 : 0.3);
  } else if (event.kind === 'heal') {
    burst(view.fx, c.x, c.y - 10, { count: 8, color: '#a8f5b0', speed: 1.4, size: 3, gravity: -0.04, life: 30 });
  } else if (event.kind === 'miss') {
    burst(view.fx, c.x, c.y - 14, { count: 4, color: '#cfd8e3', speed: 1.8, size: 3, gravity: 0.02, life: 18 });
  }
}

// A scuff of rock dust where a unit steps off — the small tier.
function dustForMove(unit) {
  const c = tileCenter(unit.x, unit.y);
  burst(view.fx, c.x, c.y + 20, { count: 4, color: '#d8c9a3', speed: 1.1, size: 3, gravity: 0.03, life: 16 });
}

function afterAdvance() {
  inspectedOverride = null;
  const unit = currentUnit();
  if (state.winner) {
    announce(state.winner === 'keepers'
      ? `VICTORY — the light holds. The storm was scattered in round ${state.round}.`
      : `DEFEAT — the light goes out in round ${state.round}.`);
    playEndSound(state.winner === 'keepers');
    if (!endFxFired) {
      endFxFired = true;
      startBanner(view.fx);
      addTrauma(view.fx, state.winner === 'keepers' ? 0.25 : 0.5);
      if (state.winner === 'keepers') {
        const lamp = tileCenter(3, 0);
        burst(view.fx, lamp.x, lamp.y - 20, { count: 30, color: '#ffd94d', speed: 3.4, size: 4, gravity: 0.05, life: 44 });
      }
    }
    refreshView();
    return;
  }
  if (unit) {
    view.cursorTile = { x: unit.x, y: unit.y };
    announce(`${unit.name} to move. Round ${state.round}, tide stage ${state.tideStage}.`);
  }
  refreshView();
  if (unit && (unit.side === 'storm' || autoplay)) scheduleAiTurn();
}

function advanceWithTideWatch() {
  const before = state.tideStage;
  advanceTurn(state);
  if (state.tideStage > before) {
    playTideSound();
    playSplashSound();
    startSurge(view.fx);
    addTrauma(view.fx, 0.32);
    // Spray off every unit the new band of sea just caught.
    for (const u of state.units) {
      if (u.alive && isFlooded(state, u.x, u.y) && heightAt(state, u.x, u.y) === state.tideStage - 1) {
        const c = tileCenter(u.x, u.y);
        burst(view.fx, c.x, c.y + 14, { count: 10, color: '#9fd4f5', speed: 2.2, size: 4, gravity: 0.16, life: 26 });
        flashUnit(view.fx, u.id);
      }
    }
  }
  afterAdvance();
}

function finishUnitTurn(delayMs) {
  busy = true;
  refreshView();
  window.setTimeout(() => { busy = false; advanceWithTideWatch(); }, delayMs);
}

// One AI turn, in two beats so the player can follow it: the spirit moves,
// pauses, then strikes. Autoplay uses the same beats for keepers.
function scheduleAiTurn() {
  if (busy || state.winner) return;
  busy = true;
  refreshView();
  window.setTimeout(() => {
    const unit = currentUnit();
    if (!unit || state.winner) { busy = false; afterAdvance(); return; }
    const plan = planUnitAction(state, unit);
    if (plan.moveTo) { applyMove(state, unit, plan.moveTo.x, plan.moveTo.y); playMoveSound(); dustForMove(unit); }
    refreshView();
    window.setTimeout(() => {
      let event = null;
      let target = null;
      if (plan.healId) {
        target = state.units.find((u) => u.id === plan.healId) ?? null;
        if (target) event = applyHeal(state, unit, target);
      } else if (plan.targetId) {
        target = state.units.find((u) => u.id === plan.targetId) ?? null;
        if (target && target.alive && canStrike(state, unit, target)) event = applyAttack(state, unit, target);
      }
      if (!event) event = applyWait(state, unit);
      floaterForEvent(event, target);
      feedbackForEvent(event, unit, target);
      checkWinner(state);
      busy = false;
      autoplaySteps += 1;
      if (autoplay && autoplaySteps > 400) { announce('Autoplay stopped: no winner after 400 turns.'); refreshView(); return; }
      advanceWithTideWatch();
    }, 360);
  }, 420);
}

function playerAttack(target) {
  const unit = currentUnit();
  const event = applyAttack(state, unit, target);
  floaterForEvent(event, target);
  feedbackForEvent(event, unit, target);
  checkWinner(state);
  if (state.winner) { afterAdvance(); return; }
  finishUnitTurn(480);
}

function playerHeal(target) {
  const unit = currentUnit();
  const event = applyHeal(state, unit, target);
  floaterForEvent(event, target);
  feedbackForEvent(event, unit, target);
  finishUnitTurn(480);
}

function pressTile(tile) {
  unlockAudio();
  if (state.winner) { restartGame(); return; }
  if (!tile || busy) return;
  const unit = currentUnit();
  if (!unit || unit.side !== 'keeper' || autoplay) {
    const occ = unitAt(state, tile.x, tile.y);
    if (occ) { inspectedOverride = occ; refreshView(); }
    return;
  }
  const occupant = unitAt(state, tile.x, tile.y);
  if (occupant && occupant.id !== unit.id) {
    if (canStrike(state, unit, occupant) && !unit.hasActed) { playerAttack(occupant); return; }
    if (healTargets(state, unit).some((t) => t.id === occupant.id) && !unit.hasActed) { playerHeal(occupant); return; }
    inspectedOverride = occupant;
    refreshView();
    return;
  }
  if (!unit.hasMoved && view.moveTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
    applyMove(state, unit, tile.x, tile.y);
    playMoveSound();
    dustForMove(unit);
    inspectedOverride = null;
    refreshView();
    return;
  }
  if (occupant && occupant.id === unit.id) playSelectSound();
}

function pressButton(px, py) {
  for (const b of view.buttons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (!b.enabled) return true;
      if (b.id === 'wait') {
        const unit = currentUnit();
        if (unit && unit.side === 'keeper' && !busy && !state.winner) {
          applyWait(state, unit);
          finishUnitTurn(200);
        }
      } else if (b.id === 'restart') restartGame();
      return true;
    }
  }
  return false;
}

function restartGame() {
  state = createGame(seed);
  inspectedOverride = null;
  busy = false;
  autoplaySteps = 0;
  view.floaters = [];
  view.fx = createEffects();
  endFxFired = false;
  const unit = currentUnit();
  if (unit) view.cursorTile = { x: unit.x, y: unit.y };
  announce('A new watch begins. The storm reaches the rock.');
  refreshView();
  // The fastest spirit moves first, so a fresh game may open on the storm.
  if (autoplay || (currentUnit() && currentUnit().side === 'storm')) scheduleAiTurn();
}

function handleKey(key) {
  const unit = currentUnit();
  if (key === 'r' || key === 'R') { restartGame(); return true; }
  if (key === 'm' || key === 'M') {
    unlockAudio();
    announce(toggleMuted() ? 'Sound off.' : 'Sound on.');
    return true;
  }
  if (!view.cursorTile && unit) view.cursorTile = { x: unit.x, y: unit.y };
  const cur = view.cursorTile ?? { x: 0, y: 0 };
  if (key === 'ArrowLeft') view.cursorTile = { x: Math.max(0, cur.x - 1), y: cur.y };
  else if (key === 'ArrowRight') view.cursorTile = { x: Math.min(7, cur.x + 1), y: cur.y };
  else if (key === 'ArrowUp') view.cursorTile = { x: cur.x, y: Math.max(0, cur.y - 1) };
  else if (key === 'ArrowDown') view.cursorTile = { x: cur.x, y: Math.min(7, cur.y + 1) };
  else if (key === 'Enter' || key === ' ') { pressTile(view.cursorTile); return true; }
  else if (key === 'w' || key === 'W') {
    if (unit && unit.side === 'keeper' && !busy && !state.winner) { applyWait(state, unit); finishUnitTurn(200); }
    return true;
  } else if (key === 'Escape') {
    if (unit) view.cursorTile = { x: unit.x, y: unit.y };
    return true;
  } else return false;
  view.hoverTile = view.cursorTile;
  refreshView();
  return true;
}

// Screenshot scenes replace the fresh game with a staged, real state.
if (sceneName && !autoplay) {
  const scene = buildScene(sceneName, seed);
  if (scene) {
    state = scene.state;
    const selected = state.units.find((u) => u.id === scene.selectedId);
    inspectedOverride = selected ?? null;
    view.hoverTile = scene.hoverTile;
    if (selected) view.cursorTile = { x: selected.x, y: selected.y };
    announce(sceneName === 'victory' ? 'VICTORY — the light holds.' : `Scene ${sceneName}.`);
  }
}

// Playtest scene: a scripted player drives the real pointer path — the
// same pressTile calls a mouse click makes — so a headless browser can play
// a whole game exactly as a person would, move by move, to the end screen.
const playtest = sceneName === 'playtest';
if (playtest) {
  window.setInterval(() => {
    if (busy || state.winner) return;
    const unit = currentUnit();
    if (!unit || unit.side !== 'keeper') return;
    const plan = planUnitAction(state, unit);
    if (!unit.hasMoved && plan.moveTo) { pressTile(plan.moveTo); return; }
    if (plan.targetId) {
      const target = state.units.find((u) => u.id === plan.targetId);
      if (target && target.alive) { pressTile({ x: target.x, y: target.y }); return; }
    }
    if (plan.healId) {
      const target = state.units.find((u) => u.id === plan.healId);
      if (target) { pressTile({ x: target.x, y: target.y }); return; }
    }
    handleKey('w');
  }, 650);
}

attachInput(canvas, {
  onHover: (tile) => { if (!frozenFrame) { view.hoverTile = tile; refreshView(); } },
  onPress: (tile, px, py) => { if (!pressButton(px, py)) pressTile(tile); },
  onKey: handleKey,
});

const first = currentUnit();
if (first && !sceneName) view.cursorTile = { x: first.x, y: first.y };
refreshView();
if (autoplay || (currentUnit() && currentUnit().side === 'storm')) scheduleAiTurn();
if (!sceneName) announce('The storm reaches the rock. A keeper to move: click a blue tile to step, then a marked enemy to strike.');

// Exposed for headless playthrough checks: the live state, nothing more.
window.__tideline = { get state() { return state; }, view };

function frame() {
  if (!frozenFrame) view.time += 1;
  // Effects and floaters age even in frozen-frame scenes: view.time is
  // what a screenshot scene pins (sprite bob, tide pulse), while the feel
  // layer — a banner landing, a floater rising — must still play out in
  // the playtest driver, whose frame is frozen the same way.
  updateEffects(view.fx);
  for (const f of view.floaters) f.age += 1;
  view.floaters = view.floaters.filter((f) => f.age <= 60);
  drawScene(ctx, state, view);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
