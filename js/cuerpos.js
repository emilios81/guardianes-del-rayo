"use strict";
// Cuerpos con volumen para los mundos 2.5D.
//
// Los dibujos del juego están hechos mirando desde arriba. En los tramos 3D la
// cámara va atrás y casi al ras: un dibujo plano o se ve de canto o hay que
// pararlo, y parado parece que la nave apunta al cielo y que los animales caen
// de nariz. Por eso cada dibujo se "infla": a partir de su silueta se arma una
// malla con lomo, costados y panza, pintada con el mismo dibujo, que va
// acostada sobre el mundo y se ve en perspectiva desde cualquier lado.
//
// Medidas de la malla: el dibujo entero mide 1. X hacia la derecha, Y hacia
// donde apunta la parte de arriba del dibujo y Z hacia afuera del suelo.

// Cómo se infla cada dibujo:
//   k      alto del lomo (1 = redondo como un caño, menos = más chato)
//   belly  cuánto sobresale la panza, comparada con el lomo
//   wing   [desde dónde aletea, cuánto, aleteos por segundo]
//   bones  esqueleto: [x, y, alto, x, y, alto, ancho] por hueso. Los animales están dibujados
//          a la carrera y planos; con esto el cuello sube y las patas bajan hasta el suelo.
//          x e y se cuentan desde el centro del dibujo, en mitades de su largo (y = 1 es la
//          punta de abajo). Cada parte sigue al hueso que le queda más cerca; con alto null
//          no se dibuja (una pezuña que en el dibujo asoma suelta debajo del hocico).
//   posts  patas que el dibujo no muestra: cilindros en "at", pintados con el pedazo "src"
//          [x, x, y, y] donde sí se ve una
//   tail   cuánto levanta la cola
//   shape  forma hecha a mano (la nave)
//   round  es redondo de verdad: la panza lleva el mismo dibujo que el lomo
//   ball   [dibujo, x, x, y, y, radio] una esfera forrada con ese pedazo del dibujo
const BODY = {
  player: { shape: shipShape, belly: 0.62, cells: 76 },
  bat: { k: 0.9, belly: 0.6, wing: [0.1, 0.55, 3.2] },
  insect: { k: 1.2, belly: 0.7, wing: [0.13, 0.5, 8] },
  beetle: { k: 1.1, belly: 0.35, wing: [0.14, 0.45, 7] },
  macaw: { k: 0.72, belly: 0.55, wing: [0.11, 0.5, 1.8] },
  eagle: { k: 0.72, belly: 0.5, wing: [0.13, 0.34, 0.9] },
  zorro: { k: 1.05, belly: 0.5, tail: 0.1 },
  lagarto: { k: 0.95, belly: 0.35, tail: 0.07 },
  vizcacha: { k: 1.05, belly: 0.4, tail: 0.16 },
  quirquincho: { k: 1.02, belly: 0.4 },
  quirquinchoBola: { ball: ["quirquincho", 0.28, 0.72, 0.18, 0.41, 0.29], round: true },
  vicuna: {
    k: 0.95, belly: 0.6, cells: 66, bones: [
      [0, -1, 0.03, 0, 0, 0, 0.3], [0, 0, 0, 0, 0.36, 0.19, 0.1], [0, 0.36, 0.19, 0, 0.72, 0.17, 0.14],
      [0.04, 0.8, null, 0.04, 0.98, null, 0.07], [0.17, 0.25, -0.02, 0.13, 0.52, -0.16, 0.05], [0.12, 0.58, -0.22, 0.11, 0.7, -0.3, 0.05],
      [-0.16, 0.22, -0.02, -0.12, 0.5, -0.29, 0.05], [-0.23, -0.34, -0.02, -0.26, -0.08, -0.28, 0.07], [0.23, -0.34, -0.02, 0.28, -0.04, -0.28, 0.07]
    ]
  },
  llama: {
    k: 0.8, belly: 0.6, cells: 66, bones: [
      [0, -1, 0.03, 0, 0.05, 0, 0.42], [0, 0.05, 0, 0, 0.36, 0.19, 0.12], [0, 0.36, 0.19, 0, 0.75, 0.17, 0.22],
      [0.05, 0.82, null, 0.05, 0.98, null, 0.07], [0.12, 0.68, null, 0.1, 0.74, null, 0.05],
      [-0.26, -0.04, -0.12, -0.26, 0.06, -0.28, 0.06], [0.28, -0.02, -0.12, 0.29, 0.12, -0.28, 0.06]
    ],
    posts: { at: [[-0.12, 0.22], [0.12, 0.3]], src: [0, 0.09, 0.79, 0.98], z: [0, -0.31], r: 0.018 }
  },
  suri: {
    k: 0.9, belly: 0.55, cells: 66, bones: [
      [0, -1, 0.05, 0, 0, 0, 0.4], [-0.4, -0.25, 0, 0.4, -0.25, 0, 0.2], [0, 0, 0, 0.02, 0.28, 0.15, 0.09], [0.02, 0.28, 0.15, 0.06, 0.48, 0.24, 0.08], [0.06, 0.48, 0.24, 0.06, 0.76, 0.22, 0.09],
      [-0.12, 0.18, -0.03, -0.08, 0.4, -0.12, 0.06], [-0.08, 0.4, -0.12, -0.06, 0.74, -0.24, 0.06], [-0.06, 0.74, -0.24, -0.05, 0.98, -0.31, 0.07],
      [0.15, 0.12, -0.05, 0.17, 0.38, -0.3, 0.07]
    ]
  },
  parina: { k: 0.9, belly: 0.6, wing: [0.07, 0.5, 1.5] },
  tuco: { k: 1.05, belly: 0.4 },
  suriEgg: { k: 1.35, belly: 1, round: true },
  lavaBomb: { k: 1.41, belly: 1, round: true },
  serpCabeza: { k: 0.72, belly: 0.75, cells: 60 }
};

