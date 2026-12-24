'use strict';

// Глитч: базовая интенсивность на полном HP; максимум при 20% здоровья. Смещения в пикселях.
const GLITCH = { intensity: 0.5, maxIntensity: 2.0, lowHpRatio: 0.2, updateRate: 12.0, sliceCount: 40.0, maxDisplacement: 24.0, maxRgbOffset: 12.0, glitchProbability: 0.15 };

const GraphicsSettings = (() => {
  const panel = document.createElement('details');
  panel.id = 'pause-graphics';
  panel.innerHTML = `
    <summary>Настройки графики</summary>
    <label>Film Grain <input type="checkbox" name="film-grain"></label>
    <label>RGB Split <input type="checkbox" name="rgb-split" checked></label>
    <label>Vignette <input type="checkbox" name="vignette" checked></label>
    <label>Blur <input type="checkbox" name="blur"></label>
    <label>Comic Shading <input type="checkbox" name="comic-shading"></label>
    <label>RGB Glitch <input type="checkbox" name="rgb-glitch" checked></label>
  `;
  document.getElementById('resume-btn').before(panel);

  const [grain, split, vignette, blur, comic, glitch] = panel.querySelectorAll('input');
  let effects;
  for (const input of [grain, split, vignette, blur, comic, glitch]) {
    const key = 'neon-arena.graphics.' + input.name;
    try {
      const saved = localStorage.getItem(key);
      if (input.type === 'checkbox') {
        if (saved === 'true' || saved === 'false') input.checked = saved === 'true';
      } else if (saved !== null && saved !== '') {
        input.value = saved;
      }
    } catch { /* Хранилище недоступно. */ }
    input.addEventListener('change', () => {
      try {
        localStorage.setItem(key, input.type === 'checkbox' ? String(input.checked) : input.value);
      } catch { /* Хранилище недоступно. */ }
      if (input === comic && typeof applyRobotShading === 'function') applyRobotShading(comic.checked);
      if (!split.checked && !blur.checked && !glitch.checked) effects?.releaseFrame();
    });
  }

  // Интенсивность глитча растёт по мере падения здоровья: базовая на полном HP, максимум на 20% HP, линейно между.
  // Во время слоумо глитч показывается так, как будто здоровье равно 10%.
  const glitchAmount = () => {
    if (!glitch.checked) return 0;
    const ratio = slowmoActive ? .1 : Math.min(1, Math.max(0, hp / maxHealth()));
    const ramp = Math.min(1, Math.max(0, (1 - ratio) / (1 - GLITCH.lowHpRatio)));
    const amount = GLITCH.intensity + (GLITCH.maxIntensity - GLITCH.intensity) * ramp;
    // Когда персонаж стоит, эффект глитча вдвое слабее.
    return player.isMoving ? amount : amount / 2;
  };

  return {
    robotShadingChecked: () => comic.checked,
    render(now) {
      renderer.render(scene, camera);
      let calls = renderer.info.render.calls;
      if (!effects) {
        effects = createScreenEffects(renderer);
        // Первый кадр меню: прогреваем все материалы и затем восстанавливаем обычную сцену.
        effects.draw(now, true, false);
        effects.draw(now, false, true);
        effects.draw(now, false, false, true);
        effects.draw(now, false, false, false, true);
        effects.draw(now, false, split.checked, false, false, glitchAmount());
        if (!split.checked && !blur.checked && !glitch.checked) effects.releaseFrame();
        renderer.render(scene, camera);
        calls = renderer.info.render.calls;
      }
      if (grain.checked || split.checked || vignette.checked || blur.checked || glitch.checked) {
        calls += effects.draw(now, grain.checked, split.checked, vignette.checked, blur.checked, glitchAmount());
      }
      return calls;
    },
  };
})();

