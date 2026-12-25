"use strict";
// Nave del jugador: movimiento, propulsor dibujado por código, inclinación,
// disparos, súper rayo, Tormenta (bomba), daño y objetos que se recogen.

const PLAYER_SIZE = 72;
const PLAYER_CORE = 7;   // radio de la zona que recibe balas (el "núcleo")
const PLAYER_BODY = 17;  // radio para choques contra enemigos
const K_SHIP = PLAYER_SIZE / 1254;

// Puntos de la nave medidos sobre el dibujo original (en píxeles lógicos,
// relativos al centro): nariz, cañones laterales y toberas.
const SHIP_POINTS = {
  nose: { x: 0, y: -31 },
  gunL: { x: -15.2, y: -20 },
  gunR: { x: 15.3, y: -20 },
  nozzle: { x: 0, y: (1172 - 627) * K_SHIP },
  nozzleL: { x: -15.3, y: (945 - 627) * K_SHIP },
  nozzleR: { x: 15.4, y: (945 - 627) * K_SHIP },
  core: { x: 0, y: -2 }
};

const player = {
  x: W / 2, y: H - 120, size: PLAYER_SIZE,
  speed: 330, focusSpeed: 165,
  alive: true, visible: true, controllable: true,
  health: 100, maxHealth: 100, invulnerable: 0, hitFlash: 0,
  cooldown: 0, powerLevel: 1, powerTimer: 0,
  charge: 0, maxCharge: 100, superReady: false, superActive: 0, superTick: 0,
  bombs: 1, maxBombs: 3,
  thrust: 0.3, bank: 0, recoil: 0, muzzle: 0, t: 0, focus: false, dangerNear: 0,
  exhaustT: 0, smokeT: 0, autopilot: null, respawning: false, moveX: 0, moveY: 0,
  vx: 0, vy: 0, prevX: W / 2, prevY: H - 120
};

const playerShots = [];
const items = [];
let bombFx = null;

function resetPlayer(full = true) {
  Object.assign(player, {
    x: W / 2, y: H + 60, alive: true, visible: true, controllable: false,
    invulnerable: 2.5, hitFlash: 0, cooldown: 0, superActive: 0, superTick: 0,
    thrust: 1, bank: 0, recoil: 0, muzzle: 0, autopilot: null, respawning: false, dangerNear: 0,
    vx: 0, vy: 0, prevX: W / 2, prevY: H + 60
  });
  // La mejora del rayo no pasa de una pantalla a la siguiente: siempre se arranca con el rayo simple.
  player.powerLevel = 1;
  player.powerTimer = 0;
  if (full) {
    player.health = player.maxHealth;
    player.charge = 0;
    player.superReady = false;
    player.bombs = diff.bombs;
  }
  playerShots.length = 0;
  items.length = 0;
  bombFx = null;
}

