// The two endings: a police cordon in the forest, or the throne room at the North Pole.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, parcelGeo, person, vehicle, R } from './look.js';
import { Throne } from './throne.js';
import { ground, isSea, isLake, cityAt, KM } from './world.js';
const X = Math.PI / 2, pick = a => a[Math.random() * a.length | 0], mesh = (...p) => new THREE.Mesh(merge(p), matte);

// The nearest flat, dry, empty patch of ground.
export function clearing(world, x, z) {
  let best = [x, z], low = 1e9;
  for (let r = 0; r < 900; r += 30) { for (let k = 0; k < (r ? 10 : 1); k++) { const a = k * .628 + r, u = x + Math.cos(a) * r, w = z + Math.sin(a) * r; if (isSea(u, w) || isLake(u, w) || cityAt(u, w)) continue; let hi = -1, lo = 1e9, hit = false; for (let q = 0; q < 12; q++) { const b = q * .524, d = q % 2 ? 34 : 17, m = u + Math.cos(b) * d, n = w + Math.sin(b) * d, h = ground(m, n); hi = Math.max(hi, h); lo = Math.min(lo, h); if (isSea(m, n) || world.hitHouse(m, h + 1, n)) hit = true; } if (hit) continue; const score = hi - lo + r * .012; if (score < low) { low = score; best = [u, w]; } } if (low < 3) break; }
  return best;
}
const TAPE = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'); g.fillStyle = '#e9edf0'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#1c56b0'; g.fillRect(0, 0, 18, 16); g.fillRect(64, 0, 18, 16); g.font = 'bold 11px sans-serif'; g.fillText('POLIISI', 20, 12); g.fillText('POLIS', 86, 12); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); })();
function antler() { const c = '#a48a62'; return mesh([box(1.5, .1, .1), c, [0, .3, 0], [0, 0, .35]], [box(.7, .08, .08), c, [.3, .7, 0], [0, 0, 1.1]], [box(.6, .08, .08), c, [.75, .85, .05], [.3, 0, 1.4]], [box(.5, .08, .08), c, [-.2, .45, 0], [0, .4, 1.2]]); }

export class Ending {
  constructor(scene) { this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.live = []; }
  clear() { this.throne = null; this.g.clear(); this.g.visible = false; this.live = []; }
  put(m, x, z, ry = 0, up = 0, tilt = 0) { m.position.set(this.x + x, ground(this.x + x, this.z + z) + up, this.z + z); m.rotation.set(tilt, ry, 0); this.g.add(m); return m; }

