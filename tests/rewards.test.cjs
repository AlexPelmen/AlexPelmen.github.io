'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const settings = JSON.parse(read('settings.json'));

function game() {
  const ctx = vm.createContext({ settings: structuredClone(settings) });
  const run = script => vm.runInContext(script, ctx);
  for (const file of ['config', 'resources', 'modifiers', 'rewardSettings', 'workshops', 'shotEffects']) {
    run(read(file + '.js'));
  }
  run(`
    let hp = 100, mag = 12, weaponIdx = 3, finisher = null;
    const hudCache = {}, mags = [30, 6, 10, 12], reserves = [150, 30, 40, Infinity];
    installCatalog(settings);
    resetResources();
    const card = name => catalog.cards.find(c => c.name === name);
    const add = name => grantReward(card(name), 'item');
  `);
  return run;
}

test('Каталог, ссылки на эффекты и уникальные рисунки', () => {
  const run = game();
  const cards = run('catalog.cards');
  assert.equal(cards.length, 295);
  assert.equal(run('catalog.subjects.size'), 64);
  assert.equal(run('catalog.items.length'), 153);
  const pictures = cards.map(c => read('icons/' + c.id + '.svg'));
  assert.equal(new Set(pictures).size, cards.length);
  assert.throws(() => run('settings.traits[0].id = settings.traits[1].id; parseCatalog(settings)'), /id/);
  assert.equal(run('factoryRoute().length'), 10);
  assert.equal(run('SHOPS.filter(s => s.key).length'), 17);
  for (let i = 0; i < 50; i++) {
    const route = run('factoryRoute()').map(f => f.shop.key);
    assert.equal(route[0], 'machine');
    assert.equal(new Set(route).size, 10);
    assert.ok(route.includes('break') && !route.includes(undefined));
  }
});

test('Порядок, проценты, присваивания и удаление', () => {
  const run = game();
  const value = (...values) => run(`
    progress.operations = compileEffects(${JSON.stringify(values)}.map(effect_value =>
      ({ card: { effects: [{ effect_subject: 'n', effect_value }] } })));
    stat('n', 10)
  `);
  assert.equal(value('+2', 'x3'), 36);
  assert.equal(value('x3', '+2'), 32);
  assert.equal(value('x3'), 30);
  assert.equal(value('=10', '+50%', '-20%'), 12);
  assert.equal(value('=30%'), .3);
  assert.equal(value(true, true, false), 0);
  assert.throws(() => value('20%'), /эффекта/);
});

test('Идентификаторы, удаление предмета и откат цеха', () => {
  const run = game();
  run("add('Липкая эмаль'); const saved = snapshotRewards(); add('Липкая эмаль'); add('Битое реле')");
  assert.equal(run("stat('dash_cost')"), 3);
  run('shredItem(progress.entries[0])');
  assert.equal(run("stat('dash_cost')"), 2);
  assert.equal(run("pickReward([card('Липкая эмаль')])"), undefined);
  run('restoreRewards(saved)');
  assert.equal(run("stat('dash_cost')"), 2);
  assert.equal(run("progress.seen.has(card('Битое реле').id)"), false);
  assert.equal(run("new Set(catalog.items.filter(c => c.name === 'Смятая гильза').map(c => c.id)).size"), 2);
});

test('Отключённая прокачка не выдаёт и не восстанавливает награды', () => {
  const run = game();
  assert.equal(run('progressionEnabled'), true);
  run("add('Липкая эмаль'); progress.pistol = false; const saved = snapshotRewards();");
  assert.equal(run("stat('dash_cost')"), 2);
  run('progressionEnabled = false; restoreRewards(saved)');
  assert.equal(run("stat('dash_cost')"), 1);
  assert.equal(run('progress.pistol'), true);
  run(`for (const kind of ['item', 'trait', 'effect']) {
    grantReward(card('Липкая эмаль'), kind);
  }`);
  assert.equal(run('progress.entries.length'), 0);
  assert.equal(run('progress.operations.size'), 0);
  run('progressionEnabled = true; restoreRewards(saved)');
  assert.equal(run("stat('dash_cost')"), 2);
});

