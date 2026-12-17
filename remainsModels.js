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

function selectRemainsModel(enemy) {
  const key = `${enemy.color}/${enemy.rig.variant}`;
  let set = remainsModels.get(key);
  if (!set) {
    const rig = buildCreature(enemy.isBoss ? 'tank' : enemy.type, enemy.color, enemy.rig.variant, 1);
    rig.group.updateMatrixWorld(true);
    const identity = new THREE.Matrix4();
    set = { fragments: rig.parts.map(part => makeRemainsFragment(part, identity)), models: [] };
    remainsModels.set(key, set);
  }

  const index = Math.floor(Math.random() * REMAINS_LAYOUTS.length);
  if (!set.models[index]) {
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
  return set.models[index];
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
