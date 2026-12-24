import * as THREE from 'three';
import { TUNE } from '../config';
import { clamp } from '../core/math';
import { randomBetween } from '../core/random';
import type { GroundPoint } from '../core/types';
import type { GameState } from './GameState';
import type { Surroundings } from './Surroundings';

const STREAK_COUNT = 70;

/** Close to the ground there is shelter; high up it blows harder. */
export const windAtHeight = (height: number) =>
  0.35 + 0.65 * clamp(height / 35, 0, 1) + 0.8 * clamp((height - 45) / 75, 0, 1);

/** The wind, which pushes the sleigh sideways, and the streaks that show it. */
export class Wind {
  /** Speed and direction. The same object all the time, so that others can hold on to it. */
  readonly gale: GroundPoint = { x: 0, z: 0 };
  strength = 0;

  private angle = 0;
  /** Where in its pattern the wind starts, so that no two games are alike. */
  private phase = 0;
  private steady = 0;
  private readonly streaks = Array.from({ length: STREAK_COUNT }, () => ({
    x: 0,
    y: 0,
    z: 0,
    life: 0,
    on: false,
  }));
  private readonly positions = new Float32Array(STREAK_COUNT * 6);
  private readonly lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;

  constructor(
    scene: THREE.Scene,
    private readonly state: GameState,
  ) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: '#dff2ff',
        transparent: true,
        opacity: 0.4,
        fog: false,
        depthWrite: false,
      }),
    );
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  reset() {
    this.angle = Math.random() * 6.28;
    this.phase = Math.random() * 100;
    this.hide();
  }
  hide() {
    this.lines.visible = false;
  }

  blow(dt: number, { turbulence, weather }: Surroundings) {
    const { state, gale } = this;
    if (state.mode === 'title') {
      gale.x = gale.z = this.strength = 0;
      return;
    }
    const t = state.clock + this.phase;
    const base = state.chimneys.length && state.headingHome ? TUNE.windHome : TUNE.wind;
    const angle = this.angle + 1.5 * Math.sin(t * 0.031) + 0.8 * Math.sin(t * 0.083);
    const wanted =
      base *
      Math.min(1, state.pace) *
      clamp(0.75 + 0.45 * Math.sin(t * 0.06) + 0.3 * Math.sin(t * 0.37) * Math.sin(t * 0.23), 0.12, 1.5);
    this.steady += (wanted * (1 + 1.1 * turbulence) - this.steady) * Math.min(1, dt);
    const rough = Math.max(turbulence, weather.thick * 0.45, weather.near * 0.7);
    if (rough) {
      state.rattle(rough * 0.3);
    }
    // inside a snowstorm its own wind takes over
    const speed = this.steady * (1 - 0.7 * weather.thick);
    gale.x = Math.cos(angle) * speed + weather.wx;
    gale.z = Math.sin(angle) * speed + weather.wz;
    this.strength = Math.hypot(gale.x, gale.z);
  }

  drawStreaks(dt: number) {
    const { gale, positions, lines } = this;
    const { eye, mode, yaw } = this.state;
    const power = this.strength / 12;
    lines.visible = mode !== 'title' && power > 0.12;
    if (!lines.visible) {
      return;
    }
    lines.material.opacity = Math.min(0.6, 0.12 + power * 0.4);
    this.streaks.forEach((streak, i) => {
      if ((streak.life -= dt) <= 0 || Math.hypot(streak.x - eye.x, streak.z - eye.z) > 85) {
        const angle = -yaw + randomBetween(-1, 1);
        const distance = randomBetween(12, 80);
        streak.x = eye.x + Math.cos(angle) * distance;
        streak.z = eye.z + Math.sin(angle) * distance;
        streak.y = eye.y + randomBetween(-14, 18);
        streak.life = randomBetween(0.5, 1.6);
        streak.on = Math.random() < 0.35 + power * 0.6;
      }
      streak.x += gale.x * 2.4 * dt;
      streak.z += gale.z * 2.4 * dt;
      const length = streak.on ? 0.55 : 0;
      positions.set(
        [streak.x, streak.y, streak.z, streak.x - gale.x * length, streak.y, streak.z - gale.z * length],
        i * 6,
      );
    });
    lines.geometry.attributes.position.needsUpdate = true;
  }
}
