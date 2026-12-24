'use strict';

/* --------------------------- Three.js: сцена --------------------------- */

let scene, camera, renderer, headlamp;
const HEADLAMP_INTENSITY = 1.1;
let guns = [], muzzleMarker = null, muzzleLight = null;
const GUN_POS = { x: 0.22, y: -0.2, z: -0.45 };

const obstacleMeshes = []; // стены, ящики, пол — для лучей
const crateAABBs = [];     // AABB ящиков для столкновений игрока
let floorMesh = null;

const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
const tmpV4 = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const camDir = new THREE.Vector3(); // базовое направление pellets (tmpV4 занят worldToScreen)

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

// Ограничиваем число пикселей 3D-буфера. HUD остаётся в разрешении окна.
let renderScale = 1, frameSeconds = 0, frameCount = 0, fastWindows = 0;

function resizeScene() {
  const w = window.innerWidth, h = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1920 * 1080 / (w * h)));
  renderer.setDrawingBufferSize(w, h, ratio * renderScale);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
}

function adaptResolution(dt) {
  frameCount++;
  frameSeconds += dt;
  if (frameSeconds < 2) return;
  const fps = frameCount / frameSeconds;
  frameSeconds = frameCount = 0;
  fastWindows = fps > 55 ? fastWindows + 1 : 0;
  // Восстанавливаем качество медленнее, чтобы избежать частых переключений.
  const next = fps < 38 ? Math.max(0.55, renderScale - 0.15)
    : fastWindows >= 3 ? Math.min(1, renderScale + 0.15) : renderScale;
  if (next === renderScale) return;
  fastWindows = 0;
  renderScale = next;
  resizeScene();
}

function toggleHeadlamp() {
  headlamp.intensity = headlamp.intensity > 0 ? 0 : HEADLAMP_INTENSITY;
}

function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010205);
  scene.fog = new THREE.Fog(0x231333, 8, 62);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Постоянный налобный фонарь не исчезает при скрытии или смене оружия.
  // Состав источников света остаётся неизменным при работе станков и добиваниях.
  headlamp = new THREE.SpotLight(0xe4f6ff, HEADLAMP_INTENSITY, 30, .8, .7, 1);
  headlamp.position.set(0, .12, -.05);
  headlamp.target.position.set(0, .12, -12);
  camera.add(headlamp, headlamp.target);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  // Вместо карт теней используем дешёвые контактные градиенты в arenaPaint.js.
  renderer.shadowMap.enabled = false;
  // Контраст в шейдерах самой сцены, без отдельного полноэкранного прохода.
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    'vec3 CustomToneMapping(vec3 color) { return color * (0.91 + 0.32 * smoothstep(0.03, 0.38, color)); }'
  );
  renderer.toneMapping = THREE.CustomToneMapping;
  resizeScene();
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xc0c5ef, 0x682f53, 0.42));
  const l1 = new THREE.PointLight(0x00e5ff, 0.24, 90);
  l1.position.set(18, 14, 18);
  scene.add(l1);
  const l2 = new THREE.PointLight(0xff2d95, 0.23, 90);
  l2.position.set(-18, 12, -18);
  scene.add(l2);
}

function buildArena() {
  const H = CFG.arenaHalf;

  // пол
  const divisions = 30;
  floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), makeFloorMaterial(divisions));
  floorMesh.rotation.x = -Math.PI / 2;
  scene.add(floorMesh);
  obstacleMeshes.push(floorMesh);

  // неоновая сетка
  const grid = new THREE.GridHelper(H * 2, divisions, 0x00b8db, 0x006f97);
  grid.material.transparent = true;
  grid.material.opacity = 0.12;
  grid.position.y = 0.003;
  scene.add(grid);

  // стены с неоновыми кромками
  const wallMap = paintedSurface(256, paintWall);
  wallMap.wrapS = THREE.RepeatWrapping;
  wallMap.repeat.x = 10;
  const wallMat = new THREE.MeshPhongMaterial({
    map: wallMap, color: 0x8c8c99, specular: 0x151722, shininess: 19,
    // Узкая светящаяся полоса остаётся видимой и вдоль боковых стен.
    emissive: 0x007790,
    emissiveMap: paintedSurface(128, (ctx, size) => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, 1);
    }),
  });
  const wallEdgeMat = new THREE.LineBasicMaterial({ color: 0x008ba0 });
  const wallDefs = [
    { w: H * 2 + 1.2, d: 0.6, x: 0, z: -H },
    { w: H * 2 + 1.2, d: 0.6, x: 0, z: H },
    { w: 0.6, d: H * 2 + 1.2, x: -H, z: 0 },
    { w: 0.6, d: H * 2 + 1.2, x: H, z: 0 },
  ];
  for (const def of wallDefs) {
    const geo = new THREE.BoxGeometry(def.w, 6, def.d);
    const wall = new THREE.Mesh(geo, wallMat);
    wall.position.set(def.x, 3, def.z);
    wall.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), wallEdgeMat));
    scene.add(wall);
    obstacleMeshes.push(wall);
  }

  // ящики-укрытия с розовыми кромками
  const crateMat = new THREE.MeshPhongMaterial({
    map: paintedSurface(256, paintCrate), specular: 0x301b32, shininess: 16,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const crateEdgeMat = new THREE.LineBasicMaterial({ color: 0xa22561 });
  const CRATE_DEFS = [
    { x: -12, z: -12, s: 2.6 }, { x: 13, z: -10, s: 3.0 },
    { x: -14, z: 9, s: 2.2 },   { x: 11, z: 13, s: 2.8 },
    { x: 0, z: -18, s: 3.2 },   { x: -20, z: 0, s: 2.4 },
    { x: 20, z: 4, s: 2.4 },    { x: 4, z: 18, s: 2.6 },
  ];
  for (const def of CRATE_DEFS) {
    const geo = new THREE.BoxGeometry(def.s, def.s, def.s);
    const crate = new THREE.Mesh(geo, crateMat);
    crate.position.set(def.x, def.s / 2, def.z);
    crate.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), crateEdgeMat));
    scene.add(crate);
    obstacleMeshes.push(crate);
    crateAABBs.push({
      minX: def.x - def.s / 2, maxX: def.x + def.s / 2,
      minZ: def.z - def.s / 2, maxZ: def.z + def.s / 2,
      maxY: def.s,
    });
  }
  buildGroundShadows();
}

