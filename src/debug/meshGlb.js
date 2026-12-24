'use strict';

// Collect meshes in the selected object's local coordinate system, including
// hidden source meshes used by the enemy batching system.
function meshDebugParts(root) {
  const parts = [];
  function visit(object, matrix) {
    if (object.isMesh && object.geometry.attributes.position &&
        (!object.isInstancedMesh || object.count > 0)) {
      parts.push({ object, matrix });
    }
    for (const child of object.children) {
      if (child.matrixAutoUpdate) child.updateMatrix();
      visit(child, new THREE.Matrix4().multiplyMatrices(matrix, child.matrix));
    }
  }
  visit(root, new THREE.Matrix4());
  return parts;
}

function packMeshGlb(json, chunks, byteLength) {
  const encoded = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(encoded.length / 4) * 4;
  const result = new Uint8Array(28 + jsonLength + byteLength);
  const header = new DataView(result.buffer);
  [0x46546c67, 2, result.length, jsonLength, 0x4e4f534a].forEach((value, i) =>
    header.setUint32(i * 4, value, true));
  result.fill(32, 20, 20 + jsonLength);
  result.set(encoded, 20);
  header.setUint32(20 + jsonLength, byteLength, true);
  header.setUint32(24 + jsonLength, 0x004e4942, true);
  for (const { bytes, offset } of chunks) result.set(bytes, 28 + jsonLength + offset);
  return result;
}

