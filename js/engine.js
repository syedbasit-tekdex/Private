// Renderer, glow, and the geometry helpers shared by every scene.
import * as T from "./vendor/three.js";
T.ColorManagement.enabled = false;

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function random(seed) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Samples a surface fn(u, v) -> [x, y, z] into `out`. extra(u, v) returns more attributes.
export function surface(out, fn, nu, nv, extra) {
  out.position ??= []; out.normal ??= []; out.index ??= [];
  const base = out.position.length / 3, e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = fn(u, v);
    const a = fn(Math.min(1, u + e), v), b = fn(Math.max(0, u - e), v), c = fn(u, Math.min(1, v + e)), d = fn(u, Math.max(0, v - e));
    const n = V(a[0] - b[0], a[1] - b[1], a[2] - b[2]).cross(V(c[0] - d[0], c[1] - d[1], c[2] - d[2]));
    if (n.lengthSq() < 1e-16) n.set(0, 1, 0); n.normalize();
    out.position.push(...p); out.normal.push(n.x, n.y, n.z);
    const x = extra?.(u, v) ?? {};
    for (const k in x) (out[k] ??= []).push(...[x[k]].flat());
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    out.index.push(a, b, d, a, d, c);
  }
  return out;
}
export function geometry(o, G = T.BufferGeometry) {
  const g = new G(), n = o.position.length / 3;
  for (const k in o) if (k !== "index") g.setAttribute(k, new T.BufferAttribute(new Float32Array(o[k]), o[k].length / n));
  if (o.index) g.setIndex(o.index);
  return g;
}
export function instanced(o, count, attrs) {
  const g = geometry(o, T.InstancedBufferGeometry); g.instanceCount = count;
  for (const k in attrs) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(attrs[k]), attrs[k].length / count));
  return g;
}
export function mesh(g, vertexShader, fragmentShader, uniforms = {}, opts = {}) {
  const m = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader, fragmentShader: "layout(location=0) out highp vec4 o;\n" + fragmentShader, uniforms, side: T.DoubleSide, ...opts }));
  m.frustumCulled = false; return m;
}
export const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
export const quad = () => ({ position: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], index: [0, 1, 2, 0, 2, 3] });

// One rose petal. o = how far the flower is open (0 bud, 1 full).
// Returns the surface point for x in -1..1 (across) and v in 0..1 (base to tip).
export function rosePetal(t, theta, o, seed) {
  const L = mix(0.5, 1.02, t), W = mix(0.27, 0.62, t), r0 = mix(0.02, 0.13, t), y0 = mix(0.12, -0.12, t);
  const lean = mix(0.02, 1.02, Math.pow(t, 0.9)) * mix(0.12, 1, o), curl = mix(-0.75, 0.95, t) * mix(0.45, 1, o) - (1 - o) * 0.5 * t;
  const N = 14, R = [r0], Y = [y0];
  for (let i = 0; i < N; i++) { const s = (i + 0.5) / N, a = lean * (0.55 + 0.6 * s) + curl * s * s * s + (1 - s) * 0.5 * (0.4 + t); R.push(Math.max(0.015, R[i] + Math.sin(a) * L / N)); Y.push(Y[i] + Math.cos(a) * L / N); }
  const at = (A, v) => { const f = clamp(v) * N, i = Math.min(N - 1, f | 0); return mix(A[i], A[i + 1], f - i); };
  const width = (v) => W * Math.pow(v + 0.04, 0.55) * Math.sqrt(Math.max(0.0, 1 - Math.pow(v, 7) * 0.86));
  const point = (x, v) => {
    const w = width(v), tip = 1 - 0.07 * x * x * v, r = at(R, v * tip), a = theta + (x * w) / Math.max(r, 0.17);
    const ruffle = Math.sin(x * 5 + seed * 7) * 0.022 * v * v * (0.3 + t) - x * x * 0.05 * v * t;
    return [Math.cos(a) * (r + ruffle * 0.6), at(Y, v * tip) + ruffle, Math.sin(a) * (r + ruffle * 0.6)];
  };
  return { point, width, L };
}

