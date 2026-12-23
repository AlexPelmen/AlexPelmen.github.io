'use strict';

/* --------------------------- настройки --------------------------- */

const CFG = {
  arenaHalf: 30,        // половина размера арены
  playerSpeed: 11,      // скорость бега
  sprintMult: 1.55,     // множитель скорости (персонаж всегда бежит)
  jumpSpeed: 12.16,     // скорость прыжка (высота ×2)
  doubleJumpSpeed: 8.0, // скорость двойного прыжка (в воздухе)
  enemyJumpSpeed: 13.5, // прыжок врага на ящик, где стоит игрок
  gravity: 24,          // гравитация
  eyeHeight: 1.7,       // высота глаз
  playerRadius: 0.5,    // радиус игрока для столкновений
  mouseSens: 0.0022,    // чувствительность мыши
  maxHp: 100,
  regenDelay: 4,        // сек без урона до начала регенерации
  regenRate: 6,         // HP в секунду
  comboWindow: 3,       // окно комбо (сек)
  maxCombo: 8,
  lowHpThreshold: 50,  // % HP: виньетка
  heartbeatHp: 50,     // % HP: сердцебиение
  fxHp: 50,            // % HP: отсюда плавно растут реверб, гушка, обесцвечивание и трещины
  desatMin: 0.3,       // минимальная насыщенность экрана при низком HP
  dashDist: 9,          // дистанция рывка (Shift)
  dashTime: 0.25,       // длительность рывка (сек)
  maxEnergy: 4, energyInterval: 3,
  grabCost: 3, grabReach: 4.5,
  initialDebt: 200000,
  prices: { runner: 50, chaser: 100, tank: 500, boss: 10000 },
  dashKnock: 7,         // отбрасывание врага рывком
  dashDamage: 15,       // базовый урон роботам, сбитым рывком
  dashIframe: 0.6,      // окно неуязвимости: рывок + короткое время после
  dashFov: 116,         // FOV во время рывка — сильный эффект стремления
};

const ENEMY_TYPES = {
  runner: { hp: 45,  speed: 8.5, radius: 0.65, dmg: 8,  score: 100, color: 0xff2255 },
  chaser: { hp: 80,  speed: 6.0, radius: 0.85, dmg: 14, score: 150, color: 0xff9500 },
  tank:   { hp: 240, speed: 3.6, radius: 1.5,  dmg: 26, score: 400, color: 0xa24bff },
};

const CREATURE_DEFS = {
  runner: { torso: [0.49, 0.50, 0.45], hipY: 0.68, legLen: 0.68, legThick: 0.15, armLen: 0.68, armThick: 0.13, lean: 0.11, strideAmp: 0.8, bob: 0.055 },
  chaser: { torso: [0.55, 0.62, 0.53], hipY: 1.05, legLen: 1.05, legThick: 0.18, armLen: 0.85, armThick: 0.16, lean: 0.09, strideAmp: 0.75, bob: 0.06 },
  tank:   { torso: [0.80, 0.75, 0.74], hipY: 0.90, legLen: 0.90, legThick: 0.27, armLen: 1.10, armThick: 0.24, lean: 0.07, strideAmp: 0.65, bob: 0.07 },
};

const WEAPONS = [
  { name: 'ШТУРМ', dmg: 25,  interval: 0.105, mag: 30, reserveLimit: 150, reload: 1.35, spread: 0.028, pellets: 1, auto: true,  recoil: 2.0, shake: 0,    color: 0x00e5ff, snd: 'rifle' },
  { name: 'ДРОБЬ', dmg: 84,  interval: 0.8,   mag: 6,  reserveLimit: 30, reload: 2.1,  spread: 0.24,  pellets: 8, auto: false, recoil: 5.5, viewKick: 10, pushBack: 2.4, shake: 0.28, color: 0xff9500, snd: 'shotgun' },
  { name: 'СНАЙП', startingReserve: 40, dmg: 260, interval: 1.05,  mag: 10, reserveLimit: 50, reload: 1.9,  spread: 0.005, pellets: 1, auto: false, recoil: 7.0, viewKick: 13, pushBack: 3.3, shake: 0.4,  color: 0xa24bff, snd: 'sniper', pierce: 5 },
  { name: 'ПИСТОЛЕТ', dmg: 16, interval: 0.24, mag: 12, reserveLimit: Infinity, reload: 1.1, spread: 0.012, pellets: 1, auto: false, recoil: 1.6, shake: 0.03, color: 0x39ff88, snd: 'pistol', hitsToKill: { runner: 3 } },
];

function reserveCapacity(weapon) {
  return weapon.reserveLimit;
}

const BOSS = { hp: 1500, speed: 4.2, radius: 2.6, dmg: 30, score: 3000, color: 0xff1744 };

