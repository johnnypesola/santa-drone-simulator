import * as THREE from 'three';
import { TUNE } from '../config';
import { soundEffects } from '../audio/soundEffects';
import { HALF_PI } from '../core/math';
import { type Part, box, mergeParts } from '../graphics/geometry';
import { glowingMaterial, matteMaterial } from '../graphics/ps1';
import { parcelGeometry } from '../models/parcel';
import { groundHeight } from '../world/terrain';
import { SPARK_COLORS } from './Injuries';
import type { GroundPoint } from '../core/types';
import type { Particles } from '../graphics/Particles';
import type { Messages } from '../ui/Messages';
import type { GameState } from './GameState';
import type { Sleigh } from './Sleigh';

interface Parcel {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
}

/** The red and white chimney that a present should go into. */
const stripedChimneyGeometry = (() => {
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    parts.push([box(4.4, 1.6, 4.4), i % 2 ? '#fff' : '#d0281e', [0, -4.2 + i * 1.6, 0]]);
  }
  parts.push([box(5.4, 0.8, 5.4), '#f3f8fb', [0, 4.9, 0]]);
  return mergeParts(parts);
})();

const chimneyOpeningGeometry = mergeParts([[box(3.4, 0.3, 3.4), '#ffb040', [0, 5.3, 0]]]);

const beamMaterial = new THREE.MeshBasicMaterial({
  color: '#a8291a',
  transparent: true,
  opacity: 0.4,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
});

function createMarker() {
  const group = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.4, 170, 6, 1, true).translate(0, 90, 0),
    beamMaterial,
  );
  group.add(
    new THREE.Mesh(stripedChimneyGeometry, matteMaterial),
    new THREE.Mesh(chimneyOpeningGeometry, glowingMaterial),
    beam,
  );
  group.visible = false;
  return { group, beam };
}

/** The marked chimneys, and the presents in the air. */
export class Deliveries {
  private readonly markers = Array.from({ length: TUNE.presents }, createMarker);
  /** Shows where a present would land if it was thrown now. */
  private readonly ring = new THREE.Mesh(
    new THREE.RingGeometry(TUNE.catchRadius - 1.6, TUNE.catchRadius, 20).rotateX(-HALF_PI),
    new THREE.MeshBasicMaterial({
      color: '#fff',
      transparent: true,
      depthTest: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  private thrown: Parcel[] = [];
  /** Seconds until Santa has the next present ready. */
  private reload = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly state: GameState,
    private readonly sleigh: Sleigh,
    private readonly puffs: Particles,
    private readonly messages: Messages,
    private readonly gale: GroundPoint,
    private readonly onDelivered: (left: number) => void,
  ) {
    for (const { group } of this.markers) {
      scene.add(group);
    }
    this.ring.visible = false;
    scene.add(this.ring);
  }

  reset() {
    this.reload = 0;
    this.clearThrown();
    this.markChimneys();
  }
  clearThrown() {
    this.thrown.forEach((parcel) => this.scene.remove(parcel.mesh));
    this.thrown = [];
  }
  markChimneys() {
    this.markers.forEach(({ group, beam }, i) => {
      const chimney = this.state.chimneys[i];
      group.visible = !!chimney;
      if (chimney) {
        group.position.set(chimney.x, chimney.top - 5, chimney.z);
        beam.visible = !chimney.done;
      }
    });
  }
  /** No beams and no ring, for the ending. */
  hideAids() {
    for (const { beam } of this.markers) {
      beam.visible = false;
    }
    this.ring.visible = false;
  }

  private launch(position: THREE.Vector3, velocity: THREE.Vector3) {
    this.sleigh.toWorld(position, -4.6, 0.8, 0);
    velocity.copy(this.state.dir).multiplyScalar(this.state.speed * 0.92);
    velocity.y -= 2;
  }
  private fall(position: THREE.Vector3, velocity: THREE.Vector3, dt: number) {
    velocity.y -= 26 * dt;
    velocity.x += (this.gale.x - velocity.x) * 0.22 * dt;
    velocity.z += (this.gale.z - velocity.z) * 0.22 * dt;
    position.addScaledVector(velocity, dt);
  }

  throwPresent() {
    if (!this.state.flying || this.reload > 0) {
      return;
    }
    const left = this.state.remaining.length;
    if (!left) {
      this.messages.say('The sack is empty. Fly home');
      return;
    }
    if (this.thrown.length >= left) {
      return;
    }
    this.reload = 0.45;
    const mesh = new THREE.Mesh(parcelGeometry, matteMaterial);
    const velocity = new THREE.Vector3();
    this.launch(mesh.position, velocity);
    mesh.scale.setScalar(1.9);
    this.scene.add(mesh);
    this.thrown.push({ mesh, velocity });
    soundEffects.drop();
  }

  tick(dt: number) {
    this.reload -= dt;
    this.thrown = this.thrown.filter((parcel) => {
      const stillFalling = this.tickParcel(parcel, dt);
      if (!stillFalling) {
        this.scene.remove(parcel.mesh);
      }
      return stillFalling;
    });
    this.aim();
  }

  private tickParcel({ mesh, velocity }: Parcel, dt: number) {
    const { state } = this;
    const { position } = mesh;
    const heightBefore = position.y;
    this.fall(position, velocity, dt);
    mesh.rotation.x += dt * 5;
    mesh.rotation.z += dt * 3;
    const chimney = state.remaining.find(
      (c) =>
        heightBefore >= c.top &&
        position.y < c.top &&
        Math.hypot(c.x - position.x, c.z - position.z) < TUNE.catchRadius,
    );
    if (chimney) {
      const perfect = Math.hypot(chimney.x - position.x, chimney.z - position.z) < 4;
      chimney.done = true;
      state.addMagic(TUNE.giftMagic);
      this.markChimneys();
      soundEffects[perfect ? 'perfect' : 'good']();
      position.set(chimney.x, chimney.top + 1, chimney.z);
      this.puffs.burst(position, 90, 16, 1.6, 0.7, 0.1, SPARK_COLORS, 12);
      const left = state.remaining.length;
      this.onDelivered(left);
      this.messages.say(
        (perfect ? 'Straight down the chimney. ' : 'Off the roof and in. ') +
          (left ? `Magic restored. ${left} left` : 'That was the last one. Now get home alive'),
        left ? 3 : 7,
      );
      return false;
    }
    if (position.y < groundHeight(position.x, position.z)) {
      state.missed++;
      state.spendMagic(TUNE.missCost);
      this.puffs.burst(position, 24, 8, 0.9, 0.5, 0.1, ['#fff', '#dcebf2', '#c22a24'], 14);
      soundEffects.miss();
      this.messages.say(`Missed. Magic brings the present back (-${TUNE.missCost})`);
      return false;
    }
    return true;
  }

  private aim() {
    const { state, ring } = this;
    const goal = state.goal;
    const chimney = 'top' in goal ? goal : null;
    ring.visible = false;
    if (!state.flying || !chimney || state.distanceTo(chimney) >= 330 || state.pos.y <= chimney.top + 2) {
      return;
    }
    ring.visible = true;
    const position = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    this.launch(position, velocity);
    for (let i = 0; i < 200 && position.y > chimney.top; i++) {
      this.fall(position, velocity, 1 / 30);
    }
    const wouldHit = Math.hypot(position.x - chimney.x, position.z - chimney.z) < TUNE.catchRadius;
    ring.position.set(position.x, chimney.top + 0.5, position.z);
    ring.material.color.set(wouldHit ? '#7fd08a' : '#b9c2c4');
  }
}
