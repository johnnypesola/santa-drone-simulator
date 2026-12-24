// What stands between Santa and the next chimney. Each leg gets a row of things to deal with:
// storm fronts to duck under, power lines to climb over (or slip beneath), and masts to steer around.
import * as THREE from 'three';
import { merge, box, matte, ps1, R } from './look.js';
import { ground, isSea, cityAt } from './world.js';
export const FRONT = { half: 430, deep: 105, gap: 26 }, LINE = { half: 450, step: 90, low: 25, high: 33 }, MAST = 150;
const GAP = [[330, 470], [270, 380]];                    // distance between obstacles: way out, trip home

const red = new THREE.MeshBasicMaterial({ color: '#ff2a18', fog: false });
const cloudGeo = (() => { const P = [], c = ['#1b2027', '#14181e', '#22272f', '#101318']; for (let i = 0; i < 95; i++) { const u = R(-1, 1), w = R(-1, 1); P.push([new THREE.IcosahedronGeometry(1, 1), c[i % 4], [u * 390, R(8, 60), w * 70], [R(0, 3), R(0, 3), 0], [R(34, 62), R(16, 40), R(28, 46)]]); } const g = merge(P), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * .06); g.computeVertexNormals(); return g; })();
const cloudMat = () => ps1(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: '#34404f', fog: false }));   // no fog, so the front stands out from afar; tick() fades it in
const steel = '#59636a', pylonGeo = (() => { const P = []; for (const s of [-1, 1]) P.push([box(.6, 37, .6), steel, [0, 17.5, s * 2.6], [s * -.12, 0, 0]]); for (const [y, l] of [[LINE.low + 1.6, 17], [LINE.high + 1.6, 12]]) P.push([box(.6, .6, l), steel, [0, y, 0]]); for (let i = 0; i < 5; i++) P.push([box(.3, 6.5, .3), steel, [0, 4 + i * 6, 0], [i % 2 ? .75 : -.75, 0, 0]]); return merge(P); })();
const mastGeo = (() => { const P = []; for (const [x, z] of [[1, 0], [-.5, .87], [-.5, -.87]]) { P.push([box(.35, MAST, .35), '#8a8f90', [x * 1.4, MAST / 2, z * 1.4]]); const L = Math.hypot(118, 46); P.push([box(.16, L, .16), '#3a4246', [x * 24, 59, z * 24], [0, Math.atan2(-z, x), Math.atan2(46, 118)]]); } for (let i = 0; i < 24; i++) P.push([box(3, .3, 3), i % 6 < 3 ? '#8f2a1e' : '#a9aca8', [0, 3 + i * 6.2, 0], [0, i, 0]]); return merge(P); })();
const lampGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);

