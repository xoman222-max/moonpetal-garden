// Moonpetal Garden — all drawing: night sky, beds, crops, panels, HUD, modals.
import {
  CANVAS_W, CANVAS_H, CROPS, LAYOUT, MOON_PHASES, TOOLS, cellRect, pointIn,
} from './config.js';
import { cropById, seasonFactor } from './config.js';
import { growthStage, isReady, weatherLabel } from './crops.js';
import { isFullMoon, moonPhaseIndex, seasonOf } from './state.js';
import { currentGoal } from './shop.js';

const FONT_UI = '13px system-ui, sans-serif';
const FONT_UI_B = 'bold 13px system-ui, sans-serif';
const FONT_TITLE = 'bold 24px Georgia, serif';
const FONT_H = 'bold 14px system-ui, sans-serif';

// Draw everything for one frame; returns the hit regions for input handling.
export function draw(ctx, state) {
  const hits = [];
  drawSky(ctx, state);
  drawTopBar(ctx, state, hits);
  drawCalendar(ctx, state);
  drawLeftPanel(ctx, state, hits);
  drawRightPanel(ctx, state, hits);
  drawBeds(ctx, state, hits);
  drawGardenStrip(ctx, state);
  drawToolBelt(ctx, state, hits);
  drawBees(ctx, state);
  drawParticles(ctx, state);
  drawCursorTool(ctx, state);
  drawToast(ctx, state);
  if (state.modal) drawSummaryModal(ctx, state, hits);
  if (state.helpOpen) drawHelpOverlay(ctx, state, hits);
  return hits;
}

// ---- Background ------------------------------------------------------------
function drawSky(ctx, state) {
  const season = seasonOf(state);
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, season.sky);
  g.addColorStop(0.55, '#0e1a2e');
  g.addColorStop(1, '#0a1424');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Stars.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % CANVAS_W;
    const y = (i * 89.3) % 420;
    const tw = 0.35 + 0.3 * Math.sin(state.time / 900 + i * 1.7);
    ctx.globalAlpha = Math.max(0.08, tw);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // The moon, high in the sky, clear of the buttons.
  const mx = 1005, my = 27;
  const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 46);
  glow.addColorStop(0, 'rgba(255, 244, 200, 0.5)');
  glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - 50, my - 50, 100, 100);
  drawMoonFace(ctx, mx, my, moonPhaseIndex(state));
}

function drawMoonFace(ctx, x, y, phase) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffedb8';
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 30, 55, 0.85)';
  // Shadow sweeps with the phase: 0 new (fully dark) .. 4 full (none) .. 7 back to dark.
  const dark = Math.abs(phase - 4) / 4;
  if (dark > 0.02) {
    ctx.beginPath();
    ctx.arc(x + (phase <= 4 ? 1 : -1) * dark * 26, y, 17, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- Top bar ---------------------------------------------------------------
function drawTopBar(ctx, state, hits) {
  const season = seasonOf(state);
  ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, 54);
  ctx.fillStyle = '#2c4a6b';
  ctx.fillRect(0, 54, CANVAS_W, 1);

  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_TITLE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Moonpetal Garden', 16, 28);

  // Coins.
  drawCoin(ctx, 300, 27, 11);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.coins}`, 318, 28);

  // Day + season.
  ctx.fillStyle = '#cfe6ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${season.name}  ·  Day ${state.day} / ${season.days}`, 560, 28);

  // Weather + moon.
  ctx.font = FONT_UI;
  ctx.fillStyle = '#a8c8e8';
  ctx.fillText(`${weatherLabel(state.weather)}  ·  ${MOON_PHASES[moonPhaseIndex(state)]}`, 800, 28);
  if (isFullMoon(state)) {
    ctx.fillStyle = '#e9d5ff';
    ctx.fillText('Full moon: moon crops grow 2x!', 800, 46);
  }

  // End Day button.
  const endBtn = { x: 1052, y: 9, w: 128, h: 36 };
  button(ctx, endBtn, '#3d6b4f', '#7ddc8a', 'End Day  (Space)');
  hits.push({ ...endBtn, type: 'endDay' });
  const helpBtn = { x: 1188, y: 9, w: 76, h: 36 };
  button(ctx, helpBtn, '#27405e', '#9fc6ff', 'Help  (H)');
  hits.push({ ...helpBtn, type: 'help' });
}