// La nave: fuselaje con cabina, dos motores redondos y alas finas. "fx" y "fy"
// van de 0 a 1 sobre el dibujo recortado.
function shipShape(fx, fy) {
  const dx = Math.abs(fx - 0.5) * 0.753; // a las medidas de la malla
  const round = (d, w, h) => (d < w ? h * Math.sqrt(1 - (d / w) * (d / w)) : 0);
  const step = (a, b, v) => ss((v - a) / (b - a));
  // Fuselaje: nariz fina, lo más alto en la cabina, cola más baja.
  const w = 0.15 * Math.sqrt(clamp(fy / 0.42, 0.02, 1)) - 0.055 * step(0.76, 0.82, fy);
  const top = lerp(0.035, 0.115, step(0, 0.3, fy)) - 0.03 * step(0.42, 0.85, fy);
  let h = round(dx, w, top);
  // Cabina de vidrio.
  const cy = (fy - 0.31) / 0.15;
  const cx = dx / 0.075;
  const cc = 1 - cx * cx - cy * cy;
  if (cc > 0) h += 0.052 * Math.sqrt(cc);
  // Motores, con el cañón fino adelante.
  const mx = Math.abs(dx - 0.2);
  const gun = step(0.28, 0.35, fy);
  h = Math.max(h, round(mx, lerp(0.024, 0.062, gun), lerp(0.024, 0.074, gun)));
  // Alas: chatas, más gruesas contra el motor.
  if (dx > 0.19) h = Math.max(h, lerp(0.03, 0.01, clamp((dx - 0.25) / 0.12, 0, 1)));
  return h;
}

const bodyBase = (key) => key.split("#")[0]; // las variantes de color usan la misma malla

