import * as THREE from 'three';
import { NIGHT_COLOR } from '../graphics/night';
import { FUNNEL_RINGS, FUNNEL_SIDES, STORM_GREY, createFunnel, createStormBank } from './weatherModels';
import { DOUBLE_SIDE } from '../graphics/ps1';
import { pickRandom, randomBetween } from '../core/random';
import { WEATHER } from '../config';
import { clamp, smoothstep } from '../core/math';
import { groundHeight } from '../world/terrain';
import { UNITS_PER_KM } from '../world/geo';
import type { GameContext } from '../game/GameContext';
import type { Particles } from '../graphics/Particles';
import type { ObstacleCourse } from './ObstacleCourse';
import type { GroundPoint, Threat, ToPixel } from '../core/types';

const FLAKE_COUNT = 1300;

const BLIZZARD_COUNT = 26000;

const clearNight = new THREE.Color(NIGHT_COLOR);

interface Snowstorm extends GroundPoint {
  r: number;
  /** Which side the wind comes from first. */
  side: number;
  a: number;
  /** Distance to the sleigh. */
  d: number;
  told: boolean;
}

interface Twister extends GroundPoint {
  y: number;
  /** The middle of its walk, and the direction it walks in. */
  cx: number;
  cz: number;
  nx: number;
  nz: number;
  b: number;
  t: number;
  /** Distance to the sleigh. */
  d: number;
  told: boolean;
}

/** Snowstorms and tornadoes. */
export class Weather {
  scene: THREE.Scene;
  puffs: Particles;
  course: ObstacleCourse;
  api: GameContext;
  storms: Snowstorm[];
  twisters: Twister[];
  t: number;
  thick: number;
  near: number;
  home: number;
  inside: Snowstorm | null;
  wx: number;
  wz: number;
  grab: { by: Twister; t: number; a: number } | null;
  push: { x: number; z: number; t: number };
  walls: THREE.Group[];
  funnels: THREE.Group[];
  dome: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  P: Float32Array<ArrayBuffer>;
  G: THREE.BufferGeometry;
  snow: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  blizzard: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  flakes: { x: number; y: number; z: number; s: number }[];
  rest = 0;
  legs = 0;
  told = false;
  stats = { storm: 0, caught: 0 };
  gust = 0;
  blown = false;
  roar = 0;

