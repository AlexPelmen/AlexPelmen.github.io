'use strict';

// Preserve the baked facet colors and neon details while adding cheap per-vertex
// Lambert lighting. The floor keeps the model readable; the cap protects it
// from a nearby muzzle flash or several overlapping spotlights.
function makeLitHeroMesh(geometry, options = {}) {
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, ...options });
  material.userData.exportUnlit = true; // GLB preserves the original baked appearance.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
      'vec3 outgoingLight = diffuseColor.rgb * 0.6 + min(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, diffuseColor.rgb * 1.4) + totalEmissiveRadiance;'
    );
  };
  return new THREE.Mesh(geometry, material);
}
