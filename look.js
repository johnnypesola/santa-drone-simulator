// The "nineties console" look: wobbling vertices, dithered colour, tiny textures, and the models that wear it.
import * as THREE from 'three';
import { buildTrain } from './models.js';
export const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261223);
export const R = (a, b) => a + rnd() * (b - a);
const D = THREE.DoubleSide;
export const res = { value: new THREE.Vector2(400, 270) };
export const ps1 = (m, snap = 1) => {
  m.onBeforeCompile = sh => {
    sh.uniforms.uRes = res;
    sh.vertexShader = 'uniform vec2 uRes;\n' + sh.vertexShader.replace('#include <fog_vertex>', (snap ? 'vec4 sn=gl_Position; if(sn.w>.1) sn.xy=floor(sn.xy/sn.w*uRes*.45+.5)/(uRes*.45)*sn.w; gl_Position=sn;\n' : '') + '#include <fog_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', 'ivec2 q=ivec2(gl_FragCoord.xy)&3; int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); float d=(float(b[q.y*4+q.x])+.5)/16.; gl_FragColor.rgb=floor(gl_FragColor.rgb*20.+d)/20.;');
  };
  m.customProgramCacheKey = () => 'ps1' + snap; return m;
};
export const px = (w, f, h = w) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
};
export const speck = (a, bs, n = 32, k = 260) => px(n, g => { g.fillStyle = a; g.fillRect(0, 0, n, n); for (let i = 0; i < k; i++) { g.fillStyle = bs[i % bs.length]; g.fillRect(rnd() * n | 0, rnd() * n | 0, 1, 1); } });
const l = (map, o) => ps1(new THREE.MeshLambertMaterial({ map, ...o })), flat = c => ps1(new THREE.MeshLambertMaterial({ color: c }));
const planks = (a, b, c) => px(32, g => { g.fillStyle = a; g.fillRect(0, 0, 32, 32); for (let y = 0; y < 32; y += 8) { g.fillStyle = b; g.fillRect(0, y, 32, 1); g.fillStyle = c; for (let i = 0; i < 9; i++) g.fillRect(rnd() * 32 | 0, y + 2 + rnd() * 5 | 0, 1 + rnd() * 5 | 0, 1); } });
const side = px(128, g => {
  g.fillStyle = '#a81c1c'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 700; i++) { g.fillStyle = ['#8a1316', '#c22a24', '#96181a'][i % 3]; g.fillRect(rnd() * 128 | 0, rnd() * 128 | 0, 2, 1); }
  const O = ['111', '101', '101', '101', '111'], H = ['101', '101', '111', '101', '101'], da = ['000', '000', '111', '000', '000'];
  for (const s of [0, 1]) { g.save(); if (s) { g.translate(128, 128); g.rotate(Math.PI); } g.fillStyle = '#e8b83a'; g.fillRect(4, 5, 120, 2); g.fillRect(4, 30, 120, 2);
    [O, H, da, H, O, H].forEach((G, i) => G.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') { g.fillStyle = '#f6ecd0'; g.fillRect(29 + i * 12 + x * 3, 11 + y * 3, 3, 3); } }))); g.restore(); }
});
export const M = { paint: l(side, { side: D }), inner: l(planks('#5e3a22', '#3a2212', '#7a5030'), { side: D }), back: l(planks('#8e1a1a', '#5c0e10', '#b02c26'), { side: D }), trim: flat('#e0ac34'), runner: l(planks('#b98a3a', '#7d5a20', '#dcb45a')), seat: l(speck('#4a2c1c', ['#5d3a26', '#38200f'])), sack: l(speck('#8d6a3c', ['#a37f4c', '#6f5230'])), rope: flat('#d8c48c'), gift1: l(speck('#2c8a4c', ['#37a05c', '#1f6e3b'])), gift2: l(speck('#2f62b8', ['#4076cc', '#234c94'])), gift3: l(speck('#d9d2c0', ['#c2baa4', '#fff'])), rib1: flat('#e03a2c'), rib2: flat('#f0cc4c'), coat: l(speck('#c02020', ['#d63830', '#a01518'], 32, 400)), black: flat('#1c1c26'), gold: flat('#f0c040'), fur: l(speck('#eeeae0', ['#cfcabd', '#fff'])), mitt: flat('#24242e'), skin: l(speck('#e0a07a', ['#d0906a', '#eab08c'])), cheek: flat('#d8604a'), beard: l(speck('#f2f0ea', ['#d4d2cc', '#fff'])), deer: l(speck('#ffffff', ['#d8d0c8', '#b8b0a8', '#fff']), { vertexColors: true }), antler: flat('#cdb48a'), leather: flat('#6a1a14'), nose: ps1(new THREE.MeshBasicMaterial({ color: '#ff3018' })) };
export const Q = { hull: 'box', nu: 4, nv: 4, rad: 5, smp: 0, fat: 1.25, head: 1.2, deerFat: 1.05, deerHead: 1.15, deerCol: ['#8a5c3a', '#7c5030', '#d8c4a4', '#3c281c', '#b0926c'] };
export const newTrain = () => { const t = buildTrain(Q, M), nl = new THREE.PointLight('#ff3018', 5, 5, 1.6); nl.position.copy(t.nose); t.g.add(nl); t.light = nl; return t; };

/* ---------- small models: coloured primitives merged into one mesh ---------- */
export const matte = ps1(new THREE.MeshLambertMaterial({ vertexColors: true, side: D })), lit = ps1(new THREE.MeshBasicMaterial({ vertexColors: true, side: D }));
const O3 = new THREE.Object3D();
export function merge(parts) {                    // [geometry, colour, [x,y,z], [rx,ry,rz], [sx,sy,sz]]
  const P = [], C = [], c = new THREE.Color();
  for (const [geo, col, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); O3.position.set(...p); O3.rotation.set(...r); O3.scale.set(...s); O3.updateMatrix(); g.applyMatrix4(O3.matrix);
    const a = g.attributes.position.array; c.set(col); for (let i = 0; i < a.length; i += 3) { P.push(a[i], a[i + 1], a[i + 2]); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
export const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const plate = (pts, t) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: t, bevelEnabled: false }); g.rotateX(Math.PI / 2); return g; };
const group = (...gs) => { const g = new THREE.Group(); gs.forEach(([geo, m]) => g.add(new THREE.Mesh(geo, m))); return g; };
const X = Math.PI / 2;

export function hornet() {
  const a = '#8d99a3', b = '#77838d', c = '#a3aeb6', P = [
    [cyl(.95, .75, 6.5, 8), a, [-.5, 0, 0], [0, 0, -X], [1, 1, 1.25]], [cone(.75, 4.6, 8), c, [5, 0, 0], [0, 0, -X]],
    [cyl(.62, .72, 5, 7), b, [-4.6, -.05, .72], [0, 0, X]], [cyl(.62, .72, 5, 7), b, [-4.6, -.05, -.72], [0, 0, X]],
    [box(4, 1, .9), b, [-1, -.35, 1.05]], [box(4, 1, .9), b, [-1, -.35, -1.05]]];
  for (const s of [-1, 1]) {
    P.push([plate([[4.4, s * .5], [.6, s * 1.9], [.2, s * 5.6], [-1.6, s * 5.6], [-2.8, s * .8]], .16), a, [0, .2, 0]]);
    P.push([plate([[-4.6, s * .9], [-6.4, s * 3.4], [-7.4, s * 3.4], [-6.9, s * .9]], .12), b, [0, 0, 0]]);
    P.push([plate([[-2.7, 0], [-4.6, -2.9], [-5.8, -2.9], [-5.4, 0]], .12), c, [0, .4, s * .95], [X + s * .35, 0, 0]]);
    P.push([cyl(.11, .11, 2.8, 5), '#e6ebee', [-.6, .1, s * 5.75], [0, 0, X]]);
    P.push([cyl(.45, .45, .06, 10), '#f4f6f8', [-.9, .24, s * 3.6]], [cyl(.24, .24, .08, 8), '#1f58b0', [-.9, .24, s * 3.6]]);
  }
  const g = group([merge(P), matte], [merge([[new THREE.SphereGeometry(.62, 7, 5), '#e0a83c', [2.7, .72, 0], [0, 0, 0], [2.1, .9, .8]]]), matte]);
  const fire = new THREE.Mesh(merge([[cone(.5, 3.4, 6), '#ffb040', [-8.6, -.05, .72], [0, 0, X]], [cone(.5, 3.4, 6), '#ffb040', [-8.6, -.05, -.72], [0, 0, X]], [cone(.26, 2, 5), '#dff0ff', [-7.9, -.05, .72], [0, 0, X]], [cone(.26, 2, 5), '#dff0ff', [-7.9, -.05, -.72], [0, 0, X]]]), lit);
  g.add(fire); g.userData.fire = fire; return g;
}
const mGeo = {}; for (const [k, c] of [['HEAT', '#ff5a3c'], ['RADAR', '#ffd84a']]) mGeo[k] = merge([[cyl(.2, .2, 3, 6), '#f0f3f5', [0, 0, 0], [0, 0, X]], [cone(.2, .7, 6), c, [1.85, 0, 0], [0, 0, -X]], [box(.8, .04, 1.4), '#8d99a3', [-1.1, 0, 0]], [box(.8, 1.4, .04), '#8d99a3', [-1.1, 0, 0]]]);
const mFire = merge([[cone(.3, 2.2, 6), '#ffc860', [-2.6, 0, 0], [0, 0, X]]]);
export const missile = k => group([mGeo[k], matte], [mFire, lit]);
export function cottage() {
  const w = '#a5261d', P = [[box(9, 4, 6.4), w, [0, 2, 0]], [box(9.6, 6, 7), '#57616a', [0, -3, 0]], [box(1.1, 3, 1.1), '#6d4a3c', [2, 7, -.8]], [box(1.3, .3, 1.3), '#fff', [2, 8.6, -.8]], [box(1.3, 2.7, .1), '#f3efe4', [0, 1.4, 3.24]], [box(1, 2.4, .14), '#2f5a44', [0, 1.3, 3.25]]];
  for (const s of [-1, 1]) { P.push([box(10.4, .5, 4.7), '#f3f8fb', [0, 5.4, s * 1.85], [s * .66, 0, 0]]); P.push([new THREE.CylinderGeometry(3.75, 3.75, .1, 3), w, [s * 4.42, 5, 0], [0, 0, X], [.78, 1, 1]]); for (const z of [-3.24, 3.24]) P.push([box(1.7, 1.7, .1), '#f3efe4', [s * 2.8, 2.3, z]]); for (const z of [-3.2, 3.2]) P.push([box(.3, 4, .3), '#f3efe4', [s * 4.4, 2, z]]); }
  const L = []; for (const x of [-2.8, 2.8]) for (const z of [-3.3, 3.3]) L.push([box(1.3, 1.3, .1), '#ffcf5a', [x, 2.3, z]]);
  return group([merge(P), matte], [merge(L), lit]);
}
export const parcelGeo = merge([[box(1, .8, .9), '#a67c50'], [box(1.03, .83, .14), '#c22a24'], [box(.14, .83, .93), '#c22a24']]);
export const chute = () => group([merge([0, 1, 2, 3, 4, 5, 6, 7].map(i => [new THREE.SphereGeometry(1.7, 1, 4, i * Math.PI / 4, Math.PI / 4, 0, 1.25), i % 2 ? '#fff' : '#d0281e', [0, 2.6, 0]])), matte]);
export function person(vest, trousers = '#1c2a4a', o = {}) {
  const P = [[box(.42, .75, .5), vest, [0, 1.12, 0]], [box(.44, .1, .52), '#e8eef0', [0, 1.02, 0]], [box(.26, .28, .24), '#e0a07a', [.02, 1.66, 0]], [box(.3, .14, .3), '#16181f', [0, 1.83, 0]]];
  for (const s of [-1, 1]) { P.push([box(.2, .8, .2), trousers, [0, .4, s * .14]]); P.push(o.write ? [box(.5, .15, .15), vest, [.24, 1.2, s * .26], [0, 0, .25]] : [box(.16, .65, .15), vest, [.02, 1.1, s * .34]]); }
  if (o.write) P.push([box(.06, .4, .32), '#f4f1e6', [.52, 1.32, 0], [0, 0, -.9]]);
  return new THREE.Mesh(merge(P), matte);
}
export function vehicle(kind) {
  const fire = kind === 'fire', L = fire ? 6.5 : 4.8, H = fire ? 2.3 : 1.7, c = fire ? '#b81f1a' : '#f1f4f6', P = [[box(L, H, 2), c, [0, H / 2 + .5, 0]], [box(L + .04, .35, 2.04), fire ? '#f0e030' : '#1b56b8', [0, 1.15, 0]], [box(.9, .75, 1.8), '#1c2a38', [L / 2 - .4, H * .95, 0], [0, 0, 0]], [box(.8, .7, 2.06), '#1c2a38', [L / 2 - 1.3, H * .95, 0]]];
  for (const x of [-L * .3, L * .3]) for (const z of [-.95, .95]) P.push([cyl(.45, .45, .3, 9), '#15171c', [x, .45, z], [X, 0, 0]]);
  const g = group([merge(P), matte]); const lamps = [-.5, .5].map(z => { const m = new THREE.Mesh(box(.35, .28, .6), new THREE.MeshBasicMaterial({ color: '#3f8dff' })); m.position.set(L / 2 - 1.2, H + .62, z); g.add(m); return m; }); g.userData.lamps = lamps; return g;
}

/* ---------- landscape ---------- */
const X0 = Math.PI / 2;
const spruce = px(48, g => { const c = ['#14261f', '#1b3228', '#0c1a16']; for (let y = 2; y < 44; y++) { const k = ((y - 2) % 10) / 10, w = 2 + (y / 44) * 13 + k * 6; for (let x = -w; x <= w; x++) { g.fillStyle = k < .28 && rnd() < .75 ? '#a9b7bd' : c[rnd() * 3 | 0]; g.fillRect(24 + x | 0, y, 1, 1); } } g.fillStyle = '#5a3a22'; g.fillRect(22, 44, 4, 4); });
// dead birches between the spruces
const birch = px(48, g => { const limb = (x, y, a, l, w) => { for (let i = 0; i < l; i++) { x += Math.cos(a); y += Math.sin(a); g.fillStyle = rnd() < .2 ? '#23282b' : w > 1 ? '#8b9290' : '#565d5e'; g.fillRect(x | 0, y | 0, w, 1); a += (rnd() - .5) * .22; if (l > 6 && i > l * .3 && rnd() < .22) limb(x, y, a + (rnd() < .5 ? -1 : 1) * R(.5, 1.1), (l - i) * .62, 1); } }; limb(23, 47, -X0, 43, 2); });
const upright = m => { ps1(m); const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; m.customProgramCacheKey = () => 'tree'; return m; };
export const treeMat = upright(new THREE.MeshLambertMaterial({ map: spruce, alphaTest: .5, side: D })), birchMat = upright(new THREE.MeshLambertMaterial({ map: birch, alphaTest: .5, side: D }));
export const treeGeo = (() => { const P = [], U = [], N = [], I = []; for (const a of [0, 1]) { const b = a * 4, dx = a ? 0 : .4, dz = a ? .4 : 0; P.push(-dx, -.04, -dz, dx, -.04, dz, dx, 1, dz, -dx, 1, -dz); U.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) N.push(0, 1, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; })();
export const snowTex = speck('#c9dbe6', ['#b2c9d8', '#dcebf2', '#9fb9ca'], 64, 1700);
export const snowMat = ps1(new THREE.MeshLambertMaterial({ map: snowTex, vertexColors: true }), 0);
{ const base = snowMat.onBeforeCompile;                  // moonlight glitters on anything darker than snow: ice and open sea
  snowMat.onBeforeCompile = sh => { base(sh); sh.uniforms.uMoon = { value: MOON };
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <fog_vertex>', 'vW=(modelMatrix*vec4(position,1.)).xyz;\n#include <fog_vertex>');
    sh.fragmentShader = 'varying vec3 vW; uniform vec3 uMoon;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `if(vColor.r<.5){ vec3 e=normalize(vW-cameraPosition); vec2 c=floor(vW.xz*.7); float n=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5); vec3 r=reflect(e,normalize(vec3((n-.5)*.22,1.,(fract(n*57.)-.5)*.22))); float s=pow(max(dot(r,uMoon),0.),46.); outgoingLight+=vec3(1.,.97,.86)*s*.8; }\n#include <opaque_fragment>`); };
  snowMat.customProgramCacheKey = () => 'snow'; }
export const NIGHT = '#0b151c';
export const MOON = new THREE.Vector3(.26, .235, .93).normalize();      // low in the south, where a December full moon is not, but it looks better
const moonTex = px(96, g => { for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const n = Math.sin(x * .13 + 2) * Math.cos(y * .11) + .6 * Math.sin(x * .05 - y * .16 + 1), k = n > .55 ? 0 : n > .25 ? 1 : 2; g.fillStyle = [['#6f7268', '#64675f'], ['#96988a', '#878a7d'], ['#cfccb2', '#bfbda4']][k][rnd() < .75 ? 0 : 1]; g.fillRect(x, y, 1, 1); } for (const [x, y, r] of [[30, 64, 5], [62, 30, 4], [70, 66, 7], [44, 20, 3], [22, 38, 4], [52, 78, 3]]) { g.fillStyle = '#5a5e58'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#dcd9c2'; g.beginPath(); g.arc(x + 1, y + 1, r - 1.6, 0, 7); g.fill(); } });
const haloTex = px(64, g => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 31.5, y - 31.5) / 32, k = Math.max(0, 1 - d) ** 2 * .55; g.fillStyle = `rgb(${120 * k | 0},${135 * k | 0},${135 * k | 0})`; g.fillRect(x, y, 1, 1); } });
export function sky(scene, near = 40, far = 300) {
  scene.background = new THREE.Color('#070d12'); scene.fog = new THREE.Fog(NIGHT, near, far);
  const S = new THREE.Group(); S.renderOrder = -1; scene.add(S);
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -5; S.add(o); return o; };
  const hill = (r, n, h, c) => { const p = [], ix = [], col = [], A = new THREE.Color(c), B = new THREE.Color('#54646c'), N = new THREE.Color(NIGHT); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, k = i === n ? 0 : i, hh = h * (.35 + .65 * Math.abs(Math.sin(k * 2.1) * Math.cos(k * .73))); p.push(Math.cos(a) * r, -60, Math.sin(a) * r, Math.cos(a) * r, 4 + hh, Math.sin(a) * r); const T = hh > h * .62 ? B : A; col.push(N.r, N.g, N.b, T.r, T.g, T.b); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return add(g, ps1(new THREE.MeshBasicMaterial({ vertexColors: true, side: D, fog: false, depthWrite: false }))); };
  const st = []; for (let i = 0; i < 320; i++) { const a = R(0, 6.28), e = R(.12, 1.4); st.push(Math.cos(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.sin(a) * Math.cos(e) * 600); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); const pts = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#5f6d76', size: 1, sizeAttenuation: false, fog: false, depthWrite: false })); pts.frustumCulled = false; pts.renderOrder = -8; S.add(pts);
  const aur = [0, 1, 2, 3].map(k => { const p = [], c = [], ix = [], n = 44; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - 2 + i / n * 1.5 + k * .85, r = 560; for (const u of [0, 1, 2]) { p.push(Math.cos(a) * r, 75 + k * 14 + u * 62 + Math.sin(i * .5 + k) * 20, Math.sin(a) * r); const q = [0, .42, 0][u] * (.55 + .45 * Math.sin(i * .9 + k * 2)) * Math.sin(i / n * Math.PI); c.push(.05 * q, .2 * q, .13 * q); } if (i < n) for (const u of [0, 1]) { const b = i * 3 + u; ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = add(g, ps1(new THREE.MeshBasicMaterial({ vertexColors: true, side: D, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0)); m.renderOrder = -7; m.userData.b = p.slice(); return m; });
  const hills = [hill(540, 52, 62, '#12222c'), hill(440, 44, 30, '#0c1820')];
  const disc = new THREE.Mesh(new THREE.CircleGeometry(84, 28), new THREE.MeshBasicMaterial({ map: moonTex, fog: false, depthWrite: false, depthTest: false })), halo = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ map: haloTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  for (const [m, o] of [[disc, -6], [halo, -6]]) { m.position.copy(MOON).multiplyScalar(575); m.lookAt(0, 0, 0); m.renderOrder = o; m.frustumCulled = false; S.add(m); }
  const hemi = new THREE.HemisphereLight('#7f9bb0', '#1c2830', .75); scene.add(hemi); const moon = new THREE.DirectionalLight('#c3d6e2', 1.7); moon.position.set(MOON.x, .5, MOON.z); scene.add(moon);
  // a grey winter morning, for the police
  const day = on => { S.visible = !on; scene.background.set(on ? '#a9b3b8' : '#070d12'); scene.fog.color.set(on ? '#a9b3b8' : NIGHT); scene.fog.near = on ? 30 : near; scene.fog.far = on ? 170 : far; hemi.color.set(on ? '#dfe7ec' : '#7f9bb0'); hemi.groundColor.set(on ? '#8a9296' : '#1c2830'); hemi.intensity = on ? 2.1 : .75; moon.intensity = on ? .9 : 1.7; };
  return { day, tick(t, at, fells = 1) { hills.forEach(h => { h.scale.y = .12 + .88 * fells; }); S.position.set(at.x, at.y * .85, at.z); aur.forEach((m, k) => { const a = m.geometry.attributes.position, b = m.userData.b; for (let i = 0; i < a.count; i++) a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * .6 + (i / 3 | 0) * .45 + k) * 14; a.needsUpdate = true; }); } };
}

/* ---------- square puffs: one draw call for smoke, sparks, tinsel, tracers and snow ---------- */
export class Puffs {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ l: 0 }));
    const g = this.g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['color', 3], ['size', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    this.u = { s: { value: 300 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexColors: true, vertexShader: 'attribute float size; uniform float s; varying vec3 c; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size<=0.?0.:clamp(size*s/max(.1,-p.z),1.,16.); if(size<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec3 c; void main(){ gl_FragColor=vec4(c,1.); #include <colorspace_fragment>\n }'.replace(' #include', '\n#include') });
    const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); this.c = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, col, grav = 0) { const p = this.d[this.i = (this.i + 1) % this.n]; this.c.set(col); Object.assign(p, { x, y, z, vx, vy, vz, l: life, L: life, s0, s1, r: this.c.r, g: this.c.g, b: this.c.b, grav }); }
  burst(p, n, v, life, s0, s1, cols, grav = 0) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, e = rnd() * 2 - 1, q = Math.sqrt(1 - e * e), k = v * R(.3, 1); this.add(p.x, p.y, p.z, Math.cos(a) * q * k, e * k, Math.sin(a) * q * k, life * R(.5, 1), s0 * R(.6, 1.2), s1, cols[i % cols.length], grav); } }
  tick(dt) { const { position: P, color: C, size: S } = this.g.attributes; for (let i = 0; i < this.n; i++) { const p = this.d[i]; if (p.l <= 0) { S.array[i] = 0; continue; } p.l -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = 1 - Math.max(0, p.l) / p.L; P.array.set([p.x, p.y, p.z], i * 3); C.array.set([p.r, p.g, p.b], i * 3); S.array[i] = p.l > 0 ? p.s0 + (p.s1 - p.s0) * k : 0; } P.needsUpdate = C.needsUpdate = S.needsUpdate = true; }
  clear() { this.d.forEach(p => { p.l = 0; }); }
}
