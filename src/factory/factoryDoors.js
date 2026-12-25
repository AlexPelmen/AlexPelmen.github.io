'use strict';

// Шаг рывка может быть шире двери. Разрешаем пересечения по частям.
function collideWorkshop(fromX, fromZ) {
  const dx = player.x - fromX, dz = player.z - fromZ;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / CFG.playerRadius));
  player.x = fromX;
  player.z = fromZ;
  for (let i = 0; i < steps; i++) {
    player.x += dx / steps;
    player.z += dz / steps;
    collideCrates();
  }
  const ceiling = Math.abs(player.z) > 29.6 ? 2.15 : 5.6;
  if (player.y > ceiling) {
    player.y = ceiling;
    player.vy = Math.min(0, player.vy);
  }
}

function makePortal(kit, floor, entry) {
  const office = entry && floor.number === 10;
  const exit = !entry && floor.number === 1;
  const { root, box, sign, collider } = kit;
  const x = office ? 3 : 0;
  const z = entry ? CFG.arenaHalf : -CFG.arenaHalf;
  const side = Math.sign(z);
  const cyan = 0x45ffdf, trim = 0x323956;
  for (const s of [-1, 1]) {
    const wallX = office ? s * 5 : s * 2.26;
    if (!office || s > 0) box(trim, wallX, 2.25, z + side * 3, .46, 4.5, 6);
    collider(wallX, z + side * 3, .46, 6);
    if (office) {
      box(0x101020, x + s * 1.916, 2, z, .17, 4, .82, true);
      box(0x00a9c5, x + s * 1.94, 1.49, z + .416, .057, 2.98, .04, true);
      box(0x00a9c5, x + s * 1.884, 2.99, z + .327, .145, .058, .213, true);
    } else box(cyan, x + s * 1.94, 2, z, .1, 4, .73, true);
    if (!office && !exit) {
      for (let i = 1; i < 6; i++) {
        box(0x606682, s * 2, 1.95, z + side * i, .06, 3.9, .92);
      }
      box(cyan, s * 1.91, 3.77, z + side * 3, .08, .08, 5.85, true);
      box(0xb2bfda, s * 1.9, 1, z + side * 3, .12, .12, 5.8);
    }
  }
  box(trim, 0, 2, z + side * 5.8, office ? 10 : 4.5, 4, .4);
  collider(0, z + side * 5.8, office ? 10 : 4.5, .4);
  box(trim, x, 4, z, 4.3, .21, .77);
  if (!office) box(trim, 0, 4.1, z + side * 3, 4.5, .21, 6);
  const block = collider(x, z, 4, .56);
  if (!office) box(trim, 0, -.07, z + side * 3, 4.5, .14, 6);
  const panels = [];
  let display, cabin;
  let wheel, daylight;
  if (exit) {
    const hatch = new THREE.Group();
    root.add(hatch);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.07, 2.07, .45, 40),
      new THREE.MeshPhongMaterial({ color: 0x657590 }));
    disc.rotation.x = Math.PI / 2;
    hatch.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.81, .14, 8, 40),
      new THREE.MeshPhongMaterial({ color: 0x273342 }));
    rim.position.z = .24;
    hatch.add(rim);
    const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.062, .062, .12, 6),
      new THREE.MeshPhongMaterial({ color: 0xd5dceb }), 16);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const matrix = new THREE.Matrix4().makeRotationX(Math.PI / 2);
      bolts.setMatrixAt(i, matrix.setPosition(Math.sin(a) * 1.81, Math.cos(a) * 1.81, .38));
    }
    hatch.add(bolts);
    const surround = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
      new THREE.MeshBasicMaterial({ color: 0x10172b }));
    surround.position.set(0, 2, z - .48);
    root.add(surround);
    wheel = new THREE.Group();
    wheel.position.z = .48;
    hatch.add(wheel);
    const orange = new THREE.MeshBasicMaterial({ color: 0xff7533 });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.89, .087, 8, 32), orange));
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.76, .1, .12), orange);
      spoke.rotation.z = Math.PI * i / 3;
      wheel.add(spoke);
    }
    panels.push(hatch);
    daylight = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
      new THREE.MeshBasicMaterial({ color: 0xfff9cd, fog: false, toneMapped: false }));
    daylight.position.set(0, 2, z - .4);
    root.add(daylight);
    sign(['ВЫХОД'], 0, 4.78, z + .34, 4, 1);
  } else {
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2, 3.94, .36),
        office ? new THREE.MeshBasicMaterial({ color: 0x211f3a }) : new THREE.MeshPhongMaterial({ color: 0x38435a }));
      if (office) {
        const top = new THREE.Mesh(new THREE.BoxGeometry(2, 1, .042),
          new THREE.MeshBasicMaterial({ color: 0x161628 }));
        top.position.set(0, 1.48, .198);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(2, .058, .04),
          new THREE.MeshBasicMaterial({ color: 0x00c5e1 }));
        strip.position.set(0, .99, .22);
        panel.add(top, strip);
        const grille = new THREE.Mesh(new THREE.BoxGeometry(.56, .055, .02),
          new THREE.MeshBasicMaterial({ color: 0x464169 }));
        for (let i = 0; i < 3; i++) {
          const slot = grille.clone();
          slot.position.set(s * .39, -1.79 + i * .094, .18);
          panel.add(slot);
        }
      } else {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(.046, 3.9, .4),
          new THREE.MeshBasicMaterial({ color: cyan }));
        stripe.position.x = -s * .91;
        panel.add(stripe);
      }
      panels.push(panel);
      root.add(panel);
    }
    if (!office) {
      display = sign([entry ? 'ПРИБЫТИЕ' : 'ЛИФТ'], 0, 4.86, z - side * .34, 4.9, 1.25,
        '#ffb444', '#090a10', entry ? Math.PI : 0, 'timer');
      cabin = sign([String(floor.number)], 0, 2.5, z + side * 5.52, 1.48, 1.28,
        '#ffb444', '#090a10', entry ? Math.PI : 0, 'timer');
      if (!entry) {
        box(trim, 2.43, 1.54, z + .39, .6, 1, .22);
        box(cyan, 2.43, 1.54, z + .53, .32, .32, .07, true);
      }
    }
  }
  let fraction = 0;
  function setOpen(amount) {
    fraction = clamp(amount, 0, 1);
    panels.forEach((p, i) => p.position.set(exit ? fraction * 4.35 :
      x + (i ? 1 : -1) * (1 + fraction * 2), 2, z));
    if (daylight) daylight.visible = fraction > 0;
    block(fraction < 1);
  }
  setOpen(0);
  return { x, z, wheel, setOpen, block, display, cabin, get open() { return fraction; } };
}

