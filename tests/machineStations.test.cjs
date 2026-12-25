'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readSource } = require('../tools/sourceFiles.cjs');
const vm = require('node:vm');
const THREE = require('../vendor/three-r128.min.js');

function workshop() {
  const read = name => readSource(name);
  const ctx = vm.createContext({ THREE, settings: JSON.parse(read('settings.json')) });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'config', 'workshops', 'navigation', 'rewardSettings', 'factoryLights', 'factoryResources', 'factoryKit', 'workshopAtmosphere', 'workshopSteel', 'factoryShell', 'machineModelParts',
    'machineWorkshopModels', 'machineUtilityModels', 'machineLaboratoryModels', 'machineScenery', 'latheDressing', 'lathePartitions', 'latheScenery', 'machinery', 'workshopPropKit', 'workshopThemedFurniture', 'workshopDressing', 'workshopMemeStands', 'workshopPosters', 'factoryRooms', 'sofaModel',
    'stations', 'machineCamera', 'stationOperation', 'lathe', 'latheOperation', 'finisher']) {
    run(read(name + '.js'));
  }
  run(`
    const obstacleMeshes = [], crateAABBs = [];
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const raycaster = new THREE.Raycaster(), tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3(), camDir = new THREE.Vector3();
    const crosshair = { hidden: false }, container = {}, keys = {}, missionUI = { use: {} };
    const latheModal = { open: false, showModal() { this.open = true; }, close() { this.open = false; },
      addEventListener(event, handler) { this[event] = handler; } };
    const document = { createElement: () => ({}), getElementById: id => id === 'lathe-dialog' ? latheModal : crosshair,
      pointerLockElement: container, exitPointerLock() { this.pointerLockElement = null; } };
    const player = { x: 0, y: 0, z: 0 }, enemies = [], rewardDialog = { open: false, classList: { add() {}, remove() {} } };
    let factory, state = 'playing', weaponIdx = 0, firing = false, accept, received;
    const guns = [{ visible: true }], gripHand = new THREE.Object3D();
    const Snd = { tone() {}, init() {}, latheCycle() {} }, RobotAudio = { stop() {} }, RoomAudio = RobotAudio;
    const progressionEnabled = true, dashT = 0, throwBack = null;
    let toSpawn = 0, waveActive = false, wave = 0;
    function factoryWavePlan() { return { count: 3 }; }
    const mags = [], reserves = [];
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function paintFactorySign() {}
    function offerChoice(pool, kind, title, info, consume) { accept = consume; rewardDialog.open = true; }
    function specialMachine(station, consume) { accept = consume; rewardDialog.open = true; }
    function burst() {}
    function updateParticles() {}
    function requestLock() { document.pointerLockElement = container; }
    function endTutorial() {}
    function updateMission() {}
    function pauseGame() { state = 'paused'; }
    function applyGunVisual() { guns[weaponIdx].visible = true; }
    function switchWeapon(index) { received = index; }
    function nearFinalExit() { return false; }
    function makeGunModel() { return new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); }
    catalog = settings;
    const testPosterMat = new THREE.MeshBasicMaterial();
    retainGpuResources(testPosterMat);
    function verifyMemeStands(floor) {
      const entries=Array.from({length:5},(_,i)=>({url:'test'+i,asset:{width:i%2?480:900,height:600,material:testPosterMat}}));
      const posters=layoutMemePosters(floor,entries);
      const stands=posters.filter(p=>p.placement==='stand');
      if(stands.length<1||stands.length>2||posters.length!==5)throw Error('Missing floor or wall meme '+floor.plan.shop.skill);
      for(const p of stands) {
        const a=p.standBounds;
        if(crateAABBs.some(b=>a!==b&&Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>.01 &&
            Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)>.01))throw Error('Tripod overlaps other props');
        const parts=p.group.children.find(m=>m.isInstancedMesh);
        const matrix=new THREE.Matrix4(), bounds=new THREE.Box3();
        parts.geometry.computeBoundingBox();
        for(let i=0;i<parts.count;i++){
          parts.getMatrixAt(i,matrix);bounds.copy(parts.geometry.boundingBox).applyMatrix4(matrix);
          if(bounds.max.z>=0)throw Error('Tripod in front of meme');
        }
      }
    }
  `);
  run(read('armory.js'));
  return run;
}

