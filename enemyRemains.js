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
  group.position.copy(position);
  group.position.y += 0.015;
  group.rotation.y = enemy.faceYaw;
  group.scale.setScalar(enemy.baseScale);
  group.updateMatrixWorld(true);
  const toLocal = group.matrixWorld.clone().invert();
  const model = selectRemainsModel(enemy);
  const fragments = enemy.rig.parts.map((part, i) => {
    const mesh = makeRemainsFragment(part, toLocal);
    const target = model.parts[i];
    const { end, shadow } = remainsLanding(group, toLocal, target, position.y);
    const pieceStarts = mesh.children.map(piece => ({ position: piece.position.clone(), rotation: piece.quaternion.clone() }));
    group.add(mesh);
    return { mesh, start: mesh.position.clone(), target, end, shadow, pieceStarts };
  });
  scene.remove(enemy.mesh);
  scene.add(group);
  enemyRemains.push({ enemy, position, group, model, fragments, elapsed: 0, healer: null });
}

function remainsLanding(group, toLocal, target, rootFloor) {
  const pose = new THREE.Matrix4().multiplyMatrices(group.matrixWorld, target.matrix);
  const matrix = new THREE.Matrix4();
  const bounds = new THREE.Box3(), pieceBounds = new THREE.Box3();
  for (const piece of target.children) {
    matrix.multiplyMatrices(pose, piece.matrix);
    bounds.union(pieceBounds.copy(piece.geometry.boundingBox).applyMatrix4(matrix));
  }

  const center = target.position.clone().applyMatrix4(group.matrixWorld);
  const limit = CFG.arenaHalf - 0.35;
  const x = clamp(center.x, center.x - limit - bounds.min.x, center.x + limit - bounds.max.x);
  const z = clamp(center.z, center.z - limit - bounds.min.z, center.z + limit - bounds.max.z);
  const floor = remainsFloor(x, z);
  const y = center.y + floor - rootFloor;
  const end = x === center.x && z === center.z && floor === rootFloor
    ? target.position : new THREE.Vector3(x, y, z).applyMatrix4(toLocal);
  return { end, shadow: { x, y, z, floor, width: bounds.max.x - bounds.min.x, depth: bounds.max.z - bounds.min.z } };
}

function settleEnemyRemains(corpse) {
  const { model, fragments, group } = corpse;
  const needsAdjustment = fragments.some(part => part.end !== part.target.position);
  // У стен и ящиков отдельные точки приземления могут отличаться от шаблона.
  const geometry = needsAdjustment ? remainsModelGeometry(model.parts, fragments.map(part => part.end))
    : (model.geometry ??= remainsModelGeometry(model.parts));
  const material = corpse.enemy.rig.matEye.clone();
  material.onBeforeCompile = shadeRemainsMaterial;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  group.clear();
  group.add(mesh);
  group.matrixAutoUpdate = false;
  corpse.shadows = fragments.map(part => part.shadow);
  corpse.fragments = null;
  corpse.settled = { mesh, needsAdjustment };
}

function updateEnemyRemains(dt) {
  for (const corpse of enemyRemains) {
    if (!corpse.fragments) continue;
    corpse.elapsed += dt;
    if (corpse.elapsed >= REMAINS_SCATTER_TIME) {
      settleEnemyRemains(corpse);
      continue;
    }
    const t = corpse.elapsed / REMAINS_SCATTER_TIME;
    const slide = t * (2 - t);
    const lift = Math.sin(t * Math.PI) * 0.65 / corpse.enemy.baseScale;
    for (const { mesh, start, end, target, pieceStarts } of corpse.fragments) {
      mesh.position.lerpVectors(start, end, slide);
      mesh.position.y += lift;
      mesh.quaternion.identity().slerp(target.quaternion, slide);
      for (const [i, piece] of mesh.children.entries()) {
        const from = pieceStarts[i], to = target.children[i];
        piece.position.lerpVectors(from.position, to.position, slide);
        piece.quaternion.copy(from.rotation).slerp(to.quaternion, slide);
      }
    }
  }
}

function removeEnemyRemains(corpse) {
  scene.remove(corpse.group);
  if (!corpse.settled) return;
  corpse.settled.mesh.material.dispose();
  if (corpse.settled.needsAdjustment) corpse.settled.mesh.geometry.dispose();
}

function reviveEnemy(corpse) {
  const enemy = corpse.enemy;
  changeDebt(enemy, true);
  removeEnemyRemains(corpse);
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
    removeEnemyRemains(corpse);
    for (const material of corpse.enemy.mats) material.dispose();
  }
  enemyRemains.length = 0;
}