// ---------- Armado de la malla ----------
// Lee la silueta del dibujo y la infla: la altura sale de resolver cómo se
// abomba una tela sujeta en todo el borde, así las partes anchas quedan altas y
// las finas (alas, patas, colas) quedan chatas.
function inflate(img, long) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const k = long / Math.max(iw, ih);
  const w = Math.max(8, Math.round(iw * k)) + 2;
  const h = Math.max(8, Math.round(ih * k)) + 2;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 1, 1, w - 2, h - 2);
  const px = x.getImageData(0, 0, w, h).data;
  const u = new Float32Array(w * h);
  const inside = [];
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) if (px[(j * w + i) * 4 + 3] > 110) inside.push(j * w + i);
  const om = 2 / (1 + Math.sin(Math.PI / Math.max(w, h)));
  for (let n = 0; n < 130; n++) for (const i of inside) u[i] += om * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 1) / 4 - u[i]);
  for (const i of inside) u[i] = Math.sqrt(Math.max(0, 2 * u[i])) / long;
  // Altura en cualquier punto del dibujo (0 a 1 en cada dirección).
  return (fx, fy) => {
    const a = clamp(fx * (w - 2) + 0.5, 0, w - 1.001);
    const b = clamp(fy * (h - 2) + 0.5, 0, h - 1.001);
    const i = Math.floor(a);
    const j = Math.floor(b);
    const o = j * w + i;
    return lerp(lerp(u[o], u[o + 1], a - i), lerp(u[o + w], u[o + w + 1], a - i), b - j);
  };
}

