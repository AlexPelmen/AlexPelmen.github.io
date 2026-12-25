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
  adminTeleport(factory.route[idx].shop,true);
}

window.addEventListener('keydown', e => {
  if (e.code !== 'KeyJ' || e.repeat) return;
  if (state !== 'playing' || rewardDialog.open || factoryLocked()) return;
  teleportToRest();
});