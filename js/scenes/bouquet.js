// The bouquet. Every surface is covered in rows of phrases read from letters.png.
import * as T from "../vendor/three.js";
import { V, mix, clamp, ease, random, surface, geometry, mesh, additive, rosePetal } from "../engine.js";

const CELL = [0.42, 0.0525], SPECIAL = 11; // size of one phrase on a petal; which petal hides her name

// The same hash runs here and in the shader, so a tap finds exactly the phrase that is drawn.
function phraseAt(seed, cx, cy, centre) {
  let h = (Math.imul(seed + 17, 73856093) ^ Math.imul(cx + 512, 19349663) ^ Math.imul(cy + 512, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  if (centre && h % 5 === 0) return (h >>> 8) % 3 === 0 ? 0 : 1;
  return (h >>> 4) % 100;
}
const VS = `in vec3 aBud,aCtr,aTip;in vec2 aCell;in vec4 aInfo;uniform float uOpen,uBurst,uGrow,t;uniform vec3 uSpin;
out vec3 n,w;out vec2 c;out float v;flat out vec4 info;flat out float flip;
mat3 ax(vec3 a,float g){float s=sin(g),k=cos(g),q=1.-k;return mat3(q*a.x*a.x+k,q*a.x*a.y+a.z*s,q*a.z*a.x-a.y*s,q*a.x*a.y-a.z*s,q*a.y*a.y+k,q*a.y*a.z+a.x*s,q*a.z*a.x+a.y*s,q*a.y*a.z-a.x*s,q*a.z*a.z+k);}
void main(){c=aCell;v=uv.y;info=aInfo;vec3 p=mix(aBud,position,uOpen)*uGrow;vec3 nn=normal;
 if(uBurst>0.){float r=fract(sin(aInfo.x*12.99+uSpin.x*78.2)*43758.5),r2=fract(r*57.31);vec3 a=normalize(vec3(r-.5,r2-.5,fract(r*91.7)-.5)+.001);mat3 m=ax(a,uBurst*(3.+5.*r));p=aCtr+m*(p-aCtr)*(1.-uBurst*.35);nn=m*nn;p+=(normalize(aCtr+vec3(0,.25,0))*(2.+3.*r)+a*2.)*uBurst*2.2+vec3(0,r2*2.*uBurst,0);}
 vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;n=mat3(modelMatrix)*nn;
 vec4 dir=viewMatrix*modelMatrix*vec4(aTip,0.);flip=dir.y<-.04*length(dir.xyz)?-1.:1.;
 gl_Position=projectionMatrix*viewMatrix*q;}`;
const FS = `uniform sampler2D map;uniform vec3 c0,c1,c2,ct,uSel,uSpin;uniform float uCentre,uHint,uGlow,uFade,t,uPaper,uFar;
in vec3 n,w;in vec2 c;in float v;flat in vec4 info;flat in float flip;
uint hs(int s,ivec2 k){uint h=(uint(s+17)*73856093u)^(uint(k.x+512)*19349663u)^(uint(k.y+512)*83492791u);h=(h^(h>>15u))*2246822519u;h=(h^(h>>13u))*3266489917u;return h^(h>>16u);}
void main(){
 int seed=int(info.x+.5);bool gold=uCentre>.5&&seed==${SPECIAL};
 vec2 cell=vec2(${CELL[0]},${CELL[1]})*(uPaper>.5?1.35:1.);float row=floor(c.y/cell.y);vec2 g=vec2(c.x/cell.x+fract(row*.381+info.x*.27),c.y/cell.y);ivec2 k=ivec2(floor(g));vec2 f=fract(g);
 uint h=hs(seed,k);uint id=(h>>4u)%100u;if(uCentre>.5&&h%5u==0u)id=(h>>8u)%3u==0u?0u:1u;if(gold)id=100u;
 bool back=!gl_FrontFacing;float sx=(back?-1.:1.)*flip;vec2 q=vec2(sx>0.?f.x:1.-f.x,flip>0.?1.-f.y:f.y);
 vec2 at=(vec2(float(id%4u),float(id/4u))+clamp(q,.004,.996))*vec2(512.,64.)/2048.;at.y=1.-at.y;
 vec2 dx=dFdx(g)*vec2(.25,.03125),dy=dFdy(g)*vec2(.25,.03125);
 float d=textureGrad(map,at,dx,dy).r;float px=1./max(length(vec2(dFdx(g.y),dFdy(g.y))),1e-4);
 float s=clamp(1.7/px*2.6,.012,.42);float ink=smoothstep(.5-s,.5+s,d);ink=mix(.30+.16*smoothstep(.5,.2,abs(q.y-.5)),ink,smoothstep(4.,13.,px));
 // From far away the same words are written larger, so the roses still read as letters.
 if(uFar>.001){vec2 C=cell*2.1;float R=floor(c.y/C.y);vec2 G=vec2(c.x/C.x+fract(R*.381+info.x*.27),c.y/C.y);uint I=(hs(seed+31,ivec2(floor(G)))>>4u)%100u;if(gold)I=100u;vec2 F=fract(G);F=vec2(sx>0.?F.x:1.-F.x,flip>0.?1.-F.y:F.y);
  vec2 A=(vec2(float(I%4u),float(I/4u))+clamp(F,.004,.996))*vec2(512.,64.)/2048.;A.y=1.-A.y;float D=textureGrad(map,A,dx/2.1,dy/2.1).r;float P=px*2.1,S=clamp(1.7/P*2.2,.012,.36);float K=smoothstep(.46-S,.46+S,D);ink=mix(ink,K*1.12,uFar);}
 vec3 N=normalize(n);if(back)N=-N;vec3 E=normalize(cameraPosition-w);
 float li=max(0.,dot(N,normalize(vec3(-.35,.75,.65)))*.66+.34);float rim=pow(1.-abs(dot(N,E)),2.5);
 float ao=mix(smoothstep(.0,.9,v),1.,uPaper);float zoom=smoothstep(9.,34.,px);
 float tone=clamp(info.y*.6+v*.5,0.,1.);vec3 base=tone<.5?mix(c0,c1,tone*2.):mix(c1,c2,tone*2.-1.);
 vec3 T2=ct;if(gold){base=vec3(1.,.66,.22);T2=vec3(1.,.88,.55);}
 // Only the letters are lit. Between them there is just night, which also hides the letters behind.
 float lum=mix(li*li*1.45,.55+.75*li,zoom)*(.13+.87*ao)+rim*.45*(.3+.7*ao);
 vec3 col=mix(base*1.12,T2,.10+.45*zoom*(.4+.6*tone))*ink*lum*mix(1.75,1.12,zoom)+vec3(.016,.004,.014)+base*.012*li;
 col*=1.+uFar*.95;if(gold)col*=1.+uHint*(.8+.5*sin(t*3.));
 float sel=(abs(uSel.x-info.x)<.5&&abs(uSel.y-float(k.x))<.5&&abs(uSel.z-float(k.y))<.5)?1.:0.;col=mix(col,vec3(1.,.82,.42)*(.05+ink*1.7),sel);
 col*=uFade;o=vec4(col,(uGlow*ink*(.55+.35*lum)+sel*.7*ink+(gold?uHint*.7*ink:0.))*uFade);}`;

export function makeBouquet(time, letters, name, count) {
  const scene = new T.Scene(), group = new T.Group(); scene.add(group);
  const shared = { map: { value: letters }, t: time, uFar: { value: 0 }, uBurst: { value: 0 }, uHint: { value: 0 }, uFade: { value: 1 } };
  const C = (h) => { const k = new T.Color(h); return V(k.r, k.g, k.b); };
  const material = (o) => ({ ...shared, uOpen: { value: 1 }, uGrow: { value: 1 }, uSel: { value: V(-9, 0, 0) }, uSpin: { value: V(o.spin ?? 0, 0, 0) }, uCentre: { value: o.centre ? 1 : 0 }, uGlow: { value: o.glow ?? 0.5 }, uPaper: { value: o.paper ? 1 : 0 }, c0: { value: C(o.c[0]) }, c1: { value: C(o.c[1]) }, c2: { value: C(o.c[2]) }, ct: { value: C(o.text) } });

  // one rose, shared by all nine
  const out = {}, bud = [], N = 34;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), th = i * 2.39996 + 0.6, open = rosePetal(t, th, 1, i), shut = rosePetal(t * 0.75, th, 0, i), ctr = open.point(0, 0.55), tip = V(...open.point(0, 0.95)).sub(V(...open.point(0, 0.35))).toArray();
    surface(out, (u, v) => open.point(u * 2 - 1, v), 12, 14, (u, v) => { bud.push(...shut.point(u * 2 - 1, v)); return { aCell: [(u * 2 - 1) * open.width(v), v * open.L], aInfo: [i, t, Math.cos(th), Math.sin(th)], aCtr: ctr, aTip: tip, uv: [u, v] }; });
  }
  out.aBud = bud; const roseGeo = geometry(out);
  const tones = [["#ff1f86", "#ff3d97", "#ff9cc8"], ["#f5106f", "#ff3585", "#ff86b8"], ["#ff4d95", "#ff78b0", "#ffc4dc"], ["#ff2350", "#ff4d6d", "#ffa3b0"]];
  const spots = [[0, 0.55, 0.52, 0.62, 0.55], [-0.88, 0.42, 0.3, 0.52, 0.7], [0.88, 0.44, 0.28, 0.53, 0.7], [-0.5, 1.02, -0.2, 0.52, 0.45], [0.52, 1.04, -0.22, 0.53, 0.45], [-0.47, 0.1, 0.86, 0.47, 1.1], [0.49, 0.1, 0.86, 0.47, 1.1], [0, 1.0, -0.85, 0.5, 0.6], [-1.0, 0.5, -0.6, 0.48, 0.8], [1.0, 0.5, -0.6, 0.48, 0.8]];
  const roses = spots.map(([x, y, z, s, lean], i) => {
    const m = mesh(roseGeo, VS, FS, material({ c: tones[i ? 1 + (i % 3) : 0], text: "#ffe3ee", glow: 0.85, centre: i === 0, spin: i }));
    m.position.set(x, y, z); m.scale.setScalar(s);
    const dir = V(x * 0.8, 0.75, z * 0.6 + 0.42).normalize(); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir); m.rotateY(i * 1.7);
    m.userData.i = i; group.add(m); return m;
  });

  // paper, leaves, ribbon
  const part = (build, o) => { const s = {}; build((fn, nu, nv, w, h, seed) => surface(s, fn, nu, nv, (u, v) => { const p = fn(u, v); return { aCell: [(u - 0.5) * w, v * h], aInfo: [seed, o.tone ?? 0.6, 0, 0.0], aCtr: fn(0.5, 0.5), aTip: V(...fn(0.5, 0.9)).sub(V(...fn(0.5, 0.3))).toArray(), uv: [u, v], aBud: p }; })); const m = mesh(geometry(s), VS, FS, material(o)); group.add(m); return m; };
  const NECK = -1.55;
  const paper = part((add) => {
    for (let k = 0; k < 2; k++) add((u, v) => {
      const a = u * 6.2832, pleat = Math.sin(a * 13 + k * 1.5), top = Math.pow(v, 0.72); const r = mix(0.17, 1.42 + k * 0.1, top) + pleat * 0.045 * (0.3 + v);
      const cut = 0.17 * Math.sin(a * 4 + k * 2) + 0.36 * Math.cos(a + Math.PI / 2) ; return [Math.cos(a) * r, NECK + v * (1.55 + cut * v + k * 0.16), Math.sin(a) * r * 0.94];
    }, 160, 14, 7.2, 1.9, 60 + k);
    add((u, v) => { const a = u * 6.2832, r = mix(0.17, 0.5, Math.pow(v, 1.2)) + Math.sin(a * 11) * 0.03 * (0.3 + v); return [Math.cos(a) * r, NECK - v * 0.95, Math.sin(a) * r]; }, 110, 8, 2.6, 0.95, 63);
  }, { c: ["#b98aa0", "#e2bccb", "#fff0f4"], text: "#fff2f0", glow: 0.2, paper: true, tone: 0.42 });
  const leaves = part((add) => {
    const R = random(21);
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832 * 3.0 + R() * 0.3, ring = i % 3, r = 1.18 + ring * 0.14 + R() * 0.12, y = -0.02 + ring * 0.16 + R() * 0.12 - 0.22 * Math.sin(a), L = 0.44 + R() * 0.22, up = 0.35 + R() * 0.7, wd = 0.13;
      const ca = Math.cos(a), sa = Math.sin(a); if (sa > 0.45) continue; add((u, v) => { const x = u * 2 - 1, w = wd * Math.sin(Math.PI * Math.pow(v, 0.75)) * x, out = v * L * Math.cos(up) + 0.02 * x * x, rise = v * L * Math.sin(up) - v * v * 0.13 + Math.abs(x) * 0.045 * Math.sin(3.1 * v); return [ca * (r * 1.0 + out) - sa * w, y + rise, (sa * (r * 1.0 + out) + ca * w) * 0.95]; }, 4, 7, 0.26, L, 70 + i); }
  }, { c: ["#1c7a55", "#33b37e", "#8bf0bf"], text: "#c9f2dc", glow: 0.35, tone: 0.5 });
  const ribbon = part((add) => {
    add((u, v) => { const a = u * 6.2832; return [Math.cos(a) * 0.215, NECK - 0.09 + v * 0.18, Math.sin(a) * 0.215]; }, 30, 2, 1.35, 0.18, 130);
    for (const s of [-1, 1]) {
      add((u, v) => { const a = u * 6.2832, w = (v - 0.5) * (0.12 + 0.2 * Math.sin(u * Math.PI)); return [s * (0.03 + 0.34 * (1 - Math.cos(a)) * 0.92), NECK + 0.02 + Math.sin(a) * 0.17 * Math.sin(u * Math.PI) + w * 0.85 + 0.12 * Math.sin(u * Math.PI), 0.24 + 0.09 * Math.sin(a) + w * 0.25]; }, 30, 4, 1.7, 0.25, 131 + s);
      add((u, v) => { const w = (u - 0.5) * 0.17; return [s * (0.04 + v * 0.34 + Math.sin(v * 5) * 0.03) + w, NECK - v * (1.12 + u * 0.09 * s), 0.25 + 0.05 * Math.sin(v * 7 + s) + v * 0.32]; }, 3, 18, 0.17, 1.1, 134 + s);
    }
    add((u, v) => { const a = u * 6.2832, b = (v - 0.5) * 3.14; return [Math.cos(a) * Math.cos(b) * 0.085, NECK + 0.02 + Math.sin(b) * 0.1, 0.27 + Math.sin(a) * Math.cos(b) * 0.07]; }, 14, 8, 0.4, 0.2, 137);
  }, { c: ["#ffb9cb", "#ffe1e4", "#fff6f2"], text: "#fffaf5", glow: 0.4, tone: 0.75, paper: true });

  // tag
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 300; const x = cv.getContext("2d");
  const drawTag = () => { x.clearRect(0, 0, 512, 300); x.fillStyle = "#fff4ee"; x.beginPath(); x.moveTo(70, 8); x.lineTo(490, 8); x.quadraticCurveTo(504, 8, 504, 22); x.lineTo(504, 278); x.quadraticCurveTo(504, 292, 490, 292); x.lineTo(70, 292); x.lineTo(8, 200); x.lineTo(8, 100); x.closePath(); x.fill(); x.strokeStyle = "#d9829d"; x.lineWidth = 4; x.stroke(); x.fillStyle = "#5a1f38"; x.beginPath(); x.arc(52, 150, 14, 0, 7); x.fill(); x.fillStyle = "#8d2850"; x.textAlign = "center"; x.font = "500 78px Caveat"; x.fillText("for", 285, 110); x.font = "500 130px Caveat"; x.fillText(name, 285, 222, 400); tagTex.needsUpdate = true; };
  const tagTex = new T.CanvasTexture(cv); tagTex.anisotropy = 8;
  const tag = mesh(geometry({ position: [0, -0.18, 0, 0.62, -0.18, 0, 0.62, 0.18, 0, 0, 0.18, 0], uv: [0, 0, 1, 0, 1, 1, 0, 1], index: [0, 1, 2, 0, 2, 3] }), `out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 q;uniform sampler2D m;uniform float uFade;void main(){vec4 c=texture(m,q);if(c.a<.5)discard;o=vec4(c.rgb*.86*uFade,.04);}`, { m: { value: tagTex }, uFade: shared.uFade });
  tag.position.set(0.2, NECK - 0.24, 0.5); tag.rotation.set(0, -0.12, -0.32); group.add(tag);

  // baby's breath
  const R = random(8), bp = []; for (let i = 0; i < 420; i++) { const a = R() * 6.28, r = 0.75 + R() * 0.75; bp.push(Math.cos(a) * r, 0.1 + R() * 0.55 + (1.45 - r) * 0.9, Math.sin(a) * r * 0.95); }
  const breath = new T.Points(geometry({ position: bp }), new T.ShaderMaterial({ glslVersion: T.GLSL3, ...additive, uniforms: { t: time, h: { value: 1 }, uGrow: { value: 0 }, uBurst: shared.uBurst }, vertexShader: `uniform float t,h,uGrow,uBurst;out float f;void main(){vec4 c=modelViewMatrix*vec4(position*(1.+uBurst*3.),1.);f=(.6+.4*sin(t*2.+position.x*40.))*uGrow*(1.-uBurst);gl_PointSize=clamp(h*.013/-c.z,1.,14.);gl_Position=projectionMatrix*c;}`, fragmentShader: `in float f;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vec3(1.,.9,.93)*smoothstep(1.,.1,d)*f*.75,.3*f);}` }));
  breath.frustumCulled = false; group.add(breath);
  group.position.y = 0.35;

  const ray = new T.Raycaster(), solid = [...roses, paper, leaves, ribbon];
  // Three.js sorts out which triangle was hit; the phrase follows from the petal and the spot on it.
  function hit(ndc, cam, anything) {
    ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(solid, false)[0]; if (!h) return null;
    const i = roses.indexOf(h.object); if (i < 0) return anything ? { point: h.point } : null;
    const g = h.object.geometry, cell = g.attributes.aCell, info = g.attributes.aInfo, { a, b, c } = h.face;
    const l = h.object.worldToLocal(h.point.clone()), P = (k) => V().fromBufferAttribute(g.attributes.position, k), bc = V();
    { const A = P(a), v0 = P(b).sub(A), v1 = P(c).sub(A), v2 = l.sub(A), d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1), d20 = v2.dot(v0), d21 = v2.dot(v1), q = d00 * d11 - d01 * d01; bc.y = (d11 * d20 - d01 * d21) / q; bc.z = (d00 * d21 - d01 * d20) / q; bc.x = 1 - bc.y - bc.z; }
    const f = (at, k) => at.getComponent(a, k) * bc.x + at.getComponent(b, k) * bc.y + at.getComponent(c, k) * bc.z;
    const seed = info.getX(a), row = Math.floor(f(cell, 1) / CELL[1]), sh = row * 0.381 + seed * 0.27, cx = Math.floor(f(cell, 0) / CELL[0] + sh - Math.floor(sh));
    return { point: h.point, rose: i, seed, cx, cy: row, special: i === 0 && seed === SPECIAL, phrase: phraseAt(seed, cx, row, i === 0) };
  }
  let clock = 0;
  return {
    scene, group, hit, drawTag, shared, roses,
    special: () => { const g = roseGeo.attributes, P = V(); const k = SPECIAL * 13 * 15 + 9 * 13 + 6; return roses[0].localToWorld(P.fromBufferAttribute(g.position, k)); },
    select(h) { roses.forEach((r, i) => r.material.uniforms.uSel.value.set(h && h.rose === i ? h.seed : -9, h?.cx ?? 0, h?.cy ?? 0)); },
    reset() { clock = 0; shared.uBurst.value = 0; shared.uHint.value = 0; shared.uFade.value = 1; this.select(null); },
    finish() { clock = 99; },
    update(dt, h) {
      clock += dt; breath.material.uniforms.h.value = h;
      roses.forEach((r, i) => { const s = i ? 3.6 + i * 0.55 : 0.4, k = clamp((clock - s) / (i ? 2.4 : 3.6)); r.material.uniforms.uOpen.value = ease(k); r.material.uniforms.uGrow.value = Math.max(0.001, ease(k * 2.2)); r.visible = k > 0; });
      const g = ease((clock - 2.6) / 2.6); for (const m of [paper, leaves, ribbon]) { m.visible = g > 0.001; m.material.uniforms.uGrow.value = 1; m.scale.setScalar(Math.max(0.001, g)); m.position.y = (1 - g) * -0.6; } tag.visible = g > 0.95 && shared.uBurst.value < 0.02; breath.material.uniforms.uGrow.value = ease((clock - 5) / 3);
      return clock;
    },
  };
}
