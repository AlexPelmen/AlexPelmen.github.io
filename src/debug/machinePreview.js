'use strict';

// Стенд использует игровые модели и операции без записи наград в забег.
const rewardDialog = document.getElementById('preview-choice');
const latheDialog = rewardDialog;
const phaseLabel = document.getElementById('phase');
const previewButton = document.getElementById('run-preview');
const slowMotion = document.getElementById('slow-motion');
const tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const particles = [];
const Snd = { init() {}, tone() {}, latheCycle() {} };
let factory, previousMode, previousPose;
gripHand = makeLeftHand(false);
gripHand.visible = false;
scene.add(gripHand);
initParticles();

function beginMachineView() {
  return { position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov };
}

function endMachineView() {
  gripHand.visible = false;
  mode = previousMode;
  selected.mannequin.visible = true;
  selected.root.position.set(selected.x, 0, selected.z);
  for (const item of exhibits) item.root.visible = mode === 'walk' || item === selected;
  camera.position.copy(previousPose.position);
  camera.quaternion.copy(previousPose.rotation);
  camera.fov = previousPose.fov;
  stage.classList.remove('active');
  document.querySelector('aside').inert = false;
  resizeStand();
  previewButton.focus({ preventScroll: true });
}

function launchPreview() {
  if (!selected || mode === 'preview') return;
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear();
  previousMode = mode;
  previousPose = beginMachineView();
  mode = 'preview';
  document.querySelector('aside').inert = true;
  stage.classList.add('active');
  resizeStand();
  for (const item of exhibits) item.root.visible = item === selected;
  const { root, lathe, motions, key, name, data, d } = selected;
  selected.mannequin.visible = false;
  root.position.set(0, 0, 0);
  factory = { floor: { lathe, kit: { root } } };
  camera.position.set(0, CFG.eyeHeight, d / 2 + 3.5);
  camera.rotation.set(0, 0, 0);
  camera.fov = 75;
  camera.updateProjectionMatrix();
  document.getElementById('preview-title').textContent = name;
  const options = document.getElementById('options');
  options.replaceChildren();
  const choices = lathe ? WEAPONS.slice(0, 3) : data?.effects?.slice(0, 3);
  (choices?.length ? choices : [{ name: 'Завершить работу' }]).forEach((choice, i) => {
    const button = document.createElement('button');
    button.textContent = choice.name;
    button.onclick = () => lathe ? startLatheCut(i) : rewardDialog.close();
    options.append(button);
  });
  if (lathe) startLatheOperation();
  else startStationOperation({ x: 0, z: 0, key, motions, data: data || {}, lamp: {} });
}

function offerChoice() { rewardDialog.showModal(); }
function specialMachine() { rewardDialog.showModal(); }
function onLatheChoice() {}
function receiveLatheWeapon() {
  selected.lathe.stock.visible = true;
  selected.lathe.stock.scale.setScalar(1);
}

function updatePreview(dt) {
  if (slowMotion.checked) dt *= .25;
  const operation = latheOperation || stationOperation;
  const phase = operation.phase;
  const label = phase === 'work' ? '2 / 3 · Работа' :
    ['prepare', 'press', 'activate'].includes(phase) ? '1 / 3 · Подготовка' : '3 / 3 · Завершение';
  if (phaseLabel.textContent !== label) phaseLabel.textContent = label;
  if (latheOperation) updateLatheOperation(dt);
  else updateStationOperation(dt);
}

previewButton.addEventListener('click', launchPreview);
document.getElementById('close-preview').addEventListener('click', () => rewardDialog.close());
document.addEventListener('keydown', e => {
  if (e.code === 'KeyE' && !e.repeat) launchPreview();
});
