'use strict';

const MACHINE_METAL = {
  ink: 0x18202b, cast: 0x36434d, steel: 0x80939e, bright: 0xbfcbd0,
  ivory: 0xc3c9c4, amber: 0xffbb4a, red: 0xe94a40, green: 0x76ffc8,
};

// Габариты в метрах, включая станину. Высота глаз Артёма — 1.7 м.
const REWARD_MACHINE_SIZES = {
  paint: { w: 4.1, d: 1.7, h: 2.7 },
  assembly: { w: 7.0, d: 3.1, h: 3.75 },
  grinding: { w: 4.2, d: 2.15, h: 2.65 },
  welding: { w: 4.6, d: 2.15, h: 2.6 },
  foundr: { w: 6.6, d: 5.4, h: 7.35 },
  stamping: { w: 4.8, d: 3.4, h: 5.15 },
  packaging: { w: 6.4, d: 2.6, h: 3.4 },
  warehous: { w: 5.0, d: 2.4, h: 3.25 },
  power: { w: 3.9, d: 1.55, h: 2.65 },
  cooling: { w: 3.8, d: 1.8, h: 2.7 },
  recycling: { w: 4.5, d: 3.6, h: 4.55 },
  electronics: { w: 3.65, d: 1.7, h: 2.45 },
  testing: { w: 4.8, d: 2.6, h: 3.3 },
  chemical: { w: 3.8, d: 1.8, h: 2.5 },
  maintenance: { w: 7.2, d: 3.4, h: 3.75 },
};

// Keep machine paint legible even when the light mostly strikes its top.
 // Emission follows the actual surface color, including each instance's tint.
let sharedStationSurface;
function makeStationSurfaceMaterial(options = {}) {
  const common = Object.keys(options).length === 0;
  if (common && sharedStationSurface) return sharedStationSurface;
  const material = new THREE.MeshPhongMaterial({
    color: 0xffffff, specular: 0x333b43, shininess: 28, flatShading: true,
    emissive: 0x333333, ...options,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;'
    );
  };
  if (common) {
    retainGpuResources(material);
    sharedStationSurface = material;
  }
  return material;
}