// ---------- Actualización ----------
function updatePlayer(dt) {
  player.t += dt;
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.dangerNear = Math.max(0, player.dangerNear - dt * 3);

  if (player.powerLevel > 1) {
    player.powerTimer -= dt;
    if (player.powerTimer <= 0) {
      player.powerLevel = 1;
      floatText("RAYO 1", player.x, player.y - 40, "#bdf7ff", 15);
    }
  }

  // Movimiento: automático (entrada/salida del nivel) o con los controles.
  let mx = 0;
  let my = 0;
  if (player.autopilot) {
    const ap = player.autopilot;
    const dx = ap.x - player.x;
    const dy = ap.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      mx = dx / d;
      my = dy / d;
      const step = Math.min(d, ap.speed * dt);
      player.x += mx * step;
      player.y += my * step;
    }
    player.focus = false;
  } else if (player.controllable && player.alive) {
    const m = moveAxes();
    mx = m.x;
    my = m.y;
    player.focus = held("focus");
    const speed = player.focus ? player.focusSpeed : player.speed;
    player.x = clamp(player.x + mx * speed * dt, 26, W - 26);
    player.y = clamp(player.y + my * speed * dt, 70, H - 66);
  }
  player.moveX = mx;
  player.moveY = my;
  // Velocidad real (la usan los enemigos que apuntan anticipando el movimiento).
  if (dt > 0) {
    player.vx = approach(player.vx, (player.x - player.prevX) / dt, 12, dt);
    player.vy = approach(player.vy, (player.y - player.prevY) / dt, 12, dt);
  }
  player.prevX = player.x;
  player.prevY = player.y;

  // Propulsor: encendido chico en reposo, fuerte al avanzar, casi apagado al frenar.
  const thrustTarget = player.autopilot ? (my < -0.1 ? 1 : 0.35) : my < -0.15 ? 1 : my > 0.15 ? -0.6 : 0.3;
  player.thrust = approach(player.thrust, thrustTarget, thrustTarget > player.thrust ? 10 : 6, dt);
  player.bank = approach(player.bank, mx, 9, dt);
  player.recoil = approach(player.recoil, 0, 18, dt);
  player.muzzle = Math.max(0, player.muzzle - dt * 12);

  if (player.visible) emitExhaust(dt);

  // Humo y chispas cuando la nave está muy dañada.
  if (player.alive && player.visible && player.health < player.maxHealth * 0.35) {
    player.smokeT -= dt;
    if (player.smokeT <= 0) {
      player.smokeT = player.health < player.maxHealth * 0.18 ? 0.05 : 0.1;
      const p = rotatePoint(rand(-16, 16), rand(-8, 14), player.bank * 0.16);
      smokePuff(player.x + p.x, player.y + p.y, 1, false, 6);
      addFx({ kind: "glow", layer: "over", tex: GLOW.orange, x: player.x + p.x, y: player.y + p.y, vx: 0, vy: 40, life: 0.18, size: rand(4, 7) });
      if (chance(0.3)) sparkBurst(player.x + p.x, player.y + p.y, 2, "#ffd9a0", -Math.PI / 2, 1.6, [60, 160], 1.5);
    }
  }

  if (player.controllable && player.alive) {
    if (held("fire")) fireShots();
    if (hit("super")) useSuperRay();
    if (hit("bomb")) useBomb();
  }

  updateSuperRay(dt);
  updatePlayerShots(dt);
  updateItems(dt);
  if (bombFx) {
    bombFx.t += dt;
    if (bombFx.t > 1.1) bombFx = null;
  }
  updateEngine(player.visible ? player.thrust : 0, player.superActive > 0, dt);
}

function shipPoint(name) {
  const p = SHIP_POINTS[name];
  const sx = 1 - Math.abs(player.bank) * 0.13;
  const r = rotatePoint(p.x * sx, p.y, player.bank * 0.16);
  return { x: player.x + r.x, y: player.y + r.y + player.recoil * 2.4 };
}

// Partículas del escape: más cantidad y más rápidas cuanto más empuja el motor.
function emitExhaust(dt) {
  const push = Math.max(0, player.thrust);
  const rate = 16 + 70 * push;
  player.exhaustT -= dt * rate;
  while (player.exhaustT < 0) {
    player.exhaustT += 1;
    const n = shipPoint("nozzle");
    addFx({ kind: "glow", layer: "over", tex: chance(0.3) ? GLOW.white : GLOW.cyan,
      x: n.x + rand(-2, 2), y: n.y + 4 + push * 6, vx: rand(-18, 18) - player.moveX * 60,
      vy: rand(120, 190) + push * 120, life: rand(0.12, 0.24) + push * 0.1, size: rand(2.5, 4.5) + push * 1.5, drag: 0.93 });
    if (push > 0.55 && chance(0.5)) {
      const side = shipPoint(chance(0.5) ? "nozzleL" : "nozzleR");
      addFx({ kind: "glow", layer: "over", tex: GLOW.cyan, x: side.x + rand(-1, 1), y: side.y + 3,
        vx: rand(-10, 10), vy: rand(110, 170), life: rand(0.08, 0.16), size: rand(2, 3.2), drag: 0.93 });
    }
  }
}