export class Course {
  constructor(scene, world, puffs, danger, api) {
    Object.assign(this, { scene, world, puffs, danger, api, plan: [], turbulence: 0, inside: false });
    const add = o => { o.visible = false; scene.add(o); return o; };
    this.fronts = [0, 1, 2].map(() => ({ m: add(new THREE.Mesh(cloudGeo, cloudMat())), p: null }));
    this.lines = [0, 1, 2].map(() => { const g = add(new THREE.Group()), py = Array.from({ length: 11 }, () => { const q = new THREE.Group(), l = new THREE.Mesh(lampGeo, red); l.position.y = 37; q.add(new THREE.Mesh(pylonGeo, matte), l); g.add(q); return q; }), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 6 * 4 * 6), 3)); const w = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#7d888e' })); w.frustumCulled = false; g.add(w); return { m: g, py, w, p: null }; });
    this.masts = [0, 1, 2].map(() => { const g = add(new THREE.Group()), ms = Array.from({ length: 5 }, () => { const q = new THREE.Group(); q.add(new THREE.Mesh(mastGeo, matte)); q.lamps = [50, 100, MAST + 1].map(y => { const l = new THREE.Mesh(lampGeo, red); l.position.y = y; q.add(l); return l; }); g.add(q); return q; }); return { m: g, ms, p: null }; });
  }
  clear() { this.plan = []; for (const s of [...this.fronts, ...this.lines, ...this.masts]) { s.p = null; s.m.visible = false; } this.turbulence = 0; }
  // Lay out the leg from here to there. Nothing is placed within sight of either end.
  leg(from, to, home) {
    this.clear(); const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L; let last = Math.random() < .5 ? 'front' : 'line';
    for (let s = 320 + Math.random() * 60; s < L - 220; s += R(...GAP[home ? 1 : 0])) {
      const order = last === 'front' ? ['line', 'mast', 'front'] : ['front', last === 'line' ? 'mast' : 'line']; if (Math.random() < .25) order.reverse();
      let o, type, along, at;   // look around a little for a spot that suits the obstacle whose turn it is
      for (let n = 0; n < 5 && type !== order[0]; n++) {
        const off = R(-130, 130); at = s + n * 22; o = { x: from.x + ux * at - uz * off, z: from.z + uz * at + ux * off, a: Math.atan2(ux, -uz) + R(-.18, .18), told: false }; o.cx = Math.cos(o.a); o.cz = Math.sin(o.a);   // (cx, cz) runs along the obstacle
        along = (d, w = 0) => [o.x + o.cx * d - o.cz * w, o.z + o.cz * d + o.cx * w]; let hi = -1, lo = 1e9, wet = 0, busy = false;
        for (let d = -400; d <= 400; d += 50) for (const w of [-90, 0, 90]) { const [x, z] = along(d, w), h = ground(x, z); hi = Math.max(hi, h); lo = Math.min(lo, h); if (w === 0 && isSea(x, z)) wet++; if (Math.abs(d) < 260 && cityAt(x, z)) busy = true; }
        type = busy ? null : order.find(k => k === 'front' ? hi - lo < 54 : k === 'line' ? wet < 5 : wet < 9);
        if (type === 'front') { for (let d = -FRONT.half; d <= FRONT.half; d += 14) for (let w = -FRONT.deep; w <= FRONT.deep; w += 15) hi = Math.max(hi, ground(...along(d, w))); o.base = hi + FRONT.gap; }
      }
      s = at; if (!type) continue;
      o.type = last = type; if (type === 'mast') { o.at = []; for (let i = 0; i < 5; i++) { const [x, z] = along((i - 2) * 95 + R(-30, 30), R(-60, 60)); if (!isSea(x, z) && !cityAt(x, z)) o.at.push([x, z]); } if (!o.at.length) continue; }
      this.plan.push(o);
    }
  }
  local(o, x, z) { const dx = x - o.x, dz = z - o.z; return [dx * o.cx + dz * o.cz, -dx * o.cz + dz * o.cx]; }
  cableY(o, d) { const k = (d + LINE.half) / LINE.step, i = Math.floor(k), f = k - i, y = j => o.tops[Math.max(0, Math.min(10, j))]; return y(i) + (y(i + 1) - y(i)) * f - 12 * f * (1 - f); }
  show(s, o) {
    s.p = o; s.m.visible = true;
    if (o.type === 'front') { s.m.position.set(o.x, o.base, o.z); s.m.rotation.y = -o.a; s.flash = 0; }
    if (o.type === 'line') {
      o.tops = []; s.py.forEach((q, i) => { const d = i * LINE.step - LINE.half, x = o.x + o.cx * d, z = o.z + o.cz * d, y = ground(x, z); q.position.set(x, y, z); q.rotation.y = -o.a; o.tops.push(y); });
      for (let d = -LINE.half; d <= LINE.half; d += 11) this.world.clear(o.x + o.cx * d, o.z + o.cz * d, 13);
      const A = s.w.geometry.attributes.position; let n = 0; for (const [side, h] of [[-7.5, LINE.low], [7.5, LINE.low], [-5, LINE.high], [5, LINE.high]]) for (let i = 0; i < 60; i++) for (const e of [0, 1]) { const d = -LINE.half + (i + e) * 15; A.setXYZ(n++, o.x + o.cx * d - o.cz * side, this.cableY(o, d) + h, o.z + o.cz * d + o.cx * side); } A.needsUpdate = true;
    }
    if (o.type === 'mast') s.ms.forEach((q, i) => { const a = o.at[i]; q.visible = !!a; if (a) q.position.set(a[0], ground(...a), a[1]); });
  }
  tick(dt) {
    const { pos, dir, say, hurt, sfx, clock } = this.api, pools = { front: this.fronts, line: this.lines, mast: this.masts }; this.turbulence = 0; this.inside = false;
    for (const o of this.plan) { const d = Math.hypot(o.x - pos.x, o.z - pos.z); o.d = d; const pool = pools[o.type]; if (!pool) continue; let s = pool.find(q => q.p === o); if (d > 950) { if (s) { s.p = null; s.m.visible = false; } continue; } if (!s) { s = pool.find(q => !q.p); if (!s) continue; this.show(s, o); }
      const [u, w] = this.local(o, pos.x, pos.z), ahead = Math.abs(w) < 330 && Math.sign(-w) === Math.sign(-dir.x * o.cz + dir.z * o.cx) && Math.abs(u) < 420;
      if (ahead && !o.told) { o.told = true; say({ front: 'Storm front ahead. Get under it', line: 'Power line ahead. Over it, or under', mast: 'Masts ahead' }[o.type]); if (o.type === 'front') sfx.thunder(.35); }
      if (o.type === 'front') {
        if (s.flash > 0) s.flash -= dt; else if (Math.random() < dt * .5) s.flash = .12;
        const seen = Math.max(0, Math.min(1, (900 - d) / 350)); s.m.material.color.setScalar(seen * 1.5); s.m.material.emissiveIntensity = seen * (s.flash > 0 ? 1.9 : .55);
        for (let i = 0; i < 3 && d < 420; i++) { const a = R(-FRONT.half, FRONT.half), b = R(-80, 80), x = o.x + o.cx * a - o.cz * b, z = o.z + o.cz * a + o.cx * b; if (Math.hypot(x - pos.x, z - pos.z) < 260) this.puffs.add(x, o.base - 3, z, 0, -34, 0, .8, .8, .5, '#6d8092'); }
        if (Math.abs(u) < FRONT.half && Math.abs(w) < FRONT.deep) { const deep = pos.y > o.base - 1; this.turbulence = deep ? 1 : .35; for (let i = 0; i < 2; i++) this.puffs.add(pos.x + R(-40, 40), pos.y + R(4, 20), pos.z + R(-40, 40), 0, -38, 0, .7, .2, .2, '#5f7080');
          if (deep) { this.inside = true; o.hit = (o.hit ?? .5) - dt; if (o.hit < 0) { o.hit = R(.8, 1.3); s.flash = .25; this.danger.strike({ p: s.m.position, m: s.m, top: o.base + 60 }, 0, .35); say('You are in the cloud. Get down!'); } } else o.hit = .5; }
      } else if (o.type === 'line') {
        const side = Math.sign(w) || 1; if (o.side && side !== o.side && Math.abs(u) < LINE.half) { const c = this.cableY(o, u); if (pos.y + 2.4 > c + LINE.low - 1 && pos.y < c + LINE.high + 1) { hurt(Math.random() < .6 ? 'reindeer' : 'santa', .24, 'Flew into a power line', 'bolt'); this.puffs.burst(pos, 60, 18, .9, .5, .1, ['#e8f4ff', '#9fc4ff', '#d9a24a'], 16); } } o.side = side;
        if (Math.abs(w) < 5) { const k = Math.round((u + LINE.half) / LINE.step), d2 = Math.abs(u - (k * LINE.step - LINE.half)); if (d2 < 4 && k >= 0 && k < 11 && pos.y < o.tops[k] + 37) hurt('bow', .24, 'Hit a pylon'); }
      } else { const on = clock() % 1.4 < .8; s.ms.forEach((q, i) => { if (!o.at[i]) return; q.lamps.forEach(l => { l.visible = on; }); const dx = o.at[i][0] - pos.x, dz = o.at[i][1] - pos.z, k = Math.max(-5, Math.min(5, dx * dir.x + dz * dir.z)); if (pos.y < q.position.y + MAST && Math.hypot(dx - dir.x * k, dz - dir.z * k) < 2.6) hurt(k > -1.9 ? 'reindeer' : 'cabin', .28, 'Hit a mast'); }); }
    }
  }
}
