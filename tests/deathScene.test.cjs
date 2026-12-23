'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../three-r128.min.js');

function game() {
  const context = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, context);
  run(`
    let state = 'playing', hp = 10, factory = null, finisher = null, firing = true;
    let dashIFrameT = 0, timeSinceDamage = 0, dmgFlash = 0, shake = 0, yaw = 0;
    let score = 80, wave = 2, kills = 3, elapsed = 45, muzzleFlashT = 0;
    let musicStopped = false, resultShown = null, worldTime = 0;
    const player = { x: 0, y: 0, z: 0, onGround: true };
    const camera = new THREE.PerspectiveCamera(75), enemies = [], crateAABBs = [];
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.7, 0);
    const guns = [{ visible: true }], scene = new THREE.Scene();
    const classList = () => ({ values: new Set(), add(v) { this.values.add(v); },
      remove(v) { this.values.delete(v); } });
    const document = { body: { classList: classList() }, pointerLockElement: null };
    const gameoverScreen = { classList: classList() };
    gameoverScreen.classList.add('hidden');
    const finalScore = {}, finalWave = {}, finalKills = {}, finalTime = {};
    const window = { addEventListener() {} };
    const Snd = { hurt() {}, getUp() {} }, RobotAudio = { stop() {} }, RoomAudio = { stop() {} };
    const Music = { stop() { musicStopped = true; } };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function chance() { return false; }
    function stat() { return 1; }
    function closeReward() {}
    function showResult(won) { resultShown = won; }
    function fmtTime(seconds) { return String(seconds); }
    function updateMuzzleFlash() {}
    function adaptResolution() {}
    function updateEnemyRemains() {}
    function updateProjectiles(dt) { worldTime += dt; }
    function updateForeman() {}
    function updateGroundShadows() {}
    function deactivateSlowmo() {}
    function updateParticles() {}
    function updateTracers() {}
  `);
  for (const name of ['config', 'player', 'creature', 'enemies', 'enemyAir', 'collapse', 'audience',
    'restRobots', 'tankRevival', 'workshops', 'robotEffects', 'combat', 'deathScene']) {
    run(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'));
  }
  run(`
    function addRobot(type, x, z) {
      const joint = () => new THREE.Object3D();
      const rig = { bodyRoot: joint(), arms: [0, 1].map(() => ({ shoulder: joint(), elbow: joint() })),
        legs: [0, 1].map(() => ({ hip: joint(), knee: joint() })) };
      rig.arms[0].shoulder.position.x = -.3;
      rig.arms[1].shoulder.position.x = .3;
      const mesh = joint();
      mesh.position.set(x, 0, z);
      enemies.push({ mesh, rig, def: CREATURE_DEFS[type], ...ENEMY_TYPES[type],
        faceYaw: 0, walkPhase: 0, spawnT: .4, flashT: 0, baseScale: 1,
        onGround: true, downT: 0, vy: 0, jumpCd: 0 });
    }
    function advance(seconds) {
      for (let i = 0; i < seconds * 50; i++) updateDeathScene(.02);
    }
    function allDancing() {
      return deathScene.dancers.every(({ enemy, target }) => enemy.beat > 0 &&
        Math.hypot(enemy.mesh.position.x - target.x, enemy.mesh.position.z - target.z) <= .15);
    }
  `);
  return run;
}

test('После смерти камера падает, роботы танцуют и сцена продолжает обновляться', () => {
  const run = game();
  run("addRobot('runner', 10, 0); addRobot('chaser', -10, 0); addRobot('tank', 0, 14); addRobot('runner', 0, -8);");
  run('damagePlayer(10)');
  assert.equal(run('state'), 'gameover');
  assert.equal(run('gameoverScreen.classList.values.has("hidden")'), false);
  assert.equal(run('guns[0].visible'), false);
  assert.equal(run('musicStopped'), false);
  run('advance(.4)');
  assert.ok(run('camera.position.y < 1.7 && camera.position.y > .22'));
  run('advance(12)');
  assert.equal(run('camera.position.y'), .22);
  assert.equal(run('allDancing()'), true);
  const beat = run('enemies[0].beat');
  run('advance(.5); damagePlayer(100)');
  assert.ok(run('enemies[0].beat') > beat);
  assert.ok(run('worldTime') > 12);
  assert.equal(run('finalScore.textContent'), 80);
  assert.equal(run('finalTime.textContent'), '45');
  run('resetDeathScene()');
  assert.equal(run('deathScene'), null);
  assert.equal(run('camera.fov'), 75);
});

test('Роботы на арене обходят укрытия по пути к камере', () => {
  const run = game();
  run(`
    crateAABBs.push({ minX: -5, maxX: 5, minZ: -12, maxZ: -8, maxY: 3 });
    for (let i = 0; i < 8; i++) addRobot('runner', i - 4, -20);
    damagePlayer(10);
    advance(25);
  `);
  assert.equal(run('allDancing()'), true);
});

test('На заводе места для танца свободны от стен, машин и других роботов', () => {
  const run = game();
  run(`
    Object.assign(player, { x: 25, z: 24, y: 2 });
    camera.position.set(25, 3.7, 24);
    crateAABBs.push({ minX: 23, maxX: 27, minZ: 22, maxZ: 26, maxY: 2 });
    factory = { floor: { nav: factoryNavigation() } };
    for (let i = 0; i < 12; i++) addRobot(i % 3 === 0 ? 'tank' : 'runner', 12 - i, 18 - i);
    damagePlayer(10);
  `);
  assert.equal(run('deathSpotClear(deathScene.center.x, deathScene.center.z, .35)'), true);
  assert.equal(run('deathScene.dancers.every(({ enemy, target }) => deathSpotClear(target.x, target.z, enemy.radius))'), true);
  assert.equal(run(`deathScene.dancers.every((a, i, all) => all.slice(i + 1).every(b =>
    Math.hypot(a.target.x - b.target.x, a.target.z - b.target.z) >= a.enemy.radius + b.enemy.radius + .45))`), true);
  run('advance(25)');
  assert.equal(run('allDancing()'), true);
});

test('Победа сохраняет обычное окно результатов без сцены смерти', () => {
  const run = game();
  run('gameOver(true)');
  assert.equal(run('resultShown'), true);
  assert.equal(run('deathScene'), null);
  assert.equal(run('musicStopped'), true);
  assert.equal(run('gameoverScreen.classList.values.has("hidden")'), false);
});
