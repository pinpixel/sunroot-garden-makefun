// Sunroot Garden's boot and game loop: it owns the canvas, the view state (which screen,
// which bed the gardener stands at) and the answering of every action with a sound and a
// burst of particles at once — planting, watering and harvesting must feel instant.
// The rules live in world.js, the pictures in render.js, the controls in input.js.

import { CROPS, FIELD } from './config.js';
import { attachInput, moveCursor } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createFx, drawGame, panelRects, plotAtPoint, plotRect } from './render.js';
import { stageShot } from './shots.js';
import { sounds } from './audio.js';
import {
  EVENT_BUY, EVENT_CLEAR, EVENT_DENIED, EVENT_GROW, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT,
  EVENT_SELL, EVENT_WATER, EVENT_WITHER, World,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const query = new URLSearchParams(location.search);
const shotName = query.get('shot');
const seed = Number.parseInt(query.get('seed') ?? '1', 10) || 1;

const world = new World(seed);
const fx = createFx();
const view = { world, screen: SCREEN_TITLE, hover: -1, cursor: 0, time: 0, fx, pouring: false };
let pourUntil = 0;
let lastMessage = '';

if (shotName !== null) {
  const staged = stageShot(shotName, world);
  view.screen = staged.screen;
  view.hover = staged.hover;
  view.cursor = staged.hover >= 0 ? staged.hover : 0;
  view.pouring = staged.pouring;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(FIELD.width * scale * dpr);
  canvas.height = Math.round(FIELD.height * scale * dpr);
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}

function toGame(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

function announce() {
  if (world.message !== lastMessage) {
    lastMessage = world.message;
    status.textContent = world.message;
  }
}

function answerEvents(events, index) {
  const rect = index >= 0 ? plotRect(index) : null;
  const cx = rect ? rect.x + rect.w / 2 : FIELD.width / 2;
  const cy = rect ? rect.y + rect.h / 2 : FIELD.height / 2;
  if (events & EVENT_PLANT) { sounds.plant(); fx.burst('leaf', cx, cy, 8); }
  if (events & EVENT_WATER) { sounds.water(); fx.burst('water', cx, cy - 10, 16); pourUntil = performance.now() + 420; }
  if (events & EVENT_HARVEST) { sounds.harvest(); fx.burst('sparkle', cx, cy, 12); }
  if (events & EVENT_CLEAR) { sounds.clear(); fx.burst('leaf', cx, cy, 6); }
  if (events & EVENT_BUY) sounds.buy();
  if (events & EVENT_SELL) { sounds.sell(); fx.burst('coin', 1060, 600, 14); }
  if (events & EVENT_GROW) sounds.grow();
  if (events & EVENT_WITHER) sounds.wither();
  if (events & EVENT_DENIED) sounds.denied();
  announce();
}

function applyTool(index) {
  if (index < 0 || world.over) return;
  view.cursor = index;
  let events = 0;
  if (world.tool === 'plant') events = world.plant(index);
  else if (world.tool === 'water') events = world.water(index);
  else if (world.tool === 'harvest') events = world.harvest(index);
  else events = world.clear(index);
  answerEvents(events, index);
}

function doSleep() {
  if (world.over) return;
  const events = world.sleep();
  answerEvents(events, -1);
  if (events & EVENT_OVER) {
    view.screen = SCREEN_OVER;
    if (world.won) sounds.win();
  } else {
    sounds.day();
  }
}

function doSell() {
  answerEvents(world.sellBasket(), -1);
}

function restart() {
  world.reset(Math.floor(Math.random() * 1e9) + 1);
  view.screen = SCREEN_PLAY;
  view.cursor = 0;
  announce();
}

const controller = {
  hoverAt(x, y) {
    view.hover = plotAtPoint(x, y);
  },
  clickAt(x, y) {
    if (view.screen === SCREEN_TITLE) { view.screen = SCREEN_PLAY; sounds.day(); return; }
    if (view.screen === SCREEN_OVER) { restart(); return; }
    const rects = panelRects();
    for (const [toolId, r] of Object.entries(rects.tools)) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { world.tool = toolId; sounds.buy(); return; }
    }
    for (const [cropId, r] of Object.entries(rects.seeds)) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (world.seeds[cropId] > 0 || world.selectedSeed !== cropId) {
          world.selectedSeed = cropId;
          world.tool = 'plant';
          sounds.buy();
        } else {
          answerEvents(world.buySeed(cropId), -1);
        }
        return;
      }
    }
    if (x >= rects.sell.x && x <= rects.sell.x + rects.sell.w && y >= rects.sell.y && y <= rects.sell.y + rects.sell.h) { doSell(); return; }
    if (x >= rects.sleep.x && x <= rects.sleep.x + rects.sleep.w && y >= rects.sleep.y && y <= rects.sleep.y + rects.sleep.h) { doSleep(); return; }
    applyTool(plotAtPoint(x, y));
  },
  pressKey(action) {
    if (view.screen === SCREEN_TITLE) { view.screen = SCREEN_PLAY; return; }
    if (view.screen === SCREEN_OVER) { if (action === 'restart') restart(); return; }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      view.cursor = moveCursor(view.cursor, action);
    } else if (action === 'apply') applyTool(view.cursor);
    else if (action === 'sleep') doSleep();
    else if (action === 'sell') doSell();
    else if (action === 'restart') restart();
  },
  chooseTool(toolId) {
    if (view.screen === SCREEN_PLAY) world.tool = toolId;
  },
  chooseSeed(index) {
    if (view.screen !== SCREEN_PLAY) return;
    world.selectedSeed = CROPS[index].id;
    world.tool = 'plant';
  },
};

attachInput(canvas, toGame, controller);
window.addEventListener('resize', fitCanvas);
fitCanvas();
announce();

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  view.time = shotName !== null ? 2.35 : stamp / 1000;
  view.pouring = view.pouring || stamp < pourUntil;
  if (shotName === null && stamp >= pourUntil) view.pouring = false;
  fx.update(dt);
  drawGame(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