test('У большой печи доступна награда с любой стороны, а препятствие перекрывает доступ', () => {
  const run = workshop();
  run(`
    const kit = factoryKit();
    const floor = { kit, phase: 'search', plan: { shop: { key: 'foundr', color: 0xffaa29 } } };
    addRewardStation(floor);
    const s = floor.station, { min, max } = s.bounds;
    function approach(x, z) {
      Object.assign(player, { x, z });
      camera.position.set(x, CFG.eyeHeight, z);
      camera.lookAt(s.x, CFG.eyeHeight, s.z);
      camera.updateMatrixWorld(true);
      return rewardTarget(floor);
    }
  `);
  for (const [x, z] of [['min.x - 1', 's.z'], ['max.x + 1', 's.z'], ['s.x', 'min.z - 1'], ['s.x', 'max.z + 1']]) {
    assert.equal(run(`approach(${x}, ${z})?.blocked`), false);
  }
  assert.equal(run('approach(s.x, max.z + 3.44)?.blocked'), false);
  assert.equal(run('approach(s.x, max.z + 3.46)?.blocked'), true);
  assert.equal(run('s.spotlight.isSpotLight && s.spotlight.parent === kit.root && !s.spotlight.castShadow'), true);
  assert.equal(run('s.spotlight.target.position.x === s.x && s.spotlight.target.position.z === s.z && s.spotlight.intensity === 3.2'), true);
  assert.equal(run('enemies.push({}); approach(s.x, max.z + 1)?.blocked'), true);
  assert.equal(run('enemies.pop(); toSpawn = 1; rewardTarget(floor)?.blocked'), true);
  assert.equal(run('toSpawn = 0; waveActive = true; rewardTarget(floor)?.blocked'), true);
  assert.equal(run("waveActive = false; floor.phase = 'defence'; rewardTarget(floor)?.blocked"), true);
  assert.equal(run("floor.phase = 'ready'; wave = 2; rewardTarget(floor)?.blocked"), true);
  assert.equal(run('wave = 3; rewardTarget(floor)?.blocked'), false);
  assert.equal(run("floor.phase = 'defence'; rewardTarget(floor)?.blocked"), false);
  run("floor.phase = 'search'");
  assert.equal(run('approach(s.x, max.z + 3); camera.lookAt(s.x, CFG.eyeHeight, max.z + 9); camera.updateMatrixWorld(true); rewardTarget(floor)'), undefined);
  run('kit.collider(s.x, max.z + .6, 1, .2, 3)');
  assert.equal(run('approach(s.x, max.z + 1)'), undefined);
});

test('Каждый станок готовится, непрерывно работает до закрытия окна и возвращает управление', () => {
  const run = workshop();
  const checked = run(`
    let tested = 0;
    camera.aspect = 16 / 9;
    for (const key of Object.keys(REWARD_MACHINE_SIZES)) {
      crateAABBs.length = obstacleMeshes.length = 0;
      const kit = factoryKit();
      const floor = { kit, phase: 'search', plan: { shop: { key, color: 0x55ffaa } } };
      factory = { floor };
      addRewardStation(floor);
      floor.nav = factoryNavigation();
      kit.finish();
      const s = floor.station;
      camera.position.set(s.x, CFG.eyeHeight, s.bounds.min.z - 5);
      camera.lookAt(s.x, CFG.eyeHeight, s.z);
      const initial = camera.position.clone();
      startStationOperation(s);
      if (rewardDialog.open || state !== 'machining' || guns[0].visible) throw Error(key + ': подготовка');
      for (let n = 0; n < 300 && !rewardDialog.open; n++) {
        updateStationOperation(.05);
        if (key === 'electronics' && gripHand.visible) throw Error('Рука у клавиатуры');
        if (s.bounds.containsPoint(camera.position)) throw Error(key + ': камера внутри модели');
      }
      if (!rewardDialog.open || stationOperation.phase !== 'work') throw Error(key + ': окно не открылось');
      if (!s.motions.length) throw Error(key + ': нет подвижных деталей');
      const snapshot = () => s.motions.filter(m => m.target).map(m => m.target[m.axis]);
      const before = snapshot();
      if (key === 'cooling' && before[0] < 1.4) throw Error('Дверца закрыта');
      const screen = kit.root.children.find(c => c.material?.map && c.position.y > 1.9);
      let moved = false;
      for (let n = 0; n < 100; n++) {
        updateStationOperation(.05);
        if (gripHand.visible !== ['grinding','welding'].includes(key)) throw Error(key + ': неверная поза руки');
        moved ||= snapshot().some((x, i) => x !== before[i]);
        if (key === 'cooling' && moved) throw Error('Дверца двигается во время выбора');
        if (key === 'electronics' && !screen.visible) throw Error('Экран выключен');
      }
      if (stationOperation.phase !== 'work' || (!moved && !['cooling','warehous'].includes(key))) throw Error(key + ': работа остановилась');
      if (tested % 2 === 0) accept();
      rewardDialog.open = false;
      for (let n = 0; n < 300 && stationOperation; n++) updateStationOperation(.05);
      if (key === 'cooling' && snapshot()[0] !== 0) throw Error('Дверца не закрылась');
      if (key === 'electronics' && screen.visible) throw Error('Заставка не выключена');
      if (stationOperation || state !== 'playing' || !guns[0].visible || gripHand.visible || crosshair.hidden ||
          s.used !== (tested % 2 === 0) || initial.distanceTo(camera.position) > .001) throw Error(key + ': завершение');
      kit.dispose();
      tested++;
    }
    tested;
  `);
  assert.equal(checked, 15);
});

