// Snowstorms and tornadoes. A snowstorm hides the world and shoves the sleigh sideways; a tornado sucks it in and spits it out.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, ps1, px, NIGHT, R } from './look.js';
import { ground, KM } from './world.js';
export const STORM = {                                    // pairs are [way out, trip home]
  chance: [.55, 1], r: [190, 300], edge: 95, far: 88, wind: [17, 21], gust: 7, yaw: .009, drift: 3,
  twisters: [.4, 2], pull: 170, suck: [21, 25], swirl: 15, core: 13, hold: 1.7, damage: [.16, .24], walk: 8, rest: 7,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), D = THREE.DoubleSide, FLAKES = 1300, CLOUD = 26000, GREY = new THREE.Color('#46545d'), night = new THREE.Color(NIGHT);
// driven snow seen from outside: a bank of soft, torn clouds standing on the ground
const puffTex = px(64, g => { for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = Math.random() ** .7 * 20, x = 32 + Math.cos(a) * d, y = 33 + Math.sin(a) * d * .8, r = 5 + Math.random() * 8, q = g.createRadialGradient(x, y, 0, x, y, r), c = 150 + Math.random() * 90 | 0; q.addColorStop(0, `rgba(${c},${c + 10},${c + 15},.24)`); q.addColorStop(1, `rgba(${c},${c + 10},${c + 15},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } });
function wall() {
  const o = new THREE.Group(); o.userData.bank = Array.from({ length: 34 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: ['#7f909b', '#9fb0ba', '#5f707b'][i % 3], transparent: true, opacity: 0, fog: false, depthWrite: false })); o.add(m); return { m, a: i / 34 * 6.2832 * 2, y: i % 2 ? R(8, 40) : R(50, 105), w: R(105, 165), v: R(.03, .07), q: R(.72, .9) }; }); o.visible = false; return o;
}
// the funnel: rings that lean and turn, with things in it that used to be somewhere else
const JUNK = () => [mat([cone(1.6, 6, 6), '#1c3226', [0, 0, 0]], [cyl(.25, .25, 2, 5), '#3a2416', [0, -3.6, 0]]), mat([box(5, .3, .6), '#6a4428', [0, 0, 0]]), mat([box(3.4, .3, 2.4), '#8a2a22', [0, .6, 0], [.5, 0, 0]], [box(3.4, .3, 2.4), '#7a241c', [0, .6, 1.9], [-.5, 0, 0]]), mat([box(1.2, 1, 1.4), '#d8a428', [0, 0, 0]], [cyl(.1, .1, 2.4, 5), '#3a2416', [0, -1.6, 0]]), mat([box(2.6, .2, .3), '#c8b07a', [0, 0, 0], [0, .5, 0]], [box(2.6, .2, .3), '#c8b07a', [0, 0, 0], [0, -.5, 0]]), mat([box(.9, .8, 2.2), '#5a5f62', [0, 0, 0]], [box(1, .2, .5), '#c8281a', [0, -.3, 1.4]])], mat = (...p) => new THREE.Mesh(merge(p), matte);
const RINGS = 13, SIDES = 12;
function funnel() {
  const p = new Float32Array((RINGS + 1) * (SIDES + 1) * 3), c = [], ix = []; for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SIDES; s++) { const k = r / RINGS, l = (s % 4 ? s % 2 ? .13 : .2 : .36) + (r % 2 ? .06 : 0); c.push(l * .9, l, l * 1.08, k > .97 ? 0 : k < .04 ? .5 : .84 - k * .3); if (r < RINGS && s < SIDES) { const a = r * (SIDES + 1) + s; ix.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, ps1(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: D }))); m.frustumCulled = false; m.renderOrder = 2; const o = new THREE.Group(), junk = JUNK(); o.add(m, ...junk); o.visible = false; Object.assign(o.userData, { m, p, junk: junk.map((q, i) => ({ q, a: i * 1.1, y: 8 + i * 9, v: R(2, 3.4) })) }); return o;
}

export class Weather {
  constructor(scene, puffs, course, api) {
    Object.assign(this, { scene, puffs, course, api, storms: [], twisters: [], t: 0, thick: 0, near: 0, home: 0, inside: null, wx: 0, wz: 0, grab: null, push: { x: 0, z: 0, t: 0 } }); this.walls = [0, 1].map(() => { const m = wall(); scene.add(m); return m; }); this.funnels = [0, 1].map(() => { const m = funnel(); scene.add(m); return m; });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(425, 16, 10), new THREE.MeshBasicMaterial({ color: GREY, transparent: true, opacity: 0, depthWrite: false, fog: false, side: D })); this.dome.renderOrder = -3; this.dome.frustumCulled = false; this.dome.visible = false; scene.add(this.dome);
    this.P = new Float32Array(FLAKES * 6); const g = this.G = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); this.snow = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c9d6dd', transparent: true, opacity: .8, fog: false, depthWrite: false })); this.snow.frustumCulled = false; this.snow.visible = false; scene.add(this.snow); // the thick of it: thousands of flakes in a box around the camera, moved and wrapped on the graphics card
    const near = new Float32Array(CLOUD * 3).map(() => R(0, 70)), size = new Float32Array(CLOUD).map(() => R(.5, 1.5)), cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(near, 3)); cg.setAttribute('s', new THREE.BufferAttribute(size, 1));
    this.blizzard = new THREE.Points(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { eye: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, a: { value: 0 } }, vertexShader: `uniform vec3 eye, off; attribute float s; varying float k; void main() { vec3 p = position + off * s; p.y += sin(off.y * .11 + position.x) * 1.5; p = mod(p - eye, 70.) - 35.; float d = length(p); vec4 m = viewMatrix * vec4(p + eye, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(30. * s / max(1., -m.z), 1., 6.); k = smoothstep(2., 6., d) * (1. - smoothstep(24., 35., d)); }`, fragmentShader: `uniform float a; varying float k; void main() { gl_FragColor = vec4(.86, .91, .95, a * k); }` })); this.blizzard.frustumCulled = false; this.blizzard.visible = false; scene.add(this.blizzard);
    this.flakes = Array.from({ length: FLAKES }, () => ({ x: R(-45, 45), y: R(-26, 30), z: R(-45, 45), s: R(.7, 1.3) }));
  }
  reset() { this.storms = []; this.twisters = []; this.grab = null; this.push.t = 0; this.rest = 0; this.home = 0; this.legs = 0; this.told = {}; this.stats = { storm: 0, caught: 0 }; this.lift(); }
  lift() { this.near = this.thick = this.wx = this.wz = 0; this.inside = null; this.snow.visible = this.dome.visible = this.blizzard.visible = false; const f = this.scene.fog; f.near = 35; f.far = 310; f.color.set(NIGHT); for (const m of [...this.walls, ...this.funnels]) m.visible = false; }   // clear sky, for scenes that are not out in the weather
  leg(from, to, home) {
    this.home = home; this.legs++; const p = this.api.pos, dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1, X = dx / L, Z = dz / L, at = (s, o) => ({ x: from.x + X * s - Z * o, z: from.z + Z * s + X * o });
    this.storms = this.storms.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < s.r); this.twisters = this.grab ? this.twisters.filter(t => t === this.grab.by) : [];
    // the first storm is certain on the second leg, so that every game has at least one
    if (!this.storms.length && L > 700 && (Math.random() < STORM.chance[home] || this.legs === 2)) { const r = Math.min(R(...STORM.r), L * .27), s = at(L * R(.42, .6), R(-60, 60)); Object.assign(s, { r, side: Math.random() < .5 ? 1 : -1, a: Math.atan2(dz, dx) }); this.storms.push(s); }
    const n = home ? STORM.twisters[1] : this.legs > 1 && L > 600 && Math.random() < STORM.twisters[0] ? 1 : 0; for (let i = 0; i < n; i++) { const s = L * (n > 1 ? .24 + i * .5 : R(.3, .75)), q = at(s, R(-50, 50)); if (s < 330 || this.course.plan.some(c => Math.hypot(c.x - q.x, c.z - q.z) < 90)) continue; this.twisters.push({ cx: q.x, cz: q.z, x: q.x, z: q.z, nx: -Z, nz: X, b: R(0, 6), t: 0 }); }
  }
  // Deep in a storm the radar cannot see anything either.
  get hidden() { return this.thick > .6; }
  tick(dt, pace) {
    const { pos, say, sfx, radio } = this.api, t = this.t += dt, home = this.home; let k = 0, S = null; for (const s of this.storms) { const d = s.d = Math.hypot(s.x - pos.x, s.z - pos.z), q = smooth((s.r - d) / STORM.edge); if (q > k) { k = q; S = s; } if (d < s.r + 260 && !s.told) { s.told = 1; say('Snowstorm ahead. The wind will push you, so steer against it'); } }
    this.thick += (k - this.thick) * Math.min(1, dt * 2.2); const T = this.thick;
    if (S && T > .5 && this.inside !== S) { this.inside = S; this.stats.storm++; sfx.gust(); say('Whiteout. Steer into the wind'); if (!this.told.radio) { this.told.radio = 1; radio(['Radar has lost it. Radar has lost everything.', 'All we see is snow. It is quite pretty.'][Math.random() * 2 | 0], 'Radar'); } } else if (!S && T < .15 && this.inside) { this.inside = null; say('Out of the storm'); }
    // the wind comes from the side, leans on you for a while, drops, and comes back from the other side
    if (S) { const gust = Math.max(0, Math.sin(t * .9 + S.x) * Math.sin(t * .37)), turn = Math.sin(t * .23 + S.z), side = S.side * clamp(turn * 3, -1, 1), a = S.a + Math.PI / 2 + .45 * Math.sin(t * .31), f = (STORM.wind[home] + STORM.gust * gust) * k * side * Math.min(1, pace); this.gust = gust; this.wx += (Math.cos(a) * f - this.wx) * Math.min(1, dt * 1.6); this.wz += (Math.sin(a) * f - this.wz) * Math.min(1, dt * 1.6); if (gust > .55 && !this.blown) { this.blown = 1; sfx.gust(); } if (gust < .1) this.blown = 0; } else { this.wx *= 1 - Math.min(1, dt); this.wz *= 1 - Math.min(1, dt); }
    this.storm(dt, T); this.twist(dt, pace);
  }
  storm(dt, T) {
    const { pos, eye } = this.api, f = this.scene.fog, on = T > .01, far = STORM.far + 26 * Math.sin(this.t * .7) - 22 * (this.gust || 0); f.near = 35 + (3 - 35) * T; f.far = 310 + (far - 310) * Math.sqrt(T); f.color.copy(night).lerp(GREY, T); this.dome.visible = on; if (on) { this.dome.position.copy(eye); this.dome.material.opacity = Math.min(1, T * 1.12); this.dome.material.color.copy(f.color); }
    { const b = this.blizzard, u = b.material.uniforms; b.visible = T > .03; b.geometry.setDrawRange(0, Math.ceil(CLOUD * Math.min(1, T * 1.1))); u.a.value = .35 + .6 * T; u.eye.value.copy(eye); u.off.value.x += this.wx * 1.5 * dt; u.off.value.y -= 10 * dt; u.off.value.z += this.wz * 1.5 * dt; }
    this.snow.visible = T > .03; if (this.snow.visible) { const P = this.P, n = Math.ceil(FLAKES * Math.min(1, T * 1.2)), sp = this.api.speed(), { dir } = this.api, vx = this.wx * 1.7, vz = this.wz * 1.7; this.G.setDrawRange(0, n * 2); this.snow.material.opacity = .25 + .55 * T; const w = (v, r) => ((v + r) % (2 * r) + 2 * r) % (2 * r) - r; for (let i = 0; i < n; i++) { const q = this.flakes[i], o = i * 6; q.x += vx * q.s * dt; q.y -= 9 * q.s * dt; q.z += vz * q.s * dt; const x = w(q.x - eye.x, 45), y = w(q.y - eye.y, 28), z = w(q.z - eye.z, 45), l = .036 * q.s; P[o] = eye.x + x; P[o + 1] = eye.y + y; P[o + 2] = eye.z + z; P[o + 3] = P[o] - (vx - dir.x * sp * .6) * l; P[o + 4] = P[o + 1] + 9 * l; P[o + 5] = P[o + 2] - (vz - dir.z * sp * .6) * l; } this.G.attributes.position.needsUpdate = true; }
    this.walls.forEach((m, i) => { const s = this.storms[i]; m.visible = !!s && s.d < s.r + 520 && T < .97; if (!m.visible) return; m.position.set(s.x, ground(s.x, s.z), s.z); const eye = this.api.eye, fade = clamp((s.r + 500 - s.d) / 200, 0, 1) * (1 - T); for (const c of m.userData.bank) { const a = c.a + this.t * c.v * s.side, r = s.r * c.q, x = Math.cos(a) * r, z = Math.sin(a) * r; c.m.position.set(x, c.y, z); c.m.scale.set(c.w, c.w * .7, 1); c.m.material.opacity = fade * .85 * clamp((Math.hypot(s.x + x - eye.x, s.z + z - eye.z) - 45) / 90, 0, 1); } });
  }
  twist(dt, pace) {
    const { pos, say, sfx, alive } = this.api, h = this.home, G = this.grab; this.rest -= dt;
    this.twisters.forEach((w, i) => {
      w.t += dt; const o = Math.sin(w.t * .11 + w.b) * 85; w.x = w.cx + w.nx * o; w.z = w.cz + w.nz * o; w.y = ground(w.x, w.z); const dx = w.x - pos.x, dz = w.z - pos.z, d = w.d = Math.hypot(dx, dz) || 1; if (d < 420 && !w.told) { w.told = 1; say('Tornado! Go around it'); sfx.gust(); }
      if (d < STORM.pull && (this.roar = (this.roar || 0) - dt) < 0) { this.roar = .5; sfx.roar(1 - d / STORM.pull); }
      if (G || this.rest > 0 || !alive()) return; if (d < STORM.pull) { const k = 1 - d / STORM.pull, s = STORM.suck[h] * k * k * 1.6 * Math.min(1, pace), q = STORM.swirl * k * Math.min(1, pace); pos.x += (dx / d * s - dz / d * q) * dt; pos.z += (dz / d * s + dx / d * q) * dt; this.near = Math.max(this.near, k); }
      if (d < STORM.core && pos.y < w.y + 115) { this.grab = { by: w, t: STORM.hold, a: Math.atan2(pos.z - w.z, pos.x - w.x) }; this.stats.caught++; sfx.gust(); this.api.hurt(['reindeer', 'cargo', 'cabin', 'runners', 'santa'][Math.random() * 5 | 0], STORM.damage[h], 'Caught by a tornado'); }
    });
    if (G) { G.t -= dt; G.a += dt * 7.5; const r = 8 + (STORM.hold - G.t) * 5; pos.x += (G.by.x + Math.cos(G.a) * r - pos.x) * Math.min(1, dt * 9); pos.z += (G.by.z + Math.sin(G.a) * r - pos.z) * Math.min(1, dt * 9); pos.y += 17 * dt; this.api.spin(-7.5 * dt); this.near = 1; if (G.t <= 0) { this.push = { x: Math.cos(G.a), z: Math.sin(G.a), t: 1.3 }; this.grab = null; this.rest = STORM.rest; say('It spat you out. Which way was north?'); } }
    if (this.push.t > 0) { this.push.t -= dt; const v = 95 * this.push.t; pos.x += this.push.x * v * dt; pos.z += this.push.z * v * dt; }
    this.funnels.forEach((m, i) => { const w = this.twisters[i]; m.visible = !!w && w.d < 760; if (m.visible) this.shape(m, w, dt); });
  }
  shape(m, w, dt) {
    const { m: q, p, junk } = m.userData, t = this.t; m.position.set(w.x, w.y - 2, w.z); q.material.opacity = clamp((750 - w.d) / 260, 0, 1); const mid = y => [Math.sin(t * .9 + y * .035) * y * .1, Math.cos(t * .7 + y * .03) * y * .08];
    for (let r = 0; r <= RINGS; r++) { const k = r / RINGS, y = k * 120, [ox, oz] = mid(y), rad = 2.6 + k * k * 25 + Math.sin(t * 6 + r * 1.3) * .8; for (let s = 0; s <= SIDES; s++) { const a = s / SIDES * 6.2832 + t * 6 + k * 3.4, o = (r * (SIDES + 1) + s) * 3; p[o] = ox + Math.cos(a) * rad; p[o + 1] = y; p[o + 2] = oz + Math.sin(a) * rad; } } q.geometry.attributes.position.needsUpdate = true;
    for (const j of junk) { j.a += j.v * dt; j.y = (j.y + dt * 5) % 70; const [ox, oz] = mid(j.y), r = 7 + j.y * .2; j.q.position.set(ox + Math.cos(j.a) * r, 3 + j.y, oz + Math.sin(j.a) * r); j.q.rotation.set(t * 2 + j.a, t * 1.4, j.a); }
    if (w.d < 420) for (let i = 0; i < 2; i++) { const a = R(0, 6.28), r = R(4, 13); this.puffs.add(w.x + Math.cos(a) * r, w.y + R(0, 4), w.z + Math.sin(a) * r, -Math.sin(a) * 26, R(2, 14), Math.cos(a) * 26, .9, .9, 2.6, ['#8fa0aa', '#6d7c86', '#b8c6ce'][Math.random() * 3 | 0]); }
  }
  threats() { return this.twisters.filter(w => w.d < 330).map(w => ({ p: { x: w.x, y: w.y + 40, z: w.z }, state: w.d < STORM.pull ? 'swoop' : 'aim' })); }
  draw(g, X, Y, k) {
    for (const s of this.storms) { const x = X(s.x), y = Y(s.z), r = Math.max(5, s.r / KM * k); g.fillStyle = '#eef4f799'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#33424c'; g.setLineDash([3, 3]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); g.lineWidth = 1.4; for (const a of [0, 1.05, 2.1]) { g.beginPath(); g.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke(); } }
    for (const w of this.twisters) { const x = X(w.x), y = Y(w.z); g.lineCap = 'round'; for (const [c, l] of [['#06090b', 5], ['#d9e2e6', 2.2]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); [[-6, -6, 6], [-4, -2, 4], [-2, 2, 3], [0, 6, 1]].forEach(([a, b, e]) => { g.moveTo(x + a, y + b); g.lineTo(x + e, y + b); }); g.stroke(); } g.lineCap = 'butt'; }
  }
}
