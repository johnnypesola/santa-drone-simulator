// Ice fishing. Wait for a bite, strike, and reel in without snapping the line. Six big fish; junk does not count.
import * as THREE from 'three';
import { box, cyl, cone, matte, merge, R } from './look.js';
import { Stop, X, V, clamp, ball, mesh, beam, arm, hold, limb, lake, lantern, pick, FUR, LOG, DARK } from './stops.js';
export const FISH = { goal: 6, wait: [.8, 2], bite: 2, junk: .25, reel: 36, up: [18, 85], junkUp: 8, ease: 140, surge: [.45, .65], calm: [1.3, 2], back: 0 };
const RED = '#b0211a', HOLE = [2.1, 1.5];
const KINDS = [['pike', '#6d7a3a', '#c9c08a'], ['zander', '#7f8a78', '#d8dccf'], ['perch', '#5f7a34', '#d8792a'], ['burbot', '#5a4630', '#b59a6a'], ['salmon', '#8fa3ad', '#e59a86'], ['whitefish', '#a9b9bf', '#eef2f2']];
const fish = ([, a, b]) => mesh([ball(.62, 10, 7), a, [0, 0, 0], [0, 0, 0], [2.5, .95, .6]], [ball(.56, 8, 6), b, [.05, -.16, 0], [0, 0, 0], [2.3, .75, .62]], [cone(.62, 1, 4), a, [-1.85, 0, 0], [0, 0, -X], [1, 1, .22]], [cone(.42, .7, 4), a, [-.2, .68, 0], [0, 0, .3], [1.3, 1, .16]], [cone(.25, .5, 4), b, [.35, -.62, 0], [0, 0, 2.7], [1, 1, .2]], ...[-1, 1].flatMap(s => [[ball(.13, 6, 5), '#f2eeda', [1.1, .16, s * .28]], [ball(.07, 5, 4), '#0a0c0e', [1.16, .17, s * .37]]]), [box(.5, .06, .5), '#2a1512', [1.38, -.12, 0], [0, 0, .25]]);
const JUNK = [
  ['An old boot. It is not even a pair', () => [[box(1.5, .5, .7), '#3a2a20', [.3, -.4, 0]], [cyl(.36, .4, 1.2, 8), '#4a3628', [-.25, .3, 0]], [box(1.6, .14, .76), '#15110e', [.3, -.68, 0]]]],
  ['A bicycle wheel. The rest is still down there', () => [[new THREE.TorusGeometry(1, .13, 5, 14), '#22282a', [0, 0, 0]], ...[0, 1, 2, 3].map(i => [box(1.9, .05, .05), '#a8b0b2', [0, 0, 0], [0, 0, i * .785]]), [cyl(.14, .14, .3, 6), '#a8b0b2', [0, 0, 0], [X, 0, 0]]]],
  ['Something from a submarine. They want it back', () => [[cyl(.34, .34, 2.2, 8), '#39464a', [0, 0, 0]], [cyl(.4, .4, .5, 8), '#2a3336', [.2, 1.1, 0], [0, 0, X]], [cyl(.28, .28, .06, 8), '#5ad0e8', [.5, 1.1, 0], [0, 0, X]], [box(1, .12, .12), '#39464a', [0, -.6, 0]]]],
  ['A drone. A real one', () => [[box(1.1, .3, .6), '#50585a', [0, 0, 0]], [box(2.4, .1, .14), '#2a2f32', [0, .1, 0], [0, .6, 0]], [box(2.4, .1, .14), '#2a2f32', [0, .1, 0], [0, -.6, 0]], [ball(.16, 5, 4), '#ff3018', [.55, 0, 0]]]],
  ['A road sign. That explains the traffic', () => [[new THREE.CylinderGeometry(1.1, 1.1, .1, 3), '#d8281a', [0, .3, 0], [X, 0, 0]], [new THREE.CylinderGeometry(.75, .75, .14, 3), '#f2c81c', [0, .3, 0], [X, 0, 0]], [cyl(.08, .08, 1.6, 5), '#8b9496', [0, -.9, -.1]]]],
  ['A christmas present from last year', () => [[box(1.3, 1, 1.1), '#7a6a4a', [0, 0, 0]], [box(1.34, 1.04, .2), '#8a2a22', [0, 0, 0]], [box(.2, 1.04, 1.14), '#8a2a22', [0, 0, 0]], [ball(.22, 5, 4), '#3f6a3a', [.4, .55, .2]]]],
];
const PRAISE = ['A big one', 'It looked at you on the way up', 'Heavier than an elf', 'It fought. You won', 'It had plans for Christmas'];
function sign() { const g = new THREE.Group(), b = beam('#ff7ac8'), f = fish(KINDS[4]); f.position.set(-3.4, 6.2, 0); f.scale.setScalar(1.5); g.add(mesh([cyl(4, 4, .4, 12), '#d5e6ee', [0, .25, 0]], [cyl(1.1, 1.1, .46, 10), '#06141c', [0, .27, 0]], [box(1.8, 1.4, 1.4), LOG, [2.4, 1, 0]], [cyl(.2, .2, 6, 5), DARK, [-3.4, 3, 0]], [cyl(.1, .16, 4, 5), LOG, [.9, 2.2, 0], [0, 0, .8]]), f, b); g.scale.setScalar(1.35); g.userData.beam = b; return g; }

