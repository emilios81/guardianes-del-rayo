"use strict";
// Los mundos 2.5D de los Valles y la Puna. Usan todo lo común de cilindro.js
// (nave, disparos, choques, cámara, ayudas) y agregan formas, animales y tramos.
//
// CUESTA (Valles 1). Se rompe un tapón de rocas y el monte se cae para los costados:
//   pliegue      las laderas bajan y el camino queda en el filo del cerro
//   cuesta       se vuela por el filo, que dobla, sube y baja; después, cuesta abajo
//
// QUEBRADA (Valles 2 y 3). Es lo mismo, pero para arriba:
//   pliegue      las laderas se levantan hasta quedar como paredones
//   quebrada     se vuela por el fondo; se puede trepar un poco a las paredes
//   giroAgua     la cámara pasa por encima de la nave y mira para atrás
//   crecida      viene el barro: hay que esquivar piedras y lenguas de agua
//   salida       la cámara vuelve y la quebrada se abre frente al templo
// La segunda pantalla recorre la quebrada; la tercera, la crecida.
//
// SALAR (Puna 1). Se rompe la costra de sal y el salar se cierra:
//   costra       la sal se extiende por todo el suelo y se hace una bola
//   planeta      se vuela dándole la vuelta: lo que se va, vuelve
//
// OJO DE AGUA (Puna 2). Se rompe el hielo de la laguna y el suelo sube por todos lados:
//   cuenco       el mapa se cierra hacia arriba, como una bola vista por dentro
//   laguna       se vuela por el fondo; por las paredes bajan animales y agua
//
// CALDERA (Puna 3). Se rompe un domo de lava y el suelo se hunde:
//   hundimiento  se abre un pozo y se cae al volcán
//   caldera      bajada entre capas de roca, con la lava cada vez más cerca
//   estallido    la lava sube y la cámara se da vuelta
//   erupcion     salida a toda velocidad por el cráter
//
// Todos terminan con "luz" y "despliegue", que están en cilindro.js.
// Lo que se rompe es siempre natural (rocas, sal, hielo, lava), nunca un sitio arqueológico.

// ---------- Medidas ----------
const QUEB = { L: 640, floor: 92, curve: 85, tilt: 1.3, amp: 210, lim: 1.2 };
// Con la inclinación negativa, las paredes caen: queda un filo con ladera a los dos lados.
const CUESTA = { L: 640, floor: 104, curve: 150, tilt: -0.98, amp: 130, rise: 34, lim: 0.88 };
const PLANET_R = 240;
const PLANET_L = (PLANET_R * Math.PI) / 2;
const BOWL_R = 700;
const BOWL_L = (BOWL_R * Math.PI) / 2;
const CALD = { L: 640, open: 0.00034 };
const SALAR = [1448, 1000];  // franja del dibujo con salar y nada más
const VEGA = [610, 1180];    // la de vegas y lagunas
// La de piedra pómez: deja afuera la apacheta y el círculo, que están más arriba.
const pumiceBand = () => {
  const lo = clamp(T3.V0 - 700, 430, 1000);
  return [lo, world.drawnH - lo];
};

const shapeQ = (tilt, w = 0, amp = QUEB.amp, Q = QUEB, rise = 0) => ({ mode: 1, M: [Q.floor, Q.curve, tilt, rise], P: [w, 1, amp, SHIP_Z] });
const shapeBowl = (c) => ({ mode: 3, M: [-c, 0, 0, 0], P: [0, 1, 0, 0] });

Object.assign(CAMS, {
  quebrada: { pitch: 0.25, dist: 540, fov: 1.32, fz: 40, fh: 88 },
  crecida: { pitch: 0.34, dist: 560, fov: 1.32, fz: 20, fh: 70 },
  cuesta: { pitch: 0.47, dist: 570, fov: 1.3, fz: 60, fh: 62 },
  bajada: { pitch: 0.4, dist: 555, fov: 1.42, fz: 60, fh: 70 },
  planeta: { pitch: 0.86, dist: 780, fov: 1.02, fz: 40, fh: -110 },
  laguna: { pitch: 0.2, dist: 470, fov: 1.36, fz: 10, fh: 92 },
  caldera: { pitch: 0.08, dist: 520, fov: 1.45, fz: -40, fh: 140 }
});

Object.assign(LOOK, {
  quebrada: { fog: [0.46, 0.26, 0.15], deep: [0.13, 0.06, 0.07], rim: [0.7, 0.34, 0.16], fogD: 1900, inside: 0, veins: 0, relief: 16, bloom: 0.36, dim: 0.84, strata: 1 },
  crecida: { fog: [0.34, 0.2, 0.13], deep: [0.08, 0.045, 0.05], rim: [0.55, 0.32, 0.18], fogD: 1650, inside: 0, veins: 0, relief: 16, bloom: 0.34, dim: 0.74, strata: 1 },
  cuesta: { fog: [0.62, 0.47, 0.36], deep: [0.24, 0.17, 0.15], rim: [0.42, 0.32, 0.22], fogD: 2100, inside: 0, veins: 0, relief: 18, bloom: 0.34, dim: 0.86, sea: 1 },
  laguna: { fog: [0.46, 0.66, 0.74], deep: [0.05, 0.1, 0.14], rim: [0.05, 0.1, 0.13], fogD: 1750, inside: 0.45, veins: 0, relief: 3, bloom: 0.4, dim: 0.86 },
  planeta: { fog: [0.2, 0.26, 0.42], deep: [0.012, 0.018, 0.05], rim: [0.55, 0.75, 1], fogD: 3200, inside: 0, veins: 0, relief: 9, bloom: 0.5, dim: 0.62 },
  caldera: { fog: [0.85, 0.3, 0.06], deep: [0.1, 0.03, 0.02], rim: [1, 0.45, 0.15], fogD: 1350, inside: 1, veins: 1.1, relief: 22, bloom: 0.6, dim: 0.52, strata: 1, hot: 1 },
  erupcion: { fog: [0.5, 0.42, 0.42], deep: [0.1, 0.05, 0.04], rim: [1, 0.5, 0.2], fogD: 1700, inside: 1, veins: 1.6, relief: 22, bloom: 0.6, dim: 0.55, strata: 1, hot: 1 },
  crater: { fog: [0.4, 0.5, 0.62], deep: [0.03, 0.04, 0.07], rim: [0.6, 0.75, 1], fogD: 1750, inside: 0, veins: 0, relief: 14, bloom: 0.5, dim: 0.75 }
});

const VALLES_TEX = ["zorro", "lagarto", "vizcacha", "quirquincho", "vizcachaShot1", "vizcachaShot2", "vizcachaShot3", "vizcachaShot4", "quirquinchoShot1", "quirquinchoShot2", "quirquinchoShot3", "quirquinchoShot4"];
Object.assign(WORLDS, {
  cuesta: {
    first: "pliegue", look: "cuesta", seal: "tapon", color: "orange", wave: "rgba(255, 215, 150, 0.95)", g1: [0.82, 0.9, 1.12],
    pleat: { ...CUESTA, next: "cuesta", banner: ["LA CUESTA", "El camino va por el filo del cerro"] },
    rock: { top: [0.5, 0.42, 0.24], side: [0.4, 0.24, 0.14] },
    exit: {
      cam: "bajada", look: "cuesta", white: [1, 0.93, 0.76],
      shape(u) {
        T3.L = lerp(CUESTA.L, L_OUT, u);
        T3.k = T3.L / L_OUT;
        T3.shape = shapeQ(CUESTA.tilt * (1 - u), 0, 0, CUESTA);
      }
    },
    tex: VALLES_TEX
  },
  quebrada: {
    pleat: { ...QUEB, rise: 0, next: "quebrada", banner: ["LA QUEBRADA", "Podés trepar un poco por las paredes"] },
    first: "pliegue", look: "quebrada", seal: "tapon", color: "orange", wave: "rgba(255, 205, 140, 0.95)", g1: [0.92, 0.92, 1.2],
    rock: { top: [0.62, 0.4, 0.26], side: [0.38, 0.19, 0.12] },
    exit: {
      cam: "quebrada", look: "quebrada", white: [1, 0.87, 0.62],
      shape(u) {
        T3.L = lerp(QUEB.L, L_OUT, u);
        T3.k = T3.L / L_OUT;
        T3.shape = shapeQ(QUEB.tilt * (1 - u), 0, 0);
      }
    },
    tex: VALLES_TEX
  },
  laguna: {
    first: "cuenco", look: "laguna", seal: "hielo", color: "cyan", wave: "rgba(190, 240, 255, 0.95)", g1: [0.95, 0.95, 1.16],
    rock: { top: [0.78, 0.92, 1], side: [0.36, 0.6, 0.72] },
    road: { lo: 600, step: 25, band: VEGA, x: [0.504, 0.506, 0.5, 0.5, 0.494, 0.498, 0.5, 0.523, 0.54, 0.548, 0.531, 0.512, 0.49, 0.463, 0.442, 0.44, 0.435, 0.446, 0.471, 0.494, 0.519, 0.542, 0.546, 0.542, 0.527, 0.502, 0.481, 0.467, 0.471, 0.479, 0.494, 0.519, 0.54, 0.558, 0.56, 0.562, 0.554, 0.529, 0.506, 0.477, 0.456, 0.454, 0.458, 0.477, 0.5, 0.519, 0.533, 0.529, 0.525] },
    exit: {
      cam: "laguna", look: "laguna", white: [0.9, 0.98, 1],
      // El cuenco se abre hasta quedar otra vez como una hoja.
      shape(u) {
        T3.L = lerp(BOWL_L, L_OUT, u);
        T3.k = T3.L / L_OUT;
        T3.shape = shapeBowl(lerp(1 / BOWL_R, 1e-6, u));
      }
    },
    tex: ["vicuna", "suri", "suriEgg", "parina", "llama", "saltShot", "spitShot"]
  },
  salar: {
    road: { lo: 1413, step: 25, band: SALAR, x: [0.522, 0.527, 0.528, 0.51, 0.49, 0.476, 0.48, 0.473, 0.489, 0.498, 0.499, 0.51, 0.528, 0.545, 0.559, 0.565, 0.567, 0.555, 0.543, 0.507, 0.489, 0.467, 0.46, 0.459, 0.476, 0.503, 0.529, 0.555, 0.559, 0.556, 0.549, 0.526, 0.502, 0.476, 0.472, 0.481, 0.501, 0.515, 0.52, 0.528, 0.521, 0.512, 0.504] },
    first: "costra", look: "planeta", seal: "costra", color: "cyan", wave: "rgba(225, 245, 255, 0.95)", g1: [0.92, 0.92, 1.2],
    rock: { top: [0.86, 0.84, 0.86], side: [0.52, 0.48, 0.52] },
    exit: {
      cam: "planeta", look: "planeta", white: [0.94, 0.97, 1],
      // La bola se abre hasta quedar otra vez como una hoja.
      shape(u) {
        T3.L = lerp(PLANET_L, L_OUT, u);
        T3.k = T3.L / L_OUT;
        T3.shape = { mode: 3, M: [lerp(1 / PLANET_R, 1e-6, u), 0, 0, 0], P: [0, 1, 0, 0] };
      }
    },
    tex: ["vicuna", "suri", "suriEgg", "parina", "llama", "saltShot", "spitShot"]
  },
  caldera: {
    first: "hundimiento", look: "caldera", seal: "domo", color: "orange", wave: "rgba(255, 170, 90, 0.95)", g1: [0.92, 0.92, 1.2],
    rock: { top: [0.62, 0.58, 0.62], side: [0.34, 0.3, 0.34] },
    exit: { cam: "caldera", look: "crater", white: [0.92, 0.96, 1] },
    tex: ["tuco", "tucoCueva", "lavaBomb"]
  }
});

// ---------- Sonidos ----------
Object.assign(SFX, {
  mudRoar() {
    duckMusic(0.1, 1400);
    zap(58, 34, 2.6, 0.22, 0, "sawtooth");
    noise(3.2, 0.28, 300, 120, 0, "lowpass", 0.8);
    noise(2.6, 0.1, 900, 2200, 0.3, "bandpass", 0.6);
  },
  mudRush() {
    noise(0.9, 0.2, 700, 160, 0, "lowpass", 0.9);
    noise(0.6, 0.08, 1500, 600, 0.05, "bandpass", 0.8);
  },
  rockFall() {
    noise(0.8, 0.16, 520, 90, 0, "lowpass", 0.9);
    zap(90, 40, 0.5, 0.12, 0, "square");
  },
  saltCrack() {
    noise(0.5, 0.16, 5200, 1400, 0, "highpass", 1);
    chord([880, 1320, 1760], 0.5, 0.05, 0.04, "sine");
  }
});

// ---------- Lo que se rompe en el suelo ----------
const sealBase = { size: 128, hp: 14, points: 500, contact: 0, facing: 0, turn: 0, charge: 8, drop: 0, hit: [0.46, 0.46], eyes: [[0, 0]], ground: true, heavy: true, noContact: true, noSpirit: true, noRevenge: true };
ENEMY_DEFS.tapon = { ...sealBase, sprite: "tapon", teleColor: "orange", seal3: { crack: "255, 176, 92", glow: "orange", glow2: "gold", power: 0.55, text: "¡ROMPÉ EL TAPÓN!", ink: "#ffe6c4", halo: "#ff9a4a" } };
ENEMY_DEFS.costra = { ...sealBase, sprite: "costra", teleColor: "cyan", seal3: { crack: "190, 240, 255", glow: "cyan", glow2: "white", power: 0.5, text: "¡ROMPÉ LA COSTRA!", ink: "#ecfbff", halo: "#7fdcff" } };
ENEMY_DEFS.hielo = { ...sealBase, sprite: "hielo", teleColor: "cyan", seal3: { crack: "160, 235, 255", glow: "cyan", glow2: "white", power: 0.6, text: "¡ROMPÉ EL HIELO!", ink: "#e2f8ff", halo: "#5fd0ff" } };
BEHAVIOR.hielo = BEHAVIOR.sello;
ENEMY_DEFS.domo = { ...sealBase, sprite: "domo", teleColor: "orange", seal3: { crack: "255, 96, 40", glow: "red", glow2: "orange", power: 0.75, text: "¡ROMPÉ EL DOMO!", ink: "#ffe0cc", halo: "#ff5a2a" } };
BEHAVIOR.domo = BEHAVIOR.sello;
BEHAVIOR.tapon = BEHAVIOR.sello;
BEHAVIOR.costra = BEHAVIOR.sello;

