"use strict";
// Los mundos 2.5D: lo común a las tres regiones y el cilindro de las Yungas.
// Los de los Valles (cuesta y quebrada) y la Puna (planeta, ojo de agua y caldera)
// están en mundos.js.
//
// Cada pantalla tiene su tramo 3D ("tube" en js/niveles.js). En el suelo aparece un
// sello: al romperlo, la tierra se raja, el mapa se despega y se enrolla en un
// cilindro. Si nadie lo rompe, cede solo. Al volver, el nivel sigue donde estaba.
//
// Tramos del cilindro (la primera pantalla recorre el lomo; la segunda, el túnel;
// la tercera, la persecución y la serpiente):
//
//   quiebre      la cámara baja de "visto desde arriba" a "visto desde atrás"
//   lomo         se vuela por afuera del cilindro, girando 360 grados
//   fuga         la cámara da media vuelta: los enemigos persiguen desde atrás
//   serpiente    la serpiente gigante pasa de largo y se enrosca en el cilindro
//   vuelco       el cilindro se abre y se cierra para el otro lado: ahora es un túnel
//   tunel        se vuela por adentro, a toda velocidad
//   luz          el final del túnel
//   despliegue   el mapa se vuelve a aplanar y sigue el nivel (viene el jefe)
//
// Posición de las cosas: a = ángulo alrededor del cilindro, h = altura sobre el
// suelo, z = distancia hacia adelante. La nave dispara siempre hacia z+.

const T3 = { on: false, pending: null, ready: false, sealed: false };

const FLY_H = 34;            // altura a la que vuelan la nave y los enemigos
const SHIP_Z = -200;         // lugar de la nave (z = 0 es el centro de la pantalla)
const SHIP_ZMIN = -290;
const SHIP_ZMAX = -40;
const L_OUT = 480;           // medio perímetro del cilindro por afuera
const L_IN = 720;            // medio perímetro del túnel
const SPR3 = 1.7;            // los enemigos se dibujan más grandes: se ven de lejos

const wrapPi = (a) => angleDiff(0, a);
const ss = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const C3 = {
  cyan: [0.42, 0.93, 1], blue: [0.3, 0.55, 1], white: [1, 1, 1], orange: [1, 0.58, 0.22], red: [1, 0.24, 0.2],
  purple: [0.72, 0.38, 1], magenta: [1, 0.3, 0.78], gold: [1, 0.82, 0.42], green: [0.5, 1, 0.62]
};

const FAR_CAM = 360 / Math.tan((20 * Math.PI) / 180);
const CAMS = {
  plano: { pitch: Math.PI / 2, dist: FAR_CAM, fov: (40 * Math.PI) / 180, fz: 0, fh: 0 },
  lomo: { pitch: 0.46, dist: 570, fov: 1.27, fz: 5, fh: 30 },
  fuga: { pitch: 0.38, dist: 560, fov: 1.32, fz: 0, fh: 40 },
  serpiente: { pitch: 0.5, dist: 610, fov: 1.24, fz: 25, fh: 30 },
  tunel: { pitch: 0.1, dist: 520, fov: 1.42, fz: -40, fh: 150 }
};

// "dim" oscurece el suelo, "strata" marca las capas de roca, "hot" pasa las
// grietas de luz fría a lava y "sea" pone cielo de día y un mar de nubes abajo.
const LOOK_EXTRA = { dim: 1, strata: 0, hot: 0, sea: 0 };
const LOOK = {
  alba: { fog: [0.54, 0.67, 0.68], deep: [0.05, 0.13, 0.17], rim: [0.42, 0.5, 0.3], fogD: 1900, inside: 0, veins: 0, relief: 17, bloom: 0.4, dim: 0.8, sea: 1 },
  lomo: { fog: [0.13, 0.4, 0.42], deep: [0.012, 0.05, 0.075], rim: [0.25, 0.85, 0.9], fogD: 1750, inside: 0, veins: 0, relief: 17, bloom: 0.85 },
  tunel: { fog: [0.2, 0.52, 0.5], deep: [0.01, 0.04, 0.05], rim: [0.3, 0.9, 0.8], fogD: 1500, inside: 1, veins: 0.75, relief: 20, bloom: 1 }
};

// Los mundos (stage.tube.world):
//   first     tramo con el que empieza       seal    qué se rompe en el suelo
//   look      colores al despegarse          color   color de las grietas
//   g1        saturación, brillo y contraste del dibujo en 3D (en 2D, el "tone" de la pantalla)
//   exit      desde qué forma se vuelve a aplanar al final (la pantalla puede traer la suya)
//   tex       imágenes que tienen que estar en la placa
const WORLDS = {
  cilindro: {
    first: "quiebre", look: "lomo", seal: "sello", color: "purple", g1: [0.92, 0.92, 1.2],
    exit: { cam: "tunel", look: "lomo", white: [1, 0.98, 0.9] }, tex: ["bat", "insect", "beetle", "macaw", "eagle", "macawShot", "eagleShot", "orbShot", "pumaCore", "serpCabeza"]
  }
};
const worldOf = (stage) => WORLDS[stage.tube.world];

// ---------- Sonidos ----------
Object.assign(SFX, {
  earthTear() {
    duckMusic(0.08, 2600);
    zap(70, 24, 2.4, 0.26, 0, "sawtooth");
    noise(2.6, 0.3, 240, 60, 0, "lowpass", 0.8);
    noise(1.4, 0.16, 2600, 300, 0.1, "bandpass", 0.9);
    noise(2.2, 0.1, 300, 3400, 1.0, "bandpass", 0.7);
    chord([196, 294, 392, 587], 1.8, 0.09, 2.2, "triangle");
  },
  cameraSwing() {
    noise(1.0, 0.18, 260, 2400, 0, "bandpass", 0.8);
    tone(180, 640, 0.9, "sine", 0.06);
  },
  gateClose() {
    zap(110, 38, 0.9, 0.26, 0, "square");
    noise(0.7, 0.2, 900, 70, 0, "lowpass", 0.8);
    chord([147, 220, 330], 1.2, 0.08, 0.05, "sine");
  },
  rootBreak() {
    noise(0.35, 0.2, 1900, 180, 0, "bandpass", 1);
    zap(240, 60, 0.3, 0.14, 0, "square");
  },
  lightOut() {
    noise(2.2, 0.2, 300, 5200, 0, "bandpass", 0.5);
    chord([392, 494, 587, 784], 2.4, 0.1, 0.4, "sine");
  }
});

// ---------- El sello en el suelo (todavía en 2D) ----------
ENEMY_DEFS.sello = {
  sprite: "pumaCore", size: 118, hp: 14, points: 500, contact: 0, facing: 0, turn: 0, charge: 8, drop: 0, hit: [0.5, 0.5],
  eyes: [[0, 0]], ground: true, heavy: true, noContact: true, noSpirit: true, noRevenge: true, teleColor: "purple"
};

const SEAL_LOOK = { crack: "190, 120, 255", glow: "purple", glow2: "cyan", power: 1, text: "¡ROMPÉ EL SELLO!", ink: "#f0dcff", halo: "#b26bff" };

