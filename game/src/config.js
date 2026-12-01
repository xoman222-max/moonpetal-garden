// Moonpetal Garden — configuration: crops, seasons, moon, layout geometry.
// All tuning numbers for the game live here so the other modules stay small.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// ---- Seasons ---------------------------------------------------------------
export const SEASONS = [
  { id: 'spring', name: 'Spring', days: 28, sky: '#16283f', goal: 250, goalText: 'Earn 250 coins from sales' },
  { id: 'summer', name: 'Summer', days: 28, sky: '#1b2a44', goal: 400, goalText: 'Earn 400 coins from sales' },
  { id: 'autumn', name: 'Autumn', days: 28, sky: '#241f33', goal: 500, goalText: 'Earn 500 coins from sales' },
  { id: 'winter', name: 'Winter', days: 28, sky: '#101c30', goal: 300, goalText: 'Earn 300 coins from sales' },
];

// Moon phases follow an 8-day cycle. Index 4 is the full moon.
export const MOON_PHASES = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent',
];

// ---- Crops -----------------------------------------------------------------
// shape: how the mature plant is drawn. moon: glows and loves the full moon.
export const CROPS = [
  { id: 'moonpetal', name: 'Moonpetal', color: '#c9a7ff', fruit: '#e9d5ff', glow: '#b388ff',
    growDays: 3, seedPrice: 12, sellPrice: 40, seasons: ['spring', 'autumn'], moon: true, shape: 'petal' },
  { id: 'starberry', name: 'Starberry', color: '#7fe3ff', fruit: '#ff8fd1', glow: '#7fe3ff',
    growDays: 5, seedPrice: 20, sellPrice: 70, seasons: ['summer'], moon: true, shape: 'star' },
  { id: 'dewlettuce', name: 'Dew Lettuce', color: '#7ddc8a', fruit: '#a8f0b0', glow: '#7ddc8a',
    growDays: 2, seedPrice: 5, sellPrice: 14, seasons: ['spring'], moon: false, shape: 'leaf' },
  { id: 'sunmelon', name: 'Sunmelon', color: '#ffb347', fruit: '#ffd23e', glow: '#ffb347',
    growDays: 4, seedPrice: 10, sellPrice: 28, seasons: ['summer'], moon: false, shape: 'melon' },
  { id: 'lanternpepper', name: 'Lantern Pepper', color: '#ff7a59', fruit: '#ff9d5c', glow: '#ff7a59',
    growDays: 4, seedPrice: 14, sellPrice: 38, seasons: ['summer', 'autumn'], moon: false, shape: 'pepper' },
  { id: 'emberpumpkin', name: 'Ember Pumpkin', color: '#ff8c42', fruit: '#ff6b35', glow: '#ff8c42',
    growDays: 6, seedPrice: 15, sellPrice: 55, seasons: ['autumn'], moon: false, shape: 'pumpkin' },
  { id: 'frostturnip', name: 'Frost Turnip', color: '#bfe8ff', fruit: '#eaf7ff', glow: '#bfe8ff',
    growDays: 3, seedPrice: 8, sellPrice: 22, seasons: ['winter'], moon: false, shape: 'turnip' },
  { id: 'starherb', name: 'Starlight Herb', color: '#9be8c0', fruit: '#d8ffe9', glow: '#9be8c0',
    growDays: 2, seedPrice: 6, sellPrice: 18, seasons: ['all'], moon: false, shape: 'herb' },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

// Growth speed multiplier for a crop in a season.
export function seasonFactor(crop, seasonId) {
  if (crop.seasons.includes('all')) return 1.1;
  if (crop.seasons.includes(seasonId)) return 1.3;
  return 0.5; // out of season: slow, never dead
}

// ---- Tools -----------------------------------------------------------------
export const TOOLS = [
  { id: 'hand', name: 'Hand', key: '1', hint: 'Harvest ripe crops' },
  { id: 'can', name: 'Watering Can', key: '2', hint: 'Water a bed cell' },
  { id: 'trowel', name: 'Trowel', key: '3', hint: 'Till soil, clear a cell' },
  { id: 'seed', name: 'Seeds', key: '4', hint: 'Plant the selected seed' },
  { id: 'compost', name: 'Compost', key: '5', hint: 'Feed a cell: faster growth, +1 yield' },
];

export const COMPOST_PRICE = 25;

// ---- Layout geometry (shared by render.js and input.js) --------------------
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 54 },
  calendar: { x: 0, y: 54, w: 1280, h: 38 },
  leftPanel: { x: 8, y: 100, w: 238, h: 612 },
  rightPanel: { x: 1034, y: 100, w: 238, h: 612 },
  toolBelt: { x: 0, y: 720, w: 1280, h: 80 },
  beds: { x0: 300, y0: 128, cols: 6, rows: 4, cell: 104, gap: 8 },
};

export function cellRect(row, col) {
  const b = LAYOUT.beds;
  return {
    x: b.x0 + col * (b.cell + b.gap),
    y: b.y0 + row * (b.cell + b.gap),
    w: b.cell,
    h: b.cell,
  };
}

export function cellAt(px, py) {
  const b = LAYOUT.beds;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      const rc = cellRect(r, c);
      if (px >= rc.x && px < rc.x + rc.w && py >= rc.y && py < rc.y + rc.h) return { row: r, col: c };
    }
  }
  return null;
}

export function pointIn(px, py, r) {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}
