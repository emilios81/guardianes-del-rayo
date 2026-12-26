"use strict";
// Control con el dedo para el celular y la tablet (también anda con el mouse,
// arrastrando). El dedo se apoya en cualquier parte, no sobre la nave, que
// quedaría tapada: al deslizarlo la nave se corre lo mismo que el dedo (un poco
// más rápido que con el teclado, para que lo siga) y mientras está apoyado
// dispara. Súper, Tormenta, Precisión, pausa y sonido son botones de la zona
// de abajo. En los menús, un toque corto elige (ver pantallas.js). El teclado
// y el joystick siguen andando como en la compu.

const TACTIL = {
  GANANCIA: 1.25,   // la nave se corre esto por cada píxel que se corre el dedo
  VELOCIDAD: 1.4,   // con el dedo la nave va hasta esto más rápido que con el teclado
  // En los mundos 2.5D, hacia los costados el dedo es una palanca (px de pantalla):
  QUIETO: 16,       // hasta acá la nave acompaña al dedo, para esquivar fino
  PLENO: 54,        // de ahí en más sigue girando sola; acá ya va a toda velocidad
  GIRO: 1.15,       // esa velocidad, comparada con la del teclado
  TOQUE_MOV: 12,    // un toque se mueve menos que esto (px de pantalla)...
  TOQUE_MS: 350,    // ...y dura menos que esto
};
const VELOCIDAD_NAVE = player.speed;
const enPartida = () => game.state === "intro" || game.state === "play" || game.state === "outro";
const jugando = () => enPartida() && !game.paused;

// ── Tamaño del juego: como fitCanvas (render.js), pero dejando abajo
// PAD_MIN px para la zona del pulgar. En el celular parado ya sobra lugar;
// en la tablet el juego ocuparía toda la altura y los botones le taparían
// las barras de energía y del súper.
const PAD_MIN = 110;
const ajustarJuego = fitCanvas;
removeEventListener("resize", ajustarJuego);
fitCanvas = function () {
  const vw = window.innerWidth || 720;
  const vh = window.innerHeight || 1080;
  const key = `${vw}x${vh}@${window.devicePixelRatio || 1}`;
  if (key === lastFit) return;
  lastFit = key;
  const cssH = Math.max(240, Math.min(vh - PAD_MIN, vw * (H / W)));
  const cssW = cssH * (W / H);
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const backH = Math.min(2160, Math.round(cssH * dpr));
  const backW = Math.round(backH * (W / H));
  if (canvas.width !== backW || canvas.height !== backH) {
    canvas.width = backW;
    canvas.height = backH;
  }
  viewScale = backH / H;
};
addEventListener("resize", fitCanvas);
lastFit = "";
fitCanvas();

// ── Lo que el juego pregunta a los controles ──
const hitTeclado = hit;
hit = function (accion) {
  return tactil.pulsado.has(accion) || hitTeclado(accion);
};

const heldTeclado = held;
held = function (accion) {
  if (accion === "fire" && tactil.dedo && tactil.dedo.dispara && jugando()) return true;
  if (accion === "focus" && tactil.precision) return true;
  return heldTeclado(accion);
};

const finCuadroTeclado = endInputFrame;
endInputFrame = function () {
  tactil.pulsado.clear();
  finCuadroTeclado();
};

// La nave va hacia el punto al que la lleva el dedo, sin pasarse
const moverTeclado = moveAxes;
moveAxes = function () {
  const m = moverTeclado();
  if (T3.on) return mover3D(m);
  const o = tactil.objetivo;
  if (!o || m.x || m.y) {
    player.speed = VELOCIDAD_NAVE;
    return m;
  }
  player.speed = VELOCIDAD_NAVE * TACTIL.VELOCIDAD;
  const dx = o.x - player.x, dy = o.y - player.y, d = Math.hypot(dx, dy);
  if (d < 0.5) {
    if (!tactil.dedo) tactil.objetivo = null;   // llegó y ya no hay dedo
    return { x: 0, y: 0 };
  }
  const paso = (player.focus ? player.focusSpeed : player.speed) / 60;   // lo que avanza en un paso del juego
  const k = Math.min(1, d / paso) / d;
  return { x: dx * k, y: dy * k };
};

// ── En los mundos 2.5D la cámara sigue a la nave: un punto fijo de la pantalla
// no se alcanza nunca. Ahí el dedo corre un punto del mundo (el ángulo alrededor
// de la forma y cuánto se adelanta la nave), y la nave va hacia ese punto.
// Hacia los costados además funciona como palanca: con el dedo corrido más de
// QUIETO, el punto sigue girando hasta que el dedo vuelve o se levanta. Dar la
// vuelta entera no necesita levantar el dedo.

