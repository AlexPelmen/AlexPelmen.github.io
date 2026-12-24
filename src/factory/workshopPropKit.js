'use strict';

// Shared static equipment parts. The same bevel profiles, enamel and bolt
// meshes as the lathe, never per-room geometry or per-prop materials.
const WORKSHOP_PROP_PALETTE = { ink:0x303346, frame:0x505872, steel:0x97a4b8, base:0x62697c, black:0x323946 };

function themedMachineKit(kit, shop) {
  const metal=latheEquipmentMaterial();
  const tint=c=>{
    const col=new THREE.Color(c);
    // Keep colored hazard markings, painted stock and hot metal recognizable.
    if (Math.max(col.r,col.g,col.b)-Math.min(col.r,col.g,col.b)<.37)
      col.lerp(new THREE.Color(0x51566d),.28);
    return col.getHex();
  };
  const themed={...kit};
  themed.box=(c,x,y,z,w,h,d,mat=false,rx=0,ry=0,rz=0)=>{
    if (mat) return kit.box(c,x,y,z,w,h,d,mat,rx,ry,rz);
    if (!rx&&!ry&&!rz&&Math.min(w,h,d)>.27) {
      const worn=Math.abs(Math.round(x*13+z*17+y*31))%13===0;
      return workshopSteelPart(kit,metal,tint(c),x,y,z,w,h,d,worn?'notched':'straight',x<0?-1:1,'equipment');
    }
    kit.box(tint(c),x,y,z,w,h,d,metal,rx,ry,rz);
  };
  for (const shape of ['tube','ball','taper','ring']) {
    themed[shape]=(c,x,y,z,w,h,d,mat=false,rx=0,ry=0,rz=0)=>
      kit[shape](mat?c:tint(c),x,y,z,w,h,d,mat||metal,rx,ry,rz);
  }
  return themed;
}