test('Токарный станок ждёт выбор оружия и корректно завершает работу или отмену', () => {
  const run = workshop();
  run(`
    const kit = factoryKit(), shop = SHOPS.find(s => s.skill === 'rush');
    const floor = { kit, number: 10, plan: { shop, mirrorX: 1, mirrorZ: 1, offset: 0 } };
    factoryShell(kit, floor);
    const lathe = floor.lathe;
    floor.nav = factoryNavigation();
    factory = { floor };
    kit.finish();
    function from(x, z) {
      Object.assign(player, { x, z });
      camera.position.set(x, CFG.eyeHeight, z);
      camera.lookAt(lathe.control);
      camera.updateMatrixWorld(true);
      return latheInReach();
    }
    // Проверяем расстояние от корпуса, включая подход с противоположной стороны от пульта.
    const { min, max } = lathe.bounds;
    for (const distance of [.75, 2.5, 3.59]) {
      for (const [x, z] of [[min.x - distance, .05], [max.x + distance, .05], [0, min.z - distance], [0, max.z + distance]]) {
        if (!from(x, z)) throw Error('Нет доступа к токарному станку: ' + x + ', ' + z);
      }
    }
    if (from(0, min.z - 3.61)) throw Error('Токарный станок доступен за пределами радиуса');
    const block = kit.collider(0, min.z - 2, 1, .2, 3);
    if (from(0, min.z - 3)) throw Error('Станок доступен через препятствие');
    block(false);
    from(0, min.z - 3);
    if (!lathe.spotlight.isSpotLight || lathe.spotlight.castShadow || lathe.spotlight.target.position.y !== 1.6) throw Error('Нет прожектора станка');
    enemies.push({}); if (tryOpenLathe()) throw Error('Станок доступен во время боя');
    floor.phase = 'search'; floor.tutorial = { step: 'shoot' }; if (stationCombatActive(floor)) throw Error('Учебный робот блокирует станок');
    waveActive = true; if (!stationCombatActive(floor)) throw Error('Волна не блокирует станок'); waveActive = false; floor.tutorial = null; enemies.pop();
    toSpawn = 1; if (tryOpenLathe()) throw Error('Станок доступен перед спавном'); toSpawn = 0;
    camera.lookAt(lathe.control);
    const initial = camera.position.clone();
    function openLathe() {
      interact();
      let presses = 0, down = false;
      for (let n = 0; n < 200 && !latheDialog.open; n++) {
        updateLatheOperation(.05);
        if (!down && lathe.button.position.z < 0 && gripHand.visible) presses++;
        down = lathe.button.position.z < 0;
      }
      if (presses !== 1 || down || gripHand.visible || camera.position.distanceTo(latheOperation.tool.eye) > .001)
        throw Error('Сначала одно нажатие, затем показ резца');
      const feed = lathe.carriage.position.x;
      for (let n = 0; n < 10; n++) updateLatheOperation(.05);
      if (gripHand.visible || feed === lathe.carriage.position.x) throw Error('Резец остановился');
    }
    function returnFromOperation() {
      for (let n = 0; n < 200 && latheOperation; n++) updateLatheOperation(.05);
    }
    openLathe();
  `);
  assert.equal(run('latheOperation.phase'), 'work');
  run('for (let n = 0; n < 100; n++) updateLatheOperation(.05)');
  assert.ok(run('latheDialog.open && lathe.spindle.rotation.x > 0 && lathe.stock.visible'));
  run('closeLathe(); returnFromOperation()');
  assert.ok(run("state === 'playing' && !latheOperation && initial.distanceTo(camera.position) < .001 && lathe.stock.visible"));
  run("openLathe(); latheDialog.click({ target: { closest() { return { dataset: { weapon: '1' } }; } } }); returnFromOperation()");
  assert.ok(run("received === 1 && state === 'playing' && !latheOperation && !lathe.stock.visible && initial.distanceTo(camera.position) < .001"));
});