function g3BodyMesh(key) {
  if (G3.mesh[key] !== undefined) return G3.mesh[key];
  const def = BODY[key];
  if (def && def.ball) return (G3.mesh[key] = ballMesh(...def.ball));
  const spr = sprites[key];
  const img = texData[key] || (spr && spr.img);
  if (!def || !img) return null;
  let puff = null;
  try {
    puff = inflate(img, 84);
  } catch (e) {
    return (G3.mesh[key] = null); // el navegador no deja leer la imagen: queda el dibujo plano
  }
  const big = Math.max(spr.ow, spr.oh);
  const x0 = (spr.cx - spr.ow / 2) / big;
  const y0 = (spr.cy - spr.oh / 2) / big;
  const sw = spr.cw / big;
  const sh = spr.ch / big;
  const unit = Math.max(sw, sh); // "puff" mide respecto del lado largo del recorte
  const cells = def.cells || 38;
  const nx = Math.max(6, Math.round((cells * sw) / unit));
  const ny = Math.max(6, Math.round((cells * sh) / unit));
  const y1 = y0 + sh / 2;
  const lift = (x, y) => {
    const s = (y - y1) / (sh / 2); // -1 arriba del dibujo, 1 abajo
    if (!def.bones) return s < 0 ? (def.tail || 0) * s * s : 0;
    const q = (x - x0 - sw / 2) / (sh / 2);
    let best = 1e9;
    let z = 0;
    for (const [ax, ay, az, bx, by, bz, w] of def.bones) {
      const u = clamp(((q - ax) * (bx - ax) + (s - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
      const d = Math.hypot(q - lerp(ax, bx, u), s - lerp(ay, by, u)) / w;
      if (d < best) {
        best = d;
        z = az === null ? NaN : lerp(az, bz, ss(u));
      }
    }
    return z;
  };
  const height = (fx, fy) => {
    const p = puff(fx, fy) * unit;
    if (def.shape) return def.shape(fx, fy) * Math.min(1, Math.sqrt(p / (0.075 * unit)));
    return p * def.k;
  };
  const puffs = [];
  const lifts = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    puffs.push(height(i / nx, j / ny));
    lifts.push(lift(x0 + (i / nx) * sw, y0 + (j / ny) * sh));
  }
  const o = (i, j) => clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx);
  const v = [];
  for (const side of [1, -def.belly]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const at = (a, b) => puffs[o(a, b)] * side + (lifts[o(a, b)] || 0);
    const dx = clamp(((at(i + 1, j) - at(i - 1, j)) * nx) / (2 * sw), -2.5, 2.5);
    const dy = clamp(((at(i, j + 1) - at(i, j - 1)) * ny) / (2 * sh), -2.5, 2.5);
    const n = vnorm([-dx, dy, 1]);
    const s = side > 0 ? 1 : -1;
    v.push(x0 + (i / nx) * sw, -(y0 + (j / ny) * sh), at(i, j), n[0] * s, n[1] * s, n[2] * s, i / nx, j / ny);
  }
  const ix = [];
  const layer = (nx + 1) * (ny + 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i;
    const b = a + nx + 1;
    const z = [lifts[a], lifts[a + 1], lifts[b], lifts[b + 1]];
    if (!(Math.max(...z) - Math.min(...z) < 0.09)) continue; // el hocico y la pata de abajo no van pegados
    for (const l of [0, layer]) ix.push(a + l, b + l, a + l + 1, a + l + 1, b + l, b + l + 1);
  }
  if (def.posts) {
    const { at, src, z, r } = def.posts;
    for (const [px, py] of at) for (let j = 0; j <= 5; j++) for (let i = 0; i <= 8; i++) {
      const w = (i / 8) * TAU;
      const across = Math.abs(i / 4 - 1); // el dibujo da la vuelta en espejo
      const start = v.length / 8;
      const q = lerp(src[0], src[1], 0.12 + 0.76 * across);
      const s = lerp(src[2], src[3], j / 5);
      const bend = Math.sin((j / 5) * Math.PI) * 0.015;
      v.push(x0 + sw / 2 + (px * sh) / 2 + Math.sin(w) * r, -(y1 + (py * sh) / 2) - Math.cos(w) * r - bend, lerp(z[0], z[1], j / 5), Math.sin(w), -Math.cos(w), 0, 0.5 + (q * sh) / (2 * sw), 0.5 + s / 2);
      if (i < 8 && j < 5) ix.push(start, start + 9, start + 1, start + 1, start + 9, start + 10);
    }
  }
  // Punto del lomo, en medidas de la malla (para los brillos de ojos y bocas).
  const point = (x, y) => [x, -y, height((x - x0) / sw, (y - y0) / sh) + (lift(x, y) || 0)];
  return (G3.mesh[key] = { vao: bodyUpload(v, ix), n: ix.length, wing: def.wing || null, low: def.round ? 0 : 1, point });
}

// El quirquincho hecho bolita: una esfera que rueda sobre su eje X, con la banda
// del medio del caparazón dándole la vuelta. El pedazo de dibujo va y vuelve en
// espejo, así no se nota dónde empalma.
function ballMesh(src, x0, x1, y0, y1, r) {
  if (!texData[src] && !sprites[src]) return null;
  const v = [];
  const ix = [];
  const A = 32;
  const B = 16;
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
    const w = (i / A) * TAU;
    const q = (j / B - 0.5) * Math.PI;
    const n = [Math.sin(q), Math.cos(q) * Math.cos(w), Math.cos(q) * Math.sin(w)];
    const turn = ((i / A) * 4) % 2;
    v.push(n[0] * r, n[1] * r, n[2] * r, n[0], n[1], n[2], lerp(x0, x1, (Math.sin(q) + 1) / 2), lerp(y0, y1, turn > 1 ? 2 - turn : turn));
    const a = j * (A + 1) + i;
    if (i < A && j < B) ix.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2);
  }
  return { vao: bodyUpload(v, ix), n: ix.length, wing: null, low: 0, point: (x, y) => [x, -y, r] };
}

function bodyUpload(v, ix) {
  const gl = G3.gl;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  [3, 3, 2].reduce((off, size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, off);
    return off + size * 4;
  }, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return vao;
}

// ---------- Postura ----------
const vturn = (v, axis, ang) => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return vadd(vadd(vmul(v, c), vmul(vcross(axis, v), s)), vmul(axis, vdot(axis, v) * (1 - c)));
};

