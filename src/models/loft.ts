import * as THREE from 'three';
import { vec3 } from '../core/math';

const Z_AXIS = vec3(0, 0, 1);

export function frames(rings: number[][], samples: number) {
  const curve = new THREE.CatmullRomCurve3(
    rings.map((r) => vec3(r[0], r[1], r[2])),
    false,
    'centripetal',
  );
  const count = samples || rings.length - 1;
  const out = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const scaled = t * (rings.length - 1);
    const index = Math.min(Math.floor(scaled), rings.length - 2);
    const fraction = scaled - index;
    const eased = fraction * fraction * (3 - 2 * fraction);
    const from = rings[index];
    const to = rings[index + 1];
    const tangent = curve.getTangent(t);
    const up = new THREE.Vector3().crossVectors(Z_AXIS, tangent);
    if (up.lengthSq() < 1e-4) {
      up.set(0, 1, 0);
    }
    up.normalize();
    out.push({
      t,
      p: curve.getPoint(t),
      up,
      side: new THREE.Vector3().crossVectors(tangent, up).normalize(),
      a: from[3] + (to[3] - from[3]) * eased,
      b: from[4] + (to[4] - from[4]) * eased,
    });
  }
  return out;
}

interface LoftOptions {
  radial?: number;
  samples?: number;
  color?: (u: number, v: number, point: THREE.Vector3) => string;
}

/** Stretches a skin over rings of [x, y, z, height, width]. */
export function loft(rings: number[][], { radial = 8, samples = 0, color }: LoftOptions = {}) {
  const crossSections = frames(rings, samples);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const vertexColor = new THREE.Color();
  const ringSize = radial + 1;
  const push = (p: THREE.Vector3, u: number, v: number) => {
    positions.push(p.x, p.y, p.z);
    uvs.push(u, v);
    if (color) {
      vertexColor.set(color(u, v, p));
      colors.push(vertexColor.r, vertexColor.g, vertexColor.b);
    }
  };
  for (const frame of crossSections) {
    for (let j = 0; j <= radial; j++) {
      const angle = (j / radial) * Math.PI * 2;
      push(
        frame.p
          .clone()
          .addScaledVector(frame.up, Math.cos(angle) * frame.a)
          .addScaledVector(frame.side, Math.sin(angle) * frame.b),
        frame.t,
        j / radial,
      );
    }
  }
  for (let i = 0; i < crossSections.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const angle = i * ringSize + j;
      const b = angle + 1;
      const d = angle + ringSize;
      const e = d + 1;
      indices.push(angle, b, d, b, e, d);
    }
  }
  for (const [i, flip] of [
    [0, 1],
    [crossSections.length - 1, 0],
  ]) {
    // end caps
    const center = positions.length / 3;
    push(crossSections[i].p, crossSections[i].t, 0.5);
    for (let j = 0; j < radial; j++) {
      const angle = i * ringSize + j;
      if (flip) {
        indices.push(center, angle + 1, angle);
      } else {
        indices.push(center, angle, angle + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (color) {
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export const sampleCurve = (points: number[][], x: number) => {
  if (x <= points[0][0]) {
    return points[0][1];
  }
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i][0]) {
      const P = (k: number) => points[Math.max(0, Math.min(points.length - 1, k))][1];
      const t = (x - points[i - 1][0]) / (points[i][0] - points[i - 1][0]);
      const a = P(i - 2);
      const b = P(i - 1);
      const c = P(i);
      const d = P(i + 1);
      return (
        0.5 *
        (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
      );
    }
  }
  return points.at(-1)![1];
};
