'use strict';

// Static, climbable equipment for the lathe workshop. All main islands
// keep their original navigation footprint; their different tops are climbable.
const LATHE_ISLAND_HEIGHT = 2.8; // model-space reference
const LATHE_ISLAND_HEIGHTS = [2.55,1.42,1.42,1.42,2.38];
let swarfProfile, latheEquipmentMetal;

function latheEquipmentMaterial() {
  if (latheEquipmentMetal) return latheEquipmentMetal;
  const painted = workshopPaintedMetalMaterial();
  const material = painted.clone();
  material.color.setHex(0x585973);
  material.emissive.setHex(0x0d1018);
  material.onBeforeCompile = shader => {
    painted.onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('enamel.g * 0.30','enamel.g * 0.52');
    shader.fragmentShader = shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;',
      'vec3 totalEmissiveRadiance = emissive * vColor;');
  };
  retainGpuResources(material);
  latheEquipmentMetal = material;
  return material;
}

function latheSwarfGeometry() {
  if (swarfProfile) return swarfProfile;
  const points = [], indices = [];
  // A short angular ribbon curled into a shaving; no torus or high-poly helix.
  for (let i=0;i<=8;i++) {
    const t=i/8, a=t*Math.PI*2.35, r=.15+.32*t;
    for (const edge of [-1,1]) {
      const radius=r+edge*.075;
      points.push(Math.cos(a)*radius,.18*Math.sin(t*Math.PI)+edge*.04,Math.sin(a)*radius);
    }
    if (i<8) {
      const n=i*2;
      indices.push(n,n+2,n+1,n+1,n+2,n+3,n,n+1,n+2,n+1,n+3,n+2);
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  indexed.setIndex(indices);
  swarfProfile = indexed.toNonIndexed();
  swarfProfile.computeVertexNormals();
  swarfProfile.computeBoundingSphere();
  retainGpuResources(swarfProfile);
  return swarfProfile;
}

function latheSceneryParts(kit,x,z,w,d,accent,vertical=1) {
  const metal=latheEquipmentMaterial();
  const ink=0x303346, steel=0x97a4b8, frame=0x505872, green=0x495362;
  const body=(color,u,y,v,sx,sy,sz) => {
    const bw=sx*w, bh=sy*vertical, bd=sz*d;
    // Large silhouettes get real all-edge chamfers; small details remain boxes.
    // Rare notches are deterministic, with no change to the collision envelope.
    if (bw>.24 && bh>.20 && bd>.24) {
      const wear=Math.abs(Math.round(x*13+z*17+u*31+v*27+y*43))%7;
      workshopSteelPart(kit,metal,color,x+u*w,y*vertical,z+v*d,bw,bh,bd,
        wear===0?'notched':'straight',u<0?-1:1,'equipment');
    } else kit.box(color,x+u*w,y*vertical,z+v*d,bw,bh,bd,metal);
  };
  const part=(color,u,y,v,sx,sy,sz,glow=false,ry=0) =>
    kit.box(color,x+u*w,y*vertical,z+v*d,sx*w,sy*vertical,sz*d,glow,0,ry);
  const rod=(color,u,y,v,diameter,length,axisX=false) =>
    kit.tube(color,x+u*w,y*vertical,z+v*d,axisX?diameter*vertical:diameter,length,axisX?diameter:diameter*vertical,false,axisX?0:Math.PI/2,0,axisX?Math.PI/2:0);
  const plinth=() => body(ink,0,.12,0,.96,.24,.96);
  const cap=(color=frame,h=LATHE_ISLAND_HEIGHT) =>
    workshopSteelPart(kit,metal,color===steel?0x596275:color,x,(h-.10)*vertical,z,w,.20*vertical,d,
      Math.abs(Math.round(x+z))%3===0?'notched':'straight',1,'equipment');
  function cabinet(color,h=2.6) {
    plinth();
    body(color,0,(h+.24)/2,0,.94,h-.24,.96);
  }
  function drawers(color,y,first,last) {
    for (const side of [-1,1]) {
      for (let row=0;row<3;row++) {
        const v=(first+last)/2;
        const cy=y+row*.43;
        body(color,side*.475,cy,v,.035,.37,last-first);
        part(ink,side*.496,cy+.055,v,.018,.065,(last-first)*.31);
      }
    }
  }
  return {body,part,rod,plinth,cap,cabinet,drawers,ink,steel,frame,green,accent};
}

function buildLatheIsland(kit,shop,index,x,z,w,d) {
  const height=LATHE_ISLAND_HEIGHTS[index%LATHE_ISLAND_HEIGHTS.length];
  const vertical=height/LATHE_ISLAND_HEIGHT;
  const p=latheSceneryParts(kit,x,z,w,d,shop.color,vertical);
  const {body,part,rod,plinth,cap,cabinet,drawers,ink,steel,frame,green,accent}=p;
  const h=LATHE_ISLAND_HEIGHT;
  switch (index % 5) {
    case 0: { // Compact enclosed industrial lathe with an open inspection bay.
      cabinet(green,1.14);
      body(green,0,1.94,-.35,.96,1.58,.29);
      body(frame,0,1.94,.37,.96,1.58,.24);
      body(ink,0,1.73,0,.18,1.13,.49);
      for (const s of [-1,1]) {
        body(frame,s*.32,1.27,0,.13,.22,.48);
        rod(steel,s*.30,1.65,-.20,.95,.37);
        rod(ink,s*.30,1.65,-.165,.76,.18);
        rod(steel,s*.30,1.65,.04,.42,2.50);
        rod(frame,s*.30,1.65,.26,.80,.39);
        body(ink,s*.492,1.90,-.34,.025,.59,.19);
        part(0x7199a6,s*.507,2.05,-.34,.012,.22,.12);
        part(accent,s*.510,1.77,-.35,.01,.095,.026,true);
        body(frame,s*.46,2.52,0,.065,.16,.48);
        part(accent,s*.497,2.53,0,.012,.06,.43,true);
        body(frame,s*.474,.70,.14,.025,.66,.42);
        for (let n=0;n<3;n++) part(ink,s*.491,.55+n*.12,.21,.012,.050,.15);
        part(steel,s*.496,.92,.01,.016,.075,.09);
      }
      cap(frame);
      break;
    }
    case 1: { // Toolmaker's bench: drawer cabinets with caliper and cutting tools.
      cabinet(0x4b4c62);
      drawers(frame,.81,-.43,.04);
      for (const side of [-1,1]) {
        body(ink,side*.475,1.57,.26,.035,1.78,.40);
        part(steel,side*.497,1.54,.19,.018,.40,.045);
        body(frame,side*.469,2.45,0,.045,.18,.89);
        part(accent,side*.496,2.45,-.08,.014,.075,.56,true);
      }
      cap(steel);
      // Large low-profile silhouettes, not a pile of tiny meshes.
      part(0x394857,-.22,h+.035,-.19,.22,.07,.17);
      part(steel,-.22,h+.07,-.19,.025,.06,.13);
      for (const v of [-.245,-.135]) part(steel,-.18,h+.092,v,.12,.082,.025);
      for (const v of [.17,.29]) {
        part(steel,.23,h+.055,v,.20,.07,.034,false,.20);
        part(0x4d6470,.315,h+.095,v,.062,.115,.055,false,.20);
      }
      break;
    }
    case 2: { // Reinforced workbench with replaceable jaw blocks and a vice.
      cabinet(0x434b61,1.10);
      for (const u of [-.40,.40]) for (const v of [-.40,.40])
        body(frame,u,1.90,v,.14,1.52,.14);
      body(ink,0,1.79,0,.66,1.23,.73);
      for (const side of [-1,1]) {
        body(frame,side*.34,1.45,0,.08,.10,.72);
        body(steel,side*.36,2.40,.32,.16,.18,.28);
        // Vice jaw blocks sit in a recessed side tray, within the jump height.
        body(0x7c9a9b,side*.43,2.58,.23,.13,.30,.15);
        body(0x7c9a9b,side*.43,2.58,.39,.13,.30,.15);
        rod(steel,side*.43,2.35,.31,.16,.66);
      }
      cap(0x55566a);
      part(ink,0,h+.025,-.32,.42,.05,.22);
      for (let i=0;i<3;i++) part(steel,(i-1)*.12,h+.075,-.32,.08,.09,.16);
      // A low bench vice and its jaws, well within the top's silhouette.
      part(0x465c69,.24,h+.045,.22,.22,.09,.14);
      for (const v of [.18,.26]) part(0x8493a3,.24,h+.245,v,.18,.32,.045);
      part(ink,.24,h+.17,.22,.11,.23,.045);
      for (const side of [-1,1]) {
        body(frame,side*.438,2.47,0,.085,.16,.68);
        part(accent,side*.487,2.47,0,.015,.065,.39,true);
      }
      break;
    }
    case 3: { // Two tiers of locked portable toolboxes, flat on top.
      plinth();
      for (let level=0;level<2;level++) {
        const y=.24+level*1.18+.59;
        for (const v of [-.25,.25]) {
          body(level?0x50485c:0x434c64,0,y,v,.96,1.15,.49);
          for (const side of [-1,1]) {
            body(ink,side*.485,y+.22,v,.027,.09,.38);
            for (const dv of [-.15,.15]) part(steel,side*.5,y+.03,v+dv,.016,.25,.056);
            part(ink,side*.5,y+.36,v,.015,.17,.14);
            part(accent,side*.504,y-.19,v,.01,.065,.19,true);
            for (const dv of [-.203,.203]) body(frame,side*.482,y,v+dv,.025,.89,.035);
          }
        }
      }
      cap(frame);
      break;
    }
    default: { // Open-sided swarf skip with a shallow, level filled top.
      plinth();
      body(0x4d536a,0,.84,0,.92,1.2,.92);
      for (const side of [-1,1]) {
        body(frame,side*.47,2.06,0,.055,1.28,.94);
        body(frame,0,2.06,side*.47,.88,1.28,.055);
        body(frame,side*.47,2.74,0,.06,.12,.96);
        body(frame,0,2.74,side*.47,.875,.12,.06);
        for (const v of [-.31,0,.31]) body(ink,side*.494,2.03,v,.013,1.02,.058);
        part(accent,side*.503,2.68,0,.009,.048,.50,true);
        for (const v of [-.35,.35]) part(0xffc36a,side*.503,1.89,v,.008,.18,.09);
      }
      part(0x4f566b,0,2.65,0,.88,.13,.88);
      const ribbon=latheSwarfGeometry();
      for (let i=0;i<28;i++) {
        const u=((i%4)-1.5)*.195, v=(Math.floor(i/4)-3)*.125;
        const size=.49+(i*17%7)*.055;
        kit.customPart(ribbon,[0xb7c5ce,0x7e95a8,0xe0c7a2][i%3],
          x+u*w,2.72*vertical,z+v*d,size,.38*vertical,size,false,0,i*2.399,0);
      }
      break;
    }
  }
  addLatheFasteners(kit,x,z,w,d,height,index%5===4); return height;
}

// Small auxiliary islands keep their previous collider heights and sizes.
function buildLatheSupply(kit,color,index,x,z,w,d,h) {
  const actualHeight=h, template = index%2===0 ? 2.45 : 2.7;
  const {body,part,rod,plinth,cap,ink,steel,frame,green}=latheSceneryParts(kit,x,z,w,d,color,h/template);
  h=template;
  plinth();
  if (index % 2 === 0) {
    body(frame,0,.63,0,.86,.78,.87);
    for (const u of [-.28,0,.28]) {
      rod(steel,u,1.45,0,.68,d*.86);
      rod(ink,u,1.45,-.43,.38,.07);
    }
    body(frame,0,h-.30,0,.94,.40,.94);
    for (const u of [-.43,.43]) {
      body(ink,u,(h+.04)/2,0,.10,h-.48,.92);
      const side=Math.sign(u);
      body(frame,side*.486,h*.50,0,.026,h*.43,.56);
      for (let i=0;i<3;i++) part(ink,side*.503,h*.41+i*.14,0,.009,.057,.36);
      part(color,side*.492,h-.28,0,.026,.065,.72,true);
    }
  } else {
    body(green,0,(h+.04)/2,0,.92,h-.44,.92);
    for (const side of [-1,1]) for (let i=0;i<3;i++) {
      body(frame,side*.485,.63+i*.49,0,.026,.44,.82);
      part(ink,side*.50,.69+i*.49,0,.01,.07,.32);
      if (i===2) part(color,side*.50,.83+i*.49,0,.012,.05,.22,true);
    }
  }
  cap(steel,h); addLatheFasteners(kit,x,z,w,d,actualHeight);
}
