'use strict';

const missionUI = {};
for (const id of ['level', 'shop', 'route', 'arrow', 'objective', 'countdown', 'use', 'travel']) {
  missionUI[id] = document.getElementById(id);
}

function showResult(won) {
  const title = document.getElementById('outcome');
  title.textContent = won ? 'ВЫ СБЕЖАЛИ С НЯШМАША' : 'ИГРА ОКОНЧЕНА';
  title.classList.toggle('danger', !won);
  document.getElementById('result-floor').hidden = !factory;
  document.getElementById('last-floor').textContent = factory?.floor.number || '';
  restartBtn.textContent = factory && !won ? 'ПОВТОРИТЬ ЭТАЖ' : 'ЕЩЁ РАЗ';
  document.getElementById('mission').hidden = true;
  document.body.classList.remove('static', 'sunlight', 'blackout');
}

function returnToMenu() {
  resetDeathScene();
  Music.stop();
  clearCombat();
  restoreArena();
  state = 'menu';
  restoreRewards();
  applyGunVisual();
  updateGroundShadows();
  gameoverScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  lowhpVigEl.classList.add('hidden');
  damageVigEl.style.opacity = '0';
  reloadWrapEl.classList.add('hidden');
}

function updateMission(f) {
  const ui = missionUI;
  const transit = f.phase === 'closing' || f.phase === 'ride';
  const office = f.phase === 'office' || f.phase === 'opening';
  const arrival = f.phase === 'arrival';
  const ready = f.phase === 'ready';
  const final = f.number === 1;
  const door = office || arrival ? f.entry : f.exit;
  const near = nearPortal(door);
  const atExit = nearFinalExit(f);
  const atLathe = state === 'playing' && latheInReach();
  const goToLathe = f.tutorial?.step === 'lathe';
  const crowdTarget = f.tutorial?.step === 'crowd' ? f.tutorial.robots[1].mesh.position : null;
  const number = f.phase === 'ride' && f.time < .8 ? f.number + 1 : f.number;
  function label(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }
  label(ui.level, 'ЭТАЖ ' + number);
  label(ui.shop, office ? 'Кабинет Артёма' : f.plan.shop.name);
  label(ui.travel, '↓  ' + number);
  if (transit) (f.phase === 'closing' ? f.exit : f.entry).cabin.userData.setText(String(number));
  ui.travel.hidden = !transit;
  ui.route.hidden = transit || f.phase === 'unseal';
  let prompt = '', objective = final ? 'К выходу' : 'Вызови лифт';
  if (office || arrival) objective = 'В цех';
  if (f.phase === 'office' && near) prompt = '[E] Открыть дверь';
  if (f.phase === 'search' && near && !final) prompt = '[E] Вызвать лифт';
  if (goToLathe && !near) objective = 'К токарному станку';
  if (crowdTarget && !near) objective = 'К группе роботов';
  if (f.phase === 'defence') objective = final ? 'Открой дверь' : 'До прибытия';
  if (ready) {
    objective = final ? 'Открой дверь' : 'Войди в лифт';
  }
  if (atExit) prompt = 'Удерживай E   ·   ' + Math.floor(f.turn * 10) + '%';
  const reward = atExit || state !== 'playing' ? null : rewardTarget(f);
  if (reward) prompt = (reward.blocked ? '' : '[E] ') + reward.label;
  else if (f.trial && !atExit) objective = 'Испытание · ' + f.trial.remaining;
  if (atLathe) prompt = stationCombatActive(f) ? 'Заверши бой' : '[E] Выточить оружие';
  label(ui.use, prompt);
  ui.use.style.setProperty('--progress', f.turn * 10 + '%');
  label(ui.objective, objective);
  const remaining = f.phase === 'defence' && !final
    ? fmtTime(Math.ceil(LIFT_WAIT_SECONDS - f.time)).padStart(5, '0') : '';
  label(ui.countdown, remaining);
  f.exit.display?.userData.setText(remaining || (ready ? '00:00' : 'ЛИФТ'));
  const practiceTarget = goToLathe ? f.lathe.control : crowdTarget;
  const target = practiceTarget && !near ? practiceTarget : door;
  const targetZ = arrival ? door.z - 1.5 : target.z;
  const angle = Math.atan2(target.x - player.x, player.z - targetZ) + yaw;
  ui.arrow.style.transform = 'rotate(' + angle + 'rad)';
  ui.arrow.hidden = atLathe || (near && !arrival);
  updateTutorialHint(f);
  document.body.classList.toggle('blackout', enabled('power_outage') && elapsed % 10 >= 9 && !transit);
  document.body.classList.toggle('static', f.interference > 0);
  document.body.classList.toggle('sunlight', f.phase === 'unseal');
}
