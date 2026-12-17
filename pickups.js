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
    hp = Math.min(CFG.maxHp, hp + item.health);
    const restored = Math.ceil(hp) - before;
    message = restored ? `+ ${restored} HP` : 'Аптечка';
  } else {
    const fallback = mode === 'escape' ? craftedWeapon : 0;
    const index = weaponIdx === PISTOL_SLOT ? fallback : weaponIdx;
    if (index === null) return;
    const amount = WEAPONS[index].mag * item.magazines;
    reserves[index] += amount;
    message = `+ ${amount} патронов`;
    if (index === weaponIdx && !mag) startReload();
  }
  Snd.tone('sine', 580, 1120, .13, .09);
  spawnPopup(message, window.innerWidth * .52, window.innerHeight * .64, item.color);
}
