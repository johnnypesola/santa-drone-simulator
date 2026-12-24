// Brianair: jumbo jets that fly where they like. They never turn, and they leave a wake.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, lit, px, R } from './look.js';
import { ground, KM, skyline } from './world.js';
const X = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const AIR = { first: 22, every: [[34, 55], [20, 32]], speed: 50, half: 34, span: 32, dmg: .38 };
// The logo: a man called Brian, drawn by someone who was in a hurry.
function brian(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); const o = (c, a, b, w, h) => { g.fillStyle = c; g.beginPath(); g.ellipse(a, b, w, h, 0, 0, 7); g.fill(); };
  o('#ff4fa0', 0, 0, 15, 15); o('#7a4a1c', 0, -5, 11, 9); o('#f2b48c', 0, 1, 9.5, 10.5); o('#f2b48c', -10, 1, 2.6, 3.4); o('#f2b48c', 10, 1, 2.6, 3.4); o('#fff', -4, -2, 3.6, 3); o('#fff', 4.5, -3, 2.6, 3.8); o('#111', -3, -1.4, 1.3, 1.3); o('#111', 3.8, -4, 1.3, 1.3); o('#e0785a', .5, 2, 2, 3); g.fillStyle = '#5a3210'; g.fillRect(-7, 4.6, 14, 2.6); g.fillRect(-8, 6, 3, 3); g.fillRect(6, 5.4, 3, 3); g.fillStyle = '#fff'; g.fillRect(-4.6, 7.4, 9.6, 2.6); g.fillStyle = '#111'; g.fillRect(-1.6, 7.4, 1, 2.6); g.fillRect(2, 7.4, 1.8, 2.6); g.fillStyle = '#7a4a1c'; for (let i = 0; i < 4; i++) g.fillRect(-6 + i * 3.4, -15 + (i % 2) * 2, 1.4, 6); g.restore();
}
const sideTex = px(256, g => { g.fillStyle = '#e4e2cf'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#7bbf1f'; g.fillRect(0, 25, 256, 7); g.fillStyle = '#7a3fa0'; g.fillRect(0, 23, 256, 2);
  g.textBaseline = 'middle'; [...'BRIANAIR'].forEach((c, i) => { g.save(); g.translate(98 + i * 17, 11 + [0, 2, -1, 2, 0, 3, -2, 1][i]); g.rotate([-.12, .1, 0, -.16, .12, 0, .2, -.1][i]); g.font = `bold ${[22, 18, 20, 23, 17, 21, 19, 24][i]}px "Comic Sans MS","Comic Neue",cursive,sans-serif`; g.lineWidth = 4; g.strokeStyle = '#7a3fa0'; g.strokeText(c, -7, 0); g.fillStyle = '#ff7a00'; g.fillText(c, -7, 0); g.restore(); }); brian(g, 74, 13, .82);
  for (let x = 6; x < 250; x += 5) { g.fillStyle = Math.random() < .7 ? '#ffd98a' : '#3a3a36'; if (x < 56 || x > 236) g.fillRect(x, 14, 2, 3); } }, 32);
