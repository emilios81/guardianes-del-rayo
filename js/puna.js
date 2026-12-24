"use strict";
// Episodio 3: la Puna de Catamarca.
// Salar -> vega y laguna -> Campo de Piedra Pómez -> caldera del volcán.
// Enemigos: tropillas de vicuñas, suris que ponen huevos, parinas en fila,
// tuco-tucos que asoman de sus cuevas y caravanas de llamas. Peligros del
// ambiente: tolvaneras (remolinos que empujan la nave) y ceniza volcánica.
// Jefe intermedio: el Cóndor. Jefe final: el Guardián del Galán.

// ---------- Imágenes derivadas ----------
function initPunaSprites() {
  // Piedra pómez: las piedras sagradas del Puma, más claras.
  for (let i = 1; i <= 15; i++) {
    const t = tintedSpriteObj(`pumaRain${i}`, "#efe4d6", 0.5);
    if (t) sprites[`pumice${i}`] = t;
  }
}

// ---------- Sonidos ----------
Object.assign(SFX, {
  relincho() {
    tone(1700, 2500, 0.1, "triangle", 0.05);
    tone(2500, 1800, 0.14, "triangle", 0.04, 0.09);
    tone(1800, 2400, 0.1, "triangle", 0.035, 0.2);
  },
  whoosh() {
    noise(1.0, 0.13, 250, 1500, 0, "bandpass", 0.7);
  },
  crack() {
    zap(1500, 600, 0.07, 0.07, 0, "square");
    noise(0.1, 0.08, 3200, 1200, 0.02, "highpass", 1);
  },
  spit() {
    noise(0.14, 0.07, 1600, 500, 0, "bandpass", 3);
    tone(320, 160, 0.09, "sine", 0.04);
  },
  pop() {
    tone(420, 240, 0.08, "sine", 0.05);
  },
  rumble() {
    zap(62, 36, 1.4, 0.2, 0, "sawtooth");
    noise(1.4, 0.22, 320, 60, 0, "lowpass", 0.8);
  },
  eruption() {
    duckMusic(0.1, 500);
    zap(84, 30, 0.8, 0.22, 0, "sawtooth");
    noise(0.9, 0.26, 900, 80, 0, "lowpass", 0.7);
    noise(0.4, 0.09, 5000, 2200, 0.1, "highpass", 1);
  },
  gust() {
    noise(0.7, 0.14, 300, 1400, 0, "bandpass", 0.6);
  }
});

// ---------- Enemigos y proyectiles ----------
Object.assign(ENEMY_DEFS, {
  vicuna: { sprite: "vicuna", size: 64, hp: 2, points: 40, contact: 12, facing: 0, turn: Infinity, charge: 1.5, drop: 0.02, hit: [0.34, 0.42], eyes: [[-1.4, 20.6], [1.4, 20.6]] },
  suri: { sprite: "suri", size: 66, hp: 3, points: 60, contact: 14, facing: 0, turn: Infinity, charge: 2.5, drop: 0.06, hit: [0.28, 0.42], eyes: [[-1, 25], [1, 25]] },
  huevo: { sprite: "suriEgg", size: 34, hp: 2, points: 15, contact: 0, facing: 0, turn: 0, charge: 1, drop: 0, hit: [0.44, 0.44], ground: true, noContact: true, noSpirit: true, noRevenge: true, eyes: [[0, 0]] },
  parina: { sprite: "parina", size: 64, hp: 1, points: 30, contact: 12, facing: 0, turn: Infinity, charge: 1.5, drop: 0.02, hit: [0.3, 0.3], eyes: [[0, 26]], teleColor: "magenta" },
  tuco: { sprite: "tuco", size: 60, hp: 3, points: 55, contact: 0, facing: 0, turn: 0, charge: 2.5, drop: 0.07, hit: [0.4, 0.4], eyes: [[-2.7, 7.3], [2.8, 7.3]], ground: true, noContact: true },
  llama: { sprite: "llama", size: 64, hp: 2, points: 40, contact: 12, facing: 0, turn: Infinity, charge: 2, drop: 0.04, hit: [0.36, 0.42], eyes: [[-1.4, 22], [1.4, 22]], mouth: [0, 27], ground: true, noContact: true, teleColor: "green" }
});

Object.assign(SHOT_KINDS, {
  salt: { sprite: "saltShot", size: 26, r: 5, dmg: 11, glow: "magenta", glowR: 15 },
  spit: { sprite: "spitShot", size: 26, r: 6, dmg: 10, glow: "green", glowR: 15 },
  pumice: { randomFrame: Array.from({ length: 15 }, (_, i) => `pumice${i + 1}`), size: 24, r: 6, dmg: 11, glow: "orange", glowR: 14, spin: 2.4 },
  lavaBomb: { sprite: "lavaBomb", size: 36, r: 10, dmg: 16, glow: "orange", glowR: 26, spin: 1.6, destructible: true, hp: 2 },
  ember: { size: 0, r: 5, dmg: 10, glow: "orange", glowR: 13 },
  shell: { size: 0, r: 5, dmg: 9, glow: "cyan", glowR: 13 },
  feather: { sprite: "featherShot", size: 30, r: 6, dmg: 12, glow: "white", glowR: 15 }
});

// VICUÑAS: galopan en tropilla cruzando en diagonal. Si una recibe un golpe,
// toda la tropilla se asusta (relincho de alarma) y cambia de rumbo junta.
function newHerd(side) {
  const fromLeft = side < 0;
  const dir = fromLeft ? rand(0.5, 0.8) : Math.PI - rand(0.5, 0.8);
  return { x: fromLeft ? -70 : W + 70, y: rand(20, 150), dir, targetDir: dir, startled: 0, upd: -1, seed: rand(0, 10) };
}

function updateHerd(h, dt) {
  if (h.upd === game.time) return;
  h.upd = game.time;
  h.startled = Math.max(0, h.startled - dt);
  h.dir = approachAngle(h.dir, h.targetDir + Math.sin(game.time * 1.3 + h.seed) * 0.12, 3, dt);
  const sp = (h.startled > 0 ? 285 : 165) * diff.attackSpeed;
  h.x += Math.cos(h.dir) * sp * dt;
  h.y += Math.sin(h.dir) * sp * dt;
}

