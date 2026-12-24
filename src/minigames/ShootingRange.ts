import * as THREE from 'three';
import { Minigame } from './Minigame';
import { RED_COLOR, WRAPPINGS, createSign, createTrap, parcelParts } from './shootingProps';
import {
  DARK_WOOD_COLOR,
  FUR_COLOR,
  LOG_COLOR,
  type Arm,
  addFrozenLake,
  addLantern,
  createArm,
  createElf,
  poseArm,
} from './props';
import { box, cylinder, matteMesh, sphere } from '../graphics/geometry';
import { pickRandom, randomBetween } from '../core/random';
import { HALF_PI, clamp, vec3 } from '../core/math';
import { SHOOTING } from '../config';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Spot } from './Minigame';
import { bySelector } from '../core/dom';
import type { CameraView } from '../core/types';
import type { Part } from '../graphics/geometry';

const HIT_REMARKS = [
  'Socks. Nobody will miss them',
  'That was a jigsaw. Now it is a harder one',
  'It did say fragile',
  'Batteries were included',
  'Santa has opened it for you',
  'That one rattled',
  'A sweater. Good shot',
  'It was the thought that counted',
];

const MISS_REMARKS = ['Delivered after all', 'It landed. Somebody will get it', 'The snow caught that one'];

/** An elf with a machine that throws parcels. */
interface Trap {
  g: THREE.Group;
  lever: THREE.Group;
  e: THREE.Group;
  /** -1 for the left side, 1 for the right. */
  s: number;
  kick: number;
}

interface FlyingParcel {
  m: THREE.Mesh;
  col: [paper: string, ribbon: string];
  v: THREE.Vector3;
  spin: THREE.Vector3;
  on: boolean;
}

export class ShootingRange extends Minigame {
  camera: THREE.PerspectiveCamera;
  line: HTMLElement;
  big: HTMLElement;
  cross: HTMLElement;
  shellBox: Element[];
  lamp!: THREE.PointLight;
  flash!: THREE.PointLight;
  traps!: Trap[];
  pool!: FlyingParcel[];
  santa!: THREE.Group;
  body!: THREE.Group;
  head!: THREE.Object3D;
  right!: Arm;
  left!: Arm;
  gun!: THREE.Group;
  muzzle!: THREE.Object3D;
  got = 0;
  shots = 0;
  shells = 0;
  load = 0;
  wait = 0;
  cx = 0;
  cy = 0;
  kick = 0;
  wave = 0;
  second = 0;
  side = 0;
  pit = 0;

