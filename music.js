'use strict';

/* --------------------------- музыка: процедурный метал (WebAudio) --------------------------- */

const Music = {
  playing: false,
  muted: false,
  bpm: 148,
  step: 0,
  nextTime: 0,
  timer: null,
  master: null,
  guitarBus: null,

  // два риффа по 32 шага (полутоны от E2 = 82.41 Гц)
  riffA: [0,0,0,0,0,0,0,0, 3,3,3,3,3,3,3,2, 2,2,0,0,0,0,0,0, 5,5,5,5,5,4,4,3],
  riffB: [0,0,0,0,0,0,0,0, 10,10,10,10,10,10,10,10, 7,7,7,7,7,7,7,7, 5,5,5,5,5,5,5,5],

  freq(note) { return 82.41 * Math.pow(2, note / 12); },

  start() {
    if (!Snd.ctx || !Snd.noiseBuf) return; // нет AudioContext — игра без музыки
    this.stop();
    const ctx = Snd.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.38;
    this.master.connect(ctx.destination);

    // гитарный автобус: дисторшн -> низкий фильтр
    this.guitarBus = ctx.createGain();
    this.guitarBus.gain.value = 0.5;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 6);
    }
    shaper.curve = curve;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2800;
    this.guitarBus.connect(shaper);
    shaper.connect(lp);
    lp.connect(this.master);

    this.step = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.schedule(), 25);
    this.playing = true;
  },

  schedule() {
    const ctx = Snd.ctx;
    if (!ctx) return;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      this.nextTime += 60 / this.bpm / 4; // 16-е ноты
    }
  },

  playStep(s, t) {
    const ctx = Snd.ctx;
    const bar = Math.floor(s / 16);
    const beat = s % 16;
    const riff = (bar === 1 || bar === 2) ? this.riffB : this.riffA;

    // гитара: power chord (кивка + квинта)
    const note = riff[s % 32];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.14);
    g.connect(this.guitarBus);
    for (const half of [0, 7]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = this.freq(note + half);
      osc.detune.value = half === 0 ? -6 : 6;
      osc.connect(g);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    // бочка — каждая чётная 16-я
    if (beat % 2 === 0) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.5, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g2);
      g2.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    // малый барабан — биты 4 и 12 + добивка в конце 4-го такта
    const snare = beat === 4 || beat === 12 || (bar === 3 && (beat === 13 || beat === 15));
    if (snare) {
      const src = ctx.createBufferSource();
      src.buffer = Snd.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900;
      bp.Q.value = 0.7;
      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.3, t);
      g3.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(bp);
      bp.connect(g3);
      g3.connect(this.master);
      src.start(t);
      src.stop(t + 0.18);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      const g4 = ctx.createGain();
      g4.gain.setValueAtTime(0.2, t);
      g4.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g4);
      g4.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    // хэт — все 16-х, акцент на сильных долях
    const src = ctx.createBufferSource();
    src.buffer = Snd.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8000;
    const g5 = ctx.createGain();
    const vol = beat % 4 === 0 ? 0.12 : 0.05;
    g5.gain.setValueAtTime(vol, t);
    g5.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    src.connect(hp);
    hp.connect(g5);
    g5.connect(this.master);
    src.start(t);
    src.stop(t + 0.05);
  },

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.master) { this.master.disconnect(); this.master = null; }
    this.guitarBus = null;
    this.playing = false;
  },

  pause() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  },

  resume() {
    if (this.timer || !this.playing || !Snd.ctx) return;
    this.nextTime = Snd.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.schedule(), 25);
  },

  setIntensity(w) { this.bpm = 148 + Math.min(w * 2, 34); },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.38;
    return !this.muted;
  },
};

