"use strict";
// Motor 3D chiquito (WebGL2, sin librerías) para los mundos 2.5D.
//
// La idea central es una sola función, "warp": el mapa es una lámina plana que
// se puede curvar. Con curvatura 0 es el piso de siempre; curvada hacia abajo
// se cierra en un cilindro y se vuela por afuera; curvada hacia arriba se
// cierra en un túnel y se vuela por adentro. Todo (piso, naves, balas, raíces)
// se ubica con la misma función, así acompaña la deformación.
//
// Además del cilindro hay otras formas (G3.shape), todas partiendo del plano:
//   1  quebrada: fondo plano, paredes que se levantan y un camino que dobla
//   3  planeta: la lámina se cierra en las dos direcciones
//   4  embudo: el túnel, pero más ancho cuanto más lejos (la caldera)
//
// Coordenadas del mundo cilíndrico:
//   d   ángulo alrededor del cilindro respecto de la cámara (-PI..PI)
//   h   altura sobre el suelo
//   z   distancia hacia adelante (en las mismas unidades del juego: píxeles lógicos)
//
// Se dibuja en un lienzo propio que después se copia al lienzo del juego.

const G3 = {
  ok: false, gl: null, canvas: null, w: 0, h: 0, scale: 1, tex: {}, prog: {}, mesh: {}, bodies: [],
  // Deformación actual (la escribe cilindro.js en cada cuadro).
  L: 480, roll: 0, k: 0, bendX: 0, bendY: 0, shape: { mode: 0, M: [0, 0, 0, 0], P: [0, 1, 0, 0] },
  cam: { eye: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], tan: 0.5 },
  frameMs: 16, slowT: 0, adaptT: 0, rest: 0, trial: null,
  steps: [0.65, 0.45] // a cuánto baja la resolución si no llega a dibujar fluido (la app del celular tiene los suyos)
};

// ---------- Vectores ----------
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vmad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
const vnorm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// M y P, según la forma:
//   quebrada  M = [medio ancho del fondo, radio de la curva, inclinación de la pared, cuánto sube y baja]
//             P = [camino recorrido, sentido (1 o -1), cuánto dobla, z donde va derecho]
//             Con la inclinación negativa las paredes caen en vez de subir: es una cuesta.
//   planeta   M = [curvatura = 1 / radio] (negativa: se vuela por adentro de la esfera)
//   embudo    M = [cuánto se abre por unidad de distancia]
const G3_FLAT = { mode: 0, M: [0, 0, 0, 0], P: [0, 1, 0, 0] };
const meander = (w) => Math.sin(w * 0.0031) + 0.55 * Math.sin(w * 0.0017 + 1.3);
const meanderD = (w) => 0.0031 * Math.cos(w * 0.0031) + 0.000935 * Math.cos(w * 0.0017 + 1.3);

function g3SetWarp(L, roll, bendX, bendY, shape = null) {
  G3.shape = shape || G3_FLAT;
  G3.L = L;
  G3.roll = roll;
  G3.k = (roll * Math.PI) / L;
  G3.bendX = bendX;
  G3.bendY = bendY;
}

// Punto del mundo + direcciones locales: tangente (T), hacia arriba del suelo
// (N) y hacia adelante (F).
function g3Frame(d, h, z) {
  const k = G3.k;
  const s = (d * G3.L) / Math.PI;
  const t = s * k;
  const st = Math.sin(t);
  const ct = Math.cos(t);
  let x = s;
  let y = -0.5 * s * s * k;
  if (Math.abs(k) > 1e-6) {
    const m = Math.sin(t / 2);
    x = st / k;
    y = (-2 * m * m) / k;
  }
  const bx = G3.bendX;
  const by = G3.bendY;
  const { mode, M, P } = G3.shape;
  if (mode === 1) {
    const [w, R, tilt, rise] = M;
    const F = Math.abs(tilt);
    const v = tilt < 0 ? -1 : 1;
    const q = Math.abs(s);
    const g = s < 0 ? -1 : 1;
    const A = clamp((q - w) / R, 0, F);
    const l = Math.max(0, q - w - R * F);
    const X = Math.min(q, w) + R * Math.sin(A) + l * Math.cos(F);
    const N = [-g * v * Math.sin(A), Math.cos(A), 0];
    const w0 = P[0] + P[1] * P[3];
    const wz = P[0] + P[1] * z;
    const mx = P[2] * (meander(wz) - meander(w0) - P[1] * meanderD(w0) * (z - P[3]));
    const u0 = w0 + 900;
    const uz = wz + 900;
    const dz = z - P[3];
    const Y = v * (R * (1 - Math.cos(A)) + l * Math.sin(F)) + rise * (meander(uz) - meander(u0) - P[1] * meanderD(u0) * dz) + by * dz * dz;
    return { p: [g * X + N[0] * h + mx, Y + N[1] * h, z], T: [Math.cos(A), g * v * Math.sin(A), 0], N, F: vnorm([P[2] * P[1] * (meanderD(wz) - meanderD(w0)), rise * P[1] * (meanderD(uz) - meanderD(u0)) + 2 * by * dz, 1]) };
  }
  if (mode === 3) {
    const c = M[0];
    const al = s * c;
    const be = z * c;
    const sa = Math.sin(al);
    const ca = Math.cos(al);
    const sb = Math.sin(be);
    const cb = Math.cos(be);
    const N = [sa, ca * cb, ca * sb];
    const ha = Math.sin(al / 2);
    const hb = Math.sin(be / 2);
    return { p: [sa / c + N[0] * h, (-2 * (ha * ha + ca * hb * hb)) / c + N[1] * h, (ca * sb) / c + N[2] * h], T: [ca, -sa * cb, -sa * sb], N, F: [0, -sb, cb] };
  }
  if (mode === 4) {
    const g = 1 + M[0] * Math.max(0, z + 300);
    const cy = G3.L / Math.PI;
    return { p: [(x + st * h) * g, cy + (y + ct * h - cy) * g, z], T: [ct, -st, 0], N: [st, ct, 0], F: [0, 0, 1] };
  }
  return {
    p: [x + st * h + bx * z * z, y + ct * h + by * z * z, z],
    T: [ct, -st, 0],
    N: [st, ct, 0],
    F: vnorm([2 * bx * z, 2 * by * z, 1])
  };
}
const g3Warp = (d, h, z) => g3Frame(d, h, z).p;

// Cámara que orbita alrededor de un punto: pitch PI/2 = desde arriba.
function g3SetCamera(focus, pitch, yaw, dist, roll, fov, shakeX = 0, shakeY = 0) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const dir = [Math.sin(yaw), 0, Math.cos(yaw)];
  const f = [dir[0] * cp, -sp, dir[2] * cp];
  let u = [dir[0] * sp, cp, dir[2] * sp];
  let r = vcross(u, f);
  if (roll) {
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    const r2 = vadd(vmul(r, c), vmul(u, s));
    u = vadd(vmul(u, c), vmul(r, -s));
    r = r2;
  }
  let eye = vmad(focus, f, -dist);
  if (shakeX || shakeY) eye = vmad(vmad(eye, r, shakeX), u, shakeY);
  G3.cam = { eye, r, u, f, tan: Math.tan(fov / 2) };
}

// Proyección a la pantalla lógica de 480 x 720. "s" = píxeles por unidad.
function g3Project(p) {
  const c = G3.cam;
  const v = vsub(p, c.eye);
  const z = vdot(v, c.f);
  if (z < 4) return { x: -999, y: -999, s: 0, z, vis: false };
  const s = H / 2 / (z * c.tan);
  return { x: W / 2 + vdot(v, c.r) * s, y: H / 2 - vdot(v, c.u) * s, s, z, vis: true };
}

