'use strict';

const Music = {
  track: new Audio('music/Theme.mp3'),

  start() {
    this.track.loop = true;
    this.track.volume = .40;
    this.resume();
  },

  stop() {
    this.pause();
    this.track.currentTime = 0;
  },

  pause() {
    this.track.pause();
  },

  resume() {
    this.track.play().catch(err => {
      if (err.name !== 'AbortError') console.warn('Не удалось включить музыку', err);
    });
  },

  toggleMute() {
    this.track.muted = !this.track.muted;
    return !this.track.muted;
  },
};

