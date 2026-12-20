'use strict';

// Одна запись — одна операция над текущим значением, включая присваивание.
function modifier(value) {
  if (typeof value === 'boolean') return { mult: 0, add: Number(value) };
  const match = /^([=x+-])(\d+(?:\.\d+)?)(%?)$/.exec(value);
  if (!match) throw Error('Неверное значение эффекта ' + value);
  const [, op, amount, percent] = match;
  const n = Number(amount) * (op === '-' ? -1 : 1) / (percent ? 100 : 1);
  if (op === '=') return { mult: 0, add: n };
  if (op === 'x') return { mult: n, add: 0 };
  return percent ? { mult: 1 + n, add: 0 } : { mult: 1, add: n };
}

function compileEffects(entries) {
  const operations = new Map();
  for (const { card, paid } of entries) {
    for (const effect of card.effects) {
      const key = effect.effect_subject;
      if (!operations.has(key)) operations.set(key, []);
      operations.get(key).push({ ...effect, paid, ...modifier(effect.effect_value) });
    }
  }
  return operations;
}

function stat(key, base = 1) {
  const steps = progress.operations.get(key);
  if (!steps) return base;
  for (const { mult, add, min = -Infinity, max = Infinity } of steps) {
    base = Math.max(min, Math.min(max, base * mult + add));
  }
  return base;
}

const enabled = key => !!stat(key, 0);
const chance = key => progress.operations.has(key) && Math.random() < stat(key, 0);
const effectOptions = key => progress.operations.get(key)?.at(-1);
const maxHealth = () => Math.max(1, stat('health', CFG.maxHp));
const maxEnergy = () => Math.max(0, Math.round(stat('energy', CFG.maxEnergy)));
function actionCost(grab) {
  const cost = grab ? stat('fight_cost', CFG.grabCost) : stat('finisher_cost', 1);
  return enabled('infinite_energy') ? Math.min(0, cost) : cost;
}
const applauseDuration = () => Math.max(0, stat('applause_duration', APPLAUSE_DURATION));

function newProgress() {
  return { entries: [], seen: new Set(), operations: new Map(), pistol: true };
}

let progress = newProgress();
let progressionEnabled = true;
const originalWeapons = WEAPONS.map(w => ({ ...w }));

// Платежи за роботов между двумя наградами должны остаться в том же порядке.
function rebuildDebt() {
  let debt = CFG.initialDebt, previous = 0;
  for (const { paid, mult, add } of progress.operations.get('debt') ?? []) {
    debt = Math.max(0, debt - (paid - previous));
    debt = Math.max(0, Math.round(debt * mult + add));
    previous = paid;
  }
  runResources.debt = Math.max(0, debt - (runResources.paid - previous));
}

function rebuildStats() {
  progress.operations = compileEffects(progress.entries);
  rebuildDebt();
  WEAPONS.forEach((w, index) => {
    const base = originalWeapons[index];
    w.mag = Math.max(1, Math.round(stat('magazine_size', base.mag)));
    w.reserveLimit = base.reserveLimit === Infinity ? Infinity : Math.max(0, Math.round(stat('ammo_capacity', base.reserveLimit)));
    w.interval = base.interval / Math.max(.001, stat('fire_rate'));
    w.reload = base.reload / Math.max(.001, stat('reload_speed'));
    w.pellets = Math.max(1, Math.round(stat('bullet_count', base.pellets)));
    w.pierce = Math.max(1, Math.round(stat('penetration', base.pierce || 1)));
    mags[index] = Math.min(mags[index], w.mag);
    reserves[index] = Math.min(reserves[index], reserveCapacity(w));
  });
  mag = Math.min(mag, WEAPONS[weaponIdx].mag);
  runResources.energy = Math.min(maxEnergy(), runResources.energy);
  hp = Math.min(hp, maxHealth());
  hudCache.hp = -1;
}

function snapshotRewards() {
  return { entries: progress.entries.slice(), seen: new Set(progress.seen), pistol: progress.pistol };
}

function restoreRewards(saved) {
  progress = newProgress();
  if (progressionEnabled && saved) {
    progress.entries = saved.entries.slice();
    progress.seen = new Set(saved.seen);
    progress.pistol = saved.pistol;
  }
  rebuildStats();
  hp = maxHealth();
}

function discardWeapon(index) {
  if (index == null || !weaponAvailable(index)) return;
  if (index === PISTOL_SLOT) progress.pistol = false;
  else craftedWeapon = null;
  mags[index] = reserves[index] = 0;
  if (weaponIdx === index) {
    reloading = false;
    reloadWrapEl.classList.add('hidden');
    const next = WEAPONS.findIndex((_, i) => weaponAvailable(i));
    // Сохраняем допустимый индекс для анимаций рук даже с пустыми слотами.
    if (next >= 0) weaponIdx = next;
    mag = mags[weaponIdx];
    applyGunVisual();
  }
  updateWeaponSlots();
}

function grantReward(card, kind, weapon) {
  if (!progressionEnabled || !card || (kind !== 'effect' && progress.seen.has(card.id))) return;
  if (kind !== 'effect') progress.seen.add(card.id);
  progress.entries.push({ card, kind, paid: runResources.paid });
  rebuildStats();
  for (const effect of card.effects) {
    switch (effect.effect_subject) {
      case 'remove_weapon': discardWeapon(weapon); break;
      case 'remove_main_weapon': discardWeapon(craftedWeapon ?? PISTOL_SLOT); break;
      case 'random_item': revealReward(randomItem(), 'item', card.name); break;
      case 'random_effect': revealReward(randomEffect(), 'effect', card.name); break;
      case 'start_trial': beginTrial(effect); break;
    }
  }
}

function shredItem(entry) {
  progress.entries = progress.entries.filter(e => e !== entry);
  rebuildStats();
}