BEHAVIOR.sello = {
  init(e) {
    e.state = "idle";
    e.autoFace = false;
    e.data = { cracks: [], hits: 0 };
    for (let i = 0; i < 11; i++) {
      let a = (i / 11) * TAU + rand(-0.2, 0.2);
      let x = 0;
      let y = 0;
      const pts = [[0, 0]];
      for (let k = 0; k < 7; k++) {
        a += rand(-0.55, 0.55);
        x += Math.cos(a) * rand(12, 24);
        y += Math.sin(a) * rand(12, 24);
        pts.push([x, y]);
      }
      e.data.cracks.push(pts);
    }
    e.onDamage = () => {
      e.data.hits++;
      addShake(0.05);
      if (chance(0.5)) dustPuff(e.x + rand(-30, 30), e.y + rand(-30, 30), 2, [70, 110, 80], 40);
    };
    e.onDeath = () => {
      // Al morir el jefe se limpia la pantalla: eso no cuenta como romperlo.
      if (e.onScreen && !boss && !game.bossStarted) T3.pending = { x: e.x, y: e.y };
    };
  },
  update(e, dt) {
    e.y += world.groundV * dt;
    if (!e.def.seal3) e.rot += dt * 0.25;
    // Si nadie lo rompió, cede solo: ninguna pantalla se queda sin su parte 3D.
    const late = game.stageTime > STAGES[game.stageIndex].bossTime - 4;
    if (e.y > H - 200 || (late && e.onScreen)) {
      if (player.alive && !boss && !game.bossStarted) {
        e.dead = true;
        e.onDeath();
      }
    }
    if (game.bossStarted) e.escaped = true;
  },
  draw(e) {
    const look = e.def.seal3 || SEAL_LOOK;
    const hurt = 1 - e.hp / e.maxHp;
    const pulse = 0.6 + 0.4 * Math.sin(e.t * 4);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const n = 2 + Math.round((0.25 + hurt * 0.75) * 6);
    for (const [width, color, add] of [[5, "rgba(8, 4, 14, 0.75)", false], [2.2, `rgba(${look.crack}, ${0.5 + 0.5 * pulse})`, true]]) {
      ctx.globalCompositeOperation = add ? "lighter" : "source-over";
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (const pts of e.data.cracks) {
        ctx.beginPath();
        pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    }
    ctx.restore();
    additive(() => {
      glow(GLOW[look.glow], e.x, e.y, 96 + 18 * pulse, look.power * (0.5 + 0.3 * hurt));
      glow(GLOW[look.glow2], e.x, e.y, 50 + 10 * pulse, look.power * 0.5);
    });
    drawSpr(e.spr, e.x + 4, e.y + 6, e.size, e.rot, 1, 1, 0.45, "shadow");
    drawSpr(e.spr, e.x + (hurt ? rand(-1, 1) * hurt * 2 : 0), e.y, e.size, e.rot);
    additive(() => glow(GLOW[look.glow], e.x, e.y, 26, look.power * (0.4 + 0.5 * pulse) * (e.def.seal3 ? hurt : 1)));
    if (e.flash > 0) drawSpr(e.spr, e.x, e.y, e.size, e.rot, 1, 1, Math.min(1, e.flash / 0.09) * 0.8, "white");
    if (e.y > 70 && e.y < H * 0.8) {
      const a = clamp((e.y - 70) / 40, 0, 1) * (0.7 + 0.3 * pulse);
      drawText(look.text, e.x, e.y - 62, 13, look.ink, "center", { alpha: a, spacing: 1.5, glow: look.halo });
    }
  }
};

// Se llama en cada cuadro del nivel plano: hace aparecer el sello.
function updateSeals(stage) {
  if (!stage.tube || !T3.ready || !G3.ok || T3.done || !worldReady(worldOf(stage), stage)) return;
  // Si las imágenes tardaron en llegar, sale más tarde (pero no encima del jefe).
  if (!T3.sealed && game.stageTime >= stage.tube.seal && game.stageTime < stage.bossTime - 12) {
    T3.sealed = true;
    spawnEnemy(worldOf(stage).seal, { x: W / 2 + pick([-70, 60, 20]), y: -80 });
  }
  if (T3.pending) startTube(T3.pending.x, T3.pending.y);
}

function resetTube() {
  T3.on = false;
  T3.pending = null;
  T3.done = false;
  T3.sealed = false;
  game.tubeTime = 0;
  const s = STAGES[game.stageIndex];
  if (s && s.tube && T3.ready && G3.ok) worldReady(worldOf(s), s);
}

// Las imágenes de cada mundo suben a la placa al empezar su pantalla. De los
// fondos queda uno solo por vez.
function worldReady(w, stage) {
  const bg = stage.background;
  if (w.ready && G3.tex[bg]) return true;
  if (!sprites[bg]) return false; // todavía está llegando
  if (TEX_FROM_DATA && ![bg, ...w.tex].every((k) => texData[k])) return false;
  for (const k of w.tex) {
    g3Texture(k);
    g3BodyMesh(k);
  }
  if (T3.ground && T3.ground !== bg) g3Forget(T3.ground);
  T3.ground = bg;
  g3Texture(bg, true);
  return (w.ready = true);
}

// Se prepara al cargar el juego. Si la compu no tiene WebGL2, T3.ready queda en
// false, no aparecen sellos y el nivel se juega como siempre.
function initTube() {
  initWorldSprites();
  if (!g3Init()) return;
  g3LoadTextureData((ok) => {
    if (T3.ready) return; // llegaron las imágenes de otra pantalla
    if (texData.serpCabeza) sprites.serpCabeza = makeSprite(texData.serpCabeza, null);
    if (ok === false || !sprites.serpCabeza || (TEX_FROM_DATA && !texData.player)) return;
    try {
      for (const key of ["player", "powerShot", "powerLife", "bombIcon"]) g3Texture(key);
      g3BodyMesh("player");
      T3.ready = true;
    } catch (e) {
      console.warn("No se pudieron preparar las texturas 3D:", e.message);
    }
  });
}

// Cuánto va de la pantalla (0 a 1), contando la parte 3D: los enemigos aprietan más al final.
const TUBE_SECS = 60;
function levelProgress(s) {
  const share = s.tube && T3.ready ? TUBE_SECS : 0;
  const done = !T3.done ? 0 : T3.on ? Math.min(T3.time, share) : share;
  return clamp((game.stageTime + done) / (s.bossTime + share), 0, 1);
}

// ---------- Empezar y terminar ----------
function startTube(x, y) {
  const stage = STAGES[game.stageIndex];
  const base = worldOf(stage);
  const { look = base.look, exit = base.exit, g1 = base.g1 } = stage.tube; // la pantalla puede traer sus colores
  const w = { ...base, g0: stage.tone, look, exit, g1 };
  for (const e of enemies) {
    if (e.dead || e.type === w.seal) continue;
    if (e.onScreen && !e.snake) purifyEffect(e.spr, e.x, e.y, e.size, e.rot + e.def.facing, e.sx, e.sy, false);
  }
  for (const it of items.slice()) collectItem(it);
  enemies.length = 0;
  enemyShots.length = 0;
  spawnQueue.length = 0;
  playerShots.length = 0;
  items.length = 0;
  decals.length = 0;
  clearHazards();
  Object.assign(T3, {
    on: true, pending: null, done: true, time: 0, phase: "", pt: 0, script: null, si: 0,
    L: L_OUT, roll: 0, k: 1, flow: world.speed, flowAdd: 0, relief: 0, grade: 0, shade: 0, bendX: 0, bendY: 0, bendSign: 1, bendAmt: 0,
    dip: 0, aC: 0, U0: 0.5, uS: 1, vS: -1, V0: H / 2 + world.travel - world.scroll,
    world: w, shape: null, fold: [0, 0, 0, 0], alt: [0, 0, 0, 0], fixed: false, limA: 0, follow: 0, lean: 0.2, reach: 1700, loop: 0, tear: 1,
    flood: null, lanes: [], lava: null, whiteCol: w.exit.white, vanDir: null,
    cam: { ...CAMS.plano, yaw: 0, roll: 0 }, look: { ...LOOK_EXTRA, ...LOOK[w.look], fogD: 60000, bloom: 0, veins: 0, relief: 0, dim: 1, strata: 0 },
    ship: { a: ((player.x - W / 2) * Math.PI) / L_OUT, z: H / 2 - player.y, h: 0, va: 0, vz: 0, yaw: 0, spin: 0, auto: null },
    crack: { a: ((x - W / 2) * Math.PI) / L_OUT, z: H / 2 - y, r: 0, w: 0 },
    pulse: { a: 0, z: 0, r: 0, w: 0, v: 0, col: C3.cyan },
    foes: [], shots: [], bolts: [], drops: [], roots: [], rocks: [], parts: [], lines: [], snake: null,
    flash: { dir: [0, 0.3, 1], w: 0, next: 1 }, banner: null, white: 0, radial: 0, aberration: 0, mist: 1, spin: 0, lastNow: 0
  });
  player.controllable = false;
  player.autopilot = null;
  player.superActive = 0;
  player.invulnerable = Math.max(player.invulnerable, 5.2);
  hitStop(0.16);
  game.slowmo = 0.7;
  addShake(1);
  sfx("thunder", 0.1);
  sfx("earthTear", 1);
  flashAt(x, y, 240, "white", 0.5);
  shockwave(x, y, 20, 620, 1.1, w.wave || "rgba(214, 170, 255, 0.95)", 9);
  shockwave(x, y, 10, 420, 0.8, "rgba(170, 245, 255, 0.95)", 5);
  setPulse(T3.crack.a, T3.crack.z, 900, 1.6, C3[w.color]);
  for (let i = 0; i < 70; i++) {
    const w = rand(0, TAU);
    const r = rand(20, 330);
    addRock({ a: T3.crack.a + (Math.cos(w) * r * Math.PI) / L_OUT, z: T3.crack.z + Math.sin(w) * r * 1.3, h: -14, size: rand(4, 17), delay: 0.25 + r / 420, vh: rand(120, 330), va: Math.cos(w) * rand(0.05, 0.3), vz: Math.sin(w) * rand(10, 80), grav: 150, life: rand(3, 5.5), ...(T3.world.rock || {}) });
  }
  setPhase(T3.world.first);
}

// Vuelve al nivel plano, que sigue en el mismo punto del mapa y con las oleadas que faltaban.
function finishTube() {
  T3.on = false;
  // Lo que haya largado un aviso demorado mientras se jugaba en 3D no cuenta.
  enemies.length = 0;
  enemyShots.length = 0;
  spawnQueue.length = 0;
  clearHazards();
  game.fillerT = 3;
  player.x = clamp(W / 2 + (T3.ship.a * L_OUT) / Math.PI, 26, W - 26);
  player.y = clamp(H / 2 - T3.ship.z, 70, H - 66);
  player.prevX = player.x;
  player.prevY = player.y;
  player.vx = player.vy = 0;
  player.controllable = player.alive;
  player.invulnerable = Math.max(player.invulnerable, 1);
  for (const it of T3.drops) if (!it.dead) dropItem(it.kind, player.x + rand(-60, 60), player.y - 160);
}

function setPhase(name) {
  // Cada pantalla puede saltear tramos y cambiarles el guion y la duración.
  const { path = {}, scripts = {}, ends = {} } = STAGES[game.stageIndex].tube;
  name = path[T3.phase] || name;
  T3.phase = name;
  T3.pt = 0;
  T3.si = 0;
  T3.script = scripts[name] || PHASES[name].script || null;
  T3.end = ends[name] || PHASES[name].end || 0;
  if (PHASES[name].start) PHASES[name].start();
}

function showBanner(text, sub, color = "#ffe2a8", life = 2.6) {
  T3.banner = { text, sub, color, t: 0, life };
}

function setPulse(a, z, v, w, col) {
  T3.pulse = { a, z, r: 0, w, v, col };
}

// ---------- Cuentas útiles ----------
// Radio a la altura de vuelo: pasa de ángulos a distancias.
function flyR() {
  const base = T3.L / Math.PI;
  return Math.abs(T3.roll) < 0.4 ? base : base + sign(T3.roll) * FLY_H;
}
const arcTo = (a, b) => wrapPi(b - a) * flyR();
const relD = (a) => wrapPi(a - T3.aC);
// Velocidad con la que el suelo pasa por debajo (negativa: viene hacia la cámara).
const groundVz = () => (T3.flow + T3.flowAdd) * T3.vS;

function camTo(name, rate, dt) {
  const c = CAMS[name];
  for (const k of ["pitch", "dist", "fov", "fz", "fh"]) T3.cam[k] = approach(T3.cam[k], c[k], rate, dt);
}
function lookTo(name, rate, dt) {
  const l = LOOK[name];
  for (const k of ["fogD", "inside", "veins", "relief", "bloom", "dim", "strata", "hot", "sea"]) T3.look[k] = approach(T3.look[k], l[k] ?? LOOK_EXTRA[k], rate, dt);
  for (const k of ["fog", "deep", "rim"]) T3.look[k] = mix3(T3.look[k], l[k], 1 - Math.exp(-rate * dt));
}

// Media vuelta de la cámara: se gira el mundo y, cuando la cámara ya está del
// otro lado, se renombran las coordenadas para que "adelante" vuelva a ser z+.
function flipWorld() {
  const p = T3.ship.z;
  const mirrorA = (a) => 2 * T3.aC - a;
  const mirrorZ = (z) => 2 * p - z;
  T3.V0 += (T3.vS * 2 * p) / T3.k;
  T3.vS *= -1;
  T3.uS *= -1;
  T3.bendSign *= -1;
  T3.bendX *= -1;
  T3.ship.a = mirrorA(T3.ship.a);
  T3.ship.va *= -1;
  T3.ship.yaw = 0;
  T3.cam.yaw = 0;
  if (T3.shape && T3.shape.mode === 1) {
    const P = T3.shape.P;
    P[0] += P[1] * 2 * p;
    P[1] *= -1;
    P[2] *= -1;
  }
  for (const list of [T3.foes, T3.parts, T3.rocks, T3.lines, T3.roots, T3.drops]) {
    for (const o of list) {
      o.a = mirrorA(o.a);
      o.z = mirrorZ(o.z);
      if (o.va) o.va *= -1;
      if (o.vz) o.vz *= -1;
    }
  }
  if (T3.snake) {
    const s = T3.snake;
    s.a = mirrorA(s.a);
    s.z = mirrorZ(s.z);
    s.gam = Math.PI - s.gam;
    s.dir *= -1;
  }
}

// ---------- Fases ----------
// raw: cámara de cinemática, sin seguir a la nave. locked: sin control. play: se juega.
const PHASES = {
  quiebre: {
    raw: true,
    center: true,
    update(dt, t) {
      const C = CAMS.lomo;
      const P = CAMS.plano;
      const L = LOOK[T3.world.look];
      const c = T3.cam;
      T3.crack.r = 1500 * ss(t / 1.9);
      T3.crack.w = Math.min(1, t * 5) * lerp(1.35, 0, ss((t - 2.6) / 2.4));
      const u = ss((t - 0.8) / 3.1);
      const w = ss((t - 0.75) / 3.6);
      c.pitch = lerp(P.pitch, C.pitch, u);
      c.dist = lerp(P.dist, C.dist, u) + Math.sin(u * Math.PI) * 420;
      c.fov = lerp(P.fov, C.fov, ss((t - 0.8) / 3.4));
      // Durante la vuelta la cámara mira a la nave; al final, un poco más adelante.
      c.fz = lerp(lerp(P.fz, T3.ship.z, ss((t - 0.8) / 1.2)), C.fz, ss((t - 2.9) / 1.4));
      c.fh = lerp(P.fh, C.fh, u);
      c.yaw = w * TAU; // una vuelta completa alrededor de la nave
      T3.roll = ss((t - 1.0) / 3.0);
      T3.grade = ss((t - 0.6) / 2);
      T3.shade = ss((t - 0.8) / 2);
      T3.look.relief = L.relief * ss((t - 0.8) / 2);
      T3.look.bloom = L.bloom * ss(t / 1.2);
      T3.look.fogD = lerp(9000, L.fogD, ss((t - 0.8) / 2.6));
      T3.look.dim = lerp(1, L.dim ?? 1, T3.grade);
      T3.mist = 1 - ss(t / 1);
      T3.flow = lerp(world.speed, 350, ss((t - 1.4) / 2.8));
      T3.bendAmt = ss((t - 3) / 2);
      T3.aberration = 0.018 * Math.sin(u * Math.PI);
      T3.radial = 0.09 * Math.sin(clamp((t - 2.6) / 1.8, 0, 1) * Math.PI);
      const s = T3.ship;
      s.h = FLY_H * u;
      s.auto = { z: lerp(s.z, SHIP_Z, u), rate: 2.5 };
      if (t > 0.8) T3.aC = approachAngle(T3.aC, s.a, 2.6, dt);
      if (t < 2.6 && chance(dt * 26)) addShake(0.12);
      if (chance(dt * 1.6)) skyFlash(0.9);
      if (t > 3.9 && !T3.banner) showBanner("EL LOMO DEL MUNDO", "Girá alrededor: no hay bordes");
      if (t > 4.4) {
        T3.crack.w = 0;
        s.auto = null;
        player.controllable = player.alive && game.deathTimer <= 0;
        setPhase("lomo");
      }
    }
  },

  lomo: {
    play: true,
    script: [
      [0.5, () => ringWave(8)],
      [4.6, () => helixWave(6, 1)],
      [7.6, () => rootWave(1, { half: 0.95, seal: true })],
      [9.4, () => beetleWave(3)],
      [12.6, () => passWave(2)],
      [16.4, () => { helixWave(4, 1); helixWave(4, -1); }],
      [19.6, () => rootWave(3, { half: 0.9, step: 0.95 })],
      [22.0, () => ringWave(9)],
      [26.0, () => beetleWave(5, "life")],
      [29.0, () => helixWave(8, -1)],
      [32.0, () => passWave(3)],
      [36.0, () => rootWave(3, { half: 0.88, step: 0.9, gap: 400 })],
      [38.0, () => { ringWave(9); beetleWave(3); }]
    ],
    end: 44,
    update(dt, t) {
      camTo("lomo", 1.6, dt);
      lookTo(T3.world.look, 1.4, dt);
      T3.flow = approach(T3.flow, 360 + t * 2, 1, dt);
      T3.bendAmt = 1;
      // En la primera pantalla la cámara no se queda quieta: se asoma a un lado y al otro.
      const sway = (STAGES[game.stageIndex].tube.sway || 0) * ss(t / 6) * ss((T3.end - t) / 3);
      T3.cam.yaw = sway * Math.sin(t * 0.36);
      T3.cam.roll = sway * 0.7 * Math.sin(t * 0.27 + 1);
      rockField(dt);
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("giro");
    }
  },

  // La nave se da vuelta y la cámara la acompaña.
  giro: {
    locked: true,
    start() {
      dismissFoes();
      T3.ship.auto = { z: SHIP_Z, rate: 3 };
      player.invulnerable = Math.max(player.invulnerable, 2.4);
      sfx("cameraSwing", 0.2);
      later(0.5, () => sfx("roar", 0.5));
      showBanner("¡ATRÁS!", "Algo te viene siguiendo", "#ff9a7a", 2.4);
    },
    update(dt, t) {
      swingCamera(t, 1.7);
      rockField(dt);
      if (t >= 1.7) {
        flipWorld();
        T3.ship.auto = null;
        T3.snake = makeSnake();
        setPhase("fuga");
      }
    }
  },

  fuga: {
    play: true,
    script: [
      [0.5, () => stampede(2)],
      [3.6, () => helixWave(5, 1)],
      [5.8, () => stampede(3)],
      [8.8, () => ringWave(8)]
    ],
    update(dt, t) {
      camTo("fuga", 2.2, dt);
      T3.flow = approach(T3.flow, 470, 1, dt);
      T3.radial = approach(T3.radial, 0.025, 2, dt);
      rockField(dt);
      const s = T3.snake;
      if (t > 12.6 && s.mode === "chase") {
        s.mode = "warn";
        s.t = 0;
        sfx("roar", 0.5);
        addShake(0.4);
      }
      if (s.mode === "pass" && s.z < T3.ship.z + 60) setPhase("giro2");
    }
  },

  // La serpiente pasa por al lado y la cámara gira para seguirla.
  giro2: {
    locked: true,
    start() {
      dismissFoes();
      T3.ship.auto = { z: SHIP_Z, rate: 3 };
      player.invulnerable = Math.max(player.invulnerable, 3.4);
      sfx("cameraSwing", 0.2);
      addShake(0.8);
    },
    update(dt, t) {
      swingCamera(t, 1.8);
      addShake(dt * 1.2);
      if (t >= 1.8) {
        flipWorld();
        T3.ship.auto = null;
        T3.snake.mode = "coil";
        T3.snake.t = 0;
        setPhase("serpiente");
        showBanner("SERPIENTE ENROSCADA", "Apuntá a los núcleos violetas", "#ffcf8a", 3);
      }
    }
  },

  serpiente: {
    play: true,
    update(dt, t) {
      camTo("serpiente", 1.6, dt);
      T3.flow = approach(T3.flow, 330, 1, dt);
      T3.radial = approach(T3.radial, 0, 2, dt);
      rockField(dt);
      const s = T3.snake;
      if (t > 40 && s.mode === "fight") {
        s.mode = "leave";
        s.t = 0;
      }
      if (s.gone) {
        T3.snake = null;
        setPhase("vuelco");
      }
    }
  },

  // El cilindro se abre como una hoja y se cierra para arriba.
  vuelco: {
    start() {
      dismissFoes();
      // Las piedras que flotaban salen despedidas (si no, quedan adentro del túnel).
      for (const r of T3.rocks) Object.assign(r, { life: Math.min(r.life, rand(0.5, 1.1)), vh: rand(250, 520), float: false });
      T3.shots.length = 0;
      T3.from = { roll: T3.roll, cam: { ...T3.cam } };
      sfx("earthTear", 1);
      player.invulnerable = Math.max(player.invulnerable, 4.6);
      showBanner("EL MUNDO SE DA VUELTA", "", "#c9b2ff", 2.4);
    },
    update(dt, t) {
      const u = ss(t / 4.0);
      const A = T3.from.cam;
      const B = CAMS.tunel;
      const m = Math.sin(clamp(t / 4, 0, 1) * Math.PI);
      T3.roll = lerp(1, -1, u);
      T3.L = lerp(L_OUT, L_IN, ss((t - 0.8) / 2.8));
      T3.k = T3.L / L_OUT;
      for (const k of ["pitch", "dist", "fov", "fz", "fh"]) T3.cam[k] = lerp(A[k], B[k], u);
      T3.cam.pitch += m * 0.34;
      T3.cam.dist += m * 170;
      T3.cam.roll = Math.sin(u * TAU) * 0.35;
      lookTo("tunel", ss((t - 1.6) / 2) * 3, dt);
      T3.flow = lerp(330, 600, u);
      T3.radial = 0.14 * m;
      T3.aberration = 0.02 * m;
      if (chance(dt * 9)) addShake(0.12);
      if (t >= 4) {
        T3.roll = -1;
        T3.L = L_IN;
        T3.k = L_IN / L_OUT;
        T3.radial = 0;
        addShake(0.6);
        sfx("gateClose", 0.2);
        setPulse(T3.aC, SHIP_Z, 1500, 1.8, C3.cyan);
        setPhase("tunel");
        showBanner("EL TÚNEL", "Pasá por los huecos", "#9ff4ff");
      }
    }
  },

  tunel: {
    play: true,
    script: [
      [0.4, () => rootWave(3, { half: 0.85, step: 1.1, gap: 520 })],
      [4.6, () => ringWave(10)],
      [7.6, () => { helixWave(5, 1); helixWave(5, -1); }],
      [10.4, () => rootWave(4, { half: 0.8, spin: 0.55, step: 0.7, gap: 470 })],
      [14.6, () => { eagleWave(1, "life"); beetleWave(3); }],
      [18.4, () => passWave(3)],
      [21.4, () => rootWave(5, { half: 0.8, step: 0.85, gap: 400, seal: true })],
      [25.2, () => ringWave(12)],
      [28.8, () => helixWave(8, 1)],
      [31.4, () => rootWave(4, { half: 0.8, spin: -0.6, step: 0.75, gap: 450 })],
      [34.6, () => { eagleWave(2); beetleWave(2); }],
      [39.4, () => rootWave(3, { half: 0.8, step: 0.9, gap: 380 })],
      [41.0, () => helixWave(8, -1)]
    ],
    end: 46,
    update(dt, t) {
      camTo("tunel", 2, dt);
      lookTo("tunel", 2, dt);
      T3.flow = approach(T3.flow, 600 + t * 5, 1, dt);
      T3.cam.roll = Math.sin(t * 0.42) * 0.3;
      T3.bendAmt = 1.6;
      T3.radial = approach(T3.radial, 0.022, 2, dt);
      if (t > T3.end || (t > T3.end - 3 && !T3.foes.length)) setPhase("luz");
    }
  },

  luz: {
    locked: true,
    start() {
      dismissFoes();
      T3.shots.length = 0;
      T3.ship.auto = { z: SHIP_Z + 60, rate: 1.5 };
      player.invulnerable = Math.max(player.invulnerable, 7);
      sfx("lightOut", 1);
    },
    update(dt, t) {
      const u = ss(t / 2.2);
      T3.flow = lerp(T3.flow, 1500 * sign(T3.flow), u * 0.06);
      if (t - dt <= 0) T3.from = { fog: T3.look.fog, fogD: T3.look.fogD, fov: T3.cam.fov, bend: T3.bendAmt };
      T3.look.fog = mix3(T3.from.fog, T3.whiteCol, u);
      T3.look.fogD = lerp(T3.from.fogD, 420, u);
      T3.cam.roll = approach(T3.cam.roll, 0, 2, dt);
      T3.cam.fov = lerp(T3.from.fov, 1.75, u);
      T3.radial = 0.022 + 0.3 * u;
      T3.bendAmt = T3.from.bend * (1 - u);
      T3.white = ss((t - 1.4) / 0.8);
      if (t > 2.35) setPhase("despliegue");
    }
  },

  // Del blanco sale el mapa abriéndose como una flor hasta quedar plano.
  despliegue: {
    locked: true,
    raw: true,
    still: true,
    start() {
      const X = T3.world.exit;
      const L = { ...LOOK_EXTRA, ...LOOK[X.look || T3.world.look] };
      T3.aberration = 0;
      T3.exit = { cam: CAMS[X.cam], look: L, shape: X.shape || null };
      T3.fold = [0, 0, 0, 0];
      T3.alt = [0, 0, 0, 0];
      T3.shape = null;
      T3.flood = T3.lava = null;
      T3.lanes.length = 0;
      T3.fixed = false;
      T3.limA = 0;
      T3.foes.length = T3.shots.length = T3.roots.length = T3.rocks.length = T3.lines.length = T3.bolts.length = 0;
      Object.assign(T3, { loop: 0, reach: 1700, vanDir: null });
      Object.assign(T3, { aC: 0, U0: 0.5, uS: 1, vS: -1, bendSign: 1, bendX: 0, bendY: 0, bendAmt: 0, flowAdd: 0 });
      T3.ship.a = 0;
      T3.ship.va = 0;
      T3.ship.auto = { z: H / 2 - (H - 140), rate: 2.4 };
      Object.assign(T3.look, L, { inside: X.shape ? 0 : 1, hot: 0 });
      T3.cam.yaw = 0;
      T3.dip = 0;
      // Aterriza en el mismo lugar del mapa donde se rompió el suelo.
      T3.dist0 = 1500;
      T3.land = H / 2 + world.travel - world.scroll;
      T3.V0 = T3.land + T3.dist0;
      T3.flow = 0;
      setPulse(0, SHIP_Z, 800, 1.2, C3.gold);
    },
    update(dt, t) {
      const D = 3.7;
      const u = ss(t / D);
      const w = ss((t - 0.4) / (D - 0.4));
      const A = T3.exit.cam;
      const L = T3.exit.look;
      const P = CAMS.plano;
      const c = T3.cam;
      T3.white = 1 - ss(t / 1.1);
      T3.radial = 0.3 * (1 - ss(t / 1.2));
      if (T3.exit.shape) T3.exit.shape(ss(t / 2.7));
      else {
        T3.roll = lerp(-1, 0, ss(t / 2.7));
        T3.L = lerp(L_IN, L_OUT, u);
        T3.k = T3.L / L_OUT;
      }
      for (const k of ["pitch", "dist", "fov", "fz", "fh"]) c[k] = lerp(A[k], P[k], w);
      c.dist += Math.sin(w * Math.PI) * 240;
      c.yaw = lerp(T3.exit.shape ? 0 : -Math.PI * 0.75, 0, w);
      c.roll = 0;
      T3.V0 = T3.land + T3.dist0 * Math.pow(1 - clamp(t / D, 0, 1), 2);
      T3.ship.h = FLY_H * (1 - w);
      T3.look.inside = T3.exit.shape ? 0 : 1 - ss(t / 1.5);
      T3.look.veins = 0;
      T3.look.fogD = lerp(L.fogD, 9000, ss((t - 1.4) / 2));
      T3.look.relief = L.relief * (1 - w);
      T3.look.bloom = L.bloom * (1 - w);
      T3.look.dim = lerp(L.dim, 1, w);
      T3.look.strata = L.strata * (1 - w);
      T3.grade = 1 - w;
      T3.shade = 1 - w;
      T3.mist = ss((t - D + 1) / 1);
      if (t >= D) finishTube();
    }
  }
};

function swingCamera(t, dur) {
  const u = ss(t / dur);
  T3.cam.yaw = Math.PI * u;
  T3.ship.yaw = Math.PI * ss(t / (dur * 0.55));
  T3.cam.fz = lerp(T3.cam.fz, T3.ship.z, ss(t / (dur * 0.7)));
  T3.cam.pitch = approach(T3.cam.pitch, 0.42, 2, 1 / 60);
  T3.cam.dist = approach(T3.cam.dist, 560, 2, 1 / 60);
  T3.aberration = 0.02 * Math.sin(u * Math.PI);
  T3.radial = 0.1 * Math.sin(u * Math.PI);
}

function skyFlash(w = 1) {
  T3.flash.w = w;
  T3.flash.dir = vnorm([rand(-0.8, 0.8), rand(-0.1, 0.7), rand(0.3, 1)]);
}

// ---------- Actualización ----------
function updateTube(dt) {
  T3.time += dt;
  T3.pt += dt;
  game.tubeTime += dt;
  if (T3.script) {
    while (T3.si < T3.script.length && T3.pt >= T3.script[T3.si][0]) T3.script[T3.si++][1]();
  }
  PHASES[T3.phase].update(dt, T3.pt);
  if (!T3.on) return;
  game.progress = levelProgress(STAGES[game.stageIndex]);

  // Curvas del camino: el cilindro serpentea.
  const amt = T3.bendAmt * 1e-4;
  T3.bendX = approach(T3.bendX, T3.bendSign * amt * 1.5 * Math.sin(T3.time * 0.31), 1.2, dt);
  T3.bendY = approach(T3.bendY, amt * (-0.35 + 0.85 * Math.sin(T3.time * 0.23 + 1)) + (T3.dip || 0), 1.2, dt);

  // El suelo avanza.
  T3.flowAdd = approach(T3.flowAdd, Math.max(0, player.thrust) * 40, 3, dt);
  const ph = PHASES[T3.phase];
  if (!ph.still) T3.V0 -= ((T3.flow + T3.flowAdd) / T3.k) * dt;
  const period = T3.fold[1] > 0 && T3.alt[1] <= 0 ? T3.fold[1] * 2 : world.drawnH * 2;
  if (T3.V0 < -period) T3.V0 += period;
  else if (T3.V0 > period * 2) T3.V0 -= period;
  if (T3.shape && T3.shape.mode === 1) T3.shape.P[0] -= T3.shape.P[1] * groundVz() * dt;
  if (T3.alt[1] > 0) T3.alt[3] += groundVz() * dt;
  T3.crack.z += groundVz() * dt;
  T3.spin += dt * 0.012;

  updateTubeShip(dt);
  if (!ph.raw && !T3.fixed) {
    const before = T3.aC;
    T3.aC = approachAngle(T3.aC, T3.ship.a, T3.look.inside > 0.5 ? 3.6 : 4.4, dt);
    T3.U0 += (T3.uS * (T3.aC - before)) / Math.PI;
  } else if (ph.center) {
    T3.U0 = 0.5 + T3.aC / Math.PI;
  }
  g3SetWarp(T3.L, T3.roll, T3.bendX, T3.bendY, T3.shape);
  placeTubeCamera();
  const sp = g3Project(shipPos());
  player.x = sp.x;
  player.y = sp.y;

  updateBolts(dt);
  updateFoes(dt);
  updateRoots(dt);
  updateSnake(dt);
  updateFoeShots(dt);
  updateDrops(dt);
  updateRocks(dt);
  updateParts(dt);
  updateLines(dt);
  updateHazards3(dt);
  tubeCollisions();

  const p = T3.pulse;
  p.r += p.v * dt;
  p.z += groundVz() * dt * 0.4;
  p.w = Math.max(0, p.w - dt * 1.1);
  T3.flash.w = Math.max(0, T3.flash.w - dt * 3.2);
  T3.flash.next -= dt;
  if (T3.flash.next <= 0) {
    T3.flash.next = rand(2, 6);
    skyFlash(rand(0.5, 1.1));
  }
  if (PHASES[T3.phase].play) T3.aberration = approach(T3.aberration, 0.012, 3, dt);
  if (T3.banner && (T3.banner.t += dt) > T3.banner.life) T3.banner = null;
}

function placeTubeCamera() {
  const c = T3.cam;
  const off = PHASES[T3.phase].raw ? 0 : relD(T3.ship.a);
  const lean = -off * T3.lean;
  let focus = g3Warp(off * T3.follow, T3.fixed ? FLY_H : c.fh, c.fz);
  if (T3.fixed) focus = [focus[0], focus[1] + c.fh - FLY_H, focus[2]]; // entre paredones, "arriba" es el cielo
  g3SetCamera(focus, c.pitch, c.yaw, c.dist, c.roll + lean + camera.rot * 1.4, c.fov, camera.x * 1.3, camera.y * 1.3);
}

function shipPos() {
  return g3Warp(relD(T3.ship.a), T3.ship.h, T3.ship.z);
}

function updateTubeShip(dt) {
  const s = T3.ship;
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
  let mx = 0;
  let my = 0;
  const free = player.controllable && player.alive && !PHASES[T3.phase].locked;
  if (free) {
    const m = moveAxes();
    mx = m.x;
    my = m.y;
    player.focus = held("focus");
  } else player.focus = false;
  const turn = (player.focus ? 240 : 480) / flyR();
  s.va = approach(s.va, mx * turn, 13, dt);
  s.a += s.va * dt;
  if (T3.limA && Math.abs(s.a) > T3.limA) {
    s.a = sign(s.a) * T3.limA;
    s.va = 0;
  }
  if (s.auto) s.z = approach(s.z, s.auto.z, s.auto.rate, dt);
  else {
    s.vz = approach(s.vz, -my * (player.focus ? 150 : 300), 13, dt);
    s.z = clamp(s.z + s.vz * dt, SHIP_ZMIN, SHIP_ZMAX);
  }
  if (s.enter > 0) {
    // Vuelve a entrar desde atrás de la cámara después de perder una vida.
    s.enter = Math.max(0, s.enter - dt);
    s.z = lerp(SHIP_Z, SHIP_Z - 420, ss(s.enter / 1.1));
    s.h = FLY_H + 70 * ss(s.enter / 1.1);
    if (s.enter === 0) player.controllable = true;
  }
  player.moveX = mx;
  player.moveY = my;
  const thrust = !free ? 0.8 : my < -0.15 ? 1 : my > 0.15 ? -0.3 : 0.45;
  player.thrust = approach(player.thrust, thrust, 8, dt);
  player.bank = approach(player.bank, mx, 9, dt);
  player.recoil = approach(player.recoil, 0, 18, dt);
  player.muzzle = Math.max(0, player.muzzle - dt * 12);

  if (player.visible) {
    const push = Math.max(0, player.thrust);
    player.exhaustT -= dt * (20 + 50 * push);
    while (player.exhaustT < 0) {
      player.exhaustT += 1;
      const back = Math.cos(s.yaw) || 1;
      addPart({ k: "g", a: s.a + rand(-2, 2) / flyR(), h: s.h + rand(-2, 2), z: s.z - 34 * back, vz: -(200 + push * 200) * back, vh: rand(-14, 14), life: rand(0.14, 0.3), size: rand(3, 6) + push * 2, col: chance(0.3) ? C3.white : C3.cyan, al: 0.9 });
    }
    if (player.alive && player.health < player.maxHealth * 0.35 && chance(dt * 12)) {
      addPart({ k: "p", a: s.a + rand(-12, 12) / flyR(), h: s.h + 6, z: s.z - 10, vz: -120, vh: 30, life: 0.6, size: 9, grow: 2.6, col: [0.1, 0.1, 0.11], al: 0.5 });
    }
  }
  if (free) {
    if (held("fire")) fireBolts();
    if (hit("super")) useSuperRay();
    if (hit("bomb")) tubeBomb();
  }
  updateTubeBeam(dt);
  if (bombFx) {
    bombFx.t += dt;
    if (bombFx.t > 1.1) bombFx = null;
  }
  updateEngine(player.visible ? player.thrust : 0, player.superActive > 0, dt);
}

// Después de perder una vida: escudo y entrada desde atrás.
function tubeRespawn() {
  T3.shots.length = 0;
  player.autopilot = null;
  player.respawning = false;
  player.controllable = false;
  T3.ship.enter = 1.1;
  T3.ship.va = 0;
  T3.ship.auto = null;
}

// ---------- Disparos de la nave ----------
function fireBolts() {
  if (player.cooldown > 0 || player.superActive > 0) return;
  const s = T3.ship;
  const lvl = player.powerLevel;
  const r = flyR();
  const add = (off, va) => {
    // Ayuda leve: el disparo se corre apenas hacia el blanco más cercano a su línea.
    const a = s.a + off / r;
    let best = 62;
    let pull = 0;
    const look = (ta, tz) => {
      const d = arcTo(a, ta);
      if (tz > s.z + 60 && tz < s.z + 1100 && Math.abs(d) < best) {
        best = Math.abs(d);
        pull = d / Math.max(0.12, (tz - s.z) / 1350);
      }
    };
    for (const e of T3.foes) if (!e.ghost) look(e.a, e.z);
    if (T3.snake) for (const n of T3.snake.nodes) if (n.hp > 0) look(n.a, n.z);
    T3.bolts.push({ a, h: s.h, z: s.z + 30, pz: s.z, va: va / r + clamp(pull, -120, 120) / r, dmg: 1, life: 1.15, dead: false });
  };
  if (lvl === 1) add(0, 0);
  else if (lvl === 2) { add(-16, 0); add(16, 0); }
  else { add(0, 0); add(-16, -70); add(16, 70); }
  game.stats.shotsFired += lvl;
  player.cooldown = 0.11;
  player.recoil = 1;
  player.muzzle = 1;
  sfx("playerShot", 0.05);
}

function updateBolts(dt) {
  for (const b of T3.bolts) {
    b.pz = b.z;
    b.z += 1350 * dt;
    b.a += b.va * dt;
    b.life -= dt;
    if (b.life <= 0 || b.z > T3.reach) b.dead = true;
  }
  removeDeadFrom(T3.bolts);
}

function updateTubeBeam(dt) {
  if (player.superActive <= 0) return;
  player.superActive = Math.max(0, player.superActive - dt);
  player.superTick -= dt;
  if (player.superTick > 0) return;
  player.superTick = 0.08;
  sfx("superLoop", 0.08);
  const s = T3.ship;
  for (const e of T3.foes) if (!e.dead && e.z > s.z && e.z < T3.reach && Math.abs(arcTo(s.a, e.a)) < 36 + e.rx) hurtFoe(e, 2);
  for (const q of T3.shots) if (q.z > s.z && Math.abs(arcTo(s.a, q.a)) < 34) q.dead = true;
  for (const r of T3.roots) if (!r.dead && r.sealHp > 0 && r.z > s.z && Math.abs(arcTo(s.a, r.sealA)) < 60) hurtRoot(r, 3);
  if (T3.snake) for (const n of T3.snake.nodes) if (n.hp > 0 && n.z > s.z && Math.abs(arcTo(s.a, n.a)) < 50) hurtNode(n, 2);
  addShake(0.03);
}

function tubeBomb() {
  if (player.bombs <= 0) return;
  useBomb();
  setPulse(T3.ship.a, T3.ship.z, 1500, 2, C3.cyan);
  for (const q of T3.shots) if (!q.dead) {
    q.dead = true;
    addScore(5);
    spark3(q.a, q.h, q.z, 3, C3.cyan, 90);
  }
  for (const e of T3.foes) if (!e.dead && e.z < 1500) hurtFoe(e, 6);
  for (const r of T3.roots) if (!r.dead && r.z < 900 && r.z > T3.ship.z) breakRoot(r);
  if (T3.snake) for (const n of T3.snake.nodes) if (n.hp > 0) hurtNode(n, 6);
}

// ---------- Enemigos ----------
function spawnFoe(type, mode, o) {
  const def = ENEMY_DEFS[type];
  // Los que van en ronda o en tropilla no pueden ir uno más rápido que el otro.
  let trait = rollTrait(type);
  if (trait && trait.tempo && ["ring", "halo", "round", "trot", "road"].includes(mode)) trait = null;
  const size = def.size * ENEMY_SCALE * SPR3 * (o.scale || 1) * ((trait && trait.grow) || 1);
  const box = spriteBox(sprites[def.sprite], size);
  const e = {
    type, def, mode, trait, key: traitKey(def.sprite, trait), size, rx: box.w * def.hit[0], ry: box.h * def.hit[1],
    a: o.a, h: o.h ?? FLY_H, z: o.z, pa: o.a, pz: o.z, rot: o.rot ?? 0, sx: 1, t: 0, st: 0, state: o.state || "in",
    flash: 0, tele: 0, dead: false, drop: o.drop || null, fade: 0, laps: o.laps || 0, d: o
  };
  e.hp = Math.max(1, Math.round(def.hp * ((trait && trait.hp) || 1) * diff.enemyHp));
  T3.foes.push(e);
  return e;
}

// Anillo de insectos: avanza girando, se frena, avisa y se cierra. Hay que abrir un hueco.
function ringWave(n) {
  const count = scaled(n, diff.enemyCount, 6);
  const a0 = rand(0, TAU);
  const w = pick([-1, 1]) * rand(0.5, 0.75);
  for (let i = 0; i < count; i++) spawnFoe("insect", "ring", { a: a0 + (i / count) * TAU, z: 1750, w, scale: 1.25 });
  sfx("swarm", 0.3);
}

// Hélice de murciélagos: vienen en tirabuzón por todo el cilindro.
function helixWave(n, dir) {
  const count = scaled(n, diff.enemyCount, 3);
  const a0 = rand(0, TAU);
  for (let i = 0; i < count; i++) spawnFoe("bat", "helix", { a: a0 + dir * i * 0.62, z: 1650 + i * 95, w: dir * rand(0.85, 1), scale: 1.15 });
}

// Escarabajos: corren pegados al suelo buscando a la nave y embisten.
function beetleWave(n, drop) {
  const count = scaled(n, diff.enemyCount, 2);
  for (let i = 0; i < count; i++) spawnFoe("beetle", "hunt", { a: T3.ship.a + rand(-2.6, 2.6), z: 1500 + i * 120, h: 20, scale: 1.2, drop: i ? null : drop });
}

// Estampida: filas de escarabajos con un hueco.
function stampede(rows) {
  const n = 9;
  const base = Math.floor(rand(0, n));
  for (let r = 0; r < rows; r++) {
    const hole = (base + r * 2) % n;
    for (let i = 0; i < n; i++) {
      if (i === hole || i === (hole + 1) % n) continue;
      if (diff.id === "facil" && i % 2) continue;
      spawnFoe("beetle", "run", { a: T3.ship.a + (i / n) * TAU + rand(-0.06, 0.06), z: 1500 + r * 330 + rand(-30, 30), h: 20, scale: 1.2 });
    }
  }
  sfx("swarm", 0.3);
}

// Guacamayos: pasan rozando la cámara desde atrás, se adelantan y se dan vuelta para disparar.
function passWave(n) {
  const count = scaled(n, diff.enemyCount, 1);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    spawnFoe("macaw", "pass", { a: T3.ship.a + side * (0.5 + 0.35 * Math.floor(i / 2)), z: T3.ship.z - 330 - i * 90, h: 120, rot: Math.PI, scale: 1.1, wait: i * 0.25, drop: i === 0 ? "shot" : null });
  }
  sfx("flap", 0.1);
  sfx("screech", 0.5);
}

