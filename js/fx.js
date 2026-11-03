"use strict";
// Efectos visuales: partículas, chispas, humo, polvo, ondas expansivas,
// destellos, espíritus liberados, estelas y textos flotantes.
// Cada efecto vive unos instantes y se dibuja en una "capa":
//   under -> debajo de las naves (humo, polvo)
//   mid   -> junto a las naves (espíritus, estelas, esquirlas)
//   over  -> luz sumada encima de todo (chispas, brillos, ondas)
//   text  -> textos flotantes

const fx = [];
const FX_MAX = 1500;

function addFx(p, force = false) {
  if (!force && fx.length >= FX_MAX) return null;
  p.max = p.life;
  if (p.drag === undefined) p.drag = 1;
  if (p.grav === undefined) p.grav = 0;
  if (p.vx === undefined) p.vx = 0;
  if (p.vy === undefined) p.vy = 0;
  fx.push(p);
  return p;
}

function updateFx(dt) {
  let j = 0;
  for (let i = 0; i < fx.length; i++) {
    const p = fx[i];
    p.life -= dt;
    if (p.life <= 0) continue;
    const d = p.drag === 1 ? 1 : damp(p.drag, dt);
    p.vx *= d;
    p.vy = p.vy * d + p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
    if (p.kind === "spirit") p.x += Math.sin((p.max - p.life) * 5 + p.seed) * 14 * dt;
    fx[j++] = p;
  }
  fx.length = j;
}

function drawFx(layer) {
  const additiveLayer = layer === "over";
  ctx.save();
  if (additiveLayer) ctx.globalCompositeOperation = "lighter";
  for (const p of fx) {
    if (p.layer !== layer) continue;
    const t = 1 - p.life / p.max; // 0 al nacer, 1 al morir
    switch (p.kind) {
      case "glow": {
        const r = p.size * (p.grow ? lerp(1, p.grow, t) : 1 - t * 0.7);
        glow(p.tex, p.x, p.y, r, (p.alpha ?? 1) * (1 - t));
        break;
      }
      case "spark": {
        const len = p.len || 0.035;
        ctx.globalAlpha = (p.alpha ?? 1) * (1 - t);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * (1 - t * 0.6);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * len, p.y - p.vy * len);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case "puff": {
        const r = p.size * lerp(0.6, p.grow || 2, easeOutCubic(t));
        ctx.globalAlpha = (p.alpha ?? 0.5) * (1 - t) * (t < 0.1 ? t / 0.1 : 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case "ring": {
        const r = lerp(p.r0, p.r1, easeOutCubic(t));
        ctx.globalAlpha = (p.alpha ?? 1) * (1 - t);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width * (1 - t * 0.7);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case "shard": {
        ctx.globalAlpha = 1 - t * t;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
        ctx.globalAlpha = 1;
        break;
      }
      case "spirit": {
        const a = (t < 0.15 ? t / 0.15 : 1) * (1 - t) * 0.9;
        drawSpr(p.spr, p.x, p.y, p.size * lerp(0.7, 1.15, t), Math.sin(t * 6 + p.seed) * 0.12, 1, 1, a);
        break;
      }
      case "after": {
        const s = lerp(1, p.grow || 1, easeOutCubic(t));
        drawSpr(p.spr, p.x, p.y, p.size, p.rot || 0, (p.sx || 1) * s, (p.sy || 1) * s, (p.alpha ?? 0.5) * (1 - t), p.variant || null);
        break;
      }
      case "text": {
        const a = t < 0.1 ? t / 0.1 : 1 - Math.max(0, (t - 0.55) / 0.45);
        const pop = t < 0.12 ? lerp(1.5, 1, t / 0.12) : 1;
        drawText(p.text, p.x, p.y, (p.size || 16) * pop, p.color || "#eafcff", "center", { alpha: a, glow: p.glowColor });
        break;
      }
      default:
        break;
    }
  }
  ctx.restore();
}

// ---------- Recetas de efectos ----------

function burst(x, y, n, color = "cyan", speed = [40, 190], life = [0.18, 0.45], size = [3, 7]) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const s = rand(speed[0], speed[1]);
    addFx({ kind: "glow", layer: "over", tex: GLOW[color], x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(life[0], life[1]), size: rand(size[0], size[1]), drag: 0.9 });
  }
}

function sparkBurst(x, y, n, color = "#bff6ff", angle = null, spread = TAU, speed = [140, 420], size = 2) {
  for (let i = 0; i < n; i++) {
    const a = angle === null ? rand(0, TAU) : angle + rand(-spread / 2, spread / 2);
    const s = rand(speed[0], speed[1]);
    addFx({ kind: "spark", layer: "over", color, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.12, 0.3), size: rand(size * 0.7, size * 1.3), drag: 0.88 });
  }
}

