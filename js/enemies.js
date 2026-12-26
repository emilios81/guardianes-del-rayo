"use strict";
// Enemigos: cada especie tiene su propio comportamiento, inspirado en el
// animal real. Todos comparten: mirar hacia donde van, respirar, avisar antes
// de atacar (brillo en ojos o boca), retroceder al recibir un golpe,
// sombra en el suelo y una muerte con "purificación".

const enemies = [];
const enemyShots = [];
const spawnQueue = [];

// Tamaño de todos los enemigos comunes respecto de su "size" (dibujo, caja de
// colisión, ojos y bocas se achican juntos). Los jefes no cambian.
const ENEMY_SCALE = 0.9;

// Datos de cada tipo.
//   size: tamaño de dibujo (lado mayor de la imagen original completa)
//   hit: tamaño de la caja de colisión como fracción del dibujo visible (ancho, alto)
//   facing: PI si el dibujo mira hacia arriba (se lo da vuelta para que mire al jugador)
//   turn: cuánto puede girar (radianes); Infinity = gira libremente
//   eyes / mouth: puntos donde brilla el aviso antes de atacar (en píxeles lógicos)
const ENEMY_DEFS = {
  zorro: { sprite: "zorro", size: 58, hp: 1, points: 25, contact: 10, facing: 0, turn: Infinity, charge: 1.5, drop: 0.02, hit: [0.36, 0.4], eyes: [[-4.9, -3.2], [2.9, -3.2]] },
  lagarto: { sprite: "lagarto", size: 70, hp: 2, points: 45, contact: 12, facing: 0, turn: Infinity, charge: 2, drop: 0.03, hit: [0.4, 0.44], eyes: [[-2.5, 26], [2.5, 26]] },
  vizcacha: { sprite: "vizcacha", size: 62, hp: 3, points: 65, contact: 14, facing: 0, turn: 0.35, charge: 3, drop: 0.09, hit: [0.4, 0.42], eyes: [[-5.3, -3.3], [3.1, -3.3]], mouth: [-1, 6] },
  quirquincho: { sprite: "quirquincho", size: 78, hp: 7, points: 120, contact: 20, facing: 0, turn: 0.25, charge: 7, drop: 0.16, heavy: true, armored: true, hit: [0.42, 0.42], eyes: [[-5.4, 9.5], [3.3, 9.5]], mouth: [-1, 18] },
  serpiente: { sprite: "serpiente", size: 92, hp: 8, points: 160, contact: 18, facing: 0, turn: Infinity, charge: 5, drop: 0.14, heavy: true, hit: [0.34, 0.4] },
  bat: { sprite: "bat", size: 48, hp: 1, points: 20, contact: 14, facing: 0, turn: 0.35, charge: 1.5, drop: 0.015, hit: [0.42, 0.34], eyes: [[-2.6, 2.8], [0.8, 2.8]] },
  insect: { sprite: "insect", size: 38, hp: 1, points: 15, contact: 12, facing: Math.PI, turn: Infinity, charge: 1, drop: 0.01, hit: [0.36, 0.38], eyes: [[0, 1]], teleColor: "green" },
  beetle: { sprite: "beetle", size: 52, hp: 2, points: 35, contact: 18, facing: Math.PI, turn: Infinity, charge: 2, drop: 0.04, hit: [0.3, 0.36], eyes: [[0, 6]], teleColor: "green" },
  macaw: { sprite: "macaw", size: 68, hp: 4, points: 60, contact: 22, facing: Math.PI, turn: 0.45, charge: 4, drop: 0.09, hit: [0.42, 0.38], mouth: [1.5, 26], teleColor: "magenta" },
  eagle: { sprite: "eagle", size: 86, hp: 7, points: 110, contact: 28, facing: 0, turn: Infinity, charge: 7, drop: 0.16, heavy: true, hit: [0.4, 0.36], mouth: [-2, 30], teleColor: "purple" }
};

// Tipos de proyectil enemigo.
const SHOT_KINDS = {
  vizcacha: { frames: ["vizcachaShot1", "vizcachaShot2", "vizcachaShot3", "vizcachaShot4"], size: 26, r: 6, dmg: 12, glow: "orange", glowR: 15 },
  quirquincho: { frames: ["quirquinchoShot1", "quirquinchoShot2", "quirquinchoShot3", "quirquinchoShot4"], size: 30, r: 8, dmg: 16, glow: "orange", glowR: 20 },
  pumaClaw: { sprite: "pumaClaw", size: 46, r: 10, dmg: 14, glow: "cyan", glowR: 26 },
  pumaCore: { sprite: "pumaCore", size: 34, r: 8, dmg: 12, glow: "cyan", glowR: 22, spin: 3 },
  pumaRain: { randomFrame: Array.from({ length: 15 }, (_, i) => `pumaRain${i + 1}`), size: 26, r: 6, dmg: 11, glow: "orange", glowR: 15, spin: 2.4 },
  macaw: { sprite: "macawShot", size: 24, r: 5, dmg: 12, glow: "magenta", glowR: 16 },
  eagle: { sprite: "eagleShot", size: 28, r: 6, dmg: 14, glow: "purple", glowR: 18 },
  orb: { sprite: "orbShot", size: 24, r: 6, dmg: 12, glow: "purple", glowR: 18, spin: 4 },
  red: { sprite: "redShot", size: 30, r: 7, dmg: 9, glow: "red", glowR: 18, destructible: true, hp: 1 },
  spore: { size: 0, r: 5, dmg: 10, glow: "green", glowR: 12 },
  revenge: { size: 0, r: 5, dmg: 10, glow: "red", glowR: 14 }
};

// ---------- Creación ----------
function setState(e, state) {
  e.state = state;
  e.st = 0;
}

function spawnEnemy(type, opts = {}) {
  const def = ENEMY_DEFS[type];
  const trait = traitFor(type, opts); // variante de color (js/variantes.js)
  const spr = traitSprite(sprites[def.sprite], trait);
  const e = {
    type, def, spr, trait, size: (opts.size || def.size) * ENEMY_SCALE * ((trait && trait.grow) || 1),
    x: opts.x ?? W / 2, y: opts.y ?? -60, px: 0, py: 0,
    rot: opts.rot ?? 0, sx: 1, sy: 1, jx: 0, ky: 0, bobY: 0, height: 0, alpha: 1,
    hp: Math.max(1, Math.round(def.hp * ((trait && trait.hp) || 1) * diff.enemyHp)), t: 0, state: "enter", st: 0,
    flash: 0, tele: 0, autoFace: true, dead: false, escaped: false, data: {}, opts,
    drop: opts.drop || null, onScreen: false
  };
  e.maxHp = e.hp;
  const box = spriteBox(spr, e.size);
  e.rx = box.w * def.hit[0];
  e.ry = box.h * def.hit[1];
  BEHAVIOR[type].init(e, opts);
  e.px = e.x;
  e.py = e.y;
  enemies.push(e);
  return e;
}

