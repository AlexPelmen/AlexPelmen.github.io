'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readSource } = require('../tools/sourceFiles.cjs');
const THREE = require('../vendor/three-r128.min.js');

test('room-owned instance buffers are disposed without evicting common GPU geometry', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  run(`
    const scene = new THREE.Scene(), obstacleMeshes = [], crateAABBs = [];
    let plushGenerations = 0, sharedDisposed = 0, instanceDisposed = 0, ownedDisposed = 0;
    function makePlushTexture() { plushGenerations++; return new THREE.Texture(); }
  `);
  for (const name of ['gpuResources', 'factoryResources', 'factoryKit', 'factoryLights']) run(readSource(name + '.js'));
  run(`
    const a = factoryKit(), b = factoryKit(); scene.add(a.root, b.root);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, .42); scene.add(hemi);
    a.box(0xffffff,0,1,0,1,1,1); b.box(0xffffff,0,1,0,1,1,1);
    a.finish(); b.finish();
    const meshA = a.root.children[0], meshB = b.root.children[0];
    meshA.geometry.addEventListener('dispose', () => sharedDisposed++);
    meshA.material.addEventListener('dispose', () => sharedDisposed++);
    meshA.addEventListener('dispose', () => instanceDisposed++);
    const ownGeo = new THREE.BoxGeometry(), ownMat = new THREE.MeshBasicMaterial();
    ownGeo.addEventListener('dispose', () => ownedDisposed++);
    ownMat.addEventListener('dispose', () => ownedDisposed++);
    a.root.add(new THREE.Mesh(ownGeo, ownMat));
    addCeilingLights(a, scene);
  `);
  assert.equal(run('meshA.geometry === meshB.geometry && meshA.material === meshB.material'), true);
  assert.equal(run('plushGenerations'), 0);
  assert.equal(run('a.root.children.filter(o => o.isSpotLight).length'), 12);
  assert.equal(run('a.root.children.filter(o => o.isInstancedMesh && o.count === 12).length'), 3);
  assert.ok(run('Math.abs(hemi.intensity - .42 * .3) < 1e-8'));
  run('a.dispose(); a.dispose()');
  assert.equal(run('hemi.intensity'), .42);
  assert.equal(run('sharedDisposed'), 0);
  assert.equal(run('instanceDisposed'), 1);
  assert.equal(run('ownedDisposed'), 2);
  run('b.soft.plushBall(0xffffff,0,1,0,1,1,1); b.finish(); b.dispose()');
  run('const c = factoryKit(); c.soft.plushBall(0xffffff,0,1,0,1,1,1); c.finish(); c.dispose()');
  assert.equal(run('plushGenerations'), 1);
  assert.equal(run('sharedDisposed'), 0);
});

test('gun preview shares uploaded geometry and material without sharing transforms', () => {
  const ctx = vm.createContext({ THREE, WEAPONS: [0x00e5ff, 0xffaa11, 0xa060ff, 0x55ff99].map(color => ({ color })) });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'heroMaterials', 'gunModels']) run(readSource(name + '.js'));
  run(`
    const held = makeGunModel(0), preview = makeGunModel(0);
    let disposed = 0;
    held.geometry.addEventListener('dispose', () => disposed++);
    held.material.addEventListener('dispose', () => disposed++);
    preview.position.set(1,2,3);
    disposeOwnedGpuResource(preview.geometry);
    disposeOwnedGpuResource(preview.material);
  `);
  assert.equal(run('held !== preview && held.geometry === preview.geometry && held.material === preview.material'), true);
  assert.equal(run('held.position.lengthSq()'), 0);
  assert.equal(run('disposed'), 0);
});

test('conical lamp fixtures batch the accent with ceiling lamps and retain the original light setup', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'factoryKit', 'factoryLights']) {
    run(readSource(name + '.js'));
  }
  run(`
    const kit = factoryKit(), scene = new THREE.Scene();
    const accent = addStationSpotlight(kit,0x66ffaa,0,0,false);
    addCeilingLights(kit,scene,accent);
    kit.finish();
    const lights = kit.root.children.filter(o => o.isSpotLight);
    const fixtures = kit.root.children.filter(o => o.isInstancedMesh);
    const shade = fixtures.find(o => o.name === 'Workshop conical shades');
    let disposed = 0;
    for (const fixture of fixtures) {
      fixture.geometry.addEventListener('dispose',()=>disposed++);
      fixture.material.addEventListener('dispose',()=>disposed++);
      disposeOwnedGpuResource(fixture.geometry);
      disposeOwnedGpuResource(fixture.material);
    }
    shade.geometry.computeBoundingBox();
  `);
  assert.equal(run('lights.length === 13 && lights.every(l => !l.castShadow)'), true);
  assert.equal(run('lights.filter(l => l !== accent).every(l => l.intensity === 3.4 && l.position.y === 7.05 && l.angle === .9)'), true);
  assert.equal(run('accent.intensity === 3.2 && accent.angle === 1.15 && accent.target.position.y === 1.6'), true);
  assert.equal(run('fixtures.length === 3 && fixtures.every(f => f.count === 13)'), true);
  assert.ok(run('shade.geometry.index.count / 3 <= 180 && shade.geometry.boundingBox.max.x > .45 && shade.geometry.boundingBox.min.y < -.22'));
  assert.equal(run('disposed'), 0);
});
