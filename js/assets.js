"use strict";
// Carga de imágenes.
// ASSET_FILES es la lista única de imágenes del juego (clave -> archivo original).
// tools/optimizar_assets.py lee esta lista y genera versiones livianas en
// assets-opt/. Si una versión liviana falta, el juego usa la original.

const ASSET_FILES = {
  // Nave del jugador y sus disparos
  player: "assets/Nave ceremonial andina del jugador.png",
  shot: "assets/Rayo simple ceremonial.png",
  shotDouble: "assets/Rayo doble ceremonial.png",
  shotTriple: "assets/Rayo triple ceremonial.png",
  superBeam1: "assets/super rayo1.png",
  superBeam2: "assets/super rayo2.png",
  superBeam3: "assets/super rayo3.png",
  superBeam4: "assets/super rayo4.png",

  // Objetos, interfaz y efectos
  powerShot: "assets/Chispa celeste de poder.png",
  powerLife: "assets/Icono de energía vital.png",
  bombIcon: "assets/Icono Tormenta de Altura.png",
  bomb: "assets/Tormenta de Altura.png",
  healthBar: "assets/Barra de vida ceremonial.png",
  spirit: "assets/Espíritu menor de niebla.png",
  mist: "assets/nieble yungas.png",
  lightning: "assets/Descarga vertical de corrupción.png",

  // Episodio 1: Yungas
  bgYungas: "assets/fondo yunga total.png",
  bat: "assets/nave_murcielago.png",
  insect: "assets/dron_insecto.png",
  beetle: "assets/Insecto ritual corrompido.png",
  macaw: "assets/nave_guacamayo.png",
  eagle: "assets/nave_aguila.png",
  bossYungas: "assets/jefe_nave_yungas.png",
  macawShot: "assets/proyectil_guacamayo.png",
  eagleShot: "assets/proyectil_aguila.png",
  orbShot: "assets/proyectil_jefe_orbe.png",
  redShot: "assets/proyectil_jefe_rojo.png",

  // Episodio 2: Valles y Quebradas
  bgValles: "assets/valles y quebradas/fondo-valles y quebradas.png",
  zorro: "assets/valles y quebradas/Zorro de Quebrada.png",
  lagarto: "assets/valles y quebradas/Lagarto de Valle.png",
  vizcacha: "assets/valles y quebradas/Vizcacha de las Rocas.png",
  quirquincho: "assets/valles y quebradas/Quirquincho Blindado.png",
  serpiente: "assets/valles y quebradas/Serpiente de Quebrada.png",
  bossPuma: "assets/valles y quebradas/Puma Guardián.png",
  pumaClaw: "assets/valles y quebradas/Garra De Energía.png",
  pumaCore: "assets/valles y quebradas/Núcleo Ceremonial.png",
  quirquinchoShot1: "assets/valles y quebradas/Disparo Del Quirquincho Blindado-1.png",
  quirquinchoShot2: "assets/valles y quebradas/Disparo Del Quirquincho Blindado-2.png",
  quirquinchoShot3: "assets/valles y quebradas/Disparo Del Quirquincho Blindado-3.png",
  quirquinchoShot4: "assets/valles y quebradas/Disparo Del Quirquincho Blindado-4.png",
  vizcachaShot1: "assets/valles y quebradas/Disparo De La Vizcacha De Las Rocas-1.png",
  vizcachaShot2: "assets/valles y quebradas/Disparo De La Vizcacha De Las Rocas-2.png",
  vizcachaShot3: "assets/valles y quebradas/Disparo De La Vizcacha De Las Rocas-3.png",
  vizcachaShot4: "assets/valles y quebradas/Disparo De La Vizcacha De Las Rocas-4.png",
  pumaRain1: "assets/valles y quebradas/Lluvia De Piedras Sagradas-1.png",
  pumaRain2: "assets/valles y quebradas/Lluvia De Piedras Sagradas-2.png",
  pumaRain3: "assets/valles y quebradas/Lluvia De Piedras Sagradas-3.png",
  pumaRain4: "assets/valles y quebradas/Lluvia De Piedras Sagradas-4.png",
  pumaRain5: "assets/valles y quebradas/Lluvia De Piedras Sagradas-5.png",
  pumaRain6: "assets/valles y quebradas/Lluvia De Piedras Sagradas-6.png",
  pumaRain7: "assets/valles y quebradas/Lluvia De Piedras Sagradas-7.png",
  pumaRain8: "assets/valles y quebradas/Lluvia De Piedras Sagradas-8.png",
  pumaRain9: "assets/valles y quebradas/Lluvia De Piedras Sagradas-9.png",
  pumaRain10: "assets/valles y quebradas/Lluvia De Piedras Sagradas-10.png",
  pumaRain11: "assets/valles y quebradas/Lluvia De Piedras Sagradas-11.png",
  pumaRain12: "assets/valles y quebradas/Lluvia De Piedras Sagradas-12.png",
  pumaRain13: "assets/valles y quebradas/Lluvia De Piedras Sagradas-13.png",
  pumaRain14: "assets/valles y quebradas/Lluvia De Piedras Sagradas-14.png",
  pumaRain15: "assets/valles y quebradas/Lluvia De Piedras Sagradas-15.png",

  // Episodio 3: Puna (imágenes hechas con ChatGPT; proyectiles dibujados por código)
  bgPuna: "assets/puna/Fondo Puna.png",
  vicuna: "assets/puna/Vicuña.png",
  suri: "assets/puna/Suri.png",
  parina: "assets/puna/Parina.png",
  tuco: "assets/puna/Tuco-tuco.png",
  tucoCueva: "assets/puna/Cueva de tuco-tuco.png",
  llama: "assets/puna/Llama.png",
  bossCondor: "assets/puna/Condor.png",
  bossGalan: "assets/puna/Guardian del Galan.png",
  suriEgg: "assets/puna/Huevo de suri.png",
  saltShot: "assets/puna/Cristal de sal.png",
  spitShot: "assets/puna/Escupida de llama.png",
  lavaBomb: "assets/puna/Bomba de lava.png",
  featherShot: "assets/puna/Pluma de condor.png",
  lavaFlow: "assets/puna/Colada de lava.png"
};