function button(ctx, r, bg, fg, label) {
  ctx.fillStyle = bg;
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
}

// ---- Season calendar strip -------------------------------------------------
function drawCalendar(ctx, state) {
  const season = seasonOf(state);
  ctx.fillStyle = 'rgba(10, 18, 36, 0.6)';
  ctx.fillRect(0, 55, CANVAS_W, 37);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(season.name.toUpperCase(), 16, 74);
  const x0 = 118, cw = 30, gap = 4;
  for (let d = 1; d <= season.days; d++) {
    const x = x0 + (d - 1) * (cw + gap);
    const cur = d === state.day;
    ctx.fillStyle = cur ? '#ffd76a' : (d < state.day ? '#2c4a6b' : '#16283f');
    roundRect(ctx, x, 62, cw, 22, 5);
    ctx.fill();
    ctx.fillStyle = cur ? '#1a1206' : '#bcd6f2';
    ctx.font = cur ? 'bold 12px system-ui, sans-serif' : '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${d}`, x + cw / 2, 74);
  }
  ctx.fillStyle = '#8fb4d8';
  ctx.font = FONT_UI;
  ctx.textAlign = 'right';
  ctx.fillText(`${season.days - state.day} days left in ${season.name}`, 1264, 74);
}

// ---- Left panel: seed satchel + harvest basket ------------------------------
function drawLeftPanel(ctx, state, hits) {
  const p = LAYOUT.leftPanel;
  panel(ctx, p, 'SEED SATCHEL');
  let y = p.y + 34;
  for (const crop of CROPS) {
    const count = state.seeds[crop.id] || 0;
    const selected = state.tool === 'seed' && state.selectedSeed === crop.id;
    const row = { x: p.x + 8, y, w: p.w - 16, h: 38 };
    ctx.fillStyle = selected ? 'rgba(255, 215, 106, 0.22)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 6);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.5; ctx.stroke(); }
    // Crop colour dot.
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(row.x + 14, row.y + 19, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = FONT_UI_B;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(crop.name, row.x + 28, row.y + 13);
    ctx.fillStyle = '#8fb4d8';
    ctx.font = '11px system-ui, sans-serif';
    const sf = seasonFactor(crop, seasonOf(state).id);
    ctx.fillText(sf >= 1.1 ? 'in season' : sf >= 1 ? 'any season' : 'out of season', row.x + 28, row.y + 29);
    ctx.fillStyle = count > 0 ? '#ffd76a' : '#5a7290';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`x${count}`, row.x + row.w - 52, row.y + 19);
    const buy = { x: row.x + row.w - 44, y: row.y + 7, w: 38, h: 24 };
    button(ctx, buy, count > 0 && state.coins >= crop.seedPrice ? '#2c5a3c' : '#22303f', '#bfe8c8', `${crop.seedPrice}c`);
    hits.push({ ...row, type: 'seed', id: crop.id });
    hits.push({ ...buy, type: 'buySeed', id: crop.id });
    y += 40;
  }

  // Harvest basket.
  const hy = p.y + 34 + CROPS.length * 40 + 8;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_H;
  ctx.textAlign = 'left';
  ctx.fillText('HARVEST BASKET', p.x + 10, hy + 6);
  let yy = hy + 22;
  const stocked = CROPS.filter((c) => (state.harvest[c.id] || 0) > 0);
  if (stocked.length === 0) {
    ctx.fillStyle = '#5a7290';
    ctx.font = FONT_UI;
    ctx.fillText('Nothing harvested yet.', p.x + 10, yy + 8);
    yy += 26;
  }
  for (const crop of stocked) {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(p.x + 18, yy + 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = FONT_UI;
    ctx.fillText(`${crop.name}  x${state.harvest[crop.id]}`, p.x + 30, yy + 9);
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'right';
    ctx.fillText(`${crop.sellPrice}c ea`, p.x + p.w - 12, yy + 9);
    ctx.textAlign = 'left';
    yy += 24;
  }
  const sell = { x: p.x + 8, y: Math.min(yy + 4, p.y + p.h - 42), w: p.w - 16, h: 32 };
  button(ctx, sell, stocked.length ? '#8a6d1f' : '#22303f', '#ffe9a8', 'Sell All Harvest');
  hits.push({ ...sell, type: 'sellAll' });
}

// ---- Right panel: moon, orders, goal, compost ------------------------------
function drawRightPanel(ctx, state, hits) {
  const p = LAYOUT.rightPanel;
  panel(ctx, p, 'MOON & MARKET');
  let y = p.y + 34;
  // Moon phase.
  drawMoonFace(ctx, p.x + 26, y + 16, moonPhaseIndex(state));
  ctx.fillStyle = '#eaf2ff';
  ctx.font = FONT_UI_B;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(MOON_PHASES[moonPhaseIndex(state)], p.x + 52, y + 10);
  ctx.fillStyle = '#8fb4d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(isFullMoon(state) ? 'Moon crops grow 2x today' : 'Full moon in ' + ((4 - moonPhaseIndex(state) + 8) % 8 || 8) + ' days', p.x + 52, y + 26);
  ctx.fillStyle = '#a8c8e8';
  ctx.font = FONT_UI;
  ctx.fillText(`Tonight: ${weatherLabel(state.weather)}`, p.x + 10, y + 48);
  if (state.weather === 'rain') ctx.fillText('Rain will water every bed.', p.x + 10, y + 66);
  else if (state.weather === 'meteor') ctx.fillText('Meteors bless moon crops!', p.x + 10, y + 66);
  y += 78;

  // Market orders.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_H;
  ctx.fillText('MARKET ORDERS', p.x + 10, y + 6);
  y += 22;
  state.orders.forEach((order, i) => {
    const crop = cropById(order.cropId);
    const have = state.harvest[order.cropId] || 0;
    const row = { x: p.x + 8, y, w: p.w - 16, h: 56 };
    ctx.fillStyle = order.done ? 'rgba(125, 220, 138, 0.12)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 6);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(row.x + 14, row.y + 16, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = FONT_UI_B;
    ctx.fillText(`${order.qty}x ${crop.name}`, row.x + 28, row.y + 13);
    ctx.fillStyle = '#ffd76a';
    ctx.font = FONT_UI;
    ctx.fillText(`Reward ${order.reward}c  (have ${have})`, row.x + 28, row.y + 30);
    if (!order.done) {
      const del = { x: row.x + row.w - 66, y: row.y + 30, w: 58, h: 20 };
      button(ctx, del, have >= order.qty ? '#2c5a3c' : '#22303f', '#bfe8c8', 'Deliver');
      hits.push({ ...del, type: 'order', idx: i });
    } else {
      ctx.fillStyle = '#7ddc8a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('DONE', row.x + row.w - 10, row.y + 42);
      ctx.textAlign = 'left';
    }
    y += 62;
  });

  // Season goal.
  const season = seasonOf(state);
  const goal = currentGoal(state);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_H;
  ctx.fillText('SEASON GOAL', p.x + 10, y + 10);
  ctx.fillStyle = '#8fb4d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(season.goalText, p.x + 10, y + 28);
  const bar = { x: p.x + 10, y: y + 36, w: p.w - 20, h: 12 };
  ctx.fillStyle = '#16283f';
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 6);
  ctx.fill();
  ctx.fillStyle = state.goalDone ? '#7ddc8a' : '#ffd76a';
  const frac = Math.min(1, state.seasonEarnings / goal);
  if (frac > 0) { roundRect(ctx, bar.x, bar.y, bar.w * frac, bar.h, 6); ctx.fill(); }
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`${state.seasonEarnings} / ${goal}c${state.goalDone ? '  +100 bonus earned' : ''}`, p.x + 10, y + 62);
  y += 76;

  // Compost.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_H;
  ctx.fillText('COMPOST', p.x + 10, y + 6);
  ctx.fillStyle = '#8fb4d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`You have ${state.compost}. Tool 5 feeds a cell:`, p.x + 10, y + 22);
  ctx.fillText('1.5x growth, +1 harvest.', p.x + 10, y + 37);
  const cb = { x: p.x + 10, y: y + 46, w: p.w - 20, h: 28 };
  button(ctx, cb, state.coins >= 25 ? '#5a3d1e' : '#22303f', '#ffd9a0', `Buy compost — 25c`);
  hits.push({ ...cb, type: 'buyCompost' });
  y += 84;

  // Tip.
  ctx.fillStyle = '#5a7290';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Tip: water every day — wet', p.x + 10, y + 6);
  ctx.fillText('soil grows 1.5x faster.', p.x + 10, y + 20);
  ctx.fillText('Bees pollinate flowers for', p.x + 10, y + 34);
  ctx.fillText('extra yield. Click slugs away!', p.x + 10, y + 48);
}