// Все детали используют общие инстансированные меши цеха.
function machineModelParts(kit, x, z, accent, scale = 1, material = makeStationSurfaceMaterial(), motions = []) {
  const height = y => .42 + (y - .42) * scale;
  function local(shape) {
    return (color, u, y, v, w, h, d, glow = false, rx = 0, ry = 0, rz = 0) =>
      kit[shape](color, x + u * scale, height(y), z + v * scale,
        w * scale, h * scale, d * scale, glow || material, rx, ry, rz);
  }
  const box = local('box'), tube = local('tube'), ring = local('ring');
  const ball = local('ball'), taper = local('taper');
  const sign = (lines, u, y, v, w, h, color, bg, turn) =>
    kit.sign(lines, x + u * scale, height(y), z + v * scale, w * scale, h * scale, color, bg, turn);
  const section = (u, v, factor = 1) => machineModelParts(kit, x + u * scale, z + v * scale, accent,
    scale * factor, material, motions);
  function articulated(u, y, v) {
    const moving = kit.movingGroup(x + u * scale, height(y), z + v * scale);
    const model = machineModelParts({ ...kit, ...moving }, x, z, accent, scale, material, motions);
    model.group = moving.group;
    return model;
  }
  function motion(u, y, v, property, axis, amplitude, rate, spin = false) {
    const model = articulated(u, y, v);
    const target = model.group[property];
    motions.push({ target, axis, origin: target[axis], amplitude, rate, spin });
    return model;
  }
  // Для деталей, появляющихся только во время работы, смещение считается от точки крепления.
  function process(u, y, v, animate) {
    const model = articulated(u, y, v);
    const group = model.group, origin = group.position.clone();
    group.visible = false;
    motions.push({ update(t, power) {
      group.visible = power > 0;
      if (group.visible) {
        group.position.copy(origin);
        animate(group, t, power);
      }
    } });
    return model;
  }
  const { ink, cast, steel, bright, amber, red, green } = MACHINE_METAL;
  const half = Math.PI / 2;

  function link(color, from, to, diameter) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    const length = direction.length();
    const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion()
      .setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    const center = a.add(b).multiplyScalar(.5);
    tube(color, center.x, center.y, center.z, diameter, length, diameter,
      false, rotation.x, rotation.y, rotation.z);
  }

  function bolts(u, y, v, w, h) {
    for (const dx of [-w / 2, w / 2]) for (const dy of [-h / 2, h / 2]) {
      tube(bright, u + dx, y + dy, v, .055, .025, .055, false, half);
    }
  }

  function vents(u, y, v, w, rows = 5) {
    box(ink, u, y, v, w, rows * .066 + .055, .035);
    for (let i = 0; i < rows; i++) {
      box(steel, u, y + (i - (rows - 1) / 2) * .066, v + .026, w * .88, .023, .033);
    }
  }

  function control(u, y, v, w = .38) {
    box(cast, u, y, v, w, .29, .10);
    box(ink, u, y + .061, v + .057, w * .84, .105, .023);
    for (let i = 0; i < 3; i++) {
      box(accent, u - w * .32 + i * w * .21, y + .06, v + .071, w * .13, .025, .012, true);
    }
    tube(green, u - w * .25, y - .075, v + .07, .047, .035, .047, true, half);
    tube(red, u + w * .23, y - .075, v + .07, .075, .05, .075, false, half);
  }

  function table(top = 1.12, width = 1.47, depth = 1.04) {
    const legs = width > 3.5 ? [-width / 2 + .12, 0, width / 2 - .12] : [-width / 2 + .09, width / 2 - .09];
    for (const u of legs) for (const end of [-1, 1]) {
      box(cast, u, (top + .42) / 2, end * (depth / 2 - .09), .15, top - .42, .15);
      box(ink, u, .45, end * (depth / 2 - .09), .22, .06, .22);
    }
    box(cast, 0, .66, 0, width - .16, .08, depth - .16);
    box(steel, 0, top, 0, width, .13, depth);
    box(bright, 0, top + .075, 0, width - .035, .025, depth - .035);
    box(accent, 0, top - .012, depth / 2 + .008, width * .74, .034, .024);
  }

  function conveyor(top, width, depth) {
    table(top - .20, width, depth);
    box(ink, 0, top - .05, 0, width - .06, .12, depth - .10);
    for (let u = -width / 2 + .20; u < width / 2 - .08; u += .25) {
      tube(steel, u, top, 0, .205, depth - .23, .205, false, half);
      for (const side of [-1, 1]) tube(bright, u, top, side * (depth / 2 - .11), .11, .13, .11, false, half);
    }
    for (const side of [-1, 1]) {
      box(cast, 0, top, side * (depth / 2 - .04), width, .26, .12);
      box(accent, 0, top, side * (depth / 2 + .025), width * .92, .045, .023, true);
    }
    box(cast, -width / 2 + .35, top - .42, depth / 2 - .17, .55, .46, .42);
    tube(steel, -width / 2 + .35, top - .42, depth / 2 + .08, .31, .12, .31, false, half);
  }

  function hazard(u, y, v, w) {
    const count = Math.ceil(w / .10);
    for (let i = 0; i < count; i++) {
      box(i % 2 ? ink : amber, u + (i + .5 - count / 2) * w / count,
        y, v, w / count, .09, .018);
    }
  }

  return { box, tube, taper, ball, ring, sign, link, bolts, vents, control, table, conveyor, hazard,
    section, motion, process, motions, accent, half };
}

function buildRewardMachine(kit, key, name, x, z, accent) {
  const models = {
    paint: paintRackModel, assembly: assemblyModel, grinding: grindingModel,
    welding: weldingModel, foundr: foundryModel, stamping: stampingModel,
    packaging: packagingModel, warehous: warehouseModel, power: powerModel,
    cooling: coolingModel, recycling: recyclingModel, electronics: electronicsModel,
    testing: testingModel, chemical: chemicalModel, maintenance: maintenanceModel,
  };
  const model = machineModelParts(kit, x, z, accent);
  const { box, sign } = model;
  const { w, d } = REWARD_MACHINE_SIZES[key];
  box(MACHINE_METAL.ink, 0, .19, 0, w - .08, .38, d - .08);
  box(MACHINE_METAL.steel, 0, .41, 0, w - .20, .065, d - .20);
  for (const side of [-1, 1]) {
    box(accent, side * (w / 2 - .045), .25, 0, .05, .06, d - .25, true);
    sign([name], 0, .23, side * (d / 2 - .035), Math.min(w - .28, 2.9), .26,
      '#d7e9ef', '#19232b', side < 0 ? Math.PI : 0);
  }
  models[key](model);
  return model.motions;
}
