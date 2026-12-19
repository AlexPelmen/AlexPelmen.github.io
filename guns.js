'use strict';

/* --------------------------- оружие: модели и переключение --------------------------- */

const FLASH_DURATION = 0.075;

function makeFlashTexture() {
  return paintedSurface(128, ctx => {
    ctx.translate(64, 64);
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    bloom.addColorStop(0, '#fff');
    bloom.addColorStop(0.18, '#ffffffda');
    bloom.addColorStop(0.45, '#ffffff45');
    bloom.addColorStop(1, '#ffffff00');
    ctx.fillStyle = bloom;
    ctx.fillRect(-64, -64, 128, 128);
    ctx.fillStyle = '#ffffffbe';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(0, i % 2 ? 31 : 58);
      ctx.lineTo(5, 0);
      ctx.fill();
    }
  });
}

function updateGunDisplay() {
  const { display } = guns[weaponIdx].userData;
  if (display.userData.ammo === mag) return;
  display.userData.ammo = mag;
  const map = display.material.map;
  const ctx = map.image.getContext('2d');
  ctx.fillStyle = '#060b15';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#' + WEAPONS[weaponIdx].color.toString(16).padStart(6, '0');
  ctx.font = 'bold 84px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(mag).padStart(2, '0'), 64, 87);
  const bars = Math.ceil(10 * mag / WEAPONS[weaponIdx].mag);
  for (let i = 0; i < 10; i++) {
    if (i === bars) ctx.fillStyle = '#233049';
    ctx.fillRect(5 + i * 12, 100, 9, 12);
  }
  map.needsUpdate = true;
}

function updateMuzzleFlash(dt) {
  const { flare } = guns[weaponIdx].userData;
  // Первый кадр всегда с полной яркостью, даже при длинном шаге симуляции.
  const power = muzzleFlashT / FLASH_DURATION;
  muzzleLight.intensity = 4.6 * power;
  flare.visible = power > 0;
  if (flare.visible) {
    flare.material.opacity = power;
    flare.scale.setScalar(0.22 + 0.26 * power);
    muzzleFlashT = Math.max(0, muzzleFlashT - dt);
  }
}

function buildGun() {
  const flash = makeFlashTexture();

  function addGunParts(index, my, mz) {
    const group = new THREE.Group();
    group.add(makeGunModel(index));

    const display = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.064),
      new THREE.MeshBasicMaterial({ color: 0x838383, map: paintedSurface(128, () => {}) }));
    display.position.set(0, 0.017, 0.147);
    group.add(display);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, my, mz);
    group.add(muzzle);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flash, color: WEAPONS[index].color, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    flare.visible = false;
    muzzle.add(flare);
    const light = new THREE.PointLight(WEAPONS[index].color, 0, 11.5);
    // Свет ближе к камере, чтобы не проходить сквозь стену в упор.
    light.position.set(-0.1, 0.11, 0.16);
    group.add(light);
    Object.assign(group.userData, { muzzle, light, flare, display });
    group.position.set(GUN_POS.x, GUN_POS.y, GUN_POS.z);
    group.visible = false;
    camera.add(group);
    guns.push(group);
  }

  addGunParts(0, 0.035, -0.58);
  addGunParts(1, 0.04, -0.72);
  addGunParts(2, 0.03, -0.85);
  addGunParts(3, 0.045, -0.36);

  applyGunVisual();
}

function applyGunVisual() {
  for (let i = 0; i < guns.length; i++) guns[i].visible = i === weaponIdx && weaponAvailable(i) && state !== 'menu';
  muzzleMarker = guns[weaponIdx].userData.muzzle;
  muzzleLight = guns[weaponIdx].userData.light;
  muzzleFlashT = 0;
  updateMuzzleFlash(0);
  updateGunDisplay();
}

function switchWeapon(idx) {
  if (idx === weaponIdx || !weaponAvailable(idx) || finisher) return;
  if (state !== 'playing' && state !== 'machining') return;
  mags[weaponIdx] = mag;
  weaponIdx = idx;
  mag = mags[idx];
  reloading = false;
  reloadT = 0;
  reloadWrapEl.classList.add('hidden');
  reloadBarEl.style.width = '0%';
  firedThisPress = false;
  switchT = 0.22;
  applyGunVisual();
  updateWeaponSlots();
  hudCache.ammo = -1;
  Snd.weaponSwitch();
  if (!mag) startReload();
}

function updateWeaponSlots() {
  weaponSlotEls.forEach((slot, index) => {
    slot.hidden = !weaponAvailable(index);
    slot.classList.toggle('active', index === weaponIdx);
  });
}

function cycleWeapon(step) {
  if (!weaponAvailable(weaponIdx)) return;
  let index = weaponIdx;
  do {
    index = (index + step + WEAPONS.length) % WEAPONS.length;
  } while (!weaponAvailable(index));
  switchWeapon(index);
}

