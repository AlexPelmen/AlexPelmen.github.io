'use strict';

// Повторяющиеся детали одного этажа объединяем по форме и материалу.
function factoryKit() {
  const root = new THREE.Group();
  const shapes = {
    box: new THREE.BoxGeometry(),
    tube: new THREE.CylinderGeometry(.5, .5, 1, 16),
    ball: new THREE.SphereGeometry(.5, 12, 8),
    taper: new THREE.CylinderGeometry(.28, .5, 1, 16),
    ring: new THREE.TorusGeometry(.38, .12, 8, 24),
  };
  const batches = new Map();
  const solid = new THREE.MeshPhongMaterial({ color: 0x585973, specular: 0x161729, flatShading: true });
  const smooth = solid.clone();
  smooth.flatShading = false;
  const lit = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  let workshopLights = null;
  const pose = new THREE.Object3D();
  function part(group, shape, color, x, y, z, w, h, d, glow = false, rx = 0, ry = 0, rz = 0) {
    const key = group.id + ':' + shape + (glow.uuid || glow);
    if (!batches.has(key)) batches.set(key, { group, shape, glow, items: [] });
    pose.position.set(x, y, z);
    if (group !== root) pose.position.sub(group.position);
    pose.scale.set(w, h, d);
    pose.rotation.set(rx, ry, rz);
    pose.updateMatrix();
    batches.get(key).items.push({ matrix: pose.matrix.clone(), color: new THREE.Color(color) });
  }
  function finish() {
    for (const { group, shape, glow, items } of batches.values()) {
      const material = glow.isMaterial ? glow : (glow ? lit : solid);
      const mesh = new THREE.InstancedMesh(shapes[shape], material, items.length);
      items.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix);
        mesh.setColorAt(i, item.color);
      });
      group.add(mesh);
    }
    batches.clear();
    root.updateMatrixWorld(true);
  }

  function groupParts(group) {
    return Object.fromEntries(Object.keys(shapes).map(shape => [shape, part.bind(null, group, shape)]));
  }

  function movingGroup(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    root.add(group);
    return { ...groupParts(group), group };
  }

  function collider(x, z, w, d, h = 9, wall = true) {
    const bounds = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h, wall };
    const proxy = new THREE.Mesh(shapes.box, proxyMat);
    proxy.position.set(x, h / 2, z);
    proxy.scale.set(w, h, d);
    proxy.updateMatrixWorld();
    function enable(active) {
      for (const [list, item] of [[obstacleMeshes, proxy], [crateAABBs, bounds]]) {
        const i = list.indexOf(item);
        if (active && i < 0) list.push(item);
        if (!active && i >= 0) list.splice(i, 1);
      }
    }
    enable(true);
    return enable;
  }

  function sign(lines, x, y, z, w, h, color = '#e6d9a1', bg = '#101516', turn = 0, style = 'plate') {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.min(1024, Math.round(1024 * h / w));
    paintFactorySign(canvas, lines, color, bg, style);
    const map = new THREE.CanvasTexture(canvas);
    map.minFilter = THREE.LinearFilter;
    map.generateMipmaps = false;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    root.add(mesh);
    mesh.userData.setText = text => {
      if (text === lines[0]) return;
      lines[0] = text;
      paintFactorySign(canvas, lines, color, bg, style);
      map.needsUpdate = true;
    };
    return mesh;
  }

  function dispose() {
    scene.remove(root);
    if (workshopLights) workshopLights.restore();
    const resources = new Set([...Object.values(shapes), solid, smooth, lit, proxyMat]);
    root.traverse(obj => {
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) {
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
        if (obj.material.bumpMap) resources.add(obj.material.bumpMap);
      }
    });
    resources.forEach(resource => resource.dispose());
  }
  // Розовый цех отдыха: отдельный батч мягкой мебели (не влияет на другие этажи).
  // Контраст: тени глубже (indirect ×.55), блики ярче и тонированы vColor, самосвет ~25% держит базы.
  const softSolid = solid.clone();
  const softSmooth = smooth.clone();
  // Bump «плюш/шерсть» для медведей; в тестах без canvas текстуры нет.
  const plushSmooth = softSmooth.clone();
  const plushBump = typeof makePlushTexture === 'function' ? makePlushTexture() : null;
  if (plushBump) { plushSmooth.bumpMap = plushBump; plushSmooth.bumpScale = .1; }
  for (const m of [softSolid, softSmooth, plushSmooth]) {
    // Нейтральный серый emissive; vColor в шейдере умножает его на цвет части,
    // иначе Phong-uniform emissive тонировал бы белые части в розовый.
    m.emissive.setHex(0x404040);
    m.specular.setHex(0x606075);
    m.shininess = 45;
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader
        .replace('vec3 totalEmissiveRadiance = emissive;',
          'vec3 totalEmissiveRadiance = emissive * vColor;')
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;',
          'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * .55 + vColor * (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * 1.6 + totalEmissiveRadiance;');
    };
  }
  const soft = Object.fromEntries(['box', 'ball', 'tube'].map(shape => [shape,
    (color, x, y, z, w, h, d, glow = softSolid, rx = 0, ry = 0, rz = 0) =>
      part(root, shape, color, x, y, z, w, h, d, glow, rx, ry, rz)]));
  soft.smoothBall = (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, softSmooth);
  soft.plushBall = (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, plushSmooth);
  soft.smoothMaterial = softSmooth;
  return {
    root, collider, sign, finish, dispose, movingGroup, soft, ...groupParts(root),
    smoothBall: (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, smooth),
  };
}