// ---------- Disparos ----------
function fireShots() {
  if (player.cooldown > 0 || player.superActive > 0) return;
  const lvl = player.powerLevel;
  const add = (point, vx, kind, speed = 640) => {
    const p = shipPoint(point);
    playerShots.push({ x: p.x, y: p.y - 10, vx, vy: -speed, kind, dmg: 1, dead: false });
  };
  if (lvl === 1) {
    add("nose", 0, "single", 660);
  } else if (lvl === 2) {
    add("gunL", -8, "double");
    add("gunR", 8, "double");
  } else {
    add("nose", 0, "triple", 680);
    add("gunL", -70, "triple");
    add("gunR", 70, "triple");
  }
  game.stats.shotsFired += lvl === 1 ? 1 : lvl === 2 ? 2 : 3;
  player.cooldown = 0.12;
  player.recoil = 1;
  player.muzzle = 1;
  sfx("playerShot", 0.05);
}

function updatePlayerShots(dt) {
  for (const s of playerShots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y < -60 || s.x < -40 || s.x > W + 40) s.dead = true;
  }
  removeDeadFrom(playerShots);
}

function shotImpact(s, color = "cyan") {
  s.dead = true;
  flashAt(s.x, s.y, 10, "white", 0.08, 0.9);
  burst(s.x, s.y, 4, color, [40, 140], [0.1, 0.22], [2, 4]);
  sparkBurst(s.x, s.y, 3, "#d8fbff", -Math.PI / 2, 2.2, [90, 240], 1.4);
}

// ---------- Súper rayo ----------
function addCharge(amount) {
  if (player.superReady || player.superActive > 0) return;
  player.charge = Math.min(player.maxCharge, player.charge + amount);
  if (player.charge >= player.maxCharge) {
    player.superReady = true;
    floatText("¡SÚPER RAYO LISTO!", player.x, player.y - 52, "#ffffff", 15, 1.3, "#7be8ff");
    burst(player.x, player.y, 20, "white", [60, 200]);
    shockwave(player.x, player.y, 10, 60, 0.4, "rgba(255,255,255,0.9)", 3);
    sfx("superReady", 0.5);
  }
}

function useSuperRay() {
  if (!player.superReady || player.superActive > 0) return;
  player.superReady = false;
  player.charge = 0;
  player.superActive = 3.6;
  player.superTick = 0;
  game.stats.supersUsed++;
  addShake(0.35);
  flashAt(player.x, player.y - 40, 90, "cyan", 0.4);
  shockwave(player.x, player.y - 30, 10, 90, 0.45, "rgba(200,250,255,0.95)", 4);
  sfx("superRay", 0.5);
}

function updateSuperRay(dt) {
  if (player.superActive <= 0) return;
  player.superActive = Math.max(0, player.superActive - dt);
  player.superTick -= dt;
  if (player.superTick > 0) return;
  player.superTick = 0.08;
  sfx("superLoop", 0.08);
  const nose = shipPoint("nose");
  const half = 26;
  for (const s of enemyShots) {
    if (!s.dead && s.y < nose.y && Math.abs(s.x - nose.x) < half + s.r) {
      s.dead = true;
      burst(s.x, s.y, 4, "white", [40, 140], [0.1, 0.25]);
    }
  }
  for (const e of enemies) {
    if (e.dead) continue;
    if (enemyInColumn(e, nose.x, half, nose.y)) damageEnemy(e, 2, nose.x, e.y, true);
  }
  if (boss && boss.hittable && bossInColumn(nose.x, half, nose.y)) {
    damageBoss(2, nose.x, bossBeamImpactY(), true);
  }
  // Chispas en los bordes del rayo.
  for (let i = 0; i < 3; i++) {
    const y = rand(0, nose.y);
    sparkBurst(nose.x + rand(-1, 1) * half, y, 1, "#e6fdff", chance(0.5) ? 0 : Math.PI, 0.8, [60, 180], 1.4);
  }
}

