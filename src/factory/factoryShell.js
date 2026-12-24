'use strict';

function factoryShell(kit, floor) {
  const { shop, mirrorX, mirrorZ, offset } = floor.plan;
  const { box, collider, sign, root } = kit;
  const neon = shop.color;
  const rest = shop.skill === 'bounce';
  const wall = rest ? 0x63445f : 0x45496a;
  const beam = rest ? 0x40263f : 0x232844;
  const office = floor.number === 10;
  const plaster = workshopPlasterMaterial();
  const metal = workshopPaintedMetalMaterial();
  floor.coloredWorkshop = !office;
  box(beam, 0, 8.3, 0, 60, .4, 60);
  for (const s of [-1, 1]) {
    const gap = office && s === 1 ? 3 : 0;
    for (const side of [-1, 1]) {
      const edge = gap + side * 2;
      const width = 30 - edge * side;
      const x = edge + side * width / 2;
      box(wall, x, 4, s * 30, width, 8, .6, plaster);
      collider(x, s * 30, width, .6);
      box(neon, x, .35, s * 29.66, width, .08, .08, true);
    }
    workshopSteelPart(kit, metal, beam, gap, 6, s * 30, 4, 4, .6);
    box(wall, s * 30, 4, 0, .7, 8, 60, plaster);
    collider(s * 30, 0, .7, 60);
    for (const y of [.28, 4.8, 7.6]) box(neon, s * 29.6, y, 0, .12, .07, 60, true);
    for (let z = -21; z <= 21; z += 7) {
      const postWear = z === 7 && s === 1 || z === -14 && s === -1 ? 'bent'
        : (z === 0 || z === 21 && s === -1 ? 'notched' : 'straight');
      workshopSteelPart(kit, metal, beam, s * 29.5, 4, z, .45, 8, .65, postWear, s);
      if (s === 1) workshopSteelPart(kit, metal, beam, 0, 7.85, z, 58, .36, .44, z === -7 ? 'bent' : 'straight');
      box(neon, s * 12, 7.63, z, 12, .06, .23, true);
      box(0xe4f6ff, s * 24, 7.63, z, 4, .06, .23, true);
      box(neon, s * 5, .012, z, .1, .02, 4, true);
    }
    sign([shop.name.toUpperCase()], s * 29.04, 5.96, 0, 13, 1.92, '#e0cf93', '#101312', -s * Math.PI / 2);
    if (shop.skill !== 'bounce') {
      sign([floor.number === 1 ? 'ВЫХОД' : 'ЛИФТ'], s * 10, 4, -29.64, 5, 1.2);
    }
  }
  factoryPerimeter(kit, floor, metal);
  if (rest) floor.restSeats = [];
  const machineKit = office || rest ? kit : themedMachineKit(kit,shop);
  shop.layout.forEach(([px, pz, w, d, variant], i) => {
    const x = px * mirrorX + offset, z = pz * mirrorZ;
    const height = floor.restSeats
      ? restFurniture(kit, i, x, z, w, d, floor.restSeats)
      : buildMachine(machineKit, shop, variant ?? i, x, z, w, d);
    if (height) collider(x, z, w, d, height, height > 4);
  });
  if (floor.number === 10) floor.lathe = buildLathe(kit);
  // Низкие контейнеры с подсвеченной верхней кромкой, доступные для прыжка.
  if (office) for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * 10, z = t * 21;
      const h = s === t ? 1.65 : 1.42;
      buildLatheSupply(kit, neon, s === t ? 0 : 1, x, z, 3, 3, h);
      collider(x, z, 3, 3, h, false);
    }
  }
  if (office) {
    addLatheCornerPipes(kit, neon);
    floor.partitionCount = addLathePartitions(kit, floor.plan);
    floor.debrisCount = addLatheFloorDressing(kit, floor.plan);
  }
  const light = floor.lathe
    ? new THREE.PointLight(0xd0f4ee, .3, 17)
    : new THREE.PointLight(neon, .22, 38);
  light.position.set(0, floor.lathe ? 4.6 : 6, floor.lathe ? 3.4 : 0);
  root.add(light);
  if (floor.lathe) {
    floor.lathe.spotlight = addStationSpotlight(kit, neon, 0, 0, false);
    addCeilingLights(kit, scene, floor.lathe.spotlight);
    floor.lightBeams = addWorkshopLightBeams(kit);
  }
  root.add(new THREE.HemisphereLight(0x8c9fde, 0x180929, .14));
}

function factoryPerimeter(kit, floor, metal = false) {
  const { box, tube, sign } = kit;
  const { shop } = floor.plan;
  const accent = shop.color, steel = 0x62718d, dark = 0x222944;
  for (const side of [-1, 1]) {
    // Кабельные трассы, ограждения и маркировка погрузочных ворот.
    for (let i = 0; i < 3; i++) {
      tube(i === 2 ? accent : steel, side * (6 + i * .65), 7.38, 0, .39, 60, .39, i === 2, Math.PI / 2);
    }
    for (let i = 0; i < 6; i++) {
      const z = i * 7 - 17.5;
      workshopSteelPart(kit, metal, dark, side * 29.58, 2.85, z, .12, 2.2, 5.9, 'straight', side, 'panel');
      for (let j = 0; j < 5; j++) {
        const wear = (i * 3 + j * 5 + (side === 1 ? 4 : 0)) % 11;
        workshopSteelPart(kit, metal, steel, side * 29.48, 2.05 + j * .39, z, .15, .12, 5.5,
          wear === 0 ? 'bent' : wear === 3 || wear === 7 ? 'notched' : 'straight', side);
      }
      workshopSteelPart(kit, metal, dark, side * 6.6, 7.38, z, 2.21, .53, .2);
    }
    for (const s of [-1, 1]) {
      workshopSteelPart(kit, metal, dark, 6.4 * side, 3.8, 29.63 * s, .65, 7.6, .28);
      box(accent, 6.4 * side, 3.8, 29.46 * s, .13, 7.6, .08, true);
      workshopSteelPart(kit, metal, steel, 10 * side, 5.56, 29.65 * s, 5.8, .14, .2, side === 1 && s === -1 ? 'notched' : 'straight');
    }
    for (let i = 0; i < 7; i++) {
      box(0xffaf39, side * (2.65 + .45 * i), .012, -28.45, .2, .02, 1.16, true, 0, side * .47);
    }
    if (shop.skill !== 'bounce') {
      sign([String(floor.number).padStart(2, '0')], side * 4.5, 5.1, -29.6, 2.5, 2.5, '#a0bbd8', '#1d2945');
    }
  }
}
