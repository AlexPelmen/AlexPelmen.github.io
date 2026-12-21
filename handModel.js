'use strict';

const PHONE_WATCH = { x: PHONE_WRIST.x, y: PHONE_WRIST.y, angle: PHONE_WRIST.angle,
  z: 52.2, width: 88, height: 66, cut: 12 };

function chamferOutline(width, height, cut) {
  const a = width / 2, b = height / 2;
  return [[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut],
    [-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut]];
}

// Экран точно повторяет внутренний восьмиугольник корпуса.
function makeWatchScreenGeometry() {
  const { width, height, cut } = PHONE_WATCH;
  const shape = new THREE.Shape(chamferOutline(width, height, cut).map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ShapeGeometry(shape);
  const position = geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < position.count; i++) {
    uv.push(position.getX(i) / width + .5, position.getY(i) / height + .5);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

function addWatchCase(pos, colors) {
  const watch = PHONE_WATCH, c = Math.cos(watch.angle), s = Math.sin(watch.angle);
  const rings = [[106,84,18,16],[118,96,20,31],[118,96,20,48],
    [110,88,19,55],[94,74,14,55],[watch.width,watch.height,watch.cut,watch.z - .2]]
    .map(([w, h, cut, z]) => chamferOutline(w, h, cut)
      .map(([u, v]) => [watch.x + u * c - v * s, watch.y + u * s + v * c, z]));
  const color = new THREE.Color();
  function face(points, tint, shade = 1) {
    color.setHex(tint);
    for (let i = 1; i < points.length - 1; i++) {
      for (const point of [points[0], points[i], points[i + 1]]) {
        pos.push(...point);
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  }
  const tints = [0x23211f,0x282625,0x45413f,0x383635,0x161b1f];
  for (let i = 1; i < rings.length; i++) {
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8;
      // Оранжевые сегменты являются гранями оправы, без наложенных пластин.
      const accent = i === 4 && (j === 0 || j === 4);
      const shade = i === 4 ? 1 : [1.1,1.05,.94,.76,.65,.76,.88,1][j];
      face([rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]],
        accent ? 0xff790e : tints[i - 1], shade);
    }
  }
  face([...rings[0]].reverse(), 0x191817);
  face(rings.at(-1), 0x090f17);
}

const HAND_SMOOTHING = .45; // От 0 (плоские грани) до 1 (полное сглаживание).

// Один шаг разбиения Loop. Смежные грани используют одну новую вершину на ребре.
function roundHandMesh(points, triangles, fixed) {
  const vertices = points.slice();
  const neighbors = points.map(() => new Set());
  const edges = new Map(), faces = [];
  function midpoint(a, b, opposite) {
    neighbors[a].add(b);
    neighbors[b].add(a);
    const key = Math.min(a,b) * points.length + Math.max(a,b);
    const edge = edges.get(key);
    if (!edge) {
      const id = vertices.push(vertices[a].clone().lerp(vertices[b], .5)) - 1;
      edges.set(key, { id, opposite });
      return id;
    }
    if (!fixed.has(a) && !fixed.has(b)) {
      const target = vertices[opposite].clone().lerp(vertices[edge.opposite], .5);
      vertices[edge.id].lerp(target, .25 * HAND_SMOOTHING);
    }
    return edge.id;
  }
  for (const [a,b,c,nail] of triangles) {
    const ab = midpoint(a,b,c), bc = midpoint(b,c,a), ca = midpoint(c,a,b);
    faces.push([a,ab,ca,nail],[b,bc,ab,nail],[c,ca,bc,nail],[ab,bc,ca,nail]);
  }
  neighbors.forEach((ids, i) => {
    if (fixed.has(i)) return;
    const mean = new THREE.Vector3();
    for (const id of ids) mean.add(points[id]);
    const weight = HAND_SMOOTHING * (ids.size === 3 ? 9/16 : 3/8);
    vertices[i] = points[i].clone().lerp(mean.divideScalar(ids.size), weight);
  });
  return { vertices, faces };
}

function addHandSkin(pos, colors, points, triangles, steps, fixed = new Set()) {
  let vertices = points.map(p => new THREE.Vector3(...p)), faces = triangles;
  for (let i = 0; i < steps; i++) {
    ({ vertices, faces } = roundHandMesh(vertices, faces, fixed));
  }
  const skin = new THREE.Color(0xff9f5d), nail = new THREE.Color(0xdaddd7);
  const light = new THREE.Vector3(-.19,.8,.58).normalize();
  const nailLight = new THREE.Vector3(-.36,.63,.69).normalize();
  const normals = vertices.map(() => new THREE.Vector3());
  const edge = new THREE.Vector3();
  const flat = faces.map(([a,b,c,material]) => {
    const n = new THREE.Vector3().subVectors(vertices[b],vertices[a])
      .cross(edge.subVectors(vertices[c],vertices[a])).normalize();
    if (!material) for (const i of [a,b,c]) normals[i].add(n);
    return n;
  });
  for (const n of normals) n.normalize();
  for (const [index, [a,b,c,material]] of faces.entries()) {
    const tint = material ? nail : skin;
    const faceLight = flat[index].dot(light);
    for (const i of [a,b,c]) {
      const diffuse = THREE.MathUtils.lerp(faceLight, normals[i].dot(light), HAND_SMOOTHING);
      const brightness = material ? .48 + .58 * Math.max(0, flat[index].dot(nailLight))
        : .51 + .55 * Math.max(0, .25 + .75 * diffuse);
      const v = vertices[i];
      pos.push(v.x, v.y, v.z);
      colors.push(tint.r * brightness, tint.g * brightness, tint.b * brightness);
    }
  }
}

// Фаски и освещение запечены в цвет вершин, как у оружия.
function makeLeftHand(withPhone) {
  const pos = [], colors = [];
  const ink = 0x171126;
  const metal = 0x493060, amber = 0xff790e, orange = 0xbf4113;

  function plate(tint, x, y, z, width, height, depth, cut, angle = 0, bevel = 3) {
    const color = new THREE.Color(tint);
    const c = Math.cos(angle), s = Math.sin(angle);
    const a = width / 2, b = height / 2;
    const ring = chamferOutline(width, height, cut);
    function vertex(i, level, light) {
      const [u,v] = ring[i];
      const px = u * (1 - (level === 2 ? bevel / a : 0));
      const py = v * (1 - (level === 2 ? bevel / b : 0));
      pos.push(x + px*c - py*s, y + py*c + px*s, z - (level === 2 ? 0 : level ? bevel : depth));
      colors.push(color.r * light, color.g * light, color.b * light);
    }
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const light = [1.65, 1.4, .83, .61, .45, .55, .8, 1.18][i];
      for (let k = 0; k < 2; k++) {
        const f = light * (k ? 1 : .53);
        vertex(i,k,f); vertex(j,k,f); vertex(i,k+1,f);
        vertex(j,k,f); vertex(j,k+1,f); vertex(i,k+1,f);
      }
      if (i && j) {
        vertex(0,2,1.08); vertex(i,2,.95); vertex(j,2,.9);
      }
    }
  }

  addGlove(pos, colors, withPhone);

  if (withPhone) {
    plate(0x160f22,0,0,-10, 230,392,49,32,0,6);
    plate(0x73468c,0,0,-6, 224,386,43,29,0,5);
    plate(ink,0,0,-3, 210,369,29,23,0,5);
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      plate(orange, sx*89,sy*170,-3, 61,54,47,14,0,5);
      plate(amber, sx*92,sy*175,1, 53,44,33,12,0,4);
      plate(amber, sx*111,sy*139,-4, 13,59,25,4,0,2);
    }
    plate(0x090b17,0,0,2, 202,353,17,17,0,4);
    plate(0x110e21,0,184,1, 50,7,5,3,0,1);
    plate(0x56faff,37,184,2, 6,5,4,2,0,1);
    plate(metal,0,-184,3, 68,11,8,4,0,2);
    plate(ink,0,-184,5, 46,5,4,2,0,1);

    addWatchCase(pos, colors);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
}

let gripHand;

function poseGripHand(e, pull, slam) {
  gripHand.visible = true;
  const [width, h, depth] = e.def.torso;
  gripHand.position.set(-width * .38, e.def.hipY + h * (1.14 - 1.5 * (1 - pull)), depth * 1.02);
  e.rig.bodyRoot.updateWorldMatrix(true, false);
  e.rig.bodyRoot.localToWorld(gripHand.position);
  gripHand.scale.setScalar(width * e.mesh.scale.x / 276);
  gripHand.rotation.set(-.25 + .35 * slam, e.faceYaw, -.24 + .08 * finisher.pulse, 'YXZ');
}
