// Things in the sky that are bad for sleighs: thunderstorms, geese and witches. Santa can only dodge.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, lit, ps1, px, R } from './look.js';
import { ground } from './world.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), X = Math.PI / 2;
export const LEVEL = {                                   // [on the way out, on the trip home]
  geeseEvery: [[15, 25], [7, 12]], flock: [7, 11], witchFirst: [60, 130], witchEvery: [110, 200], witchHome: [15, 40], witches: [2, 3],   // witches: how many may have turned up in the whole game by the end of each part
  swoops: [2, 2], swoopSpeed: [60, 68], strikeEvery: [[1.8, 3.2], [1, 1.9]], storms: 10,
};
const SHAKE = 7;                                         // turns, left and right, to throw a witch off
const DMG = { goose: .09, witch: .16, bolt: .26 };

/* ---------- geese: our own pixel art, drawn shape by shape and then outlined ---------- */
function gooseArt(pose, flip) {
  const W = 34, H = 28, g = Array.from({ length: H }, () => Array(W).fill(null)), dot = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (g[y] && x >= 0 && x < W) g[y][x] = c; };
  const oval = (cx, cy, a, b, c) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1) g[y][x] = c; };
  const line = (x0, y0, x1, y1, w, c) => { for (let t = 0; t <= 1; t += .03) for (let k = 0; k < w; k++) dot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + k - w / 2, c); };
  oval(14, 15, 9, 4.4, '#9a6b3c'); oval(14, 17.5, 7, 2.2, '#e9dcc0'); for (let i = 0; i < 5; i++) line(5 - i, 13 + i * .5, 6, 15, 2, '#5a3a20');
  line(21, 14, 27, 9, 3, '#2a2a30'); oval(28, 8, 3, 2.6, '#2a2a30'); dot(27, 9, '#fff'); dot(27, 10, '#fff'); dot(28, 10, '#fff'); line(31, 8.6, 33, 9, 2, '#ff9a2a');
  if (pose === 3) { for (const [x, y] of [[28, 6], [30, 8], [30, 6], [28, 8], [29, 7]]) dot(x, y, '#fff'); line(11, 13, 6, 3, 5, '#c08a50'); line(17, 13, 20, 2, 5, '#c08a50'); line(12, 19, 10, 24, 1, '#ff9a2a'); line(16, 19, 18, 24, 1, '#ff9a2a'); }
  else { dot(29, 7, '#fff'); const y = [2, 13, 24][pose], x = [9, 4, 9][pose]; for (let i = 0; i < 7; i++) line(11 + i, 13.5, x + i * .8, y + Math.abs(i - 3) * .5, 2, i < 2 ? '#5a3a20' : i % 2 ? '#c08a50' : '#ab7743'); }
  return px(W, c => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = g[y][x]; if (!q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[y + b]?.[x + a]) q = '#0c0c14'; if (q) { c.fillStyle = q; c.fillRect(flip ? W - 1 - x : x, y, 1, 1); } } }, H);
}

