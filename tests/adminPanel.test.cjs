'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readSource}=require('../tools/sourceFiles.cjs');
const settings=JSON.parse(readSource('settings.json'));

function adminContext() {
  const ctx=vm.createContext({settings});
  const run=s=>vm.runInContext(s,ctx);
  run(`
    function displayEffect(e){return String(e.effect_value);}
    const catalog={...settings,subjects:new Map(settings.effects.map(e=>[e.id,e]))};
    const progress={seen:new Set(),entries:[]}, WEAPONS=[{name:'pistol'},{name:'rifle'}];
    let progressionEnabled=false,factory=null,state='admin';
    const calls=[];
    function weaponAvailable(i){return i===0||i===1;}
    function grantReward(card,kind,weapon){calls.push([card,kind,weapon]);if(kind!=='effect')progress.seen.add(card.id);}
    function shredItem(entry){progress.entries.splice(progress.entries.indexOf(entry),1);}
    function updateHud(){}
  `);
  run(readSource('adminActions.js'));
  run(readSource('workshops.js'));
  return run;
}

test('admin catalog includes the 295 rewards and every effect subject, preserving action parameters',()=>{
  const run=adminContext();
  run('const list=adminRewardCatalog(catalog)');
  assert.equal(run("list.filter(e=>e.category!=='effect').length"),295);
  assert.equal(run("new Set(list.filter(e=>e.category==='effect').flatMap(e=>e.card.effects.map(m=>m.effect_subject))).size"),64);
  assert.equal(run("list.find(e=>e.category==='effect'&&e.card.effects[0].effect_subject==='start_trial').card.effects[0].enemy_counts.red"),50);
  assert.equal(run("list.find(e=>e.category==='effect'&&e.card.effects[0].effect_subject==='energy').card.effects[0].effect_value"),'+1');
  assert.equal(run("list.find(e=>e.card.id==='trait_1').kind"),'trait');
  run("const trait=list.find(e=>e.card.id==='trait_1'); const result=adminGrant(trait)");
  assert.equal(run('result.ok && progressionEnabled && calls.length===1 && progress.seen.has(trait.card.id)'),true);
  assert.equal(run('adminGrant(trait).ok'),false);
  assert.equal(run("adminRewardProblem(list.find(e=>e.card.id==='machine_testing_1'))").length>0,true);
  run("progress.entries.push({kind:'item',card:{name:'bad',positive:false}})");
  assert.equal(run("adminGrant(list.find(e=>e.card.id==='machine_recycling_1'),0).ok && progress.entries.length===0"),true);
  assert.equal(run("adminGrant(list.find(e=>e.card.id==='machine_stamping_1'),1).ok && calls.at(-1)[2]===1"),true);
});

test('direct teleport destination supports all 20 shops without using floor 10 for another shop',()=>{
  const run=adminContext();
  run(`
    const route=[{shop:SHOPS.find(s=>s.skill==='rush'),mirrorX:-1,mirrorZ:1,offset:1},
      ...Array.from({length:8},(_,i)=>({shop:SHOPS[i%7],mirrorX:1,mirrorZ:-1,offset:0})),
      {shop:SHOPS.find(s=>s.skill==='bounce'),mirrorX:1,mirrorZ:1,offset:0}];
    const found=SHOPS.map(shop=>adminDestination(route,0,shop));
  `);
  assert.equal(run('found.length'),20);
  assert.equal(run('found.every((d,i)=>d.plan.shop===SHOPS[i] && (d.index===0)===(SHOPS[i].skill==="rush"))'),true);
  assert.equal(run("adminDestination(route,9,SHOPS.find(s=>s.skill==='scan')).index"),8);
  assert.equal(run("route[0].shop.skill"),'rush');
});

test('admin teleport shows loader before rebuilding, keeps simulation paused until GPU ready, saves destination',()=>{
  const run=adminContext();
  run(`
    const raf=[],trace=[],keys={KeyD:true},container={};
    const document={pointerLockElement:container};
    const cls={add(){},remove(){}};
    const pauseScreen={classList:cls},loadingScreen={classList:cls},loadingStepEl={},loadingBarEl={style:{}},pauseHint={};
    let firing=true,mode='escape',weaponIdx=3,craftedWeapon=null,PISTOL_SLOT=3;
    let waveActive=true,waveBreakT=1,toSpawn=9,combo=3,comboT=1,yaw=2,pitch=1;
    const player={},CFG={playerRadius:.45},crateAABBs=[];
    let warmed=false;
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    function requestAnimationFrame(fn){raf.push(fn);}
    function clearCombat(){trace.push('clear');}
    function clearHazards(){trace.push('hazards');}
    function loadWorkshop(){
      trace.push('load');
      factory.floor={plan:factory.adminPlan?.plan??factory.route[factory.index],entry:{x:0,z:30,setOpen(){}},phase:'arrival'};
      return factory.floor;
    }
    function updatePlayer(){} function updateGroundShadows(){}
    function prepareFactoryEnemies(){trace.push('warm');return warmed;}
    const ENEMY_PREP_STEPS=4,REMAINS_PREP_STEPS=8;
    function recordFloor(){trace.push('save');}
    function updateWeaponSlots(){} function updateMission(){} function showBanner(){}
    function resumeGame(){state='playing';trace.push('resume');}
    factory={route:Array.from({length:10},(_,i)=>({shop:SHOPS[i]})),index:2,floor:{phase:'search'}};
    const originalRoute=factory.route.slice();
    const success=adminTeleport(SHOPS.find(s=>s.skill==='scan'));
  `);
  assert.equal(run('success && state==="loading" && adminTeleportPending && trace.length===0'),true);
  run('raf.shift()()');
  assert.equal(run('trace.length'),0);
  run('raf.shift()()');
  assert.equal(run('factory.floor.plan.shop.skill==="scan" && factory.route.every((p,i)=>p===originalRoute[i]) && player.z===26 && factory.floor.phase==="search"'),true);
  run('raf.shift()()');
  assert.equal(run('state==="loading" && !trace.includes("resume") && !trace.includes("save")'),true);
  run('warmed=true;raf.shift()()');
  assert.equal(run('state==="playing" && !adminTeleportPending && trace.indexOf("save")<trace.indexOf("resume")'),true);
});
