// Finland, squeezed so that you can cross it in about five minutes. One kilometre is 8 units; x is east and z is south.
import * as THREE from 'three';
import { treeGeo, treeMat, birchMat, snowMat, matte, lit, px } from './look.js';
import { COUNTRIES, LAKES } from './finland.js';
import { KIND, landmark } from './places.js';
export const KM = 8;
const CELL = 16, N = 62, TC = 13, TR = 25, BC = 27, BR = 13, HC = 84, HR = 4;
const BOX = { x0: -440, z0: -920, x1: 350, z1: 650 }, NX = (BOX.x1 - BOX.x0) / 2 + 1, NZ = (BOX.z1 - BOX.z0) / 2 + 1, I0 = BOX.x0 / 2, J0 = BOX.z0 / 2;
export const fromLatLon = (lat, lon) => ({ x: (lon - 26) * Math.cos(lat * Math.PI / 180) * 111.2 * KM, z: -(lat - 65) * 111.2 * KM });
export const latOf = z => 65 - z / KM / 111.2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const hash = (x, z, k = 0) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z, k) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u) * (1 - v) + (hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u) * v; };

/* ---------- cities: name, lat, lon, size in units, landmark ---------- */
export const CITIES = [
  ['Helsinki', 60.2, 24.95, 250, 'cathedral'], ['Tampere', 61.5, 23.8, 190, 'needle'], ['Turku', 60.47, 22.28, 170, 'castle'], ['Oulu', 65.01, 25.52, 165, 'policeman'], ['Jyväskylä', 62.25, 25.7, 135], ['Kuopio', 62.89, 27.65, 130, 'puijo'], ['Lahti', 60.98, 25.63, 135, 'jumps'], ['Joensuu', 62.6, 29.78, 100], ['Lappeenranta', 61.04, 28.16, 95], ['Vaasa', 63.09, 21.66, 100], ['Pori', 61.48, 21.8, 100], ['Rovaniemi', 66.5, 25.73, 110, 'village'], ['Kokkola', 63.83, 23.14, 80], ['Seinäjoki', 62.79, 22.84, 80], ['Kajaani', 64.22, 27.73, 75], ['Mikkeli', 61.69, 27.27, 80], ['Savonlinna', 61.87, 28.9, 75, 'olavinlinna'], ['Kemi', 65.75, 24.6, 70], ['Mariehamn', 60.12, 19.95, 60], ['Pihtipudas', 63.37, 25.58, 40], ['Sodankylä', 67.42, 26.6, 45], ['Kuusamo', 65.97, 29.18, 50], ['Kittilä', 67.65, 24.9, 40], ['Ivalo', 68.66, 27.55, 45], ['Utsjoki', 69.9, 27.02, 35], ['Hanko', 59.85, 23.0, 45], ['North Pole', 72.4, 26, 70, 'pole'],
].map(([name, lat, lon, r, mark]) => ({ name, r, mark, ...fromLatLon(lat, lon) }));

