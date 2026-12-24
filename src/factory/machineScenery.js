'use strict';

// Оборудование крупных производственных островов. Габариты коллизий задаёт buildMachine.
function paintBooth(kit, color, x, z, w, d) {
  const { box, tube, sign } = kit;
  const ink = 0x202c36, steel = 0x82919c, panel = 0x536474;
  const shades = [0xff478f, 0xff5d3b, 0xffc94a, 0x67e6ab, 0x35d5fa, 0xb18cff];
  box(ink, x, .36, z, w, .72, d);
  box(panel, x, 3.14, z, w - .2, 4.85, d - .2);
  box(steel, x, 5.68, z, w, .40, d);
  for (const s of [-1, 1]) {
    const front = z + s * (d / 2 - .05);
    box(ink, x, 2.87, front, w * .57, 4.28, .18);
    for (const side of [-1, 1]) {
      const cx = x + side * w * .139;
      box(steel, cx, 2.87, front + s * .10, w * .267, 4.11, .13);
      box(ink, cx, 3.33, front + s * .184, w * .19, 1.45, .08);
      box(0x446a79, cx, 3.33, front + s * .23, w * .177, 1.30, .055);
      box(0x9de2f1, cx, 3.90, front + s * .27, w * .16, .055, .02, true);
      box(ink, x + side * .24, 2.44, front + s * .25, .16, .83, .16);
      box(color, x + side * w * .455, 3.2, front, .1, 4.0, .13, true);
    }
    sign(['КАМЕРА ОКРАСКИ'], x, 5.18, front + s * .14, w * .48, .54,
      '#f5d6e5', '#24303b', s < 0 ? Math.PI : 0);
    for (let i = 0; i < 10; i++) box(i % 2 ? ink : 0xffc34a,
      x + (i - 4.5) * w * .035, .75, front + s * .14, w * .035, .17, .08);
    const sideX = x + s * (w / 2 - .18);
    for (let i = 0; i < 6; i++) {
      const cz = z + (i - 2.5) * d / 6;
      box(ink, sideX, 2.45, cz, .32, 3.55, d / 6 - .14);
      tube(steel, sideX, 2.52, cz, .61, 2.49, .86);
      tube(shades[i], sideX, 2.47, cz, .66, 1.32, .91, true);
      tube(steel, sideX, 3.83, cz, .70, .16, .95);
      tube(ink, sideX, 4.17, cz, .14, .55, .14);
    }
    tube(steel, sideX, 4.48, z, .24, d * .86, .24, false, Math.PI / 2);
    box(ink, x + s * w * .31, 6.06, z, w * .24, .38, d * .65);
    for (let i = 0; i < 6; i++) box(steel, x + s * w * .31, 6.28,
      z + (i - 2.5) * d * .10, w * .20, .08, .28);
  }
}

function vesselDetails(kit, skill, color, x, z, width) {
  const { box, tube, taper, ring } = kit;
  const ink = 0x1d2634, steel = 0x9aabba, cast = 0x4c5c6e, half = Math.PI / 2;
  const hot = skill === 'fire' || skill === 'melt';
  // Сегментированные фланцы, трубопроводы, штуцеры и защитные кожухи сосуда.
  for (const y of [1.50, 5.35]) {
    tube(cast, x, y, z, width * 1.045, .18, width * 1.045);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      tube(steel, x + Math.sin(a) * width * .50, y + .14,
        z + Math.cos(a) * width * .50, .14, .16, .14);
    }
  }
  for (const s of [-1, 1]) {
    const fz = z + s * width * .50;
    box(ink, x, 4.50, fz, width * .38, .77, .25);
    box(cast, x, 4.50, fz + s * .14, width * .34, .64, .07);
    for (let i = -1; i <= 1; i++) {
      tube(i === 0 ? color : steel, x + i * width * .10, 4.50, fz + s * .20,
        .18, .10, .18, i === 0, half);
    }
    if (hot) {
      box(cast, x, 2.49, fz, width * .63, 1.78, .23);
      box(0xff6929, x, 2.49, fz + s * .13, width * .51, 1.26, .08, true);
      for (let i = -2; i <= 2; i++) box(ink, x + width * i / 9, 2.49, fz + s * .22, .18, 1.43, .14);
      box(steel, x, 3.26, fz + s * .18, width * .59, .12, .20);
    } else if (skill === 'ice') {
      box(cast, x, 3.05, fz, width * .48, 1.85, .22);
      for (let i = -3; i <= 3; i++) box(steel, x, 3.05 + i * .23, fz + s * .17, width * .44, .09, .12);
    } else if (skill === 'acid') {
      box(ink, x, 2.98, fz, .48, 1.95, .25);
      box(color, x, 2.98, fz + s * .15, .20, 1.72, .07, true);
      for (let i = -3; i <= 3; i++) box(steel, x + .19, 2.98 + i * .24, fz + s * .17, .12, .04, .05);
    }
  }
  if (skill === 'melt') {
    taper(cast, x, 6.03, z, width * .91, .30, width * .91);
    tube(ink, x, 6.20, z, width * .54, .12, width * .54);
    tube(0xff8e26, x, 6.27, z, width * .45, .04, width * .45, true);
    ring(steel, x, 6.30, z, width * .58, width * .58, .48, false, half);
  } else {
    tube(cast, x, 6.0, z, width * .75, .36, width * .75);
    tube(steel, x, 6.23, z, width * .38, .16, width * .38);
    for (const s of [-1, 1]) {
      const cx = x + s * width * .29;
      tube(steel, cx, 6.29, z, .30, .61, .30);
      tube(ink, cx, 6.61, z, .51, .12, .51);
    }
  }
}

