'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readSource } = require('../tools/sourceFiles.cjs');
const vm = require('node:vm');
const THREE = require('../vendor/three-r128.min.js');

function load(context, name) {
  vm.runInContext(readSource(name + '.js'), context);
}

// Загружает НАСТОЯЩИЙ remainsModels.js (не стабит prepareRemainsModel), чтобы
// поймать класс ошибок «прогрев получил не тот тип объекта».
function createContext() {
  const context = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, context);
  run(`
    function makePartGeometry() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
      return geo;
    }
    function buildCreature(type, color, variant, scale) {
      const group = new THREE.Group();
      const geometry = makePartGeometry();
      const material = new THREE.MeshPhongMaterial({ vertexColors: true });
      const parts = [];
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(i * 0.3, i * 0.2, 0);
        group.add(mesh);
        // Настоящий buildCreature возвращает parts как массив массивов: [[torso], [head], ...].
        parts.push([mesh]);
      }
      return { group, parts, mat: material, matDark: material, matEye: material };
    }
    const enemy = { color: 0xff2255, type: 'runner', isBoss: false, radius: 0.65, baseScale: 1, rig: { variant: 0 } };
    // GPU-инфраструктура прогрева в node недоступна: стабы ничего не рендерят.
    function createWarmupScene() { return new THREE.Scene(); }
    function renderWarmupScene() {}
  `);
  load(context, 'gpuResources');
  load(context, 'remainsModels');
  return { context, run };
}

test('Прогрев останков строит все раскладки и запечённую геометрию без ошибок', () => {
  const { run } = createContext();
  run('prepareRemainsModel(enemy)');
  const result = run(`(() => {
    const set = remainsModels.get(enemy.color + '/' + enemy.rig.variant);
    return {
      hasSet: !!set,
      count: set ? set.models.length : 0,
      allBuilt: set ? set.models.every(m => m && m.geometry && Array.isArray(m.parts) && m.parts.length > 0) : false,
    };
  })()`);
  assert.equal(result.hasSet, true);
  assert.equal(result.count, 7);
  assert.equal(result.allBuilt, true);
});

test('ensureRemainsSet отдаёт набор с models, selectRemainsModel — модель с parts', () => {
  const { run } = createContext();
  const shape = run(`(() => {
    const set = ensureRemainsSet(enemy);
    const model = selectRemainsModel(enemy);
    return {
      setHasModels: Array.isArray(set.models),
      setHasFragments: Array.isArray(set.fragments),
      modelHasParts: Array.isArray(model.parts),
      modelHasGeometry: 'geometry' in model,
      sameSet: ensureRemainsSet(enemy) === set,
    };
  })()`);
  assert.equal(shape.setHasModels, true);
  assert.equal(shape.setHasFragments, true);
  assert.equal(shape.modelHasParts, true);
  assert.equal(shape.modelHasGeometry, true);
  assert.equal(shape.sameSet, true);
});

test('remains shader warmup keeps regular mesh programs for each lighting configuration', () => {
  const context = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, context);
  run(`
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const renderer = { shadowMap: { enabled: true, type: THREE.PCFSoftShadowMap },
      toneMapping: THREE.CustomToneMapping, outputEncoding: THREE.LinearEncoding };
    let renders = 0, disposed = 0, lastMeshes = [];
    function buildCreature() {
      const group = new THREE.Group(), geo = new THREE.BoxGeometry();
      geo.setAttribute('color', new THREE.Float32BufferAttribute(
        new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      const mat = new THREE.MeshPhongMaterial({ vertexColors: true });
      const matDark = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true });
      const matEye = mat.clone();
      for (const material of [mat, matDark, matEye]) material.addEventListener('dispose', () => disposed++);
      const body = new THREE.Mesh(geo, mat), head = new THREE.Mesh(geo, matEye);
      group.add(body, head, new THREE.Mesh(geo, matDark));
      return { group, parts: [[body], [head]], mat, matDark, matEye };
    }
    function createWarmupScene() { return new THREE.Scene(); }
    function renderWarmupScene(preview) {
      renders++;
      lastMeshes = [];
      preview.traverse(o => { if (o.isMesh) lastMeshes.push(o); });
    }
  `);
  load(context, 'gpuResources');
  load(context, 'remainsModels');

  run('prepareRemainsAssets(0xff2255); prepareRemainsAssets(0xff2255)');
  assert.equal(run('renders'), 1);
  assert.equal(run('lastMeshes.length'), 4);
  assert.equal(run('lastMeshes.every(m => !m.isInstancedMesh && !m.frustumCulled && m.geometry.attributes.color.itemSize === 3)'), true);
  assert.equal(run('remainsProgramAnchors.length'), 4);
  assert.equal(run('disposed'), 0);

  run('scene.add(new THREE.PointLight()); prepareRemainsAssets(0xff2255)');
  assert.equal(run('renders'), 2);
  assert.equal(run('remainsProgramAnchors.length'), 8);
  assert.equal(run('disposed'), 0);
});
