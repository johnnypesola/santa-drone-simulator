import * as THREE from 'three';
import { groundHeight } from '../world/terrain';
import { findClearing } from './findClearing';
import { randomBetween } from '../core/random';
import { type Part, box, cone, cylinder, matteMesh, mergeParts } from '../graphics/geometry';
import { matteMaterial } from '../graphics/ps1';
import { createAntler, policeTapeMaterial } from './crashSiteProps';
import { HALF_PI } from '../core/math';
import { parcelGeometry } from '../models/parcel';
import { createPerson } from '../models/people';
import { createVehicle } from '../models/vehicles';
import { Throne } from './Throne';
import type { CameraView, GroundPoint } from '../core/types';
import type { World } from '../world/World';
import type { Particles } from '../graphics/Particles';
import type { Train } from '../models/train';
import type { SoundEffects } from '../audio/soundEffects';

interface Bystander {
  kind: 'man';
  m: THREE.Object3D;
  r: number;
  s: number;
  k: number;
}

interface FlashingLights {
  kind: 'lamps';
  l: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  k: number;
}

/** The scenes after the game: the crash site, or the throne room. */
export class Ending {
  g: THREE.Group;
  live: (Bystander | FlashingLights)[];
  throne!: Throne | null;
  view!: (t: number) => CameraView;
  x = 0;
  z = 0;
  sfx!: SoundEffects;

  constructor(scene: THREE.Scene) {
    this.g = new THREE.Group();
    this.g.visible = false;
    scene.add(this.g);
    this.live = [];
  }
  clear() {
    this.throne = null;
    this.g.clear();
    this.g.visible = false;
    this.live = [];
  }
  put(m: THREE.Object3D, x: number, z: number, ry = 0, up = 0, tilt = 0) {
    m.position.set(this.x + x, groundHeight(this.x + x, this.z + z) + up, this.z + z);
    m.rotation.set(tilt, ry, 0);
    this.g.add(m);
    return m;
  }