// Cuánto se corre la nave en la pantalla por cada radián y por cada unidad
// hacia adelante. Sale de la cámara de ese momento, así vale para todas las
// formas (y con la cámara mirando para atrás).
function escala3D() {
  const s = T3.ship, d = relD(s.a);
  const p = g3Project(g3Warp(d, s.h, s.z));
  const a = g3Project(g3Warp(d + 0.02, s.h, s.z));
  const z = g3Project(g3Warp(d, s.h, s.z + 4));
  const porUnidad = Math.max(p.s, 0.2);
  // con la cámara muy acostada, adelante y atrás casi no se ven: ese lado no
  // se vuelve más de dos veces más sensible que el otro
  const sa = (a.x - p.x) / 0.02, sz = (z.y - p.y) / 4;
  const minA = porUnidad * flyR() * 0.5, minZ = porUnidad * 0.5;
  return {
    a: (sa < 0 ? -1 : 1) * Math.max(Math.abs(sa), minA),
    z: (sz > 0 ? 1 : -1) * Math.max(Math.abs(sz), minZ),
  };
}

function correr3D(dx, dy) {
  const s = T3.ship, k = escala3D();
  const o = tactil.objetivo3 || (tactil.objetivo3 = { a: s.a, z: s.z });
  o.a += dx / k.a;
  o.z = clamp(o.z + dy / k.z, SHIP_ZMIN, SHIP_ZMAX);
  // el punto no se escapa más de media pantalla de la nave: al soltar, frena ahí
  const lejos = 300 / flyR();
  o.a = clamp(o.a, s.a - lejos, s.a + lejos);
  if (T3.limA) o.a = clamp(o.a, -T3.limA, T3.limA);
}

// Cuánto empuja la palanca, de -1 a 1. "cx" es el centro: donde se apoyó el dedo.
function palanca(d) {
  const lejos = d.x - d.cx;
  const u = (Math.abs(lejos) - TACTIL.QUIETO) / (TACTIL.PLENO - TACTIL.QUIETO);
  return u <= 0 ? 0 : (lejos < 0 ? -1 : 1) * Math.min(1, 0.3 + 0.7 * u);
}

// El dedo se corrió (dx, dy) en la pantalla, en un tramo 2.5D.
function deslizar3D(d, dx, dy, k) {
  const antes = d.x - dx - d.cx;
  const empujaba = Math.abs(antes) > TACTIL.QUIETO;
  const ahora = d.x - d.cx;
  if (empujaba && dx * antes < 0) {
    // Vuelve: afloja. Al dejar de empujar la nave frena en el lugar, y desde
    // ahí el dedo empieza de nuevo; no hace falta buscar el punto de partida.
    if (Math.abs(ahora) <= TACTIL.QUIETO || ahora * antes < 0) {
      if (tactil.objetivo3) tactil.objetivo3.a = T3.ship.a;
      if (Math.abs(ahora) <= TACTIL.QUIETO) d.cx = d.x;
    }
    dx = 0;
  }
  acompanar(d);
  correr3D(dx * k, dy * k);
}

// El centro sigue al dedo si se va más lejos: para el otro lado siempre queda cerca.
function acompanar(d) {
  if (Math.abs(d.x - d.cx) > TACTIL.PLENO) d.cx = d.x - Math.sign(d.x - d.cx) * TACTIL.PLENO;
}

// Hacia qué lado gira la derecha de la pantalla: con la cámara mirando para atrás es
// al revés. Cuando la cámara pasa de costado se queda con el lado que traía.
function ladoPantalla() {
  const s = T3.ship, d = relD(s.a);
  const p = g3Project(g3Warp(d, s.h, s.z)), q = g3Project(g3Warp(d + 0.02, s.h, s.z));
  const sa = (q.x - p.x) / 0.02;
  if (Math.abs(sa) > Math.max(p.s, 0.2) * flyR() * 0.3) tactil.lado = sa < 0 ? -1 : 1;
  return tactil.lado || 1;
}

