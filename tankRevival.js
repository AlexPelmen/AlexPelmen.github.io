'use strict';

const TANK_REVIVAL_TIME = 2;
const revivalRingGeo = new THREE.RingGeometry(0.84, 1, 40);
const revivalRingMat = new THREE.MeshBasicMaterial({ color: 0x39ff88, side: THREE.DoubleSide });

function nearestRevivalTarget(tank) {
  if (tank.revival) return tank.revival.corpse;
  let nearest = null;
  let distance = Infinity;
  for (const corpse of enemyRemains) {
    if (corpse.healer || (factory && corpse.enemy.isBoss)) continue;
    const d2 = tank.mesh.position.distanceToSquared(corpse.position);
    if (d2 >= distance) continue;
    nearest = corpse;
    distance = d2;
  }
  return nearest;
}

function cancelTankRevival(tank) {
  if (!tank.revival) return;
  const { corpse, ring } = tank.revival;
  corpse.healer = null;
  scene.remove(ring);
  tank.revival = null;
}

function updateTankRevival(tank, corpse, distance, dt) {
  const dy = tank.mesh.position.y - corpse.position.y;
  if (!tank.onGround || Math.abs(dy) > 0.7 || distance > tank.radius + 0.85) {
    cancelTankRevival(tank);
    return false;
  }

  if (!tank.revival) {
    const ring = new THREE.Mesh(revivalRingGeo, revivalRingMat);
    ring.position.copy(corpse.position);
    ring.position.y += 0.04;
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    corpse.healer = tank;
    tank.revival = { corpse, ring, elapsed: 0 };
  } else {
    tank.revival.elapsed += dt;
  }

  const { elapsed, ring } = tank.revival;
  ring.scale.setScalar(1.05 + 0.5 * elapsed / TANK_REVIVAL_TIME + Math.sin(elapsed * 12) * 0.12);
  if (elapsed >= TANK_REVIVAL_TIME - 1e-6) {
    cancelTankRevival(tank);
    if (!factory || enemies.length < FACTORY_LIMIT) reviveEnemy(corpse);
  }
  return true;
}

function animateTankRevival(tank) {
  const pulse = Math.sin((tank.revival?.elapsed ?? TANK_REVIVAL_TIME) * 9);
  const { bodyRoot, arms, legs } = tank.rig;
  bodyRoot.position.y = -0.15;
  bodyRoot.rotation.x = 0.36 + pulse * 0.08;
  for (const arm of arms) arm.shoulder.rotation.x = -1.35 + pulse * 0.22;
  for (const leg of legs) {
    leg.hip.rotation.x = -0.3;
    leg.knee.rotation.x = 0.55;
  }
}
