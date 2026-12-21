'use strict';

// План цеха в метрах. Прямоугольники задают центры и габариты производственных островов.
const SHOPS = [
  ['Покраска', 'Колорист', 'paint', 0xff478f, [[0,0,14,12]]],
  ['Сборка', 'Комплектовщик', 'assemble', 0x24efcf, [[-13,4,5,9],[0,-9,5,9],[13,4,5,9]]],
  ['Металлургия', 'Доменщик', 'fire', 0xff6422, [[0,0,9,9],[-17,10,5,5],[17,-10,5,5]]],
  ['Шлифовка', 'Абразив', 'disc', 0x93d8ff, [[-9,-13,9,4],[9,0,9,4],[-9,13,9,4]]],
  ['Сварка', 'Электрод', 'arc', 0x3e97ff, [[-14,-12,6,4],[14,-12,6,4],[-14,12,6,4],[14,12,6,4]]],
  ['Литейный цех', 'Литейщик', 'melt', 0xffaa29, [[-16,-6,5,5],[-10,7,5,5],[0,13,5,5],[10,7,5,5],[16,-6,5,5]]],
  ['Прессовка', 'Тяжеловес', 'slam', 0xff3349, [[-17,-13,6,4],[17,-13,6,4],[-17,0,6,4],[17,0,6,4],[-17,13,6,4],[17,13,6,4]]],
  ['Токарный цех', 'Шпиндель', 'rush', 0x52e897, [[-14,10,4,7],[-13,-11,4,7],[11,-8,4,7],[10,13,4,7],[20,1,5,4]]],
  ['Упаковка', 'Фасовщик', 'block', 0xffb459, [[-17,-7,4,7],[0,0,6,4],[18,7,4,7],[6,-14,7,4],[-6,14,7,4]]],
  ['Склад', 'Кладовщик', 'salvo', 0xedcc48, [[-18,6,4,10],[-6,-7,4,10],[6,7,4,10],[18,-6,4,10]]],
  ['Энергетика', 'Киловольт', 'ring', 0x00eeff, [[0,0,9,9],[-17,-15,4,4],[17,-15,4,4],[-17,15,4,4],[17,15,4,4]]],
  ['Охлаждение', 'Абсолютный ноль', 'ice', 0x98faff, [[0,13,5,6],[0,-13,5,6],[-15,0,6,6],[15,0,6,6]]],
  ['Утилизация', 'Утилизатор', 'pull', 0xc3ff47, [[0,0,6,6],[-14,-3,4,8],[0,-13,8,4],[14,2,4,8],[-3,13,8,4]]],
  ['Электроника', 'Сбой', 'jam', 0x9b69ff, [[-13,5,4,9],[13,5,4,9],[0,-10,9,4]]],
  ['Испытательный полигон', 'Калибратор', 'beam', 0xff4141, [[-13,8,9,3],[13,-8,9,3],[6,9,3,7],[-6,-9,3,7]]],
  ['Химический цех', 'Реагент', 'acid', 0x68ff65, [[-16,-12,5,5],[-16,11,5,5],[0,0,6,6],[16,-12,5,5],[16,11,5,5]]],
  ['Ремонтный цех', 'Механик', 'heal', 0xff873d, [[-13,2,6,8],[13,2,6,8],[0,-13,6,6]]],
  ['Логистика', 'Диспетчер', 'lane', 0x38afff, [[0,10,4,8],[-12,-7,7,4],[12,-7,7,4],[-19,10,6,4],[19,10,6,4]]],
  ['Контроль качества', 'Инспектор', 'scan', 0xda73ff, [[0,-13,7,4],[0,13,7,4],[-14,0,4,6],[14,0,4,6]]],
  ['Цех отдыха', 'Зайка', 'bounce', 0xff76c6, [[0,0,8,7],[-15,-10,6,5],[15,-10,6,5],[-15,10,6,5],[15,10,6,5]]],
].map(([name, boss, skill, color, layout]) => ({ name, boss, skill, color, layout }));

function factoryRoute() {
  const latheShop = SHOPS.find(shop => shop.skill === 'rush');
  const restShop = SHOPS[SHOPS.length - 1];
  const pool = SHOPS.filter(shop => shop !== latheShop && shop !== restShop && shop.key);
  const route = [];
  const rest = 3 + Math.floor(Math.random() * 4);
  for (let i = 0; i < 10; i++) {
    const shop = i === 0 ? latheShop : i === rest ? restShop
      : pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const flip = () => Math.random() < 0.5 ? 1 : -1;
    route.push({ shop, mirrorX: flip(), mirrorZ: flip(), offset: Math.random() * 3 - 1.5 });
  }
  return route;
}

// Маршруты по общей сетке с запасом на радиус робота. Поле пересчитывается
// только при переходе цели в другую клетку, все преследователи используют его вместе.
function factoryNavigation() {
  const cells = [];
  const maps = new Map();
  const neighbours = new Map();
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
    const cacheKey = radius * 10000 + id;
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

  function field(target, radius) {
    const goal = nearest(target, radius);
    const key = radius * 10000 + goal.id;
    if (maps.has(key)) return maps.get(key);
    const next = new Array(cells.length);
    const queue = [goal];
    next[goal.id] = goal;
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      for (const step of steps) {
        if (Math.abs(step) !== 1 && Math.abs(step) !== stride) {
          const vertical = Math.sign(step) * stride;
          if (!(cells[current.id + vertical]?.clearance >= radius &&
                cells[current.id + step - vertical]?.clearance >= radius)) continue;
        }
        const id = current.id + step;
        if (!next[id] && cells[id]?.clearance >= radius) {
          queue.push(cells[id]);
          next[id] = current;
        }
      }
    }
    if (maps.size >= 24) maps.delete(maps.keys().next().value);
    maps.set(key, next);
    return next;
  }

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

  function steer(e, target, dx, dz) {
    const p = e.mesh.position;
    const landing = target.y > .5 && crateAABBs.find(c => !c.wall && target.y >= c.maxY - .3 &&
      circleOverlapsCrate(target.x, target.z, CFG.playerRadius, c));
    if (visible(p, target, e.radius, landing)) return [dx, dz];
    const here = nearest(p, e.radius);
    const routes = field(target, e.radius);
    let step = routes[here.id];
    if (!step || step === here) return [dx, dz];
    // Срезаем цепочку клеток до самого дальнего видимого поворота.
    while (routes[step.id] !== step && visible(p, routes[step.id], e.radius)) {
      step = routes[step.id];
    }
    const length = Math.hypot(step.x - p.x, step.z - p.z) || 1;
    return [(step.x - p.x) / length, (step.z - p.z) / length];
  }

  function route(from, target, radius) {
    if (visible(from, target, radius)) return [from, target];
    const goal = nearest(target, radius);
    const routes = field(target, radius);
    let node = nearest(from, radius);
    if (!routes[node.id]) return null;
    const points = [from];
    while (node !== goal) {
      let next = routes[node.id];
      while (next !== goal && visible(points.at(-1), routes[next.id], radius)) next = routes[next.id];
      points.push({ x: next.x, y: 0, z: next.z });
      node = next;
    }
    points.push(target);
    return points;
  }
  return { spawn, steer, route };
}
