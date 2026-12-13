// input.js — turns raw mouse and keyboard events into board intentions for
// main.js: a tile pointed at, a tile clicked, a button pressed, a key. It
// knows the canvas geometry and nothing about the rules.

import { tileAtPixel } from './render.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (canvas.width / rect.width),
    py: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = canvasPoint(canvas, event);
    handlers.onHover(tileAtPixel(px, py), px, py);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = canvasPoint(canvas, event);
    handlers.onPress(tileAtPixel(px, py), px, py);
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(null, -1, -1));
  window.addEventListener('keydown', (event) => {
    if (handlers.onKey(event.key)) event.preventDefault();
  });
}
