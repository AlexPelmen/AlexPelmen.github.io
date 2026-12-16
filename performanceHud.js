'use strict';

const PerformanceHud = (() => {
  const panel = document.getElementById('performance-hud');
  const frameTimes = [];
  const sampleMs = 1000;
  let enabled = false;
  let windowStart, lastFrame;
  let peakDrawCalls = 0;

  function reset() {
    frameTimes.length = 0;
    peakDrawCalls = 0;
    panel.hidden = true;
  }

  return {
    toggle() {
      enabled = !enabled;
      if (!enabled) reset();
    },

    update(now, isPlaying, drawCalls) {
      if (!enabled) return;
      if (!isPlaying) {
        if (!panel.hidden) reset();
        return;
      }

      if (panel.hidden) {
        windowStart = lastFrame = now;
        panel.textContent = 'FPS  …\nP95 кадра  …\nОтрисовки (пик)  …';
        panel.hidden = false;
        return;
      }

      frameTimes.push(now - lastFrame);
      lastFrame = now;
      peakDrawCalls = Math.max(peakDrawCalls, drawCalls);
      const duration = now - windowStart;
      if (duration < sampleMs) return;

      frameTimes.sort((a, b) => a - b);
      const fps = Math.round(frameTimes.length * 1000 / duration);
      const p95 = frameTimes[Math.ceil(frameTimes.length * 0.95) - 1];
      panel.textContent = `FPS  ${fps}\nP95 кадра  ${p95.toFixed(1)} мс\nОтрисовки (пик)  ${peakDrawCalls}`;

      frameTimes.length = 0;
      peakDrawCalls = 0;
      windowStart = now;
    },
  };
})();
