"use strict";
// Pantallas del celular. El juego de la compu dibuja indicaciones de teclado
// (ENTER, ESPACIO, X, flechas): acá se cambian por indicaciones para el dedo y
// los menús (título, pausa, derrota) ganan zonas para tocar. Todo se monta
// sobre las funciones del juego, sin cambiar sus archivos (los copia
// tools/sincronizar-movil.js tal cual están en la compu).

const tactil = {
  zonas: [],           // lo que se puede tocar en el lienzo en este cuadro: { x, y, w, h, accion }
  pulsado: new Set(),  // acciones tocadas: valen como una tecla apretada una vez (ver hit)
  dedo: null,          // el dedo que mueve la nave (ver tactil.js)
  objetivo: null,      // a dónde va la nave, en coordenadas del juego
  objetivo3: null,     // lo mismo en los mundos 2.5D: { a: ángulo, z: adelante/atrás }
  precision: false,    // el botón ◎ quedó prendido
};

// Con el "ahorro de datos" del teléfono prendido, cada fondo se baja recién
// cuando hace falta (si no, se van bajando todos y después se juega sin conexión)
if (navigator.connection && navigator.connection.saveData) prefetchBackgrounds = () => {};

// Lo tocable se vuelve a armar en cada cuadro, mientras se dibuja
const renderJuego = render;
render = function () {
  tactil.zonas = [];
  renderJuego();
};

function zona(x, y, w, h, accion) {
  tactil.zonas.push({ x, y, w, h, accion });
}

// Un toque corto en el lienzo (en coordenadas del juego). Las zonas dibujadas
// encima ganan; en las pantallas de "seguir" alcanza con tocar en cualquier parte.
function tocar(x, y) {
  for (let i = tactil.zonas.length - 1; i >= 0; i--) {
    const z = tactil.zonas[i];
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
      z.accion();
      return true;
    }
  }
  if (game.state === "clear" || game.state === "victory") {
    tactil.pulsado.add("confirm");
    return true;
  }
  return false;
}

// Botón dibujado en el lienzo, que además queda tocable
function botonLienzo(x, y, w, h, texto, accion, principal = false) {
  ctx.save();
  roundRectPath(x, y, w, h, 10);
  ctx.fillStyle = principal ? "rgba(125, 232, 255, 0.22)" : "rgba(4, 12, 12, 0.82)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = principal ? "rgba(125, 240, 255, 0.95)" : "rgba(255, 207, 122, 0.55)";
  ctx.stroke();
  ctx.restore();
  drawText(texto, x + w / 2, y + h / 2 + 6, 17, principal ? "#ffffff" : "#ffe2a8", "center");
  zona(x, y, w, h, accion);
}

// ── Textos del juego que hablan de teclas, para el dedo ──
const TEXTOS_TACTILES = {
  "ENTER o ESPACIO para despegar": "TOCÁ ACÁ PARA DESPEGAR",
  "Botón A para despegar": "TOCÁ ACÁ PARA DESPEGAR",
  "↑ ↓ pantalla   ·   ← → dificultad": "tocá una pantalla y una dificultad",
  "WASD / flechas": "deslizá el dedo en cualquier parte",
  "Espacio (mantener)": "con el dedo apoyado",
  "Shift (más lento, muestra el núcleo)": "botón ◎ (más lento, ves el núcleo)",
  "X  ·  Tormenta: B": "botón ⚡  ·  Tormenta: botón 🌀",
  "P / Esc  ·  Sonido: M  ·  Pantalla: F": "botón II  ·  Sonido: 🔊",
  "Sonido: apagado (M)": "Sonido: apagado",
  "SÚPER LISTO · X": "SÚPER LISTO · ⚡",
  "Girá alrededor: no hay bordes": "Dejá el dedo a un costado y seguís girando",
  "ENTER para continuar": "Tocá para continuar",
  "ENTER para ver el final": "Tocá para ver el final",
  "ENTER reintentar  ·  T título": "",
  "ENTER para volver al título": "Tocá para volver al título",
};
const drawTextTeclado = drawText;
drawText = function (str, ...resto) {
  const t = TEXTOS_TACTILES[str];
  if (t === "") return;
  drawTextTeclado(t === undefined ? str : t, ...resto);
};

