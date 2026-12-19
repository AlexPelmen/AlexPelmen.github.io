'use strict';

/* --------------------------- игрок --------------------------- */

let walkBobAmp = 0; // сглаженная амплитуда покачивания камеры

// строгое пересечение круга (существо) с AABB ящика в плоскости XZ
function circleOverlapsCrate(x, z, r, c) {
  const cx = clamp(x, c.minX, c.maxX);
  const cz = clamp(z, c.minZ, c.maxZ);
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
}

// стоит ли существо на каком-нибудь ящике (для проверки опоры)
function standingOnCrate(x, z, r) {
  for (const c of crateAABBs) if (circleOverlapsCrate(x, z, r, c)) return true;
  return false;
}

function collideCrates() {
  const r = CFG.playerRadius;
  for (const c of crateAABBs) {
    const cx = clamp(player.x, c.minX, c.maxX);
    const cz = clamp(player.z, c.minZ, c.maxZ);
    const dx = player.x - cx;
    const dz = player.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r || (!c.wall && player.y >= c.maxY - 0.1)) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      player.x = cx + (dx / d) * r;
      player.z = cz + (dz / d) * r;
    } else {
      // центр внутри AABB — выталкиваем по ближайшей грани
      const left = player.x - c.minX;
      const right = c.maxX - player.x;
      const back = player.z - c.minZ;
      const front = c.maxZ - player.z;
      const m = Math.min(left, right, back, front);
      if (m === left) player.x = c.minX - r;
      else if (m === right) player.x = c.maxX + r;
      else if (m === back) player.z = c.minZ - r;
      else player.z = c.maxZ + r;
    }
  }
}

// двойной прыжок: срабатывает только на свежее нажатие пробела в воздухе
function tryAirJump() {
  if (state !== 'playing') return;
  if (!player.onGround && player.airJumps > 0) {
    player.vy = CFG.doubleJumpSpeed;
    player.airJumps--;
  }
}

// Рывок расходует общий с добиваниями запас энергии.
function tryDash() {
  if (state !== 'playing' || finisher || throwBack || dashT > 0 || !spendEnergy(stat('dash_cost'))) return;
  let mz = 0, mx = 0;
  if (keys['KeyW'] || (enabled('force_forward') && !rewardDialog.open)) mz += 1;
  if (keys['KeyS'] && !enabled('force_forward')) mz -= 1;
  if (keys['KeyD']) mx += 1;
  if (keys['KeyA']) mx -= 1;
  let dx, dz;
  if (mx !== 0 || mz !== 0) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    dx = -sin * mz + cos * mx;
    dz = -cos * mz - sin * mx;
    const inv = 1 / Math.hypot(dx, dz);
    dx *= inv;
    dz *= inv;
  } else {
    dx = -Math.sin(yaw); // без движения — рывок вперёд по взгляду
    dz = -Math.cos(yaw);
  }
  dashDX = dx; dashDZ = dz;
  dashT = CFG.dashTime;
  dashIFrameT = CFG.dashIframe;
  Snd.dash();
  tutorialDashed();
}