// Los dibujos se hacen por código: se calcula la altura de cada punto y
// después se lo ilumina desde arriba a la izquierda, como al resto del arte.
function noise2(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ss(x - i);
  const v = ss(y - j);
  const n = (p, q) => hash1(p * 127.1 + q * 311.7 + 0.5);
  return lerp(lerp(n(i, j), n(i + 1, j), u), lerp(n(i, j + 1), n(i + 1, j + 1), u), v);
}
const grain = (x, y) => noise2(x, y) * 0.5 + noise2(x * 2.1 + 9, y * 2.1) * 0.3 + noise2(x * 4.7, y * 4.7 + 5) * 0.2;
function bakeSprite(key, point) {
  const S = 200;
  const Z = 256 / S;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  const im = x.createImageData(S, S);
  const h = new Float32Array(S * S);
  const col = [];
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const q = point((i - S / 2 + 0.5) * Z, (j - S / 2 + 0.5) * Z);
      h[j * S + i] = q ? q.h / Z : 0;
      col.push(q);
    }
  }
  const at = (i, j) => h[clamp(j, 0, S - 1) * S + clamp(i, 0, S - 1)];
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const k = j * S + i;
      const o = k * 4;
      // Sombra que tira hacia abajo a la derecha, también fuera del dibujo.
      let dark = 0;
      for (let n = 1; n <= 7; n++) dark = Math.max(dark, at(i - n * 2, j - n * 3) - h[k] - n * 2.4);
      const sh = clamp(dark / 24, 0, 0.72);
      const q = col[k];
      if (!q) {
        im.data[o + 3] = 255 * sh * 0.8;
        continue;
      }
      const nx = (at(i - 1, j) - at(i + 1, j)) * 0.5;
      const ny = (at(i, j - 1) - at(i, j + 1)) * 0.5;
      const len = Math.hypot(nx, ny, 1);
      const lit = Math.max(0, (-nx * 0.5 - ny * 0.68 + 0.54) / len);
      // Huecos entre bloques: lo que está más bajo que sus vecinos, más oscuro.
      const ao = clamp(1 - (at(i - 5, j) + at(i + 5, j) + at(i, j - 5) + at(i, j + 5) - 4 * h[k]) / 46, 0.25, 1.12);
      const l = (0.3 + 1.15 * lit) * ao * (1 - sh * 0.75);
      const spec = Math.pow(lit, 9) * (q.shine || 0);
      for (let n = 0; n < 3; n++) im.data[o + n] = clamp(q.c[n] * l + spec, 0, 1) * 255;
      im.data[o + 3] = 255 * clamp(q.a ?? 1, 0, 1);
    }
  }
  x.putImageData(im, 0, 0);
  sprites[key] = { img: c, ow: S, oh: S, cx: 0, cy: 0, cw: S, ch: S, meta: null, cache: {} };
}
function initWorldSprites() {
  // Tapón: bloques de derrumbe encajados, cada uno con sus caras y sus vetas.
  const rocks = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399 + hash1(i) * 0.5;
    const d = Math.sqrt(i / 24) * 88;
    const r = lerp(42, 20, i / 24) * (0.8 + 0.45 * hash1(i + 2));
    const faces = [];
    for (let k = 0; k < 9; k++) {
      const w = (k / 9) * TAU + hash1(i * 9 + k) * 0.6;
      const steep = 0.55 + 1.9 * hash1(i * 7.3 + k * 3.1);
      faces.push([Math.cos(w) * steep, Math.sin(w) * steep, r * (0.72 + 0.5 * hash1(i * 3 + k * 5.7)) * steep]);
    }
    const tone = hash1(i * 5.3);
    rocks.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.94, r, top: r * (0.42 + 0.25 * hash1(i * 4.4)), base: lerp(20, 0, i / 24), faces, seed: i * 13.7, dip: hash1(i * 2.2) * 3, c: tone > 0.75 ? [0.8, 0.62, 0.44] : tone > 0.35 ? [0.63, 0.35, 0.22] : [0.48, 0.23, 0.16] });
  }
  bakeSprite("tapon", (x, y) => {
    let best = null;
    let top = 0.5;
    for (const r of rocks) {
      const px = x - r.x;
      const py = y - r.y;
      if (px * px + py * py > r.r * r.r * 2.6) continue;
      let h = r.top;
      for (const f of r.faces) h = Math.min(h, f[2] - px * f[0] - py * f[1]);
      if (h > 0 && h + r.base > top) {
        top = h + r.base;
        best = r;
      }
    }
    if (!best) {
      // Tierra suelta alrededor.
      const d = Math.hypot(x, y) / 112 + (grain(x * 0.05 + 7, y * 0.05) - 0.5) * 0.7;
      return d < 0.98 ? { h: grain(x * 0.16, y * 0.16) * 7, c: vmul([0.4, 0.24, 0.16], 0.6 + 0.8 * grain(x * 0.2, y * 0.2)), a: clamp((0.98 - d) * 7, 0, 0.9) } : null;
    }
    const n = grain((x + best.seed) * 0.11, (y - best.seed) * 0.11);
    const along = (x - best.x) * Math.cos(best.dip) + (y - best.y) * Math.sin(best.dip);
    const band = noise2(along * 0.24 + best.seed, 3 + n * 0.8);
    return { h: top + n * 6 + noise2(x * 0.5, y * 0.5) * 1.6, c: vmul(mix3(best.c, [0.86, 0.72, 0.53], ss((band - 0.62) * 6) * 0.45), 0.72 + 0.62 * n) };
  });
  // Domo de lava: las mismas rocas, pero grises y apagadas.
  sprites.domo = colorSprite(sprites.tapon, "#8d8894", 0.85);
  // Costra: polígonos de sal con el borde levantado, como los del salar.
  const cells = [];
  for (let r = -4; r <= 4; r++) for (let q = -4; q <= 4; q++) cells.push([(q + (r & 1) * 0.5) * 40 + (hash1(q * 7 + r * 31) - 0.5) * 22, r * 35 + (hash1(q * 17 + r * 11) - 0.5) * 20, q * 5 + r * 13]);
  bakeSprite("costra", (x, y) => {
    const wx = x + (grain(x * 0.06, y * 0.06) - 0.5) * 16;
    const wy = y + (grain(x * 0.06 + 40, y * 0.06) - 0.5) * 16;
    let d1 = 1e9;
    let d2 = 1e9;
    let me = null;
    for (const c of cells) {
      const d = Math.hypot(wx - c[0], wy - c[1]);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        me = c;
      } else if (d < d2) d2 = d;
    }
    if (Math.hypot(me[0], me[1]) > 98) return null;
    const gap = d2 - d1;
    const n = grain(x * 0.13, y * 0.13);
    const fine = noise2(x * 0.62, y * 0.62);
    const rim = Math.exp(-Math.pow((gap - 6) / 5, 2));
    const crack = 1 - ss((gap - 0.6) / 2.6);
    const tilt = ((x - me[0]) * (hash1(me[2]) - 0.5) + (y - me[1]) * (hash1(me[2] + 5) - 0.5)) * 0.32;
    const plate = mix3([0.84, 0.83, 0.86], [0.98, 0.9, 0.9], hash1(me[2] + 9));
    return { h: 11 + tilt * 0.7 + rim * 5 + n * 4 + fine * 0.9 - crack * 4, c: vmul(mix3(mix3(plate, [1, 1, 1], rim * 0.9), [0.52, 0.64, 0.74], crack * 0.75), 0.92 + 0.3 * n), a: clamp((122 - Math.hypot(x, y)) / 8, 0, 1), shine: 0.25 };
  });
  // Hielo de la laguna: las mismas placas, celestes.
  sprites.hielo = colorSprite(sprites.costra, "#4fb8e6", 0.8);
}

// Superficie de la lava: placas oscuras con juntas encendidas.
function lavaTexture() {
  if (G3.tex.$lava) return G3.tex.$lava;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  x.beginPath();
  x.arc(S / 2, S / 2, S / 2 - 1, 0, TAU);
  x.clip();
  const g = x.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  g.addColorStop(0, "#fff0a8");
  g.addColorStop(0.3, "#ffb52e");
  g.addColorStop(0.75, "#ff6410");
  g.addColorStop(1, "#d23404");
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const a = i * 2.399;
    const d = 26 + Math.sqrt(i / 150) * (S / 2 - 14);
    const r = lerp(9, 24, d / (S / 2)) * (0.7 + 0.6 * hash1(i));
    const cx = S / 2 + Math.cos(a) * d;
    const cy = S / 2 + Math.sin(a) * d;
    x.fillStyle = `rgba(${Math.round(70 + 60 * hash1(i * 3))}, ${Math.round(16 + 18 * hash1(i * 5))}, 8, ${0.45 + 0.4 * (d / (S / 2))})`;
    x.beginPath();
    for (let k = 0; k < 7; k++) {
      const w = (k / 7) * TAU;
      const q = r * (0.75 + 0.5 * hash1(i * 11 + k));
      if (k) x.lineTo(cx + Math.cos(w) * q, cy + Math.sin(w) * q);
      else x.moveTo(cx + Math.cos(w) * q, cy + Math.sin(w) * q);
    }
    x.closePath();
    x.fill();
  }
  return (G3.tex.$lava = g3Upload(c));
}

// ---------- Animales y peligros nuevos ----------
const rubble = (e, n, top, side) => {
  for (let i = 0; i < n; i++) addRock({ a: e.a + rand(-0.1, 0.1), z: e.z + rand(-16, 16), h: e.h, size: rand(4, 12), vh: rand(40, 200), va: rand(-0.7, 0.7), vz: rand(-140, 120), grav: 300, life: rand(0.6, 1.3), top, side });
};
const MUD = [0.36, 0.2, 0.11];
const STONE_TOP = [0.6, 0.38, 0.25];
const STONE_SIDE = [0.36, 0.19, 0.13];

Object.assign(ENEMY_DEFS, {
  // Piedra que trae la crecida: se rompe a tiros o se esquiva.
  piedra: {
    sprite: "lavaBomb", size: 50, hp: 4, points: 60, contact: 16, facing: 0, turn: 0, charge: 2, drop: 0.05, hit: [0.46, 0.46], eyes: [[0, 0]], teleColor: "orange",
    draw3(e, f, i) {
      const lit = e.flash > 0 ? 1.8 : 1;
      g3Rock(f.p, e.size * 0.47, e.d.seed, e.t * 5, e.d.seed, vmul(STONE_TOP, lit), vmul(STONE_SIDE, lit));
      g3Glow(vmad(f.p, f.N, -10), e.size * 0.8, C3.orange, 0.22);
      if (i < 10) g3Blob(relD(e.a), e.z, e.rx * 1.3, 0.7);
    },
    onBreak3(e) { rubble(e, 9, STONE_TOP, STONE_SIDE); }
  },
  tolva: {
    sprite: "lavaBomb", size: 60, hp: 99, points: 0, contact: 0, facing: 0, turn: 0, charge: 0, drop: 0, hit: [0.5, 0.5], eyes: [[0, 0]], teleColor: "orange",
    draw3(e, f, i) {
      // Un embudo de polvo: anillos de nubecitas que giran, más anchos arriba.
      for (let k = 0; k < 10; k++) {
        const r = 9 + k * 5.2 + 3 * Math.sin(e.t * 5 + k);
        const lean = Math.sin(e.t * 2 + k * 0.45) * k * 1.7;
        for (let n = 0; n < 4; n++) {
          const w = e.t * (9 - k * 0.4) + k * 0.8 + (n * TAU) / 4;
          const p = vadd(vmad(vmad(f.p, f.T, Math.cos(w) * r + lean), f.F, Math.sin(w) * r), [0, k * 17 - 26, 0]);
          g3Glow(p, 17 + k * 2.6, Math.sin(w) > 0 ? [0.5, 0.34, 0.2] : [0.88, 0.68, 0.44], (0.42 - k * 0.022) * e.fade, "$puff", false);
        }
      }
      if (i < 10) g3Blob(relD(e.a), e.z, 58, 0.6);
    }
  },
  bombaLava: {
    sprite: "lavaBomb", size: 42, hp: 2, points: 30, contact: 16, facing: 0, turn: 0, charge: 1.5, drop: 0.03, hit: [0.44, 0.44], eyes: [[0, 0]], teleColor: "orange",
    onBreak3(e) { boom3(e.a, e.h, e.z, 0.9, C3.orange); }
  }
});
// Los de los Valles son del color de la tierra: se recortan con un halo celeste.
for (const k of ["zorro", "lagarto", "vizcacha", "quirquincho"]) FOE_DARK.add(k);
Object.assign(FOE_AURA, { zorro: C3.cyan, lagarto: C3.cyan, vizcacha: C3.cyan, quirquincho: C3.cyan, vicuna: C3.gold, suri: C3.cyan, huevo: C3.cyan, parina: C3.magenta, llama: C3.gold, tuco: C3.orange, bombaLava: C3.orange });

