'use strict';

let deathScene = null;

function resetDeathScene() {
  if (deathScene) {
    camera.fov = 75;
    camera.updateProjectionMatrix();
  }
  deathScene = null;
  document.body.classList.remove('death-scene');
}

function gameOver(won = false) {
  if (state !== 'playing') return;
  closeReward(false);
  showResult(won);
  state = 'gameover';
  RobotAudio.stop();
  RoomAudio.stop();
  firing = false;
  if (won) Music.stop();
  else beginDeathScene();
  if (document.pointerLockElement) document.exitPointerLock();
  finalScore.textContent = score;
  finalWave.textContent = wave;
  finalKills.textContent = kills;
  finalTime.textContent = fmtTime(elapsed);
  gameoverScreen.classList.remove('hidden');
}

function deathSpotClear(x, z, radius) {
  const limit = CFG.arenaHalf - radius - .3;
  return Math.abs(x) <= limit && Math.abs(z) <= limit &&
    !crateAABBs.some(c => circleOverlapsCrate(x, z, radius, c));
}

function deathCenter() {
  const x = clamp(player.x, -29.3, 29.3), z = clamp(player.z, -29.3, 29.3);
  if (deathSpotClear(x, z, .35)) return new THREE.Vector3(x, .22, z);
  // Если герой стоял на ящике, камера падает рядом с ним на свободный пол.
  for (let r = .5; r <= 15; r += .5) {
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      const px = x + Math.sin(angle) * r, pz = z + Math.cos(angle) * r;
      if (deathSpotClear(px, pz, .35)) return new THREE.Vector3(px, .22, pz);
    }
  }
  return new THREE.Vector3(x, .22, z);
}

function deathDanceSpot(center, angle, robot, occupied) {
  // При большой толпе или рядом со стенами достраиваем внешние круги.
  for (let r = 4.5; r <= 45; r += 3.2) {
    for (let i = 0; i < 48; i++) {
      const offset = Math.ceil(i / 2) * Math.PI / 24 * (i % 2 ? 1 : -1);
      const x = center.x + Math.sin(angle + offset) * r;
      const z = center.z + Math.cos(angle + offset) * r;
      if (!deathSpotClear(x, z, robot.radius)) continue;
      if (occupied.some(({ target, enemy }) =>
        Math.hypot(x - target.x, z - target.z) < robot.radius + enemy.radius + .45)) continue;
      return { x, y: 0, z };
    }
  }
  return null;
}

function beginDeathScene() {
  const center = deathCenter();
  const robots = enemies.filter(e => e.hp > 0).sort((a, b) =>
    a.mesh.position.distanceToSquared(center) - b.mesh.position.distanceToSquared(center));
  const dancers = [];
  const count = clamp(robots.length, 4, 12);
  const front = camera.rotation.y + Math.PI;
  for (const [i, enemy] of robots.entries()) {
    cancelTankRevival(enemy);
    resetClapPose(enemy);
    enemy.knockX = enemy.knockZ = 0;
    if (enemy.rest) {
      enemy.rest.prop.parent.remove(enemy.rest.prop);
      enemy.rest = null;
      enemy.onGround = enemy.mesh.position.y === 0;
    }
    const target = deathDanceSpot(center, front + (i - .5) * 2 * Math.PI / count, enemy, dancers);
    if (target) dancers.push({ enemy, target });
    else dancers.push({ enemy, target: enemy.mesh.position.clone() });
  }

  const first = dancers[0]?.target;
  const second = dancers[1]?.target;
  let viewYaw = camera.rotation.y;
  if (first) {
    const dx = first.x - center.x, dz = first.z - center.z;
    const nextYaw = Math.atan2(-dx, -dz);
    const otherYaw = second ? Math.atan2(center.x - second.x, center.z - second.z) : nextYaw;
    const separation = Math.atan2(Math.sin(otherYaw - nextYaw), Math.cos(otherYaw - nextYaw));
    viewYaw = nextYaw + (Math.abs(separation) < 2 ? separation / 2 : 0);
  }
  const turn = viewYaw - camera.rotation.y;
  const nav = dancers.length ? (factory ? factory.floor.nav : factoryNavigation()) : null;
  deathScene = { center, dancers, time: 0, from: camera.position.clone(), rotation: camera.rotation.clone(),
    nav, fov: camera.fov, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) };
  document.body.classList.add('death-scene');
  for (const gun of guns) gun.visible = false;
  muzzleFlashT = 0;
  updateMuzzleFlash(0);
}

function updateDeathCamera(dt) {
  const d = deathScene;
  d.time += dt;
  const t = Math.min(1, d.time / 1.1);
  const slide = THREE.MathUtils.smoothstep(t, 0, .55);
  const fall = t * t;
  const tilt = THREE.MathUtils.smoothstep(t, 0, 1);
  camera.position.set(THREE.MathUtils.lerp(d.from.x, d.center.x, slide),
    THREE.MathUtils.lerp(d.from.y, d.center.y, fall), THREE.MathUtils.lerp(d.from.z, d.center.z, slide));
  camera.rotation.set(THREE.MathUtils.lerp(d.rotation.x, .38, tilt), d.rotation.y + d.turn * tilt,
    THREE.MathUtils.lerp(d.rotation.z, -.72, tilt));
  const fov = THREE.MathUtils.lerp(d.fov, 96, tilt);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function updateDeathDancer({ enemy: e, target }, dt) {
  if (e.spawnT < .4) {
    e.spawnT = Math.min(.4, e.spawnT + dt);
    e.mesh.scale.setScalar(e.baseScale * e.spawnT / .4);
  }
  if (e.flashT > 0 && (e.flashT -= dt) <= 0) resetEnemyGlow(e);
  e.flinchT = 0;
  if (e.downT > 0) { updateCollapse(e, dt); return; }
  const p = e.mesh.position;
  const dx = target.x - p.x, dz = target.z - p.z;
  const distance = Math.hypot(dx, dz);
  if (distance > .15) {
    const [sx, sz] = !e.onGround ? [dx / distance, dz / distance]
      : deathScene.nav.steer(e, target, dx / distance, dz / distance);
    const speed = Math.min(clamp(e.speed * .75, 2.5, 6), distance / dt);
    p.x += sx * speed * dt;
    p.z += sz * speed * dt;
    collideEnemyCrates(e);
    turnRestRobot(e, Math.atan2(sx, sz), dt);
    updateEnemyAir(e, dt, target);
    animateEnemyWalk(e, dt, speed);
  } else {
    updateEnemyAir(e, dt, target);
    const { center } = deathScene;
    turnRestRobot(e, Math.atan2(center.x - p.x, center.z - p.z), dt);
    e.walking = false;
    if (e.onGround) danceStep(e, dt);
  }
}

function updateDeathScene(dt) {
  if (dt <= 0) return;
  adaptResolution(dt);
  updateDeathCamera(dt);
  for (const dancer of deathScene.dancers) updateDeathDancer(dancer, dt);
  updateEnemyRemains(dt);
  updateProjectiles(dt);
  if (factory) updateForeman(dt);
  updateGroundShadows();
  updateParticles(dt);
  updateTracers(dt);
}
