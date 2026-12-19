'use strict';

function stationSite() {
  // У центрального острова ищем ближайшую свободную площадку с проходом.
  for (let r = 0; r <= 24; r++) {
    for (let i = 0; i < 16; i++) {
      const x = Math.round(r * Math.sin(i * Math.PI / 8));
      const z = Math.round(r * Math.cos(i * Math.PI / 8));
      if (!standingOnCrate(x, z, 2.45)) return { x, z };
    }
  }
}

function addRewardStation(floor) {
  if (!progressionEnabled) return;
  const key = floor.plan.shop.key;
  if (!key || key === 'machine' || key === 'break') return;
  const data = catalog.machines[key];
  const site = stationSite();
  if (!data?.effects.length || !site) return;
  const { x, z } = site;
  const { box, tube, sign, root, collider } = floor.kit;
  const cyan = 0x00e9fa;
  const paint = floor.plan.shop.color;
  tube(0x1e2b40, x, .09, z, 2.15, .18, 2.15);
  tube(cyan, x, .19, z, 1.94, .05, 1.94, true);
  box(0x283045, x, .73, z, 1.32, 1.07, 1.05);
  box(0x0d1523, x, 1.3, z, 1.64, .18, 1.28);
  box(0x101a2d, x, 1.74, z, 1.54, .82, .64);
  for (const side of [-1, 1]) {
    box(paint, x + side * .74, 1.67, z, .12, 1, .77, true);
    for (let i = 0; i < 4; i++) box(0x0d1523, x, .54 + i * .12, z + side * .53, 1, .055, .05);
    sign([data.name], x, 1.78, z + side * .33, 1.32, .52, '#00e9fa', '#07121b', side < 0 ? Math.PI : 0);
    for (let i = -2; i <= 2; i++) box(i === 2 ? paint : cyan, x + i * .24, 1.4, z + side * .48, .17, .04, .16, true);
  }
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.28), new THREE.MeshBasicMaterial({ color: cyan }));
  lamp.position.set(x, 2.63, z);
  root.add(lamp);
  collider(x, z, 1.6, 1.24, 2.2, false);
  floor.station = { x, z, data, lamp, used: false, active: 0 };
}

function stationInSight(s, distance) {
  if (distance > 10 || Math.abs(player.y) > 2.6) return false;
  const v = tmpV3.set(s.x, 1.65, s.z).sub(camera.position);
  if (distance > 3 && camera.getWorldDirection(camDir).dot(v.clone().normalize()) < .97) return false;
  raycaster.set(camera.position, v.normalize());
  raycaster.far = Math.max(0, distance - 1.08);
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
  const distance = Math.hypot(station.x - player.x, station.z - player.z);
  if (!stationInSight(station, distance)) return;
  const unavailable = !empty ? 'Заверши бой' :
    f.plan.shop.key === 'stamping' && !weaponAvailable(weaponIdx) ? 'Нет оружия' : '';
  return { station, label: unavailable || station.data.label, blocked: !!unavailable || distance > 3 };
}

function useRewardTarget() {
  const target = rewardTarget(factory?.floor);
  if (!target || target.blocked) return false;
  if (target.loot) {
    const { boss } = target.loot;
    offerChoice(boss.items, 'item', boss.name, '', () => { target.loot.used = true; });
  } else {
    const station = target.station;
    const consume = () => { station.used = true; };
    station.active = .6;
    Snd.tone('triangle', 370, 950, .26, .12);
    const data = station.data;
    if (data.custom_click_reaction) specialMachine(station, consume);
    else offerChoice(data.effects, 'effect', data.name, data.desc, consume);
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
  s.lamp.position.y = 2.63 + .12 * Math.sin(elapsed * 3) + .65 * s.active;
  s.lamp.scale.setScalar(1 + .6 * s.active);
  s.lamp.visible = !s.used;
}
