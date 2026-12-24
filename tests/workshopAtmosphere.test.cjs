'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readSource } = require('../tools/sourceFiles.cjs');
const THREE = require('../vendor/three-r128.min.js');

test('plaster and light cones use bounded shared resources without new lights', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'workshopAtmosphere']) run(readSource(name + '.js'));
  run(`
    const wall = workshopPlasterMaterial(), metal = workshopPaintedMetalMaterial(), kit = { root: new THREE.Group() };
    for (let i=0;i<13;i++) {
      const lamp = new THREE.SpotLight(0xd8fff2, 3.4, 30, .9);
      lamp.position.set(i, 7.05, 0); lamp.target.position.set(i, 0, 0);
      kit.root.add(lamp, lamp.target);
    }
    const beams = addWorkshopLightBeams(kit);
    let disposed = 0;
    for (const resource of [wall, wall.bumpMap, metal, metal.map, beams.geometry, beams.material]) {
      resource.addEventListener('dispose', () => disposed++);
      disposeOwnedGpuResource(resource);
    }
  `);
  assert.equal(run('workshopPlasterMaterial() === wall'), true);
  assert.equal(run('workshopPaintedMetalMaterial() === metal && metal.map === metal.bumpMap && metal.map.image.width === 128'), true);
  assert.equal(run('wall.map === null && wall.color.equals(getFactoryResources().solid.color) && wall.bumpScale > 0'), true);
  assert.equal(run('wall.bumpMap.image.width === 256 && wall.bumpMap.image.height === 256 && wall.bumpMap.generateMipmaps'), true);
  assert.equal(run('wall.bumpMap.wrapS === THREE.RepeatWrapping && wall.bumpMap.wrapT === THREE.RepeatWrapping'), true);
  assert.ok(run('wall.bumpMap.image.data.filter((v, i) => i % 4 === 0 && Math.abs(v - 128) <= 3).length >= 256 * 256 * .95'));
  assert.equal(run('beams.isInstancedMesh && beams.count === 13 && !beams.material.depthWrite && beams.material.depthTest'), true);
  assert.equal(run('kit.root.children.filter(o => o.isSpotLight).length'), 13);
  assert.equal(run('beams.instanceMatrix.array.every(Number.isFinite)'), true);
  assert.equal(run('disposed'), 0);
});

test('steel has cheap chamfers, rare localized damage and shared static profiles', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'factoryKit', 'workshopAtmosphere', 'workshopSteel', 'factoryShell']) {
    run(readSource(name + '.js'));
  }
  run(`
    const straight = workshopSteelGeometry(), notched = workshopSteelGeometry('notched'), bent = workshopSteelGeometry('bent');
    const kit = factoryKit(), metal = workshopPaintedMetalMaterial();
    for (const side of [-1,1]) {
      workshopSteelPart(kit, metal, 0x62718d, side*29.48, 2.85, 0, .15,.12,5.5, 'bent', side);
      workshopSteelPart(kit, metal, 0x232844, side*29.5, 4, 0, .45,8,.65, 'notched', side);
    }
    workshopSteelPart(kit, metal, 0x232844, 0,7.85,0,58,.36,.44);
    workshopSteelPart(kit, false, 0x232844, 0,7.85,0,58,.36,.44, 'bent');
    kit.finish();
    const meshes = kit.root.children;
    let disposed = 0;
    for (const shape of [straight, notched, bent]) {
      shape.addEventListener('dispose', () => disposed++);
      disposeOwnedGpuResource(shape);
      shape.computeBoundingBox();
    }
    const endsIntact = [straight,notched,bent].every(shape => {
      const p = shape.attributes.position;
      for (let i=0;i<p.count;i++) {
        if (Math.abs(p.getY(i)) === .5 && (Math.abs(p.getX(i)) > .5 || Math.abs(p.getZ(i)) > .5)) return false;
      }
      return true;
    });
    const chamfered = !Array.from({length: straight.attributes.position.count}, (_, i) => i)
      .some(i => Math.abs(straight.attributes.position.getX(i)) === .5 && Math.abs(straight.attributes.position.getZ(i)) === .5);
    const counts = {straight:0,notched:0,bent:0};
    factoryPerimeter({box(){}, tube(){}, sign(){}, customPart(shape) {
      counts[shape.name.split(': ')[1]]++;
    }}, {number:10,plan:{shop:{color:0xffffff}}}, metal);
  `);
  assert.equal(run("workshopSteelGeometry() === straight && workshopSteelGeometry('notched') === notched && workshopSteelGeometry('bent') === bent"), true);
  assert.equal(run('endsIntact && chamfered && bent.boundingBox.min.x < -.7 && bent.boundingBox.min.x > -.8 && bent.boundingBox.max.z < .8'), true);
  assert.equal(run('notched.boundingBox.min.x === -.5 && notched.boundingBox.max.x === .5'), true);
  assert.equal(run('straight.attributes.position.count / 3 <= 32'), true);
  assert.equal(run('[straight,notched,bent].every(g => g.attributes.position.count / 3 <= 80 && g.attributes.normal.array.every(Number.isFinite))'), true);
  assert.equal(run('counts.bent > 0 && counts.notched > 0 && counts.straight > 3 * (counts.bent + counts.notched)'), true);
  assert.equal(run('meshes.length === 4 && meshes.every(m => m.isInstancedMesh)'), true);
  assert.equal(run('meshes.find(m => m.geometry === bent).count === 2 && meshes.find(m => m.geometry === notched).count === 2'), true);
  assert.equal(run('meshes.some(m => m.geometry === getFactoryResources().shapes.box && m.material === getFactoryResources().solid)'), true);
  assert.equal(run('meshes.filter(m => [straight,notched,bent].includes(m.geometry)).every(m => m.material === metal)'), true);
  assert.equal(run('disposed'), 0);
});

