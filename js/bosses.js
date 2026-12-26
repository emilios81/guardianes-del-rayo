"use strict";
// Jefes: Puma Guardián (Valles y Quebradas) y Ave Guardiana (Yungas).
// Cada ataque tiene tres tiempos: aviso (brillo en ojos, núcleo o garras),
// ejecución y recuperación. Al perder vida cambian de fase con un rugido.

let boss = null;
const lightnings = [];

const BOSS_DEFS = {
  puma: {
    name: "Puma Guardián", sprite: "bossPuma", size: 258, hp: 330, facing: 0, homeY: 150, aura: "cyan", eyeColor: "cyan", coreColor: "cyan",
    // Círculos de colisión (x, y, radio) relativos al centro del dibujo.
    circles: [[-5, -50, 40], [-5, 15, 55], [-5, 75, 32], [-75, -10, 32], [65, -10, 32], [-110, 60, 22], [105, 60, 22]],
    points: {
      eyes: [[-16.2, -38.5], [5.8, -38.5]], core: [-5.6, 35.6], mouth: [-5.6, -10.7],
      clawL: [-114, 64], clawR: [110, 64], torchL: [-40.5, -116], torchR: [29.4, -116]
    }
  },
  yungas: {
    name: "Ave Guardiana de las Yungas", sprite: "bossYungas", size: 258, hp: 280, facing: Math.PI, homeY: 142, aura: "purple", eyeColor: "magenta", coreColor: "purple",
    circles: [[5, -40, 36], [5, 10, 44], [5, 58, 24], [-70, -18, 34], [80, -18, 34], [-112, 12, 20], [118, 12, 20]],
    points: {
      eyes: [[0, 56], [11, 56]], core: [5.6, 9.7], beak: [5.6, 70],
      wingL: [-96, 18], wingR: [100, 18]
    }
  }
};

function startBoss(kind) {
  const def = BOSS_DEFS[kind];
  const spr = def.color ? colorSprite(sprites[def.sprite], ...def.color) : sprites[def.sprite];
  boss = {
    kind, def, spr, name: def.name,
    x: W / 2, y: -250, homeY: def.homeY, hp: Math.round(def.hp * diff.bossHp), maxHp: Math.round(def.hp * diff.bossHp),
    stage: 1, t: 0, state: "intro", st: 0, flash: 0, hittable: false, visible: true,
    attack: null, lastAttack: null, nextAttack: 1.4, supportT: 6, supportDrops: 0,
    sx: 1, sy: 1, rot: 0, jx: 0, eyes: 0, core: 0, clawL: 0, clawR: 0, torch: 0, wings: 0,
    emitT: 0, smokeT: 0, explodeT: 0, spawnT: 0, lungeHit: false
  };
  for (const v of ["white", "shadow"]) if (spr) spriteVariant(spr, v);
  sfx("bossIntro", 1);
  addShake(0.3);
}

function bossPoint(lx, ly) {
  const b = boss;
  const p = rotatePoint(lx * b.sx, ly * b.sy, b.rot);
  return { x: b.x + b.jx + p.x, y: b.y + p.y };
}

function bossCircles() {
  const b = boss;
  return (b.circles || b.def.circles).map(([lx, ly, r]) => {
    const p = bossPoint(lx, ly);
    return { x: p.x, y: p.y, r };
  });
}

function bossHitTest(x, y, r) {
  if (!boss || !boss.visible) return false;
  for (const c of bossCircles()) if (dist(x, y, c.x, c.y) < c.r + r) return true;
  return false;
}

function bossInColumn(cx, half, maxY) {
  if (!boss || !boss.visible) return false;
  return bossCircles().some((c) => c.y < maxY && Math.abs(c.x - cx) < half + c.r);
}

function bossBeamImpactY() {
  let y = -Infinity;
  for (const c of bossCircles()) if (Math.abs(c.x - player.x) < 26 + c.r) y = Math.max(y, c.y + c.r * 0.6);
  return y === -Infinity ? boss.y : y;
}

function damageBoss(amount, hx, hy, silent = false) {
  const b = boss;
  if (!b || !b.hittable) return;
  b.hp -= amount;
  b.flash = 0.07;
  if (!silent) sfx("hit", 0.03);
  addCharge(0.45);
  if (b.hp <= 0) {
    b.hp = 0;
    startBossDeath();
    return;
  }
  const ratio = b.hp / b.maxHp;
  const next = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
  if (next > b.stage) {
    b.stage = next;
    b.attack = null;
    b.state = "phase";
    b.st = 0;
    b.hittable = false;
    hitStop(0.12);
    sfx("bossPhase", 0.5);
    later(0.15, () => sfx("roar", 1));
    addShake(0.7);
    const c = bossPoint(...b.def.points.core);
    flashAt(c.x, c.y, 160, "white", 0.3);
    shockwave(c.x, c.y, 30, 420, 0.8, "rgba(255, 240, 220, 0.9)", 6);
    burst(c.x, c.y, 40, b.stage === 3 ? "red" : "cyan", [80, 360], [0.3, 0.7], [4, 9]);
  }
}