  constructor(
    scene: THREE.Scene,
    world: World,
    puffs: Particles,
    head: THREE.Object3D,
    camera: THREE.PerspectiveCamera,
    api: GameContext,
  ) {
    super(scene, world, puffs, api, {
      legs: [
        [1, 0.22],
        [5, 0.22],
      ],
      reach: 30,
      hint: 'A shooting range. Fly over it to stop',
      ui: 'ammunta',
      model: createSign,
    });
    this.camera = camera;
    const q = (selector: string) => bySelector(this.ui, selector);
    this.line = q('.line');
    this.big = q('.big');
    this.cross = q('.cross');
    this.shellBox = [...q('.shells').children];
    this.build(head.clone(true));
  }
  mark(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, used: boolean) {
    ctx.fillStyle = '#06090b';
    ctx.beginPath();
    ctx.arc(x, y, 6.4 * unit, 0, 7);
    ctx.fill();
    ctx.strokeStyle = used ? '#5a583a' : '#f4ec4a';
    ctx.lineWidth = 1.7 * unit;
    ctx.beginPath();
    ctx.arc(x, y, 3.4 * unit, 0, 7);
    ctx.moveTo(x - 5.6 * unit, y);
    ctx.lineTo(x + 5.6 * unit, y);
    ctx.moveTo(x, y - 5.6 * unit);
    ctx.lineTo(x, y + 5.6 * unit);
    ctx.stroke();
  }
  build(head: THREE.Object3D) {
    const add = <T extends THREE.Object3D>(m: T) => this.add(m);
    addFrozenLake(add, 0);
    this.lamp = addLantern(add, -6.6, 2.4);
    this.flash = add(new THREE.PointLight('#ffd070', 0, 40, 1.1));
    this.traps = [-1, 1].map((s, i) => {
      const g = add(new THREE.Group());
      const t = createTrap();
      const lever = new THREE.Group();
      const e = createElf(i ? '#8a2a22' : '#2c6a44');
      lever.add(
        matteMesh(
          [box(0.24, 2.6, 0.24), '#8b9496', [0, 1.3, 0]],
          [box(1.1, 0.16, 1), DARK_WOOD_COLOR, [0, 2.5, 0]],
        ),
      );
      lever.position.set(0, 1, 0);
      e.position.set(s * 2.3, 0, 0.5);
      e.rotation.y = -s * 0.5;
      g.add(t, lever, e);
      return { g, lever, e, s, kick: 0 };
    });
    // presents that were missed end up here
    add(
      matteMesh(
        ...Array.from({ length: 9 }, (_, i): Part => {
          return [
            box(1.1, 0.8, 1),
            WRAPPINGS[i % 6][0],
            [randomBetween(-13, 13), 0.1, randomBetween(-24, -15)],
            [randomBetween(-0.4, 0.4), randomBetween(0, 3), randomBetween(-0.4, 0.4)],
          ];
        }),
        [box(3.4, 0.9, 1.3), LOG_COLOR, [3.6, 0.45, 3.4]],
        ...[0, 1, 2, 3].map((i): Part => [
          box(0.7, 0.5, 0.5),
          i % 2 ? '#a8281a' : '#d8a428',
          [2.5 + i * 0.72, 1.15, 3.4],
          [0, i * 0.3, 0],
        ]),
      ),
    );
    this.pool = Array.from({ length: 6 }, (_, i) => {
      const m = add(matteMesh(...parcelParts(WRAPPINGS[i])));
      m.visible = false;
      m.scale.setScalar(1.6);
      return { m, col: WRAPPINGS[i], v: vec3(0, 0, 0), spin: vec3(0, 0, 0), on: false };
    });
    // Santa from behind: he turns with the gun
    const s = (this.santa = add(new THREE.Group()));
    s.position.set(-3, 1.75, 4.1);
    s.rotation.y = Math.PI;
    s.scale.setScalar(0.92);
    s.add(
      matteMesh(
        ...[-1, 1].flatMap((k): Part[] => [
          [cylinder(0.46, 0.42, 1.4, 8), RED_COLOR, [k * 0.55, -0.75, 0]],
          [cylinder(0.46, 0.46, 0.2, 8), FUR_COLOR, [k * 0.55, -1.4, 0]],
          [box(0.6, 0.5, 1.05), '#15171a', [k * 0.57, -1.75, 0.2]],
        ]),
      ),
    );
    const b = (this.body = new THREE.Group());
    s.add(b);
    b.add(
      matteMesh(
        [sphere(1.25, 12, 9), RED_COLOR, [0, 1.1, 0], [0, 0, 0], [1.05, 1.12, 0.98]],
        [sphere(0.95), RED_COLOR, [0, 2.05, -0.05], [0, 0, 0], [1.2, 0.72, 0.85]],
        [cylinder(1.3, 1.24, 0.28, 12), '#15171a', [0, 0.72, 0.02]],
        [cylinder(1.2, 1.36, 0.32, 12), FUR_COLOR, [0, 0.1, 0]],
      ),
    );
    head.position.set(0, 2.6, 0.05);
    head.scale.setScalar(4.3);
    b.add((this.head = head));
    this.right = createArm(matteMesh, RED_COLOR, '#15171a');
    this.left = createArm(matteMesh, RED_COLOR, '#15171a');
    b.add(...this.right.parts, ...this.left.parts);
    const u = (this.gun = new THREE.Group());
    b.add(u);
    u.position.set(-0.62, 2.35, 0.7);
    u.add(
      matteMesh(
        [box(0.24, 0.5, 1.3), '#6a3d1c', [0, -0.16, -0.35], [0.18, 0, 0]],
        [box(0.26, 0.34, 0.7), '#7d868a', [0, 0.02, 0.45]],
        [cylinder(0.1, 0.1, 2.8, 7), '#2a3033', [-0.1, 0.1, 2], [HALF_PI, 0, 0]],
        [cylinder(0.1, 0.1, 2.8, 7), '#2a3033', [0.1, 0.1, 2], [HALF_PI, 0, 0]],
        [box(0.28, 0.22, 1), '#6a3d1c', [0, -0.1, 1.3]],
        [box(0.06, 0.1, 0.06), '#d9a236', [0, 0.24, 3.3]],
      ),
    );
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.1, 3.5);
    u.add(this.muzzle);
  }
  override enter(spot: Spot) {
    super.enter(spot);
    this.got = 0;
    this.shots = 0;
    this.shells = 2;
    this.load = 0;
    this.wait = 1.1;
    this.cx = 0;
    this.cy = 0.1;
    this.kick = 0;
    this.wave = 0;
    this.pool.forEach((p) => {
      p.on = p.m.visible = false;
    });
    this.say('Pull! Shoot the presents out of the air');
    document.body.classList.add('aiming');
    this.show();
  }
  override leave() {
    super.leave();
    document.body.classList.remove('aiming');
  }
  override aim(x: number, y: number) {
    this.cx = clamp(x, -0.98, 0.98);
    this.cy = clamp(y, -0.6, 0.96);
  }
  override steer(x: number, y: number, dt: number) {
    if (x || y) {
      this.aim(this.cx + (x * dt * 1.25) / Math.max(1, this.camera.aspect * 0.8), this.cy + y * dt * 1.25);
    }
  }
  throwOne(side: number) {
    const p = this.pool.find((p) => !p.on);
    const t = this.traps[side];
    if (!p) {
      return;
    }
    t.kick = 1;
    p.on = p.m.visible = true;
    p.m.position.copy(t.g.position).add(vec3(0, 3, 0));
    const wide = Math.abs(t.g.position.x);
    p.v.set(-t.s * randomBetween(0.5, 0.72) * wide, randomBetween(...SHOOTING.up), randomBetween(-4, -0.5));
    p.spin.set(randomBetween(-3, 3), randomBetween(-3, 3), randomBetween(-3, 3));
    this.api.sfx.fling();
  }
  override press() {
    if (!this.on || this.over || this.load > 0) {
      return;
    }
    this.shells--;
    this.shots++;
    this.kick = 1;
    this.api.sfx.shot();
    if (this.shells <= 0) {
      this.load = SHOOTING.reload;
    }
    const at = this.room.position;
    const m = this.muzzle.getWorldPosition(vec3(0, 0, 0));
    const d = this.ray();
    for (let i = 0; i < 12; i++) {
      this.puffs.add(
        m.x,
        m.y,
        m.z,
        d.x * randomBetween(2, 9) + randomBetween(-1, 1),
        d.y * randomBetween(2, 9) + randomBetween(-1, 1),
        d.z * randomBetween(2, 9),
        randomBetween(0.3, 1),
        0.25,
        0.8,
        pickRandom(['#ffd070', '#c9c2b4', '#8d8680']),
      );
    }
    for (let i = 0; i < 14; i++) {
      this.puffs.add(
        m.x,
        m.y,
        m.z,
        d.x * 60 + randomBetween(-3, 3),
        d.y * 60 + randomBetween(-3, 3),
        d.z * 60 + randomBetween(-3, 3),
        0.4,
        0.09,
        0.09,
        '#f4e8b0',
      );
    }
    // a shotgun is forgiving: everything within the ring is hit
    let hits = 0;
    const q = vec3(0, 0, 0);
    const asp = this.camera.aspect;
    for (const p of this.pool) {
      if (!p.on) {
        continue;
      }
      p.m.getWorldPosition(q);
      const far = q.distanceTo(this.camera.position);
      q.project(this.camera);
      const size = (0.95 * p.m.scale.x * 0.62) / (far * Math.tan((this.camera.fov * Math.PI) / 360));
      if (Math.hypot((q.x - this.cx) * asp, q.y - this.cy) > size + SHOOTING.spread) {
        continue;
      }
      hits++;
      this.open(p, at);
    }
    if (hits) {
      this.got = Math.min(SHOOTING.goal, this.got + hits);
      this.say(hits > 1 ? 'Two with one shot' : pickRandom(HIT_REMARKS));
      this.api.sfx.rip();
      if (this.got >= SHOOTING.goal) {
        this.over = 0.001;
        this.say('Ten out of ten. The elves are out of presents');
        this.api.sfx.cheer();
      }
    }
  }
  open(p: FlyingParcel, at: THREE.Vector3) {
    const o = p.m.position;
    const x = at.x + o.x;
    const y = at.y + o.y;
    const z = at.z + o.z;
    p.on = p.m.visible = false;
    for (let i = 0; i < 46; i++) {
      const a = randomBetween(0, 6.28);
      const e = randomBetween(-1, 1);
      const k = randomBetween(3, 13);
      this.puffs.add(
        x,
        y,
        z,
        Math.cos(a) * k,
        e * k + 3,
        Math.sin(a) * k,
        randomBetween(0.7, 1.7),
        randomBetween(0.2, 0.5),
        0.12,
        i % 4 ? p.col[i % 2] : pickRandom(['#ffd84a', '#efe6d8', '#ff8a2a']),
        9,
      );
    }
  }
  ray() {
    return vec3(this.cx, this.cy, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
  }
  show() {
    this.big.textContent = this.got + '/' + SHOOTING.goal;
    this.cross.style.left = (this.cx + 1) * 50 + '%';
    this.cross.style.top = (1 - this.cy) * 50 + '%';
    this.cross.classList.toggle('wait', this.load > 0);
    this.shellBox.forEach((e, i) => e.classList.toggle('off', i >= this.shells));
  }
  tick(dt: number) {
    const t = (this.t += dt);
    const narrow = this.camera.aspect < 1;
    const at = this.room.position;
    if (this.over) {
      this.over += dt;
    }
    if (this.load > 0 && (this.load -= dt) <= 0) {
      this.shells = 2;
      this.api.sfx.reload();
    }
    this.kick = Math.max(0, this.kick - dt * 4.5);
    for (const q of this.traps) {
      q.g.position.set(q.s * (narrow ? 5.2 : 11), 0, -9);
      q.kick = Math.max(0, q.kick - dt * 1.7);
      q.lever.rotation.z = q.s * (0.85 - 1.5 * Math.max(0, q.kick * 1.6 - 0.6));
      q.e.rotation.z = q.kick * Math.sin(t * 22) * 0.08;
      q.e.position.y = q.kick * 0.25;
    }
    let flying = 0;
    for (const p of this.pool) {
      if (!p.on) {
        continue;
      }
      flying++;
      p.v.y -= SHOOTING.gravity * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin.x * dt;
      p.m.rotation.y += p.spin.y * dt;
      p.m.rotation.z += p.spin.z * dt;
      if (p.m.position.y < 0.4) {
        p.on = p.m.visible = false;
        if (!this.over) {
          this.say(pickRandom(MISS_REMARKS));
        }
        this.api.sfx.plop();
        for (let i = 0; i < 16; i++) {
          this.puffs.add(
            at.x + p.m.position.x,
            at.y + 0.3,
            at.z + p.m.position.z,
            randomBetween(-3, 3),
            randomBetween(1, 5),
            randomBetween(-3, 3),
            0.8,
            0.3,
            0.1,
            '#dfeaf0',
            9,
          );
        }
      }
    }
    // singles first, then pairs, one from each side
    if (!this.over && !flying && (this.wait -= dt) <= 0) {
      this.wave++;
      this.wait = SHOOTING.gap;
      const s = (Math.random() * 2) | 0;
      this.throwOne(s);
      if (this.got >= 3) {
        this.second = 0.35;
        this.side = 1 - s;
      }
    }
    if (this.second > 0 && (this.second -= dt) <= 0 && !this.over) {
      this.throwOne(this.side);
    }
    // the gun follows the crosshair
    this.santa.updateMatrixWorld(true);
    const d = this.ray();
    const yaw = Math.atan2(-d.x, -d.z);
    const pit = Math.asin(d.y);
    this.body.rotation.y += (yaw * 0.95 - this.body.rotation.y) * Math.min(1, dt * 14);
    const low = this.over > 0.6 ? 0.9 : 0;
    this.pit = this.pit + (pit - low - this.pit) * Math.min(1, dt * 14);
    this.gun.rotation.x = -this.pit - this.kick * 0.22;
    this.gun.position.set(-0.62, 2.35 - low * 0.5, 0.7 - this.kick * 0.28);
    this.head.rotation.set(0, -HALF_PI, this.pit * 0.6);
    const e = this.gun.rotation.x;
    const P = (z: number, y: number) =>
      vec3(
        this.gun.position.x,
        this.gun.position.y - Math.sin(e) * z + y,
        this.gun.position.z + Math.cos(e) * z,
      );
    poseArm(this.right, vec3(-1.1, 2.15, -0.05), vec3(-1.5, 1.6, 0.3), P(0.15, -0.25));
    poseArm(this.left, vec3(1.05, 2.1, 0.05), vec3(0.85, 1.55, 1), P(1.35, -0.25));
    this.muzzle.getWorldPosition(this.flash.position).sub(this.room.position);
    this.flash.intensity = this.kick > 0.7 ? 260 : 0;
    if (Math.random() < dt * 12) {
      this.puffs.add(
        at.x + randomBetween(-14, 14),
        at.y + 13,
        at.z + randomBetween(-16, 3),
        randomBetween(-1, 0),
        -2.4,
        0,
        5,
        0.08,
        0.08,
        '#c8d6dc',
      );
    }
    this.lamp.intensity = 38 + Math.random() * 6;
    this.show();
    return this.over > 2.6 ? 'done' : '';
  }
  view(portrait: boolean): CameraView {
    const at = this.room.position;
    const r = this.kick * 0.06;
    return [
      at.x + 0.5 + randomBetween(-r, r),
      at.y + 4.6 + randomBetween(-r, r),
      at.z + (portrait ? 13.5 : 11),
      at.x + this.cx * 1.2,
      at.y + 6.3 + this.cy * 0.6,
      at.z - 9,
    ];
  }
}
