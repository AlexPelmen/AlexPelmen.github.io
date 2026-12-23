'use strict';

/* --------------------------- бой --------------------------- */

const RIFLE_BOOST_CODE = 'BOOST';
const RIFLE_DAMAGE_BONUS = 1000;
let boostCodeIndex = 0;
let rifleBoostActive = false;

function resetRifleBoost(retry) {
  boostCodeIndex = 0;
  if (!retry) rifleBoostActive = false;
}

window.addEventListener('keydown', e => {
  if (state !== 'playing' || rewardDialog.open || factoryLocked()) {
    boostCodeIndex = 0;
    return;
  }
  if (rifleBoostActive || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Key' + RIFLE_BOOST_CODE[boostCodeIndex]) {
    boostCodeIndex++;
  } else {
    boostCodeIndex = e.code === 'KeyB' ? 1 : 0;
  }
  if (boostCodeIndex === RIFLE_BOOST_CODE.length) {
    rifleBoostActive = true;
    showBanner('АВТОМАТ +' + RIFLE_DAMAGE_BONUS + ' УРОНА');
  }
});

function startReload(manual = false) {
  if (state !== 'playing' || reloading || !weaponAvailable(weaponIdx) || !reserves[weaponIdx] || mag >= WEAPONS[weaponIdx].mag) return;
  if (!manual && tutorialNeedsReload()) return;
  reloading = true;
  reloadT = reloadDuration = WEAPONS[weaponIdx].reload;
  reloadWrapEl.classList.remove('hidden');
}

function completeReload() {
  const amount = Math.min(WEAPONS[weaponIdx].mag - mag, reserves[weaponIdx]);
  mag += amount;
  reserves[weaponIdx] -= amount;
  reloading = false;
  reloadWrapEl.classList.add('hidden');
  tutorialReloaded();
}

function shoot() {
  const w = WEAPONS[weaponIdx];
  const baseDamage = w.dmg + (w.snd === 'rifle' && rifleBoostActive ? RIFLE_DAMAGE_BONUS : 0);
  const shot = prepareShot(w, baseDamage);
  if (state !== 'playing') return;
  fireT = 0;
  recoil = w.recoil;
  // Отброс по направлению до поворота камеры. Столкновения обрабатывает updatePlayer.
  if (w.pushBack) {
    player.kx += Math.sin(yaw) * w.pushBack;
    player.kz += Math.cos(yaw) * w.pushBack;
  }
  const viewKick = w.viewKick ?? w.recoil;
  pitch = Math.min(Math.PI / 2 - 0.05, pitch + 0.012 * viewKick);
  yaw += (Math.random() - 0.5) * 0.010 * viewKick;
  shake = Math.min(shake + w.shake, 1.3);
  muzzleFlashT = FLASH_DURATION;
  if (w.snd === 'shotgun') Snd.shootShotgun();
  else if (w.snd === 'sniper') Snd.shootSniper();
  else if (w.snd === 'pistol') Snd.shootPistol();
  else Snd.shoot();

  // pellets из камеры с разбросом текущего оружия
  camera.getWorldDirection(camDir);
  muzzleMarker.getWorldPosition(tmpV2);

  const targets = enemyMeshes.concat(obstacleMeshes);
  for (let p = 0; p < shot.pellets; p++) {
    tmpV1.copy(camDir);
    tmpV1.x += (Math.random() - 0.5) * w.spread * 2;
    tmpV1.y += (Math.random() - 0.5) * w.spread * 2;
    tmpV1.normalize();
    raycaster.set(camera.position, tmpV1);
    raycaster.far = 250;
    const hits = raycaster.intersectObjects(targets, true);

    // пробивающие пули летят сквозь врагов — до w.pierce целей на одной линии
    const pierced = new Set();
    let point;
    for (const h of hits) {
      if (h.object.type === 'LineSegments' || h.object.type === 'Line') continue;
      const enemy = h.object.userData.enemy;
      if (enemy) {
        if (enemy.hp <= 0) continue;
        if (pierced.has(enemy)) {
          if (!w.pierce) { point = h.point; break; }
          continue; // уже подбит — для пробития летим дальше
        }
        pierced.add(enemy);
        const hitsToKill = w.hitsToKill?.[enemy.type];
        const damage = hitsToKill ? Math.ceil(enemy.maxHp / hitsToKill) : baseDamage;
        damageEnemy(enemy, hitDamage(shot, enemy, damage), h.point);
        applyHitControl(enemy);
        point = h.point;
        if (w.pierce) {
          if (pierced.size >= w.pierce) break;
          continue;
        }
        break;
      }
      burst(h.point, 0x9fd8ff, 4, 5); // искры по препятствию
      point = h.point;
      break; // препятствие останавливает пулю
    }
    if (!point) point = tmpV3.copy(camera.position).addScaledVector(tmpV1, 150);
    spawnTracer(tmpV2, point);
  }

  if (mag === 0) startReload();
}