function herdSlot(h, f, s) {
  const c = Math.cos(h.dir);
  const n = Math.sin(h.dir);
  return { x: h.x + c * f - n * s, y: h.y + n * f + c * s };
}

function startleHerd(h) {
  if (h.startled > 0) return;
  h.startled = 1.8;
  let dir = Math.PI - h.dir;                  // rebota hacia la otra diagonal
  if (Math.sin(dir) < 0.35) dir = Math.atan2(0.8, Math.cos(dir) * 0.6);
  h.targetDir = dir;
  sfx("relincho", 0.4);
}

BEHAVIOR.vicuna = {
  init(e, o) {
    const h = o.herd;
    e.data = { herd: h, f: o.f, s: o.s, phase: rand(0, TAU), dustT: rand(0, 0.3) };
    e.onDamage = () => startleHerd(h);
    const p = herdSlot(h, o.f, o.s);
    e.x = p.x;
    e.y = p.y;
    e.rot = h.dir - Math.PI / 2;
  },
  update(e, dt) {
    const d = e.data;
    updateHerd(d.herd, dt);
    const p = herdSlot(d.herd, d.f, d.s);
    e.x = approach(e.x, p.x, 5, dt);
    e.y = approach(e.y, p.y, 5, dt);
    const g = Math.abs(Math.sin(e.t * 13 + d.phase));
    e.sy = 1 + g * 0.08;
    e.sx = 1 - g * 0.04;
    e.bobY = g * 2.2;
    d.dustT -= dt;
    if (d.dustT <= 0) {
      d.dustT = rand(0.18, 0.32);
      dustPuff(e.x + rand(-6, 6), e.y + rand(-4, 12), 1, [196, 176, 150], 14);
    }
  }
};

// SURI: corre en zigzag, cambiando de dirección de golpe, y pone huevos que
// tiemblan y al rato estallan en un anillo de balas (se pueden romper antes).
BEHAVIOR.suri = {
  init(e) {
    e.data = { vx: (chance(0.5) ? -1 : 1) * 190, flip: rand(0.35, 0.6), eggT: 1.1, eggs: 0, maxEggs: Math.max(1, 2 + diff.spread + (game.progress > 0.5 ? 1 : 0)) };
  },
  update(e, dt) {
    const d = e.data;
    const sp = difficultyMul();
    d.flip -= dt;
    if (d.flip <= 0 || (e.x < 50 && d.vx < 0) || (e.x > W - 50 && d.vx > 0)) {
      d.vx = -d.vx;
      d.flip = rand(0.35, 0.6);
      dustPuff(e.x, e.y + 10, 3, [196, 176, 150], 24);
    }
    e.x += d.vx * sp * dt;
    e.y += 150 * sp * dt;
    e.bobY = Math.abs(Math.sin(e.t * 16)) * 1.8;
    e.sx = 1 + Math.sin(e.t * 16) * 0.05;
    if (canAttack() && e.y > 40 && e.y < H * 0.62 && d.eggs < d.maxEggs) {
      d.eggT -= dt;
      e.telePts = [[0, -26]];
      e.tele = d.eggT < 0.3 ? 1 - d.eggT / 0.3 : 0;
      if (d.eggT <= 0) {
        const p = enemyPoint(e, 0, -26);
        spawnEnemy("huevo", { x: p.x, y: p.y });
        sfx("pop", 0.1);
        d.eggs++;
        d.eggT = 1.4 / diff.fireRate;
        e.tele = 0;
      }
    } else {
      e.tele = 0;
    }
  }
};

BEHAVIOR.huevo = {
  init(e) {
    e.data = { fuse: 1.9 };
    e.autoFace = false;
    e.rot = rand(-0.3, 0.3);
    e.sx = e.sy = 0.4;
  },
  update(e, dt) {
    e.y += world.groundV * dt;
    const s = approach(e.sx, 1, 12, dt);
    e.sx = e.sy = s;
    const u = Math.min(1, e.t / e.data.fuse);
    e.tele = u;
    e.jx = Math.sin(e.t * (18 + u * 30)) * u * 2.2;
    e.rot = Math.sin(e.t * 20) * 0.25 * u;
    if (u >= 1) {
      e.dead = true;
      if (!canAttack()) return;
      const n = scaled(8, diff.density, 5);
      const off = rand(0, TAU);
      for (let i = 0; i < n; i++) fireEnemyShot("shell", e.x, e.y, off + (i / n) * TAU, 120 * difficultyMul());
      flashAt(e.x, e.y, 26, "cyan", 0.2);
      shards(e.x, e.y, 8, ["#d8d6b0", "#bdb98e", "#8ff5ea"], [60, 180]);
      sfx("crack", 0.1);
    }
  }
};

// PARINAS: vuelan en fila india siguiendo el mismo camino, como una cinta
// rosada que ondula; cada una tira cristales de sal al pasar por el centro.
function parinaPath(f, t) {
  const tt = Math.max(0, t);
  let x;
  let y;
  let dx;
  let dy;
  if (f.path === "down") {
    x = f.x0 + Math.sin(tt * f.w + f.ph) * f.A;
    y = -70 + tt * f.v;
    dx = Math.cos(tt * f.w + f.ph) * f.A * f.w;
    dy = f.v;
  } else {
    const dirX = f.side < 0 ? 1 : -1;
    x = (f.side < 0 ? -70 : W + 70) + dirX * tt * f.v;
    y = f.y0 + Math.sin(tt * f.w + f.ph) * f.A;
    dx = dirX * f.v;
    dy = Math.cos(tt * f.w + f.ph) * f.A * f.w;
  }
  return { x, y, a: Math.atan2(dy, dx) };
}

