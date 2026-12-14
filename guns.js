'use strict';

/* --------------------------- оружие: модели и переключение --------------------------- */

function buildGun() {
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.45, metalness: 0.6 });

  function addGunParts(group, mx, my, mz) {
    const muzzle = new THREE.Object3D();
    muzzle.position.set(mx, my, mz);
    group.add(muzzle);
    const light = new THREE.PointLight(0xffffff, 0, 7);
    light.position.set(mx, my, mz);
    group.add(light);
    group.userData.muzzle = muzzle;
    group.userData.light = light;
    group.position.set(GUN_POS.x, GUN_POS.y, GUN_POS.z);
    group.visible = false;
    camera.add(group);
    guns.push(group);
  }

  // ШТУРМ — импульсная винтовка
  const rifle = new THREE.Group();
  const neon = new THREE.MeshStandardMaterial({ color: 0x06222b, emissive: 0x00e5ff, emissiveIntensity: 0.9, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.46), dark);
  body.position.set(0, 0, -0.08);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.34), dark);
  barrel.position.set(0, 0.035, -0.4);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.09), dark);
  grip.position.set(0, -0.12, 0.08);
  grip.rotation.x = 0.3;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.02, 0.3), neon);
  strip.position.set(0, 0.05, -0.1);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), neon);
  sight.position.set(0, 0.095, -0.26);
  rifle.add(body, barrel, grip, strip, sight);
  addGunParts(rifle, 0, 0.035, -0.58);

  // ДРОБЬ — помповый, оранжевый насос
  const shotgun = new THREE.Group();
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x2b1606, emissive: 0xff9500, emissiveIntensity: 0.8, roughness: 0.35 });
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.5), dark);
  sb.position.set(0, 0, -0.12);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), dark);
  sBarrel.position.set(0, 0.045, -0.55);
  sBarrel.rotation.x = Math.PI / 2;
  const sPump = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.16), pumpMat);
  sPump.position.set(0, -0.02, -0.5);
  const sGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.09), dark);
  sGrip.position.set(0, -0.12, 0.1);
  sGrip.rotation.x = 0.3;
  shotgun.add(sb, sBarrel, sPump, sGrip);
  addGunParts(shotgun, 0, 0.04, -0.72);

  // СНАЙП — длинный тонкий ствол, фиолетовый прицел
  const sniper = new THREE.Group();
  const violet = new THREE.MeshStandardMaterial({ color: 0x1c0a2b, emissive: 0xa24bff, emissiveIntensity: 0.9, roughness: 0.3 });
  const nb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.44), dark);
  nb.position.set(0, 0, -0.05);
  const nBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.55, 10), dark);
  nBarrel.position.set(0, 0.03, -0.55);
  nBarrel.rotation.x = Math.PI / 2;
  const scope = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.2), violet);
  scope.position.set(0, 0.09, -0.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), violet);
  ring.position.set(0, 0.03, -0.8);
  const nGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.09), dark);
  nGrip.position.set(0, -0.11, 0.08);
  nGrip.rotation.x = 0.3;
  sniper.add(nb, nBarrel, scope, ring, nGrip);
  addGunParts(sniper, 0, 0.03, -0.85);

  applyGunVisual();
}

function applyGunVisual() {
  for (let i = 0; i < guns.length; i++) guns[i].visible = i === weaponIdx && state !== 'menu';
  muzzleMarker = guns[weaponIdx].userData.muzzle;
  muzzleLight = guns[weaponIdx].userData.light;
  muzzleLight.color.setHex(WEAPONS[weaponIdx].color);
}

function switchWeapon(idx) {
  if (idx === weaponIdx || state !== 'playing') return;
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
}

function updateWeaponSlots() {
  weaponSlotEls.forEach((el, i) => el.classList.toggle('active', i === weaponIdx));
}

