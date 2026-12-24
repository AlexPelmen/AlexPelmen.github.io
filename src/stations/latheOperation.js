'use strict';

const LATHE_CUT_START = .65;
const LATHE_CUT_END = 2;
const LATHE_OPERATION_END = 2.88;
let latheOperation = null;

function startLatheOperation() {
  const original = beginMachineView();
  const panel = machineShot(new THREE.Vector3(2.62, 1.87, 2.60), new THREE.Vector3(2.62, 1.51, 1.56), 55);
  const tool = machineShot(new THREE.Vector3(.57, 2.98, 2.36), new THREE.Vector3(.02, 2.27, .16), 48);
  latheOperation = { lathe: factory.floor.lathe, original, panel, tool, phase: 'prepare', time: 0, sparkAt: 0,
    move: machineCameraMove(panel.eye, panel.view, panel.fov) };
  Snd.tone('triangle', 48, 132, .58, .2);
}

function startLatheCut(index) {
  const floor = factory.floor;
  const model = makeGunModel(index);
  model.scale.setScalar(1.3);
  model.visible = false;
  floor.kit.root.add(model);
  Object.assign(latheOperation, { index, model, phase: 'cut', time: LATHE_CUT_START, sparkAt: LATHE_CUT_START,
    feedStart: latheOperation.lathe.carriage.position.x, cutOrigin: camera.position.clone(), cutRotation: camera.quaternion.clone() });
  latheDialog.close();
  onLatheChoice(floor);
  Snd.init();
  Snd.latheCycle(0, LATHE_CUT_END - LATHE_CUT_START);
}

function finishLatheOperation() {
  const operation = latheOperation;
  const { original, lathe, model } = operation;
  if (model) {
    model.parent.remove(model);
    disposeOwnedGpuResource(model.geometry);
    disposeOwnedGpuResource(model.material);
  } else {
    lathe.carriage.position.x = 0;
  }
  gripHand.visible = false;
  operation.phase = 'return';
  operation.time = 0;
  operation.move = machineCameraMove(original.position, original.rotation, original.fov);
  operation.move.returning = !model;
}

function cancelLatheOperation() {
  const operation = latheOperation;
  operation.stopFrom = operation.lathe.carriage.position.x;
  operation.phase = 'cancel';
  operation.time = 0;
}

function poseLatheCamera(operation, t, feed, pickup) {
  const smooth = THREE.MathUtils.smoothstep;
  const focus = smooth(t, .36, .86);
  const blend = smooth(t, LATHE_CUT_START, LATHE_CUT_START + .3);
  const position = tmpV1.set(3.08 - 1.68 * focus - 2.03 * feed, 2.08 + .48 * focus,
    2.7 - .31 * focus + .18 * pickup);
  camera.position.lerpVectors(operation.cutOrigin, position, blend);
  camera.lookAt(2.75 - 1.89 * focus - 1.48 * feed, 1.63 + .6 * focus + .12 * pickup,
    1.55 - 1.44 * focus + .49 * pickup);
  camera.quaternion.slerp(operation.cutRotation, 1 - blend);
  camera.fov = THREE.MathUtils.lerp(operation.tool.fov, 55, blend);
  frameMachine(1 - blend);
}

function poseLatheHand(t, pickup, lower) {
  const smooth = THREE.MathUtils.smoothstep;
  const reach = smooth(t, 2.04, 2.28);
  const point = tmpV2.set(-.18 - .46 * pickup, 2.23 + .29 * pickup - 1.12 * lower, .32 + .99 * pickup);
  reachMachine(point, lower === 1 ? 0 : reach, .18);
}

function turnStock(operation, dt, t) {
  const { lathe } = operation;
  const power = THREE.MathUtils.smoothstep(t, 0, .38);
  lathe.spindle.rotation.x += 32 * power * dt;
  lathe.carriage.position.x = power * (.10 + .48 * Math.cos(t * 1.7));
  if (power > .9 && t >= operation.sparkAt) {
    burst(tmpV2.set(lathe.carriage.position.x + .05, 2.31, .23), 0xffb64a, 5, 2.1, true);
    operation.sparkAt = t + .095;
  }
}

