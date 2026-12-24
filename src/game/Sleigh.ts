import * as THREE from 'three';
import { HALF_PI, clamp } from '../core/math';
import { reducedMotion } from '../core/motion';
import { randomBetween } from '../core/random';
import { box } from '../graphics/geometry';
import { gallop } from '../models/reindeer';
import { createTrain } from '../models/train';
import { groundHeight } from '../world/terrain';
import type { DamageZone } from '../models/wireframe';
import type { Particles } from '../graphics/Particles';
import type { GameState } from './GameState';

/** Where the smoke comes from when a part is badly damaged: how far forward, and how high up. */
const SMOKE_SPOTS: [zone: DamageZone, forward: number, up: number][] = [
  ['santa', -3.95, 1.7],
  ['bow', -2.9, 1.1],
  ['cabin', -3.9, 1],
  ['cargo', -4.9, 1.4],
  ['runners', -4, 0.2],
  ['reindeer', 0.6, 1.4],
];

const LAMP_COLOR = '#fff0c4';

/** The light that hangs in the air in front of a headlight. It fades away from the lamp. */
function createBeamGeometry() {
  const geometry = new THREE.CylinderGeometry(0.15, 5.5, 60, 10, 4, true)
    .translate(0, -30, 0)
    .rotateZ(HALF_PI);
  const positions = geometry.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const brightness = Math.max(0, 1 - Math.abs(positions.getX(i)) / 60) ** 1.6;
    colors.push(brightness, brightness, brightness);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** The sleigh as the player sees it: the model, its lights, its shadow and the smoke when it is hurt. */
export class Sleigh {
  readonly train = createTrain();
  readonly model = this.train.g;
  readonly head = this.train.sled.getObjectByName('head')!;

  private readonly lantern = new THREE.PointLight('#ffb066', 6.5, 80, 0.6);
  // The headlights start ahead of the reindeer, so that they light the path and not them.
  private readonly headlight = new THREE.SpotLight('#ffe2a8', 34, 260, 0.36, 0.6, 0.5);
  private readonly lampMaterial = new THREE.MeshBasicMaterial({ color: LAMP_COLOR, fog: false });
  private readonly beamMaterial = new THREE.MeshBasicMaterial({
    color: '#ffdf9a',
    vertexColors: true,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  private readonly shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 8).scale(5, 1.1, 1).rotateX(-HALF_PI),
    new THREE.MeshBasicMaterial({
      color: '#10181d',
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -40,
    }),
  );
  private readonly point = new THREE.Vector3();
  private stride = 0;

  constructor(
    scene: THREE.Scene,
    private readonly state: GameState,
    private readonly puffs: Particles,
  ) {
    this.model.rotation.order = 'YZX';
    scene.add(this.model);
    this.lantern.position.set(-9, 6, 0);
    this.model.add(this.lantern);
    this.headlight.position.set(6.5, 1.6, 0);
    this.headlight.target.position.set(60, -10, 0);
    this.model.add(this.headlight, this.headlight.target, this.createLamps());
    scene.add(this.shadow);
  }

  private createLamps() {
    const beamGeometry = createBeamGeometry();
    const lamps = new THREE.Group();
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(box(0.22, 0.3, 0.3), this.lampMaterial);
      const beam = new THREE.Mesh(beamGeometry, this.beamMaterial);
      lamp.position.set(-2.35, 1.15, side * 0.62);
      beam.position.set(-2.3, 1.15, side * 0.62);
      beam.rotation.set(0, -side * 0.05, -0.16);
      lamps.add(lamp, beam);
    }
    return lamps;
  }

  reset() {
    this.model.scale.setScalar(1);
    this.train.sled.rotation.x = 0;
    this.show();
  }
  show() {
    this.model.visible = this.shadow.visible = true;
  }
  hide() {
    this.model.visible = this.shadow.visible = false;
  }

  /** Moves the model to where the state says that the sleigh is. */
  place() {
    const { pos, dir, yaw, pitch, roll } = this.state;
    dir.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw));
    this.model.position.copy(pos);
    this.model.rotation.set(roll, yaw, pitch);
    this.model.updateMatrixWorld();
  }

  /** From a place on the sleigh (forward, up, to the side) to a place in the world. */
  toWorld(target: THREE.Vector3, forward: number, up: number, side: number) {
    return target.set(forward, up, side).applyMatrix4(this.model.matrixWorld);
  }

  /** The headlights flicker when the front is damaged, and when something strange is near. */
  updateHeadlights(strangeness: number) {
    const { damage, mode, time } = this.state;
    const front = damage.bow;
    let power = 1;
    if (front >= 1) {
      power = 0;
    } else if (front > 0.5) {
      const flicker = Math.sin(time * 31) + Math.sin(time * 17.3) > 2.2 - front * 2.2;
      power = flicker ? 0.12 : 1 - (front - 0.5) * 0.7;
    } else if (strangeness > 0.45 && Math.random() < 0.3) {
      power = 0.1;
    }
    if (mode === 'dead' || mode === 'falling') {
      power = 0;
    } else if (mode === 'won') {
      power = 0.25;
    }
    this.headlight.intensity = 34 * power;
    this.beamMaterial.opacity = 0.12 * power;
    this.lampMaterial.color.set(power > 0.05 ? LAMP_COLOR : '#2a2620');
  }

  /** Legs, heads, the lantern, and smoke from what is broken. */
  animate(dt: number, steer: number) {
    const { damage, worst, time, shake, speed } = this.state;
    const { deer, sled } = this.train;
    this.stride += dt * (5 + speed * 0.11);
    deer.forEach((reindeer, i) => {
      gallop(reindeer, this.stride + i * 1.3);
      reindeer.position.y = Math.sin(this.stride + i * 1.3 + 1) * 0.05;
      reindeer.rotation.x = damage.reindeer * 0.16 * Math.sin(this.stride * 0.5 + i * 2);
      reindeer.rotation.z = -damage.reindeer * 0.1 * (i % 2 ? 1 : 0.4);
    });
    this.head.rotation.y = -steer * 0.5;
    this.head.rotation.z = -damage.santa * 0.55;
    this.head.position.y = 1.58 - damage.santa * 0.12;
    this.lantern.intensity = 6.5 * (1 - 0.45 * worst) * (Math.random() < 0.03 + worst * 0.1 ? 0.55 : 1);
    sled.rotation.z =
      Math.sin(time * 1.7) * 0.02 +
      (reducedMotion.matches ? 0 : Math.sin(time * 47) * 0.05 * Math.min(1, shake));
    this.smoke(dt);
  }

  private smoke(dt: number) {
    const { damage, dir, speed } = this.state;
    for (const [zone, forward, up] of SMOKE_SPOTS) {
      if (damage[zone] >= 0.5 && Math.random() < dt * 16 * damage[zone]) {
        const { x, y, z } = this.toWorld(this.point, forward, up, randomBetween(-0.3, 0.3));
        this.puffs.add(
          x,
          y,
          z,
          dir.x * speed * 0.55,
          1.6,
          dir.z * speed * 0.55,
          1,
          0.12,
          0.36,
          damage[zone] > 0.75
            ? ['#14181b', '#22282c', '#c8641e', '#e09030'][(Math.random() * 4) | 0]
            : Math.random() < 0.5
              ? '#2c3337'
              : '#3d464b',
        );
      }
    }
  }

  /** The higher up, the smaller the shadow. */
  dropShadow() {
    const { pos, yaw } = this.state;
    this.shadow.position.set(pos.x, groundHeight(pos.x, pos.z) + 0.25, pos.z);
    this.shadow.rotation.y = yaw;
    this.shadow.scale.setScalar(clamp(1.1 - (pos.y - this.shadow.position.y) / 110, 0.3, 1));
  }
}