function queueEnemy(delay, type, opts = {}) {
  spawnQueue.push({ at: game.stageTime + delay, type, opts });
}

function processSpawnQueue() {
  for (let i = spawnQueue.length - 1; i >= 0; i--) {
    const q = spawnQueue[i];
    if (game.stageTime >= q.at) {
      spawnQueue.splice(i, 1);
      spawnEnemy(q.type, q.opts);
    }
  }
}

// Punto del dibujo del enemigo en coordenadas de pantalla (ojos, boca...).
function enemyPoint(e, lx, ly) {
  const hs = (1 + (e.height || 0) * 0.22) * ENEMY_SCALE;
  const p = rotatePoint(lx * e.sx * hs, ly * e.sy * hs, e.rot);
  return { x: e.x + p.x, y: e.y + e.ky - e.bobY + p.y };
}

function canAttack() {
  return game.state === "play" && player.alive;
}

function difficultyMul() {
  return (1 + stageHardness(STAGES[game.stageIndex]) + game.progress * 0.15) * diff.attackSpeed;
}

function fireEnemyShot(kind, x, y, angle, speed, extra) {
  const k = SHOT_KINDS[kind];
  const s = {
    kind, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r: k.r, dmg: k.dmg, life: 7, t: 0, size: k.size, glow: k.glow, glowR: k.glowR,
    spr: k.sprite ? sprites[k.sprite] : null, frames: k.frames || null,
    spin: k.spin ? rand(-k.spin, k.spin) : 0, rot: rand(0, TAU),
    destructible: !!k.destructible, hp: k.hp || 1, grazed: false, dead: false
  };
  if (k.randomFrame) s.spr = sprites[pick(k.randomFrame)];
  if (extra) Object.assign(s, extra);
  enemyShots.push(s);
  return s;
}

// Ángulo hacia el jugador. Con "lead" > 0 apunta adonde va a estar (anticipa
// el movimiento), así moverse en línea recta no alcanza para esquivar. Cada
// dificultad pone un mínimo de anticipación (diff.aimLead).
function aimAngle(x, y, lead = 0, speed = 200) {
  lead = Math.max(lead, diff.aimLead);
  let tx = player.x;
  let ty = player.y;
  if (lead > 0) {
    const t = dist(x, y, tx, ty) / speed;
    tx += player.vx * t * lead;
    ty += player.vy * t * lead;
  }
  return Math.atan2(ty - y, tx - x);
}

// ---------- Comportamientos ----------
const BEHAVIOR = {};

// ZORRO DE QUEBRADA: entra en curva desde un costado, se agazapa temblando
// (aviso) y se lanza en línea recta hacia donde estaba el jugador.
BEHAVIOR.zorro = {
  init(e, o) {
    const side = o.side || (chance(0.5) ? -1 : 1);
    const p0 = { x: side < 0 ? -40 : W + 40, y: o.y0 ?? rand(30, 110) };
    const p2 = { x: o.ax ?? rand(80, W - 80), y: o.ay ?? rand(120, 250) };
    const p1 = { x: lerp(p0.x, p2.x, 0.35), y: Math.max(p0.y, p2.y) + rand(80, 140) };
    e.data = { p0, p1, p2, dur: o.dur || rand(1.0, 1.3), dir: null, trailT: 0 };
    e.x = p0.x;
    e.y = p0.y;
    e.rot = side < 0 ? -Math.PI / 2 : Math.PI / 2;
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "enter") {
      const u = Math.min(1, e.st / d.dur);
      const p = bezier2(d.p0, d.p1, d.p2, easeInOutSine(u));
      e.x = p.x;
      e.y = p.y;
      if (u >= 1) {
        setState(e, "crouch");
        e.autoFace = false;
      }
    } else if (e.state === "crouch") {
      const dur = 0.5;
      const u = Math.min(1, e.st / dur);
      e.sx = 1 + 0.1 * Math.sin(u * Math.PI * 0.5);
      e.sy = 1 - 0.14 * Math.sin(u * Math.PI * 0.5);
      e.jx = (Math.random() - 0.5) * 2.4 * u;
      e.tele = u;
      e.rot = approachAngle(e.rot, aimAngle(e.x, e.y) - Math.PI / 2, 10, dt);
      if (u >= 1) {
        const a = aimAngle(e.x, e.y, 0.5, 450);
        d.dir = { x: Math.cos(a), y: Math.sin(a) };
        setState(e, "dash");
        e.tele = 0;
        e.jx = 0;
        e.sx = 0.88;
        e.sy = 1.16;
        sfx("dash", 0.08);
        dustPuff(e.x, e.y + 8, 4, [150, 112, 72], 40);
      }
    } else if (e.state === "dash") {
      const speed = 450 * difficultyMul();
      e.x += d.dir.x * speed * dt;
      e.y += d.dir.y * speed * dt;
      e.sx = approach(e.sx, 0.93, 6, dt);
      e.sy = approach(e.sy, 1.08, 6, dt);
      e.autoFace = true;
      d.trailT -= dt;
      if (d.trailT <= 0) {
        d.trailT = 0.035;
        afterimage(e.spr, e.x, e.y, e.size, e.rot, e.sx, e.sy, 0.32, 0.2, "white");
      }
    }
  }
};

// LAGARTO DE VALLE: corre a los tirones (carrera, quieto, carrera) con el
// cuerpo ondulando; cuando se frena mueve la cabeza de golpe.
BEHAVIOR.lagarto = {
  init(e, o) {
    e.data = { heading: Math.PI / 2 + rand(-0.2, 0.2), side: o.side || (chance(0.5) ? -1 : 1), runDur: rand(0.36, 0.5), wig: rand(0, TAU), freezeDur: 0.3, twitch: -1 };
    e.state = "run";
    e.st = o.phase || 0;
    e.autoFace = false;
    e.rot = e.data.heading - Math.PI / 2;
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "run") {
      const speed = 250 * difficultyMul();
      e.x += Math.cos(d.heading) * speed * dt;
      e.y += Math.sin(d.heading) * speed * dt;
      d.wig += dt * 22;
      const wig = Math.sin(d.wig) * 0.2;
      e.rot = approachAngle(e.rot, d.heading - Math.PI / 2 + wig, 18, dt);
      e.sx = 1 + Math.sin(d.wig * 2) * 0.04;
      e.sy = 1 - Math.sin(d.wig * 2) * 0.03;
      if (e.st >= d.runDur) {
        setState(e, "freeze");
        d.freezeDur = rand(0.26, 0.42);
        d.twitch = rand(0.08, 0.18);
      }
    } else {
      e.sx = approach(e.sx, 1, 10, dt);
      e.sy = approach(e.sy, 1, 10, dt);
      if (d.twitch > 0 && e.st > d.twitch) {
        d.twitch = -1;
        e.rot += rand(-0.2, 0.2);
      }
      if (e.st >= d.freezeDur) {
        d.side *= -1;
        let target = Math.PI / 2 + d.side * rand(0.35, 0.7);
        if (e.x < 70) target = Math.PI / 2 - 0.6;
        if (e.x > W - 70) target = Math.PI / 2 + 0.6;
        d.heading = target;
        d.runDur = rand(0.34, 0.5);
        setState(e, "run");
      }
    }
  }
};