// ---------- Sombreadores ----------
const GLSL_COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

const GLSL_NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p),hash(p+17.17)); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(7.1,3.7); a*=.5; } return s; }
`;

// El suelo puede usar solo una franja del dibujo, ida y vuelta (uFold), y cambiar
// de piel desde un punto hacia afuera (uAlt: corrimiento, radio, ángulo, z).
const GLSL_SKIN = `
uniform vec4 uFold,uAlt;
float fold(float y,vec2 f){ if(f.y<=0.) return y; float t=mod(y-f.x,2.*f.y); return f.x+(t<f.y?t:2.*f.y-t); }
float skin(vec2 T){ return fold(T.y,uFold.xy); }
float skin2(vec2 T){ return fold(T.y+uAlt.x,uFold.zw); }
`;

const VS_GROUND = `${GLSL_COMMON}
layout(location=0) in vec2 aG;
uniform mat4 uVP; uniform float uL,uK,uRelief,uTexH; uniform vec2 uBend; uniform vec3 uZ; uniform vec4 uUV;
uniform highp int uMode; uniform vec4 uM,uPth; uniform vec2 uFlood; uniform float uTime; uniform vec4 uLane[4];
uniform sampler2D uTex;
out vec2 vT; out vec3 vN,vP; out float vD,vZ,vMud;
const float PI=3.14159265;
${GLSL_SKIN}
float mdr(float w){ return sin(w*.0031)+.55*sin(w*.0017+1.3); }
float mdrD(float w){ return .0031*cos(w*.0031)+.000935*cos(w*.0017+1.3); }
float hgt(vec2 uv,float lod){ vec3 c=textureLod(uTex,uv,lod).rgb; return clamp(dot(c,vec3(.5,.6,.2))*1.7-max(0.,c.r-c.b)*1.3,0.,1.); }
void main(){
  float d=aG.x*PI, z=uZ.x+aG.y*uZ.y-uZ.z;
  vT=vec2(uUV.x+uUV.y*d/PI, uUV.z+uUV.w*z);
  float vy=skin(vT); if(uAlt.y>0. && length(vec2((d-uAlt.z)*uL/PI,z-uAlt.w))<uAlt.y) vy=skin2(vT);
  float h=uRelief>0. ? hgt(vec2(vT.x,vy/uTexH),2.6)*uRelief : 0.;
  // Lenguas de barro o de lava: corren por una calle del suelo (ángulo, medio ancho, frente, fuerza con signo).
  float run=0.;
  for(int i=0;i<4;i++){ vec4 l=uLane[i]; if(l.w==0.) continue;
    float q=abs(mod(d-l.x+PI,2.*PI)-PI)*uL/PI + 9.*sin(z*.03+uTime*7.+float(i)*2.)+5.*sin(z*.083-uTime*11.);
    float along=l.w>0. ? z-l.z : l.z-z;
    run=max(run,(1.-smoothstep(l.y*.45,l.y*1.05,q))*smoothstep(0.,110.,along)*abs(l.w)); }
  h+=run*(26.+9.*sin(z*.05+uTime*13.)+6.*sin(d*23.+uTime*9.));
  float s=d*uL/PI, t=s*uK, st=sin(t), ct=cos(t), m=sin(t*.5);
  vec2 p = abs(uK)<1e-6 ? vec2(s,-.5*s*s*uK) : vec2(st/uK,-2.*m*m/uK);
  vN=vec3(st,ct,0.); p+=vN.xy*h+uBend*z*z;
  vP=vec3(p,z); vD=d; vZ=z; vMud=smoothstep(.12,.4,run);
  if(uMode==1){ float w=uM.x,R=uM.y,F=abs(uM.z),v=uM.z<0.?-1.:1.,q=abs(s),g=s<0.?-1.:1.,A=clamp((q-w)/R,0.,F),l=max(0.,q-w-R*F);
    vN=vec3(-g*v*sin(A),cos(A),0.);
    vP=vec3(g*(min(q,w)+R*sin(A)+l*cos(F)),v*(R*(1.-cos(A))+l*sin(F)),z)+vN*h;
    float w0=uPth.x+uPth.y*uPth.w, dz=z-uPth.w; vP.x+=uPth.z*(mdr(uPth.x+uPth.y*z)-mdr(w0)-uPth.y*mdrD(w0)*dz);
    vP.y+=uM.w*(mdr(uPth.x+uPth.y*z+900.)-mdr(w0+900.)-uPth.y*mdrD(w0+900.)*dz)+uBend.y*dz*dz;
    // Crecida: desde uFlood.x el barro llena la quebrada hasta la altura uFlood.y.
    if(uFlood.y>0.){ float e=z-uFlood.x+30.*sin(d*3.1+uTime*2.3)+20.*sin(d*7.3-uTime*3.7);
      float H=uFlood.y*pow(smoothstep(0.,95.,e),.7)*(1.+.13*sin(z*.024+uTime*5.)+.12*sin(d*6.+z*.013-uTime*4.3)+.07*sin(d*17.+uTime*8.));
      if(e>0. && vP.y<H){ vP.y=H; vN=vec3(0.,1.,0.); vMud=smoothstep(0.,26.,e); } } }
  if(uMode==3){ float c=uM.x,al=s*c,be=z*c,ha=sin(al*.5),hb=sin(be*.5);
    vN=vec3(sin(al),cos(al)*cos(be),cos(al)*sin(be));
    vP=vec3(sin(al),-2.*(ha*ha+cos(al)*hb*hb),cos(al)*sin(be))/c+vN*h; }
  if(uMode==4){ float g=1.+uM.x*max(0.,z+300.); vec2 c0=vec2(0.,uL/PI); vP.xy=c0+(vP.xy-c0)*g; }
  gl_Position=uVP*vec4(vP,1.);
}`;

const FS_GROUND = `${GLSL_COMMON}
in vec2 vT; in vec3 vN,vP; in float vD,vZ,vMud; out vec4 o;
uniform sampler2D uTex; uniform float uTexH,uL,uTime,uGrade,uShade,uRelief,uFogD,uOpen,uVeins,uInside; uniform vec3 uEye,uFog,uRim,uSun,uVan;
uniform vec4 uCrack; uniform vec4 uPulse; uniform vec3 uPulseCol,uG0,uG1; uniform highp int uMode; uniform vec4 uM,uTone;
uniform int uNB; uniform vec4 uB[28]; uniform vec3 uBC[28];
const float PI=3.14159265;
${GLSL_NOISE}
${GLSL_SKIN}
float hgt(vec2 uv,float lod){ vec3 c=textureLod(uTex,uv,lod).rgb; return clamp(dot(c,vec3(.5,.6,.2))*1.7-max(0.,c.r-c.b)*1.3,0.,1.); }
vec3 grade(vec3 c,float s,float b,float k){ float l=dot(c,vec3(.213,.715,.072)); c=clamp(l+(c-l)*s,0.,1.); return clamp((c*b-.5)*k+.5,0.,1.); }
float wrapd(float a){ return mod(a+PI,2.*PI)-PI; }
// Grietas: bordes entre celdas al azar.
float cracks(vec2 p){ vec2 n=floor(p),f=fract(p); float a=9.,b=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 r=g+hash2(n+g)-f; float q=dot(r,r); if(q<a){b=a;a=q;}else if(q<b)b=q; }
  return sqrt(b)-sqrt(a); }
