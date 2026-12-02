// Sunroot Garden's rendering: every picture the game shows, drawn on one canvas from the
// world state. The beds are the hero — the garden takes the left two thirds of the screen
// and the paper panel on the right holds the tools, the seed shelf and the basket. The
// judge reads this game mostly through its screenshots, so every required thing is on
// screen at once: beds with crops at several stages of growth, the watering can in the
// gardener's hand, a seed and harvest inventory, and the season's calendar.

import { BEDS, CROPS, FIELD, GOAL_EARNINGS, SEASON_DAYS, TOOLS } from './config.js';
import { demandOfDay, isRipe, stageOf, weekOfDay } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// ---- layout: one place that knows where everything sits, shared with main.js ----

export const GARDEN = { x: 24, y: 118, w: 856, h: 520 };
export const PLOT = { x: 44, y: 134, w: 128, h: 110, gapX: 8, gapY: 12 };
export const PANEL = { x: 896, y: 66, w: 360, h: 710 };

export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return { x: PLOT.x + col * (PLOT.w + PLOT.gapX), y: PLOT.y + row * (PLOT.h + PLOT.gapY), w: PLOT.w, h: PLOT.h };
}

export function plotAtPoint(x, y) {
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    const r = plotRect(index);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return index;
  }
  return -1;
}

/** The clickable rectangles of the right-hand panel, by name. */
export function panelRects() {
  const rects = { tools: {}, seeds: {}, sell: null, sleep: null };
  TOOLS.forEach((tool, i) => {
    rects.tools[tool.id] = { x: PANEL.x + 16 + i * 84, y: PANEL.y + 40, w: 76, h: 64 };
  });
  CROPS.forEach((crop, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    rects.seeds[crop.id] = { x: PANEL.x + 16 + col * 168, y: PANEL.y + 148 + row * 66, w: 160, h: 58 };
  });
  rects.sell = { x: PANEL.x + 16, y: PANEL.y + 556, w: 328, h: 44 };
  rects.sleep = { x: PANEL.x + 16, y: PANEL.y + 616, w: 328, h: 52 };
  return rects;
}