  crash(world, train, x, z, left) {
    this.clear(); [this.x, this.z] = clearing(world, x, z); world.clear(this.x, this.z, 34); world.clear(this.x - 8, this.z - 46, 16); this.g.visible = true;
    // the wreck, minus its driver
    const sled = train.sled.clone(true); sled.traverse(o => { if (o.name === 'head' || o.userData.zone === 'santa') o.visible = false; }); sled.scale.setScalar(1.5); this.put(sled, 5.5, 2.5, .5, .15); sled.rotation.set(.32, .55, -.1); 
    const wood = [], wc = ['#8a6238', '#a87c46', '#5e3a22', '#a81c1c']; for (let i = 0; i < 46; i++) { const a = R(0, 6.28), d = Math.sqrt(R(0, 1)) * 7; wood.push([box(R(.5, 2.4), .1, R(.1, .28)), wc[i % 4], [Math.cos(a) * d, R(.05, .5), Math.sin(a) * d * .7], [R(-.3, .3), R(0, 3), R(-.35, .35)]]); } this.put(new THREE.Mesh(merge(wood), matte), 4.5, 2);
    this.put(mesh([cyl(1, 1, .1, 9), '#6d4a22', [0, 0, 0]], [cyl(.8, .8, .12, 9), '#d5dee2', [0, 0, 0]]), 9.4, 3.4, 0, .9, 1.2);
    // red coat, white trim, boots, a hat on a branch
    this.put(mesh([box(1.7, .22, 1.1), '#b01c1c', [0, .12, 0], [0, .3, .1]], [box(1, .2, .5), '#b01c1c', [.9, .15, .7], [0, .8, 0]], [box(.9, .2, .45), '#a01818', [-1, .13, .5], [0, -.6, 0]], [box(1.8, .26, .22), '#eeeae0', [0, .14, .62], [0, .3, 0]], [box(.25, .26, .5), '#eeeae0', [1.35, .16, 1]], [box(.5, .5, .32), '#1c1c26', [-.4, .22, 1.9], [0, .5, 1.4]], [box(.5, .5, .32), '#1c1c26', [.7, .22, 2.3], [0, -.4, 1.5]]), 1.2, 6.2, .3);
    this.put(mesh([cyl(.14, .22, 5, 5), '#4b3a2a', [0, 2.4, 0], [0, 0, .25]], [box(1.6, .1, .1), '#4b3a2a', [-.5, 3.9, 0], [0, 0, .5]], [cone(.45, 1, 6), '#b01c1c', [-1.1, 4.1, 0], [0, 0, 2.2]], [cyl(.5, .5, .25, 7), '#eeeae0', [-.75, 4.45, 0], [0, 0, 2.2]]), 11, -2);
    for (const [a, b, r] of [[-6, 4.6, .4], [-4, 5.4, 2.2], [-8, 1, 3.5]]) this.put(antler(), a, b, r).scale.setScalar(1.3);
    this.put(mesh(...Array.from({ length: 9 }, (_, i) => [new THREE.TorusGeometry(R(.4, 1), .05, 4, 9), '#4a2418', [R(-1, 1), .08, R(-.7, .7)], [X + R(-.15, .15), 0, 0]]), ...Array.from({ length: 7 }, () => [new THREE.SphereGeometry(.13, 5, 4), '#d9a63a', [R(-2, 3), .1, R(-1, 1.6)]])), -2, 6);
    for (let i = 0; i < Math.max(2, left); i++) { const b = new THREE.Mesh(parcelGeo, matte); b.scale.setScalar(R(.8, 1.25)); this.put(b, -7 + i * 2.1 + R(-.6, .6), 1.5 + R(-2.5, 1.5), R(0, 3), .4); }
    // the furrow it made coming in
    const rut = []; for (let i = 0; i < 26; i++) rut.push([box(R(1, 2.2), .1, R(.6, 1.6)), ['#4d4033', '#5f5141', '#3b3128'][i % 3], [-i * .85 + R(-.4, .4), R(.02, .12), R(-.8, .8)], [0, R(-.4, .4), 0]]); this.put(new THREE.Mesh(merge(rut), matte), 3, .5, -.7);
    const twigs = []; for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; twigs.push([box(R(.6, 2.6), .12, R(.2, .7)), ['#1f3a2c', '#2b4a38', '#4b3a2a'][i % 3], [s * R(7, 15), R(.1, .9), R(-5, 1)], [R(-.4, .4), R(0, 3), R(-.4, .4)]]); } this.put(new THREE.Mesh(merge(twigs), matte), 0, -2);
    [[-7, 3], [-3, 3.4], [-1, -1], [2.4, 4.8], [8, -3], [-4.6, 7]].forEach(([a, b], i) => this.put(mesh([cone(.32, .7, 4), '#f0c81e', [0, .35, 0]], [box(.1, .3, .22), '#15171c', [.2, .3, 0]]), a, b, i));
    // people: police in blue, rescue in orange, investigators in yellow
    const navy = '#1c2a4a', or = '#e8641c', ye = '#c9e02a', P = [[-10, -4, .5, or, 1], [-8.2, -4.6, 2.6, or, 1], [-3.5, -5.6, -.4, ye, 0], [-1.8, -5.3, 3, navy, 1], [2.6, -6.2, -1.2, navy, 0], [6, -7, -1.6, or, 1], [9.8, -5, 2.8, ye, 1], [11.6, -5.2, 2.6, ye, 0], [13, -4.2, 3, ye, 1], [-16, -14, .2, or, 0], [-13.6, -15, 0, ye, 0]];
    for (const [a, b, r, vest, write] of P) { const m = this.put(person(vest, navy, { write }), a, b, r); m.scale.setScalar(1.35); this.live.push({ m, r, s: R(.5, 1.3), k: R(0, 6), kind: 'man' }); }
    const bent = this.put(person(navy), .4, 1.2, -.2); bent.scale.setScalar(1.35); bent.rotation.z = -.8;
    [['police', -15, -23, .4], ['fire', -3, -27, .25], ['fire', 6, -31, .15]].forEach(([k, a, b, r]) => { const m = this.put(vehicle(k), a, b, r); m.scale.setScalar(1.5); this.live.push({ kind: 'lamps', l: m.userData.lamps, k: R(0, 1) }); });
    this.put(mesh(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [cyl(.07, .07, 2.6, 5), '#c4cace', [a * 2, 1.3, b * 2]]), [cone(3.3, 1.5, 4), '#3b4348', [0, 3.3, 0], [0, X / 2, 0]], [box(3.6, .9, 1), '#6d7377', [0, .5, -.6]]), -9.5, -24);
    // the tape
    const T = [[-19, 6], [-9, 9.5], [2, 11], [13, 8], [18, -2], [14, -13], [2, -15], [-10, -13], [-20, -6], [-19, 6]]; T.forEach(([a, b], i) => { if (!i) return; const [c, d] = T[i - 1], L = Math.hypot(a - c, b - d); this.put(mesh([cyl(.08, .08, 1.7, 5), '#5e4a34', [0, .85, 0]]), a, b); const geo = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let q = 0; q <= 6; q++) { const f = q / 6, x1 = this.x + c + (a - c) * f, z1 = this.z + d + (b - d) * f, y0 = ground(this.x + c, this.z + d) * (1 - f) + ground(this.x + a, this.z + b) * f + 1.45 - Math.sin(f * Math.PI) * .35; p.push(x1, y0, z1, x1, y0 + .22, z1); u.push(f * L / 4, 0, f * L / 4, 1); if (q) ix.push(q * 2 - 2, q * 2, q * 2 - 1, q * 2 - 1, q * 2, q * 2 + 1); } geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); geo.computeVertexNormals(); this.g.add(new THREE.Mesh(geo, TAPE)); });
    this.view = t => { const a = -.32 + Math.sin(t * .09) * .3, d = 21; return [this.x + Math.sin(a) * d, ground(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d) + 6.4, this.z + Math.cos(a) * d, this.x + 3, ground(this.x, this.z) + .8, this.z - 4]; };
  }

  // Home: the throne room (throne.js), built well above the snow so that nothing else is in the picture.
  home(world, train, pos, sfx) {
    this.clear(); this.x = pos.x; this.z = pos.z; this.g.visible = true; this.sfx = sfx; const th = this.throne = new Throne(train.sled.getObjectByName('head').clone(true)); th.g.position.set(pos.x, 400, pos.z); this.g.add(th.g);
    this.view = () => { const [x, y, z, a, b, c] = th.view; return [pos.x + x, 400 + y, pos.z + z, pos.x + a, 400 + b, pos.z + c]; };
  }
  tick(dt, t, puffs) {
    if (this.throne) this.throne.tick(dt, puffs, this.sfx);
    for (const o of this.live) {
      if (o.kind === 'man') o.m.rotation.y = o.r + Math.sin(t * o.s * .5 + o.k) * .3;
      if (o.kind === 'lamps') o.l.forEach((m, i) => { m.material.color.set((t * 2.6 + o.k + i * .5) % 1 < .45 ? '#6fb0ff' : '#0d2048'); });
    }
  }
}