// --- Valles ---
// Zorros: vienen en zigzag por el fondo y pegan un salto hacia la nave.
function foxPack(n, drop) {
  const count = scaled(n, diff.enemyCount, 2);
  const side = pick([-1, 1]);
  for (let i = 0; i < count; i++) spawnFoe("zorro", "pack", { a: side * (i % 2 ? 0.35 : -0.35) + rand(-0.15, 0.15), z: 1300 + i * 120, ph: i * 1.1, scale: 1.5, drop: i === count - 1 ? drop : null });
}
// Lagartos: corren por la pared, marcan dónde van a caer y saltan de una a la otra.
function lizardWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 1);
  for (let i = 0; i < count; i++) spawnFoe("lagarto", "wall", { a: (i % 2 ? 1 : -1) * 1.22, z: 1500 + i * 210, side: i % 2 ? 1 : -1, wait: 0.35 + i * 0.75, scale: 1.4, drop: i ? null : drop });
}
// Vizcachas: tiran desde cornisas de la pared.
function ledgeWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 2);
  const s0 = pick([-1, 1]);
  for (let i = 0; i < count; i++) spawnFoe("vizcacha", "ledge", { a: s0 * (i % 2 ? 1 : -1) * rand(0.95, 1.14), z: 1500 + i * 210, seed: rand(0, 99), scale: 1.4, drop: i ? null : drop });
}
// Quirquinchos: bajan hechos una bola por la ladera, de un lado al otro.
function ballWave(n, drop) {
  for (let i = 0; i < n; i++) spawnFoe("quirquincho", "ball", { a: (i % 2 ? 1 : -1) * 1.9, z: 1500 + i * 260, side: i % 2 ? 1 : -1, scale: 1.05, drop: i ? null : drop });
}
// Piedras que la crecida tira para adelante.
function boulderWave(n) {
  const count = scaled(n, diff.enemyCount, 3);
  const lanes = [-0.95, -0.55, -0.18, 0.18, 0.55, 0.95];
  const off = Math.floor(rand(0, 6));
  for (let i = 0; i < count; i++) {
    later(i * 0.42, () => {
      if (T3.phase !== "crecida" || !T3.flood) return;
      spawnFoe("piedra", "boulder", { a: lanes[(off + i * 5) % 6] + rand(-0.08, 0.08), z: T3.flood.z + 20, h: 190, seed: rand(0, 99), scale: rand(0.9, 1.35) });
      sfx("rockFall", 0.2);
    });
  }
}
// Zorros que escapan del barro y se llevan todo por delante.
function fleeWave(n) {
  const count = scaled(n, diff.enemyCount, 3);
  for (let i = 0; i < count; i++) spawnFoe("zorro", "flee", { a: rand(-1, 1), z: T3.flood.z + 40 + i * 95, ph: i * 1.7, scale: 1.45 });
}

// Tolvaneras: remolinos que cruzan el filo de lado a lado. No se rompen ni lastiman:
// empujan, como en el nivel plano.
function dustWave(n) {
  for (let i = 0; i < n; i++) spawnFoe("tolva", "swirl", { a: (i % 2 ? 0.5 : -0.5), z: 1500 + i * 260, ph: i * 2.4 + rand(0, 1), scale: 1 });
  sfx("gust", 0.3);
}

// --- Puna ---
// Estas oleadas se pensaron para el planeta de sal, que es angosto. En el ojo de agua,
// tres veces más ancho, los ángulos se achican para que las distancias queden iguales.
const narrow = () => Math.min(1, PLANET_L / Math.PI / flyR());
// Vicuñas: tropilla que da la vuelta al planeta. Si una recibe, se asustan todas.
function herdWave(n) {
  const count = scaled(n, diff.enemyCount, 4);
  const q = narrow();
  const far = T3.loop ? 560 : 1150;
  const herd = { w: pick([-1, 1]) * rand(0.16, 0.3) * q, kick: 0 };
  const a0 = T3.ship.a - herd.w * 1.7;
  const scare = () => {
    if (herd.kick > 0) return;
    herd.kick = 0.9;
    herd.w = -sign(herd.w) * rand(0.35, 0.55) * q;
    sfx("relincho", 0.3);
  };
  for (let i = 0; i < count; i++) {
    const row = Math.floor((i + 1) / 2);
    spawnFoe("vicuna", "trot", { a: a0 + (i % 2 ? 1 : -1) * row * 0.34 * q, z: far + row * 78 + rand(-12, 12), herd, laps: T3.loop ? 1 : 0, onHurt: scare, lead: i === 0, ph: rand(0, 6), scale: 1.05 });
  }
}
// Llamas: caravana que sigue el camino dibujado en el salar.
function caravanWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 3);
  const tile = nearestRoad(T3.ship.z + 500);
  const far = T3.loop ? 520 : 1000;
  for (let i = 0; i < count; i++) spawnFoe("llama", "road", { a: roadA(far + i * 74, tile), z: far + i * 74, tile, ph: i, scale: i ? 1.05 : 1.25, drop: i ? null : drop });
}
// Suris: corren adelante en zigzag y van soltando huevos.
function suriWave(n) {
  const q = narrow();
  for (let i = 0; i < n; i++) spawnFoe("suri", "zig", { a: T3.ship.a + (i % 2 ? 0.9 : -0.9) * q, z: (T3.loop ? 620 : 1000) + i * 60, dir: i % 2 ? -1 : 1, q, laps: T3.loop ? 1 : 0, scale: 1.1 });
}
// Parinas en el ojo de agua: bajan del techo volando en ronda, tiran y se largan de a una.
function roundWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 5);
  const ring = { a: T3.ship.a, at: -1, w: pick([-1, 1]) * rand(1.25, 1.5) };
  const order = Array.from({ length: count }, (_, i) => i).sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) spawnFoe("parina", "round", { a: ring.a, z: 1700, h: 60, ring, ph: (i / count) * TAU, turn: order[i], scale: 1.05, drop: i ? null : drop });
  sfx("flap", 0.1);
}
// Parinas: anillo que gira en el cielo, baja y se larga de a una.
function haloWave(n) {
  const count = scaled(n, diff.enemyCount, 6);
  const a0 = rand(0, TAU);
  const w = pick([-1, 1]) * rand(0.55, 0.75);
  const order = Array.from({ length: count }, (_, i) => i).sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) spawnFoe("parina", "halo", { a: a0 + (i / count) * TAU, z: 430, h: 190, w, turn: order[i], laps: 1, scale: 1.05 });
  sfx("flap", 0.1);
}
// Tuco-tucos: asoman de cuevas en las paredes del volcán.
function caveWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 3);
  const a0 = rand(0, TAU);
  for (let i = 0; i < count; i++) {
    const e = spawnFoe("tuco", "cave", { a: a0 + i * 2.1 + rand(-0.2, 0.2), z: 1650 + i * 150, burrow: rand(-0.4, 0.4), h: 24, scale: 1.15, drop: i ? null : drop });
    e.pop = 0;
    e.ghost = true;
    e.under = drawCave;
  }
}
// Bombas de lava que suben desde el fondo.
function bombWave(n, w = 0.25) {
  const count = scaled(n, diff.enemyCount, 4);
  const a0 = rand(0, TAU);
  const dir = pick([-1, 1]);
  const z0 = T3.lava ? T3.lava.z - 60 : 1500;
  for (let i = 0; i < count; i++) spawnFoe("bombaLava", "lob", { a: a0 + i * 1.18 * dir, z: z0 + i * 85, w: dir * w, ph: i, scale: 1.05 });
  sfx("eruption", 0.6);
}
// En la salida las bombas pasan de largo para arriba y vuelven a caer.
function tossWave(n) {
  const count = scaled(n, diff.enemyCount, 3);
  for (let i = 0; i < count; i++) {
    const at = T3.ship.a + (i - (count - 1) / 2) * 0.62 + rand(-0.12, 0.12);
    spawnFoe("bombaLava", "toss", { a: at, z: -560, h: 130, v: rand(1160, 1340), wait: i * 0.12, scale: 1.15 });
  }
  sfx("eruption", 0.6);
}

// Por dónde pasa el camino en la franja del dibujo que se ve (0 a 1 del ancho).
function roadA(z, tile) {
  const R = T3.world.road;
  const [lo, len] = R.band;
  const t = (((T3.V0 + (T3.vS / T3.k) * z - lo) % (2 * len)) + 2 * len) % (2 * len);
  const i = clamp((lo + (t < len ? t : 2 * len - t) - R.lo) / R.step, 0, R.x.length - 1.001);
  const u = lerp(R.x[Math.floor(i)], R.x[Math.floor(i) + 1], i % 1);
  const x = tile % 2 ? tile + 1 - u : tile + u; // el dibujo se repite en espejo
  return T3.aC + ((x - T3.U0) / T3.uS) * Math.PI;
}
function nearestRoad(z) {
  const c = Math.floor(T3.U0 + (T3.uS * relD(T3.ship.a)) / Math.PI);
  return [c - 1, c, c + 1].sort((p, q) => Math.abs(roadA(z, p) - T3.ship.a) - Math.abs(roadA(z, q) - T3.ship.a))[0];
}

