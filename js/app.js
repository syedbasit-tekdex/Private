// The story: gift, cake, bouquet, garden, portrait, letter, fireworks.
import * as T from "./vendor/three.js";
import config from "../config.js";
import languages from "./languages.js";
import petals, { flowers } from "./petals.js";
import { Engine, V, mix, clamp, ease, driftingPetals } from "./engine.js";
import { makeGift } from "./scenes/gift.js";
import { makeCake } from "./scenes/cake.js";
import { makeBouquet } from "./scenes/bouquet.js";
import { makeGarden } from "./scenes/garden.js";

const $ = (id) => document.getElementById(id), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const time = { value: 0 }, engine = new Engine($("stage")), cam = engine.cam;
const light = (navigator.deviceMemory && navigator.deviceMemory <= 3) || new URLSearchParams(location.search).has("light");
const fov = () => 2 * Math.tan((cam.fov * Math.PI) / 360);
const fit = (w, h) => Math.max(w / (fov() * cam.aspect), h / fov()); // distance that fits w x h on screen

// ---------- music ----------
const sound = { song: new Audio("assets/audio/song.mp3"), birthday: new Audio("assets/audio/birthday.mp3"), muted: false, now: null,
  unlock() { for (const a of [this.song, this.birthday]) { a.muted = true; a.play().then(() => { if (this.now !== a) a.pause(); a.muted = this.muted; }).catch(() => { a.muted = this.muted; }); } $("sound").hidden = false; },
  play(name) { const a = this[name]; if (this.now === a && !a.paused) return; this.now?.pause(); this.now = a; if (name === "birthday") a.currentTime = 0; a.muted = this.muted; a.play().catch(() => {}); },
  stop() { this.now?.pause(); this.now = null; } };
sound.song.loop = true; sound.song.preload = sound.birthday.preload = "auto";
$("sound").onclick = () => { const m = (sound.muted = !sound.muted); sound.song.muted = sound.birthday.muted = m; $("sound").classList.toggle("muted", m); $("sound").setAttribute("aria-label", m ? "Turn the music on" : "Turn the music off"); };
document.addEventListener("visibilitychange", () => { if (document.hidden) sound.now?.pause(); else sound.now?.play().catch(() => {}); });

// ---------- words and buttons ----------
let sayId = 0;
async function say(text = "", hint = "") {
  const id = ++sayId, c = $("caption"), h = $("hint"); c.classList.add("out"); h.classList.add("out"); $("shade").classList.toggle("show", !!(text || hint));
  await wait(c.textContent || h.textContent ? 0.5 : 0.05); if (id !== sayId) return; c.textContent = text; h.textContent = hint; c.classList.remove("out"); h.classList.remove("out");
}
function button(el, label, fn) { el.hidden = !label; if (label) { el.textContent = label; el.onclick = fn; el.style.animation = "none"; el.offsetWidth; el.style.animation = ""; } }
const next = (label, fn) => button($("next"), label, fn), second = (label, fn) => button($("second"), label, fn);

// ---------- things to draw ----------
let cake, bouquet, garden, drift, scene = new T.Scene(), current = null, run = 0;
drift = driftingPetals(time); const gift = makeGift(time);
const loader = new T.TextureLoader(), load = (u) => loader.loadAsync(u);
const ready = (async () => {
  const [letters, ...photos] = await Promise.all([load("assets/images/letters.png"), ...config.memories.map((m) => load("assets/photos/" + m.photo))]);
  letters.minFilter = T.LinearMipmapLinearFilter; letters.anisotropy = 4; for (const p of photos) p.anisotropy = 4;
  await wait(0.05); cake = makeCake(time, Math.min(12, config.candles));
  await wait(0.03); bouquet = makeBouquet(time, letters, config.name, languages.length);
  await wait(0.03); garden = makeGarden(time, petals, flowers, photos, light, engine.r);
  Promise.all([document.fonts.load("500 60px Caveat"), document.fonts.load('italic 500 60px "Cormorant Garamond"')]).then(() => { bouquet.drawTag(); garden.write(config.name); });
  bouquet.drawTag(); garden.write(config.name);
  for (const s of [cake.scene, bouquet.scene, garden.scene]) { await wait(0.03); engine.r.compile(s, cam); }
})();