/* ---------- the paperwork ---------- */
const CAUSE = [[/balloon/, 'Collision with a hot air balloon. The balloonists have hired a lawyer'], [/Brianair/, 'Collision with a Brianair jumbo jet. The airline has charged the sleigh for an extra seat'], [/fighter jet/, 'Missile fired by a fighter jet'], [/bunker/, 'Missile fired from a bunker'], [/submarine/, 'A submarine, in a lake. This line is under review'], [/real drone/, 'Collision with an actual drone, which nobody was looking for'], [/witch/, 'Struck by a second unidentified object, on a broom'], [/goose/, 'Goose'], [/lightning/, 'Lightning'], [/power line/, 'Power line. The grid operator has sent an invoice'], [/mast|pylon/, 'Collision with a mast'], [/spruce/, 'Spruce'], [/hillside|landing/, 'Terrain. It was where the map said it would be'], [/house|flats|block|cottage|landmark/, 'Collision with a building']];
export const cause = why => (CAUSE.find(([r]) => r.test(why || '')) || [0, 'Accumulated damage'])[1];
export function report({ place, time, got, all, why, stats }) {
  const km = 'KJ-' + (1000 + Math.random() * 9000 | 0);
  return { title: 'Santa is down', kind: 'Incident report ' + km, rows: [['Classified as', 'Drone, probably'], ['Came down', place], ['Time in the air', time], ['Cause', cause(why)], ['Missiles fired', stats.missiles], ['Presents delivered', `${got} of ${all}`]],
    items: [got < all ? `${all - got} wrapped ${all - got > 1 ? 'parcels' : 'parcel'} recovered. X-ray shows ${pick(['a wooden train', 'a doll', 'knitted socks', 'ice skates, size 31'])}.` : 'Cargo hold empty. Whatever it carried has been delivered.', 'One red coat, large. No pilot found.', 'Antlers, several. Hoof prints lead north from the site.', pick(['The object was not on any flight plan. It never has been.', 'Black box contained gingerbread.', 'Wreckage smells of cinnamon and something worse.'])], quote: pick(['We acted on the information we had. We did not have much information.', 'We cannot confirm that it was a drone. We can confirm that it was jingling.', 'Parents are asked to speak to their children before the press conference.']), by: 'Press officer, airspace incident desk' };
}
export function homecoming({ time, secs, all, hurt, missed }) {
  const s = (secs < 570 ? 2 : secs < 720 ? 1 : 0) + (hurt < 2 ? 2 : hurt < 4 ? 1 : 0) + (missed < 2 ? 1 : 0), rank = ['D', 'C', 'C', 'B', 'A', 'S'][s];
  return { title: "Another job well done. Let's get the elves back to work until next year.", kind: '', rank, rows: [['Presents', `${all} of ${all}`], ['Time', time], ['Damage taken', Math.round(hurt * 100) + '%']], items: [], quote: '', by: '' };
}