// Águila: orbita el cilindro disparando abanicos y después cae en picada.
function eagleWave(n, drop) {
  for (let i = 0; i < n; i++) spawnFoe("eagle", "orbit", { a: T3.ship.a + Math.PI * (i + 0.6), z: 1700, dir: i % 2 ? -1 : 1, scale: 1.15, drop });
}

const FOES = {
  ring(e, dt) {
    const s = T3.ship;
    e.a += e.d.w * dt * (e.state === "rush" ? 0.5 : 1);
    e.sx = 1 + Math.sin(e.t * 48) * 0.08;
    if (e.state === "in") {
      e.z = approach(e.z, s.z + 300, 1.7, dt);
      if (e.z < s.z + 345) go(e, "hold");
    } else if (e.state === "hold") {
      e.tele = clamp((e.st - 0.35) / 0.6, 0, 1);
      if (e.st > 0.95) go(e, "rush");
    } else e.z -= 430 * difficultyMul() * dt;
  },
  helix(e, dt) {
    const s = T3.ship;
    e.a += e.d.w * dt;
    const flap = Math.sin(e.t * 20);
    e.sx = 1 + flap * 0.16;
    e.h = FLY_H + Math.sin(e.t * 3 + e.d.a) * 8;
    const gap = e.z - s.z;
    if (gap < 420 && gap > 90) e.a += clamp(wrapPi(s.a - e.a), -1, 1) * 0.8 * difficultyMul() * dt;
    e.tele = gap < 460 && gap > 0 ? clamp((460 - gap) / 200, 0, 1) : 0;
    e.z -= 400 * difficultyMul() * dt;
  },
  hunt(e, dt) {
    const s = T3.ship;
    e.sx = 1 + Math.sin(e.t * 40) * 0.06;
    if (e.state === "in") {
      e.z -= (e.z > 760 ? 620 : 210) * dt;
      e.a += clamp(wrapPi(s.a - e.a) * 1.6, -0.95, 0.95) * dt;
      if (canAttack() && Math.abs(arcTo(e.a, s.a)) < 30 && e.z - s.z < 640 && e.z > s.z + 170) go(e, "warn");
    } else if (e.state === "warn") {
      e.tele = clamp(e.st / 0.4, 0, 1);
      if (e.st > 0.4) {
        go(e, "charge");
        sfx("dash", 0.1);
      }
    } else {
      e.z -= 820 * difficultyMul() * dt;
      if (chance(dt * 40)) addPart({ k: "p", a: e.a, h: 6, z: e.z + 20, vh: 20, life: 0.4, size: 8, grow: 2, col: [0.2, 0.3, 0.24], al: 0.4 });
    }
  },
  run(e, dt) {
    e.sx = 1 + Math.sin(e.t * 40 + e.a * 9) * 0.07;
    e.z -= 390 * difficultyMul() * dt;
  },
  pass(e, dt) {
    const s = T3.ship;
    if (e.t < e.d.wait) return;
    const flap = Math.sin(e.t * 11);
    e.sx = 1 + flap * 0.12;
    if (e.state === "in") {
      const u = clamp(e.st / (1.5 + e.d.wait), 0, 1);
      e.z = lerp(e.d.z, s.z + 390, 1 - Math.pow(1 - u, 2));
      e.h = lerp(120, FLY_H, ss(u * 1.3));
      if (u >= 1) go(e, "aim");
    } else if (e.state === "aim") {
      e.z = approach(e.z, s.z + 390 + Math.sin(e.t * 2) * 24, 4, dt);
      e.a += clamp(wrapPi(s.a - e.a), -0.5, 0.5) * dt;
      e.spinTo = 0;
      const n = e.shots || 0;
      const at = 0.95 + n * 0.85;
      e.tele = clamp((e.st - at + 0.5) / 0.5, 0, 1);
      if (e.st > at && canAttack()) {
        e.shots = n + 1;
        fan3("macaw", e, fanSides(n ? 1 : 0), 0.24, 290);
      }
      if ((e.shots || 0) >= 2 && e.st > 2.3) go(e, "leave");
    } else {
      e.tele = 0;
      e.spinTo = Math.PI;
      e.h += 170 * dt;
      e.z += 560 * dt;
    }
  },
  orbit(e, dt) {
    const s = T3.ship;
    if (e.state === "in" || e.state === "circle") {
      e.sx = 1 + Math.sin(e.t * 4) * 0.1;
      e.a += 0.95 * e.d.dir * dt;
      e.z = approach(e.z, s.z + 470, 1.7, dt);
      if (e.state === "in" && e.st > 1.5) go(e, "circle");
      if (e.state === "circle") {
        e.shootT = (e.shootT ?? 0.7) - dt;
        e.tele = clamp(1 - e.shootT / 0.45, 0, 1);
        if (e.shootT <= 0 && canAttack()) {
          e.shootT = 1.5 / diff.fireRate;
          fan3("eagle", e, fanSides(1), 0.2, 310);
        }
        if (e.st > 5.2) {
          go(e, "screech");
          sfx("screech", 0.4);
        }
      }
    } else if (e.state === "screech") {
      e.tele = 1;
      e.sx = approach(e.sx, 0.8, 8, dt);
      e.a += clamp(wrapPi(s.a - e.a) * 3, -2, 2) * dt;
      if (e.st > 0.75) go(e, "dive");
    } else {
      e.z -= 700 * difficultyMul() * dt;
      if (chance(dt * 50)) addPart({ k: "g", a: e.a, h: e.h, z: e.z + 30, life: 0.3, size: 14, col: C3.purple, al: 0.6 });
    }
  }
};