test('Выбор прокачки применяется при старте и сохраняется при повторе', () => {
  const run = game();
  run(`
    const buttons = new Map();
    const makeButton = () => ({ addEventListener(event, handler) { this[event] = handler; } });
    const startBtn = makeButton(), restartBtn = makeButton(), pauseScreen = makeButton();
    const progressionCheckbox = { checked: true };
    const document = { addEventListener() {}, getElementById(id) {
      if (!buttons.has(id)) buttons.set(id, makeButton());
      return buttons.get(id);
    } };
    const window = { addEventListener() {} };
    const container = { requestPointerLock() {} }, Snd = { init() {} };
    function setTimeout() {}
    function returnToMenu() {}
    function loadRewardSettings() {}
    function initThree() {}
    function initEnemyBatches() {}
    function initLocations() {}
    function buildGun() {}
    function buildPhone() {}
    function initParticles() {}
    function requestAnimationFrame() {}
    let state = 'menu';
    let factory = null;
    const loadingScreen = { classList: { add() {}, remove() {} } };
    const loadingStepEl = { textContent: '' };
    const loadingBarEl = { style: {} };
    const startScreen = { classList: { add() {}, remove() {} } };
    const gameoverScreen = { classList: { add() {}, remove() {} } };
  `);
  run(read('game.js'));
  assert.equal(run('startBtn.click(); progressionEnabled'), true);
  assert.equal(run('progressionCheckbox.checked = false; startBtn.click(); progressionEnabled'), false);
  assert.equal(run('progressionCheckbox.checked = true; restartBtn.click(); progressionEnabled'), false);
  assert.equal(run('startBtn.click(); progressionEnabled'), true);
  assert.equal(run("buttons.get('arena-btn').click(); progressionEnabled"), false);
});

test('Без прокачки нет станков, предметов босса и выбора характеристики в лифте', () => {
  const run = game();
  run(read('escape.js'));
  run(read('stations.js'));
  run(`
    let offered = 0;
    const Snd = { tone() {} };
    function offerTrait() { offered++; }
    function loadWorkshop() { return {}; }
    const closingFloor = () => ({ phase: 'closing', time: 0, exit: { setOpen() {} } });
    let floor = closingFloor();
    factory = { floor, index: 0 };
    progressionEnabled = false;
    addRewardStation(floor);
    markBossLoot({});
  `);
  assert.equal(run('floor.station'), undefined);
  assert.equal(run('floor.loot'), undefined);
  assert.equal(run('useRewardTarget()'), false);
  run('tickTransit(floor, .6)');
  assert.equal(run('offered'), 0);
  assert.equal(run('factory.index'), 1);
  run('progressionEnabled = true; floor = factory.floor = closingFloor(); tickTransit(floor, .6)');
  assert.equal(run('offered'), 1);
  assert.equal(run('factory.index'), 1);
});

test('Отрицательная стоимость возвращает энергию, скорость не меняет лимит', () => {
  const run = game();
  run(`add('Кастет "Дружинушка"'); add('Заточить зубы'); add('Заточка из отвертки');`);
  assert.equal(run('actionCost(true)'), -1);
  assert.equal(run('runResources.energy = 1; spendEnergy(actionCost(true)); runResources.energy'), 2);
  run("add('Конденсатор безумия'); rechargeEnergy(2.4)");
  assert.equal(run('runResources.energy'), 3);
  assert.equal(run('maxEnergy()'), 4);
  run("add('Электрофорез')");
  assert.ok(Math.abs(run("stat('energy_regen')") - 1.95) < 1e-8);
});

test('Защита, боезапас и разовые действия', () => {
  const run = game();
  assert.equal(run("add('Броня из пупырки'); 100 / stat('defense')"), 50);
  run("add('Поршень с жигулей')");
  assert.equal(run('prepareShot(WEAPONS[3], 16).pellets'), 3);
  assert.equal(run('mag'), 11);
  run("add('Акт недостачи'); rebuildStats(); rebuildStats()");
  assert.equal(run('runResources.debt'), 220000);
  run('shredItem(progress.entries.at(-1))');
  assert.equal(run('runResources.debt'), 200000);
  assert.equal(run("catalog.traits.find(t => t.acquisition === 'trial').name"), 'Храбрый');
});

