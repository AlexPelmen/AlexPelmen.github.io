'use strict';

const LIFT_MOTOR = { air: .52, cutoff: 215, hum: .20, frequency: 92 };
const OFFICE_AMBIENCE = { air: .86, cutoff: 390, hum: .19, frequency: 98, waveform: 'sine' };
const OFFICE_LEVEL = .045;

function inOffice(floor) {
  return floor?.number === 10 && player.z >= floor.entry.z;
}

function stepSound() {
  const floor = factory?.floor;
  if (floor?.phase === 'unseal') return null;
  if (inOffice(floor)) return 'tileStep';
  if (floor && (floor.phase === 'closing' || floor.phase === 'ride' || player.z >= floor.entry.z)) {
    return 'liftStep';
  }
  return 'shopStep';
}

const RoomAudio = {
  lift: null,
  office: null,
  distance: 0,
  stepping: false,
  side: -1,

  updateSteps(distance, landed) {
    if (Snd.ctx?.state !== 'running') return;
    if (landed) {
      this.distance = 0;
      this.stepping = true;
      this.playStep(true);
    } else if (distance < .001) {
      this.distance = 0;
      this.stepping = false;
    } else {
      this.distance += distance;
      const spacing = this.stepping ? 4.65 : .85;
      if (this.distance < spacing) return;
      this.distance -= spacing;
      this.stepping = true;
      this.side *= -1;
      this.playStep(false);
    }
  },

  playStep(landed) {
    const sound = stepSound();
    if (!sound) return;
    const rate = (landed ? .81 : 1) * (.93 + Math.random() * .14);
    const volume = (landed ? .33 : .24) * (.92 + Math.random() * .16);
    Snd.sample(sound, volume, rate, landed ? 0 : this.side * .13);
  },

  update() {
    const ctx = Snd.ctx;
    if (ctx?.state !== 'running') return;
    const floor = factory?.floor;
    this.updateOffice(ctx, floor);
    if (floor?.phase !== 'defence' || floor.number === 1) {
      this.lift = this.fadeHum(this.lift);
      return;
    }
    if (!this.lift) this.lift = this.startHum(ctx, LIFT_MOTOR);
    const dx = floor.exit.x - player.x, dz = floor.exit.z - player.z;
    const distance = Math.hypot(dx, dz, player.y);
    // Мотор набирает обороты после вызова и замедляется перед остановкой.
    const progress = clamp(Math.min(floor.time / 1.15, (LIFT_WAIT_SECONDS - floor.time) / 1.45), 0, 1);
    const now = ctx.currentTime;
    this.lift.level.setTargetAtTime(Snd.distanceGain(distance) * (.45 + .55 * progress), now, .11);
    this.lift.motor.frequency.setTargetAtTime(52 + (LIFT_MOTOR.frequency - 52) * progress, now, .18);
    const pan = .85 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(distance, 1);
    this.lift.pan?.setTargetAtTime(pan, now, .08);
  },

  updateOffice(ctx, floor) {
    if (!inOffice(floor)) {
      this.office = this.fadeHum(this.office, .14);
    } else if (!this.office) {
      this.office = this.startHum(ctx, OFFICE_AMBIENCE);
      this.office.level.setTargetAtTime(OFFICE_LEVEL, ctx.currentTime, .24);
    }
  },

  startHum(ctx, sound) {
    const mix = ctx.createGain();
    mix.gain.value = 0;
    const stereo = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (stereo) {
      mix.connect(stereo);
      stereo.connect(Snd.bus);
    } else mix.connect(Snd.bus);
    const noise = ctx.createBufferSource();
    noise.buffer = Snd.noiseBuf;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .55;
    filter.frequency.value = sound.cutoff;
    const air = ctx.createGain();
    air.gain.value = sound.air;
    noise.connect(filter);
    filter.connect(air);
    air.connect(mix);
    const motor = ctx.createOscillator();
    motor.type = sound.waveform ?? 'triangle';
    motor.frequency.value = sound.frequency;
    const hum = ctx.createGain();
    hum.gain.value = sound.hum;
    motor.connect(hum);
    hum.connect(mix);
    noise.start();
    motor.start();
    return { noise, motor, level: mix.gain, pan: stereo?.pan };
  },

  fadeHum(voice, fade = .025) {
    if (!voice) return null;
    const now = Snd.ctx.currentTime;
    voice.level.setTargetAtTime(0, now, fade);
    voice.noise.stop(now + 6 * fade);
    voice.motor.stop(now + 6 * fade);
    return null;
  },

  stop() {
    this.distance = 0;
    this.stepping = false;
    this.lift = this.fadeHum(this.lift);
    this.office = this.fadeHum(this.office);
  },
};
