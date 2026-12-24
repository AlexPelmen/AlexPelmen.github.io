'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readSource } = require('../tools/sourceFiles.cjs');

function game() {
  const ctx = vm.createContext({});
  const run = script => vm.runInContext(script, ctx);
  run(`
    function element(tag) {
      const classes = new Set();
      return { tag, children: [], open: false, isConnected: true, attrs: {},
        classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
        append(child) { this.children.push(child); },
        replaceChildren(...children) { this.children = children; },
        get firstChild() { return this.children[0]; },
        addEventListener() {}, setAttribute(k,v) { this.attrs[k]=v; }, focus() {},
        showModal() { this.open = true; }, close() { this.open = false; }
      };
    }
    const elements = new Map(), keys = {}, events = [];
    const document = { createElement: element, getElementById(id) {
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    }};
    const catalog = { traits: [{id: 't1', name: 'Сила', desc: '', effects: []}, {id: 't2', name: 'Ловкость', desc: '', effects: []}] };
    const progress = { seen: new Set() }, camera = { position: { y: 1.7 } };
    let state = 'playing', firing = true, progressionEnabled = true, rolls = 0, grants = 0;
    const reserves = [], Snd = {tone() {}, liftArrival() {}};
    function enabled() { return false; }
    function pickReward(pool, previous) { rolls++; return pool.find(c => c !== previous && !progress.seen.has(c.id)); }
    function grantReward(card) { progress.seen.add(card.id); grants++; events.push('grant'); }
    function requestLock() { events.push('lock'); }
    function loadWorkshop() {
      events.push('load');
      return factory.floor = { entry: { open: 0, setOpen(value) { this.open = Math.min(1,value); } } };
    }
  `);
  run(readSource('escape.js'));
  run(readSource('rewardDialog.js'));
  run(`
    recordFloor = () => events.push('checkpoint');
    const old = { phase: 'closing', time: 0, exit: { setOpen() {} } };
    factory = { floor: old, index: 0 };
  `);
  return run;
}

test('dice paints before room build; talent and checkpoint wait for GPU readiness and choice', () => {
  const run = game();
  run('tickTransit(old, .6)');
  assert.equal(run('factory.index'), 0);
  assert.equal(run('rewardDialog.open && rewardDialog.classList.contains("trait-roll")'), true);
  assert.equal(run('rewardBody.children[0].children[0].children.length'), 6);
  assert.equal(run('rewardActions.children.length'), 0);
  assert.equal(run('rolls'), 0);
  run('tickTransit(old, .016)');
  assert.equal(run('factory.index'), 0);
  run('tickTransit(old, .016); const next = factory.floor;');
  assert.equal(run('factory.index'), 1);
  assert.equal(run('next.pendingTrait && rewardDialog.classList.contains("trait-roll")'), true);
  run('tickTransit(next, 2, false); tickTransit(next, 2, false)');
  assert.equal(run('next.entry.open'), 0);
  assert.equal(run('rewardActions.children.length'), 0);
  assert.equal(run('rolls'), 0);
  run('tickTransit(next, .016, true); tickTransit(next, .016, true)');
  assert.equal(run('rolls'), 1);
  assert.equal(run('rewardDialog.open && !rewardDialog.classList.contains("trait-roll")'), true);
  assert.equal(run('rewardActions.children.length'), 2);
  assert.equal(run('next.entry.open'), 0);
  assert.equal(run('events.includes("checkpoint")'), false);
  run('rewardActions.firstChild.onclick(); tickTransit(next, .6, true)');
  assert.equal(run('grants'), 1);
  assert.equal(run('next.phase'), 'arrival');
  assert.deepEqual(Array.from(run('events')), ['load', 'grant', 'lock', 'checkpoint']);
});

test('disabled progression and exhausted talent pool do not open a modal', () => {
  for (const setup of ['progressionEnabled = false', 'catalog.traits.forEach(c => progress.seen.add(c.id))']) {
    const run = game();
    run(setup + '; tickTransit(old, .6)');
    assert.equal(run('factory.index'), 1);
    assert.equal(run('rewardDialog.open'), false);
    assert.equal(run('rolls'), 0);
  }
});
