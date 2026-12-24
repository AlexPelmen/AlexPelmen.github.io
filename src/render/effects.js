'use strict';

/* --------------------------- частицы --------------------------- */

const partGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const partMatCache = {};

function getPartMat(hex) {
  let m = partMatCache[hex];
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    partMatCache[hex] = m;
  }
  return m;
}

let sparkBatch;

function initParticles() {
  if (renderer && (renderer.capabilities.isWebGL2 || renderer.extensions.has('ANGLE_instanced_arrays'))) {
    sparkBatch = new THREE.InstancedMesh(partGeo, getPartMat(0xffffff), 240);
    sparkBatch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // В r128 setColorAt выделяет буфер по текущему count при первом вызове.
    sparkBatch.setColorAt(0, sparkBatch.material.color);
    sparkBatch.count = 0;
    sparkBatch.visible = false;
    scene.add(sparkBatch);
  }
  for (let i = 0; i < 240; i++) {
    const mesh = new THREE.Mesh(partGeo, getPartMat(0xffffff));
    mesh.visible = false;
    if (!sparkBatch) scene.add(mesh);
    particles.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1, active: false });
  }
}

function burst(pos, hex, count, speed, machining = false) {
  let spawned = 0;
  for (const p of particles) {
    if (spawned >= count) break;
    if (p.active) continue;
    p.active = true;
    spawned++;
    p.mesh.material = getPartMat(hex);
    p.mesh.position.copy(pos);
    p.mesh.visible = true;
    const a = Math.random() * Math.PI * 2;
    const b = (Math.random() - 0.5) * Math.PI;
    const s = speed * (0.35 + Math.random() * 0.75);
    p.vel.set(Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + speed * 0.25, Math.sin(a) * Math.cos(b) * s);
    p.maxLife = p.life = 0.45 + Math.random() * 0.4;
    p.size = 0.7 + Math.random() * 0.9;
    if (machining) {
      p.size *= .22;
      p.maxLife = p.life = .24 + Math.random() * .22;
      p.vel.y = Math.abs(p.vel.y) + .28;
      p.vel.z = Math.abs(p.vel.z) * .63;
    }
    p.mesh.scale.setScalar(p.size);
  }
}

function updateParticles(dt) {
  if (sparkBatch) sparkBatch.count = 0;
  for (const p of particles) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      p.mesh.visible = false;
      continue;
    }
    p.vel.y -= 12 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.scale.setScalar(p.size * (p.life / p.maxLife));
    if (sparkBatch) {
      p.mesh.updateMatrix();
      sparkBatch.setMatrixAt(sparkBatch.count, p.mesh.matrix);
      sparkBatch.setColorAt(sparkBatch.count++, p.mesh.material.color);
    }
  }
  if (sparkBatch) {
    sparkBatch.visible = sparkBatch.count > 0;
    sparkBatch.instanceMatrix.needsUpdate = true;
    if (sparkBatch.instanceColor) sparkBatch.instanceColor.needsUpdate = true;
  }
}

/* --------------------------- трассеры --------------------------- */

const tracerGeo = new THREE.BoxGeometry(1, 1, 1);
const tracerMatBase = new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const TRACER_LIFE = 0.07;

function spawnTracer(from, to) {
  const len = from.distanceTo(to);
  if (len < 0.01) return;
  let t = null;
  for (const c of tracers) if (!c.active) { t = c; break; }
  if (!t) {
    if (tracers.length >= 24) return;
    const mesh = new THREE.Mesh(tracerGeo, tracerMatBase.clone());
    scene.add(mesh);
    t = { mesh, active: false, life: 0 };
    tracers.push(t);
  }
  t.mesh.position.copy(from).lerp(to, 0.5);
  t.mesh.scale.set(0.025, 0.025, len);
  t.mesh.lookAt(to);
  t.mesh.material.opacity = 0.9;
  t.mesh.visible = true;
  t.active = true;
  t.life = TRACER_LIFE;
}

function updateTracers(dt) {
  for (const t of tracers) {
    if (!t.active) continue;
    t.life -= dt;
    if (t.life <= 0) {
      t.active = false;
      t.mesh.visible = false;
      continue;
    }
    t.mesh.material.opacity = 0.9 * (t.life / TRACER_LIFE);
  }
}

const preparedBattleLightKeys = new Set();

function prepareBattleAssets() {
  // Light counts affect shaders of the hands, machines and combat effects.
  const key = lightingProgramKey(0);
  if (preparedBattleLightKeys.has(key)) return false;
  const preview = createWarmupScene();
  const view = new THREE.PerspectiveCamera(70, 1, .1, 20);
  let index = 0;

  function addModel(geometry, material, isSprite = false) {
    const model = isSprite ? new THREE.Sprite(material) : new THREE.Mesh(geometry, material);
    const x = (index % 6 - 2.5) * .85;
    const y = (Math.floor(index / 6) - 2) * .85;
    index++;
    model.position.set(x, y, -6);
    if (!isSprite) {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const scale = .32 / Math.max(geometry.boundingSphere.radius, .001);
      model.scale.setScalar(scale);
      model.position.addScaledVector(geometry.boundingSphere.center, -scale);
    } else model.scale.setScalar(.65);
    model.frustumCulled = false;
    preview.add(model);
  }

  for (const root of [...guns, phoneRig, gripHand]) {
    root.traverse(object => {
      if (object.isMesh || object.isSprite) addModel(object.geometry, object.material, object.isSprite);
    });
  }
  addModel(tracerGeo, tracerMatBase);
  addModel(null, BOSS_PROJECTILE.material, true);
  addModel(null, CHASER_PROJECTILE.material, true);
  addModel(waferGeometry, waferMaterial);
  for (const material of scoopMaterials) addModel(scoopGeometry, material);

  // Важно прогреть именно рабочий инстанс частиц, включая его буфер матриц и цветов.
  const parent = sparkBatch?.parent;
  const oldMatrix = new THREE.Matrix4();
  const oldCount = sparkBatch?.count, oldVisible = sparkBatch?.visible;
  if (sparkBatch) {
    sparkBatch.getMatrixAt(0, oldMatrix);
    sparkBatch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, -4));
    sparkBatch.count = 1;
    sparkBatch.visible = true;
    sparkBatch.instanceMatrix.needsUpdate = true;
    preview.add(sparkBatch);
  } else addModel(partGeo, getPartMat(0xffffff));

  try { renderWarmupScene(preview, view); }
  finally {
    if (sparkBatch) {
      sparkBatch.setMatrixAt(0, oldMatrix);
      sparkBatch.count = oldCount;
      sparkBatch.visible = oldVisible;
      sparkBatch.instanceMatrix.needsUpdate = true;
      parent.add(sparkBatch);
    }
  }
  preparedBattleLightKeys.add(key);
  return true;
}
