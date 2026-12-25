'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../vendor/three-r128.min.js');
const {readSource} = require('../tools/sourceFiles.cjs');

function fixture() {
  const requests = [];
  const ctx = vm.createContext({
    THREE:{...THREE, TextureLoader: class {
      load(url,success,_,failure) {
        const texture = new THREE.Texture();
        requests.push({url, resolve(w=383,h=215){texture.image={width:w,height:h};success(texture);}, failure});
        return texture;
      }
    }},
    setTimeout:()=>1, clearTimeout:()=>{},
  });
  const run = script => vm.runInContext(script,ctx);
  for (const name of ['gpuResources','workshopDressing','workshopMemeStands','workshopPosters','waves']) run(readSource(name+'.js'));
  run(`
    const CFG={arenaHalf:30}, crateAABBs=[];
    function fixture(own,common,target) {
      crateAABBs.length=0;
      return {kit:{root:new THREE.Group(),collider(x,z,w,d,h,wall){
        crateAABBs.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY:h,wall});
      }},memeLoad:{target,queue:memeCandidates({local:own,common},()=>0),
        pending:[],selected:[],expires:Date.now()+8500},posters:[]};
    }
    const warmed=[];
    function prepareWorkshopScene(f) {warmed.push(f.posters.length);}
  `);
  return {run,requests};
}

test('meme catalog preserves Cyrillic/spaces and only allows direct JPEG filenames', () => {
  const {run} = fixture();
  const urls = Array.from(run("memeUrls('Сварка',['кот 1.JPG','x.jpeg','../x.jpg','x.png','x.jpeg'])"));
  assert.deepEqual(urls, [
    'memes/'+encodeURIComponent('Сварка')+'/'+encodeURIComponent('кот 1.JPG'),
    'memes/'+encodeURIComponent('Сварка')+'/x.jpeg',
  ]);
  assert.equal(run("memeCandidates({local:['one','two'],common:['one','three']},()=>0).join(',')"),'two,one,three');
  const catalog=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../memes/catalog.json'),'utf8'));
  const settings=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../settings.json'),'utf8'));
  assert.equal(Object.keys(catalog.shops).length,Object.keys(settings.machines).length);
  assert.ok(catalog.shops['Сварка'].includes('С днем сварочного шва.jpg'));
  const jpg=fs.readFileSync(path.resolve(__dirname,'../memes/Сварка/С днем сварочного шва.jpg'));
  assert.equal(jpg.readUInt16BE(0),0xffd8);
});

test('local memes prioritized; general fills missing/corrupt items before GPU warmup', () => {
  const {run,requests}=fixture();
  run("const floor=fixture(['ownA','ownB'],['sharedA','sharedB','sharedC','sharedD'],3);");
  assert.equal(run('prepareFactoryEnemies(floor)'),false);
  assert.equal(requests.length,3);
  assert.deepEqual(requests.slice(0,2).map(r=>r.url),['ownB','ownA']);
  requests[0].resolve(300,600); requests[1].failure(); requests[2].resolve();
  assert.equal(run('prepareFactoryEnemies(floor)'),false);
  assert.equal(requests.length,4);
  assert.equal(run('floor.roomPrepared'),undefined);
  requests[3].resolve();
  assert.equal(run('prepareFactoryEnemies(floor)'),false);
  assert.equal(run('floor.roomPrepared && warmed[0]===3'),true);
  assert.equal(run('floor.posters.length'),3);
  assert.equal(run('new Set(floor.posters.map(x=>x.url)).size'),3);
  assert.equal(run('floor.posters[0].mesh.scale.x/floor.posters[0].mesh.scale.y'),.5);
  assert.equal(run('floor.posters.every(p=>sharedGpuResources.has(p.asset.texture))'),true);
  run("const revisit=fixture(['ownB'],[],5);");
  assert.equal(run('prepareWorkshopPosters(revisit)'),true);
  assert.equal(requests.length,4);
  assert.equal(run('revisit.posters[0].asset===floor.posters[0].asset'),true);
});

test('empty catalogs and expired image requests cannot block room loading', () => {
  const {run}=fixture();
  run("const empty=fixture([],[],5), failed=fixture(['bad'],[],3);");
  assert.equal(run('prepareWorkshopPosters(empty)'),true);
  assert.equal(run('empty.posters.length'),0);
  assert.equal(run('prepareWorkshopPosters(failed)'),false);
  run('failed.memeLoad.expires=0;');
  assert.equal(run('prepareWorkshopPosters(failed)'),true);
  assert.equal(run('failed.posters.length'),0);
});