// ---------- Actualización ----------
function updateBoss(dt) {
  updateLightnings(dt);
  if (!boss) return;
  const b = boss;
  b.t += dt;
  b.st += dt;
  b.flash = Math.max(0, b.flash - dt);
  b.jx = approach(b.jx, 0, 14, dt);
  for (const k of ["eyes", "core", "clawL", "clawR", "torch", "wings", "fists", "vent"]) {
    if (!b.attack || b.state !== "fight") b[k] = approach(b[k] || 0, 0, 5, dt);
  }

  (BOSS_AMBIENT[b.kind] || yungasAmbient)(b, dt);

  // Algunos jefes tienen estados propios (entradas especiales, retirada...).
  const custom = BOSS_STATES[b.kind];
  if (custom && custom(b, dt)) {
    // manejado por el jefe
  } else if (b.state === "intro") {
    const u = Math.min(1, b.st / 2.6);
    b.y = lerp(-250, b.homeY, easeOutCubic(u));
    b.x = W / 2;
    if (u >= 1) {
      b.state = "roar";
      b.st = 0;
      sfx("roar", 1);
      addShake(0.7);
      shockwave(b.x, b.y, 40, 380, 0.9, "rgba(255, 235, 200, 0.85)", 6);
    }
  } else if (b.state === "roar") {
    b.eyes = 1;
    b.torch = 1;
    b.wings = 1;
    b.jx = (Math.random() - 0.5) * 5;
    if (b.st > 1.3) {
      b.state = "fight";
      b.st = 0;
      b.hittable = true;
    }
  } else if (b.state === "phase") {
    b.eyes = 1;
    b.torch = 1;
    b.wings = 1;
    b.jx = (Math.random() - 0.5) * 6 * (1 - b.st / 1.3);
    b.y = approach(b.y, b.homeY, 3, dt);
    if (b.st > 1.3) {
      b.state = "fight";
      b.st = 0;
      b.hittable = true;
      b.nextAttack = 0.5;
    }
  } else if (b.state === "fight") {
    if (b.attack) {
      b.attack.t += dt;
      BOSS_ATTACKS[b.kind][b.attack.name](b, b.attack, dt);
    } else {
      // Movimiento de base entre ataques.
      bossIdleMove(b, dt);
      b.nextAttack -= dt;
      if (b.nextAttack <= 0 && canAttack()) chooseBossAttack(b);
    }
    // Ayuda: el jefe suelta poderes y energía de vez en cuando.
    b.supportT -= dt;
    if (b.supportT <= 0 && b.supportDrops < (b.def.minor ? Math.ceil(diff.supportDrops / 2) : diff.supportDrops)) {
      b.supportT = b.supportDrops < 2 ? 8 : 11;
      const kind = (b.supportDrops % 2 === 1 || player.powerLevel >= 3) && player.health < player.maxHealth ? "life" : "shot";
      dropItem(kind, rand(90, W - 90), b.y + 60);
      b.supportDrops++;
    }
    // Daño visible: humo y chispas cuando está herido.
    const ratio = b.hp / b.maxHp;
    if (ratio < 0.5) {
      b.smokeT -= dt;
      if (b.smokeT <= 0) {
        b.smokeT = ratio < 0.25 ? 0.05 : 0.12;
        const c = pick(bossCircles());
        const px = c.x + rand(-c.r, c.r) * 0.6;
        const py = c.y + rand(-c.r, c.r) * 0.6;
        smokePuff(px, py, 1, true, 7);
        if (chance(0.3)) sparkBurst(px, py, 3, "#ffd9a0", null, TAU, [60, 200], 1.5);
      }
    }
  } else if (b.state === "dying") {
    updateBossDeath(b, dt);
  }
}

// Estados especiales, ambientación, dibujo extra y movimiento de base de cada
// jefe (los de la Puna se agregan desde puna.js y los de pantalla, desde jefes.js).
const BOSS_STATES = {};
const BOSS_AMBIENT = { puma: pumaAmbient, yungas: yungasAmbient };
const BOSS_DRAW_UNDER = {};
const BOSS_IDLE = {
  puma(b, dt) {
    b.x = approach(b.x, W / 2 + Math.sin(b.t * 0.8) * 96, 3, dt);
    b.y = approach(b.y, b.homeY + Math.sin(b.t * 1.3) * 6, 3, dt);
    b.rot = approach(b.rot, Math.cos(b.t * 0.8) * 0.04, 3, dt);
  },
  yungas(b, dt) {
    b.x = approach(b.x, W / 2 + Math.sin(b.t * 0.7) * 110, 3, dt);
    b.y = approach(b.y, b.homeY + Math.sin(b.t * 1.4) * 20, 3, dt);
    b.rot = approach(b.rot, Math.cos(b.t * 0.7) * 0.05, 3, dt);
  }
};

function bossIdleMove(b, dt) {
  (BOSS_IDLE[b.kind] || BOSS_IDLE.yungas)(b, dt);
}

