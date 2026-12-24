import * as THREE from 'three';
import {
  type Part,
  box,
  cone,
  cylinder,
  matteMesh,
  mergeParts,
  sphere,
  stretchBetween,
} from '../graphics/geometry';
import { HALF_PI, clamp, vec3 } from '../core/math';
import { type Arm, DARK_WOOD_COLOR, FUR_COLOR, LOG_COLOR, SKIN_COLOR, createBeam } from './props';
import { applyPs1Look, glowingMaterial } from '../graphics/ps1';
import { Minigame } from './Minigame';
import { SAUNA } from '../config';
import { randomBetween } from '../core/random';
import type { GameContext } from '../game/GameContext';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Spot } from './Minigame';
import type { CameraView, GroundPoint } from '../core/types';
import { byId } from '../core/dom';

const TEMPERATURE_REMARKS: [degrees: number, remark: string][] = [
  [100, 'A hundred degrees. A normal Thursday'],
  [160, 'The tourists have left'],
  [230, 'The elf would like to leave'],
  [300, 'The thermometer has stopped laughing'],
  [380, 'The birch whisk is on fire. Carry on'],
  [450, 'Something in the stove says your name'],
  [530, 'The walls are sweating. It is not resin'],
  [600, 'The stove is purring'],
];

export function createSaunaHut() {
  // a log sauna with a smoking chimney and a very warm window
  const P: Part[] = [];
  const W = '#6a3d22';
  for (let i = 0; i < 7; i++) {
    P.push(
      [cylinder(0.45, 0.45, 11, 6), i % 2 ? W : '#7a4a2a', [0, 0.5 + i * 0.8, 3.6], [0, 0, HALF_PI]],
      [cylinder(0.45, 0.45, 11, 6), i % 2 ? W : '#7a4a2a', [0, 0.5 + i * 0.8, -3.6], [0, 0, HALF_PI]],
      [cylinder(0.45, 0.45, 8, 6), i % 2 ? '#7a4a2a' : W, [4.8, 0.5 + i * 0.8, 0], [HALF_PI, 0, 0]],
      [cylinder(0.45, 0.45, 8, 6), i % 2 ? '#7a4a2a' : W, [-4.8, 0.5 + i * 0.8, 0], [HALF_PI, 0, 0]],
    );
  }
  for (const s of [-1, 1]) {
    P.push(
      [box(12.6, 0.5, 6), '#e6eef2', [0, 7.6, s * 2.4], [s * 0.55, 0, 0]],
      [new THREE.CylinderGeometry(3.9, 3.9, 0.3, 3), W, [s * 4.8, 7, 0], [0, 0, HALF_PI], [0.62, 1, 1.05]],
    );
  }
  P.push(
    [box(1.5, 4.4, 1.5), '#6d4a3c', [2.6, 9.6, -1.2]],
    [box(1.9, 3.6, 0.2), '#2f1c10', [-2.6, 2, 4.15]],
    [box(9, 0.3, 3), '#8a6a48', [0, 0.15, 6]],
    [box(5, 1.3, 0.25), '#e6dcc0', [0.6, 5.6, 4.25]],
  );
  const L: Part[] = [
    [box(2.2, 1.7, 0.2), '#ff7a28', [2.2, 2.9, 4.15]],
    [box(0.3, 2.8, 0.2), '#ff7a28', [-1.5, 1.9, 4.2]],
  ];
  [
    ['111', '100', '111', '001', '111'],
    ['111', '101', '111', '101', '101'],
    ['101', '101', '101', '101', '111'],
    ['101', '111', '111', '111', '101'],
    ['111', '101', '111', '101', '101'],
  ].forEach((G, i) =>
    G.forEach((r, y) =>
      [...r].forEach((b, x) => {
        if (b === '1') {
          L.push([box(0.2, 0.2, 0.1), '#a8291a', [-1.35 + i * 0.84 + x * 0.21, 6 - y * 0.2, 4.42]]);
        }
      }),
    ),
  );
  const g = new THREE.Group();
  const b = createBeam('#ff8a2a');
  g.add(matteMesh(...P), new THREE.Mesh(mergeParts(L), glowingMaterial), b);
  g.scale.setScalar(1.35);
  g.visible = false;
  g.userData.beam = b;
  return g;
}

type SaunaArm = Pick<Arm, 'a' | 'b' | 'h'> & { at: THREE.Vector3 };

