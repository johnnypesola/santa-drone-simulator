import * as THREE from 'three';
import { Minigame } from './Minigame';
import { FISH_KINDS, JUNK_KINDS, RED_COLOR, createFish, createSign } from './fishingProps';
import { box, cylinder, matteMesh, mergeParts, sphere, stretchBetween } from '../graphics/geometry';
import {
  DARK_WOOD_COLOR,
  FUR_COLOR,
  LOG_COLOR,
  type AddToRoom,
  type Arm,
  addFrozenLake,
  addLantern,
  createArm,
  poseArm,
} from './props';
import { HALF_PI, clamp, vec3 } from '../core/math';
import { matteMaterial } from '../graphics/ps1';
import { pickRandom, randomBetween } from '../core/random';
import { FISHING } from '../config';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Spot } from './Minigame';
import { bySelector } from '../core/dom';
import type { CameraView } from '../core/types';
import type { Part } from '../graphics/geometry';

const HOLE_POSITION = [2.1, 1.5];

const PRAISE_REMARKS = [
  'A big one',
  'It looked at you on the way up',
  'Heavier than an elf',
  'It fought. You won',
  'It had plans for Christmas',
];

export class Fishing extends Minigame {
  line: HTMLElement;
  big: HTMLElement;
  bar: HTMLElement;
  box: HTMLElement;
  name: HTMLElement;
  depth: HTMLElement;
  fishes: THREE.Mesh[];
  junk: THREE.Mesh[];
  lamp!: THREE.PointLight;
  santa!: THREE.Group;
  head!: THREE.Object3D;
  right!: Arm;
  left!: Arm;
  rod!: THREE.Mesh[];
  cord!: THREE.Mesh;
  prize!: THREE.Group;
  shadow!: THREE.Mesh;
  deer!: THREE.Object3D;
  pile!: THREE.Group;
  got = 0;
  trash = 0;
  lost = 0;
  row = 0;
  down = false;
  pull = 0;
  bend = 0;
  deep = 0;
  state!: 'wait' | 'bite' | 'reel' | 'show' | 'miss';
  s = 0;
  T = 0;
  nib = 0;
  surging = 0;
  isJunk = false;
  depth0 = 0;
  phase = 0;
  nudge = 0;
  clickT = 0;

