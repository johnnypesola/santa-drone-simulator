// The shooting range. Clay pigeon rules, except that the elves had no clay and used presents. Ten hits to carry on.
import * as THREE from 'three';
import { box, cyl, R } from './look.js';
import { Stop, X, V, clamp, ball, mesh, beam, arm, hold, lake, lantern, elf, pick, FUR, LOG, DARK } from './stops.js';
export const RANGE = { goal: 10, reload: .75, spread: .085, gravity: 8, up: [11, 13.8], gap: .55, quiet: 30 };
const RED = '#b0211a', WRAPS = [['#c22a24', '#f2d25a'], ['#2f7a4a', '#f0e6d8'], ['#3a62a8', '#f2d25a'], ['#a67c50', '#c22a24'], ['#7a3f88', '#f0e6d8'], ['#d8a428', '#8a1a1a']];
const HIT = ['Socks. Nobody will miss them', 'That was a jigsaw. Now it is a harder one', 'It did say fragile', 'Batteries were included', 'Santa has opened it for you', 'That one rattled', 'A sweater. Good shot', 'It was the thought that counted'], MISS = ['Delivered after all', 'It landed. Somebody will get it', 'The snow caught that one'];
const parcel = ([a, b]) => [[box(1.2, 1, 1.1), a, [0, 0, 0]], [box(1.24, 1.04, .22), b, [0, 0, 0]], [box(.22, 1.04, 1.14), b, [0, 0, 0]], [ball(.2, 5, 4), b, [-.18, .6, 0], [0, 0, .5], [1.4, .8, .6]], [ball(.2, 5, 4), b, [.18, .6, 0], [0, 0, -.5], [1.4, .8, .6]]];
const trap = () => mesh([box(2.2, .9, 1.6), LOG, [0, .45, 0]], [box(.3, 1.5, .3), DARK, [-.8, 1.3, 0]], [cyl(.4, .4, .3, 8), '#8b9496', [0, 1.05, .5], [X, 0, 0]], [box(2.3, .16, 1.7), DARK, [0, .95, 0]]);
function sign() { const g = new THREE.Group(), b = beam('#f4ec4a'), p = mesh(...parcel(WRAPS[0])); p.position.set(1.2, 7.4, 0); p.rotation.set(.4, .5, .4); p.scale.setScalar(1.7); const t = trap(); t.scale.setScalar(1.4); g.add(t, p, mesh([cyl(.2, .2, 6, 5), DARK, [-4.4, 3, 0]], ...[1.9, 1.35, .75, .3].map((r, i) => [cyl(r, r, .2 + i * .06, 12), i % 2 ? '#efe6d8' : '#c8281a', [-4.4, 5.6, .1], [X, 0, 0]])), b); g.scale.setScalar(1.3); g.userData.beam = b; return g; }

