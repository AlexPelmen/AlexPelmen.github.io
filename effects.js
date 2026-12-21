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
