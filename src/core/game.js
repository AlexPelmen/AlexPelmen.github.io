'use strict';

let mode = 'escape';

function startGame(retry = state === 'gameover' && factory && hp <= 0) {
  resetDeathScene();
  clearCombat();
  resetRifleBoost(retry);
  score = 0; kills = 0; wave = 0; elapsed = 0;
  restoreRewards(retry ? factory.checkpoint.rewards : null);
  resetAmmo();
  combo = 0; comboT = 0; timeSinceDamage = 99;
  reloading = false; reloadT = 0; fireT = 0; firing = false; recoil = 0;
  yaw = 0; pitch = 0;
  player.x = 0; player.y = 0; player.z = 10; player.vy = 0; player.onGround = true; player.airJumps = 0;
  player.kx = 0; player.kz = 0;
  dashT = dashIFrameT = 0;
  resetResources();
  shake = 0; dmgFlash = 0; hitmarkerT = 0; lastVigOp = -1; heartBeatT = 0; screenSat = 1;
  Snd.setReverb(0);
  Snd.setMuffle(0);
  waveActive = false; waveBreakT = 0; toSpawn = 0; spawnT = 0;
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  reloadWrapEl.classList.add('hidden');
  reloadBarEl.style.width = '0%';
  damageVigEl.style.opacity = '0';
  hitmarkerEl.classList.add('hidden');
  bossHudEl.classList.add('hidden');
  updateWeaponSlots();
  hudCache.score = -1; hudCache.wave = -1; hudCache.enemies = -1;
  hudCache.combo = -1; hudCache.hp = -1; hudCache.ammo = -1; hudCache.low = null; hudCache.sat = -1;

  state = 'playing';
  applyGunVisual();
  Music.stop();
  if (mode === 'escape') beginEscape(retry);
  else {
    restoreArena();
    prepareArenaEnemies();
    Music.start();
    startWave(1);
  }
  lastTime = performance.now();
  updateHud(0);
}

function pauseGame(pauseMusic = true) {
  if (state !== 'playing') return;
  state = 'paused';
  if (finisher?.grab) finisher.pausedAt = performance.now();
  keys.KeyE = false;
  deactivateSlowmo();
  if (factory) factory.floor.turn = 0;
  RobotAudio.stop();
  RoomAudio.stop();
  firing = false;
  if (pauseMusic) Music.pause();
  pauseHint.textContent = 'Esc — снова пауза';
  pauseScreen.classList.remove('hidden');
}

function resumeGame() {
  if (state !== 'paused') return;
  pauseScreen.classList.add('hidden');
  state = 'playing';
  Music.resume();
  lastTime = performance.now();
  if (finisher?.grab) finisher.started += lastTime - finisher.pausedAt;
}

function requestLock() {
  try {
    const p = container.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    // Chrome может отклонить запрос сразу после Esc — игрок кликнет ещё раз
  }
}

window.addEventListener('keydown', (e) => {
  if (state === 'admin' || state === 'loading' || e.target === progressionCheckbox || e.target.closest?.('#pause-audio, #pause-graphics') || rewardDialog.open || state === 'machining') return;
  if (e.code === 'KeyL') {
    if (state === 'playing' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) toggleHeadlamp();
    return;
  }
  if (tutorialFocusBlocksInput(e.code)) return;
  keys[e.code] = true;
  if (e.code === 'KeyE' && !e.repeat) interact();
  if ((finisher || throwBack) && !['Escape', 'KeyM', 'KeyN'].includes(e.code)) return;
  if (factoryLocked() && e.code !== 'Escape') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) tryAirJump(); }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) tryDash();
  if (e.code === 'KeyR') startReload(true);
  if (e.code === 'Digit1') switchWeapon(0);
  if (e.code === 'Digit2') switchWeapon(1);
  if (e.code === 'Digit3') switchWeapon(2);
  if (e.code === 'Digit4') switchWeapon(3);
  if (e.code === 'KeyM' && !e.repeat) PerformanceHud.toggle();
  if (e.code === 'KeyN' && !e.repeat) {
    const on = Music.toggleMute();
    spawnPopup(on ? '♪ МУЗЫКА ВКЛ' : '♪ МУЗЫКА ВЫКЛ', window.innerWidth / 2, window.innerHeight * 0.3, '#00e5ff');
  }
  if (e.code === 'Escape' && state === 'playing') {
    pauseGame();
    if (document.pointerLockElement) document.exitPointerLock();
  }
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  firing = false;
  deactivateSlowmo();
  if (state === 'playing' && !rewardDialog.open) pauseGame();
});

