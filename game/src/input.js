// Moonpetal Garden — input: mouse clicks on cells/panels/tools, keyboard shortcuts.
import { cellAt } from './config.js';
import { cropById } from './config.js';
import { growthStage, isReady } from './crops.js';
import { buyCompost, buySeed, deliverOrder, sellAll } from './shop.js';
import { hitAt } from './render.js';
import { playError, playHarvest, playPlant, playTill, playWater, toggleMute } from './audio.js';

export function attachInput(canvas, state, getHits, endDay) {
  const toGame = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 800,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    state.mouse = p;
    state.hoverCell = cellAt(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => { state.mouse = null; state.hoverCell = null; });

  canvas.addEventListener('click', (e) => {
    const p = toGame(e);
    handleClick(state, p.x, p.y, getHits(), endDay);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); endDay(); return; }
    if (k === 'h') { state.helpOpen = !state.helpOpen; return; }
    if (k === 'm') {
      const muted = toggleMute();
      state.message = muted ? 'Sound off.' : 'Sound on.';
      state.messageTimer = 120;
      return;
    }
    const toolKeys = { 1: 'hand', 2: 'can', 3: 'trowel', 4: 'seed', 5: 'compost' };
    if (toolKeys[k]) {
      state.tool = toolKeys[k];
      if (state.tool === 'seed' && !(state.seeds[state.selectedSeed] > 0)) {
        const first = Object.keys(state.seeds).find((id) => state.seeds[id] > 0);
        if (first) state.selectedSeed = first;
      }
    }
  });
}

export function handleClick(state, x, y, hits, endDay) {
  // Modals swallow every click.
  if (state.modal) {
    const hit = hitAt(hits, x, y);
    if (hit && hit.type === 'modalClose') closeModal(state);
    return;
  }
  if (state.helpOpen) {
    const hit = hitAt(hits, x, y);
    if (hit && hit.type === 'helpClose') state.helpOpen = false;
    else if (!hit) state.helpOpen = false;
    return;
  }
  const hit = hitAt(hits, x, y);
  if (!hit) return;
  switch (hit.type) {
    case 'endDay': endDay(); return;
    case 'help': state.helpOpen = true; return;
    case 'tool': state.tool = hit.id; return;
    case 'seed': state.selectedSeed = hit.id; state.tool = 'seed'; return;
    case 'buySeed': buySeed(state, hit.id); return;
    case 'sellAll': sellAll(state); return;
    case 'order': deliverOrder(state, hit.idx); return;
    case 'buyCompost': buyCompost(state); return;
    case 'cell': actOnCell(state, hit.row, hit.col); return;
    default: return;
  }
}

export function closeModal(state) {
  state.modal = null;
  state.dayReport = null;
}