  constructor(
    scene: THREE.Scene,
    world: World,
    puffs: Particles,
    head: THREE.Object3D,
    deer: THREE.Object3D,
    api: GameContext,
  ) {
    super(scene, world, puffs, api, {
      legs: [
        [0, 0.55],
        [4, 0.5],
      ],
      onIce: true,
      reach: 30,
      hint: 'A fishing hole. Fly over it to stop',
      ui: 'pilkki',
      model: createSign,
    });
    const q = (selector: string) => bySelector(this.ui, selector);
    this.line = q('.line');
    this.big = q('.big');
    this.bar = q('.gas i');
    this.box = q('.gas');
    this.name = q('.gas span');
    this.depth = q('.depth');
    this.fishes = FISH_KINDS.map(createFish);
    this.junk = JUNK_KINDS.map(([, f]) => matteMesh(...f()));
    this.build(head.clone(true), deer.clone(true));
  }
  mark(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, used: boolean) {
    ctx.fillStyle = '#06090b';
    ctx.fillRect(x - 7.4 * unit, y - 4.6 * unit, 14.8 * unit, 9.2 * unit);
    ctx.fillStyle = used ? '#5a4a56' : '#ff7ac8';
    ctx.beginPath();
    ctx.ellipse(x - 1 * unit, y, 4.4 * unit, 2.7 * unit, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 2 * unit, y);
    ctx.lineTo(x + 6 * unit, y - 3 * unit);
    ctx.lineTo(x + 6 * unit, y + 3 * unit);
    ctx.fill();
  }
  build(head: THREE.Object3D, deer: THREE.Object3D) {
    const add = <T extends THREE.Object3D>(m: T) => this.add(m);
    const [hx, hz] = HOLE_POSITION;
    const inner = new THREE.Group();
    inner.position.set(hx, 0, hz);
    add(inner);
    const addToHole: AddToRoom = (m) => {
      inner.add(m);
      return m;
    };
    addFrozenLake(addToHole, 0.95);
    this.lamp = addLantern(add, -3.6, 2.6);
    add(
      matteMesh(
        [box(2, 1.5, 1.6), LOG_COLOR, [-1.3, 0.75, -0.4]],
        [box(2.1, 0.16, 1.7), DARK_WOOD_COLOR, [-1.3, 1.5, -0.4]],
        [cylinder(0.1, 0.1, 4.2, 5), '#c8281a', [5.4, 2, -2.4], [0, 0, 0.12]],
        ...[0, 1, 2, 3, 4].map((i): Part => [
          box(0.8, 0.1, 0.34),
          '#8b9496',
          [5.6 - i * 0.05, 0.4 + i * 0.34, -2.4],
          [0.35, i * 1.2, 0.12],
        ]),
        [box(1.1, 0.12, 0.12), DARK_WOOD_COLOR, [5.15, 4.1, -2.4]],
        [cylinder(0.24, 0.24, 0.9, 8), '#2f5a7a', [-2.9, 0.45, 0.9]],
        [cylinder(0.26, 0.26, 0.2, 8), '#c9d2d4', [-2.9, 0.95, 0.9]],
      ),
    );
    const s = (this.santa = new THREE.Group());
    s.position.set(-1.3, 1.6, -0.3);
    s.rotation.y = 0.62;
    add(s);
    s.add(
      matteMesh(
        [sphere(1.25, 12, 9), RED_COLOR, [0, 1.1, 0], [0, 0, 0], [1.05, 1.12, 0.98]],
        [sphere(0.95), RED_COLOR, [0, 2.05, -0.05], [0, 0, 0], [1.2, 0.72, 0.85]],
        [cylinder(1.3, 1.24, 0.28, 12), '#15171a', [0, 0.72, 0.02]],
        [box(0.5, 0.4, 0.14), '#d9a236', [0, 0.72, 1.24]],
        [box(0.26, 1.5, 0.12), FUR_COLOR, [0, 1.5, 1.14], [-0.12, 0, 0]],
        [cylinder(1.22, 1.34, 0.3, 12), FUR_COLOR, [0, 0.2, 0.05]],
        ...[-1, 1].flatMap((k): Part[] => [
          [cylinder(0.42, 0.48, 1.4, 8), RED_COLOR, [k * 0.58, 0.25, 1], [HALF_PI, 0, 0]],
          [cylinder(0.34, 0.4, 1.3, 8), RED_COLOR, [k * 0.6, -0.5, 1.7]],
          [cylinder(0.4, 0.4, 0.2, 8), FUR_COLOR, [k * 0.6, -0.95, 1.7]],
          [box(0.56, 0.5, 1.05), '#15171a', [k * 0.62, -1.35, 1.95]],
        ]),
      ),
    );
    head.position.set(0, 2.6, 0.05);
    head.scale.setScalar(4.3);
    s.add((this.head = head));
    const part = (...p: Part[]) => matteMesh(...p);
    this.right = createArm(part, RED_COLOR, '#15171a');
    this.left = createArm(part, RED_COLOR, '#15171a');
    s.add(...this.right.parts, ...this.left.parts);
    this.rod = [0, 1, 2].map((i) =>
      add(matteMesh([cylinder(0.05 - i * 0.012, 0.07 - i * 0.012, 1, 5), i ? '#e0b060' : LOG_COLOR])),
    );
    this.cord = add(new THREE.Mesh(mergeParts([[cylinder(0.022, 0.022, 1, 4), '#e8eef0']]), matteMaterial));
    this.prize = add(new THREE.Group());
    this.shadow = add(matteMesh([sphere(1, 8, 5), '#02080c', [0, 0, 0], [0, 0, 0], [1, 0.05, 0.5]]));
    this.shadow.position.set(hx, -0.38, hz);
    deer.position.set(6.2, 0, -5.4);
    deer.rotation.set(0, 3.7, 0);
    deer.scale.setScalar(2.3);
    add((this.deer = deer));
    this.pile = add(new THREE.Group());
  }
  override tense() {
    return this.state === 'reel' && !!this.surging;
  }
  override enter(spot: Spot) {
    super.enter(spot);
    this.got = 0;
    this.trash = 0;
    this.lost = 0;
    this.row = 0;
    this.down = false;
    this.pull = 0;
    this.bend = 0;
    this.deep = 0;
    this.pile.clear();
    this.prize.clear();
    this.drop();
    this.say('Wait for a bite, then strike');
    this.show();
  }
  drop() {
    this.state = 'wait';
    this.s = 0;
    this.down = false;
    this.T = randomBetween(...FISHING.wait);
    this.nib = randomBetween(0.3, 0.9);
    this.pull = 0;
    this.surging = 0;
    this.deep = 0;
    this.isJunk = this.row < 2 && Math.random() < FISHING.junk;
  }
  override press() {
    if (!this.on || this.over) {
      return;
    }
    if (this.state === 'wait') {
      if (this.s > 0.35) {
        this.say('Not yet. Wait until the bar says Strike');
        this.api.sfx.plop();
      }
    } else if (this.state === 'bite') {
      this.state = 'reel';
      this.s = 0;
      this.down = true;
      this.deep = this.depth0 = this.isJunk ? 50 : randomBetween(66, 80);
      this.pull = 8;
      this.phase = randomBetween(...FISHING.calm);
      this.surging = 0;
      this.api.sfx.strike();
      this.say(this.isJunk ? 'It is heavy, but it does not fight' : 'Hold to reel in. Let go when it pulls');
    } else if (this.state === 'reel') {
      this.down = true;
    }
  }
  override release() {
    this.down = false;
  }
  land() {
    this.state = 'show';
    this.s = 0;
    this.down = false;
    this.surging = 0;
    this.prize.clear();
    this.prize.rotation.set(0, 0, 0);
    let m: THREE.Mesh;
    this.api.sfx.splash();
    if (this.isJunk) {
      const i = (Math.random() * JUNK_KINDS.length) | 0;
      m = this.junk[i].clone();
      this.trash++;
      this.row++;
      this.say(JUNK_KINDS[i][0] + '. Does not count');
    } else {
      const last = this.got === FISHING.goal - 1;
      const i = last ? 0 : (Math.random() * FISH_KINDS.length) | 0;
      const kg = last ? randomBetween(18, 26) : randomBetween(4, 11);
      m = this.fishes[i].clone();
      m.scale.setScalar(last ? 1.75 : 0.85 + kg * 0.035);
      this.got++;
      this.row = 0;
      this.say(
        `A ${kg.toFixed(1)} kg ${FISH_KINDS[i][0]}. ` +
          (last ? 'That is dinner' : pickRandom(PRAISE_REMARKS)),
      );
      this.api.sfx.cheer();
    }
    m.userData.fish = !this.isJunk;
    this.prize.add(m);
    const at = this.room.position;
    for (let i = 0; i < 50; i++) {
      this.puffs.add(
        at.x + HOLE_POSITION[0] + randomBetween(-0.6, 0.6),
        at.y,
        at.z + HOLE_POSITION[1] + randomBetween(-0.6, 0.6),
        randomBetween(-3, 3),
        randomBetween(3, 9),
        randomBetween(-3, 3),
        0.9,
        0.2,
        0.1,
        pickRandom(['#9fd0e0', '#dff2f8', '#5f94a8']),
        14,
      );
    }
  }
  stow() {
    const m = this.prize.children[0];
    if (!m) {
      return;
    }
    const f = m.userData.fish;
    const n = f ? this.got - 1 : this.trash - 1;
    this.pile.add(m);
    if (f) {
      m.position.set(3.9 + (n % 3) * 0.9, 0.42 + ((n / 3) | 0) * 0.55, -0.6 - (n % 3) * 0.55);
      m.rotation.set(HALF_PI * 0.85, randomBetween(-0.4, 0.4), 0);
      m.scale.multiplyScalar(0.85);
    } else {
      m.position.set(-4.6 - (n % 3) * 1.1, 0.7, -0.6 - (n % 4) * 1.1);
      m.rotation.set(randomBetween(-0.3, 0.3), randomBetween(0, 3), randomBetween(-0.4, 0.4));
    }
  }
  show() {
    this.big.textContent = this.got + '/' + FISHING.goal;
    const r = this.state === 'reel';
    this.bar.style.width = (r ? this.pull : 0) + '%';
    this.box.classList.toggle('hot', r && (this.pull > 72 || this.surging > 0));
    this.name.textContent = r
      ? this.surging > 0
        ? 'Let go!'
        : 'Line tension'
      : this.state === 'bite'
        ? 'Strike!'
        : 'Line tension';
    this.box.classList.toggle('bite', this.state === 'bite');
    this.depth.textContent = r ? `${Math.ceil(this.deep / 5)} m of line left` : '';
  }
  tick(dt: number) {
    const t = (this.t += dt);
    const at = this.room.position;
    const [hx, hz] = HOLE_POSITION;
    this.s += dt;
    const jig = Math.sin(t * 2.2) * 0.06;
    let bend = 0;
    if (this.over) {
      this.over += dt;
    } else if (this.state === 'wait') {
      if ((this.nib -= dt) < 0 && this.s < this.T - 0.4) {
        this.nib = randomBetween(0.5, 1.5);
        this.nudge = 0.22;
        this.api.sfx.tick();
      }
      if (this.s > this.T) {
        this.state = 'bite';
        this.s = 0;
        this.api.sfx.bite();
      }
    } else if (this.state === 'bite') {
      bend = 0.75 + Math.sin(t * 38) * 0.15;
      if (this.s > FISHING.bite) {
        this.state = 'miss';
        this.s = 0;
        this.lost++;
        this.say(
          pickRandom([
            'Too slow. It took the bait and your pride',
            'Gone. The hole is laughing',
            'It has left',
          ]),
        );
      }
    } else if (this.state === 'reel') {
      if (!this.isJunk && (this.phase -= dt) < 0) {
        this.surging = this.surging > 0 ? 0 : 1;
        this.phase = this.surging ? randomBetween(...FISHING.surge) : randomBetween(...FISHING.calm);
        if (this.surging) {
          this.api.sfx.pull();
        }
      }
      if (this.down) {
        this.deep -= FISHING.reel * (this.surging ? 0.5 : 1) * dt;
        this.pull += (this.isJunk ? FISHING.junkUp : FISHING.up[this.surging ? 1 : 0]) * dt;
        if ((this.clickT -= dt) < 0) {
          this.clickT = 0.09;
          this.api.sfx.tick();
        }
      } else {
        this.pull = Math.max(8, this.pull - FISHING.ease * dt);
        if (this.surging) {
          this.deep = Math.min(this.depth0, this.deep + FISHING.back * dt);
        }
      }
      bend = 0.35 + this.pull / 110 + (this.surging ? Math.sin(t * 30) * 0.12 : 0);
      if (this.pull >= 100) {
        this.state = 'miss';
        this.s = 0;
        this.lost++;
        this.down = false;
        this.say(pickRandom(['The line snapped. It was this big', 'Snap. Let go when it pulls']));
        this.api.sfx.snap();
      } else if (this.deep <= 0) {
        this.land();
      }
    } else if (this.state === 'show') {
      if (this.s > 1.55) {
        this.stow();
        if (this.got >= FISHING.goal) {
          this.over = 0.001;
          this.say('Six big fish. The reindeer will eat well');
          this.api.sfx.full();
        } else {
          this.drop();
          this.say('Wait for a bite, then strike');
        }
      }
    } else if (this.state === 'miss' && this.s > 1.25) {
      this.drop();
    }
    this.nudge = Math.max(0, this.nudge - dt);
    if (this.nudge > 0) {
      bend += 0.22;
    }
    this.bend += (bend - this.bend) * Math.min(1, dt * 16);
    const show = this.state === 'show' && !this.over ? clamp(this.s / 0.35, 0, 1) : 0;
    const b = this.bend;
    // the rod is three pieces that sag towards the hole; the line runs from its tip
    const lift = show * 1.5 + (this.state === 'reel' ? 0.35 : 0) + jig;
    const A = vec3(0.15, 3.05 + lift * 0.35, 1.35);
    const T = vec3(hx - 0.1, 3.9 + lift - b * 1.15, hz - 0.05);
    const m1 = A.clone()
      .lerp(T, 0.36)
      .add(vec3(0, 0.28 + b * 0.55, 0));
    const m2 = A.clone()
      .lerp(T, 0.72)
      .add(vec3(0, 0.24 + b * 0.5, 0));
    stretchBetween(this.rod[0], A, m1);
    stretchBetween(this.rod[1], m1, m2);
    stretchBetween(this.rod[2], m2, T);
    const end = vec3(hx, show ? 3 - show * 0.2 : -0.4, hz);
    stretchBetween(this.cord, T, end);
    const S = this.santa;
    S.updateMatrix();
    const inv = S.matrix.clone().invert();
    const hand = A.clone().applyMatrix4(inv);
    const wind = this.state === 'reel' && this.down ? t * 16 : 0;
    const hand2 = A.clone()
      .add(vec3(0.25 + Math.cos(wind) * 0.2, -0.25 + Math.sin(wind) * 0.2, 0.1))
      .applyMatrix4(inv);
    poseArm(this.right, vec3(-1.05, 2.1, 0), vec3(-1.15, 1.35, 0.95), hand);
    poseArm(this.left, vec3(1.05, 2.1, 0), vec3(1.3, 1.4, 0.8), hand2);
    this.head.rotation.set(
      0,
      -HALF_PI + 0.15 + Math.sin(t * 0.5) * 0.1,
      -0.18 - (this.state === 'wait' ? Math.sin(t * 0.9) * 0.05 : 0) + show * 0.3,
    );
    S.rotation.x = -b * 0.07 + (this.surging ? 0.06 : 0);
    this.shadow.visible = this.state === 'reel' || this.state === 'bite';
    this.shadow.scale.setScalar(this.state === 'reel' ? clamp(1 - this.deep / 110, 0.2, 0.9) : 0.3);
    this.shadow.rotation.y = t * 3;
    this.prize.visible = !!show;
    this.prize.position.set(hx - show * 0.3, 1.2 + show * 1.4 + Math.sin(this.s * 9) * 0.06, hz + show * 1.2);
    this.prize.rotation.set(
      0,
      Math.sin(this.s * 3) * 0.5 - 0.2,
      this.isJunk ? 0.1 : 0.25 + Math.sin(this.s * 22) * 0.12 * (this.isJunk ? 0 : 1),
    );
    this.deer.rotation.z = Math.sin(t * 0.8) * 0.02;
    if (Math.random() < dt * 2.5) {
      this.puffs.add(
        at.x - 0.5,
        at.y + 4.1,
        at.z + 0.7,
        randomBetween(0.1, 0.5),
        0.8,
        randomBetween(0, 0.6),
        1.6,
        0.12,
        0.55,
        '#8f9ea6',
      );
    }
    if (this.state === 'reel' && Math.random() < dt * 14) {
      this.puffs.add(
        at.x + hx + randomBetween(-0.6, 0.6),
        at.y - 0.2,
        at.z + hz + randomBetween(-0.6, 0.6),
        randomBetween(-1, 1),
        randomBetween(1, 3),
        randomBetween(-1, 1),
        0.5,
        0.12,
        0.05,
        '#9fd0e0',
        9,
      );
    }
    if (Math.random() < dt * 14) {
      this.puffs.add(
        at.x + randomBetween(-9, 9),
        at.y + 9,
        at.z + randomBetween(-8, 5),
        randomBetween(-1, 0),
        -2.2,
        0,
        4,
        0.07,
        0.07,
        '#c8d6dc',
      );
    }
    this.lamp.intensity = 38 + Math.random() * 6;
    this.show();
    return this.over > 2.6 ? 'done' : '';
  }
  view(portrait: boolean): CameraView {
    const at = this.room.position;
    const k = portrait ? 1.55 : 1;
    const s = this.surging && this.down ? 0.04 : 0;
    return [
      at.x + 2 + Math.sin(this.t * 0.22) * 0.5 + randomBetween(-s, s),
      at.y + 4.6 * k + randomBetween(-s, s),
      at.z + 10.4 * k,
      at.x + 0.7,
      at.y + 2.5,
      at.z - 0.5,
    ];
  }
}
