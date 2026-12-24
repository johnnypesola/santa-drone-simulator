import * as THREE from 'three';
import { pixelTexture } from '../graphics/textures';
import { type Part, box, cone, cylinder, mergeParts } from '../graphics/geometry';
import { HALF_PI } from '../core/math';
import { applyPs1Look, glowingMaterial, matteMaterial } from '../graphics/ps1';
import { randomBetween } from '../core/random';

export function drawGoose(pose: number, flip: boolean) {
  const width = 34;
  const height = 28;
  const pixels = Array.from({ length: height }, () => Array<string | null>(width).fill(null));
  const dot = (x: number, y: number, color: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (pixels[y] && x >= 0 && x < width) {
      pixels[y][x] = color;
    }
  };
  const oval = (cx: number, cy: number, a: number, b: number, color: string) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1) {
          pixels[y][x] = color;
        }
      }
    }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, color: string) => {
    for (let t = 0; t <= 1; t += 0.03) {
      for (let k = 0; k < w; k++) {
        dot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + k - w / 2, color);
      }
    }
  };
  oval(14, 15, 9, 4.4, '#9a6b3c');
  oval(14, 17.5, 7, 2.2, '#e9dcc0');
  for (let i = 0; i < 5; i++) {
    line(5 - i, 13 + i * 0.5, 6, 15, 2, '#5a3a20');
  }
  line(21, 14, 27, 9, 3, '#2a2a30');
  oval(28, 8, 3, 2.6, '#2a2a30');
  dot(27, 9, '#fff');
  dot(27, 10, '#fff');
  dot(28, 10, '#fff');
  line(31, 8.6, 33, 9, 2, '#ff9a2a');
  if (pose === 3) {
    for (const [x, y] of [
      [28, 6],
      [30, 8],
      [30, 6],
      [28, 8],
      [29, 7],
    ]) {
      dot(x, y, '#fff');
    }
    line(11, 13, 6, 3, 5, '#c08a50');
    line(17, 13, 20, 2, 5, '#c08a50');
    line(12, 19, 10, 24, 1, '#ff9a2a');
    line(16, 19, 18, 24, 1, '#ff9a2a');
  } else {
    dot(29, 7, '#fff');
    const y = [2, 13, 24][pose];
    const x = [9, 4, 9][pose];
    for (let i = 0; i < 7; i++) {
      line(
        11 + i,
        13.5,
        x + i * 0.8,
        y + Math.abs(i - 3) * 0.5,
        2,
        i < 2 ? '#5a3a20' : i % 2 ? '#c08a50' : '#ab7743',
      );
    }
  }
  return pixelTexture(
    width,
    (ctx) => {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let q = pixels[y][x];
          if (!q) {
            for (const [a, b] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              if (pixels[y + b]?.[x + a]) {
                q = '#0c0c14';
              }
            }
          }
          if (q) {
            ctx.fillStyle = q;
            ctx.fillRect(flip ? width - 1 - x : x, y, 1, 1);
          }
        }
      }
    },
    height,
  );
}

export function createWitch() {
  const k = '#1d1826';
  const p = '#4a2a6a';
  const g = '#7fbf5a';
  const P: Part[] = [
    [cylinder(0.07, 0.07, 5, 5), '#8a5a2c', [0.2, 0, 0], [0, 0, HALF_PI]],
    [cone(0.55, 1.6, 7), '#c79a4a', [-2.8, 0, 0], [0, 0, -HALF_PI]],
    [cylinder(0.24, 0.2, 0.3, 6), '#d0281e', [-2, 0, 0], [0, 0, HALF_PI]],
    [cone(0.75, 2, 7), p, [-0.35, 0.9, 0], [0, 0, -0.25]],
    [box(1.1, 0.35, 0.5), p, [0.3, 0.25, 0]],
    [box(0.25, 0.8, 0.2), k, [0.75, -0.2, 0.2]],
    [box(0.25, 0.8, 0.2), k, [0.75, -0.2, -0.2]],
    [box(1.1, 0.16, 0.16), p, [0.45, 0.95, 0.35], [0, 0.25, -0.6]],
    [box(1.1, 0.16, 0.16), p, [0.45, 0.95, -0.35], [0, -0.25, -0.6]],
    [box(0.5, 0.55, 0.46), g, [0.05, 2, 0]],
    [box(0.4, 0.14, 0.12), g, [0.42, 1.95, 0], [0, 0, -0.3]],
    [box(0.12, 0.8, 0.6), '#d8d4c8', [-0.26, 1.9, 0]],
    [cylinder(0.85, 0.85, 0.08, 9), k, [0, 2.3, 0], [0, 0, 0.12]],
    [cone(0.45, 1.5, 7), k, [-0.12, 3, 0], [0, 0, 0.22]],
    [cylinder(0.47, 0.47, 0.16, 7), '#e08a2a', [-0.02, 2.42, 0], [0, 0, 0.15]],
  ];
  for (let i = 0; i < 4; i++) {
    P.push([
      box(1.1, 0.06, 0.55),
      i % 2 ? k : '#2c2238',
      [-1.2 - i * 0.5, 1.3 - i * 0.12, (i - 1.5) * 0.28],
      [0, 0, 0.12 * i],
    ]);
  }
  const m = new THREE.Group();
  m.add(
    new THREE.Mesh(mergeParts(P), matteMaterial),
    new THREE.Mesh(
      mergeParts([
        [box(0.05, 0.1, 0.1), '#ffe15a', [0.31, 2.1, 0.12]],
        [box(0.05, 0.1, 0.1), '#ffe15a', [0.31, 2.1, -0.12]],
      ]),
      glowingMaterial,
    ),
  );
  m.scale.setScalar(1.7);
  m.rotation.order = 'YZX';
  m.visible = false;
  return m;
}

export const cloudGeometry = (() => {
  const P: Part[] = [];
  const c = ['#23282f', '#1a1e25', '#2c323a', '#15181e'];
  for (let i = 0; i < 30; i++) {
    const a = randomBetween(0, 6.28);
    const d = Math.sqrt(randomBetween(0, 1)) * 82;
    const k = 1 - d / 120;
    P.push([
      new THREE.IcosahedronGeometry(1, 1),
      c[i % 4],
      [Math.cos(a) * d, randomBetween(-4, 26) * k + 8, Math.sin(a) * d],
      [randomBetween(0, 3), randomBetween(0, 3), 0],
      [
        randomBetween(24, 40) * (k + 0.25),
        randomBetween(12, 24) * (k + 0.2),
        randomBetween(24, 40) * (k + 0.25),
      ],
    ]);
  }
  return mergeParts(P);
})();

export const cloudMaterial = applyPs1Look(
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
);

export const flashingCloudMaterial = applyPs1Look(
  new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    emissive: '#7f8aa0',
    emissiveIntensity: 0.5,
  }),
);
