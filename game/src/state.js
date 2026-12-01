// Moonpetal Garden — game state: creation, demo presets, day flow helpers.
import { CROPS, MOON_PHASES, SEASONS } from './config.js';

export function blankCell() {
  return { tilled: false, cropId: null, progress: 0, moisture: 0, compost: false, pollinated: false, slug: false };
}

export function newGame() {
  const state = {
    coins: 60,
    totalDay: 0, // absolute day counter, drives the moon cycle
    seasonIdx: 0,
    day: 1, // day inside the season, 1..28
    weather: 'clear',
    seeds: { moonpetal: 3, starberry: 2, dewlettuce: 4, sunmelon: 2, lanternpepper: 2, emberpumpkin: 0, frostturnip: 0, starherb: 3 },
    harvest: {},
    cells: [],
    tool: 'can',
    selectedSeed: 'moonpetal',
    compost: 1,
    orders: [],
    seasonEarnings: 0,
    goalDone: false,
    stats: { planted: 0, harvested: 0, earned: 0, watered: 0 },
    modal: null,
    helpOpen: false,
    particles: [],
    floats: [],
    bees: [],
    message: 'Welcome to Moonpetal Garden — till soil, plant, water, harvest under the moon.',
    messageTimer: 420,
    time: 0,
    dayReport: null,
    slugNote: false,
  };
  for (let i = 0; i < 24; i++) state.cells.push(blankCell());
  state.orders = makeOrders(state, 1);
  state.bees = makeBees();
  return state;
}

export function seasonOf(state) {
  return SEASONS[state.seasonIdx];
}

export function moonPhaseIndex(state) {
  return state.totalDay % 8;
}

export function moonPhaseName(state) {
  return MOON_PHASES[moonPhaseIndex(state)];
}

export function isFullMoon(state) {
  return moonPhaseIndex(state) === 4;
}

// Deterministic-ish daily orders: 3 requests, bonus pay over the sell price.
export function makeOrders(state, seedDay) {
  const rnd = mulberry(seedDay * 7919 + state.seasonIdx * 131 + 7);
  const pool = [...CROPS];
  const orders = [];
  for (let i = 0; i < 3; i++) {
    const crop = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const qty = 2 + Math.floor(rnd() * 3);
    orders.push({ cropId: crop.id, qty, reward: Math.round(crop.sellPrice * qty * 1.6), done: false });
  }
  return orders;
}

