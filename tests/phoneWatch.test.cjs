'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../three-r128.min.js');

test('Часы на руке показывают минуты и секунды текущего забега', () => {
  const canvases = [];
  const document = {
    createElement() {
      const graphics = {
        frames: [], digits: [], lines: 0,
        fillRect() {}, save() { this.digits = []; }, restore() { this.frames.push(this.digits); },
        translate() {}, scale() {}, moveTo() {}, beginPath() { this.lines = 0; },
        lineTo() { this.lines++; }, stroke() { this.digits.push(this.lines); }
      };
      const canvas = { getContext: () => graphics };
      canvases.push(graphics);
      return canvas;
    }
  };
  const ctx = vm.createContext({ THREE, document, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 4 } } });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['glove', 'handModel', 'phone', 'hud']) {
    run(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'));
  }
  run('let elapsed = 0; buildPhone(); paintWatch();');
  assert.equal(run('phoneRig.children[0].children.length'), 2);
  const watch = canvases[1];
  assert.deepEqual(watch.frames.at(-1), [6, 6, 6, 6]); // 00:00
  run('elapsed = 65.2; paintWatch();');
  assert.deepEqual(watch.frames.at(-1), [6, 2, 6, 5]); // 01:05
  run('elapsed = 65.9; paintWatch();');
  assert.equal(watch.frames.length, 2);
  run('elapsed = 6000; paintWatch();');
  assert.deepEqual(watch.frames.at(-1), [2, 6, 6, 6, 6]); // 100:00
  run('elapsed = 0; paintWatch();');
  assert.deepEqual(watch.frames.at(-1), [6, 6, 6, 6]);
});

test('Корпус часов и предплечье имеют замкнутые грани, экран совпадает с оправой', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['glove', 'handModel']) {
    run(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'));
  }
  assert.equal(run('PHONE_WATCH.angle'), run('PHONE_WRIST.angle'));
  const screen = run('makeWatchScreenGeometry()');
  const outline = run('chamferOutline(PHONE_WATCH.width, PHONE_WATCH.height, PHONE_WATCH.cut)');
  assert.equal(screen.attributes.position.count, 8);
  assert.equal(screen.index.count, 18);
  for (let i = 0; i < screen.attributes.position.count; i++) {
    const x = screen.attributes.position.getX(i), y = screen.attributes.position.getY(i);
    assert.ok(outline.some(([u, v]) => x === u && y === v));
  }

  for (const source of ['addWatchCase(pos, colors)',
    'addWristTube(pos, colors, [[-42,86],[42,78]], Array(8).fill(0xffffff))',
    'addGripSolid(pos, colors, PHONE_PALM, PHONE_PALM_FACES)']) {
    const positions = run(`{ const pos = [], colors = []; ${source}; pos; }`);
    const edges = new Map();
    for (let i = 0; i < positions.length; i += 9) {
      const points = [0, 3, 6].map(offset => positions.slice(i + offset, i + offset + 3).join(','));
      for (let j = 0; j < 3; j++) {
        const from = points[j], to = points[(j + 1) % 3];
        const key = [from, to].sort().join(';');
        const uses = edges.get(key) || [];
        uses.push([from, to]);
        edges.set(key, uses);
      }
    }
    for (const uses of edges.values()) {
      assert.equal(uses.length, 2, source);
      assert.equal(uses[0][0], uses[1][1], source);
      assert.equal(uses[0][1], uses[1][0], source);
    }
  }
});
