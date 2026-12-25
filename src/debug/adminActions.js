'use strict';

// Admin commands reuse the real reward and room lifecycles; opening the panel
// alone never changes a run or the randomly generated route.
let adminTeleportPending = false;

function adminDestination(route,index,shop) {
  const match=route.findIndex(p=>p.shop.skill===shop.skill);
  if(match>=0)return {index:match,plan:route[match]};
  // The tutorial is tied to floor 10 and the final exit to floor 1.
  const slot=shop.skill==='rush'?0:Math.max(1,Math.min(route.length-2,index));
  const previous=route[slot];
  return {index:slot,plan:{shop,mirrorX:previous?.mirrorX??1,mirrorZ:previous?.mirrorZ??1,offset:previous?.offset??0}};
}

function adminSpawn(floor,nearBear=false) {
  const x=floor.entry.x, z=floor.entry.z-4;
  const radius=CFG.playerRadius+.12;
  const free=(px,pz)=>crateAABBs.every(c=>Math.hypot(px-clamp(px,c.minX,c.maxX),pz-clamp(pz,c.minZ,c.maxZ))>=radius);
  const candidates=nearBear?[[floor.plan.offset,5],[x,z]]:[[x,z]];
  for(let dz=0;dz<8;dz+=1)for(const dx of [0,-1,1,-2,2,-3,3,-4,4])candidates.push([x+dx,z-dz]);
  const spot=candidates.find(([px,pz])=>free(px,pz))??[x,z];
  Object.assign(player,{x:spot[0],y:0,z:spot[1],vy:0,onGround:true,airJumps:0,kx:0,kz:0});
  yaw=nearBear&&spot===candidates[0]?Math.PI:0;pitch=0;
  updatePlayer(0);updateGroundShadows();
}

function adminTeleport(shop,nearBear=false,newRun=false) {
  if(!shop||adminTeleportPending||!['admin','playing','paused'].includes(state))return false;
  if(factory&&['closing','ride','unseal'].includes(factory.floor.phase))return false;
  if(typeof adminDialog!=='undefined'&&adminDialog.open)adminDialog.close();
  if(newRun){Snd.init();startScreen.classList.add('hidden');}
  if(state==='playing')pauseGame();
  state='loading';adminTeleportPending=true;
  firing=false;for(const key in keys)keys[key]=false;
  pauseScreen.classList.add('hidden');
  loadingScreen.classList.remove('hidden');
  loadingStepEl.textContent='Телепорт: '+shop.name;
  loadingBarEl.style.width='0%';
  // This call is still inside the click/keyboard gesture. Do not start
  // gameplay on pointerlockchange: state must remain loading until the fence.
  if(document.pointerLockElement!==container)requestLock();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    clearCombat();
    if(newRun){
      unloadWorkshop();factory={route:factoryRoute(),index:0};
      mode='escape';progressionEnabled=progressionCheckbox.checked;Snd.build();
    }else if(factory)clearHazards(factory.floor);
    else {
      factory={route:factoryRoute(),index:0};
      mode='escape';progressionEnabled=true;
      if(weaponIdx!==PISTOL_SLOT)craftedWeapon=weaponIdx;
    }
    const destination=adminDestination(factory.route,factory.index,shop);
    factory.index=destination.index;
    // An off-route visit replaces only the active view, not the current run's route.
    factory.adminPlan=destination.plan===factory.route[destination.index]?null:destination;
    const floor=loadWorkshop();
    floor.entry.setOpen(0);
    floor.phase='search'; // Admin enters the production room, bypassing tutorial/lift.
    adminSpawn(floor,nearBear);
    waveActive=false;waveBreakT=0;toSpawn=0;combo=comboT=0;
    loadingStepEl.textContent='Подготовка цеха и роботов…';
    loadingBarEl.style.width='30%';
    const warm=()=>{
      if(!prepareFactoryEnemies(floor)){
        const fraction=(floor.enemyPrepIndex??0)/(ENEMY_PREP_STEPS+REMAINS_PREP_STEPS);
        loadingBarEl.style.width=Math.min(99,30+Math.round(fraction*69))+'%';
        requestAnimationFrame(warm);return;
      }
      if(newRun){
        workshopPrebuilt=true;startGame(false);
        adminSpawn(floor,nearBear);
      }
      recordFloor();updateWeaponSlots();
      loadingBarEl.style.width='100%';
      loadingScreen.classList.add('hidden');
      adminTeleportPending=false;state='paused';
      if(typeof Music!=='undefined'&&!Music.started){Music.start();Music.pause();}
      if(document.pointerLockElement===container)resumeGame();
      else {
        pauseScreen.classList.remove('hidden');
        pauseHint.textContent='Цех готов. Кликни, чтобы продолжить';
      }
      updateMission(floor);updateHud(0);
      showBanner('ТЕЛЕПОРТ: '+shop.name.toUpperCase());
    };
    requestAnimationFrame(warm);
  }));
  return true;
}

