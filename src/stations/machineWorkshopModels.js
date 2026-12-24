'use strict';

function paintRackModel(model) {
  for (const x of [-.98, .98]) paintRackSection(model.section(x, 0, 1.25), x > 0);
}

function paintRackSection({ box, tube, bolts, motion, motions, accent }, active) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  const paints = [0xff4a87, 0xffc143, 0x4adb98, 0x42c8ee, 0xa579ed];
  for (const x of [-.68, .68]) for (const z of [-.43, .43]) {
    box(cast, x, 1.28, z, .09, 1.72, .09);
    box(steel, x, 1.28, z + .035, .045, 1.65, .025);
  }
  box(ink, 0, 1.28, -.48, 1.29, 1.69, .045);
  for (const [row, y] of [.56, 1.09, 1.62].entries()) {
    box(steel, 0, y, 0, 1.46, .085, 1.02);
    box(accent, 0, y + .02, .52, 1.39, .045, .023);
    for (let i = 0; i < paints.length; i++) {
      const x = (i - 2) * .257, tint = paints[(i + row) % paints.length];
      if (row === 2) {
        tube(bright, x, y + .205, -.12, .17, .30, .17);
        tube(tint, x, y + .205, -.12, .18, .15, .18);
        tube(ink, x, y + .365, -.12, .09, .055, .09);
      } else {
        const sample = active && row === 1 && i === 2;
        const can = sample ? motion(x, y + .19, .05, 'position', 'z', .42, 0) : { tube, box };
        if (sample) {
          motions.push({ target: can.group.rotation, axis: 'y', origin: 0, amplitude: .86,
            rate: t => Math.sin(t * 2.4) });
          can.box(bright, x, y + .19, .179, .058, .042, .01);
        }
        can.tube(steel, x, y + .19, .05, .225, .29, .225);
        can.tube(tint, x, y + .19, .05, .232, .18, .232);
        can.tube(bright, x, y + .34, .05, .241, .045, .241);
        can.box(ink, x, y + .19, .168, .105, .078, .014);
      }
    }
  }
  box(cast, 0, 2.14, 0, 1.48, .10, 1.06);
  box(amber, 0, 2.075, .38, 1.14, .025, .04, true);
  bolts(0, 2.14, .543, 1.34, .045);
}