BEHAVIOR.parina = {
  init(e, o) {
    const f = o.flock;
    e.data = { f, idx: o.idx, shots: 0, cool: 0 };
    const p = parinaPath(f, -o.idx * f.gap);
    e.x = p.x;
    e.y = p.y;
    e.rot = p.a - Math.PI / 2;
  },
  update(e, dt) {
    const d = e.data;
    const f = d.f;
    const tt = e.t - d.idx * f.gap;
    const p = parinaPath(f, tt);
    e.x = p.x;
    e.y = p.y;
    e.sx = 1 + Math.sin(e.t * 9 + d.idx) * 0.1;
    if (tt > f.dur) e.escaped = true;
    const inMiddle = f.path === "down" ? e.y > 150 && e.y < 330 : Math.abs(e.x - W / 2) < 110 && e.y > 40;
    const maxShots = diff.fireRate > 1.2 ? 2 : 1;
    if (canAttack() && inMiddle && d.shots < maxShots && tt > 0) {
      d.cool -= dt;
      e.tele = Math.min(1, e.tele + dt / 0.25);
      if (d.cool <= 0 && e.tele >= 1) {
        const m = enemyPoint(e, 0, 26);
        fireEnemyShot("salt", m.x, m.y, aimAngle(m.x, m.y, 0.3, 190), 190 * difficultyMul());
        sfx("enemyShot", 0.1);
        d.shots++;
        d.cool = 0.45;
        e.tele = 0;
      }
    } else {
      e.tele = approach(e.tele, 0, 8, dt);
    }
  }
};

// TUCO-TUCO: enemigo de suelo. La tierra tiembla (aviso), asoma de la cueva,
// dispara piedritas y se vuelve a esconder. Escondido no se lo puede dañar.
BEHAVIOR.tuco = {
  init(e, o) {
    e.data = { hidden: o.delay ?? 1.0, cycles: 0, maxCycles: 3, fired: 0, burrowRot: rand(-0.4, 0.4), shake: 0 };
    e.state = "hidden";
    e.untargetable = true;
    e.autoFace = false;
    e.pop = 0;
  },
  update(e, dt) {
    const d = e.data;
    e.y += world.groundV * dt;
    e.rot = approachAngle(e.rot, clamp(angleDiff(Math.PI / 2, aimAngle(e.x, e.y)), -0.5, 0.5), 5, dt);
    const inView = e.y > 40 && e.y < H - 90;
    if (e.state === "hidden") {
      // Con el jefe final en pantalla, los tuco-tucos escondidos se quedan en sus cuevas.
      if (boss && !boss.def.midboss) {
        e.escaped = true;
        return;
      }
      e.untargetable = true;
      e.pop = approach(e.pop, 0, 14, dt);
      e.tele = 0;
      const left = d.hidden - e.st;
      const coming = d.cycles < d.maxCycles && inView && canAttack();
      d.shake = coming && left < 0.7 ? (0.7 - left) / 0.7 : 0;
      if (d.shake > 0 && chance(0.3)) dustPuff(e.x + rand(-18, 18), e.y + rand(-14, 14), 1, [150, 110, 72], 20);
      if (coming && left <= 0) {
        setState(e, "up");
        e.untargetable = false;
        d.fired = 0;
        sfx("pop", 0.1);
        dustPuff(e.x, e.y, 6);
      }
    } else if (e.state === "up") {
      d.shake = 0;
      e.pop = approach(e.pop, 1, 16, dt);
      const bursts = diff.fireRate > 1 ? 2 : 1;
      if (canAttack()) {
        e.tele = d.fired === 0 ? Math.min(1, e.st / 0.35) : 0;
        if ((d.fired === 0 && e.st >= 0.35) || (bursts > 1 && d.fired === 1 && e.st >= 0.8)) {
          const m = enemyPoint(e, 0, 12);
          const a = aimAngle(m.x, m.y);
          const side = fanSides(1);
          for (let i = -side; i <= side; i++) fireEnemyShot("pumice", m.x, m.y, a + i * 0.24, 150 * difficultyMul());
          sfx("enemyShot", 0.1);
          d.fired++;
        }
      }
      if (e.st >= 1.25) setState(e, "down");
    } else if (e.state === "down") {
      e.pop = approach(e.pop, 0, 14, dt);
      e.tele = 0;
      if (e.st >= 0.25) {
        setState(e, "hidden");
        e.untargetable = true;
        d.cycles++;
        d.hidden = rand(1.1, 1.8);
      }
    }
  },
  draw(e) {
    const shake = e.data.shake * 2.2;
    drawSpr(sprites.tucoCueva, e.x + rand(-shake, shake), e.y + 4, 60 * ENEMY_SCALE, e.data.burrowRot);
    if (e.pop > 0.02) {
      const s = lerp(0.45, 1, e.pop);
      drawSpr(e.spr, e.x, e.y - 2, e.size * s, e.rot, 1, 1, e.pop);
      if (e.flash > 0) drawSpr(e.spr, e.x, e.y - 2, e.size * s, e.rot, 1, 1, Math.min(1, e.flash / 0.09) * 0.85, "white");
      if (e.tele > 0) drawTelegraph(e);
    }
  }
};

// CARAVANA DE LLAMAS: caminan en fila siguiendo a una llama guía adornada y
// escupen cuando la nave pasa cerca. Si cae la guía, las demás se dispersan.
function updateCaravan(c, dt) {
  if (c.upd === game.time) return;
  c.upd = game.time;
  const g = world.groundV * dt;
  for (const p of c.trail) p.y += g;
  c.y += g;
  if (!c.scattered) {
    c.dir = approachAngle(c.dir, c.baseDir + Math.sin(game.time * 0.8 + c.seed) * 0.35, 1.5, dt);
    c.x += Math.cos(c.dir) * c.speed * dt;
    c.y += Math.sin(c.dir) * c.speed * dt;
  }
  if (dist(c.x, c.y, c.trail[0].x, c.trail[0].y) >= 2) c.trail.unshift({ x: c.x, y: c.y });
  if (c.trail.length > 400) c.trail.length = 400;
}

function caravanPoint(c, s) {
  let acc = 0;
  for (let i = 1; i < c.trail.length; i++) {
    const a = c.trail[i - 1];
    const b = c.trail[i];
    const seg = dist(a.x, a.y, b.x, b.y);
    if (acc + seg >= s) {
      const u = (s - acc) / (seg || 1);
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) };
    }
    acc += seg;
  }
  const last = c.trail[c.trail.length - 1];
  return { x: last.x - Math.cos(c.baseDir) * (s - acc), y: last.y - Math.sin(c.baseDir) * (s - acc) };
}

function scatterCaravan(c) {
  if (c.scattered) return;
  c.scattered = true;
  sfx("relincho", 0.4);
  for (const e of enemies) {
    if (e.dead || e.type !== "llama" || e.data.c !== c || e.data.idx === 0) continue;
    const a = Math.atan2(e.y - c.y, e.x - c.x) + rand(-0.6, 0.6);
    e.data.scatter = { x: Math.cos(a) * 170, y: Math.abs(Math.sin(a)) * 120 + 60 };
  }
}

