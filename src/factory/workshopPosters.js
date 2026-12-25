'use strict';

// Local HTTP directory indexes are live; static hosting uses the generated catalog.
const memeCatalogUrl = 'memes/catalog.json';
let memeCatalogPromise;
const memeAssets = new Map();
const MEME_CACHE_LIMIT = 24;
const MEME_TEXTURE_LIMIT = 1024;
const MEME_SLOTS = [
  [-19, 4.15, -29.49, 0],
  [19, 4.05, 29.49, Math.PI],
  [19, 4.15, -29.49, 0],
  [-19, 4.05, 29.49, Math.PI],
  [-29.05, 3.65, -10.5, Math.PI / 2],
  [29.05, 3.65, 10.5, -Math.PI / 2],
];
let memeGeometry, memeFrameGeometry, memeFrameMaterial;

function isMemeFilename(name) {
  return typeof name === 'string' && /^[^/\\]+\.jpe?g$/i.test(name);
}
function memeFolderUrl(shop) {
  return 'memes/' + (shop ? encodeURIComponent(shop) + '/' : '');
}
function memeUrls(shop, names) {
  return [...new Set((Array.isArray(names) ? names : []).filter(isMemeFilename))]
    .map(name => memeFolderUrl(shop) + encodeURIComponent(name));
}

async function memeFetch(url, read) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(url, {cache:'no-store', signal:controller.signal});
    return response.ok ? await read(response) : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}