let fade = 1, fadeTo = 1; const dark = async (v, s = 0.8) => { fadeTo = v; fadeRate = 1 / s; await wait(s); }; let fadeRate = 1;

// ---------- 1. gift and countdown ----------
const gate = {
  enter() {
    scene = gift.scene; scene.add(drift); this.t = 0; const unlock = config.testMode ? Date.now() + 10000 : new Date(config.unlockAt).getTime();
    $("gateLine").textContent = `${config.name}, something is waiting for you`;
    const units = [["days", 86400], ["hours", 3600], ["minutes", 60], ["seconds", 1]];
    const tick = () => {
      let left = Math.ceil((unlock - Date.now()) / 1000); if (left <= 0) { clearInterval(timer); return open(); }
      const parts = units.map(([n, s]) => { const v = Math.floor(left / s); left -= v * s; return [n, v]; }), first = parts.findIndex((p) => p[1]);
      $("clock").innerHTML = parts.slice(Math.min(first, 2)).map(([n, v]) => `<div><b>${String(v).padStart(2, "0")}</b><span>${v === 1 ? n.slice(0, -1) : n}</span></div>`).join("");
    };
    const open = async () => { $("clock").innerHTML = "<p>Getting it ready</p>"; await ready; $("gateLine").textContent = `It\u2019s time, ${config.name}`; $("clock").innerHTML = "<p>Tap to open</p>"; $("gift").disabled = false; gift.setReady(true); };
    const timer = setInterval(tick, 250); this.timer = timer; tick();
    $("gift").onclick = async () => { sound.unlock(); $("gift").disabled = true; $("gate").classList.add("gone"); gift.open(); await wait(2.1); await dark(0, 0.7); go("cake"); };
  },
  leave() { clearInterval(this.timer); $("gate").classList.add("gone"); setTimeout(() => ($("gate").hidden = true), 900); },
  update(dt) { this.t += dt; gift.update(dt); const o = Math.max(0, gift.opened()), k = ease((o - 0.5) / 2.2), d = mix(fit(3.7, 7.4), 2.6, k); cam.position.set(0, mix(1.0 + d * 0.27, 3.4, k), d); cam.lookAt(0, mix(1.12, 1.2, k), 0); },
};

// ---------- 2. cake ----------
const cakeScene = {
  enter() {
    scene = cake.scene; scene.add(drift); this.t = 0; this.done = false; this.k = 1; cake.light(); sound.play("birthday"); dark(1, 1.2); const id = run;
    say(`Happy birthday, ${config.name}`);
    wait(config.candles * 0.35 + 3).then(() => { if (id !== run || this.done) return; say("Make a wish, then blow", "Tap each flame, or use your breath"); second("Blow into the phone", () => this.listen(id)); });
  },
  async listen(id) {
    second();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const stop = () => stream.getTracks().forEach((t) => t.stop()); if (id !== run || this.done) return stop();
      sound.stop(); const ctx = new (window.AudioContext || webkitAudioContext)(); await ctx.resume(); const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
      this.mic = { an, data: new Float32Array(1024), base: 0, n: 0, held: 0, stop: () => { stop(); ctx.close(); } }; say("Now blow", "Hold the phone close");
    } catch { if (id === run) say("Make a wish, then blow", "The microphone isn\u2019t available here, so tap each flame"); }
  },
  out(i) { if (cake.blow(i) && !cake.left()) this.finish(); },
  async finish() {
    if (this.done) return; this.done = true; const id = run; this.mic?.stop(); this.mic = null; second(); say(); await wait(1.8); if (id !== run) return;
    sound.stop(); say("I hope it comes true", "Your first gift is ready"); next("Continue", async () => { next(); say(); sound.play("song"); await dark(0); go("bouquet"); });
  },
  tap(x, y) {
    if (this.done || this.t < 1) return; let best = -1, d = 70; cake.wicks.forEach((w, i) => { const p = w.clone(); p.y += 0.12; p.project(cam); const e = Math.hypot((p.x * 0.5 + 0.5) * innerWidth - x, (0.5 - p.y * 0.5) * innerHeight - y); if (cake.flames[i].want && e < d) { d = e; best = i; } });
    if (best >= 0) this.out(best);
  },
  update(dt) {
    this.t += dt; cake.update(dt); this.k = mix(this.k, this.done ? 1.25 : 1, 1 - Math.exp(-dt));
    const d = fit(3.7, 5.2), a = Math.sin(this.t * 0.22) * 0.3, e = 1 + (1 - ease(this.t / 5)) * 0.35; cam.position.set(Math.sin(a) * d * e, 1.0 + d * 0.33, Math.cos(a) * d * e); cam.lookAt(0, 0.42, 0);
    const m = this.mic; if (m) { m.an.getFloatTimeDomainData(m.data); let s = 0; for (const v of m.data) s += v * v; s = Math.sqrt(s / 1024); if (m.n < 25) { m.base += s / 25; m.n++; } else { m.held = s > Math.max(0.045, m.base * 3) ? m.held + dt : Math.max(0, m.held - dt * 0.5); if (m.held > 0.2) { m.held = 0; const i = cake.flames.findIndex((f) => f.want); if (i >= 0) this.out(i); } } }
  },
  leave() { this.mic?.stop(); this.mic = null; this.done = true; if (sound.now === sound.birthday) sound.stop(); },
};