function go(e, state) {
  e.state = state;
  e.st = 0;
  e.tele = 0;
}

// Lo mismo que en el nivel plano: los violetas tiran y los rojos estallan.
function foeTraitShot(e, dt) {
  const gap = e.z - T3.ship.z;
  if (!e.trait.shoots || e.ghost || e.shotsLeft === 0 || !canAttack() || gap < 230 || gap > 760) return;
  e.shotIn = (e.shotIn ?? rand(0.45, 0.9)) - dt;
  if (e.shotIn < 0.45) e.tele = Math.max(e.tele, 1 - Math.max(0, e.shotIn) / 0.45);
  if (e.shotIn > 0) return;
  e.shotsLeft = (e.shotsLeft ?? 2) - 1;
  e.shotIn = 1.6 / diff.fireRate;
  fan3("hechizo", e, 0, 0, 290);
}
function foeTraitBurst(e) {
  if (!canAttack() || Math.hypot(arcTo(e.a, T3.ship.a), e.z - T3.ship.z) < 230) return;
  const n = scaled(e.trait.burst, diff.density, 3);
  const off = rand(0, TAU);
  for (let i = 0; i < n; i++) shoot3("ember", e.a, e.z, off + (i / n) * TAU, 185 * difficultyMul());
}

function updateFoes(step) {
  for (const e of T3.foes) {
    const dt = step * ((e.trait && e.trait.tempo) || 1);
    e.t += dt;
    e.st += dt;
    e.fade = Math.min(1, e.fade + dt * 2.5);
    e.pa = e.a;
    e.pz = e.z;
    FOES[e.mode](e, dt);
    if (e.trait) foeTraitShot(e, dt);
    e.flash = Math.max(0, e.flash - dt);
    const va = (wrapPi(e.a - e.pa) * flyR()) / Math.max(dt, 1e-4);
    e.lean = approach(e.lean || 0, clamp(va / 420, -1, 1), 6, dt); // se recuesta para el lado al que va
    const vz = (e.z - e.pz) / Math.max(dt, 1e-4);
    const target = e.spinTo ?? (e.mode === "pass" ? Math.PI : clamp(Math.atan2(-va, Math.max(120, -vz)), -0.7, 0.7));
    if (!e.freeRot) e.rot = approachAngle(e.rot, target, 7, dt);
    if (e.laps > 0) {
      // En el planeta, el que se escapa por abajo vuelve a asomar por el horizonte.
      if (e.z < -T3.loop / 2) {
        e.z += T3.loop;
        e.pz = e.z;
        e.laps--;
      }
    } else if (e.z < T3.ship.z - (e.back || 480) || (e.z > 2100 && e.t > 3)) e.gone = true;
  }
  T3.foes = T3.foes.filter((e) => !e.dead && !e.gone);
}

