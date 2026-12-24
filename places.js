// Buildings and the landmarks that tell you which city you are about to hit.
import * as THREE from 'three';
import { merge, box, cyl, cone, matte, lit, rnd, cottage } from './look.js';
const X = Math.PI / 2, WARM = ['#d9a24a', '#c98f45', '#e0b870', '#b9762f'];
// a box building with rows of windows, some lit
function flats(w, h, d, wall, cols, rows, chance, extra = []) {
  const P = [[box(w, h, d), wall, [0, h / 2, 0]], [box(w + .8, .7, d + .8), '#f3f8fb', [0, h + .3, 0]], [box(w + .6, 9, d + .6), '#4d565e', [0, -4.4, 0]], [box(1.6, 1.8, 1.6), '#7a5a4c', [w * .22, h + 1.2, 0]], [box(.25, 6, .25), '#2a333a', [w / 2 + 3, 3, d / 2 + 3]], ...extra], L = [[box(1.1, .5, 1.1), '#ffd98a', [w / 2 + 3, 6.1, d / 2 + 3]]];
  for (let r = 0; r < rows; r++) for (const [n, len, off, ry] of [[cols, w, d / 2, 0], [cols, w, -d / 2, 0], [cols - 1, d, w / 2, 1], [cols - 1, d, -w / 2, 1]]) for (let c = 0; c < n; c++) {
    const a = (c + .5) / n * len - len / 2, y = (r + .55) / rows * h, on = rnd() < chance, o = off + Math.sign(off) * .06, q = [new THREE.PlaneGeometry(len / n * .5, h / rows * .48), on ? WARM[rnd() * 4 | 0] : '#10171c', ry ? [o, y, a] : [a, y, o], [0, ry ? X : 0, 0]]; (on ? L : P).push(q);
  }
  return [merge(P), merge(L)];
}
// a proper high-rise with a helipad on the roof; only the bigger cities can afford them
function skyscraper() {
  const [a, b] = flats(16, 70, 16, '#7f8b95', 5, 17, .2), P = [[box(12, 3.4, 12), '#59646c', [0, 72, 0]], [cyl(9.4, 8.4, 1.4, 16), '#3a4248', [0, 74.6, 0]], [cyl(9.2, 9.2, .14, 16), '#20262a', [0, 75.4, 0]], [box(17.2, 1.6, 17.2), '#59646c', [0, 24, 0]], [box(17.2, 1.6, 17.2), '#59646c', [0, 48, 0]]], L = [[new THREE.RingGeometry(6.2, 7.1, 20).rotateX(-X), '#ffcf3a', [0, 75.65, 0]]];
  for (const [w, d, x] of [[1.3, 7, -2.2], [1.3, 7, 2.2], [3.4, 1.3, 0]]) L.push([box(w, .12, d), '#f4f4ea', [x, 75.6, 0]]); for (let i = 0; i < 8; i++) { const q = i / 8 * X * 4; L.push([box(.7, .7, .7), i % 2 ? '#35e06a' : '#ff2a18', [Math.cos(q) * 9, 75.9, Math.sin(q) * 9]]); }
  const join = (g, parts) => { const m = merge(parts), o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, new THREE.Float32BufferAttribute([...g.attributes[k].array, ...m.attributes[k].array], 3)); return o; };
  return [join(a, P), join(b, L)];
}
const ct = cottage().children.map(c => c.geometry);
// [matte, lit], radius and height for bumping into
export const KIND = {
  house: { g: flats(10, 6, 8, '#d9c48a', 3, 2, .22, [[box(11, .5, 5.4), '#f3f8fb', [0, 7.6, 2.3], [.55, 0, 0]], [box(11, .5, 5.4), '#f3f8fb', [0, 7.6, -2.3], [-.55, 0, 0]]]), r: 6, h: 9 },
  block: { g: flats(16, 17, 11, '#cfc3b2', 5, 5, .13), r: 8.5, h: 18 },
  tower: { g: flats(13, 34, 13, '#a9b4bd', 4, 10, .1), r: 8, h: 35 },
  sky: { g: skyscraper(), r: 9.5, h: 76 },
  cottage: { g: ct, r: 5.5, h: 8 },
};
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
const S = '#f3f8fb';
function cathedral() {
  const w = '#f4f2ea', P = [[box(36, 5, 36), '#c9ccc8', [0, 1, 0]], [box(30, 3, 30), '#dfe0da', [0, 4, 0]], [box(17, 13, 17), w, [0, 12, 0]], [cyl(5.2, 5.2, 8, 12), w, [0, 22, 0]], [new THREE.SphereGeometry(6, 12, 6, 0, 7, 0, X), '#3f8f78', [0, 26, 0]], [cyl(.7, .9, 3, 6), w, [0, 33, 0]], [box(.4, 3, .4), '#ffcf5a', [0, 36, 0]], [box(1.8, .4, .4), '#ffcf5a', [0, 36.4, 0]]], L = [];
  for (const r of [0, 1, 2, 3]) { const a = r * X, c = Math.cos(a), s = Math.sin(a); P.push([box(12, 11, 5), w, [s * 10, 11, c * 10], [0, a, 0]], [new THREE.CylinderGeometry(6.6, 6.6, 5, 3), S, [s * 10, 18, c * 10], [X, 0, a], [1, 1, .55]]); for (let i = 0; i < 6; i++) { const q = -5 + i * 2; P.push([cyl(.5, .5, 10, 6), '#fffdf4', [s * 13.4 + c * q, 10.5, c * 13.4 - s * q]]); } L.push([box(3, 5, .2), '#ffcf5a', [s * 12.6, 9, c * 12.6], [0, a, 0]]); const x = (r < 2 ? 1 : -1) * 7.5, z = (r % 2 ? 1 : -1) * 7.5; P.push([cyl(2, 2, 5, 8), w, [x, 20, z]], [new THREE.SphereGeometry(2.3, 8, 4, 0, 7, 0, X), '#3f8f78', [x, 22.4, z]]); }
  ring(8, a => L.push([box(1, 3.4, 1), '#ffd98a', [Math.cos(a) * 4.9, 22, Math.sin(a) * 4.9], [0, -a, 0]])); return { p: [P, L], r: 17, h: 34 };
}
const needle = (h, k = 1) => ({ p: [[[cyl(1.6 * k, 3 * k, h, 8), '#b9c0c4', [0, h / 2, 0]], [cyl(7 * k, 4 * k, 4, 12), '#d5dade', [0, h - 1, 0]], [cyl(7 * k, 7 * k, 2, 12), '#8f999f', [0, h + 5, 0]], [cyl(4 * k, 4 * k, 3, 10), '#d5dade', [0, h + 7, 0]], [cyl(.3, .7, 16 * k, 5), '#c23a2a', [0, h + 14 * k, 0]]], [[cyl(6.6 * k, 6.6 * k, 3, 12), '#ffd98a', [0, h + 2.5, 0]], [box(1, 1, 1), '#ff3018', [0, h + 22 * k, 0]]]], r: 7 * k, h: h + 8 });
function castle(round) {
  const c = '#8f8a80', P = [[box(34, 15, 15), c, [0, 7.5, 0]], [box(35, .8, 9.5), S, [0, 18, 3.7], [.72, 0, 0]], [box(35, .8, 9.5), S, [0, 18, -3.7], [-.72, 0, 0]], [box(40, 9, 22), '#6d6a64', [0, -4, 0]]], L = [];
  for (const [x, z, h] of round ? [[-17, 6, 24], [17, 6, 24], [4, -9, 28]] : [[-17, 0, 26], [17, 0, 26]]) P.push([round ? cyl(5.4, 5.8, h, 10) : box(11, h, 13), '#9b958a', [x, h / 2, z]], [round ? cone(6.4, 8, 10) : new THREE.ConeGeometry(9.4, 7, 4), S, [x, h + 3.8, z], [0, round ? 0 : X / 2, 0]]);
  for (let i = 0; i < 6; i++) for (const z of [-7.6, 7.6]) L.push([box(1, 2, .2), WARM[i % 4], [-10 + i * 4, 8, z]]); return { p: [P, L], r: 20, h: 24 };
}
function jumps() { const P = [], L = []; for (const [z, h] of [[-16, 30], [0, 42], [15, 22]]) { const len = h * 1.55; P.push([box(3, h, 4), '#c9d0d4', [0, h / 2, z]], [box(5, 4, 5), '#8f999f', [0, h + 1, z]], [box(len, 1, 4), S, [len * .4, h * .56, z], [0, 0, -.7]], [box(len, 1.4, 1), '#7d878d', [len * .4, h * .56 - 1.2, z], [0, 0, -.7]]); L.push([box(5.2, 1.4, 5.2), '#ffe9b8', [0, h + 1.4, z]]); for (let i = 1; i < 6; i++) L.push([box(.6, .6, .6), '#dff0ff', [len * .4 + (i / 6 - .5) * len * .76, h * .56 + (.5 - i / 6) * len * .64 + 1.4, z + 2]]); } return { p: [P, L], r: 14, h: 44 }; }
function village() {
  const P = [[cyl(1.2, 1.4, 5, 6), '#5a3a22', [0, 2, 0]]], L = [[new THREE.OctahedronGeometry(2.2), '#ffe15a', [0, 39, 0]]];
  for (let i = 0; i < 5; i++) { const r = 11 - i * 2, y = 7 + i * 6.4; P.push([cone(r, 10, 9), i % 2 ? '#1f5a44' : '#174436', [0, y + 1, 0]], [cone(r * .5, 4.6, 9), S, [0, y + 3.9, 0]]); ring(8, (a, k) => L.push([box(.9, .9, .9), ['#ff3018', '#ffcf5a', '#58a8ff', '#ff8adf'][(k + i) % 4], [Math.cos(a) * r * .86, y - 2.8, Math.sin(a) * r * .86]])); }
  for (const [x, z] of [[-24, 8], [24, 8], [0, 27], [-16, -20], [16, -20]]) { P.push([box(12, 5, 9), '#7a4a2c', [x, 2.5, z]], [cone(10, 13, 4), S, [x, 11.4, z], [0, X / 2, 0]], [cone(2, 5, 4), '#b3261e', [x, 19, z], [0, X / 2, 0]]); L.push([box(8, 2, 9.2), '#ffcf5a', [x, 2.6, z]]); }
  return { p: [P, L], r: 9, h: 38 };
}
function policeman() {                                    // Oulu's market square has a statue of a very round policeman
  const b = '#8fa384', d = '#6c8063'; return { p: [[[cyl(6, 7, 4, 10), '#8d8d88', [0, 2, 0]], [new THREE.SphereGeometry(5, 9, 7), b, [0, 13, 0], [0, 0, 0], [1.05, 1.15, 1]], [new THREE.SphereGeometry(2.6, 8, 6), b, [0, 20.5, 0]], [cyl(2.9, 2.6, 1.4, 9), d, [0, 22.6, 0]], [cyl(2.8, 2.8, .4, 9), d, [0, 21.9, 1]], [cyl(1.5, 1.7, 6, 7), d, [-2, 6, 0]], [cyl(1.5, 1.7, 6, 7), d, [2, 6, 0]], [cyl(1.1, 1.1, 7, 6), b, [-5.2, 13.5, 0], [0, 0, -.35]], [cyl(1.1, 1.1, 7, 6), b, [5.2, 13.5, 0], [0, 0, .35]], [box(9, .8, 9.8), d, [0, 11.5, 0]]], [[box(1, 1, 1), '#ffe9b8', [7, 4.6, 7]], [box(1, 1, 1), '#ffe9b8', [-7, 4.6, 7]]]], r: 6, h: 23 };
}
function pole() {
  const P = [[cyl(9, 11, 3, 12), S, [0, 1, 0]]], L = [[new THREE.SphereGeometry(4, 9, 6), '#ffcf5a', [0, 44, 0]]]; for (let i = 0; i < 10; i++) P.push([cyl(2, 2, 4, 9), i % 2 ? '#f8f8f4' : '#d0281e', [0, 4 + i * 4, 0]]);
  return { p: [P, L], r: 5, h: 46 };
}
const MAKE = { pole, cathedral, needle: () => needle(62), puijo: () => needle(34, .9), castle: () => castle(0), olavinlinna: () => castle(1), jumps, village, policeman };
export function landmark(name) { const m = MAKE[name](), g = new THREE.Group(); g.add(new THREE.Mesh(merge(m.p[0]), matte), new THREE.Mesh(merge(m.p[1]), lit)); return { g, r: m.r, h: m.h }; }