// ---------- Tormenta de Altura (bomba) ----------
function useBomb() {
  if (player.bombs <= 0) return;
  player.bombs--;
  game.stats.bombsUsed++;
  bombFx = { t: 0, x: player.x, y: player.y };
  player.invulnerable = Math.max(player.invulnerable, 1.4);
  sfx("bomb", 0.2);
  addShake(0.6);
  hitStop(0.06);
  shockwave(player.x, player.y, 20, 520, 0.8, "rgba(190, 245, 255, 0.95)", 7);
  shockwave(player.x, player.y, 10, 380, 0.6, "rgba(255, 255, 255, 0.8)", 4);
  let cleared = 0;
  for (const s of enemyShots) {
    if (s.dead) continue;
    s.dead = true;
    cleared++;
    burst(s.x, s.y, 3, "cyan", [30, 110], [0.15, 0.3]);
  }
  if (cleared) addScore(cleared * 5, player.x, player.y - 70, false);
  for (const e of enemies) if (!e.dead && !e.untargetable) damageEnemy(e, 6, e.x, e.y, true);
  if (boss && boss.hittable) damageBoss(14, boss.x, boss.y, true);
}

// ---------- Daño y muerte ----------
function damagePlayer(amount, fromX = player.x, fromY = player.y - 30) {
  if (player.invulnerable > 0 || !player.alive || game.state !== "play" || debugState.god) return;
  amount = Math.max(1, Math.round(amount * diff.damage));
  const real = Math.min(player.health, amount);
  player.health = Math.max(0, player.health - amount);
  game.stats.damageTaken += real;
  game.chain = 0;
  player.charge = Math.max(0, player.charge - 30);
  player.superReady = false;
  player.invulnerable = diff.invulnerable;
  player.hitFlash = 0.3;
  const a = Math.atan2(player.y - fromY, player.x - fromX);
  player.x = clamp(player.x + Math.cos(a) * 10, 26, W - 26);
  player.y = clamp(player.y + Math.sin(a) * 10, 70, H - 66);
  addShake(0.55);
  hitStop(0.07);
  sfx("hurt", 0.15);
  flashAt(player.x, player.y, 40, "white", 0.15);
  burst(player.x, player.y, 18, "cyan", [60, 220]);
  sparkBurst(player.x, player.y, 12, "#fff4d0", a, 2.4, [120, 360]);
  if (player.health <= 0) killPlayer();
}

function killPlayer() {
  const last = game.lives <= 1;
  player.alive = false;
  player.controllable = false;
  player.superActive = 0;
  fadeEngine();
  sfx(last ? "gameOver" : "destroyHeavy", 0.8);
  game.slowmo = 1.0;
  addShake(0.9);
  const x = player.x;
  const y = player.y;
  explosion(x, y, 1.6, "cyan");
  later(0.12, () => explosion(x - 14, y + 8, 1.1, "orange"));
  later(0.24, () => explosion(x + 12, y - 10, 1.2, "cyan"));
  later(0.34, () => {
    player.visible = false;
    explosion(x, y, 2.2, "white");
    shards(x, y, 18, ["#e7b27a", "#c5502e", "#3bd6d0", "#f4e3c0"], [80, 260]);
  });
  game.deathTimer = last ? 2.2 : 1.5;
}

