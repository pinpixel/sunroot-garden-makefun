// Sunroot Garden's world: the whole state of one season and every rule that changes it.
// No drawing and no input here; render.js reads this state and input.js calls its actions.
//
// The season in one paragraph: plant seeds in 24 soil beds, keep the soil moist with the
// watering can (or pray for rain), and each night the crops drink, grow a stage, or start
// to wither if the soil stayed dust-dry. Harvest ripe crops into the basket, sell them at
// the market's daily prices, and plant what the week rewards: one crop is always in
// demand at double price, and it changes every seven days. Bank GOAL_EARNINGS before the
// 28th day ends to win the season.

import {
  CROPS, CROP_BY_ID, GOAL_EARNINGS, GROW_MIN_MOISTURE, PLOT_COUNT, SEASON_DAYS,
  START_COINS, WATER_AMOUNT, WEATHERS, WEATHER_KINDS, WITHER_MOISTURE, demandCropForWeek,
} from './config.js';
import { makeRng } from './random.js';

// Event flags the actions return, so the caller can answer at once with a sound and a
// little burst of particles: feel is a rule of this bounty, not an afterthought.
export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_CLEAR = 8;
export const EVENT_SELL = 16;
export const EVENT_BUY = 32;
export const EVENT_SLEEP = 64;
export const EVENT_GROW = 128;
export const EVENT_WITHER = 256;
export const EVENT_OVER = 512;
export const EVENT_DENIED = 1024;

const emptyPlot = () => ({ cropId: null, growth: 0, moisture: 45, dryNights: 0, withered: false });

/** Growth stage 0..4 of a planted crop: seed, sprout, leafy, budding, ripe. */
export function stageOf(plot) {
  if (plot.cropId === null) return -1;
  if (plot.withered) return 0;
  const crop = CROP_BY_ID[plot.cropId];
  return Math.min(4, Math.floor((plot.growth / crop.days) * 4));
}

export function isRipe(plot) {
  return plot.cropId !== null && !plot.withered && plot.growth >= CROP_BY_ID[plot.cropId].days;
}

/** The week (0-based) a day belongs to, and the day's market-wanted crop. */
export const weekOfDay = (day) => Math.floor((day - 1) / 7);
export const demandOfDay = (day) => demandCropForWeek(weekOfDay(day));