function panel(ctx, p, title) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.66)';
  roundRect(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT_H;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, p.x + 10, p.y + 16);
}

// ---- Beds ------------------------------------------------------------------
function drawBeds(ctx, state, hits) {
  // Ground patch behind the beds.
  ctx.fillStyle = 'rgba(20, 34, 22, 0.55)';
  roundRect(ctx, 262, 108, 748, 478, 16);
  ctx.fill();
  const hover = state.hoverCell;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      const rc = cellRect(r, c);
      const cell = state.cells[r * 6 + c];
      drawCell(ctx, state, cell, rc, hover && hover.row === r && hover.col === c);
      hits.push({ ...rc, type: 'cell', row: r, col: c });
    }
  }
  // Bed labels.
  ctx.fillStyle = '#5a7290';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BED A', 268, 140);
  ctx.fillText('BED B', 268, 252);
  ctx.fillText('BED C', 268, 364);
  ctx.fillText('BED D', 268, 476);
}

function drawCell(ctx, state, cell, rc, hovered) {
  // Soil: darker when wet.
  const wet = cell.moisture / 100;
  const base = cell.tilled ? [58 + wet * 10, 42 + wet * 14, 30 + wet * 22] : [34, 44, 34];
  ctx.fillStyle = `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`;
  roundRect(ctx, rc.x, rc.y, rc.w, rc.h, 10);
  ctx.fill();
  ctx.strokeStyle = hovered ? '#ffd76a' : 'rgba(140,180,220,0.18)';
  ctx.lineWidth = hovered ? 2.5 : 1;
  ctx.stroke();
  if (!cell.tilled) {
    // Wild grass tufts on untilled soil.
    ctx.strokeStyle = '#3f6b4a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = rc.x + 24 + i * 28, gy = rc.y + 70;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 5, gy - 14);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 4, gy - 17);
      ctx.stroke();
    }
    return;
  }
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(rc.x + 10, rc.y + i * 26);
    ctx.lineTo(rc.x + rc.w - 10, rc.y + i * 26);
    ctx.stroke();
  }
  if (cell.cropId) {
    const crop = cropById(cell.cropId);
    drawCrop(ctx, crop, growthStage(cell), rc.x + rc.w / 2, rc.y + rc.h / 2 + 6, state.time);
    if (isReady(cell)) {
      // Ready glow ring + sparkle.
      ctx.save();
      ctx.strokeStyle = crop.glow;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(state.time / 300);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rc.x + rc.w / 2, rc.y + rc.h / 2 + 6, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('READY', rc.x + rc.w / 2, rc.y + 14);
    }
    if (cell.pollinated) {
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('✿', rc.x + 6, rc.y + 16);
    }
  }
  if (cell.compost) {
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.arc(rc.x + rc.w - 14, rc.y + rc.h - 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9b380';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('C', rc.x + rc.w - 14, rc.y + rc.h - 11);
  }
  if (cell.slug) drawSlug(ctx, rc.x + rc.w / 2 + 22, rc.y + rc.h - 22);
  // Moisture bar.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(rc.x + 8, rc.y + rc.h - 8, rc.w - 16, 4);
  ctx.fillStyle = cell.moisture >= 70 ? '#4db2ff' : cell.moisture >= 30 ? '#7fb8d8' : '#c98f4d';
  ctx.fillRect(rc.x + 8, rc.y + rc.h - 8, (rc.w - 16) * (cell.moisture / 100), 4);
}