void main(){
  float arc=vD*uL/PI;
  vec2 uv=vec2(vT.x,skin(vT)/uTexH);
  float alt=0., altEdge=0.;
  if(uAlt.y>0.){ float ar=length(vec2((vD-uAlt.z)*uL/PI,vZ-uAlt.w))+90.*(fbm(vT*vec2(16.,.034))-.5);
    alt=1.-smoothstep(uAlt.y-14.,uAlt.y,ar); altEdge=exp(-pow((ar-uAlt.y)/22.,2.)); if(alt>.5) uv.y=skin2(vT)/uTexH; }
  // Borde rasgado de la lámina mientras el cilindro está abierto.
  float edge=1e3;
  if(uOpen>.001){ edge=(1.-abs(vD)/PI)*uL - uOpen*(10.+46.*fbm(vT*vec2(9.,.045))); if(edge<0.) discard; }
  vec3 base=texture(uTex,uv).rgb;
  vec3 c=mix(grade(base,uG0.x,uG0.y,uG0.z), grade(base,uG1.x,uG1.y,uG1.z), uGrade);
  vec3 N=normalize(vN), V=normalize(uEye-vP);
  if(uMode==3 && abs(vZ*uM.x)>PI) discard;
  float low=0.;
  if(uMode==1 && uM.z<0.){
    // Cuesta: las laderas se pierden abajo, en un mar de nubes.
    low=smoothstep(.36,.86,abs(arc)/uL+.22*(fbm(vec2(vT.x*7.,vT.y*.008-uTime*.05))-.5))*uTone.w;
  } else if(uMode==1){
    // Paredes de la quebrada: capas de roca y borde de arriba comido.
    if(vP.y>uM.y*.7 && uL-abs(arc)<14.+70.*fbm(vec2(vT.y*.012,sign(vD)*7.))) discard;
    float wall=smoothstep(.25,.95,abs(N.x));
    float y=vP.y+26.*fbm(vec2(vT.y*.006,vP.y*.01))+10.*fbm(vec2(vP.y,vT.y)*.05);
    float b=fbm(vec2(floor(y/15.)*3.7,2.));
    vec3 st=mix(vec3(.36,.13,.09),vec3(.80,.52,.33),smoothstep(.25,.72,b)); st=mix(st,vec3(.86,.74,.56),step(.66,b)*.7);
    st*=.62+.75*fbm(vec2(vT.y*.05,vP.y*.018)); st*=.75+.35*smoothstep(0.,.25,fract(y/15.));
    c=mix(c,st,wall*.86*uTone.y);
  } else if(uTone.y>.001){
    // Capas del volcán, a lo largo de la caída.
    float y=vT.y+50.*fbm(vec2(vT.x*9.,vT.y*.01)); float b=fbm(vec2(floor(y/46.)*2.3,5.));
    c*=mix(1.,(.72+.75*b)*(.8+.3*smoothstep(0.,.18,fract(y/46.))),uTone.y);
  }
  vec3 hotRun=vec3(0.);
  vec3 face=cross(dFdx(vP),dFdy(vP)); // afuera del if: en el borde del barro las derivadas no están definidas
  if(vMud>.01){
    // Barro (o lava, si uTone.z lo dice): remolinos, espuma en el frente y en las crestas.
    vec3 n=face/max(length(face),1e-9); if(dot(n,V)<0.) n=-n; N=normalize(mix(N,n,vMud*.8));
    vec2 q=vec2(arc*.017,vT.y*.007+vP.y*.012); float w=fbm(q*1.7+vec2(uTime*.35,-uTime*.6)); float a=fbm(q*2.2+w*2.4-vec2(0.,uTime*1.1));
    float foam=smoothstep(.55,.7,a)*.7+smoothstep(.3,.7,fbm(vec2(arc*.05,vP.y*.05-uTime*1.6)))*(1.-abs(n.y))*.75;
    vec3 run=mix(vec3(.17,.08,.042),vec3(.50,.29,.16),smoothstep(.2,.75,a))+vec3(.5,.4,.29)*foam;
    if(uMode==3) run=mix(vec3(.02,.16,.21),vec3(.16,.56,.62),smoothstep(.2,.75,a))+vec3(.72,.8,.82)*foam; // en las lagunas es agua
    c=mix(c,run,vMud*(1.-uTone.z));
    // Lava: costra oscura que se parte y deja ver lo que arde.
    float k=fbm(vec2(arc*.045,vT.y*.011-uTime*1.3)+w*1.5), br=1.-smoothstep(.0,.16,abs(k-.5)), hot=smoothstep(.42,.72,a);
    c=mix(c,vec3(.10,.03,.02),vMud*uTone.z); hotRun=vMud*uTone.z*(vec3(.42,.07,.01)+vec3(.95,.27,.03)*hot+vec3(.75,.42,.08)*br*(.35+hot)); }
  c*=uTone.x;
  float dist=length(uEye-vP);
  // Relieve: luz de costado sobre la copa de los árboles.
  if(uRelief>0.){
    float e=.006; float lod=1.6;
    float gx=hgt(uv+vec2(e,0),lod)-hgt(uv-vec2(e,0),lod);
    float gy=hgt(uv+vec2(0,e*480./uTexH),lod)-hgt(uv-vec2(0,e*480./uTexH),lod);
    c*=1.+clamp((gx*.9+gy*1.1)*1.7,-.45,.6)*uShade*min(1.,uRelief*.12);
  }
  if(uMode==3 && uM.x<0.){
    // Las lagunas brillan: líneas de luz que se cruzan sobre lo que en el dibujo es celeste.
    vec2 q=vec2(vT.x*480.,vT.y); float w=smoothstep(.05,.17,base.b-base.r)*uShade;
    c+=vec3(.55,.85,.9)*w*pow(1.-abs(vnoise(q*.10+vec2(uTime*.5,uTime*.3))-vnoise(q*.12-vec2(uTime*.4,uTime*.55))),16.)*.55;
  }
  float sun=dot(N,uSun);
  c*=mix(1.,mix(.42+.75*max(sun,0.),.84+.2*sun,uInside),uShade);
  // Grietas de luz.
  float gl=0.;
  if(uCrack.w>.001){
    vec2 q=vec2(vT.x*480.,vT.y); q+=26.*vec2(fbm(q*.021)-.5,fbm(q*.021+40.)-.5)*2.;
    float r=length(vec2(arc-uCrack.x*uL/PI,vZ-uCrack.y));
    float in1=1.-smoothstep(uCrack.z*.72,uCrack.z,r+60.*(fbm(q*.02)-.5));
    float k1=(1.-smoothstep(.0,.05,cracks(q/104.)))*(.35+.95*fbm(q*.012+3.));
    float k2=(1.-smoothstep(.0,.045,cracks(q/37.+9.)))*.7*smoothstep(.45,.75,fbm(q*.017));
    gl=(k1+k2)*in1*uCrack.w;
    c*=1.-.6*in1*min(1.,(k1+k2)*2.)*min(uCrack.w,1.);
  }
  if(uVeins>.001){
    vec2 q=vec2(vT.x*480.,vT.y); q+=34.*vec2(fbm(q*.024)-.5,fbm(q*.024+40.)-.5)*2.;
    float w=pow(.5+.5*sin(vT.y*.012+uTime*3.2),6.);
    float m=smoothstep(.42,.72,fbm(q*.011+5.));
    gl+=(1.-smoothstep(.0,.032,cracks(q/84.)))*uVeins*m*(.3+1.2*w);
  }
  vec3 gcol=mix(mix(vec3(.30,.95,1.),vec3(.78,.42,1.),fbm(vT*vec2(5.,.02)+uTime*.12)),vec3(1.9,.62,.12),uTone.z);
  // Sombras y luces de lo que vuela encima.
  vec3 add=vec3(0.); float sh=0.;
  for(int i=0;i<uNB;i++){ vec4 b=uB[i]; vec2 q=vec2(wrapd(vD-b.x)*uL/PI,vZ-b.y); float f=exp(-dot(q,q)/(b.z*b.z))*b.w;
    if(uBC[i].x<0.) sh=max(sh,f); else add+=uBC[i]*f; }
  if(uMode==3) add/=1.+1.9*max(add.r,max(add.g,add.b)); // la sal es clara: que las luces no la quemen
  c*=1.-sh;
  c+=c*add*2.4+add*.16;
  // Onda que recorre el suelo.
  if(uPulse.w>.001){ float r=length(vec2(wrapd(vD-uPulse.x)*uL/PI,vZ-uPulse.y)); float f=exp(-pow((r-uPulse.z)/46.,2.))*uPulse.w; c+=uPulseCol*f*(.45+c*2.); }
  c+=gcol*gl*1.25;
  c+=mix(vec3(.75,.95,1.),vec3(1.8,.7,.2),uTone.z)*altEdge*.8;
  c+=hotRun;
  if(uOpen>.001) c+=gcol*exp(-edge/9.)*1.3*min(1.,uOpen*3.);
  // Atmósfera en el borde del cilindro.
  float fr=pow(1.-abs(dot(N,V)),3.);
  c+=uRim*fr*uShade*(uInside>.5?.18:.95);
  float fog=1.-exp(-pow(dist/uFogD,2.2));
  c=mix(c,uFog+vec3(1.,.82,.5)*pow(max(dot(-V,uVan),0.),60.)*.35*(1.-uInside),max(fog,low));
  o=vec4(c,1.);
}`;

const VS_FULL = `${GLSL_COMMON}
out vec2 vQ; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vQ=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;