  crash(world: World, train: Train, x: number, z: number, left: number) {
    this.clear();
    [this.x, this.z] = findClearing(world, x, z);
    world.clear(this.x, this.z, 34);
    world.clear(this.x - 8, this.z - 46, 16);
    this.g.visible = true;
    // the wreck, minus its driver
    const sled = train.sled.clone(true);
    sled.traverse((o) => {
      if (o.name === 'head' || o.userData.zone === 'santa') {
        o.visible = false;
      }
    });
    sled.scale.setScalar(1.5);
    this.put(sled, 5.5, 2.5, 0.5, 0.15);
    sled.rotation.set(0.32, 0.55, -0.1);
    const wood: Part[] = [];
    const wc = ['#8a6238', '#a87c46', '#5e3a22', '#a81c1c'];
    for (let i = 0; i < 46; i++) {
      const a = randomBetween(0, 6.28);
      const d = Math.sqrt(randomBetween(0, 1)) * 7;
      wood.push([
        box(randomBetween(0.5, 2.4), 0.1, randomBetween(0.1, 0.28)),
        wc[i % 4],
        [Math.cos(a) * d, randomBetween(0.05, 0.5), Math.sin(a) * d * 0.7],
        [randomBetween(-0.3, 0.3), randomBetween(0, 3), randomBetween(-0.35, 0.35)],
      ]);
    }
    this.put(new THREE.Mesh(mergeParts(wood), matteMaterial), 4.5, 2);
    this.put(
      matteMesh(
        [cylinder(1, 1, 0.1, 9), '#6d4a22', [0, 0, 0]],
        [cylinder(0.8, 0.8, 0.12, 9), '#d5dee2', [0, 0, 0]],
      ),
      9.4,
      3.4,
      0,
      0.9,
      1.2,
    );
    // red coat, white trim, boots, a hat on a branch
    this.put(
      matteMesh(
        [box(1.7, 0.22, 1.1), '#b01c1c', [0, 0.12, 0], [0, 0.3, 0.1]],
        [box(1, 0.2, 0.5), '#b01c1c', [0.9, 0.15, 0.7], [0, 0.8, 0]],
        [box(0.9, 0.2, 0.45), '#a01818', [-1, 0.13, 0.5], [0, -0.6, 0]],
        [box(1.8, 0.26, 0.22), '#eeeae0', [0, 0.14, 0.62], [0, 0.3, 0]],
        [box(0.25, 0.26, 0.5), '#eeeae0', [1.35, 0.16, 1]],
        [box(0.5, 0.5, 0.32), '#1c1c26', [-0.4, 0.22, 1.9], [0, 0.5, 1.4]],
        [box(0.5, 0.5, 0.32), '#1c1c26', [0.7, 0.22, 2.3], [0, -0.4, 1.5]],
      ),
      1.2,
      6.2,
      0.3,
    );
    this.put(
      matteMesh(
        [cylinder(0.14, 0.22, 5, 5), '#4b3a2a', [0, 2.4, 0], [0, 0, 0.25]],
        [box(1.6, 0.1, 0.1), '#4b3a2a', [-0.5, 3.9, 0], [0, 0, 0.5]],
        [cone(0.45, 1, 6), '#b01c1c', [-1.1, 4.1, 0], [0, 0, 2.2]],
        [cylinder(0.5, 0.5, 0.25, 7), '#eeeae0', [-0.75, 4.45, 0], [0, 0, 2.2]],
      ),
      11,
      -2,
    );
    for (const [a, b, r] of [
      [-6, 4.6, 0.4],
      [-4, 5.4, 2.2],
      [-8, 1, 3.5],
    ]) {
      this.put(createAntler(), a, b, r).scale.setScalar(1.3);
    }
    this.put(
      matteMesh(
        ...Array.from({ length: 9 }, (): Part => [
          new THREE.TorusGeometry(randomBetween(0.4, 1), 0.05, 4, 9),
          '#4a2418',
          [randomBetween(-1, 1), 0.08, randomBetween(-0.7, 0.7)],
          [HALF_PI + randomBetween(-0.15, 0.15), 0, 0],
        ]),
        ...Array.from({ length: 7 }, (): Part => [
          new THREE.SphereGeometry(0.13, 5, 4),
          '#d9a63a',
          [randomBetween(-2, 3), 0.1, randomBetween(-1, 1.6)],
        ]),
      ),
      -2,
      6,
    );
    for (let i = 0; i < Math.max(2, left); i++) {
      const b = new THREE.Mesh(parcelGeometry, matteMaterial);
      b.scale.setScalar(randomBetween(0.8, 1.25));
      this.put(
        b,
        -7 + i * 2.1 + randomBetween(-0.6, 0.6),
        1.5 + randomBetween(-2.5, 1.5),
        randomBetween(0, 3),
        0.4,
      );
    }
    // the furrow it made coming in
    const rut: Part[] = [];
    for (let i = 0; i < 26; i++) {
      rut.push([
        box(randomBetween(1, 2.2), 0.1, randomBetween(0.6, 1.6)),
        ['#4d4033', '#5f5141', '#3b3128'][i % 3],
        [-i * 0.85 + randomBetween(-0.4, 0.4), randomBetween(0.02, 0.12), randomBetween(-0.8, 0.8)],
        [0, randomBetween(-0.4, 0.4), 0],
      ]);
    }
    this.put(new THREE.Mesh(mergeParts(rut), matteMaterial), 3, 0.5, -0.7);
    const twigs: Part[] = [];
    for (let i = 0; i < 70; i++) {
      const s = i % 2 ? 1 : -1;
      twigs.push([
        box(randomBetween(0.6, 2.6), 0.12, randomBetween(0.2, 0.7)),
        ['#1f3a2c', '#2b4a38', '#4b3a2a'][i % 3],
        [s * randomBetween(7, 15), randomBetween(0.1, 0.9), randomBetween(-5, 1)],
        [randomBetween(-0.4, 0.4), randomBetween(0, 3), randomBetween(-0.4, 0.4)],
      ]);
    }
    this.put(new THREE.Mesh(mergeParts(twigs), matteMaterial), 0, -2);
    [
      [-7, 3],
      [-3, 3.4],
      [-1, -1],
      [2.4, 4.8],
      [8, -3],
      [-4.6, 7],
    ].forEach(([a, b], i) =>
      this.put(
        matteMesh(
          [cone(0.32, 0.7, 4), '#f0c81e', [0, 0.35, 0]],
          [box(0.1, 0.3, 0.22), '#15171c', [0.2, 0.3, 0]],
        ),
        a,
        b,
        i,
      ),
    );
    // people: police in blue, rescue in orange, investigators in yellow
    const navy = '#1c2a4a';
    const or = '#e8641c';
    const ye = '#c9e02a';
    const P: [x: number, z: number, turn: number, vest: string, writes: number][] = [
      [-10, -4, 0.5, or, 1],
      [-8.2, -4.6, 2.6, or, 1],
      [-3.5, -5.6, -0.4, ye, 0],
      [-1.8, -5.3, 3, navy, 1],
      [2.6, -6.2, -1.2, navy, 0],
      [6, -7, -1.6, or, 1],
      [9.8, -5, 2.8, ye, 1],
      [11.6, -5.2, 2.6, ye, 0],
      [13, -4.2, 3, ye, 1],
      [-16, -14, 0.2, or, 0],
      [-13.6, -15, 0, ye, 0],
    ];
    for (const [a, b, r, vest, write] of P) {
      const m = this.put(createPerson(vest, navy, { writes: !!write }), a, b, r);
      m.scale.setScalar(1.35);
      this.live.push({ m, r, s: randomBetween(0.5, 1.3), k: randomBetween(0, 6), kind: 'man' });
    }
    const bent = this.put(createPerson(navy), 0.4, 1.2, -0.2);
    bent.scale.setScalar(1.35);
    bent.rotation.z = -0.8;
    for (const [k, a, b, r] of [
      ['police', -15, -23, 0.4],
      ['fire', -3, -27, 0.25],
      ['fire', 6, -31, 0.15],
    ] as const) {
      const m = this.put(createVehicle(k), a, b, r);
      m.scale.setScalar(1.5);
      this.live.push({ kind: 'lamps', l: m.userData.lamps, k: randomBetween(0, 1) });
    }
    this.put(
      matteMesh(
        ...[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([a, b]): Part => [cylinder(0.07, 0.07, 2.6, 5), '#c4cace', [a * 2, 1.3, b * 2]]),
        [cone(3.3, 1.5, 4), '#3b4348', [0, 3.3, 0], [0, HALF_PI / 2, 0]],
        [box(3.6, 0.9, 1), '#6d7377', [0, 0.5, -0.6]],
      ),
      -9.5,
      -24,
    );
    // the tape
    const T = [
      [-19, 6],
      [-9, 9.5],
      [2, 11],
      [13, 8],
      [18, -2],
      [14, -13],
      [2, -15],
      [-10, -13],
      [-20, -6],
      [-19, 6],
    ];
    T.forEach(([a, b], i) => {
      if (!i) {
        return;
      }
      const [c, d] = T[i - 1];
      const L = Math.hypot(a - c, b - d);
      this.put(matteMesh([cylinder(0.08, 0.08, 1.7, 5), '#5e4a34', [0, 0.85, 0]]), a, b);
      const geo = new THREE.BufferGeometry();
      const p = [];
      const u = [];
      const ix = [];
      for (let q = 0; q <= 6; q++) {
        const f = q / 6;
        const x1 = this.x + c + (a - c) * f;
        const z1 = this.z + d + (b - d) * f;
        const y0 =
          groundHeight(this.x + c, this.z + d) * (1 - f) +
          groundHeight(this.x + a, this.z + b) * f +
          1.45 -
          Math.sin(f * Math.PI) * 0.35;
        p.push(x1, y0, z1, x1, y0 + 0.22, z1);
        u.push((f * L) / 4, 0, (f * L) / 4, 1);
        if (q) {
          ix.push(q * 2 - 2, q * 2, q * 2 - 1, q * 2 - 1, q * 2, q * 2 + 1);
        }
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      geo.setIndex(ix);
      geo.computeVertexNormals();
      this.g.add(new THREE.Mesh(geo, policeTapeMaterial));
    });
    this.view = (t: number) => {
      const a = -0.32 + Math.sin(t * 0.09) * 0.3;
      const d = 21;
      return [
        this.x + Math.sin(a) * d,
        groundHeight(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d) + 6.4,
        this.z + Math.cos(a) * d,
        this.x + 3,
        groundHeight(this.x, this.z) + 0.8,
        this.z - 4,
      ];
    };
  }

  // Home: the throne room (throne.js), built well above the snow so that nothing else is in the picture.
  home(train: Train, pos: GroundPoint, sfx: SoundEffects) {
    this.clear();
    this.x = pos.x;
    this.z = pos.z;
    this.g.visible = true;
    this.sfx = sfx;
    const th = (this.throne = new Throne(train.sled.getObjectByName('head')!.clone(true)));
    th.g.position.set(pos.x, 400, pos.z);
    this.g.add(th.g);
    this.view = () => {
      const [x, y, z, a, b, c] = th.view;
      return [pos.x + x, 400 + y, pos.z + z, pos.x + a, 400 + b, pos.z + c];
    };
  }
  tick(dt: number, t: number, puffs: Particles) {
    if (this.throne) {
      this.throne.tick(dt, puffs, this.sfx);
    }
    for (const o of this.live) {
      if (o.kind === 'man') {
        o.m.rotation.y = o.r + Math.sin(t * o.s * 0.5 + o.k) * 0.3;
      }
      if (o.kind === 'lamps') {
        o.l.forEach((m, i) => {
          m.material.color.set((t * 2.6 + o.k + i * 0.5) % 1 < 0.45 ? '#6fb0ff' : '#0d2048');
        });
      }
    }
  }
}
