'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readSource } = require('../tools/sourceFiles.cjs');
const vm = require('node:vm');
const THREE = require('../vendor/three-r128.min.js');

function load(context, name) {
  vm.runInContext(readSource(name + '.js'), context);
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
  load(context, 'gpuResources');
  load(context, 'enemyBatches');
  run("initEnemyBatches(); prepareEnemyAssets('runner'); prepareEnemyAssets('runner');");
  assert.equal(run('renders.length'), 1);
  assert.equal(run('renders[0].target'), null);
  assert.equal(run('target === previous'), true);
  assert.equal(run('renders[0].meshes.length'), 4);
  assert.equal(run('renders[0].meshes.every(m => m.instanceMatrix.count >= 206 && m.count === 0 && !m.visible && m.parent === scene)'), true);
  assert.equal(run('renders[0].meshes.filter(m => m.material.emissive.getHex() === 0xffffff).length'), 2);
  run("scene.add(new THREE.SpotLight()); prepareEnemyAssets('runner'); prepareEnemyAssets('runner');");
  assert.equal(run('renders.length'), 2);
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
  load(context, 'gpuResources');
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

test('camera headlamp stays in the scene when the held gun is hidden or swapped', () => {
  const mockTHREE = { ...THREE, ShaderChunk: { ...THREE.ShaderChunk },
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; this.domElement = { style: {} }; }
      setDrawingBufferSize() {}
    }
  };
  const context = vm.createContext({ THREE: mockTHREE, window: { innerWidth: 1280, innerHeight: 720 } });
  const run = script => vm.runInContext(script, context);
  run(`
    const container = { appendChild() {} };
    const WEAPONS = [0xff1122, 0x11ff22, 0x2211ff, 0xffaa11].map(color => ({ color }));
    let weaponIdx = 0, state = 'playing', muzzleFlashT = 0;
    function weaponAvailable() { return true; }
    function makeGunModel() { return new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); }
    function paintedSurface() { return new THREE.Texture(); }
    function visibleSpots() {
      const lights = [];
      scene.traverseVisible(o => { if (o.isSpotLight) lights.push(o); });
      return lights;
    }
  `);
  load(context, 'scene');
  load(context, 'guns');
  run('updateGunDisplay = () => {}; initThree(); buildGun(); const lamp = visibleSpots()[0]');
  assert.equal(run('visibleSpots().length'), 1);
  assert.equal(run('lamp.parent === camera && lamp.target.parent === camera && !lamp.castShadow'), true);
  assert.equal(run('guns.every(g => !g.children.some(o => o.isSpotLight))'), true);
  assert.equal(run('lamp.intensity'), 1.1);
  run('toggleHeadlamp()');
  assert.equal(run('lamp.intensity'), 0);
  assert.equal(run('visibleSpots().length === 1 && visibleSpots()[0] === lamp'), true);
  run('toggleHeadlamp()');
  assert.equal(run('lamp.intensity'), 1.1);

  run('guns[weaponIdx].visible = false');
  assert.equal(run('visibleSpots().length === 1 && visibleSpots()[0] === lamp'), true);
  run("state = 'machining'; applyGunVisual(); state = 'playing'; weaponIdx = 1; applyGunVisual()");
  assert.equal(run('visibleSpots().length === 1 && visibleSpots()[0] === lamp && lamp.intensity > 0'), true);
});

test('full factory warmup precedes reveal and pointer lock cannot start twice', () => {
  const context = vm.createContext({});
  const run = script => vm.runInContext(script, context);
  run(`
    const queue = [], listeners = {}, starts = [];
    let state = 'menu', hp = 100, factory = null, workshopPrebuilt = false, progressionEnabled = true;
    const element = () => ({ hidden: false, addEventListener() {}, style: {} });
    const overlay = { hidden: true };
    const screen = () => ({ classList: { add() {}, remove() {} } });
    const loadingScreen = { classList: { add() { overlay.hidden = true; }, remove() { overlay.hidden = false; } } };
    const loadingBarEl = element(), loadingStepEl = element(), startBtn = element(), restartBtn = element();
    const startScreen = screen(), gameoverScreen = screen(), pauseScreen = element(), progressionCheckbox = { checked: true };
    const window = { addEventListener() {} };
    const document = { addEventListener(name, fn) { listeners[name] = fn; }, getElementById: element };
    const container = { requestPointerLock() { document.pointerLockElement = this; listeners.pointerlockchange(); } };
    const Snd = { init() {}, build() {} }, renderer = { compile() {} }, scene = {}, camera = {};
    let preps = 0, builds = 0;
    const ENEMY_PREP_STEPS = 4, REMAINS_PREP_STEPS = 8;
    function prepareFactoryEnemies() { return ++preps === 3; }
    function factoryRoute() { return []; }
    function unloadWorkshop() {}
    function loadWorkshop() { builds++; factory.floor = {}; }
    function setTimeout() {}
    function returnToMenu() {}
    function loadRewardSettings() {}
    function initThree() {}
    function initEnemyBatches() {}
    function initLocations() {}
    function buildGun() {}
    function buildPhone() {}
    function initParticles() {}
    function requestAnimationFrame(fn) { if (fn.name !== 'frame') queue.push(fn); }
  `);
  load(context, 'game');
  run("startGame = retry => { starts.push({ retry, preps, hidden: overlay.hidden }); state = 'playing'; }; launch('escape')");
  assert.equal(run("state"), 'loading');
  assert.equal(run('starts.length'), 0);
  assert.equal(run('overlay.hidden'), false);
  run('while (queue.length) queue.shift()()');
  assert.equal(run('builds'), 1);
  assert.equal(run('starts.length'), 1);
  assert.equal(run('starts[0].preps'), 3);
  assert.equal(run('starts[0].hidden'), false);
  assert.equal(run('overlay.hidden'), true);
  assert.equal(run('state'), 'playing');
  run("state = 'gameover'; hp = 0; preps = 0; launch('escape'); while (queue.length) queue.shift()()");
  assert.equal(run('starts.length'), 2);
  assert.equal(run('starts[1].retry'), true);
});