document.addEventListener('mousemove', (e) => {
  if (rewardDialog.open || state !== 'playing' || finisher || factoryLocked() || tutorialFocusBlocksInput() || document.pointerLockElement !== container) return;
  yaw -= e.movementX * CFG.mouseSens;
  pitch -= e.movementY * CFG.mouseSens;
  const lim = Math.PI / 2 - 0.05;
  pitch = clamp(pitch, -lim, lim);
});

document.addEventListener('mousedown', (e) => {
  if (!rewardDialog.open && e.button === 0 && state === 'playing' && !tutorialFocusBlocksInput()) { firing = true; firedThisPress = false; }
  else if (e.button === 2 && state === 'playing' && !rewardDialog.open && !tutorialFocusBlocksInput()) activateSlowmo();
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) firing = false;
  else if (e.button === 2) deactivateSlowmo();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('wheel', (e) => {
  if (rewardDialog.open || state !== 'playing' || factoryLocked() || tutorialFocusBlocksInput()) return;
  cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === container;
  if (locked) {
    if (state === 'menu' || state === 'gameover') startGame();
    else if (state === 'paused') resumeGame();
  } else if (state === 'playing' && !rewardDialog.open) {
    pauseGame();
  }
});

document.addEventListener('pointerlockerror', () => {
  if (state === 'paused') {
    pauseHint.textContent = 'Браузер не дал захватить курсор — кликни ещё раз';
  }
});

function runLoadSteps(steps, retry) {
  let i = 0;
  const total = steps.length + 1;
  const base = steps.length / total;
  const warmup = () => {
    const floor = factory.floor;
    if (!prepareFactoryEnemies(floor)) {
      const fraction = (floor.enemyPrepIndex ?? 0) / (ENEMY_PREP_STEPS + REMAINS_PREP_STEPS);
      loadingBarEl.style.width = Math.min(99, Math.round((base + fraction / total) * 100)) + '%';
      requestAnimationFrame(warmup);
      return;
    }
    loadingBarEl.style.width = '100%';
    startGame(retry);
    loadingScreen.classList.add('hidden');
  };
  const next = () => {
    if (i < steps.length) {
      loadingStepEl.textContent = steps[i][0];
      loadingBarEl.style.width = Math.round((i + 1) / total * 100) + '%';
      requestAnimationFrame(() => { steps[i][1](); i++; next(); });
    } else {
      loadingStepEl.textContent = 'Прогрев роботов и эффектов';
      requestAnimationFrame(warmup);
    }
  };
  next();
}

function launch(selected, withProgression = progressionEnabled) {
  mode = selected; progressionEnabled = selected === 'escape' && withProgression;
  Snd.init();
  if (selected !== 'escape') {
    requestLock();
    setTimeout(() => {
      if (state === 'menu' || state === 'gameover') startGame();
    }, 400);
    return;
  }
  const retry = state === 'gameover' && factory && hp <= 0;
  state = 'loading'; // pointerlockchange не должен начать игру до прогрева.
  requestLock();
  loadingScreen.classList.remove('hidden');
  startScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  const steps = [['Звуки', () => Snd.build()]];
  steps.push(retry
    ? ['Цех', () => { loadWorkshop(); workshopPrebuilt = true; }]
    : ['Цех', () => { unloadWorkshop(); factory = { route: factoryRoute(), index: 0 }; loadWorkshop(); workshopPrebuilt = true; }]);
  steps.push(['Графика', () => { if (typeof renderer !== 'undefined' && renderer && renderer.compile) renderer.compile(scene, camera); }]);
  runLoadSteps(steps, retry);
}

startBtn.addEventListener('click', () => launch('escape', progressionCheckbox.checked));
document.getElementById('arena-btn').addEventListener('click', () => launch('arena'));
restartBtn.addEventListener('click', () => launch(mode));
document.getElementById('menu-btn').addEventListener('click', returnToMenu);

pauseScreen.addEventListener('click', e => {
  if (state === 'paused' && !e.target.closest('#pause-audio, #pause-graphics')) requestLock();
});

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizeScene();
}

