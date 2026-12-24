'use strict';

const PISTOL_SLOT = 3;
const LATHE_REACH = 3.6;
const latheDialog = document.getElementById('lathe-dialog');
let craftedWeapon = null;

function resetAmmo() {
  craftedWeapon = null;
  for (const [index, weapon] of WEAPONS.entries()) {
    const available = weaponAvailable(index);
    mags[index] = available ? weapon.mag : 0;
    reserves[index] = available ? startingReserves[index] : 0;
  }
  weaponIdx = mode === 'escape' ? PISTOL_SLOT : 0;
  mag = mags[weaponIdx];
}

function weaponAvailable(index) {
  return mode === 'arena' || (index === PISTOL_SLOT && progress.pistol) || index === craftedWeapon;
}

function latheInReach() {
  const lathe = factory?.floor?.lathe;
  if (craftedWeapon !== null || !lathe) return false;
  if (!lathe.bounds) return withinReach(lathe.control, LATHE_REACH);
  const { min, max } = lathe.bounds;
  const x = clamp(player.x, min.x, max.x), z = clamp(player.z, min.z, max.z);
  const dx = player.x - x, dz = player.z - z;
  const distance = Math.hypot(dx, dz);
  if (distance > LATHE_REACH) return false;
  // Луч заканчивается перед ближайшей гранью, чтобы корпус станка не перекрывал доступ к самому себе.
  const gap = Math.min(.04, distance) / (distance || 1);
  return withinReach(tmpV3.set(x + dx * gap, lathe.control.y, z + dz * gap), LATHE_REACH);
}

function tryOpenLathe() {
  if (dashT > 0 || !latheInReach() || stationCombatActive(factory.floor)) return false;
  startLatheOperation();
  return true;
}

function closeLathe() {
  latheDialog.close();
  cancelLatheOperation();
  if (document.pointerLockElement !== container) requestLock();
}

function receiveLatheWeapon(index) {
  const weapon = WEAPONS[index];
  craftedWeapon = index;
  mags[index] = weapon.mag;
  reserves[index] = reserveCapacity(weapon);
  switchWeapon(index);
}

latheDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeLathe();
});

latheDialog.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || state !== 'machining' || !latheDialog.open) return;
  if (button.dataset.weapon !== undefined) return startLatheCut(Number(button.dataset.weapon));
  closeLathe();
});

function beginMachineView() {
  state = 'machining';
  firing = false;
  for (const key in keys) keys[key] = false;
  RobotAudio.stop();
  RoomAudio.stop();
  guns[weaponIdx].visible = false;
  document.getElementById('crosshair').hidden = true;
  missionUI.use.textContent = '';
  if (factory.floor.tutorial) tutorialPanel.hidden = true;
  return { position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov };
}

function endMachineView() {
  gripHand.visible = false;
  document.getElementById('crosshair').hidden = false;
  state = 'playing';
  if (document.pointerLockElement !== container) pauseGame(false);
  applyGunVisual();
  updateMission(factory.floor);
}

function onLatheChoice(floor) {
  endTutorial(floor);
  if (document.pointerLockElement !== container) requestLock();
}
