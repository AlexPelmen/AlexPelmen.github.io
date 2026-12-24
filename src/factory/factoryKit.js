'use strict';

// Повторяющиеся детали одного этажа объединяем по форме и материалу.
function factoryKit(neonStyle = null) {
  const root = new THREE.Group();
  const { shapes, solid, smooth, lit, proxyMat, softSolid, softSmooth, getPlushMaterial } = getFactoryResources();
  const batches = new Map();
  let disposed = false;
  const pose = new THREE.Object3D();
  function part(group, shape, color, x, y, z, w, h, d, glow = false, rx = 0, ry = 0, rz = 0) {
    const key = group.id + ':' + (shape.uuid || shape) + (glow.uuid || glow);
    if (!batches.has(key)) batches.set(key, { group, shape, glow, items: [] });
    pose.position.set(x, y, z);
    if (group !== root) pose.position.sub(group.position);
    // The first workshop uses slimmer colored neon, not dimmer lamps.
    // Keep length and placement; shrink only cross sections of strips.
    if (neonStyle && glow === true && color === neonStyle.color && (shape === 'box' || shape === 'tube')) {
      const dims = [w,h,d], order = [0,1,2].sort((a,b) => dims[b]-dims[a]);
      const [a,b,c] = order;
      if (dims[b] <= .46 && dims[a] >= 3*dims[b]) {
        dims[b] *= neonStyle.scale;
        dims[c] *= neonStyle.scale;
      } else if (shape === 'box' && dims[c] <= .12 && dims[b] >= .5) {
        dims[c] *= neonStyle.scale;
      }
      [w,h,d] = dims;
    }
    pose.scale.set(w, h, d);
    pose.rotation.set(rx, ry, rz);
    pose.updateMatrix();
    batches.get(key).items.push({ matrix: pose.matrix.clone(), color: new THREE.Color(color) });
  }
  function finish() {
    for (const { group, shape, glow, items } of batches.values()) {
      const material = glow.isMaterial ? glow : (glow ? lit : solid);
      const mesh = new THREE.InstancedMesh(shape.isBufferGeometry ? shape : shapes[shape], material, items.length);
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
    if (disposed) return;
    disposed = true;
    scene.remove(root);
    kit.workshopLights?.restore();
    kit.workshopLights = null;
    const resources = new Set();
    root.traverse(obj => {
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) {
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
        if (obj.material.bumpMap) resources.add(obj.material.bumpMap);
      }
    });
    resources.forEach(disposeOwnedGpuResource);
  }
  const soft = Object.fromEntries(['box', 'ball', 'tube'].map(shape => [shape,
    (color, x, y, z, w, h, d, glow = softSolid, rx = 0, ry = 0, rz = 0) =>
      part(root, shape, color, x, y, z, w, h, d, glow, rx, ry, rz)]));
  soft.smoothBall = (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, softSmooth);
  soft.plushBall = (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, getPlushMaterial());
  soft.smoothMaterial = softSmooth;
  const kit = {
    root, collider, sign, finish, dispose, movingGroup, soft, ...groupParts(root), customPart: part.bind(null, root),
    smoothBall: (color, x, y, z, w, h, d) => part(root, 'ball', color, x, y, z, w, h, d, smooth),
  };
  return kit;
}
