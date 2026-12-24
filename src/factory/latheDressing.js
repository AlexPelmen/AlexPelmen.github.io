'use strict';

// Static decorative fittings and floor clutter belong to the same factory
// instance batches as the equipment. No physics bodies or extra lights.
let latheFastenerShape;
function latheBoltGeometry() {
  if (!latheFastenerShape) {
    latheFastenerShape = new THREE.CylinderGeometry(.5,.5,1,6);
    latheFastenerShape.name = 'Lathe hex fastener';
    retainGpuResources(latheFastenerShape);
  }
  return latheFastenerShape;
}

function addLatheFasteners(kit,x,z,w,d,h,open=false) {
  const shape=latheBoltGeometry(), steel=0x9ca8b7, dark=0x728198;
  // Hex heads on worktop corners and side flanges; a tiny overlap attaches
  // them without creating coplanar faces. Open bins have bolts on the rim.
  for (const side of [-1,1]) for (const end of [-1,1]) {
    const bx=x+side*w*(open?.47:.42), bz=z+end*d*.28;
    kit.customPart(shape,steel,bx,h+.012,bz,.088,.034,.088,false,0,(side+end)*.18,0);
    // The top edge's long axis is either X or Z. Put bolts on the exposed
    // side below the top, leaving them independent of the floor collision.
    kit.customPart(shape,dark,x+side*(w*.5+.011),h-.06,z+end*d*.30,
      .080,.037,.080,false,0,0,Math.PI/2);
  }
}

function addLatheFloorDressing(kit,plan) {
  const points=[], steel=0xb6c4ce, dark=0x4c5869;
  // Deliberately keep the tutorial and elevator approaches clear.
  function free(x,z,r=.38) {
    if (Math.abs(x)<6.7 || Math.abs(x)>27.7 || Math.abs(z)>27.7) return false;
    return !crateAABBs.some(c=>{
      const dx=x-Math.max(c.minX,Math.min(c.maxX,x)), dz=z-Math.max(c.minZ,Math.min(c.maxZ,z));
      return Math.hypot(dx,dz)<r;
    }) && !points.some(p=>Math.hypot(p[0]-x,p[1]-z)<.75);
  }
  function prop(x,z,index) {
    const yaw=index*2.399, kind=index%4;
    if (kind===0) {
      // Machined steel blanks on their sides; bright machined end.
      const len=.40+index%3*.13, diameter=.15+index%2*.04;
      kit.tube(dark,x,diameter*.5,z,diameter,len,diameter,false,Math.PI/2,0,yaw);
      kit.tube(steel,x-Math.sin(yaw)*(len*.5+.012),diameter*.5,z+Math.cos(yaw)*(len*.5+.012),
        diameter*.91,.035,diameter*.91,false,Math.PI/2,0,yaw);
    } else if (kind===1) {
      // Small worn oil or coolant cans.
      const tint=index%3===0?0x9a6f53:0x738a81;
      kit.tube(tint,x,.145,z,.19,.29,.19);
      kit.tube(steel,x,.293,z,.205,.025,.205);
      kit.tube(dark,x,.17,z,.197,.10,.197);
    } else if (kind===2) {
      // Forged spanner: handle and two small jaws at its end.
      kit.box(steel,x,.031,z,.38,.062,.07,false,0,yaw);
      for (const side of [-1,1]) {
        kit.box(steel,x+Math.cos(yaw)*.205+side*Math.sin(yaw)*.055,.046,
          z-Math.sin(yaw)*.205+side*Math.cos(yaw)*.055,.12,.074,.047,false,0,yaw);
      }
    } else {
      // Loose hex offcut and short stock.
      kit.customPart(latheBoltGeometry(),steel,x,.045,z,.17,.09,.17,false,0,yaw,0);
      kit.tube(dark,x+.24,.055,z+.08,.11,.24,.11,false,Math.PI/2,0,yaw+.4);
    }
    points.push([x,z]);
  }
  const islands=plan.shop.layout.map(([x,z,w,d])=>[x*plan.mirrorX+plan.offset,z*plan.mirrorZ,w,d]);
  // One or two small items next to each island, plus items around the
  // auxiliary racks. Their positions do not alter the nav grid.
  for (const side of [-1,1]) for (const end of [-1,1]) islands.push([side*10,end*21,3,3]);
  islands.forEach(([x,z,w,d],i)=>{
    let placed=0;
    for (let k=0;k<8 && placed<2;k++) {
      const side=(k+i)%2===0?1:-1, along=(k+i)%4<2;
      const t=((i*7+k*3)%9-4)*.078;
      const px=along?x+side*(w*.5+.60):x+t*w;
      const pz=along?z+t*d:z+side*(d*.5+.60);
      if (free(px,pz)) {prop(px,pz,i*5+k);placed++;}
    }
  });
  return points.length;
}

