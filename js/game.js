"use strict";
// Director del juego: estados (título, presentación, partida, pausa, nivel
// superado, derrota, final), colisiones, puntaje y el bucle principal.

const game = {
  state: "loading",
  time: 0,
  stageIndex: 0,
  stageTime: 0,
  tubeTime: 0, // lo jugado en el cilindro, que no corre en stageTime
  progress: 0,
  score: 0,
  displayScore: 0,
  stageStartScore: 0,
  lives: 3,
  record: 0,
  bestByStage: {},
  newRecord: false,
  chain: 0,
  chainTimer: 0,
  stats: null,
  hitStopT: 0,
  slowmo: 0,
  whiteout: 0,
  paused: false,
  selected: 0,
  startIndex: 0,
  waveIndex: 0,
  fillerT: 0,
  bossStarted: false,
  bossWarning: 0,
  introT: 0,
  outroT: 0,
  clearT: 0,
  overT: 0,
  deathTimer: 0
};

const debugState = { god: false, hitboxes: false, speed: 1 };
const timers = [];

function newStats() {
  return { shotsFired: 0, hits: 0, enemiesDestroyed: 0, damageTaken: 0, powerupsCollected: 0, bombsUsed: 0, supersUsed: 0, grazes: 0, maxChain: 0 };
}
game.stats = newStats();

function removeDeadFrom(list) {
  let j = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) list[j++] = list[i];
  list.length = j;
}

// Ejecuta una función dentro de "delay" segundos de juego (respeta la pausa).
function later(delay, fn) {
  timers.push({ t: delay, fn });
}

function runTimers(dt) {
  const due = [];
  for (const t of timers) {
    t.t -= dt;
    if (t.t <= 0) due.push(t);
  }
  if (!due.length) return;
  for (const t of due) timers.splice(timers.indexOf(t), 1);
  for (const t of due) t.fn();
}

// "Hit-stop": congela la acción una fracción de segundo en los golpes fuertes.
function hitStop(duration) {
  game.hitStopT = Math.max(game.hitStopT, duration);
}

function addScore(points, x, y, useChain = false) {
  let p = points;
  if (useChain && game.chain >= 5) p = Math.round(points * (1 + Math.min(2, Math.floor(game.chain / 5) * 0.5)));
  game.score += p;
  if (x !== undefined) floatText(`+${p}`, x, y, p >= 100 ? "#ffe2a8" : "#e8fbff", p >= 100 ? 16 : 13, 0.8);
  if (game.score > game.record) {
    game.record = game.score;
    game.newRecord = true;
  }
}

function registerKill() {
  game.chain = game.chainTimer > 0 ? game.chain + 1 : 1;
  game.chainTimer = 1.6;
  game.stats.maxChain = Math.max(game.stats.maxChain, game.chain);
  if (game.chain >= 5 && game.chain % 5 === 0) {
    floatText(`¡CADENA x${game.chain}!`, player.x, player.y - 72, "#ffe2a8", 15, 1, "#ffb14a");
    sfx("chain", 0.1);
  }
}

// Los récords se guardan por separado para cada dificultad.
function loadRecords() {
  game.record = storage.get(`guardianes-record-${diff.id}`, 0);
  game.bestByStage = storage.get(`guardianes-best-${diff.id}`, {});
}

function saveRecords() {
  storage.set(`guardianes-record-${diff.id}`, game.record);
  const s = STAGES[game.stageIndex];
  const gained = game.score - game.stageStartScore;
  if (s && gained > (game.bestByStage[s.id] || 0)) game.bestByStage[s.id] = gained;
  storage.set(`guardianes-best-${diff.id}`, game.bestByStage);
}

// ---------- Cambios de estado ----------
function clearField() {
  enemies.length = 0;
  enemyShots.length = 0;
  spawnQueue.length = 0;
  fx.length = 0;
  timers.length = 0;
  lightnings.length = 0;
  items.length = 0;
  playerShots.length = 0;
  boss = null;
  decals.length = 0;
  clearHazards();
  resetTube();
  game.hitStopT = 0;
  game.slowmo = 0;
  game.whiteout = 0;
  game.deathTimer = 0;
  game.bossWarning = 0;
}

