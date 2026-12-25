"use strict";
// Jefes de pantalla: cierran la primera y la segunda pantalla de cada región.
// Son animales que ya aparecieron, en versión gigante y con ataques propios:
//
//   Yungas   Guacamayo Mayor, Águila de la Tormenta
//   Valles   Quirquincho Mayor, Zorro Gris
//   Puna     Suri Mayor (el de la segunda es el Cóndor, en puna.js)
//
// Los grandes (Ave Guardiana, Puma y Guardián del Galán) quedan para la tercera.

// ---------- Piezas comunes ----------
function bossFan(kind, point, n, step, speed, lead = 0, turn = 0) {
  const base = aimAngle(point.x, point.y, lead, speed) + turn;
  for (let i = 0; i < n; i++) fireEnemyShot(kind, point.x, point.y, base + (i - (n - 1) / 2) * step, speed * difficultyMul());
  sfx("bossShot", 0.1);
}
const swayIdle = (ax, wx, ay, wy, tilt) => (b, dt) => {
  b.x = approach(b.x, W / 2 + Math.sin(b.t * wx) * ax, 3, dt);
  b.y = approach(b.y, b.homeY + Math.sin(b.t * wy) * ay, 3, dt);
  b.rot = approach(b.rot, Math.cos(b.t * wx) * tilt, 3, dt);
};
// Vuelve a su lugar y termina el ataque.
function bossGoHome(b, a, dt, wait = 1, pause = 0.7) {
  b.x = approach(b.x, W / 2, 2.6, dt);
  b.y = approach(b.y, b.homeY, 2.8, dt);
  b.rot = approach(b.rot, 0, 4, dt);
  b.sx = approach(b.sx, 1, 6, dt);
  b.sy = approach(b.sy, 1, 6, dt);
  if (a.t > wait) endBossAttack(b, pause);
}
// Embestida en línea recta hacia la nave. Devuelve true cuando terminó.
function bossDash(b, a, dt, { warn, speed, time, lead = 0.4, cry = "screech" }) {
  const d = a.data;
  if (!d.dir) {
    b.eyes = b.wings = Math.min(1, a.t / warn);
    b.jx = (Math.random() - 0.5) * 5 * b.eyes;
    b.y = approach(b.y, Math.max(90, b.y - 20), 2, dt);
    if (!d.cried) {
      d.cried = true;
      sfx(cry, 0.4);
    }
    if (a.t < warn) return false;
    const ang = aimAngle(b.x, b.y, lead, speed);
    d.dir = { x: Math.cos(ang) * speed * difficultyMul(), y: Math.sin(ang) * speed * difficultyMul() };
    a.t = 0;
    sfx("dash", 0.1);
  }
  b.x = clamp(b.x + d.dir.x * dt, 40, W - 40);
  b.y += d.dir.y * dt;
  b.rot = approach(b.rot, clamp(-d.dir.x / 900, -0.45, 0.45), 8, dt);
  if (chance(dt * 26)) afterimage(b.spr, b.x, b.y, b.def.size, b.rot + b.def.facing, b.sx, b.sy, 0.14, 0.22, "white");
  if (a.t < time && b.y < Math.min(H - 110, player.y + 30)) return false;
  d.dir = null;
  d.cried = false;
  a.t = 0;
  return true;
}
function bossDust(b, dt, color, color2) {
  b.emitT -= dt;
  if (b.emitT > 0 || !b.visible) return;
  b.emitT = 0.07;
  const c = bossPoint(...b.def.points.core);
  addFx({ kind: "glow", layer: "over", tex: chance(0.3) ? GLOW[color2] : GLOW[color], x: c.x + rand(-22, 22), y: c.y + rand(-16, 16),
    vx: rand(-20, 20), vy: rand(-34, 24), life: rand(0.3, 0.6), size: rand(2.5, 5), drag: 0.95 });
}
const flapAmbient = (color, color2, w = 3.2, k = 0.06) => (b, dt) => {
  if (b.state !== "dying" && !b.attack) b.sx = approach(b.sx, 1 + Math.sin(b.t * w) * k, 8, dt);
  bossDust(b, dt, color, color2);
};

