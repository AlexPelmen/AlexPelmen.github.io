'use strict';

function equipForeman(f) {
  const boss = bossRef;
  const director = f.number === 1;
  const shop = f.plan.shop;
  boss.skill = director ? 'director' : shop.skill;
  if (!director) applyRobotStats(boss);
  boss.specialT = 1.25;
  boss.cycle = 0;
  boss.tint = director ? 0xffc347 : shop.color;
  boss.mat.color.setHex(boss.tint).multiplyScalar(1.7);
  boss.matDark.color.setHex(boss.tint);
  boss.rig.matEye.color.setHex(boss.tint);
  if (director) boss.rig.matEye.emissive.setHex(0xff1744);
  document.getElementById('boss-name').textContent = director
    ? 'ГЕНЕРАЛЬНЫЙ ДИРЕКТОР НЯШМАША' : shop.boss.toUpperCase();
  // Отдельный головной убор следует за скелетом, материалы принадлежат этажу.
  const crown = new THREE.Group();
  f.kit.root.add(crown);
  f.crown = crown;
  const metal = new THREE.MeshPhongMaterial({ color: boss.tint });
  metal.onBeforeCompile = shadeRobotMaterial;
  const lamp = new THREE.MeshBasicMaterial({ color: boss.tint });
  const count = director ? 7 : SHOPS.indexOf(shop) % 4 + 2;
  for (let i = 0; i < count; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(.15, director ? .64 : .38, 5), lamp);
    tooth.position.set((i / (count - 1) - .5) * 1.25, .16, 0);
    crown.add(tooth);
  }
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(.76, .72, .19, 12), metal));
  if (boss.skill === 'bounce') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), metal);
      ear.position.set(.4 * s, .57, 0);
      ear.scale.y = 3;
      ear.rotation.z = -.26 * s;
      crown.add(ear);
    }
    for (const s of [-1, 1]) {
      const bow = new THREE.Mesh(new THREE.ConeGeometry(.23, .42, 4), lamp);
      bow.rotation.z = s * Math.PI / 2;
      bow.position.set(.2 * s, .16, .64);
      crown.add(bow);
    }
    const heart = f.kit.sign(['♥'], 0, -2.22, 1.65, .72, .68, '#ff70bc', '#391129');
    crown.add(heart);
  } else if (director) {
    const tie = new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: 0xef1538 }));
    tie.scale.set(.7, 1.5, .25);
    tie.position.set(0, -2.24, 1.6);
    crown.add(tie);
  } else {
    const crest = f.kit.sign([shop.boss.toUpperCase()], 0, -2.2, 1.62, 1.92, .48);
    crown.add(crest);
  }
}

function removeHazard(f, h) {
  h.block?.(false);
  f.kit.root.remove(h.mesh);
  h.mesh.geometry.dispose();
  h.mesh.material.dispose();
  f.hazards.splice(f.hazards.indexOf(h), 1);
}

function clearHazards(f) {
  while (f.hazards.length) removeHazard(f, f.hazards[0]);
  if (f.crown) f.crown.visible = false;
  f.interference = f.slow = 0;
}

