// Caves to fly through and bridges to fly under. Both are put in the course of a leg, in place of an ordinary obstacle.
// A cave is a rocky hill laid on top of the terrain with a winding tunnel in it: go through, over or around.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, lit, R } from './look.js';
import { ground, isSea, isLake, cityAt, KM } from './world.js';
export const CAVE = { half: 115, wide: 15, tall: 24, mouth: 7, bend: 22, hill: 80, foot: 88, magic: 20, dmg: .13 }, BRIDGE = { over: 27, wide: 5.5, tower: 46, magic: 10, dmg: .2, reach: 260 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI, E = 2 / 2.6;   // E: how square the tunnel is
const ROCK = ['#4a525c', '#565f69', '#3f464f', '#626b74'], OUT = ['#4a5158', '#3f464d', '#565d63'], SNOW = ['#b9cad5', '#a6bac7', '#cbd9e1'], N = 13, M = 41;

/* ---------- the shape of a cave, shared by the picture and the bumping into it ---------- */
const local = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * o.tx + dz * o.tz, -dx * o.tz + dz * o.tx]; }, spot = (o, s, u) => [o.x + o.tx * s - o.tz * u, o.z + o.tz * s + o.tx * u];
const mid = (o, s) => o.bend * Math.cos(PI * clamp(s / CAVE.half, -1, 1) / 2) ** 2;
const base = (o, s) => { let h = 0; for (const k of [-14, -7, 0, 7, 14]) h += ground(...spot(o, s + k, mid(o, s + k))) / 5; return h; };
const flare = s => Math.min(1, Math.abs(s) / CAVE.half) ** 6, taper = s => Math.min(1, Math.abs(s) / CAVE.half) ** 3;
const inner = s => [CAVE.wide + CAVE.mouth * flare(s), CAVE.tall + CAVE.mouth * flare(s)], outer = s => [CAVE.foot - 30 * taper(s), CAVE.hill - 32 * taper(s)];
const roofAt = (s, u) => { const [w, h] = inner(s), k = Math.abs(u) / w; return k >= 1 ? 0 : h * (1 - k ** 2.6) ** (1 / 2.6); }, hillAt = (s, u) => { const [w, h] = outer(s), k = u / w; return Math.abs(k) >= 1 ? -9 : h * (1 - k * k) ** .6; };

