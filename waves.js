'use strict';

/* --------------------------- волны --------------------------- */

function startWave(n) {
  clearEnemyRemains();
  wave = n;
  waveActive = true;
  toSpawn = Math.min(6 + n * 3, 34);
  spawnT = 0.5;
  if (factory && n === 10) {
    spawnBoss(1 + factory.index * .2);
    equipForeman(factory.floor);
    showBanner(factory.floor.number === 1 ? 'ДИРЕКТОР' : 'БОСС ЦЕХА');
  } else if (n % 10 === 0) {
    showBanner('⚠ БОСС ⚠');
    spawnBoss(n / 10);
  } else {
    showBanner('ВОЛНА ' + n + (factory ? ' / 10' : ''));
    Snd.waveStart();
  }
}

function updateWave(dt) {
  if (waveActive) {
    if (toSpawn > 0) {
      if (factory && enemies.length > FACTORY_LIMIT - 3) return;
      spawnT -= dt;
      if (spawnT <= 0) {
        if (spawnEnemy() === 'runner') { spawnEnemy('runner'); spawnEnemy('runner'); } // красные втрое
        toSpawn--;
        spawnT = Math.max(0.35, 1.35 - wave * 0.08);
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
    if (factory && wave >= 10) return;
    waveBreakT -= dt;
    if (waveBreakT <= 0) startWave(wave + 1);
  }
}