// Elige una pantalla en el título y muestra su lugar atrás.
function selectStage(index) {
  game.selected = clamp(index, 0, STAGES.length - 1);
  setupWorld(STAGES[game.selected]);
  world.scroll = world.travel * 0.35;
}

function goTitle() {
  saveRecords();
  clearField();
  game.state = "title";
  game.paused = false;
  selectStage(game.selected);
  resetPlayer(true);
  player.x = W / 2;
  player.y = 480;
  player.invulnerable = 0;
  setMusic(STAGES[0].music, 0.18);
}

function startRun(index) {
  game.score = 0;
  game.displayScore = 0;
  game.newRecord = false;
  game.startIndex = index;
  resetPlayer(true);
  startStage(index, true);
}

function startStage(index, fullHealth) {
  game.stageIndex = index;
  const s = STAGES[index];
  clearField();
  setupWorld(s);
  game.state = "intro";
  game.paused = false;
  game.introT = 0;
  game.stageTime = 0;
  game.progress = 0;
  game.waveIndex = 0;
  game.fillerT = 3;
  game.bossStarted = false;
  game.stats = newStats();
  game.chain = 0;
  game.chainTimer = 0;
  game.stageStartScore = game.score;
  // Las vidas pasan de una pantalla a la otra y en cada región nueva se recupera
  // una; al reintentar se recuperan todas.
  if (fullHealth) game.lives = diff.lives;
  else if (s.screen === 1) game.lives = Math.min(diff.lives, game.lives + 1);
  resetPlayer(fullHealth);
  if (!fullHealth) {
    player.health = Math.min(player.maxHealth, player.health + player.maxHealth * diff.stageHeal);
    player.bombs = Math.max(diff.bombs, player.bombs);
  }
  player.autopilot = { x: W / 2, y: H - 140, speed: 260 };
  setMusic(s.music, 0.26);
  prewarmSprites([...s.prewarm, "player"]);
  if (STAGES[index + 1]) loadBackground(STAGES[index + 1].background);
  sfx("select");
}

function stageCleared() {
  game.state = "outro";
  game.outroT = 0;
  // Si la nave cayó justo cuando murió el jefe, la pantalla igual cuenta como superada.
  game.deathTimer = 0;
  player.respawning = false;
  player.controllable = false;
  player.autopilot = { x: player.x, y: player.y, speed: 0 };
  player.invulnerable = 99;
  saveRecords();
}

function toGameOver() {
  game.state = "gameover";
  game.overT = 0;
  stopMusic();
  saveRecords();
}

// ---------- Actualización ----------
function update(dt) {
  game.time += dt;
  updateCamera(dt);
  if (game.hitStopT > 0) {
    game.hitStopT -= dt;
    return;
  }
  let gdt = dt;
  if (game.slowmo > 0) {
    game.slowmo -= dt;
    gdt *= 0.35;
  }
  game.whiteout = Math.max(0, game.whiteout - dt * 0.8);
  game.displayScore = approach(game.displayScore, game.score, 9, dt);
  if (Math.abs(game.displayScore - game.score) < 1) game.displayScore = game.score;

  switch (game.state) {
    case "title":
      updateTitle(gdt);
      break;
    case "intro":
    case "play":
    case "outro":
      updatePlaying(gdt);
      break;
    case "clear":
      game.clearT += dt;
      updateWorld(gdt);
      updateFx(gdt);
      break;
    case "gameover":
      game.overT += dt;
      runTimers(gdt);
      if (T3.on) {
        updateTube(gdt * 0.3);
        updateFx(gdt);
        break;
      }
      updateWorld(gdt * 0.3);
      updateEnemies(gdt * 0.3);
      updateEnemyShots(gdt * 0.3);
      updateBoss(gdt * 0.3);
      updateFx(gdt);
      break;
    case "victory":
      updateWorld(gdt);
      updateFx(gdt);
      if (chance(0.08)) burst(rand(40, W - 40), rand(80, 500), 10, pick(["cyan", "gold", "green"]), [40, 160], [0.4, 0.9]);
      break;
    default:
      break;
  }
}