Object.assign(BOSS_DEFS, {
  guacamayo: {
    name: "Guacamayo Mayor", sprite: "jefeGuacamayo", size: 190, hp: 120, facing: Math.PI, homeY: 150, minor: true, aura: "magenta", eyeColor: "magenta", coreColor: "gold",
    circles: [[0, 56, 22], [0, 12, 30], [0, -48, 28], [-48, 12, 24], [48, 12, 24], [-80, 14, 15], [80, 14, 15]],
    points: { eyes: [[-11, 57], [11, 57]], core: [0, 11], beak: [0, 74], wingL: [-68, 12], wingR: [68, 12] }
  },
  aguila: {
    name: "Águila de la Tormenta", sprite: "jefeAguila", size: 205, hp: 160, facing: 0, homeY: 150, minor: true, aura: "purple", eyeColor: "magenta", coreColor: "purple",
    circles: [[0, 74, 17], [0, 32, 26], [0, -10, 32], [0, -68, 22], [-44, 6, 26], [44, 6, 26], [-78, -18, 22], [78, -18, 22]],
    points: { eyes: [[-8, 71], [8, 71]], core: [0, -4], beak: [0, 92], wingL: [-70, -8], wingR: [70, -8] }
  },
  quirquinchoMayor: {
    name: "Quirquincho Mayor", sprite: "jefeQuirquincho", size: 215, hp: 170, facing: 0, homeY: 150, minor: true, aura: "orange", eyeColor: "cyan", coreColor: "orange",
    circles: [[0, -24, 50], [0, 26, 38], [-60, 4, 20], [60, 4, 20]],
    points: { eyes: [[-13, 32], [14, 32]], core: [0, -17], mouth: [0, 52] }
  },
  zorroGris: {
    name: "Zorro Gris", sprite: "jefeZorro", color: ["#8fa3b8", 0.8], size: 230, hp: 170, facing: 0, homeY: 150, minor: true, aura: "blue", eyeColor: "cyan", coreColor: "cyan",
    circles: [[0, -20, 38], [0, 30, 24], [0, 64, 13], [-32, -70, 14], [32, -70, 14]],
    points: { eyes: [[-20, -10], [20, -10]], core: [0, -20], mouth: [0, 68] }
  },
  suriMayor: {
    name: "Suri Mayor", sprite: "jefeSuri", size: 210, hp: 185, facing: 0, homeY: 160, minor: true, aura: "cyan", eyeColor: "cyan", coreColor: "cyan",
    circles: [[0, -30, 36], [0, 16, 28], [6, 58, 16], [-44, -20, 20], [44, -20, 20], [0, -78, 20]],
    points: { eyes: [[1.5, 61], [10.6, 61]], core: [0, -23], nest: [0, -84], beak: [6, 76], wingL: [-48, -16], wingR: [48, -16] }
  }
});