function skin() { const P = [], C = [], c = new THREE.Color(); return { P, C, tri(a, b, d, col) { P.push(...a, ...b, ...d); c.set(col); for (let i = 0; i < 3; i++) C.push(c.r, c.g, c.b); }, quad(a, b, d, e, col) { this.tri(a, b, d, col); this.tri(a, d, e, col); }, done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; } }; }
const any = a => a[Math.random() * a.length | 0];
function buildCave(o) {                                  // everything relative to (o.x, 0, o.z)
  const k = skin(), I = [], O = [], F = [], at = (s, u, y) => { const [x, z] = spot(o, s, u); return [x - o.x, y, z - o.z]; };
  for (let i = 0; i < M; i++) {
    const s = (i / (M - 1) * 2 - 1) * CAVE.half, b = o.floor[i], m = mid(o, s), [w, h] = inner(s), [W, H] = outer(s), end = i === 0 || i === M - 1, a = [], q = [], f = [];
    for (let j = -1; j <= N; j++) { const t = clamp(j, 0, N - 1) / (N - 1) * PI, x = -Math.cos(t), y = Math.sin(t), low = j < 0 || j === N, r = low ? 0 : R(-1, 1);
      a.push(at(s, m + w * Math.sign(x) * Math.abs(x) ** E * (low ? 1 : 1 + r * .05), low ? b - 14 : b + h * y ** E * (1 + r * .05)));
      q.push(at(s + (end ? Math.sign(s) * R(-3, 5) : R(-2, 2)), m * .4 + W * x * (1 + r * .05), low ? b - 16 : b - 2 + H * y ** 1.2 * (1 + R(-.07, .07)))); }
    for (let j = 0; j < 9; j++) { const u = m + (j / 4 - 1) * w, [x, z] = spot(o, s, u); f.push([x - o.x, ground(x, z) + .6, z - o.z]); } I.push(a); O.push(q); F.push(f);
  }
  for (let i = 0; i < M - 1; i++) { for (let j = 0; j < N + 1; j++) { k.quad(I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1], any(ROCK)); const flat = j > 2 && j < N - 2; k.quad(O[i][j], O[i][j + 1], O[i + 1][j + 1], O[i + 1][j], any(flat || Math.random() < .35 ? SNOW : OUT)); } for (let j = 0; j < 8; j++) k.quad(F[i][j], F[i][j + 1], F[i + 1][j + 1], F[i + 1][j], any(ROCK)); }
  for (const i of [0, M - 1]) for (let j = 0; j < N + 1; j++) k.quad(I[i][j], I[i][j + 1], O[i][j + 1], O[i][j], any(OUT));
  // icicles of stone, crystals, lamps at both mouths, and somebody looking at you
  const S = [], L = []; for (const r of o.rocks) { const [x, z] = [r.x - o.x, r.z - o.z]; S.push([cone(r.r * 1.5, r.len + 5, 6), any(OUT), [x, r.down ? r.y1 + 2.5 - r.len / 2 : r.y0 - 2.5 + r.len / 2, z], [r.down ? PI : 0, 0, 0]]); }
  for (let i = 0; i < 22; i++) { const s = R(-.85, .85) * CAVE.half, side = i % 2 ? 1 : -1, u = mid(o, s) + side * (CAVE.wide - 1.4), [x, z] = spot(o, s, u), y = ground(x, z), c = ['#4fd0e8', '#8f7dff', '#5affc0'][i % 3]; for (let j = 0; j < 4; j++) L.push([cone(R(.4, .9), R(2, 5.6), 4), c, [x - o.x + R(-1.4, 1.4), y + 1.2, z - o.z + R(-1.4, 1.4)], [R(-.5, .5), 0, R(-.5, .5)]]); }
  for (const e of [-1, 1]) for (const side of [-1, 1]) { const [x, z] = spot(o, e * (CAVE.half + 5), side * (CAVE.wide + CAVE.mouth - 1)), y = ground(x, z); S.push([cyl(.3, .4, 9, 5), '#3a2416', [x - o.x, y + 4, z - o.z]]); L.push([cone(1.1, 3, 5), '#ffb040', [x - o.x, y + 10, z - o.z]], [cone(.6, 1.7, 5), '#fff0c0', [x - o.x, y + 9.6, z - o.z]]); }
  const g = new THREE.Group(); g.add(new THREE.Mesh(k.done(), matte), new THREE.Mesh(merge(S), matte), new THREE.Mesh(merge(L), lit)); o.eyes = [];
  for (let i = 0; i < 5; i++) { const s = (i / 4 - .5) * 1.5 * CAVE.half, side = Math.random() < .5 ? 1 : -1, [x, z] = spot(o, s, mid(o, s) + side * (CAVE.wide - 1.2)), y = base(o, s) + R(5, 11), P = []; for (const q of [-1, 1]) P.push([box(.55, .4, .55), '#ff4a28', [q * .75 * o.tx, 0, q * .75 * o.tz]]); const m = new THREE.Mesh(merge(P), lit); m.position.set(x - o.x, y, z - o.z); g.add(m); o.eyes.push({ m, x, z, t: R(0, 6) }); }
  g.position.set(o.x, 0, o.z); return g;
}