function createScreenEffects(renderer) {
  const size = new THREE.Vector2();
  const postScene = new THREE.Scene();
  const postCamera = new THREE.Camera();
  let frameTexture = null;

  const noise = `
    uniform float seed;
    float grainNoise() {
      vec2 p = floor(gl_FragCoord.xy) + vec2(seed * 19.17, seed * 71.13);
      vec3 v = fract(vec3(p.xyx) * 0.1031);
      v += dot(v, v.yzx + 33.33);
      return fract((v.x + v.y) * v.z) - 0.5;
    }
    float hash(float n) { return fract(sin(n) * 43758.5453); }
  `;

  function material(uniforms, fragmentShader, transparent = false) {
    return new THREE.ShaderMaterial({
      uniforms, fragmentShader, transparent, toneMapped: false, depthTest: false, depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
    });
  }

  // Зерно рисуется смешиванием поверх сцены, без копирования изображения.
  const grainPass = material({ seed: { value: 0 } }, `
    ${noise}
    void main() {
      float n = grainNoise();
      gl_FragColor = vec4(vec3(step(0.0, n)), abs(n) * 0.10);
    }
  `, true);

  // Тёмная виньетка затемняет края экрана; центр остаётся без затемнения.
  const vignettePass = material({}, `
    varying vec2 vUv;
    void main() {
      vec2 direction = vUv - vec2(0.5);
      float dist = clamp(length(direction) * 1.41421356, 0.0, 1.0);
      gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.45, 1.0, dist) * 0.65);
    }
  `, true);

  // Пост-проход: копирует текущий кадр, делит каналы по радиусу, размывает края экрана и применяет глитч-сдвиг полос.
  const splitPass = material({
    source: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    intensity: { value: 12.0 },
    split: { value: false }, blur: { value: false },
    grain: { value: false }, seed: { value: 0 },
    glitch: { value: false },
    time: { value: 0 },
    glitchIntensity: { value: GLITCH.intensity },
    updateRate: { value: GLITCH.updateRate },
    sliceCount: { value: GLITCH.sliceCount },
    maxDisplacement: { value: GLITCH.maxDisplacement },
    maxRgbOffset: { value: GLITCH.maxRgbOffset },
    glitchProbability: { value: GLITCH.glitchProbability },
  }, `
    uniform sampler2D source;
    uniform vec2 resolution;
    uniform float intensity;
    uniform bool split;
    uniform bool blur;
    uniform bool grain;
    uniform bool glitch;
    uniform float time;
    uniform float glitchIntensity;
    uniform float updateRate;
    uniform float sliceCount;
    uniform float maxDisplacement;
    uniform float maxRgbOffset;
    uniform float glitchProbability;
    varying vec2 vUv;
    ${noise}
    void main() {
      vec2 uv = vUv;
      vec2 splitOffset = vec2(0.0);
      if (split) {
        // Каналы расходятся от центра: в центре лёгкий эффект, к краям усиливается.
        vec2 direction = vUv - vec2(0.5);
        float dist = clamp(length(direction) * 1.41421356, 0.0, 1.0);
        float falloff = 0.15 + 0.85 * dist * dist;
        // В левом нижнем углу (там телефон) смещение полностью отключено (0);
        // к остальной части экрана эффект плавно возвращается к полному.
        float cornerDist = length(vUv);
        falloff *= smoothstep(0.0, 0.6, cornerDist);
        splitOffset = normalize(direction + vec2(0.000001)) * intensity * falloff / resolution;
      }
      vec3 color;
      float glitchMask = 0.0;
      float rgbOffset = 0.0;
      if (glitch) {
        // Помехи обновляются дискретно, поэтому сдвиг полос резкий, без интерполяции.
        float tick = floor(time * updateRate);
        float sliceIndex = floor(vUv.y * sliceCount);
        float seedValue = sliceIndex * 127.1 + tick * 311.7;
        float noiseValue = hash(seedValue);
        float probability = glitchProbability * glitchIntensity;
        glitchMask = step(1.0 - probability, noiseValue);
        uv.x += (hash(seedValue + 1.0) * 2.0 - 1.0) * maxDisplacement * glitchIntensity * glitchMask / resolution.x;
        rgbOffset = (hash(seedValue + 2.0) * 2.0 - 1.0) * maxRgbOffset * glitchIntensity * glitchMask / resolution.x;
      }
      vec2 rgbOffsetUv = splitOffset + vec2(rgbOffset, 0.0);
      bool hasOffset = split || rgbOffset != 0.0;
      if (hasOffset) {
        // При нулевой интенсивности глитч и выключенном split выборка остаётся одной.
        vec3 base = texture2D(source, clamp(uv, 0.0, 1.0)).rgb;
        color = vec3(
          texture2D(source, clamp(uv + rgbOffsetUv, 0.0, 1.0)).r,
          base.g,
          texture2D(source, clamp(uv - rgbOffsetUv, 0.0, 1.0)).b
        );
      } else {
        color = texture2D(source, vUv).rgb;
      }
      if (blur) {
        // Круговое размытие с радиальным затуханием: центр остаётся чётким.
        vec2 direction = vUv - vec2(0.5);
        float dist = clamp(length(direction) * 1.41421356, 0.0, 1.0);
        float strength = smoothstep(0.4, 1.0, dist);
        vec2 radius = vec2(5.0) * strength / resolution;
        vec3 blurred = texture2D(source, clamp(vUv + vec2(radius.x, 0.0), 0.0, 1.0)).rgb;
        blurred += texture2D(source, clamp(vUv - vec2(radius.x, 0.0), 0.0, 1.0)).rgb;
        blurred += texture2D(source, clamp(vUv + vec2(0.0, radius.y), 0.0, 1.0)).rgb;
        blurred += texture2D(source, clamp(vUv - vec2(0.0, radius.y), 0.0, 1.0)).rgb;
        blurred += texture2D(source, clamp(vUv + radius, 0.0, 1.0)).rgb;
        blurred += texture2D(source, clamp(vUv - radius, 0.0, 1.0)).rgb;
        color = mix(color, blurred / 6.0, strength);
      }
      if (grain) color += grainNoise() * 0.055;
      gl_FragColor = vec4(color, 1.0);
    }
  `);

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), grainPass);
  quad.frustumCulled = false;
  postScene.add(quad);

  function releaseFrame() {
    if (frameTexture) frameTexture.dispose();
    frameTexture = null;
    splitPass.uniforms.source.value = null;
  }

  function copyFrame() {
    renderer.getDrawingBufferSize(size);
    const width = Math.max(1, size.x), height = Math.max(1, size.y);
    if (!frameTexture || frameTexture.image.width !== width || frameTexture.image.height !== height) {
      releaseFrame();
      // Основной WebGL framebuffer создан без alpha.
      frameTexture = new THREE.DataTexture(null, width, height, THREE.RGBFormat);
      frameTexture.minFilter = frameTexture.magFilter = THREE.LinearFilter;
      frameTexture.needsUpdate = true;
      renderer.initTexture(frameTexture);
      splitPass.uniforms.source.value = frameTexture;
      splitPass.uniforms.resolution.value.set(width, height);
    }
    // В r128 copyFramebufferToTexture заново выделяет текстуру каждый кадр.
    // Копируем в уже выделенный GPU-буфер и сохраняем обычный MSAA-рендер сцены.
    const gl = renderer.getContext();
    renderer.state.activeTexture(gl.TEXTURE0);
    renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(frameTexture).__webglTexture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
    renderer.state.unbindTexture();
  }

  function renderPost() {
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.render(postScene, postCamera);
      return renderer.info.render.calls;
    } finally {
      renderer.autoClear = autoClear;
    }
  }

  return {
    releaseFrame,
    draw(now, grain, split = false, vignette = false, blur = false, glitchIntensity = 0) {
      let calls = 0;
      if (vignette) {
        quad.material = vignettePass;
        calls += renderPost();
      }
      const usePost = split || blur || glitchIntensity > 0;
      const pass = usePost ? splitPass : grainPass;
      if (usePost) {
        copyFrame();
        splitPass.uniforms.split.value = split;
        splitPass.uniforms.blur.value = blur;
        splitPass.uniforms.grain.value = grain;
        splitPass.uniforms.glitch.value = glitchIntensity > 0;
        // time в секундах: помехи пересобираются updateRate раз в секунду.
        splitPass.uniforms.time.value = now / 1000;
        splitPass.uniforms.glitchIntensity.value = Math.min(Math.max(glitchIntensity, 0), GLITCH.maxIntensity);
      }
      pass.uniforms.seed.value = Math.floor(now * 0.024) % 4096;
      quad.material = pass;
      calls += renderPost();
      return calls;
    },
  };
}
