'use strict';

/* --------------------------- чит-коды --------------------------- */

// Чит-телепорт в «Цех отдыха» (последний этаж с skill 'bounce').
function teleportToRest() {
  if (!factory) {
    showBanner('ЦЕХ ОТДЫХА ДОСТУПЕН В РЕЖИМЕ ПОБЕГА');
    return;
  }
  const idx = factory.route.findIndex(plan => plan.shop.skill === 'bounce');
  if (idx < 0) return;
  factory.index = idx;
  loadWorkshop();
  // Мишка (слот 0 плана) стоит в (offset, 0). Игрок — перед ним, вне коллайдера (z > 3.5).
  const plan = factory.route[factory.index];
  Object.assign(player, { x: plan.offset, y: 0, z: 5, vy: 0, onGround: true, airJumps: 0, kx: 0, kz: 0 });
  yaw = Math.PI; pitch = 0;
  updatePlayer(0);
  updateGroundShadows();
  showBanner('ТЕЛЕПОРТ: ЦЕХ ОТДЫХА');
}

window.addEventListener('keydown', e => {
  if (e.code !== 'KeyJ' || e.repeat) return;
  if (state !== 'playing' || rewardDialog.open || factoryLocked()) return;
  teleportToRest();
});