// ---------- Guacamayo Mayor (Yungas 1) ----------
BOSS_IDLE.guacamayo = swayIdle(120, 0.8, 22, 1.5, 0.08);
BOSS_AMBIENT.guacamayo = flapAmbient("magenta", "gold", 4, 0.08);
BOSS_POOLS.guacamayo = (b) => [["plumas", 3], ["pasada", 2], ["bandada", enemies.length < 4 ? (b.stage >= 2 ? 3 : 1) : 0]];
BOSS_ATTACKS.guacamayo = {
  // Dos abanicos de plumas; el segundo tapa los huecos del primero.
  plumas(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    if (a.t < 0.55) {
      b.core = b.eyes = a.t / 0.55;
      return;
    }
    if (a.phase < 2 && a.t > 0.55 + a.phase * 0.4) {
      a.phase++;
      bossFan("macaw", bossPoint(...b.def.points.beak), fanCount(4 + b.stage, 3), 0.19, 175, 0, a.phase === 2 ? 0.095 : 0);
    }
    if (a.t > 1.5) endBossAttack(b, 0.8);
  },
  // Se va a una punta y cruza la pantalla dejando caer plumas, con un hueco para pasar.
  pasada(b, a, dt) {
    const d = a.data;
    if (a.phase === 0) {
      d.side = d.side || (player.x < W / 2 ? 1 : -1);
      b.wings = Math.min(1, a.t / 0.7);
      b.x = approach(b.x, W / 2 + d.side * 170, 4, dt);
      b.y = approach(b.y, 130, 4, dt);
      if (a.t > 0.8) {
        a.phase = 1;
        a.t = 0;
        d.gap = rand(0.25, 0.75);
        d.n = 0;
        sfx("flap", 0.1);
      }
    } else if (a.phase === 1) {
      const u = Math.min(1, a.t / 1.7);
      b.x = W / 2 + d.side * lerp(170, -170, u);
      b.rot = approach(b.rot, d.side * 0.2, 6, dt);
      b.sx = 1 + Math.sin(a.t * 22) * 0.1;
      const total = scaled(14, diff.density, 8);
      while (d.n < total && u > d.n / total) {
        const at = d.n++ / total;
        if (Math.abs(at - d.gap) > 0.11) fireEnemyShot("macaw", b.x, b.y + 50, Math.PI / 2, 150 * difficultyMul());
      }
      if (u >= 1) {
        a.phase = 2;
        a.t = 0;
      }
    } else bossGoHome(b, a, dt, 0.7);
  },
  // Llama a los suyos.
  bandada(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    b.wings = Math.min(1, a.t / 0.6);
    if (a.phase === 0 && a.t > 0.6) {
      a.phase = 1;
      sfx("screech", 0.4);
      startWave("murcielagos", { n: 3 });
      if (b.stage === 3) startWave("enjambre", { n: 4 });
    }
    if (a.t > 1.3) endBossAttack(b, 0.9);
  }
};

// ---------- Águila de la Tormenta (Yungas 2) ----------
BOSS_IDLE.aguila = swayIdle(110, 0.65, 26, 1.1, 0.12);
BOSS_AMBIENT.aguila = flapAmbient("purple", "cyan", 2.8, 0.05);
BOSS_POOLS.aguila = (b) => [["abanico", 3], ["rayos", 3], ["picada", b.stage >= 2 ? 3 : 1]];
BOSS_ATTACKS.aguila = {
  abanico(b, a, dt) {
    bossIdleMove(b, dt * 0.6);
    if (a.t < 0.5) {
      b.core = a.t / 0.5;
      return;
    }
    if (a.phase < 3 && a.t > 0.5 + a.phase * 0.34) {
      a.phase++;
      bossFan("eagle", bossPoint(...b.def.points.beak), fanCount(3 + (b.stage > 1 ? 2 : 0), 3), 0.17, 185, a.phase === 2 ? 0.5 : 0);
    }
    if (a.t > 1.7) endBossAttack(b, 0.8);
  },
  // Rayos de verdad: se anuncian con una línea en el suelo.
  rayos(b, a, dt) {
    bossIdleMove(b, dt * 0.4);
    b.wings = b.core = Math.min(1, a.t / 0.5);
    if (a.phase === 0 && a.t > 0.3) {
      a.phase = 1;
      WAVES.rayos({ n: 2 + (b.stage === 3 ? 1 : 0) + diff.spread });
    }
    if (a.phase === 1 && b.stage >= 2 && a.t > 1.5) {
      a.phase = 2;
      bossFan("eagle", bossPoint(...b.def.points.beak), 3, 0.24, 170);
    }
    if (a.t > 2.2) endBossAttack(b, 0.8);
  },
  picada(b, a, dt) {
    if (a.phase === 1) return bossGoHome(b, a, dt, 1.1);
    b.sx = approach(b.sx, 0.82, 6, dt);
    if (bossDash(b, a, dt, { warn: 0.65, speed: 420, time: 0.95 })) a.phase = 1;
  }
};

