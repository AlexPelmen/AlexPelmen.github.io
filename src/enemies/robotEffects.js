'use strict';

function applyRobotStats(e) {
  e.maxHp = stat('enemy_health', e.maxHp);
  e.hp = e.maxHp * (chance('enemy_defect') ? .5 : 1);
  e.dmg = stat('enemy_damage', e.dmg);
  e.speed = stat('enemy_speed', e.speed);
}

function behindPlayer(e) {
  if (e.skill === 'director' || !enabled('enemy_no_back_attack')) return false;
  const p = e.mesh.position;
  return (p.x - player.x) * Math.sin(yaw) + (p.z - player.z) * Math.cos(yaw) > 0;
}

function danceStep(e, dt) {
  const { bodyRoot, arms, legs } = e.rig;
  e.beat = (e.beat ?? e.walkPhase) + dt * Math.PI * 3.6;
  const sway = Math.sin(e.beat);
  const bounce = Math.abs(Math.cos(e.beat));
  bodyRoot.position.y = .13 * bounce - .08;
  bodyRoot.rotation.x = .18 * Math.sin(e.beat * 2);
  bodyRoot.rotation.z = .29 * sway;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const lift = Math.max(0, sway * side);
    const { shoulder, elbow } = arms[i];
    shoulder.rotation.set(-.6 + side * .65 * sway, 0,
      Math.sign(shoulder.position.x) * (1.55 + .85 * side * sway));
    elbow.rotation.x = -.9 - .65 * bounce;
    legs[i].hip.rotation.x = -.2 - lift * .85;
    legs[i].knee.rotation.x = .3 + lift * .85;
  }
}

function robotControlled(e, dt) {
  if (!factory || e.skill === 'director') return false;
  const p = e.mesh.position;
  const sleep = effectOptions('enemy_sleep');
  const asleep = sleep && elapsed % sleep.interval_seconds >= sleep.interval_seconds - sleep.duration_seconds;
  const clap = e.clapLeft > 0;
  e.controlled = asleep || clap || enabled('enemy_dance') || enabled('enemy_fear');
  if (e.clapping && !clap) resetClapPose(e);
  if (!e.controlled) return false;
  if (e.revival) cancelTankRevival(e);
  updateEnemyAir(e, dt, player);
  if (asleep) return true;
  if (clap) {
    clapHands(e, e.clapLeft);
    e.clapLeft -= dt;
    return true;
  }
  const dx = player.x - p.x, dz = player.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  const dancing = enabled('enemy_dance');
  const radial = dancing ? clamp((d - 4.5) * .65, -1, 1) : -1;
  const orbit = dancing ? .72 : 0;
  const speed = e.speed * (dancing ? .45 : 1);
  const step = speed * dt / d;
  p.x = clamp(p.x + step * (dx * radial + dz * orbit), -28.5, 28.5);
  p.z = clamp(p.z + step * (dz * radial - dx * orbit), -28.5, 28.5);
  e.faceYaw = Math.atan2(dx, dz) + (dancing ? 0 : Math.PI);
  e.mesh.rotation.y = e.faceYaw;
  if (dancing) danceStep(e, dt);
  else animateEnemyWalk(e, dt, speed);
  return true;
}

function applyHitControl(e) {
  if (e.hp <= 0 || e.skill === 'director') return;
  if (enabled('enemy_fall_on_hit') && !e.downT) startCollapse(e);
  if (enabled('enemy_applause_on_hit')) e.clapLeft = applauseDuration();
}