function updateTitle(dt) {
  world.scroll = Math.min(world.travel, world.scroll + 12 * dt);
  updateWorld(dt);
  const tx = W / 2 + Math.sin(game.time * 0.7) * 50;
  const ty = 484 + Math.sin(game.time * 1.4) * 5;
  const prevX = player.x;
  player.x = tx;
  player.y = ty;
  player.autopilot = null;
  player.controllable = false;
  updatePlayer(dt);
  player.bank = approach(player.bank, clamp((tx - prevX) / Math.max(dt, 1e-3) / 60, -1, 1), 6, dt);
  updateFx(dt);
}

// Al perder la nave: otra vida o fin de la partida.
function updateDeath(dt) {
  if (game.deathTimer <= 0) return;
  game.deathTimer -= dt;
  if (game.deathTimer > 0) return;
  if (game.lives > 1) {
    game.lives--;
    respawnPlayer();
    if (T3.on) tubeRespawn();
  } else {
    game.lives = 0;
    toGameOver();
  }
}

function updatePlaying(dt) {
  const s = STAGES[game.stageIndex];
  runTimers(dt);
  // Mientras el mundo está enrollado manda cilindro.js.
  if (T3.on) {
    game.chainTimer -= dt;
    if (game.chainTimer <= 0) game.chain = 0;
    updateTube(dt);
    updateFx(dt);
    updateDeath(dt);
    return;
  }
  if (game.state === "intro") {
    game.introT += dt;
    // Si el fondo todavía no llegó (internet lenta), la presentación lo espera.
    if (!backgroundSettled(s.background)) game.introT = Math.min(game.introT, 1.5);
    if (player.autopilot && dist(player.x, player.y, player.autopilot.x, player.autopilot.y) < 3) {
      player.autopilot = null;
      player.controllable = true;
    }
    if (game.introT >= 2.6) {
      game.state = "play";
      player.autopilot = null;
      player.controllable = true;
    }
  }
  if (player.respawning && player.autopilot && dist(player.x, player.y, player.autopilot.x, player.autopilot.y) < 3) {
    player.respawning = false;
    player.autopilot = null;
    player.controllable = true;
  }
  if (game.state === "play") {
    game.stageTime += dt;
    game.progress = clamp(game.stageTime / s.bossTime, 0, 1);
    while (game.waveIndex < s.waves.length && game.stageTime >= s.waves[game.waveIndex][0]) {
      const [, name, opts] = s.waves[game.waveIndex];
      startWave(name, opts);
      game.waveIndex++;
    }
    // Relleno entre oleadas (no durante el jefe ni si ya hay muchos enemigos).
    if (s.filler && game.stageTime < s.bossTime - 2) {
      game.fillerT -= dt;
      if (game.fillerT <= 0) {
        game.fillerT = diff.fillerEvery * rand(0.8, 1.2);
        if (enemies.length < 24) {
          const [name, opts] = pick(s.filler);
          startWave(name, opts);
        }
      }
    }
    if (!game.bossStarted && !boss && game.stageTime >= s.bossTime && (enemies.length === 0 || game.stageTime >= s.bossTime + 5)) {
      game.bossStarted = true;
      game.bossWarning = 3;
      sfx("warning", 1);
      duckMusic(0.1, 2800);
    }
    if (game.bossWarning > 0) {
      game.bossWarning -= dt;
      if (game.bossWarning <= 0) startBoss(s.boss);
    }
    game.chainTimer -= dt;
    if (game.chainTimer <= 0) game.chain = 0;
  }
  updateWorld(dt);
  updatePlayer(dt);
  updateDecals(dt);
  updateEnemies(dt);
  updateHazards(dt);
  updateBoss(dt);
  updateEnemyShots(dt);
  handleCollisions();
  updateFx(dt);
  if (game.state === "play") updateSeals(s);
  updateDeath(dt);
  if (game.state === "outro") {
    game.outroT += dt;
    if (game.outroT > 1.0) {
      player.autopilot.y = -200;
      player.autopilot.speed = Math.min(900, player.autopilot.speed + 900 * dt);
    }
    if (game.outroT > 1.0 && player.y < -120) {
      game.state = "clear";
      game.clearT = 0;
      player.visible = false;
      fadeEngine();
    }
  }
}

