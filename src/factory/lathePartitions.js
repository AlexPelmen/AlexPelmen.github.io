'use strict';

// Freestanding workshop dividers, with a solid wall behind the shelves.
// All are built and uploaded with the static workshop, without new lights.
const LATHE_PARTITION_PLANS = [
  [-17.5,-10.5,'z',5.6,1,3.55],
  [15.8,-13,'z',5.2,-1,3.25],
  [-17,18,'x',5.5,-1,3.45],
  [18,16.5,'x',5.5,-1,3.70],
];

function addLathePartitions(kit,plan,positions=LATHE_PARTITION_PLANS,stockBuilder=null) {
  const plaster=workshopPlasterMaterial(), metal=workshopPaintedMetalMaterial();
  const wall=0x45496a, frame=0x39435c, shelf=0x69778c, steel=0xa9b8c5, dark=0x536076;
  const accent=plan.shop.color, bolt=latheBoltGeometry();
  let count=0;
  for (const [px,pz,axis,L,normal,H] of positions) {
    const x=px*plan.mirrorX+plan.offset,z=pz*plan.mirrorZ;
    const face=normal*(axis==='z'?plan.mirrorX:plan.mirrorZ);
    const alongZ=axis==='z';
    const X=(u,v)=>x+(alongZ?v*face:u);
    const Z=(u,v)=>z+(alongZ?u:v*face);
    // Keep the entire shelf envelope out of other equipment and walkways.
    const cx=X(0,.29),cz=Z(0,.29),w=alongZ?1.12:L+.04,d=alongZ?L+.04:1.12;
    if (crateAABBs.some(c=>cx+w/2+.18>c.minX && cx-w/2-.18<c.maxX &&
        cz+d/2+.18>c.minZ && cz-d/2-.18<c.maxZ)) continue;
    const box=(color,u,y,v,length,height,depth,mat=false)=>
      kit.box(color,X(u,v),y,Z(u,v),alongZ?depth:length,height,alongZ?length:depth,mat);
    const edge=(color,u,y,v,length,height,depth,profile='straight')=>
      workshopSteelPart(kit,metal,color,X(u,v),y,Z(u,v),alongZ?depth:length,height,alongZ?length:depth,profile);
    const stock=(color,u,y,v,diameter,length)=>
      kit.tube(color,X(u,v),y,Z(u,v),diameter,length,diameter,false,alongZ?0:Math.PI/2,0,alongZ?Math.PI/2:0);

    // Flat panel with beveled steel posts, a low kickplate, and cap strip.
    box(wall,0,H*.5,0,L-.32,H-.35,.32,plaster);
    edge(frame,0,.13,0,L,.26,.48);
    edge(frame,0,H-.07,0,L,.14,.40);
    for(const side of [-1,1]) {
      const u=side*(L*.5-.12);
      edge(frame,u,H*.5,0,.24,H-.18,.49,side===1?'notched':'straight');
      box(frame,u,.10,.29,.26,.20,.99,metal);
      for(const ty of [.40,H-.32]) {
        kit.customPart(bolt,steel,X(u,.255),ty,Z(u,.255),.10,.04,.10,false,
          alongZ?0:Math.PI/2,0,alongZ?Math.PI/2:0);
      }
    }

    // One subtle illumination line, visible from the back and the aisle.
    box(accent,0,H-.28,-.175,L-.62,.055,.035,true);
    // Stock mounted on two load-bearing shelves and stowed behind a lip.
    for(const row of [0,1]) {
      const sy=row===0?1.05:2.08;
      edge(shelf,0,sy,.48,L-.72,.13,.72);
      box(frame,0,sy+.06,.82,L-.75,.12,.045,metal);
      for(const side of [-1,1]) {
        box(frame,side*(L*.30),sy-.23,.22,.15,.43,.13,metal);
        box(shelf,side*(L*.30),sy-.105,.46,.15,.12,.54,metal);
      }
      for(let i=0;i<5;i++) {
        const u=(i-2)*(L-.75)/5;
        if(stockBuilder) {stockBuilder(X(u,.48),sy+.065,Z(u,.48),i+row*5);continue;}
        const diameter=.25+.055*((i+row+count)%4);
        const length=.44+.10*((i*2+row)%3);
        if (row===0 || i%2===0) {
          stock(i%2?steel:dark,u,sy+.065+diameter*.5,.48,diameter,length);
          if (i%2===0) {
            stock(steel,u,sy+.065+diameter*.5,.48+length*.5+.013,diameter*.88,.035);
          }
        } else {
          const height=.40+.06*i;
          kit.tube(steel,X(u,.49),sy+.065+height*.5,Z(u,.49),diameter,height,diameter);
        }
      }
    }
    kit.collider(cx,cz,w,d,H,true);
    count++;
  }
  return count;
}
