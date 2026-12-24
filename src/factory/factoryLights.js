// Потолочное освещение Токарного цеха: сетка SpotLight-источников под
// потолком с видимыми лампами. Между конусами ламп пол
// остаётся тёмным: общий HemisphereLight сцены приглушается на время
// загрузки этажа и восстанавливается при выгрузке.
const WORKSHOP_AMBIENT_REDUCE = .3;
let ceilingLampResources;

function addCeilingLights(kit, scene, accent = null, roomColor = null) {
  const lights = [];
  const tint = roomColor == null ? 0xd8fff2 : new THREE.Color(roomColor).lerp(new THREE.Color(0xffffff),.36);
  // Сетка 3×4 вдали от офиса (z ≈ 30+), y ≈ 7 — под потолком цеха.
  // Широкий конус (.85) захватывает большую площадь, лучи перекрываются.
  const lamps = [];
  for (const x of [-16, 0, 16]) {
    for (const z of [-20, -7, 7, 20]) lamps.push([x, z]);
  }
  for (const [x, z] of lamps) {
    const light = new THREE.SpotLight(tint, roomColor == null ? 3.4 : 1.85, 30, .9, .5, 1);
    light.position.set(x, 7.05, z);
    light.target.position.set(x, 0, z);
    // Контактные тени роботов рисуются общей градиентной геометрией.
    light.castShadow = false;
    kit.root.add(light);
    kit.root.add(light.target);
    // Видимая лампа: стебель под потолком + светящаяся колба.
    lights.push(light);
  }
  addWorkshopLampFixtures(kit, accent ? [...lights, accent] : lights);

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
    },
  };
}
function addWorkshopLampFixtures(kit, lights) {
  if (!ceilingLampResources) {
    const stemGeo = new THREE.CylinderGeometry(.035,.035,.86,6);
    // Closed metal cross section, open mouth. One faceted conical shade.
    const profile = [[.12,.24],[.17,.24],[.21,.12],[.45,-.20],
      [.46,-.23],[.40,-.23],[.13,.19],[.12,.24]];
    const shadeGeo = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)),12);
    const bulbGeo = new THREE.CircleGeometry(.31,12);
    const stemMat = new THREE.MeshBasicMaterial({ color:0x424e5b });
    const shadeMat = new THREE.MeshPhongMaterial({
      color:0x657381, emissive:0x19212a, specular:0x303a46,
      shininess:24, flatShading:true, side:THREE.DoubleSide,
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color:0xffffff, toneMapped:false });
    retainGpuResources(stemGeo,shadeGeo,bulbGeo,stemMat,shadeMat,bulbMat);
    ceilingLampResources = {stemGeo,shadeGeo,bulbGeo,stemMat,shadeMat,bulbMat};
  }
  const {stemGeo,shadeGeo,bulbGeo,stemMat,shadeMat,bulbMat} = ceilingLampResources;
  const stems = new THREE.InstancedMesh(stemGeo,stemMat,lights.length);
  const shades = new THREE.InstancedMesh(shadeGeo,shadeMat,lights.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo,bulbMat,lights.length);
  stems.name = 'Workshop lamp stems';
  shades.name = 'Workshop conical shades';
  bulbs.name = 'Workshop lamp diffusers';
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  lights.forEach((light,i) => {
    const {x,y,z} = light.position;
    stems.setMatrixAt(i,matrix.makeTranslation(x,y+.67,z));
    shades.setMatrixAt(i,matrix.makeTranslation(x,y,z));
    bulbs.setMatrixAt(i,matrix.makeRotationX(Math.PI/2).setPosition(x,y-.07,z));
    tint.copy(light.color).lerp(new THREE.Color(0xffffff),.72);
    bulbs.setColorAt(i,tint);
  });
  stems.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = bulbs.instanceMatrix.needsUpdate = true;
  bulbs.instanceColor.needsUpdate = true;
  kit.root.add(stems,shades,bulbs);
}
// A fixed accent above each interactable machine, never removed during use.
function addStationSpotlight(kit, color, x, z, fixture = true) {
  const tint = new THREE.Color(color).lerp(new THREE.Color(0xffffff), .45);
  const light = new THREE.SpotLight(tint, 3.2, 20, 1.15, .4, 1);
  light.position.set(x, 7.05, z + 1.5);
  light.target.position.set(x, 1.6, z);
  light.castShadow = false;
  kit.root.add(light, light.target);
  if (fixture) {
    kit.tube(0x2a3440, x, 7.36, z + 1.5, .1, .52, .1);
    kit.ball(tint.getHex(), x, 7.05, z + 1.5, .38, .25, .38, true);
  }
  return light;
}
