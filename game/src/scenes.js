// scenes.js — named, reproducible board states for screenshots and tests.
// ?scene=cover, ?scene=tide, ?scene=battle and ?scene=victory each build a
// real game state with the engine's own pieces (units moved, hurt and drowned
// by hand here, never by a picture editor), so a screenshot is always a true
// render of the game. ?scene=autoplay starts a plain game main.js plays out.

import { createGame, turnOrder } from './engine.js';

function place(state, cls, nth, x, y, hp) {
  const unit = state.units.filter((u) => u.cls === cls)[nth];
  unit.x = x; unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}
function focusOn(state, unit) {
  const order = turnOrder(state);
  state.turnPos = Math.max(0, order.findIndex((u) => u.id === unit.id));
  return unit;
}

function buildCoverScene(seed) {
  const state = createGame(seed);
  state.round = 4;
  state.tideStage = 1; // the shore (height 0) is already under water
  place(state, 'archer', 0, 2, 1, 12);
  place(state, 'warden', 0, 3, 3, 14);
  place(state, 'tidecaller', 0, 4, 4, 9);
  place(state, 'lantern', 0, 3, 5, 14);
  place(state, 'spark', 0, 5, 1, 9);
  place(state, 'spark', 1, 4, 6, 6);
  place(state, 'wisp', 0, 5, 3, 7);
  place(state, 'wisp', 1, 6, 5, 12);
  place(state, 'wisp', 2, 7, 2, 5);
  place(state, 'brute', 0, 5, 5, 16);
  state.log = [
    'The tide rises and takes the low rock.',
    'Caller Sef hits Storm Wisp for 5.',
    'Round 4 — the height-1 rock floods next. Archer Yuna holds the high rock.',
  ];
  const archer = focusOn(state, state.units.find((u) => u.cls === 'archer'));
  return { state, selectedId: archer.id, hoverTile: { x: 5, y: 1 } };
}

function buildTideScene(seed) {
  const state = createGame(seed);
  state.round = 7;
  state.tideStage = 2; // heights 0 and 1 are sea now; height 2 floods at round 9
  place(state, 'warden', 0, 4, 4, 11);
  place(state, 'archer', 0, 2, 0, 8);
  place(state, 'tidecaller', 0, 5, 6, 13);
  place(state, 'lantern', 0, 4, 5, 10);
  place(state, 'spark', 0, 6, 4, 9);
  place(state, 'spark', 1, 3, 7, 4);
  place(state, 'wisp', 0, 6, 6, 12);
  place(state, 'wisp', 1, 7, 4, 3);
  const caught = place(state, 'wisp', 2, 6, 2, 2); // caught standing in the surge
  place(state, 'brute', 0, 5, 4, 13);
  state.log = [
    'The tide rises! Storm Wisp caught in the surge (-4).',
    'Warden Bram hits Tempest Brute for 6.',
    'Round 7 — only the high rock stays dry. The keepers crowd onto it.',
  ];
  const warden = focusOn(state, state.units.find((u) => u.cls === 'warden'));
  return { state, selectedId: warden.id, hoverTile: { x: caught.x, y: caught.y } };
}

function buildBattleScene(seed) {
  const state = createGame(seed);
  state.round = 2;
  place(state, 'warden', 0, 4, 5, 18);
  place(state, 'archer', 0, 2, 1, 12);
  place(state, 'tidecaller', 0, 3, 3, 13);
  place(state, 'lantern', 0, 2, 4, 14);
  place(state, 'brute', 0, 5, 5, 14);
  place(state, 'wisp', 0, 6, 3, 10);
  place(state, 'wisp', 1, 6, 5, 12);
  place(state, 'spark', 0, 6, 1, 9);
  state.log = [
    'Archer Yuna hits Gale Spark for 5.',
    'Tempest Brute lumbers onto the mid rock. Warden Bram steps in.',
  ];
  const warden = focusOn(state, state.units.find((u) => u.cls === 'warden'));
  return { state, selectedId: warden.id, hoverTile: { x: 5, y: 5 } };
}

function buildVictoryScene(seed) {
  const state = createGame(seed);
  state.round = 8;
  state.tideStage = 2;
  place(state, 'warden', 0, 4, 4, 9);
  place(state, 'archer', 0, 2, 1, 7);
  place(state, 'tidecaller', 0, 5, 6, 12);
  place(state, 'lantern', 0, 3, 3, 14);
  for (const u of state.units) if (u.side === 'storm') { u.alive = false; u.hp = 0; }
  state.log = ['Lantern Mira mends Warden Bram for 6.', 'The last Gale Spark is scattered.'];
  state.winner = 'keepers';
  return { state, selectedId: null, hoverTile: null };
}

export function buildScene(name, seed) {
  switch (name) {
    case 'cover': return buildCoverScene(seed);
    case 'tide': return buildTideScene(seed);
    case 'battle': return buildBattleScene(seed);
    case 'victory': return buildVictoryScene(seed);
    default: return null;
  }
}
