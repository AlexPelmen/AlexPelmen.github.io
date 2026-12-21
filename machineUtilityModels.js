'use strict';

function packagingModel({ box, tube, ring, control, conveyor, motion, accent, half }) {
  const { ink, cast, steel, bright, amber } = MACHINE_METAL;
  conveyor(1.16, 6.05, 2.18);
  for (const x of [-1.12, 1.12]) {
    for (const z of [-.98, .98]) box(accent, x, 2.18, z, .24, 2.02, .22);
    box(cast, x, 3.21, 0, .32, .29, 2.24);
  }
  box(cast, 0, 3.23, -.91, 2.46, .22, .30);
  box(steel, .10, 2.65, 0, .66, 1.0, .91);
  for (const y of [2.28, 2.90]) tube(steel, .10, y, .44, .49, .31, .49, false, 0, 0, half);
  tube(amber, .10, 2.90, .44, .62, .24, .62, false, 0, 0, half);
  ring(bright, .25, 2.90, .44, .42, .42, .18, false, 0, half);
  const cycle = t => t % 2.6;
  const seal = t => Math.max(0, 1 - Math.abs(cycle(t) - 1.35) * 2.4) ** 2;
  motion(.10, 2.20, 0, 'position', 'y', -.065, seal).box(ink, .10, 2.20, 0, .63, .21, 1.28);
  for (const [x, h] of [[-2.27, .55], [-.40, .72], [2.21, .48]]) {
    const y = 1.27 + h / 2;
    const parcel = motion(x, y, 0, 'position', 'x', .50, t =>
      THREE.MathUtils.smoothstep(cycle(t), 0, .90) - THREE.MathUtils.smoothstep(cycle(t), 1.82, 2.6));
    parcel.box(0xc39660, x, y, 0, .88, h, 1.08);
    parcel.box(0x9b6f42, x, y + h / 2, 0, .89, .04, 1.09);
    parcel.box(0xffd294, x, y + h / 2 + .03, 0, .14, .02, 1.09);
    parcel.box(0xffd294, x, y, .55, .14, h, .023);
    parcel.box(bright, x - .24, y, .567, .19, .13, .012);
  }
  box(cast, 1.35, 1.58, 1.12, .52, .48, .23);
  control(1.35, 1.61, 1.24, .49);
}

function warehouseModel(model) {
  warehouseStack(model.section(-1.26, 0, 1.55));
  warehouseStack(model.section(1.26, .03, 1.45), true);
}

function warehouseStack({ box, sign, motion, process, accent }, active = false) {
  const { ink, steel, bright } = MACHINE_METAL;
  for (const z of [-.4, 0, .4]) box(0x8e6945, 0, .47, z, 1.38, .11, .13);
  for (let i = -2; i <= 2; i++) box(0xc39c68, i * .29, .57, 0, .25, .085, 1.06);
  const staticBox = box;
  function crate(x, y, z, w, h, d, tone) {
    const { box } = active && x === .45 ? motion(x, y, z, 'position', 'z', .29, 0) : { box: staticBox };
    box(tone, x, y, z, w, h, d);
    box(0x977044, x, y + h / 2, z, w + .025, .055, d + .025);
    for (const side of [-1, 1]) {
      box(0xe4b87b, x + side * w * .36, y, z, .065, h + .035, d + .035);
      box(ink, x, y + h * .21, z + side * (d / 2 + .014), w * .26, .07, .018);
      for (let i = 0; i < 3; i++) box(0x99713e, x, y - h * .29 + i * .11,
        z + side * (d / 2 + .008), w * .53, .014, .014);
    }
    box(bright, x + w * .25, y - h * .12, z + d / 2 + .019, w * .22, .11, .014);
  }
  if (active) {
    const scan = process(.45, 1.32, .69, (g,t,power) => {
      g.position.y += .23 * (1 - Math.cos(t * 3.8));
      g.position.z -= .29 * (1 - power);
    });
    scan.box(0x5affea, .45, 1.32, .69, .43, .009, .008, true);
  }
  crate(-.37, .88, 0, .67, .54, .98, 0xb18a5c);
  crate(.38, .91, 0, .71, .60, .98, 0xc59b65);
  crate(-.27, 1.49, -.09, .83, .59, .78, 0xba905f);
  crate(.45, 1.48, .12, .48, .48, .68, 0x9d754a);
  crate(-.05, 2.00, -.12, .78, .35, .70, 0xd1a66e);
  box(accent, .30, 2.03, -.12, .055, .39, .73);
  for (const x of [-.66, .66]) box(steel, x, .58, .53, .08, .10, .045);
  sign(['СКЛАД'], -.27, 1.54, .319, .32, .14, '#e8d7af', '#4d3827');
}

