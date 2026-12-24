'use strict';

function machineCameraMove(position, rotation, fov) {
  const origin = camera.position.clone();
  const feet = p => ({ x: p.x, y: p.y - CFG.eyeHeight, z: p.z });
  const route = factory.floor.nav?.route?.(feet(origin), feet(position), CFG.playerRadius);
  const points = (route || [feet(origin), feet(position)]).map(p =>
    new THREE.Vector3(p.x, p.y + CFG.eyeHeight, p.z));
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i - 1].distanceTo(points[i]));
  const length = lengths.at(-1);
  return { points, lengths, length, duration: Math.max(.65, length / 6 + .30),
    originRotation: camera.quaternion.clone(), rotation, originFov: camera.fov, fov };
}

function machineCameraFocus(position, focus) {
  const view = new THREE.PerspectiveCamera();
  view.position.copy(position);
  view.lookAt(focus);
  return view.quaternion;
}

function poseMachineMove(move, fraction) {
  const blend = THREE.MathUtils.smoothstep(fraction, 0, 1);
  const distance = move.length * blend;
  let i = 1;
  while (i < move.lengths.length - 1 && move.lengths[i] < distance) i++;
  const span = move.lengths[i] - move.lengths[i - 1];
  camera.position.lerpVectors(move.points[i - 1], move.points[i], span ? (distance - move.lengths[i - 1]) / span : 1);
  camera.quaternion.copy(move.originRotation).slerp(move.rotation, blend);
  camera.fov = THREE.MathUtils.lerp(move.originFov, move.fov, blend);
  frameMachine(move.returning ? 1 - blend : 0);
}

// Сдвигаем кадр под диалог без разворота камеры относительно экрана или резца.
function frameMachine(amount) {
  camera.updateProjectionMatrix();
  if (!amount) return;
  if (camera.aspect > 1.1) camera.projectionMatrix.elements[8] = .45 * amount;
  else camera.projectionMatrix.elements[9] = -.45 * amount;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function machineShot(eye, focus, fov) {
  const view = machineCameraFocus(eye, focus);
  const ratio = camera.aspect;
  const fit = ratio > 1.1 ? Math.min(1, ratio / 1.65) : Math.min(.60, ratio);
  const angle = 360 / Math.PI * Math.atan(Math.tan(fov * Math.PI / 360) / fit);
  return { eye, view, fov: angle };
}

function poseMachineShot(from, to, blend) {
  camera.position.lerpVectors(from.eye, to.eye, blend);
  camera.quaternion.copy(from.view).slerp(to.view, blend);
  camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, blend);
  frameMachine(blend);
}

function reachMachine(point, reach, turn = 0) {
  gripHand.visible = reach > 0;
  if (!gripHand.visible) return;
  gripHand.scale.setScalar(.00118);
  gripHand.position.copy(point);
  gripHand.position.y -= .76 * (1 - reach);
  gripHand.position.z += .38 * (1 - reach) + .008;
  gripHand.rotation.set(-.11, .26, turn - .11 - .22 * (1 - reach), 'YXZ');
}