function mover3D(m) {
  tactil.objetivo = null;
  const s = T3.ship, d = tactil.dedo;
  const empuje = d && !m.x && !m.y ? palanca(d) : 0;
  if (empuje) {
    const o = tactil.objetivo3 || (tactil.objetivo3 = { a: s.a, z: s.z });
    const paso = ((player.focus ? 240 : 480) / flyR()) * TACTIL.GIRO * tactil.dt;
    const cerca = 45 / flyR();   // lo que ya venía corrido no se junta: al frenar no patina
    o.a = clamp(o.a + ladoPantalla() * empuje * paso, s.a - cerca, s.a + cerca);
    if (T3.limA) o.a = clamp(o.a, -T3.limA, T3.limA);
  }
  const o = tactil.objetivo3;
  if (!o || m.x || m.y) {
    if (m.x || m.y) tactil.objetivo3 = null;
    return m;
  }
  // los mismos topes de velocidad que updateTubeShip (cilindro.js), un poco más con el dedo
  const giro = (player.focus ? 240 : 480) / flyR(), avance = player.focus ? 150 : 300;
  const tope = TACTIL.VELOCIDAD;
  const x = clamp(((o.a - s.a) * 60) / giro, -tope, tope);
  const y = s.auto ? 0 : clamp((-(o.z - s.z) * 60) / avance, -tope, tope);
  s.va = x * giro;          // sin la inercia del teclado: la nave va pegada al dedo
  s.vz = -y * avance;
  if (!tactil.dedo && Math.abs(o.a - s.a) * flyR() < 0.5 && Math.abs(o.z - s.z) < 0.5) tactil.objetivo3 = null;
  return { x, y };
}

// Durante las cinemáticas (y al perder una vida) la nave se mueve sola: el
// dedo vuelve a contar desde donde quede. Si seguía corrido a un costado, al
// terminar la nave sigue girando sin tener que deslizar de nuevo.
const naveTubo = updateTubeShip;
updateTubeShip = function (dt) {
  tactil.dt = dt;
  if (!player.controllable || !player.alive || PHASES[T3.phase].locked) tactil.objetivo3 = null;
  naveTubo(dt);
};

// ── Calidad del 3D: arranca en unos 900 puntos de alto, que en una pantalla de
// celular se ve igual que más, y baja sola si el teléfono no llega.
G3.scale = 0.7;
G3.steps = [0.52, 0.38];

// ── El dedo ──
const esBoton = (t) => t && t.closest && t.closest("button, #girar");

addEventListener("pointerdown", (e) => {
  if (tactil.dedo || esBoton(e.target) || (e.pointerType === "mouse" && e.button !== 0)) return;
  e.preventDefault();
  // t0: la hora del evento, no la de ahora (si un cuadro se demora, el toque no se alarga)
  tactil.dedo = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, cx: e.clientX, t0: e.timeStamp, lejos: 0, dispara: jugando() };
  // arranca de donde iba la nave (o de donde está)
  if (jugando() && !T3.on) tactil.objetivo = tactil.objetivo ? { ...tactil.objetivo } : { x: player.x, y: player.y };
}, { passive: false });

addEventListener("pointermove", (e) => {
  const d = tactil.dedo;
  if (!d || e.pointerId !== d.id) return;
  e.preventDefault();
  const k = (W / canvas.getBoundingClientRect().width) * TACTIL.GANANCIA;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.x = e.clientX;
  d.y = e.clientY;
  d.lejos = Math.max(d.lejos, Math.hypot(e.clientX - d.x0, e.clientY - d.y0));
  if (!jugando()) return;
  d.dispara = true;
  if (T3.on) {
    if (player.controllable && !PHASES[T3.phase].locked) deslizar3D(d, dx, dy, k);
    else acompanar(d);
    return;
  }
  d.cx = d.x;
  const o = tactil.objetivo || (tactil.objetivo = { x: player.x, y: player.y });
  o.x = clamp(o.x + dx * k, 26, W - 26);   // los mismos límites que la nave (player.js)
  o.y = clamp(o.y + dy * k, 70, H - 66);
}, { passive: false });

function soltarDedo(e) {
  const d = tactil.dedo;
  if (!d || e.pointerId !== d.id) return;
  tactil.dedo = null;
  activarSonido();
  const toque = e.type === "pointerup" && d.lejos < TACTIL.TOQUE_MOV && e.timeStamp - d.t0 < TACTIL.TOQUE_MS;
  if (!toque) return;
  const r = canvas.getBoundingClientRect();
  tocar((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
}
addEventListener("pointerup", soltarDedo);
addEventListener("pointercancel", soltarDedo);
addEventListener("contextmenu", (e) => e.preventDefault());

// En el iPhone la música solo arranca si se pide dentro de un toque: la
// primera vez que se suelta el dedo se vuelve a pedir
let sonidoListo = false;
function activarSonido() {
  if (sonidoListo) return;
  sonidoListo = true;
  audio.unlocked = false;
  unlockAudio();
  if (audio.ctx && audio.ctx.state === "suspended") audio.ctx.resume();
}

// ── Botones de la zona del pulgar ──
const $ = (id) => document.getElementById(id);
const pad = $("pad");

function boton(id, accion) {
  const b = $(id);
  // al apoyar el dedo, no al soltarlo: en pleno combate cada centésima cuenta
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    activarSonido();
    accion();
  });
  b.addEventListener("click", (e) => e.preventDefault());
}
boton("t-pausa", () => tactil.pulsado.add("pause"));
boton("t-sonido", () => tactil.pulsado.add("mute"));
boton("t-super", () => tactil.pulsado.add("super"));
boton("t-tormenta", () => tactil.pulsado.add("bomb"));
boton("t-precision", () => { tactil.precision = !tactil.precision; });

