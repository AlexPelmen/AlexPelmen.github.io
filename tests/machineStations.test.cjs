'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../three-r128.min.js');

function workshop() {
  const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
  const ctx = vm.createContext({ THREE, settings: JSON.parse(read('settings.json')) });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['config', 'workshops', 'rewardSettings', 'factoryLights', 'factoryKit', 'machineModelParts',
    'machineWorkshopModels', 'machineUtilityModels', 'machineLaboratoryModels', 'machineScenery', 'machinery',
    'stations', 'machineCamera', 'stationOperation', 'lathe', 'latheOperation', 'finisher']) {
    run(read(name + '.js'));
  }
  run(`
    const obstacleMeshes = [], crateAABBs = [];
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const raycaster = new THREE.Raycaster(), tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3(), camDir = new THREE.Vector3();
    const crosshair = { hidden: false }, container = {}, keys = {}, missionUI = { use: {} };
    const latheModal = { open: false, showModal() { this.open = true; }, close() { this.open = false; },
      addEventListener(event, handler) { this[event] = handler; } };
    const document = { createElement: () => ({}), getElementById: id => id === 'lathe-dialog' ? latheModal : crosshair,
      pointerLockElement: container, exitPointerLock() { this.pointerLockElement = null; } };
    const player = { x: 0, y: 0, z: 0 }, enemies = [], rewardDialog = { open: false, classList: { add() {}, remove() {} } };
    let factory, state = 'playing', weaponIdx = 0, firing = false, accept, received;
    const guns = [{ visible: true }], gripHand = new THREE.Object3D();
    const Snd = { tone() {}, init() {}, latheCycle() {} }, RobotAudio = { stop() {} }, RoomAudio = RobotAudio;
    const progressionEnabled = true, dashT = 0, throwBack = null, toSpawn = 0;
    const mags = [], reserves = [];
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function paintFactorySign() {}
    function offerChoice(pool, kind, title, info, consume) { accept = consume; rewardDialog.open = true; }
    function specialMachine(station, consume) { accept = consume; rewardDialog.open = true; }
    function burst() {}
    function updateParticles() {}
    function requestLock() { document.pointerLockElement = container; }
    function endTutorial() {}
    function updateMission() {}
    function pauseGame() { state = 'paused'; }
    function applyGunVisual() { guns[weaponIdx].visible = true; }
    function switchWeapon(index) { received = index; }
    function nearFinalExit() { return false; }
    function makeGunModel() { return new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); }
    catalog = settings;
  `);
  run(read('armory.js'));
  return run;
}

test('У большой печи доступна награда с любой стороны, а препятствие перекрывает доступ', () => {
  const run = workshop();
  run(`
    const kit = factoryKit();
    const floor = { kit, phase: 'search', plan: { shop: { key: 'foundr', color: 0xffaa29 } } };
    addRewardStation(floor);
    const s = floor.station, { min, max } = s.bounds;
    function approach(x, z) {
      Object.assign(player, { x, z });
      camera.position.set(x, CFG.eyeHeight, z);
      camera.lookAt(s.x, CFG.eyeHeight, s.z);
      camera.updateMatrixWorld(true);
      return rewardTarget(floor);
    }
  `);
  for (const [x, z] of [['min.x - 1', 's.z'], ['max.x + 1', 's.z'], ['s.x', 'min.z - 1'], ['s.x', 'max.z + 1']]) {
    assert.equal(run(`approach(${x}, ${z})?.blocked`), false);
  }
  assert.equal(run('approach(s.x, max.z + 5)?.blocked'), false);
  assert.equal(run('approach(s.x, max.z + 6.91)?.blocked'), true);
  assert.equal(run('camera.lookAt(s.x, CFG.eyeHeight, max.z + 9); camera.updateMatrixWorld(true); rewardTarget(floor)'), undefined);
  run('kit.collider(s.x, max.z + .6, 1, .2, 3)');
  assert.equal(run('approach(s.x, max.z + 1)'), undefined);
});

