'use strict';

/* --------------------------- враги --------------------------- */

function pickType() {
  const r = Math.random();
  if (wave >= 3 && r < 0.10 + wave * 0.012) return 'tank';
  if (wave >= 2 && r < 0.45) return 'chaser';
  return 'runner';
}

function buildCreature(type, color) {
  const def = CREATURE_DEFS[type];
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.15,
  });
  const matDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.5),
    emissive: color,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.15,
  });
  const matEye = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  // существо смотрит в +Z
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.rotation.x = def.lean;
  group.add(bodyRoot);

  const torsoCY = def.hipY + def.torso[1] * 0.45;
  const headY = torsoCY + def.torso[1] * 0.5 + def.headR * 0.55;
  const armY = torsoCY + def.torso[1] * 0.35;

  const torso = new THREE.Mesh(CREATURE_GEO.ball, mat);
  torso.scale.set(def.torso[0], def.torso[1], def.torso[2]);
  torso.position.y = torsoCY;
  bodyRoot.add(torso);
  const torsoParts = [torso];

  const head = new THREE.Mesh(CREATURE_GEO.ball, mat);
  head.scale.setScalar(def.headR);
  head.position.y = headY;
  bodyRoot.add(head);
  const headParts = [head];

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(CREATURE_GEO.ball, matEye);
    eye.scale.setScalar(def.headR * 0.22);
    eye.position.set(side * def.headR * 0.45, headY + def.headR * 0.12, def.headR * 0.8);
    bodyRoot.add(eye);
    headParts.push(eye);
  }

  for (let i = 0; i < def.spikes; i++) {
    const side = i === 0 ? -1 : 1;
    const spike = new THREE.Mesh(CREATURE_GEO.spike, matDark);
    spike.position.set(side * def.torso[0] * 0.85, armY + 0.12, -def.torso[2] * 0.15);
    spike.rotation.z = -side * 0.55;
    spike.rotation.x = -0.35;
    spike.scale.set(0.24, 0.55, 0.24);
    bodyRoot.add(spike);
    torsoParts.push(spike);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (def.torso[0] + def.armThick * 0.7), armY, 0);
    bodyRoot.add(shoulder);

    const upperLen = def.armLen * 0.55;
    const upper = new THREE.Mesh(CREATURE_GEO.limb, mat);
    upper.scale.set(def.armThick * 2, upperLen, def.armThick * 2);
    upper.position.y = -upperLen / 2;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -upperLen;
    elbow.rotation.x = -0.3;
    shoulder.add(elbow);

    const foreLen = def.armLen * 0.45;
    const fore = new THREE.Mesh(CREATURE_GEO.limb, mat);
    fore.scale.set(def.armThick * 1.7, foreLen, def.armThick * 1.7);
    fore.position.y = -foreLen / 2;
    elbow.add(fore);

    const claw = new THREE.Mesh(CREATURE_GEO.spike, matDark);
    claw.rotation.x = Math.PI;
    claw.scale.set(def.armThick * 1.8, 0.3, def.armThick * 1.8);
    claw.position.y = -foreLen - 0.12;
    elbow.add(claw);

    arms.push({ shoulder, elbow });
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * def.torso[0] * 0.55, def.hipY, 0);
    group.add(hip);

    const thighLen = def.legLen * 0.55;
    const thigh = new THREE.Mesh(CREATURE_GEO.limb, mat);
    thigh.scale.set(def.legThick * 2, thighLen, def.legThick * 2);
    thigh.position.y = -thighLen / 2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -thighLen;
    hip.add(knee);

    const shinLen = def.legLen * 0.45;
    const shin = new THREE.Mesh(CREATURE_GEO.limb, mat);
    shin.scale.set(def.legThick * 1.7, shinLen, def.legThick * 1.7);
    shin.position.y = -shinLen / 2;
    knee.add(shin);

    const foot = new THREE.Mesh(CREATURE_GEO.foot, matDark);
    foot.scale.set(def.legThick * 2.8, 0.12, def.legThick * 3.6);
    foot.position.set(0, -shinLen + 0.06, 0.12);
    knee.add(foot);

    legs.push({ hip, knee });
  }

  const parts = [torsoParts, headParts, ...arms.map(a => [a.shoulder]), ...legs.map(l => [l.hip])];
  return { group, bodyRoot, mat, matDark, matEye, arms, legs, parts };
}

function animateEnemyWalk(e, dt, speed) {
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

