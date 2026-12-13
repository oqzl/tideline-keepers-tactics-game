// sprites.js — hand-authored pixel art for TIDELINE KEEPERS.
// One job: hold the pixel maps and palettes for the four keeper classes,
// the three storm-spirit classes and the lighthouse, and pre-render them
// once onto offscreen canvases so render.js can blit them with drawImage
// instead of redrawing vector shapes every frame. PixelForge discipline:
// palette locked first, shadows cool toward blue, highlights warm toward
// cream, zero anti-aliasing (every cell is one hard colour or
// transparent), and sprites are only ever scaled by whole pixels
// (nearest neighbour).
//
// Map characters: '.' transparent, 'O' selective outline (cool near-black),
// 'B' body, 'D' body shadow (hue-shifted cool), 'L' body highlight
// (hue-shifted warm), 'S' skin, 'W' steel, 'G' gold / lamp glow,
// 'E' eyes and dark details, 'R' storm-red, 'C' cloud white.

export const PIXEL = 3; // one sprite cell is drawn as 3x3 canvas px

// The four keepers share one cloaked silhouette — same hood top, face and
// hem rows, so the force reads as a unit — and differ by palette and by
// the gear painted over the cloak: sword, bow, spear, or lantern.
const KEEPER_BODY = [
  '......OOOO......',
  '....OOBBBBBOO...',
  '...OBBBBBBBBBO..',
  '...OBLLBBBBDBO..',
  '...OBSSSSSSDBO..',
  '...OBSESSESDBO..',
  '...OBSSSSSSDBO..',
  '....OBBBBBBO....',
  '..OOBBBBBBBBOO..',
  '..OBLBBBBBDDBO..',
  '..OBBBBBBBBBBO..',
  '..OBBBGGGGBBBO..',
  '..OBBBBBBBBBBO..',
  '..OBDBBBBBBDBO..',
  '..OBDBB..DBDBO..',
  '..OBDBB..DBDBO..',
  '...OOO...OOO....',
  '..OOOO...OOOO...',
];

// Gear overlays: [x, y, char] cells painted over KEEPER_BODY.
const GEAR = {
  sword: [
    [13, 10, 'G'], [14, 8, 'W'], [15, 6, 'W'], [15, 4, 'W'], [14, 5, 'W'],
    [13, 9, 'W'], [12, 11, 'G'],
  ],
  bow: [
    [14, 4, 'O'], [15, 5, 'O'], [15, 7, 'O'], [15, 9, 'O'], [15, 11, 'O'],
    [14, 13, 'O'], [14, 5, 'C'], [14, 7, 'C'], [14, 9, 'C'], [14, 11, 'C'],
    [13, 8, 'W'], [14, 8, 'W'],
  ],
  spear: [
    [14, 0, 'W'], [14, 1, 'W'], [13, 2, 'W'], [15, 2, 'W'],
    [14, 3, 'G'], [14, 5, 'G'], [14, 7, 'G'], [14, 9, 'G'],
    [14, 11, 'G'], [14, 13, 'G'], [14, 15, 'G'],
  ],
  lantern: [
    [13, 7, 'O'], [13, 8, 'O'], [13, 9, 'O'],
    [12, 10, 'O'], [13, 10, 'O'], [14, 10, 'O'], [15, 10, 'O'],
    [12, 11, 'O'], [13, 11, 'G'], [14, 11, 'G'], [15, 11, 'O'],
    [12, 12, 'O'], [13, 12, 'G'], [14, 12, 'G'], [15, 12, 'O'],
    [12, 13, 'O'], [13, 13, 'O'], [14, 13, 'O'], [15, 13, 'O'],
  ],
};

const WISP = [
  '.....OOOOOO.....',
  '...OOBBBBBBOO...',
  '..OBBBBBBBBBBO..',
  '..OBLLBBBBBDBO..',
  '.OBBBBBBBBBBBBO.',
  '.OBBEEBBBEEBBBO.',
  '.OBBBBBBBBBBBBO.',
  '..OBBBBBBBBBBO..',
  '..OBDBBBBBBDBO..',
  '...OBBBBBBBBO...',
  '...OB.OBB.OBO...',
  '....O..OO..O....',
  '................',
  '................',
  '................',
  '................',
];

const SPARK = [
  '.......WW.......',
  '......WWW.......',
  '.....WW.........',
  '....WW..........',
  '...WWWW.........',
  '.....WW.........',
  '....WW..........',
  '...WW...........',
  '..OOCCCOOO......',
  '.OCCCCCCCCO.....',
  'OCCCCCCCCCCO....',
  'OCWWCCCCWWCO....',
  'OCCCCCCCCCCO....',
  '.OOOOOOOOOO.....',
  '................',
  '................',
];