function powerModel(model) {
  for (const x of [-.96, .96]) powerCabinet(model.section(x, 0, 1.22), x > 0);
  const { box, tube, accent } = model;
  const { cast, steel } = MACHINE_METAL;
  box(cast, 0, 2.50, -.16, 3.70, .18, 1.19);
  for (const x of [-1.48, -.51, .51, 1.48]) {
    tube(steel, x, 2.58, -.35, .24, .12, .24);
    box(accent, x, 2.50, .46, .25, .055, .03, true);
  }
}

function powerCabinet({ box, tube, bolts, vents, control, hazard, link, motion, accent, half }, active) {
  const { ink, cast, steel, bright, amber, green, red } = MACHINE_METAL;
  box(cast, 0, 1.30, -.03, 1.40, 1.77, .98);
  box(steel, 0, 2.18, -.03, 1.47, .12, 1.05);
  box(ink, -.30, 1.48, .48, .72, 1.13, .07);
  for (const x of [-.52, -.29, -.06]) {
    if (active) {
      const meter = motion(x, 1.01, .62, 'scale', 'y', 9, 3 + x * 3);
      meter.box(green, x, 1.02, .62, .095, .02, .015, true);
    }
    box(0xb1793f, x, 1.52, .525, .055, .95, .045);
    for (const y of [1.20, 1.51, 1.82]) {
      box(0xa6b8bf, x, y, .55, .17, .23, .065);
      box(ink, x, y, .594, .09, .12, .025);
      box(y === 1.2 ? red : green, x, y + .031, .609, .065, .035, .012, true);
    }
  }
  box(0x8397a0, .39, 1.47, .48, .57, 1.12, .085);
  bolts(.39, 1.47, .534, .45, .99);
  control(.39, 1.60, .54, .43);
  const switchHandle = active ? motion(.39, 1.38, .552, 'rotation', 'z', 1.1, 0) : { tube, box };
  switchHandle.tube(ink, .39, 1.38, .552, .11, .05, .11, false, half);
  switchHandle.box(steel, .39, 1.32, .59, .055, .16, .055);
  box(amber, .39, 1.23, .551, .24, .17, .035);
  box(ink, .39, 1.26, .578, .035, .10, .015, false, 0, 0, -.54);
  box(ink, .39, 1.20, .578, .035, .10, .015, false, 0, 0, -.54);
  for (const x of [-.52, -.24, .24, .52]) {
    link(ink, [x, .50, .22], [x, 1.01, .29], .10);
    tube(accent, x, .92, .29, .12, .07, .12, true);
  }
  vents(0, .61, .49, 1.10, 3);
  hazard(0, 2.12, .512, 1.26);
}

function coolingModel(model) {
  for (const x of [-.92, .92]) coolingCabinet(model.section(x, 0, 1.25), x > 0);
  const { box, tube, accent, half } = model;
  const { ink, cast, steel } = MACHINE_METAL;
  box(cast, 0, 2.62, -.09, 3.51, .15, 1.42);
  for (const x of [-1.00, 1.00]) {
    box(ink, x, 2.62, .65, .71, .10, .06);
    for (let i = -2; i <= 2; i++) box(steel, x + i * .12, 2.62, .69, .045, .07, .03);
  }
  box(accent, 0, 2.63, .71, .19, .05, .025, true);
}

