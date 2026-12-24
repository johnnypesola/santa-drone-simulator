import * as THREE from 'three';
import { randomBetween } from '../core/random';
import { type Part, box, mergeParts } from '../graphics/geometry';
import { applyPs1Look } from '../graphics/ps1';
import { MAST_HEIGHT, POWER_LINE } from '../config';

export const warningLightMaterial = new THREE.MeshBasicMaterial({ color: '#ff2a18', fog: false });

export const frontGeometry = (() => {
  const P: Part[] = [];
  const c = ['#1b2027', '#14181e', '#22272f', '#101318'];
  for (let i = 0; i < 95; i++) {
    const u = randomBetween(-1, 1);
    const w = randomBetween(-1, 1);
    P.push([
      new THREE.IcosahedronGeometry(1, 1),
      c[i % 4],
      [u * 390, randomBetween(8, 60), w * 70],
      [randomBetween(0, 3), randomBetween(0, 3), 0],
      [randomBetween(34, 62), randomBetween(16, 40), randomBetween(28, 46)],
    ]);
  }
  const g = mergeParts(P);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0) {
      p.setY(i, p.getY(i) * 0.06);
    }
  }
  g.computeVertexNormals();
  return g;
})();

export const createFrontMaterial = () =>
  applyPs1Look(
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide,
      emissive: '#34404f',
      fog: false,
    }),
  ); // no fog, so the front stands out from afar; tick() fades it in

const STEEL_COLOR = '#59636a';

export const pylonGeometry = (() => {
  const P: Part[] = [];
  for (const s of [-1, 1]) {
    P.push([box(0.6, 37, 0.6), STEEL_COLOR, [0, 17.5, s * 2.6], [s * -0.12, 0, 0]]);
  }
  for (const [y, l] of [
    [POWER_LINE.low + 1.6, 17],
    [POWER_LINE.high + 1.6, 12],
  ]) {
    P.push([box(0.6, 0.6, l), STEEL_COLOR, [0, y, 0]]);
  }
  for (let i = 0; i < 5; i++) {
    P.push([box(0.3, 6.5, 0.3), STEEL_COLOR, [0, 4 + i * 6, 0], [i % 2 ? 0.75 : -0.75, 0, 0]]);
  }
  return mergeParts(P);
})();

export const mastGeometry = (() => {
  const P: Part[] = [];
  for (const [x, z] of [
    [1, 0],
    [-0.5, 0.87],
    [-0.5, -0.87],
  ]) {
    P.push([box(0.35, MAST_HEIGHT, 0.35), '#8a8f90', [x * 1.4, MAST_HEIGHT / 2, z * 1.4]]);
    const L = Math.hypot(118, 46);
    P.push([
      box(0.16, L, 0.16),
      '#3a4246',
      [x * 24, 59, z * 24],
      [0, Math.atan2(-z, x), Math.atan2(46, 118)],
    ]);
  }
  for (let i = 0; i < 24; i++) {
    P.push([box(3, 0.3, 3), i % 6 < 3 ? '#8f2a1e' : '#a9aca8', [0, 3 + i * 6.2, 0], [0, i, 0]]);
  }
  return mergeParts(P);
})();

export const lampGeometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
