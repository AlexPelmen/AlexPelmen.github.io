'use strict';

const waferGeometry = new THREE.ConeGeometry(.19, .48, 12).rotateX(Math.PI);
const scoopGeometry = new THREE.IcosahedronGeometry(.22, 1);
const waferMaterial = new THREE.MeshPhongMaterial({ color: 0xd8904b, emissive: 0x7d401e, emissiveIntensity: .3 });
const scoopMaterials = [0xff85be, 0xffe6bc, 0x94f8c3].map(color =>
  new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: .28, flatShading: true }));
const handRotation = new THREE.Quaternion();

function holdIceCream(robot, index) {
  const prop = new THREE.Group();
  const cone = new THREE.Mesh(waferGeometry, waferMaterial);
  const scoop = new THREE.Mesh(scoopGeometry, scoopMaterials[index % scoopMaterials.length]);
  // Съёмный реквизит остаётся вне списка деталей корпуса.
  for (const part of [cone, scoop]) {
    part.userData.enemy = robot;
    part.userData.skipBatch = true;
  }
  scoop.position.y = .26;
  prop.add(cone, scoop);
  prop.position.set(0, -robot.def.armLen * .45, .05);
  robot.rig.arms[1].elbow.add(prop);
  return { prop, scoop };
}

function spawnRestRobots(floor) {
  for (const [index, seat] of floor.restSeats.entries()) {
    spawnEnemy(index % 2 ? 'chaser' : 'runner');
    const robot = enemies[enemies.length - 1];
    const { prop, scoop } = holdIceCream(robot, index);
    robot.rest = { seat, prop, scoop, time: 0, sit: 0, seatedFrom: null, offset: index * 1.17 };
  }
  showBanner('РОБОТЫ НА ПЕРЕРЫВЕ');
}

function turnRestRobot(robot, targetYaw, dt) {
  const delta = targetYaw - robot.faceYaw;
  robot.faceYaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 10);
  robot.mesh.rotation.y = robot.faceYaw;
}

function updateRestRobot(robot, dt) {
  const rest = robot.rest;
  const { seat } = rest;
  const p = robot.mesh.position;
  const dx = seat.approach.x - p.x, dz = seat.approach.z - p.z;
  const distance = Math.hypot(dx, dz);
  let speed = 0;
  if (!rest.seatedFrom && distance > .22) {
    speed = Math.min(3.55, distance / dt);
    const [sx, sz] = factory.floor.nav.steer(robot, seat.approach, dx / distance, dz / distance);
    p.x += sx * speed * dt;
    p.z += sz * speed * dt;
    collideEnemyCrates(robot);
    turnRestRobot(robot, Math.atan2(sx, sz), dt);
  } else {
    if (!rest.seatedFrom) rest.seatedFrom = p.clone();
    rest.sit = Math.min(1, rest.sit + dt / .66);
    const u = rest.sit;
    if (u === 1) rest.time += dt;
    const t = u * u * (3 - 2 * u);
    p.x = THREE.MathUtils.lerp(rest.seatedFrom.x, seat.x, t);
    p.z = THREE.MathUtils.lerp(rest.seatedFrom.z, seat.z, t);
    p.y = (seat.y - robot.def.hipY + .15) * t + Math.sin(u * Math.PI) * .28;
    turnRestRobot(robot, seat.yaw, dt);
  }
  animateEnemyWalk(robot, dt, speed);
  animateIceCreamBreak(robot);
}

function animateIceCreamBreak(robot) {
  const rest = robot.rest;
  const nibble = rest.sit === 1 ? Math.max(0, Math.sin(rest.time * 2.4 + rest.offset)) ** 6 : 0;
  const { bodyRoot, arms, legs } = robot.rig;
  for (const leg of legs) {
    leg.hip.rotation.x -= rest.sit * 1.39;
    leg.knee.rotation.x += rest.sit * 1.55;
  }
  bodyRoot.rotation.x -= .13 * rest.sit + .15 * nibble;
  const { shoulder, elbow } = arms[1];
  shoulder.rotation.x = -.64 - .65 * nibble;
  shoulder.rotation.z = -.25 - .45 * nibble;
  elbow.rotation.x = -.91 - .40 * nibble;
  elbow.getWorldQuaternion(handRotation);
  rest.prop.quaternion.copy(handRotation).invert();
  const scoopSize = Math.max(.43, 1 - (rest.time - 4) * .018);
  rest.scoop.scale.setScalar(Math.min(1, scoopSize));
}

function alertRestRobots() {
  for (const robot of enemies) {
    if (!robot.rest) continue;
    const { prop } = robot.rest;
    prop.parent.remove(prop);
    const arm = robot.rig.arms[1];
    arm.shoulder.rotation.z = 0;
    arm.elbow.rotation.x = -.3;
    robot.onGround = robot.mesh.position.y === 0;
    robot.rest = null;
  }
  showBanner('РОБОТЫ АТАКУЮТ');
  Snd.tone('triangle', 225, 490, .24, .12);
}
