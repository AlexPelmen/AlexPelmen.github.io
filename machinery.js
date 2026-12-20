'use strict';

function buildMachine(kit, shop, index, x, z, w, d) {
  const { box, ball, tube, collider } = kit;
  const { color, skill } = shop;
  const dark = 0x252942, steel = 0x7683a1, edge = 0xb9c6d9;
  const half = Math.PI / 2;
  const size = Math.min(w, d);
  const tall = 6.4;
  const base = (h, tint = dark) => {
    box(tint, x, h / 2, z, w, h, d);
    box(color, x, h - .18, z, w + .04, .11, d + .04, true);
  };
  function tank(cx, cz, width, height, tint) {
    tube(steel, cx, height / 2, cz, width, height, width);
    for (const y of [.35, height * .7, height - .35]) {
      tube(dark, cx, y, cz, width * 1.05, .42, width * 1.05);
      tube(tint, cx, y, cz, width * 1.07, .16, width * 1.07, true);
    }
    if (skill !== 'melt') tube(dark, cx, height + .33, cz, width * .26, .66, width * .26);
  }
  function belt(cx, cz, width, depth) {
    box(steel, cx, 1, cz, width, 1.45, depth);
    box(dark, cx, .17, cz, width - .22, .34, depth - .18);
    for (let i = 1; i < depth; i++) {
      tube(dark, cx, 1.78, cz - depth / 2 + i, .6, width * .91, .6, false, 0, 0, half);
      for (const s of [-1, 1]) tube(edge, cx + s * width * .465, 1.78,
        cz - depth / 2 + i, .30, .12, .30, false, 0, 0, half);
    }
    for (const s of [-1, 1]) {
      box(dark, cx + s * width * .477, 1.10, cz, .22, 1.05, depth - .16);
      box(color, cx + s * width * .49, 1.65, cz, .15, .16, depth, true);
      for (let i = .7; i < depth; i += 1.55) {
        box(steel, cx + s * width * .485, .91, cz - depth / 2 + i, .20, .92, .19);
      }
      tube(steel, cx + s * width * .44, 1.05, cz - depth * .40, 1.08, .42, 1.08, false, 0, 0, half);
    }
  }
  function gantry(cx, cz, width, height) {
    for (const s of [-1, 1]) {
      box(steel, cx + s * (width / 2 - .38), height / 2, cz, .76, height, 1.3);
      box(color, cx + s * (width / 2 - .38), height / 2, cz, .22, height, 1.34, true);
    }
    box(dark, cx, height, cz, width, .7, 1.5);
  }
  if (skill === 'paint') {
    paintBooth(kit, color, x, z, w, d);
  } else if (skill === 'assemble' || skill === 'lane') {
    belt(x, z, w, d);
    collider(x, z, w, d, 2.08, false);
    for (let i = 0; i < d - 2; i += 5) {
      const cz = z - d / 2 + i + 1.6;
      box(dark, x, 2.36, cz, 1.8, .76, 1.8);
      collider(x, cz, 1.8, 1.8, 2.74, false);
      if (skill === 'assemble') {
        box(steel, x - 1.8, 3.7, cz, .65, 4, .65);
        tube(dark, x - 1.8, 2.18, cz, 1.02, .21, 1.02);
        box(color, x - 1.8, 3.75, cz + .36, .34, 3.75, .08);
        collider(x - 1.8, cz, .65, .65, 6.2);
        tube(dark, x - 1.8, 5.7, cz, 1.17, .9, 1.17, false, half);
        tube(color, x - 1.8, 5.7, cz + .48, .72, .10, .72, true, half);
        box(steel, x - .8, 5.2, cz, 2.5, .52, .6, false, 0, 0, -.45);
        box(color, x - .8, 5.2, cz + .32, 2.25, .24, .08, false, 0, 0, -.45);
        tube(steel, x + .21, 4.66, cz, .66, .55, .66, false, half);
        tube(dark, x + .21, 4.38, cz, .55, .8, .55);
        box(dark, x + .21, 3.96, cz, .85, .27, .58);
        for (const s of [-1, 1]) box(edge, x + .21 + s * .32, 3.65, cz, .14, .57, .22, false, 0, 0, s * .14);
      } else {
        box(color, x, 2.36, cz, .35, .78, 1.84, true);
        box(steel, x, 2.76, cz, 1.76, .13, 1.76);
      }
    }
    return;
  } else if (['melt','fire','ring','acid','ice'].includes(skill)) {
    base(1.35);
    collider(x, z, w, d, 1.35, false);
    const hot = skill === 'fire' || skill === 'melt';
    const width = size * .87;
    tank(x, z, width, 6, color);
    collider(x, z, width, width, 6.66);
    vesselDetails(kit, skill, color, x, z, width);
    if (skill === 'ring') {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        tube(color, x + Math.sin(a) * size * .49, 3.8, z + Math.cos(a) * size * .49, .24, 4, .24, true);
      }
    } else if (!hot) {
      for (const s of [-1, 1]) {
        const cx = x + s * w * .36;
        tube(edge, cx, 4, z, .6, 7.6, .6);
        for (let y = 2; y < 6; y++) box(color, cx, y, z + d * .42, 1, .4, .55, true);
        if (skill === 'acid') ball(color, cx, 3, z - d * .35, 1.7, 2.8, 1.7, true);
        else tube(edge, cx, 6, z, .75, d, .75, false, half);
      }
    }
    return;
  } else if (skill === 'disc' || skill === 'rush' || skill === 'pull') {
    base(1.55, steel);
    const alongX = w > d;
    const count = Math.max(1, Math.floor(Math.max(w, d) / 4));
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count - .5;
      const cx = alongX ? x + t * w : x, cz = alongX ? z : z + t * d;
      if (skill === 'pull') {
        tube(dark, cx, 2, cz, 3.1, 1.2, 3.1);
        tube(steel, cx, 2.60, cz, 3.24, .18, 3.24);
        tube(dark, cx, 2.70, cz, 2.84, .075, 2.84);
        for (let j = 0; j < 4; j++) box(color, cx, 2.65, cz, 3, .3, .26, true, 0, j * .785);
      } else {
        const length = skill === 'rush' ? 3.5 : 1;
        tube(dark, cx, 1.88, cz, 1.64, length, 1.64, false, half);
        tube(color, cx, 1.88, cz, 1.68, .27, 1.68, true, half);
        tube(edge, cx, 1.88, cz, .64, 3.8, .64, false, half);
        if (skill === 'disc') {
          tube(steel, cx, 1.85, cz, 1.85, 1.12, 1.85, false, half);
          tube(dark, cx, 1.85, cz + .60, 1.61, .10, 1.61, false, half);
          kit.ring(edge, cx, 1.85, cz + .67, 1.58, 1.58, .38);
          tube(color, cx, 1.85, cz + .71, .45, .11, .45, true, half);
        }
      }
    }
    if (skill === 'rush') box(steel, x, 2.76, z, w, .08, d);
    else {
      for (const s of [-1, 1]) {
        box(steel, x + s * (w / 2 - .23), 2.76, z, .46, .08, d);
        box(steel, x, 2.76, z + s * (d / 2 - .23), w, .08, .46);
        box(dark, x, 1.08, z + s * (d / 2 + .015), w * .82, .72, .06);
        for (let i = 0; i < 9; i++) box(edge, x + (i - 4) * w * .085, 1.08,
          z + s * (d / 2 + .055), .075, .57, .065);
      }
      for (let i = 1; i < count; i++) {
        const t = i / count - .5;
        box(steel, alongX ? x + t * w : x, 2.76, alongX ? z : z + t * d,
          alongX ? .24 : w, .08, alongX ? d : .24);
      }
    }
    if (skill === 'rush') box(color, x, 2.69, z, w + .03, .05, d + .03, true);
    else for (const s of [-1, 1]) {
      box(color, x + s * (w / 2 - .025), 2.69, z, .075, .05, d, true);
      box(color, x, 2.69, z + s * (d / 2 - .025), w, .05, .075, true);
    }
    return 2.8;
  } else if (skill === 'block' || skill === 'salvo' || skill === 'jam') {
    const rack = skill !== 'block';
    const height = rack ? 6 : 2.7;
    base(.35);
    const layer = rack ? 1.5 : 1.35;
    for (let y = 0; y < height; y += layer) {
      box(steel, x, y + .14, z, w, .22, d);
      const n = Math.ceil(w / 3), m = Math.ceil(d / 3);
      for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) {
        const cx = x + ((a + .5) / n - .5) * w, cz = z + ((b + .5) / m - .5) * d;
        const server = skill === 'jam';
        box(server ? dark : 0xb88357, cx, y + layer * .56, cz, w / n - .1, layer * .86, d / m - .1);
        storageCrateDetails(kit, server, color, cx, y + layer * .56, cz, w / n - .1, layer * .86, d / m - .1);
      }
    }
    if (rack) for (const s of [-1, 1]) for (const t of [-1, 1]) {
      box(dark, x + s * (w / 2 - .09), height / 2, z + t * (d / 2 - .09), .18, height, .18);
      box(steel, x + s * (w / 2 - .09), height / 2, z + t * (d / 2 - .20), .1, height, .08);
    }
    return height;
  } else if (skill === 'beam') {
    base(2.6, steel);
    for (const s of [-1, 1]) {
      box(dark, x, 1.35, z + s * (d / 2 + .045), 2.65, 2.36, .13);
      for (let i = 0; i < 5; i++) box(steel, x + (i - 2) * w * .14, 2.34,
        z + s * (d / 2 + .03), .13, .29, .12);
      for (let i = 3; i > 0; i--) {
        tube(i % 2 ? color : edge, x, 1.35, z + s * (d / 2 + .08), i * .72, .24 - i * .04, i * .72, true, half);
      }
      kit.ring(steel, x, 1.35, z + s * (d / 2 + .22), 2.42, 2.42, .65);
    }
    return 2.6;
  } else {
    base(1.3);
    collider(x, z, w, d, 1.3, false);
    const count = Math.ceil(w / 7);
    for (let i = 0; i < count; i++) {
      const cx = x + ((i + .5) / count - .5) * w;
      gantry(cx, z, w / count, 5.9);
      gantryDetails(kit, skill, color, cx, z, w / count);
      for (const s of [-1, 1]) collider(cx + s * (w / count / 2 - .38), z, .76, 1.3, 6.25);
      if (skill === 'slam') {
        tube(steel, cx, 4.9, z, 1.6, 2, 1.6);
        box(dark, cx, 2.3, z, w / count - 1.4, .9, 3);
        collider(cx, z, w / count - 1.4, 3, 2.75, false);
      } else if (skill === 'heal') {
        ball(steel, cx, 2, z, 3, 1.5, 2.8);
        collider(cx, z, 3, 2.8, 2.75, false);
        box(color, cx, 2, z, 2.8, .38, 2.95, true);
        for (const s of [-1, 1]) tube(edge, cx + s, 4.15, z, .14, 3.5, .14);
      } else if (skill === 'arc') {
        for (let j = -2; j <= 2; j++) box(color, cx + j * .46, 3, z, .1, 3.5, .12, true, 0, 0, j * .18);
      } else {
        for (let j = 0; j < 5; j++) box(color, cx, 2 + j * .66, z, w / count - .8, .08, .08, true);
      }
    }
    return;
  }
  return tall;
}