function assemblyModel({ box, tube, ring, link, control, section, motion, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  section(0, .40).conveyor(1.22, 6.55, 1.92);
  for (const [u, side] of [[-1.6, 1], [1.65, -1]]) {
    const pallet = motion(u + side * .65, 1.39, .40, 'position', 'x', side * .48, t => Math.max(0, Math.sin(t * 2)));
    pallet.box(steel, u + side * .65, 1.39, .40, .78, .12, .68);
    pallet.box(ink, u + side * .65, 1.54, .40, .49, .19, .45);
    tube(cast, u, .83, -.96, .91, .78, .91);
    tube(accent, u, 1.28, -.96, .68, .18, .68);
    const arm = [[u, 1.42, -.96], [u, 3.07, -.78], [u + side * .65, 2.92, .40], [u + side * .65, 2.08, .40]];
    link(accent, arm[0], arm[1], .39);
    const upper = motion(...arm[2], 'position', 'y', .27, t => Math.max(-.25, Math.min(1, 1 + 1.25 * Math.sin(t * 2))));
    link(accent, arm[1], arm[2], .39);
    upper.link(steel, arm[2], arm[3], .20);
    for (const [x, y, z] of arm.slice(0, -1)) {
      tube(cast, x, y, z, .53, .38, .53, false, half);
      ring(bright, x, y, z + .22, .31, .31, .18);
    }
    upper.box(ink, u + side * .65, 2.04, .40, .48, .19, .38);
    for (const s of [-1, 1]) upper.box(amber, u + side * .65 + s * .21, 1.87, .40,
      .085, .34, .15, false, 0, 0, s * .15);
  }
  box(cast, 2.83, .91, -1.04, .62, .96, .72);
  control(2.83, 1.30, -.61, .61);
  box(steel, 0, 3.50, -1.02, 6.4, .18, .38);
  for (const x of [-3.02, 0, 3.02]) box(cast, x, 1.98, -1.12, .16, 3.1, .22);
  box(accent, 0, 3.38, -.91, 6.12, .04, .05, true);
}

function grindingModel({ box, tube, ring, table, bolts, control, motion, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  table(1.10, 3.88, 1.85);
  box(cast, 0, 1.43, -.23, 1.64, .48, 1.03);
  tube(accent, 0, 1.78, -.23, .74, 1.68, .74, false, 0, 0, half);
  for (let i = -4; i <= 4; i++) {
    tube(cast, i * .17, 1.78, -.23, .80, .06, .80, false, 0, 0, half);
  }
  for (const side of [-1, 1]) {
    const x = side * 1.1;
    tube(cast, x, 1.87, .04, 1.15, .50, 1.15, false, half);
    const wheel = motion(x, 1.87, .38, 'rotation', 'z', side * 24, 1, true);
    wheel.tube(side < 0 ? 0x9ca5a5 : 0x997d67, x, 1.87, .38, .98, .22, .98, false, half);
    wheel.ring(steel, x, 1.87, .51, .98, .98, .23);
    wheel.tube(bright, x, 1.87, .54, .36, .12, .36, false, half);
    wheel.tube(ink, x, 1.87, .61, .12, .06, .12, false, half);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      wheel.box(bright, x + .32 * Math.cos(a), 1.87 + .32 * Math.sin(a), .494, .06, .035, .012, false, 0, 0, a);
    }
    box(cast, x, 2.43, .17, 1.15, .20, .69);
    box(steel, x, 1.35, .63, 1.20, .10, .48);
    box(amber, x, 2.54, .28, .87, .04, .12, true);
    bolts(x, 1.35, .879, .94, .05);
  }
  const blade = motion(-1.27, 1.55, .54, 'position', 'x', .34, 4);
  blade.box(bright, -1.27, 1.52, .75, .21, .055, .49, false, .15);
  blade.box(ink, -1.27, 1.46, 1.07, .16, .11, .26, false, .15);
  box(bright, -.80, 1.26, .65, .58, .08, .18, false, 0, -.2);
  control(0, 1.06, .96, .62);
}

function weldingModel(model) {
  weldingCart(model.section(-1.25, 0, 1.22));
  const { box, tube, link, accent, half, section, motion } = model;
  const { cast, steel, ink, amber } = MACHINE_METAL;
  section(1.03, 0).table(1.12, 2.34, 1.77);
  box(ink, 1.03, 1.24, 0, 1.76, .13, 1.14);
  for (const x of [.30, 1.77]) {
    box(steel, x, 1.43, 0, .23, .32, .86);
    box(cast, x, 1.62, 0, .38, .11, .47);
    tube(steel, x, 1.68, .08, .19, .14, .19, false, half);
  }
  box(steel, 1.03, 1.32, 0, 1.04, .12, .40);
  box(cast, 1.03, 1.42, 0, .24, .09, .40);
  for (const x of [-.02, 2.08]) box(cast, x, 1.77, -.80, .10, 1.32, .10);
  box(0x50736a, 1.03, 1.92, -.80, 2.05, 1.00, .07);
  box(accent, 1.03, 2.44, -.76, 2.14, .07, .11, true);
  const torch = motion(1.03, 1.47, -.16, 'position', 'z', .32, 3);
  torch.link(amber, [.43,1.81,-.16], [.89,1.62,-.16], .115);
  torch.link(steel, [.89,1.62,-.16], [1.03,1.47,-.16], .046);
  torch.link(ink, [.43,1.81,-.16], [-.23,1.32,.02], .06);
  const arc = model.process(1.03, 1.47, -.16, (g, t, power) => {
    g.position.z += .16 * (1 - Math.cos(3*t)) * power;
    g.scale.setScalar(power * (1 + .28 * Math.sin(43*t)));
  });
  arc.ball(0xe4ffff, 1.03,1.47,-.16, .08,.08,.08, true);
  arc.box(0x83eaff, 1.03,1.475,-.16, .18,.012,.014, true);
  arc.box(0x83eaff, 1.03,1.475,-.16, .012,.15,.014, true);
}

function weldingCart({ box, tube, taper, ring, link, vents, control, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  box(cast, -.25, .94, .06, .83, 1.02, .88);
  box(accent, -.25, 1.02, .49, .75, .81, .10);
  vents(-.25, .82, .552, .60, 6);
  control(-.25, 1.28, .56, .64);
  for (const x of [-.60, .12]) {
    tube(ink, x, .48, .30, .24, .10, .24, false, 0, 0, half);
    tube(steel, x, .48, .30, .12, .12, .12, false, 0, 0, half);
  }
  box(ink, -.25, 1.50, -.12, .36, .08, .12);
  for (const x of [-.43, -.07]) box(ink, x, 1.47, -.12, .08, .13, .12);
  tube(steel, .44, 1.18, -.10, .36, 1.44, .36);
  taper(steel, .44, 1.96, -.10, .36, .14, .36);
  tube(bright, .44, 2.07, -.10, .10, .11, .10);
  for (const y of [.72, 1.64]) tube(cast, .44, y, -.10, .40, .09, .40);
  tube(amber, .44, 1.88, -.10, .37, .13, .37);
  tube(cast, .57, 2.09, .02, .12, .19, .12, false, 0, 0, half);
  tube(bright, .64, 2.09, .09, .14, .055, .14, false, half);
  const cable = [[.56, 2.06, .02], [.64, 1.80, .24], [.61, 1.01, .40], [.41, .70, .44], [.06, .71, .47]];
  for (let i = 1; i < cable.length; i++) link(ink, cable[i - 1], cable[i], .042);
  ring(ink, .06, 1.09, .36, .40, .40, .36);
  link(cast, [-.23, 1.64, .18], [.18, 1.64, .27], .085);
  link(bright, [.18, 1.64, .27], [.27, 1.52, .31], .059);
}

function foundryModel({ box, tube, taper, ring, link, control, hazard, motion, process, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  const cx = -.70, cz = -.54;
  box(cast, cx, .72, cz, 4.12, .55, 4.12);
  tube(cast, cx, 3.02, cz, 3.72, 4.10, 3.72);
  taper(steel, cx, 5.32, cz, 3.72, .68, 3.72);
  tube(ink, cx, 5.75, cz, 1.78, .23, 1.78);
  tube(steel, cx, 6.46, cz, 1.29, 1.39, 1.29);
  tube(cast, cx, 7.18, cz, 1.54, .24, 1.54);
  ring(bright, cx, 7.30, cz, 1.25, 1.25, .40, false, half);
  for (const y of [1.01, 2.67, 4.90]) {
    tube(steel, cx, y, cz, 3.87, .20, 3.87);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      tube(bright, cx + Math.sin(a) * 1.83, y + .14, cz + Math.cos(a) * 1.83, .12, .13, .12);
    }
  }
  for (const s of [-1, 1]) {
    const z = cz + s * 1.87;
    box(ink, cx, 2.02, z, 2.14, 1.48, .20);
    motion(cx, 2.02, z + s * .13, 'scale', 'y', -.20, 4)
      .box(0xff6929, cx, 2.02, z + s * .13, 1.72, 1.13, .06, true);
    for (let i = -2; i <= 2; i++) box(cast, cx + i * .34, 2.02, z + s * .21, .14, 1.31, .12);
    box(steel, cx, 2.72, z + s * .19, 2.02, .14, .24);
    box(steel, cx, 1.32, z + s * .19, 2.02, .14, .24);
  }
  for (const x of [cx - 1.54, cx + 1.54]) {
    box(cast, x, 3.26, cz + 1.06, .30, 2.30, .42);
    link(steel, [x, 4.25, cz + 1.06], [x, 5.23, cz + .65], .29);
  }
  for (const x of [-2.82, -2.35]) box(steel, x, 3.51, 1.29, .07, 4.96, .12);
  for (let i = 0; i < 14; i++) box(steel, -2.585, 1.13 + i * .34, 1.29, .47, .055, .10);
  box(cast, cx, 5.14, 1.22, 4.1, .14, .95);
  for (const x of [-2.66, -.70, 1.18]) box(steel, x, 5.65, 1.65, .07, .94, .08);
  box(amber, cx, 6.10, 1.65, 4.10, .07, .08);
  link(steel, [.90, 2.83, .08], [2.08, 2.31, .64], .44);
  tube(ink, 2.08, 2.31, .64, .45, .29, .45);
  const pour = process(2.08, 2.17, .64, (g, t, p) => g.scale.set(.86 + .15*Math.sin(t*21), p, 1));
  pour.tube(0xffcb50, 2.08, 1.95, .64, .16, .44, .16, true);
  box(cast, 2.08, .75, .64, 1.82, .60, 2.02);
  tube(cast, 2.08, 1.39, .64, 1.40, .68, 1.40);
  ring(steel, 2.08, 1.75, .64, 1.45, 1.45, .55, false, half);
  motion(2.08, 1.75, .64, 'position', 'y', .045, 3).tube(0xff941f, 2.08, 1.75, .64, 1.08, .035, 1.08, true);
  box(cast, 2.42, 1.02, 2.04, 1.10, 1.15, .82);
  control(2.42, 1.45, 2.50, .85);
  hazard(cx, .77, 1.58, 2.78);
  tube(accent, 2.42, 1.70, 2.04, .20, .16, .20, true);
}

function stampingModel({ box, tube, ring, bolts, control, hazard, motion, accent, half }) {
  const { ink, cast, steel, bright } = MACHINE_METAL;
  box(cast, 0, .77, 0, 4.40, .70, 3.0);
  box(steel, 0, 1.18, 0, 4.40, .20, 2.90);
  for (const x of [-1.88, 1.88]) {
    box(accent, x, 3.00, -.15, .59, 3.48, 2.42);
    box(cast, x, 3.00, 1.07, .62, 3.48, .20);
    for (const y of [1.52, 2.56, 3.60, 4.50]) bolts(x, y, 1.19, .40, .18);
  }
  box(cast, 0, 4.75, -.15, 4.45, .72, 2.73);
  box(accent, 0, 4.75, 1.27, 4.30, .58, .12);
  tube(cast, 0, 4.03, -.08, 1.46, .76, 1.46);
  tube(steel, 0, 3.63, -.08, 1.28, .18, 1.28);
  const press = motion(0, 2.28, -.08, 'position', 'y', -.48, t => Math.max(0, Math.sin(3*t)) ** 2);
  press.tube(bright, 0, 2.94, -.08, .64, 1.20, .64);
  for (const x of [-1.02, 1.02]) tube(steel, x, 3.10, -.08, .18, 2.58, .18);
  press.box(steel, 0, 2.28, -.08, 2.75, .24, 1.94);
  press.box(ink, 0, 2.08, -.08, 1.24, .20, 1.30);
  box(ink, 0, 1.31, -.08, 2.75, .11, 2.16);
  box(bright, 0, 1.43, -.08, 1.08, .14, .86);
  for (const x of [-1.07, -.54, .54, 1.07]) box(cast, x, 1.38, -.08, .09, .05, 2.05);
  for (const x of [-1.51, 1.51]) box(0xff7143, x, 1.78, 1.26, .07, 1.0, .07, true);
  hazard(0, 4.73, 1.35, 2.75);
  box(cast, 1.82, 1.15, 1.39, .69, .70, .44);
  control(1.82, 1.40, 1.64, .62);
  ring(bright, -1.60, 1.13, 1.54, .29, .29, .21);
}
