'use strict';

// Неподвижные детали и неон собираются в одну сетку. Цвет граней запекается
// при сборке, а материал добавляет ограниченное динамическое освещение.
const gunModelCache = new Map();
function makeGunModel(index) {
  const cached = gunModelCache.get(index);
  if (cached) return new THREE.Mesh(cached.geometry, cached.material);
  const pos = [], rgb = [];
  const neon = WEAPONS[index].color;
  const ink = 0x101525, steel = 0x586783, rim = 0x99a9c5, carbon = 0x272e45;
  const shell = [0x20617c, 0xc65319, 0x573b94, 0x24664d][index];
  const hot = [0xabffff, 0xffe6a3, 0xe9caff, 0xbdffd7][index];

  function panel(tint, x, y, front, back, w, h, cut = 0.3, sides = 0) {
    const ring = [];
    if (sides) {
      for (let i = 0; i < sides; i++) {
        const angle = 2 * Math.PI * i / sides;
        ring.push([Math.cos(angle), Math.sin(angle)]);
      }
    } else {
      const k = 1 - cut;
      ring.push([k,1],[-k,1],[-1,k],[-1,-k],[-k,-1],[k,-1],[1,-k],[1,k]);
    }
    const color = new THREE.Color(tint);
    const lit = tint === neon || tint === hot;
    function vertex(i, z, light) {
      const [u, v] = ring[i];
      pos.push(x + u * w / 2, y + v * h / 2, z);
      const f = lit ? 0.48 : light * 0.34;
      rgb.push(color.r * f, color.g * f, color.b * f);
    }
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const sx = ring[i][0] + ring[j][0], sy = ring[i][1] + ring[j][1];
      const light = 0.58 + 0.2 * sy - 0.08 * sx + (sy > 0 && sx < 0 ? 0.46 : 0);
      vertex(i, front, light); vertex(j, front, light); vertex(j, back, light * 0.68);
      vertex(i, front, light); vertex(j, back, light * 0.68); vertex(i, back, light * 0.68);
      if (i > 0 && j) {
        vertex(0, back, 0.74); vertex(i, back, 0.62); vertex(j, back, 0.62);
        vertex(0, front, 0.55); vertex(j, front, 0.55); vertex(i, front, 0.55);
      }
    }
  }

  function round(tint, x, y, front, back, size) {
    panel(tint, x, y, front, back, size, size, 0, 16);
  }

  function pulse() {
    panel(carbon, 0, 0, -32, 12, 11, 12);
    panel(steel, 0, 2, -26, 6, 12, 9);
    panel(ink, 0, 6, -29, 8, 7, 2);
    for (const s of [-1, 1]) {
      panel(ink, s * 2.4, 3.5, -56, -23, 3.8, 5);
      panel(neon, s * 2.4, 3.5, -55, -29, 4, 2.3);
      panel(steel, s * 2.4, 5.4, -57, -24, 3.4, 1.9);
      panel(shell, s * 5.4, 1, -24, 5, 2.4, 8);
      panel(ink, s * 6.5, 2.5, -22, 3, 0.6, 2.9);
      panel(neon, s * 6.85, 2.5, -21, 2, 0.2, 1.2);
      panel(hot, s * 6.97, 2.9, -21, 2, 0.1, 0.23);
      panel(steel, s * 3.5, 10, -13, -9, 1.3, 7);
      panel(neon, s * 3.5, 10.6, -9, -8.9, 0.5, 2.7);
    }
    panel(carbon, 0, 13.4, -13, -8.9, 7.7, 1.2);
    panel(neon, 0, 10, -11, -10.8, 0.52, 0.52);
    panel(ink, 0, 3.6, -58, -54, 9.5, 6);
    panel(neon, 0, 6.6, -57, -56, 1.5, 0.6);
    for (let i = 0; i < 6; i++) panel(steel, 0, 7, -7 + i * 2, -6 + i * 2, 5.6, 0.8);
  }

  function twin() {
    panel(ink, 0, -1, -39, 13, 14, 12);
    for (const s of [-1, 1]) {
      const x = s * 4.3;
      round(steel, x, 3.2, -71, -18, 7.8);
      round(ink, x, 3.2, -72, -66, 9);
      round(neon, x, 3.2, -66, -64, 8.6);
      round(carbon, x, 3.2, -40, 4, 9);
      for (let i = 0; i < 4; i++) {
        const z = -59 + 5 * i;
        round(carbon, x, 3.2, z, z + 2, 8.4);
      }
      panel(shell, x, 2.2, -29, 7, 9.1, 11.6, 0.48);
      panel(ink, x, 7.9, -24, 5, 3.7, 0.8);
      panel(neon, x, 8.35, -23, 3, 1.2, 0.2);
      for (let i = 0; i < 5; i++) {
        const z = -20 + 4 * i;
        panel(ink, s * 8.85, 2, z, z + 2, 0.5, 4.3);
        panel(neon, s * 9.15, 2, z, z + 1, 0.2, 2.9);
      }
    }
    panel(steel, 0, 3, -34, 9, 3.1, 10.5);
    panel(carbon, 0, 8.5, -5, 10, 5, 2);
    panel(hot, 0, 9.2, -3, 10.1, 1, 0.8);
  }

  function prism() {
    round(steel, 0, 3, -83, -21, 5);
    round(carbon, 0, 3, -85, -72, 8);
    round(neon, 0, 3, -78, -76, 8.2);
    panel(carbon, 0, 0, -32, 13, 10, 10.5);
    for (const s of [-1, 1]) {
      panel(shell, s * 3.4, 3, -58, -18, 2, 6);
      panel(neon, s * 3.4, 6, -55, -19, 0.9, 0.35);
      panel(steel, s * 4.6, 0, -28, 8, 2.8, 8);
      panel(ink, s * 5.8, 1, -24, 5, 1, 3.3);
      for (let i = 0; i < 3; i++) panel(neon, s * 6.4, 1, -8 + i * 4, -6 + i * 4, 0.3, 2);
    }
    panel(ink, 0, 6, -24, 1, 5.8, 4);
    round(shell, 0, 10, -31, -1, 9);
    round(steel, 0, 10, -34, -26, 11.2);
    round(ink, 0, 10, -9, 1, 11.8);
    round(neon, 0, 10, -6, -4.8, 12);
    round(steel, 0, 10, 1, 2, 11.5);
    round(carbon, 0, 10, 2, 2.4, 10.6);
    round(neon, 0, 10, 2.4, 2.6, 9.4);
    round(ink, 0, 10, 2.6, 2.8, 8.9);
    round(0x5c2fa9, 0, 10, 2.8, 2.9, 8.1);
    round(0x201242, 0.25, 9.7, 2.9, 3, 7.1);
    round(hot, -2.2, 12.1, 3, 3.1, 1);
    panel(neon, 0, 10, 3, 3.1, 2.4, 0.14);
    panel(neon, 0, 10, 3, 3.1, 0.14, 2.4);
  }

  function pistol() {
    panel(carbon, 0, -0.8, -29, 13, 9.3, 5.2);
    panel(steel, 0, 4.5, -34, 13, 9, 6.8, 0.22);
    round(ink, 0, 4.5, -36, -34, 4.7);
    panel(ink, 0, -10.6, 1, 15, 8.6, 17);
    panel(carbon, 0, -18.2, 2, 16, 9, 2);
    panel(carbon, 0, -5.3, -15, -12, 4.4, 5.2);
    panel(carbon, 0, -8, -14, 2, 4.4, 1.8);
    panel(hot, 0, 8.1, -32, -29, 1.1, 0.7);
    for (const s of [-1, 1]) {
      panel(shell, s * 4.2, 4.7, -32, -5, 1.2, 4.4);
      panel(neon, s * 4.9, 5.2, -30, -7, 0.35, 0.7);
      for (let i = 0; i < 4; i++) {
        const z = i * 3;
        panel(ink, s * 4.5, 4.6, z, z + 1, 0.45, 3.6);
      }
    }
  }

  [pulse, twin, prism, pistol][index]();
  panel(ink, 0, -7, 7, 23, 10, 9);
  panel(steel, 0, 1.7, 8, 13.5, 12.5, 10);
  panel(shell, 0, 1.7, 13.5, 14, 11.8, 9);
  panel(ink, 0, 1.7, 14, 14.5, 10.5, 7.8);
  panel(carbon, 0, 6.7, 8, 12, 6.8, 0.3);
  for (let i = -1; i <= 1; i++) panel(neon, i * 1.4, 6.9, 9, 11, 0.65, 0.2);
  for (const s of [-1, 1]) {
    round(rim, s * 5.2, 3.8, 14, 14.6, 0.63);
    panel(neon, s * 4.8, 1.5, 14.5, 14.6, 0.38, 3.1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.scale(0.01, 0.01, 0.01);
  const model = makeLitHeroMesh(geo);
  retainGpuResources(model.geometry, model.material);
  gunModelCache.set(index, { geometry: model.geometry, material: model.material });
  return model;
}