// ---------- Quirquincho Mayor (Valles 1) ----------
const BALL_BOSS = { scale: 0.74, circles: [[0, 0, 50]] };
function bossCurl(b, on) {
  b.ball = on;
  b.spr = on ? tintedSpriteObj("jefeBolita", "#b8702e", 0.4) : sprites[b.def.sprite];
  b.scale = on ? BALL_BOSS.scale : 1;
  b.circles = on ? BALL_BOSS.circles : null;
  b.rot = 0;
  dustPuff(b.x, b.y + 30, 10, [150, 115, 75], 60);
  sfx(on ? "curl" : "land", 0.1);
}
BOSS_IDLE.quirquinchoMayor = swayIdle(70, 0.5, 5, 1.6, 0.05);
BOSS_AMBIENT.quirquinchoMayor = (b, dt) => {
  // Si le cambia la fase mientras rueda, se desenrolla.
  if (b.ball && !(b.attack && b.attack.name === "rodada")) bossCurl(b, false);
  if (b.state !== "dying" && !b.ball) b.sy = approach(b.sy, 1 - Math.sin(b.t * 2) * 0.015, 8, dt);
  if (!b.ball) bossDust(b, dt, "orange", "gold");
};
BOSS_POOLS.quirquinchoMayor = (b) => [["coraza", 3], ["pisoton", 2], ["rodada", b.stage >= 2 ? 4 : 2]];
BOSS_ATTACKS.quirquinchoMayor = {
  coraza(b, a, dt) {
    bossIdleMove(b, dt * 0.4);
    if (a.t < 0.6) {
      b.eyes = b.core = a.t / 0.6;
      return;
    }
    if (a.phase < (b.stage >= 2 ? 2 : 1) && a.t > 0.6 + a.phase * 0.55) {
      a.phase++;
      bossFan("quirquincho", bossPoint(...b.def.points.mouth), fanCount(3 + (b.stage > 1 ? 2 : 0), 3), 0.24, 140, 0, a.phase === 2 ? 0.12 : 0);
    }
    if (a.t > 1.7) endBossAttack(b, 0.8);
  },
  // Se para en dos patas (aviso) y al caer hace volar piedras.
  pisoton(b, a, dt) {
    if (a.phase === 0) {
      const u = Math.min(1, a.t / 0.75);
      b.sy = 1 + 0.12 * u;
      b.y = approach(b.y, b.homeY - 26, 5, dt);
      b.core = u;
      if (u >= 1) {
        a.phase = 1;
        a.t = 0;
        b.y = b.homeY + 8;
        b.sy = 0.88;
        addShake(0.7);
        sfx("crash", 0.1);
        dustPuff(b.x, b.y + 60, 14, [150, 115, 75], 110);
        shockwave(b.x, b.y + 40, 20, 260, 0.6, "rgba(255, 220, 170, 0.8)", 5);
        startWave("derrumbe", { n: 6 + b.stage * 2, soft: true });
      }
      return;
    }
    b.sy = approach(b.sy, 1, 6, dt);
    bossGoHome(b, a, dt, 1.5, 0.8);
  },
  // Se hace bolita y rueda rebotando en los bordes.
  rodada(b, a, dt) {
    const d = a.data;
    if (a.phase === 0) {
      b.jx = (Math.random() - 0.5) * 6;
      b.eyes = Math.min(1, a.t / 0.7);
      b.sy = 1 - 0.12 * b.eyes;
      if (a.t < 0.75) return;
      a.phase = 1;
      a.t = 0;
      b.sy = 1;
      bossCurl(b, true);
      const ang = aimAngle(b.x, b.y);
      const sp = (250 + b.stage * 25) * difficultyMul();
      // Que nunca salga casi horizontal: tardaría mucho en bajar.
      d.vx = Math.cos(ang) * sp;
      d.vy = Math.max(sp * 0.6, Math.sin(ang) * sp);
      return;
    }
    if (a.phase === 1) {
      b.x += d.vx * dt;
      b.y += d.vy * dt;
      b.rot += dt * 9 * sign(d.vx || 1);
      const bounce = () => {
        addShake(0.3);
        sfx("land", 0.08);
        dustPuff(b.x, b.y, 6, [150, 115, 75], 60);
      };
      if ((b.x < 54 && d.vx < 0) || (b.x > W - 54 && d.vx > 0)) {
        d.vx *= -1;
        bounce();
      }
      if ((b.y > H - 130 && d.vy > 0) || (b.y < 110 && d.vy < 0)) {
        d.vy *= -1;
        bounce();
      }
      if (chance(dt * 30)) dustPuff(b.x + rand(-20, 20), b.y + rand(10, 40), 1, [150, 115, 75], 16);
      // Se desenrolla arriba, nunca encima de la nave.
      if (a.t > 2.6 && b.y < 230 || a.t > 5.5) {
        a.phase = 2;
        a.t = 0;
        bossCurl(b, false);
      }
      return;
    }
    bossGoHome(b, a, dt, 1.0, 0.8);
  }
};

