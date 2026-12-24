'use strict';

// Замедление времени при удержании правой кнопки мыши: время ×1/6, экран обесцвечивается.
const SLOWMO_FACTOR = 6;
let slowmoActive = false;
let slowTarget = null;

const slowOutlines = [];
const slowOutlineMat = new THREE.MeshBasicMaterial({
  color: 0xffffff, side: THREE.BackSide, transparent: true, depthWrite: false,
});
const slowVec = new THREE.Vector3();
const slowQuat = new THREE.Quaternion();
const slowScale = new THREE.Vector3();

// Подсказка 'E' под прицелом.
const slowHint = document.createElement('div');
slowHint.textContent = 'E';
Object.assign(slowHint.style, {
  position: 'fixed', left: '50%', top: 'calc(50% + 44px)',
  transform: 'translateX(-50%)', pointerEvents: 'none',
  font: '700 22px/1 monospace', color: '#fff',
  textShadow: '0 0 8px #fff, 0 0 18px #fff',
  display: 'none', zIndex: 20,
});
document.body.appendChild(slowHint);

function activateSlowmo() {
  if (slowmoActive || state !== 'playing' || finisher || throwBack || factoryLocked()) return;
  slowmoActive = true;
  Snd.slowDrone(true);
}

function deactivateSlowmo() {
  slowmoActive = false;
  Snd.slowDrone(false);
  clearSlowOutline();
}

function clearSlowOutline() {
  for (const entry of slowOutlines) scene.remove(entry.outline);
  slowOutlines.length = 0;
  slowTarget = null;
  slowHint.style.display = 'none';
}

function buildOutline(enemy) {
  enemy.mesh.updateWorldMatrix(true, true);
  enemy.mesh.traverse((m) => {
    if (!m.isMesh) return;
    const o = new THREE.Mesh(m.geometry, slowOutlineMat);
    o.raycast = () => {}; // контур не должен перехватывать лучи прицела
    scene.add(o);
    slowOutlines.push({ mesh: m, outline: o });
  });
}

function syncOutline(entry) {
  const m = entry.mesh, o = entry.outline;
  m.updateWorldMatrix(true, false);
  m.matrixWorld.decompose(slowVec, slowQuat, slowScale);
  o.position.copy(slowVec);
  o.quaternion.copy(slowQuat);
  o.scale.copy(slowScale).multiplyScalar(1.08);
}

function updateSlowmo() {
  if (!slowmoActive) return;
  const target = finishTarget();
  if ((target?.enemy ?? null) !== slowTarget) {
    clearSlowOutline();
    if (target) {
      slowTarget = target.enemy;
      buildOutline(slowTarget);
    }
  }
  if (!slowTarget) return;
  for (const entry of slowOutlines) syncOutline(entry);
  // При нехватке энергии контур и подсказка подсветка слабее.
  const weak = runResources.energy < actionCost(target.grab);
  slowOutlineMat.opacity = weak ? .35 : 1;
  slowHint.style.opacity = weak ? '.45' : '1';
  slowHint.style.display = 'block';
}