test('Каждый станок готовится, непрерывно работает до закрытия окна и возвращает управление', () => {
  const run = workshop();
  const checked = run(`
    let tested = 0;
    camera.aspect = 16 / 9;
    for (const key of Object.keys(REWARD_MACHINE_SIZES)) {
      crateAABBs.length = obstacleMeshes.length = 0;
      const kit = factoryKit();
      const floor = { kit, phase: 'search', plan: { shop: { key, color: 0x55ffaa } } };
      factory = { floor };
      addRewardStation(floor);
      floor.nav = factoryNavigation();
      kit.finish();
      const s = floor.station;
      camera.position.set(s.x, CFG.eyeHeight, s.bounds.min.z - 5);
      camera.lookAt(s.x, CFG.eyeHeight, s.z);
      const initial = camera.position.clone();
      startStationOperation(s);
      if (rewardDialog.open || state !== 'machining' || guns[0].visible) throw Error(key + ': подготовка');
      for (let n = 0; n < 300 && !rewardDialog.open; n++) {
        updateStationOperation(.05);
        if (key === 'electronics' && gripHand.visible) throw Error('Рука у клавиатуры');
        if (s.bounds.containsPoint(camera.position)) throw Error(key + ': камера внутри модели');
      }
      if (!rewardDialog.open || stationOperation.phase !== 'work') throw Error(key + ': окно не открылось');
      if (!s.motions.length) throw Error(key + ': нет подвижных деталей');
      const snapshot = () => s.motions.filter(m => m.target).map(m => m.target[m.axis]);
      const before = snapshot();
      if (key === 'cooling' && before[0] < 1.4) throw Error('Дверца закрыта');
      const screen = kit.root.children.find(c => c.material?.map && c.position.y > 1.9);
      let moved = false;
      for (let n = 0; n < 100; n++) {
        updateStationOperation(.05);
        if (gripHand.visible !== ['grinding','welding'].includes(key)) throw Error(key + ': неверная поза руки');
        moved ||= snapshot().some((x, i) => x !== before[i]);
        if (key === 'cooling' && moved) throw Error('Дверца двигается во время выбора');
        if (key === 'electronics' && !screen.visible) throw Error('Экран выключен');
      }
      if (stationOperation.phase !== 'work' || (!moved && !['cooling','warehous'].includes(key))) throw Error(key + ': работа остановилась');
      if (tested % 2 === 0) accept();
      rewardDialog.open = false;
      for (let n = 0; n < 300 && stationOperation; n++) updateStationOperation(.05);
      if (key === 'cooling' && snapshot()[0] !== 0) throw Error('Дверца не закрылась');
      if (key === 'electronics' && screen.visible) throw Error('Заставка не выключена');
      if (stationOperation || state !== 'playing' || !guns[0].visible || gripHand.visible || crosshair.hidden ||
          s.used !== (tested % 2 === 0) || initial.distanceTo(camera.position) > .001) throw Error(key + ': завершение');
      kit.dispose();
      tested++;
    }
    tested;
  `);
  assert.equal(checked, 15);
});