function workshopPropParts(kit,shop,x,z,w,d) {
  const {ink,frame,steel,base,black}=WORKSHOP_PROP_PALETTE;
  const neon=shop.color, metal=latheEquipmentMaterial(), rest=shop.skill==='bounce';
  const pink=0xb75f94, cream=0xe8a9ce;
  const body=(c,u,y,v,sx,sy,sz)=>{
    const bw=sx*w,bd=sz*d;
    if(rest){
      if(Math.min(bw,sy,bd)>.24)return workshopSteelPart(kit,getFactoryResources().softSolid,c,x+u*w,y,z+v*d,bw,sy,bd,'straight',1,'equipment');
      return kit.soft.box(c,x+u*w,y,z+v*d,bw,sy,bd);
    }
    if (Math.min(bw,sy,bd)>.24) {
      const wear=Math.abs(Math.round(x*13+z*17+u*31+y*43))%9===0;
      workshopSteelPart(kit,metal,c,x+u*w,y,z+v*d,bw,sy,bd,wear?'notched':'straight',u<0?-1:1,'equipment');
    } else kit.box(c,x+u*w,y,z+v*d,bw,sy,bd,metal);
  };
  const detail=(c,u,y,v,sx,sy,sz,glow=false,rx=0,ry=0,rz=0)=>
    kit.box(c,x+u*w,y,z+v*d,sx*w,sy,sz*d,glow,rx,ry,rz);
  const tube=(c,u,y,v,diameter,length,rx=0,rz=0,glow=false)=>
    kit.tube(c,x+u*w,y,z+v*d,diameter,length,diameter,glow,rx,0,rz);
  const ring=(c,u,y,v,diameter,glow=false,rx=0)=>
    kit.ring(c,x+u*w,y,z+v*d,diameter,diameter,diameter*.40,glow,rx);
  const front=(c,u,y,sx,sy=.065,glow=false,v=.488)=>detail(c,u,y,v,sx,sy,.018,glow);
  const plinth=()=>body(rest?pink:ink,0,.12,0,.91,.24,.89);
  const top=(h,tint=rest?cream:frame)=>body(tint,0,h-.065,0,.98,.13,.98);
  const led=(y,u=0,width=.45)=>front(neon,u,y,width,.055,true,.496);
  function cabinet(h=1.42, drawers=3) {
    plinth();
    body(rest?pink:base,0,(h+.08)*.5,0,.91,h-.40,.90);
    for(let i=0;i<drawers;i++){
      const dh=(h-.40)/drawers, y=.23+dh*(i+.5);
      body(rest?cream:frame,0,y,.463,.84,dh-.055,.035);
      front(ink,0,y+.045,.22,.07);
      if(i===drawers-1) led(y-dh*.23);
    }
    for(const side of [-1,1]){
      body(rest?cream:frame,side*.457,h*.55,0,.035,h*.56,.73);
      if(!rest){
        for(let i=0;i<3;i++)detail(ink,side*.479,h*.57+i*.095,0,.009,.038,.39);
        detail(neon,side*.480,h*.36,0,.009,.055,.31,true);
      }
    }
    top(h);
    if(!rest) addLatheFasteners(kit,x,z,w,d,h);
    return h;
  }
  function bench(h=1.36) {
    const color=rest?pink:frame;
    for(const s of [-1,1]) {
      body(color,s*.38,(h-.16)/2,0,.20,h-.16,.86);
      body(ink,s*.38,.10,0,.23,.20,.93);
      body(rest?cream:base,s*.480,h*.54,0,.025,h*.56,.66);
      if(!rest)detail(ink,s*.498,h*.66,0,.009,.075,.36);
    }
    body(base,0,.26,-.32,.66,.14,.12);
    body(base,0,h-.30,-.34,.73,.32,.14);
    top(h);
    led(h-.19);
    if(!rest) addLatheFasteners(kit,x,z,w,d,h);
    return h;
  }
  function rack(h=2.25) {
    for(const u of [-.45,.45]) for(const v of [-.43,.43]){
      body(rest?pink:frame,u,h*.5,v,.075,h,.075);
    }
    for(const y of [.23,h*.48,h-.10]) body(rest?cream:base,0,y,0,.88,.13,.88);
    led(h-.20);
    return h;
  }
  function trolley(h=1.05) {
    body(frame,0,.28,0,.94,.18,.92);
    for(const u of [-.34,.34])for(const v of [-.32,.32])
      tube(ink,u,.16,v,.30,.15,0,Math.PI/2);
    body(base,0,h-.08,0,.91,.16,.89);
    for(const u of [-.40,.40]) body(frame,u,(h+.27)/2,0,.08,h-.37,.82);
    led(h-.23);
    return h;
  }
  function console(y,h=.56) {
    body(ink,.22,y+h*.5,-.21,.38,h,.32);
    detail(frame,.22,y+h*.63,-.038,.33,h*.55,.018);
    detail(neon,.22,y+h*.72,-.025,.23,.075,.008,true);
    for(let i=0;i<3;i++)detail(i===0?neon:steel,.12+i*.10,y+h*.40,-.020,.035,.065,.012,i===0);
  }
  function stock(kind,u,y,v,k=0,size=1) {
    const dia=(.27+.055*(k%3))*size;
    switch(kind){
      case 'paint': case 'chemical': case 'coolant': {
        const c=kind==='paint'?[0xc55d86,0xb38a5b,0x557ca8,0x8db8aa][k%4]:kind==='chemical'?0x748e66:0x7198b0;
        const h=(.38+.10*(k%3))*size;
        tube(c,u,y+h*.5,v,dia*1.35,h);
        tube(steel,u,y+h+.035,v,dia*1.40,.07);
        detail(kind==='paint'?neon:0xb6c4ce,u,y+h*.55,v+dia*.69/d,dia*.49/w,.10,.018);
        break;
      }
      case 'disc': case 'coil': {
        const a=kind==='coil'?0xae8059:steel;
        tube(a,u,y+dia*.85,v,dia*1.7,.24*size,Math.PI/2);
        tube(ink,u,y+dia*.85,v+.13*size/d,dia*.57,.035,Math.PI/2);
        break;
      }
      case 'carton': case 'mold': case 'ingot': case 'pcb': case 'scrap': case 'sample': {
        const col={carton:0xb38b62,mold:0x626d7a,ingot:0xb6b8bf,pcb:0x375e56,scrap:0x737f8c,sample:0x8996a9}[kind];
        const dy=kind==='pcb'?.08:kind==='ingot'?.18:.27+.06*(k%3);
        const sy=dy*size, sx=(.40+.05*(k%2))*size/w,sz=.41*size/d;
        body(col,u,y+sy*.5,v,sx,sy,sz);
        if(kind==='pcb'){
          detail(0x253642,u,y+sy+.027,v,.52*sx,.054,.56*sz);
          for(const s of [-1,1])detail(steel,u+s*sx*.33,y+sy+.012,v,.10*sx,.022,.78*sz);
        } else detail(kind==='carton'?0xe2c69a:ink,u,y+sy*.60,v+sz*.52,sx*.63,.06,.02);
        break;
      }
      case 'gas': {
        const h=.70*size;
        tube(k%2?0x677c83:0x945f55,u,y+h*.5,v,dia,h);
        tube(steel,u,y+h+.08,v,dia*.50,.16);
        tube(neon,u,y+h*.76,v,dia*1.04,.055);
        break;
      }
      case 'motor': case 'part':
      default: {
        tube(kind==='motor'?frame:steel,u,y+dia*.62,v,dia*1.24,.42*size,Math.PI/2);
        tube(ink,u,y+dia*.62,v+.23*size/d,dia*.82,.045,Math.PI/2);
        break;
      }
    }
  }
  return {body,detail,tube,ring,front,plinth,top,led,cabinet,bench,rack,trolley,console,stock,ink,frame,steel,base,black,neon,pink,cream};
}
