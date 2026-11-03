"use strict";
// Controles: teclado y joystick (gamepad). Cada acción tiene varias teclas.

const KEYMAP = {
  left: ["arrowleft", "a"],
  right: ["arrowright", "d"],
  up: ["arrowup", "w"],
  down: ["arrowdown", "s"],
  fire: [" ", "z", "j"],
  super: ["x", "k"],
  bomb: ["b", "c", "l"],
  focus: ["shift"],
  pause: ["p", "escape"],
  confirm: ["enter", " "],
  back: ["escape", "backspace"],
  mute: ["m"],
  fullscreen: ["f"],
  restart: ["r"],
  title: ["t"],
  debug: ["f2"]
};

// Botones del joystick (distribución estándar tipo Xbox/PlayStation).
const PADMAP = {
  fire: [0, 7],
  bomb: [1],
  super: [2, 3],
  focus: [4, 5, 6],
  pause: [9],
  confirm: [0, 9],
  back: [1, 8],
  up: [12],
  down: [13],
  left: [14],
  right: [15]
};

const PREVENT_DEFAULT = new Set([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "f", "tab"]);

const input = {
  down: new Set(),
  pressed: new Set(),
  padNow: [],
  padPrev: [],
  padAxes: [0, 0],
  usingPad: false,
  onAny: null,
  onBlur: null
};

addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (!input.down.has(key)) input.pressed.add(key);
  input.down.add(key);
  input.usingPad = false;
  if (PREVENT_DEFAULT.has(key)) event.preventDefault();
  if (input.onAny) input.onAny();
});
addEventListener("keyup", (event) => {
  input.down.delete(event.key.toLowerCase());
});
addEventListener("pointerdown", () => {
  if (input.onAny) input.onAny();
});

// Si la ventana pierde el foco, se sueltan todas las teclas (evita la nave
// que sigue moviéndose sola) y el juego se pausa.
function releaseAll() {
  input.down.clear();
  if (input.onBlur) input.onBlur();
}
addEventListener("blur", releaseAll);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseAll();
});

function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let pad = null;
  for (const p of pads) {
    if (p && p.connected) {
      pad = p;
      break;
    }
  }
  input.padPrev = input.padNow;
  if (!pad) {
    input.padNow = [];
    input.padAxes = [0, 0];
    return;
  }
  input.padNow = pad.buttons.map((b) => b.pressed || b.value > 0.5);
  const dead = 0.22;
  const ax = Math.abs(pad.axes[0] || 0) > dead ? pad.axes[0] : 0;
  const ay = Math.abs(pad.axes[1] || 0) > dead ? pad.axes[1] : 0;
  input.padAxes = [ax, ay];
  if (input.padNow.some(Boolean) || ax || ay) {
    if (!input.usingPad && input.onAny) input.onAny();
    input.usingPad = true;
  }
}

function held(action) {
  const keys = KEYMAP[action];
  if (keys) for (const k of keys) if (input.down.has(k)) return true;
  const buttons = PADMAP[action];
  if (buttons) for (const b of buttons) if (input.padNow[b]) return true;
  return false;
}

function hit(action) {
  const keys = KEYMAP[action];
  if (keys) for (const k of keys) if (input.pressed.has(k)) return true;
  const buttons = PADMAP[action];
  if (buttons) for (const b of buttons) if (input.padNow[b] && !input.padPrev[b]) return true;
  return false;
}

// Dirección de movimiento (-1..1 en cada eje), combinando teclado y palanca.
function moveAxes() {
  let x = 0;
  let y = 0;
  if (held("left")) x -= 1;
  if (held("right")) x += 1;
  if (held("up")) y -= 1;
  if (held("down")) y += 1;
  x += input.padAxes[0];
  y += input.padAxes[1];
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

function endInputFrame() {
  input.pressed.clear();
}
