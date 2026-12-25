"use strict";
// Las nueve pantallas: tres regiones, tres pantallas cada una.
//
// Cada una tiene su fondo, su ambiente, su mezcla de enemigos y su jefe:
//
//   waves    guion: [segundo, oleada, opciones] (las oleadas están en stages.js,
//            puna.js y peligros.js)
//   filler   grupitos de relleno que salen entre oleadas (cada cuánto, según
//            diff.fillerEvery). Solo bichos livianos, que disparan poco o nada.
//   mix      qué parte de cada especie sale con otro color (js/variantes.js)
//   hint     variante que se presenta en esta pantalla
//   tone     saturación, brillo y contraste del fondo
//   tube     parte 3D: qué mundo, en qué segundos aparece lo que hay que romper
//            y desde qué segundo sigue el nivel al volver. "path" saltea tramos
//            ({ desde: hasta }); "scripts" y "ends" cambian su guion y su duración.
//
// Las primeras de cada región son planas y más cortas (salvo el salar); las otras
// tienen un tramo 3D.

const YUNGAS = {
  region: "Yungas", regionIndex: 0, episode: "Episodio 1", restored: "Yungas restauradas", accent: "#8ff5c0", dust: [70, 110, 80],
  music: ["musica/cap 1-yungas/yungas.mp3", "musica/yungas.mp3"],
  prewarm: ["bat", "insect", "beetle", "macaw", "eagle"]
};
const VALLES = {
  region: "Valles y Quebradas", regionIndex: 1, episode: "Episodio 2", restored: "Valles restaurados", accent: "#ffcf8a", dust: [150, 112, 72],
  music: ["musica/cap 2-valles y quebradas/Ascent_To_The_Sun_Temple.mp3"],
  prewarm: ["zorro", "lagarto", "vizcacha", "quirquincho"]
};
const PUNA = {
  region: "Puna", regionIndex: 2, episode: "Episodio 3", restored: "Puna restaurada", accent: "#f4b8c8", dust: [200, 190, 175],
  music: ["musica/cap 3-puna/puna.mp3", "musica/cap 2-valles y quebradas/Ascent_To_The_Sun_Temple.mp3"],
  prewarm: ["vicuna", "suri", "suriEgg", "parina", "tuco", "tucoCueva", "llama"]
};