// Ataques posibles de cada jefe con su peso (más peso = sale más seguido).
const BOSS_POOLS = {
  puma: (b) => [["coreVolley", 3], ["stoneRain", 3], ["sideSweep", 2], ["clawSwipe", b.stage >= 2 ? 3 : 0], ["lunge", b.stage >= 2 ? 2 : 0], ["roarWave", b.stage >= 3 ? 2 : 0]],
  yungas: (b) => [["orbFan", 3], ["redSpiral", 3], ["summon", enemies.length < 5 ? 2 : 0], ["featherRain", b.stage >= 2 ? 2 : 0], ["lightning", b.stage >= 2 ? 3 : 0], ["swoop", b.stage >= 3 ? 2 : 0]]
};

function chooseBossAttack(b) {
  const pool = BOSS_POOLS[b.kind](b);
  const options = pool.filter(([name, w]) => w > 0 && name !== b.lastAttack);
  let total = options.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  let choice = options[0][0];
  for (const [name, w] of options) {
    r -= w;
    if (r <= 0) {
      choice = name;
      break;
    }
  }
  b.attack = { name: choice, t: 0, phase: 0, data: {} };
  b.lastAttack = choice;
}

function endBossAttack(b, pause) {
  b.attack = null;
  b.nextAttack = (pause * (b.stage === 3 ? 0.7 : b.stage === 2 ? 0.85 : 1)) / diff.fireRate;
}

// ---------- Ataques ----------
const BOSS_ATTACKS = { puma: {}, yungas: {} };

// Ráfaga desde el núcleo del pecho (aviso: el núcleo se enciende).
BOSS_ATTACKS.puma.coreVolley = (b, a, dt) => {
  bossIdleMove(b, dt * 0.4);
  if (a.t < 0.6) {
    b.core = a.t / 0.6;
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    const c = bossPoint(...b.def.points.core);
    const n = fanCount(5 + b.stage * 2, 3);
    const base = aimAngle(c.x, c.y);
    const spread = 0.13;
    for (let i = 0; i < n; i++) fireEnemyShot("pumaCore", c.x, c.y, base + (i - (n - 1) / 2) * spread, (150 + b.stage * 18) * difficultyMul());
    flashAt(c.x, c.y, 50, "cyan", 0.25);
    sfx("bossShot", 0.1);
    b.core = 1;
  }
  if (a.t > 1.1) endBossAttack(b, 0.7);
};

// Lluvia de piedras sagradas en abanico (aviso: se avivan las antorchas).
BOSS_ATTACKS.puma.stoneRain = (b, a, dt) => {
  bossIdleMove(b, dt * 0.5);
  if (a.t < 0.55) {
    b.torch = a.t / 0.55;
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    const count = Math.min(20, scaled(9 + b.stage * 3, diff.density, 5)); // con más, no queda hueco para la nave
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * 0.18 + i * ((Math.PI * 0.64) / (count - 1));
      fireEnemyShot("pumaRain", b.x, b.y + 40, ang, (118 + b.stage * 22) * difficultyMul(), { dmg: 10 + b.stage * 2 });
    }
    sfx("bossShot", 0.1);
  }
  if (a.phase === 1 && b.stage >= 2 && a.t > 0.95) {
    a.phase = 2;
    const count = scaled(6 + b.stage * 2, diff.density, 3);
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * 0.25 + (i + 0.5) * ((Math.PI * 0.5) / count);
      fireEnemyShot("pumaRain", b.x, b.y + 40, ang, 160 * difficultyMul(), { dmg: 14 });
    }
    sfx("bossShot", 0.1);
  }
  if (a.t > 1.6) endBossAttack(b, 0.8);
};

// Barrido lateral: se inclina hacia un lado y lanza piedras en diagonal.
BOSS_ATTACKS.puma.sideSweep = (b, a, dt) => {
  if (!a.data.side) a.data.side = player.x < b.x ? -1 : 1;
  const side = a.data.side;
  b.rot = approach(b.rot, side * 0.12, 6, dt);
  if (a.t < 0.5) {
    b[side < 0 ? "clawL" : "clawR"] = a.t / 0.5;
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    const lanes = scaled(5 + b.stage * 2, diff.density, 3);
    for (let i = 0; i < lanes; i++) {
      const ang = Math.atan2(130 + b.stage * 20 + i * 10, side * (40 + i * 8));
      fireEnemyShot("pumaRain", b.x + side * 74, b.y + 20 + i * 8, ang, (138 + b.stage * 22 + i * 8) * difficultyMul(), { dmg: 9 + b.stage * 2 });
    }
    sfx("bossShot", 0.1);
    if (b.stage === 3) {
      const c = bossPoint(...b.def.points.core);
      const base = aimAngle(c.x, c.y);
      for (let i = -1; i <= 1; i++) fireEnemyShot("pumaCore", c.x, c.y, base + i * 0.22, 220);
    }
  }
  if (a.t > 1.2) {
    b.rot = 0;
    endBossAttack(b, 0.7);
  }
};

