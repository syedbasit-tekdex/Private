import * as T from "../vendor/three.js";
import { V, mix, random, surface, geometry, instanced, mesh, additive, quad, rosePetal } from "../engine.js";

export function makeCake(time, count) {
  const scene = new T.Scene(), R = random(12), lit = { value: 1 };
  const flames = Array.from({ length: count }, () => ({ on: 0, smoke: 9 }));
  const VS = `out vec3 n,p;in vec3 aCol;out vec3 c;void main(){c=aCol;n=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const LIGHT = `uniform float lit,t;in vec3 n,p;in vec3 c;
    void main(){vec3 N=normalize(n),E=normalize(cameraPosition-p);if(dot(N,E)<0.)N=-N;
    vec3 L=vec3(0,2.75,.1)-p;float d=length(L);L/=d;float fl=lit*(1.+.05*sin(t*11.)+.04*sin(t*17.3));
    float candle=(.25+.75*max(0.,dot(N,L)*.7+.3))*fl*3.1/(1.+d*d*.75);
    float key=max(0.,dot(N,normalize(vec3(-.6,.7,.9)))*.75+.25);float rim=pow(1.-max(0.,dot(N,E)),3.);
    vec3 q=c*(vec3(1.,.66,.38)*candle+vec3(.46,.32,.5)*key*.62+vec3(.12,.07,.16))+rim*vec3(.5,.2,.38)*.3;
    float s=pow(max(0.,dot(N,normalize(L+E))),40.);q+=s*vec3(1.,.8,.6)*.25*fl;o=vec4(q,.12*fl);}`;
  const U = { lit, t: time }, shape = {};
  const col = (hex) => { const k = new T.Color(hex); return [k.r, k.g, k.b]; };
  const cream = col("#ffeef0"), blush = col("#f4a3b8"), gold = col("#e8b765"), deep = col("#c73a68");
  const turn = (profile, c, seg = 72, bend = (a, r, y) => [r, y]) => surface(shape, (u, v) => {
    const f = v * (profile.length - 1), i = Math.min(profile.length - 2, f | 0), k = f - i, a = -u * Math.PI * 2;
    const [r, y] = bend(a, mix(profile[i][0], profile[i + 1][0], k), mix(profile[i][1], profile[i + 1][1], k));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }, seg, (profile.length - 1) * 2, () => ({ aCol: c }));
  const tier = (r, y, h, c) => turn([[r, y], [r, y + h - 0.12], [r - 0.02, y + h - 0.05], [r - 0.07, y + h], [r * 0.5, y + h], [0.001, y + h]], c);
  // plate and stand
  turn([[0.001, -0.3], [0.55, -0.3], [0.5, -0.24], [0.16, -0.16], [0.14, 0], [1.5, 0.0], [1.62, 0.05], [1.6, 0.07], [1.45, 0.03], [0.001, 0.03]], gold);
  tier(1.2, 0.03, 0.82, blush); tier(0.76, 0.85, 0.72, cream);
  // icing that runs over the edges
  const drip = (r, y, c, seed) => turn([[r - 0.1, y + 0.02], [r + 0.0, y + 0.025], [r + 0.035, y - 0.03], [r + 0.04, y - 0.13], [r + 0.03, y - 0.24], [r + 0.005, y - 0.27]], c, 150, (a, rr, yy) => {
    const w = Math.pow(0.5 + 0.5 * Math.sin(a * 13 + Math.sin(a * 3 + seed) * 1.4), 1.7) * (0.65 + 0.35 * Math.sin(a * 5 + seed)); const k = yy < y - 0.05 ? w + 0.12 : 1; return [rr, y - 0.03 + (yy - y + 0.03) * k];
  });
  drip(1.2, 0.85, cream, 1); drip(0.76, 1.57, deep, 4);
  // piped beads
  const ball = (x, y, z, r, c) => surface(shape, (u, v) => { const a = -u * 6.2832, b = (v - 0.5) * Math.PI; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r, z + Math.sin(a) * Math.cos(b) * r]; }, 8, 6, () => ({ aCol: c }));
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.2832; ball(Math.cos(a) * 1.22, 0.08, Math.sin(a) * 1.22, 0.075, cream); }
  for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832; ball(Math.cos(a) * 0.79, 0.89, Math.sin(a) * 0.79, 0.055, cream); }
  for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) { const a = k / 9 * 6.2832 + i * 0.05, y = 0.28 + i * 0.09; ball(Math.cos(a) * 1.21, y, Math.sin(a) * 1.21, 0.022, gold); }
  // sugar roses
  const rose = (pos, dir, s, c) => {
    const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize());
    for (let i = 0; i < 13; i++) { const t = i / 12, p = rosePetal(t, i * 2.4, 0.92, i), k = c.map((x) => mix(x * 0.72, mix(x, 1, 0.35), t));
      surface(shape, (u, v) => { const w = V(...p.point(u * 2 - 1, v)).multiplyScalar(s).applyQuaternion(q); return [w.x + pos[0], w.y + pos[1], w.z + pos[2]]; }, 5, 5, () => ({ aCol: k })); }
  };
  for (const [a, s, c] of [[1.15, 0.24, deep], [1.55, 0.29, blush], [1.98, 0.23, cream], [0.8, 0.17, cream], [2.35, 0.17, deep], [4.4, 0.25, blush], [4.9, 0.22, deep]]) rose([Math.cos(a) * 0.93, 0.87, Math.sin(a) * 0.93], [Math.cos(a) * 0.7, 0.75, Math.sin(a) * 0.7], s, c);
  // candles
  const wicks = [];
  for (let i = 0; i < count; i++) {
    const a = i / count * 6.2832 + 1.2, r = count > 1 ? 0.42 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.56, c = i % 2 ? blush : cream;
    surface(shape, (u, v) => { const b = -u * 6.2832, rr = 0.036 + 0.004 * Math.sin(b * 3 + v * 30); return [x + Math.cos(b) * rr, 1.56 + v * h, z + Math.sin(b) * rr]; }, 12, 24, () => ({ aCol: c }));
    ball(x, 1.56 + h, z, 0.034, c); wicks.push(V(x, 1.56 + h + 0.03, z));
  }
  const cake = mesh(geometry(shape), VS, LIGHT, U); scene.add(cake);

  // flames, each with its own halo
  const on = new Float32Array(count), sm = new Float32Array(count).fill(9);
  const fg = instanced(quad(), count, { aPos: wicks.flatMap((w) => [w.x, w.y, w.z]), aId: wicks.map((_, i) => i) });
  fg.setAttribute("aOn", new T.InstancedBufferAttribute(on, 1)); fg.setAttribute("aSm", new T.InstancedBufferAttribute(sm, 1));
  const flame = mesh(fg, `in vec3 aPos;in float aId,aOn,aSm;uniform float t;out vec2 q;out float f,i;void main(){q=position.xy;f=aOn;i=aId;vec4 c=viewMatrix*vec4(aPos+vec3(0,.12,0),1.);c.xy+=position.xy*.42;c.z+=.02;gl_Position=projectionMatrix*c;}`,
    `in vec2 q;in float f,i;uniform float t;void main(){vec2 p=q*.42;float s=i*7.;p.x+=(sin(t*7.+s)*.012+sin(t*13.+s)*.006)*(p.y+.12)*5.;
     float y=(p.y+.12)/.27;float w=.043*sqrt(max(0.,y))*pow(max(0.,1.-y),.75)*2.1;float d=y>0.&&y<1.?smoothstep(1.,.35,abs(p.x)/max(w,1e-4)):0.;
     vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.93,.62),d*smoothstep(1.,.2,y))*d*1.5;c+=vec3(.15,.3,1.)*d*smoothstep(.2,0.,y)*.8;
     float g=exp(-dot(p,p)*48.)*.42*(1.+.08*sin(t*11.+s));c+=vec3(1.,.5,.2)*g*smoothstep(1.,.5,length(q));o=vec4(c*f,.6*f*d);}`, { t: time }, additive);
  const smoke = mesh(instanced(quad(), count * 6, { aPos: wicks.flatMap((w) => Array(6).fill([w.x, w.y, w.z]).flat()), aK: Array.from({ length: count * 6 }, (_, i) => i % 6) }),
    `in vec3 aPos;in float aK;uniform float t;uniform float s[12];out vec2 q;out float f;void main(){int id=gl_InstanceID/6;float a=s[id]-aK*.16;q=position.xy;f=a>0.?smoothstep(0.,.25,a)*smoothstep(2.6,.6,a):0.;
     vec4 c=viewMatrix*vec4(aPos+vec3(sin(a*3.+aK)*.07*a,a*.42,0.),1.);c.xy+=position.xy*(.05+a*.13);gl_Position=projectionMatrix*c;}`,
    `in vec2 q;in float f;void main(){float d=exp(-dot(q,q)*3.5)*smoothstep(1.,.6,length(q));o=vec4(vec3(.62,.55,.68)*d*f*.13,0.);}`, { t: time, s: { value: new Float32Array(12).fill(9) } }, additive);
  flame.renderOrder = smoke.renderOrder = 5; scene.add(flame, smoke);

  return {
    scene, wicks, flames,
    blow(i) { if (flames[i].want === 0) return false; flames[i].want = 0; flames[i].smoke = 0; return true; },
    light() { flames.forEach((f, i) => { f.want = 1; f.on = 0; f.delay = 0.5 + i * 0.35; f.smoke = 9; }); },
    left: () => flames.filter((f) => f.want).length,
    update(dt) {
      let sum = 0;
      flames.forEach((f, i) => { if (f.delay > 0) f.delay -= dt; else f.on = mix(f.on, f.want ?? 0, 1 - Math.exp(-dt * (f.want ? 4 : 14))); f.smoke += dt; on[i] = f.on; smoke.material.uniforms.s.value[i] = f.smoke; sum += f.on; });
      fg.attributes.aOn.needsUpdate = true; lit.value = sum / count;
    },
  };
}