/* ---------- a witch, facing +X ---------- */
function witchModel() {
  const k = '#1d1826', p = '#4a2a6a', g = '#7fbf5a', P = [
    [cyl(.07, .07, 5, 5), '#8a5a2c', [.2, 0, 0], [0, 0, X]], [cone(.55, 1.6, 7), '#c79a4a', [-2.8, 0, 0], [0, 0, -X]], [cyl(.24, .2, .3, 6), '#d0281e', [-2, 0, 0], [0, 0, X]],
    [cone(.75, 2, 7), p, [-.35, .9, 0], [0, 0, -.25]], [box(1.1, .35, .5), p, [.3, .25, 0]], [box(.25, .8, .2), k, [.75, -.2, .2]], [box(.25, .8, .2), k, [.75, -.2, -.2]], [box(1.1, .16, .16), p, [.45, .95, .35], [0, .25, -.6]], [box(1.1, .16, .16), p, [.45, .95, -.35], [0, -.25, -.6]],
    [box(.5, .55, .46), g, [.05, 2, 0]], [box(.4, .14, .12), g, [.42, 1.95, 0], [0, 0, -.3]], [box(.12, .8, .6), '#d8d4c8', [-.26, 1.9, 0]], [cyl(.85, .85, .08, 9), k, [0, 2.3, 0], [0, 0, .12]], [cone(.45, 1.5, 7), k, [-.12, 3, 0], [0, 0, .22]], [cyl(.47, .47, .16, 7), '#e08a2a', [-.02, 2.42, 0], [0, 0, .15]]];
  for (let i = 0; i < 4; i++) P.push([box(1.1, .06, .55), i % 2 ? k : '#2c2238', [-1.2 - i * .5, 1.3 - i * .12, (i - 1.5) * .28], [0, 0, .12 * i]]);
  const m = new THREE.Group(); m.add(new THREE.Mesh(merge(P), matte), new THREE.Mesh(merge([[box(.05, .1, .1), '#ffe15a', [.31, 2.1, .12]], [box(.05, .1, .1), '#ffe15a', [.31, 2.1, -.12]]]), lit)); m.scale.setScalar(1.7); m.rotation.order = 'YZX'; m.visible = false; return m;
}

