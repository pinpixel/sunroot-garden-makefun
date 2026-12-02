// Sunroot Garden: every number the game is tuned by lives here, in one place.
// The season, the eight crops with their own pay-off schedules, the weather kinds and the
// prices the market opens at. world.js owns the state, render.js owns the pictures; this
// file is only the tuning both of them read.

// The canvas the whole game is drawn on; render.js scales it to the window.
export const FIELD = { width: 1280, height: 800 };

// The garden itself: a grid of soil beds on the left of the screen.
export const BEDS = { cols: 6, rows: 4 };
export const PLOT_COUNT = BEDS.cols * BEDS.rows;

// One spring season: 28 days, four weeks. The market's wanted crop changes every week.
export const SEASON_DAYS = 28;
export const DAYS_PER_WEEK = 7;

// The season is won by banking this much lifetime earnings before the last day ends.
export const GOAL_EARNINGS = 1500;
export const START_COINS = 60;

// Soil moisture runs 0 (dust) to 100 (soaked). A crop grows overnight only at or above
// GROW_MIN_MOISTURE, and starts to wither after two nights below WITHER_MOISTURE.
export const GROW_MIN_MOISTURE = 30;
export const WITHER_MOISTURE = 15;
export const WATER_AMOUNT = 70;

// Weather kinds: how much moisture a night of each takes out of every bed, and how much
// rain puts back. Rain is the gardener's free watering can.
export const WEATHERS = {
  sun: { name: 'Sunny', dry: 34, rain: 0 },
  breeze: { name: 'Breezy', dry: 22, rain: 0 },
  cloud: { name: 'Cloudy', dry: 16, rain: 0 },
  rain: { name: 'Rain', dry: 0, rain: 62 },
};
export const WEATHER_KINDS = Object.keys(WEATHERS);

// The eight crops. days is nights of growth to maturity; sell is the market's base price
// for one harvested piece; regrow > 0 means the plant stays in the ground after picking
// and fruits again after that many more nights. hue and fruit are its colours on screen,
// leaf its leaf colour, shape how render.js draws the ripe produce.
export const CROPS = [
  { id: 'turnip', name: 'Turnip', seedCost: 5, days: 2, sell: 12, regrow: 0, shape: 'root', fruit: '#f3e9f2', leaf: '#4d9e57', startSeeds: 4 },
  { id: 'carrot', name: 'Carrot', seedCost: 8, days: 3, sell: 20, regrow: 0, shape: 'root', fruit: '#ef7d31', leaf: '#3f9142', startSeeds: 3 },
  { id: 'strawberry', name: 'Strawberry', seedCost: 14, days: 4, sell: 34, regrow: 2, shape: 'berry', fruit: '#e63b47', leaf: '#3e8e4f', startSeeds: 0 },
  { id: 'sunflower', name: 'Sunflower', seedCost: 18, days: 5, sell: 40, regrow: 0, shape: 'flower', fruit: '#f7b731', leaf: '#4c9950', startSeeds: 0 },
  { id: 'tomato', name: 'Tomato', seedCost: 16, days: 5, sell: 44, regrow: 0, shape: 'vine', fruit: '#e2483d', leaf: '#35794a', startSeeds: 0 },
  { id: 'corn', name: 'Corn', seedCost: 20, days: 6, sell: 56, regrow: 0, shape: 'stalk', fruit: '#f5c542', leaf: '#5da244', startSeeds: 0 },
  { id: 'pumpkin', name: 'Pumpkin', seedCost: 26, days: 7, sell: 78, regrow: 0, shape: 'gourd', fruit: '#e8862e', leaf: '#47884a', startSeeds: 0 },
  { id: 'melon', name: 'Melon', seedCost: 34, days: 8, sell: 105, regrow: 0, shape: 'gourd', fruit: '#9ccc65', leaf: '#558b4f', startSeeds: 0 },
];
export const CROP_BY_ID = Object.fromEntries(CROPS.map((crop) => [crop.id, crop]));

// The crop the market pays double for in a given week (0-based): it rotates through the
// catalogue, so what is worth planting changes as the season turns.
export function demandCropForWeek(week) {
  return CROPS[(week * 3 + 2) % CROPS.length];
}

// Tools the gardener can hold. The watering can is the one the bounty asks to see in hand.
export const TOOLS = [
  { id: 'plant', name: 'Plant', key: 'Q' },
  { id: 'water', name: 'Watering Can', key: 'W' },
  { id: 'harvest', name: 'Harvest', key: 'E' },
  { id: 'clear', name: 'Hoe', key: 'R' },
];
