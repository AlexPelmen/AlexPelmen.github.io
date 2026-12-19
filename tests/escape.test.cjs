'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function game() {
  const ctx = vm.createContext({});
  const run = script => vm.runInContext(script, ctx);
  run(`
    const elements = new Map();
    const document = {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, { textContent: '', style: { setProperty() {} } });
        return elements.get(id);
      },
      body: { classList: { toggle() {} } },
    };
    const floor = {
      number: 1, phase: 'search', time: 0, turn: 0,
      plan: { shop: { name: 'Цех' } },
      exit: { x: 0, z: -30, wheel: { rotation: {} }, open: 0,
        setOpen(amount) { this.open = Math.min(1, amount); } },
    };
    const player = { x: 0, y: 0, z: -30 };
    const camera = { position: { set() {} }, rotation: { set() {} } };
    const CFG = { eyeHeight: 1.7 };
    const keys = { KeyE: false }, rewardDialog = { open: false };
    const Snd = { tone() {}, waveClear() {} };
    let state = 'playing', dashT = 0, throwBack = null, timeSinceDamage = 1, elapsed = 0, yaw = 0;
    let wave = 0, waveActive = false, toSpawn = 0, wavesUpdated = 0;
    let combatCleared = false, hazardsCleared = false, won = false;
    let reward = { label: 'Станок' };
    function updateRewardStation() {}
    function startWave(n) { wave = n; waveActive = true; toSpawn = 9; }
    function updateWave() { wavesUpdated++; }
    function factoryWavePlan(f) { return { count: f.number === 1 ? 10 : 3 }; }
    function clearHazards() { hazardsCleared = true; }
    function gameOver(victory) { won = victory; }
    function latheInReach() { return false; }
    function rewardTarget() { return reward; }
    function updateTutorial() {}
    function updateTutorialHint() {}
    function enabled() { return false; }
    function fmtTime(seconds) { return String(seconds); }
  `);
  for (const file of ['escape.js', 'finisher.js', 'mission.js']) {
    run(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'));
  }
  run('factory = { floor, index: 9 }; clearCombat = () => { combatCleared = true; };');
  return run;
}

test('Последняя дверь открывается во время первой волны', () => {
  const run = game();
  assert.equal(run('updateMission(floor); missionUI.use.textContent'), 'Удерживай E   ·   0%');
  assert.equal(run('finishTarget()'), null);
  run('keys.KeyE = true; interact(); updateEscape(1)');
  assert.equal(run('floor.phase'), 'defence');
  assert.equal(run('floor.turn'), 1);
  assert.equal(run('wave'), 1);
  assert.equal(run('wavesUpdated'), 1);
  assert.equal(run('missionUI.use.textContent'), 'Удерживай E   ·   10%');

  run('keys.KeyE = false; updateEscape(1)');
  assert.equal(run('floor.turn'), 0);
  run('keys.KeyE = true; updateEscape(1); timeSinceDamage = 0; updateEscape(1)');
  assert.equal(run('floor.turn'), 0);
  run('timeSinceDamage = 1; updateEscape(1); player.z = -20; updateEscape(1)');
  assert.equal(run('floor.turn'), 0);

  run('player.z = -30; floor.trial = { remaining: 3 }; updateEscape(10)');
  assert.equal(run('floor.phase'), 'unseal');
  assert.equal(run('waveActive'), false);
  assert.equal(run('toSpawn'), 0);
  assert.equal(run('floor.trial'), null);
  assert.equal(run('combatCleared && hazardsCleared'), true);
  assert.equal(run('updateEscape(2.2); won'), true);
});

test('Обычный лифт ждёт окончания своего таймера', () => {
  const run = game();
  run("floor.number = 2; floor.phase = 'defence'; reward = null; keys.KeyE = true; updateEscape(1)");
  assert.equal(run('floor.phase'), 'defence');
  assert.equal(run('floor.turn'), 0);
  assert.equal(run('floor.exit.open'), 0);
  assert.equal(run('floor.time'), 1);
  assert.equal(run('missionUI.objective.textContent'), 'До прибытия');
});