async function liveMemeNames(shop) {
  if (typeof location === 'undefined' || !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return null;
  return memeFetch(memeFolderUrl(shop), async response => {
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    // Python http.server exposes each filename as a relative link. Don't mistake SPA fallback for a directory.
    if (!/directory listing|index of/i.test(doc.querySelector('h1')?.textContent || doc.title)) return null;
    return [...doc.querySelectorAll('a[href]')].map(a => {
      try { return decodeURIComponent(a.getAttribute('href')); } catch { return ''; }
    }).filter(isMemeFilename);
  });
}
async function workshopMemePools(shop, run) {
  memeCatalogPromise ??= memeFetch(memeCatalogUrl, r => r.json());
  run.commonNames ??= liveMemeNames('');
  const [catalog, local, common] = await Promise.all([
    memeCatalogPromise, liveMemeNames(shop), run.commonNames,
  ]);
  return {
    local: memeUrls(shop, local ?? catalog?.shops?.[shop]),
    common: memeUrls('', common ?? catalog?.common),
  };
}
function shuffleMemes(items, random = Math.random) {
  const result = [...new Set(items)];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function memeCandidates(pools, random = Math.random) {
  const local = shuffleMemes(pools.local, random);
  const localSet = new Set(local);
  return [...local, ...shuffleMemes(pools.common, random).filter(url => !localSet.has(url))];
}

// The run holds URL metadata only, not textures. Reserve enough common memes
// to let every unvisited shop in the actual route reach at least three.
function createMemeRun() {
  return {shown:new Map(),used:new Set(),pools:new Map()};
}
function planMemeSelection(run, shop, route, pools, requested, random=Math.random) {
  if (run.shown.has(shop)) {
    const queue=[...run.shown.get(shop)];
    return {queue,target:queue.length};
  }
  const unseen = urls => urls.filter(url=>!run.used.has(url));
  const current=pools.get(shop);
  const local=shuffleMemes(unseen(current.local),random);
  const common=shuffleMemes(unseen(current.common),random);
  const reserve=[...new Set(route)].filter(name=>name!==shop&&!run.shown.has(name))
    .reduce((sum,name)=>sum+Math.max(0,3-unseen(pools.get(name)?.local??[]).length),0);
  const budget=Math.max(0,3-local.length,common.length-reserve);
  const queue=memeCandidates({local,common:common.slice(0,budget)},random);
  return {queue,target:Math.min(requested,queue.length)};
}
async function chooseRunMemes(run, shop, route, requested) {
  if (run.shown.has(shop)) return planMemeSelection(run,shop,route,new Map(),requested);
  const names=[...new Set([shop,...route])].filter(name=>!run.shown.has(name));
  const pools=new Map(await Promise.all(names.map(async name=>{
    if(!run.pools.has(name))run.pools.set(name,workshopMemePools(name,run));
    return [name,await run.pools.get(name)];
  })));
  return planMemeSelection(run,shop,route,pools,requested);
}
function rememberMemeSelection(run, shop, urls) {
  if(run.shown.has(shop))return;
  run.shown.set(shop,urls.slice());
  for(const url of urls)run.used.add(url);
}

function getMemeAsset(url) {
  if (memeAssets.has(url)) {
    const asset = memeAssets.get(url);
    memeAssets.delete(url);
    memeAssets.set(url, asset);
    return asset;
  }
  const asset = {ready:false, ok:false, width:1, height:1};
  const settle = ok => {
    if (asset.ready) return;
    clearTimeout(deadline);
    asset.ok = ok;
    asset.ready = true;
  };
  const deadline = setTimeout(() => settle(false), 5000);
  asset.texture = new THREE.TextureLoader().load(url, texture => {
    if (asset.ready) return;
    const image = texture.image;
    if (!image?.width || !image?.height) return settle(false);
    asset.width = image.width; asset.height = image.height;
    const ratio = Math.min(1, MEME_TEXTURE_LIMIT / Math.max(image.width,image.height));
    if (ratio < 1) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(image.width*ratio));
      canvas.height = Math.max(1,Math.round(image.height*ratio));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      texture.image = canvas;
      texture.needsUpdate = true;
    }
    settle(true);
  }, undefined, () => settle(false));
  asset.texture.minFilter = THREE.LinearFilter;
  asset.texture.generateMipmaps = false;
  asset.material = new THREE.MeshBasicMaterial({map:asset.texture,color:0xf2eee8,toneMapped:false});
  retainGpuResources(asset.material,asset.texture);
  memeAssets.set(url,asset);
  return asset;
}
function pruneMemeCache(active) {
  // A floor owns only its transforms. Keep a bounded LRU of decoded textures across floors.
  for (const [url,asset] of memeAssets) {
    if (memeAssets.size <= MEME_CACHE_LIMIT) break;
    if (active.has(url)) continue;
    memeAssets.delete(url);
    asset.material.dispose();
    asset.texture.dispose();
  }
}
function memeFrameResources() {
  if (memeGeometry) return;
  memeGeometry = new THREE.PlaneGeometry(1,1);
  memeFrameGeometry = new THREE.BoxGeometry(1,1,1);
  memeFrameMaterial = new THREE.MeshBasicMaterial({color:0x282e3a});
  retainGpuResources(memeGeometry,memeFrameGeometry,memeFrameMaterial);
}
function mountMemePoster(floor, asset, slot, url, standSize = null) {
  memeFrameResources();
  const [x,y,z,turn] = slot;
  const scale = Math.min(4.6/asset.width,2.65/asset.height);
  const w = standSize?.w ?? asset.width*scale, h = standSize?.h ?? asset.height*scale;
  const group = new THREE.Group();
  group.position.set(x,y,z);
  group.rotation.y = turn;
  const frame = new THREE.Mesh(memeFrameGeometry,memeFrameMaterial);
  frame.scale.set(w+.16,h+.16,.12);
  frame.position.z = -.07;
  const mesh = new THREE.Mesh(memeGeometry,asset.material);
  mesh.name = 'Workshop meme: ' + decodeURIComponent(url);
  mesh.scale.set(w,h,1);
  group.add(frame,mesh);
  if (standSize) addMemeStandLegs(group,standSize);
  floor.kit.root.add(group);
  return {asset,mesh,group,url,placement:standSize?'stand':'wall'};
}
function addWorkshopPosters(floor, factory) {
  const run=factory.memes??=createMemeRun(), shop=floor.plan.shop.name;
  const route=factory.route.map(plan=>plan.shop.name);
  const load = floor.memeLoad = {run,shop,target:3+Math.floor(Math.random()*3), queue:null, pending:[], selected:[], expires:Date.now()+8500};
  floor.posters = [];
  chooseRunMemes(run,shop,route,load.target).then(
    choice => { if(!load.finished){load.queue=choice.queue;load.target=choice.target;} },
    () => { load.queue = []; },
  );
}
function prepareWorkshopPosters(floor) {
  const load = floor.memeLoad;
  if (!load || load.finished) return true;
  const expired = Date.now() >= load.expires;
  if (!load.queue && !expired) return false;
  load.queue ??= [];
  // Fill missing or corrupt local images from the shared pool, never repeat a URL.
  for (const entry of load.pending) {
    if (entry.asset.ready && entry.asset.ok) load.selected.push(entry);
  }
  load.pending = load.pending.filter(entry => !entry.asset.ready);
  if (!expired) {
    while (load.queue.length && load.pending.length+load.selected.length < load.target) {
      const url = load.queue.shift(), asset = getMemeAsset(url);
      if (asset.ready) { if (asset.ok) load.selected.push({url,asset}); }
      else load.pending.push({url,asset});
    }
    if (load.pending.length) return false;
  }
  floor.posters = layoutMemePosters(floor,load.selected.slice(0,load.target));
  const urls=floor.posters.map(p=>p.url);
  if(load.run)rememberMemeSelection(load.run,load.shop,urls);
  pruneMemeCache(new Set(urls));
  load.finished = true;
  return true;
}
