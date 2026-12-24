// Places where Santa can stop on the way. Each kind has a few spots, a beam to find them by, a map mark,
// and a small scene high above the world where its minigame is played while the flight stands still.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, treeGeo, treeMat, snowTex, ps1, R } from './look.js';
import { ground, isSea, isLake, cityAt } from './world.js';
export const X = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new THREE.Vector3(x, y, z), ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b), mesh = (...p) => new THREE.Mesh(merge(p), matte), SKIN = '#e0906e', FUR = '#ece7da', LOG = '#8a5a34', DARK = '#3a2416';
export const pick = a => a[Math.random() * a.length | 0];
const UP = V(0, 1, 0), dv = V(0, 0, 0); export function limb(m, a, b) { dv.subVectors(b, a); m.position.copy(a).addScaledVector(dv, .5); m.scale.y = dv.length(); m.quaternion.setFromUnitVectors(UP, dv.normalize()); }
export const beam = c => new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 150, 6, 1, true).translate(0, 80, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));

const taken = []; export const clearSpots = () => { taken.length = 0; };   // no two stops on top of each other
export class Stop {
  constructor(scene, world, puffs, api, o) {             // o: legs [[leg, how far along]], onIce, reach, hint, model()
    Object.assign(this, { scene, world, puffs, api, o, spots: [], huts: o.legs.map(() => { const m = o.model(); m.visible = false; scene.add(m); return m; }), on: false, over: 0, t: 0 });
    const g = this.room = new THREE.Group(); g.visible = false; g.position.y = 700; scene.add(g); this.ui = document.getElementById(o.ui);
  }
  add(m) { this.room.add(m); return m; }
  say(s) { this.line.textContent = s; }
  reset(route) {
    this.leave(); this.told = 0; this.spots = []; for (const [i, k] of this.o.legs) { const a = route[i], b = route[i + 1]; if (b) this.spots.push(this.place(a, b, k)); }
    this.huts.forEach((h, i) => { const s = this.spots[i]; h.visible = false; if (s) { h.position.set(s.x, s.y - .3, s.z); h.rotation.y = s.a; h.userData.beam.visible = true; } });
  }
  place(a, b, k) {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, ice = this.o.onIce; let best = null, low = 1e9;
    for (let n = 0; n < (ice ? 620 : 260); n++) {
      const s = L * k + R(-1, 1) * Math.min(L * .22, 420), o = R(-110, 110) * (ice ? 1 + n / 200 : 1), x = a.x + dx / L * s - dz / L * o, z = a.z + dz / L * s + dx / L * o; if (taken.some(q => Math.hypot(q.x - x, q.z - z) < 110)) continue; if (isSea(x, z) || !ice && isLake(x, z) || cityAt(x, z)) continue;
      const y = ground(x, z); let hi = y, lo = y, lake = 40, dry = ice && !isLake(x, z) ? 60 : 0; for (let q = 0; q < 8; q++) { const u = Math.cos(q * .785), w = Math.sin(q * .785), h = ground(x + u * 12, z + w * 12); hi = Math.max(hi, h); lo = Math.min(lo, h); if (isLake(x + u * 34, z + w * 34)) lake = 0; if (ice && !isLake(x + u * 12, z + w * 12)) dry += 4; }
      if ([0, 12, -12].some(q => this.world.hitHouse(x + q, y + 1, z))) continue; const score = lake + dry + (hi - lo) * (ice ? 9 : 5) + Math.abs(o) * .08; if (score < low) { low = score; best = { x, z, y: (hi + lo) / 2, a: R(0, 6.28) }; }
    }
    best ||= { x: a.x + dx * k, z: a.z + dz * k, y: ground(a.x + dx * k, a.z + dz * k), a: 0 }; taken.push(best); return best;
  }
  look(dt) {                                             // returns a spot the sleigh has reached
    const { pos, gale } = this.api; let hit = null; this.spots.forEach((s, i) => {
      const h = this.huts[i], d = Math.hypot(s.x - pos.x, s.z - pos.z); h.visible = d < 720; if (!h.visible) return; if (!s.cut && d < 420) { s.cut = 1; this.world.clear(s.x, s.z, 20); } if (this.o.smoke && d < 380) this.smoke(s, dt, gale);
      if (s.used) return; if (d < 300 && !this.told) { this.told = 1; this.api.say(this.o.hint); } if (d < this.o.reach && pos.y < s.y + 95) hit = s; }); return hit;
  }
  draw(g, X, Y, k, big) { for (const s of this.spots) this.mark(g, X(s.x), Y(s.z), big ? 1.5 : 1.15, s.used); }
  enter(spot) { Object.assign(this, { on: true, spot, t: 0, over: 0 }); this.room.visible = true; this.room.position.x = spot.x; this.room.position.z = spot.z; this.ui.hidden = false; }
  leave() { this.on = false; this.room.visible = false; this.ui.hidden = true; }
  tense() { return false; }                                // true turns the music nasty
  press() {} release() {} alt() {} aim() {} steer() {}   // aim: pointer position from -1 to 1; steer: arrow keys
}