export class Sauna extends Minigame {
  el: Record<'degrees' | 'swing' | 'zone' | 'mark' | 'steam' | 'heat', HTMLElement>;
  line: HTMLElement;
  temp: number;
  stoneMat!: THREE.MeshLambertMaterial;
  santa!: THREE.Group;
  skin!: THREE.MeshLambertMaterial;
  head!: THREE.Object3D;
  right!: SaunaArm;
  left!: SaunaArm;
  ladle!: THREE.Group;
  elf!: THREE.Group;
  whisk!: THREE.Group;
  lamp!: THREE.PointLight;
  fire!: THREE.PointLight;
  swing = 0;
  rest = 0;
  throwT = 0;
  tier = 0;
  sway = 0;
  throws = 0;
  hits = 0;
  gain = 0;
  hot = 0;
  // three of them: two between chimneys, one on the way home
  constructor(scene: THREE.Scene, world: World, puffs: Particles, head: THREE.Object3D, api: GameContext) {
    super(scene, world, puffs, api, {
      legs: [
        [1, 0.55],
        [3, 0.55],
        [6, 0.28],
      ],
      reach: SAUNA.reach,
      smoke: true,
      hint: 'A sauna. Fly over it to go in',
      ui: 'sauna',
      model: createSaunaHut,
    });
    this.el = {
      degrees: byId('degrees'),
      swing: byId('swing'),
      zone: byId('zone'),
      mark: byId('mark'),
      steam: byId('steam'),
      heat: byId('heat'),
    };
    this.line = this.el.steam;
    this.temp = SAUNA.start;
    this.build(head.clone(true));
  }
  override smoke(s: Spot, dt: number, gale: GroundPoint) {
    if (Math.random() < dt * 9) {
      this.puffs.add(
        s.x + Math.cos(s.a) * 3.5 - Math.sin(s.a) * 1.6,
        s.y + 16,
        s.z - Math.sin(s.a) * 3.5 - Math.cos(s.a) * 1.6,
        gale.x * 0.5,
        5,
        gale.z * 0.5,
        3.2,
        0.8,
        2.4,
        s.used ? '#4a4f52' : '#c9b8a8',
      );
    }
  }
  mark(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, used: boolean) {
    ctx.fillStyle = '#06090b';
    ctx.fillRect(x - 6 * unit, y - 5 * unit, 12 * unit, 11 * unit);
    ctx.fillStyle = used ? '#5a5048' : '#ff8a2a';
    ctx.beginPath();
    ctx.moveTo(x - 5 * unit, y);
    ctx.lineTo(x, y - 4 * unit);
    ctx.lineTo(x + 5 * unit, y);
    ctx.fill();
    ctx.fillRect(x - 3.6 * unit, y, 7.2 * unit, 4.6 * unit);
    ctx.fillStyle = '#06090b';
    ctx.fillRect(x - 1 * unit, y + 1.4 * unit, 2 * unit, 3.2 * unit);
  }
  /* ---------- inside ---------- */
  build(head: THREE.Object3D) {
    const add = <T extends THREE.Object3D>(m: T) => this.add(m);
    const P: Part[] = [];
    for (let i = 0; i < 13; i++) {
      const c = ['#9a6a40', '#8a5c36', '#a47548'][i % 3];
      P.push(
        [box(20, 0.92, 0.3), c, [0, 0.5 + i * 0.95, -4.2]],
        [box(0.3, 0.92, 14), c, [-9, 0.5 + i * 0.95, 2.8]],
        [box(0.3, 0.92, 14), c, [9.4, 0.5 + i * 0.95, 2.8]],
      );
    }
    for (let i = 0; i < 11; i++) {
      P.push(
        [box(1.7, 0.3, 16), i % 2 ? '#6e4a2c' : '#7a5432', [-9 + i * 1.85, -0.15, 3]],
        [box(1.7, 0.3, 16), '#7a5432', [-9 + i * 1.85, 12.2, 3]],
      );
    }
    for (const [y, z, d] of [
      [1.9, -0.2, 2.2],
      [3.9, -2.6, 2.6],
    ]) {
      for (let i = 0; i < 4; i++) {
        P.push([box(11, 0.28, d / 4 - 0.08), '#b98a58', [-3.4, y, z - d / 2 + ((i + 0.5) * d) / 4]]);
      }
      for (const x of [-8.4, -3.4, 1.7]) {
        P.push([box(0.4, y, 0.4), DARK_WOOD_COLOR, [x, y / 2, z]]);
      }
    }
    P.push(
      [box(2.7, 2.2, 0.1), '#1a2a3a', [4.8, 8.2, -4.02]],
      [box(3, 0.22, 0.2), DARK_WOOD_COLOR, [4.8, 9.35, -3.95]],
      [box(3, 0.22, 0.2), DARK_WOOD_COLOR, [4.8, 7.05, -3.95]],
      [box(0.2, 2.2, 0.2), DARK_WOOD_COLOR, [4.8, 8.2, -3.95]],
      [cylinder(0.75, 0.6, 0.9, 9), LOG_COLOR, [1.9, 0.5, 2.4]],
      [cylinder(0.78, 0.78, 0.1, 9), DARK_WOOD_COLOR, [1.9, 0.85, 2.4]],
      [cylinder(0.66, 0.66, 0.06, 9), '#5d8a9a', [1.9, 0.93, 2.4]],
    );
    add(matteMesh(...P));
    // the electric heater, its stones and the glow in them
    const K: Part[] = [
      [box(3.6, 3, 3), '#50575a', [5.4, 1.9, -0.4]],
      [box(3.8, 0.3, 3.2), '#2a2f32', [5.4, 3.4, -0.4]],
      [box(3.8, 0.4, 3.2), '#2a2f32', [5.4, 0.4, -0.4]],
      [box(0.5, 0.5, 0.15), '#c8281a', [4.5, 1.3, 1.15]],
      [box(0.5, 0.5, 0.15), '#d9a236', [5.3, 1.3, 1.15]],
      [box(1, 0.3, 0.12), '#e6e0d0', [6.3, 1.3, 1.15]],
    ];
    for (let i = 0; i < 6; i++) {
      K.push([box(0.12, 1.3, 0.1), '#2a2f32', [4.1 + i * 0.52, 2.5, 1.13]]);
    }
    add(matteMesh(...K));
    const S: Part[] = [];
    for (let i = 0; i < 30; i++) {
      S.push([
        new THREE.IcosahedronGeometry(randomBetween(0.36, 0.55), 0),
        ['#6a6460', '#575250', '#7a716a'][i % 3],
        [5.4 + randomBetween(-1.45, 1.45), 3.6 + randomBetween(0, 0.55), -0.4 + randomBetween(-1.15, 1.15)],
        [randomBetween(0, 3), randomBetween(0, 3), 0],
      ]);
    }
    this.stoneMat = applyPs1Look(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        emissive: '#ff3a10',
        emissiveIntensity: 0,
      }),
    );
    add(new THREE.Mesh(mergeParts(S), this.stoneMat));
    // Santa: hat, beard, towel
    const s = (this.santa = new THREE.Group());
    s.position.set(-2.2, 4.05, -2.3);
    s.rotation.y = 0.62;
    this.skin = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      emissive: '#ff2a10',
      emissiveIntensity: 0,
    });
    const sk = (...p: Part[]) => new THREE.Mesh(mergeParts(p), this.skin);
    s.add(
      sk(
        [sphere(1.2, 12, 9), SKIN_COLOR, [0, 1.35, 0], [0, 0, 0], [1.05, 1.1, 0.95]],
        [sphere(0.95), SKIN_COLOR, [0, 2.2, -0.1], [0, 0, 0], [1.2, 0.72, 0.8]],
        [sphere(0.09, 5, 4), '#c0604a', [-0.42, 2.2, 0.72]],
        [sphere(0.09, 5, 4), '#c0604a', [0.42, 2.2, 0.72]],
        [sphere(0.07, 5, 4), '#b0583f', [0, 1.25, 1.15]],
        ...[-1, 1].flatMap((q): Part[] => [
          [cylinder(0.42, 0.48, 1.4, 8), SKIN_COLOR, [q * 0.58, 0.5, 1.05], [HALF_PI, 0, 0]],
          [cylinder(0.3, 0.4, 1.9, 8), SKIN_COLOR, [q * 0.6, -0.5, 1.75], [-0.06, 0, 0]],
          [box(0.5, 0.28, 0.95), SKIN_COLOR, [q * 0.62, -1.5, 2.05]],
        ]),
      ),
      matteMesh(
        [cylinder(1.24, 1.12, 0.75, 12), '#e9ede8', [0, 0.55, 0.12]],
        [box(1.9, 0.3, 1.2), '#e9ede8', [0, 0.82, 0.95]],
        [box(1.95, 0.1, 0.16), '#2f62b8', [0, 0.98, 1.3]],
        [cylinder(0.55, 0.62, 0.22, 9), FUR_COLOR, [0, 2.78, -0.02], [0.1, 0, 0], [1, 1, 0.8]],
      ),
    );
    head.position.set(0, 2.72, 0);
    head.scale.setScalar(4.3);
    head.rotation.set(0, -HALF_PI, 0);
    s.add((this.head = head));
    const arm = () => {
      const a = sk([cylinder(0.27, 0.33, 1, 7), SKIN_COLOR]);
      const b = sk([cylinder(0.22, 0.27, 1, 7), SKIN_COLOR]);
      const h = sk([sphere(0.3, 7, 5), SKIN_COLOR]);
      s.add(a, b, h);
      return { a, b, h, at: vec3(0, 0, 0) };
    };
    this.right = arm();
    this.left = arm();
    this.hold(this.left, vec3(1.02, 2.2, 0), vec3(1.5, 1.35, 0.5), vec3(0.95, 1, 1.35));
    add(s);
    this.ladle = new THREE.Group();
    this.ladle.add(
      matteMesh(
        [cylinder(0.07, 0.07, 2.1, 5), LOG_COLOR, [0, 0, 1.05], [HALF_PI, 0, 0]],
        [cylinder(0.38, 0.28, 0.4, 8), '#b98a58', [0, 0, 2.3]],
      ),
    );
    s.add(this.ladle);
    // an elf with a birch whisk, doing his duty
    const e = (this.elf = new THREE.Group());
    e.position.set(-5.3, 4.05, -2.2);
    e.rotation.y = 1.15;
    e.add(
      sk(
        [cylinder(0.45, 0.5, 1.3, 8), SKIN_COLOR, [0, 1.6, 0]],
        [sphere(0.48), SKIN_COLOR, [0, 2.75, 0]],
        [cone(0.16, 0.6, 4), SKIN_COLOR, [-0.58, 2.8, 0], [0, 0, 1.3]],
        [cone(0.16, 0.6, 4), SKIN_COLOR, [0.58, 2.8, 0], [0, 0, -1.3]],
        [cylinder(0.18, 0.2, 1, 6), SKIN_COLOR, [-0.24, 0.45, 0]],
        [cylinder(0.18, 0.2, 1, 6), SKIN_COLOR, [0.24, 0.45, 0]],
      ),
      matteMesh(
        [cylinder(0.52, 0.56, 0.7, 8), '#3f7a52', [0, 1.05, 0]],
        [cone(0.46, 1.1, 8), '#2c6a44', [0, 3.55, -0.05], [-0.2, 0, 0]],
        [cylinder(0.48, 0.48, 0.16, 8), FUR_COLOR, [0, 3.1, 0]],
        [box(0.09, 0.12, 0.05), '#15171c', [-0.17, 2.85, 0.45]],
        [box(0.09, 0.12, 0.05), '#15171c', [0.17, 2.85, 0.45]],
        [sphere(0.12, 5, 4), '#d8604a', [0, 2.68, 0.5]],
      ),
    );
    this.whisk = new THREE.Group();
    const lv: Part[] = [[cylinder(0.1, 0.1, 0.8, 5), '#6a4a2a', [0, 0.3, 0]]];
    for (let i = 0; i < 26; i++) {
      lv.push([
        sphere(0.17, 4, 3),
        ['#3f7a34', '#55923f', '#2f5f2a'][i % 3],
        [randomBetween(-0.36, 0.36), randomBetween(0.8, 1.9), randomBetween(-0.3, 0.3)],
        [0, randomBetween(0, 3), 0],
        [1, 1.4, 0.5],
      ]);
    }
    this.whisk.add(matteMesh([cylinder(0.16, 0.18, 1, 6), SKIN_COLOR, [0, -0.35, 0]], ...lv));
    this.whisk.position.set(0.55, 2, 0.35);
    e.add(this.whisk);
    add(e);
    this.lamp = new THREE.PointLight('#ffb870', 26, 40, 1.1);
    this.lamp.position.set(-1, 10.5, 5);
    this.fire = new THREE.PointLight('#ff4a18', 8, 40, 1.1);
    this.fire.position.set(5.2, 5.2, 1.8);
    add(this.lamp);
    add(this.fire);
  }
  hold(o: SaunaArm, sh: THREE.Vector3, el: THREE.Vector3, ha: THREE.Vector3) {
    stretchBetween(o.a, sh, el);
    stretchBetween(o.b, el, ha);
    o.h.position.copy(ha);
    o.at.copy(ha);
  }
  override enter(spot: Spot) {
    super.enter(spot);
    this.temp = SAUNA.start;
    this.swing = 0;
    this.rest = 0.6;
    this.throwT = 9;
    this.tier = 0;
    this.sway = 0;
    this.throws = 0;
    this.hits = 0;
    this.say('Throw löyly when the marker is over the stones');
    this.show();
  }
  override leave() {
    super.leave();
    if (this.el) {
      this.el.heat.style.opacity = '0';
    }
  }
  override tense() {
    return this.temp > 380;
  }
  override press() {
    this.throw();
  }
  spread() {
    return SAUNA.zone * (1 - 0.35 * clamp((this.temp - 80) / 586, 0, 1));
  } // the good part of the bar gets a little narrower
  throw() {
    if (!this.on || this.over || this.rest > 0) {
      return;
    }
    const q = Math.abs(this.sway - 0.5);
    const z = this.spread() / 2;
    const gain = q < z * 0.4 ? SAUNA.best : q < z ? SAUNA.fine : q < z * 2 ? SAUNA.near : SAUNA.miss;
    this.rest = SAUNA.rest;
    this.throwT = 0;
    this.gain = gain;
    this.throws++;
    if (gain >= SAUNA.fine) {
      this.hits++;
    }
    this.api.sfx.ladle();
  }
  land() {
    const g = this.gain;
    const at = this.room.position;
    const good = g >= SAUNA.fine;
    this.temp = Math.max(60, this.temp + g);
    const say = (s: string) => this.say(s);
    if (good) {
      this.api.sfx.loyly(g === SAUNA.best ? 1 : 0.7);
      for (let i = 0; i < 70; i++) {
        this.puffs.add(
          at.x + 5.4 + randomBetween(-1.3, 1.3),
          at.y + 4.2,
          at.z - 0.4 + randomBetween(-1, 1),
          randomBetween(-3.5, 1),
          randomBetween(3, 8.5),
          randomBetween(-1, 2.5),
          randomBetween(1.2, 2.6),
          0.3,
          1.1,
          ['#d9d4cc', '#c4b8ac', '#e8e4dc'][i % 3],
        );
      }
      this.hot = 1;
      say(
        g === SAUNA.best
          ? 'Perfect löyly. ' +
              ['Hnnnngh', 'The stones sing', 'Good steam', 'That one had teeth'][(Math.random() * 4) | 0]
          : 'Good löyly',
      );
    } else if (g > 0) {
      this.api.sfx.loyly(0.25);
      say('Only a splash on the edge');
    } else {
      this.api.sfx.miss();
      say(
        ['On the floor. The elf is wet', 'That was the wall', 'You have watered the bench'][
          (Math.random() * 3) | 0
        ],
      );
    }
    const n = TEMPERATURE_REMARKS.filter(([d]) => this.temp >= d).length;
    if (n > this.tier) {
      this.tier = n;
      say(TEMPERATURE_REMARKS[n - 1][1]);
    }
    if (this.temp >= SAUNA.goal) {
      this.temp = SAUNA.goal;
      this.over = 0.001;
      say('666 degrees');
      this.api.sfx.hell();
    }
  }
  show() {
    const u = this.el;
    const z = this.spread();
    u.degrees.textContent = Math.round(this.temp) + '°';
    u.zone.style.left = 50 - z * 50 + '%';
    u.zone.style.width = z * 100 + '%';
    u.mark.style.left = this.sway * 100 + '%';
    u.swing.classList.toggle('wait', this.rest > 0 || !!this.over);
    u.heat.style.opacity = (clamp((this.temp - 90) / 576, 0, 1) * 0.62 + (this.over ? 0.3 : 0)).toFixed(2);
  }
  // Returns 'done' when 666 has been reached and enjoyed.
  tick(dt: number) {
    const t = (this.t += dt);
    const k = clamp((this.temp - 80) / 586, 0, 1);
    const at = this.room.position;
    if (this.over) {
      this.over += dt;
    } else {
      this.temp = Math.max(60, this.temp - (SAUNA.cool[0] + this.temp * SAUNA.cool[1]) * dt);
      this.rest = Math.max(0, this.rest - dt);
      if (!this.rest) {
        this.swing += dt / (SAUNA.period[0] + (SAUNA.period[1] - SAUNA.period[0]) * k);
      }
      this.sway = 0.5 - Math.cos(this.swing * 6.283) * 0.5;
    }
    const w = this.throwT;
    this.throwT += dt;
    if (w < 0.3 && this.throwT >= 0.3) {
      this.land();
    }
    const p = clamp(w / 0.3, 0, 1) - clamp((w - 0.5) / 0.4, 0, 1);
    const hand = vec3(-0.7 + p * 1.2, 1.5 + Math.sin(p * 3.1) * 0.9 + p * 0.75, 1.4 + p * 0.55);
    this.hold(this.right, vec3(-1.02, 2.2, 0), vec3(-1.35 + p * 0.9, 1.35 + p * 0.5, 0.7), hand);
    this.ladle.position.copy(hand);
    this.ladle.rotation.set(0.35 - p * 0.75, 0.25 + p * 0.3, 0);
    if (w < 0.34 && w > 0.12) {
      for (let i = 0; i < 3; i++) {
        this.puffs.add(
          at.x + 0.6 + w * 13 + randomBetween(-0.2, 0.2),
          at.y + 6.6 - Math.abs(w - 0.22) * 6,
          at.z + 0.3,
          6,
          0,
          -1,
          0.16,
          0.16,
          0.1,
          '#9fd0e0',
        );
      }
    }
    this.hot = Math.max(0, this.hot - dt * 0.7);
    this.santa.rotation.z = Math.sin(t * 1.1) * 0.03 - this.hot * 0.06;
    this.head.rotation.set(0, -HALF_PI + Math.sin(t * 0.6) * 0.15 - 0.1, this.hot * 0.25 + k * 0.1);
    this.skin.emissiveIntensity = k * 0.42;
    this.stoneMat.emissiveIntensity =
      0.1 + k * 1.1 + this.hot * 0.3 + (this.over ? 0.8 : 0) + Math.sin(t * 9) * 0.05;
    this.whisk.rotation.set(0, 0, -0.9 - Math.max(0, Math.sin(t * 5.2)) * 0.9);
    this.elf.rotation.z = Math.sin(t * 5.2) * 0.05;
    this.fire.intensity = 6 + k * 70 + this.hot * 14 + Math.random() * 4;
    this.lamp.intensity = 26 * (1 - k * 0.75) * (k > 0.6 && Math.random() < 0.06 ? 0.2 : 1);
    if (Math.random() < dt * (6 + k * 40)) {
      this.puffs.add(
        at.x + 5.4 + randomBetween(-1.4, 1.4),
        at.y + 4.2,
        at.z - 0.4 + randomBetween(-1, 1),
        randomBetween(-1, 0.5),
        randomBetween(1.5, 4),
        randomBetween(-0.3, 1),
        1.6,
        0.12 + k * 0.2,
        0.5,
        k > 0.75 && Math.random() < 0.5 ? '#ff7a2a' : '#8d8680',
      );
    }
    if (k > 0.85 && Math.random() < dt * 30) {
      this.puffs.add(
        at.x + randomBetween(-8, 8),
        at.y + 0.4,
        at.z + randomBetween(-3, 4),
        0,
        randomBetween(3, 7),
        0,
        1,
        0.3,
        0.05,
        ['#ff7a2a', '#ffb040', '#c8301a'][(Math.random() * 3) | 0],
      );
    }
    this.show();
    return this.over > 2.6 ? 'done' : '';
  }
  view(portrait: boolean): CameraView {
    const k = clamp((this.temp - 80) / 586, 0, 1);
    const s = this.over ? 0.12 : k * k * 0.035;
    const at = this.room.position;
    return [
      at.x + 0.8 + Math.sin(this.t * 0.3) * 0.5 + randomBetween(-s, s),
      at.y + 5.6 + randomBetween(-s, s),
      at.z + (portrait ? 17 : 11.4) - k * 1.2,
      at.x + 0.9,
      at.y + 4.5,
      at.z - 1,
    ];
  }
}