// One crop plant at a growth stage, centred at (x, y) = soil line.
function drawCrop(ctx, crop, stage, x, y, time) {
  const sway = Math.sin(time / 700 + x * 0.05) * 2;
  ctx.save();
  ctx.translate(x + sway, y);
  if (crop.moon && stage >= 2) {
    ctx.shadowColor = crop.glow;
    ctx.shadowBlur = 14 + 6 * Math.sin(time / 400);
  }
  if (stage === 0) {
    // Sprout: two little leaves.
    ctx.strokeStyle = '#5da864';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
    leaf(ctx, -7, -10, -10);
    leaf(ctx, 7, -10, 10);
  } else if (stage === 1) {
    ctx.strokeStyle = '#4c9455';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -14, 0, -26); ctx.stroke();
    leaf(ctx, -10, -14, -14);
    leaf(ctx, 10, -18, 14);
    leaf(ctx, -6, -24, -10);
  } else if (stage === 2) {
    ctx.strokeStyle = '#3f7d49';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -20, 0, -38); ctx.stroke();
    leaf(ctx, -14, -18, -18);
    leaf(ctx, 14, -24, 18);
    leaf(ctx, -10, -32, -12);
    // Bud.
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(0, -42, 7, 0, Math.PI * 2); ctx.fill();
  } else {
    drawMaturePlant(ctx, crop);
  }
  ctx.restore();
}