/* ---------- painting the outlines into grids ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
const trace = (g, rings) => { g.beginPath(); for (const r of rings) { g.moveTo(r[0] / 10, r[1] / 10); for (let i = 2; i < r.length; i += 2) g.lineTo(r[i] / 10, r[i + 1] / 10); g.closePath(); } g.fill('evenodd'); };
const onto = (g, s) => { g.setTransform(s, 0, 0, s, -BOX.x0 * s + s, -BOX.z0 * s + s); };
const grab = f => { const g = canvas(NX, NZ); g.fillStyle = '#000'; g.fillRect(0, 0, NX, NZ); g.setTransform(.5, 0, 0, .5, -I0 + .5, -J0 + .5); f(g); const d = g.getImageData(0, 0, NX, NZ).data, o = new Uint8Array(NX * NZ); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o; };
// the real one is another 1,900 km away, which nobody has time for
const polarCap = g => { const p = CITIES.at(-1); g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = 30 + 3 * Math.sin(i * 1.9); g.lineTo(p.x / KM + Math.cos(a) * r, p.z / KM + Math.sin(a) * r); } g.fill(); };
const land = grab(g => { g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; for (const k in COUNTRIES) { trace(g, COUNTRIES[k]); g.stroke(); } polarCap(g); }), fi = grab(g => { g.fillStyle = '#fff'; trace(g, COUNTRIES.Finland); }), lake = grab(g => { g.fillStyle = '#fff'; for (const [, r] of LAKES) trace(g, r); });
const LAND = 0, ICE = 1, SEA = 2, type = new Uint8Array(NX * NZ), high = new Float32Array(NX * NZ), town = new Float32Array(NX * NZ), shore = new Uint8Array(NX * NZ).fill(40);
for (const c of CITIES) { const R = c.r / CELL + 3; for (let j = Math.floor(c.z / CELL - R); j <= c.z / CELL + R; j++) for (let i = Math.floor(c.x / CELL - R); i <= c.x / CELL + R; i++) { const k = (j - J0) * NX + i - I0; town[k] = Math.max(town[k], 1 - smooth(c.r * .75, c.r + 40, Math.hypot(i * CELL - c.x, j * CELL - c.z))); } }
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const k = j * NX + i, lat = 65 - (j + J0) * 2 / 111.2, X = i + I0, Z = j + J0;
  if (land[k] < 128) type[k] = SEA; else if (lake[k] > 110) type[k] = ICE;
  else if (town[k] < .05) { const wet = .165 + .075 * smooth(60.6, 61.4, lat) * (1 - smooth(63.6, 64.6, lat)) * smooth(-90, -10, X); if (noise(X * .23, Z * .16, 21) * .7 + noise(X * .5, Z * .42, 22) * .3 < wet) type[k] = ICE; }   // the thousands of lakes too small for the map data
  if (type[k]) shore[k] = 0;
}
for (const c of CITIES) if (c.mark) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = (Math.round(c.z / CELL) + j - J0) * NX + Math.round(c.x / CELL) + i - I0; type[k] = LAND; shore[k] = Math.max(shore[k], 40); }   // solid ground under every landmark
for (const [a, b, s] of [[1, 0, 1], [NX * NZ - 2, NX * NZ, -1]]) for (let k = a; k !== (s > 0 ? NX * NZ : -1) && k >= 0; k += s) for (const n of [k - s, k - NX * s]) if (n >= 0 && n < NX * NZ) shore[k] = Math.min(shore[k], shore[n] + 1);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (type[k]) continue; const X = i + I0, Z = j + J0, lat = 65 - Z * 2 / 111.2;
  // much steeper than the real thing: long ridges in the south and east, a flat west coast, and proper fells in Lapland
  const fell = smooth(66.3, 68.2, lat), plain = (1 - smooth(-95, -45, X)) * smooth(61.8, 62.6, lat) * (1 - smooth(64.6, 65.4, lat)), hilly = (.62 + .38 * smooth(60.4, 62, lat)) * (1 - .85 * plain) * (1 - fell * .5);
  const ridge = (f, s) => 1 - Math.abs(2 * noise(X * f, Z * f, s) - 1); high[k] = 1.3 + Math.min(1, shore[k] / 5) * (1 - town[k] * .85) * (noise(X * .09, Z * .09, 3) * 14 * hilly + noise(X * .25, Z * .25, 4) * 5 + hilly * ridge(.075, 6) ** 3 * 62 + fell * (ridge(.06, 7) ** 2 * 85 + noise(X * .1, Z * .1, 5) ** 2 * 85)); }
// no slope steeper than Santa can climb: 11 units up for every 16 along
for (let k = NX; k < NX * NZ; k++) high[k] = Math.min(high[k], high[k - 1] + 11, high[k - NX] + 11);
for (let k = NX * (NZ - 1) - 1; k >= 0; k--) high[k] = Math.min(high[k], high[k + 1] + 11, high[k + NX] + 11);
const at = (A, i, j) => A[clamp(j - J0, 0, NZ - 1) * NX + clamp(i - I0, 0, NX - 1)];
export function ground(x, z) { const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (a + b <= 1) { const o = at(high, i, j); return o + (at(high, i + 1, j) - o) * a + (at(high, i, j + 1) - o) * b; } const o = at(high, i + 1, j + 1); return o + (at(high, i, j + 1) - o) * (1 - a) + (at(high, i + 1, j) - o) * (1 - b); }
const near = (A, x, z) => at(A, Math.round(x / CELL), Math.round(z / CELL)), dry = (x, z, r) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (near(type, x + a, z + b)) return false; return true; };

/* ---------- where am I ---------- */
const bounds = r => { const b = [1e9, 1e9, -1e9, -1e9]; for (const a of r) for (let i = 0; i < a.length; i += 2) { b[0] = Math.min(b[0], a[i]); b[2] = Math.max(b[2], a[i]); b[1] = Math.min(b[1], a[i + 1]); b[3] = Math.max(b[3], a[i + 1]); } return b; };
const named = LAKES.filter(l => l[0]).map(([n, r]) => [n, r, bounds(r)]);
const within = (rings, x, y) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const PARTS = { Saimaa: [['Saimaa', 61.3, 28.2], ['Haukivesi', 62.1, 28.5], ['Kallavesi', 62.85, 27.7], ['Pyhäselkä', 62.5, 29.75], ['Puruvesi', 61.85, 29.4]], 'Päijänne': [['Päijänne', 61.6, 25.5], ['Keitele', 62.9, 26], ['Konnevesi', 62.6, 26.5]] };
export function whereIs(x, z) {
  const X = x / KM * 10, Z = z / KM * 10, lat = latOf(z), lon = 26 + x / KM / 111.2 / Math.cos(lat * Math.PI / 180), t = near(type, x, z), home = near(fi, x, z) > 100;
  let c = null, d = 1e9; for (const q of CITIES) { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; c = q; } }
  if (c && d < (c.mark === 'pole' ? 150 : c.r)) return { text: c.name, city: c, home: true };
  if (t === SEA) return { text: lat < 60.6 && lon > 22.9 ? 'Gulf of Finland' : lat < 60.7 && lon > 20.4 ? 'Archipelago Sea' : lat > 69 ? 'Arctic Ocean' : 'Gulf of Bothnia', home: true };
  if (!home) { for (const k in COUNTRIES) if (k !== 'Finland' && within(COUNTRIES[k], X, Z)) return { text: k, home: false }; }
  if (t === ICE) for (const [n, r, b] of named) if (X > b[0] && X < b[2] && Z > b[1] && Z < b[3] && within(r, X, Z)) { if (!PARTS[n]) return { text: n, home: true }; let m, e = 1e9; for (const [p, a, o] of PARTS[n]) { const q = fromLatLon(a, o), f = Math.hypot(q.x - x, q.z - z); if (f < e) { e = f; m = p; } } return { text: m, home: true }; }
  return { text: 'Near ' + c.name, home: true };
}
export const EDGE = { x0: -400 * KM, x1: 315 * KM, z0: -890 * KM, z1: 612 * KM };