const galop = (e, k = 13) => {
  e.sx = 1 - Math.abs(Math.sin(e.t * k + (e.d.ph || 0))) * 0.08;
};
Object.assign(FOES, {
  pack(e, dt) {
    const s = T3.ship;
    galop(e);
    const gap = e.z - s.z;
    if (e.state === "in") {
      e.z -= (gap > 900 ? 480 : 300) * difficultyMul() * dt;
      const aim = gap < 700 ? s.a * 0.75 : 0;
      e.a = approach(e.a, clamp(aim + Math.sin(e.t * 2.3 + e.d.ph) * 0.5, -1.15, 1.15), 2.4, dt);
      if (canAttack() && gap < 380 && gap > 200 && Math.abs(arcTo(e.a, s.a)) < 170) go(e, "warn");
    } else if (e.state === "warn") {
      e.tele = clamp(e.st / 0.36, 0, 1);
      e.z -= 60 * dt;
      if (e.st > 0.36) {
        go(e, "leap");
        e.to = s.a;
        e.from = e.a;
        sfx("dash", 0.1);
      }
    } else {
      const u = clamp(e.st / 0.5, 0, 1);
      e.a = lerp(e.from, e.to, ss(u * 1.15));
      e.h = FLY_H + 36 * Math.sin(u * Math.PI);
      e.z -= 660 * difficultyMul() * dt;
    }
  },
  flee(e, dt) {
    galop(e, 17);
    e.a += Math.cos(e.t * 3 + e.d.ph) * 0.5 * dt;
    e.z -= 330 * difficultyMul() * dt;
    if (chance(dt * 14)) addPart({ k: "p", a: e.a, h: 8, z: e.z + 24, vh: 26, life: 0.45, size: 9, grow: 2, col: [0.3, 0.2, 0.13], al: 0.4 });
  },
  wall(e, dt) {
    const s = T3.ship;
    galop(e, 16);
    const side = e.d.side;
    if (e.state === "in") {
      e.h = approach(e.h, FLY_H, 6, dt);
      e.z = approach(e.z, s.z + 390, 1.9, dt);
      e.a = approach(e.a, side * 1.18 + Math.sin(e.t * 2) * 0.04, 4, dt);
      if (e.z < s.z + 440 && e.st > e.d.wait && canAttack()) go(e, "warn");
    } else if (e.state === "warn") {
      e.tele = clamp(e.st / 0.55, 0, 1);
      if (e.st < 0.38) e.mark = clamp(s.a, -1.05, 1.05);
      if (e.st > 0.62) {
        go(e, "jump");
        Object.assign(e, { a0: e.a, z0: e.z });
        sfx("hop", 0.05);
      }
    } else if (e.state === "jump") {
      // Cae justo donde estaba la marca.
      const u = clamp(e.st / (0.5 / Math.sqrt(difficultyMul())), 0, 1);
      e.a = lerp(e.a0, e.mark, u);
      e.z = lerp(e.z0, s.z + 6, u);
      e.h = FLY_H + 120 * Math.sin(u * Math.PI);
      if (u >= 1) {
        e.mark = null;
        e.jumps = (e.jumps || 0) + 1;
        Object.assign(e, { a0: e.a, z0: e.z });
        e.d.side = -side;
        spark3(e.a, 8, e.z, 8, C3.gold, 170);
        addShake(0.08);
        sfx("land", 0.05);
        go(e, "bounce");
      }
    } else if (e.state === "bounce") {
      const u = clamp(e.st / 0.6, 0, 1);
      e.a = lerp(e.a0, side * 1.18, u);
      e.z = lerp(e.z0, s.z + 390, ss(u));
      e.h = FLY_H + 130 * Math.sin(u * Math.PI);
      if (u >= 1) {
        e.d.wait = 0.7 / diff.fireRate;
        go(e, e.jumps >= (diff.id === "facil" ? 1 : 2) ? "leave" : "in");
      }
    } else e.z += 700 * dt;
  },
  ledge(e, dt) {
    const s = T3.ship;
    e.z += groundVz() * dt;
    const gap = e.z - s.z;
    e.sx = 1 + Math.sin(e.t * 9) * 0.03;
    const n = e.shots || 0;
    const at = [1150, 640, 330][n];
    if (n < (diff.fireRate < 1 ? 1 : diff.fireRate > 1.3 ? 3 : 2) && canAttack()) {
      e.tele = clamp(1 - (gap - at) / 190, 0, 1);
      if (gap < at) {
        e.shots = n + 1;
        shoot3("vizcacha", e.a, e.z - 24, aim3(e.a, e.z), 330 * difficultyMul());
        sfx("enemyShot", 0.1);
        e.tele = 0;
      }
    } else e.tele = 0;
  },
  ball(e, dt) {
    const s = T3.ship;
    e.freeRot = true;
    if (e.state === "in") {
      // Péndulo: baja por una pared, cruza el fondo y sube por la otra.
      const amp = lerp(1.9, 1.0, clamp(e.st / 3.4, 0, 1));
      const before = e.a;
      e.a = e.d.side * amp * Math.cos(e.st * 2.1);
      e.rot -= ((e.a - before) * flyR()) / 26;
      e.z = approach(e.z, s.z + 380, 1.5, dt);
      if (chance(dt * 26)) addPart({ k: "p", a: e.a, h: 6, z: e.z, vh: 34, life: 0.5, size: 11, grow: 2.2, col: [0.42, 0.27, 0.17], al: 0.45 });
      if (e.st > 3.4 && Math.abs(e.a) < 0.35) go(e, "open");
    } else if (e.state === "open") {
      e.rot = approachAngle(e.rot, 0, 9, dt);
      e.z = approach(e.z, s.z + 380, 2, dt);
      const n = e.shots || 0;
      const at = 0.65 + n * 0.75;
      e.tele = clamp((e.st - at + 0.45) / 0.45, 0, 1);
      if (e.st > at && canAttack()) {
        e.shots = n + 1;
        fan3("quirquincho", e, fanSides(1), 0.3, 270);
      }
      if ((e.shots || 0) >= 2 && e.st > 1.75) {
        go(e, "charge");
        e.from = e.a;
        sfx("curl", 0.1);
      }
    } else {
      e.tele = clamp(1 - e.st / 0.5, 0, 1);
      e.rot -= 14 * dt;
      if (e.st < 0.5) e.a += clamp(wrapPi(s.a - e.a) * 3, -1.2, 1.2) * dt;
      else e.z -= 640 * difficultyMul() * dt;
    }
  },
  boulder(e, dt) {
    // Sale del agua, pica en el suelo y rueda.
    e.freeRot = true;
    e.vh = (e.vh ?? 60) - 620 * dt;
    e.h += e.vh * dt;
    if (e.h < FLY_H) {
      e.h = FLY_H;
      if (e.vh < -160) {
        spark3(e.a, 8, e.z, 5, C3.orange, 130);
        sfx("land", 0.08);
      }
      e.vh = e.vh < -160 ? -e.vh * 0.3 : 0;
    }
    e.z -= 370 * difficultyMul() * dt;
  },
  trot(e, dt) {
    const h = e.d.herd;
    if (e.d.lead || h.owner === undefined || h.owner.dead || h.owner.gone) h.owner = e;
    if (h.owner === e) h.kick = Math.max(0, h.kick - dt);
    galop(e);
    e.a += h.w * (h.kick > 0 ? 2.2 : 1) * dt;
    e.z -= 240 * difficultyMul() * dt;
    if (chance(dt * 7)) addPart({ k: "p", a: e.a, h: 6, z: e.z + 20, vh: 22, life: 0.45, size: 8, grow: 2, col: [0.78, 0.76, 0.78], al: 0.3 });
  },
  road(e, dt) {
    const s = T3.ship;
    galop(e, 8);
    e.z += (groundVz() - 26) * dt;
    e.a = roadA(e.z, e.d.tile);
    const gap = e.z - s.z;
    if (!e.spat && gap < 400 && gap > 110 && canAttack()) {
      e.spitT = (e.spitT ?? 0.45 + (e.d.ph % 3) * 0.12) - dt;
      e.tele = clamp(1 - e.spitT / 0.4, 0, 1);
      if (e.spitT <= 0) {
        e.spat = true;
        e.tele = 0;
        shoot3("spit", e.a, e.z - 26, aim3(e.a, e.z), 250 * difficultyMul());
        sfx("spit", 0.1);
      }
    } else e.tele = 0;
  },
  round(e, dt) {
    const s = T3.ship;
    const R = e.d.ring;
    e.sx = 1 + Math.sin(e.t * 9 + e.d.ph) * 0.12;
    if (R.at !== T3.time) {
      R.at = T3.time;
      R.a = approachAngle(R.a, s.a, 0.7, dt);
    }
    if (e.state === "in" || e.state === "aim") {
      // La ronda entera baja por la pared del fondo, girando.
      const w = R.w * e.t + e.d.ph;
      e.a = R.a + (Math.cos(w) * 165) / flyR();
      e.z = lerp(1700, s.z + 430, 1 - Math.pow(1 - clamp(e.t / 3.2, 0, 1), 2)) + Math.sin(w) * 105;
      e.h = lerp(60, FLY_H, clamp(e.t / 3, 0, 1));
      if (e.t > 3 && !e.shots && canAttack() && Math.sin(w) < -0.3) {
        e.aimT = (e.aimT || 0) + dt;
        e.tele = clamp(e.aimT / 0.35, 0, 1);
        if (e.aimT > 0.35) {
          e.shots = 1;
          e.tele = 0;
          shoot3("salt", e.a, e.z - 24, aim3(e.a, e.z), 265 * difficultyMul());
          sfx("enemyShot", 0.1);
        }
      }
      if (e.t > 5 + e.d.turn * 0.5) go(e, "warn");
    } else if (e.state === "warn") {
      e.tele = clamp(e.st / 0.4, 0, 1);
      e.a += (clamp(arcTo(e.a, s.a), -90, 90) / flyR()) * dt;
      if (e.st > 0.4) go(e, "dive");
    } else {
      e.z -= 420 * difficultyMul() * dt;
      if (e.z > s.z + 90) e.a += (clamp(arcTo(e.a, s.a), -55, 55) / flyR()) * dt;
    }
  },
  swirl(e, dt) {
    const s = T3.ship;
    e.freeRot = true;
    e.ghost = true;
    e.z += (groundVz() * 0.62 - 20) * dt;
    e.a = 0.78 * Math.sin(e.t * 1.15 + e.d.ph);
    // Empuja para el lado en que gira.
    const da = arcTo(e.a, s.a);
    const dd = Math.hypot(da, e.z - s.z);
    if (dd < 125 && player.alive) {
      const k = 1 - dd / 125;
      s.va += ((sign(da || 1) * 900 + 500) * k * dt) / flyR();
      if (chance(dt * 20)) addShake(0.05);
    }
  },
  zig(e, dt) {
    const s = T3.ship;
    const q = e.d.q || 1;
    galop(e, 16);
    if (e.state === "in") {
      e.z = approach(e.z, s.z + 340, 1.8, dt);
      e.flip = (e.flip ?? 0.6) - dt;
      if (e.flip <= 0 || (Math.abs(wrapPi(e.a - s.a)) > 1.1 * q && wrapPi(e.a - s.a) * e.d.dir > 0)) {
        e.flip = rand(0.45, 0.8);
        e.d.dir *= -1;
      }
      e.a += e.d.dir * 1.35 * q * dt;
      e.eggT = (e.eggT ?? 1.2) - dt;
      e.tele = clamp(1 - e.eggT / 0.35, 0, 1);
      if (e.eggT <= 0 && canAttack()) {
        e.eggs = (e.eggs || 0) + 1;
        e.eggT = 1.25 / diff.fireRate;
        spawnFoe("huevo", "egg", { a: e.a, z: e.z - 20, h: 18, scale: 1.2 });
        sfx("pop", 0.1);
      }
      if ((e.eggs || 0) >= Math.max(2, 3 + diff.spread) && e.eggT > 0.3) go(e, "run");
    } else {
      e.tele = clamp(1 - e.st / 0.45, 0, 1);
      if (e.st < 0.45) e.a += clamp(wrapPi(s.a - e.a) * 3, -1.4 * q, 1.4 * q) * dt;
      else e.z -= 380 * difficultyMul() * dt;
    }
  },
  egg(e, dt) {
    e.freeRot = true;
    e.z += groundVz() * 0.55 * dt;
    const u = clamp(e.t / 1.35, 0, 1);
    e.tele = u * 0.8;
    e.rot = Math.sin(e.t * 22) * 0.3 * u;
    if (u < 1) return;
    e.dead = true;
    boom3(e.a, e.h, e.z, 0.6, C3.cyan);
    sfx("crack", 0.1);
    if (!canAttack()) return;
    const n = scaled(6, diff.density, 4);
    const off = rand(0, TAU);
    for (let i = 0; i < n; i++) shoot3("shell", e.a, e.z, off + (i / n) * TAU, 125 * difficultyMul());
  },
  halo(e, dt) {
    const s = T3.ship;
    e.sx = 1 + Math.sin(e.t * 9 + e.d.turn) * 0.1;
    if (e.state === "in") {
      // Primero se las ve girar altas, como una corona; después bajan todas juntas.
      e.a += e.d.w * dt;
      e.z = approach(e.z, s.z + 395, 2, dt);
      e.h = lerp(190, FLY_H, ss((e.t - 1.7) / 1.3));
      if (e.t > 3) go(e, "ring");
    } else if (e.state === "ring") {
      e.a += e.d.w * dt;
      e.z = approach(e.z, s.z + 395, 2, dt);
      if (!e.shots && canAttack() && Math.abs(arcTo(e.a, s.a)) < 165) {
        e.aimT = (e.aimT || 0) + dt;
        e.tele = clamp(e.aimT / 0.3, 0, 1);
        if (e.aimT > 0.3) {
          e.shots = 1;
          e.tele = 0;
          shoot3("salt", e.a, e.z - 24, aim3(e.a, e.z), 265 * difficultyMul());
          // La sal da la vuelta al planeta y vuelve por el horizonte.
          if (diff.id !== "facil") Object.assign(T3.shots[T3.shots.length - 1], { loops: 1, life: 9 });
          sfx("enemyShot", 0.1);
        }
      }
      if (e.st > 1.3 + e.d.turn * 0.55) go(e, "warn");
    } else if (e.state === "warn") {
      e.tele = clamp(e.st / 0.4, 0, 1);
      e.a += clamp(wrapPi(s.a - e.a), -0.7, 0.7) * dt;
      if (e.st > 0.4) go(e, "dive");
    } else {
      e.z -= 400 * difficultyMul() * dt;
      if (e.z > s.z + 90) e.a += clamp(wrapPi(s.a - e.a), -0.4, 0.4) * dt;
    }
  },
  cave(e, dt) {
    const s = T3.ship;
    e.freeRot = true;
    e.z += groundVz() * dt;
    const gap = e.z - s.z;
    const out = gap < 1050 && gap > 60;
    e.pop = approach(e.pop, out ? 1 : 0, 12, dt);
    e.ghost = e.pop < 0.5;
    e.rot = clamp(-aim3(e.a, e.z), -0.5, 0.5);
    if (out && !e.popped) {
      e.popped = true;
      sfx("pop", 0.1);
      spark3(e.a, 10, e.z, 7, C3.orange, 150);
    }
    const n = e.shots || 0;
    const at = n ? 420 : 800;
    if (out && n < (diff.fireRate > 1.3 ? 2 : 1) && canAttack()) {
      e.tele = clamp(1 - (gap - at) / 240, 0, 1);
      if (gap < at) {
        e.shots = n + 1;
        fan3("pumice", e, fanSides(diff.id === "medio" && e.d.drop ? 1 : 0), 0.22, 300);
      }
    } else e.tele = 0;
  },
  lob(e, dt) {
    e.freeRot = true;
    e.rot += 2.4 * dt;
    e.a += e.d.w * dt;
    e.h = FLY_H + Math.sin(e.t * 2.4 + e.d.ph) * 9;
    e.z -= 330 * difficultyMul() * dt;
    if (chance(dt * 30)) addPart({ k: "g", a: e.a, h: e.h, z: e.z + 26, vz: 60, life: 0.4, size: 11, col: C3.orange, al: 0.7 });
  },
  toss(e, dt) {
    e.freeRot = true;
    e.back = 700;
    const t = e.t - e.d.wait;
    if (t < 0) return;
    e.rot += 5 * dt;
    e.z = Math.max(-1100, e.d.z + e.d.v * t - 455 * t * t);
    e.h = lerp(130, FLY_H, ss(t / 1.1));
    // Va tan rápido hacia arriba que recién se la puede tocar cuando cae.
    e.ghost = t < 0.7;
    if (chance(dt * 34)) addPart({ k: "g", a: e.a, h: e.h, z: e.z - 20, vz: -120, life: 0.4, size: 12, col: C3.orange, al: 0.75 });
  }
});

// ---------- Derrumbes, crestas de sal y aros de basalto ----------
// Son como las raíces de las Yungas: una barrera con un hueco.
function gateWave(style, n, o) {
  const wide = diff.id === "facil" ? 1.2 : diff.id === "dificil" ? 0.88 : 1;
  const half = o.half * wide;
  const lim = o.lim ? o.lim - half * 0.75 : 0;
  let a = lim ? clamp(rand(-lim, lim), -lim, lim) : T3.ship.a + rand(-0.6, 0.6);
  let dir = pick([-1, 1]);
  for (let i = 0; i < n; i++) {
    T3.roots.push({ a, z: (o.z || 1900) + i * (o.gap || 420), pz: 9999, half, w: (o.spin || 0) * (i % 2 ? -1 : 1), seed: rand(0, 100), dead: false, passed: false, style, sealHp: 0, sealA: a, flash: 0 });
    a += dir * o.step;
    if (lim && Math.abs(a) > lim) {
      dir *= -1;
      a = clamp(a, -lim, lim);
    } else if (!lim && chance(0.3)) dir *= -1;
  }
}

