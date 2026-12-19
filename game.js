'use strict';

let mode = 'escape';

function startGame() {
  const retry = state === 'gameover' && factory && hp <= 0;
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
  shake = 0; dmgFlash = 0; hitmarkerT = 0; lastVigOp = -1;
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
  hudCache.combo = -1; hudCache.hp = -1; hudCache.ammo = -1; hudCache.low = null;

  state = 'playing';
  applyGunVisual();
  Music.stop();
  if (mode === 'escape') beginEscape(retry);
  else {
    restoreArena();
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

function gameOver(won = false) {
  closeReward(false);
  showResult(won);
  state = 'gameover';
  RobotAudio.stop();
  RoomAudio.stop();
  firing = false;
  Music.stop();
  if (document.pointerLockElement) document.exitPointerLock();
  finalScore.textContent = score;
  finalWave.textContent = wave;
  finalKills.textContent = kills;
  finalTime.textContent = fmtTime(elapsed);
  gameoverScreen.classList.remove('hidden');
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
  if (e.target === progressionCheckbox || rewardDialog.open || state === 'crafting' || state === 'machining' || tutorialFocusBlocksInput(e.code)) return;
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
});
document.addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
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

function launch(selected, withProgression = progressionEnabled) {
  mode = selected; progressionEnabled = selected === 'escape' && withProgression;
  Snd.init();
  requestLock();
  setTimeout(() => {
    if (state === 'menu' || state === 'gameover') startGame();
  }, 400);
}

startBtn.addEventListener('click', () => launch('escape', progressionCheckbox.checked));
document.getElementById('arena-btn').addEventListener('click', () => launch('arena'));
restartBtn.addEventListener('click', () => launch(mode));
document.getElementById('menu-btn').addEventListener('click', returnToMenu);

pauseScreen.addEventListener('click', () => {
  if (state === 'paused') requestLock();
});

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizeScene();
}

function frame(now) {
  requestAnimationFrame(frame);
  const clockStep = Math.max(0, (now - lastTime) / 1000);
  const dt = Math.min(clockStep, .05);
  lastTime = now;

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
    updateHud(dt);
  } else if (state === 'menu') {
    menuAngle += dt * 0.12;
    camera.position.set(Math.sin(menuAngle) * 26, 11, Math.cos(menuAngle) * 26);
    camera.lookAt(0, 1.5, 0);
    updateParticles(dt);
    updateTracers(dt);
  }
  if (state === 'machining') updateLatheOperation(dt, clockStep);
  updatePhone(dt);
  renderer.render(scene, camera);
  PerformanceHud.update(now, state === 'playing', renderer.info.render.calls);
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
initThree();
initEnemyBatches();
initLocations();
buildGun();
buildPhone();
initParticles();
window.addEventListener('resize', onResize);
requestAnimationFrame(frame);