const tailTex = px(64, g => { g.fillStyle = '#7bbf1f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#7a3fa0'; for (let i = -2; i < 6; i++) g.fillRect(i * 14, 54, 7, 10); brian(g, 32, 28, 1.7); });
const skin = (map, glow) => new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow, side: THREE.DoubleSide });
const M1 = skin(sideTex, .42), M2 = skin(tailTex, .5), light = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
const fin = pts => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + 13) / 13, p.getY(i) / 13); return g; };
function jumbo() {
  const g = new THREE.Group(), w = '#c9c8b8', d = '#8c8e86', P = [[cyl(4.4, 4.4, 52, 12), w, [0, 0, 0], [0, 0, X]], [new THREE.SphereGeometry(4.4, 12, 8), w, [26, 0, 0], [0, 0, 0], [1.9, 1, 1]], [cone(4.4, 14, 12), w, [-33, .6, 0], [0, 0, X]], [new THREE.SphereGeometry(3.4, 10, 7), w, [15, 2.9, 0], [0, 0, 0], [3.6, 1, 1]], [box(1.6, 1.1, 5), '#1a2228', [30.6, 1.6, 0], [0, 0, -.5]]];
  const plate = (pts, y) => { const s = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: .9, bevelEnabled: false }); s.rotateX(X); return [s, d, [0, y, 0]]; };
  for (const s of [-1, 1]) { P.push(plate([[11, s * 3], [-9, s * 32], [-14, s * 32], [-7, s * 3]], -1.4), plate([[-29, s * 2], [-37, s * 12], [-40, s * 12], [-37, s * 2]], 2)); for (const [a, b] of [[4, 12], [-3, 21]]) P.push([cyl(1.7, 1.4, 6, 9), '#7bbf1f', [a, -4, s * b], [0, 0, -X]], [cyl(1.3, 1.3, .2, 9), '#15191a', [a + 3.05, -4, s * b], [0, 0, X]]); }
  g.add(new THREE.Mesh(merge(P), matte)); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(50, 6.4), M1); m.position.set(0, .2, s * 4.5); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
  for (const s of [-1, 1]) { const t = new THREE.Mesh(fin([[-1, 0], [-8, 13], [-13, 13], [-12, 0]]), M2); t.position.set(-26, 3, s * .3); g.add(t); }
  const nav = []; for (const [c, a, b, e] of [['#ff2a18', -11, -1.5, -32.5], ['#35e06a', -11, -1.5, 32.5], ['#ffffff', -40, 2, 0], ['#ff2a18', 0, 5.2, 0]]) { const l = new THREE.Mesh(box(1.5, 1.5, 1.5), light(c)); l.position.set(a, b, e); g.add(l); nav.push(l); } for (const s of [-1, 1]) { const l = new THREE.Mesh(box(.6, 1.5, 1.5), light('#fff4d0')); l.position.set(10, -2, s * 5); g.add(l); } g.userData.nav = nav; g.rotation.order = 'YZX'; g.visible = false; return g;
}
const SAY = ['Flight 404 here. There is a sleigh in front of us. It has not paid for a seat.', 'Passengers on the left can see Santa. Photos are four euros.', 'We are landing near Helsinki. It says Helsinki on the ticket. It is Tampere.', 'We do not carry reindeer. Not as hand luggage.', 'We are on time. That is an error, please ignore it.'];