const GATE = {
  derrumbe: { top: [0.66, 0.42, 0.28], side: [0.4, 0.2, 0.13], col: C3.orange },
  sal: { top: [0.9, 0.9, 0.96], side: [0.62, 0.6, 0.7], col: C3.cyan },
  hielo: { top: [0.62, 0.9, 1], side: [0.2, 0.5, 0.66], col: C3.cyan },
  cardon: { top: [0.42, 0.56, 0.27], side: [0.22, 0.33, 0.17], col: C3.gold },
  basalto: { top: [0.3, 0.24, 0.23], side: [0.16, 0.12, 0.12], col: C3.orange }
};
function drawGate(r, grow) {
  const G = GATE[r.style];
  // En el ojo de agua el suelo sube también atrás: que el hielo se hunda antes de llegar a la cámara.
  if (r.style === "hielo") grow *= ss((r.z - T3.ship.z + 130) / 110);
  if (grow <= 0.01) return;
  const d0 = relD(r.a);
  if (r.style === "derrumbe") {
    // Bloques apilados de pared a pared: los de abajo grandes, arriba los chicos.
    for (let k = 0; k < 3; k++) {
      for (let i = -9; i <= 9; i++) {
        const q = hash1(r.seed + i * 3.3 + k * 17);
        const j = (i + k * 0.5) * 0.15 + (q - 0.5) * 0.05;
        const off = Math.abs(j - d0) - r.half;
        if (off < 0.05 || Math.abs(j) > 1.36) continue;
        const tall = clamp(off * 4 + 0.45, 0, 1) * grow;
        const size = [40, 30, 20][k] * (0.8 + 0.4 * q) * tall;
        const tone = 0.75 + 0.5 * hash1(r.seed + i * 7 + k);
        const pale = hash1(i * 5.1 + k * 3 + r.seed) > 0.72;
        g3Rock(g3Warp(j, [12, 50, 80][k] * tall, r.z + (q - 0.5) * 34 + k * 6), size, r.seed + i + k * 40, q * 6, q * 9, vmul(pale ? [0.8, 0.62, 0.44] : G.top, tone), vmul(pale ? [0.52, 0.36, 0.24] : G.side, tone));
      }
    }
  } else if (r.style === "cardon") {
    // Fila de cardones que brotan de lado a lado del filo: siempre derechos, como crecen.
    for (let i = -12; i <= 12; i++) {
      const q = hash1(r.seed + i * 3.7);
      const j = i * 0.112 + (q - 0.5) * 0.04;
      const off = Math.abs(j - d0) - r.half;
      if (off < 0.04 || Math.abs(j) > 1.36) continue;
      const f = g3Frame(j, -8, r.z + (hash1(r.seed + i * 9.1) - 0.5) * 46);
      const tall = (66 + 58 * hash1(r.seed + i * 5.3)) * clamp(off * 5 + 0.5, 0, 1) * grow;
      const w = (10 + 4 * q) * grow;
      drawCardon(f.p, tall, w, r.seed + i, f.T);
    }
  } else {
    const ice = r.style === "hielo";
    const salt = r.style === "sal" || ice;
    const n = ice ? 74 : salt ? 26 : 22;
    const max = T3.look.inside > 0.5 ? 92 : ice ? 74 : 62;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = r.a + r.half + u * (TAU - 2 * r.half);
      const end = Math.min(u, 1 - u);
      const fade = T3.loop ? clamp((Math.PI - Math.abs(relD(a))) / 0.4, 0, 1) : ice ? clamp((1.9 - Math.abs(relD(a))) / 0.3, 0, 1) : 1;
      if (fade <= 0) continue;
      const q = hash1(r.seed + i * 2.7);
      const len = max * (0.5 + 0.6 * q) * clamp(end * (ice ? 26 : 9) + 0.35, 0, 1) * grow * fade;
      const d = relD(a);
      const f0 = g3Frame(d, -6, r.z + (q - 0.5) * 24);
      if (salt) {
        // Cristales: agujas claras que salen del suelo.
        const tilt = (q - 0.5) * 0.5;
        const f1 = g3Frame(d + tilt * 0.3, len, r.z + (q - 0.5) * 24 - 14 * tilt);
        const mid = vadd(vmul(f0.p, 0.35), vmul(f1.p, 0.65));
        g3Sweep([{ p: f0.p, r: 17 * grow * fade, c: G.side, e: 0, ref: f0.T }, { p: mid, r: 11 * grow * fade, c: G.top, e: 0.12, ref: f0.T }, { p: f1.p, r: 0.5, c: [0.85, 0.96, 1], e: 0.5, ref: f0.T }], 6);
      } else {
        // Columnas de basalto con la punta al rojo.
        const f1 = g3Frame(d, len, r.z + (q - 0.5) * 24);
        const w = 20 * grow;
        g3Sweep([{ p: f0.p, r: w, c: G.side, e: 0, ref: f0.T }, { p: vadd(vmul(f0.p, 0.2), vmul(f1.p, 0.8)), r: w, c: G.top, e: 0, ref: f0.T }, { p: f1.p, r: w * 0.94, c: [1, 0.42, 0.1], e: 0.75, ref: f0.T }, { p: f1.p, r: 0.4, c: [0.5, 0.18, 0.08], e: 0.4, ref: f0.T }], 6);
      }
    }
  }
  // El hueco se marca con luz verde, como en las Yungas.
  const power = { derrumbe: 0.75, cardon: 0.6, sal: 0.2, hielo: 0.42, basalto: 0.42 }[r.style];
  g3Blob(d0, r.z, r.half * flyR() * 0.75, power * grow * clamp((r.z + 160) / 260, 0, 1), C3.green);
  for (const e of [-1, 1]) g3Glow(g3Warp(d0 + e * r.half, 26, r.z), 24, G.col, 0.75 * grow);
}
// Un cardón: tronco con costillas, dos brazos y la punta con flor.
function drawCardon(p, tall, w, seed, ref) {
  const G = GATE.cardon;
  const up = (q, h, r, c, e = 0) => ({ p: [q[0], q[1] + h, q[2]], r, c, e, ref });
  const dark = vmul(G.side, 0.8 + 0.4 * hash1(seed));
  const lit = vmul(G.top, 0.8 + 0.4 * hash1(seed + 3));
  g3Sweep([up(p, 0, w * 0.8, dark), up(p, tall * 0.25, w, dark), up(p, tall * 0.8, w, lit), up(p, tall * 0.96, w * 0.66, lit), up(p, tall, 0.5, [0.98, 0.94, 0.8], 0.25)], 8, 0.35);
  for (const s of [-1, 1]) {
    if (hash1(seed * 2.3 + s) < 0.35) continue;
    const h0 = tall * (0.34 + 0.2 * hash1(seed + s * 7));
    const x = s * w * 2;
    const at = (dx, h) => [p[0] + ref[0] * dx, p[1] + ref[1] * dx + h, p[2] + ref[2] * dx];
    const r = w * 0.62;
    g3Sweep([
      { p: at(0, h0), r: r * 0.8, c: dark, e: 0, ref: [0, 0, 1] }, { p: at(x * 0.8, h0 + r * 0.3), r, c: dark, e: 0, ref: [0, 0, 1] }, { p: at(x, h0 + r * 1.6), r, c: lit, e: 0, ref: [0, 0, 1] },
      { p: at(x, h0 + tall * 0.3), r, c: lit, e: 0, ref: [0, 0, 1] }, { p: at(x, h0 + tall * 0.36), r: 0.5, c: [0.98, 0.94, 0.8], e: 0.25, ref: [0, 0, 1] }
    ], 6, 0.35);
  }
}
function breakGate(r, quiet) {
  const G = GATE[r.style];
  const flat = r.style === "derrumbe" || r.style === "cardon";
  for (let i = 0; i < 16; i++) {
    const a = flat ? lerp(-1.4, 1.4, i / 15) : r.a + r.half + ((TAU - 2 * r.half) * i) / 15;
    if (Math.abs(wrapPi(a - r.a)) < r.half) continue;
    addRock({ a, z: r.z, h: 24, size: rand(6, 15), vh: rand(60, 220), va: rand(-0.5, 0.5), vz: rand(-160, 60), grav: 260, life: rand(0.8, 1.6), side: G.side, top: G.top });
    if (i % 4 === 0) boom3(a, 28, r.z, 0.6, G.col);
  }
  if (quiet) return;
  const p = g3Project(g3Warp(relD(r.a), 40, r.z));
  addScore(150, p.x, p.y, true);
  addShake(0.35);
  sfx(r.style === "sal" || r.style === "hielo" ? "saltCrack" : "rootBreak", 0.05);
}

// ---------- Calles de peligro: se marcan en el suelo y después pasa algo ----------
//   lengua   el barro se adelanta por una calle
//   ola      lo mismo, pero de agua: baja por la pared del ojo de agua
//   bloque   un bloque de roca cae desde atrás de la cámara
//   chorro   un chorro de lava sube pegado a la pared
const LANE = {
  lengua: { dur: 0.95, speed: 1900, dmg: 16, half: 58, col: C3.orange, sound: "mudRush" },
  ola: { dur: 1.05, speed: 1700, dmg: 15, half: 62, col: C3.cyan, sound: "mudRush" },
  bloque: { dur: 1.9, speed: 1150, dmg: 20, half: 40, col: C3.red, sound: "rockFall" },
  chorro: { dur: 0.95, speed: 2300, dmg: 18, half: 44, col: C3.red, sound: "mudRush" }
};
function laneWave(kind, list, o = {}) {
  const K = LANE[kind];
  list.forEach((a, i) => T3.lanes.push({ kind, a, half: K.half / flyR(), t: -(o.each || 0) * i, warn: (o.warn || 1.05) / Math.sqrt(diff.attackSpeed), seed: rand(0, 99), live: false, dead: false, z: 0 }));
}
// Calles repartidas a lo ancho dejando huecos; una siempre apunta a la nave.
function aimedLanes(n, step, lim = 0) {
  const s = T3.ship.a;
  const out = [];
  for (let i = 0; i < n; i++) {
    let a = s + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * step;
    if (lim && Math.abs(a) > lim) a = s - (a - s) - sign(a - s) * step;
    if (!lim || Math.abs(a) <= lim) out.push(a);
  }
  return out;
}

function updateHazards3(dt) {
  const s = T3.ship;
  const F = T3.flood;
  if (F) {
    F.t += dt;
    F.z = approach(F.z, F.to + Math.sin(F.t * 0.9) * 40, F.rate || 1.2, dt);
    F.h = approach(F.h, F.high || 120, 1.5, dt);
    // Salpicaduras y cascotes en el frente.
    for (let i = 0; i < 2; i++) {
      if (!chance(dt * 55)) continue;
      const a = rand(-1.35, 1.35);
      const low = clamp(1.4 - Math.abs(a), 0.15, 1);
      addPart({ k: "p", a, h: F.h * low * rand(0.35, 1.05), z: F.z + rand(10, 80), vh: rand(10, 120), vz: rand(-260, -60), life: rand(0.4, 0.9), size: rand(14, 34), grow: 2.2, col: mix3(MUD, [0.75, 0.58, 0.4], rand(0, 0.7)), al: 0.55 });
    }
    if (chance(dt * 9)) addRock({ a: rand(-1.1, 1.1), z: F.z + 60, h: 120, size: rand(5, 13), vh: rand(60, 230), vz: rand(-240, -80) - groundVz(), va: rand(-0.3, 0.3), grav: 420, life: 1.4, top: STONE_TOP, side: STONE_SIDE });
    if (chance(dt * 5)) addShake(0.07);
  }
  if (T3.lava) {
    T3.lava.t += dt;
    T3.lava.z = approach(T3.lava.z, T3.lava.to, T3.lava.rate || 0.6, dt);
  }
  for (const l of T3.lanes) {
    const K = LANE[l.kind];
    l.t += dt;
    if (l.t < l.warn) continue;
    const u = l.t - l.warn;
    if (!l.live) {
      l.live = true;
      sfx(K.sound, 0.12);
      addShake(0.2);
    }
    let on = false;
    if (l.kind === "lengua" || l.kind === "ola") {
      l.z = (F ? F.z : 1000) - K.speed * u;
      if (!F) l.z = Math.max(l.z, s.z - 110); // en el ojo de agua no llega hasta la cámara
      on = l.z < s.z + 10 && u < K.dur;
    } else if (l.kind === "chorro") {
      l.z = -820 + K.speed * u;
      on = l.z > s.z && u < K.dur;
    } else {
      l.z = -820 + K.speed * u;
      on = Math.abs(l.z - s.z) < 52;
      if (T3.lava && l.z > T3.lava.z) l.dead = true;
    }
    if (on && canAttack() && player.invulnerable <= 0 && !(s.enter > 0) && Math.abs(arcTo(l.a, s.a)) < K.half + 7) {
      damagePlayer(K.dmg, player.x, player.y - 30);
      sfx("crash", 0.08);
      boom3(s.a, FLY_H, s.z + 8, 0.8, l.kind === "ola" ? C3.cyan : C3.orange);
    }
    if (u > K.dur + 0.35) l.dead = true;
  }
  removeDeadFrom(T3.lanes);
}

// Lo que el suelo necesita para dibujar hasta cuatro lenguas a la vez.
function laneUniform() {
  const out = new Float32Array(16);
  let n = 0;
  for (const l of T3.lanes) {
    if (!l.live || l.kind === "bloque" || n >= 4) continue;
    const K = LANE[l.kind];
    const fade = clamp(1 - (l.t - l.warn - K.dur) / 0.35, 0.01, 1);
    out.set([relD(l.a), K.half, l.z, l.kind === "chorro" ? -fade : fade], n++ * 4);
  }
  return out;
}

// Tira de luz sobre el suelo, que acompaña las curvas.
function groundLine(a, z0, z1, width, col, alpha, h = 7) {
  const n = 9;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const p = g3Warp(relD(a), h, lerp(z0, z1, i / n));
    if (prev) g3Streak(prev, p, width, col, alpha);
    prev = p;
  }
}

