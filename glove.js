'use strict';

// Овальные сечения вдоль рукава, кисти и согнутых пальцев.
// Геометрия входит в общую сетку руки, дополнительных вызовов отрисовки нет.
function addGlove(pos, colors, phone, plate) {
  if (!phone) return addWorkingHand(pos, colors);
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
  loft([sleeve(-765,132,110,fabric,-40), sleeve(-130,83,70,fabric),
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
  }

  // Кончики пальцев заворачиваются на переднюю грань. Мизинец короче.
  for (let i = 0; i < 4; i++) {
    const x = 127 + [-1,5,3,-3][i];
    const y = [63,2,-56,-110][i], r = [29,29,27,23][i];
    const z = 0;
    loft([[x-123,y-22,-86, r,26,1.57,seam], [x-42,y-10,-78, r,30,1.34,fabric],
      [x-6,y-5,-61, r,29,.78,fabric], [x+10,y-3,-36, r,26,.28,seam],
      [x+12,y,-15, r-2,24,0,fabric], [x+10,y+2,z-5, r-2,24,-.26,ink],
      [x+6,y+7,z+5, r,25,-.53,fabric], [x-7,y+11,z+13, r,23,-1,leather],
      [x-19,y+11,z+17, r-3,19,-1.43,leather],[x-26,y+10,z+18, r-10,13,-1.57,fabric],
      [x-30,y+9,z+18,0,0,-1.57,fabric]], true, 14);
  }
}

// Начало координат — точка захвата. Порядок вершин в сечении идёт от тыла кисти к ладони.
function addWorkingHand(pos, colors) {
  const pose = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.18, -.4, .085, 'ZXY'));
  const vertex = new THREE.Vector3();
  const color = new THREE.Color();
  function face(tint, ...points) {
    color.setHex(tint);
    for (let i = 2; i < points.length; i++) {
      for (const point of [points[0], points[i - 1], points[i]]) {
        vertex.fromArray(point).applyMatrix4(pose);
        pos.push(vertex.x, vertex.y, vertex.z);
        colors.push(color.r, color.g, color.b);
      }
    }
  }

  function bridge(from, to, shades) {
    from.forEach((p, i) => {
      const j = (i + 1) % from.length;
      face(shades[i], p, from[j], to[j], to[i]);
    });
  }

  const arm = [0xefac8b,0xd3987c,0xa7735f,0x895b4b,0x835549,0x956352,0xb87c62,0xf6b390];
  const palm = [0xd69879,0xb77f68,0x905e4c,0x7d5144,0x815345,0x915f4f,0xc48468,0xe5a283];
  const finger = [0xf6b494,0xb37862,0x663e33,0x502e26,0x734436,0xa46b56,0xda9576,0xe9a583];
  const thumb = [0xd89679,0x986552,0x815344,0x7c5042,0xa86c55,0xb97a61,0x87523f];

  // Широкая плоскость предплечья сужается к ремешку.
  function wrist(d, w, h) {
    return [[-.78,.65],[.08,1],[.84,.57],[1,0],[.68,-.76],[0,-1],[-.72,-.72],[-1,0]]
      .map(([u,v]) => [-229 + .61*d + .79*w*u, -169 + .79*d - .61*w*u, 91 - .31*d + h*v]);
  }
  const cuff = wrist(31, 66, 49), forearm = wrist(-49, 71, 53);
  bridge(wrist(-840, 155, 120), forearm, arm);
  bridge(forearm, cuff, arm);

  const base = [[-208,-49,100],[-151,-63,114],[-85,-86,88],[-83,-121,53],
    [-113,-112,11],[-158,-84,3],[-195,-54,20],[-207,-48,61]];
  bridge(cuff, base, palm);

  // Развилка у основания указательного и большого пальцев. Общие рёбра образуют перепонку.
  const knuckle = [[-154,13,78],[-122,-3,87],[-89,-18,62],[-77,-22,35],
    [-94,-13,15],[-130,11,6],[-150,31,20],[-144,37,48]];
  const web = [-88,-50,69], inside = [-68,-39,31], heel = [-184,15,67];
  face(0xe2a080, base[0],base[1],knuckle[1],heel);
  face(0xe2a080, heel,knuckle[1],knuckle[0]);
  face(0xab745f, base[1],web,knuckle[2],knuckle[1]);
  face(0x75483a, inside,base[4],knuckle[4],knuckle[3]);
  for (let i = 4; i < 7; i++) face(palm[i],base[i],base[i+1],knuckle[i+1],knuckle[i]);
  face(0xe39c7b,base[7],base[0],heel,knuckle[7]);
  face(0xf9b797,heel,knuckle[0],knuckle[7]);

  const middle = [[-109,26,54],[-77,12,56],[-67,-10,44],[-61,-16,28],
    [-68,-10,12],[-82,10,7],[-102,30,17],[-111,37,34]];
  const joint = [[-44,35,30],[-37,22,41],[-35,1,33],[-40,-4,18],
    [-43,1,5],[-49,14,2],[-50,31,9],[-46,35,19]];
  const tip = [[3,24,15],[9,15,24],[7,4,19],[0,0,10],[-3,3,1],[-4,13,0],[-2,21,5],[0,24,10]];
  bridge(knuckle,middle,finger);
  bridge(middle,joint,finger);
  bridge(joint,tip,[0xf4af8e,0xaa705b,0x593329,0x472922,0x734334,0xaf725b,0xe99d7b,0xf8b597]);
  face(0xbf826b,...tip);

  face(0xc68a71,base[1],base[2],web);
  const root = [web,base[2],base[3],base[4],inside,knuckle[3],knuckle[2]];
  const pad = [[-65,-39,54],[-29,-49,49],[-26,-57,32],[-43,-71,12],
    [-60,-58,7],[-66,-43,16],[-68,-38,32]];
  const nail = [[-23,-6,25],[-19,-27,37],[-5,-35,20],
    [-10,-29,6],[-23,-24,2],[-34,-17,9],[-32,-11,18]];
  const end = [[-2,-2,16],[8,-9,24],[2,-25,11],
    [-3,-22,4],[-6,-15,1],[-9,-7,4],[-8,-4,9]];
  bridge(root,pad,thumb);
  bridge(pad,nail,thumb);
  bridge(nail,end,thumb);
  face(0xbd806a,...end);

  // Средний, безымянный и мизинец сгибаются за указательным.
  for (let i = 0; i < 3; i++) {
    const x = -103 - 30*i, y = 16 - 4*i, r = 17 - i;
    const ring = (u, v, z, angle, radius = r) => Array.from({ length: 6 }, (_, j) => {
      const t = j*Math.PI/3, h = radius*Math.sin(t);
      return [x + u + h*Math.sin(angle), y + v + radius*Math.cos(t), z + h*Math.cos(angle)];
    });
    const fold = [ring(-23,-24,34,0),ring(-5,0,31,.38),ring(19,-3,19,.86),
      ring(20,-30,6,1.9),ring(7,-53,7,3,r*.72)];
    for (let j = 1; j < fold.length; j++) bridge(fold[j-1],fold[j],j < 3 ? finger : palm);
    face(0x875544,...fold[4]);
  }

  const strap = [0x303033,0x29292c,0x212123,0x18181b,0x16161a,0x212123,0x343436,0x39393b];
  const band = [wrist(-41,70,52),wrist(-38,76,59),wrist(27,73,57),wrist(30,65,48)];
  for (let i = 1; i < band.length; i++) bridge(band[i-1],band[i],strap);

  // Корпус и стекло лежат в одной наклонной плоскости на внешней стороне запястья.
  function bezel(w, h, cut, depth) {
    return [[w-cut,h],[-w+cut,h],[-w,h-cut],[-w,-h+cut],[-w+cut,-h],[w-cut,-h],[w,-h+cut],[w,h-cut]]
      .map(([u,v]) => [-264 + .79*u + .58*v - .31*depth,
        -144 - .14*u + .65*v + .74*depth, 158 + .58*u - .49*v + .61*depth]);
  }
  const back = bezel(48,46,10,-19), rim = bezel(48,46,10,3), glass = bezel(42,40,7,4);
  face(0x3e3736,...back.slice().reverse());
  bridge(back,rim,[0x86817e,0x776e6a,0x645d59,0x554d49,0x5c514b,0x484242,0x797470,0xb6aca5]);
  bridge(rim,glass,[0xddd5ce,0xcac2bd,0xefe2da,0xcac0b9,0xc6bcb5,0xa59c96,0xddd4ce,0xc5bcb6]);
  face(0x373638,...glass);
}
