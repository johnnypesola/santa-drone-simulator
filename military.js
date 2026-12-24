// Everyone who thinks Santa is a drone, and the real drones he is mistaken for.
// Being seen fills `alert`. When it is full, fighter jets come. Flying low, hills and storm fronts hide you.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, lit, hornet, missile, R } from './look.js';
import { ground, isSea, isLake, cityAt, KM } from './world.js';
const X = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MIL = {                                     // pairs are [way out, trip home]
  high: 48, low: 22,                                     // above `high` radar sees you, below `low` you are hidden
  climbRate: [.05, .075], beamRate: [.22, .3], calmDown: .03, gift: .3, homeStart: .9,
  jets: [1, 2], passes: [2, 2], jetRest: [45, 26], jetSpeed: 105, jetLock: 2.3,
  samReach: 320, samLock: [2.8, 2.1], samReload: [8, 5.5], samGap: [900, 620],
  drones: [2, 3], droneFirst: 48, droneEvery: [[55, 85], [24, 36]], droneSpeed: 46, droneTurn: [.06, .22],
  subs: [1, 2], subReach: 250, sats: [1, 2], satReach: 95,
  missile: { speed: 86, turn: .95, life: 7, blind: 1 }, dmgMissile: .32, dmgDrone: .34,
};
const glowRed = new THREE.MeshBasicMaterial({ color: '#ff2a18', fog: false }), glowWhite = new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false }), beam = new THREE.MeshBasicMaterial({ color: '#7fe0b0', transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
const part = (...p) => new THREE.Mesh(merge(p), matte);
function bunkerModel() {
  const g = new THREE.Group(), c = '#6d7270', d = '#4e5452';
  g.add(part([cyl(9, 12, 4, 8), c, [0, 1.6, 0]], [cyl(6, 9, 2, 8), '#c9d8df', [0, 4.4, 0]], [box(5, 3.4, 4), d, [10.5, 1.4, 0]], [box(.3, 2.4, 2), '#15191a', [13.05, 1.2, 0]], [box(2.6, .5, .5), '#0c0f10', [-8.8, 2.6, 0]], [cyl(.3, .4, 7, 5), d, [0, 8, 4]]));
  const dish = new THREE.Group(); dish.position.set(0, 12, 4); dish.add(part([box(.5, 2.6, 6), '#7d8684', [0, 0, 0], [0, 0, .25]], [box(1.4, .4, .4), d, [.8, 0, 0]])); g.add(dish);
  const gun = new THREE.Group(); gun.position.set(0, 6, -2); gun.add(part([box(1.6, 1.4, 4), '#3f4a40', [0, 0, 0]], ...[-1.4, 0, 1.4].map(z => [cyl(.42, .42, 5, 6), '#d7dcd6', [1, 1.1, z], [0, 0, -X * .55]]))); g.add(gun);
  const lamp = new THREE.Mesh(box(1, 1, 1), glowRed); lamp.position.set(0, 14.5, 4); g.add(lamp); g.userData = { dish, gun, lamp }; return g;
}
function droneModel() {                                  // a plain grey delta wing with a lawnmower engine
  const g = new THREE.Group(), wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([3.4, 0, 0, -2.4, .25, 3.6, -2.4, .25, -3.6, 3.4, 0, 0, -2.4, -.25, -3.6, -2.4, -.25, 3.6, -2.4, .25, 3.6, -2.4, -.25, 3.6, -2.4, -.25, -3.6, -2.4, .25, 3.6, -2.4, -.25, -3.6, -2.4, .25, -3.6], 3));
  g.add(part([wing, '#8b9190'], [cyl(.55, .55, 5.6, 7), '#737a7a', [.2, .1, 0], [0, 0, X]], [cone(.55, 1.3, 7), '#5b6262', [3.6, .1, 0], [0, 0, -X]], [box(1.4, 1.5, .15), '#737a7a', [-2, .4, 3.5]], [box(1.4, 1.5, .15), '#737a7a', [-2, .4, -3.5]], [box(.7, .7, 1), '#22282a', [-2.7, .2, 0]]));
  const prop = part([box(.1, 2.6, .22), '#1b2021']); prop.position.set(-3.2, .1, 0); const eye = new THREE.Mesh(box(.4, .4, .4), glowRed); eye.position.set(3, .55, 0); g.add(prop, eye); g.userData.prop = prop; g.scale.setScalar(1.25); g.rotation.order = 'YZX'; return g;
}
function subModel() {
  const k = '#22292c', g = new THREE.Group(); g.add(part([cyl(4, 4, 44, 9), k, [0, 0, 0], [0, 0, X]], [new THREE.SphereGeometry(4, 9, 6), k, [22, 0, 0], [0, 0, 0], [1.6, 1, 1]], [cone(4, 12, 9), k, [-28, 0, 0], [0, 0, X]], [box(9, 8, 3), '#2b3337', [4, 7, 0]], [box(3.4, .4, 8), k, [5, 8.4, 0]], [cyl(.2, .2, 6, 5), '#4c565a', [5, 13.5, .5]], [cyl(.15, .15, 4.6, 5), '#4c565a', [3, 13, -.6]], [box(.9, .5, .5), '#4c565a', [5.3, 16.5, .5]], [box(.2, 1.2, 1.2), '#8f1d16', [7.2, 8, 1.5]], ...[-6, -10, -14].map(x => [cyl(1.3, 1.3, .5, 8), '#12171a', [x, 4, 0]])));
  const lamp = new THREE.Mesh(box(.7, .7, .7), glowWhite); lamp.position.set(5, 11.6, 0); g.add(lamp); return g;
}
function satModel() {
  const g = new THREE.Group(), s = new THREE.Group(); s.add(part([box(5, 6, 5), '#b79a4a'], [box(15, .3, 5), '#27406e', [-11, 0, 0]], [box(15, .3, 5), '#27406e', [11, 0, 0]], [cyl(2.4, .5, 2, 8), '#aab2b4', [0, -4, 0]])); const l = new THREE.Mesh(box(1.6, 1.6, 1.6), glowRed); l.position.y = 4; s.add(l); s.position.y = 215; s.rotation.z = .3;
  const cone2 = new THREE.Mesh(new THREE.CylinderGeometry(3, MIL.satReach, 215, 18, 1, true).translate(0, 107, 0), beam); g.add(s, cone2); g.userData = { s, cone: cone2 }; return g;
}

export class Military {
  constructor(scene, world, puffs, danger, course, api) {
    Object.assign(this, { scene, world, puffs, danger, course, api, v: new THREE.Vector3(), a: new THREE.Vector3() });
    const pool = (n, make) => Array.from({ length: n }, () => { const m = make(); m.visible = false; scene.add(m); return { m, on: false, p: m.position, v: new THREE.Vector3() }; });
    this.bunkers = pool(4, bunkerModel); this.subs = pool(2, subModel); this.drones = pool(6, droneModel); this.sats = pool(2, satModel);
    this.jets = pool(2, () => { const j = hornet(), l = new THREE.Mesh(box(.7, .7, .7), glowWhite); l.position.set(6.5, -.6, 0); j.add(l); for (const s of [-1, 1]) { const w = new THREE.Mesh(box(.5, .5, .5), s < 0 ? glowRed : glowWhite); w.position.set(-.9, .2, s * 5.8); j.add(w); } j.scale.setScalar(2.4); j.rotation.order = 'YZX'; return j; });
    this.missiles = pool(8, () => { const m = missile('HEAT'); m.scale.setScalar(1.3); m.rotation.order = 'YZX'; return m; }); this.reset();
  }
  reset() { this.home = 0; this.alert = 0; this.lock = 0; this.rest = 25; this.nextDrone = MIL.droneFirst; this.sites = []; this.wakes = []; this.told = {}; this.beep = 0; this.buzz = 0; this.stats = { missiles: 0, jets: 0, drones: 0, subs: 0 }; this.still(); }
  still() { for (const s of [...this.bunkers, ...this.subs, ...this.drones, ...this.sats, ...this.jets, ...this.missiles]) { s.on = s.m.visible = false; s.site = null; } }
  goHome() { this.home = 1; this.alert = Math.max(this.alert, MIL.homeStart); this.nextDrone = 14; this.rest = Math.min(this.rest, 6); this.api.radio('All units. The object has turned north. Do not let it leave.'); }
  delivered() { this.alert = Math.min(.98, this.alert + MIL.gift); }

  // Bunkers and submarines wait at fixed places along each leg.
  leg(from, to, home) {
    this.sites = this.sites.filter(s => s.busy); const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1, at = (s, o) => [from.x + dx / L * s - dz / L * o, from.z + dz / L * s + dx / L * o];
    for (let s = R(420, 560); s < L - 330; s += MIL.samGap[home] * R(.85, 1.2)) for (let n = 0; n < 8; n++) { const [x, z] = at(s + R(-60, 60), R(50, 170) * (Math.random() < .5 ? 1 : -1)); if (isSea(x, z) || isLake(x, z) || cityAt(x, z) || Math.hypot(x - to.x, z - to.z) < 370) continue; this.sites.push({ kind: 'sam', x, z, lock: 0, wait: 0 }); break; }
    let left = MIL.subs[home]; for (let s = 380; s < L - 260 && left; s += 45) { const [x, z] = at(s, R(-70, 70)); if ([[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]].every(([a, b]) => isLake(x + a, z + b))) { this.sites.push({ kind: 'sub', x, z, t: 0 }); left--; s += 700; } }
  }
  agl() { const p = this.api.pos; return p.y - ground(p.x, p.z); }
  covered() { if (this.snowed || this.indoors) return true; const p = this.api.pos; return this.course.plan.some(o => { if (o.type !== 'front') return false; const [u, w] = this.course.local(o, p.x, p.z); return Math.abs(u) < 430 && Math.abs(w) < 125 && p.y < o.base + 5; }); }
  sees(x, y, z, low = MIL.low) { const p = this.api.pos; if (this.agl() < low || this.under) return false; for (let i = 1; i < 14; i++) { const k = i / 14; if (ground(x + (p.x - x) * k, z + (p.z - z) * k) > y + (p.y + 1 - y) * k) return false; } return true; }

  tick(dt, calm) {
    const { sfx, say, radio } = this.api; if (!this.api.alive()) { this.lock = 0; this.tickMissiles(dt); return; } this.under = this.covered(); this.lock = 0; this.rest -= dt; const up = this.agl(), h = this.home, before = this.alert;
    if (calm) { this.alert = Math.max(0, this.alert - dt * .2); for (const s of [...this.jets, ...this.sats]) if (s.on && s.state !== 'leave') { s.state = 'leave'; s.t = 0; } }
    else {
      if (up > MIL.high && !this.under) this.alert += MIL.climbRate[h] * Math.min(2, (up - MIL.high) / 30 + .5) * dt; else if (up < MIL.low + 8 || this.under) this.alert -= MIL.calmDown * (this.under ? 2 : 1) * dt;
      this.tickSats(dt); if ((this.nextDrone -= dt) < 0) { this.nextDrone = R(...MIL.droneEvery[h]); this.sendDrones(); }
    }
    this.alert = clamp(this.alert, 0, 1);
    if (before < .5 && this.alert >= .5 && !calm) { radio(['Radar has something slow. It is not on any list.', 'We have a contact. No transponder. Is that a sleigh?', 'Contact again. It is climbing.'][Math.random() * 3 | 0], 'Radar'); if (!this.told.half) { this.told.half = 1; say('They can see you. Get low'); } }
    if (this.alert >= 1 && this.rest <= 0 && !calm && !this.jets.some(j => j.on)) this.scramble();
    this.tickSites(dt, calm); this.tickJets(dt); this.tickDrones(dt); this.tickMissiles(dt);
    if (this.lock > .02 && (this.beep -= dt) < 0) { this.beep = .42 - this.lock * .3; sfx.lock(this.lock); }
  }

  tickSats(dt) {
    const { pos, dir, say } = this.api, n = MIL.sats[this.home];
    this.sats.forEach((s, i) => {
      if (!s.on) { if (i >= n || (s.wait = (s.wait ?? 18 + i * 9) - dt) > 0) return; const a = Math.atan2(dir.z, dir.x) + R(-.35, .35), side = Math.random() < .5 ? 1 : -1, sp = R(16, 24); s.on = s.m.visible = true; s.state = ''; s.p.set(pos.x + Math.cos(a) * 520 - Math.sin(a) * side * 170, 0, pos.z + Math.sin(a) * 520 + Math.cos(a) * side * 170); s.v.set(Math.sin(a) * side * sp - dir.x * 4, 0, -Math.cos(a) * side * sp - dir.z * 4); }
      if (s.state === 'leave') { s.on = s.m.visible = false; s.wait = 12; return; }
      s.p.addScaledVector(s.v, dt); s.p.y += (ground(s.p.x, s.p.z) - 3 - s.p.y) * Math.min(1, dt * 2); s.m.userData.s.rotation.y += dt * .2; const d = Math.hypot(s.p.x - pos.x, s.p.z - pos.z); if (d > 720) { s.on = s.m.visible = false; s.wait = R(6, 16); return; }
      const inIt = d < MIL.satReach && !this.under; s.m.userData.cone.material = beam; if (inIt) { this.alert += MIL.beamRate[this.home] * (this.agl() < MIL.low ? .25 : 1) * dt; if (!s.saw) { s.saw = 1; say('A satellite is looking at you'); this.api.sfx.ping(); } } else if (d > MIL.satReach + 40) s.saw = 0;
    });
  }

  scramble() { const n = MIL.jets[this.home], { say, radio, sfx } = this.api; this.stats.jets++; say(n > 1 ? 'Two fighter jets. Dive, or turn hard' : 'Fighter jet. Dive, or turn hard'); radio(...[['Hornet, you are cleared to engage. It is probably a drone.'], ['Base, the drone has antlers. Please advise.', 'Hornet'], ['Engage. We will identify it afterwards.'], ['Base, it waved at me.', 'Hornet']][Math.random() * 4 | 0]); sfx.alarm(); for (let i = 0; i < n; i++) { const j = this.jets[i]; j.on = true; j.passes = MIL.passes[this.home]; this.approach(j, i * 3.2 + 1.2); } }
  approach(j, wait) { j.state = 'wait'; j.t = wait; j.lock = 0; j.fired = false; j.m.visible = false; }
  tickJets(dt) {
    const { pos, dir, sfx, speed, radio } = this.api; let any = false;
    for (const j of this.jets) { if (!j.on) continue; any = true; j.t -= dt;
      if (j.state === 'wait') { if (j.t > 0) continue; const first = j.passes === MIL.passes[this.home], a = Math.atan2(dir.z, dir.x) + (Math.random() < .5 ? 1 : -1) * (first ? R(.05, .35) : R(.5, 1)); j.state = 'run'; j.t = 12; j.m.visible = true; j.p.set(pos.x + Math.cos(a) * 760, pos.y + 70, pos.z + Math.sin(a) * 760); j.v.set(-Math.cos(a), 0, -Math.sin(a)).multiplyScalar(MIL.jetSpeed * this.api.pace()); sfx.jet(.35); }
      const t = this.a, d = j.p.distanceTo(pos);
      if (j.state === 'run') { t.copy(pos).addScaledVector(dir, 20); t.y += 17; t.sub(j.p).setLength(MIL.jetSpeed * this.api.pace()); j.v.lerp(t, Math.min(1, dt * 1.6));
        if (!j.fired && d < 640) { j.lock = clamp(j.lock + (this.sees(j.p.x, j.p.y, j.p.z) ? dt / MIL.jetLock : -dt * .9), 0, 1); this.lock = Math.max(this.lock, j.lock); if (j.lock >= 1 && d > 150) { j.fired = true; this.fire(j.p, j.v, 'Fired on by a fighter jet'); } }
        if (d < 75) { j.state = 'past'; j.t = 4.5; sfx.jet(1); j.v.y = 14; if (!j.fired && !this.told.lost) { this.told.lost = 1; radio('Lost it in the trees. Coming round.', 'Hornet'); } } else if (j.t < 0) { j.state = 'past'; j.t = 1; } }
      else if (j.state === 'past') { j.v.y += 16 * dt; if (j.t < 0) { if (--j.passes > 0) this.approach(j, R(2.5, 4.5)); else { j.on = j.m.visible = false; } } }
      else if (j.state === 'leave') { j.v.y += 30 * dt; if (d > 600 || j.t < -8) j.on = j.m.visible = false; }
      j.p.addScaledVector(j.v, dt); j.p.y = Math.max(j.p.y, ground(j.p.x, j.p.z) + 16); this.aim(j.m, j.v); const b = Math.sin(j.t * 3) * .1; j.m.rotation.x = b; j.m.userData.fire.scale.x = R(.8, 1.3); if (j.m.visible) for (const s of [-1, 1]) this.puffs.add(j.p.x - j.v.x * .12, j.p.y, j.p.z - j.v.z * .12 + s, 0, 0, 0, .9, .9, .2, '#6d7980');
    }
    if (this.flying && !any) { this.rest = MIL.jetRest[this.home]; this.alert = this.home ? .55 : .25; radio(['Low on fuel. Returning.', 'No visual. Returning. Nobody writes this down.', 'Returning to base. It wished me a merry Christmas.'][Math.random() * 3 | 0], 'Hornet'); } this.flying = any;
  }
  aim(m, v) { m.rotation.y = Math.atan2(-v.z, v.x); m.rotation.z = Math.atan2(v.y, Math.hypot(v.x, v.z)); }

  tickSites(dt, calm) {
    const { pos, sfx, say, radio, clock } = this.api;
    for (const o of this.sites) { const d = Math.hypot(o.x - pos.x, o.z - pos.z), pool = o.kind === 'sam' ? this.bunkers : this.subs; let s = pool.find(q => q.site === o); if (d > 640) { if (s) { s.site = null; s.on = s.m.visible = false; } o.busy = false; continue; }
      if (!s) { s = pool.find(q => !q.site); if (!s) continue; s.site = o; s.on = s.m.visible = true; const y = ground(o.x, o.z); s.p.set(o.x, y, o.z); s.m.rotation.y = R(0, 6); if (o.kind === 'sam') this.world.clear(o.x, o.z, 26); else s.m.visible = false; }
      o.busy = d < 500; if (calm) continue;
      if (o.kind === 'sam') { const u = s.m.userData, near = d < MIL.samReach; u.dish.rotation.y += dt * (near ? 5 : 1.5); u.lamp.visible = clock() % .8 < (near ? .4 : .1); u.gun.rotation.y = Math.atan2(-(pos.z - o.z), pos.x - o.x) - s.m.rotation.y; o.wait -= dt;
        if (near && !o.told) { o.told = 1; say('SAM bunker. Stay low or go around'); sfx.ping(); }
        const see = near && o.wait <= 0 && this.sees(o.x, s.p.y + 14, o.z); o.lock = clamp(o.lock + (see ? dt / MIL.samLock[this.home] : -dt * .8), 0, 1); this.lock = Math.max(this.lock, o.lock);
        if (o.lock >= 1) { o.lock = 0; o.wait = MIL.samReload[this.home]; this.alert = Math.min(1, this.alert + .1); this.v.copy(s.p); this.v.y += 9; const f = this.a.subVectors(pos, this.v).setLength(40); f.y += 34; this.fire(this.v, f, 'Hit by a missile from a bunker'); } }
      else {                                             // it lies under the ice, comes up through it, fires, and sinks again
        if (!o.up && d < MIL.subReach) { o.up = 1; o.t = 0; s.m.visible = true; this.stats.subs++; sfx.surface(); say('A submarine. In a lake'); radio('There is a submarine in the lake. Yes, a lake. Yes, submarine.', 'Coast guard'); this.world.clear(o.x, o.z, 30); this.puffs.burst(s.p, 130, 26, 2, 1.8, .3, ['#e6f2f8', '#9fc4d6', '#5d7f92'], 18); }
        if (!o.up) continue; o.t += dt; const y = ground(o.x, o.z), rise = clamp(o.t / 1.4, 0, 1) - clamp((o.t - 9) / 3, 0, 1); s.p.y = y - 17 + 18 * rise; s.m.rotation.z = (1 - rise) * .3 * (o.t < 5 ? 1 : -1); s.m.visible = o.t < 12.5; if (o.t < 2) for (let i = 0; i < 4; i++) this.puffs.add(o.x + R(-22, 22), y + 1, o.z + R(-9, 9), R(-6, 6), R(6, 18), R(-6, 6), 1.2, .9, .3, '#cfe4ee', 18);
        if (o.t < 1.7) this.lock = Math.max(this.lock, o.t / 1.8); if (o.t > 1.7 && !o.shot) { o.shot = 1; this.v.set(o.x, y + 8, o.z); this.a.set(0, 60, 0); this.fire(this.v, this.a, 'Hit by a missile from a submarine', .9); }
        if (rise > .6 && this.danger.near(this.v.copy(s.p).setY(y + 8)).d < 7) this.api.hurt('bow', .24, 'Hit a submarine'); }
    }
    this.sites = this.sites.filter(o => !(o.t > 13));
  }

  sendDrones() {
    const { pos, dir, speed, radio, say } = this.api, n = MIL.drones[this.home], yaw = Math.atan2(dir.z, dir.x), T = 7.5, ahead = speed() * T, h = Math.PI + R(-.45, .45);   // from the east, heading west
    const mx = pos.x + Math.cos(yaw) * ahead, mz = pos.z + Math.sin(yaw) * ahead; this.stats.drones += n; if (!this.told.drone) { this.told.drone = 1; say('Those are the real drones. Keep clear'); } if (Math.random() < .6) radio(['More contacts from the east. These ones do not jingle.', 'Which one is the drone? All of them?'][Math.random() * 2 | 0], 'Radar');
    for (let i = 0; i < n; i++) { const s = this.drones.find(q => !q.on); if (!s) return; const q = (i - (n - 1) / 2) * 24 + R(-6, 6); s.on = s.m.visible = true; s.life = T + 9; s.v.set(Math.cos(h) * MIL.droneSpeed, 0, Math.sin(h) * MIL.droneSpeed); s.p.set(mx - s.v.x * T - Math.sin(h) * q + i * 14, 0, mz - s.v.z * T + Math.cos(h) * q); s.p.y = Math.max(ground(s.p.x, s.p.z) + 24, pos.y + R(-4, 6)); }
  }
  tickDrones(dt) {
    const { pos, sfx } = this.api; let close = 1e9;
    for (const s of this.drones) { if (!s.on) continue; s.life -= dt; const d = s.p.distanceTo(pos), ahead = (pos.x - s.p.x) * s.v.x + (pos.z - s.p.z) * s.v.z > 0; if (ahead && d < 330) { const a = Math.atan2(pos.z - s.p.z, pos.x - s.p.x), b = Math.atan2(s.v.z, s.v.x), e = Math.atan2(Math.sin(a - b), Math.cos(a - b)), k = b + clamp(e, -1, 1) * MIL.droneTurn[this.home] * dt * 4; s.v.x = Math.cos(k) * MIL.droneSpeed; s.v.z = Math.sin(k) * MIL.droneSpeed; }
      s.v.y = clamp(Math.max((ahead ? pos.y : s.p.y) - s.p.y, ground(s.p.x + s.v.x, s.p.z + s.v.z) + 16 - s.p.y), -7, 26); s.p.addScaledVector(s.v, dt); this.aim(s.m, s.v); s.m.userData.prop.rotation.x += dt * 40; close = Math.min(close, d); if (Math.random() < dt * 14) this.puffs.add(s.p.x, s.p.y, s.p.z, 0, 0, 0, .8, .3, .7, '#3a4246');
      if (d < 14 && this.danger.near(s.p).d < 3.6) { this.boom(s.p); s.on = s.m.visible = false; this.api.hurt(this.danger.near(s.p).zone, MIL.dmgDrone, 'Hit by a real drone', 'blast'); }
      else if (s.p.y < ground(s.p.x, s.p.z) + 1 || this.api.rock(s.p)) { this.boom(s.p); s.on = s.m.visible = false; } else if (s.life < 0 || d > 700) s.on = s.m.visible = false; }
    if (close < 260 && (this.buzz -= dt) < 0) { this.buzz = .11; sfx.buzz(clamp(1 - close / 270, .05, 1)); }
  }

  fire(p, v, why, delay = 0) { if (this.calm) return; const s = this.missiles.find(q => !q.on); if (!s) return; s.on = s.m.visible = true; s.p.copy(p); s.v.copy(v).setLength(MIL.missile.speed * this.api.pace() * (delay ? .7 : 1)); s.life = MIL.missile.life + delay; s.delay = delay; s.why = why; s.lost = s.spent = false; this.stats.missiles++; this.api.sfx.launch(); this.api.say('Missile! Turn hard'); this.puffs.burst(p, 40, 12, 1.4, 1, 2, ['#8d979b', '#59636b', '#e0a050'], -1); }
  boom(p) { this.puffs.burst(p, 90, 22, 1.2, 1.7, .3, ['#fff0c0', '#ffb040', '#c8451e', '#2a3036', '#59636b'], 5); this.api.sfx.boom(clamp(1 - p.distanceTo(this.api.pos) / 420, .1, 1)); }
  tickMissiles(dt) {
    const { pos } = this.api, M = { ...MIL.missile, speed: MIL.missile.speed * this.api.pace() };
    for (const s of this.missiles) { if (!s.on) continue; s.life -= dt; s.delay -= dt; const t = this.a.subVectors(pos, s.p), d = t.length(); s.d = d; t.y += 1;
      // it aims at where the sleigh will be, but its last correction comes most of a second before impact: be turning by then
      const eta = d / Math.max(30, M.speed - (t.x * this.api.dir.x + t.y * this.api.dir.y + t.z * this.api.dir.z) / d * this.api.speed());
      if (eta < M.blind) s.spent = true;
      if (s.delay <= 0 && !s.lost && !s.spent) { t.addScaledVector(this.api.dir, this.api.speed() * eta); t.x += this.api.drift.x * eta * .9; t.z += this.api.drift.z * eta * .9; const cur = s.v.clone().normalize(), aim = t.normalize(), ang = cur.angleTo(aim); if (d < 60 && cur.dot(aim) < .2) s.lost = true; else if (ang > .001) { const turn = (s.life < M.life - .1 && s.delay > -.8 && s.why.includes('submarine') ? 3 : M.turn) * dt; s.v.copy(cur.lerp(aim, Math.min(1, turn / ang)).setLength(M.speed)); } } if (s.lost) s.life = Math.min(s.life, .9);
      s.p.addScaledVector(s.v, dt); this.aim(s.m, s.v); for (let i = 0; i < 2; i++) this.puffs.add(s.p.x - s.v.x * .02 * (i + 1), s.p.y - s.v.y * .02 * (i + 1), s.p.z - s.v.z * .02 * (i + 1), R(-1, 1), R(-1, 1), R(-1, 1), 1.3, .5, 1.3, i ? '#aeb6b8' : '#7b8588');
      const stop = () => { this.boom(s.p); s.on = s.m.visible = false; }, dr = this.drones.find(q => q.on && q.p.distanceTo(s.p) < 9);
      if (dr) { stop(); dr.on = dr.m.visible = false; this.api.say('The missile took a real drone instead'); continue; }
      if (d < 16 && this.api.alive()) { const n = this.danger.near(s.p); if (n.d < 2.8) { stop(); this.api.hurt(n.zone, MIL.dmgMissile, s.why, 'blast'); this.api.knock(Math.random() < .5 ? 1 : -1); continue; } }
      if (s.life < 0 || s.p.y < ground(s.p.x, s.p.z) + .4 || this.api.rock(s.p)) stop(); }
  }
  heat() { return Math.max(this.missiles.some(m => m.on && !m.lost) ? 1 : 0, this.lock, this.jets.some(j => j.on) ? .75 : 0, this.alert > .5 ? this.alert * .5 : 0); }
  threats() { return [...this.missiles.filter(m => m.on && !m.lost).map(m => ({ p: m.p, state: 'swoop' })), ...this.jets.filter(j => j.on && j.state === 'run').map(j => ({ p: j.p, state: j.lock > .5 ? 'swoop' : 'aim' })), ...this.drones.filter(q => q.on && q.p.distanceTo(this.api.pos) < 230).map(q => ({ p: q.p, state: 'aim' }))]; }
  draw(g, X, Y, k) {
    const dot = (p, c, s) => { g.fillStyle = '#06090b'; g.fillRect(X(p.x) - s / 2 - 1, Y(p.z) - s / 2 - 1, s + 2, s + 2); g.fillStyle = c; g.fillRect(X(p.x) - s / 2, Y(p.z) - s / 2, s, s); }, ring = (p, r, c, f) => { g.beginPath(); g.arc(X(p.x), Y(p.z), r / KM * k, 0, 7); g.fillStyle = f; g.fill(); g.strokeStyle = c; g.lineWidth = 1.5; g.stroke(); };
    for (const o of this.sites) if (o.kind === 'sam') { ring(o, MIL.samReach, '#c8281a', '#c8281a22'); dot(o, '#c8281a', 6); } else if (o.up) dot(o, '#22292c', 8);
    for (const s of this.sats) if (s.on) ring(s.p, MIL.satReach, '#2f9a6c', '#4fd09a33'); for (const s of this.drones) if (s.on) dot(s.p, '#e8ecec', 4); for (const s of this.jets) if (s.on && s.m.visible) dot(s.p, '#ffe15a', 6); for (const s of this.missiles) if (s.on) dot(s.p, '#ff3018', 4);
  }
}
