'use strict';

function restFurniture(kit, index, x, z, w, d, seats) {
  const { box, ball, smoothBall, tube, sign } = kit;
  const pink = 0xff70ba, cream = 0xffd0db, ink = 0x401633;
  function bear(cx, y, cz, s) {
    function plush(tint, u, v, t, r) {
      smoothBall(tint, cx + u * s, y + v * s, cz + t * s, r * s, r * s, r * s);
    }
    plush(pink, 0, 1, 0, 2);
    plush(cream, 0, 1, .6, 1.07);
    plush(pink, 0, 2.27, 0, 1.86);
    for (const side of [-1, 1]) {
      plush(pink, side * .72, 2.97, 0, .66);
      plush(cream, side * .72, 2.97, .15, .41);
      plush(ink, side * .32, 2.48, .85, .17);
      plush(cream, side * .78, .43, .6, .84);
      plush(pink, side, 1.36, .12, .68);
    }
    plush(cream, 0, 2.13, .78, .61);
    plush(ink, 0, 2.22, 1.06, .18);
  }
  tube(0xf44999, x, .025, z, w * 1.53, .04, d * 1.55);
  tube(0xffabd4, x, .052, z, w * 1.42, .03, d * 1.43);
  if (!index) {
    bear(x, 0, z, 2.12);
    sign(['Суровым мужикам тоже нужен отдых'], -15, 3.4, -29.6, 12, 1.5, '#fff0f8', '#be2c83');
    for (const side of [-1, 1]) {
      for (let i = 0; i < 17; i++) {
        const y = 6.7 - 1.2 * Math.abs(Math.sin(i * Math.PI / 8));
        ball(i % 2 ? cream : pink, side * 27.8, y, i * 2.5 - 20, .52, .52, .52, true);
      }
      for (let i = 0; i < 5; i++) {
        const cx = side * (6 + i * 2.3);
        box(pink, cx, 1.35, 28.75, 2.24, 2.7, 1.4);
        box(cream, cx + .68, 1.5, 28, .17, .56, .12);
      }
      kit.collider(side * 10.6, 28.75, 11.5, 1.5, 2.7, false);
    }
    sign(['☁    ★    ☾    ★    ☁'], 14, 5.8, -29.6, 13, 2, '#fff0fc', '#922a89');
    box(pink, 24, 1.35, -28, 4, 2.7, 2);
    sign(['КЛУБНИЧНОЕ', 'МОЛОКО', '♥'], 24, 1.45, -26.95, 3.5, 2.25, '#ff4185', '#fff0ed');
    kit.collider(24, -28, 4, 2, 2.7, false);
    return 7;
  }
  const facing = z < 0 ? 1 : -1;
  box(pink, x, .7, z, w, 1.4, d);
  smoothBall(cream, x, 1.4, z, w * .85, 1.05, d * .85);
  smoothBall(pink, x, 2.15, z - facing * 1.8, w, 4.2, 1.8);
  for (const side of [-1, 1]) {
    smoothBall(pink, x + side * 2.52, 1.6, z, 1.28, 1.55, d);
    smoothBall(cream, x + side, 4.45, z - facing * 1.78, .8, 2.22, .78);
    smoothBall(pink, x + side, 4.45, z - facing * 1.6, .53, 1.93, .6);
  }
  bear(x, 1.85, z, .57);
  for (const side of [-1, 1]) {
    const sx = x + side * w * .26;
    seats.push({
      x: sx, y: 1.73, z: z + facing * (d / 2 - .76),
      yaw: facing > 0 ? 0 : Math.PI,
      approach: { x: sx, y: 0, z: z + facing * (d / 2 + 1.07) },
    });
  }
  kit.collider(x, z, w, d, 1.93, false);
  kit.collider(x, z - facing * 1.8, w, 1.8, 4.25);
  return;
}

