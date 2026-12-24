import * as THREE from 'three';
import { applyPs1Look, glowingMaterial } from '../graphics/ps1';
import { speckledTexture } from '../graphics/textures';
import { HALF_PI, easeInOut, vec3 } from '../core/math';
import {
  type Part,
  type Triple,
  box,
  cone,
  cylinder,
  matteMesh,
  mergeParts,
  sphere,
  stretchBetween,
} from '../graphics/geometry';
import {
  FUR_COLOR,
  GOLD_COLOR,
  RED_COLOR,
  SKIN_COLOR,
  WOOD_COLOR,
  createCourtElf,
  createPalmLeaf,
} from './throneProps';
import { randomBetween } from '../core/random';
import type { CameraView } from '../core/types';
import type { Particles } from '../graphics/Particles';
import type { SoundEffects } from '../audio/soundEffects';

export class Throne {
  g: THREE.Group;
  t: number;
  next: number;
  fart: number;
  farts: number;
  santa: THREE.Group;
  feet: THREE.Group[];
  head: THREE.Object3D;
  arm: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  fore: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  cuff: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  fist: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  mug: THREE.Group;
  nails: {
    e: THREE.Object3D;
    tool: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    s: number;
  }[];
  fans: { e: THREE.Object3D; l: THREE.Group; s: number }[];
  court: { e: THREE.Object3D; k: number }[];
  wife: THREE.Group;
  wifeHead: THREE.Group;
  needles: THREE.Group[];
  sock: THREE.Group;
  flames: THREE.Object3D;
  lamps: THREE.PointLight[];
  sip = false;
  flap = 0;

