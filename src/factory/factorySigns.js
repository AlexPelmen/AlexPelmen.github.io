'use strict';

// Эмалированная табличка, экран компьютера и цифровой индикатор используют
// одну текстуру на надпись. Размер букв подбирается до отрисовки строки.
function paintFactorySign(canvas, lines, color, background, style) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const screen = style === 'timer';
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, w, h);
  if (['monitor', 'banner', 'stamp'].includes(style)) {
    return paintOfficeLabel(ctx, w, h, lines, color, style);
  }
  if (!screen) {
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, '#ffffff12');
    sheen.addColorStop(.54, '#ffffff00');
    sheen.addColorStop(1, '#00000042');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#080807';
    ctx.lineWidth = 10;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.strokeStyle = color + '88';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 18, w - 44, h - 36);
    for (const x of [13, w - 13]) for (const y of [12, h - 12]) {
      ctx.fillStyle = '#030608';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#969489';
      ctx.fillRect(x - 3, y - 2, 6, 2);
    }
    let seed = 41;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 ? '#07070824' : '#f8dfac10';
      ctx.fillRect(w * random(), h * random(), 1 + random() * 3, 2);
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  lines.forEach((text, i) => {
    const row = h / lines.length;
    const size = (screen ? .69 : .58) * row;
    const y = (i + .52) * row;
    const font = style === 'timer' ? 'Consolas, monospace' :
      screen ? '"Segoe UI", Arial, sans-serif' : '"Arial Narrow", Arial, sans-serif';
    const weight = screen && lines.length > 1 && !i ? 500 : 700;
    ctx.font = weight + ' ' + Math.floor(size) + 'px ' + font;
    const condensed = style === 'plate' && text.length > 3 ? .78 : 1;
    const width = ctx.measureText(text).width * condensed;
    const scale = Math.min(1, w * .885 / width);
    ctx.font = weight + ' ' + Math.floor(size * scale) + 'px ' + font;
    if (screen) {
      ctx.shadowColor = color + '99';
      ctx.shadowBlur = 12;
    }
    ctx.save();
    ctx.scale(condensed, 1);
    ctx.fillText(text, w / (2 * condensed), y);
    ctx.restore();
  });
  ctx.shadowBlur = 0;
  if (screen) {
    ctx.fillStyle = '#00000023';
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
  }
}

// Общая пиктограмма завода на вывеске, экране и таре.
function paintOfficeLabel(ctx, w, h, lines, color, style) {
  const banner = style === 'banner', stamp = style === 'stamp';
  const size = h * (banner ? .68 : stamp ? .91 : .48);
  const x = stamp ? w / 2 : w * (banner ? .11 : .175);
  if (!stamp) {
    const light = ctx.createLinearGradient(0, 0, w, h);
    light.addColorStop(0, '#ffb9cf0a');
    light.addColorStop(.7, '#ff415808');
    light.addColorStop(1, '#00000f14');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.save();
  ctx.translate(x, h / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-47, -47, 94, 94, 10);
  ctx.stroke();
  ctx.lineWidth = 7;
  for (const eye of [-21, 21]) {
    ctx.beginPath();
    if (banner) {
      ctx.arc(eye, -12, 8, 0, 2 * Math.PI);
      ctx.fill();
    } else {
      ctx.moveTo(eye - 7, -18);
      ctx.lineTo(eye + 7, -4);
      ctx.moveTo(eye + 7, -18);
      ctx.lineTo(eye - 7, -4);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-22, banner ? 19 : 24);
  ctx.lineTo(-18, 19);
  ctx.lineTo(18, 19);
  ctx.lineTo(22, banner ? 19 : 24);
  ctx.stroke();
  ctx.restore();
  if (stamp) return;

  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = banner ? 'left' : 'center';
  function line(text, size, weight, x, y, width) {
    ctx.font = weight + ' ' + Math.round(size * h) + 'px "Segoe UI", Arial, sans-serif';
    ctx.fillText(text, x * w, y * h, width * w);
  }
  if (banner) {
    line(lines[0], .56, 750, .208, .386, .622);
    line('™', .22, 700, .844, .27, .09);
    line(lines[1], .158, 600, .211, .784, .75);
  } else {
    ctx.shadowColor = '#ff197d52';
    ctx.shadowBlur = 12;
    line(lines[0], .173, 600, .616, .32, .625);
    line(lines[1], .385, 700, .616, .673, .62);
  }
}