test('radiator screens have clipped silhouette corners and a single bevel ring', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'workshopSteel']) run(readSource(name + '.js'));
  run(`
    const panel = workshopSteelGeometry('straight','panel');
    const p = panel.attributes.position;
    const points = Array.from({length:p.count}, (_,i) => [p.getX(i), p.getY(i), p.getZ(i)]);
    let disposed = 0;
    panel.addEventListener('dispose', () => disposed++);
    disposeOwnedGpuResource(panel);
  `);
  assert.equal(run("workshopSteelGeometry('straight','panel') === panel && workshopSteelGeometry() !== panel"), true);
  assert.equal(run('p.count/3'), 60);
  assert.ok(run('points.every(([x,y,z]) => !(Math.abs(y) > .48 && Math.abs(z) > .46))'));
  assert.ok(run('points.some(([x,y,z]) => Math.abs(x) === .5) && points.some(([x,y,z]) => Math.abs(x) > .32 && Math.abs(x) < .34)'));
  assert.equal(run('panel.attributes.normal.array.every(Number.isFinite) && disposed === 0'), true);
});

test('static workshop neon uses one depth-tested batch without new lights or post passes', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'factoryKit', 'workshopNeon']) {
    run(readSource(name + '.js'));
  }
  run(`
    const kit = factoryKit();
    kit.box(0x66ffaa,0,2,0,12,.06,.12,true);
    kit.box(0x66ffaa,0,1,0,3,.06,3,true);
    kit.tube(0xffcc66,0,3,0,.39,10,.39,true,Math.PI/2);
    kit.box(0x111111,0,2,0,12,.06,.12);
    kit.movingGroup(0,0,0).box(0xffffff,0,0,0,2,.07,.07,true);
    kit.finish();
    const halos = addWorkshopNeonHalos(kit);
    let disposed = 0;
    for (const resource of [halos.geometry,halos.material]) {
      resource.addEventListener('dispose', () => disposed++);
      disposeOwnedGpuResource(resource);
    }
    const empty = factoryKit();
    empty.finish();
  `);
  assert.equal(run('halos.isInstancedMesh && halos.count === 6 && halos.geometry.index.count === 6'), true);
  assert.equal(run('halos.material.transparent && halos.material.depthTest && !halos.material.depthWrite && halos.material.blending === THREE.AdditiveBlending'), true);
  assert.equal(run('halos.instanceColor.array.every(Number.isFinite) && halos.instanceMatrix.array.every(Number.isFinite)'), true);
  assert.equal(run('kit.root.children.every(o => !o.isLight) && addWorkshopNeonHalos(empty) === null'), true);
  assert.equal(run('workshopNeonMaterial().geometry === halos.geometry && workshopNeonMaterial().material === halos.material && disposed === 0'), true);
});

test('slim workshop neon keeps strip lengths, positions and white lighting unchanged', () => {
  const ctx = vm.createContext({ THREE });
  const run = script => vm.runInContext(script, ctx);
  for (const name of ['gpuResources', 'factoryResources', 'factoryKit']) run(readSource(name + '.js'));
  run(`
    function sample(style) {
      const kit = factoryKit(style);
      kit.box(0x66ffaa,1,2,3,12,.06,.12,true);
      kit.box(0xffffff,4,5,6,12,.06,.12,true);
      kit.box(0x66ffaa,0,1,0,3,.06,3,true);
      kit.tube(0x66ffaa,0,3,0,.39,10,.39,true,Math.PI/2);
      kit.finish();
      const parts = [];
      for (const mesh of kit.root.children) for (let i=0;i<mesh.count;i++) {
        const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
        mesh.getMatrixAt(i,mat);
        mat.decompose(pos,new THREE.Quaternion(),scale);
        parts.push({pos:pos.toArray(),scale:scale.toArray().map(n=>Math.round(n*10000)/10000)});
      }
      return parts;
    }
    const original = sample(null), thin = sample({color:0x66ffaa,scale:.52});
  `);
  assert.equal(run('JSON.stringify(original.map(x=>x.pos)) === JSON.stringify(thin.map(x=>x.pos))'), true);
  assert.deepEqual(JSON.parse(run('JSON.stringify(thin.map(x=>x.scale))')), [[12,.0312,.0624],[12,.06,.12],[3,.0312,3],[.2028,10,.2028]]);
});

