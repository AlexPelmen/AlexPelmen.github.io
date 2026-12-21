'use strict';

const stage = document.getElementById('stage');
const scene = new THREE.Scene();
const obstacleMeshes = [], crateAABBs = [];
const renderer = new THREE.WebGLRenderer({ antialias: true });
const camera = new THREE.PerspectiveCamera(54, 1, .10, 130);
const canvas = renderer.domElement;
const exhibits = [], keys = new Set();
const orbit = { azimuth: .53, elevation: .27, distance: 12 };
const walk = { yaw: 0, pitch: 0 };
let selected, mode = 'orbit', dragging = false;
stage.prepend(canvas);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
scene.background = new THREE.Color(0x243341);
scene.fog = new THREE.Fog(0x243341, 37, 100);
scene.add(new THREE.HemisphereLight(0xd3e7f2, 0x4c485b, .94));
for (const [color, intensity, x, y, z] of [[0xffebcc, .8, 6, 12, 9], [0x93dfff, .36, -8, 6, -7]]) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(x, y, z);
  scene.add(light);
}

function standHall() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), new THREE.MeshPhongMaterial({ color: 0x374855 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new THREE.GridHelper(64, 64, 0x637c8d, 0x465b68);
  grid.position.y = .008;
  scene.add(grid);
  const kit = factoryKit();
  for (const side of [-1, 1]) {
    kit.box(0x50687b, side * 31, 7.92, 0, .35, .16, 62);
    kit.box(0x50687b, 0, 7.92, side * 31, 62, .16, .35);
    for (let i = -30; i <= 30; i += 10) {
      kit.box(0x526a7c, side * 31, 4, i, .28, 8, .28);
      kit.box(0x526a7c, i, 4, side * 31, .28, 8, .28);
    }
  }
  kit.finish();
  scene.add(kit.root);
}

// Рост и положение глаз совпадают с масштабом игрока в цехе.
function standMannequin({ box, tube, ball, taper }, x, z) {
  const clothes = 0x445667, boots = 0x242b33, vest = 0xe7a93e, skin = 0xcaa88b;
  for (const s of [-1, 1]) {
    box(boots, x + s * .13, .075, z + .035, .20, .15, .31);
    tube(clothes, x + s * .13, .48, z, .19, .69, .21);
    ball(clothes, x + s * .27, 1.38, z, .20, .25, .21);
    tube(clothes, x + s * .32, 1.13, z, .14, .43, .16, false, 0, 0, s * .13);
    ball(skin, x + s * .35, .87, z, .13, .19, .14);
  }
  box(clothes, x, .84, z, .43, .20, .28);
  taper(vest, x, 1.19, z, .48, .54, .31, false, 0, 0, Math.PI);
  box(0xe4e9e2, x, 1.16, z + .16, .37, .055, .025);
  box(0xe4e9e2, x, 1.30, z + .16, .40, .045, .025);
  tube(skin, x, 1.49, z, .14, .12, .14);
  ball(skin, x, CFG.eyeHeight - .015, z, .27, .29, .25);
  box(boots, x, CFG.eyeHeight, z + .12, .17, .044, .035);
  ball(vest, x, 1.79, z, .32, .14, .30);
  tube(vest, x, 1.76, z, .34, .035, .32);
}

function makeExhibit(shop, names, i) {
  const key = shopKeys[shop.skill];
  const { w, d, h } = key === 'machine' ? { w: 7.2, d: 3, h: 3.32 } : REWARD_MACHINE_SIZES[key];
  const name = names[key]?.name || shop.name;
  const x = (i % 4 - 1.5) * 13, z = (Math.floor(i / 4) - 1.5) * 13;
  const kit = factoryKit();
  const lathe = key === 'machine' ? buildLathe(kit) : null;
  const motions = lathe ? [] : buildRewardMachine(kit, key, name, 0, 0, shop.color);
  const mannequin = kit.movingGroup(w / 2 + .76, 0, d / 2 + .20);
  standMannequin(mannequin, w / 2 + .76, d / 2 + .20);
  kit.finish();
  kit.root.position.set(x, 0, z);
  scene.add(kit.root);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'machine-item';
  button.textContent = name;
  button.style.setProperty('--machine-color', '#' + shop.color.toString(16).padStart(6, '0'));
  document.getElementById('machine-list').append(button);
  const item = { key, name, x, z, w, d, h, root: kit.root, button, lathe, motions, mannequin: mannequin.group, data: names[key] };
  button.addEventListener('click', () => selectExhibit(item));
  exhibits.push(item);
}

function updateOrbit() {
  const { x, z, h } = selected;
  const { azimuth, elevation, distance } = orbit;
  const radius = Math.cos(elevation) * distance;
  const focusY = h * .44;
  camera.position.set(x + Math.sin(azimuth) * radius, focusY + Math.sin(elevation) * distance,
    z + Math.cos(azimuth) * radius);
  camera.lookAt(x + .60, focusY, z + .18);
}

function selectExhibit(item) {
  selected = item;
  const meters = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  document.getElementById('machine-name').textContent = item.name;
  document.getElementById('machine-size').textContent = `${meters(item.w)} × ${meters(item.d)} × ${meters(item.h)} м`;
  for (const exhibit of exhibits) exhibit.button.setAttribute('aria-current', String(exhibit === item));
  setView(mode);
}

function setView(next) {
  if (!selected) return;
  mode = next;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  keys.clear();
  for (const exhibit of exhibits) exhibit.root.visible = next === 'walk' || exhibit === selected;
  document.getElementById('orbit-mode').setAttribute('aria-pressed', String(mode === 'orbit'));
  document.getElementById('walk-mode').setAttribute('aria-pressed', String(mode === 'walk'));
  document.getElementById('stand-crosshair').hidden = mode !== 'walk';
  document.getElementById('view-hint').textContent = mode === 'orbit'
    ? 'Перетаскивание — поворот · Колесо — приближение'
    : 'Клик — обзор мышью · WASD — идти · Shift — быстрее · Esc — освободить курсор';
  canvas.style.cursor = mode === 'orbit' ? 'grab' : 'crosshair';
  camera.fov = mode === 'orbit' ? 54 : 75;
  camera.updateProjectionMatrix();
  if (mode === 'orbit') {
    orbit.azimuth = .53;
    orbit.elevation = .27;
    orbit.distance = Math.max(6.6, 1.95 * selected.h, 1.68 * selected.w / Math.min(1, camera.aspect));
    updateOrbit();
  } else {
    camera.position.set(selected.x, CFG.eyeHeight, selected.z + selected.d / 2 + Math.max(3, selected.w * .66));
    walk.yaw = walk.pitch = 0;
    camera.rotation.set(0, 0, 0, 'YXZ');
  }
}

function walkAllowed(x, z) {
  return Math.abs(x) < 30.5 && Math.abs(z) < 30.5 && exhibits.every(e =>
    Math.abs(x - e.x) > e.w / 2 + CFG.playerRadius || Math.abs(z - e.z) > e.d / 2 + CFG.playerRadius);
}

canvas.addEventListener('pointerdown', e => {
  if (mode !== 'orbit' || e.button !== 0) return;
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
canvas.addEventListener('pointermove', e => {
  if (!dragging || mode !== 'orbit') return;
  orbit.azimuth -= e.movementX * .007;
  orbit.elevation = THREE.MathUtils.clamp(orbit.elevation + e.movementY * .006, -.06, 1.24);
  updateOrbit();
});
canvas.addEventListener('wheel', e => {
  if (mode !== 'orbit') return;
  e.preventDefault();
  orbit.distance = THREE.MathUtils.clamp(orbit.distance * Math.exp(e.deltaY * .001), 2.7, 32);
  updateOrbit();
}, { passive: false });
canvas.addEventListener('click', () => {
  if (mode === 'walk' && document.pointerLockElement !== canvas) canvas.requestPointerLock();
});
document.addEventListener('mousemove', e => {
  if (mode !== 'walk' || document.pointerLockElement !== canvas) return;
  walk.yaw -= e.movementX * CFG.mouseSens;
  walk.pitch = THREE.MathUtils.clamp(walk.pitch - e.movementY * CFG.mouseSens, -1.5, 1.5);
  camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
});
document.addEventListener('keydown', e => {
  if (mode === 'walk' && document.pointerLockElement === canvas) keys.add(e.code);
});
document.addEventListener('keyup', e => keys.delete(e.code));
document.addEventListener('pointerlockchange', () => keys.clear());
window.addEventListener('blur', () => keys.clear());
document.getElementById('orbit-mode').addEventListener('click', () => setView('orbit'));
document.getElementById('walk-mode').addEventListener('click', () => setView('walk'));

function resizeStand() {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resizeStand).observe(stage);
resizeStand();

let previousTime = performance.now();
function animateStand(time) {
  const dt = Math.min(.05, (time - previousTime) / 1000);
  previousTime = time;
  if (mode === 'walk' && document.pointerLockElement === canvas) {
    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7 : 3.7) * dt / (Math.hypot(forward, strafe) || 1);
    const dx = (strafe * Math.cos(walk.yaw) - forward * Math.sin(walk.yaw)) * speed;
    const dz = (-forward * Math.cos(walk.yaw) - strafe * Math.sin(walk.yaw)) * speed;
    const { x, z } = camera.position;
    if (walkAllowed(x + dx, z)) camera.position.x += dx;
    if (walkAllowed(camera.position.x, z + dz)) camera.position.z += dz;
  }
  if (mode === 'preview') updatePreview(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animateStand);
}

async function initStand() {
  let names = {};
  try {
    const response = await fetch('settings.json');
    if (response.ok) names = (await response.json()).machines;
  } catch (error) { console.info('Используем названия цехов', error); }
  standHall();
  SHOPS.filter(shop => shopKeys[shop.skill] && shop.skill !== 'bounce').forEach((shop, i) => makeExhibit(shop, names, i));
  selectExhibit(exhibits.find(e => e.key === 'machine'));
  requestAnimationFrame(animateStand);
}
initStand();
