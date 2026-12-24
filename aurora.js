// Curtains of northern light that hang low enough to fly through. They give magic back, up where radar can see you.
import * as THREE from 'three';
import { ps1, R } from './look.js';
import { ground, KM } from './world.js';
export const LIGHTS = { half: 95, tall: 50, base: 66, wide: 15, rate: 11, hold: 36, gap: [1500, 2300] };   // hold: how much magic one curtain has to give
const N = 40, bend = (u, t) => Math.sin(u * .045 + t * .5) * 9 + Math.sin(u * .11 - t * .8) * 4;
function curtain() {
  const p = [], c = [], ix = []; for (let i = 0; i <= N; i++) { const u = (i / N * 2 - 1) * LIGHTS.half, e = Math.sin(i / N * Math.PI) ** .6; [[0, .05, .5, .3], [.12, .22, 1, .55], [.55, .1, .5, .42], [1, .06, .02, .1]].forEach(([y, r, g, b]) => { p.push(u, y * LIGHTS.tall, 0); const k = e * (y === 1 ? .1 : 1) * (.65 + .35 * Math.sin(i * 1.7)); c.push(r * k, g * k, b * k); }); if (i < N) for (let q = 0; q < 3; q++) { const a = i * 4 + q; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, ps1(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), 0)); m.frustumCulled = false; m.visible = false; return m;
}
export class Aurora {
  constructor(scene, puffs, course, api) { Object.assign(this, { puffs, course, api, all: [], t: 0, chime: 0, inside: false, pool: [0, 1].map(() => { const m = curtain(); scene.add(m); return { m, o: null }; }) }); }
  reset() { this.all = []; this.inside = false; this.told = false; for (const s of this.pool) { s.o = null; s.m.visible = false; } }
  leg(from, to) {
    this.reset2(); const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1;
    for (let s = R(380, 1000); s < L - 330; s += R(...LIGHTS.gap)) for (let n = 0; n < 7; n++) { const a = s + n * 45, b = R(-60, 60), o = { x: from.x + dx / L * a - dz / L * b, z: from.z + dz / L * a + dx / L * b, a: Math.atan2(dz, dx) + R(-.5, .5), left: LIGHTS.hold }; o.cx = Math.cos(o.a); o.cz = Math.sin(o.a);
      if (this.course.plan.some(q => q.type !== 'line' && Math.abs(this.course.local(q, o.x, o.z)[1]) < 230)) continue; let h = 0; for (let u = -100; u <= 100; u += 20) h = Math.max(h, ground(o.x + o.cx * u, o.z + o.cz * u)); o.y = h + LIGHTS.base; this.all.push(o); break; }
  }
  reset2() { const p = this.api.pos; this.all = this.all.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 300); }
  tick(dt) {
    const { pos, sfx, say } = this.api; this.t += dt; this.inside = false;
    for (const s of this.pool) if (s.o && (!this.all.includes(s.o) || s.o.left <= -20 || s.o.d > 720)) { s.o = null; s.m.visible = false; }
    for (const o of this.all) { const dx = pos.x - o.x, dz = pos.z - o.z, d = o.d = Math.hypot(dx, dz); if (d > 700 || o.left <= -20) continue; let s = this.pool.find(q => q.o === o); if (!s) { s = this.pool.find(q => !q.o); if (!s) continue; s.o = o; s.m.visible = true; s.m.position.set(o.x, o.y, o.z); s.m.rotation.y = -o.a; }
      const P = s.m.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, bend(P.getX(i), this.t) + P.getY(i) * .12); P.needsUpdate = true; if (o.left <= 0) o.left -= dt * 6;
      s.m.material.color.setScalar(Math.max(0, Math.min(1, (690 - d) / 260)) * (o.left > 0 ? .36 + .24 * o.left / LIGHTS.hold : Math.max(0, .36 + o.left / 55)) * (.9 + .1 * Math.sin(this.t * 3)));
      const u = dx * o.cx + dz * o.cz, w = -dx * o.cz + dz * o.cx, y = pos.y + 1 - o.y; if (d < 340 && !this.told) { this.told = true; say('Northern lights. There is magic up there, and radar'); }
      if (o.left > 0 && Math.abs(u) < LIGHTS.half && Math.abs(w - bend(u, this.t) - y * .12) < LIGHTS.wide && y > -4 && y < LIGHTS.tall) { this.inside = true; const g = Math.min(o.left, LIGHTS.rate * dt); o.left -= g; if (this.api.charge(g) && o.left <= 0) say('The lights have gone out'); if ((this.chime -= dt) < 0) { this.chime = .22; sfx.shimmer(); } for (let i = 0; i < 2; i++) this.puffs.add(pos.x + R(-7, 7), pos.y + R(-2, 6), pos.z + R(-7, 7), 0, R(-3, 3), 0, .9, .35, .05, ['#7dffb0', '#b8ffd8', '#a88ad8'][Math.random() * 3 | 0]); } }
  }
  draw(g, X, Y, k) { for (const o of this.all) { if (o.left <= 0) continue; const l = Math.max(7, LIGHTS.half / KM * k); g.save(); g.translate(X(o.x), Y(o.z)); g.rotate(o.a); for (const [c, w] of [['#06090b', 6], ['#4fe08c', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = -6; i <= 6; i++) g.lineTo(i / 6 * l, Math.sin(i * 1.2) * 2.5); g.stroke(); } g.restore(); } }
}
