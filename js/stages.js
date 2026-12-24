"use strict";
// Episodios: fondo, música, niebla, partículas de ambiente y el guion de
// oleadas de cada nivel. El fondo avanza hasta llegar arriba de todo justo
// cuando aparece el jefe (en los Valles, el templo del Puma).

const STAGES = [
  {
    id: "yungas",
    episode: "Episodio 1",
    region: "Yungas",
    subtitle: "Ceja de selva",
    background: "bgYungas",
    music: ["musica/cap 1-yungas/yungas.mp3", "musica/yungas.mp3"],
    mist: { tint: null, alpha: 0.2, speed: 2.0, top: true },
    ambient: "spores",
    dust: [70, 110, 80],
    accent: "#8ff5c0",
    bossTime: 58,
    boss: "yungas",
    restored: "Yungas restauradas",
    // Mundo cilíndrico (js/cilindro.js): segundos en que aparece un sello en el
    // suelo. Si se rompe uno, el mapa se enrolla; al volver, el nivel sigue
    // desde "resume" (las últimas oleadas y el jefe).
    tube: { world: "cilindro", seals: [4, 21, 37], resume: 50 },
    next: "Próximo: Valles y Quebradas",
    prewarm: ["bat", "insect", "beetle", "macaw", "eagle"],
    // Relleno: grupitos que salen entre oleadas para que la pantalla no quede vacía
    // (cada cuánto, según diff.fillerEvery). Solo bichos livianos, que disparan
    // poco o nada: los que tiran abanicos quedan en las oleadas del guion.
    filler: [["murcielagos", { n: 3 }], ["enjambre", { n: 6 }], ["escarabajos", { n: 2 }]],
    waves: [
      [1.0, "murcielagos", { n: 3 }],
      [4.0, "enjambre", { n: 5 }],
      [7.5, "guacamayos", { n: 1, drop: "shot" }],
      [10.5, "murcielagos", { n: 4 }],
      [13.5, "escarabajos", { n: 2 }],
      [16.5, "enjambre", { n: 6 }],
      [19.5, "guacamayos", { n: 2 }],
      [23.0, "aguila", { n: 1, drop: "shot" }],
      [27.0, "murcielagos", { n: 5 }],
      [30.0, "escarabajos", { n: 3 }],
      [32.5, "enjambre", { n: 6 }],
      [35.0, "guacamayos", { n: 1 }],
      [37.5, "aguila", { n: 1 }],
      [39.0, "murcielagos", { n: 3 }],
      [42.5, "enjambre", { n: 7 }],
      [45.5, "escarabajos", { n: 3 }],
      [47.5, "guacamayos", { n: 2, drop: "life" }],
      [50.5, "aguila", { n: 2 }],
      [54.0, "murcielagos", { n: 6 }]
    ]
  },
  {
    id: "valles",
    episode: "Episodio 2",
    region: "Valles y Quebradas",
    subtitle: "Valles intermontanos",
    background: "bgValles",
    music: ["musica/cap 2-valles y quebradas/Ascent_To_The_Sun_Temple.mp3"],
    mist: { tint: "#c08a58", tintAmount: 0.6, alpha: 0.2, speed: 2.3, top: false },
    ambient: "dust",
    dust: [150, 112, 72],
    accent: "#ffcf8a",
    bossTime: 62,
    boss: "puma",
    restored: "Valles restaurados",
    // La quebrada (js/mundos.js): se rompe el tapón de rocas.
    tube: { world: "quebrada", seals: [5, 21, 36], resume: 50 },
    next: "Próximo: Puna",
    prewarm: ["zorro", "lagarto", "vizcacha", "quirquincho"],
    filler: [["zorros", { n: 3 }], ["zorros", { n: 4 }], ["lagartos", { n: 3 }]],
    waves: [
      [1.0, "zorros", { n: 3, side: -1 }],
      [4.5, "lagartos", { n: 3 }],
      [8.0, "zorros", { n: 4, side: 1 }],
      [11.5, "vizcachas", { n: 2, drop: "shot" }],
      [15.5, "quirquinchos", { n: 1 }],
      [17.5, "zorros", { n: 3, side: -1 }],
      [21.0, "serpientes", { n: 1 }],
      [25.0, "lagartos", { n: 4 }],
      [27.5, "vizcachas", { n: 1 }],
      [31.0, "zorros", { n: 3, side: -1 }],
      [31.8, "zorros", { n: 3, side: 1 }],
      [35.0, "quirquinchos", { n: 2, drop: "shot" }],
      [39.0, "serpientes", { n: 1 }],
      [40.5, "lagartos", { n: 3 }],
      [44.0, "vizcachas", { n: 3 }],
      [48.0, "zorros", { n: 5 }],
      [50.5, "quirquinchos", { n: 1, drop: "life" }],
      [51.0, "vizcachas", { n: 2 }],
      [55.0, "serpientes", { n: 2 }],
      [58.0, "lagartos", { n: 5 }]
    ]
  }
];