/* ---------- storm clouds ---------- */
const cloudGeo = (() => { const P = [], c = ['#23282f', '#1a1e25', '#2c323a', '#15181e']; for (let i = 0; i < 30; i++) { const a = R(0, 6.28), d = Math.sqrt(R(0, 1)) * 82, k = 1 - d / 120; P.push([new THREE.IcosahedronGeometry(1, 1), c[i % 4], [Math.cos(a) * d, R(-4, 26) * k + 8, Math.sin(a) * d], [R(0, 3), R(0, 3), 0], [R(24, 40) * (k + .25), R(12, 24) * (k + .2), R(24, 40) * (k + .25)]]); } return merge(P); })();
const cloudMat = ps1(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), cloudLit = ps1(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#7f8aa0', emissiveIntensity: .5 }));
const REACH = 125;

export class Hazards {
  constructor(scene, puffs, api) {
    Object.assign(this, { scene, puffs, api, v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() });
    this.goose = [0, 1].map(f => [0, 1, 2, 3].map(p => new THREE.SpriteMaterial({ map: gooseArt(p, f), alphaTest: .5, color: '#8c979c' })));
    this.birds = Array.from({ length: 33 }, () => { const s = new THREE.Sprite(this.goose[0][0]); s.scale.set(5.4, 4.5, 1); s.visible = false; scene.add(s); return { s, on: false, p: s.position }; });
    this.witches = [0, 1, 2].map(() => { const m = witchModel(); scene.add(m); return { m, on: false, p: m.position, v: new THREE.Vector3() }; });
    this.storms = Array.from({ length: LEVEL.storms }, () => { const m = new THREE.Mesh(cloudGeo, cloudMat); m.frustumCulled = false; scene.add(m); return { m, p: m.position, next: 1, flash: 0 }; });
    const bolt = new THREE.MeshBasicMaterial({ color: '#f4f0ff', fog: false }), warn = new THREE.MeshBasicMaterial({ color: '#b9a8ff', transparent: true, opacity: .55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    this.bolts = Array.from({ length: 4 }, () => { const g = new THREE.Group(), segs = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bolt); g.add(m); return m; }), ring = new THREE.Mesh(new THREE.RingGeometry(9, 12, 18).rotateX(-X), warn), glow = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 100, 6, 1, true).translate(0, 50, 0), warn); scene.add(g, ring, glow); return { g, segs, ring, glow, t: 0, state: 0, p: new THREE.Vector3() }; });
    this.reset([], { x: 0, z: 0 });
  }
  reset(list, from) {
    this.home = 0; this.t = 0; this.holder = null; this.nextGeese = 11; this.nextWitch = R(...LEVEL.witchFirst); this.met = 0; this.seen = null; this.turbulence = 0;
    this.birds.forEach(b => { b.on = b.s.visible = false; }); this.witches.forEach(w => { w.on = w.m.visible = false; }); this.bolts.forEach(b => { b.state = 0; b.g.visible = b.ring.visible = b.glow.visible = false; });
    this.storms.forEach((s, i) => { for (let k = 0; k < 60; k++) { const x = R(-1500, 1900), z = R(-3300, 4300); if (Math.hypot(x - from.x, z - from.z) > 550 && list.every(c => Math.hypot(c.x - x, c.z - z) > 260) && this.storms.slice(0, i).every(o => Math.hypot(o.p.x - x, o.p.z - z) > 520)) { this.put(s, x, z); break; } if (k === 59) this.put(s, x, z); } });
  }
  still() { this.holder = null; for (const b of this.bolts) { b.state = 0; b.g.visible = b.ring.visible = b.glow.visible = false; } for (const w of this.witches) w.on = w.m.visible = false; }
  put(s, x, z) { let top = 0; for (let i = 0; i < 12; i++) top = Math.max(top, ground(x + Math.cos(i * .52) * (i % 2 ? 90 : 45), z + Math.sin(i * .52) * (i % 2 ? 90 : 45))); s.p.set(x, top + 52, z); s.m.rotation.y = R(0, 6); s.next = R(.5, 2); s.flash = 0; s.m.material = cloudMat; }
  // The trip home: every storm moves into the way.
  goHome(from, to) { this.home = 1; this.nextGeese = 3; this.nextWitch = R(...LEVEL.witchHome); const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1; const usable = Math.max(0, l - 900), n = Math.min(this.storms.length, Math.floor(usable / 450) + 1); if (usable < 100) return; for (let i = 0; i < n; i++) { const k = (450 + usable * (i + .5) / n) / l, side = R(-150, 150); this.put(this.storms[i], from.x + dx * k - dz / l * side, from.z + dz * k + dx / l * side); } }
  // distance from a point to the line through the sleigh, and which part is nearest
  near(p) { const { pos, dir } = this.api, d = this.v.subVectors(p, pos), k = clamp(d.dot(dir), -5.4, 5); return { d: Math.hypot(d.x - dir.x * k, d.y - 1 - dir.y * k, d.z - dir.z * k), zone: k > -1.9 ? 'reindeer' : ['santa', 'cabin', 'cargo', 'bow', 'runners'][Math.random() * 5 | 0] }; }
  tick(dt, calm) {                                        // calm: close to the North Pole nothing new turns up
    this.t += dt; if (!calm) { if ((this.nextGeese -= dt) < 0) { this.flock(); this.nextGeese = R(...LEVEL.geeseEvery[this.home]); } if ((this.nextWitch -= dt) < 0) { this.nextWitch = R(...LEVEL.witchEvery); if (this.met < LEVEL.witches[this.home] && !this.witches.some(w => w.on)) this.summon(); } }
    this.tickGeese(dt); this.tickWitches(dt, calm); this.tickStorms(dt);
  }

  flock() {
    const { pos, dir, speed } = this.api, n = LEVEL.flock[this.home], yaw = Math.atan2(dir.z, dir.x), side = Math.random() < .5 ? 1 : -1, ahead = 300, T = ahead / speed(), aim = this.home ? 8 : 14, sp = 21;
    const mx = pos.x + Math.cos(yaw) * ahead + R(-aim, aim), mz = pos.z + Math.sin(yaw) * ahead + R(-aim, aim), h = yaw + side * R(1.2, 2.1), y0 = Math.max(ground(mx, mz) + 9, pos.y + R(-5, 7));   // where our paths will cross
    const free = this.birds.filter(b => !b.on).slice(0, n); free.forEach((b, i) => { const r = Math.ceil(i / 2), q = i % 2 ? 1 : -1; b.vx = Math.cos(h) * sp; b.vz = Math.sin(h) * sp; b.p.set(mx - b.vx * T - Math.cos(h) * r * 6 - Math.sin(h) * r * q * 5, y0 + R(-.6, .6) + r * .5, mz - b.vz * T - Math.sin(h) * r * 6 + Math.cos(h) * r * q * 5); b.on = b.s.visible = true; b.hit = 0; b.ph = R(0, 3); b.life = T + 11; b.vy = 0; }); this.honk = 0;
  }
  tickGeese(dt) {
    const { pos, dir, sfx } = this.api, rx = -dir.z, rz = dir.x; let closest = 1e9;
    for (const b of this.birds) { if (!b.on) continue; const flip = b.vx * rx + b.vz * rz < 0 ? 1 : 0;
      if (b.hit) { b.hit += dt; if (b.hit > .45) { b.vy -= 30 * dt; b.p.y += b.vy * dt; b.s.material = this.goose[(b.hit * 7 | 0) % 2][3]; } if (b.p.y < ground(b.p.x, b.p.z)) { this.puffs.burst(b.p, 14, 6, .8, .5, .1, ['#fff', '#dcebf2'], 12); b.on = b.s.visible = false; } continue; }
      b.p.x += b.vx * dt; b.p.z += b.vz * dt; b.p.y += Math.max(0, ground(b.p.x, b.p.z) + 7 - b.p.y) * dt * 2; b.life -= dt; b.s.material = this.goose[flip][[0, 1, 2, 1][((this.t + b.ph) * 9 | 0) % 4]];
      const d = b.p.distanceTo(pos); closest = Math.min(closest, d); if (b.life < 0) { b.on = b.s.visible = false; continue; }
      if (d < 12) { const n = this.near(b.p); if (n.d < 2.5) { b.hit = .01; b.s.material = this.goose[flip][3]; this.puffs.burst(b.p, 30, 9, 1.6, .5, .15, ['#fff', '#c08a50', '#9a6b3c', '#e9dcc0'], 3); this.api.hurt(n.zone, DMG.goose, 'Hit a goose', 'goose'); } } }
    if (closest < 170 && (this.honk -= dt) < 0) { this.honk = R(.35, 1.1); sfx.honk(clamp(1 - closest / 190, .1, 1)); }
  }

  summon() { const w = this.witches.find(w => !w.on), { pos, dir } = this.api; if (!w) return; this.met++; const s = Math.random() < .5 ? 1 : -1, a = Math.atan2(dir.z, dir.x) + s * R(.5, 1); w.on = w.m.visible = true; w.side = s; w.state = 'come'; w.time = 0; w.left = LEVEL.swoops[this.home]; w.p.set(pos.x + Math.cos(a) * 260, pos.y + R(20, 45), pos.z + Math.sin(a) * 260); w.v.set(0, 0, 0); this.api.sfx.cackle(.5); this.api.say('Something is laughing up there'); }
  tickWitches(dt, calm) {
    const { pos, dir, sfx, speed, drift } = this.api;
    for (const w of this.witches) { if (!w.on) continue; w.time += dt; const t = this.a, right = this.b.set(-dir.z, 0, dir.x), d = w.p.distanceTo(pos); let sp = 58, turn = 2.4;
      if (w.state === 'hold') {                          // she hangs on and tears at the sleigh until shaken off
        const ix = this.api.steer(), s = Math.abs(ix) > .45 ? Math.sign(ix) : 0; if (s && s !== w.dirn) { w.dirn = s; w.pull++; sfx.creak(); }
        t.set(w.seat, 2.1 + Math.sin(w.time * 9) * .15, w.pull % 2 ? .5 : -.5); this.api.model.localToWorld(t); w.p.copy(t); w.m.rotation.set(Math.sin(w.time * 13) * .3 + (w.pull % 2 ? .5 : -.5), this.api.model.rotation.y + Math.PI + Math.sin(w.time * 7) * .4, .5); this.api.tear(dt); w.v.copy(dir).multiplyScalar(speed());
        if (w.pull >= SHAKE || w.time > 7 || !this.api.alive()) { this.holder = null; w.state = 'leave'; w.time = 0; w.v.addScaledVector(right, w.dirn * -40 || 30); w.v.y -= 10; if (this.api.alive()) { this.api.say(w.pull >= SHAKE ? 'She lost her grip' : 'She let go'); sfx.swoop(); } } continue; }
      if (calm && w.state !== 'leave') w.state = 'leave';
      if (w.state === 'come') { t.copy(pos).addScaledVector(dir, 34).addScaledVector(right, w.side * 40); t.y += 13 + Math.sin(w.time * 2) * 3; if (w.p.distanceTo(t) < 30) sp = speed() + 6; if (w.time > 3 && d < 75) { w.state = 'aim'; w.time = 0; sfx.cackle(1); } if (w.time > 14) w.state = 'leave'; }
      else if (w.state === 'aim') { t.copy(pos).addScaledVector(dir, 40).addScaledVector(right, w.side * 34); t.y += 12; sp = speed() + 10; if (w.time > 1.1) { w.state = 'swoop'; w.time = 0; w.tgt = pos.clone().addScaledVector(dir, speed() * .62 + 3); w.tgt.x += drift.x * .5; w.tgt.z += drift.z * .5; w.tgt.y += 1; w.v.subVectors(w.tgt, w.p).setLength(LEVEL.swoopSpeed[this.home] * this.api.pace()); sfx.swoop(); } }
      else if (w.state === 'swoop') { sp = LEVEL.swoopSpeed[this.home] * this.api.pace(); turn = .22; t.copy(pos).addScaledVector(dir, 4); if (w.time > 1.5) { w.state = --w.left > 0 ? 'come' : 'leave'; w.side *= -1; w.time = 0; }
        const n = this.near(this.b.copy(w.p).setY(w.p.y + 1)); if (n.d < 2.8 && !w.bumped) { w.bumped = 1; this.api.hurt(n.zone, DMG.witch, 'Rammed by a witch', 'witch'); if (Math.random() < .65 && !this.holder && this.api.grabbed()) { this.holder = w; w.state = 'hold'; w.time = 0; w.pull = 0; w.dirn = 0; w.seat = this.api.model.children.length ? R(-4.6, -3.2) : -4; this.api.sfx.grab(); sfx.cackle(1); continue; } this.api.knock(w.side); this.puffs.burst(w.p, 34, 9, 1, .5, .1, ['#4a2a6a', '#7fbf5a', '#c79a4a', '#1d1826'], 6); w.state = --w.left > 0 ? 'come' : 'leave'; w.time = 0; } }
      if (w.state !== 'swoop') w.bumped = 0;
      if (w.state === 'leave') { t.copy(w.p).addScaledVector(right, w.side * 100); t.y += 60; if (d > 330 || w.time > 9) { w.on = w.m.visible = false; continue; } }
      t.sub(w.p); if (t.lengthSq() > .01) { t.setLength(sp); w.v.lerp(t, Math.min(1, dt * turn)); } w.p.addScaledVector(w.v, dt); w.p.y = Math.max(w.p.y, ground(w.p.x, w.p.z) + 3); const h = Math.hypot(w.v.x, w.v.z); w.m.rotation.set(Math.sin(this.t * 3) * .12, Math.atan2(-w.v.z, w.v.x), Math.atan2(w.v.y, h) * .8);
      if (Math.random() < dt * 26) this.puffs.add(w.p.x - w.v.x * .06, w.p.y, w.p.z - w.v.z * .06, 0, -1, 0, .9, .35, .05, w.state === 'swoop' ? '#ff5ad0' : '#7a4ab0');
    }
  }

  tickStorms(dt) {
    const { pos, gale, sfx, say, drift } = this.api; this.turbulence = 0; let close = null, cd = 1e9;
    for (const s of this.storms) { s.p.x += gale.x * .12 * dt; s.p.z += gale.z * .12 * dt; const d = Math.hypot(s.p.x - pos.x, s.p.z - pos.z); s.m.visible = d < 620; if (d < cd) { cd = d; close = s; }
      if (s.flash > 0 && (s.flash -= dt) <= 0) s.m.material = cloudMat; if (d > 620) continue; if (Math.random() < dt * .35) this.glow(s, .1); }
    if (!close) return; if (cd < 380 && this.seen !== close) { this.seen = close; say('Thundercloud ahead. Stay under it'); sfx.thunder(.3); }
    if (cd < REACH + 20) { const inside = pos.y > close.p.y - 12; this.turbulence = clamp((REACH + 20 - cd) / 70, 0, 1) * (inside ? 1 : .4); for (let i = 0; i < 2; i++) this.puffs.add(pos.x + R(-40, 40), pos.y + R(5, 25), pos.z + R(-40, 40), gale.x * 2, -38, gale.z * 2, .7, .22, .22, '#9fb4d8');
      if ((close.next -= dt) < 0) { close.next = R(...LEVEL.strikeEvery[this.home]) * (inside ? .6 : 1.7); this.strike(close, inside ? 4 : 24); } }
    for (const b of this.bolts) { if (!b.state) continue; b.t -= dt;
      if (b.state === 1) { const f = 1 - b.t / b.wait; b.glow.scale.x = b.glow.scale.z = .3 + f * .9; b.ring.scale.setScalar(1.6 - f * .6); b.ring.visible = Math.sin(b.t * 45) > -.3;
        if (b.t <= 0) { b.state = 2; b.t = .3; b.ring.visible = b.glow.visible = false; b.g.visible = true; this.shape(b); this.glow(b.from, .3); sfx.thunder(1); this.puffs.burst(b.p, 40, 16, .9, .7, .1, ['#fff', '#b9a8ff', '#ffe15a'], 14); if (Math.hypot(pos.x - b.p.x, pos.z - b.p.z) < 10.5 && pos.y < b.top + 25) this.api.hurt(['santa', 'reindeer', 'cargo', 'bow', 'cabin'][Math.random() * 5 | 0], DMG.bolt, 'Struck by lightning', 'bolt'); } }
      else if (b.t <= 0) { b.state = 0; b.g.visible = false; } }
  }
  // a warning glow, then the bolt; m is how far off the aim may be
  strike(from, m, wait = .95) {
    const b = this.bolts.find(b => !b.state), { pos, dir, speed, drift } = this.api; if (!b) return; b.state = 1; b.t = b.wait = wait; const lead = speed() * wait;
    b.p.set(pos.x + dir.x * lead + drift.x * wait + R(-m, m), 0, pos.z + dir.z * lead + drift.z * wait + R(-m, m)); b.p.y = ground(b.p.x, b.p.z); b.top = from.top || from.p.y; b.from = from; b.ring.position.copy(b.p).setY(b.p.y + .6); b.glow.position.copy(b.p); b.glow.scale.y = Math.max(.1, (b.top - b.p.y) / 100); b.ring.visible = b.glow.visible = true;
  }
  glow(s, t) { if (s.top) return; s.flash = t; s.m.material = cloudLit; }
  shape(b) { let x = b.p.x, y = b.p.y, z = b.p.z; const n = b.segs.length, h = (b.top - y) / n; b.segs.forEach((m, i) => { const X2 = i === n - 1 ? b.p.x + R(-9, 9) : x + R(-8, 8), Z2 = z + R(-8, 8), a = this.a.set(x, y, z), c = this.b.set(X2, y + h, Z2); m.position.copy(a).add(c).multiplyScalar(.5); m.lookAt(c); m.scale.set(.5 + i * .09, .5 + i * .09, a.distanceTo(c) + .4); x = X2; y += h; z = Z2; }); }
  // for the screen-edge warnings and the maps
  threats() { return this.witches.filter(w => w.on && (w.state === 'aim' || w.state === 'swoop')); }
}
