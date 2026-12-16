'use strict';

/* =====================================================================
   NEON ARENA — быстрый неоновый 3D-шутер на Three.js r128
   Управление: WASD — движение, мышь — обзор, ЛКМ — огонь,
   Shift — рывок, Пробел — прыжок, R — перезарядка, Esc — пауза.
   ===================================================================== */

/* --------------------------- состояния и экраны --------------------------- */

function startGame() {
  RobotAudio.stop();
  // очистка сущностей
  for (const e of enemies) { scene.remove(e.mesh); for (const m of e.mats) m.dispose(); }
  enemies.length = 0;
  enemyMeshes.length = 0;
  for (const p of particles) { p.active = false; p.mesh.visible = false; }
  for (const t of tracers) { t.active = false; t.mesh.visible = false; }
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  bossRef = null;
  popupsEl.innerHTML = '';

  score = 0; kills = 0; wave = 0; elapsed = 0;
  hp = CFG.maxHp;
  for (let i = 0; i < mags.length; i++) mags[i] = WEAPONS[i].mag;
  weaponIdx = 0; mag = mags[0];
  combo = 0; comboT = 0; timeSinceDamage = 99;
  reloading = false; reloadT = 0; fireT = 0; firing = false; recoil = 0;
  yaw = 0; pitch = 0;
  player.x = 0; player.y = 0; player.z = 10; player.vy = 0; player.onGround = true; player.airJumps = 0;
  player.kx = 0; player.kz = 0;
  dashT = 0; dashCdT = 0; dashIFrameT = 0;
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
  Music.start();
  startWave(1);
  updateHud(0);
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  RobotAudio.stop();
  firing = false;
  Music.pause();
  pauseHint.textContent = 'Esc — снова пауза';
  pauseScreen.classList.remove('hidden');
}

function resumeGame() {
  if (state !== 'paused') return;
  pauseScreen.classList.add('hidden');
  state = 'playing';
  Music.resume();
  lastTime = performance.now();
}

function gameOver() {
  state = 'gameover';
  RobotAudio.stop();
  firing = false;
  Music.stop();
  if (document.pointerLockElement) document.exitPointerLock();
  finalScore.textContent = score;
  finalWave.textContent = wave;
  finalKills.textContent = kills;
  finalTime.textContent = fmtTime(elapsed);
  gameoverScreen.classList.remove('hidden');
}

/* --------------------------- ввод --------------------------- */

function requestLock() {
  try {
    const p = container.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    // Chrome может отклонить запрос сразу после Esc — игрок кликнет ещё раз
  }
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) tryAirJump(); }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) tryDash();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'Digit1') switchWeapon(0);
  if (e.code === 'Digit2') switchWeapon(1);
  if (e.code === 'Digit3') switchWeapon(2);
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
  if (state === 'playing') pauseGame();
});

document.addEventListener('mousemove', (e) => {
  if (state !== 'playing' || document.pointerLockElement !== container) return;
  yaw -= e.movementX * CFG.mouseSens;
  pitch -= e.movementY * CFG.mouseSens;
  const lim = Math.PI / 2 - 0.05;
  pitch = clamp(pitch, -lim, lim);
});

document.addEventListener('mousedown', (e) => { if (e.button === 0) { firing = true; firedThisPress = false; } });
document.addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('wheel', (e) => {
  if (state !== 'playing') return;
  switchWeapon((weaponIdx + (e.deltaY > 0 ? 1 : -1) + WEAPONS.length) % WEAPONS.length);
}, { passive: true });

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === container;
  if (locked) {
    if (state === 'menu' || state === 'gameover') startGame();
    else if (state === 'paused') resumeGame();
  } else if (state === 'playing') {
    pauseGame();
  }
});

document.addEventListener('pointerlockerror', () => {
  if (state === 'paused') {
    pauseHint.textContent = 'Браузер не дал захватить курсор — кликни ещё раз';
  }
});

startBtn.addEventListener('click', () => {
  Snd.init();
  requestLock();
  // запасной вариант, если захват курсора не удался
  setTimeout(() => { if (state === 'menu') startGame(); }, 400);
});

restartBtn.addEventListener('click', () => {
  Snd.init();
  requestLock();
  setTimeout(() => { if (state === 'gameover') startGame(); }, 400);
});

pauseScreen.addEventListener('click', () => {
  if (state === 'paused') requestLock();
});

/* --------------------------- главный цикл --------------------------- */

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizeScene();
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;

  if (state === 'playing') {
    adaptResolution(dt);
    elapsed += dt;
    if (comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) combo = 0;
    }
    updatePlayer(dt);
    updateWeapon(dt);
    updateEnemies(dt);
    dashHitEnemies();
    updateEnemyRemains(dt);
    updateProjectiles(dt);
    updateWave(dt);
    RobotAudio.update(dt);
    updateGroundShadows();
    updateParticles(dt);
    updateTracers(dt);
    updateHud(dt);
  } else if (state === 'menu') {
    // медленный облёт арены за меню
    menuAngle += dt * 0.12;
    camera.position.set(Math.sin(menuAngle) * 26, 11, Math.cos(menuAngle) * 26);
    camera.lookAt(0, 1.5, 0);
    updateParticles(dt);
    updateTracers(dt);
  }

  renderer.render(scene, camera);
  PerformanceHud.update(now, state === 'playing', renderer.info.render.calls);
}

/* --------------------------- запуск --------------------------- */

initThree();
initEnemyBatches();
buildArena();
buildGun();
initParticles();
window.addEventListener('resize', onResize);
requestAnimationFrame(frame);
