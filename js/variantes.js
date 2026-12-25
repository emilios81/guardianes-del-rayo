"use strict";
// Variantes de color de los enemigos. El color avisa qué tiene de distinto, igual
// en todas las regiones:
//
//   azul     más rápido
//   rojo     al caer larga un anillo de brasas
//   violeta  dispara, aunque los de su especie no lo hagan
//   dorado   más grande, aguanta más del doble y suele dejar ayuda
//
// Qué especies cambian en cada pantalla, y con qué probabilidad, está en "mix"
// (js/stages.js). Las que andan en grupo (tropillas, bandadas, caravanas y
// enjambres) cambian todas juntas.

const TRAITS = {
  veloz: { color: "#2a8dff", amount: 0.72, tempo: 1.28, points: 1.3, ink: "#9fd0ff", hint: "Los azules son más rápidos" },
  estalla: { color: "#ff3a22", amount: 0.74, points: 1.3, burst: 5, ink: "#ff9a86", hint: "Los rojos estallan al caer" },
  tirador: { color: "#a94dff", amount: 0.72, points: 1.5, shoots: true, ink: "#d9b0ff", hint: "Los violetas disparan" },
  duro: { color: "#ffa51f", amount: 0.85, light: 0.32, points: 2, hp: 2.2, grow: 1.18, drop: 0.3, ink: "#ffdf8a", hint: "Los dorados aguantan el doble" }
};

SHOT_KINDS.hechizo = { size: 0, r: 5, dmg: 10, glow: "purple", glowR: 15 };

// Copia de un dibujo con otro color: conserva las luces y sombras y cambia el tono.
// "light" le suma brillo (el dorado sin brillo parece barro).
function colorSprite(spr, color, amount, light = 0) {
  if (!spr) return spr;
  const id = `color ${color} ${amount} ${light}`;
  if (spr.cache[id]) return spr.cache[id];
  const c = document.createElement("canvas");
  c.width = spr.img.naturalWidth || spr.img.width;
  c.height = spr.img.naturalHeight || spr.img.height;
  const x = c.getContext("2d");
  x.drawImage(spr.img, 0, 0);
  x.globalCompositeOperation = "color";
  x.globalAlpha = amount;
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  if (light) {
    x.globalCompositeOperation = "color-dodge";
    x.globalAlpha = light;
    x.fillRect(0, 0, c.width, c.height);
  }
  x.globalAlpha = 1;
  x.globalCompositeOperation = "destination-in";
  x.drawImage(spr.img, 0, 0);
  return (spr.cache[id] = { ...spr, img: c, cache: {} });
}
for (const [id, t] of Object.entries(TRAITS)) t.id = id;
const traitSprite = (spr, trait) => (trait ? colorSprite(spr, trait.color, trait.amount, trait.light) : spr);

function rollTrait(type) {
  const s = STAGES[game.stageIndex];
  const mix = s && s.mix && s.mix[type];
  if (!mix) return null;
  let r = Math.random();
  for (const [name, p] of Object.entries(mix)) {
    r -= p * diff.variants;
    if (r < 0) return TRAITS[name];
  }
  return null;
}

function traitFor(type, opts) {
  const group = opts.herd || opts.flock || opts.caravan || opts.swarm;
  if (!group) return rollTrait(type);
  if (group.trait === undefined) group.trait = rollTrait(type);
  return group.trait;
}

// En 3D cada dibujo es una textura con nombre: la variante va con el nombre del
// original más el suyo (zorro#duro).
function traitKey(key, trait) {
  if (!trait) return key;
  const id = `${key}#${trait.id}`;
  if (!sprites[id]) {
    const base = sprites[key];
    sprites[id] = colorSprite({ ...base, img: texData[key] || base.img, cache: {} }, trait.color, trait.amount, trait.light);
  }
  return id;
}

// Los violetas: aviso de medio segundo y un disparo apuntado (dos como mucho).
function updateTrait(e, dt) {
  if (!e.trait.shoots || e.untargetable || !canAttack()) return;
  if (!e.onScreen || e.y < 40 || e.y > player.y - 130) return;
  e.shotT = (e.shotT ?? rand(0.5, 1.1)) - dt;
  if (e.shotT < 0.45) e.tele = Math.max(e.tele, 1 - Math.max(0, e.shotT) / 0.45);
  if (e.shotT > 0 || e.shotsLeft === 0) return;
  e.shotsLeft = (e.shotsLeft ?? 2) - 1;
  e.shotT = e.shotsLeft ? 1.7 / diff.fireRate : 99;
  e.tele = 0;
  const sp = 165 * difficultyMul();
  fireEnemyShot("hechizo", e.x, e.y, aimAngle(e.x, e.y, 0, sp), sp);
  flashAt(e.x, e.y, 15, "purple", 0.15);
  sfx("enemyShot", 0.12);
}

// Los rojos: anillo de brasas lentas. Nunca encima de la nave ni con una Tormenta.
function traitBurst(e) {
  if (bombFx || !hazardOpen() || !e.onScreen) return;
  if (dist(e.x, e.y, player.x, player.y) < 130) return;
  const n = scaled(e.trait.burst, diff.density, 3);
  const off = rand(0, TAU);
  for (let i = 0; i < n; i++) fireEnemyShot("ember", e.x, e.y, off + (i / n) * TAU, 105 * difficultyMul());
  flashAt(e.x, e.y, 30, "orange", 0.2);
}
