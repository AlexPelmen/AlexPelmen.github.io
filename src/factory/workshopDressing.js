'use strict';

// Temporary, loading-only grid for dressing placement. It protects the same
// 2.6m boss clearance as navigation without constructing a new graph for
// every furniture candidate. The real navigation grid is built once, later.
function workshopPlacementGuard(radius=2.6) {
  const size=59, cells=size*size, blocked=new Uint8Array(cells);
  const queue=new Uint16Array(cells), visited=new Uint8Array(cells);
  const id=(x,z)=>(z+29)*size+x+29;
  let open=cells;
  for(let z=-29;z<=29;z++)for(let x=-29;x<=29;x++){
    if(CFG.arenaHalf-Math.max(Math.abs(x),Math.abs(z))<radius){blocked[id(x,z)]=1;open--;}
  }
  function mark(c,change) {
    for(let z=Math.max(-29,Math.floor(c.minZ-radius));z<=Math.min(29,Math.ceil(c.maxZ+radius));z++)
      for(let x=Math.max(-29,Math.floor(c.minX-radius));x<=Math.min(29,Math.ceil(c.maxX+radius));x++){
        const dx=x-Math.max(c.minX,Math.min(x,c.maxX)), dz=z-Math.max(c.minZ,Math.min(z,c.maxZ));
        if(dx*dx+dz*dz>=radius*radius)continue;
        const i=id(x,z);
        const was=blocked[i];blocked[i]+=change;
        if(!was&&blocked[i])open--;else if(was&&!blocked[i])open++;
      }
  }
  for(const c of crateAABBs)mark(c,1);
  function nearest(x,z){
    let result=-1,best=Infinity;
    for(let i=0;i<cells;i++){
      if(blocked[i])continue;
      const dx=i%size-29-x,dz=Math.floor(i/size)-29-z,d=dx*dx+dz*dz;
      if(d<best){best=d;result=i;}
    }
    return result;
  }
  function flood(){
    visited.fill(0);
    const start=nearest(0,26),end=nearest(0,-26);
    if(start<0||end<0)return {count:0,path:false,fraction:0};
    let read=0,write=1;queue[0]=start;visited[start]=1;
    function put(i){if(i>=0&&i<cells&&!blocked[i]&&!visited[i]){visited[i]=1;queue[write++]=i;}}
    while(read<write){
      const i=queue[read++],col=i%size;
      if(col>0)put(i-1);if(col<size-1)put(i+1);put(i-size);put(i+size);
    }
    return {count:write,path:!!visited[end],fraction:write/Math.max(1,open)};
  }
  const initial=flood();
  return {
    reserve(x,z,w,d){
      const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2};
      mark(c,1);
      const next=flood();
      if((!initial.path||next.path)&&next.fraction>=initial.fraction*.87&&next.count>=initial.count*.64)return true;
      mark(c,-1);return false;
    },
  };
}

function workshopDressingSite(x,z,w,d,gap=2.0) {
  if(Math.abs(x)+w/2>26.4 || Math.abs(z)+d/2>26.4) return false;
  if(Math.abs(x)<8 && Math.abs(z)>19) return false;
  return crateAABBs.every(c=>{
    const perimeter=(c.maxX-c.minX>25 && Math.abs(c.minZ+c.maxZ)>58) ||
      (c.maxZ-c.minZ>25 && Math.abs(c.minX+c.maxX)>58);
    const distance=perimeter ? .85 : c.rewardApproach ? Math.max(gap,3.8) : gap;
    return x+w/2+distance<=c.minX || x-w/2-distance>=c.maxX ||
      z+d/2+distance<=c.minZ || z-d/2-distance>=c.maxZ;
  });
}