BEHAVIOR.llama = {
  init(e, o) {
    const c = o.caravan;
    e.data = { c, idx: o.idx, spitCd: rand(1.2, 2.2), scatter: null };
    if (o.idx === 0) {
      e.guide = true;
      e.size = 74 * ENEMY_SCALE;
      e.hp = e.maxHp = e.hp * 2;
      e.onDeath = () => scatterCaravan(c);
    }
    const p = caravanPoint(c, o.idx * c.gap);
    e.x = p.x;
    e.y = p.y;
    e.rot = c.dir - Math.PI / 2;
  },
  update(e, dt) {
    const d = e.data;
    updateCaravan(d.c, dt);
    if (d.scatter) {
      e.x += d.scatter.x * dt;
      e.y += (d.scatter.y + world.groundV) * dt;
      e.tele = 0;
    } else {
      const p = caravanPoint(d.c, d.idx * d.c.gap);
      e.x = p.x;
      e.y = p.y;
      d.spitCd -= dt;
      const near = dist(e.x, e.y, player.x, player.y) < 210;
      if (canAttack() && near && d.spitCd <= 0.35) {
        e.tele = Math.min(1, 1 - d.spitCd / 0.35);
        if (d.spitCd <= 0) {
          const m = enemyPoint(e, 0, 27);
          fireEnemyShot("spit", m.x, m.y, aimAngle(m.x, m.y, 0.4, 175), 175 * difficultyMul());
          sfx("spit", 0.12);
          d.spitCd = 2.4 / diff.fireRate;
          e.tele = 0;
        }
      } else {
        e.tele = approach(e.tele, 0, 6, dt);
        if (d.spitCd < 0.35) d.spitCd = 0.35;
      }
    }
    e.bobY = Math.abs(Math.sin(e.t * 7 + d.idx)) * 1.3;
  },
  draw(e) {
    const x = e.x + e.jx;
    const y = e.y + e.ky - e.bobY;
    const rot = e.rot + e.def.facing;
    if (e.guide) additive(() => glow(GLOW.gold, x, y, 40, 0.35 + 0.1 * Math.sin(e.t * 4)));
    drawSpr(e.spr, x + 4, y + 7, e.size * 0.96, rot, e.sx, e.sy, 0.35, "shadow");
    drawSpr(e.spr, x, y, e.size, rot, e.sx, e.sy, e.alpha);
    if (e.flash > 0) drawSpr(e.spr, x, y, e.size, rot, e.sx, e.sy, Math.min(1, e.flash / 0.09) * 0.85, "white");
    if (e.tele > 0) drawTelegraph(e);
  }
};

// Al morir, el tuco-tuco deja su cueva vacía en el suelo.
const tucoDeath = (e) => decals.push({ sprite: "tucoCueva", x: e.x, y: e.y + 4, size: 60 * ENEMY_SCALE, rot: e.data.burrowRot });

// ---------- Oleadas ----------
Object.assign(WAVES, {
  tropilla(o) {
    const h = newHerd(o.side || (chance(0.5) ? -1 : 1));
    const slots = [];
    for (let i = 0; i < o.n; i++) {
      let f;
      let s;
      let tries = 0;
      do {
        f = rand(-40 - o.n * 18, 0);
        s = rand(-42, 42);
        tries++;
      } while (tries < 40 && slots.some((q) => Math.hypot(q.f - f, q.s - s) < 30));
      slots.push({ f, s });
      spawnEnemy("vicuna", { herd: h, f, s, drop: i === 0 ? o.drop : null });
    }
  },
  suris(o) {
    for (let i = 0; i < o.n; i++) queueEnemy(i * 1.1, "suri", { x: rand(90, W - 90), y: -50, drop: i === 0 ? o.drop : null });
  },
  parinas(o) {
    const path = o.path || "down";
    const v = (path === "down" ? 118 : 150) * diff.attackSpeed;
    const f = {
      path, v, gap: 0.3, w: path === "down" ? 1.5 : 2.2, A: path === "down" ? 110 : 55, ph: rand(0, TAU),
      x0: rand(150, W - 150), y0: rand(110, 220), side: o.side || (chance(0.5) ? -1 : 1)
    };
    f.dur = path === "down" ? (H + 150) / v : (W + 150) / v;
    for (let i = 0; i < o.n; i++) spawnEnemy("parina", { flock: f, idx: i, drop: i === o.n - 1 ? o.drop : null });
  },
  tucos(o) {
    const used = [];
    for (let i = 0; i < o.n; i++) {
      let x;
      let y;
      let tries = 0;
      do {
        x = rand(70, W - 70);
        y = rand(-30, 170);
        tries++;
      } while (tries < 40 && used.some((u) => dist(u.x, u.y, x, y) < 110));
      used.push({ x, y });
      const e = spawnEnemy("tuco", { x, y, delay: 0.6 + i * 0.7, drop: i === 0 ? o.drop : null });
      e.onDeath = tucoDeath;
    }
  },
  caravana(o) {
    const side = o.side || (chance(0.5) ? -1 : 1);
    const dir = side < 0 ? rand(0.2, 0.4) : Math.PI - rand(0.2, 0.4);
    const c = { x: side < 0 ? -50 : W + 50, y: rand(50, 170), dir, baseDir: dir, speed: 62 * diff.attackSpeed, gap: 46, trail: [], seed: rand(0, 10), scattered: false, upd: -1 };
    for (let s = 0; s <= o.n * c.gap + 60; s += 3) c.trail.push({ x: c.x - Math.cos(dir) * s, y: c.y - Math.sin(dir) * s });
    for (let i = 0; i < o.n; i++) spawnEnemy("llama", { caravan: c, idx: i, drop: i === 0 ? o.drop : null });
  },
  tolvaneras(o) {
    for (let i = 0; i < o.n; i++) {
      const side = i % 2 ? 1 : -1;
      later(i * 1.3, () => spawnTolvanera(side < 0 ? -60 : W + 60, rand(80, 320), side < 0 ? rand(70, 100) : -rand(70, 100), rand(15, 35)));
    }
  },
  condor() {
    if (!boss) startBoss("condor");
  }
});

