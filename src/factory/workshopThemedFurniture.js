'use strict';

// Each shop has a signature machine, work furniture and a supply unit. The
// original large production islands remain, these are additional silhouettes.
const WORKSHOP_THEMES = {
  paint:   ['mix','paint','cabinet'],
  assemble:['jig','part','rack'],
  fire:    ['ladle','ingot','trolley'],
  disc:    ['grinder','disc','rack'],
  arc:     ['welder','gas','trolley'],
  melt:    ['mold','mold','rack'],
  slam:    ['die','mold','trolley'],
  block:   ['sealer','carton','rack'],
  salvo:   ['pallet','carton','rack'],
  ring:    ['switchgear','coil','rack'],
  ice:     ['chiller','coolant','trolley'],
  pull:    ['sorter','scrap','trolley'],
  jam:     ['scope','pcb','rack'],
  beam:    ['target','sample','cabinet'],
  acid:    ['hood','chemical','rack'],
  heal:    ['motor','motor','trolley'],
  lane:    ['dispatch','carton','trolley'],
  scan:    ['gauge','sample','rack'],
  bounce:  ['vending','snack','sofa'],
};

function buildThemedFurniture(kit,shop,index,x,z,w,d) {
  const [signature,stockKind,storage]=WORKSHOP_THEMES[shop.skill];
  const p=workshopPropParts(kit,shop,x,z,w,d);
  const {body,detail,tube,ring,front,top,led,cabinet,bench,rack,trolley,console,stock,
    ink,frame,steel,base,black,neon,pink,cream}=p;
  const variant=index%4;
  if(shop.skill==='bounce') {
    if(variant===0){ // Strawberry milk and candy dispenser
      const h=2.48;
      body(pink,0,h*.5,0,.91,h,.91);
      body(cream,0,1.73,.46,.74,1.13,.05);
      detail(0x792950,0,1.73,.496,.62,.92,.025);
      for(let j=0;j<3;j++)for(let i=0;i<3;i++)
        detail([0xeaaaac,0xe3b7dc,0xf5c1e3][(j+i)%3],(i-1)*.18,1.42+j*.30,.516,.13,.19,.018);
      front(ink,0,.63,.55,.24,false,.495); led(2.30); top(h,cream);
      return h;
    }
    if(variant===1){const h=.95;bench(h);for(let i=0;i<3;i++)tube(i===1?cream:pink,(i-1)*.21,h+.15,0,.28,.30);return h+.30;}
    if(variant===2){ // Ice cream chest
      const h=1.26;cabinet(h,1);body(cream,0,h+.075,0,.96,.15,.96);
      for(const u of [-.24,.24])detail(0xdd7dad,u,h+.16,0,.44,.03,.81);
      return h+.18;
    }
    const h=1.18;cabinet(h,2);for(let i=0;i<3;i++)body(i%2?cream:pink,(i-1)*.28,h+.18,0,.22,.36,.25);
    return h+.36;
  }
  if(variant===1) { // A human-height work surface with shop-specific tools.
    const h=bench(1.38);
    for(let i=0;i<4;i++)stock(stockKind,-.34+i*.22,h,-.14,i,.84);
    if (['jam','beam','scan','ring','lane','acid'].includes(shop.skill)) console(h,.50);
    else {
      body(ink,.27,h+.10,.20,.32,.20,.30);
      detail(steel,.27,h+.25,.20,.25,.10,.21);
      detail(steel,.27,h+.37,.20,.10,.16,.12);
    }
    return h+.52;
  }
  if(variant===2) {
    if(storage==='rack'){
      const h=rack(2.28);
      for(const sy of [.30,1.16])for(let i=0;i<4;i++)stock(stockKind,(i-1.5)*.24,sy,0,i,1.1);
      return h;
    }
    if(storage==='cabinet'){const h=cabinet(2.08,4);led(h-.22);return h;}
    const h=trolley(.96);
    for(let i=0;i<4;i++)stock(stockKind,(i%2-.5)*.43,h,(Math.floor(i/2)-.5)*.44,i,1.3);
    return 2.0;
  }
  if(variant===3) { // Mobile tool cabinet, low staging table or stock bin.
    const h=shop.skill==='salvo'||shop.skill==='block'?1.18:1.42;
    cabinet(h,shop.skill==='pull'?2:3);
    for(let i=0;i<3;i++)stock(stockKind,(i-1)*.26,h,-.05,i,.78);
    return h+.72;
  }
  switch(signature){
    case 'mix': {
      const h=bench(1.30);
      for(let i=0;i<3;i++)stock('paint',-.32+i*.24,h,.12,i,1.35);
      body(frame,.34,h+.53,-.19,.20,1.06,.22);
      body(steel,.15,h+1.00,-.19,.42,.18,.24);
      tube(steel,.04,h+.64,-.19,.15,.62);
      tube(neon,.04,h+.28,-.19,.66,.11);
      return h+1.10;
    }
    case 'jig': {
      const h=bench(1.24);
      body(steel,0,h+.13,0,.66,.26,.54);
      for(const s of [-1,1]){body(frame,s*.22,h+.39,0,.15,.50,.40);tube(steel,s*.12,h+.39,0,.15,.38,0,Math.PI/2);}
      body(base,0,h+.48,-.22,.25,.26,.15);
      for(let i=0;i<3;i++)stock('part',(i-1)*.25,h,.32,i,.8);
      return h+.65;
    }
    case 'ladle': {
      const h=trolley(.63);
      kit.taper(frame,x,h+.68,z,w*.63,1.34,d*.71,latheEquipmentMaterial(),Math.PI);
      tube(steel,0,h+1.34,0,Math.min(w,d)*.58,.14);
      tube(0xf37c39,0,h+1.42,0,Math.min(w,d)*.45,.05,0,0,true);
      for(const s of [-1,1]){
        body(steel,s*.29,h+.65,0,.20,.27,.25);
        body(steel,s*.38,h+.65,0,.10,.45,.20);
      }
      return h+1.48;
    }
    case 'grinder': {
      const h=bench(1.25);
      body(frame,0,h+.22,-.10,.66,.44,.53);
      for(const s of [-1,1]){
        tube(steel,s*.31,h+.67,-.10,.96,.31,Math.PI/2);
        tube(black,s*.31,h+.67,.08,.78,.045,Math.PI/2);
        ring(neon,s*.31,h+.67,.10,.63,true);
      }
      return h+1.20;
    }
    case 'welder': {
      const h=bench(1.26);
      body(black,-.17,h+.34,-.16,.41,.68,.44);
      front(neon,-.17,h+.52,.30,.07,true,.06);
      for(let i=0;i<2;i++)stock('gas',.25+i*.12,h,-.13,i,1.15);
      body(steel,0,h+.12,.21,.65,.24,.18);
      return h+1.12;
    }
    case 'mold': case 'die': {
      const h=bench(1.26);
      for(const u of [-.24,.24]){
        body(frame,u,h+.29,0,.40,.58,.61);
        tube(ink,u,h+.60,0,.65,.065);
        for(const v of [-.29,.29])tube(steel,u,h+.64,v,.15,.12);
      }
      if(signature==='die')body(steel,0,h+.82,-.21,.80,.23,.22);
      return h+.95;
    }
    case 'sealer': case 'dispatch': {
      const h=bench(1.26);
      for(let i=0;i<6;i++)tube(steel,0,h+.13,(i-2.5)*.13,.20,w*.87,0,Math.PI/2);
      if(signature==='sealer'){
        for(const u of [-.31,.31])body(frame,u,h+.50,0,.12,.95,.23);
        body(frame,0,h+.95,0,.75,.22,.28);
        tube(neon,0,h+.70,.02,.36,.20,Math.PI/2);
      }else console(h,.85);
      stock('carton',.02,h+.23,.30,1,1.4);
      return h+1.07;
    }
    case 'pallet': {
      const h=.23;
      for(let i=0;i<5;i++)body(0x766651,(i-2)*.19,h*.5,0,.16,h,.94);
      for(let j=0;j<2;j++)for(let i=0;i<3;i++)body(0xa78865,(i-1)*.30,h+.30+j*.62,0,.28,.58,.76);
      front(neon,0,h+1.05,.55,.055,true,.393);return h+1.24;
    }
    case 'switchgear': case 'chiller': {
      const h=2.64;cabinet(h,1);
      for(const u of [-.27,.27]){
        body(ink,u,1.62,.477,.37,1.37,.025);
        if(signature==='chiller'){
          tube(steel,u,1.65,.50,.72,.10,Math.PI/2);
          for(let i=0;i<4;i++)detail(black,u,1.36+i*.18,.527,.30,.055,.012);
        }else for(let i=0;i<3;i++)detail(i===1?neon:steel,u,1.24+i*.36,.51,.22,.19,.02,i===1);
      }
      led(2.34);return h;
    }
    case 'sorter': {
      const h=1.58;trolley(.70);
      for(const v of [-.40,.40])body(frame,0,1.12,v,.93,.84,.12);
      for(const u of [-.43,0,.43])body(frame,u,1.12,0,.08,.84,.77);
      for(let i=0;i<4;i++)stock('scrap',(i%2-.5)*.44,.78,(Math.floor(i/2)-.5)*.34,i,1.4);
      return h;
    }
    case 'scope': case 'gauge': {
      const h=bench(1.36);
      body(frame,-.22,h+.32,-.17,.43,.64,.34);
      detail(ink,-.22,h+.37,.012,.34,.43,.018);
      if(signature==='scope'){
        for(let i=0;i<5;i++)detail(neon,-.34+i*.06,h+.35+(i%2)*.12,.025,.048,.045,.009,true);
        stock('pcb',.22,h,.20,1,1.6);
      }else{
        body(steel,.24,h+.10,.07,.35,.20,.48);
        body(frame,.24,h+.68,-.11,.12,1.16,.12);
        body(steel,.24,h+1.20,.04,.30,.16,.40);
        tube(neon,.24,h+.80,.17,.13,.65);
      }
      return signature==='gauge'?h+1.28:h+.67;
    }
    case 'target': {
      const h=1.12;cabinet(h,2);
      body(frame,0,h+.63,0,.18,1.26,.18);
      tube(steel,0,h+1.38,0,1.54,.20,Math.PI/2);
      tube(black,0,h+1.38,.05,1.29,.07,Math.PI/2);
      ring(neon,0,h+1.38,.08,1.1,true);
      tube(neon,0,h+1.38,.11,.32,.05,Math.PI/2,0,true);
      return h+2.17;
    }
    case 'hood': {
      const h=bench(1.27);
      for(const u of [-.43,.43])body(frame,u,h+.65,0,.10,1.30,.90);
      body(ink,0,h+.65,-.42,.84,1.30,.10);
      body(frame,0,h+1.32,0,.95,.25,.94);
      for(let i=0;i<3;i++)stock('chemical',(i-1)*.24,h,-.08,i,1.1);
      front(neon,0,h+1.32,.67,.06,true,.485);
      return h+1.45;
    }
    case 'motor': {
      const h=bench(1.25);
      tube(steel,0,h+.62,0,1.24,w*.62,0,Math.PI/2);
      for(let i=0;i<5;i++)tube(frame,(i-2)*.13,h+.62,0,1.31,.07,0,Math.PI/2);
      tube(ink,.37,h+.62,0,.58,.24,0,Math.PI/2);
      tube(neon,.37,h+.62,0,.20,.38,0,Math.PI/2);
      return h+1.29;
    }
  }
  throw Error('Unsupported workshop equipment '+signature);
}