test('Удаление долга пересчитывает более поздние проценты с учётом платежей', () => {
  const run = game();
  run(`const acts = catalog.items.filter(c => c.name === 'Акт недостачи');
    grantReward(acts[0], 'item');
    changeDebt({ type: 'tank' }, false);
    grantReward(acts[1], 'item');`);
  assert.equal(run('runResources.debt'), 241450);
  run('shredItem(progress.entries[0])');
  assert.equal(run('runResources.debt'), 219450);
  assert.equal(run("catalog.byId.get(catalog.machines.testing.effects[0].effects[0].reward_trait).name"), 'Храбрый');
});

test('Ёмкость магазина и максимальный запас патронов независимы', () => {
  const run = game();
  const limits = () => Array.from(run('WEAPONS.map(reserveCapacity)'));
  assert.deepEqual(limits(), [150, 30, 50, Infinity]);
  run("grantReward(card('Лентяй'), 'trait')");
  assert.deepEqual(Array.from(run('WEAPONS.map(w => w.mag)')), [15, 3, 5, 6]);
  assert.deepEqual(limits(), [150, 30, 50, Infinity]);
  assert.deepEqual(Array.from(run('reserves')), [150, 30, 40, Infinity]);
  run("add('Глубокая коробка с ручкой')");
  assert.deepEqual(limits(), [300, 60, 100, Infinity]);
  run("add('Рожок-пирожок'); shredItem(progress.entries[0])");
  assert.deepEqual(Array.from(run('WEAPONS.map(w => w.mag)')), [60, 12, 20, 24]);
  assert.deepEqual(limits(), [300, 60, 100, Infinity]);
  run("shredItem(progress.entries[0]); add('Пакет из пятерочки')");
  assert.deepEqual(limits(), [75, 15, 25, Infinity]);
  assert.deepEqual(Array.from(run('reserves')), [75, 15, 25, Infinity]);
});

test('Все карточки поддерживают численный пересчёт без повторного запуска действий', () => {
  const run = game();
  assert.ok(run(`catalog.cards.every(card => {
    progress.operations = compileEffects([{ card }]);
    return card.effects.every(effect => Number.isFinite(stat(effect.effect_subject)));
  })`));
});

test('Реагент выдаёт и показывает один эффект из общего пула наград', () => {
  const run = game();
  run(`
    const make = tag => ({ tag, children: [], append(child) { this.children.push(child); },
      replaceChildren(...children) { this.children = children; }, addEventListener() {} });
    const body = make('body');
    const document = { createElement: make, getElementById: id => id === 'reward-body' ? body : make(id) };
    const pool = catalog.cards.flatMap(c => c.effects).filter(e =>
      !['start_trial', 'random_item', 'random_effect', 'remove_negative_item', 'remove_weapon'].includes(e.effect_subject));
    const sampled = pool.map((effect, i) => {
      Math.random = () => (i + .5) / pool.length;
      return randomEffect();
    });
    const pick = (id, i = 0) => sampled[pool.indexOf(catalog.byId.get(id).effects[i])];
  `);
  assert.ok(run('sampled.every((r, i) => r.effects.length === 1 && r.effects[0] === pool[i] && !r.id)'));
  assert.equal(run("pick('trait_32', 1).name"), 'Стоимость добивания');
  assert.equal(run("pick('item_stamping_9', 1).effects[0].effect_value"), 'x0.01');
  assert.equal(run("pick('machine_stamping_1', 1).effects[0].effect_subject"), 'energy_regen');
  run(read('rewardDialog.js'));
  run("const reagent = pick('item_power_5'); renderCard(reagent)");
  const panel = run('body.children[0]');
  assert.equal(panel.children.length, 1);
  const [row, desc] = panel.children[0].children;
  assert.deepEqual(Array.from(row.children, e => e.textContent), ['Перезарядка', '+33%']);
  assert.equal(desc.textContent, 'Скорость перезарядки оружия');
  run("grantReward(reagent, 'effect')");
  assert.equal(run("stat('reload_speed')"), 1.33);
  assert.equal(run('progress.seen.size'), 0);
  run("renderCard(catalog.byId.get('item_power_5'))");
  assert.equal(run('body.children[0].children[0].tag'), 'img');
});
