'use strict';

// Скруглённый короб: вершины сегментированного BoxGeometry проецируются на
// SDF скруглённого короба; нормаль берётся из направления к «ядру»,
// поэтому заштриховка гладкая даже на стыках граней.
function roundedBoxGeo(w, h, d, r, seg = 6) {
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const lo = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r).negate();
  const hi = new THREE.Vector3(-lo.x, -lo.y, -lo.z);
  const c = new THREE.Vector3(), dir = new THREE.Vector3();
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    c.fromBufferAttribute(p, i).clamp(lo, hi);
    dir.fromBufferAttribute(p, i).sub(c);
    const len = dir.length();
    if (len > 1e-9) {
      dir.divideScalar(len);
      p.setXYZ(i, c.x + r * dir.x, c.y + r * dir.y, c.z + r * dir.z);
      n.setXYZ(i, dir.x, dir.y, dir.z);
    }
  }
  return geo;
}

// Простое слияние индексированных геометрий с position/normal/uv в один буфер.
function mergeGeos(list) {
  let vc = 0, ic = 0;
  for (const g of list) { vc += g.attributes.position.count; ic += g.index.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    const gi = g.index.array;
    for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    vo += g.attributes.position.count; io += gi.length;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// Классический диван: розовые части (основание, спинка, верх, подлокотники)
// единым мэшем со скруглениями; кремовые сиденье и пуговицы — как раньше.
function makeRestSofa(kit, x, z, w, d, facing) {
  const { box, smoothBall } = kit.soft;
  const pink = new THREE.Color(0xff70ba), cream = 0xffd0db;
  const backZ = z - facing * 1.8, ax = w * .42;
  const pinkGeo = mergeGeos([
    roundedBoxGeo(w, 1.4, d, .25).translate(x, .7, z),                    // основание
    roundedBoxGeo(w, 4.2, 1.8, .25).translate(x, 2.15, backZ),            // спинка
    new THREE.SphereGeometry(.5, 20, 12).scale(w, .7, 1.8).translate(x, 4.25, backZ), // мягкий верх
    roundedBoxGeo(1.28, 1.55, d * .94, .25).translate(x - ax, 1.6, z),    // подлокотники
    roundedBoxGeo(1.28, 1.55, d * .94, .25).translate(x + ax, 1.6, z),
    new THREE.SphereGeometry(.5, 20, 12).scale(1.28, .5, d * .94).translate(x - ax, 2.38, z), // колпачки
    new THREE.SphereGeometry(.5, 20, 12).scale(1.28, .5, d * .94).translate(x + ax, 2.38, z),
  ]);
  const colors = new Float32Array(pinkGeo.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) { colors[i] = pink.r; colors[i + 1] = pink.g; colors[i + 2] = pink.b; }
  pinkGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = kit.soft.smoothMaterial.clone();
  mat.vertexColors = true; // шейдер-патч использует vColor, поэтому цвет идёт атрибутом
  kit.root.add(new THREE.Mesh(pinkGeo, mat));
  box(cream, x, 1.4, z + facing * .15, w * .62, 1.05, d * .72);           // сиденье, верх 1.925
  for (let i = 0; i < 3; i++) {
    smoothBall(cream, x + (i - 1) * w * .28, 3.05, z - facing * .95, .3, .3, .2); // пуговицы
  }
}