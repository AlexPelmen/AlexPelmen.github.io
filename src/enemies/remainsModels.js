'use strict';

const REMAINS_LAYOUTS = [
  { width: 1.00, depth: 1.00, spread: 0.00, tilt: 0.00 },
  { width: 1.30, depth: 0.76, spread: 0.15, tilt: 0.12 },
  { width: 0.76, depth: 1.28, spread: -0.18, tilt: -0.14 },
  { width: 0.82, depth: 0.88, spread: 0.26, tilt: 0.22 },
  { width: 1.14, depth: 1.15, spread: -0.25, tilt: -0.21 },
  { width: 1.17, depth: 0.91, spread: 0.39, tilt: -0.08 },
  { width: 0.91, depth: 1.17, spread: -0.40, tilt: 0.08 },
];

const remainsModels = new Map();
const flatRemainsGeometry = new WeakMap();

function makeRemainsFragment(roots, toLocal) {
  const fragment = new THREE.Group();
  const matrix = new THREE.Matrix4();
  for (const root of roots) {
    root.traverse(source => {
      if (!source.isMesh) return;
      const piece = new THREE.Mesh(source.geometry, source.material);
      matrix.multiplyMatrices(toLocal, source.matrixWorld);
      matrix.decompose(piece.position, piece.quaternion, piece.scale);
      fragment.add(piece);
    });
  }
  new THREE.Box3().setFromObject(fragment).getCenter(fragment.position);
  for (const piece of fragment.children) piece.position.sub(fragment.position);
  return fragment;
}

function ensureRemainsSet(enemy) {
  const key = `${enemy.color}/${enemy.rig.variant}`;
  let set = remainsModels.get(key);
  if (!set) {
    const rig = buildCreature(enemy.isBoss ? 'tank' : enemy.type, enemy.color, enemy.rig.variant, 1);
    rig.group.updateMatrixWorld(true);
    const identity = new THREE.Matrix4();
    set = { fragments: rig.parts.map(part => makeRemainsFragment(part, identity)), models: [] };
    remainsModels.set(key, set);
  }
  return set;
}

function selectRemainsModel(enemy) {
  const set = ensureRemainsSet(enemy);
  const index = Math.floor(Math.random() * REMAINS_LAYOUTS.length);
  if (!set.models[index]) buildRemainsLayout(set, index, enemy);
  return set.models[index];
}

function buildRemainsLayout(set, index, enemy) {
  const { width, depth, spread, tilt } = REMAINS_LAYOUTS[index];
  const reachScale = Math.max(1, enemy.radius / 1.2) / enemy.baseScale;
  const parts = set.fragments.map((source, i) => {
    const fragment = source.clone();
    const side = i % 2 ? 1 : -1;
    const angle = i * Math.PI / 3 + side * spread;
    const reach = (i === 0 ? 0.35 : 1.15 + (i % 2) * 0.35) * reachScale;
    fragment.position.set(Math.cos(angle) * reach * width, 0, Math.sin(angle) * reach * depth);
    fragment.rotation.set(Math.PI * (0.4 + (i % 3) * 0.13) + tilt * side, angle, 0.25 * (i % 2));
    fragment.updateMatrixWorld(true);
    fragment.position.y = -remainsFragmentBottom(fragment);
    fragment.updateMatrixWorld(true);
    return fragment;
  });
  set.models[index] = { parts, geometry: null };
}

function remainsFragmentBottom(fragment) {
  // Повернутая габаритная коробка оставляла бы детали висеть над полом.
  let bottom = Infinity;
  const vertex = new THREE.Vector3();
  for (const piece of fragment.children) {
    const position = piece.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      bottom = Math.min(bottom, vertex.fromBufferAttribute(position, i).applyMatrix4(piece.matrixWorld).y);
    }
  }
  return bottom;
}

