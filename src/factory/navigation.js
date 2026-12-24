'use strict';

// Маршруты по общей сетке с запасом на радиус робота. Поле пересчитывается
// только при переходе цели в другую клетку, все преследователи используют его вместе.
function factoryNavigation() {
  const cells = [];
  const maps = new Map();
  const neighbours = new Map(), linksByRadius = new Map();
  const maxFields = 24, maxGraphs = 8;
  const stride = 61;
  const steps = [1, -1, stride, -stride, stride + 1, stride - 1, -stride + 1, -stride - 1];
  for (let z = -29; z <= 29; z++) {
    for (let x = -29; x <= 29; x++) {
      let clearance = CFG.arenaHalf - Math.max(Math.abs(x), Math.abs(z));
      for (const c of crateAABBs) {
        const d = Math.hypot(x - clamp(x, c.minX, c.maxX), z - clamp(z, c.minZ, c.maxZ));
        clearance = Math.min(clearance, d);
      }
      const id = (z + 29) * stride + x + 29;
      cells[id] = { id, x, z, clearance };
    }
  }

  function nearest(target, radius) {
    const id = (Math.round(target.z) + 29) * stride + Math.round(target.x) + 29;
    if (cells[id]?.clearance >= radius) return cells[id];
    const cacheKey = radius + ":" + id;
    if (neighbours.has(cacheKey)) return neighbours.get(cacheKey);
    let best, distance = Infinity;
    for (const cell of cells) {
      if (!cell || cell.clearance < radius) continue;
      const d = (cell.x - target.x) ** 2 + (cell.z - target.z) ** 2;
      if (d < distance) { distance = d; best = cell; }
    }
    neighbours.set(cacheKey, best);
    return best;
  }

  // Precompute traversable edges once per robot radius. The grid is static
  // for an entire workshop; the BFS then uses dense integer buffers only.
  const queue = new Uint16Array(cells.length);
  const linksPerCell = steps.length;

  function links(radius) {
    if (linksByRadius.has(radius)) return linksByRadius.get(radius);
    const graph = new Uint16Array(cells.length * linksPerCell);
    for (const cell of cells) {
      if (!cell || cell.clearance < radius) continue;
      for (let k = 0; k < steps.length; k++) {
        const step = steps[k];
        if (Math.abs(step) !== 1 && Math.abs(step) !== stride) {
          const vertical = Math.sign(step) * stride;
          if (!(cells[cell.id + vertical]?.clearance >= radius &&
                cells[cell.id + step - vertical]?.clearance >= radius)) continue;
        }
        const id = cell.id + step;
        if (cells[id]?.clearance >= radius) graph[cell.id * linksPerCell + k] = id + 1;
      }
    }
    if (linksByRadius.size >= maxGraphs) linksByRadius.delete(linksByRadius.keys().next().value);
    linksByRadius.set(radius, graph);
    return graph;
  }

  function field(target, radius) {
    const goal = nearest(target, radius);
    const key = radius + ':' + goal.id;
    if (maps.has(key)) {
      const cached = maps.get(key);
      maps.delete(key);
      maps.set(key, cached);
      return cached;
    }
    let next;
    if (maps.size >= maxFields) {
      const oldest = maps.keys().next().value;
      next = maps.get(oldest);
      maps.delete(oldest);
      next.fill(0);
    } else next = new Uint16Array(cells.length);
    const graph = links(radius);
    let tail = 1;
    queue[0] = goal.id;
    next[goal.id] = goal.id + 1;
    for (let i = 0; i < tail; i++) {
      const current = queue[i], offset = current * linksPerCell;
      for (let k = 0; k < linksPerCell; k++) {
        const encoded = graph[offset + k];
        if (!encoded || next[encoded - 1]) continue;
        queue[tail++] = encoded - 1;
        next[encoded - 1] = current + 1;
      }
    }
    maps.set(key, next);
    return next;
  }

  const nextCell = (routes, id) => cells[routes[id] - 1];

  const goal = { x: 0, z: -28 };
  const path = field(goal, 0.6);
  if (!path[nearest({ x: 0, z: 28 }, 0.6).id]) throw Error('Нет пути к выходу');
  const spawns = cells.filter(c => path[c.id] && c.clearance >= 2.7 && Math.abs(c.z) < 26);
  if (!spawns.length) throw Error('Нет места для роботов');

  function spawn(radius) {
    const routes = field(player, radius);
    let best, distance = -1;
    const start = Math.floor(Math.random() * spawns.length);
    for (let i = 0; i < spawns.length; i++) {
      const p = spawns[(start + i) % spawns.length];
      if (!routes[p.id]) continue;
      const d = Math.hypot(player.x - p.x, player.z - p.z);
      if (d > distance) { best = p; distance = d; }
      if (d > 14 && d < 40 && enemies.every(e => Math.hypot(e.mesh.position.x - p.x,
        e.mesh.position.z - p.z) > radius + e.radius)) return p;
    }
    return best || spawns[start];
  }

  // Проверяем весь отрезок движения с запасом на габариты робота.
  function visible(p, end, radius, landing) {
    const dx = end.x - p.x, dz = end.z - p.z;
    const minX = Math.min(p.x, end.x), maxX = Math.max(p.x, end.x);
    const minZ = Math.min(p.z, end.z), maxZ = Math.max(p.z, end.z);
    for (const c of crateAABBs) {
      if (!c.wall && (p.y >= c.maxY - .1 || c === landing)) continue;
      const left = c.minX - radius, right = c.maxX + radius;
      const back = c.minZ - radius, front = c.maxZ + radius;
      if (maxX <= left || minX >= right || maxZ <= back || minZ >= front) continue;
      const enterX = dx ? ((dx > 0 ? left : right) - p.x) / dx : -Infinity;
      const leaveX = dx ? ((dx > 0 ? right : left) - p.x) / dx : Infinity;
      const enterZ = dz ? ((dz > 0 ? back : front) - p.z) / dz : -Infinity;
      const leaveZ = dz ? ((dz > 0 ? front : back) - p.z) / dz : Infinity;
      if (Math.max(enterX, enterZ) < Math.min(leaveX, leaveZ)) return false;
    }
    return true;
  }

  function steer(e, target, dx, dz, out = []) {
    out[0] = dx; out[1] = dz;
    const p = e.mesh.position;
    const landing = target.y > .5 && crateAABBs.find(c => !c.wall && target.y >= c.maxY - .3 &&
      circleOverlapsCrate(target.x, target.z, CFG.playerRadius, c));
    if (visible(p, target, e.radius, landing)) return out;
    const here = nearest(p, e.radius);
    const routes = field(target, e.radius);
    let step = nextCell(routes, here.id);
    if (!step || step === here) return out;
    // Срезаем цепочку клеток до самого дальнего видимого поворота.
    while (nextCell(routes, step.id) !== step && visible(p, nextCell(routes, step.id), e.radius)) {
      step = nextCell(routes, step.id);
    }
    const length = Math.hypot(step.x - p.x, step.z - p.z) || 1;
    out[0] = (step.x - p.x) / length; out[1] = (step.z - p.z) / length;
    return out;
  }

  function route(from, target, radius) {
    if (visible(from, target, radius)) return [from, target];
    const goal = nearest(target, radius);
    const routes = field(target, radius);
    let node = nearest(from, radius);
    if (!routes[node.id]) return null;
    const points = [from];
    while (node !== goal) {
      let next = nextCell(routes, node.id);
      while (next !== goal && visible(points.at(-1), nextCell(routes, next.id), radius)) next = nextCell(routes, next.id);
      points.push({ x: next.x, y: 0, z: next.z });
      node = next;
    }
    points.push(target);
    return points;
  }
  return { spawn, steer, route };
}
