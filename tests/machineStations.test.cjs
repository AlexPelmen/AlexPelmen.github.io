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
  for (const name of ['config', 'workshops', 'rewardSettings', 'factoryKit', 'machineModelParts',
    'machineWorkshopModels', 'machineUtilityModels', 'machineLaboratoryModels', 'machineScenery', 'machinery', 'stations']) {
    run(read(name + '.js'));
  }
  run(`
    const obstacleMeshes = [], crateAABBs = [];
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const raycaster = new THREE.Raycaster(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3(), camDir = new THREE.Vector3();
    const document = { createElement: () => ({}) };
    const player = { x: 0, y: 0, z: 0 }, enemies = [], rewardDialog = { open: false };
    const progressionEnabled = true, dashT = 0, finisher = null, throwBack = null, toSpawn = 0;
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function paintFactorySign() {}
    catalog = settings;
  `);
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
  assert.equal(run('approach(s.x, max.z + 5)?.blocked'), true);
  assert.equal(run('camera.lookAt(s.x, CFG.eyeHeight, max.z + 9); camera.updateMatrixWorld(true); rewardTarget(floor)'), undefined);
  run('kit.collider(s.x, max.z + .6, 1, .2, 3)');
  assert.equal(run('approach(s.x, max.z + 1)'), undefined);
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