/* ---------- the paper map: one pixel is one kilometre ---------- */
export const MAP = { x0: BOX.x0, z0: BOX.z0, c: null };
{ const w = BOX.x1 - BOX.x0, h = BOX.z1 - BOX.z0, g = canvas(w, h); g.fillStyle = '#0b1a22'; g.fillRect(0, 0, w, h); g.translate(-BOX.x0, -BOX.z0);
  for (const k in COUNTRIES) { g.fillStyle = k === 'Finland' ? '#8d9a96' : '#2b3a40'; trace(g, COUNTRIES[k]); }
  g.fillStyle = 'rgba(70,84,84,.55)'; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (high[k] > 42 && fi[k] > 128) for (let n = high[k] > 90 ? 2 : 1; n--;) g.fillRect((i + I0) * 2 - 1, (j + J0) * 2 - 1, 2, 2); }
  g.fillStyle = '#294a58'; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (type[k] === ICE && lake[k] <= 110 && fi[k] > 128) g.fillRect((i + I0) * 2 - 1, (j + J0) * 2 - 1, 2, 2); }
  for (const [, r] of LAKES) trace(g, r);
  g.fillStyle = '#c9cfca'; polarCap(g);
  g.strokeStyle = '#8f2418'; g.lineWidth = 1.6; g.beginPath(); for (const r of COUNTRIES.Finland) { g.moveTo(r[0] / 10, r[1] / 10); for (let i = 2; i < r.length; i += 2) g.lineTo(r[i] / 10, r[i + 1] / 10); g.closePath(); } g.stroke(); MAP.c = g.canvas; }

