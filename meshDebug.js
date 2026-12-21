'use strict';

function installMeshDebug(scene, { parents, labels = () => new Map(), beforeOpen = () => {} }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'mesh-debug';
  dialog.setAttribute('aria-label', 'Debug — экспорт мешей');
  dialog.innerHTML = `
    <header><h2>Debug — экспорт мешей</h2><button type="button" data-close>Закрыть · F8</button></header>
    <div class="mesh-debug-body">
      <div class="mesh-debug-list">
        <label for="mesh-search">Поиск по объектам сцены</label>
        <input id="mesh-search" type="search" placeholder="Название, геометрия, ID">
        <select id="mesh-objects" size="14" aria-label="Объекты сцены"></select>
      </div>
      <div class="mesh-debug-model">
        <canvas aria-label="Предпросмотр модели"></canvas>
        <p>Перетаскивание — вращение · Колесо — масштаб</p>
        <p data-info></p>
        <label for="mesh-filename">Имя файла</label>
        <input id="mesh-filename" type="text">
        <button type="button" data-export>Экспортировать GLB</button>
        <p data-status role="status"></p>
      </div>
    </div>`;
  document.body.append(dialog);
  const search = dialog.querySelector('#mesh-search');
  const list = dialog.querySelector('#mesh-objects');
  const filename = dialog.querySelector('#mesh-filename');
  const info = dialog.querySelector('[data-info]');
  const status = dialog.querySelector('[data-status]');
  const download = dialog.querySelector('[data-export]');
  let entries = [], selected = null, preview;

  function collect() {
    const names = labels();
    const result = [];
    function visit(object, path) {
      const own = names.get(object) || object.name ||
        (object.userData.enemy?.mesh === object ? 'Робот ' + object.userData.enemy.type : '') ||
        (object.isMesh ? object.geometry.type : object.type);
      const label = own + ' #' + object.id;
      const title = path ? path + ' / ' + label : label;
      const isMesh = object.isMesh && object.geometry.attributes.position &&
        (!object.isInstancedMesh || object.count > 0);
      const start = result.length;
      for (const child of object.children) visit(child, title);
      if (isMesh || (object.isGroup && result.length > start)) {
        result.splice(start, 0, { object, title, label, own });
      }
    }
    for (const child of scene.children) visit(child, '');
    return result;
  }
  function select(entry) {
    selected = entry;
    download.disabled = !entry;
    status.textContent = '';
    if (!entry) {
      preview?.clear();
      info.textContent = 'Нет подходящих объектов';
      filename.value = '';
      return;
    }
    const parts = meshDebugParts(entry.object);
    const count = parts.reduce((sum, { object }) => sum + (object.isInstancedMesh ? object.count : 1), 0);
    info.textContent = entry.label + ' · мешей: ' + count;
    filename.value = entry.own.replace(/[<>:"/\\|?*]+/g, '-') + '-' + entry.object.id;
    try {
      preview ||= createMeshDebugPreview(dialog.querySelector('canvas'));
      preview.show(entry.object);
    } catch (error) {
      status.textContent = 'Предпросмотр недоступен: ' + error.message;
    }
  }
  function filter() {
    const query = search.value.toLowerCase().trim();
    const matches = entries.filter(entry => entry.title.toLowerCase().includes(query));
    list.replaceChildren(...matches.map(entry => {
      const option = document.createElement('option');
      option.value = entry.object.id;
      option.textContent = entry.title + (entry.object.isInstancedMesh ? ' × ' + entry.object.count : '');
      return option;
    }));
    const next = matches.find(entry => entry === selected) || matches[0];
    if (next) list.value = next.object.id;
    select(next);
  }
  function open() {
    if (dialog.open || document.querySelector('dialog[open]')) return;
    beforeOpen();
    if (document.pointerLockElement) document.exitPointerLock();
    entries = collect();
    search.value = '';
    dialog.showModal();
    filter();
    search.focus();
  }
  function close() { dialog.close(); }
  dialog.addEventListener('close', () => {
    preview?.clear();
    entries = [];
    selected = null;
    list.replaceChildren();
  });
  dialog.querySelector('[data-close]').addEventListener('click', close);
  search.addEventListener('input', filter);
  list.addEventListener('change', () => select(entries.find(entry => entry.object.id === Number(list.value))));
  download.addEventListener('click', () => {
    if (!selected) return;
    try {
      const name = filename.value.trim().replace(/[<>:"/\\|?*]+/g, '-') || 'mesh';
      const bytes = exportMeshGlb(selected.object, name);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name.replace(/\.glb$/i, '') + '.glb';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'GLB готов · ' + (bytes.length / 1024).toFixed(1) + ' КБ';
    } catch (error) {
      status.textContent = 'Ошибка экспорта: ' + error.message;
    }
  });
  for (const parent of parents) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mesh-debug-open';
    button.textContent = 'Debug · GLB (F8)';
    button.addEventListener('click', e => { e.stopPropagation(); open(); });
    parent.append(button);
  }
  window.addEventListener('keydown', e => {
    if (e.code === 'F8') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) dialog.open ? close() : open();
    } else if (dialog.open) {
      e.stopImmediatePropagation();
      if (e.code === 'Escape') { e.preventDefault(); close(); }
    }
  }, true);
}

if (document.getElementById('game-container')) {
  installMeshDebug(scene, {
    parents: [startScreen.querySelector('.panel'), pauseScreen.querySelector('.panel')],
    beforeOpen() {
      if (state === 'playing') pauseGame();
      for (const key in keys) keys[key] = false;
    },
    labels: () => new Map([[gripHand, 'Рука героя'], [phoneRig.children[0], 'Рука с телефоном'],
      ...guns.map((gun, i) => [gun, WEAPONS[i].name]),
      ...guns.map((gun, i) => [gun.children[0], 'Корпус ' + WEAPONS[i].name])])
  });
} else {
  installMeshDebug(scene, {
    parents: [document.querySelector('header')],
    beforeOpen: () => keys.clear(),
    labels: () => new Map(exhibits.map(item => [item.root, item.name]))
  });
}
