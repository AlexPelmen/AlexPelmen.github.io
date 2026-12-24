'use strict';

// One instanced quad per glowing strip. No extra light, render target,
// blur pass, texture or per-frame CPU updates.
let workshopNeonResources;
function workshopNeonMaterial() {
  if (workshopNeonResources) return workshopNeonResources;
  const geometry = new THREE.PlaneGeometry(1,1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      varying vec2 vHalo;
      varying float vHalfLength, vViewDepth;
      varying vec3 vTint;
      void main() {
        vec3 center = (modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
        vec3 along = (modelViewMatrix * instanceMatrix * vec4(0.,1.,0.,0.)).xyz;
        float len = length(along);
        along /= max(len,0.0001);
        float radius = length((modelViewMatrix * instanceMatrix * vec4(1.,0.,0.,0.)).xyz);
        vec3 toward = -center / max(length(center),0.0001);
        vec3 across = cross(along,toward);
        if(dot(across,across)<0.00001) {
          across = cross(along,abs(along.y)<0.9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.));
        }
        across = normalize(across);
        float halfLen = len*0.5;
        vec3 p = center + along * position.y * (len+2.*radius)
          + across * position.x * 2.*radius + toward * min(radius*.32,.10);
        vHalo = vec2(position.x*2.,position.y*(len/radius+2.));
        vHalfLength = halfLen/radius;
        vViewDepth = -p.z;
        vTint = instanceColor;
        gl_Position = projectionMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vHalo;
      varying float vHalfLength, vViewDepth;
      varying vec3 vTint;
      void main() {
        float d = length(vec2(vHalo.x,max(abs(vHalo.y)-vHalfLength,0.)));
        float inner = 1.-smoothstep(0.,.48,d);
        float outer = 1.-smoothstep(0.,1.,d);
        float fade = 1.-smoothstep(40.,73.,vViewDepth);
        gl_FragColor = vec4(vTint,(0.30*inner+0.24*outer)*fade);
      }
    `,
  });
  retainGpuResources(geometry,material);
  workshopNeonResources = { geometry,material };
  return workshopNeonResources;
}

function addWorkshopNeonHalos(kit, minLength=.025) {
  const { shapes,lit } = getFactoryResources();
  const segments = [], matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const axes = [new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  const center = new THREE.Vector3(), pose = new THREE.Object3D();
  const up = new THREE.Vector3(0,1,0);
  function strip(point,axis,length,radius) {
    pose.position.copy(point);
    pose.quaternion.setFromUnitVectors(up,axis);
    pose.scale.set(radius,Math.max(.025,length),radius);
    pose.updateMatrix();
    segments.push({matrix:pose.matrix.clone(),color:tint.clone()});
  }
  for (const mesh of kit.root.children) {
    if (!mesh.isInstancedMesh || mesh.material !== lit ||
        (mesh.geometry !== shapes.box && mesh.geometry !== shapes.tube)) continue;
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix);
      mesh.getColorAt(i,tint);
      center.setFromMatrixPosition(matrix);
      const sizes = axes.map((axis,j) => {
        axis.setFromMatrixColumn(matrix,j);
        const length = axis.length();
        axis.divideScalar(Math.max(length,.0001));
        return length;
      });
      const order = [0,1,2].sort((a,b) => sizes[b]-sizes[a]);
      const [a,b,c] = order;
      if (sizes[a] < minLength) continue;
      if (sizes[b] <= .46) {
        const radius = Math.max(.21,Math.min(.48,.18+sizes[b]*1.1));
        strip(center,axes[a],sizes[a],radius);
      } else if (mesh.geometry === shapes.box && sizes[c] <= .12) {
        // Flat luminous bands underneath machine covers: only the perimeter,
        // never a big translucent polygon covering the whole surface.
        for (const side of [-1,1]) {
          strip(center.clone().addScaledVector(axes[b],side*sizes[b]*.5),axes[a],sizes[a],.25);
          strip(center.clone().addScaledVector(axes[a],side*sizes[a]*.5),axes[b],sizes[b],.25);
        }
      }
    }
  }
  if (!segments.length) return null;
  const { geometry,material } = workshopNeonMaterial();
  const halos = new THREE.InstancedMesh(geometry,material,segments.length);
  halos.name = 'Workshop neon halos';
  // Vertex expansion is done in view space, beyond the nominal quad bounds.
  halos.frustumCulled = false;
  segments.forEach((s,i) => {
    halos.setMatrixAt(i,s.matrix);
    halos.setColorAt(i,s.color);
  });
  halos.instanceMatrix.needsUpdate = halos.instanceColor.needsUpdate = true;
  kit.root.add(halos);
  return halos;
}