function castSpecial(f, e) {
  const skill = e.skill === 'director' ? ['beam', 'ring', 'assemble', 'scan'][e.cycle++ % 4] : e.skill;
  const p = e.mesh.position;
  const angle = Math.atan2(player.x - p.x, player.z - p.z);
  function hazard(geometry, x, y, z, duration, color = e.tint) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.position.set(x, y, z);
    f.kit.root.add(mesh);
    const h = { mesh, skill, duration, age: 0, cooldown: 0 };
    f.hazards.push(h);
    return h;
  }
  switch (skill) {
    case 'assemble':
      for (let i = 0; i < 4; i++) factorySpawn('runner');
      break;
    case 'heal':
      for (const ally of enemies) {
        if (ally === e) continue;
        ally.hp = Math.min(ally.maxHp, ally.hp + 35);
        burst(ally.mesh.position, 0x00ff88, 5, 4);
      }
      break;
    case 'rush':
      e.chargeT = .9;
      e.chargeCd = 1.25;
      e.dashX = Math.sin(angle);
      e.dashZ = Math.cos(angle);
      break;
    case 'jam':
      f.interference = 1.65;
      Snd.noise(.5, .15, 3200, 40, 'bandpass');
      break;
    case 'pull':
      player.kx -= Math.sin(angle) * 36;
      player.kz -= Math.cos(angle) * 36;
      break;
    case 'block': {
      const cell = f.nav.spawn(1.5);
      const h = hazard(new THREE.BoxGeometry(3, 2, 3), cell.x, 1, cell.z, 3.2);
      h.block = f.kit.collider(cell.x, cell.z, 3, 3, 2, false);
      break;
    }
    case 'arc': {
      for (let i = 0; i < 3; i++) {
        const h = hazard(new THREE.RingGeometry(.8, 1, 16), player.x + (i - 1) * 3, .12, player.z, 1.45);
        h.mesh.rotation.x = -Math.PI / 2;
        h.mesh.scale.setScalar(1.8);
        h.strike = true;
      }
      break;
    }
    case 'beam':
    case 'lane':
    case 'scan': {
      const width = skill === 'lane' ? 3.6 : .68;
      const h = hazard(new THREE.BoxGeometry(width, .18, 54), p.x, .95, p.z, skill === 'scan' ? 4 : 1.7);
      h.angle = skill === 'lane' ? 0 : angle;
      h.width = width;
      if (skill === 'lane') h.mesh.position.x = player.x;
      break;
    }
    case 'disc':
    case 'bounce':
    case 'salvo':
      for (let i = -2; i <= 2; i++) {
        const a = angle + i * .24;
        const geo = skill === 'disc' ? new THREE.CylinderGeometry(1, 1, .15, 12) : new THREE.SphereGeometry(.48, 10, 8);
        const h = hazard(geo, p.x, 1, p.z, 4);
        h.vx = 11 * Math.sin(a);
        h.vz = 11 * Math.cos(a);
      }
      break;
    case 'fire':
    case 'slam':
    case 'ring': {
      const h = hazard(new THREE.RingGeometry(.9, 1, 48), p.x, .17, p.z, skill === 'slam' ? 1.25 : 3.5);
      h.mesh.rotation.x = -Math.PI / 2;
      if (skill === 'fire') h.mesh.material.color.setHex(0xff4200);
      break;
    }
    default: {
      const cloud = skill === 'paint';
      const geo = cloud ? new THREE.SphereGeometry(3.2, 12, 8) : new THREE.CircleGeometry(3.6, 32);
      const h = hazard(geo, player.x, cloud ? 1 : .08, player.z, skill === 'melt' ? 3.5 : 5);
      h.mesh.rotation.x = -Math.PI / 2;
      h.zone = true;
    }
  }
  Snd.bossCharge();
}

function updateForeman(dt) {
  const f = factory.floor;
  f.slow = Math.max(0, f.slow - dt);
  f.interference = Math.max(0, f.interference - dt);
  const e = bossRef;
  if (f.crown) f.crown.visible = !!e;
  if (e) {
    f.crown.position.copy(e.mesh.position);
    f.crown.position.y += e.mesh.scale.x * 2.85;
    f.crown.rotation.y = e.faceYaw;
    f.crown.visible = !e.downT;
    if (state === 'playing' && !audienceActive() && !e.controlled && !behindPlayer(e) && !e.downT && (e.specialT -= dt) <= 0) {
      castSpecial(f, e);
      e.specialT = e.skill === 'director' ? 2.5 : 3.75;
    }
  }
  for (let i = f.hazards.length - 1; i >= 0; i--) {
    const h = f.hazards[i];
    h.age += dt;
    if (h.age >= h.duration) { removeHazard(f, h); continue; }
    if (h.block) continue;
    const { mesh, skill, age } = h;
    const p = mesh.position;
    const dx = player.x - p.x, dz = player.z - p.z;
    const distance = Math.hypot(dx, dz);
    let hit = false;
    if (h.strike) {
      if (age >= .9 && !h.fired) {
        burst(p, 0x3e97ff, 22, 10);
        h.fired = true;
        hit = distance < 1.8;
      }
    } else if (h.zone) {
      mesh.material.opacity = age < .7 ? .2 : .58;
      hit = age > .7 && distance < 3.5 && player.y < 1;
      if (state === 'playing' && hit && !audienceActive() && skill === 'ice') { f.slow = .4; continue; }
      if (state === 'playing' && hit && !audienceActive() && skill === 'paint') { f.interference = .4; continue; }
    } else if (h.width) {
      const angle = h.angle + (skill === 'scan' ? age * 1.6 : 0);
      mesh.rotation.y = angle;
      mesh.material.opacity = age < .85 ? .24 : .96;
      hit = age > .85 && distance < 27 && Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle)) < h.width / 2 + .4;
    } else if (h.vx !== undefined) {
      p.x += h.vx * dt;
      p.z += h.vz * dt;
      if (skill === 'bounce') p.y = .48 + Math.abs(Math.sin(age * 5)) * 2.2;
      hit = distance < 1.2 && Math.abs(player.y + 1 - p.y) < 1.1;
    } else {
      const r = age * (skill === 'slam' ? 14 : skill === 'fire' ? 6 : 8);
      mesh.scale.setScalar(r);
      hit = distance <= r + .3 && distance >= r * .9 - .3;
    }
    h.cooldown -= dt;
    if (state === 'playing' && hit && !audienceActive() && h.cooldown <= 0 && player.y < 1.3) {
      if (skill === 'slam') {
        player.kx += dx * 2;
        player.kz += dz * 2;
      }
      damagePlayer(skill === 'acid' ? 6 : 10, p.x, p.z, 'projectile');
      h.cooldown = .85;
    }
  }
}