  constructor(head: THREE.Object3D) {
    const g = (this.g = new THREE.Group());
    const add = (m: THREE.Object3D) => {
      g.add(m);
      return m;
    };
    this.t = 0;
    this.next = 4.2;
    this.fart = 0;
    this.farts = 0;
    /* the hall */
    const stone = (c: string, b: string[]) =>
      applyPs1Look(new THREE.MeshLambertMaterial({ map: speckledTexture(c, b, 32, 420) }));
    const wallM = stone('#4b3a30', ['#5a463a', '#3c2e26', '#463630']);
    const floorM = stone('#54443a', ['#604f44', '#463830']);
    wallM.map?.repeat.set(9, 5);
    floorM.map?.repeat.set(10, 10);
    const wall = (w: number, h: number, x: number, y: number, z: number, ry: number, m = wallM, rx = 0) => {
      const q = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m));
      q.position.set(x, y, z);
      q.rotation.set(rx, ry, 0);
    };
    wall(44, 24, 0, 12, -8, 0);
    wall(40, 24, -19, 12, 10, HALF_PI);
    wall(40, 24, 19, 12, 10, -HALF_PI);
    wall(44, 44, 0, 0, 10, 0, floorM, -HALF_PI);
    wall(44, 44, 0, 22, 10, 0, floorM, HALF_PI);
    const H: Part[] = [];
    for (const x of [-17, -11, 11, 17]) {
      for (let i = 0; i < 11; i++) {
        H.push([cylinder(0.95, 0.95, 2, 9), i % 2 ? '#d8d2c2' : '#8f1d1a', [x, 1 + i * 2, -6.4]]);
      }
    }
    for (let z = -5; z < 22; z += 6) {
      H.push([box(40, 1, 1), WOOD_COLOR, [0, 20.5, z]]);
    }
    for (const x of [-7.6, 7.6]) {
      H.push(
        [box(4, 10, 0.15), '#7a1614', [x, 12.6, -7.7]],
        [cone(2.83, 2, 4), '#7a1614', [x, 6.6, -7.7], [Math.PI, HALF_PI / 2, 0], [1, 1, 0.04]],
        [box(4.2, 0.3, 0.3), GOLD_COLOR, [x, 17.6, -7.5]],
      );
      for (let i = 0; i < 3; i++) {
        H.push([box(2.8, 0.28, 0.1), FUR_COLOR, [x, 13, -7.55], [0, 0, (i * Math.PI) / 3]]);
      }
    }
    H.push(
      [box(6, 0.06, 22), '#7a1614', [0, 0.05, 12]],
      [box(0.3, 0.08, 22), GOLD_COLOR, [-2.9, 0.06, 12]],
      [box(0.3, 0.08, 22), GOLD_COLOR, [2.9, 0.06, 12]],
    );
    for (const [w, y, d] of [
      [17, 0.3, 9],
      [14.6, 0.8, 7.4],
      [12.4, 1.3, 6],
    ]) {
      H.push(
        [box(w, 0.5, d), y > 1 ? '#7a1614' : '#6a594c', [0, y, d / 2 - 4.4]],
        [box(w + 0.1, 0.1, 0.1), GOLD_COLOR, [0, y + 0.22, d - 4.4]],
      );
    }
    add(matteMesh(...H));
    /* the throne */
    const T: Part[] = [
      [box(4.6, 1.5, 3.6), GOLD_COLOR, [0, 2.3, -0.6]],
      [box(4, 0.5, 3.4), RED_COLOR, [0, 3.2, -0.5]],
      [box(4.4, 7.4, 0.6), GOLD_COLOR, [0, 6.6, -2.3]],
      [box(3.5, 6.2, 0.3), RED_COLOR, [0, 6.6, -1.95]],
      [cylinder(2.2, 2.2, 0.6, 14), GOLD_COLOR, [0, 10.3, -2.3], [HALF_PI, 0, 0]],
      [cylinder(1.7, 1.7, 0.7, 14), RED_COLOR, [0, 10.3, -2.25], [HALF_PI, 0, 0]],
      [new THREE.OctahedronGeometry(1), '#ffdf6a', [0, 13.3, -2.2], [0, 0, 0], [1, 1.3, 0.5]],
    ];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        T.push([
          cylinder(0.36, 0.36, 1.1, 8),
          i % 2 ? FUR_COLOR : '#b3211c',
          [s * 2.45, 2.1 + i * 1.1, -2.2],
        ]);
      }
      T.push(
        [sphere(0.6), GOLD_COLOR, [s * 2.45, 11.2, -2.2]],
        [box(0.8, 0.5, 3.2), GOLD_COLOR, [s * 2.2, 4.9, -0.4]],
        [box(0.5, 1.7, 0.5), GOLD_COLOR, [s * 2.2, 3.9, 0.9]],
        [sphere(0.5), GOLD_COLOR, [s * 2.2, 5, 1.3]],
      );
      for (const [a, b, r, l] of [
        [1.4, 12.1, -0.9, 2.6],
        [2.7, 13.2, -0.2, 1.6],
        [1.9, 13, 0.2, 1.3],
        [3, 12.5, -1.3, 1.2],
      ]) {
        T.push([box(0.26, l, 0.26), '#cdb48a', [s * a, b, -2.3], [0, 0, s * r]]);
      }
    }
    add(matteMesh(...T));
    /* Santa */
    const S = (this.santa = new THREE.Group());
    S.add(
      matteMesh(
        [sphere(1.75, 12, 9), RED_COLOR, [0, 5.1, 0.1], [0, 0, 0], [1.08, 1.05, 0.95]],
        [sphere(1.25), RED_COLOR, [0, 6.3, -0.2], [0, 0, 0], [1.25, 0.8, 0.85]],
        [cylinder(1.86, 1.86, 0.42, 14), '#1c1c26', [0, 4.6, 0.1], [0, 0, 0], [1, 1, 0.95]],
        [box(0.75, 0.62, 0.2), GOLD_COLOR, [0, 4.6, 1.85]],
        [box(0.34, 2.2, 0.3), FUR_COLOR, [0, 5.8, 1.42], [-0.28, 0, 0]],
        [cylinder(0.95, 1.15, 0.4, 10), FUR_COLOR, [0, 7, -0.05]],
        ...[-1, 1].flatMap((s): Part[] => [
          [cylinder(0.62, 0.72, 2.2, 8), RED_COLOR, [s * 0.85, 3.85, 1.3], [HALF_PI, 0, 0]],
          [sphere(0.66), RED_COLOR, [s * 0.85, 3.8, 2.4]],
          [cylinder(0.5, 0.6, 1.3, 8), RED_COLOR, [s * 0.85, 3.3, 2.75], [-0.42, 0, 0]],
          [cylinder(0.58, 0.58, 0.32, 8), FUR_COLOR, [s * 0.85, 2.8, 2.95], [-0.42, 0, 0]],
          [cylinder(0.27, 0.3, 1.25, 7), SKIN_COLOR, [s * 0.85, 2.5, 3.45], [-1.15, 0, 0]],
        ]),
      ),
    );
    this.feet = [-1, 1].map((s) => {
      const f = new THREE.Group();
      f.add(
        matteMesh(
          ...[0, 1, 2, 3].map((i): Part => [
            box(0.045, 0.3, 0.1),
            '#7a4028',
            [-s * (0.235 - i * 0.15), 0.84, 0.28],
          ]),
        ),
      );
      f.position.set(s * 0.85, 2.35, 4.05);
      f.scale.setScalar(1.12);
      f.add(
        matteMesh(
          [box(0.72, 1.15, 0.4), SKIN_COLOR, [0, 0.35, 0.1]],
          ...[0, 1, 2, 3, 4].flatMap((i): Part[] => {
            const a = s * (0.32 - i * 0.155);
            const r = i ? 0.135 - i * 0.008 : 0.22;
            const y = 1.06 - i * 0.05;
            return [
              [sphere(r, 6, 5), SKIN_COLOR, [-a, y, 0.24]],
              [box(r * 1.1, r * 0.9, 0.06), '#c8281a', [-a, y + r * 0.5, 0.24 + r * 0.85], [-0.5, 0, 0]],
            ];
          }),
        ),
      );
      f.rotation.x = -0.18;
      S.add(f);
      return f;
    });
    this.head = head;
    head.position.set(0, 7.05, 0.05);
    head.scale.setScalar(6.2);
    head.rotation.set(0, -HALF_PI, 0);
    S.add(head);
    S.add(
      (this.arm = matteMesh([cylinder(0.42, 0.5, 1, 8), RED_COLOR])),
      (this.fore = matteMesh([cylinder(0.36, 0.42, 1, 8), RED_COLOR])),
      (this.cuff = matteMesh([sphere(0.48, 8, 5), FUR_COLOR])),
      (this.fist = matteMesh([sphere(0.42, 8, 6), '#24242e'])),
    );
    const l1 = matteMesh([cylinder(0.42, 0.5, 1, 8), RED_COLOR]);
    const l2 = matteMesh([cylinder(0.36, 0.42, 1, 8), RED_COLOR]);
    stretchBetween(l1, vec3(1.45, 6.3, -0.1), vec3(2.35, 5.3, 0.1));
    stretchBetween(l2, vec3(2.35, 5.3, 0.1), vec3(2.2, 5.4, 1.3));
    S.add(
      l1,
      l2,
      matteMesh(
        [sphere(0.42), '#24242e', [2.2, 5.45, 1.5]],
        [cylinder(0.5, 0.5, 0.3, 8), FUR_COLOR, [2.2, 5.4, 1.15], [HALF_PI, 0, 0]],
      ),
    );
    const mug = (this.mug = new THREE.Group());
    mug.add(
      matteMesh(
        [cylinder(0.52, 0.42, 1.35, 10), '#8a4a20', [0, 0.1, 0]],
        [cylinder(0.55, 0.52, 0.36, 10), '#f4ead6', [0, 0.9, 0]],
        [sphere(0.26, 6, 5), '#fffaf0', [0.18, 1.12, 0.1]],
        [sphere(0.22, 6, 5), '#fffaf0', [-0.2, 1.1, 0.12]],
        [new THREE.TorusGeometry(0.36, 0.08, 5, 9), '#aebcc0', [-0.58, 0.12, 0]],
      ),
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.46, 1.75, 10, 1, true).translate(0, 0.2, 0),
        new THREE.MeshLambertMaterial({
          color: '#dff0f4',
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    S.add(mug);
    add(S);
    add(
      matteMesh([box(3.4, 0.55, 1.5), '#6d4a28', [0, 1.75, 4]], [box(3.2, 0.3, 1.4), '#7a3f78', [0, 2.1, 4]]),
    );
    /* staff */
    const put = (m: THREE.Object3D, x: number, y: number, z: number, ry: number, s = 1) => {
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.scale.setScalar(s);
      return add(m);
    };
    const green = '#2c6a44';
    this.nails = [-1, 1].map((s) => {
      const e = put(createCourtElf(s < 0 ? green : RED_COLOR, 'kneel'), s * 2.75, 1.05, 5, -s * 1.75, 1.05);
      const tool = matteMesh(
        s < 0
          ? [box(0.1, 0.1, 0.9), '#d8d2c2', [0, 0, 0.35]]
          : [cylinder(0.05, 0.05, 0.5, 5), '#15171c', [0, 0, 0.3], [HALF_PI, 0, 0]],
        s < 0
          ? [box(0.14, 0.05, 0.5), '#c98a9a', [0, 0, 0.5]]
          : [box(0.1, 0.1, 0.16), '#c8281a', [0, 0, 0.6]],
      );
      e.userData.top.add(tool);
      return { e, tool, s };
    });
    add(
      matteMesh(
        [cylinder(0.55, 0.45, 0.55, 9), '#8fa4aa', [3.7, 1.3, 5.6]],
        [cylinder(0.5, 0.5, 0.06, 9), '#cfe8ee', [3.7, 1.58, 5.6]],
        [box(0.9, 0.16, 0.6), '#e6e0d0', [-3.8, 1.2, 5.7], [0, 0.4, 0]],
        [cylinder(0.12, 0.14, 0.34, 6), '#c8281a', [-3.5, 1.4, 5.6]],
        [cylinder(0.12, 0.14, 0.34, 6), '#7a3f78', [-3.9, 1.4, 5.8]],
      ),
    );
    this.fans = [-1, 1].map((s) => {
      const e = put(createCourtElf(s < 0 ? RED_COLOR : green), s * 4.6, 1.55, 0.2, -s * 0.9, 1.35);
      const l = createPalmLeaf();
      l.position.set(s * 3.9, 4.1, 0.75);
      add(l);
      e.userData.reach(0, -0.25, 1.3, 0.75);
      e.userData.reach(1, 0.25, 0.9, 0.75);
      return { e, l, s };
    });
    this.court = [
      [-4.6, 8.4],
      [3.9, 9.4],
      [-6.6, 7],
      [9.9, 7.6],
      [-5.6, 11],
      [-8.6, 9.4],
    ].map(([x, z], i) => {
      const e = put(
        createCourtElf(i % 2 ? green : RED_COLOR, 'kneel'),
        x,
        0.02,
        z,
        Math.PI - Math.atan2(x, z) * 0.7,
        1.12,
      );
      return { e, k: i * 0.8 };
    });
    /* Mommy Santa, knitting */
    const w = (this.wife = new THREE.Group());
    const D = '#7d2430';
    w.add(
      matteMesh(
        [box(2.8, 0.5, 2.4), WOOD_COLOR, [0, 1.3, 0]],
        [box(2.8, 4.6, 0.4), WOOD_COLOR, [0, 3.2, -1.2]],
        [box(2.3, 3.8, 0.25), '#3f6a52', [0, 3.3, -0.95]],
        [box(0.35, 0.35, 2.4), WOOD_COLOR, [-1.35, 2.5, 0]],
        [box(0.35, 0.35, 2.4), WOOD_COLOR, [1.35, 2.5, 0]],
        [cone(1.5, 2.6, 10), D, [0, 1.35, 1], [0.12, 0, 0]],
        [sphere(1.02), D, [0, 2.6, 0.05], [0, 0, 0], [1, 1.15, 0.85]],
        [box(1.3, 1.5, 0.12), FUR_COLOR, [0, 1.8, 1.05], [-0.35, 0, 0]],
        [cylinder(0.5, 0.62, 0.3, 9), FUR_COLOR, [0, 3.62, 0]],
        [box(0.4, 0.3, 0.7), '#2a1c16', [-0.4, 0.15, 1.9]],
        [box(0.4, 0.3, 0.7), '#2a1c16', [0.4, 0.15, 1.9]],
      ),
    );
    const wh = (this.wifeHead = new THREE.Group());
    wh.position.set(0, 3.7, 0.05);
    wh.add(
      matteMesh(
        [sphere(0.68), SKIN_COLOR, [0, 0.5, 0]],
        [sphere(0.76), '#e9e6de', [0, 0.68, -0.16]],
        [sphere(0.42), '#e9e6de', [0, 1.45, -0.2]],
        [sphere(0.13, 6, 4), '#d8604a', [0, 0.42, 0.68]],
        [sphere(0.14, 6, 4), '#d8705a', [-0.36, 0.34, 0.55]],
        [sphere(0.14, 6, 4), '#d8705a', [0.36, 0.34, 0.55]],
        [box(0.42, 0.06, 0.06), '#b3322a', [0, 0.18, 0.64]],
        ...[-1, 1].flatMap((s): Part[] => [
          [new THREE.TorusGeometry(0.19, 0.035, 5, 10), GOLD_COLOR, [s * 0.24, 0.58, 0.66]],
          [box(0.09, 0.1, 0.05), '#15171c', [s * 0.24, 0.56, 0.65]],
        ]),
      ),
    );
    w.add(wh);
    this.needles = [-1, 1].map((s) => {
      const n = new THREE.Group();
      n.add(
        matteMesh(
          [cylinder(0.035, 0.035, 1.9, 5), '#e8e2d2', [0, 0.3, 0]],
          [sphere(0.09, 5, 4), RED_COLOR, [0, -0.65, 0]],
          [sphere(0.22, 7, 5), SKIN_COLOR, [0, -0.2, 0]],
        ),
      );
      n.position.set(s * 0.42, 2.75, 1.35);
      w.add(n);
      const a = matteMesh([cylinder(0.22, 0.27, 1, 7), D]);
      stretchBetween(a, vec3(s * 0.85, 3.2, 0.1), vec3(s * 0.5, 2.6, 1.2));
      w.add(a);
      return n;
    });
    this.sock = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      this.sock.add(
        matteMesh([cylinder(0.3, 0.3, 0.23, 8), i % 2 ? FUR_COLOR : '#b3211c', [0, -0.12 - i * 0.22, 0]]),
      );
    }
    this.sock.add(matteMesh([box(0.5, 0.36, 0.95), '#2c6a44', [0, -1.5, 0.25]]));
    this.sock.position.set(0, 2.85, 1.5);
    w.add(this.sock);
    w.add(
      matteMesh(
        [cylinder(0.8, 0.6, 0.7, 9), '#8a6238', [1.9, 0.35, 1.3]],
        [sphere(0.4), '#b3211c', [1.7, 0.85, 1.3]],
        [sphere(0.36), FUR_COLOR, [2.2, 0.8, 1.1]],
        [sphere(0.34), '#2c6a44', [1.95, 0.85, 1.7]],
        [box(0.3, 1, 0.2), '#b3211c', [2.75, 0.5, 1.6], [0, 0, 0.1]],
        [box(0.55, 0.28, 0.22), FUR_COLOR, [2.9, 0.1, 1.6]],
      ),
    );
    put(w, 8.1, 0.55, 1.2, -0.5, 1.28);
    /* light */
    const L: Part[] = [];
    for (const [x, z] of [
      [-14, -4.5],
      [14, -4.5],
    ]) {
      L.push([cone(0.8, 2.4, 7), '#ff9a30', [x, 4.8, z]], [cone(0.42, 1.5, 6), '#ffe08a', [x, 4.6, z + 0.4]]);
      add(
        matteMesh(
          [cylinder(1.4, 0.7, 1, 9), '#3a3230', [x, 3.4, z]],
          [cylinder(0.2, 0.5, 3, 6), '#3a3230', [x, 1.5, z]],
        ),
      );
    }
    this.flames = add(new THREE.Mesh(mergeParts(L), glowingMaterial));
    const lamps: [x: number, y: number, z: number, power: number, color: string][] = [
      [-9, 9, 9, 70, '#ffb060'],
      [9, 7, 8, 60, '#ff9a48'],
      [0, 14, 3, 34, '#ffd9a0'],
    ];
    this.lamps = lamps.map(([x, y, z, i, c]) => {
      const l = new THREE.PointLight(c, i, 60, 1.15);
      l.position.set(x, y, z);
      l.userData.i = i;
      add(l);
      return l;
    });
  }
  get view(): CameraView {
    const s = Math.sin(this.t * 0.16);
    return [s * 2.2, 1.3, 16.4, s * 0.3, 5.1, 0];
  }
  tick(dt: number, puffs: Particles, sfx: SoundEffects) {
    const t = (this.t += dt);
    const at = this.g.position;
    // a pull on the hot chocolate now and then
    const c = t % 9.5;
    const up = c < 3 ? 0 : c < 4 ? easeInOut(c - 3) : c < 6 ? 1 : c < 7.1 ? 1 - easeInOut((c - 6) / 1.1) : 0;
    const hand = vec3(-2.25 + up * 1.35, 6 + up * 0.9, 1.7 + up * 0.1);
    const sh = vec3(-1.45, 6.3, -0.1);
    const el = vec3(-2.6 + up * 0.1, 5.1 + up * 0.55, 0.75);
    if (up === 1 && !this.sip) {
      sfx.sip();
    }
    this.sip = up === 1;
    stretchBetween(this.arm, sh, el);
    stretchBetween(this.fore, el, hand);
    this.cuff.position.copy(el).lerp(hand, 0.8);
    this.fist.position.copy(hand);
    this.mug.position.set(hand.x + 0.35, hand.y + 0.1, hand.z + 0.15);
    this.mug.rotation.set(-up * 0.35, 0, -up * 0.75);
    // and the other thing
    if ((this.next -= dt) < 0) {
      this.next = randomBetween(5, 8.5);
      this.fart = 1.3;
      this.farts++;
      sfx.royal();
    }
    this.fart = Math.max(0, this.fart - dt);
    const f = this.fart > 0 ? Math.min(1, this.fart * 2) : 0;
    const shake = f * Math.sin(t * 60);
    if (f) {
      for (let i = 0; i < 2; i++) {
        const s = Math.random() < 0.5 ? 1 : -1;
        puffs.add(
          at.x + s * randomBetween(1.8, 2.6),
          at.y + 3.2,
          at.z + randomBetween(0.6, 1.4),
          s * randomBetween(1, 3.4),
          randomBetween(0.4, 1.8),
          randomBetween(0.5, 2.4),
          1.7,
          0.22,
          0.75,
          ['#6f7f3a', '#8c9444', '#59682f'][i + ((Math.random() * 2) | 0)],
        );
      }
    }
    this.santa.position.set(shake * 0.03, f * 0.16 + Math.sin(t * 1.5) * 0.03, 0);
    this.santa.rotation.z = f * 0.07;
    this.head.rotation.set(0, -HALF_PI + Math.sin(t * 0.5) * 0.16, up * 0.16 - 0.05);
    this.feet.forEach((m, i) => {
      m.rotation.z = Math.sin(t * 2 + i * 2) * 0.09;
      m.rotation.x = -0.18 - f * 0.25;
    });
    // the staff notice, but nobody says anything
    this.nails.forEach(({ e, tool, s }) => {
      const x = Math.sin(t * (s < 0 ? 9 : 4)) * 0.12;
      const u = e.userData;
      u.top.rotation.x = 0.3 - f * 0.6;
      const p: Triple = [s * 0.12 + x, 0.95, 1.05];
      u.reach(s < 0 ? 1 : 0, ...p);
      u.reach(s < 0 ? 0 : 1, -s * 0.5, 0.7, 0.7);
      tool.position.set(...p);
    });
    this.fans.forEach(({ e, l, s }) => {
      this.flap = this.flap + dt * (1.6 + f * 6) * 0.5;
      l.rotation.set(0.12 + Math.sin(this.flap) * 0.1, -s * 0.3, s * (0.42 + Math.sin(this.flap) * 0.26));
      e.userData.top.rotation.z = Math.sin(this.flap) * 0.08 * s;
    });
    this.court.forEach(({ e, k }) => {
      e.userData.top.rotation.x = 0.25 + Math.max(0, Math.sin(t * 0.9 + k * 0.15)) * 0.95;
    });
    const n = t * 7 * (f ? 0.1 : 1);
    this.needles.forEach((m, i) => {
      m.rotation.set(-0.5 + Math.sin(n + i * 3) * 0.14, 0, (i ? 0.75 : -0.75) + Math.cos(n + i * 3) * 0.16);
    });
    this.sock.rotation.x = Math.sin(t * 2) * 0.06;
    const grown = 1 + (Math.floor(t / 2.5) % 6);
    this.sock.children.forEach((m, i) => {
      if (i < 6) {
        m.visible = i < grown;
      } else {
        m.position.y = (6 - grown) * 0.22;
      }
    });
    this.wifeHead.rotation.set(f ? 0 : 0.32, f ? -0.75 : 0.1, 0);
    this.flames.scale.y = 1 + Math.sin(t * 17) * 0.03;
    this.lamps.forEach((l, i) => {
      l.intensity = l.userData.i * (1 + Math.sin(t * (9 + i * 3)) * 0.04 + randomBetween(-0.04, 0.04));
    });
    if (Math.random() < dt * 14) {
      const s = Math.random() < 0.5 ? 14 : -14;
      puffs.add(
        at.x + s + randomBetween(-0.6, 0.6),
        at.y + 5,
        at.z - 4.3,
        randomBetween(-0.3, 0.3),
        randomBetween(1.5, 3.5),
        randomBetween(-0.2, 0.4),
        1.6,
        0.12,
        0.03,
        '#ffb040',
      );
    }
  }
}
