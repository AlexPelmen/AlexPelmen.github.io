'use strict';

function bindVolumeControl(id, apply) {
  const input = document.getElementById(id);
  const output = document.getElementById(id + '-value');
  const key = 'neon-arena.' + id;

  function sync(volume) {
    input.value = String(Math.round(volume * 100));
    output.value = input.value + '%';
    try { localStorage.setItem(key, input.value); } catch { /* Хранилище недоступно. */ }
  }

  try {
    const saved = localStorage.getItem(key);
    if (saved !== null && Number.isFinite(Number(saved))) input.value = saved;
  } catch { /* Используем начальное значение ползунка. */ }

  function update() {
    const volume = Number(input.value) / 100;
    apply(volume);
    sync(volume);
  }

  update();
  input.addEventListener('input', update);
  return sync;
}

bindVolumeControl('effects-volume', volume => Snd.setVolume(volume));
const syncMusicVolume = bindVolumeControl('music-volume', volume => Music.setVolume(volume));
Music.track.addEventListener('volumechange', () => {
  syncMusicVolume(Music.track.muted ? 0 : Music.track.volume);
});
