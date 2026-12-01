// Moonpetal Garden — entry point: game loop, day flow, bees, particles.
import { CANVAS_W, CANVAS_H, SEASONS } from './config.js';
import { applyDemo, makeOrders, newGame, seasonOf } from './state.js';
import { growCell, rollWeather, spawnSlugs, weatherLabel } from './crops.js';
import { draw } from './render.js';
import { attachInput, closeModal, spawnSparkles } from './input.js';
import { checkGoal, currentGoal } from './shop.js';
import { isFullMoon, moonPhaseName } from './state.js';
import { playDay, playBee } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const state = newGame();
const demo = parseInt(params.get('demo') || '0', 10);
if (demo >= 1 && demo <= 4) applyDemo(state, demo);

let hits = [];
let last = performance.now();

attachInput(canvas, state, () => hits, endDay);

function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt / 16;
  updateParticles(dt);
  updateFloats(dt);
  updateBees(dt);
  hits = draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Day flow ---------------------------------------------------------------
function endDay() {
  if (state.modal || state.helpOpen) {
    if (state.modal) closeModal(state);
    else state.helpOpen = false;
    return;
  }
  const season = seasonOf(state);
  const rnd = mulberryRandom(state.totalDay * 2654435761 + 97);
  const lines = [];
  let grown = 0;
  for (const cell of state.cells) {
    const name = growCell(state, cell);
    if (name) { grown++; lines.push(`${name} is ready to harvest!`); }
  }
  const slugs = spawnSlugs(state, rnd);
  if (slugs > 0) lines.push(`${slugs} slug${slugs > 1 ? 's' : ''} crept onto the beds — click them away!`);
  // Advance the calendar.
  state.totalDay++;
  state.day++;
  if (state.day > season.days) {
    state.day = 1;
    state.seasonIdx = (state.seasonIdx + 1) % SEASONS.length;
    state.seasonEarnings = 0;
    state.goalDone = false;
    lines.push(`${seasonOf(state).name} begins — new season, new goal!`);
  }
  // Tomorrow's weather; rain soaks the beds.
  state.weather = rollWeather(rnd);
  if (state.weather === 'rain') {
    for (const cell of state.cells) if (cell.tilled) cell.moisture = Math.min(100, cell.moisture + 50);
    lines.push('Rain watered every bed overnight.');
  }
  if (state.weather === 'meteor' && isFullMoon(state)) {
    for (const cell of state.cells) if (cell.cropId) cell.progress = Math.min(1, cell.progress + 0.2);
    lines.push('A meteor shower blessed the moon crops!');
  }
  state.orders = makeOrders(state, state.totalDay);
  checkGoal(state);
  if (grown === 0 && lines.length === 0) lines.push('A quiet night. Watered beds grew a little.');
  if (grown > 0) lines.unshift(`${grown} crop${grown > 1 ? 's' : ''} finished growing.`);
  playDay();
  state.dayReport = {
    day: state.day === 1 ? season.days : state.day - 1,
    nextDay: state.day,
    seasonName: season.name,
    lines: lines.slice(0, 7),
    tomorrowWeather: state.weather,
    tomorrowMoon: moonPhaseName(state),
    earnings: state.seasonEarnings,
    goal: currentGoal(state),
    goalDone: state.goalDone,
  };
  state.modal = { type: 'summary' };
}

function mulberryRandom(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Ambient life -----------------------------------------------------------
function updateParticles(dt) {
  const step = dt / 16;
  for (const p of state.particles) {
    p.x += (p.vx || 0) * step;
    p.y += (p.vy || 0) * step;
    p.life -= step;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function updateFloats(dt) {
  const step = dt / 16;
  for (const f of state.floats) {
    f.y -= 0.6 * step;
    f.life -= step;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
}

function updateBees(dt) {
  const step = dt / 16;
  for (const bee of state.bees) {
    if (bee.wait > 0) { bee.wait -= step; continue; }
    const dx = bee.tx - bee.x, dy = bee.ty - bee.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) {
      // Landed on a flower: pollinate it, then pick a new target.
      if (bee.landed !== null && bee.landed !== undefined) {
        const cell = state.cells[bee.landed];
        if (cell && cell.cropId && !cell.pollinated) {
          cell.pollinated = true;
          spawnSparkles(state, bee.x, bee.y, '#ffe066');
          playBee();
        }
      }
      bee.wait = 120 + Math.random() * 120;
      const flowering = state.cells
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.cropId && c.progress >= 0.28 && !c.pollinated);
      if (flowering.length > 0) {
        const pick = flowering[Math.floor(Math.random() * flowering.length)];
        bee.landed = pick.i;
        const col = pick.i % 6, row = Math.floor(pick.i / 6);
        bee.tx = 300 + col * 112 + 52;
        bee.ty = 128 + row * 112 + 52;
      } else {
        bee.landed = null;
        bee.tx = 320 + Math.random() * 620;
        bee.ty = 160 + Math.random() * 380;
      }
      continue;
    }
    bee.x += (dx / d) * bee.speed * step;
    bee.y += (dy / d) * bee.speed * step;
  }
}

// Expose a little state for play-testing hooks.
window.__moonpetal = { state, endDay };
