'use strict';

// Овальные сечения вдоль рукава, кисти и согнутых пальцев.
// Геометрия входит в общую сетку руки, дополнительных вызовов отрисовки нет.
function addGlove(pos, colors, phone) {
  const ink = 0x191129, fabric = 0x352449, leather = 0x483163, seam = 0x241933;
  const edge = 0x69478a, trim = 0xff7909;
  const normal = new THREE.Vector3(), side = new THREE.Vector3();
  const color = new THREE.Color();

  function accumulateFaceNormal(corners) {
    const [a, b, c, d] = corners;
    normal.subVectors(b.point, a.point).cross(side.subVectors(d.point, a.point));
    if (normal.lengthSq() < 1e-8) normal.subVectors(c.point, a.point).cross(side.subVectors(d.point, a.point));
    normal.normalize();
    for (const corner of corners) corner.normal.add(normal);
  }

  function paintFace([a, b, c, d], tint) {
    color.setHex(tint);
    for (const vertex of [a, b, c, a, c, d]) {
      const { x, y, z } = normal.copy(vertex.normal).normalize();
      const light = .37 + .46 * z + .75 * y - .14 * x;
      const brightness = tint === trim ? 1 : Math.max(.39, light);
      const rim = tint === trim ? 0 : Math.max(0, y * .92 - x * .38 - .54) ** 2;
      const p = vertex.point;
      pos.push(p.x, p.y, p.z);
      colors.push(color.r * brightness + rim * 1.4, color.g * brightness + rim * .86,
        color.b * brightness + rim * 1.9);
    }
  }

  function loft(rows, finger = false, n = 14) {
    const faces = [];
    let last;
    for (const [x,y,z,w,h,angle,tint] of rows) {
      const c = Math.cos(angle), s = Math.sin(angle), ring = [];
      const tipNormal = w === 0 && h === 0 ? new THREE.Vector3() : null;
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n;
        const u = Math.sin(a) * w, v = Math.cos(a) * h;
        const point = finger ? new THREE.Vector3(x + v*c, y + u, z - v*s)
          : new THREE.Vector3(x + u*c, y - u*s, z + v);
        ring.push({ point, normal: tipNormal ?? new THREE.Vector3() });
      }
      if (last) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const corners = [last[i], last[j], ring[j], ring[i]];
        accumulateFaceNormal(corners);
        faces.push({ corners, tint: typeof tint === 'function' ? tint(i) : tint });
      }
      last = ring;
    }
    // Соседние грани используют общее освещение на стыках.
    for (const { corners, tint } of faces) paintFace(corners, tint);
  }

  const angle = .76;
  function sleeve(y, width, depth, tint, z = -44) {
    return [-168 + y*Math.sin(angle), -176 + y*Math.cos(angle), z, width, depth, angle, tint];
  }
  loft([sleeve(-765,132,110,fabric,phone ? -40 : 135), sleeve(-130,83,70,fabric),
    sleeve(-38,79,67,leather), sleeve(22,74,55,ink), sleeve(56,54,24,fabric,-67)], false, 18);

  // Три метки повторяют изгиб ремешка.
  function stripe(i) {
    const k = (i + 5) % 40;
    return k < 12 && k % 4 < 2 ? trim : seam;
  }
  loft([sleeve(-47,82,72,ink), sleeve(-45,89,80,ink), sleeve(-37,92,81,leather),
    sleeve(-31,92,81,ink), sleeve(-26,91,80,seam), sleeve(13,91,80,stripe),
    sleeve(25,91,80,seam), sleeve(32,92,81,edge), sleeve(38,89,78,leather),
    sleeve(41,76,58,ink)], false, 40);

  if (phone) {
    // Ладонь уходит за корпус. Большой палец согнут вдоль левого борта.
    loft([sleeve(12,75,46,ink),[-123,-129,-78,91,52,.57,fabric],
      [-85,-90,-93,120,54,.36,fabric],[-49,-37,-94,138,46,.18,fabric],
      [-17,17,-96,137,38,.04,seam],[2,62,-99,99,29,-.06,fabric],
      [34,85,-98,40,13,0,fabric],[47,89,-98,0,0,0,fabric]]);
    loft([[-155,-156,-43,26,16,.47,seam],[-154,-116,-38,55,41,.24,fabric],
      [-156,-65,-29,52,43,.12,fabric],[-158,-25,-23,41,38,.14,fabric],
      [-152,5,-12,33,33,.32,fabric],[-148,12,-7,32,31,.43,seam],
      [-142,24,-2,32,30,.52,fabric],[-125,54,6,26,27,.41,leather],
      [-120,80,8,23,23,.18,leather],[-119,91,8,19,19,.12,leather],
      [-119,97,8,11,11,.06,leather],[-119,99,8,0,0,0,edge]]);
    loft([[-202,-67,-14,0,0,.26,trim],[-201,-57,-10,5,6,.26,trim],
      [-189,-17,-8,5,6,.32,trim],[-185,-10,-7,0,0,.35,trim]],false,8);
  } else {
    loft([sleeve(18,73,53,ink),[-118,-125,-31,83,62,.47,fabric],
      [-91,-79,-21,94,63,.32,leather],[-75,-8,-22,91,61,.19,fabric],
      [-61,54,-31,76,47,.17,leather],[-52,80,-38,58,29,.12,fabric],
      [-44,92,-42,0,0,0,seam]]);
    loft([[-143,-105,-5,24,16,.21,seam],[-142,-62,12,39,30,.06,fabric],
      [-141,-14,22,36,32,.21,leather],[-128,12,27,29,25,.66,seam],
      [-98,38,31,29,26,1,leather],[-73,51,27,22,18,1.17,leather],
      [-61,56,22,0,0,1.29,fabric]]);
  }

  // Кончики пальцев заворачиваются на переднюю грань. Мизинец короче.
  for (let i = 0; i < 4; i++) {
    const x = (phone ? 127 : 16) + [-1,5,3,-3][i];
    const y = [63,2,-56,-110][i], r = [29,29,27,23][i];
    const z = phone ? 0 : 6;
    loft([[x-123,y-22,-86, r,26,1.57,seam], [x-42,y-10,-78, r,30,1.34,fabric],
      [x-6,y-5,-61, r,29,.78,fabric], [x+10,y-3,-36, r,26,.28,seam],
      [x+12,y,-15, r-2,24,0,fabric], [x+10,y+2,z-5, r-2,24,-.26,ink],
      [x+6,y+7,z+5, r,25,-.53,fabric], [x-7,y+11,z+13, r,23,-1,leather],
      [x-19,y+11,z+17, r-3,19,-1.43,leather],[x-26,y+10,z+18, r-10,13,-1.57,fabric],
      [x-30,y+9,z+18,0,0,-1.57,fabric]], true, 14);
  }
}
