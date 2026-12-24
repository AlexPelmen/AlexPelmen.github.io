'use strict';

function buildLathe({ root, box: addBox, tube: addTube, sign, collider }) {
  const surface = makeStationSurfaceMaterial();
  const part = add => (color, x, y, z, w, h, d, glow = false, ...rotation) =>
    add(color, x, y, z, w, h, d, glow || surface, ...rotation);
  const box = part(addBox), tube = part(addTube);
  const base = 0x263336, panel = 0x426b5f, trim = 0x283e40;
  const steel = 0xa2b4bc, darkSteel = 0x627780, chrome = 0xd7e5ec;
  const amber = 0xffc553, green = 0x65efad, black = 0x142125;
  const across = Math.PI / 2;
  const spindleY = 2.28;
  const axis = (color, x, diameter, length) =>
    tube(color, x, spindleY, 0, diameter, length, diameter, false, 0, 0, across);
  const spindle = new THREE.Group();
  const stock = new THREE.Group();
  const carriage = new THREE.Group();
  spindle.position.y = spindleY;
  spindle.add(stock);
  root.add(spindle, carriage);
  const metals = new Map();
  function movingPart(group, geometry, color, x, y, z, rx = 0, rz = 0) {
    if (!metals.has(color)) metals.set(color, makeStationSurfaceMaterial({ color, shininess: 35, flatShading: false }));
    const part = new THREE.Mesh(geometry, metals.get(color));
    part.position.set(x, y, z);
    part.rotation.set(rx, 0, rz);
    group.add(part);
  }
  function spindleTube(group, color, x, diameter, length) {
    const radius = diameter / 2;
    movingPart(group, new THREE.CylinderGeometry(radius, radius, length, 18), color, x, 0, 0, 0, across);
  }
  function carriageBox(color, x, y, z, w, h, d) {
    movingPart(carriage, new THREE.BoxGeometry(w, h, d), color, x, y, z);
  }

  // Чугунная станина, поддон и две направляющие.
  box(black, 0, .13, 0, 7.2, .26, 2.88);
  box(base, 0, .63, 0, 6.9, .8, 2.65);
  box(trim, 0, 1.15, 0, 7, .23, 2.82);
  box(darkSteel, 0, 1.33, 0, 6.92, .16, 2.78);
  box(black, 0, 1.43, 0, 6.55, .06, 1.9);
  for (const z of [-.64, .64]) {
    box(steel, 0, 1.53, z, 6.64, .19, .23);
    box(chrome, 0, 1.635, z, 6.64, .025, .09);
  }
  for (const x of [-2.4, 0, 2.4]) {
    box(panel, x, .67, 1.34, 2.23, .62, .07);
    box(steel, x, .8, 1.395, .43, .06, .09);
    for (const offset of [-.97, .97]) {
      tube(darkSteel, x + offset, .46, 1.4, .095, .04, .095, false, across);
    }
  }
  for (let i = 0; i < 9; i++) {
    box(i % 2 ? trim : amber, -3.09 + i * .12, 1.17, 1.416, .1, .14, .028);
  }

  // Передняя бабка, трёхкулачковый патрон и зажатая заготовка.
  box(panel, -2.52, 2.25, 0, 1.85, 1.5, 2.02);
  box(trim, -2.52, 3.04, 0, 1.91, .15, 2.06);
  box(black, -2.55, 2.34, 1.03, 1.4, .91, .08);
  for (let i = 0; i < 6; i++) box(darkSteel, -3.08 + i * .2, 2.38, 1.08, .08, .53, .045);
  axis(darkSteel, -1.55, 1.35, .32);
  spindleTube(spindle, steel, -1.27, 1.19, .33);
  spindleTube(spindle, black, -1.085, .98, .055);
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3;
    movingPart(spindle, new THREE.BoxGeometry(.22, .45, .2), steel, -.995,
      Math.cos(a) * .32, Math.sin(a) * .32, a);
  }
  spindleTube(stock, darkSteel, -.53, .47, .83);
  spindleTube(stock, steel, .26, .33, .85);
  spindleTube(stock, chrome, .83, .23, .41);

  // Суппорт, резцедержатель и ходовой винт.
  carriageBox(darkSteel, .05, 1.71, .12, 1.22, .24, 1.68);
  carriageBox(trim, .05, 1.88, .3, .92, .19, 1.04);
  carriageBox(steel, .05, 2.02, .38, .6, .18, .64);
  carriageBox(black, .05, 2.16, .29, .41, .15, .55);
  carriageBox(amber, .05, 2.25, .234, .14, .10, .21);
  carriageBox(panel, .05, 1.46, 1.02, 1.14, .48, .26);
  tube(darkSteel, 0, 1.52, .94, .105, 5.76, .105, false, 0, 0, across);
  movingPart(carriage, new THREE.CylinderGeometry(.155, .155, .12, 16), steel, .29, 1.42, 1.18, across);
  carriageBox(black, .37, 1.34, 1.28, .075, .14, .1);

  // Задняя бабка, пиноль и маховик.
  box(base, 2.49, 1.79, 0, 1.38, .33, 1.53);
  box(panel, 2.51, 2.22, 0, 1.21, .77, 1.15);
  box(trim, 2.51, 2.64, 0, 1.22, .13, 1.16);
  axis(steel, 1.58, .36, .7);
  axis(chrome, 1.18, .14, .25);
  axis(darkSteel, 3.24, .65, .12);
  axis(steel, 3.32, .25, .085);
  tube(black, 3.4, spindleY + .2, .13, .1, .21, .1, false, 0, 0, across);

  // Экран над рабочей зоной и фронтальный пульт.
  box(trim, -.18, 3.24, -.82, 3.67, .21, .2);
  for (const x of [-1.87, 1.53]) box(trim, x, 2.46, -.85, .17, 1.5, .2);
  box(steel, -.18, 3.15, -.4, 3.67, .1, 1.05);
  box(green, -.18, 3.086, -.29, 2.98, .032, .075, true);
  const glass = new THREE.MeshPhongMaterial({
    color: 0x97e9db, transparent: true, opacity: .24, depthWrite: false,
  });
  box(0xc9f9ee, -1.78, 2.74, .6, 1.4, .64, .06, glass);
  for (const y of [2.4, 3.07]) box(darkSteel, -1.78, y, .6, 1.52, .06, .12);
  box(trim, 2.34, 1.66, 1.07, 1.68, .69, .79);
  box(steel, 2.34, 1.66, 1.46, 1.59, .61, .1);
  sign(['ТОКАРНЫЙ', 'СТАНОК'], 2.12, 1.71, 1.52, .91, .36, '#aaffcf', '#13251f');
  for (const x of [2.77, 2.95]) tube(green, x, 1.83, 1.53, .085, .06, .085, true, across);
  const button = new THREE.Group();
  movingPart(button, new THREE.CylinderGeometry(.105, .105, .12, 24), 0xff3838, 2.86, 1.57, 1.55, across);
  root.add(button);
  sign(['ШПИНДЕЛЬ  /  ТС-10'], -2.52, 2.87, 1.04, 1.66, .21);

  for (const x of [-3.86, 3.86]) box(amber, x, .016, 0, .085, .024, 3.58, true);
  for (const z of [-1.79, 1.79]) box(amber, 0, .016, z, 7.8, .024, .085, true);
  collider(0, .05, 7.2, 3, 3.32);
  const bounds = new THREE.Box3(new THREE.Vector3(-3.6, 0, -1.45), new THREE.Vector3(3.6, 3.32, 1.55));
  return { control: new THREE.Vector3(2.34, 1.45, 1.62), bounds, spindle, stock, carriage, button };
}
