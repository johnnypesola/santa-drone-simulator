import * as THREE from 'three';
import { applyPs1Look } from '../graphics/ps1';
import {
  FUR_COLOR,
  LOG_COLOR,
  SKIN_COLOR,
  type Arm,
  addFrozenLake,
  addLantern,
  createArm,
  createBeam,
  createElf,
  poseArm,
} from './props';
import { box, cone, cylinder, matteMesh, mergeParts, sphere } from '../graphics/geometry';
import { Minigame } from './Minigame';
import { createSaunaHut } from './Sauna';
import { ICE_HOLE } from '../config';
import { pickRandom, randomBetween } from '../core/random';
import { HALF_PI, clamp, vec3 } from '../core/math';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Spot } from './Minigame';
import { bySelector } from '../core/dom';
import type { CameraView } from '../core/types';
import type { Part } from '../graphics/geometry';

const ELF_REMARKS = [
  ['Elf: This is nothing', 'Elf: I do this every morning', 'Elf: Is it supposed to sting?'],
  ['Elf: I can no longer feel my hat', 'Elf: My ears have gone quiet', 'Elf: Who turned off my legs?'],
  ['Elf: I can see my grandfather', 'Elf: He is waving', 'Elf: Tell the reindeer I tried'],
];

const SLIP_REMARKS = ['Out of rhythm. The cold noticed', 'Santa gasped. The elf smiled', 'That was a hiccup'];

const skinMaterial = (c: string) =>
  applyPs1Look(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: c }));

const WARM_SKIN = new THREE.Color('#ffffff');

const BLUE_SKIN = new THREE.Color('#5a8cd0');

const FROST_GLOW = new THREE.Color('#2f6ea8'); // skin turns properly blue: less red in it, and a cold light of its own

const chillSkin = (m: THREE.MeshLambertMaterial, k: number) => {
  m.color.copy(WARM_SKIN).lerp(BLUE_SKIN, k);
  m.emissive.copy(FROST_GLOW).multiplyScalar(k);
};

function createSign() {
  const g = new THREE.Group();
  const b = createBeam('#46d8ff');
  g.add(
    matteMesh(
      [new THREE.CylinderGeometry(5.2, 5.2, 0.5, 14), '#d5e6ee', [0, 0.3, 0]],
      [new THREE.CylinderGeometry(3.6, 3.6, 0.56, 14), '#06141c', [0, 0.32, 0]],
      ...[-1, 1].flatMap((s): Part[] => [[cylinder(0.18, 0.18, 5, 5), LOG_COLOR, [3.7, 2, s * 0.9]]]),
      ...[1, 2.2, 3.4].map((y): Part => [box(0.2, 0.25, 1.9), LOG_COLOR, [3.7, y, 0]]),
      [box(1.6, 1.2, 1.2), '#c8891a', [-5.6, 0.9, 1]],
      [box(0.4, 1.6, 0.4), '#ffc060', [-5.4, 1.2, -2]],
    ),
    b,
  );
  g.scale.setScalar(1.3);
  g.userData.beam = b;
  return g;
}

type State = 'ready' | 'breathe' | 'toast' | 'drink' | 'rest' | 'end';

/** Born under Santa, wobbles up through the water, rests on the surface and pops. */
interface Bubble {
  m: THREE.Mesh;
  on: boolean;
  /** Seconds until it leaves Santa. */
  wait: number;
  r: number;
  /** Where it rises: an angle and a distance from Santa. */
  a: number;
  d: number;
  y: number;
  t: number;
  up: number;
  rest: number;
}

export class IceHole extends Minigame {
  line: HTMLElement;
  big: HTMLElement;
  main: HTMLElement;
  bars: HTMLElement[];
  boxes: HTMLElement[];
  ring: HTMLElement;
  target: HTMLElement;
  lamp!: THREE.PointLight;
  elf!: THREE.Group;
  spare!: THREE.Group;
  santa!: THREE.Group;
  flesh!: THREE.MeshLambertMaterial;
  belly!: THREE.Mesh;
  head!: THREE.Object3D;
  right!: Arm;
  other!: Arm;
  beer!: THREE.Group;
  rival!: THREE.Group;
  chill!: THREE.MeshLambertMaterial;
  face!: THREE.Group;
  jaw!: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  armA!: Arm;
  armB!: Arm;
  his!: THREE.Group;
  pool!: Bubble[];
  round = 0;
  calm = 0;
  nerve = 0;
  tilt = 0;
  kick = 0;
  shock = 0;
  hits = 0;
  misses = 0;
  slips = 0;
  said = '';
  state!: State;
  s = 0;
  b = 0;
  used = false;
  first = false;
  lit = 0;
  lung = 0;