function storageCrateDetails(kit, server, color, x, y, z, w, h, d, faces=[-1,1], showTop=true) {
  const { box, tube } = kit;
  const ink = 0x293342, steel = 0xb4bdc6;
  for (const s of faces) {
    const front = z + s * d / 2;
    if (server) {
      for (let i = -2; i <= 2; i++) box(ink, x, y + i * h * .14, front + s * .016, w * .73, h * .060, .025);
      for (let i = 0; i < 4; i++) box(i % 2 ? color : 0x73ffc2, x - w * .28 + i * w * .11,
        y + h * .32, front + s * .045, .09, .065, .035, true);
    } else {
      for (const side of [-1, 1]) {
        box(0xe0b179, x + side * w * .40, y, front + s * .018, .15, h, .065);
        for (const dy of [-.32, .32]) kit.customPart(latheBoltGeometry(),ink,x+side*w*.40,
          y+h*dy,front+s*.061,.07,.04,.07,false,Math.PI/2,0,0);
      }
      box(0xdbc699, x - w * .23, y + h * .18, front + s * .04, w * .24, h * .21, .03);
      box(ink, x + w * .19, y + h * .23, front + s * .04, w * .23, .10, .03);
    }
  }
  if(showTop)for (const s of [-1, 1]) box(server ? steel : 0xe0b179, x + s * w * .43, y + h / 2, z, .12, .05, d);
}

function gantryDetails(kit, skill, color, x, z, w) {
  const { box, tube, ring } = kit;
  const ink = 0x253241, cast = 0x506273, steel = 0xa2b4c1, half = Math.PI / 2;
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 - .38);
    box(ink, cx, .34 + 1.3, z, .76, .68, 1.35);
    box(cast, cx, 3.7, z + .66, .52, 3.85, .12);
    for (const y of [2.4, 3.4, 4.4, 5.4]) tube(steel, cx, y, z + .74, .11, .12, .11, false, half);
  }
  box(cast, x, 6.02, z, w - .1, .34, 1.56);
  box(ink, x, 5.74, z + .77, w * .66, .13, .08);
  box(color, x, 5.73, z + .83, w * .54, .055, .04, true);
  if (skill === 'slam') {
    tube(cast, x, 4.68, z, 1.68, .25, 1.68);
    tube(steel, x, 3.70, z, .60, 1.75, .60);
    box(steel, x, 2.82, z, w - 1.53, .14, 2.83);
    for (const s of [-1, 1]) tube(steel, x + s * (w / 2 - 1.02), 3.99, z, .18, 2.22, .18);
    for (let i = -3; i <= 3; i++) box(ink, x + i * (w - 2) / 8, 2.812, z, .10, .025, 2.67);
  } else if (skill === 'heal') {
    box(cast, x, 5.17, z, 2.25, .65, .95);
    for (const s of [-1, 1]) {
      tube(steel, x + s, 4.18, z, .33, 1.68, .33);
      tube(color, x + s, 3.29, z, .44, .18, .44, true);
      box(steel, x + s * 1.42, 2.04, z, .55, .55, 2.7);
      box(ink, x + s * 1.45, 2.35, z, .24, .12, 2.5);
    }
  } else {
    box(steel, x, 5.19, z, w - 1.35, .29, .73);
    box(cast, x, 4.88, z, .85, .47, .98);
    tube(ink, x, 4.52, z, .44, .39, .44);
    ring(color, x, 4.30, z, .45, .45, .28, true, half);
    for (const s of [-1, 1]) box(steel, x, 1.49, z + s * .70, w - 1.45, .25, .33);
  }
}
