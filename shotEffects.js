'use strict';

function prepareShot(w, damage) {
  const last = mag === 1;
  const free = enabled('infinite_ammo') || chance('free_shot_chance');
  if (!free) mag = Math.max(0, mag - (chance('extra_ammo_chance') ? 2 : 1));
  let scale = stat('damage');
  if (w.snd === 'pistol') scale *= stat('pistol_damage');
  if (last) scale *= stat('last_shot_damage');
  if (chance('double_damage_chance')) scale *= 2;
  if (chance('half_damage_chance')) scale *= .5;
  const pellets = chance('misfire_chance') ? 0 : w.pellets * (chance('triple_bullet_chance') ? 3 : 1);
  if (pellets && chance('self_ricochet_chance')) damagePlayer(damage * scale / 3);
  return { scale, pellets, fatal: last && enabled('last_shot_kill') };
}

function hitDamage(shot, enemy, damage) {
  if (enemy.skill !== 'director' && (shot.fatal || (enemy.downT && enabled('fallen_shot_kill')))) {
    return enemy.hp;
  }
  const key = { runner: 'damage_red', chaser: 'damage_yellow', tank: 'damage_purple' }[enemy.type];
  return damage * shot.scale * (key ? stat(key) : 1);
}