function remainsModelGeometry(parts, positions) {
  const positionsOut = [], normals = [], uvs = [], colors = [], indices = [];
  const pose = new THREE.Matrix4(), matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const vector = new THREE.Vector3();
  for (const [i, fragment] of parts.entries()) {
    pose.compose(positions ? positions[i] : fragment.position, fragment.quaternion, fragment.scale);
    for (const piece of fragment.children) {
      const geometry = remainsPartGeometry(piece.geometry);
      const { position, normal, uv, color } = geometry.attributes;
      const offset = positionsOut.length / 3;
      matrix.multiplyMatrices(pose, piece.matrix);
      normalMatrix.getNormalMatrix(matrix);
      for (let j = 0; j < position.count; j++) {
        vector.fromBufferAttribute(position, j).applyMatrix4(matrix);
        positionsOut.push(vector.x, vector.y, vector.z);
        vector.fromBufferAttribute(normal, j).applyNormalMatrix(normalMatrix);
        normals.push(vector.x, vector.y, vector.z);
        uvs.push(uv.getX(j), uv.getY(j));
        colors.push(color.getX(j), color.getY(j), color.getZ(j));
      }

      const sourceIndices = geometry.index?.array;
      const count = sourceIndices?.length ?? position.count;
      const mirrored = matrix.determinant() < 0;
      for (let j = 0; j < count; j += 3) {
        const a = sourceIndices ? sourceIndices[j] : j;
        const b = sourceIndices ? sourceIndices[j + 1] : j + 1;
        const c = sourceIndices ? sourceIndices[j + 2] : j + 2;
        indices.push(offset + a, offset + (mirrored ? c : b), offset + (mirrored ? b : c));
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positionsOut, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

function remainsPartGeometry(source) {
  if (source.attributes.normal) return source;
  if (!flatRemainsGeometry.has(source)) {
    const geometry = source.toNonIndexed();
    geometry.computeVertexNormals();
    flatRemainsGeometry.set(source, geometry);
  }
  return flatRemainsGeometry.get(source);
}

function shadeRemainsMaterial(shader) {
  // Конечности имеют UV (0, 0), а шлем занимает верхние 224 строки атласа.
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
    if (vUv.x > 0.0) {
      #include <map_fragment>
    }
  `).replace('#include <emissivemap_fragment>', `
    if (vUv.y > 0.5625) {
      #include <emissivemap_fragment>
    } else {
      totalEmissiveRadiance = vec3(0.0);
    }
  `);
  shadeRobotMaterial(shader);
}

const preparedRemainsPrograms = new Set();

// Якоря шейдерных программ останков. r128 уничтожает программу, когда
// usedTimes единственного владельца падает до нуля, поэтому прогревочный
// материал держим в живых: иначе dispose убивает только что скомпилированную
// программу, и первая смерть в цехе компилирует её заново прямо в бою.
const remainsProgramAnchors = [];

// Прогрев шейдера останков до боя: программа компилируется при первом рендере,
// иначе первый убитый противник фризит кадром на settleEnemyRemains.
// Программа зависит не только от материала, но и от состава света сцены.
function prepareRemainsAssets(color) {
  const key = lightingProgramKey(color);
  if (preparedRemainsPrograms.has(key)) return;
  const rig = buildCreature('runner', color, 0, 1);
  const material = rig.matEye.clone();
  material.onBeforeCompile = shadeRemainsMaterial;
  const preview = createWarmupScene();

  // Разлёт использует обычные Mesh, а не прогретые InstancedMesh.
  rig.group.traverse(object => { if (object.isMesh) object.frustumCulled = false; });
  preview.add(rig.group);
  // Реальная геометрия головы имеет color: RGB, как объединённые останки.
  // BoxGeometry без color даёт другой ключ программы в Three.js r128.
  const mesh = new THREE.Mesh(rig.parts[1][0].geometry, material);
  mesh.frustumCulled = false;
  preview.add(mesh);

  const view = new THREE.PerspectiveCamera();
  view.position.set(0, 1, 4);
  const anchors = [rig.mat, rig.matDark, rig.matEye, material];
  try {
    renderWarmupScene(preview, view);
    // Удерживаем ровно по одному набору материалов на конфигурацию света.
    remainsProgramAnchors.push(...anchors);
    preparedRemainsPrograms.add(key);
  } catch (error) {
    for (const anchor of anchors) anchor.dispose();
    throw error;
  } finally {
    preview.clear();
  }
}

// Прогрев GPU-буферов запечённых раскладок. Геометрия бейкается на CPU, но
// VBO-буферы грузятся на GPU лишь при первом рендере — без прогрева первый
// settle в бою платит за загрузку и фризит. Все раскладки рендерим в одной
// сцене с frustumCulled=false, иначе отсечённые объекты буферы не грузят.
function warmRemainsGeometry(set) {
  const rig = buildCreature('runner', '#ffffff', 0, 1);
  const material = rig.matEye.clone();
  material.onBeforeCompile = shadeRemainsMaterial;
  const preview = createWarmupScene();
  for (let index = 0; index < set.models.length; index++) {
    const mesh = new THREE.Mesh(set.models[index].geometry, material);
    mesh.frustumCulled = false;
    preview.add(mesh);
  }
  const view = new THREE.PerspectiveCamera();
  view.position.set(0, 1, 4);
  try {
    renderWarmupScene(preview, view);
  } finally {
    rig.mat.dispose();
    rig.matDark.dispose();
    // material диспоузим: программа останков удержана якорем prepareRemainsAssets.
    material.dispose();
    preview.clear();
  }
}

// Прогрев CPU-структур останков в лифте: риг, все раскладки и запечённая геометрия.
// Без этого первая смерть в цехе строит модель на лету и фризит.
function prepareRemainsModel(enemy) {
  const set = ensureRemainsSet(enemy);
  for (let index = 0; index < REMAINS_LAYOUTS.length; index++) {
    if (!set.models[index]) buildRemainsLayout(set, index, enemy);
    set.models[index].geometry ??= remainsModelGeometry(set.models[index].parts);
  }
  if (!set.warmed) {
    set.warmed = true;
    warmRemainsGeometry(set);
  }
}