function smokePuff(x, y, n = 1, dark = false, size = 7) {
  for (let i = 0; i < n; i++) {
    const g = dark ? randInt(28, 45) : randInt(70, 95);
    addFx({ kind: "puff", layer: "under", color: `rgb(${g},${g},${g + 4})`, x: x + rand(-4, 4), y: y + rand(-4, 4),
      vx: rand(-18, 18), vy: rand(10, 40), life: rand(0.5, 0.9), size: rand(size * 0.7, size * 1.2), grow: 2.4, alpha: dark ? 0.55 : 0.38, drag: 0.95 });
  }
}

function dustPuff(x, y, n = 4, rgb = [150, 112, 72], spread = 30) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const s = rand(10, spread);
    const k = rand(0.85, 1.1);
    addFx({ kind: "puff", layer: "under", color: `rgb(${(rgb[0] * k) | 0},${(rgb[1] * k) | 0},${(rgb[2] * k) | 0})`,
      x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 + 12,
      life: rand(0.35, 0.65), size: rand(4, 7), grow: 2.2, alpha: 0.42, drag: 0.9 });
  }
}

function shockwave(x, y, r0, r1, life = 0.4, color = "#bff6ff", width = 4, alpha = 1) {
  addFx({ kind: "ring", layer: "over", x, y, r0, r1, life, color, width, alpha }, true);
}

function flashAt(x, y, radius, color = "white", life = 0.18, alpha = 1) {
  addFx({ kind: "glow", layer: "over", tex: GLOW[color], x, y, life, size: radius, grow: 1.25, alpha }, true);
}

function shards(x, y, n, colors = ["#c98a4a", "#7a5634", "#58e0f0"], speed = [60, 200]) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const s = rand(speed[0], speed[1]);
    addFx({ kind: "shard", layer: "mid", color: pick(colors), x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.35, 0.7), size: rand(2.5, 5), rot: rand(0, TAU), spin: rand(-12, 12), drag: 0.92, grav: 120 });
  }
}

function spiritRise(x, y, size = 36) {
  if (!sprites.spirit) return;
  addFx({ kind: "spirit", layer: "mid", spr: sprites.spirit, x, y, vx: 0, vy: -46, life: 1.1, size, seed: rand(0, TAU), drag: 0.985 }, true);
}

function afterimage(spr, x, y, size, rot, sx = 1, sy = 1, alpha = 0.45, life = 0.22, variant = "white", grow = 1) {
  addFx({ kind: "after", layer: "mid", spr, x, y, size, rot, sx, sy, alpha, life, variant, grow });
}

function floatText(text, x, y, color = "#eafcff", size = 16, life = 0.9, glowColor = null) {
  addFx({ kind: "text", layer: "text", text, x, y, vx: 0, vy: -34, life, color, size, glowColor, drag: 0.97 }, true);
}

// Explosión completa (destello + onda + chispas + humo).
function explosion(x, y, scale = 1, color = "orange") {
  flashAt(x, y, 34 * scale, "white", 0.16);
  flashAt(x, y, 56 * scale, color, 0.3, 0.8);
  shockwave(x, y, 6 * scale, 46 * scale, 0.38, "rgba(255, 236, 200, 0.9)", 3 * scale);
  burst(x, y, Math.round(14 * scale), color, [60, 260 * scale], [0.2, 0.55], [3, 8]);
  sparkBurst(x, y, Math.round(10 * scale), "#fff2c8", null, TAU, [160, 460]);
  smokePuff(x, y, Math.round(5 * scale), true, 8 * scale);
}

// Purificación de un enemigo: su silueta se vuelve luz y se disuelve.
function purifyEffect(spr, x, y, size, rot, sx = 1, sy = 1, heavy = false, spirit = true) {
  afterimage(spr, x, y, size, rot, sx, sy, 0.95, heavy ? 0.42 : 0.3, "white", heavy ? 1.55 : 1.35);
  flashAt(x, y, size * 0.55, "white", 0.14);
  flashAt(x, y, size * 0.9, "cyan", 0.32, 0.7);
  shockwave(x, y, size * 0.2, size * (heavy ? 1.1 : 0.8), heavy ? 0.45 : 0.32, "rgba(190, 248, 255, 0.95)", heavy ? 4 : 3);
  burst(x, y, heavy ? 26 : 14, "cyan", [50, heavy ? 280 : 200], [0.2, 0.5], [3, 7]);
  burst(x, y, heavy ? 10 : 5, "white", [30, 150], [0.15, 0.35], [3, 6]);
  sparkBurst(x, y, heavy ? 12 : 6, "#e8fdff", null, TAU, [150, 420]);
  if (spirit) spiritRise(x, y - 4, heavy ? 44 : 30);
}
