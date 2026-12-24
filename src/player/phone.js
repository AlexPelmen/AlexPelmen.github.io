'use strict';

let phoneRig, phoneGlass, phoneDisplay, watchDisplay;
let phoneLower = 0, shownDebt = -1, shownEnergy = -1;
let shownWatchSecond = -1;

function buildPhone() {
  gripHand = makeLeftHand(false);
  gripHand.visible = false;
  scene.add(gripHand);
  phoneRig = new THREE.Group();
  phoneRig.matrixAutoUpdate = false;
  camera.add(phoneRig);
  const handset = makeLeftHand(true);
  phoneRig.add(handset);
  const canvas = document.createElement('canvas');
  canvas.width = 576;
  canvas.height = 1008;
  phoneDisplay = new THREE.CanvasTexture(canvas);
  phoneDisplay.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  phoneGlass = new THREE.Mesh(new THREE.PlaneGeometry(192, 336),
    new THREE.MeshBasicMaterial({ map: phoneDisplay, fog: false, toneMapped: false }));
  phoneGlass.position.z = 3;
  handset.add(phoneGlass);

  const watchCanvas = document.createElement('canvas');
  watchCanvas.width = 384;
  watchCanvas.height = Math.round(watchCanvas.width * PHONE_WATCH.height / PHONE_WATCH.width);
  watchDisplay = new THREE.CanvasTexture(watchCanvas);
  watchDisplay.anisotropy = phoneDisplay.anisotropy;
  const watchGlass = new THREE.Mesh(makeWatchScreenGeometry(),
    new THREE.MeshBasicMaterial({ map: watchDisplay, fog: false, toneMapped: false }));
  watchGlass.position.set(PHONE_WATCH.x, PHONE_WATCH.y, PHONE_WATCH.z);
  watchGlass.rotation.z = PHONE_WATCH.angle;
  handset.add(watchGlass);
}

// Время совпадает с таймером забега и замирает на паузе.
function paintWatch() {
  const seconds = Math.floor(elapsed);
  if (seconds === shownWatchSecond) return;
  shownWatchSecond = seconds;
  const time = fmtTime(seconds).padStart(5, '0');
  const g = watchDisplay.image.getContext('2d');
  const { width: canvasWidth, height: canvasHeight } = watchDisplay.image;
  const masks = ['012345','12','01643','01236','5612','05623','056432','012','0123456','012356'];
  const segments = [[9,0,45,0],[54,9,54,48],[54,66,54,105],
    [9,114,45,114],[0,66,0,105],[0,9,0,48],[9,57,45,57]];
  const width = (time.length - 1) * 70 + 26;
  const scale = Math.min(1, (canvasWidth - 32) / width);
  g.fillStyle = '#090f17';
  g.fillRect(0, 0, canvasWidth, canvasHeight);
  g.save();
  g.translate((canvasWidth - width * scale) / 2 + 5, (canvasHeight - 114 * scale) / 2);
  g.scale(scale, scale);
  g.fillStyle = g.strokeStyle = '#00e9ff';
  g.shadowColor = '#00bfff';
  g.shadowBlur = 9;
  g.lineWidth = 12;
  g.lineCap = 'square';
  for (const digit of time) {
    if (digit === ':') {
      g.fillRect(3, 28, 12, 12);
      g.fillRect(3, 73, 12, 12);
      g.translate(26, 0);
    } else {
      g.beginPath();
      for (const i of masks[Number(digit)]) {
        const [x, y, x2, y2] = segments[i];
        g.moveTo(x, y); g.lineTo(x2, y2);
      }
      g.stroke();
      g.translate(70, 0);
    }
  }
  g.restore();
  watchDisplay.needsUpdate = true;
}