function startWave(name, opts) {
  const o = { ...opts };
  if (o.n) o.n = scaled(o.n, diff.enemyCount);
  WAVES[name](o);
}

// ---------- Colisiones ----------
function handleCollisions() {
  for (const s of playerShots) {
    if (s.dead) continue;
    for (const es of enemyShots) {
      if (es.dead || !es.destructible) continue;
      if (Math.abs(s.x - es.x) < 6 + es.r && Math.abs(s.y - es.y) < 18 + es.r) {
        shotImpact(s, "red");
        game.stats.hits++;
        es.hp--;
        if (es.hp <= 0) {
          es.dead = true;
          addCharge(1);
          addScore(5);
          burst(es.x, es.y, 8, "red", [40, 160]);
          sfx("projectileBreak", 0.035);
        }
        break;
      }
    }
    if (s.dead) continue;
    for (const e of enemies) {
      if (e.dead || !e.onScreen || e.untargetable) continue;
      if (enemyHitTest(e, s.x, s.y - 8, 4)) {
        game.stats.hits++;
        shotImpact(s);
        damageEnemy(e, s.dmg, s.x, s.y - 8);
        break;
      }
    }
    if (s.dead) continue;
    if (boss && boss.hittable && bossHitTest(s.x, s.y - 8, 4)) {
      game.stats.hits++;
      shotImpact(s);
      damageBoss(s.dmg, s.x, s.y - 8);
    }
  }

  if (!player.alive || game.state !== "play") return;
  const core = shipPoint("core");
  for (const es of enemyShots) {
    if (es.dead) continue;
    const d = dist(es.x, es.y, core.x, core.y);
    if (d < 80) player.dangerNear = 1;
    if (d < PLAYER_CORE + es.r * 0.85) {
      es.dead = true;
      burst(es.x, es.y, 6, es.glow, [40, 140]);
      damagePlayer(es.dmg, es.x, es.y);
      continue;
    }
    // Roce: pasar muy cerca de una bala sin que te toque da puntos y carga.
    if (!es.grazed && player.invulnerable <= 0 && d < PLAYER_CORE + es.r + 16) {
      es.grazed = true;
      game.stats.grazes++;
      addScore(10);
      addCharge(0.6);
      sparkBurst(core.x, core.y, 3, "#fff3c4", Math.atan2(core.y - es.y, core.x - es.x), 1.2, [80, 200], 1.2);
      sfx("graze", 0.05);
    }
  }
  if (player.invulnerable > 0) return;
  for (const e of enemies) {
    if (e.dead || !e.onScreen || e.def.noContact || e.untargetable) continue;
    if (enemyHitTest(e, player.x, player.y, PLAYER_BODY)) {
      sfx("crash", 0.08);
      damagePlayer(e.def.contact, e.x, e.y);
      damageEnemy(e, e.def.heavy ? 3 : 99, e.x, e.y, true);
      break;
    }
  }
  if (boss && boss.visible && (boss.state === "fight" || boss.state === "phase") && bossHitTest(player.x, player.y, PLAYER_BODY - 4)) {
    damagePlayer(20, boss.x, boss.y);
  }
}

