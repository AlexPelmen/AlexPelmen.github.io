'use strict';

/* ------- прыжки врагов на ящики ------- */

function tryJumpToTargetCrate(e, target) {
  if ((e.isBoss && !factory) || !e.onGround || e.jumpCd > 0) return;
  if (target.y < 0.5) return;
  const ex = e.mesh.position.x, ez = e.mesh.position.z;
  for (const c of crateAABBs) {
    if (c.wall || target.y < c.maxY - 0.3 || !circleOverlapsCrate(target.x, target.z, CFG.playerRadius, c)) continue;
    // враг уже стоит на этом ящике — не прыгаем на месте
    if (e.mesh.position.y >= c.maxY - 0.3 && circleOverlapsCrate(ex, ez, e.radius, c)) continue;
    // ближайшая точка AABB к врагу — если рядом, прыгаем
    const cx = clamp(ex, c.minX, c.maxX);
    const cz = clamp(ez, c.minZ, c.maxZ);
    const dx = ex - cx, dz = ez - cz;
    const reach = e.radius + 2.6;
    if (dx * dx + dz * dz <= reach * reach) {
      e.vy = CFG.enemyJumpSpeed;
      e.onGround = false;
      e.jumpCd = 1.4;
      return;
    }
  }
}

// физика врага в воздухе: гравитация, приземление на землю/ящики, проверка опоры
function updateEnemyAir(e, dt, target) {
  if (e.jumpCd > 0) e.jumpCd -= dt;
  const ex = e.mesh.position.x, ez = e.mesh.position.z;
  if (e.onGround && e.mesh.position.y > 0 && !standingOnCrate(ex, ez, e.radius)) e.onGround = false;
  if (target !== player || player.onGround) tryJumpToTargetCrate(e, target);
  if (e.onGround) return;
  const prevY = e.mesh.position.y;
  e.vy -= CFG.gravity * dt;
  e.mesh.position.y += e.vy * dt;
  if (e.mesh.position.y <= 0) {
    e.mesh.position.y = 0;
    e.vy = 0;
    e.onGround = true;
    return;
  }
  if (e.vy <= 0) {
    for (const c of crateAABBs) {
      if (!c.wall && prevY >= c.maxY - 0.001 && e.mesh.position.y <= c.maxY && circleOverlapsCrate(ex, ez, e.radius, c)) {
        e.mesh.position.y = c.maxY;
        e.vy = 0;
        e.onGround = true;
        break;
      }
    }
  }
}
