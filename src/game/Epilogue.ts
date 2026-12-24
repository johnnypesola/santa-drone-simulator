import * as THREE from 'three';
import { soundEffects } from '../audio/soundEffects';
import { setWind } from '../audio/audioEngine';
import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { randomBetween } from '../core/random';
import { Ending } from '../endings/Ending';
import { type Report, writeHomecoming, writeIncidentReport } from '../endings/reports';
import { showReport } from '../ui/reportView';
import { groundHeight } from '../world/terrain';
import { whereIs } from '../world/whereIs';
import type { Particles } from '../graphics/Particles';
import type { Sky } from '../graphics/sky';
import type { World } from '../world/World';
import type { GameState } from './GameState';
import type { Sleigh } from './Sleigh';

/** What happens after the flight: a moment with the sleigh, then the ending and its report. */
export class Epilogue {
  private readonly ending: Ending;
  private readonly fade = byId('fade');
  private readonly target = new THREE.Vector3();
  private report: Report | null = null;
  /** Seconds since the flight ended. */
  private t = 0;
  /** The picture has changed to the ending. */
  private sceneShown = false;
  private reportShown = false;
  private presentsLeft = 0;
  /** How far the picture has moved aside for the report. */
  private aside = 0;

  constructor(
    scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly state: GameState,
    private readonly sleigh: Sleigh,
    private readonly world: World,
    private readonly puffs: Particles,
    private readonly sky: Sky,
  ) {
    this.ending = new Ending(scene);
  }

  /** The player has seen the report, so it can be shown again. */
  get hasReport() {
    return this.reportShown;
  }

  reset() {
    this.ending.clear();
    this.sky.day(false);
    this.reportShown = false;
  }

  begin(won: boolean, missilesFired: number) {
    const { state } = this;
    const { pos, clock, chimneys } = state;
    state.mode = won ? 'won' : 'dead';
    this.t = 0;
    this.world.clear(pos.x, pos.z, 27);
    byId('hud').hidden = true;
    setWind(won ? 0.1 : 0.3);
    const delivered = chimneys.length - state.remaining.length;
    const time = `${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`;
    this.report = won
      ? writeHomecoming({
          time,
          secs: clock,
          all: chimneys.length,
          hurt: state.damageTaken,
          missed: state.missed,
        })
      : writeIncidentReport({
          place: whereIs(pos.x, pos.z).text,
          time,
          got: delivered,
          all: chimneys.length,
          why: state.lastHit,
          missiles: missilesFired,
        });
    this.presentsLeft = chimneys.length - delivered;
    this.sceneShown = false;
    this.reportShown = false;
    this.aside = 0;
  }
  /** Skips the moment before the ending. */
  hurry(seconds: number) {
    this.t = seconds;
  }

  tick(dt: number) {
    const { state, puffs, world } = this;
    state.time += dt;
    this.t += dt;
    const won = state.mode === 'won';
    const cut = won ? 3 : 4.6;
    this.fade.style.opacity = clamp(1 - Math.abs(this.t - cut) / 0.9, 0, 1).toFixed(2);
    if (!this.sceneShown && this.t >= cut) {
      this.sceneShown = true;
      this.showScene(won);
    }
    if (this.sceneShown) {
      if (!this.reportShown && this.t > cut + 2.6 && this.report) {
        this.reportShown = true;
        showReport(this.report, won);
      }
      this.watchScene(won, dt);
    } else {
      this.watchSleigh(won, dt);
    }
    puffs.tick(dt);
    world.update(this.sceneShown && this.ending.g.visible ? this.ending : state.pos, state.eye);
  }

  private showScene(won: boolean) {
    const { state, sleigh, ending } = this;
    this.puffs.clear();
    if (won) {
      state.pitch = state.roll = 0;
      state.yaw = 0.35;
      sleigh.place();
      state.repairAll();
      sleigh.train.sled.rotation.x = 0;
      sleigh.head.rotation.set(0, 0, 0);
      ending.home(sleigh.train, state.pos, soundEffects);
    } else {
      ending.crash(this.world, sleigh.train, state.pos.x, state.pos.z, this.presentsLeft);
      this.sky.day(true);
    }
    sleigh.hide();
  }

  private watchScene(won: boolean, dt: number) {
    const { camera, puffs } = this;
    const { eye, look, time } = this.state;
    const [x, y, z, atX, atY, atZ] = this.ending.view(this.t);
    eye.set(x, y, z);
    look.set(atX, atY, atZ);
    // on a wide screen the report covers one half, so the picture moves to the other
    const makeRoom = !won && innerWidth > 700 && this.reportShown;
    this.aside += ((makeRoom ? 1 : 0) - this.aside) * Math.min(1, dt * 1.5);
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.rotateY(-this.aside * 0.3);
    if (!won && !makeRoom && this.reportShown) {
      camera.rotateX(-0.22);
    }
    this.ending.tick(dt, time, puffs);
    if (won) {
      if (camera.aspect < 1) {
        camera.position.z += 7 * (1 / camera.aspect - 0.8);
        camera.lookAt(look);
      }
      return;
    }
    for (let i = 0; i < 2; i++) {
      puffs.add(
        eye.x + randomBetween(-20, 20),
        eye.y + randomBetween(0, 10),
        eye.z - randomBetween(2, 32),
        1,
        -2,
        0,
        4,
        0.13,
        0.13,
        '#eef2f4',
      );
    }
  }

  /** The camera circles the sleigh, or what is left of it. */
  private watchSleigh(won: boolean, dt: number) {
    const { camera, target, sleigh } = this;
    const { pos, eye, look } = this.state;
    const angle = this.t * 0.22 + 1;
    const distance = won ? 26 : 17;
    target.set(pos.x + Math.cos(angle) * distance, 0, pos.z + Math.sin(angle) * distance);
    target.y = Math.max(pos.y + 6, groundHeight(target.x, target.z) + 3);
    eye.lerp(target, 1 - Math.exp(-dt * 2));
    look.lerp(pos, 1 - Math.exp(-dt * 4));
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look.x, look.y + (won ? 4 : 1), look.z);
    if (!won && Math.random() < dt * 30) {
      const { x, y, z } = sleigh.toWorld(
        target,
        -4 + randomBetween(-0.8, 0.8),
        0.8,
        randomBetween(-0.4, 0.4),
      );
      const color = ['#2a3036', '#59636b', '#c8641e'][(Math.random() * 3) | 0];
      this.puffs.add(x, y, z, 0.8, 4, 0.3, 2.4, 0.5, 2, color);
    }
  }
}