// ---------- Peligros del ambiente ----------
const tolvaneras = [];
const ashClouds = [];
const hazard = { ashT: 0, gustT: 0, gustVX: 0, gustVY: 0 };

function spawnTolvanera(x, y, vx, vy) {
  tolvaneras.push({ x, y, vx, vy, t: 0, spin: rand(0, TAU), r: rand(38, 48), puffT: 0 });
}

function pushPlayer(dx, dy) {
  if (!player.alive || !player.controllable) return;
  player.x = clamp(player.x + dx, 26, W - 26);
  player.y = clamp(player.y + dy, 70, H - 66);
}

function startGust(vx, vy, duration) {
  hazard.gustT = duration;
  hazard.gustVX = vx;
  hazard.gustVY = vy;
  sfx("gust", 0.3);
}

function startAsh(duration) {
  hazard.ashT = Math.max(hazard.ashT, duration);
  if (ashClouds.length) return;
  for (let i = 0; i < 4; i++) {
    ashClouds.push({ x: rand(0, W), y: rand(-100, H * 0.7), vx: rand(-18, 18), vy: rand(20, 40), scale: rand(1.1, 1.6), flip: chance(0.5) });
  }
}

function updateHazards(dt) {
  for (const d of tolvaneras) {
    d.t += dt;
    d.spin += dt * 5;
    d.x += (d.vx + Math.sin(d.t * 1.7) * 40) * dt;
    d.y += (d.vy + world.groundV * 0.5) * dt;
    const dx = player.x - d.x;
    const dy = player.y - d.y;
    const dd = Math.hypot(dx, dy);
    const reach = d.r * 1.9;
    if (dd < reach && dd > 1) {
      const k = 1 - dd / reach;
      const f = 190 * k * dt;
      pushPlayer(((-dy / dd) * 0.85 + (dx / dd) * 0.45) * f, ((dx / dd) * 0.85 + (dy / dd) * 0.45) * f);
    }
    d.puffT -= dt;
    if (d.puffT <= 0) {
      d.puffT = 0.07;
      const a = rand(0, TAU);
      dustPuff(d.x + Math.cos(a) * d.r * 0.8, d.y + Math.sin(a) * d.r * 0.6, 1, [205, 180, 140], 18);
    }
  }
  for (let i = tolvaneras.length - 1; i >= 0; i--) {
    const d = tolvaneras[i];
    if (d.t > 1 && (d.x < -140 || d.x > W + 140 || d.y > H + 140)) tolvaneras.splice(i, 1);
  }

  if (hazard.gustT > 0) {
    hazard.gustT -= dt;
    const k = Math.min(1, hazard.gustT / 0.3);
    pushPlayer(hazard.gustVX * k * dt, hazard.gustVY * k * dt);
    if (chance(0.8)) {
      addFx({ kind: "spark", layer: "over", color: "rgba(240, 240, 255, 0.7)", x: rand(0, W), y: rand(0, H * 0.7),
        vx: hazard.gustVX * 2.4, vy: hazard.gustVY * 2.4 + 200, life: 0.3, size: 1.2, len: 0.08 });
    }
  }

  if (hazard.ashT > 0) {
    hazard.ashT -= dt;
    for (const c of ashClouds) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > H + 200) {
        c.y = -200;
        c.x = rand(0, W);
      }
    }
    if (chance(0.4)) addFx({ kind: "glow", layer: "over", tex: GLOW.orange, x: rand(0, W), y: rand(0, H), vx: rand(-10, 10), vy: rand(-40, -10), life: rand(0.5, 1), size: rand(1.5, 3) });
  } else if (ashClouds.length) {
    ashClouds.length = 0;
  }

  // Bombas de lava: se frenan en el aire y al rato estallan en brasas.
  for (const s of enemyShots) {
    if (s.dead) continue;
    if (s.decel) {
      const k = Math.pow(s.decel, dt);
      s.vx *= k;
      s.vy *= k;
    }
    if (s.fuse !== undefined && s.t >= s.fuse) {
      s.dead = true;
      const n = scaled(8, diff.density, 5);
      const off = rand(0, TAU);
      for (let i = 0; i < n; i++) fireEnemyShot("ember", s.x, s.y, off + (i / n) * TAU, 125 * difficultyMul());
      explosion(s.x, s.y, 0.9, "orange");
      sfx("explosion", 0.05);
    }
  }
}

function clearHazards() {
  tolvaneras.length = 0;
  ashClouds.length = 0;
  hazard.ashT = 0;
  hazard.gustT = 0;
}