// Cielo de tormenta alrededor del cilindro.
const FS_SKY = `${GLSL_COMMON}
in vec2 vQ; out vec4 o; uniform vec3 uR,uU,uF,uFog,uDeep,uVan; uniform vec2 uTan; uniform float uTime,uSpin,uInside,uSea; uniform vec4 uFlash;
${GLSL_NOISE}
void main(){
  vec2 q=vQ*2.-1.; vec3 d=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);
  float fw=max(dot(d,uVan),0.);
  vec2 a=vec2(atan(d.x,d.y)+uSpin, d.z);
  vec2 p=d.xy/(abs(d.z)+.42); float cs=cos(uSpin),sn=sin(uSpin); p=mat2(cs,-sn,sn,cs)*p;
  float w=fbm(p*2.1+vec2(uTime*.05,0.)); float f=fbm(p*3.+w*1.9+vec2(-uTime*.035,uTime*.02));
  vec3 c=mix(uDeep,uDeep*2.6+vec3(.02,.05,.07),smoothstep(.28,.8,f));
  c+=vec3(.16,.09,.26)*smoothstep(.5,.95,w)*.8;
  // Estrellas entre las nubes.
  vec2 g=p*46.; vec2 id=floor(g); float s=hash(id); vec2 sp=fract(g)-.5-(hash2(id+3.)-.5)*.6;
  c+=vec3(.75,.95,1.)*step(.955,s)*exp(-dot(sp,sp)*90.)*(1.-smoothstep(.32,.62,f))*(.6+.4*sin(uTime*3.+s*90.));
  // Relámpago que ilumina las nubes desde adentro.
  float fl=uFlash.w*exp(-(1.-max(dot(d,uFlash.xyz),0.))*5.);
  c+=vec3(.62,.85,1.)*fl*(.25+1.5*f*f);
  // De día (el lomo de las Yungas y la cuesta): celeste arriba y un mar de nubes más abajo del horizonte.
  if(uSea>0.){
    vec3 day=mix(uFog*.92,vec3(.13,.29,.47),smoothstep(-.03,.3,d.y))+uFog*.42*smoothstep(.42,.8,f)*smoothstep(-.1,.25,d.y);
    float z=1./max(.05,.04-d.y); vec2 m=vec2(d.x,d.z)*z*.9; float b=fbm(m*1.4+vec2(uTime*.04,-uTime*.22));
    day=mix(day,uFog*(.62+.6*b),smoothstep(.03,-.12,d.y));
    c=mix(c,day,uSea); }
  // Resplandor en el punto de fuga.
  c=mix(c,uFog,clamp(pow(fw,7.)*.92,0.,1.)*(1.-.5*uSea));
  c+=vec3(1.,.82,.5)*pow(fw,60.)*.35*(1.-uInside);
  o=vec4(c,1.);
}`;

const VS_QUAD = `${GLSL_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aC; layout(location=3) in vec2 aX;
uniform mat4 uVP; uniform vec3 uEye; out vec2 vU; out vec4 vC; out vec2 vX; out float vDist;
void main(){ vU=aU; vC=aC; vX=aX; vDist=length(aP-uEye); gl_Position=uVP*vec4(aP,1.); }`;
const FS_QUAD = `${GLSL_COMMON}
in vec2 vU; in vec4 vC; in vec2 vX; in float vDist; out vec4 o; uniform sampler2D uTex; uniform vec3 uFog; uniform float uFogD,uAdd;
void main(){ vec4 t=texture(uTex,vU);
  float fog=(1.-exp(-pow(vDist/uFogD,2.2)))*vX.y;
  if(uAdd>.5){ o=vec4(t.rgb*vC.rgb*vC.a*(1.-fog),0.); return; }
  if(t.a<.02) discard;
  vec3 c=t.rgb*vC.rgb; c=mix(c,vec3(t.a),vX.x); c=mix(c,uFog*t.a,fog);
  o=vec4(c,t.a)*vC.a; }`;

const VS_SOLID = `${GLSL_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aE;
uniform mat4 uVP; uniform vec3 uEye; out vec3 vN,vC,vP; out float vE,vDist;
void main(){ vN=aN; vC=aC; vE=aE; vP=aP; vDist=length(aP-uEye); gl_Position=uVP*vec4(aP,1.); }`;
const FS_SOLID = `${GLSL_COMMON}
in vec3 vN,vC,vP; in float vE,vDist; out vec4 o; uniform vec3 uSun,uFog,uEye,uRim; uniform float uFogD;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.) N=-N;
  float l=.36+.8*max(dot(N,uSun),0.); float sp=pow(max(dot(reflect(-uSun,N),V),0.),18.)*.35;
  vec3 c=vC*l+sp*vec3(.8,.95,1.); c+=uRim*pow(1.-max(dot(N,V),0.),3.)*.55; c=mix(c,vC*1.6,vE);
  float fog=(1.-exp(-pow(vDist/uFogD,2.2)))*(1.-vE*.35); o=vec4(mix(c,uFog,fog),1.); }`;

const FS_BRIGHT = `${GLSL_COMMON}
in vec2 vQ; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx;
void main(){ vec3 c=vec3(0.); for(int j=0;j<2;j++)for(int i=0;i<2;i++) c+=texture(uTex,vQ+(vec2(i,j)-.5)*uPx*2.).rgb; c*=.25;
  float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.62,1.,l),1.); }`;
