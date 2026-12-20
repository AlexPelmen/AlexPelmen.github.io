'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function game() {
  const context = vm.createContext({});
  const run = script => vm.runInContext(script, context);
  const load = name => run(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'));
  load('config');
  run(`
    let mode = 'escape', state = 'playing', weaponIdx = 0, mag = 0;
    let reloading = false, reloadT = 0, reloadDuration = 0, message;
    let score = 0, kills = 0, elapsed = 0;
    const mags = WEAPONS.map(w => w.mag);
    const startingReserves = WEAPONS.map(w => Math.min(w.startingReserve ?? Infinity, reserveCapacity(w)));
    const reserves = startingReserves.slice(), progress = { pistol: true }, runResources = {};
    const window = { addEventListener() {}, innerWidth: 100, innerHeight: 100 };
    const document = { getElementById() { return { addEventListener() {} }; } };
    const reloadWrapEl = { classList: { add() {}, remove() {} } };
    const Snd = { tone() {} }, rewardDialog = { open: false }, camera = { position: { y: 1.7 } };
    function enabled(key) { return key === 'reset_ammo_on_room'; }
    function chance() { return false; }
    function stat(key, base = 1) { return base; }
    function tutorialNeedsReload() { return false; }
    function tutorialReloaded() {}
    function spawnPopup(text) { message = text; }
    function snapshotRewards() { return {}; }
  `);
  for (const name of ['armory', 'shotEffects', 'combat', 'pickups', 'escape']) load(name);
  return run;
}

test('Пистолет расходует магазин и всегда перезаряжается из бесконечного запаса', () => {
  const run = game();
  run('resetAmmo()');
  assert.equal(run('reserves[PISTOL_SLOT]'), Infinity);
  for (let i = 0; i < 10; i++) {
    run('for (let n = 0; n < 12; n++) prepareShot(WEAPONS[weaponIdx], 16)');
    assert.equal(run('mag'), 0);
    run('startReload(); completeReload()');
    assert.equal(run('mag'), 12);
    assert.equal(run('reserves[PISTOL_SLOT]'), Infinity);
  }
  run("grantFinisherReward({ type: 'tank' })");
  assert.equal(run('reserves[PISTOL_SLOT]'), Infinity);
  assert.equal(run('message'), 'Запас полон');
  run("mode = 'arena'; resetAmmo(); mag = 0; startReload(); completeReload()");
  assert.equal(run('reserves[0]'), 120);
});

test('Переход между цехами сохраняет бесконечный запас пистолета', () => {
  const run = game();
  run("mode = 'arena'; resetAmmo(); mode = 'escape'; factory = {}; tickTransit({ phase: 'ride', time: 0, entry: { open: 0 } }, .1)");
  assert.deepEqual(Array.from(run('reserves')), [0, 0, 0, Infinity]);
  assert.equal(run('factory.checkpoint.reserves[PISTOL_SLOT]'), Infinity);
});