// Zarpazo: se echa hacia atrás con las garras encendidas y lanza garras de energía.
BOSS_ATTACKS.puma.clawSwipe = (b, a, dt) => {
  if (a.t < 0.55) {
    const u = a.t / 0.55;
    b.clawL = b.clawR = u;
    b.eyes = u;
    b.y = approach(b.y, b.homeY - 14, 6, dt);
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    for (const name of ["clawL", "clawR"]) {
      const p = bossPoint(...b.def.points[name]);
      const ang = aimAngle(p.x, p.y, 0.5, 260);
      fireEnemyShot("pumaClaw", p.x, p.y, ang, (240 + b.stage * 22) * difficultyMul());
      flashAt(p.x, p.y, 30, "cyan", 0.2);
      sparkBurst(p.x, p.y, 6, "#c8f8ff", ang, 1, [140, 300]);
    }
    if (b.stage === 3) {
      const m = bossPoint(...b.def.points.mouth);
      fireEnemyShot("pumaClaw", m.x, m.y, aimAngle(m.x, m.y), 270 * difficultyMul());
    }
    b.y += 10;
    sfx("redBolt", 0.1);
    addShake(0.15);
  }
  b.y = approach(b.y, b.homeY, 4, dt);
  if (a.t > 1.1) endBossAttack(b, 0.6);
};

// Abalanzarse: se agazapa temblando (aviso) y salta hacia el jugador.
BOSS_ATTACKS.puma.lunge = (b, a, dt) => {
  const d = a.data;
  if (a.phase === 0) {
    const u = Math.min(1, a.t / 0.8);
    b.eyes = u;
    b.torch = u;
    b.y = approach(b.y, b.homeY - 28, 5, dt);
    b.jx = (Math.random() - 0.5) * 4 * u;
    b.sy = 1 - 0.05 * u;
    if (!d.growled) {
      d.growled = true;
      sfx("roar", 1);
    }
    if (u >= 1) {
      a.phase = 1;
      a.t = 0;
      d.from = { x: b.x, y: b.y };
      d.to = { x: clamp(player.x + player.vx * 0.25, 110, W - 110), y: clamp(player.y - 100, b.homeY + 60, 480) };
      b.lungeHit = false;
    }
  } else if (a.phase === 1) {
    const u = Math.min(1, a.t / 0.32);
    const p = easeInCubic(u);
    b.x = lerp(d.from.x, d.to.x, p);
    b.y = lerp(d.from.y, d.to.y, p);
    b.sy = 1 + 0.06 * u;
    d.trail = (d.trail || 0) + 1;
    if (a.t > 0.05 && d.trail % 3 === 0) afterimage(b.spr, b.x, b.y, b.def.size, b.rot, b.sx, b.sy, 0.1, 0.22, "white");
    if (u >= 1) {
      a.phase = 2;
      a.t = 0;
      addShake(0.6);
      hitStop(0.05);
      dustPuff(b.x, b.y + 90, 12, [160, 120, 80], 90);
      shockwave(b.x, b.y + 70, 20, 160, 0.5, "rgba(255, 230, 190, 0.8)", 5);
      sfx("crash", 0.2);
    }
  } else if (a.phase === 2) {
    b.sy = approach(b.sy, 1, 8, dt);
    if (a.t > 0.3) {
      a.phase = 3;
      a.t = 0;
    }
  } else {
    b.x = approach(b.x, W / 2, 2.2, dt);
    b.y = approach(b.y, b.homeY, 2.2, dt);
    if (a.t > 1.0) endBossAttack(b, 0.7);
  }
};

// Onda de rugido: anillo completo de núcleos (solo en la última fase).
BOSS_ATTACKS.puma.roarWave = (b, a, dt) => {
  if (a.t < 0.7) {
    b.eyes = b.core = a.t / 0.7;
    b.jx = (Math.random() - 0.5) * 3;
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    sfx("roar", 1);
    addShake(0.5);
    const c = bossPoint(...b.def.points.core);
    const n = scaled(20, diff.density, 10);
    const off = rand(0, TAU);
    for (let i = 0; i < n; i++) fireEnemyShot("pumaCore", c.x, c.y, off + (i / n) * TAU, 135 * difficultyMul());
    shockwave(c.x, c.y, 20, 240, 0.6, "rgba(160, 240, 255, 0.9)", 5);
  }
  if (a.phase === 1 && a.t > 1.1) {
    a.phase = 2;
    const c = bossPoint(...b.def.points.core);
    const n = scaled(20, diff.density, 10);
    const off = rand(0, TAU);
    for (let i = 0; i < n; i++) fireEnemyShot("pumaCore", c.x, c.y, off + ((i + 0.5) / n) * TAU, 120 * difficultyMul());
    sfx("bossShot", 0.1);
  }
  if (a.t > 1.8) endBossAttack(b, 0.9);
};

// --- Ave Guardiana de las Yungas ---

