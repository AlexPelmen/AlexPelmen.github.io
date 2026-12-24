'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readSource } = require('../tools/sourceFiles.cjs');

test('navigation reuses steering and preserves routes even after field-cache eviction', () => {
  const ctx = vm.createContext({});
  const run = script => vm.runInContext(script, ctx);
  run(`
    const CFG = { arenaHalf: 30, playerRadius: .7 };
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const crateAABBs = [{ minX: -3, maxX: 3, minZ: -4, maxZ: 4, maxY: 4, wall: true }];
    const enemies = [], player = { x: 12, z: 0 };
  `);
  run(readSource('navigation.js'));
  run(`
    const nav = factoryNavigation(), from = { x: -12, y: 0, z: 0 }, to = { x: 12, y: 0, z: 0 };
    const path = nav.route(from, to, .6), saved = JSON.stringify(path);
    const e = { radius: .6, mesh: { position: from } }, out = [0,0];
  `);
  assert.ok(run('path.length > 2'));
  assert.equal(run('nav.steer(e, to, 1, 0, out) === out'), true);
  assert.ok(run('Math.abs(Math.hypot(...out) - 1) < 1e-8 && out[1] !== 0'));
  run(`
    for (let z = -24; z < 25; z += 2) {
      nav.route(from, { x: 15, z }, .85);
      nav.route(from, { x: 15, z }, 1.5);
    }
  `);
  assert.equal(run('JSON.stringify(nav.route(from, to, .6)) === saved'), true);
  assert.equal(run('JSON.stringify(nav.route(from, to, 1.5)) === JSON.stringify(factoryNavigation().route(from, to, 1.5))'), true);
});