const sprites = {};
const loading = { total: 0, done: 0, failed: [], ready: false, optimized: false };

// Un "sprite" guarda la imagen y dónde estaba recortada dentro de la original,
// así se dibuja exactamente en el mismo lugar y tamaño que la imagen completa.
function makeSprite(img, meta) {
  const spr = {
    img,
    ow: img.naturalWidth,
    oh: img.naturalHeight,
    cx: 0,
    cy: 0,
    cw: img.naturalWidth,
    ch: img.naturalHeight,
    meta: meta || null,
    cache: {}
  };
  if (meta) {
    spr.ow = meta.ow;
    spr.oh = meta.oh;
    [spr.cx, spr.cy, spr.cw, spr.ch] = meta.crop;
  }
  return spr;
}

function loadAssets(onReady) {
  const meta = (window.SPRITE_META && window.SPRITE_META.sprites) || {};
  loading.optimized = Object.keys(meta).length > 0;
  const keys = new Set(Object.keys(ASSET_FILES));
  for (const key of Object.keys(meta)) keys.add(key);
  loading.total = keys.size;

  const finish = () => {
    loading.done++;
    if (loading.done === loading.total) {
      loading.ready = true;
      onReady();
    }
  };

  for (const key of keys) {
    const m = meta[key];
    const original = ASSET_FILES[key];
    let usingOptimized = !!m;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      sprites[key] = makeSprite(img, usingOptimized ? m : null);
      // Pedir la decodificación por adelantado (sin esperarla: en pestañas en
      // segundo plano el navegador la demora y el juego quedaría "cargando").
      if (img.decode) img.decode().catch(() => {});
      finish();
    };
    img.onerror = () => {
      if (usingOptimized && original) {
        usingOptimized = false;
        img.src = encodeURI(original);
        return;
      }
      loading.failed.push(key);
      console.warn("No se pudo cargar la imagen", key);
      finish();
    };
    img.src = encodeURI(usingOptimized ? `assets-opt/${m.file}` : original);
  }
}