// ---------- Oleadas ----------
const WAVES = {
  zorros(o) {
    const side = o.side || (chance(0.5) ? -1 : 1);
    const lane = rand(0, 1) < 0.5;
    for (let i = 0; i < o.n; i++) {
      const ax = side < 0 ? 90 + i * ((W - 180) / Math.max(1, o.n - 1)) : W - 90 - i * ((W - 180) / Math.max(1, o.n - 1));
      queueEnemy(i * 0.28, "zorro", { side, ax: clamp(ax + rand(-15, 15), 70, W - 70), ay: lane ? 150 + (i % 2) * 60 : rand(120, 240), drop: i === o.n - 1 ? o.drop : null });
    }
  },
  lagartos(o) {
    for (let i = 0; i < o.n; i++) {
      const x = 70 + (i + 0.5) * ((W - 140) / o.n);
      queueEnemy(i * 0.22, "lagarto", { x, y: -60 - (i % 2) * 40, side: i % 2 ? 1 : -1, phase: rand(0, 0.3), drop: i === 0 ? o.drop : null });
    }
  },
  vizcachas(o) {
    for (let i = 0; i < o.n; i++) {
      const x = o.n === 1 ? rand(120, W - 120) : 90 + i * ((W - 180) / (o.n - 1));
      queueEnemy(i * 0.5, "vizcacha", { x, y: -40, holdY: rand(110, 190), delayFirst: 0.05 + i * 0.1, drop: i === 0 ? o.drop : null });
    }
  },
  quirquinchos(o) {
    for (let i = 0; i < o.n; i++) {
      const x = o.n === 1 ? rand(140, W - 140) : 130 + i * (W - 260);
      queueEnemy(i * 0.8, "quirquincho", { x, y: -60, holdY: rand(120, 190), drop: i === 0 ? o.drop : null });
    }
  },
  serpientes(o) {
    for (let i = 0; i < o.n; i++) {
      queueEnemy(i * 2.2, "serpiente", { x: o.n === 1 ? rand(140, W - 140) : i % 2 ? W - 130 : 130, y: -30, drop: i === 0 ? o.drop : null });
    }
  },
  murcielagos(o) {
    for (let i = 0; i < o.n; i++) {
      queueEnemy(i * 0.35, "bat", { x: rand(60, W - 60), y: -40 - rand(0, 30), drop: i === 0 ? o.drop : null });
    }
  },
  enjambre(o) {
    spawnSwarm(o.n, rand(120, W - 120), -40, {});
  },
  escarabajos(o) {
    for (let i = 0; i < o.n; i++) queueEnemy(i * 0.9, "beetle", { x: rand(70, W - 70), y: -40, drop: i === 0 ? o.drop : null });
  },
  guacamayos(o) {
    for (let i = 0; i < o.n; i++) queueEnemy(i * 0.7, "macaw", { side: i % 2 ? 1 : -1, drop: i === 0 ? o.drop : null });
  },
  aguila(o) {
    for (let i = 0; i < o.n; i++) queueEnemy(i * 1.6, "eagle", { cx: o.n === 1 ? rand(170, W - 170) : i ? W - 170 : 170, circleTime: 4.5 + i, drop: i === 0 ? o.drop : null });
  }
};

function spawnSwarm(n, x0, y0, opts) {
  const sw = { n, x0, y0, ax: opts.ax ?? rand(90, 150), fx: rand(0.8, 1.1), vy: opts.vy ?? 70, maxY: opts.maxY ?? rand(180, 260), diveStart: opts.diveStart ?? rand(2.2, 3.0) };
  for (let i = 0; i < n; i++) spawnEnemy("insect", { swarm: sw, idx: i, x: x0, y: y0 });
  sfx("swarm", 0.3);
}

// ---------- Mundo: fondo, niebla y ambiente ----------
const world = { scroll: 0, travel: 0, speed: 0, drawnH: 0, mist: [], mistT: 0, ambient: [], stage: null, softMist: null };

function setupWorld(stage) {
  world.stage = stage;
  const bg = sprites[stage.background];
  world.drawnH = bg ? bg.oh * (W / bg.ow) : H;
  world.travel = Math.max(0, world.drawnH - H);
  world.speed = world.travel / (stage.bossTime + 3);
  world.scroll = 0;
  world.mist = [];
  world.ambient = [];
  world.mistT = 0;
  world.softMist = softMistCanvas(stage.mist.tint, stage.mist.tintAmount || 0);
  processedBackground(stage.background, stage.bgFilter);
  world.snow = false;
  world.groundV = 0;
  // Niebla ya presente al empezar.
  for (let i = 0; i < 4; i++) spawnMist(rand(-200, H));
}

// La niebla original tiene bordes rectos: se le aplica un degradado circular
// para que cada nube tenga bordes suaves.
function softMistCanvas(tint, amount) {
  const src = tint ? tintedSprite("mist", tint, amount) : sprites.mist && sprites.mist.img;
  if (!src) return null;
  const c = document.createElement("canvas");
  c.width = src.width || src.naturalWidth;
  c.height = src.height || src.naturalHeight;
  const x = c.getContext("2d");
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = "destination-in";
  const g = x.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, Math.max(c.width, c.height) / 2);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.6, "rgba(0,0,0,0.75)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

