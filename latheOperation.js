'use strict';

const LATHE_CUT_START = .65;
const LATHE_CUT_END = 2;
const LATHE_OPERATION_END = 3.16;
let latheOperation = null;

function startLatheOperation(index) {
  const floor = factory.floor;
  const model = makeGunModel(index);
  model.scale.setScalar(1.3);
  model.visible = false;
  floor.kit.root.add(model);
  latheOperation = {
    index, model, lathe: floor.lathe, time: 0, sparkAt: LATHE_CUT_START,
    origin: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov,
  };
  latheDialog.close();
  state = 'machining';
  guns[weaponIdx].visible = false;
  document.getElementById('crosshair').hidden = true;
  endTutorial(floor);
  updateMission(floor);
  Snd.init();
  Snd.latheCycle(LATHE_CUT_START, LATHE_CUT_END);
  if (document.pointerLockElement !== container) requestLock();
}

function poseLatheCamera(operation, t, feed, pickup) {
  const smooth = THREE.MathUtils.smoothstep;
  const focus = smooth(t, .36, .86);
  const blend = smooth(t, 0, .27) * (1 - smooth(t, 2.88, LATHE_OPERATION_END));
  const position = tmpV1.set(3.08 - 1.68 * focus - 2.03 * feed, 2.08 + .48 * focus,
    2.7 - .31 * focus + .18 * pickup);
  camera.position.lerpVectors(operation.origin, position, blend);
  camera.lookAt(2.75 - 1.89 * focus - 1.48 * feed, 1.63 + .6 * focus + .12 * pickup,
    1.55 - 1.44 * focus + .49 * pickup);
  camera.quaternion.slerp(operation.rotation, 1 - blend);
  camera.fov = THREE.MathUtils.lerp(operation.fov, 55, blend);
  camera.updateProjectionMatrix();
}

function poseLatheHand(t, pickup, lower) {
  const smooth = THREE.MathUtils.smoothstep;
  const reach = smooth(t, .05, .28) * (1 - smooth(t, .31, .56));
  const reachForStock = smooth(t, 2.1, 2.28);
  gripHand.visible = reach > 0 || (reachForStock > 0 && lower < 1);
  if (!gripHand.visible) return;
  gripHand.scale.setScalar(.0016);
  if (reach > 0) {
    gripHand.position.set(2.60 + reach * .20, 1.12 + reach * .36, 2.18 - reach * .48);
    gripHand.rotation.set(-.34, .18, .62);
  } else {
    gripHand.position.set(-.59 + .38 * reachForStock - .46 * pickup,
      1.4 + .67 * reachForStock + .29 * pickup - 1.12 * lower, 1.32 - 1.03 * reachForStock + .99 * pickup);
    gripHand.rotation.set(-.4, .21, .71);
  }
}

function updateLatheOperation(dt, clockStep = dt) {
  const operation = latheOperation;
  const { lathe, model } = operation;
  const t = operation.time = Math.min(LATHE_OPERATION_END, operation.time + clockStep);
  const smooth = THREE.MathUtils.smoothstep;
  const spin = smooth(t, .27, LATHE_CUT_START) * (1 - smooth(t, LATHE_CUT_END - .05, 2.24));
  lathe.spindle.rotation.x += 32 * spin * dt;
  const feed = smooth(t, LATHE_CUT_START, LATHE_CUT_END);
  lathe.stock.scale.set(1, 1 - .24 * feed, 1 - .24 * feed);
  const approach = smooth(t, .41, LATHE_CUT_START);
  const retract = smooth(t, LATHE_CUT_END, 2.28);
  lathe.carriage.position.x = (.77 * approach - 1.52 * feed) * (1 - retract);
  if (t >= operation.sparkAt && t < LATHE_CUT_END) {
    const edge = tmpV2.set(lathe.carriage.position.x + .05, 2.27, .19);
    burst(edge, 0xffb64a, 9, 2.9);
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
  gripHand.visible = false;
  model.parent.remove(model);
  model.geometry.dispose();
  model.material.dispose();
  document.getElementById('crosshair').hidden = false;
  latheOperation = null;
  receiveLatheWeapon(operation.index);
}