// VIZCACHA DE LAS ROCAS: avanza a saltos (se estira al saltar, se aplasta al
// caer, levanta polvo) y dispara desde lo alto de algunos saltos.
BEHAVIOR.vizcacha = {
  init(e, o) {
    e.data = { from: null, to: null, hops: 0, shootEvery: o.shootEvery || 2, rest: o.delayFirst ?? 0.1, holdY: o.holdY ?? rand(110, 200), fired: false, shoot: false };
    e.state = "rest";
    e.autoFace = false;
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "rest") {
      e.sx = approach(e.sx, 1, 10, dt);
      e.sy = approach(e.sy, 1 + Math.sin(e.t * 5) * 0.025, 10, dt);
      e.rot = approachAngle(e.rot, 0, 6, dt);
      if (e.st >= d.rest) setState(e, "prep");
    } else if (e.state === "prep") {
      const u = Math.min(1, e.st / 0.16);
      e.sx = 1 + 0.12 * u;
      e.sy = 1 - 0.18 * u;
      if (u >= 1) {
        const down = e.y < d.holdY ? rand(60, 90) : e.y > H * 0.6 ? rand(90, 130) : rand(22, 50);
        let dx = rand(40, 85) * (chance(0.5) ? -1 : 1);
        if (e.x + dx < 50 || e.x + dx > W - 50) dx = -dx;
        d.from = { x: e.x, y: e.y };
        d.to = { x: e.x + dx, y: e.y + down };
        const every = diff.fireRate > 1.2 ? 1 : d.shootEvery;
        d.shoot = d.hops > 0 && (d.hops % every === 0 || (game.progress > 0.5 && diff.fireRate >= 1)) && e.y > 20 && e.y < H * 0.6;
        d.fired = false;
        d.hops++;
        setState(e, "air");
        e.sx = 0.9;
        e.sy = 1.18;
        sfx("hop", 0.12);
      }
    } else if (e.state === "air") {
      const dur = 0.55;
      const u = Math.min(1, e.st / dur);
      const p = easeInOutSine(u);
      e.x = lerp(d.from.x, d.to.x, p);
      e.y = lerp(d.from.y, d.to.y, p);
      e.height = Math.sin(u * Math.PI);
      e.sx = approach(e.sx, 1, 6, dt);
      e.sy = approach(e.sy, 1, 6, dt);
      e.rot = approachAngle(e.rot, clamp((d.to.x - d.from.x) * 0.004, -0.3, 0.3), 8, dt);
      if (d.shoot && canAttack()) {
        e.tele = Math.min(1, u / 0.5);
        if (!d.fired && u >= 0.5) {
          d.fired = true;
          e.tele = 0;
          const m = enemyPoint(e, 0, 8);
          const sp = 155 * difficultyMul();
          const a = aimAngle(m.x, m.y, 0.5, sp);
          // Saltan de a varias: más de cinco piedras cada una no deja por dónde pasar.
          const side = Math.min(2, fanSides(game.progress > 0.5 ? 2 : 1));
          for (let i = -side; i <= side; i++) fireEnemyShot("vizcacha", m.x, m.y, a + i * 0.2, sp);
          flashAt(m.x, m.y, 16, "orange", 0.15);
          sfx("enemyShot", 0.12);
        }
      } else {
        e.tele = 0;
      }
      if (u >= 1) {
        e.height = 0;
        e.tele = 0;
        setState(e, "land");
        dustPuff(e.x, e.y + 16, 5);
        sfx("land", 0.12);
        e.sx = 1.16;
        e.sy = 0.82;
      }
    } else if (e.state === "land") {
      e.sx = approach(e.sx, 1, 14, dt);
      e.sy = approach(e.sy, 1, 14, dt);
      e.rot = approachAngle(e.rot, 0, 8, dt);
      if (e.st >= 0.12) {
        setState(e, "rest");
        d.rest = rand(0.26, 0.5);
      }
    }
  }
};

// QUIRQUINCHO BLINDADO: marcha pesada, se planta y dispara; si lo dañan mucho
// (o pasa un rato) se hace bolita y baja rodando hacia el jugador.
BEHAVIOR.quirquincho = {
  init(e, o) {
    e.data = { holdY: o.holdY ?? rand(120, 200), shootT: 1.3, held: 0, stepT: 0, vx: 0, vy: 0, spin: 0 };
    e.state = "walk";
    e.autoFace = false;
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "walk" || e.state === "hold") {
      const step = Math.sin(e.t * 7);
      e.rot = step * 0.06;
      e.bobY = Math.abs(step) * 1.6;
      d.stepT -= dt;
      if (e.state === "walk") {
        e.y += 52 * dt;
        if (d.stepT <= 0) {
          d.stepT = Math.PI / 7;
          dustPuff(e.x + rand(-16, 16), e.y + 22, 2, [140, 105, 70], 18);
        }
        if (e.y >= d.holdY) setState(e, "hold");
      } else {
        e.x += Math.sin(e.t * 0.8) * 14 * dt;
        d.held += dt;
        if (canAttack()) {
          d.shootT -= dt;
          e.tele = d.shootT < 0.5 ? 1 - d.shootT / 0.5 : 0;
          if (d.shootT <= 0) {
            const m = enemyPoint(e, -1, 20);
            const a = aimAngle(m.x, m.y);
            const qs = fanSides(1);
            for (let i = -qs; i <= qs; i++) fireEnemyShot("quirquincho", m.x, m.y, a + i * 0.26, (i ? 118 : 132) * difficultyMul());
            flashAt(m.x, m.y, 18, "orange", 0.18);
            sfx("enemyShot", 0.12);
            d.shootT = 1.9 / diff.fireRate;
            e.tele = 0;
          }
        }
        if (d.held > 7.5) quirquinchoCurl(e);
      }
    } else if (e.state === "curl") {
      const u = Math.min(1, e.st / 0.55);
      e.sy = 1 - 0.18 * u;
      e.sx = 1 + 0.06 * u;
      e.jx = (Math.random() - 0.5) * 3.2;
      e.tele = u;
      if (u >= 1) {
        setState(e, "roll");
        e.rolling = true;
        e.jx = 0;
        e.tele = 0;
        e.sx = e.sy = 1;
        e.bobY = 0;
        d.vx = clamp((player.x - e.x) * 0.9, -170, 170);
        d.vy = 110;
        e.rx = e.ry = BALL_R;
        sfx("land", 0.1);
        dustPuff(e.x, e.y + 10, 8);
      }
    } else if (e.state === "roll") {
      d.vy = Math.min(430, d.vy + 520 * dt);
      e.x += d.vx * dt;
      e.y += d.vy * dt;
      d.spin += dt * 15 * sign(d.vx || 1);
      d.stepT -= dt;
      if (d.stepT <= 0) {
        d.stepT = 0.05;
        dustPuff(e.x + rand(-8, 8), e.y - 12, 1, [150, 115, 75], 14);
      }
    }
  }
};

