import * as THREE from 'three';
import { randomBetween, seededRandom } from '../core/random';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds left, and seconds in all. */
  life: number;
  lifetime: number;
  startSize: number;
  endSize: number;
  r: number;
  g: number;
  b: number;
  gravity: number;
}

const createParticle = (): Particle => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  life: 0,
  lifetime: 1,
  startSize: 0,
  endSize: 0,
  r: 0,
  g: 0,
  b: 0,
  gravity: 0,
});

/** Smoke, snow, sparks and debris. The oldest particle makes room for a new one. */
export class Particles {
  private readonly particles: Particle[];
  private next = 0;
  private readonly positions: THREE.BufferAttribute;
  private readonly colors: THREE.BufferAttribute;
  private readonly sizes: THREE.BufferAttribute;
  private readonly uniforms = { s: { value: 300 } };
  private readonly color = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    private readonly count = 900,
  ) {
    this.particles = Array.from({ length: count }, createParticle);
    this.positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.sizes = new THREE.BufferAttribute(new Float32Array(count), 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.positions);
    g.setAttribute('color', this.colors);
    g.setAttribute('size', this.sizes);
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexColors: true,
      vertexShader:
        'attribute float size; uniform float s; varying vec3 c; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size<=0.?0.:clamp(size*s/max(.1,-p.z),1.,16.); if(size<=0.) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader:
        'varying vec3 c; void main(){ gl_FragColor=vec4(c,1.); #include <colorspace_fragment>\n }'.replace(
          ' #include',
          '\n#include',
        ),
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
  }

  /** How many pixels one metre takes at a distance of one metre. */
  setPixelScale(scale: number) {
    this.uniforms.s.value = scale;
  }

  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startSize: number,
    endSize: number,
    color: string,
    gravity = 0,
  ) {
    this.next = (this.next + 1) % this.count;
    this.color.set(color);
    Object.assign(this.particles[this.next], {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life,
      lifetime: life,
      startSize,
      endSize,
      r: this.color.r,
      g: this.color.g,
      b: this.color.b,
      gravity,
    } satisfies Particle);
  }

  /** Throws particles out in every direction from one point. */
  burst(
    p: { x: number; y: number; z: number },
    count: number,
    speed: number,
    life: number,
    startSize: number,
    endSize: number,
    colors: string[],
    gravity = 0,
  ) {
    for (let i = 0; i < count; i++) {
      const a = seededRandom() * 6.28;
      const e = seededRandom() * 2 - 1;
      const q = Math.sqrt(1 - e * e);
      const k = speed * randomBetween(0.3, 1);
      this.add(
        p.x,
        p.y,
        p.z,
        Math.cos(a) * q * k,
        e * k,
        Math.sin(a) * q * k,
        life * randomBetween(0.5, 1),
        startSize * randomBetween(0.6, 1.2),
        endSize,
        colors[i % colors.length],
        gravity,
      );
    }
  }

  tick(dt: number) {
    for (let i = 0; i < this.count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        this.sizes.array[i] = 0;
        continue;
      }
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const age = 1 - Math.max(0, p.life) / p.lifetime;
      this.positions.array.set([p.x, p.y, p.z], i * 3);
      this.colors.array.set([p.r, p.g, p.b], i * 3);
      this.sizes.array[i] = p.life > 0 ? p.startSize + (p.endSize - p.startSize) * age : 0;
    }
    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.sizes.needsUpdate = true;
  }

  clear() {
    for (const p of this.particles) {
      p.life = 0;
    }
  }
}
