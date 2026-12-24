import * as THREE from 'three';
import { pixelTexture } from '../graphics/textures';
import { CELL_SIZE } from './geo';
import { snowMaterial } from '../graphics/snow';
import { birchMaterial, spruceMaterial, treeGeometry } from '../graphics/trees';
import { BUILDING_KINDS } from './buildings';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';
import { CITIES } from './cities';
import { createLandmark } from './landmarks';
import { SEA, gridAt, groundHeight, heightGrid, surfaceGrid, townGrid } from './terrain';
import { BUILDING_CELL, CABIN_CELL, TREE_CELL, buildingAt, cabinAt, treeAt } from './placement';
import { smoothstep } from '../core/math';
import type { House, Tree } from './placement';
import type { City } from './cities';
import type { BuildingKind } from './buildings';
import type { GroundPoint } from '../core/types';

const TERRAIN_CELLS = 62;

const TREE_RADIUS = 25;

const BUILDING_RADIUS = 13;

const CABIN_RADIUS = 4;

const HOUSE_TINTS = ['#ffffff', '#ffe2b8', '#ffc9b0', '#dfe8d0', '#cfe0f0', '#fff0c0'].map(
  (c) => new THREE.Color(c),
);

const cityGlowTexture = pixelTexture(48, (ctx) => {
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const glow = Math.max(0, 1 - Math.hypot((x - 23.5) / 24, (47 - y) / 48)) ** 2 * 0.8;
      ctx.fillStyle = `rgb(${(255 * glow) | 0},${(165 * glow) | 0},${(70 * glow) | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
});

const HOUSE_NAMES: Record<BuildingKind, string> = {
  house: 'a house',
  block: 'a block of flats',
  tower: 'a tower block',
  sky: 'a skyscraper',
  cottage: 'a cottage',
};

export interface HouseHit extends GroundPoint {
  top: number;
  r: number;
  /** There is a helipad on the roof. */
  pad: boolean;
  what: string;
}

/** The ground, trees and buildings around the sleigh, laid out again as it moves. */
export class World {
  geo: THREE.BufferGeometry;
  land: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  trees: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
  birches: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
  /** For each kind of building: its walls, and its lit windows. */
  sets: Record<BuildingKind, THREE.InstancedMesh[]>;
  marks: (GroundPoint & { y: number; g: THREE.Group; r: number; h: number })[];
  glows: { m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; c: City }[];
  /** Trees that have been cut down or flown into. */
  felled = new Set<string>();
  cabins: House[] = [];
  /** Which square the land, trees, buildings and cottages were last laid out around. */
  private landCell = '';
  private treeCell = '';
  private buildingCell = '';
  private cabinCell = '';
  constructor(scene: THREE.Scene) {
    const n = TERRAIN_CELLS + 1;
    const P = new Float32Array(n * n * 3);
    const U = [];
    const I = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        P[(j * n + i) * 3] = (i - TERRAIN_CELLS / 2) * CELL_SIZE;
        P[(j * n + i) * 3 + 2] = (j - TERRAIN_CELLS / 2) * CELL_SIZE;
        U.push(((i - TERRAIN_CELLS / 2) * CELL_SIZE) / 8, ((j - TERRAIN_CELLS / 2) * CELL_SIZE) / 8);
        if (i < TERRAIN_CELLS && j < TERRAIN_CELLS) {
          const a = j * n + i;
          const b = a + 1;
          const c = a + n;
          const d = c + 1;
          I.push(a, c, b, b, c, d);
        }
      }
    }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    this.land = new THREE.Mesh(g, snowMaterial);
    this.land.frustumCulled = false;
    scene.add(this.land);
    this.trees = new THREE.InstancedMesh(treeGeometry, spruceMaterial, (TREE_RADIUS * 2 + 1) ** 2);
    this.birches = new THREE.InstancedMesh(treeGeometry, birchMaterial, 900);
    for (const t of [this.trees, this.birches]) {
      t.frustumCulled = false;
      scene.add(t);
    }
    this.sets = { house: [], block: [], tower: [], sky: [], cottage: [] };
    for (const k of Object.keys(BUILDING_KINDS) as BuildingKind[]) {
      const cap = k === 'cottage' ? (CABIN_RADIUS * 2 + 1) ** 2 : (BUILDING_RADIUS * 2 + 1) ** 2;
      const a = new THREE.InstancedMesh(BUILDING_KINDS[k].g[0], matteMaterial, cap);
      const b = new THREE.InstancedMesh(BUILDING_KINDS[k].g[1], glowingMaterial, cap);
      b.instanceMatrix = a.instanceMatrix;
      a.setColorAt(0, HOUSE_TINTS[0]);
      for (const m of [a, b]) {
        m.count = 0;
        m.frustumCulled = false;
        scene.add(m);
      }
      this.sets[k] = [a, b];
    }
    this.marks = CITIES.filter((c) => c.mark).map((c) => {
      const m = createLandmark(c.mark!);
      m.g.position.set(c.x, groundHeight(c.x, c.z), c.z);
      m.g.visible = false;
      scene.add(m.g);
      return { ...m, x: c.x, z: c.z, y: m.g.position.y };
    });
    this.glows = CITIES.map((c) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
        new THREE.MeshBasicMaterial({
          map: cityGlowTexture,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide,
        }),
      );
      m.renderOrder = -4;
      m.frustumCulled = false;
      scene.add(m);
      return { m, c };
    });
    this.reset();
  }
  reset() {
    this.felled = new Set();
    this.landCell = this.treeCell = this.buildingCell = this.cabinCell = '';
    this.cabins = [];
  }
  hitTree(x: number, y: number, z: number, reach: number) {
    const column = Math.floor(x / TREE_CELL);
    const row = Math.floor(z / TREE_CELL);
    for (let i = column - 1; i <= column + 1; i++) {
      for (let j = row - 1; j <= row + 1; j++) {
        const tree = treeAt(i, j);
        if (
          tree &&
          !this.felled.has(tree.key) &&
          y < tree.y + tree.s * 0.92 &&
          Math.hypot(tree.x - x, tree.z - z) < reach + (1 - (y - tree.y) / tree.s) * 1.6
        ) {
          return tree;
        }
      }
    }
    return null;
  }

  /** The building at this point, if there is one. */
  hitHouse(x: number, y: number, z: number): HouseHit | null {
    const touches = (o: GroundPoint & { y: number }, r: number, h: number) =>
      y < o.y + h && Math.hypot(o.x - x, o.z - z) < r ? { x: o.x, z: o.z, top: o.y + h, r } : null;
    for (const landmark of this.marks) {
      const hit = touches(landmark, landmark.r, landmark.h);
      if (hit) {
        return { ...hit, pad: false, what: 'a landmark' };
      }
    }
    for (const [find, cellSize] of [
      [buildingAt, BUILDING_CELL],
      [cabinAt, CABIN_CELL],
    ] as const) {
      const column = Math.floor(x / cellSize);
      const row = Math.floor(z / cellSize);
      for (let i = column - 1; i <= column + 1; i++) {
        for (let j = row - 1; j <= row + 1; j++) {
          const candidate = find(i, j);
          const hit =
            candidate &&
            touches(
              candidate,
              BUILDING_KINDS[candidate.kind].r,
              BUILDING_KINDS[candidate.kind].h * candidate.s,
            );
          if (hit) {
            return { ...hit, pad: candidate!.kind === 'sky', what: HOUSE_NAMES[candidate!.kind] };
          }
        }
      }
    }
    return null;
  }
  clear(x: number, z: number, radius: number) {
    for (let i = Math.floor((x - radius) / TREE_CELL); i <= (x + radius) / TREE_CELL; i++) {
      for (let j = Math.floor((z - radius) / TREE_CELL); j <= (z + radius) / TREE_CELL; j++) {
        this.felled.add(i + ',' + j);
      }
    }
    this.treeCell = '';
  }
  fell(tree: Tree) {
    this.felled.add(tree.key);
    this.treeCell = '';
  }
  fill(meshes: THREE.InstancedMesh[], houses: House[]) {
    houses.forEach((house, index) => {
      const cos = Math.cos(house.a);
      const sin = Math.sin(house.a);
      meshes[0].instanceMatrix.array.set(
        [cos, 0, -sin, 0, 0, house.s, 0, 0, sin, 0, cos, 0, house.x, house.y, house.z, 1],
        index * 16,
      );
      meshes[0].setColorAt(index, HOUSE_TINTS[(house.tint * HOUSE_TINTS.length) | 0]);
    });
    meshes[0].count = meshes[1].count = houses.length;
    meshes[0].instanceMatrix.needsUpdate = meshes[0].instanceColor!.needsUpdate = true;
  }

  update(p: GroundPoint, eye: THREE.Vector3) {
    const ci = Math.round(p.x / CELL_SIZE);
    const cj = Math.round(p.z / CELL_SIZE);
    if (this.landCell !== ci + ',' + cj) {
      this.landCell = ci + ',' + cj;
      this.land.position.set(ci * CELL_SIZE, 0, cj * CELL_SIZE);
      const { position: P, normal: Nn, color: C } = this.geo.attributes;
      const n = TERRAIN_CELLS + 1;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const q = (j * n + i) * 3;
          const a = ci + i - TERRAIN_CELLS / 2;
          const b = cj + j - TERRAIN_CELLS / 2;
          const dx = gridAt(heightGrid, a - 1, b) - gridAt(heightGrid, a + 1, b);
          const dz = gridAt(heightGrid, a, b - 1) - gridAt(heightGrid, a, b + 1);
          const l = Math.hypot(dx, CELL_SIZE * 2, dz);
          const t = gridAt(surfaceGrid, a, b);
          const w = gridAt(townGrid, a, b);
          P.array[q + 1] = gridAt(heightGrid, a, b);
          Nn.array[q] = dx / l;
          Nn.array[q + 1] = (CELL_SIZE * 2) / l;
          Nn.array[q + 2] = dz / l;
          C.array[q] = t === SEA ? 0.02 : t ? 0.1 : 1;
          C.array[q + 1] = t === SEA ? 0.06 : t ? 0.22 : 1 - w * 0.2;
          C.array[q + 2] = t === SEA ? 0.1 : t ? 0.3 : 1 - w * 0.3;
        }
      }
      P.needsUpdate = Nn.needsUpdate = C.needsUpdate = true;
    }
    const ti = Math.floor(p.x / TREE_CELL);
    const tj = Math.floor(p.z / TREE_CELL);
    if (this.treeCell !== ti + ',' + tj) {
      this.treeCell = ti + ',' + tj;
      let n1 = 0;
      let n2 = 0;
      for (let i = ti - TREE_RADIUS; i <= ti + TREE_RADIUS; i++) {
        for (let j = tj - TREE_RADIUS; j <= tj + TREE_RADIUS; j++) {
          const t = treeAt(i, j);
          if (!t || this.felled.has(t.key)) {
            continue;
          }
          const a = t.s * 7;
          const c = Math.cos(a) * t.s;
          const s = Math.sin(a) * t.s;
          const dead = t.dead && n2 < 900;
          const A = (dead ? this.birches : this.trees).instanceMatrix.array;
          const o = (dead ? n2++ : n1++) * 16;
          A[o] = c;
          A[o + 1] = 0;
          A[o + 2] = -s;
          A[o + 3] = 0;
          A[o + 4] = 0;
          A[o + 5] = t.s;
          A[o + 6] = 0;
          A[o + 7] = 0;
          A[o + 8] = s;
          A[o + 9] = 0;
          A[o + 10] = c;
          A[o + 11] = 0;
          A[o + 12] = t.x;
          A[o + 13] = t.y;
          A[o + 14] = t.z;
          A[o + 15] = 1;
        }
      }
      this.trees.count = n1;
      this.birches.count = n2;
      this.trees.instanceMatrix.needsUpdate = this.birches.instanceMatrix.needsUpdate = true;
    }
    const bi = Math.floor(p.x / BUILDING_CELL);
    const bj = Math.floor(p.z / BUILDING_CELL);
    if (this.buildingCell !== bi + ',' + bj) {
      this.buildingCell = bi + ',' + bj;
      const nearby: Record<Exclude<BuildingKind, 'cottage'>, House[]> = {
        house: [],
        block: [],
        tower: [],
        sky: [],
      };
      for (let i = bi - BUILDING_RADIUS; i <= bi + BUILDING_RADIUS; i++) {
        for (let j = bj - BUILDING_RADIUS; j <= bj + BUILDING_RADIUS; j++) {
          const o = buildingAt(i, j);
          if (o && o.kind !== 'cottage') {
            nearby[o.kind].push(o);
          }
        }
      }
      for (const k of ['house', 'block', 'tower', 'sky'] as const) {
        this.fill(this.sets[k], nearby[k]);
      }
    }
    const hi = Math.floor(p.x / CABIN_CELL);
    const hj = Math.floor(p.z / CABIN_CELL);
    if (this.cabinCell !== hi + ',' + hj) {
      this.cabinCell = hi + ',' + hj;
      this.cabins = [];
      for (let i = hi - CABIN_RADIUS; i <= hi + CABIN_RADIUS; i++) {
        for (let j = hj - CABIN_RADIUS; j <= hj + CABIN_RADIUS; j++) {
          const o = cabinAt(i, j);
          if (o) {
            this.cabins.push(o);
          }
        }
      }
      this.fill(this.sets.cottage, this.cabins);
    }
    for (const m of this.marks) {
      m.g.visible = Math.hypot(m.x - p.x, m.z - p.z) < 520;
    }
    for (const { m, c } of this.glows) {
      const dx = c.x - eye.x;
      const dz = c.z - eye.z;
      const d = Math.hypot(dx, dz);
      m.visible = d < 2600 && d > 150;
      if (!m.visible) {
        continue;
      }
      const k = Math.min(1, 520 / d);
      m.position.set(eye.x + dx * k, Math.min(eye.y * 0.85, 40) - 14, eye.z + dz * k);
      m.rotation.y = Math.atan2(-dx, -dz);
      m.scale.set(c.r * 6 * k, c.r * 2.1 * k, 1);
      m.material.opacity = smoothstep(150, 420, d) * (1 - smoothstep(1500, 2600, d)) * 0.38;
    }
  }
}