const FS_BLUR = `${GLSL_COMMON}
in vec2 vQ; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){ vec3 c=texture(uTex,vQ).rgb*.227; vec2 a=uDir*1.385,b=uDir*3.231;
  c+=(texture(uTex,vQ+a).rgb+texture(uTex,vQ-a).rgb)*.316; c+=(texture(uTex,vQ+b).rgb+texture(uTex,vQ-b).rgb)*.0703; o=vec4(c,1.); }`;
const FS_FINAL = `${GLSL_COMMON}
in vec2 vQ; out vec4 o; uniform sampler2D uTex,uB1,uB2; uniform float uBloom,uRadial,uWhite,uAb; uniform vec2 uC; uniform vec3 uWCol;
void main(){ vec2 d=vQ-uC; vec3 c;
  if(uAb>.0005){ float k=dot(d,d)*uAb; c=vec3(texture(uTex,vQ-d*k).r,texture(uTex,vQ).g,texture(uTex,vQ+d*k).b); } else c=texture(uTex,vQ).rgb;
  if(uRadial>.001){ vec3 s=c; float n=1.; for(int i=1;i<10;i++){ float t=float(i)/10.; s+=texture(uTex,vQ-d*uRadial*t).rgb*(1.-t*.6); n+=1.-t*.6; }
    c=mix(c,s/n,smoothstep(.04,.38,length(d))); }
  c+=(texture(uB1,vQ).rgb*.75+texture(uB2,vQ).rgb*.85)*uBloom;
  o=vec4(mix(c,uWCol,uWhite),1.); }`;

// ---------- Inicio ----------
function g3Compile(vs, fs) {
  const gl = G3.gl;
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

const G3_MAXQ = 4000;
const G3_MAXS = 90000; // vértices de sólidos por cuadro
const q3 = { v: new Float32Array(G3_MAXQ * 44), n: 0, tex: new Array(G3_MAXQ), depth: new Float32Array(G3_MAXQ), add: new Uint8Array(G3_MAXQ), idx: new Uint16Array(G3_MAXQ * 6) };
const s3 = { v: new Float32Array(G3_MAXS * 10), n: 0 };
const b3 = { p: new Float32Array(28 * 4), c: new Float32Array(28 * 3), n: 0 };
const G3_COLS = 144;
const G3_ROWS = 300;

function g3Init() {
  if (G3.gl) return G3.ok;
  const canvasEl = document.createElement("canvas");
  let gl = null;
  try {
    gl = canvasEl.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  } catch (e) {
    gl = null;
  }
  if (!gl) return false;
  G3.gl = gl;
  G3.canvas = canvasEl;
  canvasEl.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    G3.ok = false;
  });
  try {
    G3.prog = {
      ground: g3Compile(VS_GROUND, FS_GROUND), sky: g3Compile(VS_FULL, FS_SKY),
      quad: g3Compile(VS_QUAD, FS_QUAD), solid: g3Compile(VS_SOLID, FS_SOLID), body: g3Compile(VS_BODY, FS_BODY),
      bright: g3Compile(VS_FULL, FS_BRIGHT), blur: g3Compile(VS_FULL, FS_BLUR), final: g3Compile(VS_FULL, FS_FINAL)
    };
  } catch (e) {
    console.warn("3D no disponible:", e.message);
    return false;
  }
  // Malla del suelo.
  const g = new Float32Array((G3_COLS + 1) * (G3_ROWS + 1) * 2);
  let n = 0;
  for (let j = 0; j <= G3_ROWS; j++) for (let i = 0; i <= G3_COLS; i++) {
    g[n++] = (i / G3_COLS) * 2 - 1;
    g[n++] = j / G3_ROWS;
  }
  const ix = new Uint32Array(G3_COLS * G3_ROWS * 6);
  n = 0;
  for (let j = 0; j < G3_ROWS; j++) for (let i = 0; i < G3_COLS; i++) {
    const a = j * (G3_COLS + 1) + i;
    const b = a + G3_COLS + 1;
    ix[n++] = a; ix[n++] = b; ix[n++] = a + 1;
    ix[n++] = a + 1; ix[n++] = b; ix[n++] = b + 1;
  }
  const buf = (target, data, usage) => {
    const x = gl.createBuffer();
    gl.bindBuffer(target, x);
    gl.bufferData(target, data, usage);
    return x;
  };
  const vao = (fn) => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    fn();
    gl.bindVertexArray(null);
    return v;
  };
  G3.vaoGround = vao(() => {
    buf(gl.ARRAY_BUFFER, g, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buf(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  });
  const attribs = (sizes) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    sizes.forEach((s, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride, off);
      off += s * 4;
    });
  };
  G3.vaoQuad = vao(() => {
    G3.vbQuad = buf(gl.ARRAY_BUFFER, q3.v.byteLength, gl.DYNAMIC_DRAW);
    attribs([3, 2, 4, 2]);
    G3.ibQuad = buf(gl.ELEMENT_ARRAY_BUFFER, q3.idx.byteLength, gl.DYNAMIC_DRAW);
  });
  G3.vaoSolid = vao(() => {
    G3.vbSolid = buf(gl.ARRAY_BUFFER, s3.v.byteLength, gl.DYNAMIC_DRAW);
    attribs([3, 3, 3, 1]);
  });
  G3.vaoFull = gl.createVertexArray();
  G3.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  g3InitTextures();
  G3.ok = true;
  return true;
}

// Con doble clic (file://) el navegador no deja mandar a la placa imágenes
// leídas del disco: se usan las copias que vienen dentro de texturas3d*.js
// (se cargan una atrás de otra, en el orden de las pantallas).
const TEX_FROM_DATA = location.protocol === "file:" || new URLSearchParams(location.search).has("texdatos");
const texData = {};
function g3LoadTextureData(onReady) {
  if (!TEX_FROM_DATA) {
    // Servido por http alcanza con las imágenes que ya cargó el juego (más la cabeza grande).
    const img = new Image();
    img.onload = () => {
      texData.serpCabeza = img;
      onReady();
    };
    img.onerror = () => onReady();
    img.src = "assets-opt/serpCabeza.webp";
    return;
  }
  const files = ["", "-yungas2", "-yungas3", "-valles", "-valles2", "-valles3", "-puna", "-puna2", "-puna3"].map((n) => `texturas3d${n}.js`);
  const next = () => {
    if (files.length) g3LoadDataFile(files.shift(), (ok) => {
      onReady(ok);
      next();
    });
  };
  next();
}

function g3LoadDataFile(file, onReady) {
  const script = document.createElement("script");
  script.src = `assets-opt/${file}`;
  script.onload = () => {
    const entries = Object.entries(window.TEXTURAS_3D || {});
    let left = entries.length;
    for (const [key, url] of entries) {
      const img = new Image();
      img.onload = img.onerror = () => {
        if (img.naturalWidth) texData[key] = img;
        if (--left === 0) onReady();
      };
      img.src = url;
    }
    window.TEXTURAS_3D = null;
  };
  script.onerror = () => onReady(false);
  document.head.appendChild(script);
}