// Otra vida: la nave vuelve a entrar desde abajo con escudo, energía llena y el
// rayo simple. Se borran las balas que había para no reaparecer encima de una.
function respawnPlayer() {
  for (const s of enemyShots) {
    if (s.dead) continue;
    s.dead = true;
    burst(s.x, s.y, 3, "cyan", [30, 110], [0.15, 0.3]);
  }
  Object.assign(player, {
    x: W / 2, y: H + 60, prevX: W / 2, prevY: H + 60, vx: 0, vy: 0,
    alive: true, visible: true, controllable: false, respawning: true,
    autopilot: { x: W / 2, y: H - 140, speed: 320 },
    health: player.maxHealth, invulnerable: 3, hitFlash: 0, thrust: 1,
    powerLevel: 1, powerTimer: 0, superActive: 0
  });
  player.bombs = Math.max(player.bombs, diff.bombs);
  const left = game.lives === 1 ? "¡ÚLTIMA VIDA!" : `QUEDAN ${game.lives} VIDAS`;
  floatText(left, W / 2, H - 230, game.lives === 1 ? "#ffb08a" : "#e8fbff", 16, 1.6, game.lives === 1 ? "#ff6a4d" : "#7be8ff");
  sfx("powerup", 0.15);
}

// ---------- Objetos (poderes, energía, tormenta extra) ----------
function dropItem(kind, x, y) {
  items.push({ kind, x, y, vy: -60, t: 0, life: 8, dead: false, magnet: false });
}

function updateItems(dt) {
  for (const it of items) {
    it.t += dt;
    it.life -= dt;
    it.vy = approach(it.vy, 64, 2, dt);
    const d = dist(it.x, it.y, player.x, player.y);
    if (player.alive && (d < 92 || it.magnet)) {
      it.magnet = true;
      const a = Math.atan2(player.y - it.y, player.x - it.x);
      const s = 170 + it.t * 60;
      it.x += Math.cos(a) * s * dt;
      it.y += Math.sin(a) * s * dt;
    } else {
      it.y += it.vy * dt;
      it.x += Math.sin(it.t * 2.2) * 18 * dt;
    }
    if (player.alive && d < 24) collectItem(it);
    if (it.life <= 0 || it.y > H + 40) it.dead = true;
  }
  removeDeadFrom(items);
}

function collectItem(it) {
  it.dead = true;
  game.stats.powerupsCollected++;
  if (it.kind === "life") {
    player.health = Math.min(player.maxHealth, player.health + 28);
    floatText("+ENERGÍA", player.x, player.y - 40, "#c9ffd8", 15);
    burst(player.x, player.y, 18, "green", [40, 180]);
    sfx("life", 0.1);
  } else if (it.kind === "bomb") {
    player.bombs = Math.min(player.maxBombs, player.bombs + 1);
    floatText("+TORMENTA", player.x, player.y - 40, "#d9f6ff", 15);
    burst(player.x, player.y, 18, "blue", [40, 180]);
    sfx("powerup", 0.1);
  } else {
    if (player.powerLevel < 3) player.powerLevel++;
    player.powerTimer = diff.powerTime;
    floatText(`RAYO ${player.powerLevel}`, player.x, player.y - 40, "#bdf7ff", 16);
    burst(player.x, player.y, 18, "cyan", [40, 180]);
    sfx("powerup", 0.1);
  }
  shockwave(player.x, player.y, 8, 44, 0.3, "rgba(220, 255, 255, 0.9)", 2);
  addScore(100, player.x, player.y - 60, false);
}

