// Things in the sky that nobody ordered: hot air balloons, silent and dark until the burner fires, and a UFO.
import * as THREE from 'three';
import { merge, box, cyl, matte, ps1, R } from './look.js';
import { ground, cityAt, KM } from './world.js';
const X = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ODD = {                                     // pairs are [way out, trip home]
  balloonGap: [[620, 900], [430, 650]], bunch: [[1, 3], [2, 4]], height: [30, 58], burnEvery: [3, 6.5], burn: 1.1, dmgBalloon: .18,
  ufos: [1, 2], ufoFirst: [110, 190], ufoHome: [35, 70], ufoTime: 20, ufoSpeed: 47, ufoPull: 1.1, beam: 13, lift: 13, drain: 4, recharge: 3.5, alert: .07,   // ufos: how many may have come in the whole game by the end of each part
};
const PAINT = [['#a8322a', '#d8cfb4'], ['#2f4f86', '#d0a03c'], ['#5a7a34', '#d8cfb4'], ['#7a3f78', '#d98a3a'], ['#c0662a', '#33525c']];
const envelope = PAINT.map(([a, b]) => { const P = [[0, -15], [2.2, -14], [6, -9], [9.6, -3], [11, 3], [9.8, 8], [6.4, 11.6], [0, 13]].map(p => new THREE.Vector2(...p)); return merge(Array.from({ length: 12 }, (_, i) => [new THREE.LatheGeometry(P, 1, i * Math.PI / 6, Math.PI / 6), i % 2 ? a : b])); });
const basket = merge([[box(3, 2.2, 3), '#6d4a28', [0, -21, 0]], [box(3.3, .4, 3.3), '#3c2816', [0, -19.8, 0]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [cyl(.08, .08, 5.6, 4), '#2c2a26', [a * 1.5, -17.2, b * 1.5], [b * -.06, 0, a * .06]]), [box(.6, 1.1, .6), '#24344a', [-.6, -19.3, .4]], [box(.45, .45, .45), '#e0a07a', [-.6, -18.5, .4]], [box(.6, 1.1, .6), '#8f2a1e', [.7, -19.3, -.3]], [box(.45, .45, .45), '#e0a07a', [.7, -18.5, -.3]], [box(.8, .5, .8), '#7c8486', [0, -16.6, 0]]]);
const flameMat = new THREE.MeshBasicMaterial({ color: '#ffc45a', fog: false }), flameGeo = new THREE.ConeGeometry(.9, 4.6, 6).translate(0, -13.8, 0);
function saucer() {
  const g = new THREE.Group(), body = new THREE.Mesh(merge([[new THREE.SphereGeometry(10, 16, 6), '#7d8a8c', [0, 0, 0], [0, 0, 0], [1, .2, 1]], [cyl(5.6, 8.4, 1.6, 16), '#566264', [0, 1.8, 0]], [cyl(4.6, 3.2, 1.4, 12), '#39464a', [0, -2.2, 0]]]), matte), dome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 6, 0, 6.29, 0, X).translate(0, 2.4, 0), new THREE.MeshBasicMaterial({ color: '#8fe8b0', transparent: true, opacity: .55, fog: false }));
  const pilot = new THREE.Mesh(merge([[new THREE.SphereGeometry(1.1, 7, 5), '#6f8f62', [0, 4.4, 0], [0, 0, 0], [1, 1.25, 1]], [box(.8, 1.4, .9), '#5a7650', [0, 2.8, 0]], [box(.2, .55, .5), '#0a0c0a', [1, 4.5, .45], [.4, 0, 0]], [box(.2, .55, .5), '#0a0c0a', [1, 4.5, -.45], [-.4, 0, 0]]]), matte); g.add(body, dome, pilot);
  const lamps = Array.from({ length: 10 }, (_, i) => { const l = new THREE.Mesh(box(1, .8, 1), new THREE.MeshBasicMaterial({ fog: false })); l.position.set(Math.cos(i * .628) * 9.4, 0, Math.sin(i * .628) * 9.4); g.add(l); return l; });
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(3, ODD.beam, 1, 16, 1, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); ray.position.y = -2.5; g.add(ray); g.userData = { lamps, ray }; g.visible = false; return g;
}