function quirquinchoCurl(e) {
  if (e.state === "curl" || e.state === "roll") return;
  setState(e, "curl");
  e.rot = 0;
  sfx("curl", 0.3);
}

// SERPIENTE DE QUEBRADA: la cabeza serpentea y cada pieza del cuerpo sigue
// exactamente el camino de la cabeza. Si queda alineada con el jugador,
// sisea (aviso) y se lanza.
let snakeTemplateCache;
function snakeTemplate() {
  if (snakeTemplateCache !== undefined) return snakeTemplateCache;
  snakeTemplateCache = null;
  const meta = window.SPRITE_META && window.SPRITE_META.snake;
  if (!meta || !meta.pieces) return null;
  const all = window.SPRITE_META.sprites;
  const pieces = [];
  for (const key of meta.pieces) {
    const spr = sprites[key];
    const m = all[key];
    if (!spr || !m || !spr.meta) return null;
    pieces.push({ key, spr, m });
  }
  const scale = (meta.screenLength / meta.length) * ENEMY_SCALE;
  let offset = 0;
  for (const p of pieces) {
    const [fx, fy] = p.m.front;
    const [bx, by] = p.m.back;
    p.len = Math.hypot(bx - fx, by - fy) * scale;
    p.angOrig = Math.atan2(by - fy, bx - fx);
    p.radius = Math.max(7, p.m.radius * scale * 0.95);
    p.offset = offset;
    offset += p.len;
  }
  snakeTemplateCache = { pieces, scale, total: offset };
  return snakeTemplateCache;
}

BEHAVIOR.serpiente = {
  init(e, o) {
    const S = snakeTemplate();
    e.data = { heading: Math.PI / 2 + (o.tilt || 0), phase: rand(0, TAU), freq: rand(2.6, 3.1), amp: rand(0.8, 1.0), cd: rand(2, 3.5) };
    e.autoFace = false;
    e.state = "slither";
    if (!S) {
      e.fallback = true;
      e.rot = 0;
      return;
    }
    e.snake = {
      S,
      trail: [],
      place: S.pieces.map(() => ({ fx: 0, fy: 0, angle: Math.PI / 2 })),
      // Dos círculos de colisión por pieza (a 30 % y 70 % de su largo).
      circles: S.pieces.flatMap((p) => [{ x: 0, y: 0, r: p.radius }, { x: 0, y: 0, r: p.radius }])
    };
    for (let s = 0; s <= S.total + 40; s += 2) e.snake.trail.push({ x: e.x, y: e.y - s });
    placeSnake(e);
  },
  update(e, dt) {
    const d = e.data;
    let speed = 100 * difficultyMul();
    if (e.state === "slither") {
      let target = Math.PI / 2 + Math.sin(e.t * d.freq + d.phase) * d.amp;
      if (e.x < 70) target -= 0.7;
      if (e.x > W - 70) target += 0.7;
      d.heading = approachAngle(d.heading, target, 3, dt);
      d.cd -= dt;
      if (d.cd <= 0 && canAttack() && e.y > 70 && e.y < player.y - 140 && Math.abs(e.x - player.x) < 110) {
        setState(e, "tele");
        sfx("hiss", 0.5);
      }
    } else if (e.state === "tele") {
      speed = 35;
      e.tele = Math.min(1, e.st / 0.5);
      d.heading = approachAngle(d.heading, aimAngle(e.x, e.y), 5, dt);
      if (e.st >= 0.5) {
        setState(e, "lunge");
        e.tele = 0;
      }
    } else if (e.state === "lunge") {
      speed = 290;
      if (e.st > 0.65) {
        setState(e, "slither");
        d.cd = rand(2.8, 4);
      }
    }
    e.x += Math.cos(d.heading) * speed * dt;
    e.y += Math.sin(d.heading) * speed * dt;
    if (e.fallback) {
      e.rot = d.heading - Math.PI / 2 + Math.sin(e.t * 6) * 0.15;
      return;
    }
    const tr = e.snake.trail;
    if (dist(e.x, e.y, tr[1].x, tr[1].y) >= 2) tr.unshift({ x: e.x, y: e.y });
    else {
      tr[0].x = e.x;
      tr[0].y = e.y;
    }
    placeSnake(e);
  }
};

