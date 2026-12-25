"use strict";
// Peligros del lugar que se usan como una oleada más (js/niveles.js):
//
//   rayos      tormenta: líneas de aviso y después caen los rayos
//   derrumbe   caen piedras de los cerros, en tandas con un hueco para pasar
//   granizo    cortina de granizo inclinada, con un hueco que se va corriendo
//   ceniza     nube de ceniza que tapa parte de la pantalla
//   bombas     bombas de lava que frenan en el aire y estallan
//
// Las tolvaneras y la ceniza en sí están en puna.js.

Object.assign(SHOT_KINDS, {
  roca: { randomFrame: Array.from({ length: 15 }, (_, i) => `pumaRain${i + 1}`), size: 34, r: 9, dmg: 13, glow: "orange", glowR: 14, spin: 2, destructible: true, hp: 2 },
  granizo: { size: 0, r: 4, dmg: 7, glow: "white", glowR: 10 }
});

// Las tandas salen con demora: si en el medio cayó el jefe o el mapa se enrolló, no salen.
const hazardOpen = () => canAttack() && !T3.on && !(boss && boss.state === "dying");

Object.assign(WAVES, {
  rayos(o) {
    // Uno cae donde está la nave; los demás, lejos entre sí para que quede lugar.
    const cols = [clamp(player.x + rand(-12, 12), 30, W - 30)];
    let tries = 0;
    while (cols.length < o.n && tries++ < 60) {
      const x = rand(34, W - 34);
      if (cols.every((c) => Math.abs(c - x) > 84)) cols.push(x);
    }
    cols.forEach((x, i) => lightnings.push({ kind: "storm", x, t: -i * 0.22, warn: 1.05, strike: 0.38, w: 20, struck: false }));
    sfx("warnLine", 0.3);
  },
  derrumbe(o) {
    const per = 4;
    const rows = Math.max(1, Math.round(o.n / per));
    let hole = rand(80, W - 80);
    for (let r = 0; r < rows; r++) {
      later(r * (o.soft ? 0.32 : 0.55), () => {
        if (!hazardOpen()) return;
        hole = clamp(hole + rand(-110, 110), 70, W - 70);
        for (let i = 0; i < per + 1; i++) {
          const x = ((i + rand(0.2, 0.8)) / (per + 1)) * W;
          if (Math.abs(x - hole) < 56) continue;
          fireEnemyShot("roca", x, -30 - rand(0, 50), Math.PI / 2 + rand(-0.08, 0.08), rand(150, 205) * difficultyMul());
        }
        sfx("rockFall", 0.25);
        if (!o.soft) addShake(0.12);
      });
    }
  },
  granizo(o) {
    const dir = chance(0.5) ? 1 : -1;
    const from = dir > 0 ? 0.2 : 0.8;
    sfx("gust", 0.3);
    for (let r = 0; r < o.n; r++) {
      later(r * 0.3, () => {
        if (!hazardOpen()) return;
        const hole = (from + dir * 0.6 * (r / Math.max(1, o.n - 1))) * W;
        const count = scaled(7, diff.density, 5);
        for (let i = 0; i < count; i++) {
          const x = ((i + (r % 2 ? 0.25 : 0.75)) / count) * W;
          if (Math.abs(x - hole) > 58) fireEnemyShot("granizo", x - dir * 40, -20, Math.PI / 2 - dir * 0.13, 215 * difficultyMul());
        }
      });
    }
  },
  ceniza(o) {
    startAsh(o.seg || 7);
    sfx("rumble", 1);
  },
  bombas(o) {
    for (let i = 0; i < o.n; i++) {
      later(i * 0.55, () => {
        if (!hazardOpen()) return;
        const x = i % 2 ? clamp(player.x + rand(-60, 60), 50, W - 50) : rand(60, W - 60);
        fireEnemyShot("lavaBomb", x, -30, Math.PI / 2, rand(330, 430), { decel: 0.35, fuse: 1.7 });
        sfx("redBolt", 0.2);
      });
    }
  }
});