function g3Upload(src, mirror = false) {
  const gl = G3.gl;
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  let img = src;
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const w = src.naturalWidth || src.width;
  const h = src.naturalHeight || src.height;
  if (h > max) {
    img = document.createElement("canvas");
    img.width = w;
    img.height = max;
    img.getContext("2d").drawImage(src, 0, 0, w, max);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const wrap = mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (G3.aniso) gl.texParameterf(gl.TEXTURE_2D, G3.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}

function g3Texture(key, mirror = false) {
  if (G3.tex[key]) return G3.tex[key];
  const spr = sprites[key];
  const src = texData[key] || (spr && spr.img);
  if (!src) return null;
  G3.tex[key] = g3Upload(src, mirror);
  return G3.tex[key];
}

// Saca de la placa una imagen que ya no se usa (los fondos ocupan mucho).
function g3Forget(key) {
  if (!G3.tex[key]) return;
  G3.gl.deleteTexture(G3.tex[key]);
  delete G3.tex[key];
}

function g3InitTextures() {
  const make = (fn, size = 128) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    fn(c.getContext("2d"), size);
    return g3Upload(c);
  };
  const radial = (stops) => (x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (const [p, a] of stops) g.addColorStop(p, `rgba(255,255,255,${a})`);
    x.fillStyle = g;
    x.fillRect(0, 0, n, n);
  };
  G3.tex.$glow = make(radial([[0, 1], [0.18, 0.66], [0.45, 0.2], [0.75, 0.04], [1, 0]]));
  G3.tex.$puff = make(radial([[0, 0.9], [0.5, 0.6], [1, 0]]));
  G3.tex.$ring = make(radial([[0, 0], [0.78, 0], [0.9, 1], [1, 0]]), 256);
}

// ---------- Lo que se va sumando en cada cuadro ----------
function g3Begin() {
  q3.n = 0;
  s3.n = 0;
  b3.n = 0;
  G3.bodies.length = 0;
}

// Sombra (color null) o luz sobre el suelo.
function g3Blob(d, z, radius, strength, color = null) {
  if (b3.n >= 28 || strength <= 0.01) return;
  const i = b3.n++;
  b3.p.set([d, z, radius, strength], i * 4);
  b3.c.set(color || [-1, 0, 0], i * 3);
}

function g3Quad(tex, corners, uv, color, white, fog, additive) {
  if (!tex || q3.n >= G3_MAXQ) return;
  const i = q3.n++;
  const v = q3.v;
  let o = i * 44;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let k = 0; k < 4; k++) {
    const p = corners[k];
    cx += p[0]; cy += p[1]; cz += p[2];
    v[o++] = p[0]; v[o++] = p[1]; v[o++] = p[2];
    v[o++] = uv[k * 2]; v[o++] = uv[k * 2 + 1];
    v[o++] = color[0]; v[o++] = color[1]; v[o++] = color[2]; v[o++] = color[3];
    v[o++] = white; v[o++] = fog;
  }
  const e = G3.cam.eye;
  const f = G3.cam.f;
  q3.depth[i] = (cx / 4 - e[0]) * f[0] + (cy / 4 - e[1]) * f[1] + (cz / 4 - e[2]) * f[2];
  q3.tex[i] = tex;
  q3.add[i] = additive ? 1 : 0;
}
const UV_FULL = [0, 0, 1, 0, 1, 1, 0, 1];

// Sprite apoyado en un plano (right, up). Mismo tamaño y recorte que drawSpr.
function g3Sprite(key, p, right, up, size, rot = 0, sx = 1, sy = 1, alpha = 1, white = 0, tint = null, additive = false, fog = 1) {
  const spr = sprites[key];
  const tex = g3Texture(key);
  if (!spr || !tex || alpha <= 0.003) return;
  const k = size / Math.max(spr.ow, spr.oh);
  const x0 = (spr.cx - spr.ow / 2) * k * sx;
  const y0 = (spr.cy - spr.oh / 2) * k * sy;
  const x1 = x0 + spr.cw * k * sx;
  const y1 = y0 + spr.ch * k * sy;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (x, y) => {
    const a = x * c - y * s;
    const b = -(x * s + y * c);
    return [p[0] + right[0] * a + up[0] * b, p[1] + right[1] * a + up[1] * b, p[2] + right[2] * a + up[2] * b];
  };
  const t = tint || [1, 1, 1];
  g3Quad(tex, [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], UV_FULL, [t[0], t[1], t[2], alpha], white, fog, additive);
}

// Destello que siempre mira a la cámara.
function g3Glow(p, radius, color, alpha = 1, tex = "$glow", additive = true, fog = 1) {
  if (alpha <= 0.004 || radius <= 0) return;
  const r = vmul(G3.cam.r, radius);
  const u = vmul(G3.cam.u, radius);
  g3Quad(G3.tex[tex], [
    [p[0] - r[0] + u[0], p[1] - r[1] + u[1], p[2] - r[2] + u[2]],
    [p[0] + r[0] + u[0], p[1] + r[1] + u[1], p[2] + r[2] + u[2]],
    [p[0] + r[0] - u[0], p[1] + r[1] - u[1], p[2] + r[2] - u[2]],
    [p[0] - r[0] - u[0], p[1] - r[1] - u[1], p[2] - r[2] - u[2]]
  ], UV_FULL, [color[0], color[1], color[2], alpha], 0, fog, additive);
}

// Trazo de luz entre dos puntos.
function g3Streak(a, b, width, color, alpha = 1, fog = 1) {
  if (alpha <= 0.004) return;
  const mid = vmul(vadd(a, b), 0.5);
  const side = vmul(vnorm(vcross(vsub(b, a), vsub(mid, G3.cam.eye))), width);
  g3Quad(G3.tex.$glow, [vsub(a, side), vadd(a, side), vadd(b, side), vsub(b, side)], UV_FULL, [color[0], color[1], color[2], alpha], 0, fog, true);
}

function g3Vertex(p, n, c, e) {
  if (s3.n >= G3_MAXS) return;
  const o = s3.n++ * 10;
  const v = s3.v;
  v[o] = p[0]; v[o + 1] = p[1]; v[o + 2] = p[2];
  v[o + 3] = n[0]; v[o + 4] = n[1]; v[o + 5] = n[2];
  v[o + 6] = c[0]; v[o + 7] = c[1]; v[o + 8] = c[2];
  v[o + 9] = e;
}

// Tubo macizo que sigue una lista de anillos {p, r, c, e, ref}. Sirve para las
// raíces y el cuerpo de la serpiente.
// "back" oscurece el lomo (0 = parejo), para que la luz de arriba no lo lave.
function g3Sweep(rings, sides = 7, back = 0) {
  let prev = null;
  const dark = [];
  for (let j = 0; j < sides; j++) dark.push(1 - back * Math.max(0, Math.cos((j / sides) * TAU)));
  for (let i = 0; i < rings.length; i++) {
    const g = rings[i];
    const a = rings[Math.max(0, i - 1)].p;
    const b = rings[Math.min(rings.length - 1, i + 1)].p;
    let t = vsub(b, a);
    t = vlen(t) > 1e-4 ? vnorm(t) : [0, 0, 1];
    let n = vmad(g.ref, t, -vdot(g.ref, t));
    n = vlen(n) > 1e-3 ? vnorm(n) : [0, 1, 0];
    const s = vcross(t, n);
    const cur = [];
    for (let j = 0; j < sides; j++) {
      const w = (j / sides) * TAU;
      const nn = vadd(vmul(n, Math.cos(w)), vmul(s, Math.sin(w)));
      cur.push([vmad(g.p, nn, g.r), nn, back ? vmul(g.c, dark[j]) : g.c]);
    }
    if (prev) {
      const h = rings[i - 1];
      for (let j = 0; j < sides; j++) {
        const j2 = (j + 1) % sides;
        const A = prev[j];
        const B = prev[j2];
        const C = cur[j];
        const D = cur[j2];
        g3Vertex(A[0], A[1], A[2], h.e); g3Vertex(B[0], B[1], B[2], h.e); g3Vertex(C[0], C[1], C[2], g.e);
        g3Vertex(B[0], B[1], B[2], h.e); g3Vertex(D[0], D[1], D[2], g.e); g3Vertex(C[0], C[1], C[2], g.e);
      }
    }
    prev = cur;
  }
}