function paintPhone() {
  const { debt, energy } = runResources;
  if (shownDebt === debt && shownEnergy === energy) return;
  shownDebt = debt;
  shownEnergy = energy;
  const g = phoneDisplay.image.getContext('2d');
  const cyan = '#00e9ff', gold = '#ffbf15', dark = '#090e1b';
  function panel(x, y, w, h, cut, fill, border) {
    g.beginPath();
    for (const [px,py] of [[cut,0],[w-cut,0],[w,cut],[w,h-cut],[w-cut,h],[cut,h],[0,h-cut],[0,cut]]) {
      g.lineTo(x+px, y+py);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (border) { g.strokeStyle = border; g.stroke(); }
  }
  function text(value, x, y, size, color) {
    g.fillStyle = color;
    g.font = '900 ' + size + 'px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(value, x, y, 530);
  }
  g.fillStyle = '#080a13';
  g.fillRect(0,0,576,1008);
  g.lineWidth = 5;
  g.shadowColor = cyan;
  g.shadowBlur = 15;
  panel(7,8,562,992,45,dark,'#00accb');
  g.shadowBlur = 0;
  panel(10,247,556,322,32,'#10121f','#145271');
  g.shadowColor = gold;
  g.shadowBlur = 16;
  g.fillStyle = gold;
  // Значок завода с зубчатой крышей и двумя трубами.
  for (const x of [146,182]) {
    g.fillRect(x,88,22,82);
    g.fillRect(x-5,71,26,10);
    g.fillRect(x+4,56,19,10);
  }
  for (const x of [70,118,166]) {
    g.beginPath();
    g.moveTo(x,158); g.lineTo(x+49,126); g.lineTo(x+49,207); g.lineTo(x,207);
    g.fill();
  }
  g.fillStyle = dark;
  for (const x of [83,132,180]) g.fillRect(x,170,18,19);
  text('МОЙ',332,139,61,gold);
  text('ЗАВОД',372,205,61,gold);
  g.shadowColor = cyan;
  g.fillStyle = cyan;
  for (let i=0; i<4; i++) g.fillRect(416+i*14,71-i*9,10,10+i*9);
  g.fillRect(480,48,40,30);
  g.fillRect(520,56,6,13);
  g.shadowBlur = 7;
  text('Цена подписки:',288,337,60,'#fbfcff');
  g.shadowColor = gold;
  g.shadowBlur = 28;
  panel(34,374,508,145,28,gold);
  g.shadowBlur = 0;
  text(debt.toLocaleString('ru-RU') + '$',288,479,94,'#21152a');
  g.shadowColor = '#89dcff';
  g.shadowBlur = 10;
  text('Энергия:',288,676,68,'#f2fcff');
  const accent = energy ? cyan : '#ff254b';
  g.shadowColor = accent;
  for (let i=0; i<maxEnergy(); i++) {
    const x = 48 + (i + .5) * 480 / maxEnergy() - 40;
    g.shadowBlur = 16;
    panel(x,731,80,183,12,dark,accent);
    g.shadowBlur = 22;
    panel(x+10,742,60,161,7,i < energy ? cyan : energy ? '#103345' : '#6a1226');
  }
  phoneDisplay.needsUpdate = true;
}

function updatePhone(dt) {
  phoneRig.visible = state === 'playing' || state === 'paused';
  if (!phoneRig.visible) { phoneLower = 0; return; }
  if (state === 'playing') {
    const lower = dashT > 0 || finisher?.grab;
    phoneLower += ((lower ? 1 : 0) - phoneLower) * Math.min(1, dt * (lower ? 38 : 10));
  }
  paintPhone();
  paintWatch();
  // Экран сохраняет размер и положение при изменении FOV и пропорций окна.
  const z = .24, height = 2 * z * Math.tan(camera.fov * Math.PI / 360);
  const scale = height * Math.min(.00104, camera.aspect * .00091);
  const bob = Math.sin(walkT) * walkBobAmp;
  const x = -height * camera.aspect * .5 + scale * (285 + 9 * bob);
  const y = -height * (.5 - Math.max(.175, 92 / innerHeight + .05) + .74 * phoneLower)
    + scale * (198 + 9 * Math.sin(walkT * 2) * walkBobAmp);
  // Компенсация перспективного сдвига в углу широкоугольной камеры.
  phoneRig.matrix.set(scale,0,-x/z*scale,x, 0,scale,-y/z*scale,y, 0,0,scale,-z, 0,0,0,1);
  phoneRig.matrixWorldNeedsUpdate = true;
  phoneRig.children[0].rotation.set(-.07, .09 + .04 * bob, .14 + .035 * bob - .26 * phoneLower);
}
