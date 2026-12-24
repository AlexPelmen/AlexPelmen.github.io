'use strict';

// Положение камеры и точка интереса в координатах станка.
const STATION_ACTIONS = {
  paint:       { eye: [1.12,1.78,1.64], focus: [.98,1.51,.49], fov: 47 },
  assembly:    { eye: [.54,2.38,3.98], focus: [0,1.90,.40], fov: 59 },
  grinding:    { eye: [-.90,2.07,2.53], focus: [-1.19,1.70,.57], fov: 50, button: [-.155,.985,1.05] },
  welding:     { eye: [1.13,2.32,1.96], focus: [.88,1.47,.05], fov: 46 },
  foundr:      { eye: [2.77,3.42,3.78], focus: [2.08,1.94,.64], fov: 44, button: [2.208,1.375,2.59] },
  stamping:    { eye: [.39,2.17,3.66], focus: [0,1.90,.52], fov: 52, button: [1.665,1.325,1.73] },
  packaging:   { eye: [-.57,2.43,3.66], focus: [.02,2.01,.26], fov: 49, button: [1.23,1.535,1.33] },
  warehous:    { eye: [1.73,2.28,2.55], focus: [1.91,1.96,.97], fov: 45 },
  power:       { eye: [1.04,1.86,2.42], focus: [.95,1.71,.69], fov: 56 },
  cooling:     { eye: [.28,2.26,2.85], focus: [.85,2.15,.42], fov: 47 },
  recycling:   { eye: [.25,6.45,1.92], focus: [0,2.74,0], fov: 49, button: [1.255,1.445,1.67] },
  electronics: { eye: [.784,1.963,1.52], focus: [.784,1.963,-.08], fov: 46 },
  testing:     { eye: [1.32,2.42,2.80], focus: [.87,2.02,.08], fov: 49, button: [1.84,1.38,.81] },
  chemical:    { eye: [1.05,1.97,1.68], focus: [1.05,1.66,.02], fov: 44 },
  maintenance: { eye: [-.42,2.52,2.95], focus: [-1.03,1.99,.23], fov: 48, button: [-2.84,1.295,1.62] },
};

let stationOperation = null;

function stationPoint(station, coordinates) {
  const [x, y, z] = coordinates;
  return new THREE.Vector3(station.x + x, y, station.z + z);
}

function startStationOperation(station) {
  const action = STATION_ACTIONS[station.key];
  const original = beginMachineView();
  const point = coords => stationPoint(station, coords);
  const target = machineShot(point(action.eye), point(action.focus), action.fov);
  const control = point(action.button || action.focus);
  const eye = action.button ? control.clone().add(new THREE.Vector3(-.12,.42,1.28))
    : target.eye.clone().add(new THREE.Vector3(0,.08,.32));
  const panel = machineShot(eye, control, 55);
  stationOperation = { station, action, original, panel, target, phase: 'prepare', time: 0, workTime: 0,
    sparkAt: 0, move: machineCameraMove(eye, panel.view, panel.fov) };
  gripHand.visible = false;
  station.lamp.visible = false;
  rewardDialog.classList.add('machine-work');
  Snd.tone('triangle', 370, 950, .26, .12);
}

function poseStationHand({ station, action }, t, power) {
  const smooth = THREE.MathUtils.smoothstep;
  const reach = smooth(t, 0, .23) * (1 - smooth(t, .61, .82));
  let point = action.button;
  if (station.key === 'cooling') {
    const a = power * 1.42;
    point = [1.6075 - 1.2875 * Math.cos(a) + .09 * Math.sin(a), 2.17,
      .75 + 1.2875 * Math.sin(a) + .09 * Math.cos(a)];
  } else if (station.key === 'power') {
    point = [1.436 + .14 * Math.sin(power * 1.1), 1.591 - .14 * Math.cos(power * 1.1), .75];
  } else if (station.key === 'warehous') point = [1.91,2.10,.73 + .29 * power];
  else if (station.key === 'paint') point = [.98,1.695,.20 + .42 * power];
  if (!point) return;
  const tap = smooth(t, 0, .23) * (1 - smooth(t, .29, .52));
  reachMachine(stationPoint(station, point), action.button ? tap : reach);
}

