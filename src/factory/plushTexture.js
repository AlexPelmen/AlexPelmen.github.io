'use strict';

// Процедурная bump-текстура «плюш/шерсть»: мягкие завитки и мелкий ворс.
// Нейтрально-серая (карта высот), тон задаёт цвет инстанса. В Node-тестах
// canvas недоступен — возвращаем null, и материал остаётся гладким.
function makePlushTexture() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const canvas = document.createElement('canvas');
  if (typeof canvas.getContext !== 'function') return null;
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  // Завитки шерсти: дуги чуть светлее и темнее фона, со сглаживанием.
  ctx.filter = 'blur(1px)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 800; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const r = 2 + Math.random() * 3.5;
    const g = (128 + (Math.random() * 72 - 36)) | 0;
    ctx.strokeStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
    ctx.beginPath();
    ctx.arc(x, y, r, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2 + Math.PI);
    ctx.stroke();
  }
  // Мелкий ворс: точечный шум без размытия.
  ctx.filter = 'none';
  for (let i = 0; i < 9000; i++) {
    const g = (128 + (Math.random() * 44 - 22)) | 0;
    ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}