function dressOtherWorkshop(floor) {
  const {kit,plan}=floor,{shop}=plan;
  if(!WORKSHOP_THEMES[shop.skill])return;
  const rest=shop.skill==='bounce', theme=WORKSHOP_THEMES[shop.skill];
  if(!rest) addLatheCornerPipes(kit,shop.color);
  const guard=workshopPlacementGuard();
  // Partial partitions go in first, so their shelf space isn't lost to
  // furniture; they aren't allowed to seal off a playable aisle.
  let count=0;
  if(!rest){
    const candidates=[
      [-19,-13,'z',4.7,1,3.25],[19,13,'z',4.7,-1,3.5],
      [-20,13,'z',4.7,1,3.45],[20,-13,'z',4.7,-1,3.35],
      [-14,25,'x',4.5,-1,3.45],[14,-25,'x',4.5,1,3.5],
      [-14,-25,'x',4.5,1,3.25],[14,25,'x',4.5,-1,3.45],
      [-25,0,'z',4.5,1,3.35],[25,0,'z',4.5,-1,3.55],
      [-16,7,'x',4.2,-1,3.5],[16,-7,'x',4.2,1,3.25],
      [-12,17,'x',3.8,-1,3.3],[12,-17,'x',3.8,1,3.4],
      [-24,-8,'z',3.7,1,3.45],[24,8,'z',3.7,-1,3.3],
    ];
    for (const [px,pz,axis,L,normal,H] of candidates) {
      if(count>=3)break;
      const x=px*plan.mirrorX,z=pz*plan.mirrorZ,face=normal*(axis==='z'?plan.mirrorX:plan.mirrorZ);
      const cx=x+(axis==='z'?face*.29:0),cz=z+(axis==='x'?face*.29:0);
      const w=axis==='z'?1.12:L+.04,d=axis==='x'?1.12:L+.04;
      if(!workshopDressingSite(cx,cz,w,d,1.8)||!guard.reserve(cx,cz,w,d))continue;
      count+=addLathePartitions(kit,{shop,mirrorX:1,mirrorZ:1,offset:0},
        [[x,z,axis,L,face,H]],(sx,sy,sz,i)=>{
          workshopPropParts(kit,shop,sx,sz,1,1).stock(theme[1],0,sy,0,i,.85);
        });
    }
  }
  floor.partitionCount=count;

  const footprints=[], candidates=[
    [-12,-12],[12,12],[-12,12],[12,-12],
    [-23,-19],[23,19],[-23,19],[23,-19],
    [-16,-4],[16,4],[-23,-4],[23,4],[-14,-21],[14,21],
    [-14,21],[14,-21],[-23,10],[23,-10],
    [-10,-15],[10,15],[-10,15],[10,-15],
    [-18,0],[18,0],[-13,-7],[13,7],
    [-9,23],[9,-23],[-9,-23],[9,23],
    [-23,-24],[23,24],[-23,24],[23,-24],
    [-24,-1],[24,1],[-24,14],[24,-14],[-18,-23],[18,23],[-18,23],[18,-23],
  ];
  const limit=rest?6:9;
  for(const gap of [2.05,1.0]) for(const [px,pz] of candidates){
    if(footprints.length>=limit)break;
    const i=footprints.length, x=px*plan.mirrorX, z=pz*plan.mirrorZ;
    const [w,d]=[[3.65,2.85],[3.25,2.40],[3.05,2.38],[2.65,2.28]][i%4];
    if(!workshopDressingSite(x,z,w,d,gap)||!guard.reserve(x,z,w,d))continue;
    const h=buildThemedFurniture(kit,shop,i,x,z,w,d);
    const top=addWorkshopFurnitureCollision(kit,shop,i,x,z,w,d,h);
    footprints.push({x,z,w,d,h,top,kind:theme[0]+':'+i%4});
  }
  floor.themeFurniture=footprints;
  if(rest) return;

  let debris=0;
  for (const [j,p] of footprints.entries()) {
    for(const side of [-1,1]){
      const x=p.x+side*(p.w*.5+.52),z=p.z+(j%3-1)*.52;
      if (Math.abs(x)>27.7 || Math.abs(z)>27.7 ||
          crateAABBs.some(c=>x+.25>c.minX&&x-.25<c.maxX&&z+.25>c.minZ&&z-.25<c.maxZ)) continue;
      workshopPropParts(kit,shop,x,z,1,1).stock(theme[1],0,.01,0,j,.62);
      debris++;
    }
  }
  floor.debrisCount=debris;
}


// Stand on the actual tabletop, not on an invisible box above little tools.
// Large fixed heads use a second nested proxy, loose stock is decorative.
function addWorkshopFurnitureCollision(kit,shop,index,x,z,w,d,h){
  const variant=index%4,kind=WORKSHOP_THEMES[shop.skill][0];
  const mark=(cx,cz,bw,bd,height,wall=false)=>{
    kit.collider(cx,cz,bw,bd,height,wall);
    crateAABBs[crateAABBs.length-1].dressingOwner=index;
  };
  if(shop.skill==='bounce'){
    const top=[2.48,.95,1.44,1.18][variant];
    mark(x,z,w,d,top);return top;
  }
  if(variant!==0){
    const storage=WORKSHOP_THEMES[shop.skill][2];
    const top=variant===1?1.38:variant===2?(storage==='rack'?2.28:storage==='cabinet'?2.08:.96):
      (shop.skill==='salvo'||shop.skill==='block'?1.18:1.42);
    mark(x,z,w,d,top);return top;
  }
  const tops={mix:1.30,jig:1.24,ladle:.63,grinder:1.25,welder:1.26,
    mold:1.26,die:1.26,sealer:1.49,dispatch:1.49,pallet:1.47,switchgear:2.64,chiller:2.64,
    sorter:1.58,scope:1.36,gauge:1.36,target:1.12,hood:2.72,motor:1.25};
  const top=tops[kind];
  mark(x,z,w,d,top);
  const fixed={
    mix:[.26,-.19,.40,.25,2.4],jig:[0,0,.66,.54,1.89],ladle:[0,0,.69,.74,2.11],
    grinder:[0,-.10,.86,.54,2.45],welder:[-.17,-.16,.41,.44,1.94],
    mold:[0,0,.89,.61,1.86],die:[0,0,.89,.61,1.86],scope:[-.22,-.17,.43,.34,2.03],
    gauge:[.24,-.11,.22,.38,2.64],target:[0,0,.43,.18,3.29],motor:[0,0,.76,.53,2.54],
  }[kind];
  if(fixed){
    const [u,v,bw,bd,height]=fixed;
    mark(x+u*w,z+v*d,bw*w,bd*d,height,height>3.1);
  }
  return top;
}

function finishOtherWorkshopLighting(floor) {
  const {kit,plan}=floor;
  // Always 13 spotlights, even without progression or in the rest room.
  // Stable shader configuration, one shared fixture batch and scattering mesh.
  const accent=floor.station?.spotlight||addStationSpotlight(kit,plan.shop.color,0,0,false);
  // Reward models use brighter materials than the lathe. Avoid clipping
  // the surface color when the optional station sits inside a ceiling cone.
  accent.intensity=floor.station ? 1.45 : (plan.shop.skill==='bounce' ? .85 : 1.30);
  addCeilingLights(kit,scene,accent,plan.shop.color);
  floor.lightBeams=addWorkshopLightBeams(kit);
}