function exportMeshGlb(root, name = root.name || root.type) {
  const json = {
    asset: { version: '2.0', generator: 'Neon Arena mesh debug' },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
    accessors: [], bufferViews: [], buffers: []
  };
  const chunks = [], geometries = new Map(), materials = new Map(), meshes = new Map();
  const textures = createGlbTextures(json, addView);
  let byteLength = 0;
  function addView(data, target) {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const i = json.bufferViews.length;
    const view = { buffer: 0, byteOffset: byteLength, byteLength: bytes.length };
    if (target) view.target = target;
    json.bufferViews.push(view);
    chunks.push({ bytes, offset: byteLength });
    byteLength += Math.ceil(bytes.length / 4) * 4;
    return i;
  }
  function accessor(data, size, target, bounds = false) {
    const entry = {
      bufferView: addView(data, target),
      componentType: data instanceof Uint32Array ? 5125 : 5126,
      count: data.length / size, type: ['SCALAR', 'VEC2', 'VEC3', 'VEC4'][size - 1]
    };
    if (bounds) {
      entry.min = Array(size).fill(Infinity);
      entry.max = Array(size).fill(-Infinity);
      for (let i = 0; i < data.length; i++) {
        const k = i % size;
        entry.min[k] = Math.min(entry.min[k], data[i]);
        entry.max[k] = Math.max(entry.max[k], data[i]);
      }
    }
    return json.accessors.push(entry) - 1;
  }
  function attribute(source, size, bounds, color = false) {
    const data = new Float32Array(source.count * size);
    const getters = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < source.count; i++) {
      for (let k = 0; k < size; k++) {
        let value = source[getters[k]](i);
        if (source.normalized) {
          const bits = source.array.BYTES_PER_ELEMENT * 8;
          const signed = source.array instanceof Int8Array || source.array instanceof Int16Array;
          value = Math.max(-1, value / (2 ** (bits - Number(signed)) - 1));
        }
        data[i * size + k] = color ? THREE.MathUtils.clamp(value, 0, 1) : value;
      }
    }
    return accessor(data, size, 34962, bounds);
  }
  function geometryData(geometry, multiMaterial) {
    const key = geometry.uuid + ':' + multiMaterial;
    if (geometries.has(key)) return geometries.get(key);
    const source = geometry.attributes;
    const attributes = { POSITION: attribute(source.position, 3, true) };
    if (source.normal) attributes.NORMAL = attribute(source.normal, 3);
    if (source.uv) attributes.TEXCOORD_0 = attribute(source.uv, 2);
    if (source.color) attributes.COLOR_0 = attribute(source.color, source.color.itemSize, false, true);
    const total = geometry.index ? geometry.index.count : source.position.count;
    const groups = multiMaterial ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
    const primitives = [];
    for (const group of groups) {
      const start = Math.max(group.start, geometry.drawRange.start);
      const end = Math.min(total, group.start + group.count, geometry.drawRange.start + geometry.drawRange.count);
      const count = Math.floor((end - start) / 3) * 3;
      if (count <= 0) continue;
      const indices = new Uint32Array(count);
      for (let i = 0; i < count; i++) indices[i] = geometry.index ? geometry.index.getX(start + i) : start + i;
      primitives.push({ attributes, indices: accessor(indices, 1, 34963), slot: group.materialIndex });
    }
    geometries.set(key, primitives);
    return primitives;
  }
  const clampColor = value => THREE.MathUtils.clamp(value, 0, 1);
  function materialIndex(material, tint) {
    const key = material.uuid + ':' + (tint ? tint.toArray().join(',') : '');
    if (materials.has(key)) return materials.get(key);
    const color = (material.color || new THREE.Color(0xffffff)).clone();
    if (tint) color.multiply(tint);
    const pbr = {
      baseColorFactor: [...color.toArray().map(clampColor), material.opacity],
      metallicFactor: material.metalness ?? 0, roughnessFactor: material.roughness ?? 1
    };
    const entry = { name: material.name || material.type, pbrMetallicRoughness: pbr };
    if (material.map) pbr.baseColorTexture = textures.info(material.map);
    if (material.emissive && (material.emissiveMap || material.emissive.getHex() !== 0)) {
      entry.emissiveFactor = material.emissive.toArray().map(v => clampColor(v * material.emissiveIntensity));
      if (material.emissiveMap) entry.emissiveTexture = textures.info(material.emissiveMap);
    }
    if (material.alphaTest > 0) { entry.alphaMode = 'MASK'; entry.alphaCutoff = material.alphaTest; }
    else if (material.transparent) entry.alphaMode = 'BLEND';
    if (material.side === THREE.DoubleSide) entry.doubleSided = true;
    if (material.isMeshBasicMaterial || material.isShaderMaterial || material.userData.exportUnlit) {
      textures.useExtension('KHR_materials_unlit');
      entry.extensions = { KHR_materials_unlit: {} };
    }
    const i = json.materials.push(entry) - 1;
    materials.set(key, i);
    return i;
  }
  function meshIndex(object, tint) {
    const source = Array.isArray(object.material) ? object.material : [object.material];
    const key = [object.geometry.uuid, Array.isArray(object.material), ...source.map(m => m.uuid), tint?.toArray().join(',')].join(':');
    if (meshes.has(key)) return meshes.get(key);
    const primitives = geometryData(object.geometry, Array.isArray(object.material)).map(({ attributes, indices, slot }) => {
      const material = source[slot];
      const attrs = { ...attributes };
      if (!material.vertexColors) delete attrs.COLOR_0;
      return { attributes: attrs, indices, material: materialIndex(material, tint), mode: 4 };
    });
    if (!primitives.length) return null;
    const i = json.meshes.push({ name: object.name || object.geometry.type, primitives }) - 1;
    meshes.set(key, i);
    return i;
  }
  for (const { object, matrix } of meshDebugParts(root)) {
    const count = object.isInstancedMesh ? object.count : 1;
    for (let i = 0; i < count; i++) {
      const transform = matrix.clone();
      let tint;
      if (object.isInstancedMesh) {
        const instance = new THREE.Matrix4();
        object.getMatrixAt(i, instance);
        transform.multiply(instance);
        if (object.instanceColor) {
          tint = new THREE.Color();
          object.getColorAt(i, tint);
        }
      }
      const mesh = meshIndex(object, tint);
      if (mesh === null) continue;
      const node = { name: object.name || name, mesh, matrix: transform.toArray() };
      json.scenes[0].nodes.push(json.nodes.push(node) - 1);
    }
  }
  if (!json.nodes.length) throw new Error('В выбранном объекте нет треугольников.');
  json.buffers.push({ byteLength });
  return packMeshGlb(json, chunks, byteLength);
}