/* ---------- bridges: a road on stilts with two towers and cables, across a frozen lake ---------- */
const deck = (o, u) => { const k = clamp((Math.abs(u) - o.shore) / (o.half - o.shore), 0, 1), e = o.ends[u < 0 ? 0 : 1]; return o.y + (e - o.y) * k; };   // o: tx,tz runs across the road, so u runs along it
const cableTop = (o, u) => { const k = Math.abs(Math.abs(u) - o.post) / (o.post - 2); return k < 1 ? o.y + BRIDGE.tower * (1 - k) : -1e9; };
function buildBridge(o) {
  const P = [], L = [], c = '#c3ccd0', d = '#565f64', yaw = -Math.atan2(o.tx, -o.tz), n = Math.ceil(o.half * 2 / 12), len = o.half * 2 / n, put = (u, w) => { const [x, z] = spot(o, w, u); return [x - o.x, z - o.z]; };
  for (let i = 0; i < n; i++) { const u = (i + .5) * len - o.half, [x, z] = put(u, 0), y = deck(o, u), rise = Math.atan2(deck(o, u + len / 2) - deck(o, u - len / 2), len); P.push([box(len + .6, 1.4, 11), c, [x, y, z], [0, yaw, rise]], [box(len + .6, .15, 9), '#2a3036', [x, y + .75, z], [0, yaw, rise]]); for (const s of [-1, 1]) { const [a, b] = put(u, s * 5.3); P.push([box(len + .6, 1, .3), d, [a, y + 1.4, b], [0, yaw, rise]]); { P.push([box(.3, 6, .3), d, [a, y + 4, b]]); L.push([box(1.7, .9, 1.7), '#ffcf7a', [a, y + 7, b]]); } } }
  for (const e of [-1, 1]) for (const s of [-1, 1]) { const [x, z] = put(e * o.post, s * 7), low = ground(o.x + x, o.z + z) - 6, h = o.y + BRIDGE.tower - low; P.push([box(3, h, 3), c, [x, low + h / 2, z], [0, yaw, 0]]); L.push([box(1.4, 1.4, 1.4), '#ff2a18', [x, o.y + BRIDGE.tower + 1, z]]); }
  for (const e of [-1, 1]) for (const y of [-3, BRIDGE.tower - 5]) { const [x, z] = put(e * o.post, 0); P.push([box(2.4, 2.6, 15), c, [x, o.y + y, z], [0, yaw, 0]]); }
  for (let u = o.post + 40; u < o.shore + 10; u += 40) for (const e of [-1, 1]) { const [x, z] = put(e * u, 0), low = ground(o.x + x, o.z + z) - 6, h = deck(o, e * u) - low; P.push([box(3, h, 7), c, [x, low + h / 2, z], [0, yaw, 0]]); }
  const g = new THREE.Group(), W = []; for (const e of [-1, 1]) for (const s of [-1, 1]) for (const dir of [-1, 1]) for (let i = 1; i <= 6; i++) { const a = e * o.post, b = a + dir * i / 6 * (o.post - 2), p = put(a, s * 5.5), q = put(b, s * 5.5); W.push(p[0], o.y + BRIDGE.tower * (.55 + i * .07), p[1], q[0], deck(o, b) + 1, q[1]); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); g.add(new THREE.Mesh(merge(P), matte), new THREE.Mesh(merge(L), lit), new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#aab4b8' })));
  o.cars = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Group(), bus = i === 0; m.add(new THREE.Mesh(merge([[box(bus ? 9 : 4, bus ? 2.6 : 1, 2), bus ? '#c98f2a' : any(['#7a2a24', '#3a5a7a', '#8f989c', '#2f3a34']), [0, bus ? 1.9 : 1, 0]], [box(bus ? 8.6 : 2.2, .8, 1.8), '#1a2228', [0, bus ? 2.5 : 1.8, 0]]]), matte), new THREE.Mesh(merge([[box(.2, .4, 1.6), '#fff0c0', [bus ? 4.6 : 2.1, .9, 0]], [box(.2, .4, 1.6), '#ff2a18', [bus ? -4.6 : -2.1, .9, 0]]]), lit)); m.rotation.order = 'YZX'; g.add(m); const s = i % 2 ? 1 : -1; return { m, u: R(-1, 1) * o.half, s, v: R(11, 17) * s }; }); o.yaw = yaw;
  g.position.set(o.x, 0, o.z); return g;
}

