"use strict";
// Interfaz: indicadores durante el juego y pantallas (carga, título,
// presentación de la pantalla, pausa, nivel superado, derrota y final).

// Hueco interior de "Barra de vida ceremonial.png" (medido sobre la original de 2508 x 627).
const BAR_IMG = { w: 2508, h: 627, hole: { x0: 240, x1: 2272, y0: 259, y1: 381 } };

function hudAlphaNear(x0, x1, y0) {
  if (!player.visible) return 1;
  const near = player.y > y0 - 60 && player.x > x0 - 30 && player.x < x1 + 30;
  return near ? 0.35 : 1;
}

function drawCeremonialBar(x, y, width, ratio, colors, alpha = 1, glowColor = null) {
  const k = width / BAR_IMG.w;
  const hx = x + BAR_IMG.hole.x0 * k;
  const hy = y + BAR_IMG.hole.y0 * k;
  const hw = (BAR_IMG.hole.x1 - BAR_IMG.hole.x0) * k;
  const hh = (BAR_IMG.hole.y1 - BAR_IMG.hole.y0) * k;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(3, 10, 10, 0.78)";
  ctx.fillRect(hx - 1, hy - 1, hw + 2, hh + 2);
  const g = ctx.createLinearGradient(hx, 0, hx + hw, 0);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  ctx.fillStyle = g;
  ctx.fillRect(hx, hy, hw * clamp(ratio, 0, 1), hh);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(hx, hy, hw * clamp(ratio, 0, 1), hh * 0.35);
  if (glowColor) {
    ctx.globalCompositeOperation = "lighter";
    glow(GLOW[glowColor], hx + hw * clamp(ratio, 0, 1), hy + hh / 2, 16, 0.6 * alpha);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  if (sprites.healthBar) drawSpr(sprites.healthBar, x + (BAR_IMG.w / 2) * k, y + (BAR_IMG.h / 2) * k, width, 0, 1, 1, alpha);
  return { hx, hy, hw, hh };
}

function drawHUD() {
  // Franja superior.
  const grad = ctx.createLinearGradient(0, 0, 0, 58);
  grad.addColorStop(0, "rgba(3, 8, 8, 0.72)");
  grad.addColorStop(1, "rgba(3, 8, 8, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 58);

  drawText("PUNTOS", 14, 16, 10, "rgba(220, 245, 255, 0.7)", "left", { spacing: 1.5, outline: false });
  drawText(formatScore(game.displayScore), 14, 36, 20, "#f2fcff", "left");
  drawText("RÉCORD", W / 2, 16, 10, "rgba(220, 245, 255, 0.6)", "center", { spacing: 1.5, outline: false });
  drawText(formatScore(Math.max(game.record, game.score)), W / 2, 33, 14, "#ffe2a8", "center");
  if (!boss) drawText(diff.name.toUpperCase(), W / 2, 46, 9, diff.color, "center", { spacing: 1.5, outline: false, alpha: 0.85 });

  // Nivel del rayo: tres marcas + tiempo restante.
  for (let i = 0; i < 3; i++) {
    const on = i < player.powerLevel;
    ctx.save();
    ctx.fillStyle = on ? "#7df0ff" : "rgba(125, 240, 255, 0.18)";
    ctx.translate(18 + i * 13, 47);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
  if (player.powerLevel > 1) {
    ctx.fillStyle = "rgba(125, 240, 255, 0.25)";
    ctx.fillRect(56, 45, 60, 4);
    ctx.fillStyle = "#7df0ff";
    ctx.fillRect(56, 45, 60 * clamp(player.powerTimer / diff.powerTime, 0, 1), 4);
  }
  if (game.chain >= 3 && game.chainTimer > 0) {
    drawText(`CADENA x${game.chain}`, 14, 68, 12, "#ffe2a8", "left", { alpha: Math.min(1, game.chainTimer * 2) });
  }

  // Tormentas disponibles.
  drawText("TORMENTA", W - 14, 16, 10, "rgba(220, 245, 255, 0.6)", "right", { spacing: 1.5, outline: false });
  for (let i = 0; i < player.maxBombs; i++) {
    const on = i < player.bombs;
    drawSpr(sprites.bombIcon, W - 24 - i * 26, 34, 26, 0, 1, 1, on ? 1 : 0.18);
  }

  // Energía (abajo a la izquierda) y súper rayo (abajo a la derecha).
  const lifeRatio = player.health / player.maxHealth;
  const low = lifeRatio < 0.35;
  const aLife = hudAlphaNear(0, 230, H - 40);
  drawSpr(sprites.powerLife, 20, H - 26, 22, 0, 1, 1, aLife);
  const lifeColors = low ? ["#ff7a4a", "#ffc36b"] : ["#39d98a", "#8ff5ff"];
  const blink = low ? 0.75 + 0.25 * Math.sin(performance.now() * 0.012) : 1;
  drawCeremonialBar(30, H - 42, 200, lifeRatio, lifeColors, aLife * blink);
  // Vidas: una navecita por cada una (las perdidas quedan apagadas).
  for (let i = 0; i < diff.lives; i++) {
    drawSpr(sprites.player, 22 + i * 21, H - 58, 20, 0, 1, 1, aLife * (i < game.lives ? 0.95 : 0.18));
  }

  const aSuper = hudAlphaNear(W - 230, W, H - 40);
  const chargeRatio = player.superActive > 0 ? player.superActive / 3.6 : player.charge / player.maxCharge;
  const ready = player.superReady;
  drawCeremonialBar(W - 230, H - 42, 200, ready ? 1 : chargeRatio, ready ? ["#bff8ff", "#ffffff"] : ["#2a8cff", "#7df0ff"], aSuper, ready ? "white" : null);
  drawText(ready ? "SÚPER LISTO · X" : "SÚPER", W - 130, H - 44, 10, ready ? "#ffffff" : "rgba(220, 245, 255, 0.75)", "center", { alpha: aSuper, spacing: 1.2, glow: ready ? "#7be8ff" : null });

  // Barra del jefe.
  if (boss && boss.state !== "intro") {
    const appear = Math.min(1, (boss.state === "roar" ? boss.st : 2) / 0.8);
    const bw = (W - 80) * appear;
    const bx = W / 2 - bw / 2;
    const by = 62;
    drawText(boss.name.toUpperCase(), W / 2, by - 5, 11, "#ffe2a8", "center", { spacing: 1.5 });
    ctx.fillStyle = "rgba(3, 10, 10, 0.8)";
    ctx.fillRect(bx - 2, by - 2, bw + 4, 12);
    const r = boss.hp / boss.maxHp;
    const bossColor = boss.stage === 3 ? "#ff6a4d" : boss.stage === 2 ? "#ffcf6b" : "#7be8ff";
    ctx.fillStyle = bossColor;
    ctx.fillRect(bx, by, bw * r, 8);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(bx, by, bw * r, 3);
    ctx.fillStyle = "rgba(3, 10, 10, 0.9)";
    ctx.fillRect(bx + bw * 0.33 - 1, by, 2, 8);
    ctx.fillRect(bx + bw * 0.66 - 1, by, 2, 8);
    ctx.strokeStyle = "rgba(255, 226, 168, 0.6)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 2, by - 2, bw + 4, 12);
  }

  if (game.bossWarning > 0) drawBossWarning();
}

function drawBossWarning() {
  const t = game.bossWarning;
  const a = Math.min(1, t / 0.4, (3 - t) / 0.3);
  const blink = Math.sin(t * 14) > -0.2 ? 1 : 0.4;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(60, 0, 0, 0.35)";
  ctx.fillRect(0, H / 2 - 70, W, 140);
  ctx.fillStyle = "rgba(255, 70, 50, 0.85)";
  const off = (performance.now() * 0.06) % 24;
  for (let x = -24; x < W + 24; x += 24) {
    ctx.fillRect(x + off, H / 2 - 70, 12, 6);
    ctx.fillRect(x - off, H / 2 + 64, 12, 6);
  }
  ctx.restore();
  drawText("¡ALERTA!", W / 2, H / 2 - 8, 40, "#ff5a47", "center", { alpha: a * blink, font: FONT_TITLE, glow: "#ff2a1a", glowBlur: 18 });
  drawText(world.stage && STAGE_BOSS_NAME(), W / 2, H / 2 + 30, 16, "#ffe2a8", "center", { alpha: a, spacing: 2 });
}

function STAGE_BOSS_NAME() {
  const s = world.stage;
  return s ? BOSS_DEFS[s.boss].name.toUpperCase() : "";
}

// ---------- Pantallas ----------
function drawLoadingScreen() {
  ctx.fillStyle = "#0b1110";
  ctx.fillRect(0, 0, W, H);
  drawText("GUARDIANES DEL RAYO", W / 2, H / 2 - 40, 28, "#ffe2a8", "center", { font: FONT_TITLE });
  const r = loading.total ? loading.done / loading.total : 0;
  ctx.fillStyle = "rgba(125, 232, 255, 0.15)";
  ctx.fillRect(W / 2 - 120, H / 2, 240, 8);
  ctx.fillStyle = "#7de8ff";
  ctx.fillRect(W / 2 - 120, H / 2, 240 * r, 8);
  drawText(`Cargando imágenes ${loading.done}/${loading.total}`, W / 2, H / 2 + 34, 13, "rgba(232, 247, 255, 0.8)", "center");
}

// Medidas de la lista del título (el celular las usa para saber qué se tocó).
const TITLE_ROWS = { y0: 244, step: 42 };
const titleChip = (region, n) => ({ x: W / 2 + 16 + n * 50, y: TITLE_ROWS.y0 + region * TITLE_ROWS.step - 22, w: 50, h: 38 });

function drawTitleScreen() {
  const t = game.time;
  ctx.fillStyle = "rgba(3, 8, 8, 0.35)";
  ctx.fillRect(0, 0, W, H);
  // Logo.
  const ly = 150 + Math.sin(t * 1.2) * 3;
  ctx.save();
  const g = ctx.createLinearGradient(0, ly - 40, 0, ly + 10);
  g.addColorStop(0, "#fff4d6");
  g.addColorStop(0.5, "#ffcf7a");
  g.addColorStop(1, "#d9822f");
  ctx.font = `800 40px ${FONT_TITLE}`;
  ctx.textAlign = "center";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(20, 8, 2, 0.85)";
  ctx.strokeText("GUARDIANES", W / 2, ly - 18);
  ctx.strokeText("DEL RAYO", W / 2, ly + 26);
  ctx.shadowColor = "rgba(255, 190, 90, 0.8)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = g;
  ctx.fillText("GUARDIANES", W / 2, ly - 18);
  ctx.fillText("DEL RAYO", W / 2, ly + 26);
  ctx.restore();
  additive(() => glow(GLOW.cyan, W / 2, ly + 52, 90, 0.18 + 0.06 * Math.sin(t * 3)));
  ctx.save();
  ctx.strokeStyle = "rgba(255, 207, 122, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, ly + 48);
  ctx.lineTo(W / 2 + 150, ly + 48);
  ctx.stroke();
  ctx.restore();

  // Selección: una fila por región y tres cajitas, una por pantalla.
  const current = STAGES[game.selected];
  REGIONS.forEach((r, i) => {
    const sel = i === current.regionIndex;
    const y = TITLE_ROWS.y0 + i * TITLE_ROWS.step;
    if (sel) {
      ctx.save();
      roundRectPath(W / 2 - 170, y - 22, 340, 38, 8);
      ctx.fillStyle = "rgba(125, 232, 255, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(125, 232, 255, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    drawText(r.episode.toUpperCase(), W / 2 - 158, y - 6, 10, sel ? "#9ff4ff" : "rgba(220, 245, 255, 0.5)", "left", { spacing: 1.5, outline: false });
    drawText(r.region, W / 2 - 158, y + 10, 17, sel ? "#ffffff" : "rgba(220, 245, 255, 0.55)", "left");
    for (let n = 0; n < SCREENS; n++) {
      const on = sel && current.screen === n + 1;
      const c = titleChip(i, n);
      ctx.save();
      roundRectPath(c.x + 2, c.y + 4, c.w - 4, c.h - 8, 6);
      ctx.fillStyle = on ? "rgba(125, 240, 255, 0.92)" : "rgba(4, 14, 16, 0.55)";
      ctx.fill();
      ctx.strokeStyle = on ? "#dffbff" : sel ? "rgba(125, 232, 255, 0.55)" : "rgba(220, 245, 255, 0.25)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      drawText(String(n + 1), c.x + c.w / 2, y + 3, 15, on ? "#06252b" : sel ? "#dffbff" : "rgba(220, 245, 255, 0.55)", "center", { outline: false });
    }
  });
  const best = game.bestByStage[current.id];
  drawText(best ? `${current.subtitle}  ·  récord ${formatScore(best)}` : current.subtitle, W / 2, 361, 12, "#ffe2a8", "center", { outline: false });

  // Selector de dificultad.
  drawText("DIFICULTAD", W / 2, 384, 10, "rgba(220, 245, 255, 0.6)", "center", { spacing: 2, outline: false });
  DIFFICULTY_ORDER.forEach((id, i) => {
    const d = DIFFICULTIES[id];
    const sel = d === diff;
    const x = W / 2 + (i - 1) * 110;
    if (sel) {
      ctx.save();
      roundRectPath(x - 48, 391, 96, 30, 7);
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fill();
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    drawText(d.name, x, 412, sel ? 16 : 14, sel ? d.color : "rgba(220, 245, 255, 0.4)", "center", { outline: false });
  });
  const di = DIFFICULTY_ORDER.indexOf(diff.id);
  drawText("◀", W / 2 - 180, 412, 13, di > 0 ? "#ffe2a8" : "rgba(255, 226, 168, 0.2)", "center", { outline: false });
  drawText("▶", W / 2 + 180, 412, 13, di < DIFFICULTY_ORDER.length - 1 ? "#ffe2a8" : "rgba(255, 226, 168, 0.2)", "center", { outline: false });
  drawText(diff.desc, W / 2, 440, 12, "rgba(232, 247, 255, 0.78)", "center", { outline: false });

  const blink = Math.sin(t * 4) > -0.3 ? 1 : 0.35;
  drawText(input.usingPad ? "Botón A para despegar" : "ENTER o ESPACIO para despegar", W / 2, 553, 15, "#ffe2a8", "center", { alpha: blink });
  drawText("↑ ↓ pantalla   ·   ← → dificultad", W / 2, 571, 11, "rgba(232, 247, 255, 0.55)", "center", { outline: false });

  // Controles.
  drawPanel(28, 580, W - 56, 101, "rgba(255, 207, 122, 0.35)");
  const rows = [
    ["Mover", "WASD / flechas"],
    ["Disparar", "Espacio (mantener)"],
    ["Precisión", "Shift (más lento, muestra el núcleo)"],
    ["Súper rayo", "X  ·  Tormenta: B"],
    ["Pausa", "P / Esc  ·  Sonido: M  ·  Pantalla: F"]
  ];
  rows.forEach(([a, b], i) => {
    drawText(a, 48, 599 + i * 18, 12, "#ffe2a8", "left", { outline: false });
    drawText(b, 140, 599 + i * 18, 12, "rgba(232, 247, 255, 0.85)", "left", { outline: false });
  });
  // Créditos.
  drawText("Creado por: Dr. Emilio Villafañez", W / 2, 697, 12.5, "#ffe2a8", "center", { outline: false });
  drawText("Escuela de Arqueología (UNCA) - Fundación Azara - CONICET", W / 2, 712, 11.5, "rgba(232, 247, 255, 0.8)", "center", { outline: false });
  drawText(audio.muted ? "Sonido: apagado (M)" : "", W - 14, 20, 10, "rgba(232, 247, 255, 0.5)", "right", { outline: false });
}

function drawStageIntro() {
  const s = world.stage;
  const t = game.introT;
  const a = Math.min(1, t / 0.6, (3.2 - t) / 0.6);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a * 0.5;
  ctx.fillStyle = "#030808";
  ctx.fillRect(0, H / 2 - 90, W, 170);
  ctx.restore();
  const slide = (1 - Math.min(1, t / 0.6)) * 30;
  drawText(`${s.episode} · Pantalla ${s.screen}`.toUpperCase(), W / 2, H / 2 - 44, 15, "#9ff4ff", "center", { alpha: a, spacing: 3 });
  drawText(s.region, W / 2 - slide, H / 2 + 2, 38, "#ffffff", "center", { alpha: a, font: FONT_TITLE, weight: 800 });
  drawText(s.subtitle, W / 2 + slide, H / 2 + 34, 16, "rgba(234, 252, 255, 0.85)", "center", { alpha: a });
  ctx.save();
  ctx.globalAlpha = a * 0.7;
  ctx.strokeStyle = s.accent;
  ctx.lineWidth = 1.5;
  const lw = 150 * Math.min(1, t / 0.8);
  ctx.beginPath();
  ctx.moveTo(W / 2 - lw, H / 2 + 52);
  ctx.lineTo(W / 2 + lw, H / 2 + 52);
  ctx.stroke();
  ctx.restore();
  // Presenta la variante de color que se estrena en esta pantalla.
  const trait = TRAITS[s.hint];
  if (trait) drawText(trait.hint, W / 2, H / 2 + 71, 13, trait.ink, "center", { alpha: a });
}

function drawStatsPanel(y, rows, title, subtitle, footer, accent) {
  const h = 110 + rows.length * 24;
  drawPanel(40, y, W - 80, h, accent);
  drawText(title, W / 2, y + 40, 26, "#ffffff", "center", { font: FONT_TITLE, weight: 800 });
  if (subtitle) drawText(subtitle, W / 2, y + 64, 13, "#ffe2a8", "center");
  rows.forEach(([label, value, color], i) => {
    const ry = y + 96 + i * 24;
    drawText(label, 66, ry, 13, "rgba(232, 247, 255, 0.72)", "left", { outline: false });
    drawText(String(value), W - 66, ry, 14, color || "#f2fcff", "right", { outline: false });
  });
  if (footer) {
    const blink = Math.sin(game.time * 4) > -0.3 ? 1 : 0.4;
    drawText(footer, W / 2, y + h + 28, 14, "#ffe2a8", "center", { alpha: blink });
  }
}

function statRows(stats, time) {
  const accuracy = stats.shotsFired > 0 ? Math.round((stats.hits / stats.shotsFired) * 100) : 0;
  return [
    ["Enemigos purificados", stats.enemiesDestroyed],
    ["Precisión", `${accuracy}%`],
    ["Cadena máxima", `x${stats.maxChain}`],
    ["Roces con balas", stats.grazes],
    ["Daño recibido", stats.damageTaken],
    ["Poderes recogidos", stats.powerupsCollected],
    ["Tiempo", formatTime(time)],
    ["Dificultad", diff.name, diff.color]
  ];
}

function drawClearScreen() {
  const s = world.stage;
  const a = Math.min(1, game.clearT / 0.6);
  ctx.save();
  ctx.globalAlpha = a * 0.6;
  ctx.fillStyle = "#030808";
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (a < 1) return;
  const rows = statRows(game.stats, game.stageTime + game.tubeTime);
  rows.push(["Puntos de la pantalla", formatScore(game.score - game.stageStartScore), "#ffe2a8"]);
  const last = game.stageIndex >= STAGES.length - 1;
  drawStatsPanel(150, rows, s.screen === SCREENS ? s.restored : "Pantalla superada", nextStageText(game.stageIndex), last ? "ENTER para ver el final" : "ENTER para continuar", "rgba(255, 207, 122, 0.55)");
}

function drawGameOverScreen() {
  const a = Math.min(1, game.overT / 0.8);
  ctx.save();
  ctx.globalAlpha = a * 0.7;
  ctx.fillStyle = "#030606";
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (a < 1) return;
  const rows = statRows(game.stats, game.stageTime + game.tubeTime);
  rows.push(["Puntos", formatScore(game.score), "#ffe2a8"]);
  drawStatsPanel(140, rows, "Nave purificada", `${world.stage.region} · pantalla ${world.stage.screen}`, "ENTER reintentar  ·  T título", "rgba(255, 120, 90, 0.55)");
}

function drawVictoryScreen() {
  ctx.fillStyle = "rgba(3, 8, 8, 0.62)";
  ctx.fillRect(0, 0, W, H);
  const t = game.time;
  drawText("¡Misión cumplida!", W / 2, 170, 30, "#ffffff", "center", { font: FONT_TITLE, weight: 800 });
  const all = game.startIndex === 0;
  drawText(all ? "Yungas, Valles y Quebradas y Puna: restaurados" : `${world.stage ? world.stage.restored : ""}`, W / 2, 204, 14, "#ffe2a8", "center");
  drawPanel(60, 250, W - 120, 170, "rgba(255, 207, 122, 0.55)");
  drawText("PUNTAJE FINAL", W / 2, 292, 12, "rgba(232, 247, 255, 0.7)", "center", { spacing: 2 });
  drawText(formatScore(game.score), W / 2, 336, 38, "#ffe2a8", "center", { font: FONT_TITLE, weight: 800 });
  drawText(`Dificultad: ${diff.name}`, W / 2, 404, 12, diff.color, "center", { outline: false });
  if (game.newRecord) drawText("¡NUEVO RÉCORD!", W / 2, 380, 16, "#7df0ff", "center", { alpha: Math.sin(t * 6) > -0.2 ? 1 : 0.4, glow: "#7be8ff" });
  drawText("ENTER para volver al título", W / 2, 470, 14, "#ffe2a8", "center", { alpha: Math.sin(t * 4) > -0.3 ? 1 : 0.4 });
}

function drawPauseScreen() {
  ctx.fillStyle = "rgba(2, 6, 6, 0.6)";
  ctx.fillRect(0, 0, W, H);
  drawPanel(60, 200, W - 120, 280, "rgba(125, 232, 255, 0.55)");
  drawText("PAUSA", W / 2, 250, 30, "#ffffff", "center", { font: FONT_TITLE, weight: 800, spacing: 4 });
  const rows = [
    ["P / Esc", "continuar"],
    ["R", "reiniciar pantalla"],
    ["T", "volver al título"],
    ["M", audio.muted ? "activar sonido" : "silenciar"],
    ["F", "pantalla completa"],
    ["", `dificultad: ${diff.name}`]
  ];
  rows.forEach(([k, v], i) => {
    drawText(k, 150, 300 + i * 30, 14, "#ffe2a8", "right", { outline: false });
    drawText(v, 166, 300 + i * 30, 14, "rgba(232, 247, 255, 0.85)", "left", { outline: false });
  });
}