// Abanico de orbes desde el núcleo violeta.
BOSS_ATTACKS.yungas.orbFan = (b, a, dt) => {
  bossIdleMove(b, dt * 0.5);
  if (a.t < 0.55) {
    b.core = a.t / 0.55;
    return;
  }
  if (a.phase < 2 && a.t > 0.55 + a.phase * 0.45) {
    a.phase++;
    const c = bossPoint(...b.def.points.core);
    const n = fanCount(7 + b.stage * 2, 3);
    const base = aimAngle(c.x, c.y, a.phase === 2 ? 0.6 : 0, 170) + (a.phase === 2 ? 0.07 : 0);
    for (let i = 0; i < n; i++) fireEnemyShot("orb", c.x, c.y, base + (i - (n - 1) / 2) * 0.14, (150 + b.stage * 15) * difficultyMul());
    flashAt(c.x, c.y, 44, "purple", 0.22);
    sfx("bossShot", 0.1);
  }
  if (a.t > 1.6) endBossAttack(b, 0.7);
};

// Espiral de rayos rojos (se pueden destruir a disparos).
BOSS_ATTACKS.yungas.redSpiral = (b, a, dt) => {
  bossIdleMove(b, dt * 0.3);
  if (a.t < 0.45) {
    b.core = a.t / 0.45;
    return;
  }
  const d = a.data;
  d.acc = (d.acc || 0) + dt;
  d.ang = d.ang ?? rand(0, TAU);
  const gap = 0.08 / diff.fireRate;
  while (d.acc > gap && a.t < 0.45 + 1.5) {
    d.acc -= gap;
    d.ang += 0.33 * (b.stage === 2 ? -1 : 1);
    const c = bossPoint(...b.def.points.core);
    const arms = Math.max(1, b.stage + 1 + diff.spread);
    for (let k = 0; k < arms; k++) {
      const ang = d.ang + (k / arms) * TAU;
      fireEnemyShot("red", c.x, c.y, ang, (150 + b.stage * 12) * difficultyMul());
    }
    sfx("redBolt", 0.12);
  }
  if (a.t > 2.1) endBossAttack(b, 0.8);
};

// Invoca un enjambre desde las alas.
BOSS_ATTACKS.yungas.summon = (b, a, dt) => {
  bossIdleMove(b, dt * 0.5);
  if (a.t < 0.6) {
    b.wings = a.t / 0.6;
    return;
  }
  if (a.phase === 0) {
    a.phase = 1;
    const wl = bossPoint(...b.def.points.wingL);
    const wr = bossPoint(...b.def.points.wingR);
    spawnSwarm(scaled(4, diff.enemyCount), wl.x, wl.y, { ax: 60, vy: 40, maxY: 300, diveStart: 1.6 });
    spawnSwarm(scaled(4, diff.enemyCount), wr.x, wr.y, { ax: 60, vy: 40, maxY: 300, diveStart: 2.2 });
    flashAt(wl.x, wl.y, 40, "green", 0.3);
    flashAt(wr.x, wr.y, 40, "green", 0.3);
    sfx("swarm", 0.2);
  }
  if (a.t > 1.2) endBossAttack(b, 1.0);
};

// Lluvia de plumas desde arriba de la pantalla.
BOSS_ATTACKS.yungas.featherRain = (b, a, dt) => {
  bossIdleMove(b, dt * 0.5);
  b.wings = Math.min(1, a.t / 0.4);
  b.sx = 1 + Math.sin(a.t * 18) * 0.06;
  const d = a.data;
  d.acc = (d.acc || 0) + dt;
  const gap = 0.11 / diff.density;
  while (a.t > 0.4 && a.t < 1.9 && d.acc > gap) {
    d.acc -= gap;
    const x = rand(20, W - 20);
    fireEnemyShot("macaw", x, -20, Math.PI / 2 + rand(-0.12, 0.12), rand(160, 210) * difficultyMul());
  }
  if (a.t > 0.4 && a.t < 0.45) sfx("flap", 0.2);
  if (a.t > 2.2) endBossAttack(b, 0.8);
};

// Descargas verticales de corrupción: líneas de aviso y después el rayo.
BOSS_ATTACKS.yungas.lightning = (b, a, dt) => {
  bossIdleMove(b, dt * 0.4);
  if (a.phase === 0) {
    a.phase = 1;
    b.core = 1;
    const cols = [clamp(player.x, 30, W - 30)];
    const n = Math.max(1, (b.stage === 3 ? 3 : 2) + diff.spread);
    while (cols.length < n) {
      const x = rand(40, W - 40);
      if (cols.every((c) => Math.abs(c - x) > 70)) cols.push(x);
    }
    cols.forEach((x, i) => lightnings.push({ x, t: -i * 0.18, warn: 0.95, strike: 0.45, w: 22, struck: false }));
    sfx("warnLine", 0.3);
  }
  if (a.t > 2.0) endBossAttack(b, 0.9);
};