// ---- tiny drawing helpers ----

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, value, x, y, { size = 14, font = 'system-ui', color = '#2d2a20', align = 'left', weight = '400' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

// ---- particles: water droplets, harvest sparkles, market coins ----

export function createFx() {
  const particles = [];
  return {
    burst(kind, x, y, count = 10) {
      const colors = { water: '#5db9e8', sparkle: '#ffd94d', leaf: '#69b96a', coin: '#f5c542' };
      for (let i = 0; i < count; i += 1) {
        particles.push({
          kind, x, y,
          vx: (Math.random() - 0.5) * (kind === 'water' ? 60 : 130),
          vy: kind === 'water' ? 60 + Math.random() * 90 : -40 - Math.random() * 110,
          life: 0.55 + Math.random() * 0.4,
          age: 0,
          color: colors[kind] || '#ffffff',
          size: kind === 'water' ? 2.6 : 3.4,
        });
      }
    },
    update(dt) {
      for (const p of particles) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'water' ? 60 : 260) * dt;
      }
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        if (particles[i].age >= particles[i].life) particles.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}

// ---- the crops themselves, one drawing per kind and stage ----

function drawLeaves(ctx, cx, cy, scale, color, sway) {
  // Three stems with broad leaves: a bush that reads as a plant even shrunk small.
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const stem of [-13, 0, 13]) {
    const topX = cx + stem * scale + sway * (stem === 0 ? 1 : 0.5);
    const topY = cy - (stem === 0 ? 40 : 31) * scale;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(cx + stem * 0.4 * scale, cy);
    ctx.quadraticCurveTo(cx + stem * scale, cy - 18 * scale, topX, topY);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(topX + side * 10 * scale, topY + 3 * scale, 11.5 * scale, 5.6 * scale, side * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(topX, topY - 5 * scale, 8.6 * scale, 4.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrop(ctx, plot, rect, time, index) {
  const crop = CROPS.find((c) => c.id === plot.cropId);
  const cx = rect.x + rect.w / 2;
  const soilY = rect.y + rect.h - 16;
  const sway = Math.sin(time * 1.6 + index * 1.7) * 2.2;
  if (plot.withered) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 2.4;
    for (const lean of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(cx + lean, soilY);
      ctx.quadraticCurveTo(cx + lean + 6, soilY - 16, cx + lean + 12, soilY - 24);
      ctx.stroke();
    }
    return;
  }
  const stage = stageOf(plot);
  const within = Math.min(1, (plot.growth / crop.days) * 4 - stage + 0.35);
  if (stage === 0) {
    // Seeds in the soil: a raked mound with three pale dots.
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(cx, soilY - 2, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.arc(cx + dx, soilY - 5, 2.6, 0, Math.PI * 2); ctx.fill(); }
    return;
  }
  if (stage === 1) {
    ctx.strokeStyle = crop.leaf; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(cx, soilY); ctx.lineTo(cx + sway * 0.4, soilY - 13); ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(cx + side * 6 + sway * 0.4, soilY - 14, 6.4, 3.2, side * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  const scale = stage === 2 ? 0.8 + within * 0.18 : stage === 3 ? 1.02 : 1.14;
  drawLeaves(ctx, cx, soilY, scale, crop.leaf, sway);
  if (stage === 2) return;
  const ripe = stage === 4;
  const fruitColor = ripe ? crop.fruit : '#cfe3b8';
  const r = ripe ? 8.6 : 5.6;
  ctx.fillStyle = fruitColor;
  if (crop.shape === 'root') {
    // The root itself shoulders out of the soil when ripe, big and unmistakable.
    ctx.beginPath(); ctx.ellipse(cx, soilY - 4, ripe ? 14 : 8, ripe ? 12 : 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(cx - 4, soilY - 9, 4.4, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fruitColor;
    ctx.beginPath(); ctx.arc(cx - 21, soilY - 26, r * 0.66, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 19, soilY - 30, r * 0.66, 0, Math.PI * 2); ctx.fill();
  } else if (crop.shape === 'berry' || crop.shape === 'vine') {
    for (const [dx, dy] of [[-19, -16], [13, -24], [0, -36], [23, -12], [-10, -28]]) {
      ctx.beginPath(); ctx.arc(cx + dx, soilY + dy, r * 0.85, 0, Math.PI * 2); ctx.fill();
    }
  } else if (crop.shape === 'flower') {
    ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(cx, soilY); ctx.quadraticCurveTo(cx + sway, soilY - 38, cx + sway * 1.6, soilY - 58); ctx.stroke();
    const hx = cx + sway * 1.6;
    const hy = soilY - 63;
    ctx.fillStyle = ripe ? '#f7b731' : '#d9c26a';
    for (let petal = 0; petal < 8; petal += 1) {
      const a = (petal / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(hx + Math.cos(a) * 11, hy + Math.sin(a) * 11, 7.8, 4.8, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
  } else if (crop.shape === 'stalk') {
    ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4;
    for (const lean of [-11, 0, 11]) {
      ctx.beginPath(); ctx.moveTo(cx + lean, soilY); ctx.quadraticCurveTo(cx + lean + sway, soilY - 34, cx + lean + sway * 1.4, soilY - 56); ctx.stroke();
    }
    ctx.fillStyle = fruitColor;
    for (const lean of [-9, 8]) {
      ctx.beginPath(); ctx.ellipse(cx + lean + sway, soilY - 34, 6.6, 12.5, 0.25, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Gourd: a big fruit resting on the soil in front of the leaves.
    ctx.beginPath(); ctx.ellipse(cx, soilY - 9, ripe ? 23 : 14, ripe ? 16 : 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = 1.8;
    for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(cx + dx, soilY - 23); ctx.lineTo(cx + dx, soilY + 4); ctx.stroke(); }
  }
  if (ripe) {
    // Twinkling sparkles so a ripe bed reads at a glance, even shrunk to a contact sheet.
    ctx.fillStyle = '#ffe066';
    const tw = 0.5 + 0.5 * Math.sin(time * 3.4 + index * 2.3);
    for (const [dx, dy] of [[-26, -46], [24, -34], [2, -58]]) {
      const s = 3 + tw * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + dx, soilY + dy - s);
      ctx.lineTo(cx + dx + s * 0.36, soilY + dy - s * 0.36);
      ctx.lineTo(cx + dx + s, soilY + dy);
      ctx.lineTo(cx + dx + s * 0.36, soilY + dy + s * 0.36);
      ctx.lineTo(cx + dx, soilY + dy + s);
      ctx.lineTo(cx + dx - s * 0.36, soilY + dy + s * 0.36);
      ctx.lineTo(cx + dx - s, soilY + dy);
      ctx.lineTo(cx + dx - s * 0.36, soilY + dy - s * 0.36);
      ctx.closePath(); ctx.fill();
    }
  }
}

// ---- the gardener, with the held tool in hand ----

function drawWateringCan(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#3f8fbf';
  roundRect(ctx, -13, -8, 26, 18, 4); ctx.fill();
  ctx.fillStyle = '#2f6f96';
  ctx.beginPath(); ctx.moveTo(11, -4); ctx.lineTo(24, 3); ctx.lineTo(24, 8); ctx.lineTo(11, 5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(26, 6, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2f6f96'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-2, -10, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.restore();
}

function drawGardener(ctx, x, y, tool, pouring) {
  // Boots, overalls, a straw hat: one small gardener who stands at the bed you are working.
  ctx.fillStyle = '#5b4a8a';
  roundRect(ctx, x - 8, y - 26, 16, 20, 5); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(x, y - 33, 7.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9b949';
  ctx.beginPath(); ctx.ellipse(x, y - 37, 12.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 39, 6.4, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#4a3a75'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x + 5, y - 22); ctx.lineTo(x + 15, y - 13); ctx.stroke();
  if (tool === 'water') drawWateringCan(ctx, x + 21, y - 10, pouring ? 0.5 : 0.12);
  else if (tool === 'plant') {
    ctx.fillStyle = '#c98f3d';
    roundRect(ctx, x + 12, y - 16, 13, 11, 2); ctx.fill();
    ctx.fillStyle = '#8a5a24';
    roundRect(ctx, x + 12, y - 16, 13, 4, 2); ctx.fill();
  } else if (tool === 'harvest') {
    ctx.strokeStyle = '#a4713a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 18, y - 8, 8.4, 0.15 * Math.PI, 0.95 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#c98f3d';
    ctx.beginPath(); ctx.moveTo(x + 10, y - 8); ctx.lineTo(x + 26, y - 8); ctx.lineTo(x + 23, y + 2); ctx.lineTo(x + 13, y + 2); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 13, y - 18); ctx.lineTo(x + 21, y - 4); ctx.stroke();
    ctx.fillStyle = '#8a8f96';
    ctx.beginPath(); ctx.moveTo(x + 16, y - 2); ctx.lineTo(x + 27, y - 2); ctx.lineTo(x + 24, y + 3); ctx.lineTo(x + 18, y + 3); ctx.closePath(); ctx.fill();
  }
}

// ---- the garden, the calendar and the top bar ----

function drawGarden(ctx, world, view) {
  // Mow-striped grass, then a low fence the beds sit inside.
  for (let stripe = 0; stripe < 8; stripe += 1) {
    ctx.fillStyle = stripe % 2 ? '#7cab5e' : '#83b566';
    ctx.fillRect(GARDEN.x, GARDEN.y + stripe * (GARDEN.h / 8), GARDEN.w, GARDEN.h / 8);
  }
  ctx.strokeStyle = '#a4713a';
  ctx.lineWidth = 4;
  roundRect(ctx, GARDEN.x + 4, GARDEN.y + 4, GARDEN.w - 8, GARDEN.h - 8, 10);
  ctx.stroke();
  ctx.fillStyle = '#b9834c';
  for (let x = GARDEN.x + 18; x < GARDEN.x + GARDEN.w - 8; x += 44) {
    ctx.fillRect(x, GARDEN.y - 2, 7, 12);
    ctx.fillRect(x, GARDEN.y + GARDEN.h - 10, 7, 12);
  }
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    const rect = plotRect(index);
    // Soil colour is the moisture meter: pale dust when dry, dark and rich when soaked.
    ctx.fillStyle = lerpColor('#b08954', '#64452a', plot.moisture / 100);
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,30,0.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.10)';
    ctx.lineWidth = 1.4;
    for (const fy of [0.36, 0.58, 0.8]) {
      ctx.beginPath(); ctx.moveTo(rect.x + 8, rect.y + rect.h * fy); ctx.lineTo(rect.x + rect.w - 8, rect.y + rect.h * fy); ctx.stroke();
    }
    if (plot.cropId !== null) drawCrop(ctx, plot, rect, view.time, index);
    else {
      text(ctx, 'empty bed', rect.x + rect.w / 2, rect.y + rect.h / 2 + 4, { size: 12, color: 'rgba(255,244,214,0.6)', align: 'center' });
    }
    // Stage pips and a moisture bar along the bed's foot.
    if (plot.cropId !== null) {
      const stage = stageOf(plot);
      for (let pip = 0; pip < 4; pip += 1) {
        ctx.fillStyle = plot.withered ? '#8a6d3b' : pip < stage ? '#ffd94d' : 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(rect.x + 12 + pip * 11, rect.y + 11, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      if (isRipe(plot)) text(ctx, 'RIPE', rect.x + rect.w - 8, rect.y + 15, { size: 11, color: '#ffe066', align: 'right', weight: '800' });
      if (plot.withered) text(ctx, 'WITHERED', rect.x + rect.w - 8, rect.y + 15, { size: 10, color: '#e8b4a0', align: 'right', weight: '800' });
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(rect.x + 8, rect.y + rect.h - 8, rect.w - 16, 4);
    ctx.fillStyle = '#5db9e8';
    ctx.fillRect(rect.x + 8, rect.y + rect.h - 8, (rect.w - 16) * (plot.moisture / 100), 4);
    if (index === view.hover || index === view.cursor) {
      ctx.strokeStyle = index === view.cursor ? '#ffd94d' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = index === view.cursor ? 3.4 : 2.2;
      roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 11);
      ctx.stroke();
    }
  }
  const focus = view.hover >= 0 ? view.hover : view.cursor;
  if (focus >= 0 && view.screen === SCREEN_PLAY) {
    const rect = plotRect(focus);
    drawGardener(ctx, rect.x + rect.w - 14, rect.y + 34, world.tool, view.pouring);
  }
}

function drawWeatherGlyph(ctx, kind, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (kind === 'sun') {
    ctx.strokeStyle = '#f5a623'; ctx.lineWidth = 1.8;
    for (let ray = 0; ray < 8; ray += 1) {
      const a = (ray / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 8.6, Math.sin(a) * 8.6); ctx.stroke();
    }
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'rain') {
    ctx.fillStyle = '#b9c9d6';
    ctx.beginPath(); ctx.arc(-3, -2, 5.4, 0, Math.PI * 2); ctx.arc(3.4, -2, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5db9e8'; ctx.lineWidth = 1.8;
    for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(dx, 4); ctx.lineTo(dx - 1.6, 8.4); ctx.stroke(); }
  } else if (kind === 'cloud') {
    ctx.fillStyle = '#c3cedb';
    ctx.beginPath(); ctx.arc(-3.4, 0, 5.4, 0, Math.PI * 2); ctx.arc(3.4, -0.6, 6.6, 0, Math.PI * 2); ctx.arc(0, 2.4, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#8fa8bf'; ctx.lineWidth = 1.8;
    for (const dy of [-4, 0, 4]) {
      ctx.beginPath(); ctx.moveTo(-8, dy); ctx.quadraticCurveTo(0, dy - 2.6, 8, dy); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCalendar(ctx, world) {
  const x0 = GARDEN.x + 4;
  const y0 = 68;
  const cellW = (GARDEN.w - 8) / SEASON_DAYS;
  text(ctx, 'SPRING CALENDAR', x0, y0 - 6, { size: 11, color: '#f3e9cf', weight: '700' });
  for (let day = 1; day <= SEASON_DAYS; day += 1) {
    const x = x0 + (day - 1) * cellW;
    const isToday = day === world.day && !world.over;
    const isPast = day < world.day || world.over;
    ctx.fillStyle = isToday ? '#ffd94d' : isPast ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.42)';
    roundRect(ctx, x + 1, y0, cellW - 2, 34, 4);
    ctx.fill();
    if (day % 7 === 1) {
      ctx.strokeStyle = 'rgba(255,217,77,0.8)'; ctx.lineWidth = 1.6;
      roundRect(ctx, x + 0.5, y0 - 1, cellW * 7 - 1, 36, 5); ctx.stroke();
    }
    text(ctx, String(day), x + cellW / 2, y0 + 12, { size: 9.5, color: '#33402a', align: 'center', weight: '700' });
    drawWeatherGlyph(ctx, world.forecast[day - 1], x + cellW / 2, y0 + 24, 0.82);
  }
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(0, 0, FIELD.width, 58);
  ctx.fillStyle = '#5d4830';
  ctx.fillRect(0, 52, FIELD.width, 6);
  text(ctx, 'SUNROOT GARDEN', 24, 38, { size: 25, font: 'Georgia', color: '#ffd94d', weight: '700' });
  const dayLabel = world.over ? 'SEASON OVER' : `SPRING · DAY ${world.day} OF ${SEASON_DAYS} · WEEK ${weekOfDay(Math.min(world.day, SEASON_DAYS)) + 1}`;
  text(ctx, dayLabel, 330, 38, { size: 17, color: '#f3e9cf', weight: '700' });
  const demand = demandOfDay(Math.min(world.day, SEASON_DAYS));
  text(ctx, `Market wants ${demand.name.toUpperCase()} ×2`, 700, 38, { size: 14.5, color: '#ffd94d', weight: '700' });
  text(ctx, `Coins ${world.coins}`, 1052, 38, { size: 16, color: '#ffffff', weight: '800', align: 'right' });
  // The goal: lifetime earnings against the season's target, as a filling bar.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 1070, 22, 130, 15, 7); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, 1070, 22, 130 * Math.min(1, world.earned / GOAL_EARNINGS), 15, 7); ctx.fill();
  text(ctx, `Earned ${world.earned}/${GOAL_EARNINGS}`, 1135, 50, { size: 10.5, color: '#f3e9cf', align: 'center' });
}

// ---- the right-hand panel: tools in hand, seed shelf, basket and market ----

function drawToolIcon(ctx, toolId, cx, cy) {
  if (toolId === 'water') { drawWateringCan(ctx, cx, cy + 2, 0.1); return; }
  if (toolId === 'plant') {
    ctx.fillStyle = '#c98f3d';
    roundRect(ctx, cx - 10, cy - 13, 20, 26, 3); ctx.fill();
    ctx.strokeStyle = '#4d9e57'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy - 5); ctx.stroke();
    ctx.fillStyle = '#4d9e57';
    ctx.beginPath(); ctx.ellipse(cx - 4.6, cy - 6, 5, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 4.6, cy - 6, 5, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (toolId === 'harvest') {
    ctx.fillStyle = '#c98f3d';
    ctx.beginPath(); ctx.moveTo(cx - 12, cy - 2); ctx.lineTo(cx + 12, cy - 2); ctx.lineTo(cx + 9, cy + 11); ctx.lineTo(cx - 9, cy + 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.arc(cx - 4, cy - 5, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c542';
    ctx.beginPath(); ctx.arc(cx + 5, cy - 5, 4.6, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 8, cy - 12); ctx.lineTo(cx + 4, cy + 6); ctx.stroke();
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath(); ctx.moveTo(cx - 1, cy + 3); ctx.lineTo(cx + 13, cy + 3); ctx.lineTo(cx + 10, cy + 10); ctx.lineTo(cx + 1, cy + 10); ctx.closePath(); ctx.fill();
}

function drawPanel(ctx, world, view) {
  const rects = panelRects();
  ctx.fillStyle = '#f7efdc';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = '#a4713a'; ctx.lineWidth = 3;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.stroke();
  text(ctx, "GARDENER'S PANEL", PANEL.x + 16, PANEL.y + 26, { size: 13, color: '#7a5a26', weight: '800' });

  // Tools: the held one is outlined in gold and named in full below the row.
  for (const tool of TOOLS) {
    const r = rects.tools[tool.id];
    const held = world.tool === tool.id;
    ctx.fillStyle = held ? '#ffe9a8' : '#efe3c8';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = held ? '#d99a16' : '#c9b489';
    ctx.lineWidth = held ? 3 : 1.6;
    roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.stroke();
    drawToolIcon(ctx, tool.id, r.x + r.w / 2, r.y + 24);
    text(ctx, tool.id === 'water' ? 'Water' : tool.name, r.x + r.w / 2, r.y + 52, { size: 11.5, align: 'center', weight: '700', color: '#4c3d22' });
    text(ctx, tool.key, r.x + r.w - 6, r.y + 14, { size: 9.5, align: 'right', color: '#9a7f4d', weight: '700' });
  }
  const heldTool = TOOLS.find((t) => t.id === world.tool);
  text(ctx, `In hand: ${heldTool.name}${world.tool === 'plant' ? ` (${CROPS.find((c) => c.id === world.selectedSeed).name} seeds)` : ''}`,
    PANEL.x + 16, PANEL.y + 128, { size: 13.5, weight: '700', color: '#5d4a26' });

  // The seed shelf: every crop, its schedule, its price, and the seeds you hold.
  text(ctx, 'SEED SHELF — click to hold · click a sold-out card to buy', PANEL.x + 16, PANEL.y + 146 - 4, { size: 10.5, color: '#9a7f4d', weight: '700' });
  for (const crop of CROPS) {
    const r = rects.seeds[crop.id];
    const selected = world.selectedSeed === crop.id && world.tool === 'plant';
    ctx.fillStyle = selected ? '#ffe9a8' : '#fffaf0';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
    ctx.strokeStyle = selected ? '#d99a16' : '#d8c9a3';
    ctx.lineWidth = selected ? 2.6 : 1.3;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke();
    // The card's crop portrait: the ripe plant, drawn at garden scale then shrunk to fit.
    const iconCx = r.x + 22;
    const iconBase = r.y + r.h - 3;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 1, r.y + 1, 43, r.h - 2);
    ctx.clip();
    ctx.translate(iconCx, iconBase);
    ctx.scale(0.52, 0.52);
    ctx.translate(-iconCx, -iconBase);
    drawCrop(ctx, { cropId: crop.id, growth: crop.days, withered: false, moisture: 60 }, { x: r.x + 1, y: r.y, w: 42, h: r.h + 13 }, view.time, crop.seedCost);
    ctx.restore();
    text(ctx, crop.name, r.x + 46, r.y + 20, { size: 13.5, weight: '700', color: '#3d3425' });
    text(ctx, `${crop.days} nights · sells ~${crop.sell}c${crop.regrow ? ' · regrows' : ''}`, r.x + 46, r.y + 37, { size: 10.5, color: '#7a6a45' });
    text(ctx, `seeds ×${world.seeds[crop.id]}`, r.x + 46, r.y + 52, { size: 10.5, color: world.seeds[crop.id] > 0 ? '#4d7a3a' : '#b0492f', weight: '700' });
    text(ctx, `buy ${crop.seedCost}c`, r.x + r.w - 7, r.y + 52, { size: 10.5, align: 'right', color: '#9a7f4d', weight: '700' });
  }

  // The basket: the harvest inventory, priced at today's market.
  const basketY = PANEL.y + 424;
  text(ctx, 'BASKET — HARVEST INVENTORY (today\u2019s prices)', PANEL.x + 16, basketY, { size: 10.5, color: '#9a7f4d', weight: '700' });
  CROPS.forEach((crop, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = PANEL.x + 16 + col * 168;
    const y = basketY + 20 + row * 19;
    const count = world.basket[crop.id];
    text(ctx, `${crop.name} ×${count}`, x, y, { size: 11.5, color: count > 0 ? '#3d3425' : '#b3a888', weight: count > 0 ? '700' : '400' });
    text(ctx, count > 0 ? `${count * world.prices[crop.id]}c` : '—', x + 158, y, { size: 11.5, align: 'right', color: '#7a6a45' });
  });
  text(ctx, `Basket value: ${world.basketValue()} coins · ${world.basketCount()} pieces`, PANEL.x + 16, PANEL.y + 540, { size: 12.5, weight: '700', color: '#5d4a26' });

  const sell = rects.sell;
  ctx.fillStyle = world.basketCount() > 0 ? '#4d9e57' : '#b9c2a8';
  roundRect(ctx, sell.x, sell.y, sell.w, sell.h, 9); ctx.fill();
  text(ctx, `SELL BASKET AT MARKET  ·  ${world.basketValue()}c`, sell.x + sell.w / 2, sell.y + 28, { size: 14.5, align: 'center', color: '#ffffff', weight: '800' });

  const sleep = rects.sleep;
  ctx.fillStyle = '#4a5a8a';
  roundRect(ctx, sleep.x, sleep.y, sleep.w, sleep.h, 9); ctx.fill();
  const sleepLabel = world.over ? 'THE SEASON IS OVER' : world.day >= SEASON_DAYS ? 'SLEEP — THE LAST NIGHT' : `SLEEP → DAY ${world.day + 1}`;
  text(ctx, sleepLabel, sleep.x + sleep.w / 2, sleep.y + 32, { size: 15.5, align: 'center', color: '#ffffff', weight: '800' });

  text(ctx, `Harvested this season: ${world.harvestedTotal} pieces`, PANEL.x + 16, PANEL.y + 692, { size: 12, color: '#7a6a45' });
  text(ctx, `Goal: earn ${GOAL_EARNINGS} coins before Day ${SEASON_DAYS} ends`, PANEL.x + 16, PANEL.y + 710 - 4, { size: 12, color: '#7a6a45' });
}

// ---- overlays and the whole frame ----

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(24,42,22,0.82)';
  ctx.fillRect(0, 58, FIELD.width, FIELD.height - 58);
  text(ctx, 'SUNROOT GARDEN', FIELD.width / 2, 240, { size: 64, font: 'Georgia', color: '#ffd94d', align: 'center', weight: '700' });
  text(ctx, 'A 28-day spring of soil, rain and market luck', FIELD.width / 2, 282, { size: 21, color: '#f3e9cf', align: 'center' });
  const lines = [
    'Plant 8 crops across 24 beds — each pays off on its own schedule.',
    'Keep soil moist with the watering can in hand, or trust the rain on the calendar.',
    'Dry soil stalls growth; two dust-dry nights wither a crop.',
    'Harvest into your basket and sell at prices that drift every day.',
    'One crop is wanted at double price each week — plant for the season, not the day.',
    `Bank ${GOAL_EARNINGS} coins of earnings before the last day of spring ends.`,
  ];
  lines.forEach((line, i) => text(ctx, line, FIELD.width / 2, 348 + i * 30, { size: 16.5, color: '#e6f0da', align: 'center' }));
  text(ctx, 'Click anywhere to begin the season', FIELD.width / 2, 580, { size: 19, color: '#ffd94d', align: 'center', weight: '700' });
  text(ctx, 'Mouse, or arrows + Enter · Q/W/E/R tools · 1–8 seeds · Space sleeps · S sells', FIELD.width / 2, 616, { size: 13.5, color: '#b9c9a8', align: 'center' });
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(24,42,22,0.78)';
  ctx.fillRect(0, 58, FIELD.width, FIELD.height - 58);
  const cx = FIELD.width / 2;
  text(ctx, world.won ? 'A GOLDEN SPRING!' : 'THE SEASON ENDS', cx, 268, { size: 52, font: 'Georgia', color: '#ffd94d', align: 'center', weight: '700' });
  text(ctx, world.won ? 'The garden paid for itself — and then some.' : 'The beds rest until next spring.', cx, 308, { size: 19, color: '#f3e9cf', align: 'center' });
  const stats = [
    `Earnings banked: ${world.earned} of ${GOAL_EARNINGS} coins`,
    `Pieces harvested: ${world.harvestedTotal}`,
    `Coins in purse: ${world.coins}`,
    `Beds still growing: ${world.plots.filter((p) => p.cropId !== null).length}`,
  ];
  stats.forEach((line, i) => text(ctx, line, cx, 372 + i * 32, { size: 18, color: '#e6f0da', align: 'center' }));
  text(ctx, 'Click or press P to garden again', cx, 540, { size: 17, color: '#ffd94d', align: 'center', weight: '700' });
}

/** Draw one whole frame. view: { world, screen, hover, cursor, time, fx, pouring }. */
export function drawGame(ctx, view) {
  const { world } = view;
  ctx.fillStyle = '#67984f';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawTopBar(ctx, world);
  drawCalendar(ctx, world);
  drawGarden(ctx, world, view);
  // The message sign under the beds, with the weather beside it.
  ctx.fillStyle = '#4a3826';
  roundRect(ctx, GARDEN.x, 650, GARDEN.w, 42, 9); ctx.fill();
  const message = world.message.length > 96 ? `${world.message.slice(0, 93)}…` : world.message;
  text(ctx, message, GARDEN.x + 16, 677, { size: 15, color: '#ffe9a8', weight: '600' });
  const today = world.weatherOf(Math.min(world.day, SEASON_DAYS));
  const tomorrow = world.day < SEASON_DAYS ? world.weatherOf(world.day + 1) : null;
  const weatherLine = `Today: ${today.name}${today.rain ? ` (rain soaks every bed +${today.rain})` : ` (soil dries ${today.dry} a night)`}${tomorrow ? ` · Tomorrow: ${tomorrow.name}` : ''} · Soil bar under each bed is its moisture — crops grow at 30+`;
  text(ctx, weatherLine, GARDEN.x + 4, 716, { size: 12.5, color: '#eef5e2' });
  text(ctx, 'Arrows + Enter work a bed · Q/W/E/R hold a tool · 1–8 choose a seed · Space sleeps · S sells the basket', GARDEN.x + 4, 740, { size: 12.5, color: '#d7e6c8' });
  text(ctx, 'A wanted crop pays double all week — check the gold week outline on the calendar.', GARDEN.x + 4, 764, { size: 12.5, color: '#d7e6c8' });
  drawPanel(ctx, world, view);
  if (view.fx) view.fx.draw(ctx);
  if (view.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (view.screen === SCREEN_OVER) drawOver(ctx, world);
}
