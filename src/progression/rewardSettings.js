'use strict';

const shopKeys = {
  paint: 'paint', assemble: 'assembly', disc: 'grinding', arc: 'welding', melt: 'foundr',
  slam: 'stamping', rush: 'machine', block: 'packaging', salvo: 'warehous', ring: 'power',
  ice: 'cooling', pull: 'recycling', jam: 'electronics', beam: 'testing', acid: 'chemical',
  heal: 'maintenance', bounce: 'break',
};

let catalog;
function parseCatalog(data) {
  const subjects = new Map(data.effects.map(e => [e.id, e]));
  const items = Object.values(data.bosses).flatMap(b => b?.items ?? []);
  const cards = [...items, ...data.traits, ...Object.values(data.machines).flatMap(m => m.effects)];
  const byId = new Map();
  for (const card of cards) {
    if (!card.id || byId.has(card.id)) throw Error('Проверьте id у «' + card.name + '»');
    byId.set(card.id, card);
    for (const e of card.effects) {
      if (!subjects.has(e.effect_subject)) throw Error('Неизвестный эффект у «' + card.name + '»');
      modifier(e.effect_value);
    }
  }
  for (const key of Object.values(shopKeys)) {
    if (!data.machines[key]) throw Error('Нет описания станка ' + key);
  }
  return { ...data, items, cards, subjects, byId };
}

function installCatalog(data) {
  catalog = parseCatalog(data);
  for (const shop of SHOPS) {
    shop.key = shopKeys[shop.skill];
    shop.boss = catalog.bosses[shop.key]?.name || shop.boss;
  }
}

async function loadRewardSettings() {
  try {
    const response = await fetch('settings.json', { cache: 'no-store' });
    if (!response.ok) throw Error('HTTP ' + response.status);
    installCatalog(await response.json());
    startBtn.disabled = false;
  } catch (error) {
    const hint = document.getElementById('settings-hint');
    hint.textContent = 'Не удалось загрузить settings.json. ' + error.message;
    hint.hidden = false;
  }
}

function pickReward(pool, except) {
  const choices = pool.filter(c => c !== except && !progress.seen.has(c.id));
  return choices[Math.floor(Math.random() * choices.length)];
}

function randomItem() {
  const positive = Math.random() < .5;
  const items = catalog.items;
  return pickReward(items.filter(c => c.positive === positive)) || pickReward(items);
}

function randomEffect() {
  const actions = ['start_trial', 'random_item', 'random_effect', 'remove_negative_item', 'remove_weapon'];
  const candidates = catalog.cards.flatMap(c => c.effects).filter(e => !actions.includes(e.effect_subject));
  const effect = candidates[Math.floor(Math.random() * candidates.length)];
  if (!effect) return;
  const { name, desc } = catalog.subjects.get(effect.effect_subject);
  return { name, desc, effects: [effect] };
}