// Coloca cada pieza de la serpiente a lo largo del camino recorrido por la cabeza.
function placeSnake(e) {
  const { S, trail, place, circles } = e.snake;
  const cum = [0];
  for (let i = 1; i < trail.length; i++) cum[i] = cum[i - 1] + dist(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
  const at = (s) => {
    let i = 1;
    while (i < trail.length && cum[i] < s) i++;
    if (i >= trail.length) {
      const a = trail[trail.length - 2];
      const b = trail[trail.length - 1];
      const extra = s - cum[trail.length - 1];
      const len = dist(a.x, a.y, b.x, b.y) || 1;
      return { x: b.x + ((b.x - a.x) / len) * extra, y: b.y + ((b.y - a.y) / len) * extra };
    }
    const seg = cum[i] - cum[i - 1] || 1;
    const u = (s - cum[i - 1]) / seg;
    return { x: lerp(trail[i - 1].x, trail[i].x, u), y: lerp(trail[i - 1].y, trail[i].y, u) };
  };
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  S.pieces.forEach((p, i) => {
    const f = at(p.offset);
    const b = at(p.offset + p.len);
    place[i].fx = f.x;
    place[i].fy = f.y;
    place[i].angle = Math.atan2(b.y - f.y, b.x - f.x);
    circles[i * 2].x = lerp(f.x, b.x, 0.3);
    circles[i * 2].y = lerp(f.y, b.y, 0.3);
    circles[i * 2 + 1].x = lerp(f.x, b.x, 0.7);
    circles[i * 2 + 1].y = lerp(f.y, b.y, 0.7);
    minY = Math.min(minY, f.y, b.y);
    maxY = Math.max(maxY, f.y, b.y);
    minX = Math.min(minX, f.x, b.x);
    maxX = Math.max(maxX, f.x, b.x);
  });
  e.bounds = { minX, maxX, minY, maxY };
  e.rot = place[0].angle + Math.PI / 2;
  // Recortar el rastro que ya no se usa.
  const keep = S.total + 30;
  let n = trail.length;
  while (n > 3 && cum[n - 2] > keep) n--;
  trail.length = n;
}

// MURCIÉLAGO: vuelo errático aleteando rápido; a veces chilla y se tira en picada.
BEHAVIOR.bat = {
  init(e) {
    e.data = { vx: rand(-60, 60), vy: rand(100, 150), tvx: 0, tvy: 120, re: 0, swoopCd: rand(1.2, 2.5), trailT: 0 };
    e.state = "fly";
  },
  update(e, dt) {
    const d = e.data;
    const flap = Math.sin(e.t * 22);
    e.sx = 1 + flap * 0.16;
    e.sy = 1 - flap * 0.05;
    if (e.state === "fly") {
      d.re -= dt;
      if (d.re <= 0) {
        d.re = rand(0.22, 0.55);
        d.tvx = chance(0.35) ? clamp((player.x - e.x) * 1.2, -190, 190) : rand(-190, 190);
        d.tvy = rand(60, 170);
      }
      if (e.x < 40) d.tvx = Math.abs(d.tvx) + 40;
      if (e.x > W - 40) d.tvx = -Math.abs(d.tvx) - 40;
      d.vx = approach(d.vx, d.tvx, 7, dt);
      d.vy = approach(d.vy, d.tvy, 5, dt);
      e.x += d.vx * dt;
      e.y += d.vy * dt;
      d.swoopCd -= dt;
      if (d.swoopCd <= 0 && canAttack() && e.y > 90 && e.y < player.y - 160 && Math.abs(e.x - player.x) < 130) {
        setState(e, "tele");
      }
    } else if (e.state === "tele") {
      e.tele = Math.min(1, e.st / 0.3);
      e.jx = (Math.random() - 0.5) * 2;
      d.vx = approach(d.vx, 0, 8, dt);
      d.vy = approach(d.vy, 0, 8, dt);
      e.x += d.vx * dt;
      e.y += d.vy * dt;
      if (e.st >= 0.3) {
        const a = aimAngle(e.x, e.y);
        d.vx = Math.cos(a) * 330;
        d.vy = Math.sin(a) * 330;
        setState(e, "swoop");
        e.tele = 0;
        e.jx = 0;
        sfx("flap", 0.15);
      }
    } else if (e.state === "swoop") {
      e.x += d.vx * dt;
      e.y += d.vy * dt;
      d.trailT -= dt;
      if (d.trailT <= 0) {
        d.trailT = 0.04;
        afterimage(e.spr, e.x, e.y, e.size, e.rot, e.sx, e.sy, 0.28, 0.18, "white");
      }
      if (e.st > 0.6) {
        setState(e, "fly");
        d.swoopCd = rand(2, 3.5);
        d.tvy = 150;
      }
    }
  }
};

// DRON INSECTO: vuela en enjambre alrededor de un líder invisible, zumbando;
// de a uno se separan y se lanzan contra el jugador.
BEHAVIOR.insect = {
  init(e, o) {
    const sw = o.swarm;
    e.data = { sw, idx: o.idx, ang: (o.idx / sw.n) * TAU, r: rand(20, 32), diveAt: sw.diveStart + o.idx * 0.3, vx: 0, vy: 0 };
    e.state = "swarm";
    e.x = sw.x0;
    e.y = sw.y0 - 30;
  },
  update(e, dt) {
    const d = e.data;
    const sw = d.sw;
    e.sx = 1 + Math.sin(e.t * 48 + d.idx) * 0.08;
    if (e.state === "swarm") {
      const lx = sw.x0 + Math.sin(e.t * sw.fx) * sw.ax;
      const ly = Math.min(sw.y0 + e.t * sw.vy, sw.maxY);
      d.ang += dt * 1.8;
      const tx = lx + Math.cos(d.ang) * d.r + (noise1(e.t * 9 + d.idx * 7) - 0.5) * 9;
      const ty = ly + Math.sin(d.ang) * d.r * 0.6 + (noise1(e.t * 9 + d.idx * 13) - 0.5) * 9;
      e.x = approach(e.x, tx, 8, dt);
      e.y = approach(e.y, ty, 8, dt);
      if (e.t >= d.diveAt && canAttack()) setState(e, "tele");
    } else if (e.state === "tele") {
      e.tele = Math.min(1, e.st / 0.25);
      e.jx = (Math.random() - 0.5) * 2;
      if (e.st >= 0.25) {
        const a = aimAngle(e.x, e.y);
        const sp = 290 * difficultyMul();
        d.vx = Math.cos(a) * sp;
        d.vy = Math.sin(a) * sp;
        setState(e, "dive");
        e.tele = 0;
        e.jx = 0;
      }
    } else {
      e.x += d.vx * dt;
      e.y += d.vy * dt;
    }
  }
};

// ESCARABAJO RITUAL: baja siguiendo al jugador; cuando queda alineado, vibra
// (aviso) y embiste en línea recta.
BEHAVIOR.beetle = {
  init(e) {
    e.data = { vx: 0, trailT: 0 };
    e.state = "hunt";
  },
  update(e, dt) {
    const d = e.data;
    e.sx = 1 + Math.sin(e.t * 40) * 0.06;
    if (e.state === "hunt") {
      e.y += 70 * dt;
      d.vx = approach(d.vx, clamp((player.x - e.x) * 1.5, -110, 110), 3, dt);
      e.x += d.vx * dt;
      if (canAttack() && Math.abs(player.x - e.x) < 34 && e.y > 40 && e.y < player.y - 100) setState(e, "tele");
    } else if (e.state === "tele") {
      e.tele = Math.min(1, e.st / 0.35);
      e.jx = (Math.random() - 0.5) * 2.4;
      if (e.st >= 0.35) {
        setState(e, "charge");
        e.tele = 0;
        e.jx = 0;
        sfx("dash", 0.1);
      }
    } else {
      e.y += 430 * difficultyMul() * dt;
      d.trailT -= dt;
      if (d.trailT <= 0) {
        d.trailT = 0.04;
        afterimage(e.spr, e.x, e.y, e.size, e.rot + e.def.facing, e.sx, e.sy, 0.3, 0.2, "white");
      }
    }
  }
};

// GUACAMAYO: planea en curva hasta una "percha" en el aire, aletea, apunta
// (aviso) y dispara; repite en otra percha y se va.
BEHAVIOR.macaw = {
  init(e, o) {
    const side = o.side || (chance(0.5) ? -1 : 1);
    e.x = side < 0 ? -50 : W + 50;
    e.y = o.y0 ?? rand(-20, 60);
    e.data = { perches: o.perches || 2, from: null, to: null, ctrl: null, shots: 0, side };
    macawNextFlight(e);
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "fly") {
      const dur = 1.3;
      const u = Math.min(1, e.st / dur);
      const p = bezier2(d.from, d.ctrl, d.to, easeInOutSine(u));
      e.x = p.x;
      e.y = p.y;
      const flapping = u < 0.6;
      e.sx = flapping ? 1 + Math.sin(e.t * 11) * 0.13 : approach(e.sx, 1.04, 6, dt);
      if (flapping && Math.sin(e.t * 11) > 0.97) sfx("flap", 0.3);
      if (u >= 1) {
        if (d.leaving) {
          e.escaped = true;
        } else {
          setState(e, "perch");
          e.autoFace = false;
        }
      }
    } else if (e.state === "perch") {
      e.sx = approach(e.sx, 1 + Math.sin(e.t * 5) * 0.05, 8, dt);
      e.y += Math.sin(e.t * 3) * 10 * dt;
      e.rot = approachAngle(e.rot, clamp(angleDiff(Math.PI / 2, aimAngle(e.x, e.y)), -0.45, 0.45), 6, dt);
      if (canAttack()) {
        e.tele = e.st > 0.7 ? Math.min(1, (e.st - 0.7) / 0.5) : 0;
        if (e.st >= 1.2 && d.shots === 0) {
          d.shots = 1;
          macawShoot(e);
        }
        if (e.st >= 1.5 && d.shots === 1) {
          d.shots = 2;
          macawShoot(e, 0.8);
        }
      }
      if (e.st >= 1.9) {
        e.tele = 0;
        d.shots = 0;
        d.perches--;
        e.autoFace = true;
        macawNextFlight(e);
      }
    }
  }
};