// Мягкая подсветка граней и контактные тени без источников света и карт теней.
function officeMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 tint;
      varying vec3 pos;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(instanceMatrix) * normal);
        pos = p.xyz;
        tint = instanceColor * (.98 + .09 * n.y - .23 * abs(n.x));
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec3 pos;
      void main() {
        vec3 c = tint;
        if (pos.y < .05) {
          vec2 desk = max(abs(pos.xz - vec2(-2.13, 31.7)) - vec2(1.9, .56), 0.);
          c *= .56 + .44 * smoothstep(0., .62, length(desk));
          c *= .62 + .38 * smoothstep(.16, .64, distance(pos.xz, vec2(-2.864, 32.84)));
        }
        float windowLight = max(0., 1. - distance(pos, vec3(-5.4, 3.2, 32.4)) * .39);
        c += vec3(.092, .021, .055) * windowLight * windowLight;
        gl_FragColor = vec4(c, 1.);
      }`
  });
}

function buildOffice(kit) {
  const matte = officeMaterial();
  // Матовые панели и кромки сохраняют цвет при любой подсветке случайного цеха.
  function panel(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    kit.box(color, x, y, z, w, h, d, matte, rx, ry, rz);
  }
  panel(0x17172a, -2, 2.15, 30.34, 6, 4.3, .06);
  panel(0x131325, 0, 4.3, 33, 10, .2, 6);
  panel(0x231e36, -4.18, 4.18, 33, 1.18, .07, 6);
  panel(0x1b1b31, 0, 4.06, 30.47, 9.6, .28, .24);
  for (const x of [-3.61, 1.04]) panel(0x00b8dc, x, 3.94, 30.598, 1.97, .056, .04);
  for (const x of [-3.14, -.74, .94]) panel(0x111122, x, 2, 30.373, .014, 4, .005);
  panel(0x19192e, 0, 2.12, 35.59, 9.6, 4.24, .06);
  panel(0x16162a, 4.746, 2.12, 33, .05, 4.24, 6);
  for (let i = 0; i < 10; i++) panel(0x282640, i - 4.5, 2.1, 35.55, .018, 4.2, .03);
  for (let i = 0; i < 9; i++) panel(0x282842, 4.7, 1.15 + i * .18, 33, .06, .105, 2.7);
  panel(0x3e354f, 0, .018, 33, 10, .036, 6);
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 6; j++) {
      panel((i + j) % 2 ? 0x1e1e34 : 0x202037, i - 4.5, .033, 30.5 + j, .984, .01, .984);
    }
  }
  officeWindow(kit, panel, matte);
  officeDesk(kit, panel);
  officeStorage(kit, panel);
}

function officeWindow(kit, panel, matte) {
  // В стене настоящий проём. Коллизия стены остаётся сплошной вдоль стекла.
  const wall = 0x151527, edge = 0xa62c62;
  panel(wall, -5, .75, 33, .46, 1.5, 6);
  panel(wall, -5, 3.79, 33, .46, 1.42, 6);
  panel(wall, -5, 2.29, 30.61, .46, 1.58, 1.22);
  panel(wall, -5, 2.29, 34.955, .46, 1.58, 2.09);
  for (const y of [1.5, 3.08]) {
    panel(0x35203e, -5, y, 32.565, .46, .038, 2.69);
    panel(0xdc3a82, -4.79, y, 32.565, .06, .048, 2.69);
  }
  for (const z of [32.08, 33.55]) panel(0x211c36, -4.86, 2.29, z, .13, 1.58, .094);

  // Второй план за стеклом, светильники и линия сборки.
  panel(0x47325a, -8.6, 2.3, 33, .2, 5, 6);
  panel(0x241d37, -6.8, 4.14, 33, 3.6, .12, 6);
  panel(0x241831, -6.8, .06, 33, 3.6, .12, 6);
  for (const z of [30.4, 35.6]) panel(0x392952, -6.8, 2.3, z, 3.6, 5, .12);
  for (let i = 0; i < 7; i++) {
    const z = 30.73 + i * .72, h = 2.51 - i % 3 * .32;
    panel(0x241c36, -7.6, h / 2, z, .68, h, .55);
    panel(0xa63666, -7.6, h, z, .7, .025, .56);
    if (i > 0 && i < 6) {
      panel(wall, -6.49, 3.74, z, .05, .73, .04);
      panel(0x592849, -6.49, 3.38, z, 1.07, .083, .14);
      panel(0xea5699, -6.49, 3.32, z, 1, .055, .11);
    }
  }
  panel(0x2b1d3c, -6, .98, 32.65, 1.04, 1.96, .72);
  panel(edge, -6, 1.96, 32.65, 1.04, .023, .72);
  panel(0x462141, -6, 2.05, 32.58, .3, .21, .29);
  for (const [y, z, length, angle] of [[2.34, 32.38, .56, .8], [2.46, 31.95, .53, -.37]]) {
    panel(0xbc376f, -6, y + .021, z, .15, .16, length, angle);
    panel(0x612143, -5.97, y, z, .15, .16, length, angle);
  }
  for (const [y, z, diameter] of [[2.14, 32.58, .3], [2.55, 32.18, .25], [2.37, 31.71, .18]]) {
    kit.tube(edge, -6, y, z, diameter, .24, diameter, matte, 0, 0, Math.PI / 2);
    kit.tube(0x392141, -5.96, y, z, diameter * .81, .21, diameter * .81, matte, 0, 0, Math.PI / 2);
  }
  for (const s of [-1, 1]) {
    panel(0x8c2b57, -6, 2.27, 31.71 + s * .065, .075, .14, .04, s * .4);
    panel(0x8c2b57, -6, 2.18, 31.71 + s * .067, .075, .09, .04, -s * .5);
  }
}

function officeDesk({ sign, collider, ball }, panel) {
  const ink = 0x111121, x = -2.13;
  panel(ink, -2, 3.32, 30.405, 4.65, 1.162, .068);
  sign(['НЯШМАШ', 'научное ядро шизофрении и машиностроения.'],
    -2, 3.345, 30.445, 4.6, 1.11, '#fff5ed', '#9d1830', 0, 'banner');
  panel(0x235375, .294, 2.01, 30.42, 1.17, 1.13, .056);
  panel(0x201e37, .294, 2.01, 30.451, 1.108, 1.06, .016);
  for (const [px, y, w, h] of [[-.042, 2.22, .26, .29], [.137, 1.872, .19, .216], [.523, 2.12, .39, .55]]) {
    panel(ink, px, y - .018, 30.465, w, h, .01);
    panel(px > .4 ? 0x66547d : 0x936f4c, px, y, 30.48, w, h, .018);
    panel(0x362439, px - w / 3, y + h * .41, 30.495, .034, .032, .01);
  }
  for (let i = 0; i < 4; i++) panel(0x302442, .523, 2.29 - .1 * i, 30.493, .26, .039, .01);

  panel(0x18182a, x, 1.135, 31.7, 3.99, .106, 1.4);
  panel(0x413f5a, x, 1.19, 31.7, 4, .037, 1.41);
  panel(0x008fb9, x, 1.116, 31.7, 4.005, .04, 1.415);
  for (const s of [-1, 1]) {
    panel(ink, x + s * 1.79, .55, 31.7, .206, 1.1, 1.25);
    panel(0x26243d, x + s * 1.79, .55, 32.33, .206, 1.1, .02);
  }
  collider(x, 31.7, 4, 1.42, 1.21);
  panel(ink, x, 1.238, 31.4, .78, .063, .38);
  panel(ink, x, 1.38, 31.4, .11, .33, .12);
  panel(ink, x, 1.898, 31.465, 2.37, .966, .124);
  panel(0x96225a, x, 1.898, 31.53, 2.358, .955, .022);
  sign(['Подписка на роботов', 'истекла'], x, 1.898, 31.545, 2.28, .875, '#ff4583', '#0b0c1c', 0, 'monitor');
  panel(ink, x, 1.23, 32.088, .976, .05, .315);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 13; j++) {
    panel(0xafa0ae, x + (j - 6) * .072, 1.26, 31.98 + i * .071, .063, .019, .058);
  }
  ball(0x402844, -1.386, 1.236, 32.074, .2, .124, .285, true);
  panel(0x71304a, -3.064, 1.325, 31.915, .21, .235, .21);
  for (let i = -1; i <= 1; i++) panel(0x2a203b, -3.064 + i * .046, 1.46, 31.91, .024, .26, .023, 0, 0, -.2 * i);
  panel(0x973453, -.43, 1.33, 31.85, .265, .25, .264);
  panel(0xb64969, -.43, 1.455, 31.85, .276, .02, .275);
  panel(0x34523c, -.43, 1.584, 31.85, .05, .28, .053);
  for (const s of [-1, 1]) panel(s < 0 ? 0x62743f : 0x506736, -.444 + s * .093,
    1.66 + s * .035, 31.85, .18, .154, .095, 0, .13, s * .38);

  // Кресло на крестовине.
  panel(ink, -2.864, .65, 32.84, .744, .133, .68);
  panel(0x791b47, -2.864, .719, 32.84, .744, .061, .68);
  panel(0x801d4c, -2.864, 1.177, 33.118, .737, 1.007, .142, .19);
  panel(0x20203a, -2.864, 1.152, 33.2, .748, 1.018, .109, .19);
  panel(ink, -2.864, .355, 32.84, .118, .61, .118);
  for (let i = 0; i < 3; i++) panel(ink, -2.864, .09, 32.84, .927, .102, .09, 0, i * Math.PI / 3);
  collider(-2.864, 32.895, .77, .87, 1.69);
}

function officeStorage({ sign, collider, tube, ball }, panel) {
  const x = -4.295, z = 34.305;
  panel(0x121224, x, .953, z, .876, 1.83, .54);
  panel(0x284463, x, 1.87, z, .887, .022, .547);
  for (let i = 0; i < 3; i++) {
    const y = .37 + .58 * i;
    panel(0x20203a, x + .453, y, z, .044, .526, .475);
    panel(0x00b8e4, x + .493, y + .083, z, .051, .069, .13);
  }
  panel(0x672b42, x, 1.974, z, .501, .19, .404);
  panel(0x93465a, x, 2.102, z, .523, .067, .42);
  collider(x, z, .989, .552, 2.14);
  panel(0x56213e, x, .33, 33.605, .794, .58, .658);
  panel(0x993f66, x + .4, .33, 33.605, .01, .58, .77);
  panel(0x9c5866, x, .624, 33.605, .8, .019, .661);
  panel(0x56213e, x, .636, 33.605, .077, .012, .662);
  sign([], x + .408, .33, 33.605, .29, .29, '#281631', '#71304a', Math.PI / 2, 'stamp');
  collider(x, 33.605, .8, .663, .64, false);

  collider(3.85, 34.5, 1.08, 1, 1.98, false);
  tube(0x672b42, 3.85, .43, 34.5, .82, .86, .82, true);
  tube(0x903657, 3.85, .846, 34.5, .872, .1, .872, true);
  for (let i = -2; i <= 2; i++) {
    ball(0x395b48, 3.85 + i * .19, 1.31, 34.5, .35, 1.32, .54, true, 0, 0, -.26 * i);
  }
}