const BRUTE = [
  '......OOOOOOOO........',
  '...OOOBBBBBBBBOOO.....',
  '..OBBBBBBBBBBBBBBOO...',
  '.OBLLBBBBBBBBBBBDBBO..',
  '.OBBBBBBBBBBBBBBBBBO..',
  'OBBBBBBBBBBBBBBBBBBBO.',
  'OBBRRBBBBBBBBBBRRBBBO.',
  'OBBBBBBBBBBBBBBBBBBBO.',
  '.OBBBBBBBBBBBBBBBBBO..',
  '.OBDBBBBBBBBBBBBDBBO..',
  '..OBBBBBBBBBBBBBBBO...',
  '..OOOBBBBBBBBBOOOO....',
  '....O..O....O..O......',
  '...O..O....O..O.......',
  '......................',
  '......................',
  '......................',
  '......................',
];

// The lighthouse: a banded tower with a lit lamp room, drawn over the
// north-east tile and standing proud of it.
const LIGHTHOUSE = [
  '.....OOOOOO.....',
  '....OGGGGGO.....',
  '....OGGGGGO.....',
  '....OGGGGGO.....',
  '.....OOOOOO.....',
  '....OOOOOOOO....',
  '....OWWWWWWO....',
  '....OWWWWWWO....',
  '....ORRRRRRO....',
  '....ORRRRRRO....',
  '...ORRRRRRRRO...',
  '...ORRRRRRRRO...',
  '...OWWWWWWWWO...',
  '...OWWWWWWWWO...',
  '..ORRRRRRRRRRO..',
  '..ORRRRRRRRRRO..',
  '..OWWWWWWWWWWO..',
  '..OWWWWWWWWWWO..',
  '..ORRRRRRRRRRO..',
  '..ORRRRRRRRRRO..',
  '.OWWWWWWWWWWWWO.',
  '.OWWWWWWWWWWWWO.',
  '.ORRRRRRRRRRRRO.',
  'OOOOOOOOOOOOOOOO',
];

// Per-class palettes: hue-shifted ramps locked per unit. 'O' is a cool
// near-black shared by all; body tones shift warm for L, cool for D.
export const SPRITE_DEFS = {
  warden: {
    body: KEEPER_BODY, gear: 'sword',
    palette: { O: '#1d2b2e', B: '#2a9d8f', D: '#1c6e68', L: '#7fe0cf', S: '#f2c094', E: '#26221c', W: '#dfe9f2', G: '#e8b34f', C: '#f5eeda' },
  },
  archer: {
    body: KEEPER_BODY, gear: 'bow',
    palette: { O: '#1e2b1c', B: '#5a9367', D: '#3a6644', L: '#a8dcb0', S: '#f2c094', E: '#26221c', W: '#dfe9f2', G: '#e8b34f', C: '#f5eeda' },
  },
  tidecaller: {
    body: KEEPER_BODY, gear: 'spear',
    palette: { O: '#1c2438', B: '#3d7bc4', D: '#2a5490', L: '#93c2f5', S: '#f2c094', E: '#26221c', W: '#dfe9f2', G: '#8a6a3a', C: '#f5eeda' },
  },
  lantern: {
    body: KEEPER_BODY, gear: 'lantern',
    palette: { O: '#33241a', B: '#e0a458', D: '#b57e3a', L: '#ffe08a', S: '#f2c094', E: '#26221c', W: '#dfe9f2', G: '#ffd94d', C: '#f5eeda' },
  },
  wisp: {
    body: WISP,
    palette: { O: '#2c1e4d', B: '#8e6cc8', D: '#66479e', L: '#c4a8f5', E: '#ffffff' },
  },
  spark: {
    body: SPARK,
    palette: { O: '#4d3d10', B: '#e6c93f', D: '#b57e26', L: '#ffe98a', W: '#ffe98a', C: '#eef3f7' },
  },
  brute: {
    body: BRUTE,
    palette: { O: '#232a33', B: '#5b6472', D: '#3d454f', L: '#93a2b5', R: '#ff5147' },
  },
  lighthouse: {
    body: LIGHTHOUSE,
    palette: { O: '#2b2f36', W: '#e8e2d2', R: '#c4452c', G: '#ffd94d' },
  },
};

function composeMap(def) {
  const rows = def.body.map((r) => r.split(''));
  if (def.gear) {
    for (const [x, y, ch] of GEAR[def.gear]) {
      if (rows[y] && x < rows[y].length) rows[y][x] = ch;
    }
  }
  return rows.map((r) => r.join(''));
}

function renderMap(def, white) {
  const rows = composeMap(def);
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const canvas = document.createElement('canvas');
  canvas.width = w * PIXEL;
  canvas.height = h * PIXEL;
  const g = canvas.getContext('2d');
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const colour = white ? '#ffffff' : def.palette[ch];
      if (!colour) continue;
      g.fillStyle = colour;
      g.fillRect(x * PIXEL, y * PIXEL, PIXEL, PIXEL);
    }
  }
  return { canvas, w: w * PIXEL, h: h * PIXEL };
}

// Pre-render every sprite once (plus a white silhouette of each, which
// render.js flashes over a unit on the frame it is hit). The renderer
// blits these; nothing is re-rasterised per frame.
const cache = new Map();
export function spriteFor(id, white = false) {
  const key = white ? `${id}:white` : id;
  if (!cache.has(key)) cache.set(key, renderMap(SPRITE_DEFS[id], white));
  return cache.get(key);
}