// Pasada rasante: sube, chilla y cruza la pantalla en picada.
BOSS_ATTACKS.yungas.swoop = (b, a, dt) => {
  const d = a.data;
  if (a.phase === 0) {
    b.wings = Math.min(1, a.t / 0.7);
    b.y = approach(b.y, 90, 4, dt);
    b.jx = (Math.random() - 0.5) * 3;
    if (!d.screeched) {
      d.screeched = true;
      sfx("screech", 0.5);
    }
    if (a.t > 0.7) {
      a.phase = 1;
      a.t = 0;
      d.side = b.x < W / 2 ? 1 : -1;
      d.p0 = { x: b.x, y: b.y };
      d.p2 = { x: W / 2 + d.side * 150, y: 110 };
      d.p1 = { x: clamp(player.x, 120, W - 120), y: Math.min(player.y, 560) };
    }
  } else if (a.phase === 1) {
    const u = Math.min(1, a.t / 1.3);
    const p = bezier2(d.p0, d.p1, d.p2, easeInOutSine(u));
    b.x = p.x;
    b.y = p.y;
    b.rot = approach(b.rot, d.side * 0.25 * Math.sin(u * Math.PI), 6, dt);
    if (Math.random() < 0.5) afterimage(b.spr, b.x, b.y, b.def.size, b.rot + b.def.facing, b.sx, b.sy, 0.15, 0.25, "white");
    if (u >= 1) {
      a.phase = 2;
      a.t = 0;
    }
  } else {
    b.rot = approach(b.rot, 0, 4, dt);
    b.x = approach(b.x, W / 2, 2, dt);
    b.y = approach(b.y, b.homeY, 2, dt);
    if (a.t > 0.9) endBossAttack(b, 0.8);
  }
};

// ---------- Ambientación (vida constante) ----------
function pumaAmbient(b, dt) {
  const breath = Math.sin(b.t * 1.6);
  if (b.state !== "dying") {
    b.sx = approach(b.sx, 1 + breath * 0.012, 8, dt);
    b.sy = approach(b.sy, 1 - breath * 0.012, 8, dt);
  }
  // Fuego celeste en las antorchas de los hombros.
  b.emitT -= dt;
  if (b.emitT <= 0 && b.visible) {
    b.emitT = 0.03;
    for (const name of ["torchL", "torchR"]) {
      const p = bossPoint(...b.def.points[name]);
      addFx({ kind: "glow", layer: "over", tex: chance(0.3) ? GLOW.white : GLOW.cyan, x: p.x + rand(-5, 5), y: p.y + rand(-2, 4),
        vx: rand(-12, 12), vy: rand(-90, -150) * (1 + b.torch), life: rand(0.25, 0.45), size: rand(3, 6) * (1 + b.torch * 0.6), drag: 0.95 });
    }
  }
}

function yungasAmbient(b, dt) {
  if (b.state !== "dying" && !(b.attack && b.attack.name === "featherRain")) {
    b.sx = approach(b.sx, 1 + Math.sin(b.t * 3.2) * 0.05, 8, dt);
    b.sy = approach(b.sy, 1 - Math.sin(b.t * 3.2) * 0.015, 8, dt);
  }
  b.emitT -= dt;
  if (b.emitT <= 0 && b.visible) {
    b.emitT = 0.06;
    const c = bossPoint(...b.def.points.core);
    addFx({ kind: "glow", layer: "over", tex: GLOW.purple, x: c.x + rand(-14, 14), y: c.y + rand(-10, 10),
      vx: rand(-20, 20), vy: rand(-30, 30), life: rand(0.3, 0.6), size: rand(3, 6), drag: 0.95 });
  }
}

// ---------- Rayos ----------
// Tres clases: los del Ave Guardiana (magenta), los de la tormenta ("storm") y las
// coladas de lava ("lava").
const LIGHTNING_LOOK = {
  boss: { glow: "magenta", spark: "#ffd0f4", band: "#ff4fc8", line: "#ff8fe0" },
  storm: { glow: "cyan", spark: "#d8f6ff", band: "#5fc8ff", line: "#b8ecff" },
  lava: { glow: "orange", spark: "#ffd08a", band: "#ff8a3a", line: "#ffc27a" }
};
const lightningLook = (l) => LIGHTNING_LOOK[l.kind || "boss"];

function updateLightnings(dt) {
  for (const l of lightnings) {
    l.t += dt;
    const lava = l.kind === "lava";
    if (l.t >= l.warn && !l.struck) {
      l.struck = true;
      sfx(lava ? "eruption" : "thunder", 0.15);
      addShake(0.4);
      if (l.kind === "storm") game.whiteout = Math.max(game.whiteout, 0.16); // relámpago
      flashAt(l.x, H - 60, 70, lightningLook(l).glow, 0.3);
      sparkBurst(l.x, H - 40, 14, lightningLook(l).spark, -Math.PI / 2, 1.6, [120, 360]);
    }
    if (l.struck && l.t < l.warn + l.strike && player.alive && Math.abs(player.x - l.x) < l.w + PLAYER_CORE + 2) {
      damagePlayer(16, l.x, player.y - 60);
    }
    if (l.struck && Math.random() < 0.6) {
      burst(l.x + rand(-10, 10), rand(0, H), 1, lightningLook(l).glow, [30, 120], [0.15, 0.3]);
      if (lava && chance(0.3)) smokePuff(l.x + rand(-20, 20), rand(0, H), 1, true, 8);
    }
  }
  for (let i = lightnings.length - 1; i >= 0; i--) {
    if (lightnings[i].t > lightnings[i].warn + lightnings[i].strike) lightnings.splice(i, 1);
  }
}