function macawShoot(e, lead = 0) {
  const m = enemyPoint(e, 1.5, 26);
  const sp = 180 * difficultyMul();
  const a = aimAngle(m.x, m.y, lead, sp);
  const side = fanSides(game.progress > 0.45 ? 1 : 0);
  for (let i = -side; i <= side; i++) fireEnemyShot("macaw", m.x, m.y, a + i * 0.22, i ? sp * 0.92 : sp);
  flashAt(m.x, m.y, 16, "magenta", 0.15);
  sfx("enemyShot", 0.1);
  e.tele = 0;
}

function macawNextFlight(e) {
  const d = e.data;
  d.from = { x: e.x, y: e.y };
  if (d.perches > 0) {
    d.to = { x: rand(80, W - 80), y: rand(90, 230) };
  } else {
    d.leaving = true;
    const out = e.x < W / 2 ? -80 : W + 80;
    d.to = { x: out, y: rand(-60, 120) };
  }
  d.ctrl = { x: lerp(d.from.x, d.to.x, 0.5) + rand(-80, 80), y: Math.max(d.from.y, d.to.y) + rand(40, 110) };
  setState(e, "fly");
}

// ÁGUILA: entra y describe círculos disparando abanicos; después chilla
// (aviso), repliega las alas y cae en picada sobre el jugador.
BEHAVIOR.eagle = {
  init(e, o) {
    e.data = { cx: o.cx ?? rand(170, W - 170), cy: o.cy ?? rand(150, 190), R: 95, a: -Math.PI / 2, shootT: 1.2, dir: null, trailT: 0, circleTime: o.circleTime || 5 };
    e.x = e.data.cx;
    e.y = -80;
    e.state = "enter";
  },
  update(e, dt) {
    const d = e.data;
    if (e.state === "enter" || e.state === "circle") {
      e.sx = 1 + Math.sin(e.t * 4) * 0.1;
      if (Math.sin(e.t * 4) > 0.98) sfx("flap", 0.4);
    }
    if (e.state === "enter") {
      const tx = d.cx + Math.cos(d.a) * d.R;
      const ty = d.cy + Math.sin(d.a) * d.R * 0.55;
      e.x = approach(e.x, tx, 2.2, dt);
      e.y = approach(e.y, ty, 2.2, dt);
      if (e.st > 1.4) setState(e, "circle");
    } else if (e.state === "circle") {
      d.a += 1.15 * dt;
      e.x = approach(e.x, d.cx + Math.cos(d.a) * d.R, 6, dt);
      e.y = approach(e.y, d.cy + Math.sin(d.a) * d.R * 0.55, 6, dt);
      if (canAttack()) {
        d.shootT -= dt;
        e.tele = d.shootT < 0.4 ? 1 - d.shootT / 0.4 : 0;
        if (d.shootT <= 0) {
          d.shootT = 1.5 / diff.fireRate;
          e.tele = 0;
          const m = enemyPoint(e, -2, 30);
          const a = aimAngle(m.x, m.y);
          const side = fanSides(game.progress > 0.5 ? 2 : 1);
          for (let i = -side; i <= side; i++) fireEnemyShot("eagle", m.x, m.y, a + i * 0.16, 195 * difficultyMul());
          flashAt(m.x, m.y, 18, "purple", 0.16);
          sfx("enemyShot", 0.12);
        }
      }
      if (e.st > d.circleTime && canAttack()) {
        setState(e, "screech");
        sfx("screech", 0.4);
      }
    } else if (e.state === "screech") {
      e.tele = 1;
      e.jx = (Math.random() - 0.5) * 3;
      e.sx = approach(e.sx, 0.8, 8, dt);
      e.autoFace = false;
      e.rot = approachAngle(e.rot, aimAngle(e.x, e.y) - Math.PI / 2, 8, dt);
      if (e.st > 0.6) {
        const a = aimAngle(e.x, e.y, 0.5, 390);
        d.dir = { x: Math.cos(a), y: Math.sin(a) };
        setState(e, "dive");
        e.tele = 0;
        e.jx = 0;
        e.autoFace = true;
      }
    } else if (e.state === "dive") {
      const sp = 390 * difficultyMul();
      e.x += d.dir.x * sp * dt;
      e.y += d.dir.y * sp * dt;
      d.trailT -= dt;
      if (d.trailT <= 0) {
        d.trailT = 0.04;
        afterimage(e.spr, e.x, e.y, e.size, e.rot + e.def.facing, e.sx, e.sy, 0.3, 0.22, "white");
      }
    }
  }
};

// ---------- Actualización general ----------
function updateEnemies(dt) {
  processSpawnQueue();
  for (const e of enemies) {
    if (e.dead) continue;
    const real = dt;
    if (e.trait && e.trait.tempo) dt *= e.trait.tempo; // para los azules el tiempo corre más rápido
    e.t += dt;
    e.st += dt;
    e.px = e.x;
    e.py = e.y;
    BEHAVIOR[e.type].update(e, dt);
    if (e.trait) updateTrait(e, dt);
    e.ky = approach(e.ky, 0, 12, dt);
    e.flash = Math.max(0, e.flash - dt);
    if (e.autoFace && !e.snake) {
      const vx = (e.x - e.px) / Math.max(dt, 1e-4);
      const vy = (e.y - e.py) / Math.max(dt, 1e-4);
      if (vx * vx + vy * vy > 400) {
        let target = Math.atan2(vy, vx) - Math.PI / 2;
        if (e.def.turn !== Infinity) target = clamp(angleDiff(0, target), -e.def.turn, e.def.turn);
        e.rot = approachAngle(e.rot, target, 8, dt);
      }
    }
    if (e.snake) {
      const b = e.bounds;
      e.onScreen = b.maxY > -6 && b.minY < H + 6 && b.maxX > -6 && b.minX < W + 6;
      if (e.t > 3 && (b.minY > H + 30 || b.maxX < -60 || b.minX > W + 60)) e.escaped = true;
    } else {
      e.onScreen = e.y > -8 && e.y < H + 8 && e.x > -8 && e.x < W + 8;
      if (e.t > 1.5 && (e.y > H + 110 || e.y < -280 || e.x < -220 || e.x > W + 220)) e.escaped = true;
    }
    dt = real;
  }
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].dead || enemies[i].escaped) enemies.splice(i, 1);
  }
}

