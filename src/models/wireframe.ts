import { frames } from './loft';
import { vec3 } from '../core/math';
import type * as THREE from 'three';
import { WORN_HULL, RUNNER_PROFILE, hullSection } from './hull';
import { ANTLER_BRANCHES, BODY_RINGS } from './reindeer';

export const DAMAGE_ZONES = [
  ['santa', 'Santa'],
  ['bow', 'Front'],
  ['cabin', 'Cabin'],
  ['cargo', 'Cargo'],
  ['runners', 'Runners'],
  ['reindeer', 'Reindeer'],
] as const;

export type DamageZone = (typeof DAMAGE_ZONES)[number][0];

/** One value for each part of the sleigh that can be damaged. */
export const forEachZone = <T>(create: () => T) =>
  Object.fromEntries(DAMAGE_ZONES.map(([zone]) => [zone, create()])) as Record<DamageZone, T>;

/** The line segments of the damage display, six numbers for each, sorted by damage zone. */
export type Wireframe = Record<DamageZone, number[]>;

export function buildWireframe(): Wireframe {
  const wireframe: Wireframe = forEachZone(() => []);
  const addSegment = (z: DamageZone, a: THREE.Vector3, b: THREE.Vector3) =>
    wireframe[z].push(a.x, a.y, a.z, b.x, b.y, b.z);
  const addLine = (z: DamageZone, points: THREE.Vector3[]) =>
    points.slice(1).forEach((p, i) => addSegment(z, points[i], p));
  const addTube = (z: DamageZone, rings: number[][], n: number, ox = 0, oz = 0) => {
    const F = frames(rings, 0).map((f) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * Math.PI * 2;
        return f.p
          .clone()
          .addScaledVector(f.up, Math.cos(a) * f.a)
          .addScaledVector(f.side, Math.sin(a) * f.b)
          .add(vec3(ox, 0, oz));
      }),
    );
    F.forEach((r, i) =>
      r.forEach((p, j) => {
        addSegment(z, p, r[(j + 1) % n]);
        if (i) {
          addSegment(z, F[i - 1][j], p);
        }
      }),
    );
  };
  const hull = WORN_HULL;
  const segments = 8;
  for (const [z, a, b, n] of [
    ['cargo', -1.25, -0.44, 3],
    ['cabin', -0.4, 0.46, 3],
    ['bow', 0.5, 1.3, 3],
  ] as const) {
    let prev: THREE.Vector3[] | undefined;
    for (let i = 0; i <= n; i++) {
      const s = hullSection(hull, a + ((b - a) * i) / n, segments);
      addLine(z, s);
      if (prev) {
        prev.forEach((p, j) => addSegment(z, p, s[j]));
      }
      prev = s;
    }
  }
  const addBox = (z: DamageZone, x: number, y: number, w: number, a: number, b: number, c: number) => {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        addSegment(z, vec3(x - a, y + i * b, w + j * c), vec3(x + a, y + i * b, w + j * c));
        addSegment(z, vec3(x + i * a, y - b, w + j * c), vec3(x + i * a, y + b, w + j * c));
        addSegment(z, vec3(x + i * a, y + j * b, w - c), vec3(x + i * a, y + j * b, w + c));
      }
    }
  };
  addBox('cargo', -0.8, 1.35, 0.2, 0.22, 0.2, 0.2);
  addBox('cargo', -0.92, 1.4, -0.22, 0.2, 0.22, 0.18);
  for (const s of [-1, 1]) {
    addLine(
      'runners',
      RUNNER_PROFILE.map((p) => vec3(p[0], p[1] - 0.12, s * 0.46)),
    );
    for (const x of [-0.9, -0.1, 0.7]) {
      addLine('runners', [vec3(x, -0.06, s * 0.46), vec3(x, 0.4, s * 0.36)]);
    }
  }
  for (const x of [-0.9, -0.1, 0.7]) {
    addSegment('runners', vec3(x, 0.2, -0.4), vec3(x, 0.2, 0.4));
  }
  addTube(
    'santa',
    [
      [0, 0.9, 0, 0.24, 0.27],
      [0.03, 1.1, 0, 0.3, 0.31],
      [-0.01, 1.35, 0, 0.22, 0.27],
      [-0.02, 1.52, 0, 0.08, 0.1],
    ],
    7,
  );
  addTube(
    'santa',
    [
      [0.03, 1.55, 0, 0.07, 0.07],
      [0.03, 1.68, 0, 0.14, 0.13],
      [0.02, 1.8, 0, 0.12, 0.11],
      [-0.08, 1.98, 0, 0.06, 0.06],
      [-0.3, 1.9, 0.04, 0.01, 0.01],
    ],
    6,
  );
  for (const s of [-1, 1]) {
    addTube(
      'santa',
      [
        [-0.03, 1.42, s * 0.22, 0.08, 0.08],
        [0.18, 1.17, s * 0.37, 0.07, 0.07],
        [0.48, 1.22, s * 0.18, 0.05, 0.05],
      ],
      4,
    );
  }
  const B = [1, 3, 5, 7, 9, 11, 13].map((i) => [
    BODY_RINGS[i][0],
    BODY_RINGS[i][1],
    0,
    BODY_RINGS[i][2],
    BODY_RINGS[i][3],
  ]);
  for (const [x, z] of [
    [2.95, 0.5],
    [2.95, -0.5],
    [4.75, 0.5],
    [4.75, -0.5],
    [6.55, 0],
  ]) {
    addTube('reindeer', B, 5, x, z);
    for (const s of [-1, 1]) {
      addLine(
        'reindeer',
        ANTLER_BRANCHES[0].map((p) => vec3(p[0] + x, p[1], p[2] * s + z)),
      );
      addLine(
        'reindeer',
        ANTLER_BRANCHES[1].map((p) => vec3(p[0] + x, p[1], p[2] * s + z)),
      );
      addLine('reindeer', [
        vec3(0.38 + x, 0.8, s * 0.12 + z),
        vec3(0.62 + x, 0.5, s * 0.12 + z),
        vec3(0.5 + x, 0.15, s * 0.12 + z),
      ]);
      addLine('reindeer', [
        vec3(-0.5 + x, 0.85, s * 0.12 + z),
        vec3(-0.78 + x, 0.48, s * 0.12 + z),
        vec3(-0.95 + x, 0.1, s * 0.12 + z),
      ]);
    }
  }
  return wireframe;
}
