// Geometry shared by all three styles. Forward is +X, up is +Y, the sled's right side is +Z.
import * as THREE from 'three';
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const Z = V(0, 0, 1);

/* ---------- lofts: rings of [x, y, z, radiusA, radiusB] skinned into a tube ---------- */
function frames(rings, samples) {
  const c = new THREE.CatmullRomCurve3(rings.map(r => V(r[0], r[1], r[2])), false, 'centripetal');
  const n = samples || rings.length - 1, out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, f = t * (rings.length - 1), k = Math.min(Math.floor(f), rings.length - 2), m = f - k;
    const s = m * m * (3 - 2 * m), A = rings[k], B = rings[k + 1];
    const tan = c.getTangent(t), up = new THREE.Vector3().crossVectors(Z, tan);
    if (up.lengthSq() < 1e-4) up.set(0, 1, 0);
    up.normalize();
    out.push({ t, p: c.getPoint(t), up, side: new THREE.Vector3().crossVectors(tan, up).normalize(), a: A[3] + (B[3] - A[3]) * s, b: A[4] + (B[4] - A[4]) * s });
  }
  return out;
}
export function loft(rings, { radial = 8, samples = 0, color } = {}) {
  const fr = frames(rings, samples), pos = [], uv = [], col = [], idx = [], c = new THREE.Color();
  const w = radial + 1;
  const push = (p, u, v) => { pos.push(p.x, p.y, p.z); uv.push(u, v); if (color) { c.set(color(u, v, p)); col.push(c.r, c.g, c.b); } };
  for (const f of fr) for (let j = 0; j <= radial; j++) {
    const a = j / radial * Math.PI * 2;
    push(f.p.clone().addScaledVector(f.up, Math.cos(a) * f.a).addScaledVector(f.side, Math.sin(a) * f.b), f.t, j / radial);
  }
  for (let i = 0; i < fr.length - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * w + j, b = a + 1, d = a + w, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  for (const [i, flip] of [[0, 1], [fr.length - 1, 0]]) {        // end caps
    const m = pos.length / 3; push(fr[i].p, fr[i].t, .5);
    for (let j = 0; j < radial; j++) { const a = i * w + j; flip ? idx.push(m, a + 1, a) : idx.push(m, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ---------- sled hull ---------- */
const lerpTable = (T, x) => {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) {
    const P = (k) => T[Math.max(0, Math.min(T.length - 1, k))][1], t = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
    const a = P(i - 2), b = P(i - 1), c = P(i), d = P(i + 1);
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  }
  return T.at(-1)[1];
};
export const HULLS = {
  worn: { x: [-1.25, 1.3], top: [[-1.25, 1.56], [-1, 1.4], [-.5, 1.1], [0, .98], [.5, .97], [.95, 1.12], [1.3, 1.45]], bot: [[-1.25, .74], [-1, .57], [-.5, .48], [.4, .48], [.8, .62], [1.1, .95], [1.3, 1.38]], wid: [[-1.25, .44], [-.8, .52], [0, .55], [.6, .52], [1, .44], [1.3, .36]], sq: .5 },
  toy: { x: [-1.25, 1.25], top: [[-1.25, 1.85], [-1, 1.62], [-.5, 1.16], [0, 1], [.5, 1.02], [.95, 1.3], [1.25, 1.62]], bot: [[-1.25, .85], [-1, .55], [-.5, .45], [.4, .45], [.8, .6], [1.1, 1], [1.25, 1.5]], wid: [[-1.25, .55], [-.8, .66], [0, .68], [.6, .64], [1, .54], [1.25, .44]], sq: .6 },
  box: { x: [-1.25, 1.25], top: [[-1.25, 1.55], [-.62, 1.05], [0, .98], [.62, .98], [1.25, 1.4]], bot: [[-1.25, .6], [-.62, .48], [0, .48], [.62, .48], [1.25, 1.2]], wid: [[-1.25, .5], [-.62, .56], [0, .56], [.62, .54], [1.25, .42]], sq: .4 },
};
export function section(h, x, nv, inset = 0) {
  const top = lerpTable(h.top, x), bot = Math.min(lerpTable(h.bot, x) + inset, top - .02), w = lerpTable(h.wid, x) - inset, P = [];
  for (let j = 0; j <= nv; j++) {
    const a = (j / nv * 2 - 1) * Math.PI / 2, s = Math.sin(a), f = 1 - Math.pow(Math.abs(Math.cos(a)), .75);
    P.push(V(x, bot + (top - bot) * f, w * Math.sign(s) * Math.pow(Math.abs(s), h.sq) * (.82 + .18 * f)));
  }
  return P;
}
function hullGeo(h, nu, nv, inset) {
  const pos = [], uv = [], idx = [], w = nv + 1;
  for (let i = 0; i <= nu; i++) {
    const x = h.x[0] + (h.x[1] - h.x[0]) * i / nu, P = section(h, x, nv, inset), L = [0];
    for (let j = 1; j <= nv; j++) L.push(L[j - 1] + P[j].distanceTo(P[j - 1]));
    P.forEach((p, j) => { pos.push(p.x, p.y, p.z); uv.push(i / nu, L[j] / L[nv]); });
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + 1, d = a + w, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function backGeo(h, nv, arch) {
  const P = section(h, h.x[0], nv), a = P[0], b = P[nv], loop = [...P];
  for (let i = 1; i < 10; i++) { const t = i / 10; loop.push(V(a.x - .03 * Math.sin(t * Math.PI), a.y + arch * Math.sin(t * Math.PI), b.z + (a.z - b.z) * t)); }
  const sh = new THREE.Shape(loop.map(p => new THREE.Vector2(p.z, p.y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false });
  g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
  const ix = g.index; if (!ix) { const p = g.attributes.position.array, u = g.attributes.uv.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]; for (let i = 0; i < u.length; i += 6) for (let k = 0; k < 2; k++) [u[i + 2 + k], u[i + 4 + k]] = [u[i + 4 + k], u[i + 2 + k]]; }
  g.translate(h.x[0] - .03, 0, 0); g.computeVertexNormals(); return g;
}
export const RUNNER = [[-1.45, .16], [-1.2, .07], [-.4, .05], [.5, .05], [1.05, .09], [1.45, .3], [1.68, .68], [1.58, 1.04], [1.3, 1.12], [1.16, .95], [1.26, .82]];

const put = (g, geo, mat, zone, o = {}) => {
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.zone = zone;
  if (o.p) m.position.set(...o.p); if (o.r) m.rotation.set(...o.r); if (o.s) m.scale.set(...o.s);
  g.add(m); return m;
};

/* q = { hull, nu, nv, rad, smp } sets how fine or crude the mesh is; M = materials by name */
export function buildSled(q, M) {
  const g = new THREE.Group(), h = HULLS[q.hull], fat = q.fat || 1, R = q.rad, S = q.smp;
  const ball = (r, d = 1) => new THREE.SphereGeometry(r, Math.max(5, R * d), Math.max(4, R * d * .7 | 0));
  put(g, hullGeo(h, q.nu, q.nv, 0), M.paint, 'hull');
  put(g, hullGeo(h, q.nu, q.nv, .04), M.inner, 'hull');
  put(g, backGeo(h, q.nv, q.hull === 'box' ? 0 : .16), M.back, 'cargo');
  for (const s of [0, q.nv]) {                                        // rim along the top edge
    const r = []; for (let i = 0; i <= 8; i++) { const p = section(h, h.x[0] + (h.x[1] - h.x[0]) * i / 8, q.nv)[s]; r.push([p.x, p.y + .01, p.z, .028 * fat, .034 * fat]); }
    put(g, loft(r, { radial: R > 6 ? 8 : 4, samples: S ? 40 : 0 }), M.trim, 'hull');
  }
  const f = section(h, h.x[1], q.nv); put(g, loft([[f[0].x, f[0].y, f[0].z, .035 * fat, .035 * fat], [f[0].x + .03, f[0].y + .02, 0, .035 * fat, .035 * fat], [f[q.nv].x, f[q.nv].y, f[q.nv].z, .035 * fat, .035 * fat]], { radial: R > 6 ? 8 : 4, samples: S ? 10 : 0 }), M.trim, 'bow');

  for (const s of [-1, 1]) {                                          // runners and struts
    const z = s * .44;
    const sk = q.hull === 'box' ? RUNNER.filter((_, i) => [0, 2, 4, 5, 6, 7, 8].includes(i)) : RUNNER;
    put(g, loft(sk.map(p => [p[0], p[1], z, .034 * fat, .045 * fat]), { radial: R > 6 ? 10 : 4, samples: S ? 80 : 0 }), M.runner, 'runners');
    for (const x of [-.9, -.1, .7]) put(g, loft([[x - .04, .06, z, .03 * fat, .035 * fat], [x + .02, .32, z * .94, .026 * fat, .03 * fat], [x, .62, z * .82, .036 * fat, .04 * fat]], { radial: R > 6 ? 8 : 4, samples: S ? 8 : 0 }), M.runner, 'runners');
  }
  for (const x of [-.9, -.1, .7]) put(g, new THREE.BoxGeometry(.07 * fat, .06 * fat, .86), M.runner, 'runners', { p: [x, .36, 0] });

  const seatW = lerpTable(h.wid, 0) * 1.62;                           // bench
  put(g, S ? loft([[-.34, .8, 0, .02, seatW / 2 - .04], [-.32, .8, 0, .085, seatW / 2], [.2, .8, 0, .085, seatW / 2], [.23, .8, 0, .02, seatW / 2 - .04]], { radial: 20, samples: 12 }) : new THREE.BoxGeometry(.55, .16, seatW), M.seat, 'cabin', S ? {} : { p: [-.06, .8, 0] });
  put(g, S ? loft([[-.36, .78, 0, .06, seatW / 2], [-.42, 1.05, 0, .07, seatW / 2], [-.47, 1.3, 0, .06, seatW / 2 - .06], [-.48, 1.36, 0, .01, seatW / 2 - .12]], { radial: 20, samples: 14 }) : new THREE.BoxGeometry(.12, .6, seatW), M.seat, 'cabin', S ? {} : { p: [-.42, 1.05, 0] });
  buildCargo(g, q, M, ball); buildSanta(g, q, M, ball);
  return g;
}

function buildCargo(g, q, M, ball) {
  const parcel = (x, y, z, a, b, c, ry, m, rib) => {
    const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.set(0, ry, 0); g.add(p);
    put(p, new THREE.BoxGeometry(a, b, c), m, 'cargo');
    const t = q.hull === 'worn' ? .014 : .06;
    put(p, new THREE.BoxGeometry(t, b + .015, c + .015), rib, 'cargo'); put(p, new THREE.BoxGeometry(a + .015, b + .015, t), rib, 'cargo');
  };
  const sack = q.hull === 'toy' ? 1.18 : 1;
  put(g, loft([[-.8, .55, 0, .12, .12], [-.8, .66, 0, .3 * sack, .36 * sack], [-.82, .95, 0, .32 * sack, .4 * sack], [-.84, 1.25, .02, .25 * sack, .3 * sack], [-.86, 1.45, .02, .1, .12], [-.87, 1.5, .02, .07, .08], [-.88, 1.6, .03, .15, .17], [-.88, 1.62, .03, .03, .03]], { radial: q.rad + 4, samples: q.smp ? 30 : 0 }), M.sack, 'cargo');
  put(g, new THREE.TorusGeometry(.085, .02, 5, 12), M.rope, 'cargo', { p: [-.87, 1.5, .02], r: [Math.PI / 2, 0, 0] });
  parcel(-.72, 1.28, .34, .3, .22, .24, .3, M.gift1, M.rib1);
  parcel(-.98, 1.42, -.24, .26, .24, .28, -.4, M.gift2, M.rib2);
  parcel(-1.08, 1.3, .28, .22, .3, .2, .15, M.gift3, M.rib1);
  parcel(.7, .92, .15, .32, .24, .3, .25, M.gift2, M.rib2);
  parcel(.74, .92, -.18, .26, .2, .24, -.3, M.gift1, M.rib1);
}

function buildSanta(g, q, M, ball) {
  const R = q.rad, S = q.smp, L = (r, m, n = 0) => put(g, loft(r, { radial: n || R, samples: S ? r.length * 4 : 0 }), m, 'santa');
  L([[-.02, .84, 0, .1, .12], [0, .88, 0, .25, .28], [.03, 1.02, 0, .31, .32], [.03, 1.16, 0, .31, .32], [-.01, 1.33, 0, .24, .28], [-.03, 1.47, 0, .16, .21], [-.02, 1.56, 0, .06, .08]], M.coat, R + 4);
  put(g, new THREE.TorusGeometry(.315, .035, 6, R * 2 + 4), M.black, 'santa', { p: [.03, 1.08, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.03, 1.3] });
  put(g, new THREE.BoxGeometry(.03, .1, .12), M.gold, 'santa', { p: [.365, 1.08, 0] });
  L([[.35, .92, 0, .03, .05], [.36, 1.08, 0, .02, .05], [.33, 1.22, 0, .03, .05], [.22, 1.38, 0, .03, .05]], M.fur, 6);
  put(g, new THREE.TorusGeometry(.14, .06, 6, R + 4), M.fur, 'santa', { p: [-.02, 1.5, 0], r: [Math.PI / 2, .15, 0] });
  for (const s of [-1, 1]) {
    L([[-.03, 1.42, s * .2, .1, .1], [.05, 1.28, s * .34, .1, .1], [.18, 1.17, s * .37, .085, .085], [.33, 1.2, s * .27, .07, .07], [.4, 1.21, s * .22, .065, .065]], M.coat);
    L([[.385, 1.21, s * .235, .085, .085], [.44, 1.215, s * .195, .085, .085]], M.fur, R);
    put(g, ball(.075), M.mitt, 'santa', { p: [.5, 1.225, s * .16], s: [1.2, .95, .9] });
    L([[.02, .95, s * .14, .14, .13], [.3, 1, s * .17, .125, .12], [.46, .95, s * .18, .1, .1], [.5, .78, s * .18, .09, .09]], M.coat);
    put(g, new THREE.CylinderGeometry(.1, .1, .06, R + 2), M.fur, 'santa', { p: [.505, .79, s * .18] });
    L([[.5, .79, s * .18, .08, .08], [.51, .72, s * .16, .08, .08], [.53, .67, s * .16, .07, .08], [.62, .67, s * .16, .055, .07], [.68, .68, s * .16, .02, .03]], M.black);
  }
  const H = new THREE.Group(); H.position.set(.02, 1.58, 0); H.scale.setScalar(q.head || 1); H.name = 'head'; g.add(H);
  const hl = (r, m, n = 0) => put(H, loft(r, { radial: n || R, samples: S ? r.length * 4 : 0 }), m, 'santa');
  put(H, ball(.125, 1.5), M.skin, 'santa', { p: [.02, .1, 0], s: [1, 1.12, .95] });
  put(H, ball(.032), M.cheek, 'santa', { p: [.158, .095, 0] });
  hl([[.1, .09, 0, .02, .08], [.13, .04, 0, .06, .135], [.165, -.05, 0, .075, .14], [.19, -.16, 0, .055, .1], [.2, -.25, 0, .01, .02]], M.beard, R + 2);
  put(H, ball(.11), M.beard, 'santa', { p: [-.03, .05, 0], s: [1, 1.1, 1.25] });
  for (const s of [-1, 1]) {
    put(H, ball(.045), M.beard, 'santa', { p: [.15, .055, s * .05], s: [.7, .6, 1.4], r: [s * .3, 0, 0] });
    put(H, ball(.014), M.black, 'santa', { p: [.132, .135, s * .045] });
    put(H, ball(.024), M.beard, 'santa', { p: [.13, .17, s * .048], s: [.6, .5, 1.3] });
    put(H, ball(.028), M.cheek, 'santa', { p: [.112, .085, s * .07], s: [.6, .8, .9] });
  }
  put(H, new THREE.TorusGeometry(.115, .036, 6, R + 6), M.fur, 'santa', { p: [.01, .19, 0], r: [Math.PI / 2, -.14, 0] });
  hl([[.01, .19, 0, .125, .12], [-.01, .27, 0, .115, .11], [-.07, .36, .01, .085, .08], [-.17, .39, .03, .055, .055], [-.27, .33, .05, .032, .032], [-.32, .24, .06, .018, .018]], M.coat);
  put(H, ball(.055), M.fur, 'santa', { p: [-.33, .2, .06] });
}

/* ---------- reindeer ---------- */
const BODY = [[-.76, 1.05, .02, .02], [-.72, 1.03, .13, .11], [-.52, 1, .23, .19], [-.2, .97, .24, .21], [.1, .95, .27, .225], [.38, .98, .28, .2], [.56, 1.09, .23, .145], [.7, 1.26, .17, .11], [.82, 1.42, .125, .09], [.92, 1.52, .11, .095], [1.04, 1.52, .1, .085], [1.17, 1.46, .068, .062], [1.27, 1.41, .055, .055], [1.32, 1.39, .02, .025]];
const ANTLER = [
  [[.93, 1.6, .05, .022], [.86, 1.84, .19, .02], [.8, 2.08, .33, .018], [.9, 2.34, .37, .015], [1.08, 2.5, .29, .008]],
  [[.93, 1.68, .08, .015], [1.1, 1.76, .1, .013], [1.24, 1.92, .08, .006]], [[.81, 2.06, .32, .014], [.68, 2.18, .37, .005]],
  [[.86, 2.24, .36, .014], [.78, 2.44, .42, .005]], [[.96, 2.41, .36, .012], [.98, 2.62, .37, .005]]];
export function buildDeer(q, M, rudolf) {
  const g = new THREE.Group(), R = q.rad, S = q.smp, k = q.deerFat || 1, hd = q.deerHead || 1, C = q.deerCol;
  const ball = r => new THREE.SphereGeometry(r, Math.max(5, R), Math.max(4, R * .7 | 0));
  const add = (geo, m, o, to = g) => put(to, geo, m, 'reindeer', o);
  const rings = BODY.map((b, i) => [b[0], b[1], 0, b[2] * (i > 8 ? hd : k), b[3] * (i > 8 ? hd : k)]);
  const coat = (u, v, p) => {
    const under = Math.abs(v - .5) < .16, n = (Math.sin(p.x * 31 + p.z * 47) * Math.sin(p.y * 37)) * .5 + .5;
    if (p.x > 1.13 * 1) return C[3]; if (p.x > .86 && p.y > 1.3) return n > .5 ? C[0] : C[1];
    if (p.x > .5) return n > .3 ? C[2] : C[4]; if (p.x < -.68) return C[2]; if (under) return C[4]; return n > .55 ? C[0] : C[1];
  };
  add(loft(rings, { radial: R + 4, samples: S ? 48 : 0, color: coat }), M.deer);
  add(loft([[.86, 1.38, 0, .05, .05], [.8, 1.22, 0, .1, .07], [.7, 1.02, 0, .1, .08], [.62, .82, 0, .03, .03]], { radial: R, samples: S ? 16 : 0, color: () => C[2] }), M.deer);
  add(loft([[-.73, 1.1, 0, .05, .045], [-.8, 1.02, 0, .05, .04], [-.81, .92, 0, .01, .01]], { radial: Math.max(4, R - 2), samples: S ? 8 : 0, color: () => C[2] }), M.deer);
  for (const s of [-1, 1]) {
    add(loft([[.9, 1.58, s * .07, .02, .015], [.86, 1.63, s * .15, .035, .018], [.82, 1.64, s * .23, .005, .005]], { radial: Math.max(4, R - 2), samples: S ? 8 : 0, color: () => C[1] }), M.deer);
    add(ball(.018), M.black, { p: [1.08, 1.545, s * .077 * hd] });
    ANTLER.forEach((b, i) => (S || i < 3) && add(loft(b.map(p => [p[0], p[1], p[2] * s, p[3] * k, p[3] * k]), { radial: R > 8 ? 7 : 4, samples: S ? b.length * 4 : 0 }), M.antler));
  }
  const nose = add(ball(rudolf ? .062 * hd : .04 * hd), rudolf ? M.nose : M.black, { p: [1.325, 1.41, 0] }); nose.name = 'nose';
  add(new THREE.TorusGeometry(.2 * k, .025, 5, R + 6), M.leather, { p: [.6, 1.14, 0], r: [0, Math.PI / 2, 0], s: [.78, 1.2, 1] }).rotation.set(0, Math.PI / 2, 0);
  add(new THREE.TorusGeometry(.25 * k, .018, 5, R + 6), M.leather, { p: [.08, .95, 0], s: [.9, 1.09, 1.6] }).rotation.set(0, Math.PI / 2, 0);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .5; add(ball(.026), M.gold, { p: [.63, 1.12 + Math.sin(a) * .26 * k, Math.cos(a) * .18 * k] }); }
  g.userData.legs = [];
  const sh = q.legs || 1;
  for (const [x, y, hind] of [[.38, .9, 0], [-.5, .94, 1]]) for (const s of [-1, 1]) {
    const up = new THREE.Group(), lo = new THREE.Group(); up.position.set(x, y, s * .12); lo.position.y = -.42 * sh; up.add(lo); g.add(up);
    const c = () => C[1], c2 = (u) => u > .8 ? C[3] : u > .55 ? C[4] : C[3];
    add(loft([[0, .1, 0, .1 * k, .06 * k], [0, -.1 * sh, 0, (hind ? .12 : .09) * k, .065 * k], [0, -.42 * sh, 0, .042 * k, .036 * k]], { radial: Math.max(4, R - 2), samples: S ? 10 : 0, color: c }), M.deer, 0, up);
    add(loft([[0, .02, 0, .042 * k, .036 * k], [0, -.2 * sh, 0, .028 * k, .026 * k], [0, -.36 * sh, 0, .034 * k, .032 * k], [.02, -.44 * sh, 0, .045 * k, .04 * k]], { radial: Math.max(4, R - 2), samples: S ? 12 : 0, color: c2 }), M.deer, 0, lo);
    g.userData.legs.push({ up, lo, hind, ph: (hind ? 2.4 : 0) + (s > 0 ? .55 : 0) });
  }
  return g;
}
export function gallop(d, t) {
  for (const l of d.userData.legs) {
    const a = Math.sin(t + l.ph), b = Math.cos(t + l.ph);
    l.up.rotation.z = l.hind ? -.18 + a * .62 : .12 + a * .72;
    l.lo.rotation.z = l.hind ? .25 + Math.max(0, b) * .55 : -.12 - Math.max(0, b) * 1.15;
  }
}

/* ---------- the whole train ---------- */
export const TEAM = [[-.7, .52], [-.7, -.52], [1.4, .52], [1.4, -.52], [3.5, 0]], SLED_X = -3.9;
export function buildTrain(q, M) {
  const g = new THREE.Group(), sled = buildSled(q, M), deer = TEAM.map(([x, z], i) => { const d = buildDeer(q, M, i === 4); d.position.set(x, 0, z); d.userData.i = i; g.add(d); return d; });
  sled.position.x = SLED_X; g.add(sled);
  const cord = (pts, r = .013) => put(g, loft(pts.map(p => [...p, r, r]), { radial: 4, samples: q.smp ? 40 : 8 }), M.leather, 'reindeer');
  const k = q.fat ? 1.6 : 1;
  cord([[SLED_X + 1.1, .55, 0], [-2, .62, 0], [0, .72, 0], [2, .78, 0], [3, .82, 0], [4.05, .92, 0]], .018 * k);
  TEAM.slice(0, 4).forEach(([x, z]) => cord([[x - 1.2, .66, 0], [x - .3, .82, z * .55], [x + .5, .95, z * .7]], .012 * k));
  for (const s of [-1, 1]) cord([[SLED_X + .55, 1.23, s * .16], [-2.2, 1.18, s * .3], [-.2, 1.34, s * .26], [2, 1.4, s * .14], [3.4, 1.3, s * .16], [4.6, 1.44, s * .08]], .01 * k);
  g.traverse(o => { if (o.isMesh) o.geometry.computeBoundingSphere(); });
  return { g, sled, deer, nose: V(3.5 + 1.38, 1.41, 0) };
}

/* ---------- line model for the damage view: { zone: [x1,y1,z1,x2,y2,z2,...] } ---------- */
export const ZONES = [['santa', 'Santa'], ['bow', 'Front'], ['cabin', 'Cabin'], ['cargo', 'Cargo'], ['runners', 'Runners'], ['reindeer', 'Reindeer']];
export function zoneOf(zone, localX) { return zone !== 'hull' ? zone : localX > .5 ? 'bow' : localX < -.42 ? 'cargo' : 'cabin'; }
export function wireModel() {
  const W = Object.fromEntries(ZONES.map(z => [z[0], []]));
  const seg = (z, a, b) => W[z].push(a.x, a.y, a.z, b.x, b.y, b.z);
  const line = (z, P) => P.slice(1).forEach((p, i) => seg(z, P[i], p));
  const tube = (z, rings, n, ox = 0, oz = 0) => {
    const F = frames(rings, 0).map(f => Array.from({ length: n }, (_, j) => { const a = j / n * Math.PI * 2; return f.p.clone().addScaledVector(f.up, Math.cos(a) * f.a).addScaledVector(f.side, Math.sin(a) * f.b).add(V(ox, 0, oz)); }));
    F.forEach((r, i) => r.forEach((p, j) => { seg(z, p, r[(j + 1) % n]); if (i) seg(z, F[i - 1][j], p); }));
  };
  const h = HULLS.worn, nv = 8;
  for (const [z, a, b, n] of [['cargo', -1.25, -.44, 3], ['cabin', -.4, .46, 3], ['bow', .5, 1.3, 3]]) {
    let prev; for (let i = 0; i <= n; i++) { const s = section(h, a + (b - a) * i / n, nv); line(z, s); if (prev) s.forEach((p, j) => seg(z, prev[j], p)); prev = s; }
  }
  const box = (z, x, y, w, a, b, c) => { for (const i of [-1, 1]) for (const j of [-1, 1]) { seg(z, V(x - a, y + i * b, w + j * c), V(x + a, y + i * b, w + j * c)); seg(z, V(x + i * a, y - b, w + j * c), V(x + i * a, y + b, w + j * c)); seg(z, V(x + i * a, y + j * b, w - c), V(x + i * a, y + j * b, w + c)); } };
  box('cargo', -.8, 1.35, .2, .22, .2, .2); box('cargo', -.92, 1.4, -.22, .2, .22, .18);
  for (const s of [-1, 1]) { line('runners', RUNNER.map(p => V(p[0], p[1] - .12, s * .46))); for (const x of [-.9, -.1, .7]) line('runners', [V(x, -.06, s * .46), V(x, .4, s * .36)]); }
  for (const x of [-.9, -.1, .7]) seg('runners', V(x, .2, -.4), V(x, .2, .4));
  tube('santa', [[0, .9, 0, .24, .27], [.03, 1.1, 0, .3, .31], [-.01, 1.35, 0, .22, .27], [-.02, 1.52, 0, .08, .1]], 7);
  tube('santa', [[.03, 1.55, 0, .07, .07], [.03, 1.68, 0, .14, .13], [.02, 1.8, 0, .12, .11], [-.08, 1.98, 0, .06, .06], [-.3, 1.9, .04, .01, .01]], 6);
  for (const s of [-1, 1]) tube('santa', [[-.03, 1.42, s * .22, .08, .08], [.18, 1.17, s * .37, .07, .07], [.48, 1.22, s * .18, .05, .05]], 4);
  const B = [1, 3, 5, 7, 9, 11, 13].map(i => [BODY[i][0], BODY[i][1], 0, BODY[i][2], BODY[i][3]]);
  for (const [x, z] of [[2.95, .5], [2.95, -.5], [4.75, .5], [4.75, -.5], [6.55, 0]]) {
    tube('reindeer', B, 5, x, z);
    for (const s of [-1, 1]) {
      line('reindeer', ANTLER[0].map(p => V(p[0] + x, p[1], p[2] * s + z))); line('reindeer', ANTLER[1].map(p => V(p[0] + x, p[1], p[2] * s + z)));
      line('reindeer', [V(.38 + x, .8, s * .12 + z), V(.62 + x, .5, s * .12 + z), V(.5 + x, .15, s * .12 + z)]); line('reindeer', [V(-.5 + x, .85, s * .12 + z), V(-.78 + x, .48, s * .12 + z), V(-.95 + x, .1, s * .12 + z)]);
    }
  }
  return W;
}