test('У каждого увеличенного станка есть просторная площадка и маршрут к выходу', () => {
  const run = workshop();
  const layouts = run(`
    let checked = 0;
    for (const shop of SHOPS.filter(s => REWARD_MACHINE_SIZES[shopKeys[s.skill]])) {
      for (const offset of [-1.5, 1.5]) {
        const kit = factoryKit();
        crateAABBs.length = obstacleMeshes.length = 0;
        shop.key = shopKeys[shop.skill];
        const floor = { kit, number: 5, plan: { shop, mirrorX: -1, mirrorZ: 1, offset } };
        factoryShell(kit, floor);
        addRewardStation(floor);
        if (!floor.station) throw Error('Нет площадки для ' + shop.name);
        factoryNavigation();
        checked++;
        kit.dispose();
      }
    }
    checked;
  `);
  assert.equal(layouts, 30);
});

test('Обе руки имеют отдельную геометрию, а искры резца помещаются в буфер', () => {
  const ctx = vm.createContext({ THREE });
  for (const name of ['glove', 'heroMaterials', 'handModel', 'effects']) {
    vm.runInContext(readSource(name + '.js'), ctx);
  }
  vm.runInContext(`
    const hand = makeLeftHand(false), phone = makeLeftHand(true);
    for (const mesh of [hand, phone]) {
      const { position, color } = mesh.geometry.attributes;
      if (!position.array.every(Number.isFinite) || position.count !== color.count) throw Error('Сетка руки');
    }
    const scene = new THREE.Scene(), renderer = { capabilities: { isWebGL2: true } }, particles = [];
    initParticles();
    burst(new THREE.Vector3(), 0xffb64a, 5, 2.1, true);
    updateParticles(.01);
    if (sparkBatch.count !== 5 || sparkBatch.instanceColor.count !== particles.length) throw Error('Буфер искр');
  `, ctx);
  assert.equal(vm.runInContext('hand.geometry.attributes.position.count !== phone.geometry.attributes.position.count', ctx), true);
});

test('lathe scenery uses the reference bench height and fits each island footprint', () => {
  const run = workshop();
  const result = run(`
    const shop = SHOPS.find(s=>s.skill==='rush');
    const signatures = new Set();
    if (LATHE_ISLAND_HEIGHTS[1] !== LATHE_ISLAND_HEIGHTS[3] || LATHE_ISLAND_HEIGHTS[2] !== LATHE_ISLAND_HEIGHTS[3] || LATHE_ISLAND_HEIGHTS[0] <= CFG.eyeHeight || LATHE_ISLAND_HEIGHTS[4] <= CFG.eyeHeight ||
        latheEquipmentMaterial().color.getHex() !== 0x585973) throw Error('Unrealistic working height or wrong enamelling');
    function boundsFor(kit) {
      kit.finish();
      const bounds = new THREE.Box3();
      const matrix = new THREE.Matrix4();
      for (const mesh of kit.root.children) {
        if (!mesh.isInstancedMesh) continue;
        mesh.geometry.computeBoundingBox();
        for (let i=0;i<mesh.count;i++) {
          mesh.getMatrixAt(i,matrix);
          bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(matrix));
        }
      }
      return bounds;
    }
    shop.layout.forEach(([x,z,w,d,variant],i)=>{
      const kit = factoryKit();
      const height = buildMachine(kit,shop,variant??i,x,z,w,d);
      if (height !== LATHE_ISLAND_HEIGHTS[(variant??i)%5] || height >= CFG.jumpSpeed**2/(2*CFG.gravity)-.2) throw Error('Invalid jump height');
      const b = boundsFor(kit);
      if (b.min.x<x-w/2-.10 || b.max.x>x+w/2+.10 ||
          b.min.z<z-d/2-.10 || b.max.z>z+d/2+.10 ||
          b.max.y<height-.02 || b.max.y>height+.21 || b.min.y<-.01) throw Error('Island '+i+' exceeds envelope: '+JSON.stringify(b));
      if(i<5) signatures.add(kit.root.children.map(m=>m.count).join(','));
      kit.dispose();
    });
    const kit = factoryKit();
    crateAABBs.length=obstacleMeshes.length=0;
    factoryShell(kit,{kit,number:10,plan:{shop,mirrorX:1,mirrorZ:1,offset:0}});
    const originalBounds = shop.layout.every(([x,z,w,d,variant],i)=>crateAABBs.some(b=>
      b.minX===x-w/2 && b.maxX===x+w/2 && b.minZ===z-d/2 && b.maxZ===z+d/2 && b.maxY===LATHE_ISLAND_HEIGHTS[(variant??i)%5] && !b.wall));
    kit.dispose();
    [signatures.size, originalBounds, latheSwarfGeometry().attributes.position.count/3];
  `);
  assert.deepEqual(Array.from(result),[5,true,32]);
});