export class Fishing extends Stop {
  constructor(scene, world, puffs, head, deer, api) {
    super(scene, world, puffs, api, { legs: [[0, .55], [4, .5]], onIce: true, reach: 30, hint: 'A fishing hole. Fly over it to stop', ui: 'pilkki', model: sign });
    const q = k => this.ui.querySelector(k); this.line = q('.line'); this.big = q('.big'); this.bar = q('.gas i'); this.box = q('.gas'); this.name = q('.gas span'); this.depth = q('.depth'); this.fishes = KINDS.map(fish); this.junk = JUNK.map(([, f]) => mesh(...f())); this.build(head.clone(true), deer.clone(true));
  }
  mark(g, x, y, u, used) { g.fillStyle = '#06090b'; g.fillRect(x - 7.4 * u, y - 4.6 * u, 14.8 * u, 9.2 * u); g.fillStyle = used ? '#5a4a56' : '#ff7ac8'; g.beginPath(); g.ellipse(x - 1 * u, y, 4.4 * u, 2.7 * u, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 2 * u, y); g.lineTo(x + 6 * u, y - 3 * u); g.lineTo(x + 6 * u, y + 3 * u); g.fill(); }
  build(head, deer) {
    const add = m => this.add(m), [hx, hz] = HOLE, inner = new THREE.Group(); inner.position.set(hx, 0, hz); add(inner); lake(m => { inner.add(m); return m; }, .95); this.lamp = lantern(add, -3.6, 2.6);
    add(mesh([box(2, 1.5, 1.6), LOG, [-1.3, .75, -.4]], [box(2.1, .16, 1.7), DARK, [-1.3, 1.5, -.4]], [cyl(.1, .1, 4.2, 5), '#c8281a', [5.4, 2, -2.4], [0, 0, .12]], ...[0, 1, 2, 3, 4].map(i => [box(.8, .1, .34), '#8b9496', [5.6 - i * .05, .4 + i * .34, -2.4], [.35, i * 1.2, .12]]), [box(1.1, .12, .12), DARK, [5.15, 4.1, -2.4]], [cyl(.24, .24, .9, 8), '#2f5a7a', [-2.9, .45, .9]], [cyl(.26, .26, .2, 8), '#c9d2d4', [-2.9, .95, .9]]));
    const s = this.santa = new THREE.Group(); s.position.set(-1.3, 1.6, -.3); s.rotation.y = .62; add(s);
    s.add(mesh([ball(1.25, 12, 9), RED, [0, 1.1, 0], [0, 0, 0], [1.05, 1.12, .98]], [ball(.95), RED, [0, 2.05, -.05], [0, 0, 0], [1.2, .72, .85]], [cyl(1.3, 1.24, .28, 12), '#15171a', [0, .72, .02]], [box(.5, .4, .14), '#d9a236', [0, .72, 1.24]], [box(.26, 1.5, .12), FUR, [0, 1.5, 1.14], [-.12, 0, 0]], [cyl(1.22, 1.34, .3, 12), FUR, [0, .2, .05]], ...[-1, 1].flatMap(k => [[cyl(.42, .48, 1.4, 8), RED, [k * .58, .25, 1], [X, 0, 0]], [cyl(.34, .4, 1.3, 8), RED, [k * .6, -.5, 1.7]], [cyl(.4, .4, .2, 8), FUR, [k * .6, -.95, 1.7]], [box(.56, .5, 1.05), '#15171a', [k * .62, -1.35, 1.95]]])));
    head.position.set(0, 2.6, .05); head.scale.setScalar(4.3); s.add(this.head = head); const part = (...p) => mesh(...p); this.right = arm(part, RED, '#15171a'); this.left = arm(part, RED, '#15171a'); s.add(...this.right.parts, ...this.left.parts);
    this.rod = [0, 1, 2].map(i => add(mesh([cyl(.05 - i * .012, .07 - i * .012, 1, 5), i ? '#e0b060' : LOG]))); this.cord = add(new THREE.Mesh(merge([[cyl(.022, .022, 1, 4), '#e8eef0']]), matte)); this.prize = add(new THREE.Group()); this.shadow = add(mesh([ball(1, 8, 5), '#02080c', [0, 0, 0], [0, 0, 0], [1, .05, .5]])); this.shadow.position.set(hx, -.38, hz);
    deer.position.set(6.2, 0, -5.4); deer.rotation.set(0, 3.7, 0); deer.scale.setScalar(2.3); add(this.deer = deer); this.pile = add(new THREE.Group());
  }
  tense() { return this.state === 'reel' && !!this.surging; }
  enter(spot) { super.enter(spot); Object.assign(this, { got: 0, trash: 0, lost: 0, row: 0, down: false, pull: 0, bend: 0, deep: 0 }); this.pile.clear(); this.prize.clear(); this.drop(); this.say('Wait for a bite, then strike'); this.show(); }
  drop() { this.state = 'wait'; this.s = 0; this.down = false; this.T = R(...FISH.wait); this.nib = R(.3, .9); this.pull = 0; this.surging = 0; this.deep = 0; this.isJunk = this.row < 2 && Math.random() < FISH.junk; }
  press() {
    if (!this.on || this.over) return; if (this.state === 'wait') { if (this.s > .35) { this.say('Not yet. Wait until the bar says Strike'); this.api.sfx.plop(); } }
    else if (this.state === 'bite') { this.state = 'reel'; this.s = 0; this.down = true; this.deep = this.depth0 = this.isJunk ? 50 : R(66, 80); this.pull = 8; this.phase = R(...FISH.calm); this.surging = 0; this.api.sfx.strike(); this.say(this.isJunk ? 'It is heavy, but it does not fight' : 'Hold to reel in. Let go when it pulls'); }
    else if (this.state === 'reel') this.down = true;
  }
  release() { this.down = false; }
  land() {
    this.state = 'show'; this.s = 0; this.down = false; this.surging = 0; this.prize.clear(); this.prize.rotation.set(0, 0, 0); let m; this.api.sfx.splash();
    if (this.isJunk) { const i = Math.random() * JUNK.length | 0; m = this.junk[i].clone(); this.trash++; this.row++; this.say(JUNK[i][0] + '. Does not count'); }
    else { const last = this.got === FISH.goal - 1, i = last ? 0 : Math.random() * KINDS.length | 0, kg = last ? R(18, 26) : R(4, 11); m = this.fishes[i].clone(); m.scale.setScalar(last ? 1.75 : .85 + kg * .035); this.got++; this.row = 0; this.say(`A ${kg.toFixed(1)} kg ${KINDS[i][0]}. ` + (last ? 'That is dinner' : pick(PRAISE))); this.api.sfx.cheer(); }
    m.userData.fish = !this.isJunk; this.prize.add(m); const at = this.room.position; for (let i = 0; i < 50; i++) this.puffs.add(at.x + HOLE[0] + R(-.6, .6), at.y, at.z + HOLE[1] + R(-.6, .6), R(-3, 3), R(3, 9), R(-3, 3), .9, .2, .1, pick(['#9fd0e0', '#dff2f8', '#5f94a8']), 14);
  }
  stow() { const m = this.prize.children[0]; if (!m) return; const f = m.userData.fish, n = f ? this.got - 1 : this.trash - 1; this.pile.add(m); if (f) { m.position.set(3.9 + (n % 3) * .9, .42 + (n / 3 | 0) * .55, -.6 - (n % 3) * .55); m.rotation.set(X * .85, R(-.4, .4), 0); m.scale.multiplyScalar(.85); } else { m.position.set(-4.6 - (n % 3) * 1.1, .7, -.6 - (n % 4) * 1.1); m.rotation.set(R(-.3, .3), R(0, 3), R(-.4, .4)); } }
  show() { this.big.textContent = this.got + '/' + FISH.goal; const r = this.state === 'reel'; this.bar.style.width = (r ? this.pull : 0) + '%'; this.box.classList.toggle('hot', r && (this.pull > 72 || this.surging > 0)); this.name.textContent = r ? (this.surging > 0 ? 'Let go!' : 'Line tension') : this.state === 'bite' ? 'Strike!' : 'Line tension'; this.box.classList.toggle('bite', this.state === 'bite'); this.depth.textContent = r ? `${Math.ceil(this.deep / 5)} m of line left` : ''; }
  tick(dt) {
    const t = this.t += dt, at = this.room.position, [hx, hz] = HOLE; this.s += dt; let jig = Math.sin(t * 2.2) * .06, bend = 0;
    if (this.over) this.over += dt;
    else if (this.state === 'wait') { if ((this.nib -= dt) < 0 && this.s < this.T - .4) { this.nib = R(.5, 1.5); this.nudge = .22; this.api.sfx.tick(); } if (this.s > this.T) { this.state = 'bite'; this.s = 0; this.api.sfx.bite(); } }
    else if (this.state === 'bite') { bend = .75 + Math.sin(t * 38) * .15; if (this.s > FISH.bite) { this.state = 'miss'; this.s = 0; this.lost++; this.say(pick(['Too slow. It took the bait and your pride', 'Gone. The hole is laughing', 'It has left'])); } }
    else if (this.state === 'reel') {
      if (!this.isJunk && (this.phase -= dt) < 0) { this.surging = this.surging > 0 ? 0 : 1; this.phase = this.surging ? R(...FISH.surge) : R(...FISH.calm); if (this.surging) this.api.sfx.pull(); }
      if (this.down) { this.deep -= FISH.reel * (this.surging ? .5 : 1) * dt; this.pull += (this.isJunk ? FISH.junkUp : FISH.up[this.surging ? 1 : 0]) * dt; if ((this.clickT = (this.clickT || 0) - dt) < 0) { this.clickT = .09; this.api.sfx.tick(); } } else { this.pull = Math.max(8, this.pull - FISH.ease * dt); if (this.surging) this.deep = Math.min(this.depth0, this.deep + FISH.back * dt); }
      bend = .35 + this.pull / 110 + (this.surging ? Math.sin(t * 30) * .12 : 0); if (this.pull >= 100) { this.state = 'miss'; this.s = 0; this.lost++; this.down = false; this.say(pick(['The line snapped. It was this big', 'Snap. Let go when it pulls'])); this.api.sfx.snap(); } else if (this.deep <= 0) this.land();
    } else if (this.state === 'show') { if (this.s > 1.55) { this.stow(); if (this.got >= FISH.goal) { this.over = .001; this.say('Six big fish. The reindeer will eat well'); this.api.sfx.full(); } else { this.drop(); this.say('Wait for a bite, then strike'); } } }
    else if (this.state === 'miss' && this.s > 1.25) { this.drop(); }
    this.nudge = Math.max(0, (this.nudge || 0) - dt); if (this.nudge > 0) bend += .22; this.bend += (bend - this.bend) * Math.min(1, dt * 16); const show = this.state === 'show' && !this.over ? clamp(this.s / .35, 0, 1) : 0, b = this.bend;
    // the rod is three pieces that sag towards the hole; the line runs from its tip
    const lift = show * 1.5 + (this.state === 'reel' ? .35 : 0) + jig, A = V(.15, 3.05 + lift * .35, 1.35), T = V(hx - .1, 3.9 + lift - b * 1.15, hz - .05), m1 = A.clone().lerp(T, .36).add(V(0, .28 + b * .55, 0)), m2 = A.clone().lerp(T, .72).add(V(0, .24 + b * .5, 0)); limb(this.rod[0], A, m1); limb(this.rod[1], m1, m2); limb(this.rod[2], m2, T); const end = V(hx, show ? 3 - show * .2 : -.4, hz); limb(this.cord, T, end);
    const S = this.santa; S.updateMatrix(); const inv = S.matrix.clone().invert(), hand = A.clone().applyMatrix4(inv), wind = this.state === 'reel' && this.down ? t * 16 : 0, hand2 = A.clone().add(V(.25 + Math.cos(wind) * .2, -.25 + Math.sin(wind) * .2, .1)).applyMatrix4(inv); hold(this.right, V(-1.05, 2.1, 0), V(-1.15, 1.35, .95), hand); hold(this.left, V(1.05, 2.1, 0), V(1.3, 1.4, .8), hand2);
    this.head.rotation.set(0, -X + .15 + Math.sin(t * .5) * .1, -.18 - (this.state === 'wait' ? Math.sin(t * .9) * .05 : 0) + show * .3); S.rotation.x = -b * .07 + (this.surging ? .06 : 0); this.shadow.visible = this.state === 'reel' || this.state === 'bite'; this.shadow.scale.setScalar(this.state === 'reel' ? clamp(1 - this.deep / 110, .2, .9) : .3); this.shadow.rotation.y = t * 3;
    this.prize.visible = !!show; this.prize.position.set(hx - show * .3, 1.2 + show * 1.4 + Math.sin(this.s * 9) * .06, hz + show * 1.2); this.prize.rotation.set(0, Math.sin(this.s * 3) * .5 - .2, this.isJunk ? .1 : .25 + Math.sin(this.s * 22) * .12 * (this.isJunk ? 0 : 1)); this.deer.rotation.z = Math.sin(t * .8) * .02;
    if (Math.random() < dt * 2.5) this.puffs.add(at.x - .5, at.y + 4.1, at.z + .7, R(.1, .5), .8, R(0, .6), 1.6, .12, .55, '#8f9ea6'); if (this.state === 'reel' && Math.random() < dt * 14) this.puffs.add(at.x + hx + R(-.6, .6), at.y - .2, at.z + hz + R(-.6, .6), R(-1, 1), R(1, 3), R(-1, 1), .5, .12, .05, '#9fd0e0', 9); if (Math.random() < dt * 14) this.puffs.add(at.x + R(-9, 9), at.y + 9, at.z + R(-8, 5), R(-1, 0), -2.2, 0, 4, .07, .07, '#c8d6dc');
    this.lamp.intensity = 38 + Math.random() * 6; this.show(); return this.over > 2.6 ? 'done' : '';
  }
  view(portrait) { const at = this.room.position, k = portrait ? 1.55 : 1, s = this.surging && this.down ? .04 : 0; return [at.x + 2 + Math.sin(this.t * .22) * .5 + R(-s, s), at.y + 4.6 * k + R(-s, s), at.z + 10.4 * k, at.x + .7, at.y + 2.5, at.z - .5]; }
}
