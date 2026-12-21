'use strict';

// Фаски и освещение запечены в цвет вершин, как у оружия.
function makeLeftHand(withPhone) {
  const pos = [], colors = [];
  const ink = 0x171126;
  const metal = 0x493060, amber = 0xff790e, orange = 0xbf4113;

  function plate(tint, x, y, z, width, height, depth, cut, angle = 0, bevel = 3) {
    const color = new THREE.Color(tint);
    const c = Math.cos(angle), s = Math.sin(angle);
    const a = width / 2, b = height / 2;
    const ring = [[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut],
      [-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut]];
    function vertex(i, level, light) {
      const [u,v] = ring[i];
      const px = u * (1 - (level === 2 ? bevel / a : 0));
      const py = v * (1 - (level === 2 ? bevel / b : 0));
      pos.push(x + px*c - py*s, y + py*c + px*s, z - (level === 2 ? 0 : level ? bevel : depth));
      colors.push(color.r * light, color.g * light, color.b * light);
    }
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const light = [1.65, 1.4, .83, .61, .45, .55, .8, 1.18][i];
      for (let k = 0; k < 2; k++) {
        const f = light * (k ? 1 : .53);
        vertex(i,k,f); vertex(j,k,f); vertex(i,k+1,f);
        vertex(j,k,f); vertex(j,k+1,f); vertex(i,k+1,f);
      }
      if (i && j) {
        vertex(0,2,1.08); vertex(i,2,.95); vertex(j,2,.9);
      }
    }
  }

  addGlove(pos, colors, withPhone, plate);

  if (withPhone) {
    plate(0x160f22,0,0,-10, 230,392,49,32,0,6);
    plate(0x73468c,0,0,-6, 224,386,43,29,0,5);
    plate(ink,0,0,-3, 210,369,29,23,0,5);
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      plate(orange, sx*89,sy*170,-3, 61,54,47,14,0,5);
      plate(amber, sx*92,sy*175,1, 53,44,33,12,0,4);
      plate(amber, sx*111,sy*139,-4, 13,59,25,4,0,2);
    }
    plate(0x090b17,0,0,2, 202,353,17,17,0,4);
    plate(0x110e21,0,184,1, 50,7,5,3,0,1);
    plate(0x56faff,37,184,2, 6,5,4,2,0,1);
    plate(metal,0,-184,3, 68,11,8,4,0,2);
    plate(ink,0,-184,5, 46,5,4,2,0,1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
}

let gripHand;

function poseGripHand(e, pull, slam) {
  gripHand.visible = true;
  const [width, h, depth] = e.def.torso;
  gripHand.position.set(-width * .38, e.def.hipY + h * (1.14 - 1.5 * (1 - pull)), depth * 1.02);
  e.rig.bodyRoot.updateWorldMatrix(true, false);
  e.rig.bodyRoot.localToWorld(gripHand.position);
  gripHand.scale.setScalar(width * e.mesh.scale.x / 276);
  gripHand.rotation.set(-.25 + .35 * slam, e.faceYaw, -.24 + .08 * finisher.pulse, 'YXZ');
}