/* ---------- the part you can see ---------- */
const memo = (f, cap) => { let m = new Map(); return (i, j) => { const k = i * 65536 + j; let v = m.get(k); if (v === undefined) { if (m.size > cap) m = new Map(); m.set(k, v = f(i, j)); } return v; }; };
export const isSea = (x, z) => near(type, x, z) === SEA;
export const isLake = (x, z) => near(type, x, z) === ICE;
export const cityAt = (x, z) => { for (const c of CITIES) if (Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < c.r && Math.hypot(c.x - x, c.z - z) < c.r) return c; return null; };
const building = memo((i, j) => { const x = (i + .5) * BC, z = (j + .5) * BC, c = cityAt(x, z); if (!c || hash(i, j, 31) > .86 || !dry(x, z, 9)) return null; const d = Math.hypot(c.x - x, c.z - z); if (c.mark && d < 44) return null; const u = d / c.r + hash(i, j, 32) * .3 - .15, kind = c.r >= 130 && d < c.r * .62 && hash(i, j, 36) < .17 ? 'sky' : c.r > 90 && u < .3 ? 'tower' : u < .62 && c.r > 60 ? 'block' : 'house'; return { x, z, y: ground(x, z), a: hash(i, j, 33) < .5 ? 0 : Math.PI / 2, s: .8 + hash(i, j, 34) * .5, kind, tint: hash(i, j, 35) }; }, 6000);
// Helipads, for the map, and how high a plane must stay to clear the roofs of a city.
export const PADS = CITIES.filter(c => c.r >= 130).flatMap(c => { const out = []; for (let i = Math.floor((c.x - c.r) / BC); i <= (c.x + c.r) / BC; i++) for (let j = Math.floor((c.z - c.r) / BC); j <= (c.z + c.r) / BC; j++) { const b = building(i, j); if (b?.kind === 'sky') out.push({ x: b.x, z: b.z, top: b.y + KIND.sky.h * b.s, city: c }); } return out; });
export const skyline = (x, z) => PADS.some(p => Math.abs(p.x - x) < 45 && Math.abs(p.z - z) < 45) ? 104 : 0;
const cabin = memo((i, j) => { const x = (i + .15 + hash(i, j, 6) * .7) * HC, z = (j + .15 + hash(i, j, 7) * .7) * HC, s = near(shore, x, z); if (hash(i, j, 5) > (s < 4 ? .85 : .25) * (1 - smooth(66.5, 69, latOf(z)) * .5) || !dry(x, z, 8) || cityAt(x, z) || near(fi, x, z) < 128) return null; return { x, z, y: ground(x, z), a: hash(i, j, 8) * 6.28, s: 1, kind: 'cottage', tint: .5 }; }, 3000);
const treeAt = memo((i, j) => { const x = (i + hash(i, j, 1)) * TC, z = (j + hash(i, j, 2)) * TC, lat = latOf(z), y = ground(x, z), line = 150 - 100 * smooth(66, 68.6, lat), bare = Math.max(smooth(68.6, 70, lat) * .8, smooth(line, line + 18, y)); if (hash(i, j) > (.66 + .28 * Math.sin(i * .19) * Math.cos(j * .23)) * (1 - bare) * (1 - near(town, x, z) * .9) || !dry(x, z, 5)) return null; const h = cabin(Math.floor(x / HC), Math.floor(z / HC)); if (h && Math.hypot(h.x - x, h.z - z) < 13) return null; const b = building(Math.floor(x / BC), Math.floor(z / BC)); if (b && Math.hypot(b.x - x, b.z - z) < 12) return null; return { x, z, y, s: (8 + hash(i, j, 3) * 7) * (1 - smooth(67, 70, lat) * .45), dead: hash(i, j, 9) < .2, key: i + ',' + j }; }, 24000);
// Addresses on Santa's list: town roofs and lakeside cottages, spread out over the country.
// Of several random lists, keeps the shortest round: nearest chimney first, then home to the Pole.
export function pickChimneys(n, from, rand = Math.random) {
  let best = null, least = 1e9;
  for (let k = 0; k < 10; k++) { const set = draft(n, rand), left = [...set]; let at = from, d = 0; const go = q => { d += Math.hypot(q.x - at.x, q.z - at.z); at = q; }; while (left.length) { left.sort((a, b) => Math.hypot(b.x - at.x, b.z - at.z) - Math.hypot(a.x - at.x, a.z - at.z)); go(left.pop()); } go(CITIES.at(-1)); if (d < least) { least = d; best = set; } }
  return best;
}
// of a handful of cottages nearby, the one lying lowest among its hills
function valley(p) { const a = Math.floor(p.x / HC), b = Math.floor(p.z / HC); let best = null, deep = -1e9; for (let i = a - 2; i <= a + 2; i++) for (let j = b - 2; j <= b + 2; j++) { const c = cabin(i, j); if (!c || near(shore, c.x, c.z) > 4) continue; let h = 0; for (let k = 0; k < 8; k++) h += ground(c.x + Math.cos(k * .785) * 130, c.z + Math.sin(k * .785) * 130) / 8; if (h - c.y > deep) { deep = h - c.y; best = c; } } return best; }
function draft(n, rand) {
  const out = [], far = (x, z, km) => out.every(o => Math.hypot(o.x - x, o.z - z) > km * KM), add = (b, name) => out.push({ ...b, name, top: b.y + KIND[b.kind].h * b.s + 5, done: false });
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const km = tries < 1500 ? 105 : tries < 3000 ? 60 : 20;
    if (out.length % 2 === 0) { const c = CITIES[rand() * (CITIES.length - 1) | 0], a = rand() * 6.28, d = c.r * (.25 + rand() * .6), b = building(Math.floor((c.x + Math.cos(a) * d) / BC), Math.floor((c.z + Math.sin(a) * d) / BC)); if (b && b.kind !== 'tower' && b.kind !== 'sky' && PADS.every(p => Math.hypot(p.x - b.x, p.z - b.z) > 60) && c.name !== 'Mariehamn' && far(b.x, b.z, km)) add(b, c.name); }
    else { const p = fromLatLon(60.4 + rand() * 8, 22 + rand() * 8), c = valley(p); if (c && near(shore, c.x, c.z) < 5 && far(c.x, c.z, km)) { let t, e = 1e9; for (const q of CITIES) { const f = Math.hypot(q.x - c.x, q.z - c.z); if (f < e) { e = f; t = q; } } add(c, 'cottage near ' + t.name); } }
  }
  return out;
}
const TINT = ['#ffffff', '#ffe2b8', '#ffc9b0', '#dfe8d0', '#cfe0f0', '#fff0c0'].map(c => new THREE.Color(c));
const glowTex = px(48, g => { for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const k = Math.max(0, 1 - Math.hypot((x - 23.5) / 24, (47 - y) / 48)) ** 2 * .8; g.fillStyle = `rgb(${255 * k | 0},${165 * k | 0},${70 * k | 0})`; g.fillRect(x, y, 1, 1); } });