function drawHazards3() {
  const s = T3.ship;
  // Marca de dónde va a caer el lagarto.
  for (const e of T3.foes) {
    if (e.mark === undefined || e.mark === null) continue;
    const k = 0.7 + 0.3 * Math.sin(T3.time * 30);
    g3Blob(relD(e.mark), s.z, 48, 1.1 * k, C3.red);
    g3Glow(g3Warp(relD(e.mark), 12, s.z), 44, C3.red, 0.75 * k, "$ring");
  }
  for (const e of T3.foes) if (e.mode === "ledge" && e.z < 1900) {
    // La cornisa donde está parada la vizcacha.
    const f = g3Frame(relD(e.a), 4, e.z);
    g3Rock(f.p, 46 * e.fade, e.d.seed, 0.2, e.d.seed, STONE_TOP, STONE_SIDE);
    g3Rock(vmad(vmad(f.p, f.F, 30), f.N, -6), 34 * e.fade, e.d.seed + 7, 0.5, e.d.seed * 2, STONE_TOP, STONE_SIDE);
  }
  for (const l of T3.lanes) {
    if (l.t < 0) continue;
    const K = LANE[l.kind];
    const front = l.kind === "lengua" || l.kind === "ola"; // viene de adelante
    const back = front ? s.z - 120 : -330;
    const far = l.kind === "lengua" && T3.flood ? T3.flood.z : Math.min(1300, T3.lava ? T3.lava.z : 1300);
    if (!l.live) {
      const u = clamp(l.t / l.warn, 0, 1);
      const blink = u > 0.6 ? 0.55 + 0.45 * Math.sin(T3.time * 40) : 0.75;
      for (const e of [-1, 1]) groundLine(l.a + e * l.half, back, far, 4, K.col, 0.85 * blink * Math.min(1, u * 4));
      // Flechas que corren en el sentido en que viene el golpe.
      const dir = front ? -1 : 1;
      for (let i = 0; i < 4; i++) {
        const q = (((i / 4 + dir * T3.time * 1.3) % 1) + 1) % 1;
        g3Blob(relD(l.a), lerp(s.z - 40, s.z + 620, q), 36, 0.85 * blink * Math.sin(q * Math.PI), K.col);
      }
      continue;
    }
    const u = l.t - l.warn;
    const off = clamp((u - K.dur) / 0.35, 0, 1);
    if (l.kind === "bloque") {
      const f = g3Frame(relD(l.a), 40, l.z);
      g3Rock(f.p, 58, l.seed, T3.time * 4, l.seed, GATE.basalto.top, GATE.basalto.side, 0);
      g3Glow(vmad(f.p, f.N, -20), 90, C3.orange, 0.35);
      g3Blob(relD(l.a), l.z, 66, 0.8);
      continue;
    }
    // El cuerpo de la lengua lo dibuja el suelo mismo (uLane); acá va el frente.
    const mud = front;
    const wet = l.kind === "ola";
    const z1 = mud ? Math.max(l.z, -640) : Math.min(l.z, 1900);
    g3Glow(g3Warp(relD(l.a), 26, z1), mud ? 60 : 110, wet ? C3.cyan : mud ? [0.7, 0.5, 0.32] : C3.orange, (mud ? 0.35 : 0.6) * (1 - off));
    if (!mud) for (let i = 0; i < 3; i++) g3Blob(relD(l.a), lerp(-100, 800, i / 2), 130, 0.22 * (1 - off), C3.orange);
    for (let i = 0; i < 2; i++) addPart({ k: mud ? "p" : "g", a: l.a + rand(-0.24, 0.24), h: rand(16, 60), z: z1 + rand(0, 200) * (mud ? 1 : -1), vh: rand(20, 150), life: rand(0.3, 0.6), size: rand(8, 20), grow: 2, col: wet ? [0.75, 0.92, 0.96] : mud ? [0.62, 0.45, 0.3] : C3.orange, al: 0.6 });
  }
  if (T3.lava) {
    const L = T3.lava;
    const c = g3Warp(0, T3.L / Math.PI, L.z);
    const g = 1 + (T3.shape && T3.shape.mode === 4 ? T3.shape.M[0] : 0) * Math.max(0, L.z + 300);
    const r = (T3.L / Math.PI) * g * 1.06;
    const w = L.t * 0.12;
    const cs = Math.cos(w) * r;
    const sn = Math.sin(w) * r;
    const pulse = 0.94 + 0.1 * Math.sin(L.t * 3.1) + 0.05 * Math.sin(L.t * 7.7);
    g3Quad(lavaTexture(), [[c[0] - cs - sn, c[1] - sn + cs, c[2]], [c[0] + cs - sn, c[1] + sn + cs, c[2]], [c[0] + cs + sn, c[1] + sn - cs, c[2]], [c[0] - cs + sn, c[1] - sn - cs, c[2]]], UV_FULL, [pulse, pulse, pulse, L.al ?? 1], 0, 0, false);
    g3Glow(vadd(c, [0, 0, -40]), r * 1.25, [1, 0.36, 0.06], 0.42 * pulse * (L.al ?? 1), "$glow", true, 0);
  }
  if (T3.phase === "estallido" && T3.pt > 1.2) {
    // El cráter que se ve al darse vuelta: todavía no se invirtió el mundo, está para atrás.
    g3Glow(g3Warp(0, T3.L / Math.PI, -2200), 430, [0.8, 0.92, 1], 0.95 * ss((T3.pt - 1.2) / 0.5), "$glow", true, 0);
  }
  if (T3.phase === "erupcion" || (T3.phase === "luz" && T3.world.first === "hundimiento")) {
    // Arriba, la boca del cráter; abajo, el resplandor de la lava que viene atrás.
    const u = T3.phase === "luz" ? 1 : clamp(T3.pt / PHASES.erupcion.end, 0, 1);
    g3Glow(g3Warp(0, T3.L / Math.PI, 2200), lerp(300, 760, u), [0.8, 0.92, 1], lerp(0.6, 0.95, u), "$glow", true, 0);
    for (let i = 0; i < 12; i++) {
      const d = (i / 12) * TAU - Math.PI;
      g3Glow(g3Warp(d, 24, -430), 120 + 34 * Math.sin(T3.time * 6 + i * 2), [1, 0.36, 0.06], 0.34, "$glow", true, 0);
    }
  }
}

// La cueva del tuco-tuco, apoyada en la pared.
function drawCave(e, f) {
  const g = g3Frame(relD(e.a), 5, e.z);
  void f;
  g3Sprite("tucoCueva", g.p, g.T, g.F, 60 * ENEMY_SCALE * SPR3 * 1.5, e.d.burrow, 1, 1, e.fade);
}

// ---------- Cámara ----------
// Media vuelta pasando por encima de la nave: entre paredones no se puede rodear.
function swingOver(t, dur, p0, p1) {
  const u = clamp(t / dur, 0, 1);
  const lift = Math.pow(Math.sin(ss(u) * Math.PI), 0.6);
  T3.cam.yaw = Math.PI * ss((u - 0.22) / 0.56);
  T3.cam.pitch = lerp(lerp(p0, p1, ss(u)), 1.42, lift);
  T3.cam.dist = approach(T3.cam.dist, 600, 2, 1 / 60);
  T3.cam.fz = lerp(T3.cam.fz, T3.ship.z, ss(t / (dur * 0.6)));
  T3.cam.roll = approach(T3.cam.roll, 0, 4, 1 / 60);
  T3.ship.yaw = Math.PI * ss(t / (dur * 0.6));
  T3.aberration = 0.02 * Math.sin(u * Math.PI);
  T3.radial = 0.1 * Math.sin(u * Math.PI);
}
// Adentro del volcán: la cámara se arrima a la nave, gira pegada y se aleja del otro lado.
function swingIn(t, dur) {
  const u = clamp(t / dur, 0, 1);
  T3.cam.yaw = Math.PI * ss((u - 0.1) / 0.8);
  T3.cam.pitch = lerp(CAMS.caldera.pitch, 0.34, Math.sin(u * Math.PI));
  T3.cam.dist = lerp(CAMS.caldera.dist, 165, Math.pow(Math.sin(u * Math.PI), 0.7));
  T3.cam.fz = lerp(CAMS.caldera.fz, T3.ship.z, ss(u * 1.6));
  T3.cam.fh = lerp(CAMS.caldera.fh, 70, Math.sin(u * Math.PI));
  T3.ship.yaw = Math.PI * ss(u * 1.5);
  T3.aberration = 0.03 * Math.sin(u * Math.PI);
  T3.radial = 0.16 * Math.sin(u * Math.PI);
}
// En las curvas la cámara se inclina como una moto.
function bankCamera(dt, k = 1) {
  const [w, dir, amp, z0] = T3.shape.P;
  const w0 = w + dir * z0;
  const curve = (amp * (meanderD(w0 + dir * 260) - meanderD(w0))) / 260;
  T3.cam.roll = approach(T3.cam.roll, clamp(curve * 95 * k, -0.3, 0.3), 2, dt);
}

// Pasa el suelo a otra franja del dibujo, desde un punto hacia afuera.
function newSkin(band, a, z) {
  T3.alt = [band[0] + band[1] * 0.5 - (T3.V0 + (T3.vS / T3.k) * z), 1, a, z];
  T3.fold = [T3.fold[0], T3.fold[1], band[0], band[1]];
}
function settleSkin() {
  if (T3.alt[1] <= 0) return;
  T3.V0 += T3.alt[0];
  T3.fold = [T3.fold[2], T3.fold[3], 0, 0];
  T3.alt = [0, 0, 0, 0];
}

// ---------- Estados de arranque (los usa también ?cilindro=tramo) ----------
function setQuebrada() {
  Object.assign(T3, { L: QUEB.L, k: QUEB.L / L_OUT, roll: 0, fixed: true, aC: 0, U0: 0.5, limA: QUEB.lim, follow: 0.78, lean: 0.12, reach: 950, shape: shapeQ(QUEB.tilt), flow: 420 });
  const lo = clamp(T3.V0 - 700, 480, 1080);
  T3.fold = [lo, world.drawnH - lo, 0, 0];
  Object.assign(T3.cam, CAMS.quebrada);
  Object.assign(T3.look, LOOK_EXTRA, LOOK.quebrada);
}
function setCuesta() {
  Object.assign(T3, { L: CUESTA.L, k: CUESTA.L / L_OUT, roll: 0, fixed: true, aC: 0, U0: 0.5, limA: CUESTA.lim, follow: 0.78, lean: 0.12, reach: 950, shape: shapeQ(CUESTA.tilt, 0, CUESTA.amp, CUESTA, CUESTA.rise), flow: 420 });
  const lo = clamp(T3.V0 - 700, 480, 1080);
  T3.fold = [lo, world.drawnH - lo, 0, 0];
  Object.assign(T3.cam, CAMS.cuesta);
  Object.assign(T3.look, LOOK_EXTRA, LOOK.cuesta);
}
function setLaguna() {
  Object.assign(T3, { L: BOWL_L, k: BOWL_L / L_OUT, roll: 0, shape: shapeBowl(1 / BOWL_R), flow: 330, loop: 0, reach: 1000, follow: 0, vanDir: BOWL_VAN, fold: [...VEGA, 0, 0], V0: 1500 });
  Object.assign(T3.cam, CAMS.laguna);
  Object.assign(T3.look, LOOK_EXTRA, LOOK.laguna);
}
const BOWL_VAN = vnorm([0, 0.9, 1]);
function setPlaneta() {
  Object.assign(T3, { L: PLANET_L, k: PLANET_L / L_OUT, roll: 0, shape: { mode: 3, M: [1 / PLANET_R, 0, 0, 0], P: [0, 1, 0, 0] }, flow: 250, loop: TAU * PLANET_R, reach: 560, vanDir: PLANET_SUN, fold: [...SALAR, 0, 0], V0: 1948 });
  Object.assign(T3.cam, CAMS.planeta);
  Object.assign(T3.look, LOOK_EXTRA, LOOK.planeta);
}
function setCaldera() {
  Object.assign(T3, { L: CALD.L, k: CALD.L / L_OUT, roll: -1, shape: { mode: 4, M: [CALD.open, 0, 0, 0], P: [0, 1, 0, 0] }, flow: 640, loop: 0, reach: 1700, vanDir: null });
  T3.fold = [...pumiceBand(), 0, 0];
  T3.lava = { z: 2300, to: 2300, t: 0 };
  Object.assign(T3.cam, CAMS.caldera);
  Object.assign(T3.look, LOOK_EXTRA, LOOK.caldera);
}
const PLANET_SUN = vnorm([0.25, -0.12, 1]);

