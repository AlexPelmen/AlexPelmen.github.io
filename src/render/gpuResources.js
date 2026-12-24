'use strict';

// Explicit ownership for bounded, application-lifetime GPU resources.
// A room or preview may release its own instance buffers, but never shared
// geometry, material or textures used again by another room/weapon.
const sharedGpuResources = new WeakSet();
function retainGpuResources(...resources) {
  for (const resource of resources) if (resource) sharedGpuResources.add(resource);
}

function disposeOwnedGpuResource(resource) {
  if (resource && !sharedGpuResources.has(resource)) resource.dispose();
}

// Count shader-relevant light types rather than intensity: the latter is
// uniform-only. All prewarm caches use the same signature.
function lightingProgramKey(color) {
  const lights = [];
  scene.traverseVisible(object => {
    if (object.isLight && object.layers.test(camera.layers)) {
      lights.push(object.type + ':' + Number(object.castShadow));
    }
  });
  return JSON.stringify([color, lights.sort(), !!scene.fog, !!scene.fog?.isFogExp2,
    renderer.shadowMap?.enabled, renderer.shadowMap?.type, renderer.toneMapping,
    renderer.outputEncoding, renderer.physicallyCorrectLights]);
}