// ---------- Zorro Gris (Valles 2) ----------
BOSS_IDLE.zorroGris = swayIdle(135, 0.9, 12, 1.8, 0.14);
BOSS_AMBIENT.zorroGris = flapAmbient("cyan", "blue", 2.2, 0.02);
BOSS_POOLS.zorroGris = (b) => [["corridas", 3], ["zarpas", 3], ["jauria", enemies.length < 4 ? 2 : 0]];
BOSS_ATTACKS.zorroGris = {
  // Corridas seguidas: después de cada una se agazapa donde quedó y vuelve a saltar.
  corridas(b, a, dt) {
    if (a.phase >= (b.stage === 3 ? 3 : 2)) return bossGoHome(b, a, dt, 1.0, 0.8);
    if (!a.data.dir && b.y > H * 0.45) {
      // Pegó la vuelta: sube antes de volver a encarar.
      b.y -= 420 * dt;
      b.rot = approach(b.rot, 0, 6, dt);
      a.t = 0;
      return;
    }
    if (bossDash(b, a, dt, { warn: 0.6, speed: 460, time: 0.66, lead: 0.2, cry: "hiss" })) a.phase++;
  },
  zarpas(b, a, dt) {
    bossIdleMove(b, dt * 0.6);
    if (a.t < 0.55) {
      b.eyes = b.core = a.t / 0.55;
      return;
    }
    if (a.phase < 1 + b.stage && a.t > 0.55 + a.phase * 0.32) {
      a.phase++;
      const m = bossPoint(...b.def.points.mouth);
      if (a.phase % 2) fireEnemyShot("pumaClaw", m.x, m.y, aimAngle(m.x, m.y, 0.4, 230), 230 * difficultyMul());
      bossFan("vizcacha", m, fanCount(4, 2) , 0.3, 150);
    }
    if (a.t > 2.0) endBossAttack(b, 0.8);
  },
  jauria(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    b.eyes = Math.min(1, a.t / 0.6);
    if (a.phase === 0 && a.t > 0.6) {
      a.phase = 1;
      sfx("roar", 0.5);
      startWave("zorros", { n: 2, side: -1 });
      startWave("zorros", { n: b.stage >= 2 ? 2 : 1, side: 1 });
    }
    if (a.t > 1.4) endBossAttack(b, 1.0);
  }
};

