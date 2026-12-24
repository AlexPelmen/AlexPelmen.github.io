'use strict';

let factory = null;
let workshopPrebuilt = false;
const LIFT_WAIT_SECONDS = 60;
const FACTORY_LIMIT = 103;

function clearCombat() {
  resetFinisher();
  resetAudience();
  throwBack = null;
  RobotAudio.stop();
  clearEnemyRemains();
  for (const e of enemies) {
    scene.remove(e.mesh);
    for (const m of e.mats) m.dispose();
  }
  enemies.length = enemyMeshes.length = 0;
  for (const p of particles) { p.active = false; p.mesh.visible = false; }
  if (sparkBatch) sparkBatch.visible = false;
  for (const t of tracers) { t.active = false; t.mesh.visible = false; }
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  bossRef = null;
  bossHudEl.classList.add('hidden');
  popupsEl.innerHTML = '';
  bannerEl.classList.add('hidden');
  clearTimeout(bannerTimer);
  hitmarkerEl.classList.add('hidden');
  hitmarkerT = dmgFlash = 0;
  hudCache.boss = -1;
}

function recordFloor() {
  mags[weaponIdx] = mag;
  factory.checkpoint = { mags: mags.slice(), reserves: reserves.slice(), craftedWeapon, weaponIdx, score, kills, elapsed,
    resources: { ...runResources }, rewards: snapshotRewards() };
}

function beginEscape(retry) {
  if (retry) {
    const saved = factory.checkpoint;
    mags.splice(0, mags.length, ...saved.mags);
    reserves.splice(0, reserves.length, ...saved.reserves);
    ({ craftedWeapon, weaponIdx, score, kills, elapsed } = saved);
    Object.assign(runResources, saved.resources);
    mag = mags[weaponIdx];
  } else {
    if (!workshopPrebuilt) {
      unloadWorkshop();
      factory = { route: factoryRoute(), index: 0 };
    }
    recordFloor();
  }
  const prebuilt = workshopPrebuilt;
  workshopPrebuilt = false;
  const floor = prebuilt ? factory.floor : loadWorkshop();
  if (prebuilt) placePlayerAtFloorSpawn(floor.number);
  if (floor.phase === 'arrival') {
    floor.entry.setOpen(1);
    Music.start();
  }
  updateWeaponSlots();
  updateMission(floor);
}

function nearPortal(door) {
  return Math.hypot(player.x - door.x, player.z - door.z) <= 3.35 && player.y < 1.5;
}

function nearFinalExit(f = factory?.floor) {
  return f?.number === 1 && ['search', 'defence', 'ready'].includes(f.phase) && nearPortal(f.exit);
}

function usePortal() {
  if (!factory || state !== 'playing') return;
  const f = factory.floor;
  if (f.phase === 'office' && nearPortal(f.entry)) {
    f.phase = 'opening';
    Snd.noise(.52, .12, 700, 160, 'lowpass');
  } else if (f.phase === 'search' && f.number > 1 && nearPortal(f.exit)) {
    startDefence(f);
  }
}

function factorySpawn(type) {
  if (enemies.length < FACTORY_LIMIT) spawnEnemy(type);
}

function startDefence(f) {
  if (f.tutorial) endTutorial(f);
  f.phase = 'defence';
  f.time = 0;
  Snd.tone('sine', 660, 880, .13, .08);
  startWave(1);
  updateMission(f);
}

function tickDefence(f, dt) {
  f.time += dt;
  if (f.time >= LIFT_WAIT_SECONDS - 1e-7) finishDefence(f);
}

function finishDefence(f) {
  f.phase = 'ready';
  f.time = 0;
  if (f.number === 1) Snd.waveClear();
  else Snd.liftArrival();
  showBanner(f.number === 1 ? 'ВСЕ ВОЛНЫ ЗАЧИЩЕНЫ' : 'ЛИФТ ПРИБЫЛ');
}

function factoryLocked() {
  return factory?.floor.phase === 'unseal';
}

function enterLift(f) {
  f.phase = 'closing';
  f.time = 0;
  f.exit.block(true);
  waveActive = false;
  toSpawn = 0;
  combo = comboT = 0;
  clearCombat();
  clearHazards(f);
  Snd.noise(.58, .22, 900, 110, 'lowpass');
}

