'use strict';

/* ---- падение и конвульсии при половинном HP: 3-5 сек, затем подъём ---- */

const FALL_DUR = 0.5, RISE_DUR = 0.5;

function startCollapse(e) {
  resetClapPose(e);
  cancelTankRevival(e);
  e.halfDone = true;
  e.downT = 0.0001;
  e.downDur = 3 + Math.random() * 2;
  measureLift(e);
  Snd.collapse();
}

// подъём, чтобы тело не пересекало пол: замер глубины по всему циклу конвульсий
function measureLift(e) {
  // Сбрасываем остаток позы ходьбы: наклон корпуса (def.lean) при замере на 90°
  // уводил габариты в глубокий угол — из-за этого тело висело над полом.
  const br = e.rig.bodyRoot;
  br.rotation.x = 0;
  br.position.y = 0;
  const rot = e.mesh.rotation.x, scl = e.mesh.scale.x;
  e.mesh.rotation.x = Math.PI / 2;
  e.mesh.scale.setScalar(e.baseScale); // при полном масштабе, даже если спавн ещё идёт
  // При конвульсиях конечности качаются и иногда оказываются выше, чем в позе замера,
  // поэтому берём минимальную глубину по всему диапазону tw: тело rests на живот
  // (самая низкая точка цикла), а не висит над полом.
  let lift = Infinity;
  for (let tw = -2; tw <= 2.001; tw += 0.25) {
    br.rotation.z = 0.35 + tw * 0.18;
    setDownPose(e.rig, tw, Math.abs(tw));
    const box = new THREE.Box3().setFromObject(e.mesh); // сам обновляет матрицы
    lift = Math.min(lift, -box.min.y);
  }
  e.lift = Math.max(0, lift) / e.baseScale; // в локальных единицах
  br.rotation.z = 0.35;
  setDownPose(e.rig, 0, 0);
  e.mesh.rotation.x = rot;
  e.mesh.scale.setScalar(scl);
  e.mesh.updateMatrixWorld(true);
}

function updateCollapse(e, dt) {
  if (finisher?.enemy === e) return;
  const t = e.downT + dt;
  const dur = e.downDur;

  if (t >= dur) {
    // встал: сбрасываем позу, дальше обычное поведение
    e.downT = 0;
    e.mesh.rotation.x = 0;
    e.mesh.position.y = 0;
    e.hitCd = Math.max(e.hitCd, 0.5); // передышка, чтобы не бить сразу после подъёма
    Snd.getUp();
    return;
  }
  e.downT = t;

  // наклон корпуса: падение -> лежим и конвульсируем -> подъём
  let pitch;
  if (t < FALL_DUR) pitch = (t / FALL_DUR) * Math.PI / 2;
  else if (t > dur - RISE_DUR) pitch = ((dur - t) / RISE_DUR) * Math.PI / 2;
  else pitch = Math.PI / 2;
  e.mesh.rotation.x = pitch;

  const rig = e.rig;
  if (t < FALL_DUR || t > dur - RISE_DUR) {
    // падение и подъём: фиксированная скрученная поза
    setDownPose(rig, 0, 0);
    rig.bodyRoot.rotation.z = 0.35;
    e.mesh.position.y = e.lift * e.mesh.scale.x * Math.sin(pitch); // подъём ~ sin(наклон), тело лежит на полу
  } else {
    // конвульсии: дрожащие конечности и подёргивания корпуса
    const tw = Math.sin(t * 29.3) + 0.6 * Math.sin(t * 43.7 + 1.3) + 0.4 * Math.sin(t * 17.9 + 4.1);
    setDownPose(rig, tw, Math.abs(tw));
    rig.bodyRoot.rotation.z = 0.35 + tw * 0.18;
    e.mesh.position.y = e.lift * e.mesh.scale.x * Math.sin(pitch);
  }
}

// скрученная поза лёжа: согнутые ноги, подпертые руки; tw — дрожь, jerk — подёргивания
function setDownPose(rig, tw, jerk) {
  const [l0, l1] = rig.legs;
  const [a0, a1] = rig.arms;
  l0.hip.rotation.x = -0.9 + tw * 0.35;
  l1.hip.rotation.x = 0.7 + tw * 0.35;
  l0.knee.rotation.x = 1.3 + jerk * 0.4;
  l1.knee.rotation.x = 1.3 + jerk * 0.4;
  a0.shoulder.rotation.x = 0.8 + tw * 0.5;
  a1.shoulder.rotation.x = -0.5 + tw * 0.5;
  a0.elbow.rotation.x = -0.9 + tw * 0.3;
  a1.elbow.rotation.x = -0.9 + tw * 0.3;
}
