'use strict';

// Bounded static profiles share a single-pass chamfer.
// Mounted ends stay straight; only some pieces have a notch or small bend.
const workshopSteelProfiles = new Map();

function workshopSteelGeometry(profile = 'straight', detail = 'standard') {
  const key = profile + ':' + detail;
  if (workshopSteelProfiles.has(key)) return workshopSteelProfiles.get(key);
  if (detail === 'panel') return workshopBatteryPanelGeometry(key);
  const equipment = detail === 'equipment', c = equipment ? .47 : .445;
  const corners = [[-.5,-c],[-.5,c],[-c,.5],[c,.5],[.5,c],[.5,-c],[c,-.5],[-c,-.5]];
  const rings = profile === 'bent'
    ? [[-.5,0,0],[-.14,-.10,.10],[.17,-.24,.28],[.5,0,0]]
    : profile === 'notched'
      ? [[-.5,0,0],[.09,0,0],[.12,0,0,1],[.15,0,0],[.5,0,0]]
      : [[-.5,0,0],[.5,0,0]];
  if (equipment) {
    rings.splice(1,0,[-.47,0,0]);
    rings.splice(rings.length-1,0,[.47,0,0]);
  }
  const heights = rings.map(ring => ring[0]);
  const vertices = [], indices = [];
  for (const [y, dx, dz, notch] of rings) {
    for (let i = 0; i < corners.length; i++) {
      let [x,z] = corners[i];
      // A small V-shaped chip spans just three percent of the length
      // on either side of one ring. Other corners stay in alignment.
      if (notch && (i === 0 || i === 7)) {
        x += equipment ? .055 : .23;
        z += equipment ? .075 : .18;
      }
      if (equipment && Math.abs(y) === .5) { x *= .94; z *= .94; }
      vertices.push(x + dx, y, z + dz);
    }
  }
  for (let r = 0; r < heights.length - 1; r++) {
    for (let i = 0; i < 8; i++) {
      const a = r*8+i, b = r*8+(i+1)%8, c = b+8, d = a+8;
      indices.push(a,b,c,a,c,d);
    }
  }
  for (const end of [0, heights.length - 1]) {
    const center = vertices.length / 3;
    vertices.push(0, heights[end], 0);
    for (let i = 0; i < 8; i++) {
      const a = end*8+i, b = end*8+(i+1)%8;
      if (end === 0) indices.push(center,b,a);
      else indices.push(center,a,b);
    }
  }
  return finishWorkshopSteelGeometry(vertices, indices, key, profile);
}

// The radiator screen is a thin sheet facing X, not a long steel rod.
// Clip the four silhouette corners (about 18cm) and bevel the exposed
// perimeter by 2cm. One octagon front, two edge rings and one back.
function workshopBatteryPanelGeometry(key) {
  const vertices = [], indices = [];
  const cutY = .18/5.9, cutZ = .18/2.2;
  for (const [x, inset] of [[-.5,1],[-.33,0],[.33,0],[.5,1]]) {
    const y = .5-inset*.02/5.9, z = .5-inset*.02/2.2;
    const points = [[-y,-z+cutZ],[-y+cutY,-z],[y-cutY,-z],[y,-z+cutZ],
      [y,z-cutZ],[y-cutY,z],[-y+cutY,z],[-y,z-cutZ]];
    for (const [py,pz] of points) vertices.push(x,py,pz);
  }
  for (let r=0;r<3;r++) {
    for (let i=0;i<8;i++) {
      const a=r*8+i,b=r*8+(i+1)%8,c=b+8,d=a+8;
      indices.push(a,b,c,a,c,d);
    }
  }
  // The convex octagonal faces need only six triangles each.
  for (let i=1;i<7;i++) {
    indices.push(0,i+1,i,24,24+i,25+i);
  }
  return finishWorkshopSteelGeometry(vertices, indices, key, 'straight');
}

function finishWorkshopSteelGeometry(vertices, indices, key, profile) {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  indexed.setIndex(indices);
  const geometry = indexed.toNonIndexed();
  geometry.computeVertexNormals();
  // Material uses world-space UV projection; keep the expected UV attribute.
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  geometry.computeBoundingSphere();
  geometry.name = 'Workshop steel: ' + profile;
  retainGpuResources(geometry);
  workshopSteelProfiles.set(key, geometry);
  return geometry;
}

// Orient the normalized profile's Y axis along the longest box dimension.
// Face its damaged side toward the room rather than into the wall.
function workshopSteelPart(kit, material, color, x,y,z,w,h,d, profile = 'straight', side = 1, detail = 'standard') {
  if (!material) {
    kit.box(color,x,y,z,w,h,d,material);
    return;
  }
  const shape = workshopSteelGeometry(profile, detail);
  if (w >= h && w >= d) {
    kit.customPart(shape,color,x,y,z,h,w,d,material,0,0,Math.PI/2);
  } else if (d >= h) {
    kit.customPart(shape,color,x,y,z,w,d,h,material,Math.PI/2,side === 1 ? 0 : Math.PI,0);
  } else {
    kit.customPart(shape,color,x,y,z,w,h,d,material,0,side === 1 ? 0 : Math.PI,0);
  }
}
