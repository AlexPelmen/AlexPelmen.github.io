'use strict';

// «Киберкомикс» применяется до первого кадра. Интерфейс и частицы сохраняют свои цвета.
function comicShader(source) {
  return source.replace('#include <tonemapping_fragment>', `
    #include <tonemapping_fragment>
    #if defined(PHONG) || defined(USE_COLOR)
    vec3 c = gl_FragColor.rgb;
    float peak = max(c.r, max(c.b, c.g));
    float low = 1.0 - smoothstep(0.06, 0.58, peak);
    #ifdef USE_COLOR
      float bands = 0.06 + 0.11 * step(0.09, peak) + 0.14 * step(0.21, peak)
                   + 0.20 * step(0.34, peak) + 0.26 * step(0.56, peak);
      c = mix(c * bands / max(peak, 0.05), c, 0.22 + 0.78 * smoothstep(0.55, 0.85, peak));
      c = c * vec3(1.17, 0.95, 1.14) + vec3(0.033, 0.007, 0.057) * low;
    #else
      c = c * vec3(1.20, 0.88, 1.38) + vec3(0.023, 0.001, 0.036) * low;
    #endif
    #if defined(PHONG) && defined(USE_COLOR)
      float rim = 1.0 - saturate(dot(normal, geometry.viewDir));
      vec3 edge = mix(vec3(0.04, 0.65, 0.98), vec3(1., 0.06, 0.42), smoothstep(-0.3, 0.3, normal.x));
      c += edge * 0.48 * smoothstep(0.48, 0.52, rim);
      c = mix(c, vec3(0.008, 0.003, 0.022), smoothstep(0.70, 0.78, rim));
    #endif
    gl_FragColor.rgb = c;
    #endif
  `);
}

THREE.ShaderLib.phong.fragmentShader = comicShader(THREE.ShaderLib.phong.fragmentShader);
THREE.ShaderLib.basic.fragmentShader = comicShader(THREE.ShaderLib.basic.fragmentShader);
