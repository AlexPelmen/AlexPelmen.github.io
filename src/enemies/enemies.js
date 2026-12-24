'use strict';

/* --------------------------- поведение врагов --------------------------- */

function spawnEnemy(force, arenaWave, position) {
  const type = force || pickType();
  const t = ENEMY_TYPES[type];

  let x = 0, z = 0;
  if (position) ({ x, z } = position);
  else if (factory) ({ x, z } = factory.floor.nav.spawn(t.radius));
  else for (let tries = 0; tries < 12; tries++) {
    const edge = Math.floor(Math.random() * 4);
    const along = (Math.random() * 2 - 1) * 27;
    const e = 28.5;
    if (edge === 0) { x = along; z = -e; }
    else if (edge === 1) { x = along; z = e; }
    else if (edge === 2) { x = -e; z = along; }
    else { x = e; z = along; }
    const dx = x - player.x, dz = z - player.z;
    if (dx * dx + dz * dz > 14 * 14) break;
  }

  const color = enemyColor(type, factory?.floor);
  const rig = buildCreature(type, color);
  const mesh = rig.group;
  const floorBonus = arenaWave === undefined ? (factory?.index ?? 0) : 0;
  const difficulty = arenaWave ?? (wave + floorBonus);
  const enemy = {
    mesh,
    mat: rig.mat,
    matDark: rig.matDark,
    rig,
    def: CREATURE_DEFS[type],
    type, color,
    hp: t.hp * (1 + difficulty * 0.05),
    maxHp: t.hp * (1 + difficulty * 0.05),
    speed: t.speed * Math.min(1 + difficulty * 0.04, 1.5),
    radius: t.radius,
    dmg: t.dmg * (1 + floorBonus * .025),
    score: t.score,
    walkPhase: Math.random() * Math.PI * 2,
    faceYaw: Math.atan2(player.x - x, player.z - z),
    knockX: 0, knockZ: 0,
    flinchT: 0, vy: 0, onGround: true, jumpCd: 0,
    downT: 0, downDur: 0, halfDone: false, lift: 0,
    baseScale: 1,
    mats: [rig.mat, rig.matDark, rig.matEye],
    hitCd: 0,
    flashT: 0,
    spawnT: 0,
  };
  if (factory) applyRobotStats(enemy);
  mesh.position.set(x, 0, z);
  mesh.rotation.order = 'YXZ'; // наклон при падении — вокруг локальной оси X
  mesh.rotation.y = enemy.faceYaw;
  mesh.scale.setScalar(0.01);
  mesh.traverse(o => { o.userData.enemy = enemy; });
  scene.add(mesh);
  enemies.push(enemy);
  enemyMeshes.push(mesh);
  burst(mesh.position, color, 10, 6);
  return type;
}

// объезд ящиков: подкручиваем направление движения вокруг препятствия
function steerAroundCrates(e, dx, dz, target, out = []) {
  out[0] = dx; out[1] = dz;
  const ex = e.mesh.position.x, ez = e.mesh.position.z;
  const look = e.radius + 1.6;
  let sx = 0, sz = 0;
  for (const c of crateAABBs) {
    // ближайшая точка AABB к существу
    const cx = clamp(ex, c.minX, c.maxX);
    const cz = clamp(ez, c.minZ, c.maxZ);
    const ox = cx - ex, oz = cz - ez;
    const od = Math.hypot(ox, oz);
    if (od >= look || od < 1e-4) continue;
    const nx = ox / od, nz = oz / od;
    const ahead = nx * dx + nz * dz;
    if (ahead <= 0.2) continue; // препятствие не впереди — не мешаем
    // касательная к препятствию в сторону цели
    let tx = -nz, tz = nx;
    if (tx * (target.x - ex) + tz * (target.z - ez) < 0) { tx = -tx; tz = -tz; }
    const w = (1 - od / look) * ahead; // сильнее — ближе и «прямиком»
    sx += tx * w; sz += tz * w;
  }
  if (sx === 0 && sz === 0) return out;
  const mx = dx + sx, mz = dz + sz;
  const m = Math.hypot(mx, mz);
  if (m < 1e-4) return out;
  out[0] = mx / m; out[1] = mz / m;
  return out;
}

// выталкивание существ из ящиков (зеркало collideCrates для игрока)
function collideEnemyCrates(e) {
  for (const c of crateAABBs) {
    const cx = clamp(e.mesh.position.x, c.minX, c.maxX);
    const cz = clamp(e.mesh.position.z, c.minZ, c.maxZ);
    const dx = e.mesh.position.x - cx;
    const dz = e.mesh.position.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= e.radius * e.radius || (!c.wall && e.mesh.position.y >= c.maxY - 0.1)) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      e.mesh.position.x = cx + (dx / d) * e.radius;
      e.mesh.position.z = cz + (dz / d) * e.radius;
    } else {
      // центр внутри AABB — выталкиваем по ближайшей грани
      const left = e.mesh.position.x - c.minX;
      const right = c.maxX - e.mesh.position.x;
      const back = e.mesh.position.z - c.minZ;
      const front = c.maxZ - e.mesh.position.z;
      const m = Math.min(left, right, back, front);
      if (m === left) e.mesh.position.x = c.minX - e.radius;
      else if (m === right) e.mesh.position.x = c.maxX + e.radius;
      else if (m === back) e.mesh.position.z = c.minZ - e.radius;
      else e.mesh.position.z = c.maxZ + e.radius;
    }
  }
}

function resetEnemyGlow(e) {
  e.mat.emissive.setHex(0);
  e.matDark.emissive.setHex(0);
}

