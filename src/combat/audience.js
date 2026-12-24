'use strict';

const APPLAUSE_DURATION = 2, CLAPS_PER_SECOND = 3;
let applauseTime = 0;
let cheering = null;

function stopCheering() {
  if (!cheering) return;
  const now = Snd.ctx.currentTime;
  cheering.gain.setTargetAtTime(0, now, .008);
  cheering.src.stop(now + .04);
  cheering = null;
}

function audienceActive() {
  return !!finisher || applauseTime > 0;
}

function resetClapPose(e) {
  if (!e.clapping) return;
  for (const { shoulder, elbow } of e.rig.arms) {
    shoulder.rotation.set(0, 0, 0);
    elbow.rotation.set(-.3, 0, 0);
  }
  e.clapping = false;
}

function resetAudience() {
  stopCheering();
  applauseTime = 0;
  for (const e of enemies) resetClapPose(e);
}

function updateAudience(seconds) {
  if (applauseTime <= 0) return;
  const previous = applauseDuration() - applauseTime;
  applauseTime = Math.max(0, applauseTime - seconds);
  if (!applauseTime) return resetAudience();
  if (!enemies.some(e => e.clapping)) return stopCheering();
  const elapsed = applauseDuration() - applauseTime;
  if (!cheering) cheering = Snd.sample('cheer', .12, 1, 0, elapsed);
  // Несколько чуть разнесённых по времени хлопков на каждое смыкание рук.
  if (Math.round(previous * CLAPS_PER_SECOND) !== Math.round(elapsed * CLAPS_PER_SECOND)) {
    for (let i = 0; i < 5; i++) {
      Snd.sample('clap', .23 + Math.random() * .1, .9 + Math.random() * .22,
        (i - 2) * .38, 0, i * .016 + Math.random() * .012);
    }
  }
}

function clapHands(e, remaining = applauseTime) {
  const close = Math.sin((applauseDuration() - remaining) * Math.PI * CLAPS_PER_SECOND) ** 2;
  const reach = e.def.armLen + e.def.armThick;
  e.clapping = true;
  for (const { shoulder, elbow } of e.rig.arms) {
    const inward = -Math.sign(shoulder.position.x);
    const angle = Math.asin(Math.min(.98, (Math.abs(shoulder.position.x) - .035) / reach));
    shoulder.rotation.set(-1.32, 0, inward * (angle * close - .18));
    elbow.rotation.set(-.45, 0, inward * .36);
  }
}

function keepAudienceDistance(e) {
  const p = e.mesh.position;
  const dx = p.x - player.x, dz = p.z - player.z;
  const distance = Math.hypot(dx, dz);
  const gap = e.radius + CFG.playerRadius + 1;
  if (distance >= gap) return;
  const angle = distance ? Math.atan2(dx, dz) : e.faceYaw + Math.PI;
  p.x = player.x + gap * Math.sin(angle);
  p.z = player.z + gap * Math.cos(angle);
}

function watchFinisher(e, dt) {
  if (e === finisher?.enemy) return;
  cancelTankRevival(e);
  e.knockX = e.knockZ = 0;
  if (e.isBoss) e.chargeT = 0;
  const p = e.mesh.position;
  const dx = player.x - p.x, dz = player.z - p.z;
  const d = Math.hypot(dx, dz);
  const step = finisher ? Math.min(e.speed * dt, Math.max(0, d - e.radius - CFG.playerRadius - 1)) : 0;
  if (step > 0) {
    const [sx, sz] = factory ? factory.floor.nav.steer(e, player, dx / d, dz / d)
      : steerAroundCrates(e, dx / d, dz / d, player);
    p.x += sx * step;
    p.z += sz * step;
  }
  if (!e.onGround || step > 0) updateEnemyAir(e, dt, player);
  const angle = Math.atan2(dx, dz) - e.faceYaw;
  e.faceYaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 15);
  e.mesh.rotation.y = e.faceYaw;
  animateEnemyWalk(e, dt, step ? step / dt : 0);
  if (applauseTime > 0 && e.onGround) clapHands(e);
}
