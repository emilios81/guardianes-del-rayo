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

// ── El dedo ──
const esBoton = (t) => t && t.closest && t.closest("button, #girar");

addEventListener("pointerdown", (e) => {
  if (tactil.dedo || esBoton(e.target) || (e.pointerType === "mouse" && e.button !== 0)) return;
  e.preventDefault();
  // t0: la hora del evento, no la de ahora (si un cuadro se demora, el toque no se alarga)
  tactil.dedo = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, lejos: 0, dispara: jugando() };
  // arranca de donde iba la nave (o de donde está)
  if (jugando()) tactil.objetivo = tactil.objetivo ? { ...tactil.objetivo } : { x: player.x, y: player.y };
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
