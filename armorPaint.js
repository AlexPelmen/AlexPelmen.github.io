'use strict';

// Общие текстуры на расцветку. Вверху шлем, внизу два варианта нагрудника.
const armorPaint = new Map();

function enamelColor(color) {
  return new THREE.Color(color === ENEMY_TYPES.runner.color ? 0xf71232 : color);
}

function getArmorPaint(color) {
  if (armorPaint.has(color)) return armorPaint.get(color);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const paint = enamelColor(color);
  const tint = k => '#' + paint.clone().multiplyScalar(k).getHexString();
  const light = '#' + paint.clone().lerp(new THREE.Color(0xffffff), 0.54).getHexString();

  function polygon(fill, ...xy) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
    ctx.closePath();
    ctx.fill();
  }

  function enamel(top, height) {
    const grad = ctx.createLinearGradient(0, top, 0, top + height);
    grad.addColorStop(0, tint(0.28));
    grad.addColorStop(0.19, tint(0.96));
    grad.addColorStop(0.55, tint(0.69));
    grad.addColorStop(0.96, tint(0.38));
    grad.addColorStop(1, '#1c1027');
    ctx.fillStyle = grad;
    ctx.fillRect(0, top, 1024, height);
  }
  enamel(0, 224);
  enamel(224, 288);

  // Технологические швы, вентиляционные прорези и трафаретная маркировка.
  for (const x of [256, 768]) {
    ctx.save();
    ctx.translate(x, 224);
    for (const dx of [-128, 0, 128]) {
      ctx.fillStyle = '#180f294f';
      ctx.fillRect(dx, 0, 1, 288);
      ctx.fillStyle = '#ffdbec2a';
      ctx.fillRect(dx + 1, 0, 1, 288);
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      polygon('#1a102a88', 47, 288, 45, 202, 97, 134, 97, 0, 100, 0, 100, 137, 49, 205);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#1c122a';
        ctx.fillRect(110, 53 + i * 12, 45, 7);
      }
      ctx.restore();
    }
    const ink = '#ffe4f1ac';
    ctx.translate(0, 12);
    ctx.fillStyle = ink;
    if (x === 256) {
      ctx.font = '1000 67px Arial Black, Arial';
      ctx.fillText('07', 6, 116, 62);
      for (let i = 0; i < 4; i++) {
        const a = i * 16;
        polygon(ink, a, 139, a + 10, 124, a + 21, 124, a + 11, 139);
      }
      ctx.fillStyle = tint(0.75);
      ctx.fillRect(5, 94, 64, 2);
    } else {
      polygon(ink, -24, 55, -29, 27, -13, 41, 0, 20, 13, 41, 29, 27, 24, 55);
      polygon(ink, -30, 82, -19, 62, 19, 62, 30, 82, 27, 116, 15, 123, 15, 141,
        -15, 141, -15, 123, -27, 116);
      ctx.fillRect(-6, 133, 12, 12);
      for (const s of [-1, 1]) {
        polygon(tint(0.52), s * 24, 88, s * 4, 97, s * 9, 108, s * 22, 105);
        ctx.fillStyle = tint(0.6);
        ctx.fillRect(s * 7 - 1, 125, 3, 20);
      }
      polygon(tint(0.5), 0, 107, -5, 119, 5, 119);
    }
    ctx.restore();
  }

  // Сколы краски воспроизводимы и не затрагивают генератор случайных чисел игры.
  let seed = 71;
  const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 175; i++) {
    const x = noise() * 1024, y = noise() * 512;
    for (let j = 0; j < 20; j++) {
      const px = x + noise() * 13, py = y + noise() * 22 - px + x;
      const r = noise() * 3.8;
      polygon(j % 4 ? '#15132e77' : '#f7dffa57', px, py, px + r, py + r, px - r, py + r * 2);
    }
  }

  ctx.save();
  ctx.translate(512, 0);
  ctx.shadowColor = tint(1);
  ctx.shadowBlur = 14;
  polygon(light, -44, 0, 44, 0, 12, 88, -12, 88);
  ctx.beginPath();
  ctx.moveTo(-92, 75);
  ctx.bezierCurveTo(-128, 75, -157, 164, -114, 191);
  ctx.quadraticCurveTo(0, 200, 114, 191);
  ctx.bezierCurveTo(157, 164, 128, 75, 92, 75);
  ctx.closePath();
  ctx.strokeStyle = light;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#450f2c';
  ctx.lineWidth = 3;
  ctx.stroke();
  const glass = ctx.createLinearGradient(0, 72, 0, 188);
  glass.addColorStop(0, '#302039');
  glass.addColorStop(0.38, '#0f0616');
  glass.addColorStop(1, '#1b071b');
  ctx.fillStyle = glass;
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.shadowBlur = 25;
    for (let j = 0; j < 3; j++) polygon(light, 11, 141, 86, 102, 82, 131, 41, 154, 26, 153);
    ctx.shadowBlur = 8;
    polygon('#fff8fa', 15, 141, 83, 106, 79, 128, 40, 150, 27, 150);
    ctx.restore();
  }
  ctx.restore();
  // Отдельно светится лишь визор, даже у самых тёмных противников.
  const glow = paintedSurface(256, g => {
    g.scale(0.25, 0.5);
    g.drawImage(canvas, 404, 84, 216, 92, 404, 84, 216, 92);
    // Сводим яркость к нулю по краям, чтобы не подсвечивать прямоугольник стекла.
    for (const fade of [g.createLinearGradient(404, 0, 620, 0), g.createLinearGradient(0, 84, 0, 176)]) {
      fade.addColorStop(0, '#000');
      fade.addColorStop(0.18, '#0000');
      fade.addColorStop(0.82, '#0000');
      fade.addColorStop(1, '#000');
      g.fillStyle = fade;
      g.fillRect(400, 80, 224, 100);
    }
  });
  const textures = { map: new THREE.CanvasTexture(canvas), glow };
  armorPaint.set(color, textures);
  return textures;
}
