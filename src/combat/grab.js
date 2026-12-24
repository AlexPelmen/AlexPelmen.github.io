'use strict';

const grabPrompt = document.getElementById('grab-qte');
const grabRay = new THREE.Raycaster();
const grabDirection = new THREE.Vector3();
const grabTargets = [];
const GRAB_SECONDS = 2, GRAB_TAPS = 5, GRAB_PULL_SECONDS = .2;
const SLAM_SECONDS = .19;

function aimedRobot() {
  grabTargets.length = 0;
  // Ограничиваем дорогую проверку отдельных деталей ближайшими моделями.
  for (const e of enemies) {
    const p = e.mesh.position;
    if (Math.hypot(p.x - player.x, p.z - player.z) <= (CFG.grabReach * stat('interaction_range')) + e.radius) {
      e.mesh.updateWorldMatrix(true, true);
      grabTargets.push(e.mesh);
    }
  }
  if (!grabTargets.length) return null;
  camera.getWorldDirection(grabDirection);
  grabRay.set(camera.position, grabDirection);
  grabRay.far = (CFG.grabReach * stat('interaction_range'));
  const hit = grabRay.intersectObjects(grabTargets, true)[0];
  const e = hit?.object.userData.enemy;
  if (!e || e.isBoss || e.downT || e.rest || !e.onGround || e.hp <= 0 || e.spawnT < .4) return null;
  const root = e.mesh.position;
  if (Math.hypot(root.x - player.x, root.z - player.z) > (CFG.grabReach * stat('interaction_range'))) return null;
  if (grabRay.intersectObjects(obstacleMeshes, false)[0]?.distance <= hit.distance) return null;
  return { enemy: e, grab: true };
}

function beginGrab(enemy) {
  deactivateSlowmo();
  cancelTankRevival(enemy);
  enemy.walking = firing = false;
  enemy.knockX = enemy.knockZ = 0;
  const start = enemy.mesh.position.clone();
  Object.assign(player, { x: start.x, y: start.y, z: start.z, vy: 0, onGround: true, airJumps: 0 });
  collideCrates();
  // В тесном месте уменьшаем модель и дистанцию до камеры пропорционально.
  camera.position.set(player.x, player.y + CFG.eyeHeight, player.z);
  grabRay.set(camera.position, grabDirection.set(-Math.sin(yaw), 0, -Math.cos(yaw)));
  const clearance = grabRay.intersectObjects(obstacleMeshes, false)[0]?.distance ?? Infinity;
  const scale = clamp(clearance / (enemy.def.torso[0] * 3.8), .24, 1);
  finisher = {
    enemy, grab: true, started: performance.now(), taps: 0, slamAt: null, pulse: 0,
    timeLimit: isTutorialRobot(enemy) ? Infinity : GRAB_SECONDS,
    start, scale, angle: enemy.faceYaw, turn: 0,
  };
  guns[weaponIdx].visible = false;
  reloadWrapEl.classList.add('hidden');
  grabPrompt.hidden = false;
  document.getElementById('crosshair').hidden = true;
  Snd.noise(.18, .16, 300, 1600, 'bandpass');
}

function endGrab() {
  grabPrompt.hidden = true;
  document.getElementById('crosshair').hidden = false;
  guns[weaponIdx].visible = weaponAvailable(weaponIdx);
  reloadWrapEl.classList.toggle('hidden', !reloading);
  gripHand.visible = false;
}

function tapGrab() {
  const a = finisher;
  const t = (performance.now() - a.started) / 1000;
  if (t >= a.timeLimit || a.slamAt !== null) return;
  a.taps++;
  a.pulse = 1;
  Snd.tone('triangle', 240 + 60 * a.taps, 120, .06, .08);
  if (a.taps === GRAB_TAPS) {
    a.slamAt = Math.max(GRAB_PULL_SECONDS, t);
    grabPrompt.hidden = true;
  }
}