export class Traffic {
  constructor(scene, puffs, course, api) { Object.assign(this, { puffs, course, api, line: 0, planes: [0, 1, 2].map(() => { const m = jumbo(); scene.add(m); return { m, p: m.position, v: new THREE.Vector3(), on: false }; }) }); this.reset(); }
  reset() { this.home = 0; this.next = AIR.first; this.wake = 0; this.still(); }
  still() { this.wake = 0; for (const s of this.planes) s.on = s.m.visible = false; }
  goHome() { this.home = 1; this.next = Math.min(this.next, 12); }
  send() {
    const s = this.planes.find(q => !q.on), { pos, dir, speed } = this.api; if (!s) return; const yaw = Math.atan2(dir.z, dir.x), T = 9, side = Math.random() < .5 ? 1 : -1, h = yaw + side * (Math.random() < .4 ? R(2.75, 3.05) : R(1.2, 2.3)), d = speed() * T;
    s.on = s.m.visible = true; s.near = 0; s.t = 0; s.v.set(Math.cos(h), 0, Math.sin(h)).multiplyScalar(AIR.speed); s.p.set(pos.x + Math.cos(yaw) * d - s.v.x * T, 0, pos.z + Math.sin(yaw) * d - s.v.z * T); s.alt = Math.max(32, pos.y - ground(pos.x, pos.z) + R(-6, 12)); s.p.y = this.floor(s) + s.alt; s.m.rotation.set(0, Math.atan2(-s.v.z, s.v.x), 0);
  }
  floor(s) { let h = 0; for (let i = -1; i < 15; i++) { const x = s.p.x + s.v.x * i * .5, z = s.p.z + s.v.z * i * .5; h = Math.max(h, (i < 7 ? ground(x, z) : 0) + skyline(x, z)); }; return h; }
  tick(dt, calm) {
    const { pos, dir, hurt, knock, sfx, say, radio, clock } = this.api; this.wake = 0; if (!calm && (this.next -= dt) < 0) { this.next = R(...AIR.every[this.home]); this.send(); }
    for (const s of this.planes) { if (!s.on) continue; s.t += dt; s.p.addScaledVector(s.v, dt); const want = this.floor(s) + s.alt, climb = clamp((want - s.p.y) * .6, -5, 17); s.p.y += climb * dt; s.m.rotation.z = climb / AIR.speed; s.m.rotation.x = Math.sin(s.t * .7) * .03; s.m.userData.nav.forEach((l, i) => { l.visible = i < 3 || clock() % 1.1 < .2; });
      const ux = s.v.x / AIR.speed, uz = s.v.z / AIR.speed, d = s.p.distanceTo(pos), away = (pos.x - s.p.x) * ux + (pos.z - s.p.z) * uz < -60; if ((away && d > 420) || d > 900) { s.on = s.m.visible = false; continue; }
      if (d < 330 && !s.near) { s.near = 1; say('Brianair. It will not turn for you'); if (Math.random() < .75) radio(SAY[this.line++ % SAY.length], 'Brianair'); sfx.jumbo(.7); } if (d < 90 && s.near === 1) { s.near = 2; sfx.jumbo(1.2); }
      if (Math.random() < dt * 30) for (const e of [-1, 1]) this.puffs.add(s.p.x - ux * 12 - uz * e * 21, s.p.y - 4, s.p.z - uz * 12 + ux * e * 21, 0, 0, 0, 2.6, .9, 2, '#59646a');
      for (const [f, up] of [[4.4, 1.2], [.6, 1.2], [-4, 1]]) { const x = pos.x + dir.x * f - s.p.x, z = pos.z + dir.z * f - s.p.z, y = pos.y + dir.y * f + up - s.p.y, a = x * ux + z * uz, b = -x * uz + z * ux, k = Math.abs(b), wing = 11 - (k - 3) * .72;
        const body = Math.abs(a) < AIR.half && Math.hypot(b, y) < 5.4, fly = k < AIR.span && a < wing + 1 && a > wing - 14 && Math.abs(y + 1.8) < 1.7, eng = Math.min(Math.hypot(k - 12, y + 4), Math.hypot(k - 21, y + 4)) < 2.6 && a < 8 && a > -7, tail = a < -26 && a > -40 && k < 1.6 && y > 0 && y < 16;
        if (body || fly || eng || tail) { hurt(f > 0 ? 'reindeer' : 'cabin', AIR.dmg, 'Hit a Brianair jumbo jet', 'blast'); knock(b > 0 ? 1 : -1); pos.y += y < -1 ? -5 : 5; break; }
        if (a < -30 && a > -190 && k < 24 && Math.abs(y) < 15) this.wake = Math.max(this.wake, 1 - (-a - 30) / 170); }
    }
  }
  threats() { return this.planes.filter(s => s.on && s.p.distanceTo(this.api.pos) < 330 && s.p.distanceTo(this.api.pos) > 130 && (this.api.pos.x - s.p.x) * s.v.x + (this.api.pos.z - s.p.z) * s.v.z > -900).map(s => ({ p: s.p, state: 'aim' })); }
  draw(g, X, Y, k) { for (const s of this.planes) if (s.on) { g.save(); g.translate(X(s.p.x), Y(s.p.z)); g.rotate(Math.atan2(s.v.z, s.v.x)); for (const [c, e] of [['#06090b', 1.4], ['#a6e04a', 0]]) { g.fillStyle = c; g.fillRect(-7 - e, -1.5 - e, 14 + e * 2, 3 + e * 2); g.fillRect(-2 - e, -6 - e, 4 + e * 2, 12 + e * 2); } g.restore(); } }
}