// ---------- 3. bouquet ----------
const HOME = V(0, -0.52, 0);
const bouquetScene = {
  enter() {
    sound.play("song"); scene = bouquet.scene; scene.add(drift); bouquet.reset(); this.t = 0; this.yaw = -0.5; this.pitch = 0.42; this.goal = { yaw: 0, pitch: 0.3, d: 1, at: HOME.clone() }; this.d = 0.36; this.at = V(0, 1.0, 0.5); this.found = new Set(); this.phase = "bloom"; this.taps = 0; this.vy = 0; $("card").hidden = true; dark(1, 1.2);
    say("These ones will never wilt");
  },
  far() { return fit(3.6, 7.3); },
  drag(dx, dy) { if (this.phase !== "free") return; const g = this.goal; if (g.d < 0.36) { this.pan(dx, dy); } else { g.yaw -= dx * 0.0085; g.pitch = clamp(g.pitch + dy * 0.006, -0.25, 1.25); } },
  pan(dx, dy) { const g = this.goal, k = (g.d * this.far() * fov()) / innerHeight, x = V(1, 0, 0).applyQuaternion(cam.quaternion), y = V(0, 1, 0).applyQuaternion(cam.quaternion); g.at.addScaledVector(x, -dx * k).addScaledVector(y, dy * k); if (g.at.length() > 2.3) g.at.setLength(2.3); this.settle = 0.12; },
  zoom(f, x, y) {
    if (this.phase !== "free") return; const g = this.goal, was = g.d; g.d = clamp(g.d / f, 0.055, 1.1);
    if (f > 1) { const h = bouquet.hit(this.ndc(x, y), cam, true); if (h) g.at.lerp(h.point, clamp((1 - g.d / was) * 1.5)); } else g.at.lerp(HOME, clamp((g.d - 0.3) * 0.35) * (g.d > was ? 1 : 0));
    this.near();
  },
  near() { const close = this.goal.d < 0.36; if (close !== this.close) { this.close = close; if (!close) { $("card").hidden = true; bouquet.select(null); } second(close ? "Zoom out" : "", () => { this.goal.d = 1; this.goal.at.copy(HOME); this.goal.pitch = 0.3; $("card").hidden = true; bouquet.select(null); this.near(); }); } },
  ndc: (x, y) => new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
  tap(x, y) {
    if (this.phase !== "free") return; const h = bouquet.hit(this.ndc(x, y), cam, true); if (!h) return; const g = this.goal; this.taps++;
    if (h.special && g.d < 0.5) return this.reveal(h);
    if (g.d > 0.24 || h.rose === undefined) { g.d = h.rose === undefined ? 0.22 : 0.13; g.at.copy(h.point); this.near(); if (this.taps < 3) say("", "Tap any words to see the language. Drag to look around."); return; }
    const [language, phrase] = languages[h.phrase]; this.found.add(h.phrase); bouquet.select(h); const c = $("card"); c.classList.remove("gold"); c.hidden = true; c.offsetWidth; c.hidden = false;
    $("phrase").textContent = phrase; $("phrase").dir = "auto"; $("phrase").lang = language === "Urdu" ? "ur" : ""; $("language").textContent = language; $("count").textContent = `${this.found.size} of ${languages.length} found`; say();
  },
  lead() { const g = this.goal; g.at.copy(bouquet.special()); g.d = 0.17; g.yaw = 0; g.pitch = 0.75; bouquet.shared.uHint.value = 1; this.near(); say("", "The golden one. Tap it."); },
  async reveal(h) {
    this.phase = "found"; const id = run; bouquet.select(null); bouquet.shared.uHint.value = 1.6; second(); this.goal.at.copy(h.point); this.goal.d = 0.12; say(); await wait(0.5); if (id !== run) return;
    const c = $("card"); c.hidden = true; c.offsetWidth; c.classList.add("gold"); c.hidden = false; $("phrase").textContent = config.name; $("phrase").dir = "ltr"; $("phrase").lang = ""; $("language").textContent = config.hiddenPetal; $("count").textContent = ""; await wait(1.2); if (id !== run) return;
    next("See what it opens", async () => { next(); c.hidden = true; this.phase = "burst"; this.goal.d = 0.95; this.goal.at.copy(HOME); this.t = 0; await wait(2.6); if (id !== run) return; await dark(0, 0.9); if (id === run) go("garden"); });
  },
  update(dt) {
    this.t += dt; const g = this.goal, clock = bouquet.update(dt, engine.px.value), intro = this.phase === "bloom";
    if (intro) { const k = ease((clock - 2.8) / 5); this.d = mix(0.36, 1, k); this.at.lerpVectors(V(0, 1.0, 0.5), HOME, k); this.yaw = mix(-0.7, 0, ease(clock / 9)) + 0; this.pitch = mix(0.75, 0.3, k); if (clock > 10.5) { this.phase = "free"; this.t = 0; this.close = false; say("Every petal is a hundred ways to say it", "Pinch or tap a rose to come closer"); } }
    else {
      const s = 1 - Math.exp(-dt * 6); this.d = Math.exp(mix(Math.log(this.d), Math.log(g.d), s)); this.yaw = mix(this.yaw, g.yaw, s); this.pitch = mix(this.pitch, g.pitch, s); this.at.lerp(g.at, s);
      if (this.phase === "free") { if (g.d > 0.8 && !pointers.size) g.yaw += dt * 0.09; if (this.settle > 0 && (this.settle -= dt) <= 0) { const h = bouquet.hit(new T.Vector2(0, 0), cam, true); if (h) g.at.lerp(h.point, 0.9); }
        if (this.t > 16 && !this.told) { this.told = true; say("One petal isn\u2019t like the others", "Look near the heart of the front rose"); } if (this.t > 16) bouquet.shared.uHint.value = Math.min(1, (this.t - 16) / 6); if (this.t > 34 && !this.led) { this.led = true; next("Show me the petal", () => { next(); this.lead(); }); } }
      if (this.phase === "burst") { bouquet.shared.uBurst.value = ease(this.t / 3.4) * 1.1; bouquet.shared.uFade.value = 1; }
    }
    const d = this.d * this.far(), cp = Math.cos(this.pitch); bouquet.shared.uFar.value = ease((this.d - 0.3) / 0.35); cam.position.set(Math.sin(this.yaw) * cp * d, Math.sin(this.pitch) * d, Math.cos(this.yaw) * cp * d).add(this.at); cam.lookAt(this.at);
  },
  leave() { $("card").hidden = true; this.told = this.led = false; this.close = false; },
};

