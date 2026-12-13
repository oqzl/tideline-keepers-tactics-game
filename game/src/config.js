// config.js — the fixed facts of TIDELINE KEEPERS: the rock, the tide table and
// the two forces. Nothing here changes while a game runs; engine.js owns that.

// The board is one 8x8 patch of rock in front of the lighthouse.
export const COLS = 8;
export const ROWS = 8;

// Height of every tile, row by row from the north edge. 0 is shore that the
// first tide takes, 3 is the high rock that never floods. Where a unit stands
// decides its range and whether the sea reaches it, so the map is the game.
export const HEIGHT_MAP = [
  [2, 2, 3, 3, 2, 1, 1, 0],
  [2, 3, 3, 2, 1, 1, 0, 0],
  [1, 2, 2, 2, 1, 0, 0, 1],
  [1, 1, 2, 1, 1, 0, 1, 1],
  [0, 1, 1, 1, 2, 1, 1, 0],
  [0, 0, 1, 2, 2, 2, 1, 0],
  [1, 0, 1, 1, 2, 3, 2, 1],
  [0, 0, 1, 1, 2, 2, 1, 0],
];

// The lighthouse stands off the north-east corner; its tile is high rock.
export const LIGHTHOUSE_TILE = { x: 3, y: 0 };

// The tide rises at the end of every third round. Each rise floods one more
// band of height: rise 1 takes height 0, rise 2 takes height 1, rise 3 takes
// height 2. Only the height-3 rock is dry at the end, and by then the fight
// should already be decided.
export const ROUNDS_PER_TIDE = 3;
export const FLOOD_DAMAGE = 4; // dealt once, the moment a tile goes under
export const DROWN_DAMAGE = 2; // dealt at the start of a turn spent in the sea

// A unit standing on rock of height 2 or more shoots one tile farther.
export const HIGH_GROUND_HEIGHT = 2;
export const HIGH_GROUND_RANGE_BONUS = 1;

// Ranged attacks can be blown off course by the gale; melee never misses.
export const RANGED_HIT_CHANCE = 0.85;

// Unit classes. silhouette names the drawing render.js gives the class, so the
// two forces read apart at a glance: cloaked keepers, crackling storm spirits.
export const UNIT_CLASSES = {
  warden:    { name: 'Warden Bram',   title: 'Warden',     side: 'keeper', hp: 18, move: 4, minRange: 1, range: 1, attack: 6, speed: 5, silhouette: 'sword' },
  archer:    { name: 'Archer Yuna',   title: 'Archer',     side: 'keeper', hp: 12, move: 3, minRange: 2, range: 3, attack: 5, speed: 7, silhouette: 'bow' },
  tidecaller:{ name: 'Caller Sef',    title: 'Tidecaller', side: 'keeper', hp: 13, move: 3, minRange: 1, range: 2, attack: 5, speed: 6, silhouette: 'spear' },
  lantern:   { name: 'Lantern Mira',  title: 'Lantern',    side: 'keeper', hp: 14, move: 3, minRange: 1, range: 2, attack: 3, speed: 4, silhouette: 'lantern', heal: 6 },
  wisp:      { name: 'Storm Wisp',    title: 'Wisp',       side: 'storm',  hp: 11, move: 4, minRange: 1, range: 1, attack: 4, speed: 6, silhouette: 'wisp' },
  spark:     { name: 'Gale Spark',    title: 'Spark',      side: 'storm',  hp: 9,  move: 3, minRange: 1, range: 2, attack: 5, speed: 8, silhouette: 'spark' },
  brute:     { name: 'Tempest Brute', title: 'Brute',      side: 'storm',  hp: 20, move: 3, minRange: 1, range: 1, attack: 7, speed: 2, silhouette: 'brute' },
};

// Where each force starts. Keepers hold the high west rock around the light;
// the storm comes ashore from the low east and south edges.
export const KEEPER_DEPLOYMENT = [
  { cls: 'warden', x: 2, y: 2 },
  { cls: 'archer', x: 1, y: 1 },
  { cls: 'tidecaller', x: 3, y: 3 },
  { cls: 'lantern', x: 2, y: 4 },
];
export const STORM_DEPLOYMENT = [
  { cls: 'spark', x: 6, y: 1 },
  { cls: 'wisp', x: 7, y: 3 },
  { cls: 'wisp', x: 6, y: 5 },
  { cls: 'spark', x: 5, y: 7 },
  { cls: 'wisp', x: 7, y: 6 },
  { cls: 'brute', x: 4, y: 6 },
];