// Two arms out of two limbs and a mitten each.
export function arm(part, sleeve, glove, k = 1) { const a = part([cyl(.27 * k, .33 * k, 1, 7), sleeve]), b = part([cyl(.22 * k, .27 * k, 1, 7), sleeve]), h = part([ball(.3 * k, 7, 5), glove]); return { a, b, h, parts: [a, b, h] }; }
export function hold(o, shoulder, elbow, hand) { limb(o.a, shoulder, elbow); limb(o.b, elbow, hand); o.h.position.copy(hand); }

// A frozen lake at night: ice with a round hole in it, snowdrifts and a ring of dark forest.
const iceTex = snowTex.clone(); iceTex.repeat.set(14, 14); iceTex.needsUpdate = true;
export function lake(add, r, deep = 0) {               // deep: clear water, so that what is under it can be seen; r = 0: a snowfield without a hole
  const ice = add(new THREE.Mesh(new THREE.RingGeometry(r, 90, 28, 5).rotateX(-X), ps1(new THREE.MeshLambertMaterial({ map: iceTex, color: '#9fbccb' }), 0)));
  let water = null; if (r) { add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * .94, 1.4, 28, 1, true).translate(0, -.7, 0), ps1(new THREE.MeshLambertMaterial({ color: '#7fb4c8', side: THREE.DoubleSide })))); water = add(new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-X), ps1(new THREE.MeshLambertMaterial({ color: '#0b2430', emissive: '#041018' })))); water.position.y = -.42; }
  if (deep) { water.material.transparent = true; water.material.opacity = .58; water.material.depthWrite = false; water.material.color.set('#1d5468'); add(new THREE.Mesh(new THREE.CylinderGeometry(r * .97, r * .8, deep, 20, 1, true).translate(0, -1.3 - deep / 2, 0), ps1(new THREE.MeshLambertMaterial({ color: '#173c4c', side: THREE.DoubleSide })))); const b = add(new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-X), new THREE.MeshBasicMaterial({ color: '#03090c' }))); b.position.y = -1.2 - deep; }
  const P = []; if (r) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R(-.1, .1), d = r + R(.05, .4); P.push([ball(R(.2, .42), 5, 4), i % 2 ? '#dfeaf0' : '#b9ced9', [Math.cos(a) * d, .02, Math.sin(a) * d], [0, 0, 0], [1.4, .6, 1.2]]); } for (let i = 0; i < 12; i++) { const a = -R(.1, 3.04), d = R(24, 44); P.push([ball(1, 7, 5), '#a9c0cd', [Math.cos(a) * d, -.4, Math.sin(a) * d], [0, 0, 0], [R(5, 10), R(1, 2.4), R(3, 6)]]); } add(mesh(...P));
  for (let i = 0; i < 46; i++) { const a = -R(-.25, 3.4), d = R(34, 62), t = add(new THREE.Mesh(treeGeo, treeMat)), h = R(9, 17); t.position.set(Math.cos(a) * d, -.4, Math.sin(a) * d); t.scale.set(h * .62, h, h * .62); t.rotation.y = R(0, 3); }
  return { ice, water };
}
export function lantern(add, x, z, c = '#ffb060', power = 40) { add(mesh([box(.7, .12, .7), DARK, [x, .1, z]], [box(.7, .12, .7), DARK, [x, 1.2, z]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [box(.08, 1.1, .08), DARK, [x + a * .3, .65, z + b * .3]]))); const f = add(new THREE.Mesh(new THREE.OctahedronGeometry(.26), new THREE.MeshBasicMaterial({ color: '#ffd890' }))); f.position.set(x, .6, z); const l = add(new THREE.PointLight(c, power, 40, 1.15)); l.position.set(x, 2.2, z); return l; }
// An elf in a quilted coat; the face looks along +z.
export function elf(coat, trim = '#d9a236') { const g = new THREE.Group(); g.add(mesh([cyl(.42, .72, 1.5, 8), coat, [0, 1.15, 0]], [cyl(.74, .74, .16, 8), trim, [0, .46, 0]], [box(.34, .4, .6), DARK, [-.28, .2, .1]], [box(.34, .4, .6), DARK, [.28, .2, .1]], [ball(.5), SKIN, [0, 2.3, 0]], [cone(.17, .66, 4), SKIN, [-.62, 2.34, 0], [0, 0, 1.3]], [cone(.17, .66, 4), SKIN, [.62, 2.34, 0], [0, 0, -1.3]], [cone(.48, 1.2, 8), coat, [0, 3.12, -.06], [-.2, 0, 0]], [cyl(.5, .5, .17, 8), FUR, [0, 2.64, 0]], [box(.09, .12, .05), '#15171c', [-.18, 2.38, .47]], [box(.09, .12, .05), '#15171c', [.18, 2.38, .47]], [ball(.12, 5, 4), '#d8604a', [0, 2.2, .52]])); return g; }
