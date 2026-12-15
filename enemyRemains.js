'use strict';

const enemyRemains = [];
const REMAINS_SCATTER_TIME = 0.55;

function remainsFloor(x, z) {
  for (const c of crateAABBs) {
    if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) return c.maxY;
  }
  return 0;
}

function leaveEnemyRemains(enemy) {
  cancelTankRevival(enemy);
  resetEnemyGlow(enemy);
  enemy.mesh.scale.setScalar(enemy.baseScale);
  enemy.mesh.updateMatrixWorld(true);
  const position = enemy.mesh.position.clone();
  position.y = remainsFloor(position.x, position.z);
  const group = new THREE.Group();
  const fragments = enemy.rig.parts.map((part, i) => makeEnemyFragment(part, enemy, position, i));
  for (const part of fragments) group.add(part.mesh);
  scene.remove(enemy.mesh);
  scene.add(group);
  enemyRemains.push({ enemy, position, group, fragments, elapsed: 0, healer: null });
}

function makeEnemyFragment(part, enemy, position, index) {
  const mesh = new THREE.Group();
  for (const root of part) {
    root.traverse(source => {
      if (!source.isMesh) return;
      const piece = new THREE.Mesh(source.geometry, source.material);
      source.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
      mesh.add(piece);
    });
  }

  const box = new THREE.Box3().setFromObject(mesh);
  const start = box.getCenter(new THREE.Vector3());
  for (const piece of mesh.children) piece.position.sub(start);

  const angle = enemy.faceYaw + index * Math.PI / 3;
  const reach = (index === 0 ? 0.35 : 1.15 + (index % 2) * 0.35) * Math.max(1, enemy.radius / 1.2);
  mesh.rotation.set(Math.PI * (0.4 + (index % 3) * 0.13), angle, 0.25 * (index % 2));
  const restRotation = mesh.quaternion.clone();
  box.setFromObject(mesh);
  const limit = CFG.arenaHalf - 0.35;
  const x = clamp(position.x + Math.cos(angle) * reach, -limit - box.min.x, limit - box.max.x);
  const z = clamp(position.z + Math.sin(angle) * reach, -limit - box.min.z, limit - box.max.z);
  const floor = remainsFloor(x, z);
  const end = new THREE.Vector3(x, floor - box.min.y + 0.015, z);
  const shadow = { floor, width: box.max.x - box.min.x, depth: box.max.z - box.min.z };
  mesh.rotation.set(0, 0, 0);
  mesh.position.copy(start);
  return { mesh, start, end, restRotation, shadow };
}

function updateEnemyRemains(dt) {
  for (const corpse of enemyRemains) {
    if (corpse.elapsed >= REMAINS_SCATTER_TIME) continue;
    corpse.elapsed += dt;
    const t = Math.min(1, corpse.elapsed / REMAINS_SCATTER_TIME);
    const slide = t * (2 - t);
    for (const part of corpse.fragments) {
      part.mesh.position.copy(part.start).lerp(part.end, slide);
      part.mesh.position.y += Math.sin(t * Math.PI) * 0.65;
      part.mesh.quaternion.identity().slerp(part.restRotation, slide);
    }
  }
}

function reviveEnemy(corpse) {
  const enemy = corpse.enemy;
  scene.remove(corpse.group);
  enemyRemains.splice(enemyRemains.indexOf(corpse), 1);
  Object.assign(enemy, {
    hp: enemy.maxHp, revived: true, spawnT: 0, hitCd: 0.5,
    knockX: 0, knockZ: 0, flashT: 0, flinchT: 0,
    downT: 0, downDur: 0, halfDone: false, lift: 0,
    onGround: true, vy: 0, jumpCd: 0, shotT: 0,
  });
  enemy.faceYaw = Math.atan2(player.x - corpse.position.x, player.z - corpse.position.z);
  enemy.mesh.position.copy(corpse.position);
  enemy.mesh.rotation.set(0, enemy.faceYaw, 0);
  enemy.mesh.scale.setScalar(0.01);
  animateEnemyWalk(enemy, 0, 0);
  for (const arm of enemy.rig.arms) arm.elbow.rotation.x = -0.3;
  enemy.mesh.updateMatrixWorld(true);
  scene.add(enemy.mesh);
  enemies.push(enemy);
  enemyMeshes.push(enemy.mesh);
  if (enemy.isBoss) {
    Object.assign(enemy, { volleyT: 2.5, chargeCd: 3, chargeT: 0 });
    bossRef = enemy;
    bossHudEl.classList.remove('hidden');
  }
  burst(corpse.position, 0x39ff88, 20, 7);
  Snd.getUp();
}

function clearEnemyRemains() {
  for (const corpse of enemyRemains) {
    if (corpse.healer) cancelTankRevival(corpse.healer);
    scene.remove(corpse.group);
    for (const material of corpse.enemy.mats) material.dispose();
  }
  enemyRemains.length = 0;
}