let latheHandwheelShape;
function latheHandwheelGeometry() {
  if (!latheHandwheelShape) {
    // Thin cast ring, only 16 radial segments, unlike a thick decorative torus.
    latheHandwheelShape = new THREE.TorusGeometry(.44,.047,4,16);
    latheHandwheelShape.name = 'Workshop valve handwheel';
    retainGpuResources(latheHandwheelShape);
  }
  return latheHandwheelShape;
}

function addLatheCornerPipes(kit,accent) {
  const metal=workshopPaintedMetalMaterial(), wheel=latheHandwheelGeometry(), bolt=latheBoltGeometry();
  const iron=0x5d6579, collar=0x768096, seam=0x33394d, steel=0xa7b0be, red=0x94605a;
  const half=Math.PI/2;
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    const x=sx*27.92,z=sz*27.92, nx=-sx*Math.SQRT1_2,nz=-sz*Math.SQRT1_2;
    const turn=Math.atan2(nx,nz), axisTurn=Math.atan2(-nx,nz);
    const y=1.76;
    function sleeve(tint,cy,diameter,length) {
      kit.tube(tint,x,cy,z,diameter,length,diameter,metal);
    }
    sleeve(iron,4.05,2.16,8.10);
    // Flange pairs and visible hex bolt heads.
    for (const cy of [.34,1.18,2.38,5.25,7.66]) {
      sleeve(collar,cy,3.36,.14);
      sleeve(collar,cy+.18,3.36,.14);
      sleeve(seam,cy+.09,2.85,.055);
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3, bx=x+Math.sin(a)*1.395,bz=z+Math.cos(a)*1.395;
        kit.customPart(bolt,steel,bx,cy+.268,bz,.23,.08,.23,false,0,a,0);
      }
    }
    // Painted flow-identification band, not another light.
    sleeve(accent,3.55,2.265,.12);
    // Gate body, packing gland and horizontal threaded stem toward the aisle.
    kit.ball(iron,x,y,z,2.75,.92,2.75,metal);
    function spindle(tint,distance,diameter,length) {
      kit.tube(tint,x+nx*distance,y,z+nz*distance,diameter,length,diameter,metal,half,0,axisTurn);
    }
    spindle(collar,1.42,.50,.42);
    spindle(steel,1.80,.24,.68);
    const wx=x+nx*2.08,wz=z+nz*2.08;
    spindle(red,2.08,.25,.18);
    kit.customPart(wheel,red,wx,y,wz,1,1,1,metal,0,turn,0);
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3, dx=nz*Math.cos(a),dz=-nx*Math.cos(a);
      kit.box(red,wx+dx*.22,y+Math.sin(a)*.22,wz+dz*.22,.43,.075,.075,metal,0,turn,a);
    }
    // A single conservative corner collision covers the pipe and valve.
    kit.collider(x+nx*.115,z+nz*.115,3.56,3.56,8.10,true);
  }
}
