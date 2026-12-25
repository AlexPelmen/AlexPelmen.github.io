'use strict';

/* --------------------------- состояние --------------------------- */

let state = 'menu'; // menu | loading | playing | paused | admin | machining | gameover

// игрок
let yaw = 0, pitch = 0;
const player = { x: 0, y: 0, z: 10, vy: 0, onGround: true, airJumps: 0, kx: 0, kz: 0, isMoving: false };

// бой
let hp = CFG.maxHp;
let weaponIdx = 0, switchT = 0, firedThisPress = false;
const mags = WEAPONS.map(w => w.mag);
const startingReserves = WEAPONS.map(w => Math.min(w.startingReserve ?? Infinity, reserveCapacity(w)));
const reserves = startingReserves.slice();
let mag = mags[0];
let reloading = false, reloadT = 0, reloadDuration = 0;
let firing = false, fireT = 0, recoil = 0;
let muzzleFlashT = 0;
let walkT = 0;
let dashT = 0, dashIFrameT = 0;
let throwBack = null;
let dashDX = 0, dashDZ = 0; // направление рывка

// прогресс
let score = 0, kills = 0, wave = 0, elapsed = 0;
let combo = 0, comboT = 0;
let timeSinceDamage = 99;

// волны
let waveActive = false, waveBreakT = 0, toSpawn = 0, spawnT = 0;

// эффекты
let shake = 0, dmgFlash = 0, hitmarkerT = 0, lastVigOp = -1, heartBeatT = 0, screenSat = 1;

// сущности
const enemies = [];
const enemyMeshes = [];
const particles = [];
const tracers = [];
const projectiles = [];
let bossRef = null;

// ввод
const keys = {};
let menuAngle = 0;
let lastTime = performance.now();

/* --------------------------- DOM --------------------------- */

const container = document.getElementById('game-container');
const scoreEl = document.getElementById('score-value');
const comboEl = document.getElementById('combo-value');
const waveEl = document.getElementById('wave-value');
const enemiesEl = document.getElementById('enemies-value');
const bannerEl = document.getElementById('wave-banner');
const healthBarEl = document.getElementById('health-bar');
const healthValueEl = document.getElementById('health-value');
const ammoEl = document.getElementById('ammo-value');
const reserveEl = document.getElementById('ammo-reserve');
const finishHint = document.getElementById('finish-hint');
const reloadWrapEl = document.getElementById('reload-wrap');
const reloadBarEl = document.getElementById('reload-bar');
const damageVigEl = document.getElementById('damage-vignette');
const lowhpVigEl = document.getElementById('lowhp-vignette');
const popupsEl = document.getElementById('score-popups');
const hitmarkerEl = document.getElementById('hitmarker');
const startScreen = document.getElementById('start-screen');
const loadingScreen = document.getElementById('loading-screen');
const loadingStepEl = document.getElementById('loading-step');
const loadingBarEl = document.getElementById('loading-bar');
const startBtn = document.getElementById('start-btn');
const progressionCheckbox = document.getElementById('progression-enabled');
const pauseScreen = document.getElementById('pause-screen');
const pauseHint = document.getElementById('pause-hint');
const gameoverScreen = document.getElementById('gameover-screen');
const finalScore = document.getElementById('final-score');
const finalWave = document.getElementById('final-wave');
const finalKills = document.getElementById('final-kills');
const finalTime = document.getElementById('final-time');
const restartBtn = document.getElementById('restart-btn');
const weaponSlotEls = Array.prototype.slice.call(document.querySelectorAll('.weapon-slot'));
const bossHudEl = document.getElementById('boss-hud');
const bossBarEl = document.getElementById('boss-bar');

const hudCache = { score: -1, wave: -1, enemies: -1, combo: -1, hp: -1, ammo: -1, low: null, boss: -1, sat: -1, slow: false };