const enemySteering = [0, 0];

function updateEnemies(dt) {
  const px = player.x, pz = player.z;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    // появление: увеличение масштаба за 0.4 сек
    if (e.spawnT < 0.4) {
      e.spawnT += dt;
      e.mesh.scale.setScalar(e.baseScale * Math.min(1, e.spawnT / 0.4));
    }

    // вспышка при попадании
    if (e.flashT > 0) {
      e.flashT -= dt;
      if (e.flashT <= 0) resetEnemyGlow(e);
    }
    if (e.flinchT > 0) e.flinchT -= dt;

    // при половинном HP: падение и конвульсии — движение приостановлено
    if (updateTutorialRobot(e, dt)) continue;
    if (e.downT > 0) { updateCollapse(e, dt); continue; }
    if (audienceActive() && !e.rest) { watchFinisher(e, dt); continue; }

    if (e.rest) {
      updateRestRobot(e, dt);
      continue;
    }

    if (robotControlled(e, dt)) continue;
    const corpse = e.type === 'tank' && !enabled('enemy_no_healing') ? nearestRevivalTarget(e) : null;
    const target = corpse ? corpse.position : player;
    let dx = target.x - e.mesh.position.x;
    let dz = target.z - e.mesh.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001) { dx /= d; dz /= d; }
    const reviving = corpse && updateTankRevival(e, corpse, d, dt);
    const shooting = e.type === 'chaser' && !enabled('enemy_no_shooting') && !behindPlayer(e) && updateChaserAttack(e, dt);
    let spd = reviving || shooting ? 0 : e.speed;
    if (corpse && !reviving) spd *= 1.35;
    if (e.isBoss && !behindPlayer(e)) {
      e.chargeCd -= dt;
      if (e.chargeCd <= 0 && d < 14) {
        e.chargeT = 0.55; e.chargeCd = 2.8;
        e.dashX = dx; e.dashZ = dz;
        Snd.bossCharge();
      }
      if (e.chargeT > 0) { e.chargeT -= dt; spd = e.speed * 2.4; dx = e.dashX; dz = e.dashZ; }
      e.volleyT -= dt;
      if (e.volleyT <= 0 && d < 26) { e.volleyT = 1.6; fireBossVolley(e); }
    }
    // В воздухе враг движется прямо к цели.
    if (e.onGround) {
      const st = factory ? factory.floor.nav.steer(e, target, dx, dz, enemySteering)
        : steerAroundCrates(e, dx, dz, target, enemySteering);
      dx = st[0]; dz = st[1];
    }
    // отбрасывание от попаданий
    e.mesh.position.x += e.knockX * dt;
    e.mesh.position.z += e.knockZ * dt;
    e.knockX *= Math.max(0, 1 - dt * 6);
    e.knockZ *= Math.max(0, 1 - dt * 6);
    if (Math.abs(e.knockX) < 0.01) e.knockX = 0;
    if (Math.abs(e.knockZ) < 0.01) e.knockZ = 0;

    e.mesh.position.x += dx * spd * dt;
    e.mesh.position.z += dz * spd * dt;
    e.mesh.position.x = clamp(e.mesh.position.x, -28.5, 28.5);
    e.mesh.position.z = clamp(e.mesh.position.z, -28.5, 28.5);
    collideEnemyCrates(e); updateEnemyAir(e, dt, target);

    const wantYaw = Math.atan2(target.x - e.mesh.position.x, target.z - e.mesh.position.z);
    let dyaw = wantYaw - e.faceYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.faceYaw += dyaw * Math.min(1, dt * 10);
    e.mesh.rotation.y = e.faceYaw;

    animateEnemyWalk(e, dt, spd);
    if (reviving) animateTankRevival(e);
    if (shooting) animateChaserShot(e);

    // контактный урон
    if (reviving || e.type === 'chaser' || behindPlayer(e)) continue;
    e.hitCd -= dt;
    const cdx = e.mesh.position.x - px;
    const cdz = e.mesh.position.z - pz;
    if (Math.hypot(cdx, cdz) < e.radius + 0.7 && Math.abs(e.mesh.position.y - player.y) < 2 && e.hitCd <= 0) {
      e.hitCd = e.isBoss ? 1.0 : 0.85;
      damagePlayer(e.dmg, e.mesh.position.x, e.mesh.position.z);
      if (state !== 'playing') return; // игрок погиб
    }
  }

  // расталкивание врагов друг от друга
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (a.rest?.seatedFrom || b.rest?.seatedFrom || a === finisher?.enemy || b === finisher?.enemy) continue;
      const dx = a.mesh.position.x - b.mesh.position.x;
      const dz = a.mesh.position.z - b.mesh.position.z;
      const minD = a.radius + b.radius + 0.1;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = (minD - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        a.mesh.position.x += nx * push;
        a.mesh.position.z += nz * push;
        b.mesh.position.x -= nx * push;
        b.mesh.position.z -= nz * push;
      }
    }
  }
  if (factory || audienceActive()) {
    for (const e of enemies) {
      if (e.rest?.seatedFrom || e === finisher?.enemy) continue;
      if (finisher && !e.downT) keepAudienceDistance(e);
      collideEnemyCrates(e);
      if (audienceActive()) e.mesh.position.x = clamp(e.mesh.position.x, -29.7 + e.radius, 29.7 - e.radius);
      e.mesh.position.z = clamp(e.mesh.position.z, -29.7 + e.radius, 29.7 - e.radius);
    }
  }
}