// Variantes precalculadas de cada sprite: silueta blanca (destello al recibir
// daño), silueta negra y sombra difuminada (para dar altura sobre el suelo).
function spriteVariant(spr, kind) {
  if (spr.cache[kind]) return spr.cache[kind];
  const iw = spr.img.naturalWidth || spr.img.width;
  const ih = spr.img.naturalHeight || spr.img.height;
  const canvasEl = document.createElement("canvas");
  if (kind === "white" || kind === "black") {
    canvasEl.width = iw;
    canvasEl.height = ih;
    const c = canvasEl.getContext("2d");
    c.drawImage(spr.img, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = kind === "white" ? "#ffffff" : "#000000";
    c.fillRect(0, 0, iw, ih);
    canvasEl.pad = 0;
  } else if (kind === "shadow") {
    const pad = Math.ceil(Math.max(iw, ih) * 0.07) + 2;
    canvasEl.width = iw + pad * 2;
    canvasEl.height = ih + pad * 2;
    const c = canvasEl.getContext("2d");
    if ("filter" in c) c.filter = `blur(${Math.max(1, Math.round(pad * 0.45))}px)`;
    c.drawImage(spriteVariant(spr, "black"), pad, pad);
    canvasEl.pad = pad;
  }
  spr.cache[kind] = canvasEl;
  return canvasEl;
}

function prewarmSprites(keys) {
  for (const key of keys) {
    const spr = sprites[key];
    if (!spr) continue;
    spriteVariant(spr, "white");
    spriteVariant(spr, "shadow");
  }
}

// Texturas de brillo (círculos difusos) para llamas, disparos y explosiones.
// Son mucho más baratas que el "shadowBlur" del canvas.
const GLOW = {};
function makeGlow(r, g, b) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grad.addColorStop(0.22, `rgba(${r},${g},${b},0.62)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.16)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, size, size);
  return c;
}
function initGlows() {
  const colors = {
    cyan: [120, 236, 255],
    blue: [80, 150, 255],
    white: [255, 255, 255],
    orange: [255, 160, 70],
    red: [255, 70, 60],
    purple: [185, 105, 255],
    magenta: [255, 80, 200],
    gold: [255, 214, 120],
    green: [140, 255, 170],
    smoke: [60, 62, 64]
  };
  for (const [name, [r, g, b]] of Object.entries(colors)) GLOW[name] = makeGlow(r, g, b);
}

// Fondo del nivel preprocesado: un poco más oscuro y menos saturado para que
// las naves y los disparos se lean mejor encima.
const backgroundCache = {};
function processedBackground(key, filter = "saturate(0.72) brightness(0.68) contrast(1.06)") {
  const id = `${key}|${filter}`;
  if (backgroundCache[id]) return backgroundCache[id];
  const spr = sprites[key];
  if (!spr) return null;
  const img = spr.img;
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext("2d");
  if ("filter" in x) {
    x.filter = filter;
    x.drawImage(img, 0, 0);
    x.filter = "none";
  } else {
    x.drawImage(img, 0, 0);
    x.fillStyle = "rgba(6, 12, 10, 0.34)";
    x.fillRect(0, 0, c.width, c.height);
  }
  backgroundCache[id] = c;
  return c;
}

// Copia de un sprite con un tinte de color encima (conserva su recorte).
const tintedSpriteCache = {};
function tintedSpriteObj(key, color, amount) {
  const id = `${key}|${color}|${amount}`;
  if (tintedSpriteCache[id]) return tintedSpriteCache[id];
  const spr = sprites[key];
  if (!spr) return null;
  const c = document.createElement("canvas");
  c.width = spr.img.naturalWidth || spr.img.width;
  c.height = spr.img.naturalHeight || spr.img.height;
  const x = c.getContext("2d");
  x.drawImage(spr.img, 0, 0);
  x.globalCompositeOperation = "source-atop";
  x.globalAlpha = amount;
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  const obj = { ...spr, img: c, cache: {} };
  tintedSpriteCache[id] = obj;
  return obj;
}

// Niebla teñida (en los Valles se usa como polvo cálido).
const tintCache = {};
function tintedSprite(key, color, amount) {
  const id = `${key}|${color}|${amount}`;
  if (tintCache[id]) return tintCache[id];
  const spr = sprites[key];
  if (!spr) return null;
  const c = document.createElement("canvas");
  c.width = spr.img.naturalWidth;
  c.height = spr.img.naturalHeight;
  const x = c.getContext("2d");
  x.drawImage(spr.img, 0, 0);
  x.globalCompositeOperation = "source-atop";
  x.globalAlpha = amount;
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  tintCache[id] = c;
  return c;
}
