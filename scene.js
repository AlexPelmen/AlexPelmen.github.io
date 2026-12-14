'use strict';

/* --------------------------- Three.js: сцена --------------------------- */

let scene, camera, renderer;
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

function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.Fog(0x05060a, 35, 95);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0x3d4a63, 0x05060a, 0.75));
  const l1 = new THREE.PointLight(0x00e5ff, 1.0, 90);
  l1.position.set(18, 14, 18);
  scene.add(l1);
  const l2 = new THREE.PointLight(0xff2d95, 0.8, 90);
  l2.position.set(-18, 12, -18);
  scene.add(l2);
}

function buildArena() {
  const H = CFG.arenaHalf;

  // пол
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0d16, roughness: 0.85, metalness: 0.25 });
  floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  scene.add(floorMesh);
  obstacleMeshes.push(floorMesh);

  // неоновая сетка
  const grid = new THREE.GridHelper(H * 2, 30, 0x00e5ff, 0x0d3b46);
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  grid.position.y = 0.02;
  scene.add(grid);

  // стены с неоновыми кромками
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0c101c, roughness: 0.7, metalness: 0.35 });
  const wallEdgeMat = new THREE.LineBasicMaterial({ color: 0x00e5ff });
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
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x131726, roughness: 0.6, metalness: 0.4 });
  const crateEdgeMat = new THREE.LineBasicMaterial({ color: 0xff2d95 });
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
}