// ---------- Teclas globales ----------
function handleGlobalKeys() {
  if (hit("mute")) toggleMute();
  if (hit("fullscreen")) {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  }
  if (hit("debug")) debugState.hitboxes = !debugState.hitboxes;
  if (!loading.ready) return;

  const playing = game.state === "intro" || game.state === "play" || game.state === "outro";
  if (playing && hit("pause")) {
    setPaused(!game.paused);
    return;
  }
  if (game.paused) {
    if (hit("restart")) {
      game.score = game.stageStartScore;
      startStage(game.stageIndex, true);
    } else if (hit("title")) {
      goTitle();
    }
    return;
  }
  if (game.state === "title") {
    if (hit("left") || hit("right")) {
      const i = DIFFICULTY_ORDER.indexOf(diff.id);
      const next = clamp(i + (hit("left") ? -1 : 1), 0, DIFFICULTY_ORDER.length - 1);
      if (next !== i) {
        setDifficulty(DIFFICULTY_ORDER[next]);
        loadRecords();
        sfx("menu");
      }
    }
    // Arriba y abajo recorren las nueve pantallas.
    const step = (hit("down") ? 1 : 0) - (hit("up") ? 1 : 0);
    if (step) {
      selectStage((game.selected + step + STAGES.length) % STAGES.length);
      sfx("menu");
    }
    if (hit("confirm")) startRun(game.selected);
  } else if (game.state === "clear" && game.clearT > 0.8) {
    if (hit("confirm")) {
      const last = game.stageIndex >= STAGES.length - 1;
      if (last) {
        game.state = "victory";
        game.time = 0;
        sfx("victory");
        saveRecords();
      } else {
        startStage(game.stageIndex + 1, false);
      }
    }
  } else if (game.state === "gameover" && game.overT > 1) {
    if (hit("confirm") || hit("restart")) {
      game.score = game.stageStartScore;
      startStage(game.stageIndex, true);
    } else if (hit("title") || hit("back")) {
      goTitle();
    }
  } else if (game.state === "victory" && game.time > 1) {
    if (hit("confirm")) goTitle();
  }
}

function setPaused(value) {
  if (game.paused === value) return;
  game.paused = value;
  sfx("pause");
  if (value) {
    if (audio.music) audio.music.pause();
    fadeEngine();
  } else {
    playMusic();
  }
}

input.onAny = () => unlockAudio();
input.onBlur = () => {
  const playing = game.state === "intro" || game.state === "play" || game.state === "outro";
  if (playing) setPaused(true);
};

// ---------- Dibujo ----------
function render() {
  beginScreen();
  if (!loading.ready) {
    drawLoadingScreen();
    return;
  }
  if (T3.on) drawTube();
  else drawFlatWorld();

  beginScreen();
  drawVignette(0.9);
  if (game.whiteout > 0) {
    ctx.fillStyle = `rgba(235, 252, 255, ${Math.min(0.9, game.whiteout)})`;
    ctx.fillRect(0, 0, W, H);
  }
  switch (game.state) {
    case "title":
      drawTitleScreen();
      break;
    case "intro":
      drawHUD();
      drawStageIntro();
      break;
    case "play":
    case "outro":
      drawHUD();
      if (T3.on) drawTubeHUD();
      break;
    case "clear":
      drawHUD();
      drawClearScreen();
      break;
    case "gameover":
      drawGameOverScreen();
      break;
    case "victory":
      drawVictoryScreen();
      break;
    default:
      break;
  }
  if (game.paused) drawPauseScreen();
  if (debugState.god) drawText("MODO DIOS", W - 10, H - 56, 10, "#ffcf7a", "right");
}

// El nivel de siempre, visto desde arriba.
function drawFlatWorld() {
  beginWorld();
  drawWorld();
  drawMistLayer(false);
  drawAmbient();
  drawGroundEnemies();
  drawEnemyShadows();
  drawBossShadow();
  if (player.visible) {
    drawSpr(sprites.player, player.x + 16, player.y + 30, PLAYER_SIZE * 0.88, player.bank * 0.16, 1 - Math.abs(player.bank) * 0.13, 1, 0.3, "shadow");
  }
  drawFx("under");
  drawHazards();
  drawItems();
  drawLightningWarnings();
  drawBoss();
  drawEnemies();
  drawFx("mid");
  drawPlayerShots();
  drawSuperRay();
  drawPlayer();
  drawEnemyShots();
  drawFx("over");
  drawLightningStrikes();
  drawMistLayer(true);
  drawAsh();
  drawBombFx();
  drawFx("text");
  if (debugState.hitboxes) drawDebugHitboxes();
}