const STAGES = [
  // ---------- Yungas ----------
  {
    ...YUNGAS, id: "yungas-1", screen: 1, subtitle: "Selva pedemontana", background: "bgYungas1", tone: [0.78, 0.74, 1.05],
    mist: { tint: null, alpha: 0.2, speed: 2.4, top: true }, ambient: "spores",
    bossTime: 48, boss: "guacamayo",
    filler: [["murcielagos", { n: 3 }], ["enjambre", { n: 6 }], ["escarabajos", { n: 2 }]],
    waves: [
      [1.0, "murcielagos", { n: 3 }],
      [4.5, "enjambre", { n: 5 }],
      [8.0, "guacamayos", { n: 1, drop: "shot" }],
      [11.5, "murcielagos", { n: 4 }],
      [15.0, "escarabajos", { n: 2 }],
      [18.0, "enjambre", { n: 6 }],
      [21.5, "guacamayos", { n: 3 }],
      [26.0, "murcielagos", { n: 5 }],
      [29.0, "escarabajos", { n: 3 }],
      [32.0, "enjambre", { n: 6 }],
      [35.0, "guacamayos", { n: 3, drop: "life" }],
      [39.0, "murcielagos", { n: 5 }],
      [42.5, "escarabajos", { n: 3 }],
      [44.5, "enjambre", { n: 7 }]
    ]
  },
  {
    ...YUNGAS, id: "yungas-2", screen: 2, subtitle: "Selva montana, con tormenta", background: "bgYungas2", tone: [0.85, 0.92, 1.06],
    mist: { tint: "#7f97a8", tintAmount: 0.5, alpha: 0.24, speed: 3.2, top: true }, ambient: "rain",
    bossTime: 45, boss: "aguila", hint: "veloz",
    mix: { bat: { veloz: 0.45 }, beetle: { veloz: 0.35 }, insect: { veloz: 0.4 }, macaw: { veloz: 0.25 } },
    // Lomo corto y túnel (js/cilindro.js), sin la serpiente.
    tube: {
      world: "cilindro", seals: [5, 17, 28], resume: 36, path: { lomo: "vuelco" }, ends: { lomo: 20 },
      scripts: {
        lomo: [
          [0.5, () => helixWave(6, 1)],
          [3.8, () => rootWave(1, { half: 0.95, seal: true })],
          [5.4, () => beetleWave(3)],
          [8.0, () => ringWave(8)],
          [11.6, () => rootWave(2, { half: 0.9, step: 0.95 })],
          [13.4, () => eagleWave(1, "shot")]
        ]
      }
    },
    filler: [["murcielagos", { n: 3 }], ["enjambre", { n: 6 }], ["murcielagos", { n: 4 }]],
    waves: [
      [1.0, "murcielagos", { n: 4 }],
      [4.0, "rayos", { n: 1 }],
      [6.5, "aguila", { n: 1, drop: "shot" }],
      [10.5, "escarabajos", { n: 3 }],
      [13.0, "rayos", { n: 2 }],
      [15.5, "enjambre", { n: 7 }],
      [19.0, "guacamayos", { n: 2 }],
      [22.5, "rayos", { n: 2 }],
      [24.0, "murcielagos", { n: 5 }],
      [27.5, "aguila", { n: 1 }],
      [31.0, "rayos", { n: 3 }],
      [32.5, "escarabajos", { n: 3 }],
      [36.5, "guacamayos", { n: 2, drop: "life" }],
      [39.0, "rayos", { n: 2 }],
      [40.5, "murcielagos", { n: 6 }]
    ]
  },
  {
    ...YUNGAS, id: "yungas-3", screen: 3, subtitle: "Ceja de selva, al caer la noche", background: "bgYungas", tone: [0.76, 0.76, 1.06],
    mist: { tint: null, alpha: 0.18, speed: 2.0, top: true }, ambient: "fireflies",
    bossTime: 46, boss: "yungas", hint: "estalla",
    mix: { bat: { estalla: 0.35, veloz: 0.2 }, beetle: { estalla: 0.35 }, insect: { estalla: 0.3, veloz: 0.2 }, macaw: { veloz: 0.35 }, eagle: { estalla: 0.3 } },
    // La cámara se da vuelta y aparece la serpiente gigante. Se sale por afuera del cilindro.
    tube: {
      world: "cilindro", seals: [5, 17, 29], resume: 37, path: { serpiente: "luz" }, ends: { lomo: 16 },
      scripts: {
        lomo: [
          [0.5, () => ringWave(9)],
          [4.4, () => beetleWave(4)],
          [7.0, () => rootWave(2, { half: 0.9, step: 0.95 })],
          [9.4, () => { helixWave(4, 1); helixWave(4, -1); }]
        ]
      },
      exit: {
        cam: "serpiente", look: "lomo", white: [1, 0.98, 0.9],
        shape(u) {
          Object.assign(T3, { roll: 1 - u, L: L_OUT, k: 1 });
        }
      }
    },
    filler: [["murcielagos", { n: 3 }], ["enjambre", { n: 6 }], ["escarabajos", { n: 2 }]],
    waves: [
      [1.0, "enjambre", { n: 6 }],
      [4.0, "murcielagos", { n: 5 }],
      [7.5, "guacamayos", { n: 2, drop: "shot" }],
      [11.0, "aguila", { n: 1 }],
      [15.0, "escarabajos", { n: 4 }],
      [18.0, "enjambre", { n: 7 }],
      [21.0, "aguila", { n: 2 }],
      [25.5, "murcielagos", { n: 6 }],
      [28.5, "guacamayos", { n: 3 }],
      [32.0, "escarabajos", { n: 4 }],
      [34.5, "enjambre", { n: 7 }],
      [37.5, "guacamayos", { n: 2, drop: "life" }],
      [39.5, "aguila", { n: 2 }],
      [42.5, "murcielagos", { n: 6 }]
    ]
  },

  // ---------- Valles y Quebradas ----------
  {
    ...VALLES, id: "valles-1", screen: 1, subtitle: "El algarrobal", background: "bgValles1", tone: [0.7, 0.72, 1.04],
    mist: { tint: "#c9a36a", tintAmount: 0.6, alpha: 0.16, speed: 2.3, top: false }, ambient: "dust",
    bossTime: 48, boss: "quirquinchoMayor",
    mix: { zorro: { veloz: 0.25 }, lagarto: { veloz: 0.3 }, vizcacha: { estalla: 0.15 } },
    filler: [["zorros", { n: 3 }], ["lagartos", { n: 3 }], ["lagartos", { n: 4 }]],
    waves: [
      [1.0, "lagartos", { n: 3 }],
      [4.0, "zorros", { n: 3, side: -1 }],
      [7.5, "vizcachas", { n: 2, drop: "shot" }],
      [11.5, "quirquinchos", { n: 1 }],
      [14.5, "lagartos", { n: 4 }],
      [18.0, "zorros", { n: 4, side: 1 }],
      [21.5, "vizcachas", { n: 2 }],
      [25.5, "quirquinchos", { n: 1 }],
      [29.0, "lagartos", { n: 5 }],
      [33.0, "zorros", { n: 2, side: -1 }],
      [33.8, "zorros", { n: 2, side: 1 }],
      [37.5, "vizcachas", { n: 2, drop: "life" }],
      [42.0, "quirquinchos", { n: 1 }],
      [44.5, "lagartos", { n: 3 }]
    ]
  },
  {
    ...VALLES, id: "valles-2", screen: 2, subtitle: "La quebrada, a la hora violeta", background: "bgValles2", tone: [0.88, 0.98, 1.04],
    mist: { tint: "#a57a9c", tintAmount: 0.6, alpha: 0.18, speed: 2.8, top: false }, ambient: "dust",
    bossTime: 45, boss: "zorroGris", hint: "tirador",
    mix: { zorro: { tirador: 0.3, veloz: 0.25 }, lagarto: { tirador: 0.35 }, vizcacha: { veloz: 0.3 }, quirquincho: { estalla: 0.35 }, serpiente: { veloz: 0.35 } },
    tube: { world: "quebrada", seals: [5, 17, 28], resume: 36, path: { quebrada: "luz" } },
    filler: [["zorros", { n: 3 }], ["zorros", { n: 4 }], ["lagartos", { n: 3 }]],
    waves: [
      [1.0, "zorros", { n: 4, side: 1 }],
      [4.0, "derrumbe", { n: 6 }],
      [7.0, "lagartos", { n: 4, drop: "shot" }],
      [10.5, "tolvaneras", { n: 1 }],
      [11.5, "vizcachas", { n: 2 }],
      [15.5, "zorros", { n: 5 }],
      [19.0, "serpientes", { n: 1 }],
      [23.0, "derrumbe", { n: 8 }],
      [25.0, "quirquinchos", { n: 1 }],
      [26.5, "lagartos", { n: 4 }],
      [29.0, "tolvaneras", { n: 2 }],
      [30.0, "zorros", { n: 4, side: -1 }],
      [33.0, "vizcachas", { n: 2 }],
      [36.5, "quirquinchos", { n: 2, drop: "life" }],
      [39.0, "derrumbe", { n: 8 }],
      [41.5, "lagartos", { n: 5 }]
    ]
  },
  {
    ...VALLES, id: "valles-3", screen: 3, subtitle: "El camino al templo", background: "bgValles", tone: [0.72, 0.68, 1.06],
    mist: { tint: "#c08a58", tintAmount: 0.6, alpha: 0.2, speed: 2.3, top: false }, ambient: "dust",
    bossTime: 47, boss: "puma", hint: "duro",
    mix: { zorro: { veloz: 0.2, tirador: 0.15 }, lagarto: { veloz: 0.25, estalla: 0.2 }, vizcacha: { duro: 0.25, estalla: 0.2 }, quirquincho: { duro: 0.3 }, serpiente: { duro: 0.35 } },
    // La crecida: la quebrada queda corta y enseguida viene el barro.
    tube: {
      world: "quebrada", seals: [5, 17, 29], resume: 37, ends: { quebrada: 19 },
      scripts: {
        quebrada: [
          [0.2, () => ballWave(1)],
          [2.6, () => foxPack(5)],
          [6.4, () => ledgeWave(3, "shot")],
          [9.4, () => gateWave("derrumbe", 2, { half: 0.46, lim: 1.2, step: 0.8, gap: 520 })],
          [12.2, () => lizardWave(2)]
        ]
      }
    },
    filler: [["zorros", { n: 3 }], ["zorros", { n: 4 }], ["lagartos", { n: 3 }]],
    waves: [
      [1.0, "zorros", { n: 4, side: -1 }],
      [4.5, "serpientes", { n: 1 }],
      [8.0, "quirquinchos", { n: 1, drop: "shot" }],
      [10.5, "lagartos", { n: 4 }],
      [14.0, "vizcachas", { n: 2 }],
      [17.5, "zorros", { n: 5 }],
      [21.0, "quirquinchos", { n: 2 }],
      [25.0, "serpientes", { n: 1 }],
      [28.0, "lagartos", { n: 4 }],
      [31.0, "zorros", { n: 3, side: -1 }],
      [31.8, "zorros", { n: 3, side: 1 }],
      [35.0, "vizcachas", { n: 3 }],
      [37.5, "quirquinchos", { n: 1, drop: "life" }],
      [40.0, "serpientes", { n: 1 }],
      [43.0, "lagartos", { n: 4 }]
    ]
  },

  // ---------- Puna ----------
  {
    ...PUNA, id: "puna-1", screen: 1, subtitle: "El salar", background: "bgPuna1", tone: [0.8, 0.6, 1.06],
    mist: { tint: "#e2dcd6", tintAmount: 0.5, alpha: 0.12, speed: 2.8, top: true }, ambient: "wind",
    bossTime: 45, boss: "suriMayor",
    mix: { vicuna: { veloz: 0.35, tirador: 0.25 }, suri: { veloz: 0.25, duro: 0.2 }, parina: { tirador: 0.4 } },
    tube: {
      world: "salar", seals: [5, 17, 28], resume: 36, path: { planeta: "luz" }, ends: { planeta: 44 }
    },
    filler: [["tropilla", { n: 4 }], ["tropilla", { n: 5 }], ["parinas", { n: 5, path: "across" }]],
    waves: [
      [1.0, "tropilla", { n: 5, side: -1 }],
      [4.5, "suris", { n: 2 }],
      [7.5, "tolvaneras", { n: 1 }],
      [9.0, "tropilla", { n: 6, side: 1, drop: "shot" }],
      [13.0, "parinas", { n: 6, path: "across" }],
      [16.5, "suris", { n: 2 }],
      [21.0, "caravana", { n: 4 }],
      [25.0, "tolvaneras", { n: 2 }],
      [26.0, "tropilla", { n: 6, side: -1 }],
      [30.0, "suris", { n: 3 }],
      [33.5, "parinas", { n: 7, path: "across" }],
      [36.5, "suris", { n: 2, drop: "life" }],
      [39.0, "caravana", { n: 5 }],
      [41.5, "tropilla", { n: 7, side: 1 }]
    ]
  },
  {
    ...PUNA, id: "puna-2", screen: 2, subtitle: "Vegas y lagunas", background: "bgPuna2", tone: [0.8, 0.62, 1.06],
    mist: { tint: "#cfd6dc", tintAmount: 0.5, alpha: 0.16, speed: 2.6, top: true }, ambient: "wind",
    bossTime: 50, boss: "condor",
    mix: { parina: { veloz: 0.25, tirador: 0.3 }, llama: { duro: 0.3 }, tuco: { duro: 0.35 }, vicuna: { estalla: 0.35 }, suri: { estalla: 0.35 } },
    filler: [["parinas", { n: 5, path: "down" }], ["parinas", { n: 5, path: "across" }], ["tropilla", { n: 4 }]],
    waves: [
      [1.0, "parinas", { n: 6, path: "down" }],
      [5.0, "caravana", { n: 4 }],
      [9.0, "tucos", { n: 3, drop: "shot" }],
      [13.0, "parinas", { n: 7, path: "across" }],
      [16.5, "granizo", { n: 5 }],
      [20.0, "tropilla", { n: 6, side: -1 }],
      [23.5, "suris", { n: 1 }],
      [26.0, "tucos", { n: 4 }],
      [30.0, "caravana", { n: 5 }],
      [33.5, "granizo", { n: 6 }],
      [37.0, "parinas", { n: 8, path: "down" }],
      [40.5, "tucos", { n: 4, drop: "life" }],
      [44.0, "tropilla", { n: 6, side: 1 }],
      [46.5, "granizo", { n: 5 }]
    ]
  },
  {
    ...PUNA, id: "puna-3", screen: 3, subtitle: "Piedra pómez y caldera", background: "bgPuna3", tone: [0.85, 0.78, 1.06],
    mist: { tint: "#8d8790", tintAmount: 0.6, alpha: 0.18, speed: 2.4, top: true }, ambient: "ash",
    bossTime: 47, boss: "galan",
    mix: { vicuna: { veloz: 0.35, estalla: 0.2 }, suri: { duro: 0.35, veloz: 0.2 }, parina: { tirador: 0.35 }, tuco: { duro: 0.3, estalla: 0.3 }, llama: { tirador: 0.35 } },
    tube: { world: "caldera", seals: [5, 17, 29], resume: 37 },
    filler: [["tropilla", { n: 4 }], ["parinas", { n: 5, path: "down" }], ["tropilla", { n: 5 }]],
    waves: [
      [1.0, "tucos", { n: 3 }],
      [4.0, "bombas", { n: 2 }],
      [7.0, "tropilla", { n: 6, side: -1, drop: "shot" }],
      [10.5, "ceniza", { seg: 6 }],
      [11.5, "suris", { n: 2 }],
      [16.0, "tucos", { n: 4 }],
      [19.5, "bombas", { n: 3 }],
      [22.0, "parinas", { n: 7, path: "down" }],
      [26.0, "tolvaneras", { n: 2 }],
      [27.0, "caravana", { n: 5 }],
      [31.0, "suris", { n: 2 }],
      [34.5, "bombas", { n: 3 }],
      [37.5, "tucos", { n: 4, drop: "life" }],
      [40.0, "bombas", { n: 3 }],
      [42.0, "tropilla", { n: 7, side: 1 }],
      [44.0, "ceniza", { seg: 5 }]
    ]
  }
];

const REGIONS = [YUNGAS, VALLES, PUNA];
const SCREENS = 3;
const stageAt = (region, screen) => region * SCREENS + screen;

// Cuánto se endurecen los enemigos: por región y, un poco menos, por pantalla.
const stageHardness = (s) => s.regionIndex * 0.1 + (s.screen - 1) * 0.035;

// Lo que viene después, para la pantalla de resumen.
function nextStageText(index) {
  const s = STAGES[index];
  const n = STAGES[index + 1];
  if (!n) return "";
  return n.region === s.region ? `Sigue: ${n.subtitle}` : `Próximo: ${n.region}`;
}
