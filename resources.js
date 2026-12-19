'use strict';

const runResources = { debt: 0, paid: 0, energy: 0, recharge: 0 };

function resetResources() {
  Object.assign(runResources, { debt: CFG.initialDebt, paid: 0, energy: maxEnergy(), recharge: 0 });
}

function spendEnergy(cost = 1) {
  if (enabled('infinite_energy') && cost > 0) return true;
  if (runResources.energy < cost) return false;
  runResources.energy = Math.min(maxEnergy(), runResources.energy - cost);
  return true;
}

function rechargeEnergy(seconds) {
  const r = runResources;
  if (finisher?.grab || r.energy === maxEnergy()) return;
  r.recharge += seconds * Math.max(0, stat('energy_regen'));
  while (r.recharge >= CFG.energyInterval - 1e-8 && r.energy < maxEnergy()) {
    r.energy++;
    r.recharge = Math.max(0, r.recharge - CFG.energyInterval);
  }
  if (r.energy === maxEnergy()) r.recharge = 0;
}

function changeDebt(enemy, revived) {
  const price = CFG.prices[enemy.isBoss ? 'boss' : enemy.type];
  const delta = revived ? -price : Math.min(runResources.debt, price);
  runResources.paid += delta;
  runResources.debt -= delta;
}