function failGrab(a) {
  const e = a.enemy;
  e.mesh.position.copy(a.start);
  e.mesh.scale.setScalar(e.baseScale);
  e.mesh.rotation.set(0, e.faceYaw = a.angle, 0);
  for (const arm of e.rig.arms) arm.shoulder.rotation.z = 0;
  animateEnemyWalk(e, 0, 0);
  resetFinisher();
  const damage = e.type === 'chaser' ? e.dmg * CHASER_DAMAGE_FACTOR : e.dmg;
  damagePlayer(2 * damage);
  if (state !== 'playing') return;
  throwBack = { dx: Math.sin(yaw), dz: Math.cos(yaw), remaining: CFG.dashDist };
  dashIFrameT = CFG.dashIframe;
  Snd.noise(.28, .2, 1300, 90, 'lowpass');
}

function advanceThrow(dt) {
  const a = throwBack;
  let travel = Math.min(a.remaining, CFG.dashDist * dt / CFG.dashTime);
  while (travel > 0) {
    const step = Math.min(CFG.playerRadius * .5, travel);
    const x = player.x + step * a.dx;
    const z = player.z + step * a.dz;
    const limit = CFG.arenaHalf - .8;
    player.x = clamp(x, -limit, limit);
    player.z = factory ? z : clamp(z, -limit, limit);
    collideCrates();
    if (Math.hypot(x - player.x, z - player.z) > .0001) {
      throwBack = null;
      return;
    }
    a.remaining -= step;
    travel -= step;
  }
  if (a.remaining < .00001) throwBack = null;
}

function updateGrab(dt) {
  const a = finisher, e = a.enemy;
  const t = (performance.now() - a.started) / 1000;
  if (a.slamAt === null && t >= a.timeLimit) return failGrab(a);

  const pull = THREE.MathUtils.smoothstep(t, 0, GRAB_PULL_SECONDS);
  const slam = a.slamAt === null ? 0 : THREE.MathUtils.smoothstep(t, a.slamAt, a.slamAt + SLAM_SECONDS);
  const struggle = pull * (1 - slam);
  const h = e.def.torso[1], w = e.def.torso[0];
  a.pulse = Math.max(0, a.pulse - dt * 7);
  const wiggle = Math.sin(t * 22);
  const scale = THREE.MathUtils.lerp(a.scale, 1, slam);
  e.mesh.scale.setScalar(scale);
  const distance = (w * (2.55 + .7 * (1 - pull)) + .06 * a.pulse) * scale;
  const p = e.mesh.position;
  const side = .045 * wiggle * scale;
  p.set(player.x - Math.sin(yaw) * distance + Math.cos(yaw) * side,
    player.y + CFG.eyeHeight + scale * (-e.def.hipY - h * 1.4 + .04 * Math.sin(t * 18) + .09 * a.pulse),
    player.z - Math.cos(yaw) * distance - Math.sin(yaw) * side);
  // Точка удара на той же доступной поверхности, где стоял противник.
  p.lerp(a.start, slam);
  p.y += e.def.torso[2] * slam + .18 * Math.sin(slam * Math.PI);
  const turn = yaw - a.angle;
  e.faceYaw = a.angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * pull;
  e.mesh.rotation.set(-Math.PI * .5 * slam, e.faceYaw, wiggle * .055 * struggle);
  animateEnemyWalk(e, dt, 0);
  e.rig.bodyRoot.rotation.x = -.07 * struggle;
  for (const [i, arm] of e.rig.arms.entries()) {
    arm.shoulder.rotation.x = (-.92 + (i ? 1 : -1) * wiggle * .48) * struggle;
    arm.shoulder.rotation.z = (i ? 1 : -1) * .58 * struggle;
    e.rig.legs[i].hip.rotation.x = (i ? -1 : 1) * Math.sin(t * 15) * .52 * struggle;
  }
  const down = Math.atan2(CFG.eyeHeight - .45, e.def.hipY + .2);
  a.tilt = -down - pitch;
  camera.rotation.x = pitch * (1 - pull) - down * slam;
  camera.position.y -= .35 * slam;
  poseGripHand(e, pull, slam);
  updateMuzzleFlash(dt);
  if (slam === 1) {
    a.point = a.start.clone();
    a.point.y += .28;
    Snd.sample('shotgun', .58, .78);
    Snd.sample('impact', .34, .68, 0, 0, .035);
    finishImpact(a);
  }
}