// ---------- Dibujo ----------
function drawFlame(nx, ny, len, width, intensity, seed) {
  if (intensity <= 0.02 || len <= 0.5) return;
  const t = player.t;
  const flick = 0.78 + 0.4 * noise1(t * 24 + seed);
  const L = len * flick;
  const sway = (noise1(t * 17 + seed * 3) - 0.5) * width * 0.5 - player.bank * width * 0.4;
  glow(GLOW.blue, nx, ny + L * 0.5, width * 1.6 + L * 0.55, 0.45 * intensity);
  glow(GLOW.cyan, nx, ny + L * 0.25, width * 1.25 + L * 0.3, 0.7 * intensity);
  const g = ctx.createLinearGradient(nx, ny, nx, ny + L);
  g.addColorStop(0, `rgba(255,255,255,${0.95 * intensity})`);
  g.addColorStop(0.25, `rgba(175,246,255,${0.9 * intensity})`);
  g.addColorStop(0.65, `rgba(70,170,255,${0.5 * intensity})`);
  g.addColorStop(1, "rgba(40,110,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(nx - width / 2, ny);
  ctx.quadraticCurveTo(nx - width * 0.62, ny + L * 0.42, nx + sway, ny + L);
  ctx.quadraticCurveTo(nx + width * 0.62, ny + L * 0.42, nx + width / 2, ny);
  ctx.closePath();
  ctx.fill();
  glow(GLOW.white, nx, ny + 1, width * 0.85, 0.85 * intensity);
}

function drawPlayer() {
  if (!player.visible) return;
  const rot = player.bank * 0.16;
  const sx = 1 - Math.abs(player.bank) * 0.13;
  const bob = Math.sin(player.t * 2.6) * 1.1;
  const x = player.x;
  const y = player.y + bob + player.recoil * 2.4;
  const push = Math.max(0, player.thrust);
  const boosting = player.superActive > 0;

  // Llamas (detrás de la nave): principal y laterales.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, 1);
  ctx.globalCompositeOperation = "lighter";
  const n = SHIP_POINTS.nozzle;
  const mainLen = player.thrust >= 0 ? 7 + 30 * push + (boosting ? 10 : 0) : 5 * (1 + player.thrust);
  drawFlame(n.x, n.y - 1, mainLen, 7.5 + push * 2.5, clamp(0.45 + push * 0.6, 0, 1), 1.3);
  const sideI = clamp((player.thrust - 0.15) * 1.4, 0, 1);
  drawFlame(SHIP_POINTS.nozzleL.x, SHIP_POINTS.nozzleL.y, 3 + 13 * sideI, 4, 0.2 + sideI * 0.8, 7.1);
  drawFlame(SHIP_POINTS.nozzleR.x, SHIP_POINTS.nozzleR.y, 3 + 13 * sideI, 4, 0.2 + sideI * 0.8, 3.7);
  if (player.thrust < -0.15) {
    // Retropropulsores: chorritos hacia adelante al frenar.
    const r = clamp(-player.thrust, 0, 1);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 9, -21);
      ctx.rotate(Math.PI);
      drawFlame(0, 0, 8 * r, 3, r * 0.9, side * 5);
      ctx.restore();
    }
  }
  ctx.restore();

  // Casco de la nave (parpadea mientras es invulnerable).
  let alpha = 1;
  if (player.invulnerable > 0 && player.alive && game.state === "play") {
    alpha = 0.62 + 0.38 * Math.cos(player.invulnerable * 30);
  }
  drawSpr(sprites.player, x, y, PLAYER_SIZE, rot, sx, 1, alpha);
  if (player.hitFlash > 0) drawSpr(sprites.player, x, y, PLAYER_SIZE, rot, sx, 1, player.hitFlash / 0.3, "white");

  additive(() => {
    // Fogonazo en los cañones al disparar.
    if (player.muzzle > 0) {
      const m = player.muzzle;
      const pts = player.powerLevel === 1 ? ["nose"] : player.powerLevel === 2 ? ["gunL", "gunR"] : ["nose", "gunL", "gunR"];
      for (const name of pts) {
        const p = shipPoint(name);
        glow(GLOW.cyan, p.x, p.y - 4, 13 * m, 0.9 * m);
        glow(GLOW.white, p.x, p.y - 3, 6 * m, m);
      }
    }
    // Escudo mientras es invulnerable.
    if (player.invulnerable > 0 && player.alive) {
      const a = Math.min(1, player.invulnerable) * (0.25 + 0.12 * Math.sin(player.t * 12));
      ctx.globalAlpha = a;
      ctx.strokeStyle = "#8ff2ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 34, 38, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Núcleo (la zona que recibe balas): visible en modo precisión o con balas cerca.
    const showCore = player.alive && (player.focus ? 1 : Math.min(1, player.dangerNear));
    if (showCore > 0.02) {
      const c = shipPoint("core");
      glow(GLOW.white, c.x, c.y, 9, 0.9 * showCore);
      ctx.globalAlpha = showCore;
      ctx.strokeStyle = "#e9fdff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, PLAYER_CORE + 1.5, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
}

function drawSuperRay() {
  if (player.superActive <= 0 || !player.visible) return;
  const nose = shipPoint("nose");
  const t = performance.now();
  const fade = Math.min(1, player.superActive / 0.3, (3.6 - player.superActive) / 0.12);
  const pulse = 0.78 + Math.sin(t * 0.04) * 0.14;
  const beamW = 78 * pulse;
  const frame = sprites[`superBeam${(Math.floor(t / 70) % 4) + 1}`];
  additive(() => {
    // Resplandor alrededor del rayo, con bordes suaves.
    const band = ctx.createLinearGradient(nose.x - beamW, 0, nose.x + beamW, 0);
    band.addColorStop(0, "rgba(125, 232, 255, 0)");
    band.addColorStop(0.5, `rgba(125, 232, 255, ${0.4 * fade})`);
    band.addColorStop(1, "rgba(125, 232, 255, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(nose.x - beamW, 0, beamW * 2, nose.y);
    if (frame) {
      ctx.globalAlpha = 0.95 * fade;
      ctx.drawImage(frame.img, nose.x - beamW / 2, -20, beamW, nose.y + 14);
      ctx.globalAlpha = 1;
    }
    glow(GLOW.white, nose.x, nose.y - 6, 30 * pulse, fade);
    glow(GLOW.cyan, nose.x, nose.y - 10, 60 * pulse, 0.8 * fade);
  });
}

function drawBombFx() {
  if (!bombFx) return;
  const t = bombFx.t;
  const u = Math.min(1, t / 1.1);
  const size = lerp(160, 760, easeOutCubic(u));
  const a = (1 - u) * 0.85;
  additive(() => {
    drawSpr(sprites.bomb, bombFx.x, bombFx.y, size, t * 2.2, 1, 1, a);
    glow(GLOW.cyan, bombFx.x, bombFx.y, size * 0.6, a * 0.6);
  });
  if (t < 0.25) {
    ctx.save();
    ctx.globalAlpha = (0.25 - t) * 2.2;
    ctx.fillStyle = "#c8f6ff";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawItems() {
  for (const it of items) {
    const blink = it.life < 1.8 ? (Math.sin(it.life * 26) > 0 ? 1 : 0.25) : 1;
    const pulse = 1 + Math.sin(it.t * 6) * 0.08;
    const color = it.kind === "life" ? "green" : it.kind === "bomb" ? "blue" : "cyan";
    additive(() => glow(GLOW[color], it.x, it.y, 24 * pulse, 0.55 * blink));
    const spr = it.kind === "life" ? sprites.powerLife : it.kind === "bomb" ? sprites.bombIcon : sprites.powerShot;
    const size = it.kind === "life" ? 30 : 34;
    drawSpr(spr, it.x, it.y, size * pulse, Math.sin(it.t * 3) * 0.2, 1, 1, blink);
  }
}

function drawPlayerShots() {
  for (const s of playerShots) {
    const spr = s.kind === "triple" ? sprites.shotTriple : s.kind === "double" ? sprites.shotDouble : sprites.shot;
    const rot = Math.atan2(s.vx, -s.vy);
    additive(() => glow(GLOW.cyan, s.x, s.y, 14, 0.45));
    drawSpr(spr, s.x, s.y, s.kind === "single" ? 46 : 42, rot, 1, 1, 1);
  }
}
