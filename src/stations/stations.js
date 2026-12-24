'use strict';

const REWARD_STATION_REACH = 3.45;

function stationCombatActive(f) {
  const lesson = f.phase === 'search' && !!f.tutorial;
  return (!lesson && enemies.length > 0) || toSpawn > 0 || waveActive || !!f.trial ||
    ((f.phase === 'defence' || f.phase === 'ready') && wave < factoryWavePlan(f).count);
}

function stationSite(w, d) {
  // Вокруг крупного станка оставляем место для подхода и проходов цеха.
  const clearance = 2.75;
  const halfW = w / 2 + clearance, halfD = d / 2 + clearance;
  for (let r = 0; r <= 24; r++) {
    for (let i = 0; i < 32; i++) {
      const x = Math.round(r * Math.sin(i * Math.PI / 16));
      const z = Math.round(r * Math.cos(i * Math.PI / 16));
      if (Math.abs(x) + halfW >= CFG.arenaHalf || Math.abs(z) + halfD >= CFG.arenaHalf) continue;
      if (crateAABBs.every(c => x + halfW <= c.minX || x - halfW >= c.maxX ||
        z + halfD <= c.minZ || z - halfD >= c.maxZ)) return { x, z };
    }
  }
}

function addRewardStation(floor) {
  if (!progressionEnabled) return;
  const key = floor.plan.shop.key;
  if (!key || key === 'machine' || key === 'break') return;
  const data = catalog.machines[key];
  const size = REWARD_MACHINE_SIZES[key];
  if (!data?.effects.length || !size) return;
  const { w, d, h } = size;
  const site = stationSite(w, d);
  if (!site) return;
  const { x, z } = site;
  const { box, root, collider } = floor.kit;
  const cyan = 0x00e9fa;
  const paint = floor.plan.shop.color;
  for (const side of [-1, 1]) {
    box(cyan, x + side * (w / 2 + .20), .018, z, .065, .032, d + .40, true);
    box(cyan, x, .018, z + side * (d / 2 + .20), w + .40, .032, .065, true);
  }
  const motions = buildRewardMachine(floor.kit, key, data.name, x, z, paint);
  const markerY = h > 6.5 ? 2.7 : h + .42;
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.34), new THREE.MeshBasicMaterial({ color: cyan }));
  lamp.position.set(x, markerY, z + (h > 6.5 ? d / 2 + .30 : 0));
  root.add(lamp);
  collider(x, z, w, d, h, h > 4);
  crateAABBs[crateAABBs.length - 1].rewardApproach = true;
  const bounds = new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2),
    new THREE.Vector3(x + w / 2, h, z + d / 2));
  const spotlight = addStationSpotlight(floor.kit, paint, x, z, !floor.coloredWorkshop);
  floor.station = { key, x, z, data, bounds, markerY, lamp, spotlight, motions, used: false, active: 0 };
}

function stationInSight(s, distance, x, z) {
  if (distance > 10 || Math.abs(player.y) > 2.6) return false;
  const v = distance <= 2.3 ? tmpV3.set(x, 1.65, z).sub(camera.position).normalize()
    : camera.getWorldDirection(camDir);
  raycaster.set(camera.position, v);
  const hit = raycaster.ray.intersectBox(s.bounds, tmpV2);
  if (!hit) return false;
  raycaster.far = Math.max(0, camera.position.distanceTo(hit) - .04);
  return !raycaster.intersectObjects(obstacleMeshes, false).length;
}

function rewardTarget(f) {
  if (!progressionEnabled || !f || rewardDialog.open || dashT > 0 || finisher || throwBack ||
      !['search', 'defence', 'ready'].includes(f.phase)) return;
  const empty = !enemies.length;
  if (empty && !toSpawn && f.loot && !f.loot.used && withinReach(f.loot.position, 3.5)) {
    return { label: 'Обыскать · ' + f.loot.boss.name, loot: f.loot };
  }
  const station = f.station;
  if (!station || station.used) return;
  const { min, max } = station.bounds;
  const x = clamp(player.x, min.x, max.x), z = clamp(player.z, min.z, max.z);
  const distance = Math.hypot(x - player.x, z - player.z);
  if (!stationInSight(station, distance, x, z)) return;
  const unavailable = stationCombatActive(f) ? 'Заверши бой' :
    f.plan.shop.key === 'stamping' && !weaponAvailable(weaponIdx) ? 'Нет оружия' : '';
  return { station, label: unavailable || station.data.label, blocked: !!unavailable || distance > REWARD_STATION_REACH };
}

function useRewardTarget() {
  const target = rewardTarget(factory?.floor);
  if (!target || target.blocked) return false;
  if (target.loot) {
    const { boss } = target.loot;
    offerChoice(boss.items, 'item', boss.name, '', () => { target.loot.used = true; });
  } else {
    startStationOperation(target.station);
  }
  return true;
}

function markBossLoot(enemy) {
  if (!progressionEnabled || !factory || enemy.skill === 'director') return;
  const f = factory.floor;
  const boss = catalog.bosses[f.plan.shop.key];
  if (!boss?.items.length) return;
  const position = enemyRemains.at(-1).position.clone();
  position.y += .55;
  const marker = f.kit.sign(['◆ ' + boss.name], position.x, position.y + 1, position.z,
    2.1, .46, '#00e9fa', '#07121b');
  f.loot = { position, boss, marker, used: false };
}

function beginTrial(effect) {
  const counts = effect.enemy_counts;
  const queue = [];
  for (const [color, type] of [['red','runner'], ['yellow','chaser'], ['purple','tank']]) {
    for (let i = 0; i < counts[color]; i++) queue.push(type);
  }
  factory.floor.trial = { queue, remaining: queue.length, reward: effect.reward_trait };
}

function updateTrial(f) {
  const trial = f.trial;
  while (trial.queue.length && enemies.length < FACTORY_LIMIT) {
    spawnEnemy(trial.queue.pop());
    enemies.at(-1).trial = trial;
  }
  trial.remaining = trial.queue.length + enemies.filter(e => e.trial === trial).length;
  if (trial.remaining || rewardDialog.open) return;
  f.trial = null;
  const trait = catalog.byId.get(trial.reward);
  if (trait && !progress.seen.has(trait.id)) revealReward(trait, 'trait', 'Испытание пройдено');
}

function updateRewardStation(f, dt) {
  if (f.trial && f.phase !== 'closing') updateTrial(f);
  if (f.loot) {
    f.loot.marker.visible = !f.loot.used && !enemies.length && !toSpawn;
    f.loot.marker.quaternion.copy(camera.quaternion);
  }
  const s = f.station;
  if (!s) return;
  s.active = Math.max(0, s.active - dt);
  s.lamp.rotation.y += dt * (2 + 22 * s.active);
  s.lamp.position.y = s.markerY + .12 * Math.sin(elapsed * 3) + .65 * s.active;
  s.lamp.scale.setScalar(1 + .6 * s.active);
  s.lamp.visible = !s.used;
}