function spawnMist(y) {
  const top = world.stage.mist.top && chance(0.3);
  world.mist.push({
    x: rand(-60, W + 60), y: y ?? -260, scale: rand(0.7, 1.3), flip: chance(0.5),
    alpha: world.stage.mist.alpha * (top ? 0.45 : rand(0.7, 1.1)), speed: rand(0.85, 1.15) * (top ? 1.7 : 1), top
  });
}

function updateWorld(dt) {
  const s = world.stage;
  if (!s) return;
  const push = Math.max(0, player.thrust) * (player.visible ? 1 : 0);
  const before = world.scroll;
  if (world.scroll < world.travel) {
    // Con un jefe en pantalla el suelo avanza más lento (con el jefe intermedio, mucho más).
    const slow = boss ? (boss.def.midboss ? 0.3 : 0.6) : 1;
    world.scroll = Math.min(world.travel, world.scroll + world.speed * (1 + push * 0.12) * slow * dt);
  }
  // Velocidad del suelo en pantalla: la usan los enemigos que caminan o están en el piso.
  world.groundV = dt > 0 ? (world.scroll - before) / dt : 0;
  // La niebla sigue pasando aunque el suelo se detenga: sensación de vuelo.
  const mistSpeed = Math.max(55, world.speed * s.mist.speed) * (1 + push * 0.2);
  for (const m of world.mist) m.y += mistSpeed * m.speed * dt;
  world.mist = world.mist.filter((m) => m.y < H + 260);
  world.mistT -= dt;
  if (world.mistT <= 0) {
    world.mistT = rand(2.2, 3.6);
    spawnMist();
  }
  // Partículas de ambiente: esporas brillantes (Yungas), polvo (Valles), viento o nieve (Puna).
  const kind = world.snow ? "snow" : s.ambient;
  const target = kind === "snow" ? 70 : kind === "wind" ? 18 : 26;
  while (world.ambient.length < target) {
    const first = game.stageTime < 0.1 && world.ambient.length < target * 0.8;
    if (kind === "wind") {
      world.ambient.push({ kind, x: first ? rand(0, W) : rand(-140, -10), y: first ? rand(0, H) : rand(-60, H * 0.85), vx: rand(260, 420), vy: rand(60, 120), len: rand(14, 34), a: rand(0.12, 0.3), sway: 0, size: 1 });
    } else {
      world.ambient.push({ kind, x: rand(0, W), y: first || kind === "snow" && chance(0.3) ? rand(0, H) : rand(-30, -5), vy: kind === "snow" ? rand(30, 70) : rand(18, 45), sway: rand(0, TAU), size: kind === "snow" ? rand(1.5, 3.2) : rand(1.2, 2.6), a: rand(0.3, 0.8) });
    }
  }
  for (const p of world.ambient) {
    if (p.kind === "wind") {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      continue;
    }
    p.y += (p.vy + mistSpeed * (p.kind === "snow" ? 0.15 : 0.3)) * dt;
    p.sway += dt * 1.3;
    p.x += Math.sin(p.sway) * (p.kind === "snow" ? 22 : 12) * dt + (s.ambient === "dust" ? 10 * dt : 0);
  }
  world.ambient = world.ambient.filter((p) => p.y < H + 10 && p.x < W + 40 && (p.kind === kind || p.kind === undefined));
}

function drawWorld() {
  const s = world.stage;
  const bg = s && processedBackground(s.background, s.bgFilter);
  if (!bg) {
    ctx.fillStyle = "#101814";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const k = W / bg.width;
  const top = -(world.travel - world.scroll);
  // Solo se copia la franja visible del fondo.
  const srcY = Math.max(0, -top / k - 2);
  const srcH = Math.min(bg.height - srcY, (H + 8) / k);
  ctx.drawImage(bg, 0, srcY, bg.width, srcH, 0, top + srcY * k, W, srcH * k);
}

function drawMistLayer(topLayer) {
  const img = world.softMist;
  if (!img) return;
  for (const m of world.mist) {
    if (m.top !== topLayer) continue;
    const w = img.width * 0.9 * m.scale;
    const h = img.height * 0.9 * m.scale;
    ctx.save();
    ctx.globalAlpha = m.alpha;
    ctx.translate(m.x, m.y);
    if (m.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

function drawAmbient() {
  const s = world.stage;
  if (!s) return;
  if (world.snow) {
    ctx.save();
    ctx.fillStyle = "#f4f8ff";
    for (const p of world.ambient) {
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else if (s.ambient === "wind") {
    ctx.save();
    ctx.strokeStyle = "#f1e9dc";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    for (const p of world.ambient) {
      const k = p.len / Math.hypot(p.vx, p.vy);
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k);
      ctx.stroke();
    }
    ctx.restore();
  } else if (s.ambient === "spores") {
    additive(() => {
      for (const p of world.ambient) glow(GLOW.green, p.x, p.y, p.size * 3, p.a * (0.6 + 0.4 * Math.sin(p.sway * 3)));
    });
  } else {
    ctx.save();
    ctx.fillStyle = "#e8c79a";
    for (const p of world.ambient) {
      ctx.globalAlpha = p.a * 0.5;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.restore();
  }
}
