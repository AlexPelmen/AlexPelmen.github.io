'use strict';

// First-workshop experiment. One tiny seamless map and one instanced
// scattering approximation; no shadow maps, raymarching or post passes.
let workshopPlaster, workshopPaintedMetal, workshopBeamResources;

function makePlasterTexture() {
  const size = 256, data = new Uint8Array(size * size * 4);
  function hash(x, y, seed = 0) {
    let n = Math.imul(x + seed * 31, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y, cells, seed) {
    const u = x * cells / size, v = y * cells / size;
    const i = Math.floor(u), j = Math.floor(v);
    let a = u - i, b = v - j;
    a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const h = (dx, dy) => hash((i + dx) % cells, (j + dy) % cells, seed);
    return (h(0,0) * (1-a) + h(1,0) * a) * (1-b) + (h(0,1) * (1-a) + h(1,1) * a) * b;
  }
  // Nearly level plaster: tiny surface grain everywhere, a few irregular
  // patches where a trowel left a rougher finish. No repeating scratches.
  const patches = [
    { x: 43, y: 58, rx: 17, ry: 10 },
    { x: 196, y: 29, rx: 11, ry: 8 },
    { x: 114, y: 173, rx: 20, ry: 12 },
    { x: 237, y: 224, rx: 14, ry: 9 },
  ];
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let patch = 0;
    const irregular = (noise(x,y,28,5) - .5) * .55;
    for (const p of patches) {
      const dx = Math.min(Math.abs(x-p.x), size-Math.abs(x-p.x)) / p.rx;
      const dy = Math.min(Math.abs(y-p.y), size-Math.abs(y-p.y)) / p.ry;
      const d = dx*dx + dy*dy + irregular;
      patch = Math.max(patch, smooth((1.1 - d) / .77));
    }
    const grain = (hash(x,y,4) - .5) * 3 + (noise(x,y,100,2) - .5) * 4;
    const rough = (noise(x,y,54,3) - .5) * 43 + (hash(x,y,6) - .5) * 12 - 4;
    const value = Math.max(0, Math.min(255, Math.round(128 + grain + patch * rough)));
    const i = (y * size + x) * 4;
    data[i] = data[i+1] = data[i+2] = value; data[i+3] = 255;
  }
  return makeWorkshopDataTexture(data, size);
}

function makeWorkshopDataTexture(data, size) {
  const map = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function workshopPlasterMaterial() {
  if (workshopPlaster) return workshopPlaster;
  const map = makePlasterTexture();
  // Preserve the original wall colour/material; the texture only perturbs normals.
  const material = getFactoryResources().solid.clone();
  material.bumpMap = map;
  material.bumpScale = .085;
  material.specular.multiplyScalar(.45);
  material.shininess = 12;
  material.onBeforeCompile = shader => tileWorkshopBoxUvs(shader, .38);
  retainGpuResources(map, material);
  workshopPlaster = material;
  return material;
}

function tileWorkshopBoxUvs(shader, scale, oriented = false) {
  // Tile by world metres, not stretched box UVs. Steel can be rotated or bent.
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    vec4 plasterPosition = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      plasterPosition = instanceMatrix * plasterPosition;
    #endif
    plasterPosition = modelMatrix * plasterPosition;
    ${oriented ? `vec3 worldNormal = normal;
    #ifdef USE_INSTANCING
      mat3 instanceBasis = mat3(instanceMatrix);
      worldNormal /= vec3(dot(instanceBasis[0],instanceBasis[0]),dot(instanceBasis[1],instanceBasis[1]),dot(instanceBasis[2],instanceBasis[2]));
      worldNormal = instanceBasis * worldNormal;
    #endif
    vec3 axis = abs(normalize(mat3(modelMatrix) * worldNormal));` : 'vec3 axis = abs(normal);'}
    vUv = (axis.x >= axis.y && axis.x >= axis.z ? plasterPosition.zy :
      (axis.z >= axis.y ? plasterPosition.xy : plasterPosition.xz)) * ${scale.toFixed(2)};
  `);
}

function makePaintedMetalTexture() {
  const size = 128, data = new Uint8Array(size * size * 4);
  // A quiet enamel finish. R = height, G = rare exposed paint wear,
  // B = slight unevenness of the paint. One GPU texture for both samples.
  function grain(x, y, seed = 0) {
    let n = Math.imul(x + seed * 31, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  const scuffs = [[19, 38, 4.5, 1.8], [94, 97, 3.2, 1.5], [72, 12, 2.4, 1.2]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let wear = 0;
    for (const [cx, cy, rx, ry] of scuffs) {
      const dx = Math.min(Math.abs(x-cx), size-Math.abs(x-cx)) / rx;
      const dy = Math.min(Math.abs(y-cy), size-Math.abs(y-cy)) / ry;
      wear = Math.max(wear, Math.max(0, 1 - dx*dx - dy*dy + (grain(x,y,3)-.5)*.24));
    }
    const i = (y * size + x) * 4;
    data[i] = 128 + (grain(x,y)-.5)*6 - wear*12;
    data[i+1] = Math.round(Math.min(1,wear) * 255);
    data[i+2] = 244 + grain(x,y,2)*10;
    data[i+3] = 255;
  }
  return makeWorkshopDataTexture(data, size);
}

function workshopPaintedMetalMaterial() {
  if (workshopPaintedMetal) return workshopPaintedMetal;
  const map = makePaintedMetalTexture();
  const material = getFactoryResources().solid.clone();
  material.map = material.bumpMap = map;
  material.bumpScale = .035;
  material.specular.setHex(0x1d2530);
  material.shininess = 36;
  material.onBeforeCompile = shader => {
    tileWorkshopBoxUvs(shader, .70, true);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 enamel = texture2D(map, vUv);
      // Keep the domain's painted tint; subdued steel shows only in tiny worn spots.
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.90 + 0.10 * enamel.b),
        vec3(0.25, 0.28, 0.31), enamel.g * 0.30);
    `);
  };
  retainGpuResources(map, material);
  workshopPaintedMetal = material;
  return material;
}