// Saca de escena a los que quedaron (al cambiar de tramo).
function dismissFoes() {
  for (const e of T3.foes) boom3(e.a, e.h, e.z, 0.7, C3.cyan);
  T3.foes.length = 0;
  for (const q of T3.shots) spark3(q.a, q.h, q.z, 2, C3.cyan, 60);
  T3.shots.length = 0;
  for (const r of T3.roots) if (r.z < 1400 && r.z > T3.ship.z) breakRoot(r, true);
  T3.roots.length = 0;
  T3.bolts.length = 0;
}

function hurtFoe(e, amount) {
  if (e.dead || e.ghost) return;
  e.hp -= amount;
  e.flash = 0.09;
  sfx("hit", 0.03);
  addCharge(0.5);
  if (e.d.onHurt) e.d.onHurt(e);
  if (e.hp > 0) return;
  e.dead = true;
  const def = e.def;
  const p = g3Project(g3Warp(relD(e.a), e.h, e.z));
  game.stats.enemiesDestroyed++;
  registerKill();
  addScore(Math.round((def.points * ((e.trait && e.trait.points) || 1)) / 5) * 5, p.x, p.y - 14, true);
  addCharge(def.charge);
  sfx(def.heavy ? "destroyHeavy" : "destroySmall", 0.035);
  sfx("purify", 0.045);
  boom3(e.a, e.h, e.z, def.heavy ? 1.7 : 1, C3.cyan);
  if (def.onBreak3) def.onBreak3(e);
  else addPart({ k: "w", spr: e.key, rot: e.rot + def.facing, a: e.a, h: e.h, z: e.z, life: 0.3, size: e.size, grow: 1.6, al: 0.9 });
  if (e.trait && e.trait.burst) foeTraitBurst(e);
  addShake(def.heavy ? 0.28 : 0.07);
  if (def.heavy) hitStop(0.04);
  // Mismas ayudas que en el nivel plano.
  if (e.drop) dropTube(e.drop, e.a, e.z);
  else {
    const shotOut = T3.drops.some((it) => it.kind === "shot");
    const extra = (e.trait && e.trait.drop) || 0;
    const pShot = shotOut || player.powerLevel >= 3 ? 0 : (def.drop + extra) * (player.powerLevel > 1 ? 0.45 : 1) + 0.015;
    const pLife = player.health < player.maxHealth ? ((def.heavy ? 0.12 : 0.045) + extra * 0.5) * diff.heal : 0;
    const r = Math.random();
    if (r < pShot) dropTube("shot", e.a, e.z);
    else if (r < pShot + pLife) dropTube("life", e.a, e.z);
  }
}

// ---------- Balas enemigas ----------
function shoot3(kind, a, z, angle, speed) {
  const k = SHOT_KINDS[kind];
  const r = flyR();
  T3.shots.push({ kind, a, h: FLY_H, z, va: (Math.sin(angle) * speed) / r, vz: -Math.cos(angle) * speed, r: k.r * 1.25, dmg: k.dmg, spr: k.sprite || (k.frames && k.frames[0]) || null, frames: k.frames || null, size: k.size * 1.5, col: C3[k.glow] || C3.purple, gr: k.glowR * 1.5, rock: kind === "pumice" ? rand(1, 99) : 0, t: 0, life: 5, loops: 0, dead: false, grazed: false });
}
function aim3(a, z) {
  return Math.atan2(arcTo(a, T3.ship.a), Math.max(40, z - T3.ship.z));
}
function fan3(kind, e, side, step, speed) {
  const base = aim3(e.a, e.z);
  for (let i = -side; i <= side; i++) shoot3(kind, e.a, e.z - 24, base + i * step, speed * difficultyMul());
  addPart({ k: "g", a: e.a, h: e.h, z: e.z - 26, life: 0.18, size: 46, col: C3[SHOT_KINDS[kind].glow], al: 1 });
  sfx("enemyShot", 0.1);
  e.tele = 0;
}

function updateFoeShots(dt) {
  for (const q of T3.shots) {
    q.t += dt;
    q.life -= dt;
    q.a += q.va * dt;
    q.z += q.vz * dt;
    if (q.frames) q.spr = q.frames[Math.floor(q.t * 12) % q.frames.length];
    if (q.loops > 0) {
      // En el planeta algunas balas dan la vuelta entera y vuelven por el horizonte.
      if (q.z < -T3.loop / 2) {
        q.z += T3.loop;
        q.loops--;
      }
    } else if (q.z < T3.ship.z - 330) q.dead = true;
    if (q.life <= 0) q.dead = true;
  }
  removeDeadFrom(T3.shots);
}

// ---------- Raíces: aros con un hueco que cruzan el camino ----------
function rootWave(n, o) {
  let a = T3.ship.a + rand(-0.8, 0.8);
  const dir = pick([-1, 1]);
  const half = o.half * (diff.id === "facil" ? 1.2 : diff.id === "dificil" ? 0.86 : 1);
  for (let i = 0; i < n; i++) {
    T3.roots.push({
      a, z: 1900 + i * (o.gap || 430), pz: 9999, half, w: (o.spin || 0) * (i % 2 ? -1 : 1), seed: rand(0, 100), dead: false, passed: false,
      style: o.style || null, sealHp: o.seal && i === n - 1 ? Math.round(7 * diff.enemyHp) : 0, sealA: a + Math.PI * 0.55 * dir, flash: 0
    });
    a += dir * (o.step || 0.9) * (chance(0.25) ? -1 : 1);
  }
}

function updateRoots(dt) {
  const gv = groundVz();
  for (const r of T3.roots) {
    r.pz = r.z;
    r.z += gv * dt;
    r.a += r.w * dt;
    r.sealA += r.w * dt;
    r.flash = Math.max(0, r.flash - dt);
    if (r.z < T3.ship.z - 420) r.dead = true;
    if (!r.passed && r.pz > T3.ship.z && r.z <= T3.ship.z) {
      r.passed = true;
      const off = Math.abs(wrapPi(T3.ship.a - r.a));
      if (off > r.half - 9 / flyR()) {
        if (canAttack() && player.invulnerable <= 0) {
          damagePlayer(18, player.x, player.y - 40);
          sfx("crash", 0.08);
          boom3(T3.ship.a, FLY_H, T3.ship.z + 10, 0.9, C3.orange);
        }
      } else if (canAttack()) {
        addScore(50, player.x, player.y - 52);
        sfx("graze", 0.05);
      }
    }
  }
  removeDeadFrom(T3.roots);
}

function hurtRoot(r, dmg) {
  r.sealHp -= dmg;
  r.flash = 0.1;
  sfx("hit", 0.03);
  if (r.sealHp <= 0) breakRoot(r);
}

function breakRoot(r, quiet = false) {
  if (r.dead) return;
  r.dead = true;
  if (r.style) return breakGate(r, quiet);
  for (let i = 0; i < 16; i++) {
    const a = r.a + r.half + ((TAU - 2 * r.half) * i) / 15;
    addRock({ a, z: r.z, h: 20, size: rand(5, 13), vh: rand(60, 220), va: rand(-0.6, 0.6), vz: rand(-160, 60), grav: 260, life: rand(0.8, 1.6), side: [0.2, 0.13, 0.12], top: [0.3, 0.2, 0.16] });
    if (i % 3 === 0) boom3(a, 28, r.z, 0.7, C3.purple);
  }
  if (quiet) return;
  const p = g3Project(g3Warp(relD(r.sealA), 40, r.z));
  addScore(150, p.x, p.y, true);
  setPulse(r.sealA, r.z, 900, 1.2, C3.purple);
  addShake(0.35);
  sfx("rootBreak", 0.05);
}

// ---------- Serpiente gigante ----------
const SNAKE_LEN = 1900;
const SNAKE_R = 43;
function makeSnake() {
  const hp = Math.round(11 * diff.bossHp);
  return {
    mode: "chase", t: 0, a: T3.ship.a, z: 2300, gam: 0, dir: 1, wave: 0.3, sway: 0, headH: 66, tele: 0, shootT: 2.4, lungeT: 7, lunge: 0, lungeA: 0, gone: false, flash: 0, hitCd: 0,
    nodes: [190, 380, 575, 770, 970].map((q) => ({ q, hp, max: hp, a: 0, z: 0, flash: 0, t: rand(0, 6) })), burn: 0
  };
}

// Punto del cuerpo a distancia q de la cabeza.
function snakeAt(s, q) {
  const r = flyR();
  const wav = s.wave * Math.sin(q * 0.0085 - s.sway) * clamp(q / 180, 0, 1);
  let a = s.a + s.dir * ((Math.sin(s.gam) * q) / r + wav);
  let z = s.z + Math.cos(s.gam) * q;
  let h = SNAKE_R * 0.8 + 5 * Math.sin(q * 0.02 - s.sway * 1.4);
  const near = Math.exp(-(q * q) / (170 * 170));
  h += (s.headH - SNAKE_R * 0.8) * near;
  if (s.lunge > 0) {
    const w = Math.exp(-(q * q) / (330 * 330)) * s.lunge;
    a += wrapPi(s.lungeA - a) * w;
    z = lerp(z, T3.ship.z + 40, w);
  }
  return { a, z, h };
}
const snakeRadius = (q) => SNAKE_R * (q < 60 ? lerp(0.7, 1, q / 60) : q > SNAKE_LEN * 0.7 ? lerp(1, 0.22, (q - SNAKE_LEN * 0.7) / (SNAKE_LEN * 0.3)) : 1);