// ── Título: tocar una pantalla, una dificultad o despegar ──
function elegirPantalla(i) {
  if (i === game.selected) {               // tocar el que ya estaba elegido también despega
    despegar();
    return;
  }
  selectStage(i);
  sfx("menu");
}

function elegirDificultad(id) {
  if (id === diff.id) return;
  setDifficulty(id);
  loadRecords();
  sfx("menu");
}

function despegar() {
  pantallaCompleta();
  tactil.pulsado.add("confirm");
}

// Las medidas son las de drawTitleScreen (hud.js)
const tituloJuego = drawTitleScreen;
drawTitleScreen = function () {
  tituloJuego();
  REGIONS.forEach((r, i) => {
    // el nombre de la región lleva a su primera pantalla; las cajitas, a cada una
    const fila = titleChip(i, 0);
    zona(W / 2 - 170, fila.y, fila.x - (W / 2 - 170), fila.h, () => {
      if (STAGES[game.selected].regionIndex !== i) elegirPantalla(stageAt(i, 0));
    });
    for (let n = 0; n < SCREENS; n++) {
      const c = titleChip(i, n);
      zona(c.x, c.y - 2, c.w, c.h + 4, () => elegirPantalla(stageAt(i, n)));
    }
  });
  DIFFICULTY_ORDER.forEach((id, i) => zona(W / 2 + (i - 1) * 110 - 54, 383, 108, 46, () => elegirDificultad(id)));
  const di = DIFFICULTY_ORDER.indexOf(diff.id);
  zona(W / 2 - 205, 383, 44, 46, () => elegirDificultad(DIFFICULTY_ORDER[Math.max(0, di - 1)]));
  zona(W / 2 + 161, 383, 44, 46, () => elegirDificultad(DIFFICULTY_ORDER[Math.min(DIFFICULTY_ORDER.length - 1, di + 1)]));
  // marco del botón de despegar, alrededor de su texto
  ctx.save();
  roundRectPath(W / 2 - 150, 535, 300, 26, 9);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 226, 168, 0.75)";
  ctx.stroke();
  ctx.restore();
  zona(W / 2 - 160, 524, 320, 46, despegar);
};

// ── Pausa: botones grandes ──
drawPauseScreen = function () {
  ctx.fillStyle = "rgba(2, 6, 6, 0.6)";
  ctx.fillRect(0, 0, W, H);
  drawPanel(60, 166, W - 120, 372, "rgba(125, 232, 255, 0.55)");
  drawText("PAUSA", W / 2, 218, 30, "#ffffff", "center", { font: FONT_TITLE, weight: 800, spacing: 4 });
  const botones = [
    ["▶  Continuar", "pause", true],
    ["↺  Reiniciar pantalla", "restart"],
    ["⌂  Volver al título", "title"],
    [audio.muted ? "🔊  Activar sonido" : "🔇  Silenciar", "mute"],
  ];
  botones.forEach(([texto, accion, principal], i) =>
    botonLienzo(96, 246 + i * 62, W - 192, 50, texto, () => tactil.pulsado.add(accion), principal));
  drawText(`dificultad: ${diff.name}`, W / 2, 516, 13, "rgba(232, 247, 255, 0.7)", "center", { outline: false });
};

// ── Derrota: reintentar o volver al título, debajo del panel ──
const derrotaJuego = drawGameOverScreen;
drawGameOverScreen = function () {
  derrotaJuego();
  if (game.overT <= 1) return;             // antes de eso el juego no acepta nada
  const y = 140 + 110 + (statRows(game.stats, 0).length + 1) * 24 + 14;
  botonLienzo(56, y, 176, 50, "↺  Reintentar", () => tactil.pulsado.add("restart"), true);
  botonLienzo(W - 232, y, 176, 50, "⌂  Título", () => tactil.pulsado.add("title"));
};