test('lathe equipment box faces never share overlapping outward planes', () => {
  const run = workshop();
  const result = run(`
    function check(index,w,d,aux=false,height=2.45) {
      const boxes = [];
      const kit = {
        box(color,x,y,z,w,h,d,m,rx=0,ry=0,rz=0) {
          if (!rx&&!ry&&!rz) boxes.push({c:[x,y,z],s:[w,h,d]});
        }, tube(){}, customPart(shape,color,x,y,z,w,h,d,m,rx=0,ry=0,rz=0){
          if (!shape.name.startsWith('Workshop steel:')) return;
          shape.computeBoundingBox();
          const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(w,h,d));
          const bounds=shape.boundingBox.clone().applyMatrix4(matrix);
          boxes.push({c:bounds.getCenter(new THREE.Vector3()).toArray(),s:bounds.getSize(new THREE.Vector3()).toArray()});
        }
      };
      if (aux) buildLatheSupply(kit,0x52e897,index,0,0,w,d,height);
      else buildLatheIsland(kit,{color:0x52e897},index,0,0,w,d);
      for (let i=0;i<boxes.length;i++) for (let j=i+1;j<boxes.length;j++) {
        const a=boxes[i],b=boxes[j];
        for (let axis=0;axis<3;axis++) for (const dir of [-1,1]) {
          if (Math.abs(a.c[axis]+dir*a.s[axis]/2-b.c[axis]-dir*b.s[axis]/2)>1e-5) continue;
          const overlap=[0,1,2].filter(v=>v!==axis).every(v=>
            Math.min(a.c[v]+a.s[v]/2,b.c[v]+b.s[v]/2)-Math.max(a.c[v]-a.s[v]/2,b.c[v]-b.s[v]/2)>.001);
          if (overlap) throw Error('Coplanar outward faces in '+index+': '+i+' '+j);
        }
      }
      return boxes.length;
    }
    const shop=SHOPS.find(s=>s.skill==='rush');
    shop.layout.reduce((sum,[x,z,w,d,variant],i)=>sum+check(variant??i,w,d),0)+check(0,3,3,true,1.65)+check(1,3,3,true,1.42);
  `);
  assert.ok(result>100);
});
test('expanded lathe layout keeps combat corridors and tutorial positions clear in every mirror', () => {
  const run = workshop();
  const result = run(`
    const shop=SHOPS.find(s=>s.skill==='rush');
    let combinations=0, minDebris=Infinity;
    for (const mirrorX of [-1,1]) for (const mirrorZ of [-1,1]) for (const offset of [-1.5,0,1.5]) {
      const kit=factoryKit();
      crateAABBs.length=obstacleMeshes.length=0;
      const floor={kit,number:10,plan:{shop,mirrorX,mirrorZ,offset}};
      factoryShell(kit,floor);
      if (floor.partitionCount!==4) throw Error('Missing partition in mirrored layout');
      const islands=crateAABBs.filter(c=>!c.wall);
      for (const wall of crateAABBs.slice(-8)) {
        if (!wall.wall || islands.some(c=>Math.min(wall.maxX,c.maxX)-Math.max(wall.minX,c.minX)>.01 &&
            Math.min(wall.maxZ,c.maxZ)-Math.max(wall.minZ,c.minZ)>.01)) throw Error('Partition or pipe overlap');
      }
      if (islands.length!==shop.layout.length+4) throw Error('Unexpected debris collider or missing island');
      for (let i=0;i<islands.length;i++) for (let j=i+1;j<islands.length;j++) {
        const a=islands[i],b=islands[j];
        if(Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>.01 &&
           Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)>.01) throw Error('Overlapping equipment '+i+' '+j);
      }
      for (const [x,z] of [[3,21],[3,16],[1.4,25],[3,25],[4.6,25]]) {
        if (islands.some(c=>Math.hypot(x-clamp(x,c.minX,c.maxX),z-clamp(z,c.minZ,c.maxZ))<1.0))
          throw Error('Blocked tutorial position');
      }
      verifyMemeStands(floor);
      const nav=factoryNavigation();
      for (const radius of [.65,.85,1.5,2.6]) {
        if (!nav.route({x:3,y:0,z:26},{x:0,y:0,z:-26},radius)) throw Error('No route to exit for '+radius);
      }
      minDebris=Math.min(minDebris,floor.debrisCount);
      kit.dispose(); combinations++;
    }
    [shop.layout.length,combinations,minDebris,latheBoltGeometry().index.count/3];
  `);
  assert.equal(result[0],14);
  assert.equal(result[1],12);
  assert.ok(result[2]>=24 && result[2]<=36);
  assert.equal(result[3],24);
});

