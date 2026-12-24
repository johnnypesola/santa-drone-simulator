import * as THREE from 'three';
import {
  ARCH_POINTS,
  CAVE_SECTIONS,
  HALF_TURN,
  OUTER_ROCK_COLORS,
  ROCK_COLORS,
  SNOW_COLORS,
  TUNNEL_SQUARENESS,
  createSkin,
  hillSize,
  toWorld,
  tunnelCenter,
  tunnelFloor,
  tunnelSize,
} from './passageGeometry';
import { CAVE } from '../config';
import { clamp } from '../core/math';
import { pickRandom, randomBetween } from '../core/random';
import { groundHeight } from '../world/terrain';
import { type Part, type Triple, box, cone, cylinder, mergeParts } from '../graphics/geometry';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';
import type { Cave } from './passageGeometry';

export function buildCave(cave: Cave) {
  // everything relative to (o.x, 0, o.z)
  const k = createSkin();
  const I: Triple[][] = [];
  const O: Triple[][] = [];
  const F: Triple[][] = [];
  const at = (s: number, u: number, y: number): Triple => {
    const [x, z] = toWorld(cave, s, u);
    return [x - cave.x, y, z - cave.z];
  };
  for (let i = 0; i < CAVE_SECTIONS; i++) {
    const s = ((i / (CAVE_SECTIONS - 1)) * 2 - 1) * CAVE.half;
    const b = cave.floor[i];
    const m = tunnelCenter(cave, s);
    const [w, h] = tunnelSize(s);
    const [W, H] = hillSize(s);
    const end = i === 0 || i === CAVE_SECTIONS - 1;
    const a: Triple[] = [];
    const q: Triple[] = [];
    const f: Triple[] = [];
    for (let j = -1; j <= ARCH_POINTS; j++) {
      const t = (clamp(j, 0, ARCH_POINTS - 1) / (ARCH_POINTS - 1)) * HALF_TURN;
      const x = -Math.cos(t);
      const y = Math.sin(t);
      const low = j < 0 || j === ARCH_POINTS;
      const r = low ? 0 : randomBetween(-1, 1);
      a.push(
        at(
          s,
          m + w * Math.sign(x) * Math.abs(x) ** TUNNEL_SQUARENESS * (low ? 1 : 1 + r * 0.05),
          low ? b - 14 : b + h * y ** TUNNEL_SQUARENESS * (1 + r * 0.05),
        ),
      );
      q.push(
        at(
          s + (end ? Math.sign(s) * randomBetween(-3, 5) : randomBetween(-2, 2)),
          m * 0.4 + W * x * (1 + r * 0.05),
          low ? b - 16 : b - 2 + H * y ** 1.2 * (1 + randomBetween(-0.07, 0.07)),
        ),
      );
    }
    for (let j = 0; j < 9; j++) {
      const u = m + (j / 4 - 1) * w;
      const [x, z] = toWorld(cave, s, u);
      f.push([x - cave.x, groundHeight(x, z) + 0.6, z - cave.z]);
    }
    I.push(a);
    O.push(q);
    F.push(f);
  }
  for (let i = 0; i < CAVE_SECTIONS - 1; i++) {
    for (let j = 0; j < ARCH_POINTS + 1; j++) {
      k.quad(I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1], pickRandom(ROCK_COLORS));
      const flat = j > 2 && j < ARCH_POINTS - 2;
      k.quad(
        O[i][j],
        O[i][j + 1],
        O[i + 1][j + 1],
        O[i + 1][j],
        pickRandom(flat || Math.random() < 0.35 ? SNOW_COLORS : OUTER_ROCK_COLORS),
      );
    }
    for (let j = 0; j < 8; j++) {
      k.quad(F[i][j], F[i][j + 1], F[i + 1][j + 1], F[i + 1][j], pickRandom(ROCK_COLORS));
    }
  }
  for (const i of [0, CAVE_SECTIONS - 1]) {
    for (let j = 0; j < ARCH_POINTS + 1; j++) {
      k.quad(I[i][j], I[i][j + 1], O[i][j + 1], O[i][j], pickRandom(OUTER_ROCK_COLORS));
    }
  }
  // icicles of stone, crystals, lamps at both mouths, and somebody looking at you
  const S: Part[] = [];
  const L: Part[] = [];
  for (const r of cave.rocks) {
    const [x, z] = [r.x - cave.x, r.z - cave.z];
    S.push([
      cone(r.r * 1.5, r.len + 5, 6),
      pickRandom(OUTER_ROCK_COLORS),
      [x, r.down ? r.y1 + 2.5 - r.len / 2 : r.y0 - 2.5 + r.len / 2, z],
      [r.down ? HALF_TURN : 0, 0, 0],
    ]);
  }
  for (let i = 0; i < 22; i++) {
    const s = randomBetween(-0.85, 0.85) * CAVE.half;
    const side = i % 2 ? 1 : -1;
    const u = tunnelCenter(cave, s) + side * (CAVE.wide - 1.4);
    const [x, z] = toWorld(cave, s, u);
    const y = groundHeight(x, z);
    const c = ['#4fd0e8', '#8f7dff', '#5affc0'][i % 3];
    for (let j = 0; j < 4; j++) {
      L.push([
        cone(randomBetween(0.4, 0.9), randomBetween(2, 5.6), 4),
        c,
        [x - cave.x + randomBetween(-1.4, 1.4), y + 1.2, z - cave.z + randomBetween(-1.4, 1.4)],
        [randomBetween(-0.5, 0.5), 0, randomBetween(-0.5, 0.5)],
      ]);
    }
  }
  for (const e of [-1, 1]) {
    for (const side of [-1, 1]) {
      const [x, z] = toWorld(cave, e * (CAVE.half + 5), side * (CAVE.wide + CAVE.mouth - 1));
      const y = groundHeight(x, z);
      S.push([cylinder(0.3, 0.4, 9, 5), '#3a2416', [x - cave.x, y + 4, z - cave.z]]);
      L.push(
        [cone(1.1, 3, 5), '#ffb040', [x - cave.x, y + 10, z - cave.z]],
        [cone(0.6, 1.7, 5), '#fff0c0', [x - cave.x, y + 9.6, z - cave.z]],
      );
    }
  }
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(k.done(), matteMaterial),
    new THREE.Mesh(mergeParts(S), matteMaterial),
    new THREE.Mesh(mergeParts(L), glowingMaterial),
  );
  cave.eyes = [];
  for (let i = 0; i < 5; i++) {
    const s = (i / 4 - 0.5) * 1.5 * CAVE.half;
    const side = Math.random() < 0.5 ? 1 : -1;
    const [x, z] = toWorld(cave, s, tunnelCenter(cave, s) + side * (CAVE.wide - 1.2));
    const y = tunnelFloor(cave, s) + randomBetween(5, 11);
    const P: Part[] = [];
    for (const q of [-1, 1]) {
      P.push([box(0.55, 0.4, 0.55), '#ff4a28', [q * 0.75 * cave.tx, 0, q * 0.75 * cave.tz]]);
    }
    const m = new THREE.Mesh(mergeParts(P), glowingMaterial);
    m.position.set(x - cave.x, y, z - cave.z);
    g.add(m);
    cave.eyes.push({ m, x, z, t: randomBetween(0, 6) });
  }
  g.position.set(cave.x, 0, cave.z);
  return g;
}