function drawMaturePlant(ctx, crop) {
  ctx.strokeStyle = '#3f7d49';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5, -22, 0, -44); ctx.stroke();
  leaf(ctx, -16, -20, -20);
  leaf(ctx, 16, -26, 20);
  leaf(ctx, -12, -36, -14);
  ctx.fillStyle = crop.fruit;
  switch (crop.shape) {
    case 'petal': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 11, -48 + Math.sin(a) * 11, 8, 12, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath(); ctx.arc(0, -48, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'star': {
      star(ctx, 0, -48, 16, 7, 5);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -48, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'leaf': {
      ctx.fillStyle = crop.color;
      ctx.beginPath(); ctx.ellipse(0, -46, 20, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-12, -38, 13, 9, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, -38, 13, 9, 0.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'melon': {
      ctx.beginPath(); ctx.arc(0, -44, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -60); ctx.quadraticCurveTo(6, -68, 12, -64); ctx.stroke();
      break;
    }
    case 'pepper': {
      for (const dx of [-11, 0, 11]) {
        ctx.beginPath(); ctx.ellipse(dx, -46, 6, 13, dx * 0.02, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'pumpkin': {
      ctx.beginPath(); ctx.arc(0, -42, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
      for (const dx of [-9, 0, 9]) {
        ctx.beginPath(); ctx.arc(dx, -42, 13, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
      }
      ctx.strokeStyle = '#2e7d32';
      ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(4, -66, 10, -62); ctx.stroke();
      break;
    }
    case 'turnip': {
      ctx.beginPath(); ctx.ellipse(0, -34, 12, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5da864'; ctx.lineWidth = 3;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(dx, -46); ctx.quadraticCurveTo(dx - 4, -58, dx - 8, -62); ctx.stroke();
      }
      break;
    }
    case 'herb': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.strokeStyle = crop.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -40);
        ctx.lineTo(Math.cos(a) * 16, -40 + Math.sin(a) * 12 - 8); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(Math.cos(a) * 16, -48 + Math.sin(a) * 12, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default:
      ctx.beginPath(); ctx.arc(0, -46, 13, 0, Math.PI * 2); ctx.fill();
  }
}

function leaf(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * 0.03);
  ctx.fillStyle = '#5da864';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function star(ctx, x, y, rOuter, rInner, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSlug(ctx, x, y) {
  ctx.fillStyle = '#b08954';
  ctx.beginPath(); ctx.ellipse(x, y, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b08954'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 8, y - 6); ctx.lineTo(x + 11, y - 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 12, y - 5); ctx.lineTo(x + 15, y - 12); ctx.stroke();
  ctx.fillStyle = '#1a1206';
  ctx.beginPath(); ctx.arc(x + 11, y - 14, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 15, y - 12, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SLUG!', x, y - 20);
}

// ---- Garden strip: pond, lanterns, fireflies --------------------------------
function drawGardenStrip(ctx, state) {
  // Pond.
  ctx.fillStyle = '#123a4d';
  ctx.beginPath(); ctx.ellipse(360, 640, 90, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(127, 227, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(360, 640, 70, 24, 0, 0.2, Math.PI * 1.2); ctx.stroke();
  ctx.fillStyle = '#7fe3ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('moon pond', 360, 642);
  // Lanterns along the path: warm paper lanterns on short posts.
  for (let i = 0; i < 3; i++) {
    const lx = 560 + i * 130, ly = 622;
    const flick = 0.7 + 0.3 * Math.sin(state.time / 300 + i * 2);
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 32);
    lg.addColorStop(0, `rgba(255, 190, 90, ${0.5 * flick})`);
    lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lx - 34, ly - 34, 68, 68);
    ctx.fillStyle = '#5a3d1e';
    ctx.fillRect(lx - 1.5, ly - 2, 3, 22); // post
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(lx, ly - 12, 11, 13, 0, 0, Math.PI * 2); ctx.fill(); // lantern body
    ctx.fillStyle = '#8a5a1f';
    ctx.fillRect(lx - 5, ly - 27, 10, 4); // cap
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(lx - 1.5, ly + 1, 3, 7); // tassel
  }
  // Fireflies.
  for (let i = 0; i < 12; i++) {
    const fx = 300 + ((i * 173 + state.time * 0.02 * (i % 3 + 1)) % 660);
    const fy = 600 + 40 * Math.sin(state.time / 900 + i * 1.3) + (i % 4) * 8;
    ctx.fillStyle = '#ffe066';
    ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(state.time / 500 + i));
    ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Selected tool hint.
  const tool = TOOLS.find((t) => t.id === state.tool);
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const seedName = state.tool === 'seed' ? ` — ${cropById(state.selectedSeed).name}` : '';
  ctx.fillText(`Tool: ${tool.name}${seedName} · ${tool.hint}`, 640, 700);
}

// ---- Tool belt ---------------------------------------------------------------
function drawToolBelt(ctx, state, hits) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
  ctx.fillRect(0, 720, CANVAS_W, 80);
  ctx.fillStyle = '#2c4a6b';
  ctx.fillRect(0, 720, CANVAS_W, 1);
  let x = 16;
  for (const tool of TOOLS) {
    const slot = { x, y: 730, w: 148, h: 56 };
    const selected = state.tool === tool.id;
    ctx.fillStyle = selected ? 'rgba(255, 215, 106, 0.25)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke(); }
    drawToolIcon(ctx, tool.id, slot.x + 26, slot.y + 28, state);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tool.name, slot.x + 48, slot.y + 20);
    ctx.fillStyle = '#8fb4d8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`key ${tool.key}`, slot.x + 48, slot.y + 40);
    hits.push({ ...slot, type: 'tool', id: tool.id });
    x += 158;
  }
  // Right side hints.
  ctx.fillStyle = '#8fb4d8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Click a tool or seed, then click a bed cell.', 1264, 746);
  ctx.fillText('Space: End Day   ·   H: Help   ·   M: Sound', 1264, 766);
}

// Small tool glyphs for the belt and the cursor.
export function drawToolIcon(ctx, toolId, x, y, state) {
  ctx.save();
  ctx.translate(x, y);
  if (toolId === 'hand') {
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.ellipse(0, 2, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-8, -12, 4, 10); ctx.fillRect(-3, -14, 4, 12);
    ctx.fillRect(2, -14, 4, 12); ctx.fillRect(7, -11, 4, 9);
  } else if (toolId === 'can') {
    ctx.fillStyle = '#7fb8d8';
    ctx.beginPath(); ctx.roundRect(-12, -6, 20, 14, 4); ctx.fill();
    ctx.strokeStyle = '#7fb8d8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(16, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(-18, -10, -10, -12); ctx.stroke();
    ctx.fillStyle = '#4db2ff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(16 + i * 2, 12 + i * 2, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (toolId === 'trowel') {
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-8, -2); ctx.lineTo(8, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(-2.5, -14, 5, 12);
  } else if (toolId === 'seed') {
    const crop = state ? cropById(state.selectedSeed) : null;
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.roundRect(-10, -12, 20, 24, 3); ctx.fill();
    ctx.fillStyle = crop ? crop.color : '#7ddc8a';
    ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a4a2a';
    ctx.fillRect(-6, 6, 12, 2);
  } else if (toolId === 'compost') {
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath(); ctx.ellipse(0, 6, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5da864'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-8, -10); ctx.moveTo(2, -2); ctx.lineTo(4, -12); ctx.stroke();
  }
  ctx.restore();
}

// ---- Bees, particles, cursor, toast ------------------------------------------
function drawBees(ctx, state) {
  for (const bee of state.bees) {
    const bob = Math.sin(state.time / 200 + bee.bob) * 4;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(bee.x, bee.y + bob, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1206';
    ctx.fillRect(bee.x - 2, bee.y + bob - 4, 2, 8);
    ctx.fillRect(bee.x + 2, bee.y + bob - 4, 2, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(bee.x - 3, bee.y + bob - 6, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bee.x + 3, bee.y + bob - 6, 4, 2.5, 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'drop') {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, (1 - a) * 34 + 6, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawCursorTool(ctx, state) {
  if (!state.mouse || state.modal || state.helpOpen) return;
  const { x, y } = state.mouse;
  if (y < 100) return;
  ctx.save();
  ctx.globalAlpha = 0.95;
  drawToolIcon(ctx, state.tool, x, y - 6, state);
  // Watering can in hand: droplets trail when hovering a bed cell.
  if (state.tool === 'can' && state.hoverCell) {
    ctx.fillStyle = '#4db2ff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + 14 + i * 4, y + 12 + i * 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawToast(ctx, state) {
  if (!state.message || state.messageTimer <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.messageTimer / 60);
  ctx.font = '13px system-ui, sans-serif';
  const w = ctx.measureText(state.message).width + 28;
  ctx.fillStyle = 'rgba(8, 14, 28, 0.85)';
  roundRect(ctx, (CANVAS_W - w) / 2, 706, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#eaf2ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, CANVAS_W / 2, 720);
  ctx.restore();
}

// ---- Modals ------------------------------------------------------------------
function drawSummaryModal(ctx, state, hits) {
  const r = state.dayReport;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const box = { x: 390, y: 150, w: 500, h: 460 };
  ctx.fillStyle = '#101c30';
  roundRect(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${r.day} ends — ${r.seasonName}`, 640, box.y + 40);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.textAlign = 'left';
  let y = box.y + 84;
  for (const line of r.lines) {
    ctx.fillText(line, box.x + 36, y);
    y += 30;
  }
  y += 8;
  ctx.fillStyle = '#8fb4d8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Tomorrow: ${weatherLabel(r.tomorrowWeather)} · ${r.tomorrowMoon}`, box.x + 36, y);
  y += 26;
  ctx.fillText(`${r.seasonName} goal: ${r.earnings} / ${r.goal}c${r.goalDone ? ' — done! +100c bonus' : ''}`, box.x + 36, y);
  const btn = { x: box.x + 150, y: box.y + box.h - 64, w: 200, h: 40 };
  button(ctx, btn, '#3d6b4f', '#7ddc8a', 'Start Day ' + (r.nextDay) + '  (Space)');
  hits.push({ ...btn, type: 'modalClose' });
}

function drawHelpOverlay(ctx, state, hits) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const box = { x: 340, y: 130, w: 600, h: 480 };
  ctx.fillStyle = '#101c30';
  roundRect(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#9fc6ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('How to play Moonpetal Garden', 640, box.y + 40);
  const lines = [
    '1  Hand — click a glowing READY crop to harvest it.',
    '2  Watering Can — click a tilled cell to water it. Wet soil grows 1.5x.',
    '3  Trowel — click grass to till it; click a planted cell to clear it.',
    '4  Seeds — pick a seed in the satchel, then click a tilled cell to plant.',
    '5  Compost — feed a cell for 1.5x growth and +1 harvest.',
    '',
    'Space — end the day. Crops grow overnight from soil moisture.',
    'Rain waters every bed for free. Slugs stop growth — click them away.',
    'Bees pollinate flowers for extra yield. Full moon doubles moon crops.',
    'Fill market orders for bonus coins. Sell harvest in the basket.',
    'Each season has an earnings goal — reach it for a +100 coin bonus.',
    '',
    'Keys: 1-5 tools · Space end day · H help · M sound on/off',
  ];
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.textAlign = 'left';
  let y = box.y + 84;
  for (const line of lines) { ctx.fillText(line, box.x + 36, y); y += 26; }
  const btn = { x: box.x + 200, y: box.y + box.h - 60, w: 200, h: 38 };
  button(ctx, btn, '#27405e', '#9fc6ff', 'Close  (H)');
  hits.push({ ...btn, type: 'helpClose' });
}

// ---- Small helpers -----------------------------------------------------------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCoin(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a87c1f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#a87c1f';
  ctx.font = `bold ${r}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('c', x, y + 1);
  ctx.restore();
}

export function hitAt(hits, x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    if (pointIn(x, y, hits[i])) return hits[i];
  }
  return null;
}