// Cada tanto: dónde va la zona del pulgar y cómo se ven los botones
let visto = "";
function actualizarControles() {
  const r = canvas.getBoundingClientRect();
  const libre = Math.floor(innerHeight - r.bottom), encima = libre < 96;
  const enJuego = enPartida();
  const carga = player.superActive > 0 ? player.superActive / 3.6 : player.charge / player.maxCharge;
  const estado = [libre, enJuego, game.paused, player.superReady, Math.round(carga * 20), player.bombs, tactil.precision, audio.muted].join();
  if (!enJuego || game.paused) tactil.objetivo = tactil.dedo ? tactil.objetivo : null;
  if (!T3.on) tactil.objetivo3 = null;
  mantenerPantalla(jugando());
  if (estado === visto) return;
  visto = estado;
  pad.classList.toggle("encima", encima);
  pad.classList.toggle("oculto", !enJuego);
  document.documentElement.style.setProperty("--alto-pad", (encima ? 110 : libre) + "px");
  $("t-pausa").textContent = game.paused ? "▶" : "II";
  $("t-sonido").textContent = audio.muted ? "🔇" : "🔊";
  $("t-carga").style.height = Math.round(Math.min(1, carga) * 100) + "%";
  $("t-super").classList.toggle("listo", player.superReady);
  $("t-tormentas").textContent = "×" + player.bombs;
  $("t-tormenta").classList.toggle("vacio", player.bombs <= 0);
  $("t-precision").setAttribute("aria-pressed", tactil.precision ? "true" : "false");
}
setInterval(actualizarControles, 120);
addEventListener("resize", () => setTimeout(actualizarControles, 50));

// ── Vibración: al recibir un golpe y al soltar la Tormenta ──
function vibrar(patron) {
  try { if (navigator.vibrate) navigator.vibrate(patron); } catch (e) { /* sin vibración */ }
}
const golpeJuego = damagePlayer;
damagePlayer = function (...args) {
  const antes = player.health;
  golpeJuego(...args);
  if (player.health < antes) vibrar(35);
};
const tormentaJuego = useBomb;
useBomb = function (...args) {
  const antes = player.bombs;
  tormentaJuego(...args);
  if (player.bombs < antes) vibrar([20, 30, 50]);
};

const tormentaTubo = tubeBomb;
tubeBomb = function (...args) {
  const antes = player.bombs;
  tormentaTubo(...args);
  if (player.bombs < antes) vibrar([20, 30, 50]);
};
// el mapa que se rompe se siente en la mano
const romperMapa = startTube;
startTube = function (...args) {
  romperMapa(...args);
  vibrar([40, 60, 40, 60, 120]);
};

// ── Que la pantalla no se apague mientras se juega ──
let bloqueo = null, pidiendo = false;
async function mantenerPantalla(si) {
  if (pidiendo || document.hidden) return;
  try {
    if (si && !bloqueo && navigator.wakeLock) {
      pidiendo = true;
      bloqueo = await navigator.wakeLock.request("screen");
      bloqueo.addEventListener("release", () => { bloqueo = null; });
    } else if (!si && bloqueo) {
      pidiendo = true;
      await bloqueo.release();
      bloqueo = null;
    }
  } catch (e) { /* sin permiso: la pantalla se apaga como siempre */ }
  pidiendo = false;
}

// ── Pantalla completa al despegar, en celulares y tablets (si el navegador
// deja; instalada como app ya lo está) y, en el celular, siempre parado ──
function pantallaCompleta() {
  const instalada = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
  if (instalada || !matchMedia("(pointer: coarse)").matches || document.fullscreenElement) return;
  const el = document.documentElement;
  if (!el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: "hide" }).then(() => {
    if (Math.min(screen.width, screen.height) < 600 && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("portrait").catch(() => {});
    }
  }).catch(() => {});
}

// Copia para jugar sin conexión (solo por HTTP/HTTPS)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