function workshopBeamMaterial() {
  if (workshopBeamResources) return workshopBeamResources;
  const geometry = new THREE.CylinderGeometry(.035, 1, 1, 18, 1, true);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      varying vec3 vBeamNormal, vBeamView, vBeamTint;
      varying float vBeamHeight;
      void main() {
        vec4 p = vec4(position,1.0);
        vec3 n = normal;
        vBeamTint = vec3(1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          mat3 m = mat3(instanceMatrix);
          n /= vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
          n = m * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vBeamTint = instanceColor;
        #endif
        vec4 view = modelViewMatrix * p;
        vBeamView = -view.xyz;
        vBeamNormal = normalize(normalMatrix * n);
        vBeamHeight = uv.y;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec3 vBeamNormal, vBeamView, vBeamTint;
      varying float vBeamHeight;
      void main() {
        // Fade the silhouette and both ends of each open cone.
        float edge = pow(abs(dot(normalize(vBeamNormal),normalize(vBeamView))),1.7);
        float height = smoothstep(0.0,0.28,vBeamHeight)*(1.0-smoothstep(0.94,1.0,vBeamHeight));
        float distanceFade = 1.0-smoothstep(24.0,62.0,length(vBeamView));
        gl_FragColor = vec4(vBeamTint,0.085*edge*height*distanceFade);
      }
    `,
  });
  retainGpuResources(geometry, material);
  workshopBeamResources = { geometry, material };
  return workshopBeamResources;
}

function addWorkshopLightBeams(kit) {
  const lights = kit.root.children.filter(o => o.isSpotLight);
  const { geometry, material } = workshopBeamMaterial();
  const beams = new THREE.InstancedMesh(geometry, material, lights.length);
  beams.name = 'Workshop light scattering';
  beams.frustumCulled = false;
  const axis = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const pose = new THREE.Object3D();
  for (let i = 0; i < lights.length; i++) {
    const light = lights[i];
    direction.subVectors(light.position, light.target.position);
    const length = Math.max(.5, direction.length() - .16);
    direction.normalize();
    const radius = length * Math.tan(Math.min(.60, light.angle * .56));
    pose.position.copy(light.position).addScaledVector(direction, -length * .5);
    pose.quaternion.setFromUnitVectors(axis, direction);
    pose.scale.set(radius, length, radius);
    pose.updateMatrix();
    beams.setMatrixAt(i, pose.matrix);
    beams.setColorAt(i, light.color);
  }
  beams.instanceMatrix.needsUpdate = true;
  beams.instanceColor.needsUpdate = true;
  kit.root.add(beams);
  return beams;
}
