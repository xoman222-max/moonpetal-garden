// Moonpetal Garden — crop growth rules: moisture, seasons, moon, compost, bees.
import { cropById, seasonFactor } from './config.js';
import { isFullMoon, seasonOf } from './state.js';

// Growth stage 0..3: 0 sprout, 1 growing, 2 mature, 3 ready to harvest.
export function growthStage(cell) {
  if (!cell.cropId) return -1;
  if (cell.progress >= 1) return 3;
  if (cell.progress >= 0.62) return 2;
  if (cell.progress >= 0.28) return 1;
  return 0;
}

export function isReady(cell) {
  return cell.cropId !== null && cell.progress >= 1;
}

// Moisture multiplier: wet soil grows fastest, dry soil crawls.
export function moistureFactor(cell) {
  if (cell.moisture >= 70) return 1.5;
  if (cell.moisture >= 30) return 1.0;
  if (cell.moisture > 0) return 0.6;
  return 0.2;
}

// One day of growth for a single cell. Returns a short note for the summary.
export function growCell(state, cell) {
  if (!cell.cropId || cell.slug) return null;
  const crop = cropById(cell.cropId);
  let rate = (1 / crop.growDays) * moistureFactor(cell) * seasonFactor(crop, seasonOf(state).id);
  if (crop.moon && isFullMoon(state)) rate *= 2;
  if (cell.compost) rate *= 1.5;
  if (cell.pollinated) rate *= 1.4;
  const before = cell.progress;
  cell.progress = Math.min(1, cell.progress + rate);
  // Compost is spent once the crop finishes growing; pollination lasts one day.
  if (cell.progress >= 1 && before < 1 && cell.compost) cell.compost = false;
  cell.pollinated = false;
  // Soil dries out overnight.
  cell.moisture = Math.max(0, cell.moisture - 35);
  return cell.progress >= 1 && before < 1 ? crop.name : null;
}

export function harvestYield(cell) {
  let n = 1;
  if (cell.compost) n += 1;
  if (cell.pollinated) n += 1;
  return n;
}

// Roll tomorrow's weather. Rain soaks every bed.
export function rollWeather(rnd) {
  const r = rnd();
  if (r < 0.58) return 'clear';
  if (r < 0.78) return 'rain';
  if (r < 0.93) return 'cloudy';
  return 'meteor';
}

export function weatherLabel(w) {
  return { clear: 'Clear night', rain: 'Rain', cloudy: 'Cloudy', meteor: 'Meteor shower' }[w] || w;
}

// Slugs creep in overnight onto planted beds (max 3 at once).
export function spawnSlugs(state, rnd) {
  const planted = state.cells.map((c, i) => ({ c, i })).filter(({ c }) => c.cropId && !c.slug);
  const existing = state.cells.filter((c) => c.slug).length;
  if (planted.length === 0 || existing >= 3) return 0;
  let spawned = 0;
  for (const { c } of planted) {
    if (existing + spawned >= 3) break;
    if (rnd() < 0.12) { c.slug = true; spawned++; }
  }
  return spawned;
}
