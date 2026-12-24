'use strict';

/* --------------------------- HUD и всплывашки --------------------------- */

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ':' + String(sec).padStart(2, '0');
}

let bannerTimer = null;
function showBanner(text) {
  bannerEl.classList.add('hidden');
  void bannerEl.offsetWidth; // перезапуск CSS-анимации
  bannerEl.textContent = text;
  bannerEl.classList.remove('hidden');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => bannerEl.classList.add('hidden'), 2200);
}

function worldToScreen(pos) {
  tmpV4.copy(pos).project(camera);
  const behind = tmpV4.z > 1;
  return {
    x: behind ? window.innerWidth / 2 : (tmpV4.x * 0.5 + 0.5) * window.innerWidth,
    y: behind ? window.innerHeight * 0.4 : (-tmpV4.y * 0.5 + 0.5) * window.innerHeight,
  };
}

function spawnPopup(text, x, y, color) {
  const el = document.createElement('div');
  el.className = 'score-pop';
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.color = color;
  popupsEl.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function updateHud(dt) {
  if (score !== hudCache.score) { scoreEl.textContent = score; hudCache.score = score; }
  const waveLabel = factory ? wave + ' / ' + factoryWavePlan(factory.floor).count : String(wave);
  if (waveLabel !== hudCache.wave) {
    waveEl.textContent = waveLabel;
    hudCache.wave = waveLabel;
  }
  const remaining = toSpawn + enemies.length - (factory?.floor?.tutorial?.robots.length ?? 0);
  if (remaining !== hudCache.enemies) { enemiesEl.textContent = remaining; hudCache.enemies = remaining; }
  const mult = Math.min(Math.max(combo, 1), CFG.maxCombo);
  if (mult !== hudCache.combo) { comboEl.textContent = '×' + mult; hudCache.combo = mult; }
  const hpInt = Math.max(0, Math.ceil(hp));
  if (hpInt !== hudCache.hp) {
    healthValueEl.textContent = hpInt;
    healthBarEl.style.width = Math.min(100, hp * 100 / maxHealth()) + '%';
    hudCache.hp = hpInt;
  }
  const low = hp <= CFG.lowHpThreshold * maxHealth() / CFG.maxHp;
  if (low !== hudCache.low) {
    hudCache.low = low;
    healthBarEl.classList.toggle('low', low);
    lowhpVigEl.classList.toggle('hidden', !low);
  }
  // Сердцебиение и падение насыщенности экрана при HP ниже 50%.
  const hpRatio = hp / maxHealth();
  const critical = hpRatio < CFG.heartbeatHp / 100;
  if (critical) {
    heartBeatT -= dt;
    if (heartBeatT <= 0) {
      Snd.heartBeat();
      heartBeatT = .5 + .5 * Math.min(1, hpRatio * 2); // 50% HP — 1 с, 0% — 0.5 с
    }
  } else {
    heartBeatT = 0;
  }
  // Плавная сила лоу-хп эффектов: 0 на 50% HP, максимум на 0%.
  const fx = Math.max(0, Math.min(1, (CFG.fxHp / 100 - hpRatio) / (CFG.fxHp / 100)));
  Snd.setReverb(.35 * fx);
  // Во время замедления времени звук глушится так же, как при низком HP.
  Snd.setMuffle(Math.max(fx, slowmoActive ? 1 : 0));
  const targetSat = 1 - (1 - CFG.desatMin) * fx;
  if (screenSat !== targetSat) {
    screenSat += (targetSat - screenSat) * Math.min(1, dt * 2.5);
    if (Math.abs(screenSat - targetSat) < .004) screenSat = targetSat;
  }
  if (screenSat !== hudCache.sat || slowmoActive !== hudCache.slow) {
    hudCache.sat = screenSat;
    hudCache.slow = slowmoActive;
    const filters = [];
    if (slowmoActive) filters.push('grayscale(1)');
    if (screenSat < 1) filters.push('saturate(' + screenSat.toFixed(2) + ')');
    container.style.filter = filters.join(' ') || '';
  }
  document.getElementById('ammo-box').hidden = !weaponAvailable(weaponIdx);
  if (mag !== hudCache.ammo) { ammoEl.textContent = mag; hudCache.ammo = mag; }
  if (reserves[weaponIdx] !== hudCache.reserve) {
    reserveEl.textContent = reserves[weaponIdx] === Infinity ? '∞' : reserves[weaponIdx];
    hudCache.reserve = reserves[weaponIdx];
  }
  const target = latheInReach() ? null : finishTarget();
  finishHint.hidden = !target;
  if (target) {
    const cost = actionCost(target.grab);
    const delta = cost ? ' (' + (cost < 0 ? '+' : '−') + Math.abs(cost) + ')' : '';
    const text = runResources.energy < cost ? (target.grab ? 'Нужно ' + cost + ' заряда' : 'Нет энергии')
      : (target.grab ? '[E] Схватить робота' : '[E] Добить робота') + delta;
    if (finishHint.textContent !== text) finishHint.textContent = text;
  }
  missionUI.use.hidden = !!target || !!finisher;
  if (bossRef) {
    const pct = Math.round(Math.max(0, bossRef.hp / bossRef.maxHp) * 100);
    if (pct !== hudCache.boss) { bossBarEl.style.width = pct + '%'; hudCache.boss = pct; }
  } else if (hudCache.boss !== -1) { hudCache.boss = -1; }

  if (hitmarkerT > 0) {
    hitmarkerT -= dt;
    if (hitmarkerT <= 0) hitmarkerEl.classList.add('hidden');
  }

  let op = 0;
  if (dmgFlash > 0) {
    dmgFlash -= dt;
    op = Math.max(0, dmgFlash / 0.4) * 0.9;
  }
  if (op !== lastVigOp) {
    damageVigEl.style.opacity = String(op);
    lastVigOp = op;
  }
}

