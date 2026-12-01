// Moonpetal Garden — shop and market orders: buying seeds/compost, selling harvest.
import { COMPOST_PRICE, cropById } from './config.js';
import { playCoin, playError } from './audio.js';

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop) return false;
  if (state.coins < crop.seedPrice) {
    state.message = `Not enough coins for ${crop.name} seeds (${crop.seedPrice}c).`;
    state.messageTimer = 200;
    playError();
    return false;
  }
  state.coins -= crop.seedPrice;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  state.message = `Bought 1 ${crop.name} seed for ${crop.seedPrice} coins.`;
  state.messageTimer = 200;
  playCoin();
  return true;
}

export function buyCompost(state) {
  if (state.coins < COMPOST_PRICE) {
    state.message = `Compost costs ${COMPOST_PRICE} coins — not enough.`;
    state.messageTimer = 200;
    playError();
    return false;
  }
  state.coins -= COMPOST_PRICE;
  state.compost += 1;
  state.message = `Bought 1 compost (${COMPOST_PRICE} coins). Use tool 5 on a bed cell.`;
  state.messageTimer = 260;
  playCoin();
  return true;
}

// Sell one crop type (or everything) from the harvest basket.
export function sellHarvest(state, cropId) {
  const n = state.harvest[cropId] || 0;
  if (n <= 0) return 0;
  const crop = cropById(cropId);
  const gain = n * crop.sellPrice;
  state.harvest[cropId] = 0;
  state.coins += gain;
  state.seasonEarnings += gain;
  state.stats.earned += gain;
  state.message = `Sold ${n} ${crop.name} for ${gain} coins.`;
  state.messageTimer = 220;
  playCoin();
  checkGoal(state);
  return gain;
}

export function sellAll(state) {
  let total = 0;
  for (const id of Object.keys(state.harvest)) total += sellHarvest(state, id);
  if (total === 0) {
    state.message = 'Harvest basket is empty — harvest ripe crops first.';
    state.messageTimer = 200;
    playError();
  }
  return total;
}

export function deliverOrder(state, idx) {
  const order = state.orders[idx];
  if (!order || order.done) return false;
  const have = state.harvest[order.cropId] || 0;
  if (have < order.qty) {
    state.message = `Need ${order.qty} ${cropById(order.cropId).name} — you have ${have}.`;
    state.messageTimer = 200;
    playError();
    return false;
  }
  state.harvest[order.cropId] -= order.qty;
  state.coins += order.reward;
  state.seasonEarnings += order.reward;
  state.stats.earned += order.reward;
  order.done = true;
  state.message = `Order filled! +${order.reward} coins.`;
  state.messageTimer = 240;
  playCoin();
  checkGoal(state);
  return true;
}

// Season goal: first time the season's earnings pass the target, pay a bonus.
export function checkGoal(state) {
  if (state.goalDone) return;
  const goal = currentGoal(state);
  if (state.seasonEarnings >= goal) {
    state.goalDone = true;
    state.coins += 100;
    state.message = `Season goal reached! Bonus +100 coins.`;
    state.messageTimer = 300;
    playCoin();
  }
}

export function currentGoal(state) {
  const goals = [250, 400, 500, 300];
  return goals[state.seasonIdx];
}