test('equipment profiles have low-poly bevels on all edges and occasional real chips', () => {
  const ctx=vm.createContext({THREE});
  const run=script=>vm.runInContext(script,ctx);
  for (const name of ['gpuResources','workshopSteel']) run(readSource(name+'.js'));
  run(`
    const clean=workshopSteelGeometry('straight','equipment'), chipped=workshopSteelGeometry('notched','equipment');
    const p=clean.attributes.position, q=chipped.attributes.position;
    clean.computeBoundingBox(); chipped.computeBoundingBox();
    const endBeveled=Array.from({length:p.count},(_,i)=>i).every(i=>
      Math.abs(p.getY(i))!==.5 || Math.abs(p.getX(i))<.48 && Math.abs(p.getZ(i))<.48);
    const chip=Array.from({length:q.count},(_,i)=>i).some(i=>
      Math.abs(q.getY(i)-.12)<.00001 && q.getX(i)>-.46 && q.getX(i)<-.40 && q.getZ(i)<-.35);
  `);
  assert.equal(run('endBeveled && chip'),true);
  assert.equal(run("workshopSteelGeometry('straight','equipment') === clean && workshopSteelGeometry('notched','equipment') === chipped"),true);
  assert.ok(run('p.count/3<=64 && q.count/3<=112 && clean.boundingBox.max.y===.5 && chipped.boundingBox.max.y===.5'));
});
test('corner pipe valves reuse a single wheel and fastener batch with four corner collisions', () => {
  const ctx=vm.createContext({THREE});
  const run=script=>vm.runInContext(script,ctx);
  for (const name of ['gpuResources','factoryResources','factoryKit','workshopAtmosphere','latheDressing']) {
    run(readSource(name+'.js'));
  }
  run(`
    const obstacleMeshes=[], crateAABBs=[];
    const kit=factoryKit();
    addLatheCornerPipes(kit,0x52e897);
    kit.finish();
    const wheels=kit.root.children.find(o=>o.geometry===latheHandwheelGeometry());
    const bolts=kit.root.children.find(o=>o.geometry===latheBoltGeometry());
    let disposed=0;
    for (const g of [wheels.geometry,bolts.geometry]) {
      g.addEventListener('dispose',()=>disposed++);
      disposeOwnedGpuResource(g);
    }
  `);
  assert.equal(run('wheels.isInstancedMesh && wheels.count===4 && wheels.geometry.index.count/3===128'),true);
  assert.equal(run('bolts.isInstancedMesh && bolts.count===120 && disposed===0'),true);
  assert.equal(run('crateAABBs.length===4 && crateAABBs.every(c=>c.wall && c.maxY===8.1 && Math.abs(c.minX+c.maxX)/2>27 && Math.abs(c.minZ+c.maxZ)/2>27)'),true);
  assert.equal(run(`
    const tubes=kit.root.children.find(o=>o.geometry===getFactoryResources().shapes.tube);
    const matrix=new THREE.Matrix4(), pos=new THREE.Vector3(), rot=new THREE.Quaternion(), scale=new THREE.Vector3();
    let shafts=0, flanges=0;
    for (let i=0;i<tubes.count;i++) {
      tubes.getMatrixAt(i,matrix); matrix.decompose(pos,rot,scale);
      if (Math.abs(scale.y-8.1)<.001 && Math.abs(scale.x-2.16)<.001 && Math.abs(scale.z-2.16)<.001) shafts++;
      if (Math.abs(scale.x-3.36)<.001 && Math.abs(scale.z-3.36)<.001) flanges++;
    }
    shafts===4 && flanges===40 && crateAABBs.every(c=>Math.abs(c.maxX-c.minX-3.56)<.001 && Math.max(Math.abs(c.minX),Math.abs(c.maxX),Math.abs(c.minZ),Math.abs(c.maxZ))<29.65)
  `),true);
  assert.equal(run('kit.root.children.every(o=>!o.isLight)'),true);
});

test('lathe dividers have four solid footprints and shared shelf stock meshes', () => {
  const ctx=vm.createContext({THREE});
  const run=script=>vm.runInContext(script,ctx);
  for (const name of ['gpuResources','factoryResources','factoryKit','workshopAtmosphere','workshopSteel','latheDressing','lathePartitions']) {
    run(readSource(name+'.js'));
  }
  run(`
    const crateAABBs=[], obstacleMeshes=[];
    const kit=factoryKit();
    const count=addLathePartitions(kit,{mirrorX:1,mirrorZ:1,offset:0,shop:{color:0x52e897}});
    kit.finish();
    const stock=kit.root.children.filter(o=>o.geometry===getFactoryResources().shapes.tube);
  `);
  assert.equal(run('count===4 && crateAABBs.length===4 && crateAABBs.every(c=>c.wall && c.maxY>3 && c.maxY<4)'),true);
  assert.ok(run('stock.reduce((n,m)=>n+m.count,0)>=40 && kit.root.children.every(o=>!o.isLight)'));
});