test('selection never loads more than five good images even with a large catalog', () => {
  const {run,requests}=fixture();
  run("const floor=fixture(Array.from({length:20},(_,i)=>'own'+i),['shared'],5);");
  assert.equal(run('prepareWorkshopPosters(floor)'),false);
  assert.equal(requests.length,5);
  requests.forEach(r=>r.resolve());
  assert.equal(run('prepareWorkshopPosters(floor)'),true);
  assert.equal(run('floor.posters.length'),5);
  assert.equal(run('floor.posters.every(p=>p.url.startsWith("own"))'),true);
});

test('three to five posters mix wall frames and floor tripods with real clearances', () => {
  const {run,requests}=fixture();
  run("const floor=fixture(['a','b','c','d','e'],[],5);");
  assert.equal(run('prepareWorkshopPosters(floor)'),false);
  requests.forEach(r=>r.resolve(650,430));
  assert.equal(run('prepareWorkshopPosters(floor)'),true);
  assert.equal(run("floor.posters.filter(p=>p.placement==='stand').length"),2);
  assert.equal(run("floor.posters.filter(p=>p.placement==='wall').length"),3);
  assert.equal(run("crateAABBs.length===2 && crateAABBs.every(c=>c.memeStand&&c.wall&&c.maxY<2.6)"),true);
  assert.equal(run("floor.posters.filter(p=>p.placement==='stand').every(p=>p.group.children.some(m=>m.isInstancedMesh && m.count===5))"),true);
  assert.equal(run("floor.posters.every(p=>Math.abs(p.mesh.scale.x/p.mesh.scale.y-650/430)<1e-8)"),true);
});

test('blocked floor locations fall back to wall posters without invisible colliders', () => {
  const {run,requests}=fixture();
  run("const floor=fixture(['a','b','c'],[],3);crateAABBs.push({minX:-29,maxX:29,minZ:-29,maxZ:29,maxY:4,wall:true});");
  assert.equal(run('prepareWorkshopPosters(floor)'),false);
  requests.forEach(r=>r.resolve());
  assert.equal(run('prepareWorkshopPosters(floor)'),true);
  assert.equal(run("floor.posters.every(p=>p.placement==='wall') && crateAABBs.length===1"),true);
});
test('actual worst-case ten-shop route keeps at least three unique memes when all counts roll five', () => {
  const {run}=fixture();
  const catalog=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../memes/catalog.json'),'utf8'));
  const r=run(`
    const catalog=${JSON.stringify(catalog)};
    const names=Object.keys(catalog.shops);
    const route=['Токарный цех','Сборка','Шлифовка','Испытательный полигон','Цех отдыха',
      'Утилизация','Ремонтный цех','Охлаждение','Прессовка','Сварка'];
    const pools=new Map(names.map(name=>[name,{local:memeUrls(name,catalog.shops[name]),common:memeUrls('',catalog.common)}]));
    const run=createMemeRun(), seen=new Set(), counts=[];
    for(const shop of route){
      const choice=planMemeSelection(run,shop,route,pools,5,()=>.42);
      const urls=choice.queue.slice(0,choice.target);
      if(urls.length<3||urls.length>5||urls.some(url=>seen.has(url)))throw Error(shop+' reused a meme or insufficient allocation');
      urls.forEach(url=>seen.add(url));counts.push(urls.length);
      rememberMemeSelection(run,shop,urls);
    }
    const before=run.used.size;
    const retry=planMemeSelection(run,route[0],route,pools,3,()=>.1);
    rememberMemeSelection(run,route[0],retry.queue);
    const fresh=createMemeRun();
    [counts,seen.size,before,run.used.size,retry.queue.join(',')===run.shown.get(route[0]).join(','),fresh.used.size];
  `);
  assert.equal(r[0].length,10);
  assert.equal(r[1],r[2]); assert.equal(r[2],r[3]); assert.equal(r[4],true); assert.equal(r[5],0);
});

test('shown URLs are excluded across workshops even if the common pool is exhausted', () => {
  const {run}=fixture();
  assert.equal(run(`
    const run=createMemeRun(), all=['a','b','c'];
    const pools=new Map([['A',{local:[],common:all}],['B',{local:[],common:all}]]);
    rememberMemeSelection(run,'A',all);
    planMemeSelection(run,'B',['A','B'],pools,5).target
  `),0);
});