function adminRewardCatalog(data) {
  const result=[];
  const add=(card,kind,category,source='')=>result.push({card,kind,category,source,name:card.name});
  for(const [key,boss] of Object.entries(data.bosses)){
    for(const card of boss?.items??[])add(card,'item','item',boss.name??key);
  }
  for(const card of data.traits)add(card,'trait','trait');
  for(const machine of Object.values(data.machines))for(const card of machine.effects)add(card,'effect','machine',machine.name);
  // Individual concrete modifiers retain min/max and every action parameter
  // from settings.json, even when they came from a multi-effect card.
  const variants=new Map(), subjects=new Set();
  for(const {card} of result)for(const effect of card.effects){
    const key=JSON.stringify(effect);
    if(!variants.has(key))variants.set(key,effect);
    subjects.add(effect.effect_subject);
  }
  for(const subject of data.effects)if(!subjects.has(subject.id)){
    const effect={effect_subject:subject.id,effect_value:'+1'};
    variants.set(JSON.stringify(effect),effect);
  }
  for(const effect of variants.values()){
    const subject=data.subjects.get(effect.effect_subject);
    add({name:subject.name+' · '+displayEffect(effect),desc:subject.desc,effects:[effect]},'effect','effect',effect.effect_subject);
  }
  return result;
}

function adminRewardProblem(entry) {
  if (!entry)return 'Выбери награду';
  const {card,kind}=entry;
  if(kind!=='effect'&&progress.seen.has(card.id))return 'Уже получено';
  const actions=card.effects.map(e=>e.effect_subject);
  if(actions.includes('start_trial')&&(!factory||factory.floor.trial))return 'Испытание доступно в цехе без другого испытания';
  if(actions.includes('remove_negative_item')&&!progress.entries.some(e=>e.kind==='item'&&e.card.positive===false))return 'Нет отрицательных предметов';
  if(actions.includes('remove_weapon')&&!WEAPONS.some((_,i)=>weaponAvailable(i)))return 'Нет доступного оружия';
  return '';
}

function adminGrant(entry,selection) {
  const problem=adminRewardProblem(entry);
  if(problem)return {ok:false,message:problem};
  const {card,kind}=entry, actions=card.effects.map(e=>e.effect_subject);
  progressionEnabled=true;
  if(actions.includes('remove_negative_item')){
    const choices=progress.entries.filter(e=>e.kind==='item'&&e.card.positive===false);
    const chosen=choices[selection];
    if(!chosen)return {ok:false,message:'Выбери предмет'};
    shredItem(chosen);return {ok:true,message:'Удалён: '+chosen.card.name};
  }
  if(actions.includes('remove_weapon')&&(!Number.isInteger(selection)||!weaponAvailable(selection)))
    return {ok:false,message:'Выбери оружие'};
  // Standard random reward opens its own dialog. Close the admin modal and
  // use the ordinary playing-state reward flow so its buttons work.
  if(actions.includes('random_item')||actions.includes('random_effect')){
    adminDialog.close();state='paused';resumeGame();
    grantReward(card,kind,selection);
    return {ok:true,message:'Случайная награда',closed:true};
  }
  grantReward(card,kind,selection);
  updateHud(0);
  return {ok:true,message:'Принято: '+card.name};
}
