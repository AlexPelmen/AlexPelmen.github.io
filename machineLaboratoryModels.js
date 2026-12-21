'use strict';

function electronicsModel(model) {
  electronicsDesk(model.section(-.90, 0, 1.16));
  electronicsDesk(model.section(.90, 0, 1.16), true);
  const { box, accent } = model;
  box(MACHINE_METAL.steel, 0, 1.16, 0, 3.43, .06, 1.25);
  box(accent, 0, 1.10, .63, 3.35, .034, .024);
}

function electronicsDesk({ box, tube, ring, link, table, vents, motion, sign, motions, accent, half }, active = false) {
  const { ink, cast, steel, bright, green } = MACHINE_METAL;
  table(1.04);
  box(ink, .42, .76, -.03, .47, .55, .81);
  box(cast, .42, .76, .39, .46, .54, .06);
  for (const y of [.65, .88]) {
    ring(steel, .42, y, .43, .22, .22, .20);
    tube(ink, .42, y, .44, .17, .025, .17, false, half);
    for (let i = 0; i < 3; i++) box(steel, .42, y, .46, .15, .026, .012, false, 0, 0, i * Math.PI / 3);
    tube(accent, .42, y, .47, .06, .016, .06, true, half);
  }
  box(ink, -.10, 1.15, -.17, .48, .07, .32);
  box(steel, -.10, 1.32, -.19, .10, .31, .12);
  box(cast, -.10, 1.73, -.22, 1.02, .59, .18);
  box(ink, -.10, 1.73, -.115, .95, .53, .04);
  box(0x14404b, -.10, 1.75, -.09, .88, .43, .015, true);
  for (let i = 0; i < 6; i++) {
    box(i === 0 ? accent : 0x4abad2, -.51 + (.27 + .05 * (i % 3)) / 2,
      1.91 - i * .058, -.077, .27 + .05 * (i % 3), .018, .008, true);
  }
  for (let i = 0; i < 8; i++) {
    const x = .02 + i * .044;
    const meter = active ? motion(x, 1.545, -.077, 'scale', 'y', .8, 3 + i * .65) : { box };
    meter.box(green, x, 1.57 + (i % 4) * .024, -.077, .032, .05 + (i % 4) * .048, .008, true);
  }
  if (active) {
    const screen = sign(['НЯШМАШ'], -.10, 1.75, -.067, .88, .43, '#67ffdf', '#071828');
    screen.visible = false;
    let frame = -1;
    motions.push({ update(t, power) {
      screen.visible = power > .1;
      const next = Math.floor(t * 24);
      if (!screen.visible || next === frame) return;
      frame = next;
      drawFactoryLogo(screen.material.map, t);
    } });
  }
  box(ink, -.18, 1.15, .29, .72, .055, .34);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 12; i++) {
    box(steel, -.48 + i * .053, 1.183, .175 + row * .064, .044, .017, .051);
  }
  box(0x306f54, .45, 1.15, .20, .31, .035, .42);
  for (const z of [.06, .20, .34]) {
    box(ink, .45, 1.185, z, .13, .04, .09);
    for (const x of [.36, .54]) box(bright, x, 1.18, z, .045, .016, .08);
  }
  link(ink, [.35, 1.49, -.30], [.51, 1.18, -.35], .035);
  link(ink, [.51, 1.18, -.35], [.42, .93, -.34], .035);
  vents(-.38, .79, .37, .35, 4);
}

function drawFactoryLogo(map, t) {
  const canvas = map.image;
  const g = canvas.getContext?.('2d');
  if (!g) return;
  const { width: w, height: h } = canvas;
  g.fillStyle = '#061629';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#113448';
  for (let x = t * 38 % 48; x < w; x += 48) g.fillRect(x, 0, 2, h);
  for (let y = 0; y < h; y += 48) g.fillRect(0, y, w, 2);
  g.textAlign = 'center';
  g.font = 'bold 154px Arial';
  g.fillStyle = '#127596';
  g.fillText('НЯШМАШ', w/2 + 5, 310);
  g.fillStyle = '#9bfff1';
  g.fillText('НЯШМАШ', w/2, 302);
  for (let i = 0; i < 21; i++) {
    g.fillStyle = i === Math.floor(t*10)%21 ? '#ffbe50' : '#2ae7d1';
    const bar = 36 + 26 * Math.sin(t * 5 - i * .65);
    g.fillRect(w/2 - 206 + i*20, 150 - bar, 12, bar);
  }
  g.fillStyle = '#16cbb9';
  g.fillRect(160, 370, (w-320) * (t*.35 % 1), 8);
  g.fillStyle = '#76ffed19';
  g.fillRect(0, t * 180 % h, w, 26);
  map.needsUpdate = true;
}