// Piedra facetada (icosaedro deformado).
const ICO = (() => {
  const f = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map(vnorm);
  const t = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  return { v, t };
})();
// La misma piedra con cada cara partida en cuatro, para las que se ven de cerca.
const ICO2 = (() => {
  const v = ICO.v.slice();
  const t = [];
  const seen = {};
  const mid = (a, b) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (seen[k] === undefined) seen[k] = v.push(vnorm(vmul(vadd(v[a], v[b]), 0.5))) - 1;
    return seen[k];
  };
  for (const [a, b, c] of ICO.t) {
    const d = mid(a, b);
    const e = mid(b, c);
    const f = mid(c, a);
    t.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]);
  }
  return { v, t };
})();
function g3Rock(p, size, seed, rx, ry, top = [0.16, 0.42, 0.26], side = [0.3, 0.24, 0.2], glowAmt = 0) {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const S = size > 19 ? ICO2 : ICO;
  const pts = S.v.map((q, i) => {
    // Las puntas grandes mandan; las del medio solo agregan rugosidad.
    const k = size * (S === ICO ? 0.7 + 0.6 * hash1(seed * 13.7 + i) : 0.98 + 0.16 * Math.sin(q[0] * 3.1 + seed) + 0.14 * Math.sin(q[1] * 4.3 + seed * 2.3 + q[2] * 2) + 0.17 * (hash1(seed * 13.7 + i) - 0.5));
    const x = q[0] * k;
    const y = q[1] * k * 0.72;
    const z = q[2] * k;
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    return [p[0] + x * cy + z1 * sy, p[1] + y1, p[2] - x * sy + z1 * cy];
  });
  S.t.forEach(([a, b, c], i) => {
    const n = vnorm(vcross(vsub(pts[b], pts[a]), vsub(pts[c], pts[a])));
    const up = S.v[a][1] + S.v[b][1] + S.v[c][1] > 0.6;
    const lit = glowAmt > 0 && i % 5 === 0;
    const col = lit ? [0.5, 0.9, 1] : S === ICO ? (up ? top : side) : vmul(mix3(side, top, clamp((S.v[a][1] + S.v[b][1]) * 0.35 + 0.5, 0, 1)), 0.66 + 0.6 * hash1(seed + i * 1.7));
    g3Vertex(pts[a], n, col, lit ? glowAmt : 0);
    g3Vertex(pts[b], n, col, lit ? glowAmt : 0);
    g3Vertex(pts[c], n, col, lit ? glowAmt : 0);
  });
}

// ---------- Dibujo final ----------
function g3Targets() {
  const gl = G3.gl;
  const h = Math.max(360, Math.round(Math.min(canvas.height, 1296) * G3.scale));
  const w = Math.round((h * W) / H);
  if (G3.w === w && G3.h === h) return;
  G3.w = w;
  G3.h = h;
  G3.canvas.width = w;
  G3.canvas.height = h;
  for (const t of G3.targets || []) {
    if (t.tex) gl.deleteTexture(t.tex);
    if (t.rb) for (const r of t.rb) gl.deleteRenderbuffer(r);
    gl.deleteFramebuffer(t.fb);
  }
  const color = (tw, th) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w: tw, h: th };
  };
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const rb = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((format, i) => {
    const r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r);
    return r;
  });
  G3.ms = { fb, rb };
  G3.scene = color(w, h);
  const q = (n) => [Math.max(8, Math.round(w / n)), Math.max(8, Math.round(h / n))];
  G3.b1 = [color(...q(4)), color(...q(4))];
  G3.b2 = [color(...q(12)), color(...q(12))];
  G3.targets = [G3.ms, G3.scene, ...G3.b1, ...G3.b2];
}

