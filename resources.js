'use strict';

const runResources = { debt: 0, energy: 0, recharge: 0 };

function resetResources() {
  Object.assign(runResources, { debt: CFG.initialDebt, energy: CFG.maxEnergy, recharge: 0 });
}

function spendEnergy(cost = 1) {
  if (runResources.energy < cost) return false;
  runResources.energy -= cost;
  return true;
}

function rechargeEnergy(seconds) {
  const r = runResources;
  if (finisher?.grab || r.energy === CFG.maxEnergy) return;
  r.recharge += seconds;
  while (r.recharge >= CFG.energyInterval - 1e-8 && r.energy < CFG.maxEnergy) {
    r.energy++;
    r.recharge = Math.max(0, r.recharge - CFG.energyInterval);
  }
  if (r.energy === CFG.maxEnergy) r.recharge = 0;
}

function changeDebt(enemy, revived) {
  const price = CFG.prices[enemy.isBoss ? 'boss' : enemy.type];
  runResources.debt = Math.max(0, runResources.debt + (revived ? price : -price));
}
