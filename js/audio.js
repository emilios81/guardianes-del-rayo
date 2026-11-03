"use strict";
// Sonido: música por episodio y efectos sintetizados en el momento (no hay
// archivos de efectos; cada sonido se arma con osciladores y ruido filtrado).

const audio = {
  ctx: null,
  out: null,
  unlocked: false,
  muted: storage.get("guardianes-mute", false),
  music: null,
  musicSrc: null,
  musicList: [],
  musicVolume: 0.26,
  musicTarget: 0.26,
  engine: null,
  cooldowns: {}
};

function getAudioContext() {
  if (audio.muted) return null;
  if (!audio.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    const out = audio.ctx.createGain();
    const limiter = audio.ctx.createDynamicsCompressor();
    out.gain.value = 0.9;
    limiter.threshold.value = -14;
    limiter.knee.value = 18;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.006;
    limiter.release.value = 0.16;
    out.connect(limiter);
    limiter.connect(audio.ctx.destination);
    audio.out = out;
  }
  if (audio.ctx.state === "suspended") audio.ctx.resume().catch(() => {});
  return audio.ctx;
}

function unlockAudio() {
  if (audio.unlocked) return;
  audio.unlocked = true;
  getAudioContext();
  playMusic();
}

function toggleMute() {
  audio.muted = !audio.muted;
  storage.set("guardianes-mute", audio.muted);
  if (audio.muted) {
    if (audio.music) audio.music.pause();
    fadeEngine();
    if (audio.ctx) audio.ctx.suspend().catch(() => {});
  } else {
    if (audio.ctx) audio.ctx.resume().catch(() => {});
    playMusic();
  }
}

// ---------- Música ----------
function setMusic(list, volume = 0.26) {
  const first = list[0];
  audio.musicTarget = volume;
  if (audio.musicSrc === first && audio.music) {
    playMusic();
    return;
  }
  if (audio.music) audio.music.pause();
  audio.musicList = list.slice();
  audio.musicSrc = first;
  const music = new Audio(encodeURI(first));
  music.loop = true;
  music.volume = volume;
  music.addEventListener("error", () => {
    audio.musicList.shift();
    if (!audio.musicList.length) return;
    music.src = encodeURI(audio.musicList[0]);
    playMusic();
  });
  audio.music = music;
  playMusic();
}

function playMusic() {
  if (!audio.music || audio.muted || !audio.unlocked) return;
  audio.music.volume = audio.musicTarget;
  audio.music.play().catch(() => {});
}

function stopMusic(reset = false) {
  if (!audio.music) return;
  audio.music.pause();
  if (reset) audio.music.currentTime = 0;
}

function duckMusic(amount = 0.12, hold = 120) {
  if (!audio.music || audio.muted || audio.music.paused) return;
  audio.music.volume = Math.max(0.06, Math.min(audio.musicTarget, amount));
  clearTimeout(duckMusic.timer);
  duckMusic.timer = setTimeout(() => {
    if (audio.music && !audio.muted) audio.music.volume = audio.musicTarget;
  }, hold);
}

// ---------- Zumbido del motor (sigue a la llama del propulsor) ----------
function ensureEngine() {
  const ac = getAudioContext();
  if (!ac || audio.engine) return;
  const osc = ac.createOscillator();
  const sub = ac.createOscillator();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  osc.type = "sawtooth";
  sub.type = "triangle";
  osc.frequency.value = 74;
  sub.frequency.value = 37;
  filter.type = "lowpass";
  filter.frequency.value = 170;
  gain.gain.value = 0.0001;
  osc.connect(filter);
  sub.connect(filter);
  filter.connect(gain);
  gain.connect(audio.out);
  osc.start();
  sub.start();
  audio.engine = { osc, sub, filter, gain };
}

function updateEngine(thrust, boosting, dt) {
  if (!audio.unlocked || audio.muted) return;
  ensureEngine();
  const e = audio.engine;
  if (!e) return;
  const push = Math.max(0, thrust);
  const t = audio.ctx.currentTime + Math.max(0.02, dt);
  const wobble = Math.sin(performance.now() * 0.017) * 2;
  e.gain.gain.linearRampToValueAtTime(0.005 + push * 0.028 + (boosting ? 0.018 : 0), t);
  e.osc.frequency.linearRampToValueAtTime(70 + push * 34 + wobble, t);
  e.sub.frequency.linearRampToValueAtTime(35 + push * 17, t);
  e.filter.frequency.linearRampToValueAtTime(150 + push * 330 + (boosting ? 200 : 0), t);
}

function fadeEngine() {
  if (!audio.ctx || !audio.engine) return;
  audio.engine.gain.gain.linearRampToValueAtTime(0.0001, audio.ctx.currentTime + 0.18);
}

// ---------- Bloques de síntesis ----------
function tone(freq, endFreq, dur, type = "triangle", vol = 0.1, delay = 0) {
  const ac = getAudioContext();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(audio.out);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

const shaperCurve = (() => {
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.6);
  return curve;
})();

