'use strict';

// Floor-mounted noticeboards use a compact tripod, placed in spare areas
// only after the actual furniture and reward station have been positioned.
let memeStandMaterial;
function memeStandSize(asset) {
  const scale = Math.min(3.1/asset.width,1.9/asset.height);
  const w = asset.width*scale, h = asset.height*scale;
  return {w,h,y:1.55, width:Math.max(w+.16,.96), depth:1.04};
}
function memeStandSite(asset, guard) {
  const size = memeStandSize(asset), candidates = [];
  for (const edge of [24,22,18]) for (const p of [-22,-17,-12,-7,7,12,17,22]) {
    candidates.push([p,-edge,0],[p,edge,Math.PI],[-edge,p,Math.PI/2],[edge,p,-Math.PI/2]);
  }
  for (const gap of [1.1,.55]) for (const [x,z,turn] of shuffleMemes(candidates)) {
    const sideways = Math.abs(Math.sin(turn))>.5;
    const w=sideways?size.depth:size.width, d=sideways?size.width:size.depth;
    // The rear leg extends farther than the front feet.
    const cx=x-.42*Math.sin(turn), cz=z-.42*Math.cos(turn);
    if (!workshopDressingSite(cx,cz,w,d,gap) || !guard.reserve(cx,cz,w,d)) continue;
    return {slot:[x,size.y,z,turn],size,cx,cz,w,d};
  }
  return null;
}
function addMemeStandLegs(group, size) {
  if (!memeStandMaterial) {
    memeStandMaterial = new THREE.MeshBasicMaterial({color:0x475161});
    retainGpuResources(memeStandMaterial);
  }
  const stand = new THREE.InstancedMesh(memeFrameGeometry,memeStandMaterial,5);
  stand.name = 'Tripod support';
  const base = Math.max(.40, Math.min(1.06,size.w*.36));
  const top = size.y+size.h*.38, bar = size.y-size.h*.46;
  const pose = new THREE.Object3D(), up = new THREE.Vector3(0,1,0);
  let index=0;
  function beam(a,b,thickness) {
    a=new THREE.Vector3(...a);b=new THREE.Vector3(...b);
    const delta=b.clone().sub(a);
    pose.position.copy(a).add(b).multiplyScalar(.5);
    pose.position.y-=size.y;
    pose.quaternion.setFromUnitVectors(up,delta.clone().normalize());
    pose.scale.set(thickness,delta.length(),thickness);
    pose.updateMatrix();
    stand.setMatrixAt(index++,pose.matrix);
  }
  for (const s of [-1,1]) beam([s*base,.055,-.14],[s*base*.48,top,-.25],.10);
  beam([0,.055,-.85],[0,top,-.25],.10);
  beam([-base,bar,-.105],[base,bar,-.105],.10);
  beam([-base*.7,.56,-.17],[base*.7,.56,-.17],.075);
  group.add(stand);
}
function layoutMemePosters(floor, entries) {
  const slots = shuffleMemes(MEME_SLOTS);
  // One of three or two of four/five go on stands. Preserve at least one wall
  // poster, and fall back to a wall when no safe position is available.
  const goal = Math.floor(entries.length/2);
  const guard = goal ? workshopPlacementGuard() : null;
  let stands=0, walls=0;
  return entries.map(({asset,url})=>{
    if (stands<goal) {
      const location=memeStandSite(asset,guard);
      if (location) {
        const {slot,size,cx,cz,w,d}=location;
        const poster=mountMemePoster(floor,asset,slot,url,size);
        floor.kit.collider(cx,cz,w,d,size.y+size.h/2+.08,true);
        const bounds=crateAABBs[crateAABBs.length-1];
        bounds.memeStand=true;
        poster.standBounds=bounds;
        stands++;
        return poster;
      }
    }
    return mountMemePoster(floor,asset,slots[walls++],url);
  });
}