function frame(now) {
  requestAnimationFrame(frame);
  const clockStep = Math.max(0, (now - lastTime) / 1000);
  let dt = Math.min(clockStep, .05);
  lastTime = now;
  if (slowmoActive && state === 'playing') dt /= SLOWMO_FACTOR;

  if (state === 'playing') {
    adaptResolution(dt);
    rechargeEnergy(clockStep);
    elapsed += factory ? clockStep : dt;
    if (factoryLocked()) {
      updateEscape(clockStep);
    } else if (!updateTutorialFocus(dt, clockStep)) {
      updateCombat(dt, clockStep);
    }
    if (state === 'playing') RoomAudio.update();
    updateSlowmo();
    updateHud(dt);
  } else if (state === 'gameover' && deathScene) {
    updateDeathScene(dt);
  } else if (state === 'menu') {
    menuAngle += dt * 0.12;
    camera.position.set(Math.sin(menuAngle) * 26, 11, Math.cos(menuAngle) * 26);
    camera.lookAt(0, 1.5, 0);
    updateParticles(dt);
    updateTracers(dt);
  }
  if (state === 'machining') {
    if (latheOperation) updateLatheOperation(dt, clockStep);
    else if (stationOperation) updateStationOperation(dt);
  }
  updatePhone(dt);
  if (!guns[weaponIdx].visible) muzzleLight.intensity = 0;
  // The opaque dice modal covers the canvas. Only actual warmup passes
  // are needed until the talent is ready; avoid redundant game/post renders.
  if (state === 'admin' || (state === 'loading' && typeof adminTeleportPending !== 'undefined' && adminTeleportPending) ||
      (rewardDialog.open && rewardDialog.classList.contains('trait-roll'))) {
    PerformanceHud.update(now, false, 0);
    return;
  }
  const drawCalls = GraphicsSettings.render(now);
  PerformanceHud.update(now, state === 'playing', drawCalls);
}

function updateCombat(dt, clockStep) {
  if (comboT > 0) {
    comboT -= dt;
    if (comboT <= 0) combo = 0;
  }
  updatePlayer(dt);
  updateFinishRecovery(dt);
  updateAudience(clockStep);
  if (finisher?.grab) updateGrab(dt);
  else if (finisher) updateFinisher(dt);
  else updateWeapon(dt);
  if (state !== 'playing') return;
  updateEnemies(dt);
  if (state !== 'playing') return;
  dashHitEnemies();
  updateEnemyRemains(dt);
  updateProjectiles(dt);
  if (state !== 'playing') return;
  if (factory) {
    updateForeman(dt);
    if (state === 'playing') updateEscape(clockStep);
  } else updateWave(dt);
  RobotAudio.update(dt);
  updateGroundShadows();
  updateParticles(dt);
  updateTracers(dt);
}

loadRewardSettings();
// Render the sound bank while the start screen is up, off the launch critical path.
if (window.requestIdleCallback) requestIdleCallback(() => Snd.build(), { timeout: 2000 });
else setTimeout(() => Snd.build(), 150);
initThree();
initEnemyBatches();
initLocations();
buildGun();
buildPhone();
initParticles();
window.addEventListener('resize', onResize);
requestAnimationFrame(frame);
