'use strict';

const PISTOL_SLOT = 3;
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
  const control = factory?.floor?.lathe?.control;
  return craftedWeapon === null && !!control && withinReach(control, 2.4);
}

function tryOpenLathe() {
  if (dashT > 0 || !latheInReach()) return false;
  state = 'crafting';
  firing = false;
  for (const key in keys) keys[key] = false;
  RobotAudio.stop();
  RoomAudio.stop();
  latheDialog.showModal();
  if (document.pointerLockElement) document.exitPointerLock();
  return true;
}

function closeLathe() {
  latheDialog.close();
  returnFromLathe();
  if (state === 'paused') requestLock();
}

function returnFromLathe() {
  state = 'playing';
  if (document.pointerLockElement !== container) pauseGame(false);
}

function receiveLatheWeapon(index) {
  const weapon = WEAPONS[index];
  craftedWeapon = index;
  mags[index] = weapon.mag;
  reserves[index] = reserveCapacity(weapon);
  switchWeapon(index);
  returnFromLathe();
}

latheDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeLathe();
});

latheDialog.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || state !== 'crafting') return;
  if (button.dataset.weapon !== undefined) return startLatheOperation(Number(button.dataset.weapon));
  closeLathe();
});