function tickTransit(f, dt, enemiesPrepared = true) {
  f.time += dt;
  if (f.phase === 'unseal') {
    f.exit.setOpen(f.time / 1.25);
    if (f.time >= 2.2) gameOver(true);
    return;
  }
  if (f.phase === 'closing') {
    f.exit.setOpen(1 - f.time * 2);
    if (f.time < .55) return;
    if (!f.offerChecked) {
      f.offerChecked = true;
      f.traitRoll = progressionEnabled && showTraitRoll();
      if (f.traitRoll) return;
    }
    // Leave a full browser frame for the modal to paint before building the room.
    if (f.traitRoll && !f.traitRollPainted) {
      f.traitRollPainted = true;
      return;
    }
    factory.index++;
    const next = loadWorkshop(true);
    next.pendingTrait = !!f.traitRoll;
    next.phase = 'ride';
    next.time = 0;
    Snd.tone('triangle', 75, 38, 2, .28);
    return;
  }
  if (f.pendingTrait) {
    f.time = Math.min(f.time, 1.65);
    if (!enemiesPrepared) return;
    f.pendingTrait = false;
    if (!offerTrait()) revealReward(null, 'trait', 'Талантов не осталось');
    return;
  }
  if (rewardDialog.open) { f.time = Math.min(f.time, 1.65); return; }
  if (!enemiesPrepared) f.time = Math.min(f.time, 1.65);
  if (!f.saved) {
    if (enabled('reset_ammo_on_room')) reserves.forEach((amount, index) => {
      if (amount !== Infinity) reserves[index] = 0;
    });
    recordFloor();
    f.saved = true;
  }
  camera.position.y += Math.sin(f.time * 31) * .013;
  if (f.time > 1.65 && f.entry.open === 0) Snd.liftArrival();
  if (f.time > 1.65) f.entry.setOpen((f.time - 1.65) * 2);
  if (f.entry.open === 1) f.phase = 'arrival';
}

function updateEscape(dt) {
  const f = factory.floor;
  updateRewardStation(f, dt);
  let enemiesPrepared = true;
  if (f.phase === 'office' || f.phase === 'opening' || f.phase === 'ride' || f.phase === 'arrival') {
    enemiesPrepared = prepareFactoryEnemies(f);
  }
  if (f.phase === 'closing' || f.phase === 'ride' || factoryLocked()) tickTransit(f, dt, enemiesPrepared);
  else if (f.phase === 'opening') {
    if (enemiesPrepared) f.entry.setOpen(f.entry.open + dt * 2);
    if (f.entry.open === 1) f.phase = 'arrival';
  } else if (f.phase === 'arrival' && enemiesPrepared && player.z < f.entry.z - .9) {
    f.phase = 'search';
    f.entry.setOpen(0);
    if (f.number === 10) startTutorial(f);
    if (!Music.started) Music.start();
  } else if (f.phase === 'search' && f.number === 1 && !rewardDialog.open && nearPortal(f.exit)) {
    startDefence(f);
  } else if (f.phase === 'defence' && f.number > 1) tickDefence(f, dt);
  else if (f.phase === 'ready' && f.number > 1) {
    f.exit.setOpen(f.exit.open + dt * 2);
    if (!rewardDialog.open && f.exit.open === 1 && player.z < f.exit.z - .8) enterLift(f);
  }
  if (f.number === 1 && (f.phase === 'defence' || f.phase === 'ready')) {
    f.turn = keys.KeyE && !rewardDialog.open && !finisher && !throwBack && nearFinalExit(f) && timeSinceDamage > 0
      ? f.turn + dt : 0;
    f.exit.wheel.rotation.z = -f.turn * Math.PI * .6;
    if (f.turn >= 10 - 1e-7) {
      waveActive = false;
      toSpawn = 0;
      f.trial = null;
      clearCombat();
      clearHazards(f);
      f.phase = 'unseal';
      f.time = 0;
      camera.position.set(0, CFG.eyeHeight, f.exit.z + 3);
      camera.rotation.set(0, 0, 0);
      Snd.waveClear();
    }
  }
  if (f.phase === 'defence' || f.phase === 'ready') {
    // Одноволновые комнаты можно закончить досрочно. У финала нет таймера лифта.
    const { count } = factoryWavePlan(f);
    updateWave(dt);
    if (f.phase === 'defence' && (count === 1 || f.number === 1) && wave === count && !waveActive) {
      finishDefence(f);
    }
  }
  if (state === 'playing') {
    updateTutorial(factory.floor);
    updateMission(factory.floor);
  }
}