function drawDebugHitboxes() {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255, 255, 0, 0.9)";
  for (const e of enemies) {
    if (e.snake) {
      for (const c of e.snake.circles) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, TAU);
        ctx.stroke();
      }
      continue;
    }
    ctx.save();
    ctx.translate(e.x, e.y + e.ky - e.bobY);
    ctx.rotate(e.rot);
    const hs = 1 + (e.height || 0) * 0.22;
    ctx.beginPath();
    if (e.rolling) ctx.arc(0, 0, BALL_R, 0, TAU);
    else ctx.ellipse(0, 0, e.rx * hs * e.sx, e.ry * hs * e.sy, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  if (boss && boss.visible) {
    ctx.strokeStyle = "rgba(255, 120, 0, 0.9)";
    for (const c of bossCircles()) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(0, 255, 120, 0.9)";
  const core = shipPoint("core");
  ctx.beginPath();
  ctx.arc(core.x, core.y, PLAYER_CORE, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_BODY, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 60, 60, 0.9)";
  for (const s of enemyShots) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.85, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Bucle principal ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  fitCanvas();
  pollGamepad();
  handleGlobalKeys();
  if (loading.ready && !game.paused) {
    // Pasos chicos para que nada atraviese a nada aunque el monitor vaya lento.
    const steps = Math.max(1, Math.ceil(dt / (1 / 60) - 0.01));
    const h = (dt * debugState.speed) / steps;
    for (let i = 0; i < steps; i++) update(h);
  }
  render();
  endInputFrame();
  requestAnimationFrame(frame);
}

function boot() {
  initGlows();
  loadAssets(() => {
    initPunaSprites();
    initTube();
    const params = new URLSearchParams(location.search);
    // ?episodio=2&pantalla=3 empieza directo en esa pantalla (episodio = región).
    const region = parseInt(params.get("episodio"), 10);
    const screen = clamp(parseInt(params.get("pantalla"), 10) || 1, 1, SCREENS);
    const chosen = region >= 1 && region <= REGIONS.length ? stageAt(region - 1, screen - 1) : -1;
    if (params.has("dios")) debugState.god = true;
    const d = (params.get("dificultad") || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (DIFFICULTIES[d]) setDifficulty(d);
    loadRecords();
    if (chosen >= 0) game.selected = chosen;
    goTitle();
    setTimeout(() => prefetchBackgrounds(STAGES.map((s) => s.background)), 1500);
    // ?cilindro salta al momento en que se rompe el suelo (con &episodio y &pantalla, el de
    // esa pantalla) y ?cilindro=tunel, crecida, planeta, caldera... va directo a ese tramo.
    const tube = params.has("cilindro") && G3.ok; // sin WebGL2 el atajo empieza la pantalla común
    if (tube) {
      const wait = setInterval(() => {
        const name = params.get("cilindro");
        const st = chosen >= 0 && STAGES[chosen].tube ? chosen : tubeStageFor(name);
        const s = STAGES[st];
        loadBackground(s.background);
        if (!T3.ready || !sprites[s.background] || !worldReady(worldOf(s), s)) return;
        clearInterval(wait);
        startRun(st);
        game.state = "play";
        game.stageTime = 12;
        player.x = W / 2;
        player.y = H - 140;
        jumpTube(name);
      }, 50);
    }
    if (chosen >= 0 && !tube) {
      startRun(chosen);
      if (params.has("jefe")) {
        game.state = "play";
        game.introT = 3;
        game.stageTime = STAGES[chosen].bossTime;
        game.waveIndex = STAGES[chosen].waves.length;
        world.scroll = world.travel;
        player.autopilot = null;
        player.controllable = true;
        player.x = W / 2;
        player.y = H - 140;
      }
    }
  });
  requestAnimationFrame(frame);
}

boot();
