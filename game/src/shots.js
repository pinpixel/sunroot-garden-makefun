// The screenshot scenes behind ?shot=cover|plant|harvest|end. Each one plays the real
// rules forward from a fresh world — planting, watering, sleeping, harvesting and
// selling through the same actions a player uses — so the frame is what a real season
// looks like at that moment, and a fixed seed always grows the same scene. Only the
// gardener's hand (the held tool and the bed being worked) is posed, the way a player
// would hold it.

import { CROPS, CROP_BY_ID } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { EVENT_PLANT, isRipe, stageOf } from './world.js';

/** Water every bed whose soil is getting low, as a careful gardener does each morning. */
function morningWater(world) {
  world.plots.forEach((plot, index) => {
    if (plot.cropId !== null && plot.moisture < 62) world.water(index);
  });
}

/** Plant a list of [plotIndex, cropId] pairs through the real planting action. */
function plantPlan(world, plan) {
  for (const [index, cropId] of plan) {
    world.selectedSeed = cropId;
    if (world.seeds[cropId] <= 0) world.buySeed(cropId);
    world.plant(index);
  }
}

/** Sleep a number of nights, watering each morning; never harvests. */
function growDays(world, days) {
  for (let d = 0; d < days && !world.over; d += 1) {
    morningWater(world);
    world.sleep();
  }
}

// A rotation of crops the policy plants in empty beds, cheap staples first so the purse
// survives the early days, richer crops mixed in as the market money comes back.
const ROTATION = ['turnip', 'carrot', 'strawberry', 'turnip', 'tomato', 'carrot', 'sunflower', 'turnip', 'corn', 'strawberry', 'pumpkin', 'carrot', 'tomato', 'turnip', 'melon', 'corn'];

/**
 * One morning of ordinary play: pick what is ripe (unless told to leave it standing),
 * sell a full basket, replant every empty bed the purse can afford, then water.
 */
function policyMorning(world, { harvest = true } = {}) {
  if (harvest) world.plots.forEach((plot, index) => { if (isRipe(plot)) world.harvest(index); });
  if (world.basketCount() >= 4) world.sellBasket();
  world.plots.forEach((plot, index) => {
    if (plot.cropId !== null) return;
    for (let t = 0; t < ROTATION.length; t += 1) {
      const cropId = ROTATION[(world.day + index + t) % ROTATION.length];
      if (world.seeds[cropId] <= 0 && world.coins < CROP_BY_ID[cropId].seedCost + 12) continue;
      if (world.seeds[cropId] <= 0) world.buySeed(cropId);
      world.selectedSeed = cropId;
      if (world.plant(index) === EVENT_PLANT) break;
    }
  });
  morningWater(world);
}

function policyDays(world, days, options) {
  for (let d = 0; d < days && !world.over; d += 1) {
    policyMorning(world, options);
    world.sleep();
  }
}

function stageCover(world) {
  world.reset(11);
  // Ten days of ordinary play: the purse turns over, beds are replanted as they are
  // picked, and crops of every age end up standing side by side.
  policyDays(world, 10);
  policyMorning(world, { harvest: false });
  // Two beds of fresh seed sown this morning, so the cover shows the first stage too.
  let sown = 0;
  world.plots.forEach((plot, index) => {
    if (sown < 2 && plot.cropId === null) {
      world.selectedSeed = 'turnip';
      if (world.seeds.turnip <= 0) world.buySeed('turnip');
      if (world.plant(index) === EVENT_PLANT) sown += 1;
    }
  });
  // The gardener stands at a leafy, thirsty bed with the watering can in hand.
  let hover = world.plots.findIndex((plot) => plot.cropId !== null && stageOf(plot) === 3);
  if (hover < 0) hover = world.plots.findIndex((plot) => plot.cropId !== null);
  world.tool = 'water';
  return { screen: SCREEN_PLAY, hover, pouring: true };
}

function stagePlant(world) {
  world.reset(5);
  plantPlan(world, [[0, 'turnip'], [1, 'turnip'], [2, 'carrot'], [3, 'carrot'], [6, 'turnip'], [7, 'carrot']]);
  growDays(world, 1);
  world.selectedSeed = 'tomato';
  world.tool = 'plant';
  return { screen: SCREEN_PLAY, hover: 9, pouring: false };
}

function stageHarvest(world) {
  world.reset(23);
  policyDays(world, 9);
  // Four days of leaving the ripe fruit standing, until the beds are heavy with it.
  policyDays(world, 4, { harvest: false });
  policyMorning(world, { harvest: false });
  // Pick a few pieces so the basket shows a real harvest in progress.
  let picked = 0;
  world.plots.forEach((plot, index) => {
    if (picked < 5 && isRipe(plot)) { world.harvest(index); picked += 1; }
  });
  let hover = world.plots.findIndex((plot) => isRipe(plot));
  if (hover < 0) hover = 9;
  world.tool = 'harvest';
  return { screen: SCREEN_PLAY, hover, pouring: false };
}

function stageEnd(world) {
  world.reset(3);
  // A whole season played greedily: plant the best earner the purse and the week allow,
  // water every morning, pick what ripens, sell when the basket is worth carrying.
  const byValue = [...CROPS].sort((a, b) => b.sell / b.days - a.sell / a.days);
  while (!world.over) {
    world.plots.forEach((plot, index) => { if (isRipe(plot)) world.harvest(index); });
    if (world.basketCount() >= 5 || (world.day >= 27 && world.basketCount() > 0)) world.sellBasket();
    world.plots.forEach((plot, index) => {
      if (plot.cropId === null) {
        const crop = byValue.find((c) => world.seeds[c.id] > 0) || byValue.find((c) => c.seedCost <= world.coins * 0.5);
        if (crop) {
          if (world.seeds[crop.id] <= 0) world.buySeed(crop.id);
          world.selectedSeed = crop.id;
          world.plant(index);
        }
      }
    });
    morningWater(world);
    world.sleep();
  }
  return { screen: SCREEN_OVER, hover: -1, pouring: false };
}

/** Set `world` to the named scene and return the screen and pose to draw it with. */
export function stageShot(name, world) {
  if (name === 'plant') return stagePlant(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'end') return stageEnd(world);
  return stageCover(world);
}