// Un cuerpo va acostado sobre el suelo del mundo. Si la cámara lo agarra casi de
// canto se inclina para mostrar el lomo, hasta que se lo vea desde "min" radianes.
// De punta a cola se inclina muy poco, para que nunca parezca parado; de costado
// puede más: es como recostarse en una curva.
// Donde el mundo dobla, los ejes del suelo no están en escuadra: se los endereza
// para que el cuerpo no salga torcido.
function lieDown(g, min, nose = 0.3, side = 0.75) {
  const T = vnorm(vmad(g.T, g.F, -vdot(g.T, g.F)));
  const f = { p: g.p, T, F: g.F, N: vcross(g.F, T) };
  const v = vnorm(vsub(G3.cam.eye, f.p));
  const c = clamp(vdot(v, f.N), -1, 1);
  const need = clamp((min - Math.asin(c)) * 0.75, 0, 1);
  const flat = vmad(v, f.N, -c);
  if (need < 0.001 || vlen(flat) < 1e-3) return { r: f.T, u: f.F, n: f.N };
  const a = vmul(vnorm(vcross(f.N, flat)), need);
  const turn = vadd(vmul(f.T, clamp(vdot(a, f.T), -nose, nose)), vmul(f.F, clamp(vdot(a, f.F), -side, side)));
  const tilt = vlen(turn);
  if (tilt < 0.001) return { r: f.T, u: f.F, n: f.N };
  const axis = vmul(turn, 1 / tilt);
  return { r: vturn(f.T, axis, tilt), u: vturn(f.F, axis, tilt), n: vturn(f.N, axis, tilt) };
}

// Gira una postura: rumbo (como el "rot" de los dibujos planos), alabeo y cabeceo.
function turnPose(o, rot = 0, roll = 0, pitch = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  let r = vadd(vmul(o.r, c), vmul(o.u, -s));
  let u = vadd(vmul(o.r, s), vmul(o.u, c));
  let n = o.n;
  if (pitch) {
    u = vturn(u, r, pitch);
    n = vturn(n, r, pitch);
  }
  if (roll) {
    r = vturn(r, u, roll);
    n = vturn(n, u, roll);
  }
  return { r, u, n };
}

// Punto del lomo ya ubicado en el mundo. "x" e "y" van como en el dibujo (y para abajo).
function bodyPoint(key, p, o, size, x, y, out = 0) {
  const m = g3BodyMesh(bodyBase(key));
  const [a, b, c] = m ? m.point(x, y) : [x, -y, 0];
  return vadd(p, vadd(vmul(o.r, a * size), vadd(vmul(o.u, b * size), vmul(o.n, c * size + out))));
}

// Anota un cuerpo para este cuadro. Si no tiene malla se dibuja como antes, plano.
function g3Body(key, p, o, size, { sx = 1, thick = 1, alpha = 1, white = 0, tint = null, rim = null, beat = 0, form = bodyBase(key) } = {}) {
  if (alpha < 0.02 || size <= 0) return;
  const mesh = g3BodyMesh(form);
  const tex = mesh && g3Texture(key);
  if (!tex) {
    g3Sprite(key, p, o.r, o.u, size, 0, sx, 1, alpha, white, tint);
    return;
  }
  const w = mesh.wing;
  G3.bodies.push({ mesh, tex, p, o, size, sx, thick, alpha, white, tint, rim, wing: w ? [w[0], w[1] * Math.sin(beat * w[2] * TAU) + w[1] * 0.25] : [9, 0] });
}