export class Passages {
  constructor(scene, world, puffs, course, api) { Object.assign(this, { scene, world, puffs, course, api, all: [], inside: null, stats: { cave: 0, bridge: 0 } }); }
  reset() { for (const o of this.all) this.drop(o); this.all = []; this.inside = null; this.told = {}; this.stats = { cave: 0, bridge: 0 }; }
  drop(o) { if (o.g) { this.scene.remove(o.g); o.g.traverse(m => m.geometry?.dispose()); o.g = null; } }

  // keep: places [x, z, distance] that must stay free. One cave and one bridge for each leg that has room for them.
  leg(from, to, keep, only) {
    const p = this.api.pos; this.all = this.all.filter(o => { const near = Math.hypot(o.x - p.x, o.z - p.z) < 330; if (!near) this.drop(o); return near; }); const kept = this.all.length; if (this.inside && !this.all.includes(this.inside)) this.inside = null;
    const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1, X = dx / L, Z = dz / L, free = (x, z, r) => keep.every(k => Math.hypot(k[0] - x, k[1] - z) > k[2] + r) && this.all.every(o => Math.hypot(o.x - x, o.z - z) > 330);
    if (L > 700 && !kept || only) for (const f of only ? [only] : Math.random() < .5 ? ['cave', 'bridge'] : ['bridge', 'cave']) { const o = this[f](from, X, Z, L, free, only ? 5 : 1); if (o) this.all.push(o); }
    for (const o of this.all) { this.course.plan = this.course.plan.filter(q => q.g !== undefined || Math.abs(this.course.local(q, o.x, o.z)[1]) > (o.type === 'cave' ? 235 : 150) || Math.abs(this.course.local(q, o.x, o.z)[0]) > 620); this.course.plan.push(o); }
  }
  cave(from, X, Z, L, free, wide) {
    let best = [], T = CAVE.half; for (let n = 0; n < 160; n++) {
      const s = R(.2, .8) * L, u = R(-80, 80) * wide, a = Math.atan2(Z, X) + R(-.4, .4), o = { type: 'cave', x: from.x + X * s - Z * u, z: from.z + Z * s + X * u, tx: Math.cos(a), tz: Math.sin(a), bend: CAVE.bend * (Math.random() < .5 ? 1 : -1) }; if (s < 330 || s > L - 330 || !free(o.x, o.z, 130)) continue;
      let bad = Math.abs(u) * .15, prev = null, lo = 1e9, hi = -1e9; for (let q = -T - 75; q <= T + 75; q += 15) { const m = mid(o, q), [x, z] = spot(o, q, m), h = ground(x, z); if (isSea(x, z) || cityAt(x, z)) { bad = 1e9; break; } if (prev !== null) bad += Math.max(0, Math.abs(h - prev) - 3) * 4; prev = h; lo = Math.min(lo, h); hi = Math.max(hi, h); for (const e of [-13, 13]) bad += Math.max(0, Math.abs(ground(...spot(o, q, m + e)) - h) - 2) * 1.2; } if (bad < 1e8) best.push([bad + (hi - lo) * .6, o]);
    }
    best.sort((a, b) => a[0] - b[0]); const o = best.map(b => b[1]).find(o => { for (let q = -T - 80; q <= T + 80; q += 9) for (const e of [-18, -9, 0, 9, 18]) { const [x, z] = spot(o, q, mid(o, q) + e); if (this.world.hitHouse(x, ground(x, z) + 1, z)) return false; } return true; }); if (!o) return null;
    o.floor = Array.from({ length: M }, (_, i) => base(o, (i / (M - 1) * 2 - 1) * T)); o.cx = -o.tz; o.cz = o.tx; o.g = null; o.rocks = [];
    for (let i = 0; i < 5; i++) { const s = (i / 4 - .5) * 1.35 * T, side = i % 2 ? 1 : -1, u = mid(o, s) + side * R(6, 9.5), [x, z] = spot(o, s, u), y = ground(x, z), down = i % 2 === 0, r = R(1.2, 1.7), len = R(8, 11), top = this.floor(o, s) + roofAt(s, u - mid(o, s)); o.rocks.push({ x, z, r, len, down, y0: down ? top - len : y, y1: down ? top : y + len }); }
    return o;
  }
  bridge(from, X, Z, L, free, wide) {
    let best = null, least = 1e9; for (let s = 330; s < L - 300; s += 22) for (let u = -100 * wide; u <= 100 * wide; u += 25) for (const j of [-.4, 0, .4]) {
      const x = from.x + X * s - Z * u, z = from.z + Z * s + X * u; if (!isLake(x, z) || !free(x, z, 90)) continue; const a = Math.atan2(Z, X) + j, o = { type: 'bridge', x, z, tx: Math.cos(a), tz: Math.sin(a) }, wet = (w, d) => isLake(...spot(o, d, w)); if (!wet(0, 40) || !wet(0, -40)) continue;
      const e = [-1, 1].map(k => { let w = 0; while (w < BRIDGE.reach && (wet(k * w, 0) || wet(k * (w + 16), 0))) w += 12; return w; }), shore = Math.max(...e); if (shore >= BRIDGE.reach || shore < 40) continue;
      let city = false; for (let w = -shore - 70; w <= shore + 70; w += 20) { const [a, b] = spot(o, 0, w); if (cityAt(a, b) || isSea(a, b) || !free(a, b, 20)) city = true; } const score = shore + Math.abs(e[0] - e[1]) * .5 + Math.abs(u) * .4 + R(0, 60); if (!city && score < least) { least = score; best = Object.assign(o, { shore }); }
    } if (!best) return null; const o = best, wet = ground(o.x, o.z); o.half = o.shore + 75; o.post = clamp(o.shore * .55, 38, 66); let hi = wet; for (let w = -o.shore * .7; w <= o.shore * .7; w += 12) hi = Math.max(hi, ground(...spot(o, 0, w))); o.y = Math.max(wet, hi - 6) + BRIDGE.over; o.ends = [-1, 1].map(k => ground(...spot(o, 0, k * o.half)) + .5); o.cx = -o.tz; o.cz = o.tx; o.g = null; return o;
  }
  floor(o, s) { const k = clamp((s / CAVE.half + 1) / 2, 0, 1) * (M - 1), i = Math.min(M - 2, Math.floor(k)); return o.floor[i] + (o.floor[i + 1] - o.floor[i]) * (k - i); }