export class Shooting extends Stop {
  constructor(scene, world, puffs, head, camera, api) {
    super(scene, world, puffs, api, { legs: [[1, .22], [5, .22]], reach: 30, hint: 'A shooting range. Fly over it to stop', ui: 'ammunta', model: sign }); this.camera = camera;
    const q = k => this.ui.querySelector(k); this.line = q('.line'); this.big = q('.big'); this.cross = q('.cross'); this.shellBox = [...q('.shells').children]; this.build(head.clone(true));
  }
  mark(g, x, y, u, used) { g.fillStyle = '#06090b'; g.beginPath(); g.arc(x, y, 6.4 * u, 0, 7); g.fill(); g.strokeStyle = used ? '#5a583a' : '#f4ec4a'; g.lineWidth = 1.7 * u; g.beginPath(); g.arc(x, y, 3.4 * u, 0, 7); g.moveTo(x - 5.6 * u, y); g.lineTo(x + 5.6 * u, y); g.moveTo(x, y - 5.6 * u); g.lineTo(x, y + 5.6 * u); g.stroke(); }
  build(head) {
    const add = m => this.add(m); lake(add, 0); this.lamp = lantern(add, -6.6, 2.4); this.flash = add(new THREE.PointLight('#ffd070', 0, 40, 1.1));
    this.traps = [-1, 1].map((s, i) => { const g = add(new THREE.Group()), t = trap(), lever = new THREE.Group(), e = elf(i ? '#8a2a22' : '#2c6a44'); lever.add(mesh([box(.24, 2.6, .24), '#8b9496', [0, 1.3, 0]], [box(1.1, .16, 1), DARK, [0, 2.5, 0]])); lever.position.set(0, 1, 0); e.position.set(s * 2.3, 0, .5); e.rotation.y = -s * .5; g.add(t, lever, e); return { g, lever, e, s, kick: 0 }; });
    // presents that were missed end up here
    add(mesh(...Array.from({ length: 9 }, (_, i) => { const [a, b] = WRAPS[i % 6]; return [[box(1.1, .8, 1), a, [R(-13, 13), .1, R(-24, -15)], [R(-.4, .4), R(0, 3), R(-.4, .4)]]]; }).flat(), [box(3.4, .9, 1.3), LOG, [3.6, .45, 3.4]], ...[0, 1, 2, 3].map(i => [box(.7, .5, .5), i % 2 ? '#a8281a' : '#d8a428', [2.5 + i * .72, 1.15, 3.4], [0, i * .3, 0]])));
    this.pool = Array.from({ length: 6 }, (_, i) => { const m = add(mesh(...parcel(WRAPS[i]))); m.visible = false; m.scale.setScalar(1.6); return { m, col: WRAPS[i], v: V(0, 0, 0), spin: V(0, 0, 0), on: false }; });
    // Santa from behind: he turns with the gun
    const s = this.santa = add(new THREE.Group()); s.position.set(-3, 1.75, 4.1); s.rotation.y = Math.PI; s.scale.setScalar(.92);
    s.add(mesh(...[-1, 1].flatMap(k => [[cyl(.46, .42, 1.4, 8), RED, [k * .55, -.75, 0]], [cyl(.46, .46, .2, 8), FUR, [k * .55, -1.4, 0]], [box(.6, .5, 1.05), '#15171a', [k * .57, -1.75, .2]]])));
    const b = this.body = new THREE.Group(); s.add(b); b.add(mesh([ball(1.25, 12, 9), RED, [0, 1.1, 0], [0, 0, 0], [1.05, 1.12, .98]], [ball(.95), RED, [0, 2.05, -.05], [0, 0, 0], [1.2, .72, .85]], [cyl(1.3, 1.24, .28, 12), '#15171a', [0, .72, .02]], [cyl(1.2, 1.36, .32, 12), FUR, [0, .1, 0]])); head.position.set(0, 2.6, .05); head.scale.setScalar(4.3); b.add(this.head = head);
    this.right = arm(mesh, RED, '#15171a'); this.left = arm(mesh, RED, '#15171a'); b.add(...this.right.parts, ...this.left.parts); const u = this.gun = new THREE.Group(); b.add(u); u.position.set(-.62, 2.35, .7);
    u.add(mesh([box(.24, .5, 1.3), '#6a3d1c', [0, -.16, -.35], [.18, 0, 0]], [box(.26, .34, .7), '#7d868a', [0, .02, .45]], [cyl(.1, .1, 2.8, 7), '#2a3033', [-.1, .1, 2], [X, 0, 0]], [cyl(.1, .1, 2.8, 7), '#2a3033', [.1, .1, 2], [X, 0, 0]], [box(.28, .22, 1), '#6a3d1c', [0, -.1, 1.3]], [box(.06, .1, .06), '#d9a236', [0, .24, 3.3]])); this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, .1, 3.5); u.add(this.muzzle);
  }
  enter(spot) { super.enter(spot); Object.assign(this, { got: 0, shots: 0, shells: 2, load: 0, wait: 1.1, cx: 0, cy: .1, kick: 0, wave: 0 }); this.pool.forEach(p => { p.on = p.m.visible = false; }); this.say('Pull! Shoot the presents out of the air'); document.body.classList.add('aiming'); this.show(); }
  leave() { super.leave(); document.body.classList.remove('aiming'); }
  aim(x, y) { this.cx = clamp(x, -.98, .98); this.cy = clamp(y, -.6, .96); }
  steer(x, y, dt) { if (x || y) this.aim(this.cx + x * dt * 1.25 / Math.max(1, this.camera.aspect * .8), this.cy + y * dt * 1.25); }
  throwOne(side) {
    const p = this.pool.find(p => !p.on), t = this.traps[side]; if (!p) return; t.kick = 1; p.on = p.m.visible = true; p.m.position.copy(t.g.position).add(V(0, 3, 0)); const wide = Math.abs(t.g.position.x);
    p.v.set(-t.s * R(.5, .72) * wide, R(...RANGE.up), R(-4, -.5)); p.spin.set(R(-3, 3), R(-3, 3), R(-3, 3)); this.api.sfx.fling();
  }
  press() {
    if (!this.on || this.over || this.load > 0) return; this.shells--; this.shots++; this.kick = 1; this.api.sfx.shot(); if (this.shells <= 0) this.load = RANGE.reload;
    const at = this.room.position, m = this.muzzle.getWorldPosition(V(0, 0, 0)), d = this.ray(); for (let i = 0; i < 12; i++) this.puffs.add(m.x, m.y, m.z, d.x * R(2, 9) + R(-1, 1), d.y * R(2, 9) + R(-1, 1), d.z * R(2, 9), R(.3, 1), .25, .8, pick(['#ffd070', '#c9c2b4', '#8d8680'])); for (let i = 0; i < 14; i++) this.puffs.add(m.x, m.y, m.z, d.x * 60 + R(-3, 3), d.y * 60 + R(-3, 3), d.z * 60 + R(-3, 3), .4, .09, .09, '#f4e8b0');
    // a shotgun is forgiving: everything within the ring is hit
    let hits = 0; const q = V(0, 0, 0), asp = this.camera.aspect; for (const p of this.pool) { if (!p.on) continue; p.m.getWorldPosition(q); const far = q.distanceTo(this.camera.position); q.project(this.camera); const size = .95 * p.m.scale.x * .62 / (far * Math.tan(this.camera.fov * Math.PI / 360)); if (Math.hypot((q.x - this.cx) * asp, q.y - this.cy) > size + RANGE.spread) continue; hits++; this.open(p, at); }
    if (hits) { this.got = Math.min(RANGE.goal, this.got + hits); this.say(hits > 1 ? 'Two with one shot' : pick(HIT)); this.api.sfx.rip(); if (this.got >= RANGE.goal) { this.over = .001; this.say('Ten out of ten. The elves are out of presents'); this.api.sfx.cheer(); } }
  }
  open(p, at) { const o = p.m.position, x = at.x + o.x, y = at.y + o.y, z = at.z + o.z; p.on = p.m.visible = false; for (let i = 0; i < 46; i++) { const a = R(0, 6.28), e = R(-1, 1), k = R(3, 13); this.puffs.add(x, y, z, Math.cos(a) * k, e * k + 3, Math.sin(a) * k, R(.7, 1.7), R(.2, .5), .12, i % 4 ? p.col[i % 2] : pick(['#ffd84a', '#efe6d8', '#ff8a2a']), 9); } }
  ray() { return V(this.cx, this.cy, .5).unproject(this.camera).sub(this.camera.position).normalize(); }
  show() { this.big.textContent = this.got + '/' + RANGE.goal; this.cross.style.left = (this.cx + 1) * 50 + '%'; this.cross.style.top = (1 - this.cy) * 50 + '%'; this.cross.classList.toggle('wait', this.load > 0); this.shellBox.forEach((e, i) => e.classList.toggle('off', i >= this.shells)); }
  tick(dt) {
    const t = this.t += dt, narrow = this.camera.aspect < 1, at = this.room.position; if (this.over) this.over += dt;
    if (this.load > 0 && (this.load -= dt) <= 0) { this.shells = 2; this.api.sfx.reload(); } this.kick = Math.max(0, this.kick - dt * 4.5);
    for (const q of this.traps) { q.g.position.set(q.s * (narrow ? 5.2 : 11), 0, -9); q.kick = Math.max(0, q.kick - dt * 1.7); q.lever.rotation.z = q.s * (.85 - 1.5 * Math.max(0, q.kick * 1.6 - .6)); q.e.rotation.z = q.kick * Math.sin(t * 22) * .08; q.e.position.y = q.kick * .25; }
    let flying = 0; for (const p of this.pool) { if (!p.on) continue; flying++; p.v.y -= RANGE.gravity * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; p.m.rotation.z += p.spin.z * dt; if (p.m.position.y < .4) { p.on = p.m.visible = false; if (!this.over) this.say(pick(MISS)); this.api.sfx.plop(); for (let i = 0; i < 16; i++) this.puffs.add(at.x + p.m.position.x, at.y + .3, at.z + p.m.position.z, R(-3, 3), R(1, 5), R(-3, 3), .8, .3, .1, '#dfeaf0', 9); } }
    // singles first, then pairs, one from each side
    if (!this.over && !flying && (this.wait -= dt) <= 0) { this.wave++; this.wait = RANGE.gap; const s = Math.random() * 2 | 0; this.throwOne(s); if (this.got >= 3) this.second = .35, this.side = 1 - s; }
    if (this.second > 0 && (this.second -= dt) <= 0 && !this.over) this.throwOne(this.side);
    // the gun follows the crosshair
    this.santa.updateMatrixWorld(true); const d = this.ray(), yaw = Math.atan2(-d.x, -d.z), pit = Math.asin(d.y); this.body.rotation.y += (yaw * .95 - this.body.rotation.y) * Math.min(1, dt * 14); const low = this.over > .6 ? .9 : 0; this.pit = (this.pit || 0) + (pit - low - (this.pit || 0)) * Math.min(1, dt * 14); this.gun.rotation.x = -this.pit - this.kick * .22; this.gun.position.set(-.62, 2.35 - low * .5, .7 - this.kick * .28); this.head.rotation.set(0, -X, this.pit * .6);
    const e = this.gun.rotation.x, P = (z, y) => V(this.gun.position.x, this.gun.position.y - Math.sin(e) * z + y, this.gun.position.z + Math.cos(e) * z); hold(this.right, V(-1.1, 2.15, -.05), V(-1.5, 1.6, .3), P(.15, -.25)); hold(this.left, V(1.05, 2.1, .05), V(.85, 1.55, 1), P(1.35, -.25)); this.muzzle.getWorldPosition(this.flash.position).sub(this.room.position); this.flash.intensity = this.kick > .7 ? 260 : 0;
    if (Math.random() < dt * 12) this.puffs.add(at.x + R(-14, 14), at.y + 13, at.z + R(-16, 3), R(-1, 0), -2.4, 0, 5, .08, .08, '#c8d6dc'); this.lamp.intensity = 38 + Math.random() * 6; this.show(); return this.over > 2.6 ? 'done' : '';
  }
  view(portrait) { const at = this.room.position, r = this.kick * .06; return [at.x + .5 + R(-r, r), at.y + 4.6 + R(-r, r), at.z + (portrait ? 13.5 : 11), at.x + this.cx * 1.2, at.y + 6.3 + this.cy * .6, at.z - 9]; }
}
