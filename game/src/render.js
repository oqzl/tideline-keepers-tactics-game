// render.js — everything TIDELINE KEEPERS draws, and nothing else. It reads
// the state engine.js keeps and the view main.js passes in (selection, hover,
// highlights, preview, floaters) and paints one frame on the canvas. It never
// changes the game. Layout: a header with the turn-order bar, the 8x8 rock on
// the left, the inspected unit and the battle log on the right, and a strip
// under the board with the objective and the controls.

import { COLS, ROWS, LIGHTHOUSE_TILE } from './config.js';
import {
  heightAt, isFlooded, willFloodNext, turnOrder, activeUnit, roundsUntilTide,
} from './engine.js';
import { spriteFor } from './sprites.js';
import { shakeOffset, flashAlpha, lungeOffset, easeOutBack } from './effects.js';

export const VIEW_WIDTH = 1200;
export const VIEW_HEIGHT = 760;
export const TILE = 66;
export const BOARD_X = 28;
export const BOARD_Y = 88;
const PANEL_X = 584;
const PANEL_W = VIEW_WIDTH - PANEL_X - 24;

const ROCK_FILL = ['#c9b18a', '#a8a29a', '#8d9299', '#d7dde3'];
const SIDE_COLOR = { keeper: '#f2c14e', storm: '#b388ff' };
const CLASS_COLOR = {
  warden: '#2a9d8f', archer: '#5a9367', tidecaller: '#3d7bc4', lantern: '#e0a458',
  wisp: '#8e6cc8', spark: '#e6c93f', brute: '#5b6472',
};

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}
export function tileCenter(x, y) {
  return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSea(ctx, view) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  g.addColorStop(0, '#173f5f');
  g.addColorStop(1, '#0d2438');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  const t = view.time * 0.02;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    const y = 664 + i * 20;
    for (let x = 580; x <= VIEW_WIDTH; x += 24) {
      const yy = y + Math.sin(x * 0.03 + t + i) * 3;
      if (x === 580) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawHeader(ctx, state, view) {
  ctx.fillStyle = 'rgba(6, 20, 32, 0.85)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 72);
  ctx.fillStyle = '#f5eeda';
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIDELINE KEEPERS', 24, 26);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#bcd3e4';
  ctx.fillText('Hold the lighthouse rock until the storm breaks.', 24, 52);

  // The turn-order bar: the whole living order, starting with whoever acts
  // now, so the player can always read who moves next at a glance.
  const order = turnOrder(state);
  const active = activeUnit(state);
  const start = Math.max(0, order.findIndex((u) => active && u.id === active.id));
  const rotated = [...order.slice(start), ...order.slice(0, start)];
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#8fb4cc';
  ctx.fillText('TURN ORDER', 330, 14);
  rotated.slice(0, 10).forEach((u, i) => {
    const cx = 348 + i * 44;
    const cy = 44;
    ctx.beginPath();
    ctx.arc(cx, cy, i === 0 ? 17 : 14, 0, Math.PI * 2);
    ctx.fillStyle = CLASS_COLOR[u.cls];
    ctx.fill();
    ctx.lineWidth = i === 0 ? 3 : 1.5;
    ctx.strokeStyle = i === 0 ? '#ffd94d' : SIDE_COLOR[u.side];
    ctx.stroke();
    // The chip carries the unit's own pixel sprite, not a letter, so the
    // order bar reads in the same art as the board.
    const spr = spriteFor(u.cls);
    const sh = i === 0 ? 26 : 21;
    const sw = sh * (spr.w / spr.h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.canvas, cx - sw / 2, cy - sh / 2 - 1, sw, sh);
  });

  // Round and tide readout, with the surge warning the plan depends on.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f5eeda';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`Round ${state.round}`, VIEW_WIDTH - 24, 24);
  ctx.font = '13px system-ui, sans-serif';
  const until = roundsUntilTide(state);
  ctx.fillStyle = state.tideStage >= 3 ? '#bcd3e4' : (until === 1 ? '#ff9d5c' : '#bcd3e4');
  const tideText = state.tideStage >= 3
    ? 'The tide can rise no higher'
    : `Tide stage ${state.tideStage} — rises in ${until} round${until === 1 ? '' : 's'}`;
  ctx.fillText(tideText, VIEW_WIDTH - 24, 50);
  ctx.textAlign = 'left';
}

function drawTileBase(ctx, state, x, y, view) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const h = heightAt(state, x, y);
  ctx.fillStyle = ROCK_FILL[h];
  ctx.fillRect(px, py, TILE, TILE);
  // A stepped edge on the south and east faces gives the rock its height.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(px, py + TILE - 6, TILE, 6);
  ctx.fillRect(px + TILE - 6, py, 6, TILE);
  ctx.strokeStyle = 'rgba(20, 30, 40, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.fillStyle = 'rgba(20, 30, 40, 0.55)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(String(h), px + 5, py + 11);

  if (isFlooded(state, x, y)) {
    ctx.fillStyle = 'rgba(28, 96, 160, 0.78)';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190, 225, 255, 0.5)';
    ctx.lineWidth = 1.5;
    const off = (view.time * 0.05 + x * 7 + y * 13) % 16;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.arc(px + 12 + r * 20 + off * 0.3, py + 18 + r * 16, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else if (willFloodNext(state, x, y)) {
    // The warning the whole game turns on: amber hatch and a surge mark on
    // every tile the next tide will take, shown a full cycle ahead. The
    // pulse breathes on view.time (two insets beating against each other)
    // so a frozen screenshot scene still shows the warning at full read.
    const pulse = 0.5 + 0.5 * Math.sin(view.time * 0.12);
    ctx.fillStyle = `rgba(255, 140, 40, ${0.15 + 0.13 * pulse})`;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = '#ff8c28';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = `rgba(255, 190, 90, ${0.35 + 0.55 * pulse})`;
    ctx.lineWidth = 1.5;
    const inset = 6 + Math.round(pulse * 3);
    ctx.strokeRect(px + inset, py + inset, TILE - inset * 2, TILE - inset * 2);
    ctx.fillStyle = '#ff8c28';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('~', px + TILE - 12, py + TILE - 8);
    ctx.textAlign = 'left';
  }
}

function drawLighthouse(ctx, view) {
  const { x, y } = tileCenter(LIGHTHOUSE_TILE.x, LIGHTHOUSE_TILE.y);
  const spr = spriteFor('lighthouse');
  // A soft halo behind the lamp, breathing on view.time, then the pixel
  // tower itself, footed on its tile and standing proud of the top edge.
  const glow = 15 + Math.sin(view.time * 0.08) * 3;
  const grad = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, glow + 14);
  grad.addColorStop(0, 'rgba(255, 217, 77, 0.5)');
  grad.addColorStop(1, 'rgba(255, 217, 77, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - glow - 16, y - 26 - glow - 16, (glow + 16) * 2, (glow + 16) * 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr.canvas, x - spr.w / 2, y + TILE / 2 - 4 - spr.h);
}

function drawHighlights(ctx, view) {
  for (const t of view.moveTiles) {
    const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
    ctx.fillStyle = 'rgba(64, 200, 235, 0.38)';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  for (const t of view.rangeTiles) {
    const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
    ctx.fillStyle = 'rgba(235, 70, 60, 0.16)';
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(235, 70, 60, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  for (const t of view.targetTiles) {
    const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
    ctx.strokeStyle = '#ff5147';
    ctx.lineWidth = 3;
    const c = 12;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
    ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
    ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
    ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
    ctx.stroke();
  }
  if (view.hoverTile) {
    const px = BOARD_X + view.hoverTile.x * TILE, py = BOARD_Y + view.hoverTile.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }
  if (view.cursorTile) {
    const px = BOARD_X + view.cursorTile.x * TILE, py = BOARD_Y + view.cursorTile.y * TILE;
    ctx.strokeStyle = '#ffd94d';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
  }
}

// One unit, drawn as its pixel sprite from sprites.js: a cloaked keeper
// or a storm spirit, each class with its own silhouette and palette so the
// board reads without any text. Storm spirits hover (a slow bob, no feet
// on the rock); keepers stand, breathing a single pixel. A unit that was
// just struck flashes its white silhouette, and one that just struck
// lunges toward its target — both read from view.fx, both visual only.
function drawUnitFigure(ctx, unit, cx, cy, view) {
  const spr = spriteFor(unit.cls);
  const fx = view.fx;
  const lunge = fx ? lungeOffset(fx, unit.id) : { x: 0, y: 0 };
  const bob = unit.side === 'storm'
    ? Math.sin(view.time * 0.15 + unit.id) * 2.5
    : Math.sin(view.time * 0.07 + unit.id * 1.7) * 1;
  const x = cx + lunge.x;
  const groundY = cy + 26 + lunge.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr.canvas, Math.round(x - spr.w / 2), Math.round(groundY - spr.h + bob));
  const alpha = fx ? flashAlpha(fx, unit.id) : 0;
  if (alpha > 0) {
    const white = spriteFor(unit.cls, true);
    ctx.globalAlpha = alpha;
    ctx.drawImage(white.canvas, Math.round(x - white.w / 2), Math.round(groundY - white.h + bob));
    ctx.globalAlpha = 1;
  }
}

function drawUnit(ctx, state, unit, view) {
  const { x: cx, y: cy } = tileCenter(unit.x, unit.y);
  const active = activeUnit(state);
  if (active && unit.id === active.id && !state.winner) {
    ctx.beginPath();
    ctx.arc(cx, cy, 27 + Math.sin(view.time * 0.15) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.strokeStyle = SIDE_COLOR[unit.side];
  ctx.lineWidth = 2;
  ctx.stroke();
  drawUnitFigure(ctx, unit, cx, cy, view);
  // HP bar and number, so a glance sorts the hurt from the whole.
  const w = 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - w / 2, cy - 34, w, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#7dd069' : '#e5534b';
  ctx.fillRect(cx - w / 2 + 1, cy - 33, (w - 2) * (unit.hp / unit.maxHp), 4);
  ctx.fillStyle = '#fff';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, cy + 33);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawPanel(ctx, state, view) {
  const x = PANEL_X;
  roundRect(ctx, x, BOARD_Y, PANEL_W, 300, 10);
  ctx.fillStyle = 'rgba(8, 24, 38, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 210, 0.35)';
  ctx.stroke();
  const unit = view.inspectedUnit;
  ctx.fillStyle = '#f5eeda';
  ctx.font = '700 19px Georgia, serif';
  if (!unit) {
    ctx.fillText('The rock', x + 18, BOARD_Y + 30);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#bcd3e4';
    wrapText(ctx, view.hint, x + 18, BOARD_Y + 62, PANEL_W - 36, 20);
    return;
  }
  ctx.fillText(unit.name, x + 18, BOARD_Y + 30);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = SIDE_COLOR[unit.side];
  ctx.fillText(unit.side === 'keeper' ? 'Keeper of the light' : 'Spirit of the storm', x + 18, BOARD_Y + 52);
  ctx.fillStyle = '#dbe7f0';
  const range = unit.range + (heightAt(state, unit.x, unit.y) >= 2 ? 1 : 0);
  const lines = [
    `HP ${unit.hp} / ${unit.maxHp}      Move ${unit.move}`,
    `Attack ${unit.attack}   Range ${unit.minRange === range ? range : `${unit.minRange}-${range}`}${unit.heal ? `   Mend ${unit.heal}` : ''}`,
    `Stands on height ${heightAt(state, unit.x, unit.y)}${heightAt(state, unit.x, unit.y) >= 2 ? ' — high rock: range +1' : ''}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 18, BOARD_Y + 82 + i * 22));
  if (willFloodNext(state, unit.x, unit.y) && !isFlooded(state, unit.x, unit.y)) {
    ctx.fillStyle = '#ff9d5c';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('This rock floods when the tide rises!', x + 18, BOARD_Y + 148);
  } else if (isFlooded(state, unit.x, unit.y)) {
    ctx.fillStyle = '#ff9d5c';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('Standing in the sea — it drains 2 HP a turn.', x + 18, BOARD_Y + 148);
  }

  if (view.preview) {
    const p = view.preview;
    roundRect(ctx, x + 14, BOARD_Y + 162, PANEL_W - 28, 80, 8);
    ctx.fillStyle = 'rgba(120, 30, 24, 0.55)';
    ctx.fill();
    ctx.strokeStyle = '#ff8a7a';
    ctx.stroke();
    ctx.fillStyle = '#ffe9e4';
    ctx.font = '700 15px system-ui, sans-serif';
    if (p.kind === 'heal') {
      ctx.fillText(`Mend ${p.targetName}: +${p.amount} HP`, x + 26, BOARD_Y + 188);
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('Certain — the lamp does not miss.', x + 26, BOARD_Y + 212);
    } else {
      ctx.fillText(`${p.attackerName} -> ${p.targetName}: ${p.damage} damage`, x + 26, BOARD_Y + 188);
      ctx.font = '13px system-ui, sans-serif';
      const hit = p.ranged ? `${Math.round(p.hitChance * 100)}% to hit — the gale may blow it wide` : 'Certain hit — steel in reach';
      const kill = p.willKill ? (p.ranged ? ' — a killing blow if it lands' : ' — this strike ends it') : '';
      ctx.fillText(`${hit}${kill}`, x + 26, BOARD_Y + 212);
      if (p.highGround) ctx.fillText('High rock extends the shot.', x + 26, BOARD_Y + 230);
    }
  } else {
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillStyle = '#bcd3e4';
    wrapText(ctx, view.hint, x + 18, BOARD_Y + 182, PANEL_W - 36, 20);
  }

  // Buttons the mouse can press; input.js reports clicks in these rects.
  view.buttons.length = 0;
  const by = BOARD_Y + 256;
  const defs = [
    { id: 'wait', label: 'Wait (W)', enabled: view.isPlayerTurn },
    { id: 'restart', label: 'Restart (R)', enabled: true },
  ];
  defs.forEach((d, i) => {
    const bx = x + 14 + i * 150;
    roundRect(ctx, bx, by, 138, 32, 7);
    ctx.fillStyle = d.enabled ? '#274b63' : 'rgba(39, 75, 99, 0.4)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 200, 230, 0.5)';
    ctx.stroke();
    ctx.fillStyle = d.enabled ? '#eaf3fa' : '#7e97a8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, bx + 69, by + 17);
    ctx.textAlign = 'left';
    view.buttons.push({ id: d.id, x: bx, y: by, w: 138, h: 32, enabled: d.enabled });
  });
}

function drawLog(ctx, state) {
  const x = PANEL_X;
  const y = BOARD_Y + 316;
  roundRect(ctx, x, y, PANEL_W, 332, 10);
  ctx.fillStyle = 'rgba(8, 24, 38, 0.75)';
  ctx.fill();
  ctx.fillStyle = '#8fb4cc';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('WHAT HAPPENED', x + 16, y + 20);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#d7e5ef';
  const lines = state.log.slice(-9);
  lines.forEach((line, i) => {
    ctx.globalAlpha = 0.45 + 0.55 * ((i + 1) / lines.length);
    wrapText(ctx, line, x + 16, y + 44 + i * 32, PANEL_W - 32, 15);
  });
  ctx.globalAlpha = 1;
}

// The strip under the board: what winning means and how to play, in the
// board's own frame so a screenshot carries the rules with it.
function drawFooter(ctx, state) {
  const x = BOARD_X;
  const y = BOARD_Y + ROWS * TILE + 12;
  roundRect(ctx, x, y, COLS * TILE, 108, 10);
  ctx.fillStyle = 'rgba(8, 24, 38, 0.75)';
  ctx.fill();
  ctx.fillStyle = '#f5eeda';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText('Scatter all 6 storm spirits before the keepers fall.', x + 16, y + 24);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#bcd3e4';
  ctx.fillText('Click a blue tile to step, then a marked spirit to strike. W: wait. R: restart.', x + 16, y + 50);
  ctx.fillText('Keyboard: arrows move the gold cursor, Enter acts, Esc returns to the keeper. M: sound on/off.', x + 16, y + 72);
  ctx.fillStyle = '#ff9d5c';
  ctx.fillText('Amber rock floods at the next tide — standing in the surge costs 4 HP.', x + 16, y + 94);
}

function drawFloaters(ctx, view) {
  for (const f of view.floaters) {
    const { x, y } = tileCenter(f.x, f.y);
    // Number pops: in with an easeOutBack overshoot, up and out over a
    // second, with a dark outline so the number reads over any tile.
    const pop = easeOutBack(Math.min(1, f.age / 9));
    const size = Math.max(8, Math.round(19 * pop));
    ctx.globalAlpha = Math.max(0, 1 - f.age / 60);
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const fy = y - 34 - f.age * 0.7;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8, 16, 24, 0.85)';
    ctx.strokeText(f.text, x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, fy);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

// Pixel-square particles from effects.js: sparks off a hit, spray off a
// splash, embers off a kill. Hard squares, like the sprites.
function drawParticles(ctx, view) {
  if (!view.fx) return;
  for (const p of view.fx.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// The surge, in the frames right after the tide rises: a foam-fronted
// band of sea sweeping up the board from the south edge. Driven purely by
// fx.surgeAge, so it plays once per rise and is gone by the next turn.
function drawSurge(ctx, view) {
  const fx = view.fx;
  if (!fx || fx.surgeAge > 42) return;
  const k = fx.surgeAge / 42;
  const frontY = BOARD_Y + ROWS * TILE + 30 - k * (ROWS * TILE + 60);
  const grad = ctx.createLinearGradient(0, frontY, 0, BOARD_Y + ROWS * TILE);
  grad.addColorStop(0, 'rgba(120, 200, 245, 0)');
  grad.addColorStop(0.25, 'rgba(46, 130, 190, 0.4)');
  grad.addColorStop(1, 'rgba(28, 96, 160, 0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD_X, frontY, COLS * TILE, BOARD_Y + ROWS * TILE - frontY);
  ctx.strokeStyle = `rgba(230, 248, 255, ${0.85 * (1 - k * 0.5)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = BOARD_X; x <= BOARD_X + COLS * TILE; x += 16) {
    const yy = frontY + Math.sin(x * 0.05 + view.time * 0.3) * 3;
    if (x === BOARD_X) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.stroke();
}

function drawEndOverlay(ctx, state, view) {
  // The banner lands with an easeOutBack pop and the dim fades in under
  // it; a frozen victory scene (bannerAge long past) shows the rest state.
  const age = view.fx ? view.fx.bannerAge : 999;
  ctx.fillStyle = `rgba(5, 14, 24, ${0.72 * Math.min(1, age / 16)})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const won = state.winner === 'keepers';
  const scale = easeOutBack(Math.min(1, age / 18));
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, 282);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd94d' : '#ff7a6b';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText(won ? 'THE LIGHT HOLDS' : 'THE LIGHT GOES OUT', 0, 18);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf3fa';
  ctx.font = '19px Georgia, serif';
  const survivors = state.units.filter((u) => u.side === 'keeper' && u.alive).length;
  ctx.fillText(
    won
      ? `The storm is scattered in round ${state.round}. ${survivors} of 4 keepers still stand.`
      : `The keepers fell in round ${state.round}. The tide takes the rock.`,
    VIEW_WIDTH / 2, 348,
  );
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#bcd3e4';
  ctx.fillText('Click anywhere or press R to play again.', VIEW_WIDTH / 2, 392);
  ctx.textAlign = 'left';
}

// The one entry point: paint the whole frame for the given view. The
// world is painted through the trauma shake's camera offset (visual only
// — the offset never touches a tile, a unit or a click); the end banner
// is painted unshaken so the result lands steady.
export function drawScene(ctx, state, view) {
  drawSea(ctx, view);
  const off = view.fx ? shakeOffset(view.fx) : { x: 0, y: 0 };
  ctx.save();
  ctx.translate(off.x, off.y);
  drawHeader(ctx, state, view);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTileBase(ctx, state, x, y, view);
  drawHighlights(ctx, view);
  drawSurge(ctx, view);
  drawLighthouse(ctx, view);
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, state, u, view);
  drawParticles(ctx, view);
  drawFloaters(ctx, view);
  drawPanel(ctx, state, view);
  drawLog(ctx, state);
  drawFooter(ctx, state);
  ctx.restore();
  if (state.winner) drawEndOverlay(ctx, state, view);
}
