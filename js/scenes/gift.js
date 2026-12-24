// The present: foil-heart wrapping, satin ribbon, and light waiting inside.
import * as T from "../vendor/three.js";
import { V, mix, clamp, ease, random, surface, geometry, instanced, mesh, additive, quad } from "../engine.js";

export function makeGift(time) {
  const scene = new T.Scene(), all = new T.Group(), lid = new T.Group(), glow = { value: 0 }; scene.add(all); all.add(lid); all.rotation.y = -0.5;
  const VS = `in vec2 aU;in float aM;out vec3 n,p,l;out vec2 q;out float m;void main(){q=aU;m=aM;l=position;n=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const FS = `uniform float t,glow;in vec3 n,p,l;in vec2 q;in float m;
   float heart(vec2 a){a.y+=.32;a.x=abs(a.x);if(a.y+a.x>1.)return length(a-vec2(.25,.75))-.3536;vec2 b=a-vec2(0,1),c=a-.5*max(a.x+a.y,0.);return sqrt(min(dot(b,b),dot(c,c)))*sign(a.x-a.y);}
   void main(){vec3 N=normalize(n),E=normalize(cameraPosition-p);if(dot(N,E)<0.)N=-N;vec3 K=normalize(vec3(-.55,.85,.75)),K2=normalize(vec3(.95,.25,.35)),H=normalize(K+E),H2=normalize(K2+E);
    float d=max(0.,dot(N,K)),d2=max(0.,dot(N,K2)),f=pow(1.-max(0.,dot(N,E)),3.);vec3 c;float g=.06;
    vec3 R=reflect(-E,N);float env=smoothstep(-.2,.9,R.y)*.55+.45*smoothstep(.55,.95,sin(R.x*3.+R.y*2.+1.)*.5+.5);
    if(m<.5){vec2 s=q*3.6;float row=floor(s.y);s.x+=mod(row,2.)*.5;vec2 z=(fract(s)-.5)*3.4;z.y+=.1;float h=heart(z),w=fwidth(h);float k=smoothstep(w,-w,h);
      float grain=.97+.03*sin(q.x*90.)*sin(q.y*90.);vec3 b=vec3(.50,.02,.17)*grain;vec3 base=b*(.20+.95*d+.35*d2)+vec3(1.,.35,.55)*(pow(max(0.,dot(N,H)),28.)*.28)+vec3(.7,.1,.35)*f*.6;
      vec3 foil=vec3(1.,.72,.42)*(.16+.55*d+.75*env*env+.9*pow(max(0.,dot(N,H)),10.));float tw=pow(.5+.5*sin(t*1.6+dot(floor(s),vec2(7.3,3.1))),8.);foil*=1.+tw*.9;c=mix(base,foil,k);g+=k*(.12+.5*tw);}
    else{vec3 b=m<1.5?vec3(1.,.70,.68):vec3(1.,.68,.32);float weave=.985+.015*sin(q.y*260.);float sh=pow(max(0.,dot(N,H)),9.)*.55+pow(max(0.,dot(N,H2)),14.)*.4;
      c=b*weave*(.26+.62*d*d+.22*d+.24*d2+.16*env)+b*b*sh*.8+vec3(1.,.45,.6)*f*.35;float edge=smoothstep(.43,.46,abs(q.x));if(m<1.5)c=mix(c,vec3(1.,.72,.40)*(.25+.6*d+.6*env+sh),edge);g+=sh*.35;}
    c+=vec3(1.,.62,.28)*glow*exp(-abs(l.y-1.18)*3.2)*.75;o=vec4(c,g+glow*.15);}`;
  const U = { t: time, glow }, W = 1.0, round = (a, w) => { const c = Math.cos(a), s = Math.sin(a), r = w / Math.pow(Math.abs(c) ** 14 + Math.abs(s) ** 14, 1 / 14); return [c * r, s * r]; };
  const wrap = (out, pts, y0) => surface(out, (u, v) => { const f = v * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), k = f - i, [x, z] = round(-u * 6.28318 + 0.785398, mix(pts[i][0], pts[i + 1][0], k)); return [x, mix(pts[i][1], pts[i + 1][1], k), z]; }, 128, (pts.length - 1) * 2, (u, v) => { const f = v * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), k = f - i, w = mix(pts[i][0], pts[i + 1][0], k), y = mix(pts[i][1], pts[i + 1][1], k), [x, z] = round(-u * 6.28318 + 0.785398, w), side = Math.abs(x) > Math.abs(z); return { aU: w < W * 0.93 ? [x, z] : [side ? z : x, y], aM: 0 }; });
  // a flat ribbon that follows a path fn(s) -> [centre, side direction]
  const band = (out, path, n, width, mat = 1, twist = () => 1) => surface(out, (u, v) => { const [c, side] = path(v), w = (u - 0.5) * width * twist(v); return [c[0] + side[0] * w, c[1] + side[1] * w, c[2] + side[2] * w]; }, 6, n, (u, v) => ({ aU: [u - 0.5, v * 2], aM: mat }));
  const strips = (out, pts, width) => { for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos(k * 1.5708)), s = Math.round(Math.sin(k * 1.5708)); band(out, (v) => { const f = v * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), j = f - i, r = mix(pts[i][0], pts[i + 1][0], j), y = mix(pts[i][1], pts[i + 1][1], j); return [[c * r, y, s * r], [-s, 0, c]]; }, (pts.length - 1) * 3, width); } };
  const body = {}, top = {};
  wrap(body, [[W * 0.985, 0], [W, 0.03], [W, 1.2]]); strips(body, [[W + 0.012, 0], [W + 0.012, 1.2]], 0.4);
  wrap(top, [[1.045, 1.12], [1.07, 1.14], [1.07, 1.5], [1.05, 1.54], [0.9, 1.55], [0.02, 1.55]]); strips(top, [[1.083, 1.12], [1.083, 1.5], [1.05, 1.562], [0.02, 1.565]], 0.4);
  // bow
  const loop = (yaw, L, H, tilt, width, seed) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    band(top, (s) => { const x = L * Math.pow(Math.sin(Math.PI * s), 0.85), y = H * Math.sin(2 * Math.PI * s) * (0.75 + 0.25 * Math.sin(Math.PI * s)), X = x * ct - y * st, Y = x * st + y * ct, k = 0.13 * Math.sin(s * 9 + seed); return [[X * cy, 1.66 + Y, X * sy], [-sy + cy * k * 0.3, k, cy + sy * k * 0.3]]; }, 46, width, 1, (s) => 0.28 + 0.72 * Math.pow(Math.sin(Math.PI * s), 0.6)); };
  loop(0.5, 0.98, 0.27, 0.42, 0.44, 0); loop(0.5 + Math.PI, 0.98, 0.27, 0.42, 0.44, 2); loop(1.5, 0.74, 0.23, 0.6, 0.4, 3); loop(1.5 + Math.PI, 0.74, 0.23, 0.6, 0.4, 5); loop(-0.45, 0.72, 0.22, 0.75, 0.38, 7); loop(-0.45 + Math.PI, 0.72, 0.22, 0.75, 0.38, 9); loop(1.0, 0.46, 0.18, 1.25, 0.34, 1); loop(1.0 + Math.PI, 0.46, 0.18, 1.25, 0.34, 4);
  for (const [a, L, s] of [[1.12, 1.62, 1], [2.0, 1.5, 2]]) band(top, (v) => { const r = v * L, rim = 1.1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) + 0.03, over = Math.max(0, r - rim), x = Math.min(r, rim + over * 0.25), y = 1.62 + 0.1 * Math.sin(Math.PI * Math.min(1, r / 1.0)) + 0.05 * Math.sin(v * 9 + s) * v - over * 1.2; return [[Math.cos(a) * x, y, Math.sin(a) * x], [-Math.sin(a), 0.1 * Math.sin(v * 7), Math.cos(a)]]; }, 30, 0.3, 1, (v) => 0.4 + 0.6 * Math.min(1, v * 3));
  surface(top, (u, v) => { const a = -u * 6.283, b = (v - 0.5) * 3.1416; return [Math.cos(a) * Math.cos(b) * 0.15, 1.7 + Math.sin(b) * 0.12, Math.sin(a) * Math.cos(b) * 0.15]; }, 20, 12, (u, v) => ({ aU: [v * 0.8 - 0.4, u], aM: 1 }));
  all.add(mesh(geometry(body), VS, FS, U)); lid.add(mesh(geometry(top), VS, FS, U));
  // dark inside, so the open box has depth
  all.add(mesh(geometry({ position: [-0.97, 1.0, -0.97, 0.97, 1.0, -0.97, 0.97, 1.0, 0.97, -0.97, 1.0, 0.97], index: [0, 2, 1, 0, 3, 2] }), `out vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `uniform float glow;in vec2 q;void main(){o=vec4(vec3(1.,.66,.34)*glow*(1.6-length(q)*.7),.8*glow);}`, U));
  // floor with a soft pool of light and a mirrored hint of the box
  const floor = mesh(geometry({ position: [-9, 0, -9, 9, 0, -9, 9, 0, 9, -9, 0, 9], index: [0, 2, 1, 0, 3, 2] }), `out vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `uniform float glow;in vec2 q;void main(){float r=length(q);float c=.878,s=.479;vec2 b=abs(vec2(q.x*c-q.y*s,q.x*s+q.y*c));float bx=length(max(b-1.,0.));float sh=smoothstep(0.,.85,bx);vec3 k=vec3(.34,.05,.19)*exp(-r*r*.10)+vec3(.9,.42,.2)*glow*exp(-r*r*.16)*.5;o=vec4(k*(.10+.90*sh)*smoothstep(9.,3.,r),.05);}`, U, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  scene.add(floor);
  const halo = mesh(geometry(quad()), `out vec2 q;void main(){q=position.xy;vec4 c=viewMatrix*vec4(0.,1.35,-1.6,1.);c.xy+=q*4.6;gl_Position=projectionMatrix*c;}`, `uniform float glow,t;in vec2 q;void main(){float r=length(q),a=atan(q.y,q.x);float ray=.5+.5*sin(a*9.+t*.25)*sin(a*5.-t*.18);vec3 c=vec3(.62,.09,.33)*exp(-r*r*5.)*.55+vec3(1.,.6,.32)*glow*exp(-r*2.6)*(.6+.7*ray);o=vec4(c*smoothstep(1.,.6,r),.0);}`, U, additive);
  halo.renderOrder = -1; scene.add(halo);
  // light rising from the box, and gold dust
  const beam = mesh(geometry(quad()), `out vec2 q;void main(){q=position.xy;vec4 c=viewMatrix*vec4(0.,1.15,0.,1.);c.xy+=vec2(q.x*1.9,(q.y+1.)*2.1);gl_Position=projectionMatrix*c;}`, `uniform float glow,t;in vec2 q;void main(){float y=(q.y+1.)*.5,w=.36+y*.62;float x=abs(q.x)/w;float r=.75+.25*sin(q.x/w*11.+t*.7)*sin(q.x/w*7.-t);o=vec4(vec3(1.,.70,.38)*glow*exp(-x*x*3.2)*pow(1.-y,1.5)*r*1.15,.2*glow);}`, U, { ...additive, depthTest: false });
  beam.renderOrder = 4; scene.add(beam);
  const R = random(5), n = 170, a = { aR: [], aD: [] }; for (let i = 0; i < n; i++) { const b = R() * 6.283, k = R(); a.aR.push(R(), R(), R()); a.aD.push(Math.cos(b) * k, 1.3 + R() * 1.6, Math.sin(b) * k); }
  const burst = { value: 0 };
  const dust = mesh(instanced(quad(), n, a), `in vec3 aR,aD;uniform float t,burst;out vec2 q;out vec3 c;void main(){q=position.xy;float idle=fract(aR.x+t*(.03+.03*aR.y));float th=aR.z*6.283+t*.12;vec3 p=vec3(cos(th)*(1.6+aR.y*1.5),idle*3.8,sin(th)*(1.6+aR.y*1.5));float f=sin(idle*3.14)*pow(.5+.5*sin(t*2.+aR.z*40.),3.)*.8,z=.018+.02*aR.y;
     if(burst>0.){float b=burst*(.8+.5*aR.x);p=vec3(0,1.2,0)+aD*vec3(1.7,1.5,1.7)*(1.-exp(-b*1.6))*1.5-vec3(0,b*b*.28,0);f=smoothstep(0.,.1,b)*smoothstep(3.6,1.4,b)*(.65+.35*sin(t*9.+aR.y*30.));z=.04+.05*aR.y;}
     c=mix(vec3(1.,.72,.36),vec3(1.,.38,.6),step(.55,aR.z))*f;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*z*2.;gl_Position=projectionMatrix*v;}`,
    `in vec2 q;in vec3 c;void main(){float r=length(q);float s=exp(-r*r*7.)+.5*exp(-abs(q.x*q.y)*60.)*smoothstep(1.,.0,r);o=vec4(c*s*1.3,.6*s);}`, { t: time, burst }, additive);
  scene.add(dust);
  let ready = false, opened = -1;
  return {
    scene, setReady(v) { ready = v; }, open() { opened = 0; }, reset() { opened = -1; burst.value = 0; lid.position.set(0, 0, 0); lid.rotation.set(0, 0, 0); glow.value = 0; },
    update(dt) {
      const t = time.value; if (opened >= 0) { opened += dt; const k = ease(opened / 1.5); lid.position.set(0.9 * k * k, 2.6 * Math.pow(k, 0.85), -1.1 * k * k); lid.rotation.set(-0.5 * k, 0.5 * k, -0.6 * k * k); glow.value = mix(glow.value, 1.15, 1 - Math.exp(-dt * 4)); burst.value = Math.max(0.0001, opened - 0.12); all.rotation.y += dt * 0.12; }
      else { all.rotation.y = -0.5 + Math.sin(t * 0.35) * 0.22; const w = t % 2.6, j = ready && w < 0.75 ? Math.sin(w * 34) * Math.sin((w / 0.75) * 3.14) : 0; lid.rotation.z = j * 0.035; lid.position.y = Math.abs(j) * 0.07; glow.value = mix(glow.value, ready ? 0.34 + 0.12 * Math.sin(t * 2.4) + Math.abs(j) * 0.35 : 0, 1 - Math.exp(-dt * 5)); }
    },
    opened: () => opened,
  };
}
