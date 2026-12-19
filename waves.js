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

function factoryWavePlan(floor) {
  if (floor.restSeats) return REST_WAVE_PLAN;
  return FACTORY_WAVE_PLANS[floor.number] ?? DEFAULT_FACTORY_WAVE_PLAN;
}

function prepareFactoryEnemies(floor) {
  const plan = factoryWavePlan(floor);
  const index = floor.enemyPrepIndex ?? 0;
  const type = plan.type ? (index === 0 ? plan.type : undefined) : MIXED_ENEMIES[index];
  if (!type) return;
  prepareEnemyAssets(type, floor);
  floor.enemyPrepIndex = index + 1;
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

