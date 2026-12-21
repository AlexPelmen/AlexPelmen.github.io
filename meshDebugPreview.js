'use strict';

function createMeshDebugPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101a24);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x707080, 0.85));
  const light = new THREE.DirectionalLight(0xffffff, 0.85);
  light.position.set(3, 5, 4);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 10000);
  const model = new THREE.Group();
  scene.add(model);
  const center = new THREE.Vector3();
  let radius = 1, yaw = 0.65, pitch = 0.35, zoom = 1, dragging = false;

  function render() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    const distance = radius * 2.9 * zoom / Math.min(1, camera.aspect);
    camera.near = Math.max(radius * 0.002, 0.00001);
    camera.far = Math.max(distance + radius * 5, 1);
    camera.updateProjectionMatrix();
    camera.position.copy(center).add(new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)
    ).multiplyScalar(distance));
    camera.lookAt(center);
    renderer.render(scene, camera);
  }
  function clear(refresh = true) {
    for (const child of [...model.children]) {
      model.remove(child);
      if (child.isInstancedMesh) child.dispose();
    }
    if (refresh) render();
  }
  function show(root) {
    clear(false);
    const bounds = new THREE.Box3();
    for (const { object, matrix } of meshDebugParts(root)) {
      const { geometry, material } = object;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      let copy;
      if (object.isInstancedMesh) {
        copy = new THREE.InstancedMesh(geometry, material, object.count);
        copy.instanceMatrix = object.instanceMatrix.clone();
        if (object.instanceColor) copy.instanceColor = object.instanceColor.clone();
        const instance = new THREE.Matrix4();
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, instance);
          instance.premultiply(matrix);
          bounds.union(geometry.boundingBox.clone().applyMatrix4(instance));
        }
      } else {
        copy = new THREE.Mesh(geometry, material);
        bounds.union(geometry.boundingBox.clone().applyMatrix4(matrix));
      }
      copy.matrix.copy(matrix);
      copy.matrixAutoUpdate = false;
      copy.frustumCulled = false;
      model.add(copy);
    }
    bounds.getCenter(center);
    radius = Math.max(bounds.getSize(new THREE.Vector3()).length() / 2, 0.001);
    yaw = 0.65; pitch = 0.35; zoom = 1;
    render();
  }
  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    yaw -= e.movementX * 0.009;
    pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.009, -1.5, 1.5);
    render();
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), 0.4, 5);
    render();
  }, { passive: false });
  new ResizeObserver(render).observe(canvas);
  return { show, clear };
}