function updateSnake(dt) {
  const s = T3.snake;
  if (!s) return;
  s.t += dt;
  s.sway += dt * 5;
  s.flash = Math.max(0, s.flash - dt);
  const ship = T3.ship;
  const spit = (n) => {
    const m = snakeAt(s, 0);
    const base = aim3(m.a, m.z);
    for (let i = -n; i <= n; i++) shoot3("orb", m.a, m.z - 50, base + i * 0.22, 320 * difficultyMul());
    addPart({ k: "g", a: m.a, h: m.h, z: m.z - 60, life: 0.25, size: 90, col: C3.cyan, al: 1 });
    sfx("bossShot", 0.1);
  };
  const attack = (every, n) => {
    s.shootT -= dt * diff.fireRate;
    s.tele = clamp(1 - s.shootT / 0.6, 0, 1);
    if (s.shootT <= 0 && canAttack()) {
      s.shootT = every;
      s.tele = 0;
      spit(n);
    }
  };
  if (s.mode === "chase") {
    s.z = approach(s.z, ship.z + 430 + Math.sin(s.t * 0.9) * 70, 1.1, dt);
    s.a += clamp(wrapPi(ship.a + Math.sin(s.t * 1.1) * 0.7 - s.a), -0.8, 0.8) * dt;
    if (s.t > 2.5) attack(1.9, fanSides(1));
  } else if (s.mode === "warn") {
    s.tele = 1;
    s.headH = approach(s.headH, 100, 3, dt);
    s.z = approach(s.z, ship.z + 560, 2, dt);
    if (s.t > 0.9) {
      s.mode = "pass";
      s.t = 0;
      s.passA = ship.a + 0.85 * (wrapPi(ship.a - s.a) > 0 ? -1 : 1);
      sfx("whoosh", 0.1);
    }
  } else if (s.mode === "pass") {
    // Pasa por al lado de la nave. El cuerpo entero tarda en terminar de pasar.
    s.headH = approach(s.headH, 66, 2, dt);
    s.wave = approach(s.wave, 0.1, 3, dt);
    s.a = approachAngle(s.a, s.passA, 5, dt);
    s.z -= Math.min(1150, 420 + s.t * 900) * dt * (T3.vS > 0 ? 1 : -1);
  } else if (s.mode === "coil") {
    // Ya adelante: gira sobre sí misma y se enrosca.
    const u = ss(s.t / 3);
    s.wave = lerp(0.1, 0.05, u);
    s.gam = lerp(Math.PI, 1.24, u);
    s.z = approach(s.z, ship.z + 430, 1.5, dt);
    s.a += 1.6 * (1 - u) * dt + 0.45 * u * dt;
    if (s.t > 3) {
      s.mode = "fight";
      s.t = 0;
      s.shootT = 1;
      sfx("hiss", 0.1);
      sfx("roar", 0.5);
      addShake(0.5);
    }
  } else if (s.mode === "fight") {
    const alive = s.nodes.filter((n) => n.hp > 0).length;
    const rage = 1 + (5 - alive) * 0.12;
    s.a += 0.5 * rage * Math.sin(s.t * 0.33 + 0.6) * 1.5 * dt;
    s.z = approach(s.z, ship.z + 400 + Math.sin(s.t * 0.7) * 60, 2, dt);
    s.lungeT -= dt * rage;
    if (s.lungeT > 0.9) attack(2.1 / rage, fanSides(alive < 3 ? 2 : 1));
    else if (s.lungeT > 0) {
      // Aviso: se marca en el suelo la línea del cabezazo.
      s.tele = 1;
      if (s.lungeT > 0.35) s.lungeA = ship.a;
      s.warn = 1;
      if (chance(dt * 20)) sfx("hiss", 0.6);
    } else {
      const k = -s.lungeT;
      s.lunge = k < 0.28 ? easeInCubic(k / 0.28) : Math.max(0, 1 - ss((k - 0.5) / 0.9));
      s.tele = 1 - k;
      if (k > 0.28 && s.warn) {
        s.warn = 0;
        addShake(0.55);
        sfx("crash", 0.2);
        setPulse(s.lungeA, ship.z + 40, 700, 1.3, C3.orange);
      }
      if (k > 1.5) {
        s.lunge = 0;
        s.lungeT = 7.5;
        s.shootT = 0.8;
      }
    }
    if (!alive) {
      s.mode = "dying";
      s.t = 0;
      s.lunge = 0;
      s.tele = 0;
      T3.shots.length = 0;
      hitStop(0.14);
      game.slowmo = 0.8;
      sfx("bossPhase", 0.5);
      addShake(0.8);
      const p = g3Project(g3Warp(relD(s.a), 60, s.z));
      addScore(2000, p.x, p.y, false);
      dropTube("shot", ship.a + 0.35, ship.z + 420);
      dropTube("life", ship.a - 0.35, ship.z + 480);
    }
  } else if (s.mode === "dying") {
    s.burn = s.t / 2.6;
    s.a += 0.5 * dt;
    s.boomT = (s.boomT || 0) - dt;
    if (s.boomT <= 0) {
      s.boomT = 0.07;
      const m = snakeAt(s, SNAKE_LEN * clamp(1 - s.burn, 0, 1) + rand(-60, 20));
      boom3(m.a, m.h + 10, m.z, rand(1.1, 1.9), pick([C3.cyan, C3.purple, C3.white]));
      sfx("destroySmall", 0.05);
      addShake(0.12);
    }
    if (s.t > 2.6) {
      const m = snakeAt(s, 0);
      boom3(m.a, m.h, m.z, 3.4, C3.white);
      setPulse(m.a, m.z, 1200, 2, C3.cyan);
      sfx("destroyHeavy", 0.05);
      addShake(0.9);
      s.gone = true;
    }
  } else if (s.mode === "leave") {
    s.z += (200 + s.t * 900) * dt;
    if (s.t > 2.2) s.gone = true;
  }
  for (const n of s.nodes) {
    const m = snakeAt(s, n.q);
    n.a = m.a;
    n.z = m.z;
    n.h = m.h + SNAKE_R * 0.9;
    n.t += dt;
    n.flash = Math.max(0, n.flash - dt);
    if (n.hp <= 0 && chance(dt * 8)) addPart({ k: "p", a: n.a, h: n.h, z: n.z, vh: 50, life: 0.8, size: 12, grow: 2.6, col: [0.07, 0.07, 0.09], al: 0.55 });
  }
}

function hurtNode(n, dmg) {
  const s = T3.snake;
  if (s.mode !== "fight" && s.mode !== "chase") return;
  n.hp -= dmg;
  n.flash = 0.09;
  addCharge(0.4);
  sfx("hit", 0.03);
  if (n.hp <= 0) {
    n.hp = 0;
    boom3(n.a, n.h, n.z, 2, C3.purple);
    const p = g3Project(g3Warp(relD(n.a), n.h, n.z));
    addScore(300, p.x, p.y, true);
    setPulse(n.a, n.z, 800, 1.2, C3.purple);
    registerKill();
    addShake(0.4);
    hitStop(0.05);
    sfx("destroyHeavy", 0.05);
  }
}

// ---------- Ayudas ----------
function dropTube(kind, a, z) {
  T3.drops.push({ kind, a, h: FLY_H, z, t: 0, life: 9, dead: false });
}
function updateDrops(dt) {
  const s = T3.ship;
  for (const it of T3.drops) {
    it.t += dt;
    it.life -= dt;
    const d = Math.hypot(arcTo(it.a, s.a), it.z - s.z);
    if (player.alive && (d < 130 || it.magnet)) {
      it.magnet = true;
      it.a += wrapPi(s.a - it.a) * (1 - Math.exp(-7 * dt));
      it.z = approach(it.z, s.z, 7, dt);
    } else it.z = Math.max(it.z - 190 * dt, it.life > 3 ? s.z - 20 : -9999);
    if (player.alive && d < 28) collectItem(it);
    if (it.life <= 0 || it.z < s.z - 300) it.dead = true;
  }
  removeDeadFrom(T3.drops);
}

// ---------- Partículas, piedras y líneas de velocidad ----------
function addPart(p) {
  if (T3.parts.length > 900) return;
  p.max = p.life;
  T3.parts.push(p);
}
function spark3(a, h, z, n, col, speed = 200) {
  for (let i = 0; i < n; i++) {
    const w = rand(0, TAU);
    const v = rand(0.4, 1) * speed;
    addPart({ k: "s", a, h, z, va: (Math.cos(w) * v) / flyR(), vh: Math.sin(w) * v, vz: rand(-1, 1) * v, life: rand(0.14, 0.34), size: rand(1.6, 3), col, al: 1 });
  }
}
function boom3(a, h, z, k, col) {
  addPart({ k: "g", a, h, z, life: 0.16, size: 52 * k, grow: 1.4, col: C3.white, al: 1 });
  addPart({ k: "g", a, h, z, life: 0.36, size: 84 * k, grow: 1.5, col, al: 0.8 });
  addPart({ k: "r", a, h, z, life: 0.42, size: 20 * k, grow: 5, col, al: 0.9 });
  spark3(a, h, z, Math.round(12 * k), mix3(col, C3.white, 0.4), 330 * Math.sqrt(k));
  for (let i = 0; i < 8 * k; i++) {
    const w = rand(0, TAU);
    const v = rand(30, 170) * Math.sqrt(k);
    addPart({ k: "g", a, h, z, va: (Math.cos(w) * v) / flyR(), vh: Math.sin(w) * v, vz: rand(-120, 60), life: rand(0.25, 0.6), size: rand(4, 9), col, al: 0.95 });
  }
}
function updateParts(dt) {
  const gv = groundVz() * 0.35;
  const keep = [];
  for (const p of T3.parts) {
    p.life -= dt;
    if (p.life <= 0) continue;
    if (p.va) p.a += p.va * dt;
    if (p.vh) p.h += p.vh * dt;
    p.z += ((p.vz || 0) + gv) * dt;
    keep.push(p);
  }
  T3.parts = keep;
}

function addRock(o) {
  T3.rocks.push({ va: 0, vh: 0, vz: 0, grav: 0, delay: 0, life: 99, seed: rand(0, 99), rx: rand(0, 6), ry: rand(0, 6), wx: rand(-2, 2), wy: rand(-2, 2), ...o });
}
// Pedazos de tierra que quedan flotando alrededor del cilindro.
function rockField(dt) {
  let floating = 0;
  for (const r of T3.rocks) if (r.float) floating++;
  if (floating < 26) {
    const first = T3.pt < 0.2 && T3.phase === "lomo";
    addRock({ float: true, a: rand(-Math.PI, Math.PI), h: rand(150, 620), z: groundVz() < 0 ? (first ? rand(400, 2400) : 2500) : -700, size: rand(10, 52), wx: rand(-0.4, 0.4), wy: rand(-0.4, 0.4), life: 30, glow: chance(0.3) ? 0.55 : 0 });
  }
  void dt;
}
function updateRocks(dt) {
  const gv = groundVz();
  T3.rocks = T3.rocks.filter((r) => {
    if (r.delay > 0) {
      r.delay -= dt;
      r.z += gv * dt;
      return true;
    }
    r.life -= dt;
    r.vh -= r.grav * dt;
    r.a += r.va * dt;
    r.h += r.vh * dt;
    r.z += (r.vz + gv * (r.float ? 0.75 : 1)) * dt;
    r.rx += r.wx * dt;
    r.ry += r.wy * dt;
    return r.life > 0 && r.z > -1100 && r.z < 2700 && r.h > -60;
  });
}
function updateLines(dt) {
  const fast = Math.abs(T3.flow) > 250 && !T3.loop;
  const inside = T3.roll < -0.5 || T3.fixed;
  if (fast && T3.lines.length < 34) T3.lines.push({ a: rand(-Math.PI, Math.PI), h: inside ? rand(50, 190) : rand(60, 420), z: groundVz() < 0 ? rand(900, 1800) : -650, len: rand(60, 170), al: rand(0.08, 0.26), v: rand(1.3, 2) });
  for (const l of T3.lines) l.z += groundVz() * l.v * dt;
  T3.lines = T3.lines.filter((l) => l.z > -700 && l.z < 1900);
}

// ---------- Choques ----------
function tubeCollisions() {
  const s = T3.ship;
  const snake = T3.snake;
  let body = null;
  if (snake && snake.mode !== "dying") {
    body = [];
    for (let q = 0; q < SNAKE_LEN; q += 26) body.push({ ...snakeAt(snake, q), q, r: snakeRadius(q) });
  }
  for (const b of T3.bolts) {
    if (b.dead) continue;
    for (const e of T3.foes) {
      if (e.dead || e.ghost) continue;
      if (b.z + 22 > e.z - e.ry * 0.7 && b.pz < e.z + e.ry && Math.abs(arcTo(b.a, e.a)) < e.rx + 9 && Math.abs(b.h - e.h) < 60) {
        b.dead = true;
        game.stats.hits++;
        spark3(b.a, b.h, e.z - 14, 4, C3.cyan, 190);
        hurtFoe(e, b.dmg);
        break;
      }
    }
    if (b.dead) continue;
    if (body) {
      for (const n of snake.nodes) {
        if (n.hp > 0 && b.z + 20 > n.z - 34 && b.pz < n.z + 34 && Math.abs(arcTo(b.a, n.a)) < 46) {
          b.dead = true;
          game.stats.hits++;
          spark3(b.a, n.h, n.z - 26, 5, C3.purple, 230);
          hurtNode(n, b.dmg);
          break;
        }
      }
      if (b.dead) continue;
      for (const m of body) {
        if (Math.abs(b.z - m.z) < m.r && Math.abs(arcTo(b.a, m.a)) < m.r * 0.9) {
          b.dead = true;
          spark3(b.a, b.h, b.z - 10, 3, C3.orange, 150);
          sfx("armor", 0.06);
          break;
        }
      }
      if (b.dead) continue;
    }
    for (const r of T3.roots) {
      if (r.dead || b.z < r.z || b.pz > r.z + 40 || r.z > 1500) continue;
      if (r.sealHp > 0 && Math.abs(arcTo(b.a, r.sealA)) < 40) {
        b.dead = true;
        game.stats.hits++;
        spark3(b.a, 34, r.z - 10, 5, C3.purple, 210);
        hurtRoot(r, b.dmg);
      } else if (Math.abs(wrapPi(b.a - r.a)) > r.half) {
        b.dead = true;
        spark3(b.a, b.h, r.z - 8, 2, C3.orange, 130);
      }
      break;
    }
  }

  if (!player.alive || game.state !== "play" || s.enter > 0) return;
  for (const q of T3.shots) {
    if (q.dead) continue;
    const d = Math.hypot(arcTo(q.a, s.a), q.z - s.z);
    if (d < 90) player.dangerNear = 1;
    if (d < PLAYER_CORE + q.r * 0.9) {
      q.dead = true;
      damagePlayer(q.dmg, player.x, player.y - 30);
    } else if (!q.grazed && player.invulnerable <= 0 && d < PLAYER_CORE + q.r + 18) {
      q.grazed = true;
      game.stats.grazes++;
      addScore(10);
      addCharge(0.6);
      spark3(s.a, s.h, s.z, 3, C3.gold, 150);
      sfx("graze", 0.05);
    }
  }
  if (player.invulnerable > 0) return;
  for (const e of T3.foes) {
    if (e.dead || e.def.contact <= 0 || Math.abs(e.h - s.h) > 44) continue;
    if (Math.abs(arcTo(e.a, s.a)) < e.rx * 0.8 + 13 && Math.abs(e.z - s.z) < e.ry * 0.8 + 14) {
      sfx("crash", 0.08);
      damagePlayer(e.def.contact, player.x, player.y - 30);
      hurtFoe(e, e.def.heavy ? 3 : 99);
      return;
    }
  }
  if (body && snake.mode === "fight") {
    for (const m of body) {
      if (Math.abs(m.z - s.z) < m.r * 0.8 + 10 && Math.abs(arcTo(m.a, s.a)) < m.r + 8) {
        damagePlayer(20, player.x, player.y - 30);
        return;
      }
    }
  }
}

// ---------- Dibujo ----------
// Dirección "arriba" de un dibujo: se inclina hacia la cámara para que no se
// vea aplastado cuando se lo mira desde atrás.
function standUp(f) {
  const v = vnorm(vsub(G3.cam.eye, f.p));
  const el = Math.asin(clamp(vdot(v, f.N), -1, 1));
  const tau = (Math.PI / 2 - el) * 0.58;
  return { up: vnorm(vadd(vmul(f.F, Math.cos(tau)), vmul(f.N, Math.sin(tau)))), tau };
}