function factoryShell(kit, floor) {
  const { shop, mirrorX, mirrorZ, offset } = floor.plan;
  const { box, collider, sign, root } = kit;
  const neon = shop.color;
  const wall = 0x45496a;
  const beam = 0x232844;
  const office = floor.number === 10;
  box(beam, 0, 8.3, 0, 60, .4, 60);
  for (const s of [-1, 1]) {
    const gap = office && s === 1 ? 3 : 0;
    for (const side of [-1, 1]) {
      const edge = gap + side * 2;
      const width = 30 - edge * side;
      const x = edge + side * width / 2;
      box(wall, x, 4, s * 30, width, 8, .6);
      collider(x, s * 30, width, .6);
      box(neon, x, .35, s * 29.66, width, .08, .08, true);
    }
    box(beam, gap, 6, s * 30, 4, 4, .6);
    box(wall, s * 30, 4, 0, .7, 8, 60);
    collider(s * 30, 0, .7, 60);
    for (const y of [.28, 4.8, 7.6]) box(neon, s * 29.6, y, 0, .12, .07, 60, true);
    for (let z = -21; z <= 21; z += 7) {
      box(beam, s * 29.5, 4, z, .45, 8, .65);
      if (s === 1) box(beam, 0, 7.85, z, 58, .36, .44);
      box(neon, s * 12, 7.63, z, 12, .06, .23, true);
      box(0xe4f6ff, s * 24, 7.63, z, 4, .06, .23, true);
      box(neon, s * 5, .012, z, .1, .02, 4, true);
    }
    sign([shop.name.toUpperCase()], s * 29.04, 5.96, 0, 13, 1.92, '#e0cf93', '#101312', -s * Math.PI / 2);
    if (shop.skill !== 'bounce') {
      sign([floor.number === 1 ? 'ВЫХОД' : 'ЛИФТ'], s * 10, 4, -29.64, 5, 1.2);
    }
  }
  factoryPerimeter(kit, floor);
  if (shop.skill === 'bounce') floor.restSeats = [];
  shop.layout.forEach(([px, pz, w, d], i) => {
    const x = px * mirrorX + offset, z = pz * mirrorZ;
    const height = floor.restSeats
      ? restFurniture(kit, i, x, z, w, d, floor.restSeats)
      : buildMachine(kit, shop, i, x, z, w, d);
    if (height) collider(x, z, w, d, height, height > 4);
  });
  if (floor.number === 10) floor.lathe = buildLathe(kit);
  // Низкие контейнеры с подсвеченной верхней кромкой, доступные для прыжка.
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * 10, z = t * 21;
      const h = s === t ? 2.45 : 2.7;
      box(0x536079, x, h / 2, z, 3, h, 3);
      box(neon, x, h - .11, z, 3.04, .055, 3.04, true);
      box(beam, x, h - .025, z, 2.7, .07, 2.7);
      collider(x, z, 3, 3, h, false);
    }
  }
  const light = floor.lathe
    ? new THREE.PointLight(0xd0f4ee, .3, 17)
    : new THREE.PointLight(neon, .22, 38);
  light.position.set(0, floor.lathe ? 4.6 : 6, floor.lathe ? 3.4 : 0);
  root.add(light);
  if (floor.lathe) addCeilingLights(kit, scene);
  root.add(new THREE.HemisphereLight(0x8c9fde, 0x180929, .14));
}

function factoryPerimeter(kit, floor) {
  const { box, tube, sign } = kit;
  const { shop } = floor.plan;
  const accent = shop.color, steel = 0x62718d, dark = 0x222944;
  for (const side of [-1, 1]) {
    // Кабельные трассы, ограждения и маркировка погрузочных ворот.
    for (let i = 0; i < 3; i++) {
      tube(i === 2 ? accent : steel, side * (6 + i * .65), 7.38, 0, .39, 60, .39, i === 2, Math.PI / 2);
    }
    for (let i = 0; i < 6; i++) {
      const z = i * 7 - 17.5;
      box(dark, side * 29.58, 2.85, z, .12, 2.2, 5.9);
      for (let j = 0; j < 5; j++) box(steel, side * 29.48, 2.05 + j * .39, z, .15, .12, 5.5);
      box(dark, side * 6.6, 7.38, z, 2.21, .53, .2);
    }
    for (const s of [-1, 1]) {
      box(dark, 6.4 * side, 3.8, 29.63 * s, .65, 7.6, .28);
      box(accent, 6.4 * side, 3.8, 29.46 * s, .13, 7.6, .08, true);
      box(steel, 10 * side, 5.56, 29.65 * s, 5.8, .14, .2);
    }
    for (let i = 0; i < 7; i++) {
      box(0xffaf39, side * (2.65 + .45 * i), .012, -28.45, .2, .02, 1.16, true, 0, side * .47);
    }
    if (shop.skill !== 'bounce') {
      sign([String(floor.number).padStart(2, '0')], side * 4.5, 5.1, -29.6, 2.5, 2.5, '#a0bbd8', '#1d2945');
    }
  }
}