export class Oddities {
  constructor(scene, puffs, course, api) {
    Object.assign(this, { puffs, course, api, v: new THREE.Vector3() });
    this.balloons = Array.from({ length: 9 }, (_, i) => { const mat = ps1(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#ff8a30', emissiveIntensity: 0 })), m = new THREE.Group(), bag = new THREE.Mesh(envelope[i % 5], mat), fire = new THREE.Mesh(flameGeo, flameMat); m.add(bag, new THREE.Mesh(basket, matte), fire); m.visible = false; scene.add(m); return { m, bag, fire, mat, p: m.position, site: null }; });
    const m = saucer(); scene.add(m); this.ufo = { m, p: m.position, v: new THREE.Vector3(), on: false }; this.reset();
  }
  reset() { this.home = 0; this.sites = []; this.seen = 0; this.nextUfo = R(...ODD.ufoFirst); this.told = {}; this.hum = 0; this.still(); }
  still() { this.held = 0; this.ufo.on = this.ufo.m.visible = false; for (const b of this.balloons) { b.site = null; b.m.visible = false; } }
  goHome() { this.home = 1; this.nextUfo = R(...ODD.ufoHome); }

  // Balloons hang about along each leg, never at either end and never where another obstacle already asks for a manoeuvre.
  leg(from, to, home) {
    this.sites = this.sites.filter(s => Math.hypot(s.x - this.api.pos.x, s.z - this.api.pos.z) < 330); const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1;
    for (let s = R(330, 560); s < L - 340; s += R(...ODD.balloonGap[home])) { const n = Math.round(R(...ODD.bunch[home])), o = R(-50, 50); for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
      const a = s + R(-70, 70) + k * 25, b = o + (i - (n - 1) / 2) * 62 + R(-14, 14), x = from.x + dx / L * a - dz / L * b, z = from.z + dz / L * a + dx / L * b; if (cityAt(x, z) || this.course.plan.some(q => Math.abs(this.course.local(q, x, z)[1]) < 170) || this.sites.some(q => Math.hypot(q.x - x, q.z - z) < 42)) continue; this.sites.push({ x, z, alt: R(...ODD.height), burn: R(0, 5) }); break; } }
  }
  tickBalloons(dt) {
    const { pos, dir, gale, sfx, say, hurt, knock } = this.api;
    for (const o of this.sites) { o.x += gale.x * .35 * dt; o.z += gale.z * .35 * dt; const d = Math.hypot(o.x - pos.x, o.z - pos.z); let s = this.balloons.find(b => b.site === o); if (d > 520) { if (s) { s.site = null; s.m.visible = false; } continue; }
      if (!s) { s = this.balloons.find(b => !b.site); if (!s) continue; s.site = o; s.m.visible = true; s.m.rotation.y = R(0, 6); s.p.set(o.x, ground(o.x, o.z) + o.alt, o.z); o.k = R(0, 6); }
      if ((o.burn -= dt) < -ODD.burn) o.burn = R(...ODD.burnEvery); const lit = o.burn < 0 && !o.hit; if (lit && !o.was && d < 300) sfx.burner(clamp(1 - d / 310, .08, 1)); o.was = lit; s.fire.visible = lit && Math.random() < .85; s.mat.emissiveIntensity += ((lit ? .62 : 0) - s.mat.emissiveIntensity) * Math.min(1, dt * 7);
      if (o.hit) o.alt = Math.max(24, o.alt - dt * 5); s.bag.scale.x = s.bag.scale.z = o.hit ? Math.max(.72, s.bag.scale.x - dt * .04) : 1; const top = Math.max(ground(o.x, o.z), ground(o.x + gale.x * 3, o.z + gale.z * 3)); s.p.x = o.x; s.p.z = o.z; s.p.y += (top + o.alt - s.p.y) * Math.min(1, dt * .8); s.m.rotation.z = Math.sin(o.k += dt * .7) * .04;
      if (d < 300 && !this.told.balloon && dir.x * (o.x - pos.x) + dir.z * (o.z - pos.z) > 0) { this.told.balloon = 1; say('Hot air balloons. They only show when they burn'); }
      if (o.hit || d > 20) continue; for (const f of [4.4, .5, -4]) { const x = pos.x + dir.x * f - s.p.x, y = pos.y + dir.y * f + 1 - s.p.y, z = pos.z + dir.z * f - s.p.z, r = Math.hypot(x, z), bag = Math.hypot(r, (y - 1) * .86) < 11.4, low = y < -13 && y > -22.6 && r < 3.6; if (!bag && !low) continue; o.hit = 1; hurt(f > 0 ? 'reindeer' : 'cabin', ODD.dmgBalloon, low ? 'Hit a balloon basket' : 'Hit a hot air balloon', 'balloon'); knock(x * dir.z - z * dir.x > 0 ? -1 : 1); if (!this.told.sorry) { this.told.sorry = 1; this.api.radio('This is a balloon. We have been hit by reindeer. We are fine, and we are furious.', 'Balloon'); } break; } }
  }

  // It finds you, parks above you and lifts you up to where the radar is. It is slow to turn: that is the way out.
  arrive() { const u = this.ufo, { pos, dir, say, sfx, radio } = this.api, a = Math.atan2(dir.z, dir.x) + R(-.5, .5); this.seen++; u.on = u.m.visible = true; u.t = u.rest = 0; u.state = 'hunt'; u.p.set(pos.x + Math.cos(a) * 330, pos.y + 150, pos.z + Math.sin(a) * 330); u.v.set(0, 0, 0); this.held = 0; say('That is not a drone either'); radio(['There is nothing there. Repeat, there is nothing there. Look away.', 'We have a round one. Do not write that down.'][this.seen % 2], 'Radar'); sfx.ufo(1); }
  tickUfo(dt, calm) {
    const u = this.ufo, { pos, dir, speed, sfx, say } = this.api, was = this.held; this.near = 0;
    if (!u.on) { this.held = 0; if (!calm && (this.nextUfo -= dt) < 0 && this.seen < ODD.ufos[this.home]) { this.nextUfo = 999; this.arrive(); } return; }
    u.t += dt; if (u.state === 'hunt' && (calm || u.t > ODD.ufoTime)) { u.state = 'leave'; u.t = 0; if (!calm) say('It has seen enough'); }
    const t = this.v, flat = Math.hypot(u.p.x - pos.x, u.p.z - pos.z); if (u.state === 'leave') t.set(u.v.x * 1.02, 30 + u.t * 70, u.v.z * 1.02); else { t.set(pos.x + dir.x * speed() * .8 - u.p.x, 0, pos.z + dir.z * speed() * .8 - u.p.z); const l = Math.min((flat > 120 ? ODD.ufoSpeed * 1.5 : ODD.ufoSpeed) * this.api.pace(), t.length() * 1.5); t.setLength(l); t.y = clamp((Math.max(pos.y, ground(pos.x, pos.z) + 14) + 27 - u.p.y) * 1.2, -34, 30); }
    u.v.lerp(t, Math.min(1, dt * ODD.ufoPull)); u.p.addScaledVector(u.v, dt); u.p.y = Math.max(u.p.y, ground(u.p.x, u.p.z) + 26); u.m.rotation.set(clamp(u.v.z * .005, -.25, .25), u.t * .5, clamp(-u.v.x * .005, -.25, .25));
    const { lamps, ray } = u.m.userData, h = u.p.y - ground(u.p.x, u.p.z); lamps.forEach((l, i) => l.material.color.set((u.t * 9 + i | 0) % 5 < 2 ? '#c8ffd8' : i % 2 ? '#2c6a48' : '#6a2c5c')); u.rest = Math.max(0, u.rest - dt); ray.visible = u.state === 'hunt' && flat < 90 && !u.rest; ray.scale.set(1, Math.max(1, h - 2), 1); ray.material.opacity = .16 + Math.sin(u.t * 22) * .05;
    this.near = clamp(1 - flat / 240, 0, 1) * (u.state === 'hunt' ? 1 : .3); const depth = u.p.y - pos.y, wide = 3 + (ODD.beam - 3) * clamp(depth / h, 0, 1), inside = ray.visible && depth > 0 && flat < wide + (was ? 5 : 0);
    if (inside) { this.held += dt; if (depth > 9) pos.y += ODD.lift * dt; this.api.drain(ODD.drain * dt, ODD.alert * dt); if (!was) { say('A beam has hold of you. Turn hard to slip out'); sfx.beam(); } for (let i = 0; i < 2; i++) this.puffs.add(pos.x + R(-6, 6), pos.y + R(-8, 2), pos.z + R(-6, 6), 0, 16, 0, .8, .3, .1, '#a8ffc8'); }
    else { if (was) { u.rest = ODD.recharge; if (u.state === 'hunt') say('You slipped out of the beam'); } this.held = 0; }
    if ((this.hum -= dt) < 0 && this.near > .1) { this.hum = .55; sfx.ufo(this.near * .7); } if (u.state === 'leave' && (u.t > 5 || flat > 700)) u.on = u.m.visible = false;
  }
  tick(dt, calm) { this.tickBalloons(dt); this.tickUfo(dt, calm); }
  threats() { const u = this.ufo; return u.on && u.state === 'hunt' && !this.held ? [{ p: u.p, state: 'aim' }] : []; }
  draw(g, X, Y, k) { const u = this.ufo; if (!u.on) return; g.fillStyle = '#06090b'; g.beginPath(); g.arc(X(u.p.x), Y(u.p.z), 6, 0, 7); g.fill(); g.fillStyle = '#7dffb0'; g.beginPath(); g.ellipse(X(u.p.x), Y(u.p.z), 5, 3, 0, 0, 7); g.fill(); }
}
