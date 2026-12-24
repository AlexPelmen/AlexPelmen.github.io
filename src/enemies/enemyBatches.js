'use strict';

let prepareEnemyBatches;
const preparedEnemyPrograms = new Set();

function prepareEnemyAssets(type, floor, color = enemyColor(type, floor)) {
  const key = type + ':' + lightingProgramKey(color);
  if (preparedEnemyPrograms.has(key)) return;
  if (prepareEnemyBatches) {
    const rigs = [0, 1].map(variant => buildCreature(type, color, variant, 1));
    try {
      prepareEnemyBatches(rigs);
    } finally {
      for (const { mat, matDark, matEye } of rigs) {
        mat.dispose();
        matDark.dispose();
        matEye.dispose();
      }
    }
  } else {
    getArmorKit(type, color);
    const { map, glow } = getArmorPaint(color);
    renderer.initTexture(map);
    renderer.initTexture(glow);
  }
  preparedEnemyPrograms.add(key);
}

function createWarmupScene() {
  const preview = new THREE.Scene();
  preview.fog = scene.fog;
  scene.traverseVisible(object => {
    if (object.isLight && object.layers.test(camera.layers)) preview.add(object.clone(false));
  });
  return preview;
}

function renderWarmupScene(preview, view) {
  // Тот же framebuffer и MSAA, что в бою. Обычный кадр перерисует пробную сцену.
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(null);
  try { renderer.render(preview, view); }
  finally { renderer.setRenderTarget(previous); }
}

function finishWorkshopWarmup(floor) {
  if (floor.warmupComplete) return true;
  const gl = renderer.getContext();
  if (renderer.capabilities.isWebGL2) {
    if (!floor.warmupFence) {
      floor.warmupFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (floor.warmupFence) return false;
    } else {
      const status = gl.clientWaitSync(floor.warmupFence, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return false;
      releaseWorkshopWarmup(floor);
      if (status !== gl.WAIT_FAILED) {
        floor.warmupComplete = true;
        return true;
      }
    }
  }
  gl.finish();
  floor.warmupComplete = true;
  return true;
}

function releaseWorkshopWarmup(floor) {
  if (!floor.warmupFence) return;
  renderer.getContext().deleteSync(floor.warmupFence);
  floor.warmupFence = null;
}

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
    mesh.castShadow = true;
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

  function getBatch(part, mirrored, capacity = 16) {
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
      resizeBatch(batch, capacity);
      variants[index] = batch;
      batches.push(batch);
    }
    const batch = variants[index];
    if (batch.mesh.instanceMatrix.count < capacity) resizeBatch(batch, capacity);
    return batch;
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

  prepareEnemyBatches = rigs => {
    const meshes = new Set();
    const capacity = FACTORY_LIMIT * 2;
    for (const { group, mat, matDark } of rigs) {
      const parts = getParts(group);
      for (const { part, mirrored } of parts) {
        meshes.add(getBatch(part, mirrored, capacity).mesh);
      }
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 1.5;
      matDark.emissive.setHex(0xffffff);
      matDark.emissiveIntensity = 1.2;
      for (const { part, mirrored } of parts) meshes.add(getBatch(part, mirrored, capacity).mesh);
    }

    const preview = createWarmupScene();
    const view = new THREE.PerspectiveCamera();
    view.position.set(0, 1, 4);
    const identity = new THREE.Matrix4();
    try {
      for (const mesh of meshes) {
        preview.add(mesh);
        mesh.setMatrixAt(0, identity);
        mesh.count = 1;
        mesh.visible = true;
        mesh.instanceMatrix.needsUpdate = true;
      }
      renderWarmupScene(preview, view);
    } finally {
      for (const mesh of meshes) {
        mesh.count = 0;
        mesh.visible = false;
        scene.add(mesh);
      }
    }
  };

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