  constructor(scene: THREE.Scene, puffs: Particles, course: ObstacleCourse, api: GameContext) {
    this.scene = scene;
    this.puffs = puffs;
    this.course = course;
    this.api = api;
    this.storms = [];
    this.twisters = [];
    this.t = 0;
    this.thick = 0;
    this.near = 0;
    this.home = 0;
    this.inside = null;
    this.wx = 0;
    this.wz = 0;
    this.grab = null;
    this.push = { x: 0, z: 0, t: 0 };
    this.walls = [0, 1].map(() => {
      const m = createStormBank();
      scene.add(m);
      return m;
    });
    this.funnels = [0, 1].map(() => {
      const m = createFunnel();
      scene.add(m);
      return m;
    });
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(425, 16, 10),
      new THREE.MeshBasicMaterial({
        color: STORM_GREY,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        side: DOUBLE_SIDE,
      }),
    );
    this.dome.renderOrder = -3;
    this.dome.frustumCulled = false;
    this.dome.visible = false;
    scene.add(this.dome);
    this.P = new Float32Array(FLAKE_COUNT * 6);
    const g = (this.G = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3));
    this.snow = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({
        color: '#c9d6dd',
        transparent: true,
        opacity: 0.8,
        fog: false,
        depthWrite: false,
      }),
    );
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    scene.add(this.snow); // the thick of it: thousands of flakes in a box around the camera, moved and wrapped on the graphics card
    const near = new Float32Array(BLIZZARD_COUNT * 3).map(() => randomBetween(0, 70));
    const size = new Float32Array(BLIZZARD_COUNT).map(() => randomBetween(0.5, 1.5));
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(near, 3));
    cg.setAttribute('s', new THREE.BufferAttribute(size, 1));
    this.blizzard = new THREE.Points(
      cg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          eye: { value: new THREE.Vector3() },
          off: { value: new THREE.Vector3() },
          a: { value: 0 },
        },
        vertexShader: `uniform vec3 eye, off; attribute float s; varying float k; void main() { vec3 p = position + off * s; p.y += sin(off.y * .11 + position.x) * 1.5; p = mod(p - eye, 70.) - 35.; float d = length(p); vec4 m = viewMatrix * vec4(p + eye, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(30. * s / max(1., -m.z), 1., 6.); k = smoothstep(2., 6., d) * (1. - smoothstep(24., 35., d)); }`,
        fragmentShader: `uniform float a; varying float k; void main() { gl_FragColor = vec4(.86, .91, .95, a * k); }`,
      }),
    );
    this.blizzard.frustumCulled = false;
    this.blizzard.visible = false;
    scene.add(this.blizzard);
    this.flakes = Array.from({ length: FLAKE_COUNT }, () => ({
      x: randomBetween(-45, 45),
      y: randomBetween(-26, 30),
      z: randomBetween(-45, 45),
      s: randomBetween(0.7, 1.3),
    }));
  }
  reset() {
    this.storms = [];
    this.twisters = [];
    this.grab = null;
    this.push.t = 0;
    this.rest = 0;
    this.home = 0;
    this.legs = 0;
    this.told = false;
    this.stats = { storm: 0, caught: 0 };
    this.lift();
  }
  lift() {
    this.near = this.thick = this.wx = this.wz = 0;
    this.inside = null;
    this.snow.visible = this.dome.visible = this.blizzard.visible = false;
    const f = this.scene.fog as THREE.Fog;
    f.near = 35;
    f.far = 310;
    f.color.set(NIGHT_COLOR);
    for (const m of [...this.walls, ...this.funnels]) {
      m.visible = false;
    }
  } // clear sky, for scenes that are not out in the weather
  leg(from: GroundPoint, to: GroundPoint, home: number) {
    this.home = home;
    this.legs++;
    const position = this.api.pos;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    const dirX = dx / length;
    const dirZ = dz / length;
    const pointAt = (s: number, o: number) => ({
      x: from.x + dirX * s - dirZ * o,
      z: from.z + dirZ * s + dirX * o,
    });
    this.storms = this.storms.filter((s) => Math.hypot(s.x - position.x, s.z - position.z) < s.r);
    this.twisters = this.twisters.filter((t) => t === this.grab?.by);
    // the first storm is certain on the second leg, so that every game has at least one
    if (!this.storms.length && length > 700 && (Math.random() < WEATHER.chance[home] || this.legs === 2)) {
      const r = Math.min(randomBetween(...WEATHER.r), length * 0.27);
      const middle = pointAt(length * randomBetween(0.42, 0.6), randomBetween(-60, 60));
      this.storms.push({
        ...middle,
        r,
        side: Math.random() < 0.5 ? 1 : -1,
        a: Math.atan2(dz, dx),
        d: 0,
        told: false,
      });
    }
    const count = home
      ? WEATHER.twisters[1]
      : this.legs > 1 && length > 600 && Math.random() < WEATHER.twisters[0]
        ? 1
        : 0;
    for (let i = 0; i < count; i++) {
      const s = length * (count > 1 ? 0.24 + i * 0.5 : randomBetween(0.3, 0.75));
      const spot = pointAt(s, randomBetween(-50, 50));
      if (s < 330 || this.course.plan.some((c) => Math.hypot(c.x - spot.x, c.z - spot.z) < 90)) {
        continue;
      }
      this.twisters.push({
        cx: spot.x,
        cz: spot.z,
        x: spot.x,
        y: 0,
        z: spot.z,
        nx: -dirZ,
        nz: dirX,
        b: randomBetween(0, 6),
        t: 0,
        d: 0,
        told: false,
      });
    }
  }
  // Deep in a storm the radar cannot see anything either.
  get hidden() {
    return this.thick > 0.6;
  }
  tick(dt: number, pace: number) {
    const { pos, say, sfx, radio } = this.api;
    const t = (this.t += dt);
    const home = this.home;
    let k = 0;
    let current: Snowstorm | null = null;
    for (const s of this.storms) {
      const distance = (s.d = Math.hypot(s.x - pos.x, s.z - pos.z));
      const q = smoothstep(0, 1, (s.r - distance) / WEATHER.edge);
      if (q > k) {
        k = q;
        current = s;
      }
      if (distance < s.r + 260 && !s.told) {
        s.told = true;
        say('Snowstorm ahead. The wind will push you, so steer against it');
      }
    }
    this.thick += (k - this.thick) * Math.min(1, dt * 2.2);
    const T = this.thick;
    if (current && T > 0.5 && this.inside !== current) {
      this.inside = current;
      this.stats.storm++;
      sfx.gust();
      say('Whiteout. Steer into the wind');
      if (!this.told) {
        this.told = true;
        radio(
          ['Radar has lost it. Radar has lost everything.', 'All we see is snow. It is quite pretty.'][
            (Math.random() * 2) | 0
          ],
          'Radar',
        );
      }
    } else if (!current && T < 0.15 && this.inside) {
      this.inside = null;
      say('Out of the storm');
    }
    // the wind comes from the side, leans on you for a while, drops, and comes back from the other side
    if (current) {
      const gust = Math.max(0, Math.sin(t * 0.9 + current.x) * Math.sin(t * 0.37));
      const swing = Math.sin(t * 0.23 + current.z);
      const lean = current.side * clamp(swing * 3, -1, 1);
      const angle = current.a + Math.PI / 2 + 0.45 * Math.sin(t * 0.31);
      const force = (WEATHER.wind[home] + WEATHER.gust * gust) * k * lean * Math.min(1, pace);
      this.gust = gust;
      this.wx += (Math.cos(angle) * force - this.wx) * Math.min(1, dt * 1.6);
      this.wz += (Math.sin(angle) * force - this.wz) * Math.min(1, dt * 1.6);
      if (gust > 0.55 && !this.blown) {
        this.blown = true;
        sfx.gust();
      }
      if (gust < 0.1) {
        this.blown = false;
      }
    } else {
      this.wx *= 1 - Math.min(1, dt);
      this.wz *= 1 - Math.min(1, dt);
    }
    this.storm(dt, T);
    this.twist(dt, pace);
  }
  storm(dt: number, T: number) {
    const { eye } = this.api;
    const f = this.scene.fog as THREE.Fog;
    const on = T > 0.01;
    const far = WEATHER.far + 26 * Math.sin(this.t * 0.7) - 22 * this.gust;
    f.near = 35 + (3 - 35) * T;
    f.far = 310 + (far - 310) * Math.sqrt(T);
    f.color.copy(clearNight).lerp(STORM_GREY, T);
    this.dome.visible = on;
    if (on) {
      this.dome.position.copy(eye);
      this.dome.material.opacity = Math.min(1, T * 1.12);
      this.dome.material.color.copy(f.color);
    }
    {
      const b = this.blizzard;
      const u = b.material.uniforms;
      b.visible = T > 0.03;
      b.geometry.setDrawRange(0, Math.ceil(BLIZZARD_COUNT * Math.min(1, T * 1.1)));
      u.a.value = 0.35 + 0.6 * T;
      u.eye.value.copy(eye);
      u.off.value.x += this.wx * 1.5 * dt;
      u.off.value.y -= 10 * dt;
      u.off.value.z += this.wz * 1.5 * dt;
    }
    this.snow.visible = T > 0.03;
    if (this.snow.visible) {
      const P = this.P;
      const n = Math.ceil(FLAKE_COUNT * Math.min(1, T * 1.2));
      const sp = this.api.speed();
      const { dir } = this.api;
      const vx = this.wx * 1.7;
      const vz = this.wz * 1.7;
      this.G.setDrawRange(0, n * 2);
      this.snow.material.opacity = 0.25 + 0.55 * T;
      const w = (v: number, r: number) => ((((v + r) % (2 * r)) + 2 * r) % (2 * r)) - r;
      for (let i = 0; i < n; i++) {
        const q = this.flakes[i];
        const o = i * 6;
        q.x += vx * q.s * dt;
        q.y -= 9 * q.s * dt;
        q.z += vz * q.s * dt;
        const x = w(q.x - eye.x, 45);
        const y = w(q.y - eye.y, 28);
        const z = w(q.z - eye.z, 45);
        const l = 0.036 * q.s;
        P[o] = eye.x + x;
        P[o + 1] = eye.y + y;
        P[o + 2] = eye.z + z;
        P[o + 3] = P[o] - (vx - dir.x * sp * 0.6) * l;
        P[o + 4] = P[o + 1] + 9 * l;
        P[o + 5] = P[o + 2] - (vz - dir.z * sp * 0.6) * l;
      }
      this.G.attributes.position.needsUpdate = true;
    }
    this.walls.forEach((m, i) => {
      const s = this.storms[i];
      m.visible = !!s && s.d < s.r + 520 && T < 0.97;
      if (!m.visible) {
        return;
      }
      m.position.set(s.x, groundHeight(s.x, s.z), s.z);
      const eye = this.api.eye;
      const fade = clamp((s.r + 500 - s.d) / 200, 0, 1) * (1 - T);
      for (const c of m.userData.bank) {
        const a = c.a + this.t * c.v * s.side;
        const r = s.r * c.q;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        c.m.position.set(x, c.y, z);
        c.m.scale.set(c.w, c.w * 0.7, 1);
        c.m.material.opacity =
          fade * 0.85 * clamp((Math.hypot(s.x + x - eye.x, s.z + z - eye.z) - 45) / 90, 0, 1);
      }
    });
  }
  twist(dt: number, pace: number) {
    const { pos, say, sfx, alive } = this.api;
    const h = this.home;
    const grab = this.grab;
    this.rest -= dt;
    this.twisters.forEach((twister) => {
      twister.t += dt;
      const o = Math.sin(twister.t * 0.11 + twister.b) * 85;
      twister.x = twister.cx + twister.nx * o;
      twister.z = twister.cz + twister.nz * o;
      twister.y = groundHeight(twister.x, twister.z);
      const dx = twister.x - pos.x;
      const dz = twister.z - pos.z;
      const distance = (twister.d = Math.hypot(dx, dz) || 1);
      if (distance < 420 && !twister.told) {
        twister.told = true;
        say('Tornado! Go around it');
        sfx.gust();
      }
      if (distance < WEATHER.pull && (this.roar -= dt) < 0) {
        this.roar = 0.5;
        sfx.roar(1 - distance / WEATHER.pull);
      }
      if (grab || this.rest > 0 || !alive()) {
        return;
      }
      if (distance < WEATHER.pull) {
        const k = 1 - distance / WEATHER.pull;
        const s = WEATHER.suck[h] * k * k * 1.6 * Math.min(1, pace);
        const q = WEATHER.swirl * k * Math.min(1, pace);
        pos.x += ((dx / distance) * s - (dz / distance) * q) * dt;
        pos.z += ((dz / distance) * s + (dx / distance) * q) * dt;
        this.near = Math.max(this.near, k);
      }
      if (distance < WEATHER.core && pos.y < twister.y + 115) {
        this.grab = { by: twister, t: WEATHER.hold, a: Math.atan2(pos.z - twister.z, pos.x - twister.x) };
        this.stats.caught++;
        sfx.gust();
        this.api.hurt(
          pickRandom(['reindeer', 'cargo', 'cabin', 'runners', 'santa']),
          WEATHER.damage[h],
          'Caught by a tornado',
        );
      }
    });
    if (grab) {
      grab.t -= dt;
      grab.a += dt * 7.5;
      const r = 8 + (WEATHER.hold - grab.t) * 5;
      pos.x += (grab.by.x + Math.cos(grab.a) * r - pos.x) * Math.min(1, dt * 9);
      pos.z += (grab.by.z + Math.sin(grab.a) * r - pos.z) * Math.min(1, dt * 9);
      pos.y += 17 * dt;
      this.api.spin(-7.5 * dt);
      this.near = 1;
      if (grab.t <= 0) {
        this.push = { x: Math.cos(grab.a), z: Math.sin(grab.a), t: 1.3 };
        this.grab = null;
        this.rest = WEATHER.rest;
        say('It spat you out. Which way was north?');
      }
    }
    if (this.push.t > 0) {
      this.push.t -= dt;
      const v = 95 * this.push.t;
      pos.x += this.push.x * v * dt;
      pos.z += this.push.z * v * dt;
    }
    this.funnels.forEach((m, i) => {
      const twister = this.twisters[i];
      m.visible = !!twister && twister.d < 760;
      if (m.visible) {
        this.shape(m, twister, dt);
      }
    });
  }
  shape(funnel: THREE.Group, twister: Twister, dt: number) {
    const { m: mesh, p: points, junk } = funnel.userData;
    const t = this.t;
    funnel.position.set(twister.x, twister.y - 2, twister.z);
    mesh.material.opacity = clamp((750 - twister.d) / 260, 0, 1);
    const centerAt = (y: number) => [
      Math.sin(t * 0.9 + y * 0.035) * y * 0.1,
      Math.cos(t * 0.7 + y * 0.03) * y * 0.08,
    ];
    for (let ring = 0; ring <= FUNNEL_RINGS; ring++) {
      const height = ring / FUNNEL_RINGS;
      const y = height * 120;
      const [ox, oz] = centerAt(y);
      const radius = 2.6 + height * height * 25 + Math.sin(t * 6 + ring * 1.3) * 0.8;
      for (let s = 0; s <= FUNNEL_SIDES; s++) {
        const a = (s / FUNNEL_SIDES) * 6.2832 + t * 6 + height * 3.4;
        const o = (ring * (FUNNEL_SIDES + 1) + s) * 3;
        points[o] = ox + Math.cos(a) * radius;
        points[o + 1] = y;
        points[o + 2] = oz + Math.sin(a) * radius;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    for (const debris of junk) {
      debris.a += debris.v * dt;
      debris.y = (debris.y + dt * 5) % 70;
      const [ox, oz] = centerAt(debris.y);
      const ring = 7 + debris.y * 0.2;
      debris.q.position.set(ox + Math.cos(debris.a) * ring, 3 + debris.y, oz + Math.sin(debris.a) * ring);
      debris.q.rotation.set(t * 2 + debris.a, t * 1.4, debris.a);
    }
    if (twister.d < 420) {
      for (let i = 0; i < 2; i++) {
        const a = randomBetween(0, 6.28);
        const ring = randomBetween(4, 13);
        this.puffs.add(
          twister.x + Math.cos(a) * ring,
          twister.y + randomBetween(0, 4),
          twister.z + Math.sin(a) * ring,
          -Math.sin(a) * 26,
          randomBetween(2, 14),
          Math.cos(a) * 26,
          0.9,
          0.9,
          2.6,
          ['#8fa0aa', '#6d7c86', '#b8c6ce'][(Math.random() * 3) | 0],
        );
      }
    }
  }
  threats(): Threat[] {
    return this.twisters
      .filter((twister) => twister.d < 330)
      .map((twister) => ({
        p: { x: twister.x, y: twister.y + 40, z: twister.z },
        state: twister.d < WEATHER.pull ? 'swoop' : 'aim',
      }));
  }
  draw(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel, scale: number) {
    for (const storm of this.storms) {
      const x = toX(storm.x);
      const y = toY(storm.z);
      const r = Math.max(5, (storm.r / UNITS_PER_KM) * scale);
      ctx.fillStyle = '#eef4f799';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#33424c';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1.4;
      for (const a of [0, 1.05, 2.1]) {
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5);
        ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        ctx.stroke();
      }
    }
    for (const twister of this.twisters) {
      const x = toX(twister.x);
      const y = toY(twister.z);
      ctx.lineCap = 'round';
      for (const [c, l] of [
        ['#06090b', 5],
        ['#d9e2e6', 2.2],
      ] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = l;
        ctx.beginPath();
        [
          [-6, -6, 6],
          [-4, -2, 4],
          [-2, 2, 3],
          [0, 6, 1],
        ].forEach(([a, b, e]) => {
          ctx.moveTo(x + a, y + b);
          ctx.lineTo(x + e, y + b);
        });
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }
}