// Dibujo con cuerpo: varias capas apiladas, más oscuras abajo.
function drawThick(key, p, right, up, size, rot, sx, layers, thick, alpha, white, tint = null) {
  const n = vnorm(vcross(up, right));
  const facing = vdot(vsub(G3.cam.eye, p), n) > 0 ? 1 : -1;
  for (let i = 0; i < layers; i++) {
    const d = layers - 1 - i;
    const k = d === 0 ? 1 : lerp(0.42, 0.2, d / layers);
    const t = tint ? [tint[0] * k, tint[1] * k, tint[2] * k] : [k, k, k];
    g3Sprite(key, vmad(p, n, -d * thick * facing), right, up, size * (1 - d * 0.006), rot, sx, 1, alpha, d === 0 ? white : white * 0.5, t);
  }
}

// Desde qué ángulo se ven, como mínimo, la nave y los enemigos (ver lieDown).
const SHIP_TILT = 0.58;
const FOE_TILT = 0.42;

const rolled = (e) => e.mode === "ball" && e.state !== "open";
function foePose(e, f) {
  const o = lieDown(f, FOE_TILT);
  if (rolled(e)) return e.state === "charge" ? turnPose(o, 0, 0, e.rot) : turnPose(o, Math.PI / 2, 0, -e.rot); // hecho bolita, rueda de verdad
  const gallop = BODY[e.def.sprite] && BODY[e.def.sprite].bones ? Math.sin(e.t * 13 + (e.d.ph || 0)) * 0.12 : 0;
  return turnPose(o, e.rot + e.def.facing, -(e.lean || 0) * 0.45 * Math.cos(e.def.facing), gallop);
}

// Una flecha de luz: apunta adonde va y gira sobre sí misma para mostrar la cara
// ancha. Si viene derecho a la cámara se la ladea un poco, para que no sea un punto.
function dartPose(f, ang) {
  const v = vnorm(vsub(G3.cam.eye, f.p));
  let u = vadd(vmul(f.F, Math.cos(ang)), vmul(f.T, Math.sin(ang)));
  const c = vdot(u, v);
  const side = vmad(u, v, -c);
  const s = vlen(side);
  if (s < 0.6) u = vadd(vmul(v, sign(c) * 0.8), vmul(s > 0.01 ? vmul(side, 1 / s) : G3.cam.u, 0.6));
  return { r: vnorm(vcross(u, v)), u };
}

const FOE_AURA = { insect: C3.gold, bat: C3.red, beetle: C3.green, macaw: C3.orange, eagle: C3.purple };
const FOE_DARK = new Set(["insect", "bat", "beetle", "eagle"]); // dibujos oscuros: se aclaran un poco
function buildScene() {
  g3Begin();
  const s = T3.ship;

  // Nave.
  if (player.visible) {
    const f = g3Frame(relD(s.a), Math.max(4, s.h + Math.sin(player.t * 2.6) * 1.1), s.z); // al despegar, apenas arriba del suelo para que no la tape
    // Acostada sobre el mundo: dobla recostándose y baja apenas la nariz al acelerar.
    const lean = player.bank * T3.shade;
    const o = turnPose(lieDown(f, SHIP_TILT), s.yaw + lean * 0.16, -lean * 0.5 - s.spin, (clamp(s.vz || 0, -300, 300) / 300) * 0.1 * T3.shade);
    const { r: right, u: up, n: nrm } = o;
    const p = vmad(f.p, up, -player.recoil * 2.4);
    let alpha = 1;
    if (player.invulnerable > 0 && player.invulnerable < 2.5 && player.alive && s.auto === null) alpha = 0.62 + 0.38 * Math.cos(player.invulnerable * 30);
    // Llamas.
    const push = Math.max(0.1, player.thrust);
    const flick = 0.8 + 0.4 * noise1(player.t * 24);
    for (const [ox, w, k] of [[0, 9, 1], [-15.3, 5, 0.55], [15.4, 5, 0.55]]) {
      const n = vadd(p, vadd(vmul(right, ox), vmul(up, ox ? -20 : -30)));
      const e = vmad(n, up, -(12 + 40 * push * k) * flick);
      g3Streak(n, e, w * 1.7, C3.blue, 0.75);
      g3Streak(n, vmul(vadd(n, e), 0.5), w, C3.white, 0.95);
      g3Glow(n, w * 2.3, C3.cyan, 0.75);
    }
    g3Body("player", p, o, PLAYER_SIZE, { thick: T3.shade, alpha, rim: vmul(C3.cyan, 0.5 * T3.shade), white: player.hitFlash > 0 ? player.hitFlash / 0.3 : 0 });
    if (player.muzzle > 0) g3Glow(vmad(p, up, 36), 24 * player.muzzle, C3.cyan, 0.9);
    if (player.invulnerable > 0 && player.alive) {
      const a = Math.min(1, player.invulnerable) * (0.34 + 0.14 * Math.sin(player.t * 12));
      g3Glow(p, 58, C3.cyan, a, "$ring");
    }
    const core = Math.max(player.focus ? 1 : 0, Math.min(1, player.dangerNear));
    if (core > 0.02 && player.alive) {
      const c = vadd(p, vadd(vmul(nrm, 16), vmul(up, 2)));
      g3Glow(c, 12, C3.white, core);
      g3Glow(c, 13, C3.cyan, core, "$ring");
    }
    g3Blob(relD(s.a), s.z - 6, 34, 0.8 * T3.shade);
    if (player.superActive > 0) {
      const fade = Math.min(1, player.superActive / 0.3, (3.6 - player.superActive) / 0.12);
      const frame = `superBeam${(Math.floor(performance.now() / 70) % 4) + 1}`;
      const w = 40 * (0.85 + 0.15 * Math.sin(T3.time * 40));
      let prev = null;
      for (let i = 0; i <= 10; i++) {
        const step = Math.min(165, (T3.reach - s.z) / 10.5);
        const thin = T3.loop ? clamp((6.5 - i) / 4, 0.02, 1) : 1; // en el planeta se afina antes de pasar el horizonte
        const g = g3Frame(relD(s.a), s.h, s.z + 34 + i * step);
        g.w = w * thin;
        if (prev) {
          const tex = g3Texture(frame);
          for (const [side, al] of [[g.T, 0.95], [g.N, 0.5]]) g3Quad(tex, [vmad(prev.p, side, -prev.w), vmad(prev.p, side, prev.w), vmad(g.p, side, g.w), vmad(g.p, side, -g.w)], [0, 0.85, 1, 0.85, 1, 0.15, 0, 0.15], [1, 1, 1, al * fade], 0, 1, true);
          g3Streak(prev.p, g.p, g.w * 2.2, C3.cyan, 0.5 * fade * thin);
          if (i % 2) g3Blob(relD(s.a), s.z + 34 + i * step, 110, 0.9 * fade, C3.cyan);
        }
        prev = g;
      }
      g3Glow(vmad(p, up, 38), 70, C3.white, fade);
    }
  }

  // Disparos de la nave.
  let lit = 0;
  for (const b of T3.bolts) {
    const d = relD(b.a);
    const p0 = g3Warp(d, b.h, b.z - 26);
    const p1 = g3Warp(d, b.h, b.z + 30);
    g3Streak(p0, p1, 11, C3.cyan, 0.9);
    g3Streak(p0, p1, 4.5, C3.white, 1);
    if (lit++ < 5) g3Blob(d, b.z, 46, 0.55, C3.cyan);
  }

  // Enemigos.
  const near = T3.foes.slice().sort((a, b) => a.z - b.z);
  near.forEach((e, i) => {
    const f = g3Frame(relD(e.a), e.h, e.z);
    // En el planeta, los costados son los polos: ahí se desvanecen.
    const fade = e.fade * (T3.loop ? clamp((Math.PI - Math.abs(relD(e.a))) / 0.4, 0, 1) : 1);
    if (fade < 0.01) return;
    if (e.def.draw3) {
      e.def.draw3(e, f, i);
      return;
    }
    if (e.under) e.under(e, f);
    const jit = e.tele > 0.2 ? rand(-1.6, 1.6) * e.tele : 0;
    const p = vmad(f.p, f.T, jit);
    const eye = vnorm(vsub(G3.cam.eye, p));
    // Resplandor por detrás: recorta la silueta contra el suelo oscuro.
    const aura = FOE_AURA[e.type] || C3.purple;
    const dark = FOE_DARK.has(e.type);
    const pose = foePose(e, f);
    g3Glow(vmad(p, eye, -e.size * 0.3), e.size * 0.7, aura, (dark ? 0.46 : 0.34) * fade);
    const size = e.size * (e.pop ?? 1) * (e.mode === "ball" ? 1 - 0.35 * Math.exp(-e.st * 11) : 1); // se encoge al enrollarse y al abrirse
    g3Body(e.key, p, pose, size, { form: rolled(e) ? "quirquinchoBola" : undefined, sx: e.sx, alpha: fade * (e.pop ?? 1), white: e.flash > 0 ? 0.85 : 0.03, tint: dark ? [1.5, 1.5, 1.5] : null, rim: vmul(aura, dark ? 0.8 : 0.35), beat: e.t + e.z * 0.002 });
    if (i < 10) g3Blob(relD(e.a), e.z, e.rx * 1.1, 0.5 * fade);
    if (e.tele > 0.02) {
      const col = C3[e.def.teleColor || "cyan"];
      const pulse = 0.75 + 0.25 * Math.sin(e.t * 32);
      const q = vmad(vmad(p, f.F, -e.ry * 0.5), eye, e.size * 0.2); // sobre la cara
      g3Glow(q, (16 + 26 * e.tele) * pulse, col, 0.9 * e.tele);
      g3Glow(q, 9 * e.tele, C3.white, 0.9 * e.tele);
    }
  });

  // Balas enemigas: brillo, dibujo y luz en el suelo para leer la distancia.
  for (const q of T3.shots) {
    const f = g3Frame(relD(q.a), q.h, q.z);
    const pulse = 1 + 0.14 * Math.sin(q.t * 14);
    g3Glow(f.p, q.gr * 1.5 * pulse, q.col, 0.85);
    if (q.rock) g3Rock(f.p, 11, q.rock, q.t * 6, q.t * 4, [0.95, 0.88, 0.8], [0.62, 0.5, 0.44]);
    else if (q.spr) {
      const o = q.kind === "orb" ? { r: G3.cam.r, u: G3.cam.u } : dartPose(f, Math.atan2(q.va * flyR(), q.vz));
      g3Sprite(q.spr, f.p, o.r, o.u, q.size, q.kind === "orb" ? q.t * 4 : 0);
    }
    else g3Glow(f.p, q.r * 1.8, C3.white, 1);
    g3Blob(relD(q.a), q.z, 30, 0.75, q.col);
  }

  // Ayudas.
  for (const it of T3.drops) {
    const f = g3Frame(relD(it.a), it.h + Math.sin(it.t * 3) * 4, it.z);
    const blink = it.life < 1.8 ? (Math.sin(it.life * 26) > 0 ? 1 : 0.25) : 1;
    const col = it.kind === "life" ? C3.green : it.kind === "bomb" ? C3.blue : C3.cyan;
    g3Glow(f.p, 46, col, 0.7 * blink);
    g3Sprite(it.kind === "life" ? "powerLife" : it.kind === "bomb" ? "bombIcon" : "powerShot", f.p, G3.cam.r, G3.cam.u, 48, Math.sin(it.t * 3) * 0.2, 1, 1, blink);
    g3Blob(relD(it.a), it.z, 44, 0.8 * blink, col);
  }

  drawRoots();
  drawSnake3();
  drawHazards3();
  if (T3.look.inside > 0.5 && T3.roll < -0.9 && !T3.shape) {
    // La luz del final del túnel, que se va agrandando.
    const u = T3.phase === "tunel" ? clamp(T3.pt / T3.end, 0, 1) : T3.phase === "luz" ? 1 : 0;
    g3Glow(g3Warp(0, T3.L / Math.PI, 2100), lerp(260, 620, u), [1, 0.94, 0.72], lerp(0.3, 0.85, u) * (0.92 + 0.08 * Math.sin(T3.time * 5)), "$glow", true, 0);
  }

  for (const r of T3.rocks) {
    if (r.delay > 0) continue;
    g3Rock(g3Warp(relD(r.a), r.h, r.z), r.size * Math.min(1, r.life * 2.5), r.seed, r.rx, r.ry, r.top, r.side, r.glow || 0);
  }
  for (const l of T3.lines) {
    const d = relD(l.a);
    g3Streak(g3Warp(d, l.h, l.z), g3Warp(d, l.h, l.z + l.len), 1.6, [0.75, 0.95, 1], l.al);
  }
  for (const p of T3.parts) {
    const u = 1 - p.life / p.max;
    const d = relD(p.a);
    const w = g3Warp(d, p.h, p.z);
    if (p.k === "g") g3Glow(w, p.size * (p.grow ? lerp(1, p.grow, u) : 1 - u * 0.7) * 1.6, p.col, p.al * (1 - u));
    else if (p.k === "s") g3Streak(w, g3Warp(relD(p.a - p.va * 0.05), p.h - p.vh * 0.05, p.z - p.vz * 0.05), p.size * 1.7, p.col, p.al * (1 - u));
    else if (p.k === "r") g3Glow(w, p.size * lerp(1, p.grow, easeOutCubic(u)), p.col, p.al * (1 - u), "$ring");
    else if (p.k === "p") g3Glow(w, p.size * lerp(0.7, p.grow || 2, u), p.col, p.al * (1 - u), "$puff", false);
    else if (p.k === "w") {
      const f = g3Frame(d, p.h, p.z);
      const o = lieDown(f, FOE_TILT);
      g3Sprite(p.spr, vmad(f.p, o.n, 8), o.r, o.u, p.size * lerp(1, p.grow, easeOutCubic(u)), p.rot, 1, 1, p.al * (1 - u), 1);
    }
  }
}

