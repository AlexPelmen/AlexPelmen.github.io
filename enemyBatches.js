'use strict';

function initEnemyBatches() {
  if (!renderer.capabilities.isWebGL2 && !renderer.extensions.has('ANGLE_instanced_arrays')) return;

  const batches = [];
  const batchesByGeometry = new Map();
  const materialsByTexture = new Map();
  const partsByRobot = new WeakMap();
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const reflection = new THREE.Matrix4().makeScale(-1, 1, 1);
  const instanceMatrix = new THREE.Matrix4();

  function getParts(robot) {
    let parts = partsByRobot.get(robot);
    if (!parts) {
      parts = [];
      robot.traverse(part => {
        if (!part.isMesh || part.userData.skipBatch) return;
        // Лучи и анимация продолжают использовать исходную модель.
        part.visible = false;
        parts.push({ part, mirrored: part.scale.x < 0 });
      });
      partsByRobot.set(robot, parts);
    }
    return parts;
  }

  function getMaterial(source, flashing) {
    // У каждой роли свой атлас или его отсутствие: визор, корпус, конечности.
    const texture = source.emissiveMap || source.map;
    let materials = materialsByTexture.get(texture);
    if (!materials) {
      materials = [];
      materialsByTexture.set(texture, materials);
    }
    const index = Number(flashing);
    if (!materials[index]) {
      materials[index] = source.clone();
      materials[index].onBeforeCompile = source.onBeforeCompile;
      materials[index].color.setHex(0xffffff);
    }
    return materials[index];
  }

  function resizeBatch(batch, capacity) {
    const old = batch.mesh;
    const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, batch.material.color);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = old ? old.count : 0;
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      mesh.instanceColor.array.set(old.instanceColor.array);
      scene.remove(old);
      old.dispose();
    }
    if (batch.mirrored) mesh.scale.x = -1;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
    batch.mesh = mesh;
  }

  function getBatch(part, mirrored) {
    const { geometry, material } = part;
    const flashing = !material.emissiveMap && material.emissive.r > 0;
    const index = Number(mirrored) + 2 * Number(flashing);
    let variants = batchesByGeometry.get(geometry);
    if (!variants) {
      variants = [];
      batchesByGeometry.set(geometry, variants);
    }
    if (!variants[index]) {
      const batch = { geometry, material: getMaterial(material, flashing), mirrored, mesh: null };
      resizeBatch(batch, 16);
      variants[index] = batch;
      batches.push(batch);
    }
    return variants[index];
  }

  function drawPart(part, mirrored) {
    const batch = getBatch(part, mirrored);
    const { count, instanceMatrix: buffer } = batch.mesh;
    if (count === buffer.count) resizeBatch(batch, count * 2);
    // Переносим зеркальность на сам пакет, чтобы его грани правильно отсекались.
    const matrix = mirrored ? instanceMatrix.multiplyMatrices(reflection, part.matrixWorld) : part.matrixWorld;
    batch.mesh.setMatrixAt(count, matrix);
    batch.mesh.setColorAt(count, part.material.color);
    batch.mesh.count++;
  }

  // Three.js уже обновил мировые матрицы, но ещё не собрал список отрисовки.
  scene.onBeforeRender = (_renderer, _scene, view) => {
    for (const { mesh } of batches) mesh.count = 0;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
    for (const { mesh } of enemies) {
      if (!mesh.visible) continue;
      for (const { part, mirrored } of getParts(mesh)) {
        if (part.layers.test(view.layers) && (!part.frustumCulled || frustum.intersectsObject(part))) {
          drawPart(part, mirrored);
        }
      }
    }
    for (const { mesh } of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.updateRange.count = mesh.count * 16;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.updateRange.count = mesh.count * 3;
      mesh.instanceColor.needsUpdate = true;
    }
  };
}