const arenaObjects = [];
let arenaObstacles, arenaCrates;

function initLocations() {
  const first = scene.children.length;
  buildArena();
  arenaObjects.push(...scene.children.slice(first).filter(o => o !== floorMesh && o !== groundShadows));
  arenaObstacles = obstacleMeshes.slice();
  arenaCrates = crateAABBs.slice();
}

function unloadWorkshop() {
  if (!factory?.floor) return;
  releaseWorkshopWarmup(factory.floor);
  factory.floor.kit.dispose();
  factory.floor = null;
  obstacleMeshes.length = crateAABBs.length = 0;
}

function prepareWorkshopScene(floor) {
  // Posters and their real collision footprints have now been finalized.
  floor.nav ??= factoryNavigation();
  const view = new THREE.OrthographicCamera(-38, 38, 38, -38, .1, 120);
  view.position.set(0, 50, 12);
  view.lookAt(0, 0, 0);
  const culled = [];
  floor.kit.root.traverse(object => {
    if ((object.isMesh || object.isSprite) && object.frustumCulled) {
      culled.push(object);
      object.frustumCulled = false;
    }
  });
  try { renderWarmupScene(scene, view); }
  finally { for (const object of culled) object.frustumCulled = true; }
}

function restoreArena() {
  unloadWorkshop();
  factory = null;
  scene.add(...arenaObjects);
  obstacleMeshes.length = crateAABBs.length = 0;
  obstacleMeshes.push(...arenaObstacles);
  crateAABBs.push(...arenaCrates);
  scene.fog.color.setHex(0x231333);
  scene.fog.far = 62;
  document.getElementById('boss-name').textContent = 'БОСС';
  document.getElementById('mission').hidden = true;
}

function loadWorkshop(inTransit = false) {
  unloadWorkshop();
  scene.remove(...arenaObjects);
  obstacleMeshes.length = crateAABBs.length = 0;
  obstacleMeshes.push(floorMesh);
  const number = 10 - factory.index;
  if(factory.adminPlan?.index!==factory.index)factory.adminPlan=null;
  const plan = factory.adminPlan?.plan ?? factory.route[factory.index];
  const kit = factoryKit({ color: plan.shop.color, scale: .52 });
  const floor = factory.floor = {
    plan, number, kit, phase: number === 10 ? 'office' : 'arrival',
    time: 0, turn: 0, hazards: [], slow: 0, interference: 0,
  };
  factoryShell(kit, floor);
  addWorkshopPosters(floor,factory);
  if (number === 10) buildOffice(kit);
  floor.entry = makePortal(kit, floor, true);
  floor.exit = makePortal(kit, floor, false);
  addRewardStation(floor);
  if (number !== 10) {
    dressOtherWorkshop(floor);
    finishOtherWorkshopLighting(floor);
  }
  kit.finish();
  floor.neonHalos = addWorkshopNeonHalos(kit,number === 10 ? .025 : .20);
  scene.add(kit.root);
  scene.fog.color.setHex(plan.shop.color).multiplyScalar(.035);
  scene.fog.far = 75;
  wave = toSpawn = 0;
  waveActive = false;
  if (inTransit) {
    // Переход между этажами: игрок не респаунится, лишь зеркалируется в кабину.
    player.x *= -1;
    player.z *= -1;
    player.kx *= -1;
    player.kz *= -1;
    dashDX *= -1;
    dashDZ *= -1;
    yaw += Math.PI;
    updatePlayer(0);
    updateGroundShadows();
    return floor;
  }
  // Спавн вынесен в placePlayerAtFloorSpawn — его вызывает и prebuilt-ветка beginEscape.
  placePlayerAtFloorSpawn(number);
  return floor;
}
function placePlayerAtFloorSpawn(number) {
  Object.assign(player, { x: number === 10 ? -1.05 : 0, y: 0, z: number === 10 ? 35.025 : 33.6, vy: 0,
    onGround: true, airJumps: 0, kx: 0, kz: 0 });
  yaw = number === 10 ? .38 : 0;
  dashT = dashIFrameT = shake = 0;
  pitch = number === 10 ? -.008 : 0;
  camera.fov = 75;
  camera.updateProjectionMatrix();
  fireT = switchT = recoil = 0;
  firing = firedThisPress = reloading = false;
  reloadWrapEl.classList.add('hidden');
  updatePlayer(0);
  applyGunVisual();
  if (!mag) startReload();
  updateWeapon(0);
  updateGroundShadows();
  document.getElementById('mission').hidden = false;
}