const BARK = [0.21, 0.14, 0.12];
const BARK2 = [0.33, 0.23, 0.17];
const TIP = [0.75, 0.35, 1];
function drawRoots() {
  const max = T3.look.inside > 0.5 ? 62 : 44;
  for (const r of T3.roots) {
    if (r.z > 2300) continue;
    const grow = ss((2100 - r.z) / 600);
    if (grow <= 0.01) continue;
    if (r.style) {
      drawGate(r, grow);
      continue;
    }
    const span = TAU - 2 * r.half;
    for (let k = 0; k < 3; k++) {
      const rings = [];
      const n = 46;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const end = Math.min(u, 1 - u);
        const a = r.a + r.half + u * span;
        const w = noise1(r.seed + u * 9 + k * 31);
        const h = (8 + max * (0.25 + 0.75 * w) * clamp(end * 9 + 0.35, 0, 1)) * grow;
        const zz = r.z + Math.sin(u * 26 + k * 2.1) * 13;
        const rad = (k === 0 ? 12 : 8) * clamp(end * 14, 0.06, 1) * grow * (0.8 + 0.4 * noise1(u * 40 + k));
        const f = g3Frame(relD(a), h, zz);
        const tip = 1 - clamp(end * 13, 0, 1);
        rings.push({ p: f.p, r: rad, c: mix3(mix3(BARK, BARK2, w), TIP, tip), e: tip * 0.9, ref: f.N });
      }
      g3Sweep(rings, 6);
    }
    // Espinas.
    for (let i = 0; i < 22; i++) {
      const u = (i + 0.5) / 22;
      const a = r.a + r.half + u * span;
      const h0 = 14 * grow;
      const f0 = g3Frame(relD(a), h0, r.z);
      const f1 = g3Frame(relD(a + 0.06 * Math.sin(i * 7)), h0 + (30 + 40 * hash1(r.seed + i)) * grow, r.z - 14);
      g3Sweep([{ p: f0.p, r: 6 * grow, c: BARK, e: 0, ref: f0.T }, { p: f1.p, r: 0.4, c: BARK2, e: 0.1, ref: f1.T }], 5);
    }
    // El hueco se ve desde lejos: luz verde en el piso y puntas encendidas.
    g3Blob(relD(r.a), r.z, 74, 0.7 * grow, C3.green);
    for (const e of [-1, 1]) g3Glow(g3Warp(relD(r.a + e * r.half), 20, r.z), 26, C3.purple, 0.8 * grow);
    if (r.sealHp > 0) {
      const f = g3Frame(relD(r.sealA), 46 * grow, r.z - 16);
      const { up } = standUp(f);
      const pulse = 0.75 + 0.25 * Math.sin(T3.time * 7);
      g3Glow(f.p, 70 * pulse, C3.purple, 0.9);
      drawThick("pumaCore", f.p, f.T, up, 74 * grow, T3.time, 1, 4, 2, 1, r.flash > 0 ? 0.8 : 0, [1, 0.8, 1]);
    }
  }
}

// Cuerpo de la serpiente: tramos de piedra con aros de cobre y juntas de luz.
const STONE = [0.56, 0.49, 0.37];
const STONE2 = [0.4, 0.35, 0.27];
const COPPER = [0.66, 0.34, 0.16];
const JOINT = [0.25, 0.8, 1];
const SEG = [[0, 0.62, JOINT, 0.9], [0.1, 0.62, JOINT, 0.9], [0.1, 1.03, COPPER, 0], [0.2, 1.08, COPPER, 0], [0.2, 0.96, STONE2, 0], [0.5, 1.06, STONE, 0], [0.8, 0.96, STONE2, 0], [0.8, 1.08, COPPER, 0], [0.9, 1.03, COPPER, 0], [0.9, 0.62, JOINT, 0.9]];
function drawSnake3() {
  const s = T3.snake;
  if (!s) return;
  const seg = 86;
  const count = Math.floor(SNAKE_LEN / seg);
  const last = s.mode === "dying" ? clamp(1 - s.burn, 0, 1) * SNAKE_LEN : SNAKE_LEN;
  const rings = [];
  for (let i = 0; i < count; i++) {
    for (const [u, k, col, em] of SEG) {
      const q = 26 + (i + u) * seg;
      if (q > last) break;
      const m = snakeAt(s, q);
      if (m.z < -900 || m.z > 2600) continue;
      const dead = s.nodes.some((n) => n.hp <= 0 && Math.abs(n.q - q) < 60);
      const f = g3Frame(relD(m.a), m.h, m.z);
      const c = dead ? vmul(col, 0.28) : col;
      rings.push({ p: f.p, r: snakeRadius(q) * k, c, e: dead ? 0 : em, ref: f.N });
    }
  }
  if (rings.length > 1) g3Sweep(rings, 20, 0.42);
  for (let i = 0; i < 9; i++) {
    const m = snakeAt(s, 80 + i * 170);
    if (m.z > -300) g3Blob(relD(m.a), m.z, 58, 0.55);
  }
  // Núcleos violetas: ahí se le pega.
  for (const n of s.nodes) {
    if (n.hp <= 0 || n.q > last) continue;
    // Un medallón apoyado sobre el lomo, del lado que da a la cámara.
    const f = g3Frame(relD(n.a), n.h, n.z);
    const m = snakeAt(s, n.q + 12);
    const axis = vnorm(vsub(g3Warp(relD(m.a), m.h, m.z), f.p));
    const eye = vsub(G3.cam.eye, f.p);
    const out = vnorm(vadd(vnorm(vmad(eye, axis, -vdot(eye, axis))), vmul(f.N, 0.5)));
    const right = vnorm(vcross(axis, out));
    const p = vmad(f.p, out, snakeRadius(n.q) + 5);
    const pulse = 0.8 + 0.2 * Math.sin(n.t * 6);
    g3Glow(p, 74 * pulse, C3.purple, 0.95);
    drawThick("pumaCore", p, right, vcross(out, right), 88, n.t * 0.8, 1, 4, 2.4, 1, n.flash > 0 ? 0.85 : 0, [1, 0.72, 1]);
    g3Glow(vmad(p, out, 6), 26 * pulse, C3.magenta, 0.9);
  }
  // Cabeza.
  const m = snakeAt(s, 0);
  const f = g3Frame(relD(m.a), m.h + 8, m.z);
  const size = 236;
  const flip = Math.cos(s.gam) < -0.5 ? Math.PI : 0; // cuando se va para adelante se le ve la nuca
  const turn = flip + (s.lunge > 0 ? 0 : clamp(Math.atan2(-arcTo(m.a, T3.ship.a), Math.max(80, m.z - T3.ship.z)), -0.6, 0.6) * (flip ? 0 : 1));
  const o = turnPose(lieDown(f, 0.5), turn, 0, flip ? 0 : -0.42); // erguida: mira desde arriba a la nave
  const at = vmad(f.p, o.u, -44); // la nuca va contra el cuello
  g3Body("serpCabeza", at, o, size, { white: s.mode === "dying" ? 0.4 * Math.abs(Math.sin(s.t * 20)) : 0, tint: [1.15, 1.15, 1.15], rim: vmul(C3.cyan, 0.5) });
  if (!flip) {
    const glowK = 0.35 + 0.65 * s.tele;
    for (const ex of [-1, 1]) {
      const e = bodyPoint("serpCabeza", at, o, size, (ex * 45) / size, 8 / size, 8);
      g3Glow(e, 24 + 34 * s.tele, s.tele > 0.4 ? C3.red : C3.cyan, glowK);
    }
  }
  // Marca del cabezazo en el suelo.
  if (s.mode === "fight" && s.warn && s.lungeT < 0.9) {
    for (let i = 0; i < 5; i++) g3Blob(relD(s.lungeA), T3.ship.z + 20 + i * 80, 52, 0.9 * (0.6 + 0.4 * Math.sin(T3.time * 30)), C3.red);
  }
}

function drawTube() {
  const now = performance.now();
  if (T3.lastNow && !game.paused) g3Adapt(now - T3.lastNow);
  T3.lastNow = now;
  g3SetWarp(T3.L, T3.roll, T3.bendX, T3.bendY, T3.shape);
  placeTubeCamera();
  buildScene();
  const l = T3.look;
  // Bordes rasgados mientras la lámina está abierta (el planeta se cierra de polo a polo).
  const open = T3.shape && T3.shape.mode === 1 ? 0 : T3.shape && T3.shape.mode === 3 ? clamp((1 - (T3.L * Math.abs(T3.shape.M[0]) * 2) / Math.PI) * 14, 0, 1) * T3.tear : clamp((1 - Math.abs(T3.roll)) * 14, 0, 1) * T3.tear;
  const bent = T3.shape && T3.shape.mode !== 4;
  const van = g3Project(g3Warp(0, T3.look.inside > 0.5 ? T3.L / Math.PI : bent ? 60 : 0, bent ? 500 : 1700));
  const ok = g3Render({
    ground: STAGES[game.stageIndex].background, texH: world.drawnH, uv: [T3.U0, T3.uS, T3.V0, T3.vS / T3.k],
    relief: l.relief, grade: T3.grade, shade: T3.shade, fogD: l.fogD, open, veins: l.veins, inside: l.inside,
    fold: T3.fold, alt: [T3.alt[0], T3.alt[1], relD(T3.alt[2]), T3.alt[3]], tone: [lerp(1, l.dim, T3.grade), l.strata, l.hot, l.sea], g0: T3.world.g0, g1: T3.world.g1,
    z0: Math.abs(T3.cam.yaw) > 1.8 && T3.cam.yaw < 4.4 && T3.phase !== "costra" ? -2700 : -1500, // mirando para atrás, el suelo llega más lejos para ese lado
    lanes: laneUniform(), flood: T3.flood ? [T3.flood.z, T3.flood.h] : [0, 0], vanDir: T3.vanDir, vanH: bent ? 120 : -20, vanZ: bent ? 1500 : 2650,
    crack: [relD(T3.crack.a), T3.crack.z, T3.crack.r, T3.crack.w], pulse: [relD(T3.pulse.a), T3.pulse.z, T3.pulse.r, T3.pulse.w], pulseCol: T3.pulse.col,
    fog: l.fog, deep: l.deep, rim: l.rim, sun: vnorm([0.45, 0.8, -0.35]), time: T3.time, spin: T3.spin + T3.aC * 0.35 * T3.uS,
    flash: [...T3.flash.dir, T3.flash.w], bloom: l.bloom, radial: T3.radial, aberration: T3.aberration, white: T3.white, whiteCol: T3.whiteCol,
    center: van.vis ? [clamp(van.x / W, 0, 1), clamp(1 - van.y / H, 0, 1)] : [0.5, 0.6]
  });
  beginScreen();
  if (ok) ctx.drawImage(G3.canvas, 0, 0, W, H);
  else {
    // Se perdió la placa de video (pasa al suspender la compu): se vuelve al nivel plano.
    finishTube();
    return;
  }
  if (T3.mist > 0.01) {
    ctx.save();
    ctx.globalAlpha = T3.mist;
    drawMistLayer(false);
    drawAmbient();
    ctx.restore();
  }
  for (const layer of ["under", "mid", "over"]) drawFx(layer);
  drawBombFx();
  drawFx("text");
}

function drawTubeHUD() {
  const s = T3.snake;
  if (s && (s.mode === "fight" || s.mode === "coil" || s.mode === "dying")) {
    const total = s.nodes.reduce((t, n) => t + n.max, 0);
    const left = s.nodes.reduce((t, n) => t + n.hp, 0);
    const bw = (W - 80) * (s.mode === "coil" ? ss(s.t / 1.5) : 1);
    const bx = W / 2 - bw / 2;
    drawText("SERPIENTE ENROSCADA", W / 2, 57, 11, "#ffe2a8", "center", { spacing: 1.5 });
    ctx.fillStyle = "rgba(3, 10, 10, 0.8)";
    ctx.fillRect(bx - 2, 60, bw + 4, 12);
    ctx.fillStyle = "#c18bff";
    ctx.fillRect(bx, 62, (bw * left) / total, 8);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(bx, 62, (bw * left) / total, 3);
    ctx.fillStyle = "rgba(3, 10, 10, 0.9)";
    for (let i = 1; i < s.nodes.length; i++) ctx.fillRect(bx + (bw * i) / s.nodes.length - 1, 62, 2, 8);
  }
  const b = T3.banner;
  if (b) {
    const a = Math.min(1, b.t / 0.25, (b.life - b.t) / 0.5);
    const slide = (1 - easeOutCubic(clamp(b.t / 0.5, 0, 1))) * 60;
    drawText(b.text, W / 2 - slide, 236, b.text.length > 18 ? 25 : 31, b.color, "center", { alpha: a, font: FONT_TITLE, glow: b.color, glowBlur: 16 });
    if (b.sub) drawText(b.sub, W / 2 + slide, 262, 14, "#e8fbff", "center", { alpha: a, spacing: 1 });
  }
}

// La pantalla donde se juega cada tramo (los que no figuran son de la primera).
function tubeStageFor(name) {
  if (["giro", "fuga", "giro2", "serpiente"].includes(name)) return stageAt(0, 2);
  if (["vuelco", "tunel"].includes(name)) return stageAt(0, 1);
  const p = PHASES[name];
  return p && p.at ? stageAt(...p.at) : 0;
}

// Para probar: salta directo a un tramo (?cilindro=tunel, por ejemplo).
function jumpTube(name) {
  startTube(W / 2, 260);
  fx.length = 0;
  game.whiteout = 0;
  T3.crack.w = 0;
  T3.pulse.w = 0;
  game.slowmo = 0;
  game.hitStopT = 0;
  if (!PHASES[name] || name === T3.world.first) {
    T3.crack.w = 1;
    return;
  }
  T3.rocks.length = 0;
  if (PHASES[name].preset) {
    Object.assign(T3, { grade: 1, shade: 1, mist: 0 });
    Object.assign(T3.ship, { h: FLY_H, z: SHIP_Z, a: 0, auto: null });
    PHASES[name].preset();
    player.controllable = true;
    player.invulnerable = 1;
    setPhase(name);
    return;
  }
  Object.assign(T3, { roll: 1, grade: 1, shade: 1, mist: 0, flow: 350, bendAmt: 1 });
  Object.assign(T3.cam, CAMS.lomo);
  Object.assign(T3.look, LOOK[T3.world.look]);
  Object.assign(T3.ship, { h: FLY_H, z: SHIP_Z, a: 0, auto: null });
  if (name === "tunel" || name === "luz" || name === "despliegue") {
    Object.assign(T3, { roll: -1, L: L_IN, k: L_IN / L_OUT, flow: 600 });
    Object.assign(T3.cam, CAMS.tunel);
    Object.assign(T3.look, LOOK.tunel);
  }
  if (name === "fuga" || name === "giro2") {
    T3.vS = 1;
    T3.uS = -1;
    T3.snake = makeSnake();
  }
  if (name === "serpiente") {
    T3.snake = makeSnake();
    Object.assign(T3.snake, { mode: "coil", z: 1500, gam: Math.PI });
  }
  player.controllable = true;
  player.invulnerable = 1;
  setPhase(name);
}
