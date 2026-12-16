'use strict';

// Текстуры арены создаются один раз.
function paintedSurface(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  return new THREE.CanvasTexture(canvas);
}

// Бесшовный участок пола. Перепады высоты видны по фаскам, теням и бликам.
function makeFloorMaterial(divisions) {
  const count = 8, tile = 128;
  let seed = 193;
  const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tiles = Array.from({ length: count * count }, () => ({
    level: Math.floor(noise() * 4),
    tone: 0.78 + noise() * 0.52,
    tiltX: Math.round(noise() * 6 - 3),
    tiltY: Math.round(noise() * 6 - 3),
  }));
  function at(x, y) {
    return tiles[((y + count) % count) * count + (x + count) % count];
  }

  function paint(normal) {
    const texture = paintedSurface(normal ? 512 : 1024, (ctx, size) => {
      const scale = size / (tile * count);
      ctx.scale(scale, scale);
      const edges = [[0,-1], [1,0], [0,1], [-1,0]];
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          const t = at(x, y);
          const light = (0.72 + t.level * 0.21) * t.tone;
          ctx.save();
          ctx.translate(x * tile, y * tile);
          ctx.fillStyle = normal ? `rgb(${128 + t.tiltX},${128 + t.tiltY},255)`
            : `rgb(${11 * light},${17 * light},${32 * light})`;
          ctx.fillRect(0, 0, tile, tile);
          if (!normal) {
            for (let i = 0; i < 380; i++) {
              ctx.fillStyle = i % 2 ? '#07091c4d' : '#93a4c80b';
              ctx.fillRect(noise() * 120 + 4, noise() * 120 + 4, 1 + noise() * 3, 1);
            }
          }
          for (const [dx, dy] of edges) {
            const step = t.level - at(x + dx, y + dy).level;
            const bevel = 2 + Math.max(0, step);
            if (normal) {
              const slope = 27 + Math.max(0, step) * 11;
              ctx.fillStyle = `rgb(${128 + dx * slope},${128 - dy * slope},246)`;
              ctx.fillRect(0, 0, tile, bevel);
            } else {
              if (step < 0) {
                const shade = ctx.createLinearGradient(0, 0, 0, 5 - step * 4);
                shade.addColorStop(0, '#00020ad9');
                shade.addColorStop(1, '#00020a00');
                ctx.fillStyle = shade;
                ctx.fillRect(0, 0, tile, 5 - step * 4);
              }
              ctx.fillStyle = step < 0 ? '#030510' : dx + dy < 0 ? '#273b57' : '#0a1021';
              ctx.fillRect(0, 0, tile, bevel);
              ctx.fillStyle = '#01040b';
              ctx.fillRect(0, 0, tile, 1);
            }
            ctx.translate(tile, 0);
            ctx.rotate(Math.PI / 2);
          }
          ctx.restore();
        }
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(divisions / count);
    return texture;
  }

  return new THREE.MeshPhongMaterial({
    color: 0xb6b8bf, specular: 0x21182c, shininess: 16,
    map: paint(false), normalMap: paint(true), normalMapType: THREE.ObjectSpaceNormalMap,
  });
}

function paintWall(ctx, size) {
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, '#00eaff');
  gradient.addColorStop(0.01, '#0f455d');
  gradient.addColorStop(0.09, '#0a1828');
  gradient.addColorStop(0.62, '#070a16');
  gradient.addColorStop(0.98, '#0d233a');
  gradient.addColorStop(1, '#08718b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#060b16';
  ctx.fillRect(0, 8, 2, size - 13);
  ctx.fillStyle = '#1c5162';
  ctx.fillRect(0, 18, 2, 16);
  ctx.fillRect(0, size - 34, 2, 16);
}

function paintCrate(ctx, size) {
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#351734');
  gradient.addColorStop(0.52, '#101327');
  gradient.addColorStop(1, '#0a0a18');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#4c2550';
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, 222, 222);
  ctx.strokeStyle = '#08091a';
  ctx.lineWidth = 5;
  ctx.strokeRect(21, 21, 214, 214);
  ctx.fillStyle = '#993665';
  ctx.save();
  ctx.transform(1, 0, -0.5, 1, 0, 0);
  for (let i = 0; i < 5; i++) ctx.fillRect(56 + i * 10, 32, 6, 12);
  ctx.restore();
  ctx.strokeStyle = '#952254';
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, size, size);
}

