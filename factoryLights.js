// Потолочное освещение Токарного цеха: сетка SpotLight-источников под
// потолком с видимыми лампами. Между конусами ламп пол
// остаётся тёмным: общий HemisphereLight сцены приглушается на время
// загрузки этажа и восстанавливается при выгрузке.
const WORKSHOP_AMBIENT_REDUCE = .3;

function addCeilingLights(kit, scene) {
  const lights = [];
  // Сетка 3×4 вдали от офиса (z ≈ 30+), y ≈ 7 — под потолком цеха.
  // Широкий конус (.85) захватывает большую площадь, лучи перекрываются.
  const lamps = [];
  for (const x of [-16, 0, 16]) {
    for (const z of [-20, -7, 7, 20]) lamps.push([x, z]);
  }
  const bulbs = [];
  for (const [x, z] of lamps) {
    const light = new THREE.SpotLight(0xd8fff2, 3.4, 30, .9, .5, 1);
    light.position.set(x, 7.05, z);
    light.target.position.set(x, 0, z);
    light.castShadow = true;
    light.shadow.mapSize.set(256, 256);
    light.shadow.camera.near = 1;
    light.shadow.camera.far = 26;
    light.shadow.bias = -.0005;
    kit.root.add(light);
    kit.root.add(light.target);
    // Видимая лампа: стебель под потолком + светящаяся колба.
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .5, 6),
      new THREE.MeshBasicMaterial({ color: 0x2a3440 }));
    stem.position.set(x, 7.3, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x0d1420, emissive: 0xd8fff2, emissiveIntensity: 2.2 }));
    bulb.position.set(x, 7.0, z);
    kit.root.add(stem);
    kit.root.add(bulb);
    bulbs.push(stem, bulb);
    lights.push(light);
  }
  // Приглушаем полусферический свет сцены, чтобы зоны вне конусов ламп темнели.
  const hemis = scene && scene.children.find(o => o.isHemisphereLight);
  const prevHemi = hemis ? hemis.intensity : null;
  if (hemis) hemis.intensity *= WORKSHOP_AMBIENT_REDUCE;
  kit.workshopLights = {
    restore() {
      if (hemis && prevHemi !== null) hemis.intensity = prevHemi;
      for (const light of lights) {
        kit.root.remove(light);
        kit.root.remove(light.target);
        light.dispose();
      }
      for (const mesh of bulbs) {
        kit.root.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}