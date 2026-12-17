'use strict';

const tutorialPanel = document.getElementById('tutorial-hint');
const tutorialStep = document.getElementById('tutorial-step');
const tutorialNote = document.getElementById('tutorial-note');

function startTutorial(floor) {
  floor.tutorial = { step: 'shoot', robots: [] };
  spawnTutorialRobot(floor.tutorial, 3, 21);
}

function spawnTutorialRobot(lesson, x, z) {
  spawnEnemy('runner', undefined, { x, z });
  lesson.robots.push(enemies[enemies.length - 1]);
}

function isTutorialRobot(enemy) {
  return factory?.floor?.tutorial?.robots.includes(enemy) ?? false;
}

function tutorialDamage(enemy, damage) {
  if (!isTutorialRobot(enemy)) return damage;
  const lesson = factory.floor.tutorial;
  if (lesson.step !== 'shoot') return 0;
  lesson.step = 'reload';
  return enemy.hp - enemy.maxHp / 2;
}

function tutorialNeedsReload() {
  return factory?.floor?.tutorial?.step === 'reload';
}

function tutorialReloaded() {
  if (tutorialNeedsReload()) factory.floor.tutorial.step = 'finish';
}

function tutorialAllowsFinisher(target) {
  if (!target || !isTutorialRobot(target.enemy)) return true;
  return factory.floor.tutorial.step === (target.grab ? 'grab' : 'finish');
}

function updateTutorialRobot(enemy, dt) {
  if (!isTutorialRobot(enemy)) return false;
  if (enemy.downT) {
    const { step } = factory.floor.tutorial;
    if (step === 'reload' || step === 'finish') {
      // Оставляем время перезарядиться и подойти к лежащему роботу.
      const hold = enemy.downDur - RISE_DUR - .1;
      dt = Math.min(dt, Math.max(0, hold - enemy.downT));
    }
    updateCollapse(enemy, dt);
  }
  return true;
}

function advanceTutorialFinisher(action) {
  const lesson = factory.floor.tutorial;
  lesson.robots.length = 0;
  lesson.step = action.grab ? 'dash' : 'grab';
  if (!action.grab) spawnTutorialRobot(lesson, 3, 16);
}

function clearTutorialRobots(lesson) {
  for (const robot of lesson.robots) {
    if (!unregisterEnemy(robot)) continue;
    scene.remove(robot.mesh);
    for (const material of robot.mats) material.dispose();
    const voice = RobotAudio.voices.get(robot);
    if (voice) RobotAudio.release(robot, voice);
  }
  lesson.robots.length = 0;
}

function endTutorial(floor) {
  if (floor.tutorial) clearTutorialRobots(floor.tutorial);
  floor.tutorial = null;
}

function tutorialDashed() {
  const lesson = factory?.floor?.tutorial;
  if (lesson?.step === 'dash') lesson.freeDashStarted = true;
}

function tutorialAllowsDashHit(enemy) {
  return !isTutorialRobot(enemy) || factory.floor.tutorial.step === 'crowd';
}

function updateTutorial(floor) {
  const lesson = floor.tutorial;
  if (lesson?.step === 'dash' && lesson.freeDashStarted && dashT <= 0) {
    const row = [-1.6, 0, 1.6].map(offset => floor.entry.x + offset);
    const firstZ = floor.entry.z - 5;
    const playerInRow = row.some(x => Math.hypot(player.x - x, player.z - firstZ) < 1.5);
    const z = playerInRow ? firstZ + 3 : firstZ;
    for (const x of row) spawnTutorialRobot(lesson, x, z);
    lesson.step = 'crowd';
  }
  if (lesson?.step !== 'crowd') return;
  const hit = lesson.robots.filter(robot => robot.halfDone);
  if (hit.length && hit.every(robot => robot.downT === 0 || robot.downT >= FALL_DUR)) {
    clearTutorialRobots(lesson);
    lesson.step = 'lathe';
  }
}

const tutorialPrompts = {
  shoot: 'Чтобы выстрелить - нажми ЛКМ',
  reload: 'Чтобы перезарядить пистолет, нажми R',
  finish: 'Лежачего противника можно добить. Для этого подойди к нему и нажми E. Это требует единицы энергии.',
  grab: 'Стоячего робота можно избить руками. Для этого подойди к нему и нажми E. Это требует 3 единицы энергии.',
  dash: 'Чтобы уклоняться от атак противников используй дэш. Для этого во время движения нажми на Shift.',
  crowd: 'Дэш позволяет сбивать с ног толпы противников. Попробуй использовать дэш в толпу роботов, чтобы сбить их с ног.',
  lathe: 'Теперь подойди к токарному станку и выточи себе оружие. Выбирай с умом, металл стоит дорого',
};

function updateTutorialHint(floor) {
  const step = floor.tutorial?.step;
  tutorialPanel.hidden = !step;
  if (!step) return;
  let prompt = tutorialPrompts[step];
  let note = 'Можно сразу подойти к станку или вызвать лифт.';
  if (step === 'grab' && finisher?.grab) {
    prompt = 'Быстро нажимай E   ·   ' + finisher.taps + ' из ' + GRAB_TAPS;
    if (finisher.slamAt !== null) prompt = 'Захват выполнен';
  }
  if (step === 'dash') {
    note = 'Бегуны дают здоровье, преследователи и тяжёлые роботы — патроны.';
  }
  if (step === 'crowd') {
    const robots = floor.tutorial.robots;
    note = 'Сбито роботов: ' + robots.filter(robot => robot.halfDone).length + ' из ' + robots.length;
  }
  if ((step === 'dash' || step === 'crowd') && !runResources.energy) {
    note += ' Рывок за 1 заряд. Подожди восстановления энергии.';
  }
  if (step === 'lathe') note = 'Хочешь продолжить с пистолетом? Вызови лифт.';
  if (tutorialStep.textContent !== prompt) tutorialStep.textContent = prompt;
  if (tutorialNote.textContent !== note) tutorialNote.textContent = note;
}
