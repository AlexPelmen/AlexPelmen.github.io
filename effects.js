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

function initParticles() {
  for (let i = 0; i < 240; i++) {
    const mesh = new THREE.Mesh(partGeo, getPartMat(0xffffff));
    mesh.visible = false;
    scene.add(mesh);
    particles.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1, active: false });
  }
}

function burst(pos, hex, count, speed) {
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
    p.mesh.scale.setScalar(p.size);
  }
}

function updateParticles(dt) {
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

/* --------------------------- сферы здоровья --------------------------- */

const orbGeo = new THREE.SphereGeometry(0.32, 12, 12);
const orbMat = new THREE.MeshStandardMaterial({ color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 0.8, roughness: 0.3 });

function spawnOrb(pos) {
  const mesh = new THREE.Mesh(orbGeo, orbMat);
  const baseY = Math.max(0.7, pos.y);
  mesh.position.set(pos.x, baseY, pos.z);
  scene.add(mesh);
  orbs.push({ mesh, baseY, life: CFG.orbLife, phase: Math.random() * Math.PI * 2 });
}

function updateOrbs(dt) {
  const px = player.x, py = player.y + 1.0, pz = player.z;
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i];
    o.life -= dt;
    if (o.life <= 0) {
      scene.remove(o.mesh);
      orbs.splice(i, 1);
      continue;
    }
    o.phase += dt * 2.5;
    o.mesh.rotation.y += dt * 2;
    o.mesh.position.y = o.baseY + Math.sin(o.phase) * 0.15;
    // мерцание перед исчезновением
    o.mesh.visible = o.life >= 2 || Math.floor(o.life * 8) % 2 === 0;
    const dx = o.mesh.position.x - px;
    const dy = o.mesh.position.y - py;
    const dz = o.mesh.position.z - pz;
    if (dx * dx + dy * dy + dz * dz < 1.6) {
      hp = Math.min(CFG.maxHp, hp + CFG.orbHeal);
      Snd.orb();
      const sp = worldToScreen(o.mesh.position);
      spawnPopup('+' + CFG.orbHeal + ' HP', sp.x, sp.y, '#39ff88');
      scene.remove(o.mesh);
      orbs.splice(i, 1);
    }
  }
}

