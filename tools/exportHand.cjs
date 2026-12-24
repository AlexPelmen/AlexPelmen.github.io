'use strict';

// Экспорт рабочей руки главного героя (makeLeftHand(false)) в GLB.
// Без npm-зависимостей: геометрия берётся из игрвого кода через vm, GLB собирается вручную.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../vendor/three-r128.min.js');

const { readSource: read } = require('./sourceFiles.cjs');

// Игровые скрипты используют глобальный THREE и 'use strict', поэтому загружаем их в общем контексте.
const ctx = vm.createContext({ THREE });
const run = script => vm.runInContext(script, ctx);
run(read('glove.js'));
run(read('heroMaterials.js'));
run(read('handModel.js'));

const mesh = run('makeLeftHand(false)');
const geometry = mesh.geometry;
const positions = geometry.attributes.position.array; // Float32Array, VEC3
const colors = geometry.attributes.color.array;       // Float32Array, RGB (запечённое освещение)
const vertexCount = positions.length / 3;
if (vertexCount % 3 !== 0) throw new Error('число вершин не делится на 3 — сетка не из треугольников');

// COLOR_0 как VEC4 с альфой 1 — максимальная совместимость со зрителями.
const color4 = new Float32Array(vertexCount * 4);
for (let i = 0; i < vertexCount; i++) {
  color4[i * 4] = colors[i * 3];
  color4[i * 4 + 1] = colors[i * 3 + 1];
  color4[i * 4 + 2] = colors[i * 3 + 2];
  color4[i * 4 + 3] = 1;
}

// min/maxPOSITION обязательны по спецификации glTF.
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < positions.length; i += 3) {
  for (let k = 0; k < 3; k++) {
    const v = positions[i + k];
    if (v < min[k]) min[k] = v;
    if (v > max[k]) max[k] = v;
  }
}

const posBytes = Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength);
const colBytes = Buffer.from(color4.buffer, color4.byteOffset, color4.byteLength);
const binBuf = Buffer.concat([posBytes, colBytes]);

const gltf = {
  asset: { version: '2.0', generator: 'neon-arena/tools/exportHand.cjs' },
  scene: 0,
  scenes: [{ name: 'HeroHandScene', nodes: [0] }],
  nodes: [{ name: 'HeroHand', mesh: 0 }],
  meshes: [{
    name: 'HeroHand',
    primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, material: 0, mode: 4 }]
  }],
  materials: [{
    name: 'HeroHand',
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 }
  }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
    { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC4' }
  ],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: posBytes.length },
    { buffer: 0, byteOffset: posBytes.length, byteLength: colBytes.length }
  ],
  buffers: [{ byteLength: binBuf.length }]
};

// GLB: заголовок 12 байт, затем чанк JSON (выравнивание пробелами) и чанк BIN (выравнивание нулями).
// Длина чанка пишется БЕЗ 8-байтного заголовка — так делает Blender (см. его же экспорт GLB),
// и его загрузчик ищет следующий чанк по dataStart + lengthField.
function packGLB(jsonBuf, bin) {
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  const binPad = (4 - (bin.length % 4)) % 4;
  const jsonChunk = Buffer.alloc(8 + jsonBuf.length + jsonPad);
  jsonChunk.writeUInt32LE(jsonBuf.length + jsonPad, 0);
  jsonChunk.writeUInt32LE(0x4E4F534A, 4); // 'JSON'
  jsonBuf.copy(jsonChunk, 8);
  jsonChunk.fill(0x20, 8 + jsonBuf.length);
  const binChunk = Buffer.alloc(8 + bin.length + binPad);
  binChunk.writeUInt32LE(bin.length + binPad, 0);
  binChunk.writeUInt32LE(0x004E4942, 4); // 'BIN'
  bin.copy(binChunk, 8);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + jsonChunk.length + binChunk.length, 8);
  return Buffer.concat([header, jsonChunk, binChunk]);
}

const outFile = path.join(__dirname, '..', 'export', 'hero-hand.glb');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, packGLB(Buffer.from(JSON.stringify(gltf), 'utf8'), binBuf));

// Контроль round-trip: перечитываем файл, проверяем структуру и побайтовое совпадение данных.
function validate(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546C67) throw new Error('нет магии glTF');
  if (buf.readUInt32LE(4) !== 2) throw new Error('неверная версия glTF');
  if (buf.readUInt32LE(8) !== buf.length) throw new Error('длина файла не совпадает с заголовком');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4E4F534A) throw new Error('нет чанка JSON');
  const parsed = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  if (parsed.accessors[0].count !== vertexCount) throw new Error('число вершин не совпало');
  const binStart = 20 + jsonLen;
  if (buf.readUInt32LE(binStart + 4) !== 0x004E4942) throw new Error('нет чанка BIN');
  const binLen = buf.readUInt32LE(binStart);
  const binData = buf.subarray(binStart + 8, binStart + 8 + binBuf.length);
  if (Buffer.compare(binData, binBuf) !== 0) throw new Error('бинарные данные не совпали');
  for (let i = binStart + 8 + binBuf.length; i < binStart + 8 + binLen; i++) {
    if (buf[i] !== 0) throw new Error('выравнивание BIN-чанка не нулевое');
  }
  return parsed;
}
validate(outFile);

const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
console.log(`GLB записан: ${path.relative(path.join(__dirname, '..'), outFile)}`);
console.log(`  вершин: ${vertexCount}, треугольников: ${vertexCount / 3}`);
console.log(`  габариты: ${size.map(v => v.toFixed(1)).join(' x ')}`);
console.log(`  размер файла: ${(fs.statSync(outFile).size / 1024).toFixed(1)} КБ`);