function actOnCell(state, row, col) {
  const cell = state.cells[row * 6 + col];
  const cx = 300 + col * 112 + 52;
  const cy = 128 + row * 112 + 52;

  // A slug blocks everything until clicked away.
  if (cell.slug) {
    cell.slug = false;
    state.message = 'Slug shooed away! The crop can grow again.';
    state.messageTimer = 180;
    spawnSparkles(state, cx, cy, '#ffd76a');
    return;
  }

  if (state.tool === 'trowel') {
    if (!cell.tilled) {
      cell.tilled = true;
      cell.moisture = 20;
      state.message = 'Soil tilled. Plant a seed!';
      state.messageTimer = 140;
      playTill();
      spawnSparkles(state, cx, cy, '#c9a86a');
    } else if (cell.cropId) {
      const name = cropById(cell.cropId).name;
      cell.cropId = null; cell.progress = 0; cell.compost = false; cell.pollinated = false;
      state.message = `Cleared the ${name}.`;
      state.messageTimer = 140;
      playTill();
    } else {
      state.message = 'Already tilled — plant a seed here.';
      state.messageTimer = 140;
      playError();
    }
    return;
  }

  if (state.tool === 'can') {
    if (!cell.tilled) {
      state.message = 'Till the soil first (trowel, key 3).';
      state.messageTimer = 160;
      playError();
      return;
    }
    if (cell.moisture >= 100) {
      state.message = 'This soil is soaked already.';
      state.messageTimer = 140;
      return;
    }
    cell.moisture = Math.min(100, cell.moisture + 60);
    state.stats.watered++;
    playWater();
    spawnDrops(state, cx, cy);
    return;
  }

  if (state.tool === 'seed') {
    if (!cell.tilled) {
      state.message = 'Till the soil first (trowel, key 3).';
      state.messageTimer = 160;
      playError();
      return;
    }
    if (cell.cropId) {
      state.message = 'Something is already growing here.';
      state.messageTimer = 140;
      playError();
      return;
    }
    const have = state.seeds[state.selectedSeed] || 0;
    if (have <= 0) {
      state.message = `No ${cropById(state.selectedSeed).name} seeds — buy some in the satchel.`;
      state.messageTimer = 200;
      playError();
      return;
    }
    state.seeds[state.selectedSeed]--;
    cell.cropId = state.selectedSeed;
    cell.progress = 0;
    cell.compost = false;
    cell.pollinated = false;
    state.stats.planted++;
    playPlant();
    spawnSparkles(state, cx, cy, cropById(state.selectedSeed).color);
    state.floats.push({ x: cx, y: cy - 30, text: cropById(state.selectedSeed).name, life: 90, maxLife: 90, color: '#eaf2ff' });
    return;
  }

  if (state.tool === 'compost') {
    if (!cell.tilled || !cell.cropId) {
      state.message = 'Compost feeds a growing crop.';
      state.messageTimer = 160;
      playError();
      return;
    }
    if (cell.compost) {
      state.message = 'This cell is already fed.';
      state.messageTimer = 140;
      return;
    }
    if (state.compost <= 0) {
      state.message = 'No compost — buy some in the right panel.';
      state.messageTimer = 200;
      playError();
      return;
    }
    state.compost--;
    cell.compost = true;
    playPlant();
    spawnSparkles(state, cx, cy, '#d9b380');
    return;
  }

  // Hand: harvest.
  if (!cell.cropId) {
    state.message = cell.tilled ? 'Nothing growing here yet.' : 'Till the soil first (trowel, key 3).';
    state.messageTimer = 140;
    return;
  }
  if (!isReady(cell)) {
    const stage = ['a sprout', 'still growing', 'almost ripe'][growthStage(cell)];
    state.message = `Not ready — it is ${stage}. Water it to speed it up.`;
    state.messageTimer = 180;
    playError();
    return;
  }
  const crop = cropById(cell.cropId);
  const n = 1 + (cell.compost ? 1 : 0) + (cell.pollinated ? 1 : 0);
  state.harvest[cell.cropId] = (state.harvest[cell.cropId] || 0) + n;
  state.stats.harvested += n;
  cell.cropId = null; cell.progress = 0; cell.compost = false; cell.pollinated = false;
  cell.moisture = Math.max(0, cell.moisture - 10);
  playHarvest();
  spawnSparkles(state, cx, cy, crop.glow);
  state.floats.push({ x: cx, y: cy - 30, text: `+${n} ${crop.name}`, life: 100, maxLife: 100, color: '#ffd76a' });
}

export function spawnDrops(state, x, y) {
  for (let i = 0; i < 10; i++) {
    state.particles.push({
      kind: 'drop', x: x - 30 + Math.random() * 60, y: y - 40 + Math.random() * 20,
      vx: 0, vy: 2 + Math.random() * 2, life: 40, maxLife: 40, color: '#4db2ff',
    });
  }
}

export function spawnSparkles(state, x, y, color) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    state.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5 - 0.5,
      life: 30, maxLife: 30, color,
    });
  }
  state.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 30, maxLife: 30, color });
}