function coolingCabinet({ box, tube, sign, vents, control, bolts, motion, accent, half }, active) {
  const { ink, cast, steel, bright, ivory } = MACHINE_METAL;
  if (active) {
    box(cast, -.04, 1.30, -.48, 1.34, 1.76, .14);
    box(ivory, -.04, .95, -.03, 1.23, 1.07, 1.07);
    for (const x of [-.66,.58]) box(ivory, x, 1.33, -.03, .10, 1.68, 1.07);
    for (const y of [1.50,2.13]) box(steel, -.04, y, 0, 1.18, .05, .99);
    box(0xbaffff, -.04, 2.09, .27, .96, .03, .08, true);
    for (const x of [-.47, -.25]) {
      tube(steel, x, 1.735, .19, .18, .41, .18);
      tube(0xf1ad35, x, 1.74, .19, .185, .35, .185);
      tube(ink, x, 1.94, .19, .065, .007, .03);
      box(ivory, x, 1.75, .283, .13, .065, .01, false, 0, 0, .28);
    }
    for (let i = 0; i < 2; i++) {
      box(ivory, .19, 1.61 + i*.16, .15, .55, .15, .38);
      box(0xe14c39, .19, 1.675 + i*.16, .15, .57, .04, .40);
      sign(['ПЕЛЬМЕНИ'], .19, 1.598 + i*.16, .345, .46, .10, '#772321', '#fff2ca');
    }
    box(0xe7b56e, .19, 1.95, .15, .16, .49, .15, false, 0, 0, 1.57);
    box(ivory, .14, 1.95, .15, .17, .33, .16, false, 0, 0, 1.57);
  } else {
    box(cast, -.04, 1.30, -.03, 1.34, 1.76, 1.04);
    box(ivory, -.04, 1.33, -.03, 1.23, 1.68, 1.07);
    box(ink, -.04, 1.32, .50, 1.22, 1.68, .065);
  }
  for (const [y, h] of [[.98, .95], [1.82, .65]]) {
    const door = active && y > 1 ? motion(.55, y, .60, 'rotation', 'y', 1.42, 0) : { box, control };
    door.box(steel, -.04, y, .544, 1.18, h, .11);
    door.box(ivory, -.04, y, .607, 1.11, h - .07, .023);
    door.box(cast, -.48, y, .626, .08, h * .53, .04);
    door.box(bright, -.48, y, .65, .05, h * .44, .045);
    if (y > 1) door.control(.29, 1.68, .622, .34);
  }
  box(accent, -.04, 2.13, .535, 1.22, .10, .10);
  for (let i = 0; i < 5; i++) {
    box(steel, .65, .66 + i * .078, -.08, .06, .026, .74);
  }
  box(cast, -.04, .53, -.03, 1.28, .17, 1.08);
  vents(-.04, .53, .53, 1.05, 2);
  for (const x of [-.47, .39]) {
    tube(ink, x, .46, -.28, .14, .11, .14);
    bolts(x, 2.11, .593, .08, .04);
  }
}

function recyclingModel({ box, tube, ring, bolts, control, hazard, motion, process, accent, half }) {
  const { ink, cast, steel, bright } = MACHINE_METAL;
  box(cast, 0, 1.35, -.03, 4.10, 1.82, 2.96);
  box(accent, 0, 1.33, 1.49, 3.77, 1.58, .10);
  box(ink, -.60, 1.18, 1.565, 2.30, 1.20, .08);
  const hatch = motion(-1.69, 1.18, 1.62, 'rotation', 'y', -.32, 0);
  hatch.box(steel, -.60, 1.18, 1.62, 2.18, 1.04, .08);
  hatch.box(cast, -.60, 1.39, 1.69, .66, .13, .09);
  bolts(0, 1.33, 1.57, 3.55, 1.40);
  control(1.43, 1.52, 1.58, .70);
  box(cast, 0, 2.30, 0, 4.18, .26, 3.08);
  for (const x of [-.69, .69]) {
    const roller = motion(x, 2.70, 0, 'rotation', 'z', x * 14, 1, true);
    roller.tube(steel, x, 2.70, 0, .56, 2.52, .56, false, half);
    for (let i = -5; i <= 5; i++) {
      const z = i * .22;
      roller.tube(cast, x, 2.70, z, .81, .11, .81, false, half);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * .4 + i * .39;
        roller.box(bright, x + .37 * Math.cos(a), 2.70 + .37 * Math.sin(a), z,
          .22, .17, .12, false, 0, 0, a);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const scrap = process(0, 4.12, -.76 + i * .5, (g, t, power) => {
      const drop = (t * .86 + i / 4) % 1;
      g.position.y -= 1.60 * drop ** 2;
      g.rotation.z = drop * 3;
      g.scale.setScalar(power * Math.min(1, 8 * drop, 5 * (1 - drop)));
    });
    scrap.box(i % 2 ? steel : bright, 0, 4.12, -.76 + i * .5, .61, .15, .31, false, .6, .3, i);
  }
  for (const s of [-1, 1]) {
    box(steel, s * 1.67, 3.56, 0, .14, 1.55, 2.86, false, 0, 0, -s * .34);
    box(accent, 0, 3.56, s * 1.40, 3.85, 1.54, .12, false, s * .24);
    box(cast, s * 1.94, 4.28, 0, .25, .14, 3.14);
    box(cast, 0, 4.28, s * 1.58, 4.03, .14, .23);
    box(cast, s * 1.76, 2.59, 0, .48, .42, 2.75);
  }
  for (const x of [-1.45, 1.45]) ring(steel, x, 2.31, 1.58, .54, .54, .28);
  hazard(0, 2.32, 1.58, 2.32);
  tube(steel, 1.54, .93, -.95, .60, .75, .60, false, half);
}