function damageEnemy(enemy, dmg, point) {
  if (enemy.rest) alertRestRobots();
  enemy.hp -= tutorialDamage(enemy, dmg);
  enemy.flashT = 0.08;
  enemy.flinchT = 0.2;
  enemy.mat.emissive.setHex(0xffffff);
  enemy.mat.emissiveIntensity = 1.5;
  enemy.matDark.emissive.setHex(0xffffff);
  enemy.matDark.emissiveIntensity = 1.2;
  const kx = enemy.mesh.position.x - player.x;
  const kz = enemy.mesh.position.z - player.z;
  const kd = Math.hypot(kx, kz) || 1;
  const kb = enemy.isBoss ? 0.6 : 3.5;
  enemy.knockX += (kx / kd) * kb;
  enemy.knockZ += (kz / kd) * kb;
  hitmarkerT = 0.12;
  hitmarkerEl.classList.remove('hidden');
  Snd.hit(kd);
  burst(point, enemy.color, 5, 6);
  if (enemy.hp <= 0) killEnemy(enemy);
  else if (!enemy.halfDone && enemy.hp <= enemy.maxHp / 2) startCollapse(enemy);
}

function unregisterEnemy(enemy) {
  const idx = enemies.indexOf(enemy);
  if (idx === -1) return false;
  enemies.splice(idx, 1);
  const mi = enemyMeshes.indexOf(enemy.mesh);
  if (mi !== -1) enemyMeshes.splice(mi, 1);
  return true;
}

function killEnemy(enemy) {
  if (!unregisterEnemy(enemy)) return;
  const practice = isTutorialRobot(enemy);
  resetClapPose(enemy);
  leaveEnemyRemains(enemy);
  if (!practice) {
    changeDebt(enemy, false);
    kills++;
  }

  if (enemy.isBoss) {
    markBossLoot(enemy);
    burst(enemy.mesh.position, 0xffffff, 40, 16);
    burst(enemy.mesh.position, enemy.color, 50, 12);
    shake = Math.min(shake + 0.5, 1.3);
    showBanner('БОСС ПОВЕРЖЕН');
    bossRef = null;
    bossHudEl.classList.add('hidden');
    Snd.bossDie();
  } else {
    burst(enemy.mesh.position, enemy.color, 24, 11);
    shake = Math.min(shake + 0.12, 1.3);
    Snd.kill();
  }

  if (!practice && !enemy.revived) {
    combo++;
    comboT = CFG.comboWindow;
    const mult = Math.min(combo, CFG.maxCombo);
    const pts = enemy.score * mult;
    score += pts;
    const sp = worldToScreen(enemy.mesh.position);
    spawnPopup('+' + pts, sp.x, sp.y, mult >= 4 ? '#ff2d95' : '#00e5ff');
  }
}

function damagePlayer(amount, srcX, srcZ, source = 'contact') {
  if (state !== 'playing') return;
  if (dashIFrameT > 0 || audienceActive()) return;
  if (chance('ignore_damage_chance')) return;
  amount /= Math.max(.000001, stat('defense'));
  hp -= amount;
  deactivateSlowmo();
  if (factory) factory.floor.turn = 0;
  timeSinceDamage = 0;
  dmgFlash = 0.4;
  shake = Math.min(shake + amount * 0.03, 1.4);
  // Реакция на урон: отброс от источника и случайный поворот камеры.
  if (srcX !== undefined) {
    let kx = player.x - srcX, kz = player.z - srcZ;
    const kd = Math.hypot(kx, kz);
    if (kd > 0.001) {
      const kick = Math.min(5 + amount * 0.3, 10);
      player.kx = (kx / kd) * kick;
      player.kz = (kz / kd) * kick;
      const targetYaw = Math.atan2(player.x - srcX, player.z - srcZ);
      let dYaw = targetYaw - yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const turnDirection = Math.random() < 0.5 ? -1 : 1;
      yaw += Math.abs(dYaw) * 0.15 * turnDirection;
    }
  }
  Snd.hurt(source);
  if (hp <= 0) {
    hp = 0;
    gameOver();
  }
}

// Урон тарана — фиксированная величина, задаётся эффектом dash_damage.
function dashHitEnemies() {
  if (dashT <= 0) return;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.rest || e.downT > 0 || !tutorialAllowsDashHit(e)) continue;
    const dx = e.mesh.position.x - player.x;
    const dz = e.mesh.position.z - player.z;
    const r = e.radius + CFG.playerRadius + 1.0; // широкий радиус — рывок сбивает группу врагов
    if (dx * dx + dz * dz > r * r) continue;
    if (Math.abs(e.mesh.position.y - player.y) > 2) continue;
    const dmg = stat('dash_damage', CFG.dashDamage);
    if (dmg > 0) damageEnemy(e, dmg, e.mesh.position);
    if (e.hp <= 0) continue;
    if (!e.downT) startCollapse(e);
    e.knockX += dashDX * CFG.dashKnock;
    e.knockZ += dashDZ * CFG.dashKnock;
    burst(e.mesh.position, e.color, 8, 6);
  }
}