// ---------- Suri Mayor (Puna 1) ----------
BOSS_IDLE.suriMayor = swayIdle(130, 1.1, 10, 4, 0.1);
BOSS_AMBIENT.suriMayor = (b, dt) => {
  if (b.state === "fight" || b.state === "roar") b.sy = 1 + Math.abs(Math.sin(b.t * 7)) * 0.03;
  bossDust(b, dt, "cyan", "white");
};
BOSS_POOLS.suriMayor = (b) => [["salazo", 3], ["nidada", 3], ["corrida", b.stage >= 2 ? 3 : 1], ["polvareda", b.stage >= 2 && tolvaneras.length < 2 ? 2 : 0]];
BOSS_ATTACKS.suriMayor = {
  salazo(b, a, dt) {
    bossIdleMove(b, dt * 0.6);
    if (a.t < 0.5) {
      b.eyes = b.core = a.t / 0.5;
      return;
    }
    if (a.phase < 2 + (b.stage === 3 ? 1 : 0) && a.t > 0.5 + a.phase * 0.42) {
      a.phase++;
      bossFan("salt", bossPoint(...b.def.points.beak), fanCount(5 + (b.stage > 1 ? 2 : 0), 3), 0.17, 190, 0, a.phase === 2 ? 0.085 : 0);
    }
    if (a.t > 1.9) endBossAttack(b, 0.8);
  },
  // Se le viene encima corriendo.
  corrida(b, a, dt) {
    if (a.phase === 1) return bossGoHome(b, a, dt, 1.1);
    if (bossDash(b, a, dt, { warn: 0.65, speed: 440, time: 0.9, lead: 0.2, cry: "hiss" })) {
      a.phase = 1;
      dustPuff(b.x, b.y + 50, 10, [196, 176, 150], 70);
    }
  },
  // Corre en zigzag, como escapan los suris, y va dejando huevos.
  nidada(b, a, dt) {
    const d = a.data;
    if (a.phase === 0) {
      b.wings = Math.min(1, a.t / 0.55);
      b.jx = (Math.random() - 0.5) * 3;
      if (a.t < 0.55) return;
      a.phase = 1;
      a.t = 0;
      d.vx = (player.x < b.x ? -1 : 1) * 330;
      d.flip = 0.6;
      d.egg = 0.15;
      d.left = Math.max(2, 3 + b.stage + diff.spread);
      return;
    }
    if (a.phase === 1) {
      d.flip -= dt;
      if (d.flip <= 0 || (b.x < 70 && d.vx < 0) || (b.x > W - 70 && d.vx > 0)) {
        d.vx *= -1;
        d.flip = rand(0.5, 0.85);
        dustPuff(b.x, b.y + 50, 6, [196, 176, 150], 50);
      }
      b.x += d.vx * difficultyMul() * dt;
      b.y = approach(b.y, b.homeY + 60 * Math.sin(a.t * 2.2), 4, dt);
      b.rot = approach(b.rot, -sign(d.vx) * 0.22, 7, dt);
      d.egg -= dt;
      if (d.egg <= 0 && d.left > 0) {
        d.left--;
        d.egg = 0.42;
        const p = bossPoint(...b.def.points.nest);
        spawnEnemy("huevo", { x: clamp(p.x, 30, W - 30), y: p.y + rand(120, 260) });
        sfx("pop", 0.08);
      }
      if (d.left <= 0 && d.egg <= 0) {
        a.phase = 2;
        a.t = 0;
      }
      return;
    }
    bossGoHome(b, a, dt, 0.9, 0.9);
  },
  polvareda(b, a, dt) {
    bossIdleMove(b, dt * 0.5);
    b.wings = Math.min(1, a.t / 0.5);
    b.sx = 1 + Math.sin(a.t * 24) * 0.08;
    if (a.phase === 0 && a.t > 0.5) {
      a.phase = 1;
      sfx("gust", 0.2);
      spawnTolvanera(-50, rand(260, 400), rand(75, 100), rand(10, 30));
      spawnTolvanera(W + 50, rand(260, 400), -rand(75, 100), rand(10, 30));
    }
    if (a.t > 1.3) {
      b.sx = 1;
      endBossAttack(b, 0.9);
    }
  }
};