// All playable and currently unconfigured shop types share the same cheap
// lighting and dressing. Their original station sites and portal routes survive.
test('every workshop has themed furniture, fixed color lights and clear navigation in mirrored layouts', () => {
  const run=workshop();
  const result=run(`
    let checked=0,minFurniture=Infinity,minPartitions=Infinity;
    for(const shop of SHOPS.filter(s=>s.skill!=='rush')){
      shop.key=shopKeys[shop.skill];
      for(const mirrorX of [-1,1]) for(const mirrorZ of [-1,1]) for(const offset of [-1.5,0,1.5]){
        crateAABBs.length=obstacleMeshes.length=0;
        const kit=factoryKit({color:shop.color,scale:.52});
        const floor={kit,number:5,plan:{shop,mirrorX,mirrorZ,offset}};
        factoryShell(kit,floor);
        addRewardStation(floor);
        if(REWARD_MACHINE_SIZES[shop.key]&&!floor.station)throw Error(shop.skill+': lost reward station');
        const old=crateAABBs.slice();
        dressOtherWorkshop(floor);
        finishOtherWorkshopLighting(floor);
        verifyMemeStands(floor);
        const newBounds=crateAABBs.slice(old.length);
        const gap=(a,b)=>(a.dressingOwner==null||a.dressingOwner!==b.dressingOwner) && Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>.01 &&
          Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)>.01;
        if(newBounds.some((a,i)=>old.some(b=>gap(a,b))||newBounds.slice(i+1).some(b=>gap(a,b))))
          throw Error(shop.skill+': overlapping decoration');
        const furniture=floor.themeFurniture;
        if(furniture.length<5||new Set(furniture.map(f=>f.kind)).size<4)throw Error(shop.skill+': not enough variation '+furniture.length);
        minFurniture=Math.min(minFurniture,furniture.length);
        if(shop.skill!=='bounce')minPartitions=Math.min(minPartitions,floor.partitionCount);
        const lights=kit.root.children.filter(o=>o.isSpotLight);
        const expected=new THREE.Color(shop.color).lerp(new THREE.Color(0xffffff),.36);
        if(lights.length!==13||lights.some(l=>l.castShadow)||floor.lightBeams.count!==13||
          lights.filter(l=>l.color.equals(expected)).length!==12)throw Error(shop.skill+': light configuration');
        if(crateAABBs.some(c=>c.minX<.5&&c.maxX>-.5&&
           (c.minZ<26&&c.maxZ>25||c.minZ<-25&&c.maxZ>-26)))throw Error(shop.skill+': blocked portal lane');
        const nav=factoryNavigation();
        for(const radius of [.65,2.6]){
          if(!nav.route({x:0,y:0,z:26},{x:0,y:0,z:-26},radius))
            throw Error(shop.skill+': route blocked at '+radius);
        }
        if(floor.station){
          const c=crateAABBs.find(c=>c.rewardApproach);
          for(const [x,z] of [[c.minX-3.3,floor.station.z],[c.maxX+3.3,floor.station.z],[floor.station.x,c.minZ-3.3],[floor.station.x,c.maxZ+3.3]]){
            if(newBounds.some(b=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ))throw Error(shop.skill+': station blocked');
          }
        }
        kit.dispose();checked++;
      }
    }
    [checked,minFurniture,minPartitions];
  `);
  assert.equal(result[0],228);
  assert.ok(result[1]>=5);
  assert.ok(result[2]>=1);
});
