'use strict';

/* --------------------------- враги --------------------------- */

function pickType(waveNumber = wave) {
  const r = Math.random();
  if (waveNumber >= 3 && r < 0.10 + waveNumber * 0.012) return 'tank';
  if (waveNumber >= 2 && r < 0.45) return 'chaser';
  return 'runner';
}

function buildCreature(type, color, variant = (enemies.length + kills) % 2, shade = 0.65 + Math.random() * 0.58) {
  const def = CREATURE_DEFS[type];
  const kit = getArmorKit(type, color);
  const { map, glow } = getArmorPaint(color);
  const mat = new THREE.MeshPhongMaterial({ map, vertexColors: true, specular: 0x42283a, shininess: 38 });
  const matDark = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x35203c });
  mat.color.setScalar(shade);
  matDark.color.setScalar(shade);
  const matEye = mat.clone();
  matEye.specular.setHex(0x2a192a);
  matEye.emissiveMap = glow;
  matEye.emissive.setHex(0xffffff);
  matEye.emissiveIntensity = 1.12;

  // существо смотрит в +Z
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.rotation.x = def.lean;
  group.add(bodyRoot);

  const armY = def.hipY + def.torso[1] * 1.24;
  const torso = new THREE.Mesh(kit.chest[variant], mat);
  const head = new THREE.Mesh(kit.helmet, matEye);
  torso.position.y = head.position.y = def.hipY;
  bodyRoot.add(torso, head);

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (def.torso[0] + def.armThick * 0.92), armY, 0);
    bodyRoot.add(shoulder);
    const spikes = type === 'tank' || side === (variant ? 1 : -1);
    const upper = new THREE.Mesh(spikes ? kit.spikes : kit.shoulder, matDark);
    upper.scale.x = side;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -def.armLen * 0.55;
    elbow.rotation.x = -0.3;
    shoulder.add(elbow);
    elbow.add(new THREE.Mesh(kit.fore, matDark));

    arms.push({ shoulder, elbow });
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * def.torso[0] * 0.55, def.hipY, 0);
    group.add(hip);

    hip.add(new THREE.Mesh(kit.thigh, matDark));
    const knee = new THREE.Group();
    knee.position.y = -def.legLen * 0.55;
    hip.add(knee);
    knee.add(new THREE.Mesh(kit.shin, matDark));

    legs.push({ hip, knee });
  }

  const parts = [[torso], [head], ...arms.map(a => [a.shoulder]), ...legs.map(l => [l.hip])];
  return { group, bodyRoot, mat, matDark, matEye, arms, legs, parts, variant };
}

function animateEnemyWalk(e, dt, speed) {
  e.walking = speed > 0;
  const walkFreq = clamp(e.speed, 4, 10);
  e.walkPhase += dt * walkFreq * Math.min(2, speed / e.speed);
  const s = speed > 0 ? Math.sin(e.walkPhase) : 0;
  const amp = e.def.strideAmp;
  const rig = e.rig;
  rig.legs[0].hip.rotation.x = -s * amp;
  rig.legs[1].hip.rotation.x = s * amp;
  rig.legs[0].knee.rotation.x = Math.max(0, s) * 0.85;
  rig.legs[1].knee.rotation.x = Math.max(0, -s) * 0.85;
  rig.arms[0].shoulder.rotation.x = s * amp * 0.95;
  rig.arms[1].shoulder.rotation.x = -s * amp * 0.95;
  rig.bodyRoot.position.y = speed > 0 ? Math.abs(Math.cos(e.walkPhase)) * e.def.bob : 0;
  rig.bodyRoot.rotation.x = e.def.lean - Math.max(0, e.flinchT / 0.2) * 0.5;
  rig.bodyRoot.rotation.z = s * 0.14;
}