function testingModel({ box, tube, ring, bolts, table, control, link, motion, process, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  table(1.06, 4.46, 2.24);
  box(cast, -1.35, 1.63, -.32, 1.38, 1.05, 1.02);
  box(steel, -1.35, 1.77, .23, 1.29, .75, .12);
  box(ink, -1.35, 1.78, .305, 1.17, .63, .036);
  box(0x23434b, -1.35, 1.78, .33, 1.10, .56, .015, true);
  for (let i = 0; i < 7; i++) {
    const height = [ .06, .16, .11, .38, .25, .13, .08 ][i];
    box(accent, -1.81 + i * .15, 1.53 + height / 2, .345, .095, height, .01, true);
  }
  control(-1.35, 1.28, .30, .88);
  bolts(-1.35, 1.77, .305, 1.17, .62);
  box(ink, .87, 1.17, .08, 2.18, .12, 1.80);
  tube(steel, .87, 1.26, .08, 1.70, .12, 1.70);
  ring(accent, .87, 1.33, .08, 1.50, 1.50, .19, true, half);
  for (const x of [-.11, 1.85]) {
    box(steel, x, 2.16, -.72, .19, 2.05, .26);
    box(accent, x, 2.16, -.578, .065, 1.65, .025, true);
  }
  box(cast, .87, 3.17, -.72, 2.17, .22, .40);
  box(steel, .87, 3.03, -.20, .48, .19, 1.22);
  const probe = motion(.87, 2.86, .08, 'position', 'y', -.20, 3.2);
  probe.tube(ink, .87, 2.86, .08, .47, .22, .47);
  probe.tube(amber, .87, 2.73, .08, .31, .035, .31, true);
  const beam = process(.87, 1.57, .08, (g,t) => {
    const height = 1.14 - .10 * (1 - Math.cos(t * 3.2));
    const shift = .22 * Math.sin(t * 3.2);
    g.position.x += shift;
    g.scale.y = Math.hypot(height, shift) / 1.14;
    g.rotation.z = Math.atan(shift / height);
  });
  beam.tube(0x6bfff1, .87, 2.14, .08, .022, 1.14, .022, true);
  const line = motion(.87, 1.58, .08, 'position', 'x', .22, t => Math.sin(t * 3.2));
  line.box(0x6bfff1, .87, 1.58, .08, .027, .02, .50, true);
  box(bright, .87, 1.46, .08, .50, .22, .55);
  tube(cast, 1.84, 1.24, .81, .30, .19, .30);
  tube(accent, 1.84, 1.35, .81, .22, .045, .22, true);
}

function chemicalModel(model) {
  model.table(1.10, 3.50, 1.56);
  chemicalBench(model.section(-.86, 0, 1.08));
  chemicalBench(model.section(.86, 0, 1.08), true);
  const { box, accent } = model;
  box(MACHINE_METAL.cast, 0, 1.83, -.76, 3.47, .13, .11);
  box(accent, 0, 1.77, -.69, 3.23, .035, .04, true);
}

function chemicalBench({ box, tube, taper, ball, ring, link, motion, process, accent, half }, second = false) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  const glass = new THREE.MeshPhongMaterial({
    color: 0xffffff, transparent: true, opacity: .30, depthWrite: false, shininess: 85,
  });
  box(0x516771, -.29, .81, 0, .66, .33, .85);
  box(steel, -.29, .81, .44, .65, .32, .055);
  box(ink, -.29, .86, .48, .28, .04, .05);
  const liquids = second ? [0xed73c0, 0xf1ba4d, 0x4ce4fb, 0x69ea89] : [0x69ea89, 0x4ce4fb, 0xf1ba4d, 0xed73c0];
  box(cast, -.41, 1.16, -.18, .51, .07, .51);
  for (const z of [-.40, .04]) box(steel, -.41, 1.34, z, .49, .36, .05);
  box(steel, -.41, 1.50, -.18, .56, .055, .47);
  for (let i = 0; i < 4; i++) {
    const x = -.60 + i * .13;
    tube(0xcfedf5, x, 1.56, -.18, .092, .49, .092, glass);
    ball(liquids[i], x, 1.34, -.18, .069, .074, .069, true);
    tube(liquids[i], x, 1.45, -.18, .070, .22, .070, true);
    tube(cast, x, 1.81, -.18, .10, .05, .10);
  }
  for (const [x, z, tint] of [[.06, .20, liquids[0]], [.46, -.24, liquids[1]]]) {
    taper(0xcfedf5, x, 1.32, z, .36, .33, .36, glass);
    taper(tint, x, 1.24, z, .305, .15, .305, true);
    tube(0xcfedf5, x, 1.54, z, .12, .20, .12, glass);
    ring(steel, x, 1.65, z, .15, .15, .10, false, half);
    if (second) for (let i = 0; i < 4; i++) {
      const bubble = process(x, 1.30, z, (g,t) => {
        const rise = (t * .93 + i * .25) % 1;
        g.position.y += rise * .28;
        g.scale.setScalar(1 - rise * .65);
      });
      bubble.ball(0xffffff, x + .036*Math.cos(i*2), 1.30, z, .031,.031,.031, true);
    }
  }
  tube(cast, .54, 1.15, .28, .27, .08, .27);
  tube(steel, .54, 1.33, .28, .09, .31, .09);
  ball(amber, .54, 1.49, .28, .07, .13, .07, true);
  tube(steel, .68, 1.65, -.42, .055, 1.0, .055);
  link(steel, [.68, 2.06, -.42], [.46, 2.06, -.24], .055);
  tube(accent, .46, 1.93, -.24, .085, .27, .085, true);
  if (second) motion(.46, 1.78, -.24, 'position', 'y', -.43, t => (t * 1.6 % 1) ** 2)
    .ball(0x84faff, .46, 1.78, -.24, .04,.064,.04, true);
  box(ink, -.04, 1.14, -.42, .20, .035, .15);
}