export class World {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.reset(seed);
  }

  reset(seed) {
    this.rng = makeRng(seed);
    this.day = 1;
    this.coins = START_COINS;
    this.earned = 0; // lifetime coins taken at the market: the season's score
    this.harvestedTotal = 0;
    this.plots = Array.from({ length: PLOT_COUNT }, emptyPlot);
    this.seeds = {};
    this.basket = {};
    for (const crop of CROPS) {
      this.seeds[crop.id] = crop.startSeeds;
      this.basket[crop.id] = 0;
    }
    this.selectedSeed = 'turnip';
    this.tool = 'plant';
    this.over = false;
    this.won = false;
    this.message = 'Spring is here. Plant your first beds!';
    // The whole season's weather is drawn up front, so the calendar can show the
    // forecast and a gardener can plan watering around the rainy days.
    this.forecast = [];
    for (let day = 1; day <= SEASON_DAYS; day += 1) {
      const roll = this.rng.next();
      this.forecast.push(roll < 0.22 ? 'rain' : roll < 0.52 ? 'sun' : roll < 0.78 ? 'breeze' : 'cloud');
    }
    this.prices = this.pricesForDay(1);
  }

  weatherOf(day) {
    return WEATHERS[this.forecast[day - 1]];
  }

  /** Today's selling price of one piece: base price, a daily drift, doubled when wanted. */
  pricesForDay(day) {
    const prices = {};
    const demand = demandOfDay(day);
    for (const crop of CROPS) {
      const drift = 0.8 + ((day * 31 + crop.id.length * 17 + crop.seedCost) % 10) / 20;
      prices[crop.id] = Math.max(1, Math.round(crop.sell * drift * (crop.id === demand.id ? 2 : 1)));
    }
    return prices;
  }

  plotAt(index) {
    return this.plots[index];
  }

  /** Plant the selected seed in a bed. Costs the seed, never coins. */
  plant(index) {
    const plot = this.plots[index];
    if (this.over || plot.cropId !== null) return EVENT_DENIED;
    if (this.seeds[this.selectedSeed] <= 0) {
      this.message = `No ${CROP_BY_ID[this.selectedSeed].name} seeds left — buy more at the seed shelf.`;
      return EVENT_DENIED;
    }
    this.seeds[this.selectedSeed] -= 1;
    plot.cropId = this.selectedSeed;
    plot.growth = 0;
    plot.dryNights = 0;
    plot.withered = false;
    this.message = `${CROP_BY_ID[plot.cropId].name} planted. Keep its soil moist!`;
    return EVENT_PLANT;
  }

  /** Water one bed with the can in hand; splashes a little onto the beds beside it. */
  water(index) {
    if (this.over) return EVENT_DENIED;
    const splash = [index, index - 1, index + 1];
    for (const i of splash) {
      if (i < 0 || i >= PLOT_COUNT) continue;
      if (Math.floor(i / 6) !== Math.floor(index / 6) && Math.abs(i - index) === 1) continue;
      this.plots[i].moisture = Math.min(100, this.plots[i].moisture + (i === index ? WATER_AMOUNT : 18));
    }
    this.message = 'Watered. The soil drinks deep.';
    return EVENT_WATER;
  }

  /** Pick a ripe crop into the basket. A regrowing crop stays planted, part-grown. */
  harvest(index) {
    const plot = this.plots[index];
    if (this.over || !isRipe(plot)) return EVENT_DENIED;
    const crop = CROP_BY_ID[plot.cropId];
    this.basket[crop.id] += 1;
    this.harvestedTotal += 1;
    if (crop.regrow > 0) {
      plot.growth = crop.days - crop.regrow;
      this.message = `${crop.name} picked — the plant will fruit again!`;
    } else {
      plot.cropId = null;
      plot.growth = 0;
      
      this.message = `${crop.name} harvested into the basket.`;
    }
    return EVENT_HARVEST;
  }

  /** Hoe a bed empty: a withered crop, or a planting you changed your mind about. */
  clear(index) {
    const plot = this.plots[index];
    if (this.over || plot.cropId === null) return EVENT_DENIED;
    plot.cropId = null;
    plot.growth = 0;
    plot.withered = false;
    
    this.message = 'Bed hoed clear, ready for a new seed.';
    return EVENT_CLEAR;
  }

  /** Buy one seed of a crop with coins. */
  buySeed(cropId) {
    const crop = CROP_BY_ID[cropId];
    if (this.over || this.coins < crop.seedCost) return EVENT_DENIED;
    this.coins -= crop.seedCost;
    this.seeds[cropId] += 1;
    this.selectedSeed = cropId;
    this.message = `Bought a ${crop.name} seed for ${crop.seedCost} coins.`;
    return EVENT_BUY;
  }

  /** Sell the whole basket at today's prices. */
  sellBasket() {
    if (this.over) return EVENT_DENIED;
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      total += this.basket[crop.id] * this.prices[crop.id];
      count += this.basket[crop.id];
      this.basket[crop.id] = 0;
    }
    if (count === 0) {
      this.message = 'The basket is empty — harvest something ripe first.';
      return EVENT_DENIED;
    }
    this.coins += total;
    this.earned += total;
    this.message = `Sold ${count} piece${count === 1 ? '' : 's'} at the market for ${total} coins!`;
    return EVENT_SELL;
  }

  basketValue() {
    return CROPS.reduce((sum, crop) => sum + this.basket[crop.id] * this.prices[crop.id], 0);
  }

  basketCount() {
    return CROPS.reduce((sum, crop) => sum + this.basket[crop.id], 0);
  }

  /**
   * End the day: the night passes over the garden. Rain soaks every bed; each crop with
   * moist enough soil grows a crop left
   * dust-dry two nights running withers, and every bed dries by the day's weather.
   * Returns the night's events so the morning can sound and sparkle where growth happened.
   */
  sleep() {
    if (this.over) return EVENT_DENIED;
    let events = EVENT_SLEEP;
    const weather = this.weatherOf(this.day);
    for (const plot of this.plots) {
      plot.moisture = Math.min(100, plot.moisture + weather.rain);
      if (plot.cropId !== null && !plot.withered) {
        if (plot.moisture >= GROW_MIN_MOISTURE) {
          const before = stageOf(plot);
          plot.growth += 1;
          plot.dryNights = 0;
          if (stageOf(plot) > before) events |= EVENT_GROW;
        } else if (plot.moisture < WITHER_MOISTURE) {
          plot.dryNights += 1;
          if (plot.dryNights >= 2) {
            plot.withered = true;
            events |= EVENT_WITHER;
          }
        }
      }
      plot.moisture = Math.max(0, plot.moisture - weather.dry);
    }
    this.day += 1;
    if (this.day > SEASON_DAYS) {
      this.over = true;
      this.won = this.earned >= GOAL_EARNINGS;
      this.message = this.won ? 'Season complete — the garden paid off!' : 'The season ended short of the goal.';
      return events | EVENT_OVER;
    }
    this.prices = this.pricesForDay(this.day);
    const today = this.weatherOf(this.day);
    const demand = demandOfDay(this.day);
    this.message = `Day ${this.day}: ${today.name.toLowerCase()} skies. The market wants ${demand.name} (double price) this week.`;
    return events;
  }
}

export { WEATHER_KINDS };
