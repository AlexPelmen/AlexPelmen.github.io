'use strict';

const pickupTypes = {
  runner: { health: 25, color: '#49ffa3' },
  chaser: { magazines: 3, color: '#ffcb45' },
  tank: { magazines: 6, color: '#50ccff' },
};

function grantFinisherReward(enemy) {
  const item = pickupTypes[enemy.type];
  if (!item) return;
  let message;
  if (item.health) {
    const before = Math.ceil(hp);
    hp = Math.min(maxHealth(), hp + stat('finisher_reward', item.health));
    const restored = Math.ceil(hp) - before;
    message = restored ? `+ ${restored} HP` : 'Аптечка';
  } else if (weaponAvailable(weaponIdx)) {
    const weapon = WEAPONS[weaponIdx];
    const before = reserves[weaponIdx];
    const added = before === Infinity ? 0 : Math.min(Math.round(stat('finisher_reward', weapon.mag * item.magazines)), reserveCapacity(weapon) - before);
    reserves[weaponIdx] += added;
    message = added ? `+ ${added} патронов` : 'Запас полон';
    if (!mag) startReload();
  } else return;
  Snd.tone('sine', 580, 1120, .13, .09);
  spawnPopup(message, window.innerWidth * .52, window.innerHeight * .64, item.color);
}