test('Токарный станок ждёт выбор оружия и корректно завершает работу или отмену', () => {
  const run = workshop();
  run(`
    const kit = factoryKit(), shop = SHOPS.find(s => s.skill === 'rush');
    const floor = { kit, number: 10, plan: { shop, mirrorX: 1, mirrorZ: 1, offset: 0 } };
    factoryShell(kit, floor);
    const lathe = floor.lathe;
    floor.nav = factoryNavigation();
    factory = { floor };
    kit.finish();
    function from(x, z) {
      Object.assign(player, { x, z });
      camera.position.set(x, CFG.eyeHeight, z);
      camera.lookAt(lathe.control);
      camera.updateMatrixWorld(true);
      return latheInReach();
    }
    // Проверяем расстояние от корпуса, включая подход с противоположной стороны от пульта.
    const { min, max } = lathe.bounds;
    for (const distance of [.75, 5, 7.19]) {
      for (const [x, z] of [[min.x - distance, .05], [max.x + distance, .05], [0, min.z - distance], [0, max.z + distance]]) {
        if (!from(x, z)) throw Error('Нет доступа к токарному станку: ' + x + ', ' + z);
      }
    }
    if (from(0, min.z - 7.21)) throw Error('Токарный станок доступен за пределами радиуса');
    const block = kit.collider(0, min.z - 2, 1, .2, 3);
    if (from(0, min.z - 4)) throw Error('Станок доступен через препятствие');
    block(false);
    from(0, min.z - 5);
    camera.lookAt(lathe.control);
    const initial = camera.position.clone();
    function openLathe() {
      interact();
      let presses = 0, down = false;
      for (let n = 0; n < 200 && !latheDialog.open; n++) {
        updateLatheOperation(.05);
        if (!down && lathe.button.position.z < 0 && gripHand.visible) presses++;
        down = lathe.button.position.z < 0;
      }
      if (presses !== 1 || down || gripHand.visible || camera.position.distanceTo(latheOperation.tool.eye) > .001)
        throw Error('Сначала одно нажатие, затем показ резца');
      const feed = lathe.carriage.position.x;
      for (let n = 0; n < 10; n++) updateLatheOperation(.05);
      if (gripHand.visible || feed === lathe.carriage.position.x) throw Error('Резец остановился');
    }
    function returnFromOperation() {
      for (let n = 0; n < 200 && latheOperation; n++) updateLatheOperation(.05);
    }
    openLathe();
  `);
  assert.equal(run('latheOperation.phase'), 'work');
  run('for (let n = 0; n < 100; n++) updateLatheOperation(.05)');
  assert.ok(run('latheDialog.open && lathe.spindle.rotation.x > 0 && lathe.stock.visible'));
  run('closeLathe(); returnFromOperation()');
  assert.ok(run("state === 'playing' && !latheOperation && initial.distanceTo(camera.position) < .001 && lathe.stock.visible"));
  run("openLathe(); latheDialog.click({ target: { closest() { return { dataset: { weapon: '1' } }; } } }); returnFromOperation()");
  assert.ok(run("received === 1 && state === 'playing' && !latheOperation && !lathe.stock.visible && initial.distanceTo(camera.position) < .001"));
});

test('У каждого увеличенного станка есть просторная площадка и маршрут к выходу', () => {
  const run = workshop();
  const layouts = run(`
    let checked = 0;
    for (const shop of SHOPS.filter(s => REWARD_MACHINE_SIZES[shopKeys[s.skill]])) {
      for (const offset of [-1.5, 1.5]) {
        const kit = factoryKit();
        crateAABBs.length = obstacleMeshes.length = 0;
        shop.key = shopKeys[shop.skill];
        const floor = { kit, number: 5, plan: { shop, mirrorX: -1, mirrorZ: 1, offset } };
        factoryShell(kit, floor);
        addRewardStation(floor);
        if (!floor.station) throw Error('Нет площадки для ' + shop.name);
        factoryNavigation();
        checked++;
        kit.dispose();
      }
    }
    checked;
  `);
  assert.equal(layouts, 30);
});

test('Обе руки имеют отдельную геометрию, а искры резца помещаются в буфер', () => {
  const ctx = vm.createContext({ THREE });
  for (const name of ['glove', 'handModel', 'effects']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'), ctx);
  }
  vm.runInContext(`
    const hand = makeLeftHand(false), phone = makeLeftHand(true);
    for (const mesh of [hand, phone]) {
      const { position, color } = mesh.geometry.attributes;
      if (!position.array.every(Number.isFinite) || position.count !== color.count) throw Error('Сетка руки');
    }
    const scene = new THREE.Scene(), renderer = { capabilities: { isWebGL2: true } }, particles = [];
    initParticles();
    burst(new THREE.Vector3(), 0xffb64a, 5, 2.1, true);
    updateParticles(.01);
    if (sparkBatch.count !== 5 || sparkBatch.instanceColor.count !== particles.length) throw Error('Буфер искр');
  `, ctx);
  assert.equal(vm.runInContext('hand.geometry.attributes.position.count !== phone.geometry.attributes.position.count', ctx), true);
});
