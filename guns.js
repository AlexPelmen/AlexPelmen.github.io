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
  const gun = guns[weaponIdx];
  const { flare } = gun.userData;
  // Первый кадр всегда с полной яркостью, даже при длинном шаге симуляции.
  const power = muzzleFlashT / FLASH_DURATION;
  muzzleLight.intensity = gun.visible ? 4.6 * power : 0;
  flare.visible = power > 0;
  if (flare.visible) {
    muzzleLight.position.set(-0.1, 0.11, 0.16).applyEuler(gun.rotation).add(gun.position);
    flare.material.opacity = power;
    flare.scale.setScalar(0.22 + 0.26 * power);
    muzzleFlashT = Math.max(0, muzzleFlashT - dt);
  }
}

function buildGun() {
  const flash = makeFlashTexture();
  // Постоянный источник света сохраняет одинаковый набор шейдеров при захвате и смене оружия.
  muzzleLight = new THREE.PointLight(0xffffff, 0, 11.5);
  camera.add(muzzleLight);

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
    // Направленный луч от оружия вперёд: повторяет покачивание пушки и гаснет сам, когда группа скрыта.
    const beam = new THREE.SpotLight(WEAPONS[index].color, 2.2, 30, .8, .7, 1);
    beam.position.set(0, my, mz);
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, my, mz - 12);
    beam.target = beamTarget;
    group.add(beam);
    group.add(beamTarget);
    Object.assign(group.userData, { muzzle, flare, display, beam });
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
  for (let i = 0; i < guns.length; i++) guns[i].visible = i === weaponIdx && weaponAvailable(i) && state !== 'menu' && state !== 'machining';
  const gun = guns[weaponIdx];
  gun.position.copy(GUN_POS);
  gun.rotation.set(0, 0, 0);
  muzzleMarker = gun.userData.muzzle;
  muzzleLight.color.setHex(WEAPONS[weaponIdx].color);
  for (let i = 0; i < guns.length; i++) guns[i].userData.beam.color.setHex(WEAPONS[i].color);
  muzzleFlashT = 0;
  updateMuzzleFlash(0);
  updateGunDisplay();
}

const RELOAD_RETURN = .74;

function reloadProgress() {
  return 1 - Math.max(0, reloadT) / reloadDuration;
}

function updateReload(dt) {
  const before = reloadProgress();
  reloadT -= dt;
  const progress = reloadProgress();
  const reached = phase => before < phase && progress >= phase;
  if (reached(.05)) Snd.reloadMove(reloadDuration);
  if (reached(.36)) Snd.reloadMagazine(reloadDuration, false);
  if (reached(.60)) Snd.reloadMagazine(reloadDuration, true);
  if (reached(RELOAD_RETURN)) Snd.reloadMove(reloadDuration, true);
  reloadBarEl.style.width = (progress * 100).toFixed(1) + '%';
  if (reloadT <= 0) completeReload();
}

function poseReload(gun) {
  const progress = reloadProgress();
  const smooth = THREE.MathUtils.smoothstep;
  // Подъём дула, уход вправо, затем резкий возврат с небольшим кивком.
  const lift = smooth(progress, 0, .15) * (1 - smooth(progress, .81, .94));
  const swing = smooth(progress, 0, .33) * (1 - smooth(progress, RELOAD_RETURN, .91));
  const settle = Math.sin(Math.PI * smooth(progress, .90, 1));
  const horizontal = camera.aspect * Math.tan(camera.fov * Math.PI / 360);
  const offscreen = .35 + 1.05 * horizontal;
  gun.position.x += (offscreen - GUN_POS.x) * swing;
  gun.position.y += .035 * lift - .025 * settle;
  gun.position.z -= .04 * lift;
  gun.rotation.set(1.13 * lift - .13 * settle, -.14 * swing, -.18 * lift + .05 * settle);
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