function updateEnemyShots(dt) {
  for (const s of enemyShots) {
    s.t += dt;
    s.life -= dt;
    if (s.accel) {
      const sp = Math.hypot(s.vx, s.vy);
      const ns = Math.min(s.maxSpeed || 400, sp + s.accel * dt);
      s.vx *= ns / (sp || 1);
      s.vy *= ns / (sp || 1);
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.spin) s.rot += s.spin * dt;
    if (s.life <= 0 || s.y > H + 50 || s.y < -90 || s.x < -60 || s.x > W + 60) s.dead = true;
  }
  removeDeadFrom(enemyShots);
}

// ---------- Daño ----------
function enemyHitTest(e, x, y, r) {
  if (e.snake) {
    for (const c of e.snake.circles) if (dist(x, y, c.x, c.y) < c.r + r) return true;
    return false;
  }
  if (e.rolling) return dist(x, y, e.x, e.y) < BALL_R + r;
  const lx = x - e.x;
  const ly = y - (e.y + e.ky - e.bobY);
  const c = Math.cos(-e.rot);
  const s = Math.sin(-e.rot);
  const qx = lx * c - ly * s;
  const qy = lx * s + ly * c;
  const hs = 1 + (e.height || 0) * 0.22;
  const ax = e.rx * hs * e.sx + r;
  const ay = e.ry * hs * e.sy + r;
  return (qx * qx) / (ax * ax) + (qy * qy) / (ay * ay) < 1;
}

function enemyInColumn(e, cx, half, maxY) {
  if (!e.onScreen || e.untargetable) return false;
  if (e.snake) return e.snake.circles.some((c) => c.y < maxY && Math.abs(c.x - cx) < half + c.r);
  if (e.y > maxY + 10) return false;
  return Math.abs(e.x - cx) < half + Math.max(e.rx, e.ry) * 0.8;
}

function damageEnemy(e, amount, hx, hy, silent = false) {
  if (e.dead) return;
  e.hp -= amount;
  e.flash = 0.09;
  e.ky -= e.def.heavy ? 2 : 5;
  if (!silent) {
    if (e.def.armored && !e.rolling) {
      sfx("armor", 0.04);
      sparkBurst(hx, hy, 5, "#ffc98a", Math.PI / 2, 2.2, [110, 280], 1.6);
      shards(hx, hy, 2, ["#b0773f", "#8a5a30"], [60, 150]);
    } else {
      sfx("hit", 0.03);
    }
  }
  addCharge(0.5);
  if (e.onDamage) e.onDamage(e);
  if (e.type === "quirquincho" && e.hp > 0 && e.hp <= 3 && (e.state === "walk" || e.state === "hold")) quirquinchoCurl(e);
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  e.dead = true;
  const def = e.def;
  if (e.onDeath) e.onDeath(e);
  game.stats.enemiesDestroyed++;
  registerKill();
  addScore(Math.round((def.points * ((e.trait && e.trait.points) || 1)) / 5) * 5, e.x, e.y - 16, true);
  addCharge(def.charge);
  sfx(def.heavy ? "destroyHeavy" : "destroySmall", 0.035);
  sfx("purify", 0.045);
  if (e.snake) {
    snakeDeath(e);
  } else if (e.rolling) {
    explosion(e.x, e.y, 1.2, "orange");
    purifyEffect(ballSprite(e), e.x, e.y, BALL_SIZE, e.data.spin, 1, 1, true);
  } else {
    const hs = 1 + (e.height || 0) * 0.22;
    purifyEffect(e.spr, e.x, e.y + e.ky, e.size * hs, e.rot + def.facing, e.sx, e.sy, !!def.heavy, !def.noSpirit);
  }
  if (def.heavy) {
    addShake(0.28);
    hitStop(0.05);
  } else {
    addShake(0.08);
  }
  if (e.trait && e.trait.burst) traitBurst(e);
  else revengeShot(e);
  maybeDrop(e);
}

// En los modos más duros, algunos enemigos sueltan una última bala hacia la
// nave al morir. Nunca desde muy cerca ni durante una Tormenta.
function revengeShot(e) {
  if (!diff.revenge || e.def.noRevenge || bombFx || !canAttack() || !chance(diff.revenge)) return;
  if (!e.onScreen || e.y > player.y - 60 || dist(e.x, e.y, player.x, player.y) < 170) return;
  const sp = 165 * difficultyMul();
  fireEnemyShot("revenge", e.x, e.y, aimAngle(e.x, e.y, 0, sp), sp);
}

function snakeDeath(e) {
  const { S, place } = e.snake;
  S.pieces.forEach((p, i) => {
    const pl = { ...place[i] };
    later(i * 0.07, () => {
      const R = pl.angle - p.angOrig;
      const c = rotatePoint((p.spr.ow / 2 - p.m.front[0]) * S.scale, (p.spr.oh / 2 - p.m.front[1]) * S.scale, R);
      const size = S.scale * Math.max(p.spr.ow, p.spr.oh);
      afterimage(traitSprite(p.spr, e.trait), pl.fx + c.x, pl.fy + c.y, size, R, 1, 1, 0.95, 0.35, "white", 1.4);
      const mx = pl.fx + Math.cos(pl.angle) * p.len * 0.5;
      const my = pl.fy + Math.sin(pl.angle) * p.len * 0.5;
      flashAt(mx, my, 22, "cyan", 0.25, 0.8);
      burst(mx, my, 8, "cyan", [40, 180]);
      shards(mx, my, 3, ["#c9b48a", "#8f7a55", "#58e0f0"]);
      sfx("hit", 0.02);
      if (i === 0) spiritRise(mx, my - 6, 44);
    });
  });
  shockwave(e.x, e.y, 10, 90, 0.5, "rgba(190, 248, 255, 0.9)", 4);
}

function maybeDrop(e) {
  if (e.drop) {
    dropItem(e.drop, e.x, e.y);
    return;
  }
  const def = e.def;
  const shotOnField = items.some((it) => it.kind === "shot");
  const extra = (e.trait && e.trait.drop) || 0;
  const pShot = shotOnField || player.powerLevel >= 3 ? 0 : (def.drop + extra) * (player.powerLevel > 1 ? 0.45 : 1);
  const pLife = player.health < player.maxHealth ? ((def.heavy ? 0.1 : 0.035) + extra * 0.5) * diff.heal : 0;
  const pBomb = player.bombs < player.maxBombs ? (def.heavy ? 0.035 : 0.004) : 0;
  const r = Math.random();
  if (r < pShot) dropItem("shot", e.x, e.y);
  else if (r < pShot + pLife) dropItem("life", e.x, e.y);
  else if (r < pShot + pLife + pBomb) dropItem("bomb", e.x, e.y);
}

// ---------- Dibujo ----------
// El quirquincho hecho bolita: los cuadros de su disparo, teñidos del color de su coraza.
const BALL_SIZE = 84 * ENEMY_SCALE;
const BALL_R = 25 * ENEMY_SCALE; // radio de choque de la bolita
function ballSprite(e) {
  return traitSprite(tintedSpriteObj("quirquinchoShot1", "#b8702e", 0.4) || sprites.quirquinchoShot1, e.trait);
}

