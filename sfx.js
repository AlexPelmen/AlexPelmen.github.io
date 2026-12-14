'use strict';

/* --------------------------- звук (WebAudio, без ассетов) --------------------------- */

const Snd = {
  ctx: null,
  noiseBuf: null,

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = Math.floor(this.ctx.sampleRate); // 1 секунда шума
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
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
    gain.connect(this.ctx.destination);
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
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  },

  shoot()       { this.tone('square', 480, 90, 0.09, 0.10); this.noise(0.05, 0.08, 4000, 500, 'highpass'); },
  hit()         { this.tone('triangle', 950, 480, 0.06, 0.09); },
  kill()        { this.tone('sawtooth', 320, 45, 0.22, 0.14); this.noise(0.18, 0.10, 1600, 120, 'lowpass'); },
  hurt()        { this.tone('sawtooth', 150, 55, 0.24, 0.16); },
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
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 1.1);
    this.tone('sine', 180, 42, 0.7, 0.3);          // саб-удар для веса
    this.noise(0.8, 0.15, 3000, 800, 'bandpass', 0.15); // хвост-свист
  },
  collapse()    { this.tone('sawtooth', 150, 45, 0.4, 0.14); this.noise(0.35, 0.10, 800, 100, 'lowpass'); },
  getUp()       { this.tone('sawtooth', 55, 200, 0.22, 0.10); },
  reloadStart() { this.tone('square', 240, 170, 0.07, 0.07); },
  reloadEnd()   { this.tone('square', 480, 760, 0.08, 0.09); },
  orb()         { this.tone('sine', 620, 1240, 0.14, 0.10); },
  waveStart()   { this.tone('sine', 180, 720, 0.35, 0.10); this.tone('sine', 240, 960, 0.35, 0.07, 0.08); },
  waveClear()   { this.tone('sine', 520, 1040, 0.3, 0.12); this.tone('sine', 780, 1560, 0.3, 0.08, 0.1); },
  shootShotgun() { this.tone('square', 260, 55, 0.18, 0.16); this.noise(0.16, 0.14, 2500, 300, 'lowpass'); },
  shootSniper()  { this.tone('sawtooth', 900, 60, 0.25, 0.15); this.noise(0.2, 0.12, 6000, 400, 'highpass'); },
  weaponSwitch() { this.tone('square', 340, 520, 0.06, 0.06); this.tone('square', 520, 340, 0.06, 0.05, 0.06); },
  bossAlarm()    { this.tone('sawtooth', 110, 220, 0.4, 0.14); this.tone('sawtooth', 165, 330, 0.4, 0.10, 0.15); this.noise(0.5, 0.06, 400, 900, 'bandpass'); },
  bossCharge()   { this.tone('sawtooth', 90, 320, 0.3, 0.12); },
  chaserShot()  { this.tone('triangle', 760, 230, 0.11, 0.08); },
  bossShot()     { this.tone('square', 500, 140, 0.12, 0.10); this.noise(0.1, 0.06, 3000, 600, 'bandpass'); },
  bossDie()      { this.tone('sawtooth', 220, 30, 0.7, 0.2); this.noise(0.6, 0.16, 2000, 80, 'lowpass'); this.tone('sine', 60, 25, 0.8, 0.15, 0.1); },
};