  constructor(scene: THREE.Scene, world: World, puffs: Particles, head: THREE.Object3D, api: GameContext) {
    super(scene, world, puffs, api, {
      legs: [
        [2, 0.5],
        [5, 0.5],
      ],
      onIce: true,
      reach: 30,
      hint: 'An ice hole, and an elf who thinks he is tough. Fly over it',
      ui: 'avanto',
      model: createSign,
    });
    const q = (selector: string) => bySelector(this.ui, selector);
    this.line = q('.line');
    this.big = q('.big');
    this.main = q('.main');
    this.bars = [q('.santa i'), q('.elf i')];
    this.boxes = [q('.santa'), q('.elf')];
    this.ring = q('.ring i');
    this.target = q('.ring');
    this.build(head.clone(true));
  }
  mark(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, used: boolean) {
    ctx.fillStyle = '#06090b';
    ctx.beginPath();
    ctx.arc(x, y, 6.4 * unit, 0, 7);
    ctx.fill();
    ctx.lineWidth = 2.2 * unit;
    ctx.strokeStyle = used ? '#4a5a60' : '#46d8ff';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.2 * unit, 3.2 * unit, 0, 0, 7);
    ctx.stroke();
  }
  build(head: THREE.Object3D) {
    const add = <T extends THREE.Object3D>(m: T) => this.add(m);
    addFrozenLake(add, 3.6, 6);
    const h = createSaunaHut();
    h.userData.beam.visible = false;
    h.visible = true;
    h.scale.setScalar(0.95);
    h.position.set(-15, 0, -17);
    h.rotation.y = 0.5;
    add(h);
    add(
      matteMesh(
        ...[-1, 1].map((s): Part => [cylinder(0.13, 0.13, 4.4, 6), LOG_COLOR, [3.6, 0.6, -1.7 + s * 0.7]]),
        ...[-0.3, 0.7, 1.7, 2.5].map((y): Part => [box(0.16, 0.16, 1.5), LOG_COLOR, [3.6, y, -1.7]]),
        [box(2.2, 1.1, 1.5), '#b8791c', [-5.7, 0.55, -0.4]],
        [box(2.24, 0.3, 1.54), '#e8d9a8', [-5.7, 0.62, -0.4]],
        ...[0, 1, 2, 3, 4, 5].map((i): Part => [
          cylinder(0.15, 0.2, 0.5, 6),
          i % 2 ? '#5a3414' : '#6a4018',
          [-6.4 + (i % 3) * 0.7, 1.25, -0.75 + (i > 2 ? 0.7 : 0)],
        ]),
      ),
    );
    this.lamp = addLantern(add, -4.6, 2.4);
    const e = (this.elf = createElf('#2c6a44'));
    e.position.set(-3.2, 0, -3.1);
    e.rotation.y = 0.6;
    e.scale.setScalar(1.15);
    add(e);
    this.spare = this.mug();
    this.spare.position.set(0.75, 1.75, 0.75);
    e.add(this.spare);
    // Santa stands straight up in the hole with three quarters of him under water
    const s = (this.santa = new THREE.Group());
    s.scale.setScalar(1.12);
    add(s);
    this.flesh = skinMaterial('#ffffff');
    const sk = (...p: Part[]) => new THREE.Mesh(mergeParts(p), this.flesh);
    this.belly = sk(
      [sphere(1.2, 14, 10), SKIN_COLOR, [0, 0, 0], [0, 0, 0], [1.05, 1.1, 1]],
      [sphere(0.08, 5, 4), '#b0583f', [0, -0.1, 1.2]],
    );
    this.belly.position.set(0, 1.35, 0);
    s.add(
      this.belly,
      sk(
        [sphere(0.98), SKIN_COLOR, [0, 2.25, -0.05], [0, 0, 0], [1.25, 0.78, 0.85]],
        ...[-1, 1].flatMap((k): Part[] => [
          [sphere(0.09, 5, 4), '#c0604a', [k * 0.44, 2.2, 0.76]],
          [cylinder(0.42, 0.34, 2, 8), SKIN_COLOR, [k * 0.5, -0.75, 0.05]],
          [box(0.5, 0.28, 0.9), SKIN_COLOR, [k * 0.52, -1.8, 0.25]],
        ]),
      ),
      matteMesh(
        ...[0, 1, 2, 3].map((i): Part => [
          cylinder(1.12 - i * 0.02, 1.1 - i * 0.03, 0.24, 12),
          i % 2 ? '#efe6d8' : '#c8281a',
          [0, 0.72 - i * 0.23, 0],
          [0, 0, 0],
          [1, 1, 0.95],
        ]),
      ),
    );
    head.position.set(0, 2.74, 0);
    head.scale.setScalar(4.3);
    s.add((this.head = head));
    this.right = createArm(sk, SKIN_COLOR, SKIN_COLOR);
    this.other = createArm(sk, SKIN_COLOR, SKIN_COLOR);
    s.add(...this.right.parts, ...this.other.parts);
    s.add((this.beer = this.mug()));
    // the rival: striped bathing suit, crossed arms, and less body fat than is wise
    const r = (this.rival = new THREE.Group());
    r.scale.setScalar(1.12);
    add(r);
    this.chill = skinMaterial('#ffffff');
    const el = (...p: Part[]) => new THREE.Mesh(mergeParts(p), this.chill);
    r.add(
      matteMesh(
        ...[0, 1, 2, 3, 4, 5].map((i): Part => [
          cylinder(0.56 + i * 0.012, 0.57 + i * 0.012, 0.26, 9),
          i % 2 ? '#efe6d8' : '#2c6a44',
          [0, 2.05 - i * 0.25, 0],
        ]),
      ),
      el(
        [cylinder(0.2, 0.24, 0.4, 7), SKIN_COLOR, [0, 2.3, 0]],
        ...[-1, 1].map((k): Part => [sphere(0.24, 7, 5), SKIN_COLOR, [k * 0.56, 2, 0]]),
        ...[-1, 1].map((k): Part => [cylinder(0.2, 0.16, 1.6, 7), SKIN_COLOR, [k * 0.28, -0.1, 0]]),
      ),
      (this.face = new THREE.Group()),
    );
    this.face.position.y = 2.75;
    this.face.add(
      el(
        [sphere(0.55), SKIN_COLOR, [0, 0, 0]],
        [cone(0.18, 0.74, 4), SKIN_COLOR, [-0.7, 0.04, 0], [0, 0, 1.3]],
        [cone(0.18, 0.74, 4), SKIN_COLOR, [0.7, 0.04, 0], [0, 0, -1.3]],
        [sphere(0.13, 5, 4), '#d8604a', [0, -0.08, 0.57]],
      ),
      matteMesh(
        [cone(0.52, 1.25, 8), '#2c6a44', [0, 0.92, -0.06], [-0.2, 0, 0]],
        [cylinder(0.55, 0.55, 0.18, 8), FUR_COLOR, [0, 0.4, 0]],
        ...[-1, 1].flatMap((k): Part[] => [
          [sphere(0.13, 6, 5), '#f4f0e4', [k * 0.2, 0.1, 0.46]],
          [sphere(0.06, 5, 4), '#0c1012', [k * 0.19, 0.1, 0.58]],
        ]),
      ),
      (this.jaw = matteMesh(
        [box(0.34, 0.16, 0.1), '#3a1512', [0, -0.3, 0.47]],
        [box(0.3, 0.05, 0.12), '#f4f0e4', [0, -0.25, 0.48]],
      )),
    );
    this.armA = createArm(el, SKIN_COLOR, SKIN_COLOR, 0.62);
    this.armB = createArm(el, SKIN_COLOR, SKIN_COLOR, 0.62);
    r.add(...this.armA.parts, ...this.armB.parts, (this.his = this.mug()));
    // fart bubbles: born under Santa, they wobble up through the water, sit on the surface for a moment and pop
    const skinny = applyPs1Look(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    const geo = mergeParts([
      [new THREE.IcosahedronGeometry(1, 1), '#a9d678', [0, 0, 0]],
      [box(0.34, 0.34, 0.1), '#ffffff', [-0.42, 0.5, 0.72]],
    ]);
    this.pool = Array.from({ length: 46 }, () => {
      const m = add(new THREE.Mesh(geo, skinny));
      m.visible = false;
      m.renderOrder = 2;
      return { m, on: false, wait: 0, r: 0, a: 0, d: 0, y: 0, t: 0, up: 0, rest: 0 };
    });
  }
  mug() {
    const g = new THREE.Group();
    g.add(
      matteMesh([cylinder(0.36, 0.33, 0.95, 8), '#e09a1c', [0, 0, 0]]),
      matteMesh(
        [cylinder(0.4, 0.38, 0.3, 8), '#f6eed8', [0, 0.55, 0]],
        [sphere(0.2, 5, 4), '#f6eed8', [0.14, 0.72, 0.1]],
        [cylinder(0.4, 0.37, 0.12, 8), '#cfd8da', [0, -0.5, 0]],
        [box(0.14, 0.6, 0.12), '#cfd8da', [-0.55, 0, 0]],
        [box(0.25, 0.12, 0.12), '#cfd8da', [-0.45, 0.3, 0]],
        [box(0.25, 0.12, 0.12), '#cfd8da', [-0.45, -0.28, 0]],
      ),
    );
    return g;
  }
  override enter(spot: Spot) {
    super.enter(spot);
    this.round = 0;
    this.calm = 100;
    this.nerve = 100;
    this.tilt = 0;
    this.kick = 0;
    this.shock = 0;
    this.hits = 0;
    this.misses = 0;
    this.slips = 0;
    this.said = '';
    this.pool.forEach((b) => {
      b.on = b.m.visible = false;
    });
    this.go('ready');
    this.say('The first one to get out loses');
    this.show();
  }
  go(state: State) {
    this.state = state;
    this.s = 0;
    this.b = 0;
    this.used = state !== 'breathe';
    this.first = true;
  }
  get T() {
    return ICE_HOLE.beat[Math.min(this.round, 2)] - ICE_HOLE.after;
  } // when in the breath the two circles meet
  override press() {
    if (!this.on || this.over) {
      return;
    }
    if (this.state === 'toast') {
      this.go('drink');
      this.api.sfx.gulp();
      this.say('Cheers');
      return;
    }
    if (this.state !== 'breathe' || this.used || this.b < this.T * 0.4) {
      return;
    }
    this.used = true;
    const e = Math.abs(this.b - this.T);
    if (e < ICE_HOLE.good) {
      const p = e < ICE_HOLE.perfect ? 0 : 1;
      this.hits++;
      this.calm = Math.min(100, this.calm + ICE_HOLE.calm[p]);
      this.nerve = Math.max(0, this.nerve - ICE_HOLE.nerve[p]);
      this.flash(p ? 'good' : 'best');
      this.api.sfx.breathe(1);
      this.breath(9);
      if (this.nerve <= 0) {
        this.won();
        return;
      }
      const k = this.nerve < 34 ? 2 : this.nerve < 67 ? 1 : 0;
      const L = ELF_REMARKS[this.round][k];
      if (this.said !== L) {
        this.said = L;
        this.say(L);
      }
    } else {
      this.slip();
    }
  }
  slip() {
    this.misses++;
    this.calm -= ICE_HOLE.miss;
    this.shock = 1;
    this.flash('bad');
    this.api.sfx.shiver();
    this.say(pickRandom(SLIP_REMARKS));
    if (this.calm <= 0) {
      this.calm = 0;
      this.slips++;
      this.go('rest');
      this.say('Santa has to warm up. The elf gets no points for that');
    }
  }
  flash(c: string) {
    this.target.className = 'ring ' + c;
    this.lit = 0.3;
  }
  won() {
    if (this.round < ICE_HOLE.rounds - 1) {
      this.go('toast');
      this.say(`Round ${this.round + 1} to Santa. Time for a toast`);
      this.api.sfx.cheer();
    } else {
      this.over = 0.001;
      this.state = 'end';
      this.say('The elf gives up');
      this.api.sfx.splash();
      this.api.sfx.cheer();
      const at = this.room.position;
      for (let i = 0; i < 90; i++) {
        this.puffs.add(
          at.x + 1.6 + randomBetween(-0.9, 0.9),
          at.y - 0.2,
          at.z + 0.3 + randomBetween(-0.8, 0.8),
          randomBetween(-4, 4),
          randomBetween(4, 12),
          randomBetween(-4, 4),
          1,
          0.22,
          0.1,
          pickRandom(['#9fd0e0', '#dff2f8', '#5f94a8']),
          14,
        );
      }
    }
  }
  breath(n: number) {
    const at = this.room.position;
    for (let i = 0; i < n; i++) {
      this.puffs.add(
        at.x - 0.75,
        at.y + 0.35,
        at.z + 1.1,
        randomBetween(0.7, 1.6),
        randomBetween(0.3, 0.9),
        randomBetween(0.6, 1.6),
        1.3,
        0.08,
        0.42,
        '#a9b8c0',
      );
    }
  }
  blow(g: number) {
    let n = 5 + Math.round(g * 0.2);
    for (const b of this.pool) {
      if (b.on) {
        continue;
      }
      if (n-- <= 0) {
        break;
      }
      const big = g > 60 && n < 3;
      Object.assign(b, {
        on: true,
        wait: randomBetween(0, 0.25 + g * 0.011),
        r: big ? randomBetween(0.5, 0.75) : randomBetween(0.12, 0.2 + g * 0.002),
        a: randomBetween(-0.3, 3.44),
        d: randomBetween(1.2, 1.75),
        y: -3.2,
        t: randomBetween(0, 6),
        up: big ? 3.4 : randomBetween(2.2, 3.4),
        rest: 0,
      });
    }
  }
  rise(dt: number) {
    const at = this.room.position;
    for (const b of this.pool) {
      if (!b.on) {
        continue;
      }
      if ((b.wait -= dt) > 0) {
        continue;
      }
      b.t += dt;
      const m = b.m;
      const top = -0.42 + b.r * 0.25;
      m.visible = true;
      if (b.y < top) {
        b.y = Math.min(top, b.y + b.up * dt);
        b.rest = randomBetween(0.15, 0.55);
      } else if ((b.rest -= dt) <= 0) {
        b.on = m.visible = false;
        this.api.sfx.pop(Math.min(1, b.r * 1.6));
        for (let i = 0; i < 4 + b.r * 14; i++) {
          this.puffs.add(
            at.x + m.position.x + randomBetween(-b.r, b.r),
            at.y + 0.1,
            at.z + m.position.z + randomBetween(-b.r, b.r),
            randomBetween(-0.8, 0.8),
            randomBetween(0.6, 2.4),
            randomBetween(-0.8, 0.8),
            randomBetween(0.6, 1.5),
            0.1,
            0.3 + b.r * 0.7,
            pickRandom(['#8a9a4c', '#a3b45c', '#6d7a3c', '#cfe6b0']),
          );
        }
        continue;
      }
      const k = Math.min(1, (b.y + 3.3) / 1.4);
      const w = Math.sin(b.t * 7) * 0.1;
      const d = 0.5 + (b.d - 0.5) * k;
      m.position.set(-1.35 + Math.cos(b.a) * d + w, b.y, Math.sin(b.a) * d * 0.95 + w * 0.5);
      m.scale.set(b.r * (1 + w), b.r * (1 - w), b.r);
      m.rotation.y = 0;
    }
  }
  show() {
    this.big.textContent = `${Math.min(this.round + 1, ICE_HOLE.rounds)}/${ICE_HOLE.rounds}`;
    this.bars[0].style.width = this.calm + '%';
    this.bars[1].style.width = this.nerve + '%';
    this.boxes[0].classList.toggle('hot', this.calm < 35);
    this.boxes[1].classList.toggle('hot', this.nerve < 35);
    const on = this.state === 'breathe' && !this.used;
    this.ring.style.opacity = on ? '1' : '0';
    this.ring.style.transform = `scale(${Math.max(0.45, 2.3 - (1.3 * this.b) / this.T).toFixed(3)})`;
    this.target.style.visibility = this.state === 'breathe' || this.lit > 0 ? 'visible' : 'hidden';
    const s = this.state === 'toast' ? 'Toast (Space)' : 'Breathe (Space)';
    if (this.main.textContent !== s) {
      this.main.textContent = s;
    }
  }
  override tense() {
    return this.calm < 30;
  }
  tick(dt: number) {
    const t = (this.t += dt);
    this.s += dt;
    if ((this.lit -= dt) <= 0 && this.target.className !== 'ring') {
      this.target.className = 'ring';
    }
    if (this.over) {
      this.over += dt;
    } else if (this.state === 'ready') {
      if (this.s > 1.5) {
        this.go('breathe');
        this.say('Breathe out when the circles meet');
      }
    } else if (this.state === 'breathe') {
      this.b += dt;
      if (this.b > this.T + ICE_HOLE.after) {
        if (!this.used) {
          if (this.first) {
            this.say('Breathe out when the circles meet');
          } else {
            this.slip();
          }
        }
        if (this.state === 'breathe') {
          this.b = 0;
          this.used = this.first = false;
        }
      }
    } else if (this.state === 'drink') {
      if (this.s > 0.5 && this.s - dt <= 0.5) {
        this.api.sfx.gulp();
      }
      if (this.s > 1 && this.s - dt <= 1) {
        this.api.sfx.gulp();
      }
      if (this.s > 1.5 && this.s - dt <= 1.5) {
        this.blow(75);
        this.kick = 1;
        this.api.sfx.royal();
        this.api.sfx.bubbles(0.8);
        this.say('Elf: That is cheating');
      }
      this.calm = Math.min(100, this.calm + (ICE_HOLE.toast * dt) / 2);
      if (this.s > 3.1) {
        this.round++;
        this.nerve = 100;
        this.go('ready');
        this.say(`Round ${this.round + 1}. The breathing gets faster`);
      }
    } else if (this.state === 'rest') {
      this.calm = Math.min(70, this.calm + 32 * dt);
      if (this.s > 2.2) {
        this.nerve = Math.min(100, this.nerve + 25);
        this.go('ready');
        this.say('Again');
      }
    }
    this.kick = Math.max(0, this.kick - dt * 1.1);
    this.shock = Math.max(0, this.shock - dt * 1.3);
    this.tilt += ((this.state === 'drink' && this.s < 1.5 ? 1 : 0) - this.tilt) * Math.min(1, dt * 9);
    const k = this.tilt;
    const s = this.santa;
    const r = this.rival;
    const cold = 1 - this.calm / 100;
    const fear = 1 - (this.nerve + (2 - Math.min(2, this.round)) * 60) / 220;
    const lung = this.state === 'breathe' && !this.used ? Math.min(1, this.b / this.T) : 0;
    this.lung = this.lung + (lung - this.lung) * Math.min(1, dt * 8);
    const hand = vec3(-1.5 + k * 1.2, 3.1 + k * 0.15, 1.15 + k * 0.25);
    poseArm(this.right, vec3(-1.05, 2.35, 0.1), vec3(-1.75 + k * 0.5, 2.25 + k * 0.1, 0.85), hand);
    poseArm(this.other, vec3(1.05, 2.35, 0.1), vec3(1.3, 2.15, 0.95), vec3(0.55, 2.5, 1.5));
    this.beer.position.copy(hand).add(vec3(k * 0.12, 0.3 + k * 0.1, k * 0.1));
    this.beer.rotation.set(-k * 1.1, 0, k * 0.25);
    s.position.set(
      -1.35 + Math.sin(t * 47) * this.shock * 0.05,
      -3.15 + Math.sin(t * 1.4) * 0.05 + this.lung * 0.16 + this.kick * 0.25,
      0,
    );
    s.rotation.set(0, 0.12, Math.sin(t * 0.9) * 0.015 + this.kick * Math.sin(t * 26) * 0.03);
    this.belly.scale.setScalar(1 + this.lung * 0.12);
    this.head.rotation.set(
      0,
      -HALF_PI + 0.15 + Math.sin(t * 0.7) * 0.1 + (this.over ? 0.5 : 0),
      k * 0.28 + this.lung * 0.12 + this.shock * Math.sin(t * 40) * 0.06,
    );
    chillSkin(this.flesh, cold * 0.7);
    // the elf shakes harder and turns bluer for every breath Santa gets right, and in the end he leaves in a hurry
    const j = 0.012 + fear * 0.075;
    const o = this.over;
    const m = clamp(k, 0, 1);
    r.position.set(
      1.65 + Math.sin(t * 53) * j + (o ? Math.max(0, o - 0.45) * 6 : 0),
      -3.0 + Math.sin(t * 1.7 + 1) * 0.05 + (o ? Math.min(3.9, o * 9) + Math.abs(Math.sin(o * 9)) * 0.5 : 0),
      0.35 + (o ? -o * 1.1 : 0),
    );
    r.rotation.set(0, o > 0.4 ? 1.7 : -0.25, Math.sin(t * 61) * j * 0.6);
    this.face.rotation.set(Math.sin(t * 57) * j * 0.8, Math.sin(t * 0.8) * 0.25 * (1 - fear), 0);
    this.jaw.position.y = -Math.abs(Math.sin(t * 34)) * 0.1 * clamp(fear * 1.6, 0, 1);
    chillSkin(this.chill, clamp(fear * 1.05, 0, 1));
    const up = o ? 1 : 0;
    const lh = vec3(0.32, 2.35 + m * 0.25 + up * 1.3, 0.72);
    const rh = vec3(-0.3, 2.2 + up * 1.5, 0.66);
    poseArm(
      this.armA,
      vec3(-0.56, 2, 0),
      vec3(-0.75 - up * 0.3, 1.75 + up * 0.9, 0.5),
      vec3(up ? -0.9 : rh.x, rh.y, rh.z),
    );
    poseArm(
      this.armB,
      vec3(0.56, 2, 0),
      vec3(0.78 + up * 0.3, 1.8 + up * 0.9, 0.5),
      vec3(up ? 0.9 : lh.x, lh.y, lh.z),
    );
    this.his.visible = this.state === 'toast' || this.state === 'drink';
    this.his.scale.setScalar(0.8);
    this.his.position.copy(lh).add(vec3(0.1, 0.15, 0.2));
    this.his.rotation.set(-m * 0.9, 0, 0);
    this.elf.rotation.z = Math.sin(t * 2) * 0.03;
    this.spare.visible = this.state !== 'drink';
    this.rise(dt);
    const at = this.room.position;
    if (Math.random() < dt * (1 + fear * 14)) {
      this.puffs.add(
        at.x + 1.65 + randomBetween(-0.9, 0.9),
        at.y - 0.3,
        at.z + 0.35 + randomBetween(-0.7, 0.9),
        0,
        randomBetween(0.5, 1.2),
        0,
        0.4,
        0.06,
        0.14,
        '#cfe6ee',
      );
    }
    if (!o && Math.random() < dt * (1 + fear * 5)) {
      this.puffs.add(
        at.x + 1.75,
        at.y + 0.5,
        at.z + 1,
        randomBetween(0, 0.7),
        randomBetween(0.2, 0.6),
        randomBetween(0.4, 1),
        0.9,
        0.06,
        0.26,
        '#a9b8c0',
      );
    }
    this.lamp.intensity = 38 + Math.random() * 6;
    this.show();
    return this.over > 2.6 ? 'done' : '';
  }
  view(portrait: boolean): CameraView {
    const at = this.room.position;
    const k = portrait ? 1.6 : 1;
    const r = this.kick * 0.05;
    const o = Math.min(1, this.over);
    return [
      at.x + 0.5 + Math.sin(this.t * 0.25) * 0.35 + randomBetween(-r, r),
      at.y + 3.9 * k + randomBetween(-r, r),
      at.z + 8 * k,
      at.x + 0.1 + o * 0.5,
      at.y + 0.25 + o * 0.5,
      at.z - 0.2,
    ];
  }
}