export class Engine {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false }));
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = false; r.setClearColor(0x000000, 0);
    this.cam = new T.PerspectiveCamera(50, 1, 0.02, 200);
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.px = { value: 1 };
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    const half = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.a = [half(), half()]; this.b = [half(), half()];
    this.fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fsScene = new T.Scene();
    const vs = "out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
    const fs = (f, uniforms) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: "in vec2 u;out highp vec4 o;" + f, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });
    // The alpha channel of the scene says how much each pixel should glow.
    this.pick = fs("uniform sampler2D t;uniform vec2 s;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec4 q=texture(t,u+s*(vec2(i&1,i>>1)*2.-1.));c+=min(q.rgb,vec3(3))*clamp(q.a,0.,1.);}o=vec4(c*.25,1);}", { t: { value: null }, s: { value: new T.Vector2() } });
    this.blur = fs("uniform sampler2D t;uniform vec2 s;void main(){vec3 c=texture(t,u).rgb*.2;c+=(texture(t,u+s*1.4).rgb+texture(t,u-s*1.4).rgb)*.19;c+=(texture(t,u+s*3.3).rgb+texture(t,u-s*3.3).rgb)*.13;c+=(texture(t,u+s*5.2).rgb+texture(t,u-s*5.2).rgb)*.08;o=vec4(c,1);}", { t: { value: null }, s: { value: new T.Vector2() } });
    this.fin = fs("uniform sampler2D t,a,b;uniform float f,k;void main(){vec2 z=u-vec2(.5,.56);vec3 c=texture(t,u).rgb+vec3(.085,.022,.082)*exp(-dot(z,z)*5.)*(1.-min(1.,texture(t,u).a*0.+dot(texture(t,u).rgb,vec3(1))*1.5))+k*(texture(a,u).rgb*.75+texture(b,u).rgb*.95);float m=max(c.r,max(c.g,c.b));if(m>.92)c=mix(c*(.92+.08*(1.-exp(-(m-.92)*2.5)))/m,vec3(1),smoothstep(1.,4.,m)*.55);vec2 v=u-.5;c*=1.-.45*dot(v,v);float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);o=vec4(c*f+(n-.5)/200.,1);}", { t: { value: null }, a: { value: null }, b: { value: null }, f: { value: 1 }, k: { value: 1 } });
    this.fsMesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.pick); this.fsMesh.frustumCulled = false; this.fsScene.add(this.fsMesh);
    this.slow = 0; this.resize(); addEventListener("resize", () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
    const W = Math.round(w * this.dpr), H = Math.round(h * this.dpr); this.px.value = H;
    this.main.setSize(W, H);
    for (const t of this.a) t.setSize(Math.ceil(W / 4), Math.ceil(H / 4)); for (const t of this.b) t.setSize(Math.ceil(W / 14), Math.ceil(H / 14));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // Drops the resolution a little if the phone cannot keep up.
  measure(dt) {
    this.slow = dt > 0.027 ? this.slow + 1 : Math.max(0, this.slow - 1.5);
    if (this.slow > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr * 0.82); this.slow = 0; this.resize(); }
  }
  pass(m, target) { this.fsMesh.material = m; this.r.setRenderTarget(target); this.r.render(this.fsScene, this.fsCam); }
  render(scene) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, this.cam);
    const step = (src, m, dst, x, y) => { m.uniforms.t.value = src.texture; m.uniforms.s.value.set(x, y); this.pass(m, dst); };
    const [a, a2] = this.a, [b, b2] = this.b;
    step(this.main, this.pick, a, 1 / this.main.width, 1 / this.main.height);
    step(a, this.blur, a2, 1 / a.width, 0); step(a2, this.blur, a, 0, 1 / a.height);
    step(a, this.blur, b2, 1 / b.width, 0); step(b2, this.blur, b, 0, 1 / b.height);
    const u = this.fin.uniforms; u.t.value = this.main.texture; u.a.value = a.texture; u.b.value = b.texture; this.pass(this.fin, null);
  }
}

// Petals that drift through the dark in the first scenes.
export function driftingPetals(time) {
  const R = random(4), n = 46, a = { aPos: [], aRnd: [] };
  for (let i = 0; i < n; i++) { a.aPos.push(R() * 2 - 1, R(), R() * 2 - 1); a.aRnd.push(R(), R(), R()); }
  const g = instanced(surface({}, (u, v) => { const x = u * 2 - 1, w = Math.sin(Math.PI * Math.pow(v, 0.7)) * 0.42; return [x * w, v - 0.5, x * x * 0.16 + (v - 0.5) * (v - 0.5) * 0.4]; }, 4, 5, (u, v) => ({ aV: v })), n, a);
  return mesh(g, `in vec3 aPos,aRnd;in float aV;uniform float t;out float v;out vec3 q;out float l;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){v=aV;q=aRnd;vec3 p=position*(.09+.09*aRnd.x);float a=t*(.4+aRnd.y)+aRnd.z*9.;p.xy*=rot(a);p.yz*=rot(a*.7+aRnd.x*6.);p.xz*=rot(a*.4);
    vec3 c=vec3(aPos.x*3.6,mod(aPos.y*8.-t*(.16+.2*aRnd.x),8.)-3.6,aPos.z*2.6);c.x+=sin(t*.5+aRnd.y*9.)*.35;
    l=.55+.45*sin(a*1.3);gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);}`,
    `in float v;in vec3 q;in float l;void main(){vec3 c=mix(vec3(.42,.02,.16),vec3(1.,.36,.58),v*.7+.3*q.x)*(.35+l*.65);o=vec4(c,.35);}`, { t: time });
}