function drawLightningWarnings() {
  for (const l of lightnings) {
    if (l.t < 0 || l.struck) continue;
    const u = l.t / l.warn;
    const blink = Math.sin(l.t * 30) > 0 ? 1 : 0.45;
    const look = lightningLook(l);
    ctx.save();
    ctx.globalAlpha = 0.07 + 0.1 * u;
    ctx.fillStyle = look.band;
    ctx.fillRect(l.x - l.w, 0, l.w * 2, H);
    ctx.globalAlpha = (0.35 + 0.5 * u) * blink;
    ctx.strokeStyle = look.line;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -l.t * 120;
    ctx.beginPath();
    ctx.moveTo(l.x, 0);
    ctx.lineTo(l.x, H);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLightningStrikes() {
  // Coladas de lava: se dibujan normales (no son luz) y la textura corre hacia abajo.
  for (const l of lightnings) {
    if (!l.struck || l.kind !== "lava" || !sprites.lavaFlow) continue;
    const u = (l.t - l.warn) / l.strike;
    const a = u < 0.1 ? u / 0.1 : u > 0.8 ? (1 - u) / 0.2 : 1;
    const img = sprites.lavaFlow.img;
    const w = l.w * 2.6;
    const tileH = (img.naturalHeight || img.height) * (w / (img.naturalWidth || img.width));
    const off = ((l.t * 260) % tileH) - tileH;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    for (let y = off; y < H; y += tileH) ctx.drawImage(img, l.x - w / 2, y, w, tileH);
    ctx.restore();
  }
  additive(() => {
    for (const l of lightnings) {
      if (!l.struck) continue;
      if (l.kind === "lava") {
        const u = (l.t - l.warn) / l.strike;
        glow(GLOW.orange, l.x, H - 30, 90, (1 - u) * 0.7);
        continue;
      }
      const u = (l.t - l.warn) / l.strike;
      const a = u < 0.15 ? 1 : 1 - (u - 0.15) / 0.85;
      const w = 64 + Math.sin(l.t * 60) * 8;
      const storm = l.kind === "storm";
      const spr = storm ? colorSprite(sprites.lightning, "#8fdcff", 0.85) : sprites.lightning;
      if (spr) {
        ctx.globalAlpha = a;
        ctx.drawImage(spr.img, l.x - w / 2 + rand(-3, 3), -10, w, H + 20);
        ctx.globalAlpha = 1;
      }
      glow(GLOW[lightningLook(l).glow], l.x, H - 30, 80, a * 0.8);
      glow(GLOW.white, l.x, H - 30, 30, a);
    }
  });
}

// ---------- Muerte del jefe ----------
function startBossDeath() {
  const b = boss;
  b.state = "dying";
  b.st = 0;
  b.hittable = false;
  b.attack = null;
  lightnings.length = 0;
  for (const s of enemyShots) {
    if (!s.dead) {
      s.dead = true;
      burst(s.x, s.y, 3, "white", [30, 100], [0.1, 0.25]);
    }
  }
  for (const e of enemies) if (!e.dead && !e.untargetable) killEnemy(e);
  game.slowmo = b.def.minor ? 0.5 : 0.9;
  hitStop(0.15);
  addShake(0.9);
  sfx("bossPhase", 0.5);
  addScore(b.def.minor ? 800 : 1500, b.x, b.y, false);
}

function updateBossDeath(b, dt) {
  b.jx = (Math.random() - 0.5) * 8;
  b.explodeT -= dt;
  if (b.def.minor) {
    // Jefes de pantalla: se purifican más rápido que los grandes.
    if (b.explodeT <= 0 && b.st < 1.1) {
      b.explodeT = rand(0.1, 0.18);
      const c = pick(bossCircles());
      explosion(c.x + rand(-c.r, c.r) * 0.6, c.y + rand(-c.r, c.r) * 0.6, rand(0.7, 1.1), pick(["white", "cyan"]));
      sfx("explosion", 0.08);
      b.flash = 0.06;
    }
    if (b.st >= 1.1 && b.visible) {
      b.visible = false;
      purifyEffect(b.spr, b.x, b.y, b.def.size, b.rot + b.def.facing, b.sx, b.sy, true);
      spiritRise(b.x, b.y, 80);
      shockwave(b.x, b.y, 20, 300, 0.7, "rgba(255, 255, 255, 0.9)", 5);
      burst(b.x, b.y, 40, b.def.aura, [80, 360], [0.4, 0.9], [4, 9]);
      shards(b.x, b.y, 18, ["#c9b48a", "#8f7a55", "#58e0f0", "#e0a060"], [80, 300]);
      sfx("destroyHeavy", 0.1);
      sfx("victory", 1);
      game.whiteout = 0.4;
    }
    if (b.st >= 2.3) {
      boss = null;
      stageCleared();
    }
    return;
  }
  if (b.explodeT <= 0 && b.st < 2.3) {
    b.explodeT = rand(0.08, 0.16);
    const c = pick(bossCircles());
    explosion(c.x + rand(-c.r, c.r) * 0.7, c.y + rand(-c.r, c.r) * 0.7, rand(0.8, 1.4), pick(["orange", "cyan", "white"]));
    sfx("explosion", 0.06);
    b.flash = 0.06;
    addShake(0.15);
  }
  if (b.st >= 2.3 && b.visible) {
    b.visible = false;
    sfx("destroyHeavy", 0.1);
    sfx("victory", 1);
    addShake(1);
    flashAt(b.x, b.y, 320, "white", 0.6);
    flashAt(b.x, b.y, 220, b.def.aura, 0.8);
    shockwave(b.x, b.y, 30, 600, 1.1, "rgba(255, 255, 255, 0.95)", 8);
    shockwave(b.x, b.y, 20, 420, 0.9, "rgba(170, 240, 255, 0.9)", 5);
    burst(b.x, b.y, 80, "cyan", [80, 480], [0.4, 1.0], [4, 10]);
    burst(b.x, b.y, 40, "white", [60, 300], [0.3, 0.8], [4, 9]);
    shards(b.x, b.y, 40, ["#c9b48a", "#8f7a55", "#58e0f0", "#e0a060"], [100, 380]);
    spiritRise(b.x, b.y - 20, 110);
    later(0.25, () => spiritRise(b.x - 70, b.y + 10, 60));
    later(0.4, () => spiritRise(b.x + 70, b.y + 10, 60));
    game.whiteout = 0.7;
  }
  if (b.st >= 3.6) {
    boss = null;
    stageCleared();
  }
}

// ---------- Dibujo ----------
function drawBossShadow() {
  const b = boss;
  if (!b) return;
  if (BOSS_DRAW_UNDER[b.kind]) BOSS_DRAW_UNDER[b.kind](b);
  if (!b.visible) return;
  const off = b.def.shadowOffset || [18, 32];
  drawSpr(b.spr, b.x + off[0], b.y + off[1], b.def.size * 0.9 * (b.scale ?? 1), b.rot + b.def.facing, b.sx, b.sy, 0.32 * (b.alpha ?? 1), "shadow");
}

function drawBoss() {
  const b = boss;
  if (!b || !b.visible) return;
  const x = b.x + b.jx;
  const y = b.y;
  const rot = b.rot + b.def.facing;
  const size = b.def.size * (b.scale ?? 1);
  const alpha = b.alpha ?? 1;
  // Aura según la fase.
  additive(() => {
    const color = b.stage === 3 ? "red" : b.def.aura;
    const a = (b.stage === 1 ? 0.18 : b.stage === 2 ? 0.28 : 0.4) * (0.8 + 0.2 * Math.sin(b.t * 4)) * alpha;
    glow(GLOW[color], x, y, size * 0.62, a);
  });
  drawSpr(b.spr, x, y, size, rot, b.sx, b.sy, alpha);
  if (b.flash > 0) drawSpr(b.spr, x, y, size, rot, b.sx, b.sy, Math.min(1, b.flash / 0.07) * 0.7, "white");
  if (b.stage === 3 && b.state !== "dying") {
    // Tinte rojizo pulsante en la última fase.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    drawSpr(b.spr, x, y, size, rot, b.sx, b.sy, 0.1 + 0.08 * Math.sin(b.t * 6), "white");
    ctx.restore();
  }
  // Brillos de aviso.
  const P = b.def.points;
  const pulse = 0.8 + 0.2 * Math.sin(b.t * 30);
  additive(() => {
    const glowAt = (pt, amount, color, r) => {
      if (!pt || amount <= 0.02) return;
      const p = bossPoint(pt[0], pt[1]);
      glow(GLOW[color], p.x, p.y, r * (0.5 + amount) * pulse, amount);
      glow(GLOW.white, p.x, p.y, r * 0.35 * amount, amount);
    };
    const eyeColor = b.stage === 3 ? "red" : b.def.eyeColor || "cyan";
    for (const e of P.eyes || []) glowAt(e, b.eyes, eyeColor, 14);
    glowAt(P.core, b.core, b.def.coreColor || "cyan", 34);
    glowAt(P.fistL, b.fists, "orange", 32);
    glowAt(P.fistR, b.fists, "orange", 32);
    glowAt(P.vent, b.vent, "orange", 34);
    glowAt(P.clawL, b.clawL, "cyan", 30);
    glowAt(P.clawR, b.clawR, "cyan", 30);
    glowAt(P.torchL, b.torch, "cyan", 24);
    glowAt(P.torchR, b.torch, "cyan", 24);
    glowAt(P.wingL, b.wings, "green", 30);
    glowAt(P.wingR, b.wings, "green", 30);
  });
}