// ---------- En la placa ----------
const VS_BODY = `${GLSL_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uVP; uniform vec3 uO,uR,uU,uN,uEye,uS; uniform vec2 uWing; uniform float uLow; out vec3 vN,vP; out vec2 vU; out float vDist,vLow;
void main(){ vec3 p=aP,n=aN; vLow=n.z<0.?uLow:0.; float q=abs(p.x)-uWing.x;
  if(q>0.){ float g=p.x<0.?-1.:1.,w=uWing.y*(1.+q*1.2),c=cos(w),s=sin(w); p.x=g*(uWing.x+q*c-p.z*s); p.z=q*s+p.z*c; n=vec3(n.x*c-g*n.z*s,n.y,g*n.x*s+n.z*c); }
  p*=uS; n/=uS; vP=uO+uR*p.x+uU*p.y+uN*p.z; vN=uR*n.x+uU*n.y+uN*n.z; vU=aU; vDist=length(vP-uEye); gl_Position=uVP*vec4(vP,1.); }`;
const FS_BODY = `${GLSL_COMMON}
in vec3 vN,vP; in vec2 vU; in float vDist,vLow; out vec4 o; uniform sampler2D uTex; uniform vec3 uSun,uFog,uEye,uRim,uTint; uniform float uFogD,uAlpha,uWhite;
void main(){ vec4 t=texture(uTex,vU); float a=clamp((t.a-.5)/max(fwidth(t.a),.001)+.5,0.,1.);
  if(a<.05) discard;
  vec4 b=texture(uTex,vU,4.); t=mix(t,b,vLow); // la panza no repite los adornos del lomo: solo el color
  vec3 c=t.rgb/max(t.a,.05)*uTint; vec3 N=normalize(vN),V=normalize(uEye-vP);
  float d=dot(N,uSun); c*=.5+.58*max(d,0.)+.12*max(-d,0.);
  c+=vec3(1.,.96,.88)*pow(max(dot(reflect(-uSun,N),V),0.),22.)*.16;
  float hot=max(c.r,max(c.g,c.b)); c+=c*smoothstep(.7,1.,hot)*.12; // ojos y motores, encendidos
  c+=uRim*pow(1.-clamp(dot(N,V),0.,1.),2.5)*(.6-.4*vLow);
  c=mix(c,vec3(1.),uWhite); c=mix(c,uFog,1.-exp(-pow(vDist/uFogD,2.2)));
  o=vec4(c,a*uAlpha); }`;

function g3DrawBodies(VP, sc) {
  if (!G3.bodies.length) return;
  const gl = G3.gl;
  const P = G3.prog.body;
  gl.useProgram(P.p);
  gl.uniformMatrix4fv(P.u.uVP, false, VP);
  gl.uniform3fv(P.u.uEye, G3.cam.eye);
  gl.uniform3fv(P.u.uFog, sc.fog);
  gl.uniform1f(P.u.uFogD, sc.fogD);
  gl.uniform1i(P.u.uTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  // La transparencia del borde se reparte entre las muestras: contorno suave sin ordenar nada.
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  for (const b of G3.bodies) {
    gl.bindTexture(gl.TEXTURE_2D, b.tex);
    gl.uniform3fv(P.u.uO, b.p);
    gl.uniform3fv(P.u.uR, b.o.r);
    gl.uniform3fv(P.u.uU, b.o.u);
    gl.uniform3fv(P.u.uN, b.o.n);
    gl.uniform3f(P.u.uS, b.size * b.sx, b.size, b.size * Math.max(0.02, b.thick));
    gl.uniform2fv(P.u.uWing, b.wing);
    gl.uniform1f(P.u.uLow, b.mesh.low);
    // La luz acompaña al cuerpo: en el techo del túnel también se lo tiene que ver bien.
    gl.uniform3fv(P.u.uSun, vnorm(vadd(vmul(sc.sun, 0.55), vmad(b.o.n, b.o.r, 0.12))));
    gl.uniform3fv(P.u.uTint, b.tint || [1, 1, 1]);
    gl.uniform3fv(P.u.uRim, b.rim || vmul(sc.rim, 0.5));
    gl.uniform1f(P.u.uAlpha, b.alpha);
    gl.uniform1f(P.u.uWhite, b.white);
    gl.bindVertexArray(b.mesh.vao);
    gl.drawElements(gl.TRIANGLES, b.mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  gl.bindVertexArray(null);
}