export class World {
  constructor(scene) {
    const n = N + 1, P = new Float32Array(n * n * 3), U = [], I = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { P[(j * n + i) * 3] = (i - N / 2) * CELL; P[(j * n + i) * 3 + 2] = (j - N / 2) * CELL; U.push((i - N / 2) * CELL / 8, (j - N / 2) * CELL / 8); if (i < N && j < N) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, c, b, b, c, d); } }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    this.land = new THREE.Mesh(g, snowMat); this.land.frustumCulled = false; scene.add(this.land);
    this.trees = new THREE.InstancedMesh(treeGeo, treeMat, (TR * 2 + 1) ** 2); this.birches = new THREE.InstancedMesh(treeGeo, birchMat, 900); for (const t of [this.trees, this.birches]) { t.frustumCulled = false; scene.add(t); }
    this.sets = {}; for (const k in KIND) { const cap = k === 'cottage' ? (HR * 2 + 1) ** 2 : (BR * 2 + 1) ** 2, a = new THREE.InstancedMesh(KIND[k].g[0], matte, cap), b = new THREE.InstancedMesh(KIND[k].g[1], lit, cap); b.instanceMatrix = a.instanceMatrix; a.setColorAt(0, TINT[0]); for (const m of [a, b]) { m.count = 0; m.frustumCulled = false; scene.add(m); } this.sets[k] = [a, b]; }
    this.marks = CITIES.filter(c => c.mark).map(c => { const m = landmark(c.mark); m.g.position.set(c.x, ground(c.x, c.z), c.z); m.g.visible = false; scene.add(m.g); return { ...m, x: c.x, z: c.z, y: m.g.position.y }; });
    this.glows = CITIES.map(c => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.renderOrder = -4; m.frustumCulled = false; scene.add(m); return { m, c }; });
    this.reset();
  }
  reset() { this.felled = new Set(); this.k = this.t = this.b = this.h = null; this.cabins = []; }
  hitTree(x, y, z, r) { const a = Math.floor(x / TC), b = Math.floor(z / TC); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const t = treeAt(i, j); if (t && !this.felled.has(t.key) && y < t.y + t.s * .92 && Math.hypot(t.x - x, t.z - z) < r + (1 - (y - t.y) / t.s) * 1.6) return t; } return null; }
  hitHouse(x, y, z) {
    const test = (b, r, h) => b && y < b.y + h && Math.hypot(b.x - x, b.z - z) < r ? { x: b.x, z: b.z, top: b.y + h, r, pad: b.kind === 'sky' } : null;
    for (const m of this.marks) { const q = test(m, m.r, m.h); if (q) return { ...q, what: 'a landmark' }; }
    for (const [f, C] of [[building, BC], [cabin, HC]]) { const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const o = f(i, j), q = o && test(o, KIND[o.kind].r, KIND[o.kind].h * o.s); if (q) return { ...q, what: { house: 'a house', block: 'a block of flats', tower: 'a tower block', sky: 'a skyscraper', cottage: 'a cottage' }[o.kind] }; } } return null;
  }
  clear(x, z, r) { for (let i = Math.floor((x - r) / TC); i <= (x + r) / TC; i++) for (let j = Math.floor((z - r) / TC); j <= (z + r) / TC; j++) this.felled.add(i + ',' + j); this.t = null; }
  fell(t) { this.felled.add(t.key); this.t = null; }
  fill(set, list) { list.forEach((o, n) => { const c = Math.cos(o.a), s = Math.sin(o.a); set[0].instanceMatrix.array.set([c, 0, -s, 0, 0, o.s, 0, 0, s, 0, c, 0, o.x, o.y, o.z, 1], n * 16); set[0].setColorAt(n, TINT[o.tint * TINT.length | 0]); }); set[0].count = set[1].count = list.length; set[0].instanceMatrix.needsUpdate = set[0].instanceColor.needsUpdate = true; }
  update(p, eye) {
    const ci = Math.round(p.x / CELL), cj = Math.round(p.z / CELL);
    if (this.k !== ci + ',' + cj) {
      this.k = ci + ',' + cj; this.land.position.set(ci * CELL, 0, cj * CELL); const { position: P, normal: Nn, color: C } = this.geo.attributes, n = N + 1;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const q = (j * n + i) * 3, a = ci + i - N / 2, b = cj + j - N / 2, dx = at(high, a - 1, b) - at(high, a + 1, b), dz = at(high, a, b - 1) - at(high, a, b + 1), l = Math.hypot(dx, CELL * 2, dz), t = at(type, a, b), w = at(town, a, b);
        P.array[q + 1] = at(high, a, b); Nn.array[q] = dx / l; Nn.array[q + 1] = CELL * 2 / l; Nn.array[q + 2] = dz / l;
        C.array[q] = t === SEA ? .02 : t ? .1 : 1; C.array[q + 1] = t === SEA ? .06 : t ? .22 : 1 - w * .2; C.array[q + 2] = t === SEA ? .1 : t ? .3 : 1 - w * .3;
      }
      P.needsUpdate = Nn.needsUpdate = C.needsUpdate = true;
    }
    const ti = Math.floor(p.x / TC), tj = Math.floor(p.z / TC);
    if (this.t !== ti + ',' + tj) { this.t = ti + ',' + tj; let n1 = 0, n2 = 0; for (let i = ti - TR; i <= ti + TR; i++) for (let j = tj - TR; j <= tj + TR; j++) { const t = treeAt(i, j); if (!t || this.felled.has(t.key)) continue; const a = t.s * 7, c = Math.cos(a) * t.s, s = Math.sin(a) * t.s, dead = t.dead && n2 < 900, A = (dead ? this.birches : this.trees).instanceMatrix.array, o = (dead ? n2++ : n1++) * 16; A[o] = c; A[o + 1] = 0; A[o + 2] = -s; A[o + 3] = 0; A[o + 4] = 0; A[o + 5] = t.s; A[o + 6] = 0; A[o + 7] = 0; A[o + 8] = s; A[o + 9] = 0; A[o + 10] = c; A[o + 11] = 0; A[o + 12] = t.x; A[o + 13] = t.y; A[o + 14] = t.z; A[o + 15] = 1; } this.trees.count = n1; this.birches.count = n2; this.trees.instanceMatrix.needsUpdate = this.birches.instanceMatrix.needsUpdate = true; }
    const bi = Math.floor(p.x / BC), bj = Math.floor(p.z / BC);
    if (this.b !== bi + ',' + bj) { this.b = bi + ',' + bj; const L = { house: [], block: [], tower: [], sky: [] }; for (let i = bi - BR; i <= bi + BR; i++) for (let j = bj - BR; j <= bj + BR; j++) { const o = building(i, j); if (o) L[o.kind].push(o); } for (const k in L) this.fill(this.sets[k], L[k]); }
    const hi = Math.floor(p.x / HC), hj = Math.floor(p.z / HC);
    if (this.h !== hi + ',' + hj) { this.h = hi + ',' + hj; this.cabins = []; for (let i = hi - HR; i <= hi + HR; i++) for (let j = hj - HR; j <= hj + HR; j++) { const o = cabin(i, j); if (o) this.cabins.push(o); } this.fill(this.sets.cottage, this.cabins); }
    for (const m of this.marks) m.g.visible = Math.hypot(m.x - p.x, m.z - p.z) < 520;
    for (const { m, c } of this.glows) { const dx = c.x - eye.x, dz = c.z - eye.z, d = Math.hypot(dx, dz); m.visible = d < 2600 && d > 150; if (!m.visible) continue; const k = Math.min(1, 520 / d); m.position.set(eye.x + dx * k, Math.min(eye.y * .85, 40) - 14, eye.z + dz * k); m.rotation.y = Math.atan2(-dx, -dz); m.scale.set(c.r * 6 * k, c.r * 2.1 * k, 1); m.material.opacity = smooth(150, 420, d) * (1 - smooth(1500, 2600, d)) * .38; }
  }
}
