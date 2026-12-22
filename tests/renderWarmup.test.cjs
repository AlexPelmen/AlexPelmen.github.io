'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../three-r128.min.js');

function load(context, name) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'), context);
}

test('Прогрев роботов использует экранный буфер и резервирует обычные и светящиеся пакеты', () => {
  const context = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, context);
  run(`
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), enemies = [];
    const FACTORY_LIMIT = 103, previous = {}, renders = [];
    let target = previous;
    const renderer = {
      capabilities: { isWebGL2: true }, getRenderTarget: () => target,
      setRenderTarget(value) { target = value; },
      render(preview) { renders.push({ target, meshes: preview.children.filter(o => o.isInstancedMesh) }); },
    };
    const geometry = new THREE.BoxGeometry(), map = new THREE.Texture();
    function enemyColor() { return 0xff2255; }
    function buildCreature() {
      const group = new THREE.Group();
      const mat = new THREE.MeshPhongMaterial({ map });
      const matDark = new THREE.MeshPhongMaterial();
      const matEye = new THREE.MeshPhongMaterial({ map, emissiveMap: map });
      const arm = new THREE.Mesh(geometry, matDark);
      arm.scale.x = -1;
      group.add(new THREE.Mesh(geometry, mat), arm);
      return { group, mat, matDark, matEye };
    }
  `);
  load(context, 'enemyBatches');
  run("initEnemyBatches(); prepareEnemyAssets('runner'); prepareEnemyAssets('runner');");
  assert.equal(run('renders.length'), 1);
  assert.equal(run('renders[0].target'), null);
  assert.equal(run('target === previous'), true);
  assert.equal(run('renders[0].meshes.length'), 4);
  assert.equal(run('renders[0].meshes.every(m => m.instanceMatrix.count >= 206 && m.count === 0 && !m.visible && m.parent === scene)'), true);
  assert.equal(run('renders[0].meshes.filter(m => m.material.emissive.getHex() === 0xffffff).length'), 2);
});

test('Подготовка цеха включает комнату, боевые эффекты, три типа роботов, босса и останки', () => {
  const context = vm.createContext({});
  const run = script => vm.runInContext(script, context);
  run(`
    const floor = { number: 9 }, warmed = [];
    let battlePrepared = false;
    const ENEMY_TYPES = { runner: { radius: 0.65 }, chaser: { radius: 0.85 }, tank: { radius: 1.5 } };
    const BOSS = { radius: 2.6 };
    function prepareWorkshopScene() { warmed.push('room'); }
    function prepareBattleAssets() {
      if (battlePrepared) return false;
      battlePrepared = true; warmed.push('battle'); return true;
    }
    function prepareEnemyAssets(type, floor, color) { warmed.push(color ?? type); }
    function enemyColor() { return 0xff2255; }
    function bossColor() { return 0xddddee; }
    function prepareRemainsAssets() {}
    function prepareRemainsModel(enemy) {
      warmed.push((enemy.isBoss ? 'boss' : enemy.type) + '/v' + enemy.rig.variant);
    }
    function finishWorkshopWarmup() { return true; }
  `);
  load(context, 'waves');
  assert.deepEqual(Array.from(run('Array.from({ length: 14 }, () => prepareFactoryEnemies(floor))')), [...Array(13).fill(false), true]);
  assert.deepEqual(Array.from(run('warmed')), [
    'room', 'battle', 'runner', 'chaser', 'tank', 0xddddee,
    'runner/v0', 'runner/v1', 'chaser/v0', 'chaser/v1',
    'tank/v0', 'tank/v1', 'boss/v0', 'boss/v1',
  ]);
  assert.equal(run('prepareFactoryEnemies(floor)'), true);
  const boss = JSON.parse(run('JSON.stringify(remainsWarmupEnemy(6, floor, true))'));
  assert.equal(boss.isBoss, true);
  assert.equal(boss.type, 'tank');
  assert.equal(boss.radius, 2.6);
  assert.equal(boss.baseScale, 1.9);
  assert.equal(run('remainsWarmupEnemy(0, floor, true).type'), 'runner');
  assert.equal(run('remainsWarmupEnemy(1, floor, true).rig.variant'), 1);
});

test('Прогрев арены включает оба варианта останков всех типов', () => {
  const context = vm.createContext({});
  const run = script => vm.runInContext(script, context);
  run(`
    const warmed = [];
    const ENEMY_TYPES = { runner: { radius: 0.65 }, chaser: { radius: 0.85 }, tank: { radius: 1.5 } };
    const BOSS = { radius: 2.6 };
    function prepareBattleAssets() { warmed.push('battle'); return false; }
    function prepareRemainsAssets() {}
    function prepareEnemyAssets(type, floor, color) { warmed.push(color ?? type); }
    function enemyColor() { return 0xff2255; }
    function bossColor() { return 0x2255ff; }
    function prepareRemainsModel(enemy) {
      warmed.push((enemy.isBoss ? 'boss' : enemy.type) + '/v' + enemy.rig.variant);
    }
    const renderer = { getContext: () => ({ finish() { warmed.push('finish'); } }) };
  `);
  load(context, 'waves');
  run('prepareArenaEnemies()');
  assert.deepEqual(Array.from(run('warmed')), [
    'battle', 'runner', 'chaser', 'tank', 0x2255ff,
    'runner/v0', 'runner/v1', 'chaser/v0', 'chaser/v1',
    'tank/v0', 'tank/v1', 'boss/v0', 'boss/v1', 'finish',
  ]);
});

test('Прогрев GPU проверяется без блокировки игрового кадра', () => {
  const context = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, context);
  run(`
    const floor = {}, fence = {};
    let status = 1, deleted = 0;
    const gl = { SYNC_GPU_COMMANDS_COMPLETE: 0, TIMEOUT_EXPIRED: 1, WAIT_FAILED: 2,
      fenceSync: () => fence, flush() {}, clientWaitSync: () => status,
      deleteSync() { deleted++; }, finish() { throw Error('blocking wait'); } };
    const renderer = { capabilities: { isWebGL2: true }, getContext: () => gl };
  `);
  load(context, 'enemyBatches');
  assert.equal(run('finishWorkshopWarmup(floor)'), false);
  assert.equal(run('finishWorkshopWarmup(floor)'), false);
  assert.equal(run('status = 3; finishWorkshopWarmup(floor)'), true);
  assert.equal(run('finishWorkshopWarmup(floor)'), true);
  assert.equal(run('deleted'), 1);
  assert.equal(run('floor.warmupFence'), null);
});

test('Дверь лифта открывается после завершения подготовки', () => {
  const context = vm.createContext({});
  const run = script => vm.runInContext(script, context);
  run(`
    const rewardDialog = { open: false }, camera = { position: { y: 1.7 } };
    const Snd = { liftArrival() {} };
    const floor = { phase: 'ride', time: 1.5, saved: true, entry: {
      open: 0, setOpen(value) { this.open = Math.min(1, value); }
    } };
  `);
  load(context, 'escape');
  run('tickTransit(floor, .5, false)');
  assert.equal(run('floor.time'), 1.65);
  assert.equal(run('floor.entry.open'), 0);
  run('tickTransit(floor, .6, true)');
  assert.equal(run('floor.phase'), 'arrival');
  assert.equal(run('floor.entry.open'), 1);
});