function zap(f0, f1, dur, vol = 0.12, delay = 0, type = "sawtooth") {
  const ac = getAudioContext();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const shaper = ac.createWaveShaper();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  shaper.curve = shaperCurve;
  osc.type = type;
  osc.frequency.setValueAtTime(f0, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(Math.max(f0, f1) * 0.8, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(120, f1 * 1.35), start + dur);
  filter.Q.value = 5.6;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(shaper);
  shaper.connect(filter);
  filter.connect(gain);
  gain.connect(audio.out);
  osc.start(start);
  osc.stop(start + dur + 0.04);
}

function chord(freqs, dur = 0.18, vol = 0.06, delay = 0, type = "triangle") {
  freqs.forEach((f, i) => tone(f, f * 1.012, dur, type, vol / Math.sqrt(freqs.length), delay + i * 0.012));
}

let noiseBuffer = null;
function noise(dur, vol = 0.12, f0 = 1200, f1 = 320, delay = 0, type = "bandpass", q = 2.4) {
  const ac = getAudioContext();
  if (!ac) return;
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = ac.currentTime + delay;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  src.buffer = noiseBuffer;
  filter.type = type;
  filter.frequency.setValueAtTime(f0, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
  filter.Q.value = q;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.out);
  src.start(start, Math.random() * Math.max(0, 1.9 - dur), dur + 0.05);
}

// ---------- Catálogo de efectos ----------
const SFX = {
  playerShot() {
    zap(740, 1620, 0.065, 0.1, 0, "square");
    zap(1320, 860, 0.052, 0.07, 0.018, "triangle");
    noise(0.045, 0.04, 4200, 1800, 0.004, "highpass", 0.7);
  },
  enemyShot() {
    zap(440, 180, 0.105, 0.08, 0, "sawtooth");
    noise(0.05, 0.04, 1200, 420, 0.014, "bandpass", 3.2);
  },
  bossShot() {
    zap(160, 62, 0.2, 0.13, 0, "sawtooth");
    zap(520, 210, 0.12, 0.07, 0.035, "square");
    noise(0.15, 0.1, 900, 190, 0.01, "lowpass", 1.1);
  },
  redBolt() {
    zap(130, 760, 0.12, 0.12, 0, "square");
    noise(0.07, 0.07, 1800, 540, 0.006, "bandpass", 4.8);
  },
  hit() {
    noise(0.052, 0.12, 2800, 880, 0, "bandpass", 5.8);
    zap(1320, 520, 0.04, 0.05, 0, "square");
  },
  armor() {
    zap(2600, 1700, 0.04, 0.06, 0, "square");
    noise(0.05, 0.06, 5200, 2600, 0, "highpass", 1.2);
  },
  projectileBreak() {
    zap(980, 220, 0.105, 0.12, 0, "square");
    chord([1320, 1760, 2200], 0.08, 0.055, 0.018, "triangle");
  },
  destroySmall() {
    duckMusic(0.16, 90);
    zap(540, 110, 0.18, 0.15, 0, "sawtooth");
    noise(0.16, 0.17, 1800, 260, 0.006, "lowpass", 1.4);
    chord([740, 1110, 1480], 0.12, 0.07, 0.04, "triangle");
  },
  destroyHeavy() {
    duckMusic(0.12, 180);
    zap(280, 48, 0.34, 0.21, 0, "sawtooth");
    zap(720, 170, 0.18, 0.11, 0.04, "square");
    noise(0.3, 0.26, 1500, 120, 0, "lowpass", 0.9);
    chord([520, 780, 1040], 0.22, 0.09, 0.08, "triangle");
  },
  purify() {
    chord([520, 780, 1040], 0.12, 0.09, 0, "sine");
    zap(880, 1760, 0.16, 0.06, 0.04, "triangle");
  },
  hurt() {
    duckMusic(0.1, 240);
    zap(220, 54, 0.34, 0.17, 0, "sawtooth");
    noise(0.22, 0.15, 620, 90, 0, "lowpass", 1.2);
    zap(960, 310, 0.09, 0.06, 0.02, "square");
  },
  crash() {
    duckMusic(0.1, 180);
    zap(150, 38, 0.24, 0.21, 0, "square");
    noise(0.2, 0.23, 860, 110, 0, "lowpass", 0.8);
  },
  bomb() {
    duckMusic(0.08, 420);
    zap(86, 30, 0.5, 0.24, 0, "sawtooth");
    zap(220, 880, 0.28, 0.11, 0.04, "square");
    noise(0.6, 0.3, 1400, 80, 0, "lowpass", 0.7);
    chord([180, 270, 360], 0.42, 0.11, 0.08, "sawtooth");
  },
  superRay() {
    zap(180, 1420, 0.38, 0.17, 0, "sawtooth");
    zap(760, 2140, 0.22, 0.11, 0.08, "square");
    noise(0.28, 0.11, 5200, 1800, 0.03, "highpass", 0.8);
  },
  superLoop() {
    zap(680, 1540, 0.07, 0.06, 0, "sawtooth");
    noise(0.055, 0.04, 3600, 1600, 0, "bandpass", 5.5);
  },
  superReady() {
    chord([440, 660, 880], 0.16, 0.09, 0, "sine");
    chord([660, 990, 1320], 0.2, 0.08, 0.1, "triangle");
  },
  powerup() {
    chord([700, 1050, 1400], 0.12, 0.09, 0, "sine");
    zap(900, 1500, 0.09, 0.05, 0.045, "triangle");
  },
  life() {
    chord([420, 630, 840], 0.18, 0.1, 0, "sine");
    chord([560, 840, 1120], 0.18, 0.09, 0.1, "sine");
  },
  graze() {
    tone(2300, 2900, 0.035, "sine", 0.02);
  },
  telegraph() {
    tone(520, 1250, 0.26, "sine", 0.03);
  },
  dash() {
    noise(0.24, 0.1, 3200, 500, 0, "bandpass", 1.1);
    zap(900, 260, 0.18, 0.04, 0.02, "triangle");
  },
  hop() {
    tone(280, 620, 0.09, "sine", 0.06);
    tone(620, 400, 0.08, "sine", 0.04, 0.08);
  },
  land() {
    noise(0.12, 0.09, 520, 110, 0, "lowpass", 0.9);
  },
  curl() {
    zap(300, 900, 0.3, 0.08, 0, "square");
    zap(1800, 900, 0.05, 0.06, 0.28, "square");
    zap(2400, 1300, 0.04, 0.05, 0.32, "square");
  },
  hiss() {
    noise(0.4, 0.06, 6500, 3600, 0, "highpass", 0.7);
  },
  flap() {
    noise(0.14, 0.05, 900, 260, 0, "bandpass", 0.8);
  },
  screech() {
    zap(1400, 2600, 0.25, 0.07, 0, "sawtooth");
    zap(2600, 1200, 0.32, 0.05, 0.2, "triangle");
  },
  swarm() {
    zap(170, 190, 0.45, 0.035, 0, "sawtooth");
    zap(230, 210, 0.4, 0.025, 0.05, "sawtooth");
  },
  roar() {
    duckMusic(0.08, 900);
    zap(120, 62, 0.95, 0.2, 0, "sawtooth");
    zap(170, 84, 0.85, 0.12, 0.06, "square");
    noise(0.95, 0.2, 760, 140, 0, "lowpass", 1.5);
    noise(0.5, 0.08, 2400, 700, 0.1, "bandpass", 2.5);
  },
  warnLine() {
    tone(880, 880, 0.1, "square", 0.035);
    tone(880, 880, 0.1, "square", 0.035, 0.16);
  },
  thunder() {
    duckMusic(0.1, 500);
    zap(95, 30, 0.6, 0.23, 0, "sawtooth");
    noise(0.7, 0.26, 3000, 90, 0, "lowpass", 0.8);
    noise(0.3, 0.12, 7000, 3000, 0, "highpass", 0.9);
  },
  bossIntro() {
    duckMusic(0.1, 700);
    zap(92, 46, 0.78, 0.17, 0, "sawtooth");
    noise(0.58, 0.2, 620, 70, 0.04, "lowpass", 0.9);
    chord([120, 180, 240], 0.44, 0.1, 0.18, "sawtooth");
  },
  bossPhase() {
    duckMusic(0.09, 300);
    zap(132, 620, 0.22, 0.16, 0, "square");
    zap(620, 1240, 0.2, 0.11, 0.08, "triangle");
    noise(0.22, 0.16, 2200, 500, 0, "bandpass", 3.6);
  },
  warning() {
    for (let i = 0; i < 3; i++) {
      zap(420, 820, 0.22, 0.07, i * 0.42, "square");
      zap(820, 420, 0.18, 0.05, i * 0.42 + 0.2, "square");
    }
  },
  explosion() {
    zap(200 + Math.random() * 120, 40, 0.3, 0.14, 0, "sawtooth");
    noise(0.3, 0.2, 1400, 100, 0, "lowpass", 0.8);
  },
  victory() {
    chord([360, 540, 720], 0.18, 0.11, 0, "triangle");
    chord([540, 810, 1080], 0.22, 0.11, 0.14, "triangle");
    chord([720, 1080, 1440], 0.34, 0.1, 0.34, "sine");
  },
  gameOver() {
    duckMusic(0.08, 700);
    zap(260, 110, 0.28, 0.15, 0, "sawtooth");
    chord([220, 165, 110], 0.44, 0.12, 0.14, "triangle");
    noise(0.36, 0.17, 520, 80, 0.04, "lowpass", 0.8);
  },
  menu() {
    tone(660, 880, 0.06, "triangle", 0.05);
  },
  select() {
    chord([520, 780, 1040], 0.14, 0.08, 0, "triangle");
  },
  pause() {
    tone(520, 330, 0.12, "triangle", 0.05);
  },
  chain() {
    tone(1200, 1600, 0.05, "sine", 0.03);
  }
};

function sfx(kind, minGap = 0) {
  if (audio.muted || !audio.unlocked) return;
  const ac = getAudioContext();
  if (!ac || !SFX[kind]) return;
  const last = audio.cooldowns[kind];
  if (minGap && last !== undefined && ac.currentTime - last < minGap) return;
  audio.cooldowns[kind] = ac.currentTime;
  SFX[kind]();
}