  // What is at this point: null for thin air, or how to get away from it.
  hit(p) {
    for (const o of this.all) { if (!o.g) continue; const [s, u] = local(o, p.x, p.z);
      if (o.type === 'cave') {
        if (Math.abs(s) > CAVE.half || Math.abs(u) > CAVE.foot + 12) continue; const m = mid(o, s), b = this.floor(o, s), top = hillAt(s, u - m * .4) + b - 2; if (p.y > top) continue; const v = u - m, roof = roofAt(s, v);
        if (Math.abs(v) < inner(s)[0] && p.y < b + roof) { for (const r of o.rocks) if (p.y > r.y0 && p.y < r.y1 && Math.hypot(p.x - r.x, p.z - r.z) < r.r * (r.down ? (p.y - r.y0) / r.len : (r.y1 - p.y) / r.len) + .7) return { o, why: 'Hit a dripstone', rock: r }; continue; }
        return this.inside === o ? { o, why: 'Scraped the cave wall', s, v, y: p.y - b, w: inner(s)[0] } : { o, why: 'Hit a mountain', s, v: u - m * .4, out: true, over: top - p.y, top };
      }
      const W = s; if (Math.abs(u) > o.half || Math.abs(W) > 12) continue; const y = deck(o, u);
      if (Math.abs(W) < BRIDGE.wide + .4 && p.y > y - 1.6 && p.y < y + 1.6) return { o, why: 'Hit a bridge', deck: y, below: p.y < y };
      if (Math.abs(Math.abs(u) - o.post) < 2 && Math.abs(Math.abs(W) - 7) < 2 && p.y < o.y + BRIDGE.tower) return { o, why: 'Hit a bridge tower', side: Math.sign(Math.abs(u) - o.post) * Math.sign(u) || 1 };
      for (let q = o.post + 40; q < o.shore + 10; q += 40) if (Math.abs(Math.abs(u) - q) < 2 && Math.abs(W) < 4 && p.y < y) return { o, why: 'Hit a bridge pillar', side: Math.sign(Math.abs(u) - q) * Math.sign(u) || 1 };
      if (Math.abs(Math.abs(W) - 5.5) < .9 && p.y > y + 3 && p.y < cableTop(o, u)) return { o, why: 'Flew into a bridge cable', cable: true };
    } return null;
  }
  // Keeps the camera out of the rock.
  keep(eye) { for (const o of this.all) { if (o.type !== 'cave' || !o.g) continue; const [s, u] = local(o, eye.x, eye.z); if (Math.abs(s) > CAVE.half || Math.abs(u) > CAVE.foot) continue; const m = mid(o, s), b = this.floor(o, s); if (this.inside === o) { const w = inner(s)[0] - 2.5, v = clamp(u - m, -w, w); if (v !== u - m) [eye.x, eye.z] = spot(o, s, m + v); eye.y = Math.min(eye.y, b + roofAt(s, v) - 1.8); } else { const top = b + hillAt(s, u - m * .4); if (eye.y < top + 3 && !(Math.abs(u - m) < inner(s)[0] && eye.y < b + roofAt(s, u - m))) eye.y = top + 3; } } }
  tick(dt) {
    const { pos, dir, say, sfx, charge, radio } = this.api; let now = null;
    for (const o of this.all) { const d = Math.hypot(o.x - pos.x, o.z - pos.z), reach = o.type === 'cave' ? 760 : 820; if (d > reach + 60) { this.drop(o); continue; } if (!o.g) { if (d > reach) continue; this.show(o); }
      const [s, u] = local(o, pos.x, pos.z), ahead = (o.x - pos.x) * dir.x + (o.z - pos.z) * dir.z; if (!o.told && d < 400 && ahead > d * .7) { o.told = 1; say(o.type === 'cave' ? 'Cave ahead. Follow the torches, or go over' : 'Bridge ahead. Under it, if you dare'); }
      if (o.type === 'cave') {
        const m = mid(o, s), b = this.floor(o, s); if (Math.abs(s) < CAVE.half && Math.abs(u - m) < inner(s)[0] + 1 && pos.y < b + roofAt(s, clamp(u - m, -inner(s)[0] * .9, inner(s)[0] * .9)) + 2) now = o;
        if (now === o && this.inside !== o) { o.from = Math.sign(s); sfx.cave(); if (!this.told.in) { this.told.in = 1; say('Nobody can see you in here. Nobody human'); } for (let i = 0; i < 26; i++) { const [x, z] = spot(o, s - o.from * R(25, 50), mid(o, s) + R(-8, 8)); this.puffs.add(x, b + R(9, 18), z, o.tx * o.from * R(18, 40) + R(-9, 9), R(-2, 7), o.tz * o.from * R(18, 40) + R(-9, 9), R(1.2, 2.4), .55, .4, '#0a0c0e'); } }
        if (this.inside === o && now !== o && Math.abs(s) > CAVE.half - 6 && Math.sign(s) === -o.from && !o.used) { o.used = 1; this.stats.cave++; charge(CAVE.magic); sfx.shimmer(); say('Right through the mountain. A little magic back'); if (Math.random() < .7) radio(['It went into the mountain. And came out. Write down "bird".', 'We lost it. It is inside a rock.'][Math.random() * 2 | 0], 'Radar'); }
        if (d < 330) for (const e of o.eyes) { e.t += dt; const q = Math.hypot(e.x - pos.x, e.z - pos.z); e.m.visible = q > 34 && e.t % 4.3 > .18; } if (d < 260) for (const e of [-1, 1]) for (const k of [-1, 1]) if (Math.random() < dt * 9) { const [x, z] = spot(o, e * (CAVE.half + 5), k * (CAVE.wide + CAVE.mouth - 1)); this.puffs.add(x, ground(x, z) + 11, z, R(-1, 1), R(4, 8), R(-1, 1), .7, .7, .1, any(['#ffb040', '#ff7a28', '#ffe0a0'])); }
      } else {
        for (const c of o.cars) { c.u += c.v * dt; if (Math.abs(c.u) > o.half) c.u = -Math.sign(c.v) * o.half; const [x, z] = spot(o, c.s * 2.4, c.u); c.m.position.set(x - o.x, deck(o, c.u) + .8, z - o.z); c.m.rotation.y = o.yaw + (c.s > 0 ? 0 : PI); c.m.rotation.z = Math.atan2(deck(o, c.u + c.s) - deck(o, c.u - c.s), 2); }
        const side = Math.sign(s); if (o.side && side !== o.side && !o.used && Math.abs(u) < o.shore && pos.y < deck(o, u) - 1) { o.used = 1; this.stats.bridge++; charge(BRIDGE.magic); sfx.shimmer(); say('Under the bridge. A little magic back'); } o.side = side;
      }
    } this.inside = now;
  }
  show(o) { o.g = o.type === 'cave' ? buildCave(o) : buildBridge(o); this.scene.add(o.g); if (o.type === 'cave') for (let s = -CAVE.half - 30; s <= CAVE.half + 30; s += 11) { const [x, z] = spot(o, s, mid(o, s)); this.world.clear(x, z, 25); } else for (let u = -o.half; u <= o.half; u += 11) this.world.clear(...spot(o, 0, u), 12); }
  // the way through at the end nearest to a point: where to start and which way to look
  gate(o, back) { const [x, z] = spot(o, -back, 0); return { x, z, yaw: Math.atan2(-o.tz, o.tx), y: (o.type === 'cave' ? this.floor(o, -CAVE.half) : ground(o.x, o.z)) + 11 }; }
  lead(o, x, z, e) { const s = local(o, x, z)[0] + e; return spot(o, s, mid(o, s)); }   // a point further along the tunnel
  draw(g, X, Y, k) { for (const o of this.all) { const x = X(o.x), y = Y(o.z); if (o.type === 'cave') { g.fillStyle = '#06090b'; g.beginPath(); g.moveTo(x - 9, y + 6); g.lineTo(x - 3, y - 8); g.lineTo(x + 1, y - 4); g.lineTo(x + 4, y - 7); g.lineTo(x + 9, y + 6); g.fill(); g.fillStyle = '#a9b7bf'; g.beginPath(); g.moveTo(x - 7, y + 5); g.lineTo(x - 3, y - 5); g.lineTo(x + 1, y - 1); g.lineTo(x + 4, y - 4); g.lineTo(x + 7, y + 5); g.fill(); g.fillStyle = '#06090b'; g.beginPath(); g.arc(x, y + 5, 3, PI, 0); g.fill(); } else { const l = Math.max(8, o.half / KM * k); g.save(); g.translate(x, y); g.rotate(Math.atan2(o.cz, o.cx)); for (const [c, e] of [['#06090b', 1.5], ['#e8d6a8', 0]]) { g.fillStyle = c; g.fillRect(-l - e, -1 - e, l * 2 + e * 2, 2 + e * 2); for (const q of [-.45, .45]) g.fillRect(l * q - 1 - e, -4 - e, 2 + e * 2, 8 + e * 2); } g.restore(); } } }
}
