// Mouse and keyboard for Sunroot Garden. The canvas is one surface: render.js publishes
// the rectangles of everything clickable (beds, tool buttons, seed cards, the market and
// sleep buttons) and this module turns clicks and keys into calls on the controller that
// main.js supplies. Keyboard play is complete on its own: arrows walk a golden frame
// over the beds, Enter works the held tool, 1-8 choose a seed, Q/W/E/R choose the tool.

import { BEDS, CROPS, TOOLS } from './config.js';

/**
 * Wire a canvas to a controller with these methods:
 *   clickAt(x, y)      a click in game coordinates
 *   hoverAt(x, y)      the pointer moved, in game coordinates
 *   pressKey(action)   one of: up down left right apply sleep sell restart
 *   chooseTool(id)     a tool button's key was pressed
 *   chooseSeed(index)  a seed number key was pressed
 * Returns a detach function.
 */
export function attachInput(canvas, toGame, controller) {
  const onMove = (event) => {
    const point = toGame(event.clientX, event.clientY);
    controller.hoverAt(point.x, point.y);
  };
  const onClick = (event) => {
    const point = toGame(event.clientX, event.clientY);
    controller.clickAt(point.x, point.y);
  };
  const onKey = (event) => {
    const key = event.key;
    if (key === 'ArrowUp') { controller.pressKey('up'); event.preventDefault(); return; }
    if (key === 'ArrowDown') { controller.pressKey('down'); event.preventDefault(); return; }
    if (key === 'ArrowLeft') { controller.pressKey('left'); event.preventDefault(); return; }
    if (key === 'ArrowRight') { controller.pressKey('right'); event.preventDefault(); return; }
    if (key === 'Enter') { controller.pressKey('apply'); return; }
    if (key === ' ') { controller.pressKey('sleep'); event.preventDefault(); return; }
    const lower = key.toLowerCase();
    if (lower === 'n') { controller.pressKey('sleep'); return; }
    if (lower === 's') { controller.pressKey('sell'); return; }
    if (lower === 'p') { controller.pressKey('restart'); return; }
    const tool = TOOLS.find((t) => t.key.toLowerCase() === lower);
    if (tool) { controller.chooseTool(tool.id); return; }
    const digit = Number.parseInt(key, 10);
    if (digit >= 1 && digit <= CROPS.length) controller.chooseSeed(digit - 1);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onClick);
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onClick);
    window.removeEventListener('keydown', onKey);
  };
}

/** Move a bed cursor one step in a direction, clamped to the grid. */
export function moveCursor(cursor, direction) {
  const col = cursor % BEDS.cols;
  const row = Math.floor(cursor / BEDS.cols);
  if (direction === 'left') return row * BEDS.cols + Math.max(0, col - 1);
  if (direction === 'right') return row * BEDS.cols + Math.min(BEDS.cols - 1, col + 1);
  if (direction === 'up') return Math.max(0, row - 1) * BEDS.cols + col;
  if (direction === 'down') return Math.min(BEDS.rows - 1, row + 1) * BEDS.cols + col;
  return cursor;
}