// ---------- Tramos ----------
Object.assign(PHASES, {
  pliegue: {
    at: [1, 1],
    start() {
      const lo = clamp(T3.V0 - 700, 480, 1080);
      Object.assign(T3, { fixed: true, follow: 0, lean: 0, shape: shapeQ(0, 0, 0, T3.world.pleat), fold: [lo, world.drawnH - lo, 0, 0] });
    },
    update(dt, t) {
      const Q = T3.world.pleat; // para arriba (quebrada) o para abajo (cuesta)
      const down = Q.tilt < 0;
      const C = CAMS[T3.world.look];
      const P = CAMS.plano;
      const c = T3.cam;
      const s = T3.ship;
      const u = ss((t - 0.8) / 3.1);
      const m = Math.sin(clamp((t - 0.8) / 3.4, 0, 1) * Math.PI);
      const turn = Math.sin(ss((t - 0.8) / 2.2) * Math.PI); // el giro termina antes de que suban las paredes
      const up = ss((t - 1.1) / 2.8);
      T3.crack.r = 1500 * ss(t / 1.9);
      T3.crack.w = Math.min(1, t * 5) * lerp(1.35, 0, ss((t - 2.4) / 2));
      c.pitch = lerp(P.pitch, C.pitch, u);
      c.dist = lerp(P.dist, C.dist, u) + m * 330;
      c.fov = lerp(P.fov, C.fov, ss((t - 0.8) / 3.4));
      c.fz = lerp(P.fz, C.fz, u) - m * 110;
      c.fh = lerp(P.fh, C.fh, u);
      c.yaw = (down ? 0.95 : -0.75) * turn;
      c.roll = 0.2 * Math.sin(clamp((t - 2) / 2.4, 0, 1) * TAU);
      // El suelo se levanta (o se cae) a los dos costados.
      T3.L = lerp(L_OUT, Q.L, ss((t - 0.9) / 3));
      T3.k = T3.L / L_OUT;
      T3.shape.M[2] = Q.tilt * up;
      T3.shape.M[3] = Q.rise * ss((t - 2.4) / 2);
      T3.shape.P[2] = Q.amp * ss((t - 2.4) / 2);
      T3.limA = lerp(2.4, Q.lim, ss((t - 0.8) / 2.6));
      T3.follow = 0.78 * ss((t - 2.6) / 1.8);
      T3.lean = 0.12 * ss((t - 2.6) / 1.8);
      const L = LOOK[T3.world.look];
      T3.grade = ss((t - 0.6) / 2);
      T3.shade = ss((t - 0.8) / 2);
      T3.look.relief = L.relief * T3.shade;
      T3.look.bloom = L.bloom * ss(t / 1.2);
      T3.look.fogD = lerp(9000, L.fogD, ss((t - 0.8) / 2.6));
      T3.look.dim = lerp(1, L.dim, T3.grade);
      T3.look.strata = down ? 0 : ss((t - 1.2) / 1.6);
      T3.look.sea = down ? ss((t - 1.8) / 1.8) : 0;
      T3.look.hot = 0.7 * (1 - ss((t - 3) / 1.2)); // grietas doradas
      T3.mist = 1 - ss(t / 1);
      T3.flow = lerp(world.speed, 420, ss((t - 1.4) / 2.8));
      T3.radial = 0.08 * Math.sin(clamp((t - 2.6) / 1.8, 0, 1) * Math.PI);
      s.h = FLY_H * u;
      s.auto = { z: lerp(s.z, SHIP_Z, u), rate: 2.5 };
      if (t < 3.4 && chance(dt * 26)) addShake(0.13);
      if (t > 1 && t < 3.6 && chance(dt * 22)) {
        // Se desmoronan los bordes mientras se mueven.
        addRock({ a: pick([-1, 1]) * rand(1.2, 2.6), z: rand(-100, 900), h: rand(20, 90), size: rand(5, 18), vh: rand(20, 160), va: rand(-0.3, 0.3), vz: rand(-60, 60), grav: 240, life: 1.8, ...T3.world.rock });
      }
      if (t > 3.6 && !T3.banner) showBanner(...Q.banner);
      if (t > 4.5) {
        T3.crack.w = 0;
        s.auto = null;
        setPleatOn(Q);
        setPhase(Q.next);
      }
    }
  },

  cuesta: {
    at: [1, 0],
    play: true,
    preset: setCuesta,
    script: [
      [0.2, () => foxPack(4)],
      [3.8, () => gateWave("cardon", 2, { half: 0.48, lim: 0.95, step: 0.7, gap: 560 })],
      [6.4, () => lizardWave(2)],
      [11.0, () => ledgeWave(3, "shot")],
      [14.0, () => dustWave(2)],
      [15.4, () => foxPack(5)],
      [19.6, () => ballWave(1)],
      [23.0, () => gateWave("cardon", 3, { half: 0.46, lim: 0.95, step: 0.7, gap: 520 })],
      [27.6, () => lizardWave(3)],
      [31.6, () => foxPack(5)],
      [34.4, () => { dustWave(1); ledgeWave(4, "life"); }],
      [38.4, () => foxPack(4)]
    ],
    end: 44,
    update(dt, t) {
      // A mitad de camino el cerro empieza a bajar y todo se acelera.
      const fall = ss((t - 21) / 3);
      if (t >= 21 && t - dt < 21) {
        showBanner("¡CUESTA ABAJO!", "", "#ffe2a8", 2);
        sfx("cameraSwing", 0.2);
      }
      camTo(fall > 0.02 ? "bajada" : "cuesta", 1.4, dt);
      lookTo("cuesta", 1.4, dt);
      T3.dip = -0.00007 * fall;
      T3.flow = approach(T3.flow, lerp(420, 600, fall) + t, 1, dt);
      T3.radial = approach(T3.radial, 0.012 + 0.016 * fall, 2, dt);
      bankCamera(dt, 1.15);
      // Polvo que el viento arranca del filo.
      if (chance(dt * 9)) addPart({ k: "p", a: pick([-1, 1]) * rand(0.5, 1.2), h: rand(4, 30), z: rand(0, 900), va: rand(-0.3, 0.3), vh: rand(10, 40), vz: -60, life: rand(0.8, 1.5), size: rand(12, 26), grow: 2.4, col: [0.86, 0.68, 0.46], al: 0.28 });
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("luz");
    }
  },

  quebrada: {
    at: [1, 1],
    play: true,
    preset: setQuebrada,
    script: [
      [0.2, () => foxPack(5)],
      [3.6, () => ledgeWave(3, "shot")],
      [5.4, () => lizardWave(2)],
      [10.4, () => gateWave("derrumbe", 2, { half: 0.46, lim: 1.2, step: 0.8, gap: 520 })],
      [12.0, () => foxPack(4)],
      [15.4, () => { ballWave(1); ledgeWave(3); }],
      [20.6, () => foxPack(6)],
      [23.4, () => lizardWave(3)],
      [27.0, () => ledgeWave(4)],
      [30.6, () => gateWave("derrumbe", 3, { half: 0.44, lim: 1.2, step: 0.75, gap: 480 })],
      [34.4, () => ballWave(2, "life")],
      [37.6, () => foxPack(4)],
      [41.0, () => { ledgeWave(4); lizardWave(2); }]
    ],
    end: 47.5,
    update(dt, t) {
      camTo("quebrada", 1.8, dt);
      lookTo("quebrada", 1.4, dt);
      T3.flow = approach(T3.flow, 420 + t * 1.6, 1, dt);
      T3.radial = approach(T3.radial, 0.012, 2, dt);
      bankCamera(dt);
      // Cada tanto se desprende algo de arriba.
      if (chance(dt * 1.5)) addRock({ a: pick([-1, 1]) * rand(1.7, 2.6), z: rand(500, 1300), h: 14, size: rand(6, 17), vh: rand(30, 90), va: 0, grav: 60, life: 2.2, top: STONE_TOP, side: STONE_SIDE });
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("giroAgua");
    }
  },

  giroAgua: {
    at: [1, 2],
    locked: true,
    preset: setQuebrada,
    start() {
      dismissFoes();
      T3.lanes.length = 0;
      T3.ship.auto = { z: SHIP_Z, rate: 3 };
      T3.from = { pitch: T3.cam.pitch };
      player.invulnerable = Math.max(player.invulnerable, 3.2);
      sfx("mudRoar", 0.5);
      sfx("cameraSwing", 0.2);
      showBanner("¡LA CRECIDA!", "Viene el barro: esquivá las piedras", "#ffb27a", 2.8);
    },
    update(dt, t) {
      swingOver(t, 2, T3.from.pitch, CAMS.crecida.pitch);
      lookTo("crecida", 1.5, dt);
      if (chance(dt * 14)) addShake(0.12);
      if (t >= 2) {
        flipWorld();
        T3.ship.auto = null;
        T3.flood = { z: 1500, to: 620, h: 90, high: 150, t: 0, rate: 1.1 };
        setPhase("crecida");
      }
    }
  },

  crecida: {
    at: [1, 2],
    play: true,
    preset() {
      setQuebrada();
      T3.vS = 1;
      T3.uS = -1;
      Object.assign(T3.cam, CAMS.crecida);
      T3.flood = { z: 1500, to: 620, h: 90, high: 150, t: 0, rate: 1.1 };
    },
    script: [
      [0.3, () => fleeWave(4)],
      [3.4, () => boulderWave(5)],
      [6.6, () => laneWave("lengua", aimedLanes(2, 0.72, 1.15))],
      [8.8, () => fleeWave(3)],
      [10.6, () => laneWave("lengua", aimedLanes(3, 0.72, 1.15), { each: 0.5 })],
      [12.8, () => boulderWave(7)],
      [16.4, () => laneWave("lengua", aimedLanes(3, 0.66, 1.15), { each: 0.55 })],
      [17.4, () => boulderWave(3)]
    ],
    end: 21,
    update(dt, t) {
      camTo("crecida", 2.2, dt);
      lookTo("crecida", 1.5, dt);
      T3.flow = approach(T3.flow, 560, 1, dt);
      T3.radial = approach(T3.radial, 0.02, 2, dt);
      bankCamera(dt, 0.7);
      // Cada vez más cerca y más alta.
      T3.flood.to = lerp(600, 310, clamp((t - 4) / 13, 0, 1));
      T3.flood.high = lerp(150, 235, clamp((t - 4) / 14, 0, 1));
      T3.shape.P[2] = approach(T3.shape.P[2], -105, 1, dt); // el camino se endereza para que la ola se vea
      if (t > T3.end) setPhase("salida");
    }
  },

  salida: {
    at: [1, 2],
    locked: true,
    preset() { PHASES.crecida.preset(); },
    start() {
      dismissFoes();
      T3.lanes.length = 0;
      T3.ship.auto = { z: SHIP_Z, rate: 3 };
      T3.from = { pitch: T3.cam.pitch };
      T3.flood.to = 260;
      T3.flood.rate = 1.6;
      T3.flood.high = 230;
      player.invulnerable = Math.max(player.invulnerable, 9);
      sfx("mudRoar", 0.5);
      sfx("cameraSwing", 0.2);
      showBanner("¡AFUERA!", "", "#ffe2a8", 1.8);
    },
    update(dt, t) {
      T3.shape.P[2] = approach(T3.shape.P[2], -40, 1.5, dt);
      swingOver(t, 1.9, T3.from.pitch, CAMS.quebrada.pitch);
      T3.flow = approach(T3.flow, 760, 1.5, dt);
      if (chance(dt * 18)) addShake(0.14);
      if (t >= 1.9) {
        flipWorld();
        T3.flood = null;
        T3.look.fog = LOOK.quebrada.fog;
        setPhase("luz");
      }
    }
  },

  // ---------- Puna ----------
  costra: {
    at: [2, 0],
    raw: true,
    center: true,
    start() {
      T3.shape = { mode: 3, M: [1e-6, 0, 0, 0], P: [0, 1, 0, 0] };
      T3.vanDir = PLANET_SUN;
      newSkin(SALAR, T3.crack.a, T3.crack.z);
      sfx("saltCrack", 0.1);
    },
    update(dt, t) {
      const C = CAMS.planeta;
      const P = CAMS.plano;
      const c = T3.cam;
      const s = T3.ship;
      const u = ss((t - 0.9) / 3.5);
      const close = ss((t - 1.1) / 3.1);
      const L = LOOK.planeta;
      T3.crack.r = 1500 * ss(t / 1.9);
      T3.crack.w = Math.min(1, t * 5) * lerp(1.2, 0, ss((t - 1.8) / 1.6));
      if (T3.alt[1] > 0) T3.alt[1] = 30 + 420 * t + 300 * t * t;
      // La hoja se cierra en las dos direcciones hasta hacerse una bola.
      T3.shape.M[0] = lerp(1e-6, 1 / PLANET_R, close);
      T3.L = lerp(L_OUT, PLANET_L, close);
      T3.k = T3.L / L_OUT;
      c.pitch = lerp(P.pitch, C.pitch, u);
      c.dist = lerp(P.dist, C.dist, u) + Math.sin(clamp((t - 0.9) / 3.9, 0, 1) * Math.PI) * 900;
      c.fov = lerp(P.fov, C.fov, u);
      c.fz = lerp(P.fz, C.fz, u);
      c.fh = lerp(P.fh, C.fh, u);
      c.yaw = -TAU * ss((t - 0.8) / 4);
      T3.grade = ss((t - 0.6) / 2);
      T3.shade = ss((t - 0.8) / 2);
      T3.look.relief = L.relief * T3.shade;
      T3.look.bloom = L.bloom * ss(t / 1.2);
      T3.look.fogD = lerp(12000, L.fogD, ss((t - 1) / 3));
      T3.look.dim = lerp(1, L.dim, T3.grade);
      T3.mist = 1 - ss(t / 1);
      T3.flow = lerp(world.speed, 250, ss((t - 1.4) / 2.8));
      T3.aberration = 0.018 * Math.sin(u * Math.PI);
      s.h = FLY_H * u;
      s.auto = { z: lerp(s.z, SHIP_Z, u), rate: 2.5 };
      if (t > 0.8) T3.aC = approachAngle(T3.aC, s.a, 2.8, dt);
      if (t < 2.6 && chance(dt * 24)) addShake(0.11);
      if (t > 4 && !T3.banner) showBanner("EL PLANETA DE SAL", "Dale la vuelta: lo que se va, vuelve", "#e6f6ff");
      if (t > 4.8) {
        T3.crack.w = 0;
        settleSkin();
        s.auto = null;
        Object.assign(T3, { loop: TAU * PLANET_R, reach: 560 });
        player.controllable = player.alive && game.deathTimer <= 0;
        setPhase("planeta");
      }
    }
  },

  planeta: {
    at: [2, 0],
    play: true,
    preset: setPlaneta,
    script: [
      [0.2, () => herdWave(5)],
      [3.6, () => haloWave(7)],
      [10.4, () => suriWave(2)],
      [13.0, () => caravanWave(5, "shot")],
      [17.0, () => gateWave("sal", 2, { half: 0.85, step: 1.0, gap: 400, z: 640 })],
      [18.6, () => herdWave(5)],
      [23.0, () => { suriWave(1); caravanWave(3); }],
      [26.6, () => haloWave(8)],
      [32.6, () => herdWave(6)],
      [35.6, () => gateWave("sal", 3, { half: 0.8, step: 0.95, gap: 360, z: 640 })],
      [38.6, () => suriWave(2)],
      [42.4, () => caravanWave(5, "life")],
      [44.6, () => haloWave(6)]
    ],
    end: 51.5,
    update(dt, t) {
      camTo("planeta", 1.8, dt);
      lookTo("planeta", 1.4, dt);
      T3.flow = approach(T3.flow, 250 + t * 0.8, 1, dt);
      T3.radial = 0;
      T3.cam.roll = Math.sin(t * 0.33) * 0.16;
      if (T3.rocks.length < 14) addRock({ float: true, a: rand(-Math.PI, Math.PI), h: rand(160, 420), z: rand(-600, 600), size: rand(4, 15), wx: rand(-0.5, 0.5), wy: rand(-0.5, 0.5), life: rand(8, 14), top: [0.8, 0.8, 0.86], side: [0.45, 0.45, 0.55] });
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("luz");
    }
  },

  // El hielo se parte y el suelo sube por todos lados hasta cerrarse arriba.
  cuenco: {
    at: [2, 1],
    raw: true,
    center: true,
    start() {
      T3.shape = shapeBowl(1e-6);
      T3.vanDir = BOWL_VAN;
      newSkin(VEGA, T3.crack.a, T3.crack.z);
      sfx("saltCrack", 0.1);
      later(0.5, () => sfx("mudRush", 0.1));
    },
    update(dt, t) {
      const C = CAMS.laguna;
      const P = CAMS.plano;
      const c = T3.cam;
      const s = T3.ship;
      const u = ss((t - 0.8) / 3.4);
      const close = ss((t - 1.0) / 3.4);
      const L = LOOK.laguna;
      T3.crack.r = 1500 * ss(t / 1.9);
      T3.crack.w = Math.min(1, t * 5) * lerp(1.3, 0, ss((t - 1.8) / 1.6));
      if (T3.alt[1] > 0) T3.alt[1] = 30 + 420 * t + 300 * t * t;
      T3.shape.M[0] = -lerp(1e-6, 1 / BOWL_R, close);
      T3.L = lerp(L_OUT, BOWL_L, close);
      T3.k = T3.L / L_OUT;
      for (const k of ["pitch", "fov", "fz", "fh"]) c[k] = lerp(P[k], C[k], u);
      // La cámara baja en tirabuzón y se queda siempre adentro del cuenco.
      c.dist = lerp(P.dist, C.dist, ss((t - 0.5) / 2.6));
      c.yaw = TAU * ss((t - 0.8) / 3.7);
      c.roll = 0.3 * Math.sin(u * TAU);
      T3.grade = ss((t - 0.6) / 2);
      T3.shade = ss((t - 0.8) / 2);
      T3.look.relief = L.relief * T3.shade;
      T3.look.bloom = L.bloom * ss(t / 1.2);
      T3.look.fogD = lerp(12000, L.fogD, ss((t - 1) / 3));
      T3.look.dim = lerp(1, L.dim, T3.grade);
      T3.look.inside = L.inside * ss((t - 2) / 2);
      T3.mist = 1 - ss(t / 1);
      T3.flow = lerp(world.speed, 330, ss((t - 1.4) / 2.8));
      T3.aberration = 0.018 * Math.sin(u * Math.PI);
      T3.radial = 0.08 * Math.sin(clamp((t - 1.6) / 2.4, 0, 1) * Math.PI);
      s.h = FLY_H * u;
      s.auto = { z: lerp(s.z, SHIP_Z, u), rate: 2.5 };
      if (t > 0.8) T3.aC = approachAngle(T3.aC, s.a, 2.8, dt);
      if (t < 2.6 && chance(dt * 24)) addShake(0.11);
      // Gotas y pedazos de hielo que saltan.
      if (t < 2.4 && chance(dt * 60)) addPart({ k: "g", a: T3.crack.a + rand(-0.8, 0.8), h: rand(4, 40), z: T3.crack.z + rand(-200, 260), vh: rand(120, 420), life: rand(0.4, 0.9), size: rand(3, 9), col: pick([C3.cyan, C3.white]), al: 0.8 });
      if (t > 3.8 && !T3.banner) showBanner("EL OJO DE AGUA", "El suelo sube para todos lados", "#c8f4ff");
      if (t > 4.6) {
        T3.crack.w = 0;
        T3.radial = 0;
        c.yaw = 0;
        settleSkin();
        s.auto = null;
        T3.reach = 1000;
        player.controllable = player.alive && game.deathTimer <= 0;
        setPhase("laguna");
      }
    }
  },

  laguna: {
    at: [2, 1],
    play: true,
    preset: setLaguna,
    script: [
      [0.2, () => roundWave(7)],
      [7.4, () => laneWave("ola", aimedLanes(2, 0.42), { each: 0.35 })],
      [9.0, () => herdWave(6)],
      [12.6, () => gateWave("hielo", 2, { half: 0.3, step: 0.42, gap: 520, z: 1700 })],
      [15.6, () => suriWave(2)],
      [20.0, () => caravanWave(5, "shot")],
      [22.4, () => laneWave("ola", aimedLanes(3, 0.4), { each: 0.35 })],
      [24.6, () => roundWave(8)],
      [31.0, () => gateWave("hielo", 3, { half: 0.29, step: 0.42, gap: 460, z: 1700, spin: 0.05 })],
      [32.4, () => herdWave(6)],
      [36.0, () => laneWave("ola", aimedLanes(4, 0.36), { each: 0.3 })],
      [37.4, () => { suriWave(1); caravanWave(4, "life"); }]
    ],
    end: 45,
    update(dt, t) {
      camTo("laguna", 1.8, dt);
      lookTo("laguna", 1.4, dt);
      T3.flow = approach(T3.flow, 330 + t * 1.6, 1, dt);
      T3.radial = approach(T3.radial, 0.01, 2, dt);
      T3.cam.roll = Math.sin(t * 0.36) * 0.2;
      // Gotas que caen del techo.
      if (chance(dt * 16)) addPart({ k: "s", a: T3.ship.a + rand(-0.9, 0.9), h: rand(260, 520), z: rand(-100, 900), va: 0, vh: -rand(260, 420), vz: 0, life: rand(0.5, 1), size: rand(1, 2), col: [0.7, 0.92, 1], al: 0.6 });
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("luz");
    }
  },

  // El suelo se hunde alrededor del domo y se enrolla para adentro: es el volcán.
  hundimiento: {
    at: [2, 2],
    raw: true,
    center: true,
    start() {
      T3.shape = { mode: 4, M: [0, 0, 0, 0], P: [0, 1, 0, 0] };
      T3.fold = [...pumiceBand(), 0, 0];
      T3.lava = { z: 3400, to: 2300, t: 0, al: 0, rate: 0.9 };
      player.invulnerable = Math.max(player.invulnerable, 6);
      sfx("eruption", 0.5);
      setPulse(T3.crack.a, T3.crack.z, 700, 2, C3.orange);
    },
    update(dt, t) {
      const P = CAMS.plano;
      const C = CAMS.caldera;
      const c = T3.cam;
      const s = T3.ship;
      const u = ss((t - 0.8) / 3.7);
      const m = Math.sin(clamp((t - 0.6) / 4.2, 0, 1) * Math.PI);
      const L = LOOK.caldera;
      T3.crack.r = 1500 * ss(t / 1.9);
      T3.crack.w = Math.min(1, t * 5) * lerp(1.35, 0, ss((t - 2.6) / 2));
      T3.shape.M[0] = CALD.open * ss((t - 2.1) / 2.5);
      T3.roll = -ss((t - 1.4) / 3);
      T3.L = lerp(L_OUT, CALD.L, ss((t - 0.8) / 3.4));
      T3.k = T3.L / L_OUT;
      for (const k of ["pitch", "dist", "fov", "fz", "fh"]) c[k] = lerp(P[k], C[k], u);
      c.dist += m * 420;
      c.yaw = 0.6 * Math.sin(ss((t - 0.8) / 3.2) * Math.PI);
      c.roll = Math.sin(u * TAU) * 0.35;
      T3.grade = ss((t - 0.6) / 2);
      T3.shade = ss((t - 0.8) / 2);
      T3.look.hot = ss(t / 0.5);
      T3.look.relief = L.relief * T3.shade;
      T3.look.bloom = L.bloom * ss(t / 1.2);
      T3.look.fogD = lerp(9000, L.fogD, ss((t - 1) / 3));
      T3.look.dim = lerp(1, L.dim, T3.grade);
      T3.look.strata = ss((t - 1.4) / 1.8);
      T3.look.inside = ss((t - 2.6) / 1.6);
      T3.look.veins = L.veins * ss((t - 2.6) / 1.8);
      T3.mist = 1 - ss(t / 1);
      T3.flow = lerp(world.speed, 640, ss((t - 1.2) / 3.2));
      T3.lava.al = ss((t - 2.9) / 1.4);
      T3.radial = 0.13 * m;
      T3.aberration = 0.018 * m;
      s.h = FLY_H * u;
      s.auto = { z: lerp(s.z, SHIP_Z, u), rate: 2.5 };
      if (t > 0.8) T3.aC = approachAngle(T3.aC, s.a, 2.6, dt);
      if (t < 3.6 && chance(dt * 24)) addShake(0.13);
      if (t < 2.6 && chance(dt * 40)) addRock({ a: s.a + rand(-1.6, 1.6), z: rand(-150, 500), h: 6, size: rand(5, 17), vh: rand(60, 260), va: rand(-0.3, 0.3), grav: 300, life: 1.8, ...T3.world.rock });
      if (t > 3.8 && !T3.banner) showBanner("LA CALDERA", "Bajando al volcán Galán", "#ffb27a");
      if (t >= 4.7) {
        T3.crack.w = 0;
        s.auto = null;
        T3.radial = 0;
        Object.assign(T3, { roll: -1, L: CALD.L, k: CALD.L / L_OUT });
        T3.cam.yaw = 0;
        player.controllable = player.alive && game.deathTimer <= 0;
        addShake(0.5);
        setPhase("caldera");
      }
    }
  },

  caldera: {
    at: [2, 2],
    play: true,
    preset: setCaldera,
    script: [
      [0.2, () => caveWave(5)],
      [2.6, () => bombWave(6)],
      [6.6, () => laneWave("bloque", aimedLanes(3, 1.15), { each: 0.45 })],
      [7.6, () => caveWave(4)],
      [9.8, () => gateWave("basalto", 3, { half: 0.9, step: 0.85, gap: 520, z: 1750 })],
      [12.4, () => bombWave(6, 0.3)],
      [16.0, () => caveWave(5, "shot")],
      [18.4, () => bombWave(7, 0.4)],
      [21.6, () => laneWave("bloque", aimedLanes(4, 0.95), { each: 0.4 })],
      [23.6, () => gateWave("basalto", 3, { half: 0.9, step: 0.65, gap: 510, spin: 0.3, z: 1700 })],
      [26.0, () => caveWave(4)],
      [28.4, () => bombWave(8, 0.3)],
      [30.6, () => laneWave("bloque", aimedLanes(3, 1.0), { each: 0.35 })]
    ],
    end: 35,
    update(dt, t) {
      camTo("caldera", 2, dt);
      lookTo("caldera", 2, dt);
      T3.flow = approach(T3.flow, 640 + t * 6, 1, dt);
      T3.cam.roll = Math.sin(t * 0.4) * 0.28;
      T3.radial = approach(T3.radial, 0.02, 2, dt);
      T3.lava.to = lerp(2300, 1250, clamp(t / T3.end, 0, 1));
      T3.look.hot = 1;
      // Cascotes que caen junto con la nave.
      if (chance(dt * 4)) addRock({ a: rand(-Math.PI, Math.PI), h: rand(20, 150), z: -620, size: rand(4, 13), vz: 330 - groundVz(), life: 5, top: GATE.basalto.top, side: GATE.basalto.side });
      if (chance(dt * 9)) addPart({ k: "g", a: rand(-Math.PI, Math.PI), h: rand(20, 180), z: rand(200, 1200), vz: -rand(160, 420), life: rand(0.7, 1.4), size: rand(2, 5), col: C3.orange, al: 0.9 });
      if (t > T3.end || (t > T3.end - 2 && !T3.foes.length)) setPhase("estallido");
    }
  },

  estallido: {
    at: [2, 2],
    locked: true,
    preset: setCaldera,
    start() {
      dismissFoes();
      T3.lanes.length = 0;
      T3.ship.auto = { z: SHIP_Z, rate: 3 };
      T3.lava.to = 120;
      T3.lava.rate = 1.1;
      T3.from = { flow: T3.flow };
      player.invulnerable = Math.max(player.invulnerable, 4.2);
      sfx("eruption", 0.1);
      sfx("rumble", 0.1);
      sfx("roar", 0.5);
      skyFlash(1.4);
      showBanner("¡ERUPCIÓN!", "¡Salí por el cráter!", "#ff9a5a", 2.8);
    },
    update(dt, t) {
      const D = 2.6;
      if (chance(dt * 30)) addShake(0.16);
      if (t > 0.6) swingIn(t - 0.6, D - 0.6);
      if (t > 1.3) lookTo("erupcion", 5, dt);
      T3.cam.roll = approach(T3.cam.roll, 0, 3, dt);
      // Frena la caída y arranca para el otro lado.
      T3.flow = lerp(T3.from.flow, -950, ss((t - 0.3) / 2.2));
      T3.shape.M[0] = CALD.open * (1 - ss(t / (D - 0.2)));
      if (chance(dt * 40)) addPart({ k: "g", a: rand(-Math.PI, Math.PI), h: rand(10, 190), z: T3.lava.z - 30, vz: -rand(400, 900), life: rand(0.5, 1), size: rand(5, 13), col: pick([C3.orange, C3.gold]), al: 1 });
      if (t >= D) {
        flipWorld();
        T3.lava = null;
        T3.ship.auto = null;
        T3.cam.dist = CAMS.caldera.dist;
        setPhase("erupcion");
      }
    }
  },

  erupcion: {
    at: [2, 2],
    play: true,
    preset() {
      setCaldera();
      T3.lava = null;
      T3.shape.M[0] = 0;
      T3.vS = 1;
      T3.uS = -1;
      T3.flow = -950;
      Object.assign(T3.look, LOOK_EXTRA, LOOK.erupcion);
    },
    script: [
      [0.3, () => tossWave(4)],
      [3.0, () => laneWave("chorro", aimedLanes(3, 1.05), { each: 0.3 })],
      [5.0, () => gateWave("basalto", 3, { half: 0.82, step: 0.8, gap: 640, z: 2100 })],
      [8.4, () => tossWave(5)],
      [11.0, () => laneWave("chorro", aimedLanes(4, 0.95), { each: 0.3 })],
      [13.0, () => gateWave("basalto", 3, { half: 0.8, step: 0.85, gap: 620, z: 2100 })],
      [15.0, () => tossWave(4)]
    ],
    end: 18.5,
    update(dt, t) {
      camTo("caldera", 2.2, dt);
      lookTo("erupcion", 1.5, dt);
      T3.flow = approach(T3.flow, -(950 + t * 18), 1, dt);
      T3.cam.roll = Math.sin(t * 0.55) * 0.34;
      T3.radial = approach(T3.radial, 0.04, 2, dt);
      // La boca del cráter se va abriendo.
      T3.shape.M[0] = 0.0005 * ss((t - 4) / 12);
      if (chance(dt * 6)) addShake(0.08);
      if (chance(dt * 34)) addPart({ k: "g", a: rand(-Math.PI, Math.PI), h: rand(14, 190), z: -520, vz: rand(700, 1300), life: rand(0.8, 1.5), size: rand(3, 9), col: pick([C3.orange, C3.gold, C3.red]), al: 0.95 });
      if (t > T3.end) setPhase("luz");
    }
  }
});

// Le devuelve el control a la nave cuando la quebrada (o la cuesta) terminó de formarse.
function setPleatOn(Q) {
  T3.shape.M[2] = Q.tilt;
  T3.shape.M[3] = Q.rise;
  T3.shape.P[2] = Q.amp;
  Object.assign(T3, { L: Q.L, k: Q.L / L_OUT, limA: Q.lim, follow: 0.78, lean: 0.12, reach: 950 });
  T3.cam.yaw = 0;
  player.controllable = player.alive && game.deathTimer <= 0;
}
