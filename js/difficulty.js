"use strict";
// Modos de dificultad. Todos los números de cada modo están juntos acá para
// poder ajustarlos fácil. El núcleo de la nave mide lo mismo en los tres modos:
// lo que cambia es cuánto peligro hay, no si una bala "te toca" o no.
//
//   damage        daño que recibe la nave (1 = normal)
//   attackSpeed   velocidad de balas, embestidas y picadas enemigas
//   fireRate      frecuencia de disparo de enemigos y jefes (>1 = disparan más seguido)
//   spread        balas de más (+) o de menos (-) en cada abanico
//   density       multiplicador de las lluvias y anillos de balas de los jefes
//   aimLead       cuánto anticipan los enemigos adónde va la nave al apuntar
//                 (0 = apuntan adonde está; 1 = adonde va a estar si sigue derecho)
//   revenge       probabilidad de que un enemigo suelte una bala hacia la nave al morir
//   enemyHp       vida de los enemigos comunes
//   bossHp        vida de los jefes
//   enemyCount    cantidad de enemigos por oleada
//   fillerEvery   cada cuántos segundos sale un grupito de relleno entre oleadas
//   variants      cuántos enemigos salen con otro color (js/variantes.js); 1 = lo normal
//   heal          probabilidad de que caiga energía
//   stageHeal     energía que se recupera al pasar a la pantalla siguiente (0.5 = la mitad)
//   lives         vidas por partida; al llegar a una región nueva se recupera una
//                 (al perderlas todas se reintenta la pantalla)
//   bombs         Tormentas al empezar una pantalla
//   invulnerable  segundos de protección después de recibir un golpe
//   powerTime     segundos que dura cada mejora del rayo
//   supportDrops  ayudas que suelta el jefe durante la pelea

const DIFFICULTIES = {
  facil: {
    id: "facil", name: "Fácil", color: "#8ff5c0",
    desc: "Menos balas, más energía y dos Tormentas. Para disfrutar el paseo.",
    damage: 0.6, attackSpeed: 0.85, fireRate: 0.75, spread: -1, density: 0.7,
    aimLead: 0, revenge: 0,
    enemyHp: 0.8, bossHp: 0.75, enemyCount: 1.1, fillerEvery: 2.6, variants: 0.6, heal: 1.6, stageHeal: 0.5,
    lives: 3, bombs: 2, invulnerable: 2.0, powerTime: 16, supportDrops: 5
  },
  medio: {
    id: "medio", name: "Medio", color: "#7de8ff",
    desc: "El equilibrio pensado para el juego: hay que esquivar.",
    damage: 1.3, attackSpeed: 1.12, fireRate: 1.18, spread: 0, density: 1.1,
    aimLead: 0.25, revenge: 0,
    enemyHp: 1.1, bossHp: 1.1, enemyCount: 1.3, fillerEvery: 1.4, variants: 1, heal: 0.9, stageHeal: 0.5,
    lives: 3, bombs: 1, invulnerable: 1.4, powerTime: 11, supportDrops: 4
  },
  dificil: {
    id: "dificil", name: "Difícil", color: "#ff8a6b",
    desc: "Te anticipan, sueltan balas al morir y cada golpe duele.",
    damage: 1.9, attackSpeed: 1.32, fireRate: 1.6, spread: 1, density: 1.55,
    aimLead: 0.75, revenge: 0.5,
    enemyHp: 1.45, bossHp: 1.5, enemyCount: 1.75, fillerEvery: 1.2, variants: 1.4, heal: 0.4, stageHeal: 0.3,
    lives: 3, bombs: 1, invulnerable: 1.0, powerTime: 8, supportDrops: 2
  }
};
const DIFFICULTY_ORDER = ["facil", "medio", "dificil"];

let diff = DIFFICULTIES[storage.get("guardianes-dificultad", "medio")] || DIFFICULTIES.medio;

function setDifficulty(id) {
  diff = DIFFICULTIES[id] || DIFFICULTIES.medio;
  storage.set("guardianes-dificultad", diff.id);
}

// Cantidad de balas de un abanico según el modo (nunca menos que "min").
function fanCount(base, min = 1) {
  return Math.max(min, base + diff.spread * 2);
}

// Balas a cada lado del centro en un abanico simétrico (0 = un solo disparo).
function fanSides(base) {
  return Math.max(0, base + diff.spread);
}

// Escala una cantidad (enemigos de una oleada, balas de una lluvia...).
function scaled(n, factor, min = 1) {
  return Math.max(min, Math.round(n * factor));
}
