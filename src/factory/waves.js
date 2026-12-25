'use strict';

/* --------------------------- волны --------------------------- */

const FACTORY_WAVE_PLANS = {
  10: { count: 1, type: 'runner' },
  9: { count: 1, type: 'chaser' },
  8: { count: 1, arenaWave: 4 },
  1: { count: 10 },
};
const DEFAULT_FACTORY_WAVE_PLAN = { count: 3 };
const REST_WAVE_PLAN = { count: 1, rest: true };
const MIXED_ENEMIES = ['runner', 'chaser', 'tank'];
const ENEMY_PREP_STEPS = MIXED_ENEMIES.length + 1; // три типа + босс (=4)
const REMAINS_PREP_SLOTS = [
  { type: 'runner', isBoss: false },
  { type: 'chaser', isBoss: false },
  { type: 'tank', isBoss: false },
  { type: 'tank', isBoss: true },
];
const REMAINS_PREP_STEPS = REMAINS_PREP_SLOTS.length * 2; // два варианта рига (=8)

// Синтетический враг для прогрева; радиус/baseScale должны совпадать с реальными,
// иначе запечённая геометрия будет неверного масштаба.
function remainsWarmupEnemy(step, floor, inFactory) {
  const { type, isBoss } = REMAINS_PREP_SLOTS[step >> 1];
  return {
    type,
    isBoss,
    color: isBoss ? bossColor(inFactory) : enemyColor(type, floor),
    rig: { variant: step % 2 },
    radius: isBoss ? BOSS.radius : ENEMY_TYPES[type].radius,
    baseScale: isBoss ? 1.9 : 1,
  };
}

function factoryWavePlan(floor) {
  if (floor.restSeats) return REST_WAVE_PLAN;
  return FACTORY_WAVE_PLANS[floor.number] ?? DEFAULT_FACTORY_WAVE_PLAN;
}

function prepareFactoryEnemies(floor) {
  if (!floor.roomPrepared) {
    if (floor.memeLoad && !prepareWorkshopPosters(floor)) return false;
    prepareWorkshopScene(floor);
    floor.roomPrepared = true;
    return false;
  }
  if (prepareBattleAssets()) return false;
  prepareRemainsAssets(enemyColor(MIXED_ENEMIES[0], floor));
  const total = ENEMY_PREP_STEPS + REMAINS_PREP_STEPS;
  const index = floor.enemyPrepIndex ?? 0;
  if (index >= total) return finishWorkshopWarmup(floor);
  if (index < ENEMY_PREP_STEPS) {
    if (index === MIXED_ENEMIES.length) prepareEnemyAssets('tank', floor, bossColor(true));
    else prepareEnemyAssets(MIXED_ENEMIES[index], floor);
  } else {
    prepareRemainsModel(remainsWarmupEnemy(index - ENEMY_PREP_STEPS, floor, true));
  }
  floor.enemyPrepIndex = index + 1;
  return floor.enemyPrepIndex >= total && finishWorkshopWarmup(floor);
}

function prepareArenaEnemies() {
  prepareBattleAssets();
  prepareRemainsAssets(enemyColor(MIXED_ENEMIES[0]));
  for (const type of MIXED_ENEMIES) prepareEnemyAssets(type);
  prepareEnemyAssets('tank', null, bossColor(false));
  for (let step = 0; step < REMAINS_PREP_STEPS; step++) prepareRemainsModel(remainsWarmupEnemy(step, undefined, false));
  renderer.getContext().finish();
}

function waveSpawnCount(waveNumber) {
  return Math.min(6 + waveNumber * 3, 34);
}

function startWave(n) {
  const plan = factory && factoryWavePlan(factory.floor);
  clearEnemyRemains();
  wave = n;
  waveActive = true;
  if (plan?.rest) {
    toSpawn = 0;
    spawnRestRobots(factory.floor);
    return;
  }
  toSpawn = Math.max(1, Math.round(stat('enemy_count', waveSpawnCount(plan?.arenaWave ?? n))));
  if (factory) factory.floor.waveSize = toSpawn;
  spawnT = 0.5;
  if (plan && plan.count > 1 && n === plan.count) {
    spawnBoss(1 + factory.index * .2);
    equipForeman(factory.floor);
    showBanner(factory.floor.number === 1 ? 'ДИРЕКТОР' : 'БОСС ЦЕХА');
  } else if (!plan && n % 10 === 0) {
    showBanner('⚠ БОСС ⚠');
    spawnBoss(n / 10);
  } else {
    showBanner('ВОЛНА ' + n + (plan ? ' / ' + plan.count : ''));
    Snd.waveStart();
  }
}

function updateWave(dt) {
  const plan = factory && factoryWavePlan(factory.floor);
  if (waveActive) {
    if (toSpawn > 0) {
      if (factory && enemies.length > FACTORY_LIMIT - 3) return;
      spawnT -= dt;
      if (spawnT <= 0) {
        const arenaWave = plan?.arenaWave;
        let type = plan?.type;
        if (arenaWave !== undefined) {
          const index = factory.floor.waveSize - toSpawn;
          type = MIXED_ENEMIES[index] ?? pickType(arenaWave);
        }
        if (spawnEnemy(type, arenaWave) === 'runner') {
          spawnEnemy('runner', arenaWave);
          spawnEnemy('runner', arenaWave);
        }
        toSpawn--;
        spawnT = Math.max(0.35, 1.35 - (arenaWave ?? wave) * 0.08);
      }
    } else if (enemies.length === 0) {
      // волна зачищена
      waveActive = false;
      const bonus = wave * 250;
      score += bonus;
      showBanner('ВОЛНА ' + wave + ' ЗАЧИЩЕНА');
      spawnPopup('+' + bonus, window.innerWidth / 2, window.innerHeight * 0.4, '#39ff88');
      Snd.waveClear();
      waveBreakT = 2.2;
    }
  } else {
    if (plan && wave >= plan.count) return;
    waveBreakT -= dt;
    if (waveBreakT <= 0) startWave(wave + 1);
  }
}