// Слева — мягкая тень робота или обломка, справа — квадратная тень ящика.
function paintShadows(ctx) {
  ctx.scale(1, 2);
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  grad.addColorStop(0, '#000');
  grad.addColorStop(0.42, '#000000ed');
  grad.addColorStop(0.75, '#00000065');
  grad.addColorStop(1, '#00000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = ctx.shadowColor = '#000';
  ctx.shadowBlur = 12;
  ctx.fillRect(149, 21, 86, 86);
}

let groundShadows;

function buildGroundShadows() {
  // 34 тройки и босс, до шести обломков на каждого. Один вызов даже в WebGL 1.
  const capacity = 64 + 103 * 6;
  const geometry = new THREE.BufferGeometry();
  const indices = [];
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(capacity * 12), 3)
    .setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(capacity * 8), 2)
    .setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicMaterial({
    map: paintedSurface(256, paintShadows), transparent: true, depthWrite: false, fog: false,
  });
  groundShadows = new THREE.Mesh(geometry, mat);
  groundShadows.frustumCulled = false;
  groundShadows.renderOrder = 1;
  scene.add(groundShadows);
  updateGroundShadows();
}

function updateGroundShadows() {
  const geo = groundShadows.geometry;
  const { position, uv } = geo.attributes;
  let i = 0;
  function add(x, y, z, rx, rz, square = false) {
    if (i >= position.count || rx <= 0 || rz <= 0) return;
    let left = x - rx, right = x + rx, top = z - rz, bottom = z + rz;
    // На крышке ящика тень заканчивается ровно у края.
    if (y > 0) {
      for (const c of crateAABBs) {
        if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
        left = Math.max(left, c.minX);
        right = Math.min(right, c.maxX);
        top = Math.max(top, c.minZ);
        bottom = Math.min(bottom, c.maxZ);
        break;
      }
    }
    const u = square ? 0.75 : 0.25;
    const u0 = u + (left - x) / (4 * rx), u1 = u + (right - x) / (4 * rx);
    const v0 = 0.5 + (top - z) / (2 * rz), v1 = 0.5 + (bottom - z) / (2 * rz);
    y += 0.009;
    position.setXYZ(i, left, y, top);
    position.setXYZ(i + 1, right, y, top);
    position.setXYZ(i + 2, right, y, bottom);
    position.setXYZ(i + 3, left, y, bottom);
    uv.setXY(i, u0, v0);
    uv.setXY(i + 1, u1, v0);
    uv.setXY(i + 2, u1, v1);
    uv.setXY(i + 3, u0, v1);
    i += 4;
  }

  for (const c of crateAABBs) {
    if (c.wall) continue;
    add((c.minX + c.maxX) / 2, 0, (c.minZ + c.maxZ) / 2,
      (c.maxX - c.minX) * .8, (c.maxZ - c.minZ) * .8, true);
  }
  for (const e of enemies) {
    const p = e.mesh.position;
    const floor = p.y > 0 ? remainsFloor(p.x, p.z) : 0;
    const height = e.downT > 0 ? 0 : Math.max(0, p.y - floor);
    const r = e.radius * e.mesh.scale.x / e.baseScale / (1 + height);
    const offset = e.downT > 0 ? Math.sin(e.mesh.rotation.x) * r * 1.45 : 0;
    add(p.x + Math.sin(e.faceYaw) * offset, floor, p.z + Math.cos(e.faceYaw) * offset,
      r * 1.55, floor > 0 ? r * 1.35 : r * 1.2 + offset);
  }
  for (const corpse of enemyRemains) {
    if (corpse.fragments) {
      for (const { mesh, shadow } of corpse.fragments) {
        const p = tmpV1.copy(mesh.position).applyMatrix4(corpse.group.matrixWorld);
        const scale = 1 / (1 + Math.max(0, p.y - shadow.y));
        add(p.x, remainsFloor(p.x, p.z), p.z, shadow.width * scale, shadow.depth * scale);
      }
    } else {
      for (const { x, z, floor, width, depth } of corpse.shadows) add(x, floor, z, width, depth);
    }
  }
  geo.setDrawRange(0, i / 4 * 6);
  position.updateRange.count = i * 3;
  uv.updateRange.count = i * 2;
  position.needsUpdate = uv.needsUpdate = true;
}
