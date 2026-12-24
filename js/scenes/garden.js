// The heart-shaped garden, its butterflies, the photos, and the portrait made of petals.
import * as T from "../vendor/three.js";
import { V, mix, clamp, ease, random, surface, geometry, instanced, mesh, additive, quad, rosePetal } from "../engine.js";

const heart = (a, s = 1) => { const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [x * 0.78 * s, -(y + 1.5) * 0.78 * s]; };
const edge = Array.from({ length: 160 }, (_, i) => heart(i / 160 * 6.2832));
const inside = (x, z) => { let c = false; for (let i = 0, j = 159; i < 160; j = i++) { const [a, b] = edge[i], [d, e] = edge[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };

export function makeGarden(time, portraitData, flowerData, photos, light, renderer) {
  const scene = new T.Scene(), R = random(77), q = light ? 0.6 : 1;
  // --- flowers -------------------------------------------------------------
  // Every flower has a detailed version for close up and a light one for far away.
  let far = false;
  const kinds = {
    daisy: (s) => { for (let k = 0; k < (far ? 1 : 2); k++) for (let i = 0; i < 10; i++) petal(s, i / 10 * 6.283 + k * 0.31, 0.5 - k * 0.07, 0.085, 0.12 + k * 0.28, 0.12, 2, 3); disc(s, 0.14, 0.07); },
    primrose: (s) => { for (let i = 0; i < 5; i++) petal(s, i / 5 * 6.283, 0.42, 0.24, 0.35, 0.3, 4, 3); disc(s, 0.075, 0.04); },
    tulip: (s) => { for (let i = 0; i < 6; i++) petal(s, i / 6 * 6.283, 0.56, 0.23, 1.32 - (i % 2) * 0.14, -0.5, 4, 4, 0.05); },
    lily: (s) => { for (let i = 0; i < 6; i++) petal(s, i / 6 * 6.283, 0.62, 0.125, 0.95, 1.15, 3, 5); disc(s, 0.05, 0.16); },
    rose: (s) => { const n = far ? 8 : 15; for (let i = 0; i < n; i++) { const g = i / (n - 1), p = rosePetal(g, i * 2.4, 0.95, i); surface(s, (u, v) => p.point(u * 2 - 1, v).map((x) => x * 0.52), far ? 2 : 5, far ? 2 : 5, (u, v) => ({ aV: v * 0.75 + 0.25 * g, aMid: 0, aE: Math.max(Math.abs(u * 2 - 1) ** 6, v ** 8) })); } },
  };
  function petal(s, a, L, W, rise, droop, nu, nv, r0 = 0.03) {
    const c = Math.cos(a), d = Math.sin(a);
    surface(s, (u, v) => { const x = u * 2 - 1, w = W * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.1 + v * 0.87)), 0.6) * x, an = rise - droop * v * v, o = r0 + Math.cos(an) * v * L, y = Math.sin(an) * v * L + x * x * W * 0.22; return [c * o - d * w, y, d * o + c * w]; }, far ? 2 : nu + 2, far ? 2 : nv + 2, (u, v) => ({ aV: v, aMid: 0, aE: Math.max(Math.abs(u * 2 - 1) ** 3, v ** 7) }));
  }
  function disc(s, r, h) { surface(s, (u, v) => { const a = -u * 6.283, b = v * 1.5708; return [Math.cos(a) * Math.cos(b) * r, 0.02 + Math.sin(b) * h, Math.sin(a) * Math.cos(b) * r]; }, far ? 5 : 8, far ? 1 : 3, (u, v) => ({ aV: v, aMid: 1, aE: 0 })); }

  const FV = `in vec4 aAt;in vec4 aCol;in vec3 aLean;in float aV,aMid,aE;uniform float t;out vec3 n,w,c;out float v,m,s,e;
    void main(){s=aCol.w;v=aV;m=aMid;c=aCol.rgb;float a=s*6.283,k=cos(a),d=sin(a);mat3 r=mat3(k,0,d,0,1,0,-d,0,k);vec3 p=r*position,nn=r*normal;
    vec3 up=normalize(vec3(aLean.x+sin(t*.9+aAt.x*.7+s*4.)*.07,1.,aLean.y+cos(t*.8+aAt.z*.6)*.06));vec3 z=normalize(cross(up,vec3(0,0,1)));mat3 b=mat3(z,up,cross(z,up));e=aE;
    p=b*p*aAt.w;n=b*nn;p+=aAt.xyz;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const FF = `uniform float t,uFade,uWave;in vec3 n,w,c;in float v,m,s,e;void main(){vec3 N=normalize(n),E=normalize(cameraPosition-w);if(!gl_FrontFacing)N=-N;
    float li=max(0.,dot(N,normalize(vec3(.4,.8,-.35)))*.55+.45),rim=pow(1.-abs(dot(N,E)),2.);float tw=.86+.24*sin(t*(1.4+s*2.)+s*40.);
    vec3 q=mix(c*c*.8+c*.08,mix(c,vec3(1),.10),smoothstep(0.,1.,v));q=mix(q,vec3(1.,.72,.2)*(.65+.5*v),m);float vein=.93+.07*sin(v*26.);
    q*=vein*(.42+.72*li);q+=mix(c,vec3(1.,.93,.9),.5)*(rim*.30+e*.42)*(1.-m);q+=c*vec3(1.,.8,.6)*exp(-v*5.)*.35;q*=tw;float r=length(w.xz);q+=c*exp(-pow((r-uWave)*1.1,2.))*.9;
    float fog=exp(-max(0.,length(cameraPosition-w)-5.)*.026*smoothstep(24.,5.,cameraPosition.y));q=mix(vec3(.15,.045,.19),q,fog);o=vec4(q*uFade,(.34+.4*rim+.5*e)*tw*fog*uFade);}`;
  const U = { t: time, uFade: { value: 1 }, uWave: { value: -9 } }, bag = Object.fromEntries(Object.keys(kinds).map((k) => [k, { aAt: [], aCol: [], aLean: [] }]));
  const hues = { daisy: ["#fff4ea", "#fff9f4", "#ffeef4"], primrose: ["#4f6dff", "#7a52f5", "#b65cf0", "#3f8bff", "#ffb03a"], tulip: ["#ff2f63", "#ff5c8a", "#e01b55", "#ff8a5c"], lily: ["#ff8fb8", "#ffb1c4", "#ff9a7a", "#f7a8e8"], rose: ["#ffb347", "#ff4f86", "#ff7f6e", "#f5376f", "#ffc879"] };
  const plant = (k, x, z, size, col) => { const b = bag[k], h = new T.Color(col ?? hues[k][(R() * hues[k].length) | 0]); h.offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.06); b.aAt.push(x, 0.34 + R() * 0.38 * size, z, size); b.aCol.push(h.r, h.g, h.b, R()); b.aLean.push((R() - 0.5) * 0.9, (R() - 0.5) * 0.9, 0); };
  const names = ["daisy", "primrose", "tulip", "lily", "rose", "rose", "primrose"];
  for (let i = 0; i < 620 * q; i++) { const [x, z] = heart(i / (620 * q) * 6.2832, 1 + (R() - 0.5) * 0.1); plant("daisy", x + (R() - 0.5) * 0.5, z + (R() - 0.5) * 0.5, 0.8 + R() * 0.45); }
  for (let i = 0, guard = 0; i < 1750 * q && guard < 9999; guard++) { const x = (R() - 0.5) * 26, z = (R() - 0.5) * 28; if (!inside(x * 1.05, z * 1.05)) continue; i++; plant(names[(R() * 7) | 0], x, z, 0.62 + R() * 0.5); }
  for (let i = 0; i < 260 * q; i++) { const a = R() * 6.283, r = 15 + R() * 13; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (!inside(x * 0.9, z * 0.9)) plant(names[(R() * 7) | 0], x, z, 0.6 + R() * 0.5); }
  const beds = Object.keys(kinds).map((k) => { const b = bag[k], n = b.aAt.length / 4, make = (f) => { far = f; const s = {}; kinds[k](s); const m = mesh(instanced(s, n, b), FV, FF, U); scene.add(m); return m.geometry; }; return { b, n, near: make(false), far: make(true) }; });
  const seen = V(999, 0, 0);
  function detail(eye) {
    if (eye.distanceToSquared(seen) < 0.5) return; seen.copy(eye);
    for (const { b, n, near, far } of beds) { let c = 0, d = 0; for (let i = 0; i < n; i++) { const j = i * 4, x = b.aAt[j] - eye.x, y = b.aAt[j + 1] - eye.y, z = b.aAt[j + 2] - eye.z, close = x * x + y * y + z * z < 56, g = close ? near : far, at = close ? c++ : d++;
      for (const k in b) { const s = b[k].length / n, A = g.attributes[k].array; for (let m = 0; m < s; m++) A[at * s + m] = b[k][i * s + m]; } }
      near.instanceCount = c; far.instanceCount = d; for (const k in b) near.attributes[k].needsUpdate = far.attributes[k].needsUpdate = true; }
  }

  // --- ground and grass ----------------------------------------------------
  const ground = mesh(geometry({ position: [-70, 0, -70, 70, 0, -70, 70, 0, 70, -70, 0, 70], index: [0, 2, 1, 0, 3, 2] }), `out vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    `uniform float uFade;in vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){vec2 p=w.xz*2.;vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);float n=mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);vec3 c=mix(vec3(.004,.025,.016),vec3(.012,.07,.038),n);float g=exp(-max(0.,length(cameraPosition-w)-5.)*.03*smoothstep(24.,5.,cameraPosition.y));o=vec4(mix(vec3(.15,.045,.19),c,g)*uFade,0.);}`, U);
  const gb = { aAt: [], aRnd: [] }; for (let i = 0; i < 6500 * q; i++) { const r = Math.sqrt(R()) * 19, a = R() * 6.283; gb.aAt.push(Math.cos(a) * r, Math.sin(a) * r); gb.aRnd.push(R(), R()); }
  const grass = mesh(instanced({ position: [-1, 0, 0, 1, 0, 0, -0.6, 0.5, 0, 0.6, 0.5, 0, 0, 1, 0], index: [0, 1, 3, 0, 3, 2, 2, 3, 4] }, gb.aRnd.length / 2, gb), `in vec2 aAt,aRnd;uniform float t;out float v,r;out vec3 w;void main(){v=position.y;r=aRnd.x;float a=aRnd.y*6.283,h=.35+.5*aRnd.x;vec3 p=vec3(position.x*.02*cos(a),v*h,position.x*.02*sin(a));float b=v*v*(.16*sin(t*1.1+aAt.x*.6)+.2*(aRnd.y-.5));p.x+=b;p.z+=b*.6;p.xz+=aAt;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `uniform float uFade;in float v,r;in vec3 w;void main(){vec3 c=mix(vec3(.006,.05,.03),vec3(.08,.36,.17),v*v)*(.6+.6*r);float g=exp(-max(0.,length(cameraPosition-w)-5.)*.03*smoothstep(24.,5.,cameraPosition.y));o=vec4(mix(vec3(.15,.045,.19),c,g)*uFade,.03);}`, U);
  scene.add(ground, grass);

  // --- sky -----------------------------------------------------------------
  const sp = [], sr = []; for (let i = 0; i < 1500; i++) { const y = R() * 0.98 + 0.02, a = R() * 6.283, k = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * k * 90, y * 90, Math.sin(a) * k * 90); sr.push(R()); }
  const points = (g, u, vs, fs) => { const p = new T.Points(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, ...additive, uniforms: u, vertexShader: vs, fragmentShader: "out vec4 o;" + fs })); p.frustumCulled = false; return p; };
  const H = { value: 1000 };
  scene.add(points(geometry({ position: sp, aR: sr }), { t: time, H, uFade: U.uFade }, `in float aR;uniform float t,H;out float f;void main(){f=(.4+.8*aR*aR)*(.75+.25*sin(t*(1.+aR*2.)+aR*50.));gl_PointSize=max(1.5,H*(.0022+.0042*aR*aR*aR));gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition*vec3(1,0,1),1.);}`, `in float f;uniform float uFade;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vec3(.85,.86,1.)*smoothstep(1.,.0,d)*f*1.9*uFade,.5*f);}`));
  const sky = mesh(geometry(quad()), `out vec3 d;void main(){gl_Position=vec4(position.xy,.99999,1.);vec4 f=inverse(projectionMatrix)*vec4(position.xy,1.,1.);d=transpose(mat3(viewMatrix))*(f.xyz/f.w);}`, `in vec3 d;uniform float uFade;void main(){vec3 k=normalize(d);float y=max(0.,k.y);vec3 c=mix(vec3(.15,.045,.19),vec3(.035,.018,.11),smoothstep(0.,.38,y));c=mix(c,vec3(.012,.008,.045),smoothstep(.3,1.,y));o=vec4(c*uFade,0.);}`, { uFade: U.uFade }, { depthWrite: false });
  sky.renderOrder = -5; scene.add(sky);
  const moonShow = { value: 1 }, moonAt = V(7.5, 27, -62);
  const moon = mesh(geometry(quad()), `uniform vec3 at;out vec2 q;void main(){q=position.xy;vec4 c=viewMatrix*vec4(at,1.);c.xy+=q*26.;gl_Position=projectionMatrix*c;}`, `in vec2 q;uniform float uFade;void main(){float r=length(q)*26.;float d=smoothstep(4.1,3.95,r);vec2 p=q*26.;float m=.93-.12*smoothstep(1.4,.6,length(p-vec2(-1.2,.8)))-.1*smoothstep(1.,.3,length(p-vec2(1.3,1.5)))-.09*smoothstep(1.3,.5,length(p-vec2(.7,-1.3)));vec3 c=vec3(1.12,1.06,.98)*d*m+vec3(.5,.52,.85)*(exp(-r*.2)*.75)*smoothstep(26.,12.,r);o=vec4(c*uFade,.45*d);}`, { at: { value: moonAt }, uFade: moonShow }, additive);
  moon.renderOrder = -1; scene.add(moon);
  const fp = [], fr = []; for (let i = 0; i < 260; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 15; fp.push(Math.cos(a) * r, 0.5 + R() * 3.4, Math.sin(a) * r); fr.push(R()); }
  scene.add(points(geometry({ position: fp, aR: fr }), { t: time, H, uFade: U.uFade }, `in float aR;uniform float t,H;out float f;void main(){vec3 p=position+vec3(sin(t*.4+aR*30.),sin(t*.7+aR*50.)*.5,cos(t*.35+aR*20.))*.6;f=pow(.5+.5*sin(t*(1.+aR)+aR*60.),2.);vec4 c=viewMatrix*vec4(p,1.);gl_PointSize=clamp(H*.045/-c.z,1.,34.);gl_Position=projectionMatrix*c;}`, `in float f;uniform float uFade;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vec3(1.,.8,.42)*(smoothstep(.35,.0,d)+exp(-d*4.)*.4*smoothstep(1.,.6,d))*f*uFade,.4*f);}`));

  // --- butterflies ---------------------------------------------------------
  const wing = document.createElement("canvas"); wing.width = 256; wing.height = 256; { const c = wing.getContext("2d");
    const shape = (f) => { c.beginPath(); f(); c.closePath(); };
    const fore = () => { c.moveTo(4, 140); c.bezierCurveTo(40, 60, 130, 2, 226, 14); c.bezierCurveTo(262, 24, 232, 92, 196, 122); c.bezierCurveTo(150, 152, 60, 150, 4, 140); }, hind = () => { c.moveTo(4, 142); c.bezierCurveTo(70, 140, 150, 146, 172, 178); c.bezierCurveTo(186, 214, 150, 250, 116, 244); c.bezierCurveTo(70, 234, 26, 190, 4, 142); };
    for (const f of [hind, fore]) { shape(f); const g = c.createRadialGradient(4, 140, 6, 4, 140, 240); g.addColorStop(0, "rgb(255,150,0)"); g.addColorStop(0.55, "rgb(190,60,0)"); g.addColorStop(1, "rgb(110,20,0)"); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.strokeStyle = "rgb(60,0,0)"; c.lineWidth = 3.5; for (let i = 0; i < 11; i++) { const a = -1.15 + i * 0.235; c.beginPath(); c.moveTo(4, 141); c.quadraticCurveTo(100 * Math.cos(a) + 4, 141 + 100 * Math.sin(a) - 9, 270 * Math.cos(a), 141 + 270 * Math.sin(a)); c.stroke(); } c.restore(); shape(f); c.strokeStyle = "rgb(255,255,0)"; c.lineWidth = 7; c.stroke(); } }
  const wt = new T.CanvasTexture(wing); wt.generateMipmaps = true; wt.minFilter = T.LinearMipmapLinearFilter;
  const bw = { position: [], uv: [], aS: [], index: [] }; for (const s of [1, -1]) { const b = bw.position.length / 3; bw.position.push(0, 0, 0.55, s, 0, 0.55, s, 0, -0.45, 0, 0, -0.45); bw.uv.push(0, 1, 1, 1, 1, 0, 0, 0); bw.aS.push(s, s, s, s); bw.index.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const ba = { aC: [], aR: [], aCol: [] }, bc = ["#ff4f9a", "#58a6ff", "#ffc247", "#c78bff", "#4fe0c0", "#ffffff", "#ff7fb3"], nb = Math.round(170 * q);
  for (let i = 0; i < nb; i++) { const a = R() * 6.283, hi = i % 3 === 0, r = hi ? 1 + Math.sqrt(R()) * 12 : i % 3 === 1 ? 0.5 + R() * 2.4 : 13 + R() * 5; ba.aC.push(Math.cos(a) * r * (hi ? 0.45 : 1), hi ? 6.5 + R() * 6.5 : 1.3 + R() * 3.2, hi ? -2.4 - R() * 4 : Math.sin(a) * r); ba.aR.push(R(), R(), R()); const c = new T.Color(bc[(R() * bc.length) | 0]); ba.aCol.push(c.r, c.g, c.b); }
  const lift = { value: 0 };
  scene.add(mesh(instanced(bw, nb, ba), `in vec3 aC,aR,aCol;in float aS;uniform float t,lift;out vec2 q;out vec3 c;out float f;
    vec3 path(float s){return aC+vec3(sin(s*.5+aR.x*20.)*1.5+sin(s*1.3+aR.y*9.)*.3,sin(s*.9+aR.z*14.)*.45+sin(s*2.7+aR.x*30.)*.1,cos(s*.43+aR.y*17.)*1.5);}
    void main(){q=uv;c=aCol;float s=t*(.7+.5*aR.x)+lift*(1.+aR.y);vec3 p=path(s),d=normalize(path(s+.06)-p);float fl=sin(t*(9.+5.*aR.y)+aR.z*40.)*.95+.35;f=.65+.35*fl;
    vec3 z=normalize(vec3(d.x,d.y*.4+.25,d.z)),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float k=.13+.12*aR.z;vec3 l=vec3(position.x*cos(fl),abs(position.x)*sin(fl),position.z)*k;
    p.y+=lift*(.3+aR.z)*.8;gl_Position=projectionMatrix*viewMatrix*vec4(p+x*l.x+y*l.y+z*l.z,1.);}`,
    `in vec2 q;in vec3 c;in float f;uniform sampler2D m;uniform float uFade;void main(){vec4 k=texture(m,q);if(k.a<.4)discard;vec3 r=mix(c*k.r*1.0,mix(c,vec3(1),.55)*1.25,k.g*.9)*f;o=vec4(r*uFade,.45*uFade*(.4+k.g));}`, { t: time, m: { value: wt }, uFade: U.uFade, lift }));

  // --- photos --------------------------------------------------------------
  const RING = 5.2, stops = photos.map((tex, i) => {
    const a = Math.PI / 2 - i / photos.length * 6.2832, show = { value: 0 }, m = mesh(geometry({ position: [-0.8, -1.1, 0, 0.8, -1.1, 0, 0.8, 0.98, 0, -0.8, 0.98, 0], uv: [-0.0667, -0.12, 1.0667, -0.12, 1.0667, 1.05, -0.0667, 1.05], index: [0, 1, 2, 0, 2, 3] }),
      `out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 q;uniform sampler2D m;uniform float show,uFade;void main(){if(!gl_FrontFacing)discard;vec3 c=vec3(.95,.925,.9)*(.96+.04*q.y);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)c=texture(m,q).rgb*.94;o=vec4(c*show*uFade,.0);}`, { m: { value: tex }, show, uFade: U.uFade });
    m.position.set(Math.cos(a) * RING, 2.75, Math.sin(a) * RING); m.lookAt(Math.cos(a) * 30, 2.6, Math.sin(a) * 30); m.rotateZ((i % 2 ? 1 : -1) * 0.035); m.visible = false; scene.add(m);
    return { a, m, show };
  });

  // --- portrait ------------------------------------------------------------
  // The garden's own flowers, photographed from above into one small picture sheet.
  const sheet = new T.WebGLRenderTarget(1024, 1024, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); {
    const stage = new T.Scene(), top = new T.OrthographicCamera(-1, 1, 1, -1, -5, 5); far = false;
    ["rose", "daisy", "primrose", "lily"].forEach((k, i) => { const g = {}; kinds[k](g); const m = mesh(geometry(g), `in float aV,aMid,aE;uniform vec3 at;out vec3 n;out float v,m,e;void main(){v=aV;m=aMid;e=aE;n=normal;vec3 p=position*at.z;gl_Position=vec4(at.xy+vec2(p.x,p.z+p.y*.12)*.5,.5-p.y*.3,1.);}`,
      `in vec3 n;in float v,m,e;void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;float l=max(0.,dot(N,normalize(vec3(-.45,.8,.5))))*.75+.25;l*=mix(.70,1.,smoothstep(0.,.6,v));l=l*(1.-.10*sin(v*22.)*(1.-m))+e*.22;o=vec4(l,m,0.,1.);}`, { at: { value: V((i % 2) - 0.5, (i >> 1) - 0.5, [1.62, 1.72, 1.95, 1.5][i]) } }); stage.add(m); });
    const before = renderer.getRenderTarget(); renderer.setRenderTarget(sheet); renderer.clear(); renderer.render(stage, top); renderer.setRenderTarget(before);
  }
  const PY = 11.2, pu = { t: time, uP: { value: 0 }, uTouch: { value: V(99, 99, 0) }, uFade: U.uFade, uOut: { value: 0 }, sheet: { value: sheet.texture } };
  const portrait = new T.Group();
  // isFlower: whole flowers in front; otherwise loose petals behind, closing the gaps
  const layer = (data, isFlower) => {
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), N = bin.length / 8, P = { aTo: new Float32Array(N * 3), aFrom: new Float32Array(N * 3), aCol: new Float32Array(N * 4) };
    for (let i = 0; i < N; i++) { const b = i * 8, x = (bin[b] + bin[b + 1] * 256) / 65535, y = (bin[b + 2] + bin[b + 3] * 256) / 65535, s = bin[b + 4] / (isFlower ? 30 : 50);
      P.aTo.set([(x - 0.5) * 4, (0.5 - y) * 4 * (1472 / 828), s / 414 * 4], i * 3); const [hx, hz] = heart(R() * 6.283, Math.sqrt(R())); P.aFrom.set([hx, 0.6 + R() * 0.5, hz], i * 3); P.aCol.set([bin[b + 5] / 255, bin[b + 6] / 255, bin[b + 7] / 255, R()], i * 4); }
    const m = mesh(instanced(quad(), N, P), `in vec3 aTo,aFrom;in vec4 aCol;uniform float t,uP,uOut;uniform vec3 uTouch;out vec2 q;out vec3 c;out float g;flat out float kind;
    void main(){q=position.xy;float s=aCol.w,k=clamp(uP*1.55-s*.55,0.,1.);float e=k*k*(3.-2.*k);float a=(1.-e)*(5.+3.*s)+s*6.;vec3 to=vec3(aTo.xy,0.);kind=floor(fract(s*37.7)*4.);
    to.z+=sin(aTo.x*1.6+t*.9)*.05+sin(aTo.y*1.3-t*.7)*.05;vec2 dv=to.xy-uTouch.xy;float dd=length(dv);float push=uTouch.z*exp(-dd*dd*2.6);to.xy+=normalize(dv+.0001)*push*.55;to.z+=push*(.5+s);
    ${isFlower ? "to.z+=.16-aTo.z*1.3+fract(s*91.3)*.02;" : "to.z-=.05;"}
    float R=3.2*(1.-e)*(.4+s);vec3 mid=vec3(cos(a)*R,mix(aFrom.y-${PY},to.y,e),sin(a)*R+0.);vec3 p=mix(aFrom-vec3(0,${PY},0),mid,smoothstep(0.,.35,k));p=mix(p,to,smoothstep(.45,1.,e));p.y-=uOut*uOut*(4.+9.*s);p.x+=uOut*sin(s*40.+t)*1.4;
    float sz=mix(${isFlower ? ".10" : ".035"},aTo.z*${isFlower ? "1.42" : "1.5"},smoothstep(.5,1.,e))*step(.0001,uP);float an=s*6.283+(1.-e)*t*(s>.5?1.6:-1.6)+push*4.;${isFlower ? "an+=sin(t*.6+s*30.)*.12;" : "an=mix(an,(s-.5)*2.6,e*(1.-min(1.,push)));"}mat2 r=mat2(cos(an),sin(an),-sin(an),cos(an));vec2 l=r*(position.xy${isFlower ? "" : "*vec2(1.,.8)"})*sz;
    vec3 wild=kind<.5?vec3(1.,.42,.55):kind<1.5?vec3(1.,.95,.90):kind<2.5?vec3(.55,.50,1.):vec3(1.,.68,.45);c=mix(wild,aCol.rgb,smoothstep(.55,.95,e));g=(1.-e)*.3+push*.35;c*=.96+.07*sin(t*2.+s*50.);
    vec4 v=modelViewMatrix*vec4(p,1.);v.xy+=l;gl_Position=projectionMatrix*v;}`,
    isFlower ? `in vec2 q;in vec3 c;in float g;flat in float kind;uniform float uFade;uniform sampler2D sheet;void main(){vec2 u=(vec2(mod(kind,2.),floor(kind*.5))+clamp(q*.5+.5,.01,.99))*.5;vec4 k=texture(sheet,u);if(k.a<.5)discard;float l=max(k.r/k.a,.60),m=k.g/k.a;float y=dot(c,vec3(.3,.59,.11));vec3 p=c*(.40+.82*l);p+=c*(1.-c)*smoothstep(.75,1.15,l)*.25;vec3 gold=(c*.5+vec3(.70,.50,.18)*(y+.04))*(.85+.25*l);o=vec4(mix(p,gold,m*.72)*uFade,.06+g);}`
      : `in vec2 q;in vec3 c;in float g;uniform float uFade;void main(){float r=dot(q,q);if(r>1.)discard;o=vec4(c*.80*uFade,.03+g*.6);}`, pu);
    portrait.add(m);
  };
  layer(portraitData, false); layer(flowerData, true);
  portrait.position.y = PY; portrait.visible = false; scene.add(portrait);

  // --- fireworks: round ones, and hearts ------------------------------------
  const FN = 170, FB = 9, fw = { position: [], aD: [], aH: [], aB: [] }; for (let b = 0; b < FB; b++) for (let i = 0; i < FN; i++) {
    const y = 1 - 2 * (i + 0.5) / FN, a = i * 2.39996, k = Math.sqrt(1 - y * y), s = 0.8 + R() * 0.25, h = heart(i / FN * 6.2832), f = i % 4 ? 0.97 + R() * 0.06 : 0.35 + R() * 0.5; fw.position.push(0, 0, 0); fw.aD.push(Math.cos(a) * k * s, y * s, Math.sin(a) * k * s); fw.aH.push(h[0] / 12.5 * f, -h[1] / 12.5 * f, (R() - 0.5) * 0.12); fw.aB.push(b, R()); }
  const at = Array.from({ length: FB }, () => new T.Vector4(0, 0, 0, 9)), fc = Array.from({ length: FB }, () => new T.Vector4(1, 1, 1, 0));
  const fire = points(geometry(fw), { t: time, H, at: { value: at }, fc: { value: fc } }, `in vec3 aD,aH;in vec2 aB;uniform vec4 at[${FB}],fc[${FB}];uniform float H,t;out vec3 c;void main(){int b=int(aB.x+.5);float a=at[b].w;float e=1.-exp(-a*2.6);vec3 p=at[b].xyz+mix(aD*3.6,aH*3.1,fc[b].w)*e+vec3(0,-a*a*.38,0);float f=smoothstep(2.9,.7,a)*step(0.,a);f*=.65+.35*sin(t*20.*(.5+aB.y)+aB.y*50.);c=mix(vec3(1.,.95,.85),fc[b].rgb,smoothstep(0.,.35,a))*f*2.1;vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=clamp(H*.30/-v.z,1.,28.);gl_Position=projectionMatrix*v;}`, `in vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(c*(smoothstep(.5,.0,d)+.35*exp(-d*3.)*smoothstep(1.,.6,d)),.8);}`);
  fire.visible = false; scene.add(fire); let next = 0, burstNo = 0;
  const burst = (x, y, z, isHeart) => { const i = burstNo++ % FB, c = new T.Color(isHeart ? ["#ff3f86", "#ff7fae", "#ffb25e"][burstNo % 3] : bc[(Math.random() * 5) | 0]); at[i].set(x, y, z, 0); fc[i].set(c.r, c.g, c.b, isHeart ? 1 : 0); };

  // --- paper lanterns --------------------------------------------------------
  const nl = Math.round(120 * q), la = { aP: [], aR: [] }; for (let i = 0; i < nl; i++) { const near = i % 5 === 0; la.aP.push((R() - 0.5) * (near ? 16 : 44), R(), near ? -7 - R() * 4 : -9 - R() * 30); la.aR.push(R(), R(), R()); }
  const lanternRise = { value: 0 };
  const lanterns = mesh(instanced(surface({}, (u, v) => { const a = -u * 6.2832, r = 0.26 + 0.12 * Math.sin(Math.pow(v, 0.8) * 2.6) - (v > 0.94 ? (v - 0.94) * 4 : 0); return [Math.cos(a) * r, v * 0.82, Math.sin(a) * r]; }, 12, 9, (u, v) => ({ aV: v })), nl, la),
    `in vec3 aP,aR;in float aV;uniform float t,rise;out float v,f,k;void main(){v=aV;f=.88+.12*sin(t*(5.+aR.x*3.)+aR.y*30.);float y=rise*(.55+.35*aR.x)-aP.y*17.;float l=mod(max(y,0.),30.);k=step(.001,y)*smoothstep(0.,1.5,l)*smoothstep(30.,24.,l);vec3 p=position;float w=sin(t*.6+aR.z*20.)*.09;p.xy+=vec2(-p.y,p.x)*w;p*=(.75+.5*aR.y)*k;vec3 c=vec3(aP.x+sin(t*.25+aR.y*20.)*.7,.4+l,aP.z);gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);if(k<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
    `in float v,f,k;void main(){vec3 c=mix(vec3(1.,.83,.42)*1.25,vec3(.93,.24,.16),smoothstep(0.,1.,v*.95));c+=vec3(.6,.4,.15)*exp(-v*7.);c*=f*(.9+.1*smoothstep(.03,.0,v));o=vec4(c,.62*f);}`, { t: time, rise: lanternRise });
  lanterns.visible = false; scene.add(lanterns);

  // --- the sky writes to her -------------------------------------------------
  const NS = Math.round(9000 * q), sky2 = { position: new Float32Array(NS * 3), aA: new Float32Array(NS * 4), aB: new Float32Array(NS * 4), aFrom: new Float32Array(NS * 3), aR: new Float32Array(NS * 2) };
  for (let i = 0; i < NS; i++) { const [hx, hz] = heart(R() * 6.283, Math.sqrt(R())); sky2.aFrom.set([hx, 0.8, hz], i * 3); sky2.aR.set([R(), R()], i * 2); }
  const skyGeo = geometry(sky2), su = { t: time, H, uGather: { value: 0 }, uMorph: { value: 0 }, uAt: { value: V(0, 10.4, -5) }, uS: { value: 10 } };
  const writing = points(skyGeo, su, `in vec4 aA,aB;in vec3 aFrom;in vec2 aR;uniform float t,H,uGather,uMorph,uS;uniform vec3 uAt;out vec3 c;out float f;
    void main(){float g=clamp(uGather*1.5-aR.x*.5,0.,1.);g=g*g*(3.-2.*g);float m=clamp(uMorph*1.4-aR.y*.4,0.,1.);m=m*m*(3.-2.*m);vec3 to=mix(vec3(aA.xy,0.),vec3(aB.xy,0.),m)*uS;float b=sin(m*3.1416);float an=aR.x*40.;to+=vec3(cos(an+t),sin(an*1.3+t),sin(an*2.))*b*uS*.13*(.3+aR.y);
     to+=vec3(sin(t*1.3+aR.x*60.),cos(t*1.1+aR.y*60.),0.)*uS*.0016;vec3 p=mix(aFrom,uAt+to,g);float a=(1.-g)*(6.+aR.y*5.)+aR.x*6.28;p+=vec3(cos(a),.25*sin(a*2.),sin(a))*sin(g*3.1416)*(2.+5.*aR.y);
     float tone=mix(aA.z,aB.z,m);vec3 gold=vec3(1.,.77,.42),rose=vec3(1.,.36,.62),white=vec3(1.,.93,.88);c=tone<.5?mix(white,gold,.35+.5*aR.x):tone<1.5?mix(gold,vec3(1.,.55,.25),aR.y*.6):mix(rose,vec3(1.,.65,.78),aR.y);
     float tw=pow(.5+.5*sin(t*(1.5+aR.x*3.)+aR.y*80.),6.);f=(.62+1.2*tw)*smoothstep(0.,.05,uGather)*mix(.6,1.,g);vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=clamp(H*uS*.0088*(.7+.5*aR.x+.9*tw)/-v.z,1.4,16.);gl_Position=projectionMatrix*v;}`,
    `in vec3 c;in float f;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(c*smoothstep(1.,.15,d)*f,.42*f);}`);
  writing.visible = false; writing.material.depthTest = false; writing.renderOrder = 6; scene.add(writing);
  // Turns words drawn on a canvas into places for the lights. Coordinates are -0.5..0.5 across.
  function sample(draw, target) {
    const c = document.createElement("canvas"), S = 720; c.width = S; c.height = S; const x = c.getContext("2d", { willReadFrequently: true }); x.textAlign = "center"; x.textBaseline = "alphabetic"; draw(x, S);
    const d = x.getImageData(0, 0, S, S).data, hits = []; for (let i = 0; i < S * S; i++) if (d[i * 4 + 3] > 140) hits.push(i);
    for (let i = 0; i < NS; i++) { const h = hits[(R() * hits.length) | 0] ?? 0; target.set([((h % S) + R()) / S - 0.5, 0.5 - ((h / S | 0) + R()) / S, d[h * 4] > 200 ? (d[h * 4 + 1] > 200 ? 0 : 2) : 1, 0], i * 4); }
  }
  const white = "#ffffff", goldInk = "#64ff00", roseInk = "#ff0000";
  const fitText = (x, text, font, size, y, w, ink) => { x.font = font.replace("%", size); const k = Math.min(1, w / x.measureText(text).width); x.font = font.replace("%", size * k); x.fillStyle = ink; x.fillText(text, 360, y); x.strokeStyle = ink; x.lineWidth = 5; x.lineJoin = "round"; x.strokeText(text, 360, y); };
  function write(name) {
    const serif = 'italic 500 %px "Cormorant Garamond", Georgia, serif', hand = "500 %px Caveat, cursive";
    sample((x) => { fitText(x, "Happy", serif, 205, 165, 690, white); fitText(x, "Birthday", serif, 205, 345, 700, white); fitText(x, name, hand, 340, 610, 690, goldInk); }, skyGeo.attributes.aA.array);
    sample((x) => { x.strokeStyle = roseInk; x.lineWidth = 13; x.lineJoin = "round"; x.beginPath(); for (let i = 0; i <= 120; i++) { const [a, b] = heart(i / 120 * 6.2832); x[i ? "lineTo" : "moveTo"](360 + a * 26.5, 372 + b * 25.5); } x.closePath(); x.stroke(); fitText(x, "I love you", serif, 150, 325, 440, white); fitText(x, name, hand, 170, 465, 330, goldInk); }, skyGeo.attributes.aB.array);
    skyGeo.attributes.aA.needsUpdate = skyGeo.attributes.aB.needsUpdate = true;
  }

  return {
    scene, stops, portrait, sheet, moonShow, pu, U, H, lift, RING, PY,
    write, su, burst, detail,
    // everything that belongs to the last scene
    sky(on) { fire.visible = lanterns.visible = writing.visible = on; if (!on) { for (const a of at) a.w = 9; su.uGather.value = su.uMorph.value = 0; lanternRise.value = 0; } },
    party(dt, going) { lanternRise.value += dt; for (const a of at) a.w += dt; if (going && (next -= dt) < 0) { next = 0.9 + Math.random() * 0.9; burst((Math.random() - 0.5) * 15, 7 + Math.random() * 12, -14 - Math.random() * 8, burstNo % 2 === 0); } },
  };
}