function updateLatheOperation(dt, clockStep = dt) {
  const operation = latheOperation;
  const { lathe, model } = operation;
  if (operation.phase === 'prepare' || operation.phase === 'return') {
    const progress = Math.min(1, (operation.time += dt) / operation.move.duration);
    poseMachineMove(operation.move, progress);
    updateParticles(dt);
    if (operation.phase === 'prepare') {
      if (progress === 1) {
        operation.phase = 'press';
        operation.time = 0;
      }
    } else if (progress === 1) {
      latheOperation = null;
      if (operation.index !== undefined) receiveLatheWeapon(operation.index);
      endMachineView();
    }
    return;
  }
  if (operation.phase === 'press') {
    const t = operation.time += dt;
    const smooth = THREE.MathUtils.smoothstep;
    const press = smooth(t, .27, .36) * (1 - smooth(t, .40, .49));
    lathe.button.position.z = -.055 * press;
    reachMachine(tmpV2.set(2.86, 1.57, 1.61 - .055 * press), smooth(t, 0, .27) * (1 - smooth(t, .49, .75)));
    poseMachineShot(operation.panel, operation.tool, smooth(t, .56, 1.38));
    turnStock(operation, dt, t - .36);
    updateParticles(dt);
    if (t >= 1.38) {
      operation.phase = 'work';
      latheDialog.showModal();
      if (document.pointerLockElement) document.exitPointerLock();
    }
    return;
  }
  if (operation.phase === 'work') {
    turnStock(operation, dt, (operation.time += dt) - .36);
    frameMachine(1);
    updateParticles(dt);
    if (!latheDialog.open) cancelLatheOperation();
    return;
  }
  if (operation.phase === 'cancel') {
    const power = 1 - THREE.MathUtils.smoothstep(operation.time += dt, 0, .45);
    lathe.spindle.rotation.x += 32 * power * dt;
    lathe.carriage.position.x = operation.stopFrom * power;
    updateParticles(dt);
    if (power === 0) finishLatheOperation();
    return;
  }
  const t = operation.time = Math.min(LATHE_OPERATION_END, operation.time + clockStep);
  const smooth = THREE.MathUtils.smoothstep;
  const spin = smooth(t, .27, LATHE_CUT_START) * (1 - smooth(t, LATHE_CUT_END - .05, 2.24));
  lathe.spindle.rotation.x += 32 * spin * dt;
  const feed = smooth(t, LATHE_CUT_START, LATHE_CUT_END);
  lathe.stock.scale.set(1, 1 - .24 * feed, 1 - .24 * feed);
  const retract = smooth(t, LATHE_CUT_END, 2.28);
  lathe.carriage.position.x = THREE.MathUtils.lerp(operation.feedStart, -.75, feed) * (1 - retract);
  if (t >= operation.sparkAt && t < LATHE_CUT_END) {
    const edge = tmpV2.set(lathe.carriage.position.x + .05, 2.31, .23);
    burst(edge, 0xffb64a, 9, 2.9, true);
    operation.sparkAt = t + .055;
  }
  updateParticles(dt);

  const lower = smooth(t, 2.64, 2.87);
  model.visible = t >= 2.19 && lower < 1;
  lathe.stock.visible = t < 2.19;
  const pickup = smooth(t, 2.28, 2.74);
  model.position.set(.11 - .46 * pickup, 2.28 + .29 * pickup - 1.12 * lower, .13 + .99 * pickup);
  model.rotation.set(0, -Math.PI / 2 + .42 * pickup, -.24 * pickup);
  poseLatheCamera(operation, t, feed, pickup);
  poseLatheHand(t, pickup, lower);

  if (t < LATHE_OPERATION_END) return;
  finishLatheOperation();
}