// ---------- 4. garden, 5. portrait, 6. letter, 7. finale: all one place ----------
const eye = V(), look = V(); const place = (p, l) => { cam.position.copy(p); cam.lookAt(l); };
function openGarden() { sound.play("song"); scene = garden.scene; drift.removeFromParent(); garden.U.uWave.value = -9; garden.pu.uOut.value = 0; }
const gardenScene = {
  enter() { openGarden(); this.t = 0; this.i = -1; this.pos = 0; garden.portrait.visible = false; garden.moonShow.value = 1; garden.sky(false); garden.stops.forEach((s) => { s.m.visible = false; s.show.value = 0; }); this.fast = 1; dark(1, 1.4); say("So I grew you a garden"); },
  tap() { if (this.i < 0) this.fast = 3; },
  arrive(i) { this.i = i; const m = config.memories[i], last = i === garden.stops.length - 1, id = run; garden.stops[i].m.visible = true; say(m.line); next(); wait(i ? 1.9 : 1.2).then(() => { if (id === run && this.i === i) next(last ? "Continue" : "Next", () => (last ? (next(), go("portrait")) : this.arrive(i + 1))); }); },
  camAt(p, out, l) { // p = position along the ring, one unit per photo
    const n = garden.stops.length, a = Math.PI / 2 - (p / n) * 6.2832, d = garden.RING + fit(2.3, 4.9), dip = Math.sin(Math.PI * (p - Math.floor(p))); const r = d + dip * 0.9; out.set(Math.cos(a) * r, 2.5 + dip * 0.35, Math.sin(a) * r); l.set(Math.cos(a) * garden.RING * 0.8, 2.16, Math.sin(a) * garden.RING * 0.8); },
  update(dt) {
    if (this.i < 0) {
      this.t += dt * this.fast; const k = ease(this.t / 11), h = 1 - k; this.camAt(0, eye, look); const r1 = Math.hypot(eye.x, eye.z), a = Math.PI / 2 + h * h * 6.2832, top = Math.min(62, fit(23, 26)); const lift = Math.pow(h, 1.6);
      const r = mix(r1, 3 + 9 * Math.sin(Math.PI * k), Math.min(1, h * 1.5)); eye.set(Math.cos(a) * r, mix(2.5, top, lift), Math.sin(a) * r); look.multiplyScalar(k * k); look.y = 2.16 * k; place(eye, look);
      if (this.t > 5 && this.t < 10) garden.U.uWave.value = (this.t - 5) * 4.5; if (this.t >= 11) { this.pos = 0; this.arrive(0); }
    } else { this.pos = mix(this.pos, this.i, 1 - Math.exp(-dt * 1.7)); if (Math.abs(this.pos - this.i) < 0.0005) this.pos = this.i; this.camAt(this.pos, eye, look); eye.y += Math.sin(time.value * 0.5) * 0.04; place(eye, look); }
    garden.stops.forEach((s, i) => { const near = this.i >= 0 && Math.abs(this.pos - i) < 0.8 && i <= this.i; s.show.value = mix(s.show.value, near ? 1 : 0, 1 - Math.exp(-dt * 3)); s.m.visible = s.show.value > 0.01; });
  },
  leave() {},
};
const portraitScene = {
  enter() { const direct = scene !== garden.scene; openGarden(); garden.portrait.visible = true; garden.pu.uP.value = 0; garden.sky(false); this.t = 0; this.said = false; this.from = direct ? V(0, 3, 14) : cam.position.clone(); this.fromLook = direct ? V(0, 5, 0) : look.clone(); garden.stops.forEach((s) => (s.m.visible = false)); if (direct) dark(1, 1.2); say(); next(); },
  drag(dx, dy, x, y) { this.tap(x, y); },
  tap(x, y) { const d = cam.position.z, h = d * fov(); garden.pu.uTouch.value.set((x / innerWidth - 0.5) * h * cam.aspect + cam.position.x, (0.5 - y / innerHeight) * h - 0.3, 1); },
  update(dt) {
    this.t += dt; const k = ease(this.t / 5), d = fit(4.02, 7.3); garden.pu.uP.value = clamp((this.t - 0.3) / 10.5); garden.moonShow.value = 1 - k; garden.pu.uTouch.value.z *= Math.exp(-dt * 1.3);
    eye.set(Math.sin(this.t * 0.3) * 0.25 * k, garden.PY - 0.3, d).lerp(this.from, 1 - k); look.set(0, garden.PY - 0.3, 0).lerp(this.fromLook, 1 - k); place(eye, look);
    if (this.t > 11 && !this.said) { this.said = true; const id = run; say(config.portraitLine); wait(2.6).then(() => id === run && next("One last thing", () => { next(); go("letter"); })); }
  },
  leave() {},
};
const overlook = (dt, self) => { self.t += dt; const k = ease(self.t / 4.5); eye.set(Math.sin(self.t * 0.12) * 1.2, 5.6, 19).lerp(self.from, 1 - k); look.set(0, 8.6, -8).lerp(self.fromLook, 1 - k); garden.moonShow.value = 0; place(eye, look); };
const letterScene = {
  enter() {
    const direct = scene !== garden.scene; openGarden(); garden.stops.forEach((s) => (s.m.visible = false)); garden.sky(false); this.t = direct ? 9 : 0; this.from = cam.position.clone(); this.fromLook = look.clone(); if (direct) { garden.portrait.visible = false; dark(1, 1); } say(); next();
    const L = $("letter"), E = $("envelope"), P = $("paper"), id = run; E.className = ""; E.hidden = false; P.hidden = true; L.scrollTop = 0; $("envTo").textContent = $("sheetTo").textContent = config.name; $("envelope").classList.remove("open", "gone"); L.hidden = true; wait(direct ? 0.4 : 1.8).then(() => id === run && (L.hidden = false));
    E.onclick = async () => { if (E.className) return; E.className = "open"; await wait(3.1); if (id !== run) return; E.classList.add("gone"); await wait(0.4); if (id !== run) return; E.hidden = true;
      P.replaceChildren(...[["hi", `Dear ${config.name},`], ...config.letter.map((t) => ["", t]), ["bye", `${config.signOff},`], ["name", config.from]].map(([c, t], i) => { const p = document.createElement("p"); p.className = c; p.textContent = t; p.style.animationDelay = `${0.5 + i * 0.75}s`; return p; })); P.hidden = false; await wait(5); while (id === run && L.scrollTop + L.clientHeight < L.scrollHeight - 60) await wait(0.3); if (id === run) next("Close the letter", () => { next(); go("finale"); }); };
  },
  update(dt) { overlook(dt, this); if (garden.portrait.visible) { garden.pu.uOut.value = this.t * 0.55; if (this.t > 5) garden.portrait.visible = false; } },
  leave() { $("letter").hidden = true; },
};
const finale = {
  enter() {
    const direct = scene !== garden.scene; openGarden(); garden.portrait.visible = false; garden.stops.forEach((s) => (s.m.visible = false)); garden.sky(true); this.t = 0; this.stage = 0; this.taps = 0; this.morph = 0; this.goal = 0; this.moon = garden.moonShow.value;
    if (direct) dark(1, 1); next(); say("Look up"); $("end").querySelector("h1").textContent = `Happy Birthday ${config.name}. I love you.`;
    $("chapters").hidden = true; $("chapters").replaceChildren(...[["Cake", "cake"], ["Bouquet", "bouquet"], ["Garden", "garden"], ["Portrait", "portrait"], ["Letter", "letter"]].map(([t, s]) => Object.assign(document.createElement("button"), { textContent: t, onclick: async () => { $("end").hidden = true; await dark(0, 0.6); go(s); } }))); $("end").hidden = false;
  },
  // Each tap sets off a heart where she touches the sky.
  tap(x, y) { if (this.t < 7) return; const p = V((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(cam).sub(cam.position).normalize(); garden.burst(cam.position.x + p.x * 21, Math.max(2.5, cam.position.y + p.y * 21), cam.position.z + p.z * 21, true); if (this.stage === 1 && ++this.taps === 3) this.turn(); },
  turn() { this.stage = 2; this.goal = 1; this.since = 0; const id = run; say(config.lastLine); wait(5).then(() => { if (id !== run) return; say(); second("See it all again", () => { second(); $("chapters").hidden = false; }); }); },
  update(dt) {
    this.t += dt; garden.party(dt, this.t > 8.5); const k = ease(this.t / 6), far = 24, view = far * fov(); garden.moonShow.value = mix(this.moon, 0, ease(this.t / 2.5));
    eye.set(Math.sin(this.t * 0.13) * 1.1, 5.6, 19); look.set(0, mix(5.5, 8.4, k), -5); place(eye, look); garden.su.uS.value = Math.min(view * cam.aspect * 0.92, view * 0.56); garden.su.uAt.value.set(0, 8.4 + view * 0.135, -5);
    garden.su.uGather.value = clamp((this.t - 2) / 5.5);
    if (this.t > 8.5 && !this.stage) { this.stage = 1; say("", "Tap the sky"); } if (this.stage === 1 && this.t > 24) this.turn();
    if (this.stage === 2 && (this.since += dt) > 13) { this.since = 0; this.goal = 1 - this.goal; }
    this.morph += clamp(this.goal - this.morph, -dt / 2.8, dt / 2.8); garden.su.uMorph.value = this.morph;
  },
  leave() { $("end").hidden = true; garden.sky(false); },
};

const scenes = { gate, cake: cakeScene, bouquet: bouquetScene, garden: gardenScene, portrait: portraitScene, letter: letterScene, finale }, order = Object.keys(scenes);
function go(name) { run++; current?.leave(); next(); second(); current = scenes[name]; current.enter(); }

// ---------- touch ----------
const pointers = new Map(), stage = $("stage"); let moved = 0, pinch = 0, mid = null;
const span = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, centre = () => { const [a, b] = [...pointers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
stage.addEventListener("pointerdown", (e) => { try { stage.setPointerCapture(e.pointerId); } catch {} if (!pointers.size) moved = 0; pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pointers.size === 2) { pinch = span(); mid = centre(); moved = 99; } });
stage.addEventListener("pointermove", (e) => {
  const p = pointers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (pointers.size === 2) { const s = span(), c = centre(); current.zoom?.(s / Math.max(1, pinch), c.x, c.y); current.pan?.(c.x - mid.x, c.y - mid.y); pinch = s; mid = c; } else if (moved > 8) current.drag?.(dx, dy, e.clientX, e.clientY);
});
const lift = (e) => { if (!pointers.delete(e.pointerId)) return; if (e.type === "pointerup" && moved <= 8 && !pointers.size) current.tap?.(e.clientX, e.clientY); };
stage.addEventListener("pointerup", lift); stage.addEventListener("pointercancel", lift);
stage.addEventListener("wheel", (e) => { e.preventDefault(); current.zoom?.(Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); }, { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());
$("skip").hidden = !config.testMode; $("skip").onclick = async () => { await ready; sound.unlock(); $("end").hidden = true; fade = 0; go(order[(order.indexOf(order.find((k) => scenes[k] === current)) + 1) % order.length] === "gate" ? "cake" : order[order.indexOf(order.find((k) => scenes[k] === current)) + 1]); };

// ---------- clock ----------
let last = performance.now();
function step(dt) { time.value += dt; fade = clamp(fade + Math.sign(fadeTo - fade) * Math.min(Math.abs(fadeTo - fade), dt * fadeRate)); engine.fin.uniforms.f.value = fade * fade; if (garden) garden.H.value = engine.px.value; current.update(dt); if (garden && scene === garden.scene) garden.detail(cam.position); }
function frame(now) { requestAnimationFrame(frame); if (window.hold) return; const raw = (now - last) / 1000; last = now; if (document.hidden) return; step(Math.min(raw, 0.05)); if (raw < 0.2) engine.measure(raw); engine.render(scene); }
go("gate"); requestAnimationFrame(frame);
window.story = { go, step, ready, engine, draw: () => engine.render(scene), get bouquet() { return bouquet; }, get garden() { return garden; }, scenes, cam };
