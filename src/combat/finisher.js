'use strict';

const FINISH_REACH = 2.4;
const FINISH_HIT = .34, FINISH_DURATION = .68;
let finisher = null;
let finishRecovery = null;

function withinReach(point, radius) {
  const dx = point.x - player.x, dz = point.z - player.z;
  if (dx * dx + dz * dz > radius * radius || Math.abs(point.y - player.y) > 1.5) return false;
  const origin = tmpV1.set(player.x, player.y + CFG.eyeHeight, player.z);
  const direction = tmpV2.subVectors(point, origin);
  raycaster.far = direction.length();
  raycaster.set(origin, direction.normalize());
  return !raycaster.intersectObjects(obstacleMeshes, false).length;
}

function nearestFallenRobot() {
  if (state !== 'playing' || factoryLocked() || finisher || dashT > 0) return null;
  let nearest = null, distance = FINISH_REACH * stat('interaction_range');
  for (const e of enemies) {
    if (e.hp <= 0 || e.downT < FALL_DUR || e.downT >= e.downDur - RISE_DUR) continue;
    // У лежащего робота центр корпуса смещён относительно точки у ног.
    const root = e.mesh.position;
    if (Math.hypot(root.x - player.x, root.z - player.z) > distance + e.baseScale * 2) continue;
    e.rig.bodyRoot.updateWorldMatrix(true, false);
    const point = e.rig.bodyRoot.localToWorld(new THREE.Vector3(0, e.def.hipY + .25, 0));
    const p = withinReach(point, distance) ? point : root;
    if (p === root && !withinReach(root, distance)) continue;
    nearest = { enemy: e, point };
    distance = Math.hypot(p.x - player.x, p.z - player.z);
  }
  return nearest;
}

function finishTarget() {
  if (state !== 'playing' || factoryLocked() || dashT > 0 || throwBack || finisher || nearFinalExit()) return null;
  const target = (!enabled('disable_fight') && aimedRobot()) ||
    (!enabled('disable_finisher') && nearestFallenRobot()) || null;
  return tutorialAllowsFinisher(target) ? target : null;
}

function interact() {
  if (state !== 'playing' || throwBack) return;
  if (finisher) {
    keys.KeyE = false;
    if (finisher.grab) tapGrab();
    return;
  }
  if (nearFinalExit()) return;
  if (tryOpenLathe() || useRewardTarget()) return;
  if (factory?.floor?.tutorial && nearPortal(factory.floor.exit)) return usePortal();
  const target = finishTarget();
  if (!target) return usePortal();
  if (!spendEnergy(actionCost(target.grab))) return usePortal();
  resetAudience();
  finishRecovery = null;
  player.kx = player.kz = 0;
  keys.KeyE = false;
  finishHint.hidden = true;
  if (target.grab) return beginGrab(target.enemy);
  const { point } = target;
  const dx = point.x - player.x, dz = point.z - player.z;
  const turn = Math.atan2(-dx, -dz) - yaw;
  finisher = {
    ...target, time: 0,
    turn: Math.atan2(Math.sin(turn), Math.cos(turn)),
    tilt: Math.atan2(point.y - player.y - CFG.eyeHeight + .35, Math.hypot(dx, dz)) - pitch,
  };
  Snd.noise(.26, .12, 260, 1450, 'bandpass');
}

function resetFinisher() {
  finishHint.hidden = true;
  finishRecovery = null;
  if (!finisher) return;
  if (finisher.grab) endGrab();
  finisher = null;
  const gun = guns[weaponIdx];
  gun.rotation.set(0, 0, 0);
  gun.position.copy(GUN_POS);
}

function finishImpact(action) {
  const { enemy, point } = action;
  burst(point, 0xffdf83, 25, 9);
  if (action.grab) Snd.tone('triangle', 155, 32, .18, .35);
  else Snd.sample('finisher', .85, 1);
  shake = Math.max(shake, .55);
  const practice = isTutorialRobot(enemy);
  enemy.hp = 0;
  killEnemy(enemy);
  grantFinisherReward(enemy);
  resetFinisher();
  if (practice) advanceTutorialFinisher(action);
  else applauseTime = applauseDuration();
  finishRecovery = { turn: action.turn, tilt: action.tilt, time: 0 };
}

function updateFinishRecovery(dt) {
  if (!finishRecovery) return;
  const r = finishRecovery;
  r.time += dt;
  const k = 1 - THREE.MathUtils.smoothstep(r.time, 0, FINISH_DURATION - FINISH_HIT);
  camera.rotation.y += r.turn * k;
  camera.rotation.x += r.tilt * k;
  camera.position.y -= .35 * k;
  if (!k) finishRecovery = null;
}

function updateFinisher(dt) {
  const action = finisher;
  const { enemy, point } = action;
  const t = action.time += dt;
  const smooth = THREE.MathUtils.smoothstep;
  const focus = smooth(t, 0, .28);
  const strike = smooth(t, .21, FINISH_HIT);
  const windup = smooth(t, 0, .21) * (1 - strike);

  // Замах, короткий удар вниз и возврат к исходному направлению взгляда.
  camera.rotation.y += action.turn * focus;
  camera.rotation.x += action.tilt * focus;
  camera.rotation.z += .11 * windup - .07 * strike;
  camera.position.y -= .35 * strike;
  const gun = guns[weaponIdx];
  gun.position.set(GUN_POS.x - .17 * strike, GUN_POS.y + .28 * windup + .12 * strike,
    GUN_POS.z + .1 * windup - .32 * strike);
  gun.rotation.set(.7 * windup - .16 * strike, .28 * windup, -.85 * windup + .32 * strike);
  updateMuzzleFlash(dt);

  if (t >= FINISH_HIT) {
    point.y += enemy.def.torso[2] * enemy.baseScale;
    finishImpact(action);
  }
}
