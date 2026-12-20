'use strict';

/* --------------------------- звук (WebAudio, без ассетов) --------------------------- */

const Snd = {
  ctx: null,
  noiseBuf: null,
  volume: 1,
  master: null,
  lastHit: -1,
  lastChaserShot: -1,
  lastChaserGain: 0,
  lastFlyby: -1,
  robotRange: 18,

  distanceGain(distance) {
    return Math.max(0, 1 - distance / this.robotRange) / (1 + distance * distance * .013);
  },

  // На 22 м выстрелы и попадания сохраняют половину уровня вблизи.
  combatGain(distance) {
    return 1 / (1 + (distance / 22) ** 2);
  },

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.bank = makeSoundBank(this.ctx);
    this.bus = this.ctx.createDynamicsCompressor();
    this.bus.threshold.value = -6;
    this.bus.knee.value = 5;
    this.bus.ratio.value = 10;
    this.bus.attack.value = .002;
    this.bus.release.value = .10;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.bus.connect(this.master);
    this.master.connect(this.ctx.destination);
    const len = Math.floor(this.ctx.sampleRate); // 1 секунда шума
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  },

  setVolume(volume) {
    this.volume = volume;
    if (this.master) this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, .02);
  },

  sample(name, volume, rate, pan, offset = 0, delay = 0) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank[name];
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    const stereo = pan != null && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = pan;
      gain.connect(stereo);
      stereo.connect(this.bus);
    } else gain.connect(this.bus);
    src.loop = name === 'modem';
    src.start(this.ctx.currentTime + delay, offset % src.buffer.duration);
    return { src, gain: gain.gain, pan: stereo && stereo.pan };
  },

  tone(type, f0, f1, dur, vol, delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  },

  noise(dur, vol, f0, f1, filterType, delay) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + (delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType || 'bandpass';
    filt.frequency.setValueAtTime(Math.max(20, f0), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    filt.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.bus);
    src.start(t);
    src.stop(t + dur + 0.05);
  },

  shoot()       { this.sample('rifle', .49, .96 + Math.random() * .08); },
  hit(distance) {
    // One metallic accent for pellets that land together.
    const level = this.combatGain(distance);
    if (!this.ctx || !level || this.ctx.currentTime - this.lastHit < .035) return;
    this.lastHit = this.ctx.currentTime;
    this.sample('impact', .33 * level, .85 + Math.random() * .30, null, 0, .027);
  },
  kill()        { this.tone('sawtooth', 320, 45, 0.22, 0.14); this.noise(0.18, 0.10, 1600, 120, 'lowpass'); },
  hurt(source) {
    const rate = .92 + Math.random() * .16;
    if (source === 'projectile') this.sample('energyHit', .45, rate);
    else this.sample('bodyHit', .52, rate);
  },
  flyby(dx, dy, dz) {
    if (!this.ctx || this.ctx.currentTime - this.lastFlyby < .06) return;
    const distance = Math.hypot(dx, dy, dz);
    if (distance >= 4) return;
    const pan = .93 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(distance, .8);
    this.sample('flyby', .38 * (1 - distance / 4), .93 + Math.random() * .14, pan);
    this.lastFlyby = this.ctx.currentTime;
  },
  dash() {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    // протяжный шумовой «вжух» ~1 сек с удержанием громкости
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 0.7;
    filt.frequency.setValueAtTime(220, t);
    filt.frequency.exponentialRampToValueAtTime(3400, t + 0.55);
    filt.frequency.exponentialRampToValueAtTime(500, t + 1.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.07);
    g.gain.setValueAtTime(0.55, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.bus);
    src.start(t);
    src.stop(t + 1.1);
    this.tone('sine', 180, 42, 0.7, 0.3);          // саб-удар для веса
    this.noise(0.8, 0.15, 3000, 800, 'bandpass', 0.15); // хвост-свист
  },
  collapse()    { this.tone('sawtooth', 150, 45, 0.4, 0.14); this.noise(0.35, 0.10, 800, 100, 'lowpass'); },
  getUp()       { this.tone('sawtooth', 55, 200, 0.22, 0.10); },
  reloadMove(duration, returning = false) {
    const rate = Math.min(1.25, Math.max(1, 1.1 / duration)) * (returning ? .9 : .96);
    this.sample('reloadRattle', .27, rate, returning ? .48 : .22);
  },
  reloadMagazine(duration, inserting) {
    this.sample(inserting ? 'reloadInsert' : 'reloadRemove', inserting ? .72 : .61,
      .95 * Math.min(1.25, Math.max(1, 1.1 / duration)), .55);
  },
  latheCycle(cutStart, cutEnd) {
    const cut = cutEnd - cutStart;
    this.sample('impact', .23, .78, null, 0, .28);
    this.tone('triangle', 48, 132, .58, .2, .28);
    this.tone('sawtooth', 127, 108, cut, .095, cutStart);
    this.noise(cut, .21, 3900, 1800, 'bandpass', cutStart);
    for (let i = 0; i < 4; i++) {
      this.noise(.26, .13, 6200, 3100, 'bandpass', cutStart + i * cut / 4);
    }
    this.tone('triangle', 110, 39, .38, .15, cutEnd);
    this.sample('impact', .17, 1.18, null, 0, cutEnd + .23);
  },
  liftArrival() {
    this.tone('sine', 988, 988, 1.25, .21);
    this.tone('sine', 1978, 1978, .68, .07);
    this.tone('sine', 2968, 2968, .33, .035);
    this.noise(.58, .24, 950, 210, 'bandpass', .08);
    this.tone('triangle', 148, 68, .52, .12, .08);
    this.noise(.12, .21, 390, 85, 'lowpass', .52);
  },
  waveStart()   { this.tone('sine', 180, 720, 0.35, 0.10); this.tone('sine', 240, 960, 0.35, 0.07, 0.08); },
  waveClear()   { this.tone('sine', 520, 1040, 0.3, 0.12); this.tone('sine', 780, 1560, 0.3, 0.08, 0.1); },
  shootShotgun() { this.sample('shotgun', .64, .97 + Math.random() * .06); },
  shootSniper()  { this.sample('sniper', .61, .98 + Math.random() * .04); },
  shootPistol()  { this.sample('pistol', .44, .96 + Math.random() * .08); },
  weaponSwitch() { this.tone('square', 340, 520, 0.06, 0.06); this.tone('square', 520, 340, 0.06, 0.05, 0.06); },
  bossAlarm()    { this.tone('sawtooth', 110, 220, 0.4, 0.14); this.tone('sawtooth', 165, 330, 0.4, 0.10, 0.15); this.noise(0.5, 0.06, 400, 900, 'bandpass'); },
  bossCharge()   { this.tone('sawtooth', 90, 320, 0.3, 0.12); },
  chaserShot(distance) {
    const level = this.combatGain(distance);
    if (!this.ctx || !level) return;
    if (this.ctx.currentTime - this.lastChaserShot < .04 && level <= this.lastChaserGain * 2) return;
    this.lastChaserShot = this.ctx.currentTime;
    this.lastChaserGain = level;
    this.sample('rifle', .15 * level, 1.24);
    this.tone('triangle', 760, 230, .11, .08 * level);
  },
  bossShot(distance) {
    const level = this.combatGain(distance);
    if (!level) return;
    this.sample('shotgun', .30 * level, .82);
    this.tone('square', 500, 140, .12, .10 * level);
  },
  bossDie()      { this.tone('sawtooth', 220, 30, 0.7, 0.2); this.noise(0.6, 0.16, 2000, 80, 'lowpass'); this.tone('sine', 60, 25, 0.8, 0.15, 0.1); },
};

