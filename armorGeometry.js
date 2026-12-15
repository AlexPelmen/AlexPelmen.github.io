'use strict';

// Один буфер на подвижную часть. Все противники одного типа используют одну геометрию.
const armorKits = new Map();

function armorBuffer() {
  const pos = [], uv = [], rgb = [], indices = [];
  const segments = 18;
  function vertex(x, y, z, color, u = 0, v = 0) {
    pos.push(x, y, z);
    rgb.push(color.r, color.g, color.b);
    uv.push(u, v);
  }

  function join(start, count, stride) {
    for (let i = 0; i < count; i++) {
      const a = start + i, b = start + (i + 1) % stride;
      indices.push(a, b, a + stride, b, b + stride, a + stride);
    }
  }

  // Кольца идут снизу вверх. Шов развёртки проходит по спине.
  function shell(rows, width, depth, left, top, w, h) {
    const n = segments;
    for (const [y, radius, v] of rows) {
      const start = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const angle = Math.PI * (2 * i / n - 1);
        const x = Math.sin(angle), z = Math.cos(angle);
        const rim = Math.pow(Math.abs(x), 8);
        const shade = new THREE.Color(1 + rim * 0.75, 1 + rim * 1.8, 1 + rim * 2.8);
        vertex(x * width * radius, y, z * depth * radius, shade,
          (left + 2 + i / n * (w - 4)) / 1024, 1 - (top + 3 + v * (h - 6)) / 512);
      }
      if (start) join(start - n - 1, n, n + 1);
    }
  }

  // Скосы на пластинах, манжеты и шипы без дополнительных объектов сцены.
  function plate(rows, dx = 0, dz = 0, bevel = 0) {
    const a = 1 - bevel;
    const ring = bevel ? [[-a,1],[a,1],[1,a],[1,-a],[a,-1],[-a,-1],[-1,-a],[-1,a]]
      : [[-1,1],[1,1],[1,-1],[-1,-1]];
    const n = ring.length;
    const base = pos.length / 3;
    for (const [y, w, d, color, shift = 0, tilt = 0] of rows) {
      const start = pos.length / 3;
      for (const [x, z] of ring) vertex(dx + x * w + shift, y + x * tilt, dz + z * d, color);
      if (start > base) join(start - n, n, n);
    }
    const last = pos.length / 3 - n;
    for (let i = 1; i < n - 1; i++) {
      indices.push(base, base + i + 1, base + i, last, last + i, last + i + 1);
    }
  }

  function finish(round = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    geometry.setIndex(indices);
    if (round) {
      geometry.computeVertexNormals();
      // Общие нормали на полюсах и по обе стороны текстурного шва.
      const normals = geometry.attributes.normal;
      const normal = new THREE.Vector3();
      for (let i = 0; i < normals.count; i += segments + 1) {
        if (i === 0 || i + segments === normals.count - 1) {
          for (let j = 0; j <= segments; j++) normals.setXYZ(i + j, 0, i ? 1 : -1, 0);
        } else {
          normal.fromBufferAttribute(normals, i);
          normal.x = 0;
          normal.normalize();
          normals.setXYZ(i, 0, normal.y, normal.z);
          normals.setXYZ(i + segments, 0, normal.y, normal.z);
        }
      }
    }
    return geometry;
  }
  return { shell, plate, finish };
}

function getArmorKit(type, color) {
  if (armorKits.has(color)) return armorKits.get(color);
  const def = CREATURE_DEFS[type];
  const [w, h, depth] = def.torso;
  const paint = enamelColor(color);
  const dark = new THREE.Color(0x291832), rubber = new THREE.Color(0x110e1c);
  const edge = paint.clone().multiplyScalar(1.3);
  const shade = paint.clone().multiplyScalar(0.48);
  const neon = paint.clone().multiplyScalar(2.4).addScalar(0.22);
  const steel = new THREE.Color(0xb4a4dc);

  function chest(left) {
    const b = armorBuffer();
    b.shell([[-0.26,0,1],[-0.19,0.49,0.93],[0.06,0.81,0.8],[0.43,0.98,0.58],
      [0.89,1,0.33],[1.26,0.92,0.12],[1.49,0.83,0.02],[1.49,0,0]], w, depth, left, 224, 512, 288);
    return b.finish(true).scale(1, h, 1);
  }
  const helmet = armorBuffer();
  helmet.shell([[1.46,0,1],[1.46,0.83,0.98],[1.55,0.85,0.87],[2.03,0.79,0.44],
    [2.28,0.64,0.28],[2.51,0.46,0.15],[2.65,0.25,0.07],[2.70,0,0]], w, depth, 0, 0, 1024, 224);

  const arm = def.armThick, leg = def.legThick;
  const upper = armorBuffer(), fore = armorBuffer(), thigh = armorBuffer(), shin = armorBuffer();
  const elbowY = -def.armLen * 0.55 / arm, wristY = -def.armLen * 0.45 / arm;
  upper.plate([[elbowY - 0.2,0.74,0.78,rubber],[-0.5,1,1,dark]]);
  upper.plate([[-1.24,1.04,1.11,dark,0,-0.28],[-0.65,1.5,1.38,shade,0,-0.35],
    [-0.55,1.54,1.4,edge,0,-0.35],[0.65,1.3,1.2,paint,0,-0.46],
    [0.94,0.85,0.87,edge,0,-0.33]], 0, 0, 0.4);
  const shoulder = upper.finish();
  if (type !== 'chaser') {
    for (const z of [-0.62, 0.62]) {
      upper.plate([[0.44,0.42,0.4,dark],[0.62,0.39,0.36,steel],
        [type === 'tank' ? 2.13 : 1.62,0,0,steel,0.5]], z > 0 ? 0.89 : 0.34, z);
    }
  }
  fore.plate([[wristY - 0.1,1.02,1,dark],[wristY + 0.1,1.12,1.1,paint],
    [wristY + 0.18,1.14,1.12,neon],[wristY + 0.36,1.14,1.12,neon],
    [wristY + 0.46,1.11,1.09,paint],[-0.04,0.93,0.91,shade]], 0, 0, 0.28);
  for (const s of [-1, 1]) {
    fore.plate([[wristY - 1.55,0.19,0.35,rubber,-s * 0.29],
      [wristY - 0.88,0.32,0.59,dark],[wristY,0.35,0.64,dark]], s * 0.58);
  }
  const kneeY = -def.legLen * 0.55 / leg, soleY = -def.legLen * 0.45 / leg;
  thigh.plate([[kneeY - 0.3,0.78,0.77,rubber],[kneeY,0.91,0.91,neon],
    [kneeY + 0.16,0.91,0.91,neon],[kneeY + 0.31,0.97,0.96,dark],[0.32,1,1,rubber]], 0, 0, 0.32);
  shin.plate([[soleY + 0.45,0.97,1,dark],[-0.08,0.81,0.84,dark]]);
  shin.plate([[soleY,1.22,1.46,rubber],[soleY + 0.24,1.22,1.46,dark],
    [soleY + 0.3,1.22,1.46,edge],[soleY + 0.76,1,1.1,shade]], 0, 0.33, 0.18);
  const kit = {
    chest: [chest(0), chest(512)], helmet: helmet.finish(true).scale(1, h, 1),
    shoulder: shoulder.scale(arm, arm, arm), spikes: upper.finish().scale(arm, arm, arm),
    fore: fore.finish().scale(arm, arm, arm), thigh: thigh.finish().scale(leg, leg, leg),
    shin: shin.finish().scale(leg, leg, leg),
  };
  armorKits.set(color, kit);
  return kit;
}
