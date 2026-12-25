'use strict';

const adminDialog=document.getElementById('admin-dialog');
const adminRoom=document.getElementById('admin-room');
const adminFilter=document.getElementById('admin-filter');
const adminSearch=document.getElementById('admin-search');
const adminList=document.getElementById('admin-list');
const adminDetail=document.getElementById('admin-detail');
const adminChoice=document.getElementById('admin-choice');
const adminAccept=document.getElementById('admin-accept');
const adminStatus=document.getElementById('admin-status');
const adminCount=document.getElementById('admin-count');
let adminEntries=[],adminVisible=[],adminOrigin='playing';
const ADMIN_CODE='ZAVODIK';
let adminCodePosition=0,adminLastKey=0;

function adminSelected() {return adminVisible[adminList.selectedIndex];}

function adminOption(select,label,value) {
  const item=document.createElement('option');
  item.textContent=label;item.value=String(value);select.append(item);
}

function refreshAdminRewards(keep=null) {
  const search=adminSearch.value.trim().toLocaleLowerCase('ru-RU');
  const category=adminFilter.value;
  adminVisible=adminEntries.filter(e=>{
    if(category!=='all'&&e.category!==category)return false;
    const names=e.card.effects.map(m=>(catalog.subjects.get(m.effect_subject)?.name??'')+' '+m.effect_subject+' '+displayEffect(m)).join(' ');
    return !search||[e.name,e.card.id,e.card.desc,e.source,names].join(' ').toLocaleLowerCase('ru-RU').includes(search);
  });
  const labels={item:'★',trait:'◆',machine:'⚙',effect:'+'};
  adminList.replaceChildren();
  for(const [i,e] of adminVisible.entries()){
    const obtained=e.kind!=='effect'&&progress.seen.has(e.card.id);
    adminOption(adminList,labels[e.category]+' '+e.name+(obtained?'  ✓':'')+(e.source&&e.category!=='effect'?' · '+e.source:''),i);
  }
  adminCount.textContent=adminVisible.length+' результатов';
  adminList.selectedIndex=Math.max(0,adminVisible.indexOf(keep));
  showAdminReward();
}

function showAdminReward() {
  const entry=adminSelected();
  adminDetail.replaceChildren();adminChoice.replaceChildren();adminChoice.hidden=true;
  if(!entry){adminAccept.disabled=true;return;}
  const {card}=entry;
  rewardText(adminDetail,'h3',card.name);
  if(card.desc)rewardText(adminDetail,'p',card.desc);
  for(const effect of card.effects){
    const row=rewardText(adminDetail,'div','');
    row.className='admin-effect-line';
    const subject=catalog.subjects.get(effect.effect_subject);
    rewardText(row,'span',subject.name);
    rewardText(row,'strong',displayEffect(effect)+(effect.max!=null?' (макс. '+effect.max+')':''));
  }
  const actions=card.effects.map(e=>e.effect_subject);
  if(actions.includes('remove_negative_item')){
    const choices=progress.entries.filter(e=>e.kind==='item'&&e.card.positive===false);
    choices.forEach((e,i)=>adminOption(adminChoice,e.card.name,i));adminChoice.hidden=!choices.length;
  }else if(actions.includes('remove_weapon')){
    WEAPONS.forEach((w,i)=>{if(weaponAvailable(i))adminOption(adminChoice,w.name,i);});
    adminChoice.hidden=!adminChoice.options.length;
  }
  const problem=adminOrigin==='menu'?'Сначала выбери цех':adminRewardProblem(entry);
  adminAccept.disabled=!!problem;
  adminAccept.textContent=problem||'Принять';
}

function openAdmin() {
  if(adminDialog.open||!catalog||!['playing','paused','menu'].includes(state)||rewardDialog.open||latheDialog.open||
     factory&&['closing','ride','unseal'].includes(factory.floor.phase))return false;
  adminOrigin=state;
  if(adminOrigin==='playing')pauseGame();
  state='admin';
  pauseScreen.classList.add('hidden');
  for(const key in keys)keys[key]=false;
  firing=false;
  adminRoom.replaceChildren();
  for(const shop of SHOPS)adminOption(adminRoom,shop.name,shop.skill);
  if(factory)adminRoom.value=factory.floor.plan.shop.skill;
  adminEntries=adminRewardCatalog(catalog);
  adminSearch.value='';adminFilter.value='all';adminStatus.textContent='';
  document.getElementById('admin-current').textContent=factory?'Текущий цех: '+factory.floor.plan.shop.name:adminOrigin==='menu'?'Выбор тестового цеха':'Бесконечная арена';
  refreshAdminRewards();
  adminDialog.showModal();
  if(document.pointerLockElement)document.exitPointerLock();
  return true;
}

function closeAdmin() {
  if(!adminDialog.open)return;
  adminDialog.close();
  if(adminOrigin==='menu'){state='menu';return;}
  state='paused';pauseScreen.classList.remove('hidden');
  if(adminOrigin==='playing')requestLock();
}

adminDialog.addEventListener('cancel',e=>{e.preventDefault();closeAdmin();});
document.getElementById('admin-close').addEventListener('click',closeAdmin);
document.getElementById('admin-teleport').addEventListener('click',()=>{
  const shop=SHOPS.find(s=>s.skill===adminRoom.value);
  if(!adminTeleport(shop,false,adminOrigin==='menu'))adminStatus.textContent='Телепорт сейчас недоступен';
});
adminFilter.addEventListener('change',()=>refreshAdminRewards());
adminSearch.addEventListener('input',()=>refreshAdminRewards());
adminList.addEventListener('change',showAdminReward);
adminAccept.addEventListener('click',()=>{
  const entry=adminSelected(), selected=adminChoice.hidden?undefined:Number(adminChoice.value);
  const result=adminGrant(entry,selected);
  if(result.closed)return;
  adminStatus.textContent=result.message;
  refreshAdminRewards(entry);
});

// Physical keys work in both English and Russian keyboard layouts. Suppress
// the recognized sequence before the game's movement/weapon handlers see it.
window.addEventListener('keydown',e=>{
  if(adminDialog.open){
    e.stopImmediatePropagation();
    if(e.code==='Escape'){e.preventDefault();closeAdmin();}
    return;
  }
  if(!['playing','paused','menu'].includes(state)||rewardDialog.open||latheDialog.open||e.ctrlKey||e.altKey||e.metaKey||
     e.target?.closest?.('input,textarea,select,[contenteditable="true"]')){
    adminCodePosition=0;return;
  }
  if(e.repeat)return;
  const key=e.code.startsWith('Key')?e.code.slice(3):'';
  const now=performance.now();
  if(now-adminLastKey>5000)adminCodePosition=0;
  adminLastKey=now;
  if(key===ADMIN_CODE[adminCodePosition])adminCodePosition++;
  else adminCodePosition=key===ADMIN_CODE[0]?1:0;
  if(!adminCodePosition)return;
  e.stopImmediatePropagation();e.preventDefault();keys[e.code]=false;
  if(adminCodePosition===ADMIN_CODE.length){
    adminCodePosition=0;openAdmin();
  }
},true);