function animateStation(operation, dt, power) {
  const { station } = operation;
  const t = operation.workTime += dt;
  for (const motion of station.motions) {
    const { target, axis, origin, amplitude, rate, spin } = motion;
    if (motion.update) motion.update(t, power);
    else if (spin) target[axis] += amplitude * dt * power;
    else {
      const value = typeof rate === 'function' ? rate(t) : rate ? .5 - .5 * Math.cos(t * rate) : 1;
      target[axis] = origin + amplitude * power * value;
    }
  }
  if (station.key === 'grinding' || station.key === 'welding') {
    const reach = power * THREE.MathUtils.smoothstep(t, .49, .85);
    const grip = station.key === 'grinding' ? [-1.27 + .17 * (1 - Math.cos(4*t)) * power, 1.46, 1.21]
      : [.61, 1.75, -.10 + .16 * (1 - Math.cos(3*t)) * power];
    if (t > .49) {
      reachMachine(stationPoint(station, grip), reach, .22);
      if (station.key === 'welding') {
        // Подводим кисть сбоку над столом, локоть остаётся перед его краем.
        gripHand.position.x -= .74 * (1 - reach);
        gripHand.position.y += .76 * (1 - reach);
        gripHand.rotation.set(-.83, .06, -.25, 'YXZ');
      }
    }
  }
  if (power > .85 && t >= operation.sparkAt) {
    const edge = stationSpark(station.key, t);
    if (edge) burst(stationPoint(station, edge), edge[3], 4, 1.55, true);
    operation.sparkAt = t + .10;
  }
  updateParticles(dt);
}

function stationSpark(key, t) {
  if (t < .83) return;
  if (key === 'grinding') return [-1.10 - .17 * Math.cos(4*t), 1.55, .54, 0xffb64a];
  if (key === 'welding') return [1.03, 1.47, -.16 * Math.cos(3*t), 0x9feeff];
  if (key === 'foundr') return [2.08, 1.79, .64, 0xff9129];
  if (key === 'maintenance' && Math.cos(4*t) < -.65) return [-1.03, 2, .43, 0x76ffc8];
}

function openStationChoice(operation) {
  const { station } = operation;
  operation.phase = 'work';
  operation.time = 0;
  const consume = () => { station.used = true; };
  const data = station.data;
  if (data.custom_click_reaction) specialMachine(station, consume);
  else offerChoice(data.effects, 'effect', data.name, data.desc, consume);
}

function updateStationOperation(dt) {
  const operation = stationOperation;
  const { move, original } = operation;
  const smooth = THREE.MathUtils.smoothstep;
  const time = operation.time += dt;
  if (operation.phase === 'prepare') {
    const progress = Math.min(1, time / move.duration);
    poseMachineMove(move, progress);
    updateParticles(dt);
    if (progress === 1) {
      operation.phase = 'activate';
      operation.time = 0;
    }
  } else if (operation.phase === 'activate') {
    const tap = operation.action.button;
    const power = smooth(time, .23, tap ? .34 : .59);
    poseStationHand(operation, time, power);
    animateStation(operation, dt, power);
    const blend = smooth(time, tap ? .38 : .25, tap ? 1.22 : .84);
    poseMachineShot(operation.panel, operation.target, blend);
    if (blend === 1) openStationChoice(operation);
  } else if (operation.phase === 'work') {
    frameMachine(1);
    animateStation(operation, dt, 1);
    // Повторный выбор и случайная награда оставляют окно открытым.
    if (!rewardDialog.open) {
      operation.phase = 'finish';
      operation.time = 0;
      Snd.tone('triangle', 560, 190, .30, .11);
    }
  } else if (operation.phase === 'finish') {
    const release = 1 - smooth(time, 0, .46);
    animateStation(operation, dt, release);
    if (release === 0) {
      operation.phase = 'return';
      operation.time = 0;
      operation.move = machineCameraMove(original.position, original.rotation, original.fov);
      operation.move.returning = true;
    }
  } else {
    const progress = Math.min(1, time / move.duration);
    poseMachineMove(move, progress);
    updateParticles(dt);
    if (progress === 1) {
      operation.station.lamp.visible = !operation.station.used;
      rewardDialog.classList.remove('machine-work');
      stationOperation = null;
      endMachineView();
    }
  }
}