function updatePlayer(dt) {
  const fromX = player.x, fromZ = player.z;
  const wasGrounded = player.onGround;
  const dashing = dashT > 0;
  // движение относительно взгляда
  let mx = 0, mz = 0;
  if (keys['KeyW'] || (enabled('force_forward') && !rewardDialog.open)) mz += 1;
  if (keys['KeyS'] && !enabled('force_forward')) mz -= 1;
  if (keys['KeyD']) mx += 1;
  if (keys['KeyA']) mx -= 1;
  const moving = !finisher && !throwBack && (mx !== 0 || mz !== 0);
  const speed = stat('speed', CFG.playerSpeed) * CFG.sprintMult * (factory?.floor.slow > 0 ? .45 : 1); // персонаж всегда бежит

  if (throwBack) {
    advanceThrow(dt);
  } else if (dashing) {
    // рывок: быстрый сдвиг в выбранном направлении
    dashT -= dt;
    const dashSpeed = CFG.dashDist / CFG.dashTime;
    player.x += dashDX * dashSpeed * dt;
    player.z += dashDZ * dashSpeed * dt;
  } else if (moving) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    let dx = -sin * mz + cos * mx;
    let dz = -cos * mz - sin * mx;
    const inv = 1 / Math.hypot(dx, dz);
    dx *= inv;
    dz *= inv;
    player.x += dx * speed * dt;
    player.z += dz * speed * dt;
  }
  if (dashIFrameT > 0) dashIFrameT -= dt;

  // отбрасывание после получения урона
  player.x += player.kx * dt;
  player.z += player.kz * dt;
  const kDecay = Math.max(0, 1 - dt * 6);
  player.kx *= kDecay;
  player.kz *= kDecay;
  if (Math.abs(player.kx) < 0.05) player.kx = 0;
  if (Math.abs(player.kz) < 0.05) player.kz = 0;

  // прыжок и гравитация
  if (!finisher && !throwBack && keys['Space'] && player.onGround) {
    player.vy = CFG.jumpSpeed;
    player.onGround = false;
    player.airJumps = Math.max(0, Math.round(stat('jumps', 2)) - 1);
  }
  const prevY = player.y;
  player.vy -= CFG.gravity * dt;
  player.y += player.vy * dt;
  if (player.y <= 0) {
    player.y = 0;
    player.vy = 0;
    player.onGround = true;
    player.airJumps = 0;
  } else if (player.vy <= 0) {
    // приземление на крышу ящика: пересекаем верхнюю грань сверху вниз
    for (const c of crateAABBs) {
      if (!c.wall && prevY >= c.maxY - 0.001 && player.y <= c.maxY && circleOverlapsCrate(player.x, player.z, CFG.playerRadius, c)) {
        player.y = c.maxY;
        player.vy = 0;
        player.onGround = true;
        player.airJumps = 0;
        break;
      }
    }
  }
  // с кра ящика начинаем падать, если опора исчезла
  if (player.onGround && player.y > 0 && !standingOnCrate(player.x, player.z, CFG.playerRadius)) player.onGround = false;

  // стены
  const lim = CFG.arenaHalf - 0.8;
  player.x = clamp(player.x, -lim, lim);
  const depth = factory ? lim + 6 : lim;
  player.z = clamp(player.z, -depth, depth);

  // ящики
  if (factory) collideWorkshop(fromX, fromZ);
  else collideCrates();

  if (dt > 0) {
    const stride = moving && wasGrounded && player.onGround && !dashing;
    const distance = stride ? Math.min(speed * dt, Math.hypot(player.x - fromX, player.z - fromZ)) : 0;
    RoomAudio.updateSteps(distance, !wasGrounded && player.onGround);
  }

  // регенерация
  timeSinceDamage += dt;
  if (timeSinceDamage > CFG.regenDelay && hp < maxHealth()) {
    hp = Math.min(maxHealth(), hp + stat('health_regen', CFG.regenRate) * dt);
  }

  // тряска камеры (остаётся только отдача оружия)
  shake *= Math.exp(-6 * dt);
  if (shake < 0.001) shake = 0;

  // покачивание при ходьбе: общий ход для камеры и оружия
  walkBobAmp += ((moving && player.onGround ? 1 : 0) - walkBobAmp) * Math.min(1, 8 * dt);
  if (moving && player.onGround) walkT += dt * 12;
  const bobY = Math.sin(walkT * 2) * 0.035 * walkBobAmp;
  const bobRoll = Math.sin(walkT) * 0.03 * walkBobAmp;
  // искажение при рывке: покачивание как при беге, только сильнее (без тряски)
  const dashP = 1 - Math.max(0, dashT) / CFG.dashTime; // 0 → 1 за время рывка
  const dashEnv = Math.sin(Math.PI * dashP);           // плавная огибающая: нарастание-спад
  const dashRoll = dashEnv * 0.30 * Math.sin(dashP * Math.PI * 2);
  const dashPitch = dashEnv * 0.12 * Math.sin(dashP * Math.PI * 2 + 1.1);
  const dashBobY = dashEnv * 0.06 * Math.sin(dashP * Math.PI * 4);

  camera.position.set(
    player.x + (Math.random() - 0.5) * shake * 0.3,
    player.y + CFG.eyeHeight + (Math.random() - 0.5) * shake * 0.3 + bobY + dashBobY,
    player.z + (Math.random() - 0.5) * shake * 0.3
  );
  camera.rotation.set(pitch + dashPitch, yaw, bobRoll + dashRoll);

  // FOV-кик: рывок — резкий вылет до dashFov, бег — плавный
  const targetFov = dashT > 0 ? CFG.dashFov : (moving ? 85 : 75);
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, (dashT > 0 ? 18 : 8) * dt);
    camera.updateProjectionMatrix();
  }
}

function updateWeapon(dt) {
  if (!weaponAvailable(weaponIdx)) return;
  const w = WEAPONS[weaponIdx];
  fireT += dt;

  // перезарядка
  if (reloading) {
    reloadT -= dt;
    const pr = 1 - Math.max(0, reloadT) / w.reload;
    reloadBarEl.style.width = (pr * 100).toFixed(1) + '%';
    if (reloadT <= 0) completeReload();
  } else if (firing && mag > 0 && fireT >= w.interval && (w.auto || !firedThisPress)) {
    shoot();
    firedThisPress = true;
  }

  // отдача, покачивание при ходьбе, кивок при перезарядке
  recoil = Math.max(0, recoil - dt * 6);
  let gx = GUN_POS.x, gy = GUN_POS.y, gz = GUN_POS.z + Math.min(recoil * 0.07, 0.16);

  const moving = (keys['KeyW'] || keys['KeyA'] || keys['KeyS'] || keys['KeyD']) && player.onGround;
  if (moving) {
    gx += Math.sin(walkT) * 0.012;
    gy += Math.abs(Math.cos(walkT)) * 0.01 - 0.005;
  }
  if (reloading) {
    const pr = 1 - Math.max(0, reloadT) / w.reload;
    gy -= Math.sin(pr * Math.PI) * 0.16;
  }
  if (switchT > 0) {
    gy -= Math.sin(Math.max(0, switchT) / 0.22 * Math.PI) * 0.14;
    switchT -= dt;
  }
  guns[weaponIdx].position.set(gx, gy, gz);
  updateMuzzleFlash(dt);
  updateGunDisplay();
}

