'use strict';

/* --------------------------- босс и снаряды --------------------------- */

// Одно изображение на тип снаряда. Свечение не требует динамического света.
function projectileGlow(core, halo) {
  const map = paintedSurface(128, ctx => {
    ctx.translate(64, 64);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(.12, '#fff');
    glow.addColorStop(.20, core);
    glow.addColorStop(.27, halo + 'bc');
    glow.addColorStop(.46, halo + '4a');
    glow.addColorStop(.72, halo + '12');
    glow.addColorStop(1, halo + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(-64, -64, 128, 128);
    ctx.globalCompositeOperation = 'lighter';
    ctx.scale(1, .075);
    ctx.fillRect(-64, -64, 128, 128);
  });
  return new THREE.SpriteMaterial({
    map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  });
}

const BOSS_PROJECTILE = {
  color: BOSS.color, material: projectileGlow('#ff538d', '#ff003b'),
  scale: 1, speed: 13, stopsAtCover: false,
};

function bossColor(inFactory) {
  return inFactory ? 0xddddee : BOSS.color;
}

function spawnBoss(level) {
  const hp = BOSS.hp * (1 + (level - 1) * 0.5);
  const origin = factory ? factory.floor.nav.spawn(BOSS.radius) : { x: 0, z: -20 };
  // Общая светлая броня для окраски боссов без отдельного атласа на каждый цех.
  const color = bossColor(factory);
  const rig = buildCreature('tank', color);
  const mesh = rig.group;
  const enemy = {
    mesh,
    mat: rig.mat,
    matDark: rig.matDark,
    rig,
    def: CREATURE_DEFS.tank,
    color, hp, maxHp: hp,
    speed: BOSS.speed * Math.min(1 + (level - 1) * 0.06, 1.4),
    radius: BOSS.radius, dmg: BOSS.dmg + (level - 1) * 4, score: BOSS.score,
    walkPhase: Math.random() * Math.PI * 2,
    faceYaw: Math.atan2(player.x - origin.x, player.z - origin.z),
    knockX: 0, knockZ: 0,
    flinchT: 0,
    baseScale: 1.9,
    mats: [rig.mat, rig.matDark, rig.matEye],
    hitCd: 0, flashT: 0, spawnT: 0, isBoss: true, vy: 0, onGround: true, jumpCd: 0,
    downT: 0, downDur: 0, halfDone: false, lift: 0,
    volleyT: 2.5, chargeCd: 3, chargeT: 0, dashX: 0, dashZ: 0,
  };
  mesh.position.set(origin.x, 0, origin.z);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = enemy.faceYaw;
  mesh.scale.setScalar(0.01);
  mesh.traverse(o => { o.userData.enemy = enemy; });
  scene.add(mesh); enemies.push(enemy); enemyMeshes.push(mesh); bossRef = enemy;
  burst(mesh.position, BOSS.color, 30, 12);
  Snd.bossAlarm();
  bossHudEl.classList.remove('hidden');
  bossBarEl.style.width = '100%'; hudCache.boss = 100;
}

function fireBossVolley(e) {
  Snd.bossShot(Math.hypot(e.mesh.position.x - player.x, e.mesh.position.z - player.z));
  tmpV1.set(player.x, player.y + 1.1, player.z).sub(e.mesh.position).normalize();
  for (let i = -1.5; i <= 1.5; i += 1) {
    tmpV2.copy(tmpV1).applyAxisAngle(tmpV3.set(0, 1, 0), i * 0.16);
    spawnProjectile(e.mesh.position, tmpV2, e.dmg * 0.4);
  }
}

function spawnProjectile(pos, dir, dmg, style = BOSS_PROJECTILE) {
  const mesh = new THREE.Sprite(style.material);
  mesh.position.copy(pos);
  mesh.position.y = Math.max(pos.y, 0.8);
  mesh.scale.setScalar(2.4 * style.scale);
  scene.add(mesh);
  const posX = mesh.position.x - player.x, posY = mesh.position.y - player.y - 1.1, posZ = mesh.position.z - player.z;
  const passed = posX * dir.x + posY * dir.y + posZ * dir.z >= 0;
  projectiles.push({ mesh, vel: dir.clone().multiplyScalar(style.speed), dmg, life: 4, style, passed });
}

// Свист в момент пролёта мимо игрока, один раз за полёт.
function checkFlyby(p, dx, dy, dz) {
  const v = p.vel;
  const along = dx * v.x + dy * v.y + dz * v.z;
  if (along < 0) return;
  p.passed = true;
  const t = along / v.lengthSq();
  Snd.flyby(dx - v.x * t, dy - v.y * t, dz - v.z * t);
}

function updateProjectiles(dt) {
  const px = player.x, py = player.y + 1.1, pz = player.z;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const impact = p.style.stopsAtCover ? chaserProjectileImpact(p, dt) : null;
    p.life -= dt;
    if (impact) p.mesh.position.copy(impact.point);
    else p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.scale.setScalar(p.style.scale * (2.4 + .12 * Math.sin(p.life * 24)));
    const dx = p.mesh.position.x - px, dy = p.mesh.position.y - py, dz = p.mesh.position.z - pz;
    const hitPlayer = p.style.stopsAtCover ? impact?.player : dx * dx + dy * dy + dz * dz < 0.81;
    if (hitPlayer) damagePlayer(p.dmg, p.mesh.position.x, p.mesh.position.z, 'projectile');
    let remove = hitPlayer || impact;
    if (remove) burst(p.mesh.position, p.style.color, 8, 7);
    if (p.life <= 0 || Math.abs(p.mesh.position.x) > 30 || Math.abs(p.mesh.position.z) > 30 || p.mesh.position.y < 0.15) remove = true;
    if (remove) { scene.remove(p.mesh); projectiles.splice(i, 1); }
    else if (!p.passed && state === 'playing') checkFlyby(p, dx, dy, dz);
  }
}