let ashCanvas = null;
function drawAsh() {
  if (!ashClouds.length) return;
  if (!ashCanvas) ashCanvas = softMistCanvas("#4a4541", 0.85);
  if (!ashCanvas) return;
  const a = Math.min(1, hazard.ashT / 1.2, 1) * 0.5;
  for (const c of ashClouds) {
    const w = ashCanvas.width * c.scale;
    const h = ashCanvas.height * c.scale;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(c.x, c.y);
    if (c.flip) ctx.scale(-1, 1);
    ctx.drawImage(ashCanvas, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

function drawHazards() {
  for (const d of tolvaneras) {
    const fade = Math.min(1, d.t / 0.6);
    ctx.save();
    ctx.translate(d.x, d.y);
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 16; i++) {
        const u = i / 16;
        const ang = d.spin + (arm * TAU) / 3 + u * 5.5;
        const rr = d.r * (0.15 + u * 0.95);
        ctx.globalAlpha = (1 - u) * 0.34 * fade;
        ctx.fillStyle = u < 0.4 ? "#e0cba4" : "#c8ad84";
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.75, 3 + u * 7, 0, TAU);
        ctx.fill();
      }
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, d.r * 0.6);
    g.addColorStop(0, `rgba(235, 215, 180, ${0.45 * fade})`);
    g.addColorStop(1, "rgba(235, 215, 180, 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, d.r * 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- Cóndor (jefe intermedio) ----------
BOSS_DEFS.condor = {
  name: "Cóndor de la Puna", sprite: "bossCondor", size: 230, hp: 150, facing: 0, homeY: 175,
  aura: "white", eyeColor: "red", coreColor: "cyan", midboss: true, stay: 32, shadowOffset: [46, 96],
  circles: [[0, 0, 30], [0, 62, 17], [0, -72, 18], [-55, -5, 24], [55, -5, 24], [-92, -8, 18], [92, -8, 18]],
  points: { eyes: [[-5, 76], [5, 76]], core: [0, -1], beak: [0, 94], wingL: [-78, -6], wingR: [78, -6] }
};

BOSS_STATES.condor = (b, dt) => {
  if (b.state === "intro") {
    if (!b.data) b.data = { phase: "shadow", shadowY: H + 280 };
    const d = b.data;
    if (d.phase === "shadow") {
      // Primero cruza su sombra gigante: está volando muy alto.
      b.visible = false;
      b.hittable = false;
      d.shadowY -= 480 * dt;
      if (!d.whoosh) {
        d.whoosh = true;
        sfx("whoosh", 1);
        later(0.7, () => sfx("screech", 0.5));
      }
      if (d.shadowY < -300) {
        d.phase = "descend";
        b.visible = true;
        b.x = W / 2;
        b.y = -200;
        b.st = 0;
      }
      return true;
    }
    const u = Math.min(1, b.st / 1.8);
    b.y = lerp(-200, b.homeY, easeOutCubic(u));
    b.x = W / 2 + Math.sin(b.t * 0.6) * 40;
    b.sx = 1 + Math.sin(b.t * 5) * 0.08;
    if (u >= 1) {
      b.state = "roar";
      b.st = 0;
      sfx("screech", 1);
      addShake(0.4);
      shockwave(b.x, b.y, 30, 300, 0.7, "rgba(255, 255, 255, 0.8)", 5);
    }
    return true;
  }
  if (b.state === "fight" && !b.attack && b.t > b.def.stay + 6) {
    b.state = "leave";
    b.st = 0;
    b.hittable = false;
    sfx("screech", 1);
  }
  if (b.state === "leave") {
    b.y -= 280 * dt;
    b.sx = 1 + Math.sin(b.t * 9) * 0.1;
    if (b.y < -260) boss = null;
    return true;
  }
  return false;
};

BOSS_DRAW_UNDER.condor = (b) => {
  if (b.state !== "intro" || !b.data || b.data.phase !== "shadow" || !b.spr) return;
  const x = W / 2 + Math.sin(b.t * 0.8) * 60;
  drawSpr(b.spr, x, b.data.shadowY, b.def.size * 1.7, Math.sin(b.t) * 0.08, 1, 1, 0.6, "shadow");
};

BOSS_AMBIENT.condor = (b, dt) => {
  if (b.state !== "dying" && !(b.attack && b.attack.name === "aletazo")) {
    b.sx = approach(b.sx, 1 + Math.max(0, Math.sin(b.t * 2.4)) * 0.05, 6, dt);
  }
  if (b.visible && chance(0.05)) {
    const p = bossPoint(rand(-90, 90), rand(-20, 10));
    addFx({ kind: "shard", layer: "mid", color: pick(["#1c1c22", "#e8e8ec"]), x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(30, 70), life: 1.2, size: 3, rot: rand(0, TAU), spin: rand(-3, 3), drag: 0.98, grav: 10 });
  }
};

BOSS_IDLE.condor = (b, dt) => {
  b.x = approach(b.x, W / 2 + Math.sin(b.t * 0.6) * 125, 2.5, dt);
  b.y = approach(b.y, b.homeY + Math.sin(b.t * 1.2) * 28, 2.5, dt);
  b.rot = approach(b.rot, Math.cos(b.t * 0.6) * 0.2, 3, dt);
};

BOSS_POOLS.condor = (b) => [["plumas", 3], ["aletazo", 2], ["picada", b.stage >= 2 ? 3 : 1]];

BOSS_ATTACKS.condor = {
  // Abanico de plumas desde el pico (aviso: se encienden las alas y el núcleo).
  plumas(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    if (a.t < 0.55) {
      b.wings = b.core = a.t / 0.55;
      return;
    }
    if (a.phase < 2 && a.t > 0.55 + a.phase * 0.35) {
      a.phase++;
      const m = bossPoint(...b.def.points.beak);
      const n = fanCount(7, 3);
      const base = aimAngle(m.x, m.y) + (a.phase === 2 ? 0.075 : 0);
      for (let i = 0; i < n; i++) fireEnemyShot("feather", m.x, m.y, base + (i - (n - 1) / 2) * 0.15, 185 * difficultyMul());
      sfx("flap", 0.1);
    }
    if (a.t > 1.5) endBossAttack(b, 0.7);
  },
  // Aletazo: levanta las alas (aviso) y el viento empuja la nave; caen plumas.
  aletazo(b, a, dt) {
    if (a.phase === 0) {
      const u = Math.min(1, a.t / 0.7);
      b.sx = 1 + 0.15 * u;
      b.wings = u;
      if (u >= 1) {
        a.phase = 1;
        const side = player.x < b.x ? -1 : 1;
        startGust(side * 120, 150, 0.8);
        addShake(0.3);
        shockwave(b.x, b.y, 40, 380, 0.6, "rgba(240, 240, 255, 0.7)", 4);
        const n = scaled(8, diff.density, 4);
        for (let i = 0; i < n; i++) {
          const p = bossPoint(rand(-100, 100), rand(-10, 20));
          fireEnemyShot("feather", p.x, p.y, Math.PI / 2 + rand(-0.5, 0.5), rand(90, 140) * difficultyMul());
        }
      }
      return;
    }
    b.sx = approach(b.sx, 0.95, 6, dt);
    if (a.t > 1.6) endBossAttack(b, 0.8);
  },
  // Picada: chilla (aviso) y se tira sobre la nave; después vuelve a subir.
  picada(b, a, dt) {
    const d = a.data;
    if (a.phase === 0) {
      b.eyes = Math.min(1, a.t / 0.6);
      b.jx = (Math.random() - 0.5) * 4;
      b.sx = approach(b.sx, 0.85, 6, dt);
      if (!d.screech) {
        d.screech = true;
        sfx("screech", 0.5);
      }
      if (a.t > 0.6) {
        a.phase = 1;
        a.t = 0;
        const ang = aimAngle(b.x, b.y, 0.4, 430);
        d.vx = Math.cos(ang) * 430 * difficultyMul();
        d.vy = Math.sin(ang) * 430 * difficultyMul();
      }
    } else if (a.phase === 1) {
      b.x += d.vx * dt;
      b.y += d.vy * dt;
      b.rot = approach(b.rot, clamp(-d.vx / 900, -0.4, 0.4), 6, dt);
      if (Math.random() < 0.5) afterimage(b.spr, b.x, b.y, b.def.size, b.rot, b.sx, b.sy, 0.12, 0.2, "white");
      if (a.t > 0.85 || b.y > player.y + 40) {
        a.phase = 2;
        a.t = 0;
      }
    } else {
      b.sx = approach(b.sx, 1, 4, dt);
      b.x = approach(b.x, W / 2, 2, dt);
      b.y = approach(b.y, b.homeY, 2.2, dt);
      b.rot = approach(b.rot, 0, 3, dt);
      if (a.t > 1.2) endBossAttack(b, 0.7);
    }
  }
};

// ---------- Guardián del Galán (jefe final) ----------
BOSS_DEFS.galan = {
  name: "Guardián del Galán", sprite: "bossGalan", size: 270, hp: 380, facing: 0, homeY: 150,
  aura: "orange", eyeColor: "orange", coreColor: "cyan", shadowOffset: [10, 18],
  circles: [[0, -66, 36], [0, 0, 56], [0, 72, 44], [-86, -6, 38], [86, -6, 38], [-106, 18, 28], [106, 18, 28]],
  points: { eyes: [[-9, -61], [9, -61]], core: [0, 3], fistL: [-106, 16], fistR: [106, 16], vent: [0, -122], crater: [0, 70] }
};

BOSS_STATES.galan = (b, dt) => {
  if (b.state !== "intro") return false;
  // Emerge de la caldera: sube, crece y aparece entre temblores.
  if (!b.data) {
    b.data = {};
    sfx("rumble", 1);
  }
  const u = Math.min(1, b.st / 3.2);
  b.x = W / 2;
  b.y = lerp(b.homeY + 50, b.homeY, easeOutCubic(u));
  b.scale = lerp(0.55, 1, easeOutCubic(u));
  b.alpha = Math.min(1, u * 1.6);
  b.jx = (Math.random() - 0.5) * 5 * (1 - u);
  camera.trauma = Math.max(camera.trauma, 0.35 * (1 - u));
  if (chance(0.5)) {
    const p = bossPoint(rand(-120, 120), rand(40, 120));
    dustPuff(p.x, p.y, 1, [90, 70, 60], 30);
  }
  if (chance(0.4)) burst(b.x + rand(-80, 80), b.y + rand(20, 90), 1, "orange", [40, 140], [0.4, 0.8]);
  if (u >= 1) {
    b.scale = 1;
    b.alpha = 1;
    b.state = "roar";
    b.st = 0;
    sfx("roar", 1);
    sfx("eruption", 0.5);
    addShake(0.8);
    shockwave(b.x, b.y, 40, 420, 0.9, "rgba(255, 200, 150, 0.85)", 6);
  }
  return true;
};

BOSS_AMBIENT.galan = (b, dt) => {
  if (b.state !== "dying") {
    const breath = Math.sin(b.t * 1.2);
    b.sx = approach(b.sx, 1 + breath * 0.01, 6, dt);
    b.sy = approach(b.sy, 1 - breath * 0.012, 6, dt);
  }
  if (!b.visible) return;
  b.emitT -= dt;
  if (b.emitT <= 0) {
    b.emitT = 0.09;
    const v = bossPoint(...b.def.points.vent);
    smokePuff(v.x + rand(-10, 10), v.y, 1, true, 8);
    const c = bossPoint(...b.def.points.crater);
    addFx({ kind: "glow", layer: "over", tex: chance(0.3) ? GLOW.gold : GLOW.orange, x: c.x + rand(-40, 40), y: c.y + rand(-10, 20),
      vx: rand(-15, 15), vy: rand(-80, -30), life: rand(0.4, 0.8), size: rand(2, 4), drag: 0.97 });
  }
  // Al purificarlo, el volcán se calma y empieza a nevar.
  if (b.state === "dying" && b.st > 2.2 && !world.snow) {
    world.snow = true;
    world.ambient.length = 0;
    hazard.ashT = 0;
  }
};

BOSS_IDLE.galan = (b, dt) => {
  b.x = approach(b.x, W / 2 + Math.sin(b.t * 0.4) * 28, 2, dt);
  b.y = approach(b.y, b.homeY + Math.sin(b.t * 0.9) * 4, 2, dt);
  b.rot = approach(b.rot, Math.sin(b.t * 0.4) * 0.02, 2, dt);
};

BOSS_POOLS.galan = (b) => [
  ["pomez", 3], ["bombas", 3], ["nucleo", 2],
  ["coladas", b.stage >= 2 ? 3 : 0], ["remolinos", b.stage >= 2 && tolvaneras.length < 2 ? 2 : 0], ["erupcion", b.stage >= 3 ? 3 : 0]
];

BOSS_ATTACKS.galan = {
  // Lluvia de piedra pómez en abanico desde la chimenea (aviso: se enciende).
  pomez(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    if (a.t < 0.5) {
      b.vent = a.t / 0.5;
      return;
    }
    const waves = b.stage >= 2 ? 2 : 1;
    if (a.phase < waves && a.t > 0.5 + a.phase * 0.45) {
      a.phase++;
      const count = scaled(8 + b.stage * 3, diff.density, 5);
      const v = bossPoint(...b.def.points.vent);
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 0.16 + (i + (a.phase === 2 ? 0.5 : 0)) * ((Math.PI * 0.68) / (count - 1));
        fireEnemyShot("pumice", v.x, v.y + 30, ang, (115 + b.stage * 20) * difficultyMul(), { dmg: 10 + b.stage * 2 });
      }
      sfx("bossShot", 0.1);
    }
    if (a.t > 1.5) endBossAttack(b, 0.8);
  },
  // Bombas de lava lanzadas desde los puños: se frenan y estallan en brasas.
  bombas(b, a, dt) {
    bossIdleMove(b, dt * 0.4);
    if (a.t < 0.55) {
      b.fists = a.t / 0.55;
      return;
    }
    if (a.phase === 0) {
      a.phase = 1;
      const n = 2 + (b.stage >= 2 ? 1 : 0) + Math.max(0, diff.spread);
      for (let i = 0; i < n; i++) {
        const p = bossPoint(...b.def.points[i % 2 ? "fistR" : "fistL"]);
        const tx = clamp(player.x + rand(-80, 80), 40, W - 40);
        const ty = clamp(player.y - rand(60, 180), 200, H - 150);
        const ang = Math.atan2(ty - p.y, tx - p.x);
        fireEnemyShot("lavaBomb", p.x, p.y, ang, 230, { decel: 0.35, fuse: 1.3 + i * 0.15 });
      }
      sfx("bossShot", 0.1);
      addShake(0.2);
    }
    if (a.t > 1.4) endBossAttack(b, 0.8);
  },
  // Ráfaga del núcleo turquesa.
  nucleo(b, a, dt) {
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
      for (let i = 0; i < n; i++) fireEnemyShot("pumaCore", c.x, c.y, base + (i - (n - 1) / 2) * 0.13, (150 + b.stage * 15) * difficultyMul());
      flashAt(c.x, c.y, 50, "cyan", 0.25);
      sfx("bossShot", 0.1);
    }
    if (a.t > 1.1) endBossAttack(b, 0.7);
  },
  // Coladas de lava: líneas de aviso y después bajan ríos de lava.
  coladas(b, a, dt) {
    bossIdleMove(b, dt * 0.4);
    if (a.phase === 0) {
      a.phase = 1;
      b.vent = 1;
      const cols = [clamp(player.x, 30, W - 30)];
      const n = Math.max(1, 2 + (b.stage === 3 ? 1 : 0) + diff.spread);
      let tries = 0;
      while (cols.length < n && tries++ < 50) {
        const x = rand(40, W - 40);
        if (cols.every((c) => Math.abs(c - x) > 80)) cols.push(x);
      }
      cols.forEach((x, i) => lightnings.push({ kind: "lava", x, t: -i * 0.2, warn: 1.0, strike: 0.9, w: 24, struck: false }));
      sfx("warnLine", 0.3);
    }
    if (a.t > 2.4) endBossAttack(b, 0.8);
  },
  // Remolinos: los puños levantan dos tolvaneras.
  remolinos(b, a, dt) {
    bossIdleMove(b, dt * 0.4);
    if (a.t < 0.5) {
      b.fists = a.t / 0.5;
      return;
    }
    if (a.phase === 0) {
      a.phase = 1;
      const l = bossPoint(...b.def.points.fistL);
      const r = bossPoint(...b.def.points.fistR);
      spawnTolvanera(l.x, l.y + 30, -30, 70);
      spawnTolvanera(r.x, r.y + 30, 30, 70);
      sfx("gust", 0.3);
    }
    if (a.t > 1.2) endBossAttack(b, 1.0);
  },
  // Erupción: anillo de brasas, bombas y ceniza que tapa parte de la pantalla.
  erupcion(b, a, dt) {
    if (a.t < 0.8) {
      b.vent = b.core = b.fists = a.t / 0.8;
      b.jx = (Math.random() - 0.5) * 5;
      camera.trauma = Math.max(camera.trauma, 0.3);
      return;
    }
    if (a.phase === 0) {
      a.phase = 1;
      sfx("eruption", 0.5);
      sfx("roar", 1);
      addShake(0.8);
      const c = bossPoint(...b.def.points.crater);
      const n = scaled(24, diff.density, 12);
      const off = rand(0, TAU);
      for (let i = 0; i < n; i++) fireEnemyShot("ember", c.x, c.y, off + (i / n) * TAU, 130 * difficultyMul());
      for (let i = 0; i < 3; i++) {
        const ang = Math.PI * (0.3 + i * 0.2);
        fireEnemyShot("lavaBomb", c.x, c.y, ang, 220, { decel: 0.35, fuse: 1.4 + i * 0.2 });
      }
      explosion(c.x, c.y, 2, "orange");
      startAsh(7);
    }
    if (a.t > 2.0) endBossAttack(b, 1.0);
  }
};

// ---------- El episodio ----------
STAGES.push({
  id: "puna",
  episode: "Episodio 3",
  region: "Puna",
  subtitle: "Salares, lagunas y volcanes",
  background: "bgPuna",
  bgFilter: "saturate(0.8) brightness(0.6) contrast(1.06)",
  music: ["musica/cap 3-puna/puna.mp3", "musica/cap 2-valles y quebradas/Ascent_To_The_Sun_Temple.mp3"],
  mist: { tint: "#d9d2c8", tintAmount: 0.5, alpha: 0.14, speed: 2.6, top: true },
  ambient: "wind",
  dust: [200, 190, 175],
  accent: "#f4b8c8",
  bossTime: 66,
  boss: "galan",
  restored: "Puna restaurada",
  next: "",
  // El planeta de sal y la caldera (js/mundos.js): la costra aparece después del Cóndor.
  tube: { world: "puna", seals: [31, 41, 49], resume: 56 },
  prewarm: ["vicuna", "suri", "suriEgg", "parina", "tuco", "tucoCueva", "llama", "bossCondor"],
  filler: [["tropilla", { n: 4 }], ["tropilla", { n: 5 }], ["parinas", { n: 5, path: "down" }], ["parinas", { n: 5, path: "across" }]],
  waves: [
    [1.0, "tropilla", { n: 5, side: -1 }],
    [5.0, "suris", { n: 1 }],
    [8.0, "parinas", { n: 6, path: "down" }],
    [11.5, "tucos", { n: 3, drop: "shot" }],
    [15.0, "tropilla", { n: 6, side: 1 }],
    [18.5, "caravana", { n: 4 }],
    [22.0, "tolvaneras", { n: 1 }],
    [23.0, "parinas", { n: 7, path: "across" }],
    [28.0, "condor", {}],
    [30.0, "suris", { n: 2 }],
    [33.5, "tucos", { n: 4 }],
    [36.0, "tolvaneras", { n: 2 }],
    [37.0, "tropilla", { n: 6, side: -1 }],
    [41.0, "caravana", { n: 5, drop: "life" }],
    [45.0, "parinas", { n: 8, path: "down" }],
    [48.5, "suris", { n: 2 }],
    [51.0, "tucos", { n: 4 }],
    [54.0, "tropilla", { n: 7, side: 1 }],
    [57.0, "parinas", { n: 6, path: "across" }],
    [60.0, "tolvaneras", { n: 2 }],
    [61.0, "caravana", { n: 5 }]
  ]
});
