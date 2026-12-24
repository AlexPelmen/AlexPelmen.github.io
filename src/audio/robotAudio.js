'use strict';

const RobotAudio = {
  voices: new Map(),
  cooldown: 0,

  release(e, voice) {
    const now = Snd.ctx.currentTime;
    voice.gain.setTargetAtTime(0, now, .007);
    voice.src.stop(now + .035);
    this.voices.delete(e);
  },

  stop() {
    stopCheering();
    for (const [e, voice] of this.voices) this.release(e, voice);
    this.cooldown = 0;
  },

  // Keep only nearby robots. A large wave costs one distance check per robot at 25 Hz.
  update(dt) {
    if (!Snd.ctx || state !== 'playing') return;
    this.cooldown -= dt;
    if (this.cooldown > 0) return;
    this.cooldown = .04;
    const walking = [], fallen = [];
    for (const e of enemies) {
      if (finisher?.grab && finisher.enemy === e) continue;
      const down = e.downT > 0;
      if (down ? e.downT < FALL_DUR || e.downT > e.downDur - RISE_DUR
               : !e.walking || !e.onGround) continue;
      const dx = e.mesh.position.x - player.x, dz = e.mesh.position.z - player.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 >= Snd.robotRange * Snd.robotRange) continue;
      const list = down ? fallen : walking, limit = down ? 2 : 3;
      // Slight priority for existing voices prevents chatter when distances tie.
      const rank = this.voices.has(e) ? dist2 * .88 : dist2;
      if (list.length === limit && rank >= list[limit - 1].rank) continue;
      let i = list.length;
      while (i > 0 && rank < list[i - 1].rank) i--;
      list.splice(i, 0, { e, down, dx, dz, dist2, rank });
      if (list.length > limit) list.pop();
    }
    const selected = walking.concat(fallen);
    if (finisher?.grab) selected.push({ e: finisher.enemy, down: true, dx: 0, dz: 0, dist2: 0 });
    for (const [e, voice] of this.voices) {
      if (!selected.some(item => item.e === e)) this.release(e, voice);
    }
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    for (const item of selected) this.play(item, rightX, rightZ);
  },

  play({ e, down, dx, dz, dist2 }, rightX, rightZ) {
    const dist = Math.sqrt(dist2);
    const pan = .85 * (dx * rightX + dz * rightZ) / Math.max(1, dist);
    const volume = (down ? .18 : .105) * Snd.distanceGain(dist);
    // Each reversal of the animated hip starts the opposite motor stroke.
    const step = down ? null : Math.floor(e.walkPhase / Math.PI + .5);
    const prev = this.voices.get(e);
    if (prev && prev.step === step) {
      prev.gain.setTargetAtTime(volume, Snd.ctx.currentTime, .02);
      if (prev.pan) prev.pan.setTargetAtTime(pan, Snd.ctx.currentTime, .02);
      return;
    }
    if (prev) this.release(e, prev);
    const name = down ? 'modem' : step % 2 ? 'reverse' : 'forward';
    const rate = down ? (e.type === 'tank' ? .95 : 1)
      : (e.isBoss ? .66 : e.type === 'tank' ? .79 : e.type === 'chaser' ? .93 : 1.06);
    const offset = down ? Math.max(0, e.downT - FALL_DUR) * rate : 0;
    const voice = Snd.sample(name, 0, rate, pan, offset);
    voice.gain.setTargetAtTime(volume, Snd.ctx.currentTime, .006);
    voice.step = step;
    this.voices.set(e, voice);
  },
};