function snakePieceTransform(p, pl, S) {
  const R = pl.angle - p.angOrig;
  const c = rotatePoint((p.spr.ow / 2 - p.m.front[0]) * S.scale, (p.spr.oh / 2 - p.m.front[1]) * S.scale, R);
  return { x: pl.fx + c.x, y: pl.fy + c.y, rot: R, size: S.scale * Math.max(p.spr.ow, p.spr.oh) };
}

function drawEnemyShadows() {
  for (const e of enemies) {
    if (e.def.ground) continue;
    if (e.snake) {
      const S = e.snake.S;
      S.pieces.forEach((p, i) => {
        const t = snakePieceTransform(p, e.snake.place[i], S);
        drawSpr(p.spr, t.x + 7, t.y + 13, t.size * 0.94, t.rot, 1, 1, 0.3, "shadow");
      });
      continue;
    }
    const h = e.height || 0;
    const off = 12 + h * 18;
    if (e.rolling) {
      drawSpr(ballSprite(e), e.x + 7, e.y + 12, BALL_SIZE, e.data.spin, 1, 1, 0.32, "shadow");
      continue;
    }
    drawSpr(e.spr, e.x + off * 0.55, e.y + off, e.size * 0.92 * (1 - h * 0.1), e.rot + e.def.facing, e.sx, e.sy, 0.32 * (1 - h * 0.35), "shadow");
  }
}

function drawEnemies() {
  for (const e of enemies) {
    if (e.def.ground) continue;
    if (e.snake) {
      drawSnake(e);
      continue;
    }
    const hs = 1 + (e.height || 0) * 0.22;
    const x = e.x + e.jx;
    const y = e.y + e.ky - e.bobY;
    const rot = e.rot + e.def.facing;
    if (e.rolling) {
      const spr = ballSprite(e);
      drawSpr(spr, x, y, BALL_SIZE, e.data.spin);
      if (e.flash > 0) drawSpr(spr, x, y, BALL_SIZE, e.data.spin, 1, 1, Math.min(1, e.flash / 0.09) * 0.85, "white");
      continue;
    }
    const breathe = 1 + Math.sin(e.t * 3.1 + e.size) * 0.015;
    drawSpr(e.spr, x, y, e.size * hs * breathe, rot, e.sx, e.sy, e.alpha);
    if (e.flash > 0) drawSpr(e.spr, x, y, e.size * hs * breathe, rot, e.sx, e.sy, Math.min(1, e.flash / 0.09) * 0.85, "white");
    if (e.tele > 0) drawTelegraph(e);
  }
}

// Capa del suelo: marcas que quedan (cuevas vacías) y enemigos que caminan o están en el piso.
const decals = [];
function updateDecals(dt) {
  for (const d of decals) d.y += world.groundV * dt;
  for (let i = decals.length - 1; i >= 0; i--) if (decals[i].y > H + 80) decals.splice(i, 1);
}

function drawGroundEnemies() {
  for (const d of decals) drawSpr(sprites[d.sprite], d.x, d.y, d.size, d.rot || 0, 1, 1, d.alpha ?? 1);
  for (const e of enemies) {
    if (!e.def.ground) continue;
    const custom = BEHAVIOR[e.type].draw;
    if (custom) {
      custom(e);
      continue;
    }
    const x = e.x + e.jx;
    const y = e.y + e.ky - e.bobY;
    const rot = e.rot + e.def.facing;
    drawSpr(e.spr, x + 4, y + 7, e.size * 0.96, rot, e.sx, e.sy, 0.35, "shadow");
    drawSpr(e.spr, x, y, e.size, rot, e.sx, e.sy, e.alpha);
    if (e.flash > 0) drawSpr(e.spr, x, y, e.size, rot, e.sx, e.sy, Math.min(1, e.flash / 0.09) * 0.85, "white");
    if (e.tele > 0) drawTelegraph(e);
  }
}

function drawTelegraph(e) {
  const pts = e.telePts || e.def.eyes || (e.def.mouth ? [e.def.mouth] : [[0, 0]]);
  const color = GLOW[e.def.teleColor || "cyan"];
  const pulse = 0.75 + 0.25 * Math.sin(e.t * 32);
  additive(() => {
    for (const [lx, ly] of pts) {
      const p = enemyPoint(e, lx, ly);
      glow(color, p.x + e.jx, p.y, (4 + 8 * e.tele) * pulse, 0.4 + 0.5 * e.tele);
      glow(GLOW.white, p.x + e.jx, p.y, 1.5 + 3 * e.tele, 0.9 * e.tele);
    }
  });
}

function drawSnake(e) {
  if (e.fallback) {
    drawSpr(e.spr, e.x, e.y, 110, e.rot);
    return;
  }
  const S = e.snake.S;
  for (let i = S.pieces.length - 1; i >= 0; i--) {
    const p = S.pieces[i];
    const t = snakePieceTransform(p, e.snake.place[i], S);
    drawSpr(traitSprite(p.spr, e.trait), t.x, t.y, t.size, t.rot);
    if (e.flash > 0) drawSpr(p.spr, t.x, t.y, t.size, t.rot, 1, 1, Math.min(1, e.flash / 0.09) * 0.85, "white");
  }
  if (e.tele > 0) {
    const pl = e.snake.place[0];
    const hx = pl.fx + Math.cos(pl.angle) * S.pieces[0].len * 0.55;
    const hy = pl.fy + Math.sin(pl.angle) * S.pieces[0].len * 0.55;
    const nx = -Math.sin(pl.angle) * 4.5;
    const ny = Math.cos(pl.angle) * 4.5;
    const pulse = 0.75 + 0.25 * Math.sin(e.t * 32);
    additive(() => {
      for (const s of [-1, 1]) {
        glow(GLOW.cyan, hx + nx * s, hy + ny * s, (5 + 10 * e.tele) * pulse, 0.5 + 0.5 * e.tele);
        glow(GLOW.white, hx + nx * s, hy + ny * s, 2 + 3 * e.tele, e.tele);
      }
    });
  }
}

function drawEnemyShots() {
  additive(() => {
    for (const s of enemyShots) {
      const pulse = 1 + 0.14 * Math.sin(s.t * 14 + s.x * 0.05);
      glow(GLOW[s.glow], s.x, s.y, s.glowR * pulse, 0.8);
      if (!s.spr && !s.frames) glow(GLOW.white, s.x, s.y, s.r * 1.2, 0.95);
    }
  });
  for (const s of enemyShots) {
    let spr = s.spr;
    if (s.frames) spr = sprites[s.frames[Math.floor(s.t / 0.09) % s.frames.length]];
    if (!spr) continue;
    const rot = s.spin ? s.rot : Math.atan2(s.vy, s.vx) + Math.PI / 2;
    drawSpr(spr, s.x, s.y, s.size, rot);
  }
}
