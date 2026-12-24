'use strict';

/* --------------------------- враги --------------------------- */

function pickType(waveNumber = wave) {
  const r = Math.random();
  if (waveNumber >= 3 && r < 0.10 + waveNumber * 0.012) return 'tank';
  if (waveNumber >= 2 && r < 0.45) return 'chaser';
  return 'runner';
}

function enemyColor(type, floor) {
  return floor?.number === 9 && type === 'chaser' ? 0xffc42e : ENEMY_TYPES[type].color;
}

// Общий uniform для переключения комикс-эффекта из настроек графики.
const robotShading = { value: true };

function applyRobotShading(enabled) {
  robotShading.value = enabled;
}

// Первичная синхронизация с сохранённой настройкой (GraphicsSettings может отсутствовать вне браузера).
if (typeof GraphicsSettings !== 'undefined') applyRobotShading(GraphicsSettings.robotShadingChecked());

function shadeRobotMaterial(shader) {
  shader.uniforms.robotShading = robotShading;
  shader.fragmentShader = 'uniform bool robotShading;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>', `
    #include <tonemapping_fragment>
    if (robotShading) {
      vec3 armorColor = gl_FragColor.rgb;
      float peak = max(armorColor.r, max(armorColor.g, armorColor.b));
      float shadow = 1.0 - smoothstep(0.06, 0.58, peak);
      #ifdef USE_COLOR
        float bands = 0.06 + 0.11 * step(0.09, peak) + 0.14 * step(0.21, peak)
                     + 0.20 * step(0.34, peak) + 0.26 * step(0.56, peak);
        armorColor = mix(armorColor * bands / max(peak, 0.05), armorColor,
          0.22 + 0.78 * smoothstep(0.55, 0.85, peak));
        armorColor = armorColor * vec3(1.17, 0.95, 1.14) + vec3(0.033, 0.007, 0.057) * shadow;
        float rim = 1.0 - saturate(dot(normal, geometry.viewDir));
        vec3 edge = mix(vec3(0.04, 0.65, 0.98), vec3(1.0, 0.06, 0.42), smoothstep(-0.3, 0.3, normal.x));
        armorColor += edge * 0.48 * smoothstep(0.48, 0.52, rim);
        armorColor = mix(armorColor, vec3(0.008, 0.003, 0.022), smoothstep(0.70, 0.78, rim));
      #else
        armorColor = armorColor * vec3(1.20, 0.88, 1.38) + vec3(0.023, 0.001, 0.036) * shadow;
      #endif
      gl_FragColor.rgb = armorColor;
    }
  `);
}

function buildCreature(type, color, variant = (enemies.length + kills) % 2, shade = 0.5 + Math.random() * 0.4) {
  const def = CREATURE_DEFS[type];
  const kit = getArmorKit(type, color);
  const { map, glow } = getArmorPaint(color);
  const mat = new THREE.MeshPhongMaterial({ map, vertexColors: true, specular: 0x1c1220, shininess: 14 });
  const matDark = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x140d18 });
  mat.color.setScalar(shade);
  matDark.color.setScalar(shade);
  const matEye = mat.clone();
  matEye.specular.setHex(0x2a192a);
  matEye.emissiveMap = glow;
  matEye.emissive.setHex(0xffffff);
  matEye.emissiveIntensity = 1.12;
  for (const material of [mat, matDark, matEye]) material.onBeforeCompile = shadeRobotMaterial;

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
  group.traverse(obj => { if (obj.isMesh) obj.castShadow = true; });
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

