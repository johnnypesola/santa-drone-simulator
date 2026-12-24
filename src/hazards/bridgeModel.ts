import * as THREE from 'three';
import { deckHeight, toWorld } from './passageGeometry';
import { type Part, box, mergeParts } from '../graphics/geometry';
import { groundHeight } from '../world/terrain';
import { BRIDGE } from '../config';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';
import { pickRandom, randomBetween } from '../core/random';
import type { Bridge } from './passageGeometry';

export function buildBridge(bridge: Bridge) {
  const parts: Part[] = [];
  const lights: Part[] = [];
  const concrete = '#c3ccd0';
  const steel = '#565f64';
  const yaw = -Math.atan2(bridge.tx, -bridge.tz);
  const n = Math.ceil((bridge.half * 2) / 12);
  const len = (bridge.half * 2) / n;
  const toLocalPoint = (u: number, w: number) => {
    const [x, z] = toWorld(bridge, w, u);
    return [x - bridge.x, z - bridge.z];
  };
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * len - bridge.half;
    const [x, z] = toLocalPoint(u, 0);
    const y = deckHeight(bridge, u);
    const rise = Math.atan2(deckHeight(bridge, u + len / 2) - deckHeight(bridge, u - len / 2), len);
    parts.push(
      [box(len + 0.6, 1.4, 11), concrete, [x, y, z], [0, yaw, rise]],
      [box(len + 0.6, 0.15, 9), '#2a3036', [x, y + 0.75, z], [0, yaw, rise]],
    );
    for (const s of [-1, 1]) {
      const [a, b] = toLocalPoint(u, s * 5.3);
      parts.push([box(len + 0.6, 1, 0.3), steel, [a, y + 1.4, b], [0, yaw, rise]]);
      {
        parts.push([box(0.3, 6, 0.3), steel, [a, y + 4, b]]);
        lights.push([box(1.7, 0.9, 1.7), '#ffcf7a', [a, y + 7, b]]);
      }
    }
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      const [x, z] = toLocalPoint(e * bridge.post, s * 7);
      const low = groundHeight(bridge.x + x, bridge.z + z) - 6;
      const h = bridge.y + BRIDGE.tower - low;
      parts.push([box(3, h, 3), concrete, [x, low + h / 2, z], [0, yaw, 0]]);
      lights.push([box(1.4, 1.4, 1.4), '#ff2a18', [x, bridge.y + BRIDGE.tower + 1, z]]);
    }
  }
  for (const e of [-1, 1]) {
    for (const y of [-3, BRIDGE.tower - 5]) {
      const [x, z] = toLocalPoint(e * bridge.post, 0);
      parts.push([box(2.4, 2.6, 15), concrete, [x, bridge.y + y, z], [0, yaw, 0]]);
    }
  }
  for (let u = bridge.post + 40; u < bridge.shore + 10; u += 40) {
    for (const e of [-1, 1]) {
      const [x, z] = toLocalPoint(e * u, 0);
      const low = groundHeight(bridge.x + x, bridge.z + z) - 6;
      const h = deckHeight(bridge, e * u) - low;
      parts.push([box(3, h, 7), concrete, [x, low + h / 2, z], [0, yaw, 0]]);
    }
  }
  const g = new THREE.Group();
  const W: number[] = [];
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      for (const dir of [-1, 1]) {
        for (let i = 1; i <= 6; i++) {
          const a = e * bridge.post;
          const b = a + ((dir * i) / 6) * (bridge.post - 2);
          const p = toLocalPoint(a, s * 5.5);
          const q = toLocalPoint(b, s * 5.5);
          W.push(
            p[0],
            bridge.y + BRIDGE.tower * (0.55 + i * 0.07),
            p[1],
            q[0],
            deckHeight(bridge, b) + 1,
            q[1],
          );
        }
      }
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(W, 3));
  g.add(
    new THREE.Mesh(mergeParts(parts), matteMaterial),
    new THREE.Mesh(mergeParts(lights), glowingMaterial),
    new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#aab4b8' })),
  );
  bridge.cars = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Group();
    const bus = i === 0;
    m.add(
      new THREE.Mesh(
        mergeParts([
          [
            box(bus ? 9 : 4, bus ? 2.6 : 1, 2),
            bus ? '#c98f2a' : pickRandom(['#7a2a24', '#3a5a7a', '#8f989c', '#2f3a34']),
            [0, bus ? 1.9 : 1, 0],
          ],
          [box(bus ? 8.6 : 2.2, 0.8, 1.8), '#1a2228', [0, bus ? 2.5 : 1.8, 0]],
        ]),
        matteMaterial,
      ),
      new THREE.Mesh(
        mergeParts([
          [box(0.2, 0.4, 1.6), '#fff0c0', [bus ? 4.6 : 2.1, 0.9, 0]],
          [box(0.2, 0.4, 1.6), '#ff2a18', [bus ? -4.6 : -2.1, 0.9, 0]],
        ]),
        glowingMaterial,
      ),
    );
    m.rotation.order = 'YZX';
    g.add(m);
    const s = i % 2 ? 1 : -1;
    return { m, u: randomBetween(-1, 1) * bridge.half, s, v: randomBetween(11, 17) * s };
  });
  bridge.yaw = yaw;
  g.position.set(bridge.x, 0, bridge.z);
  return g;
}
