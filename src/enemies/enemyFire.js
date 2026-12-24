'use strict';

const CHASER_SHOT_INTERVAL = 0.9;
const CHASER_DAMAGE_FACTOR = .65;
const CHASER_STEP_TIME = 0.66;
const CHASER_SHOT_RANGE = 24;
const chaserShotColor = 0xffd23f;
const CHASER_PROJECTILE = {
  color: chaserShotColor, material: projectileGlow('#ffd23f', '#ff6300'),
  scale: 0.7, speed: 20, stopsAtCover: true,
};
const chaserRay = new THREE.Raycaster();
const chaserShotOrigin = new THREE.Vector3();
const chaserShotDirection = new THREE.Vector3();
const chaserPlayerHitbox = new THREE.Sphere(new THREE.Vector3(), 0.8);
const chaserPlayerHit = new THREE.Vector3();

function updateChaserAttack(e, dt) {
  e.shotT = Math.max(0, (e.shotT ?? 0) - dt);
  if (e.shotT > 0) return e.shotT > CHASER_STEP_TIME;
  if (e.spawnT < 0.4) return false;

  chaserShotOrigin.copy(e.mesh.position);
  chaserShotOrigin.y += e.def.hipY + e.def.torso[1] * 0.35;
  chaserShotDirection.set(player.x, player.y + 1.1, player.z).sub(chaserShotOrigin);
  const distance = chaserShotDirection.length();
  if (distance > CHASER_SHOT_RANGE || distance < 0.001) return false;
  chaserShotDirection.multiplyScalar(1 / distance);
  chaserRay.set(chaserShotOrigin, chaserShotDirection);
  chaserRay.far = distance;
  if (chaserRay.intersectObjects(obstacleMeshes, false).length > 0) return false;

  chaserShotOrigin.addScaledVector(chaserShotDirection, Math.min(0.65, distance * 0.5));
  spawnProjectile(chaserShotOrigin, chaserShotDirection, e.dmg * CHASER_DAMAGE_FACTOR, CHASER_PROJECTILE);
  burst(chaserShotOrigin, chaserShotColor, 5, 4);
  Snd.chaserShot(distance);
  e.shotT = CHASER_SHOT_INTERVAL;
  return true;
}

function animateChaserShot(e) {
  const recoil = (e.shotT - CHASER_STEP_TIME) / (CHASER_SHOT_INTERVAL - CHASER_STEP_TIME);
  e.rig.arms[1].shoulder.rotation.x = -1.45 - recoil * 0.35;
  e.rig.bodyRoot.rotation.x = e.def.lean - recoil * 0.16;
}

function chaserProjectileImpact(projectile, dt) {
  const position = projectile.mesh.position;
  const speed = projectile.vel.length();
  chaserShotDirection.copy(projectile.vel).multiplyScalar(1 / speed);
  chaserRay.set(position, chaserShotDirection);
  chaserRay.far = speed * dt;
  chaserPlayerHitbox.center.set(player.x, player.y + 1.1, player.z);
  const playerHit = chaserPlayerHitbox.containsPoint(position)
    ? position : chaserRay.ray.intersectSphere(chaserPlayerHitbox, chaserPlayerHit);
  const playerDistance = playerHit ? position.distanceTo(playerHit) : Infinity;
  const cover = chaserRay.intersectObjects(obstacleMeshes, false)[0];
  if (cover && cover.distance <= playerDistance) return { point: cover.point, player: false };
  if (playerDistance <= chaserRay.far) return { point: playerHit, player: true };
  return null;
}