function g3Render(sc) {
  const gl = G3.gl;
  if (!G3.ok || gl.isContextLost()) return false;
  g3Targets();
  const cam = G3.cam;
  const near = 6;
  const far = 5200;
  const ty = cam.tan;
  const tx = (ty * W) / H;
  const { r, u, f, eye } = cam;
  const A = (far + near) / (far - near);
  const B = (-2 * far * near) / (far - near);
  const er = -vdot(r, eye);
  const eu = -vdot(u, eye);
  const ef = -vdot(f, eye);
  const VP = new Float32Array([
    r[0] / tx, u[0] / ty, f[0] * A, f[0],
    r[1] / tx, u[1] / ty, f[1] * A, f[1],
    r[2] / tx, u[2] / ty, f[2] * A, f[2],
    er / tx, eu / ty, ef * A + B, ef
  ]);

  gl.bindFramebuffer(gl.FRAMEBUFFER, G3.ms.fb);
  gl.viewport(0, 0, G3.w, G3.h);
  gl.clearColor(0, 0, 0, 1);
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);

  // Cielo.
  let P = G3.prog.sky;
  gl.disable(gl.DEPTH_TEST);
  gl.useProgram(P.p);
  gl.bindVertexArray(G3.vaoFull);
  gl.uniform3fv(P.u.uR, r);
  gl.uniform3fv(P.u.uU, u);
  gl.uniform3fv(P.u.uF, f);
  gl.uniform2f(P.u.uTan, tx, ty);
  gl.uniform3fv(P.u.uFog, sc.fog);
  gl.uniform3fv(P.u.uDeep, sc.deep);
  // El resplandor del fondo va justo donde termina el cilindro.
  const van = sc.vanDir || vnorm(vsub(g3Warp(0, sc.inside > 0.5 ? G3.L / Math.PI : sc.vanH, sc.vanZ), eye));
  gl.uniform3fv(P.u.uVan, van);
  gl.uniform1f(P.u.uTime, sc.time);
  gl.uniform1f(P.u.uSpin, sc.spin);
  gl.uniform1f(P.u.uInside, sc.inside);
  gl.uniform4fv(P.u.uFlash, sc.flash);
  gl.uniform1f(P.u.uSea, sc.tone[3]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // Suelo.
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  P = G3.prog.ground;
  gl.useProgram(P.p);
  gl.bindVertexArray(G3.vaoGround);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, g3Texture(sc.ground, true));
  gl.uniform1i(P.u.uTex, 0);
  gl.uniformMatrix4fv(P.u.uVP, false, VP);
  gl.uniform1f(P.u.uL, G3.L);
  gl.uniform1f(P.u.uK, G3.k);
  gl.uniform2f(P.u.uBend, G3.bendX, G3.bendY);
  gl.uniform1f(P.u.uRelief, sc.relief);
  gl.uniform1f(P.u.uTexH, sc.texH);
  // La malla se corre junto con el suelo para que el relieve no "hierva".
  const zLen = 4200;
  const cell = zLen / G3_ROWS;
  const phase = sc.uv[2] / sc.uv[3];
  const snap = ((phase % cell) + cell) % cell;
  gl.uniform3f(P.u.uZ, sc.z0 ?? -1500, zLen, snap);
  gl.uniform4fv(P.u.uUV, sc.uv);
  gl.uniform1f(P.u.uTime, sc.time);
  gl.uniform1i(P.u.uMode, G3.shape.mode);
  gl.uniform4fv(P.u.uM, G3.shape.M);
  gl.uniform4fv(P.u.uPth, G3.shape.P);
  gl.uniform2fv(P.u.uFlood, sc.flood);
  gl.uniform4fv(P.u.uLane, sc.lanes);
  gl.uniform4fv(P.u.uFold, sc.fold);
  gl.uniform4fv(P.u.uAlt, sc.alt);
  gl.uniform4fv(P.u.uTone, sc.tone);
  gl.uniform3fv(P.u.uG0, sc.g0);
  gl.uniform3fv(P.u.uG1, sc.g1);
  gl.uniform1f(P.u.uGrade, sc.grade);
  gl.uniform1f(P.u.uShade, sc.shade);
  gl.uniform1f(P.u.uFogD, sc.fogD);
  gl.uniform1f(P.u.uOpen, sc.open);
  gl.uniform1f(P.u.uVeins, sc.veins);
  gl.uniform1f(P.u.uInside, sc.inside);
  gl.uniform3fv(P.u.uEye, eye);
  gl.uniform3fv(P.u.uFog, sc.fog);
  gl.uniform3fv(P.u.uRim, sc.rim);
  gl.uniform3fv(P.u.uSun, sc.sun);
  gl.uniform3fv(P.u.uVan, van);
  gl.uniform4fv(P.u.uCrack, sc.crack);
  gl.uniform4fv(P.u.uPulse, sc.pulse);
  gl.uniform3fv(P.u.uPulseCol, sc.pulseCol);
  gl.uniform1i(P.u.uNB, b3.n);
  gl.uniform4fv(P.u.uB, b3.p);
  gl.uniform3fv(P.u.uBC, b3.c);
  gl.drawElements(gl.TRIANGLES, G3_COLS * G3_ROWS * 6, gl.UNSIGNED_INT, 0);

  // Sólidos: raíces, piedras, serpiente.
  if (s3.n) {
    P = G3.prog.solid;
    gl.useProgram(P.p);
    gl.bindVertexArray(G3.vaoSolid);
    gl.bindBuffer(gl.ARRAY_BUFFER, G3.vbSolid);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s3.v, 0, s3.n * 10);
    gl.uniformMatrix4fv(P.u.uVP, false, VP);
    gl.uniform3fv(P.u.uEye, eye);
    gl.uniform3fv(P.u.uFog, sc.fog);
    gl.uniform3fv(P.u.uSun, sc.sun);
    gl.uniform3fv(P.u.uRim, sc.rim);
    gl.uniform1f(P.u.uFogD, sc.fogD);
    gl.drawArrays(gl.TRIANGLES, 0, s3.n);
  }

  // La nave y los enemigos, con su volumen (cuerpos.js).
  g3DrawBodies(VP, sc);

  // Dibujos con transparencia (de atrás para adelante) y después las luces.
  if (q3.n) {
    const order = [];
    const adds = [];
    for (let i = 0; i < q3.n; i++) (q3.add[i] ? adds : order).push(i);
    order.sort((a, b) => q3.depth[b] - q3.depth[a]);
    const all = order.concat(adds);
    all.forEach((i, k) => {
      const v = i * 4;
      q3.idx.set([v, v + 1, v + 2, v, v + 2, v + 3], k * 6);
    });
    P = G3.prog.quad;
    gl.useProgram(P.p);
    gl.bindVertexArray(G3.vaoQuad);
    gl.bindBuffer(gl.ARRAY_BUFFER, G3.vbQuad);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, q3.v, 0, q3.n * 44);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, q3.idx, 0, q3.n * 6);
    gl.uniformMatrix4fv(P.u.uVP, false, VP);
    gl.uniform3fv(P.u.uEye, eye);
    gl.uniform3fv(P.u.uFog, sc.fog);
    gl.uniform1f(P.u.uFogD, sc.fogD);
    gl.uniform1i(P.u.uTex, 0);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    let start = 0;
    while (start < all.length) {
      const tex = q3.tex[all[start]];
      const add = q3.add[all[start]];
      let end = start + 1;
      while (end < all.length && q3.tex[all[end]] === tex && q3.add[all[end]] === add) end++;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1f(P.u.uAdd, add);
      gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, (end - start) * 6, gl.UNSIGNED_SHORT, start * 12);
      start = end;
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  // Resolver y sumar el resplandor.
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G3.ms.fb);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G3.scene.fb);
  gl.blitFramebuffer(0, 0, G3.w, G3.h, 0, 0, G3.w, G3.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  // Ya copiado: avisarle a la placa que no lo guarde ahorra mucho en los celulares.
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(G3.vaoFull);
  const pass = (prog, target, src, set) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : G3.w, target ? target.h : G3.h);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(prog.u.uTex, 0);
    if (set) set(prog.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (sc.bloom > 0.01) {
    const [a, b] = G3.b1;
    const [c, d] = G3.b2;
    pass(G3.prog.bright, a, G3.scene, (un) => gl.uniform2f(un.uPx, 1 / G3.w, 1 / G3.h));
    pass(G3.prog.blur, b, a, (un) => gl.uniform2f(un.uDir, 1 / a.w, 0));
    pass(G3.prog.blur, a, b, (un) => gl.uniform2f(un.uDir, 0, 1 / a.h));
    pass(G3.prog.blur, d, a, (un) => gl.uniform2f(un.uDir, 1 / d.w, 0));
    pass(G3.prog.blur, c, d, (un) => gl.uniform2f(un.uDir, 0, 1 / d.h));
    pass(G3.prog.blur, d, c, (un) => gl.uniform2f(un.uDir, 1.6 / d.w, 0));
    pass(G3.prog.blur, c, d, (un) => gl.uniform2f(un.uDir, 0, 1.6 / d.h));
  }
  pass(G3.prog.final, null, G3.scene, (un) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, G3.b1[0].tex);
    gl.uniform1i(un.uB1, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, G3.b2[0].tex);
    gl.uniform1i(un.uB2, 2);
    gl.uniform1f(un.uBloom, sc.bloom > 0.01 ? sc.bloom : 0);
    gl.uniform1f(un.uRadial, sc.radial);
    gl.uniform1f(un.uAb, sc.aberration);
    gl.uniform1f(un.uWhite, sc.white);
    gl.uniform3fv(un.uWCol, sc.whiteCol);
    gl.uniform2f(un.uC, sc.center[0], sc.center[1]);
  });
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(null);
  return true;
}

// Si la compu no llega a dibujar fluido, baja la resolución del 3D (solo del 3D).
function g3Adapt(ms) {
  if (ms > 120) return; // pestaña que volvió del fondo: no cuenta
  G3.frameMs += (ms - G3.frameMs) * (1 - Math.exp(-ms / 330));
  G3.adaptT += ms;
  if (G3.trial) {
    // Recién se bajó la resolución: si no aceleró, la culpa no era de la placa
    // (pantalla de 30 Hz, navegador en ahorro) y se devuelve la calidad.
    if (G3.adaptT < 2000) return;
    if (G3.frameMs > G3.trial.ms * 0.85) {
      G3.scale = G3.trial.scale;
      G3.rest = 45000;
    }
    G3.trial = null;
    G3.slowT = 0;
    return;
  }
  if ((G3.rest -= ms) > 0) return;
  G3.slowT = G3.frameMs > 24 ? G3.slowT + ms : 0;
  const lower = G3.steps.find((s) => s < G3.scale - 0.01);
  if (G3.slowT > 1500 && lower) {
    G3.trial = { scale: G3.scale, ms: G3.frameMs };
    G3.scale = lower;
    G3.adaptT = 0;
  }
}
