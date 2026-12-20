'use strict';

const Music = {
  track: Object.assign(new Audio('music/Theme.mp3'), { volume: .40 }),

  started: false,

  start() {
    this.started = true;
    this.track.loop = true;
    this.resume();
  },

  stop() {
    this.started = false;
    this.pause();
    this.track.currentTime = 0;
  },

  pause() {
    this.track.pause();
  },

  resume() {
    if (!this.started) return;
    this.track.play().catch(err => {
      if (err.name !== 'AbortError') console.warn('Не удалось включить музыку', err);
    });
  },

  setVolume(volume) {
    if (volume > 0) this.track.volume = volume;
    this.track.muted = volume === 0;
  },

  toggleMute() {
    this.track.muted = !this.track.muted;
    return !this.track.muted;
  },
};

