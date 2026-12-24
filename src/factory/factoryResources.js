'use strict';

let sharedFactoryResources;
function getFactoryResources() {
  if (sharedFactoryResources) return sharedFactoryResources;
  const shapes = {
    box: new THREE.BoxGeometry(),
    tube: new THREE.CylinderGeometry(.5, .5, 1, 16),
    ball: new THREE.SphereGeometry(.5, 12, 8),
    taper: new THREE.CylinderGeometry(.28, .5, 1, 16),
    ring: new THREE.TorusGeometry(.38, .12, 8, 24),
  };
  const solid = new THREE.MeshPhongMaterial({ color: 0x585973, specular: 0x161729, flatShading: true });
  const smooth = solid.clone();
  smooth.flatShading = false;
  const lit = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

  function softMaterial(base) {
    const m = base.clone();
    m.emissive.setHex(0x404040);
    m.specular.setHex(0x1e1e25);
    m.shininess = 20;
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader
        .replace('vec3 totalEmissiveRadiance = emissive;',
          'vec3 totalEmissiveRadiance = emissive * vColor;')
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;',
          'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * .55 + vColor * (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * 1.6 + totalEmissiveRadiance;');
    };
    return m;
  }
  const softSolid = softMaterial(solid), softSmooth = softMaterial(smooth);
  let plushSmooth;
  function getPlushMaterial() {
    if (!plushSmooth) {
      plushSmooth = softMaterial(smooth);
      const bump = typeof makePlushTexture === 'function' ? makePlushTexture() : null;
      if (bump) { plushSmooth.bumpMap = bump; plushSmooth.bumpScale = .1; }
      retainGpuResources(plushSmooth, bump);
    }
    return plushSmooth;
  }
  retainGpuResources(...Object.values(shapes), solid, smooth, lit, proxyMat, softSolid, softSmooth);
  sharedFactoryResources = { shapes, solid, smooth, lit, proxyMat, softSolid, softSmooth, getPlushMaterial };
  return sharedFactoryResources;
}
