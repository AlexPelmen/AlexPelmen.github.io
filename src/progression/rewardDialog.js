'use strict';

const rewardDialog = document.getElementById('reward');
const rewardBody = document.getElementById('reward-body');
const rewardActions = document.getElementById('reward-actions');
rewardDialog.addEventListener('cancel', event => event.preventDefault());

function rewardText(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function displayEffect(effect) {
  const value = effect.effect_value;
  if (typeof value === 'boolean') return value ? '✓' : '✕';
  const unit = effect.effect_subject === 'applause_duration' ? ' с' : '';
  if (value.startsWith('x')) return '×' + Number(value.slice(1)).toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  return value.replace(/^=/, '').replace(/^-/, '−') + unit;
}

function renderCard(card) {
  const panel = document.createElement('article');
  const effectOnly = !card.id;
  if (effectOnly) panel.className = 'effect-only';
  else {
    const icon = document.createElement('img');
    icon.alt = '';
    icon.src = 'icons/' + encodeURIComponent(card.id) + '.svg';
    panel.append(icon);
  }
  const content = document.createElement('div');
  if (!effectOnly) {
    rewardText(content, 'h3', card.name);
    rewardText(content, 'p', card.desc);
  }
  for (const effect of card.effects) {
    const subject = catalog.subjects.get(effect.effect_subject);
    const row = document.createElement('div');
    row.className = 'effect-line';
    const limit = effect.max == null ? '' : ' (макс. ' + effect.max + ')';
    rewardText(row, effectOnly ? 'h3' : 'span', subject.name + limit);
    rewardText(row, 'strong', displayEffect(effect));
    content.append(row);
    if (effectOnly) rewardText(content, 'p', subject.desc);
  }
  panel.append(content);
  rewardBody.replaceChildren(panel);
}

function showReward(title, info, card) {
  rewardDialog.classList.remove('trait-roll');
  document.getElementById('reward-title').textContent = title;
  document.getElementById('reward-info').textContent = info;
  rewardActions.replaceChildren();
  rewardBody.replaceChildren();
  if (card) renderCard(card);
  if (!rewardDialog.open) {
    firing = false;
    for (const key in keys) keys[key] = false;
    rewardDialog.showModal();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  rewardDialog.scrollTop = 0;
}

function closeReward(lock = true) {
  if (!rewardDialog.open) return;
  rewardDialog.classList.remove('trait-roll');
  rewardDialog.close();
  if (lock && (state === 'playing' || state === 'machining')) requestLock();
}

function rewardButton(label, fn, secondary = false) {
  const button = rewardText(rewardActions, 'button', label);
  if (secondary) button.className = 'outline';
  button.onclick = () => {
    if (!rewardDialog.open || !button.isConnected || !['playing', 'machining'].includes(state)) return;
    fn();
  };
  if (!secondary && rewardActions.firstChild === button) button.focus({ preventScroll: true, focusVisible: false });
}

function acceptReward(card, kind, after, weapon) {
  after?.();
  grantReward(card, kind, weapon);
  // Случайная награда открывает вторую карточку в этом же окне.
  if (!card.effects.some(e => ['random_effect', 'random_item'].includes(e.effect_subject))) closeReward();
}

function revealReward(card, kind, title) {
  showReward(title, card ? '' : 'Доступных наград не осталось.', card);
  rewardButton(kind === 'item' ? 'Забрать' : 'Принять', () => {
    if (card) acceptReward(card, kind);
    else closeReward();
  });
}

function offerChoice(pool, kind, title, info, after, previous) {
  const card = pickReward(pool, previous);
  if (!card) return false;
  const item = kind === 'item';
  showReward(title, item ? title + ' носил в кармане «' + card.name + '».' : info, card);
  rewardButton(item ? 'Забрать' : 'Принять', () => acceptReward(card, kind, after));
  if (!previous && pool.some(c => c !== card && !progress.seen.has(c.id))) {
    const label = item ? 'Выкинуть' : kind === 'trait' ? 'Отказаться' : 'Переделать!';
    rewardButton(label, () => offerChoice(pool, kind, title, info, after, card), true);
  }
  return true;
}

function traitPool() {
  return catalog.traits.filter(c => !c.acquisition);
}

function showTraitRoll() {
  if (!traitPool().some(c => !progress.seen.has(c.id))) return false;
  showReward('Бросок судьбы', 'Подготовка следующего цеха…');
  rewardDialog.classList.add('trait-roll');
  const stage = document.createElement('div');
  stage.className = 'trait-roll-stage';
  stage.setAttribute('aria-hidden', 'true');
  const die = document.createElement('div');
  die.className = 'trait-die';
  for (let i = 0; i < 6; i++) {
    const face = document.createElement('span');
    face.className = 'trait-face';
    die.append(face);
  }
  stage.append(die);
  rewardBody.append(stage);
  return true;
}

function offerTrait() {
  return offerChoice(traitPool(), 'trait', 'Было сложно, но Артём справился',
    'Роботяги теперь будут называть его…');
}

function specialMachine(station, consume) {
  const { name, desc, effects } = station.data;
  const card = effects[0];
  const action = card.effects[0].effect_subject;
  showReward(name, desc, card);
  if (action === 'remove_negative_item') {
    const choices = progress.entries.filter(e => e.kind === 'item' && e.card.positive === false);
    if (!choices.length) rewardText(rewardBody, 'p', 'Нет отрицательных предметов.');
    else {
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Предмет для измельчения');
      for (const e of choices) rewardText(select, 'option', e.card.name);
      const preview = () => {
        renderCard(choices[select.selectedIndex].card);
        rewardBody.prepend(select);
      };
      select.onchange = preview;
      rewardBody.prepend(select);
      preview();
      rewardButton('Измельчить', () => {
        shredItem(choices[select.selectedIndex]);
        consume();
        closeReward();
      });
    }
  } else if (action === 'remove_weapon') {
    WEAPONS.forEach((weapon, i) => {
      if (weaponAvailable(i)) rewardButton('Сжать · ' + weapon.name,
        () => acceptReward(card, 'effect', consume, i));
    });
  } else {
    rewardButton(action === 'start_trial' ? 'Начать' : card.name,
      () => acceptReward(card, 'effect', consume));
  }
  if (action === 'remove_negative_item' || action === 'remove_weapon' || action === 'start_trial') {
    rewardButton('Отмена', () => closeReward(), true);
  }
}
