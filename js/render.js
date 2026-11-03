"use strict";
// Dibujo: pantalla en alta resolución, temblor de cámara y funciones para
// dibujar sprites con rotación, estiramiento, destellos y sombras.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
let viewScale = 1;

// El juego piensa en 480 x 720, pero el lienzo se crea al tamaño real de la
// pantalla (y de la densidad de píxeles del monitor) para que todo se vea nítido.
let lastFit = "";
function fitCanvas() {
  // Si la ventana todavía no tiene tamaño (pestaña oculta), se usa uno razonable.
  const vw = window.innerWidth || 720;
  const vh = window.innerHeight || 1080;
  const key = `${vw}x${vh}@${window.devicePixelRatio || 1}`;
  if (key === lastFit) return;
  lastFit = key;
  const cssH = Math.max(240, Math.min(vh, vw * (H / W)));
  const cssW = cssH * (W / H);
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const backH = Math.min(2160, Math.round(cssH * dpr));
  const backW = Math.round(backH * (W / H));
  if (canvas.width !== backW || canvas.height !== backH) {
    canvas.width = backW;
    canvas.height = backH;
  }
  viewScale = backH / H;
}
addEventListener("resize", fitCanvas);
fitCanvas();

// Temblor de cámara con "trauma": los golpes suman trauma y el temblor es
// proporcional a su cuadrado, así los golpes chicos casi no mueven la pantalla.
const camera = { trauma: 0, t: 0, x: 0, y: 0, rot: 0 };
function addShake(amount) {
  camera.trauma = Math.min(1, camera.trauma + amount);
}
function updateCamera(dt) {
  camera.t += dt;
  camera.trauma = Math.max(0, camera.trauma - dt * 1.5);
  const s = camera.trauma * camera.trauma;
  camera.x = (noise1(camera.t * 28) - 0.5) * 2 * 16 * s;
  camera.y = (noise1(camera.t * 28 + 71.3) - 0.5) * 2 * 16 * s;
  camera.rot = (noise1(camera.t * 22 + 13.7) - 0.5) * 2 * 0.02 * s;
}

function beginWorld() {
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  ctx.translate(W / 2 + camera.x, H / 2 + camera.y);
  ctx.rotate(camera.rot);
  ctx.translate(-W / 2, -H / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
}
function beginScreen() {
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
}

// Dibuja un sprite centrado en (x, y).
// size: tamaño del lado mayor de la imagen ORIGINAL completa (igual que antes).
// rot: rotación; sx/sy: estiramiento; variant: "white" (destello) o "shadow".
function drawSpr(spr, x, y, size, rot = 0, sx = 1, sy = 1, alpha = 1, variant = null) {
  if (!spr || alpha <= 0.002) return;
  const k = size / Math.max(spr.ow, spr.oh);
  let src = spr.img;
  let dx = (spr.cx - spr.ow / 2) * k;
  let dy = (spr.cy - spr.oh / 2) * k;
  let dw = spr.cw * k;
  let dh = spr.ch * k;
  if (variant) {
    src = spriteVariant(spr, variant);
    if (src.pad) {
      const iw = spr.img.naturalWidth || spr.img.width;
      const ih = spr.img.naturalHeight || spr.img.height;
      const px = src.pad * (dw / iw);
      const py = src.pad * (dh / ih);
      dx -= px;
      dy -= py;
      dw += px * 2;
      dh += py * 2;
    }
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.drawImage(src, dx, dy, dw, dh);
  ctx.restore();
}

// Tamaño en pantalla (ancho y alto visibles) de un sprite dibujado con "size".
function spriteBox(spr, size) {
  if (!spr) return { w: size * 0.6, h: size * 0.6 };
  const k = size / Math.max(spr.ow, spr.oh);
  return { w: spr.cw * k, h: spr.ch * k };
}

// Brillo aditivo: sumar luz sobre lo que ya está dibujado.
function glow(tex, x, y, radius, alpha = 1) {
  if (!tex || alpha <= 0.003 || radius <= 0) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  ctx.drawImage(tex, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = prevAlpha;
}
function additive(fn) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  fn();
  ctx.restore();
}

const FONT_UI = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
const FONT_TITLE = "Georgia, 'Times New Roman', serif";

// Texto con contorno oscuro para que se lea sobre cualquier fondo.
function drawText(str, x, y, size, color = "#eafcff", align = "left", opts = {}) {
  const weight = opts.weight || 700;
  const font = opts.font || FONT_UI;
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = opts.baseline || "alphabetic";
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  if (opts.spacing && "letterSpacing" in ctx) ctx.letterSpacing = `${opts.spacing}px`;
  if (opts.outline !== false) {
    ctx.lineJoin = "round";
    ctx.lineWidth = opts.outlineWidth || Math.max(2, size * 0.18);
    ctx.strokeStyle = opts.outlineColor || "rgba(2, 8, 8, 0.85)";
    ctx.strokeText(str, x, y);
  }
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = opts.glowBlur || 12;
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Panel semitransparente con borde (menús y estadísticas).
function drawPanel(x, y, w, h, accent = "rgba(125, 232, 255, 0.45)") {
  ctx.save();
  roundRectPath(x, y, w, h, 10);
  ctx.fillStyle = "rgba(4, 12, 12, 0.78)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();
  roundRectPath(x + 5, y + 5, w - 10, h - 10, 7);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255, 214, 140, 0.16)";
  ctx.stroke();
  ctx.restore();
}

// Viñeta: oscurece apenas los bordes para concentrar la vista en el centro.
let vignetteCanvas = null;
function drawVignette(alpha = 1) {
  if (!vignetteCanvas) {
    vignetteCanvas = document.createElement("canvas");
    vignetteCanvas.width = 240;
    vignetteCanvas.height = 360;
    const v = vignetteCanvas.getContext("2d");
    const g = v.createRadialGradient(120, 190, 90, 120, 180, 260);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.7, "rgba(0,0,0,0.18)");
    g.addColorStop(1, "rgba(0,0,0,0.55)");
    v.fillStyle = g;
    v.fillRect(0, 0, 240, 360);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(vignetteCanvas, 0, 0, W, H);
  ctx.restore();
}