export function makeBees() {
  const bees = [];
  for (let i = 0; i < 3; i++) {
    bees.push({
      x: 350 + i * 220, y: 180 + i * 90, tx: 500, ty: 300,
      speed: 0.6 + i * 0.15, wait: i * 40, landed: null, bob: i * 2.1,
    });
  }
  return bees;
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Demo presets ----------------------------------------------------------
// Real game state, rendered by the game itself. ?demo=1..4 pick a scene.
export function applyDemo(state, n) {
  const set = (row, col, cropId, progress, moisture, extra = {}) => {
    const cell = state.cells[row * 6 + col];
    cell.tilled = true;
    cell.cropId = cropId;
    cell.progress = progress;
    cell.moisture = moisture;
    Object.assign(cell, extra);
  };
  const clear = () => { state.cells.forEach((c) => Object.assign(c, blankCell())); };

  if (n === 1) {
    // Cover: spring, mid-season, every growth stage on show, can in hand.
    state.seasonIdx = 0; state.day = 14; state.totalDay = 13; state.weather = 'clear';
    state.coins = 186; state.tool = 'can'; state.selectedSeed = 'moonpetal';
    state.seeds = { moonpetal: 6, starberry: 4, dewlettuce: 5, sunmelon: 3, lanternpepper: 3, emberpumpkin: 2, frostturnip: 1, starherb: 4 };
    state.harvest = { moonpetal: 4, dewlettuce: 6, starberry: 2, starherb: 3 };
    state.compost = 3; state.seasonEarnings = 142;
    clear();
    set(0, 0, 'moonpetal', 0.12, 82); set(0, 1, 'moonpetal', 0.45, 66);
    set(0, 2, 'moonpetal', 0.78, 58); set(0, 3, 'moonpetal', 1, 40, { compost: true });
    set(0, 4, 'starberry', 0.3, 74); set(0, 5, 'starberry', 1, 35);
    set(1, 0, 'dewlettuce', 0.2, 90); set(1, 1, 'dewlettuce', 0.6, 55);
    set(1, 2, 'dewlettuce', 1, 30); set(1, 3, 'sunmelon', 0.5, 70, { pollinated: true });
    set(1, 4, 'sunmelon', 1, 28); set(1, 5, 'lanternpepper', 0.85, 48);
    set(2, 0, 'starherb', 0.35, 80); set(2, 1, 'starherb', 1, 22);
    set(2, 2, 'moonpetal', 0.62, 60); set(2, 3, 'starberry', 0.55, 64);
    set(2, 4, 'lanternpepper', 0.25, 88); set(2, 5, 'dewlettuce', 0.95, 36, { slug: true });
    set(3, 0, 'sunmelon', 0.15, 92); set(3, 1, 'starberry', 0.9, 44);
    set(3, 2, 'moonpetal', 1, 26); set(3, 3, 'starherb', 0.7, 58);
    state.cells[3 * 6 + 4].tilled = true; state.cells[3 * 6 + 4].moisture = 70;
    state.cells[3 * 6 + 5].tilled = true; state.cells[3 * 6 + 5].moisture = 45;
  } else if (n === 2) {
    // Summer planting: full moon, fresh tilled beds, seed tool ready.
    state.seasonIdx = 1; state.day = 6; state.totalDay = 36; state.weather = 'clear'; // 36 % 8 = 4 -> full moon
    state.coins = 240; state.tool = 'seed'; state.selectedSeed = 'starberry';
    state.seeds = { moonpetal: 4, starberry: 6, dewlettuce: 2, sunmelon: 5, lanternpepper: 4, emberpumpkin: 1, frostturnip: 0, starherb: 5 };
    state.harvest = { sunmelon: 3, lanternpepper: 2 };
    state.compost = 2; state.seasonEarnings = 96;
    clear();
    set(0, 0, 'sunmelon', 0.4, 60); set(0, 1, 'sunmelon', 0.75, 50);
    set(0, 2, 'starberry', 0.25, 85, { compost: true }); set(0, 3, 'starberry', 0.6, 62);
    set(0, 4, 'lanternpepper', 1, 30); set(0, 5, 'lanternpepper', 0.55, 58);
    set(1, 0, 'moonpetal', 0.9, 40); set(1, 1, 'moonpetal', 1, 24);
    set(1, 2, 'starberry', 0.85, 46, { pollinated: true }); set(1, 3, 'sunmelon', 0.2, 90);
    set(1, 4, 'starherb', 1, 20); set(1, 5, 'starherb', 0.45, 66);
    set(2, 0, 'sunmelon', 1, 26); set(2, 1, 'lanternpepper', 0.3, 78);
    set(2, 2, 'starberry', 0.15, 88); set(2, 3, 'moonpetal', 0.5, 64);
    state.cells[2 * 6 + 4].tilled = true; state.cells[2 * 6 + 4].moisture = 72;
    state.cells[2 * 6 + 5].tilled = true; state.cells[2 * 6 + 5].moisture = 68;
    state.cells[3 * 6 + 0].tilled = true; state.cells[3 * 6 + 0].moisture = 80;
    state.cells[3 * 6 + 1].tilled = true; state.cells[3 * 6 + 1].moisture = 55;
    state.cells[3 * 6 + 2].tilled = true; state.cells[3 * 6 + 2].moisture = 48;
  } else if (n === 3) {
    // Autumn harvest: rain has watered everything, baskets full.
    state.seasonIdx = 2; state.day = 20; state.totalDay = 75; state.weather = 'rain';
    state.coins = 412; state.tool = 'hand'; state.selectedSeed = 'emberpumpkin';
    state.seeds = { moonpetal: 3, starberry: 2, dewlettuce: 1, sunmelon: 2, lanternpepper: 4, emberpumpkin: 5, frostturnip: 0, starherb: 3 };
    state.harvest = { emberpumpkin: 5, lanternpepper: 6, moonpetal: 4, sunmelon: 3, starberry: 2 };
    state.compost = 4; state.seasonEarnings = 388;
    clear();
    set(0, 0, 'emberpumpkin', 1, 95); set(0, 1, 'emberpumpkin', 0.8, 92);
    set(0, 2, 'emberpumpkin', 0.55, 90); set(0, 3, 'lanternpepper', 1, 88);
    set(0, 4, 'lanternpepper', 1, 86, { compost: true }); set(0, 5, 'lanternpepper', 0.7, 90);
    set(1, 0, 'moonpetal', 1, 84); set(1, 1, 'moonpetal', 0.65, 88);
    set(1, 2, 'starberry', 1, 82); set(1, 3, 'starberry', 0.5, 90);
    set(1, 4, 'emberpumpkin', 0.3, 93); set(1, 5, 'sunmelon', 1, 80);
    set(2, 0, 'lanternpepper', 0.9, 86); set(2, 1, 'emberpumpkin', 1, 84, { slug: true });
    set(2, 2, 'moonpetal', 0.35, 91); set(2, 3, 'starherb', 1, 78);
    set(2, 4, 'starherb', 0.6, 88); set(2, 5, 'lanternpepper', 0.25, 94);
    set(3, 0, 'emberpumpkin', 0.15, 95); set(3, 1, 'moonpetal', 0.85, 82);
    set(3, 2, 'lanternpepper', 1, 80); set(3, 3, 'sunmelon', 0.6, 89);
  } else {
    // Winter night: frost turnips, glowing moon crops, full moon, lanterns.
    state.seasonIdx = 3; state.day = 3; state.totalDay = 92; state.weather = 'clear'; // 92 % 8 = 4 -> full moon
    state.coins = 158; state.tool = 'can'; state.selectedSeed = 'frostturnip';
    state.seeds = { moonpetal: 2, starberry: 3, dewlettuce: 0, sunmelon: 0, lanternpepper: 1, emberpumpkin: 1, frostturnip: 6, starherb: 4 };
    state.harvest = { frostturnip: 4, moonpetal: 2, starherb: 2 };
    state.compost = 2; state.seasonEarnings = 74;
    clear();
    set(0, 0, 'frostturnip', 0.3, 60); set(0, 1, 'frostturnip', 0.7, 52);
    set(0, 2, 'frostturnip', 1, 30); set(0, 3, 'moonpetal', 0.9, 44, { compost: true });
    set(0, 4, 'moonpetal', 1, 26); set(0, 5, 'starberry', 0.65, 58);
    set(1, 0, 'frostturnip', 0.55, 66); set(1, 1, 'frostturnip', 1, 24);
    set(1, 2, 'starberry', 1, 22, { pollinated: true }); set(1, 3, 'starherb', 0.8, 50);
    set(1, 4, 'starherb', 0.4, 70); set(1, 5, 'frostturnip', 0.2, 78);
    set(2, 0, 'moonpetal', 0.45, 62); set(2, 1, 'moonpetal', 0.75, 48);
    set(2, 2, 'starberry', 0.35, 80); set(2, 3, 'frostturnip', 0.9, 36);
    set(2, 4, 'starherb', 1, 20); set(2, 5, 'frostturnip', 0.6, 56);
    set(3, 0, 'frostturnip', 0.1, 85); set(3, 1, 'starberry', 0.55, 60);
    set(3, 2, 'moonpetal', 0.25, 74);
    state.cells[3 * 6 + 3].tilled = true; state.cells[3 * 6 + 3].moisture = 65;
  }
  state.orders = makeOrders(state, state.totalDay + 1);
  return state;
}