function maintenanceModel(model) {
  const { box, tube, ring, link, control, motion, accent, half } = model;
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  model.section(-1.01, .27).conveyor(1.29, 4.63, 2.17);
  repairWorkbench(model.section(2.27, .05, 1.34));
  for (const x of [-2.64, .62]) {
    box(cast, x, 2.0, -1.08, .31, 3.10, .34);
    box(accent, x, 2.03, -.883, .10, 2.84, .04, true);
  }
  box(cast, -1.01, 3.51, -1.08, 3.62, .32, .62);
  box(steel, -1.01, 3.33, -.77, 3.35, .13, .21);
  box(bright, -1.01, 3.27, -.64, 3.12, .045, .08, true);
  box(cast, -1.03, 3.36, -.31, .72, .41, 1.31);
  const head = motion(-1.03, 2.21, .11, 'position', 'y', -.14, 4);
  head.tube(steel, -1.03, 2.75, .11, .31, .98, .31);
  head.tube(accent, -1.03, 2.31, .11, .38, .12, .38, true);
  head.box(ink, -1.03, 2.21, .11, .81, .18, .62);
  for (const s of [-1, 1]) head.box(steel, -1.03 + s * .32, 2.17, .11, .13, .09, .23);
  box(cast, -1.03, 1.64, .27, 1.29, .42, .82);
  box(steel, -1.03, 1.92, .27, .97, .15, .67);
  for (const x of [-1.62, -.44]) {
    tube(ink, x, 1.68, .27, .70, .36, .70, false, 0, 0, half);
    tube(steel, x, 1.68, .27, .45, .40, .45, false, 0, 0, half);
  }
  ring(accent, -1.03, 1.75, .70, .42, .42, .16, true);
  link(amber, [-2.59, 2.37, -.89], [-2.0, 1.99, .33], .13);
  box(cast, -2.69, 1.17, 1.37, .70, .55, .28);
  control(-2.69, 1.37, 1.53, .61);
}

function repairWorkbench({ box, tube, ring, link, table, control, bolts, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  table(1.04);
  box(cast, -.39, .77, 0, .55, .46, .86);
  for (const y of [.65, .87]) {
    box(accent, -.39, y, .45, .52, .18, .055);
    box(bright, -.39, y + .02, .49, .24, .038, .035);
  }
  for (const x of [-.65, .65]) box(steel, x, 1.65, -.44, .08, 1.04, .09);
  box(cast, 0, 1.68, -.44, 1.30, .99, .07);
  for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) {
    box(ink, i * .11, 1.68 + j * .12, -.397, .027, .027, .013);
  }
  for (const [x, y, angle] of [[-.45, 1.69, .22], [-.17, 1.75, -.21]]) {
    box(steel, x, y, -.34, .075, .38, .045, false, 0, 0, angle);
    ring(bright, x - Math.sin(angle) * .19, y + .19, -.34, .18, .18, .18);
  }
  box(amber, .13, 1.59, -.34, .19, .27, .09);
  box(steel, .13, 1.81, -.34, .30, .11, .10);
  link(bright, [.37, 1.45, -.34], [.57, 1.92, -.34], .052);
  tube(amber, .39, 1.50, -.34, .10, .18, .10, false, 0, 0, -.40);
  box(steel, 0, 2.14, -.36, 1.36, .08, .25);
  box(0xe4f7ff, 0, 2.085, -.29, 1.15, .03, .08, true);
  box(cast, .40, 1.18, .24, .48, .15, .46);
  for (const x of [.20, .58]) {
    box(steel, x, 1.31, .24, .14, .21, .29);
    box(bright, x, 1.44, .24, .16, .055, .31);
  }
  tube(steel, .40, 1.33, .48, .07, .36, .07, false, 0, 0, half);
  tube(cast, .40, 1.33, .52, .13, .08, .13, false, half);
  box(ink, -.27, 1.20, .20, .39, .15, .33);
  tube(steel, -.27, 1.29, .20, .30, .09, .30);
  tube(accent, -.27, 1.35, .20, .13, .05, .13, true);
  bolts(-.27, 1.20, .38, .29, .08);
  control(.30, .80, .48, .35);
}
