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
  orbChance: 0.18,      // шанс дропнуть сферу здоровья
  orbHeal: 25,
  orbLife: 12,
  lowHpThreshold: 30,
  dashDist: 9,          // дистанция рывка (Shift)
  dashTime: 0.25,       // длительность рывка (сек)
  dashCd: 3,            // восстановление рывка (сек)
  dashKnock: 7,         // отбрасывание врага рывком
  dashIframe: 0.6,      // окно неуязвимости: рывок + короткое время после
  dashFov: 116,         // FOV во время рывка — сильный эффект стремления
};

const ENEMY_TYPES = {
  runner: { hp: 45,  speed: 8.5, radius: 0.65, dmg: 8,  score: 100, color: 0xff2255 },
  chaser: { hp: 80,  speed: 6.0, radius: 0.85, dmg: 14, score: 150, color: 0xff9500 },
  tank:   { hp: 240, speed: 3.6, radius: 1.5,  dmg: 26, score: 400, color: 0xa24bff },
};

const CREATURE_GEO = {
  ball: new THREE.SphereGeometry(1, 14, 10),
  limb: new THREE.CylinderGeometry(0.5, 0.38, 1, 8),
  foot: new THREE.BoxGeometry(1, 1, 1),
  spike: new THREE.ConeGeometry(0.5, 1, 6),
};

const CREATURE_DEFS = {
  runner: { torso: [0.42, 0.50, 0.70], headR: 0.24, hipY: 0.92, legLen: 0.92, legThick: 0.15, armLen: 0.68, armThick: 0.12, lean: 0.38, strideAmp: 0.9, bob: 0.07, spikes: 0 },
  chaser: { torso: [0.55, 0.62, 0.80], headR: 0.30, hipY: 1.05, legLen: 1.05, legThick: 0.20, armLen: 0.85, armThick: 0.16, lean: 0.14, strideAmp: 0.75, bob: 0.06, spikes: 0 },
  tank:   { torso: [0.80, 0.75, 1.05], headR: 0.34, hipY: 1.15, legLen: 1.15, legThick: 0.30, armLen: 1.10, armThick: 0.24, lean: 0.10, strideAmp: 0.65, bob: 0.07, spikes: 2 },
};

const WEAPONS = [
  { name: 'ШТУРМ', dmg: 25,  interval: 0.105, mag: 30, reload: 1.35, spread: 0.028, pellets: 1, auto: true,  recoil: 2.0, shake: 0,    color: 0x00e5ff, snd: 'rifle' },
  { name: 'ДРОБЬ', dmg: 84,  interval: 0.8,   mag: 6,  reload: 2.1,  spread: 0.24,  pellets: 8, auto: false, recoil: 5.5, shake: 0.28, color: 0xff9500, snd: 'shotgun' },
  { name: 'СНАЙП', dmg: 260, interval: 1.05,  mag: 5,  reload: 1.9,  spread: 0.005, pellets: 1, auto: false, recoil: 7.0, shake: 0.4,  color: 0xa24bff, snd: 'sniper', pierce: 5 },
];

const BOSS = { hp: 1500, speed: 4.2, radius: 2.6, dmg: 30, score: 3000, color: 0xff1744 };

