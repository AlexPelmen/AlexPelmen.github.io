'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../three-r128.min.js');

const ctx = vm.createContext({ THREE, TextEncoder });
for (const name of ['meshGlbTextures', 'meshGlb', 'glove', 'handModel']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8'), ctx);
}
const encode = vm.runInContext('exportMeshGlb', ctx);

function decode(mesh) {
  const buffer = Buffer.from(encode(mesh));
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  const jsonLength = buffer.readUInt32LE(12);
  assert.equal(buffer.toString('ascii', 16, 20), 'JSON');
  const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength));
  const binStart = 20 + jsonLength;
  assert.equal(buffer.readUInt32LE(binStart), json.buffers[0].byteLength);
  assert.equal(buffer.readUInt32LE(binStart + 4), 0x004e4942);
  for (const view of json.bufferViews) {
    assert.equal(view.byteOffset % 4, 0);
    assert.ok(view.byteOffset + view.byteLength <= json.buffers[0].byteLength);
  }
  return json;
}

test('GLB preserves the hero hand vertex colors and exports hidden meshes', () => {
  const hand = vm.runInContext('makeLeftHand(false)', ctx);
  hand.visible = false;
  const json = decode(hand);
  const primitive = json.meshes[0].primitives[0];
  assert.equal(json.accessors[primitive.attributes.POSITION].count, hand.geometry.attributes.position.count);
  assert.equal(json.accessors[primitive.attributes.COLOR_0].count, hand.geometry.attributes.color.count);
  assert.ok(json.extensionsUsed.includes('KHR_materials_unlit'));
});

test('GLB exports an indexed group with instance transforms and colors', () => {
  const root = new THREE.Group();
  root.position.set(20, 0, 0);
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshPhongMaterial(), 2);
  batch.position.set(2, 0, 0);
  batch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3, 0, 0));
  batch.setMatrixAt(1, new THREE.Matrix4().makeTranslation(-3, 0, 0));
  batch.setColorAt(0, new THREE.Color(0xff0000));
  batch.setColorAt(1, new THREE.Color(0x0000ff));
  root.add(batch);
  const json = decode(root);
  assert.deepEqual(json.nodes.map(node => node.matrix[12]), [5, -1]);
  assert.deepEqual(json.materials.map(m => m.pbrMetallicRoughness.baseColorFactor), [[1, 0, 0, 1], [0, 0, 1, 1]]);
  const primitive = json.meshes[0].primitives[0];
  assert.equal(json.accessors[primitive.indices].count, batch.geometry.index.count);
  assert.equal(json.accessors[primitive.attributes.NORMAL].type, 'VEC3');
  assert.equal(json.accessors[primitive.attributes.TEXCOORD_0].type, 'VEC2');
});
