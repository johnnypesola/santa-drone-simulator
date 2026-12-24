import type * as THREE from 'three';
import { Aurora } from '../hazards/Aurora';
import { Hazards } from '../hazards/Hazards';
import { Military } from '../hazards/Military';
import { ObstacleCourse } from '../hazards/ObstacleCourse';
import { Oddities } from '../hazards/Oddities';
import { type KeepOut, Passages } from '../hazards/Passages';
import { Traffic } from '../hazards/Traffic';
import { Weather } from '../hazards/Weather';
import { NORTH_POLE } from '../world/cities';
import type { GroundPoint, Threat, ToPixel } from '../core/types';
import type { Particles } from '../graphics/Particles';
import type { Minigame } from '../minigames/Minigame';
import type { World } from '../world/World';
import type { GameContext } from './GameContext';
import type { GameState } from './GameState';

/** Everything that waits for Santa between here and home, and the order in which it is set up and moved. */
export class Surroundings {
  readonly hazards: Hazards;
  readonly course: ObstacleCourse;
  readonly military: Military;
  readonly traffic: Traffic;
  readonly oddities: Oddities;
  readonly passages: Passages;
  readonly weather: Weather;
  readonly aurora: Aurora;
  readonly minigames: Minigame[];

  constructor(
    private readonly state: GameState,
    scene: THREE.Scene,
    world: World,
    puffs: Particles,
    context: GameContext,
    createMinigames: () => Minigame[],
  ) {
    this.hazards = new Hazards(scene, puffs, context);
    this.course = new ObstacleCourse(scene, world, puffs, this.hazards.storms, context);
    this.military = new Military(scene, world, puffs, this.course, context);
    this.traffic = new Traffic(scene, puffs, this.course, context);
    this.oddities = new Oddities(scene, puffs, this.course, context);
    this.minigames = createMinigames();
    this.passages = new Passages(scene, world, puffs, this.course, context);
    this.weather = new Weather(scene, puffs, this.course, context);
    this.aurora = new Aurora(scene, puffs, this.course, context);
  }

  /** How much the air shakes the sleigh, from 0 to 1. */
  get turbulence() {
    return Math.max(this.hazards.storms.turbulence, this.course.turbulence, this.traffic.wake);
  }
  /** How frightening it is right now, from 0 to 1. The music listens to this. */
  get danger() {
    const { hazards, course, military, oddities } = this;
    const { worst } = this.state;
    return Math.max(
      military.heat(),
      oddities.held ? 1 : oddities.near * 0.9,
      worst > 0.45 ? worst : 0,
      hazards.storms.turbulence * 0.8,
      course.inside ? 1 : course.turbulence,
      hazards.witches.holder ? 1 : hazards.witches.positions().length ? 0.65 : 0,
    );
  }
  threats(): Threat[] {
    return [
      ...this.military.threats(),
      ...this.hazards.witches.threats(),
      ...this.traffic.threats(),
      ...this.oddities.threats(),
      ...this.weather.threats(),
    ];
  }

  drawOnMap(ctx: CanvasRenderingContext2D, toX: ToPixel, toY: ToPixel, scale: number, large: boolean) {
    this.passages.draw(ctx, toX, toY, scale);
    this.weather.draw(ctx, toX, toY, scale);
    this.aurora.draw(ctx, toX, toY, scale);
    for (const minigame of this.minigames) {
      minigame.draw(ctx, toX, toY, large);
    }
    this.military.draw(ctx, toX, toY, scale);
    this.traffic.draw(ctx, toX, toY);
    this.oddities.draw(ctx, toX, toY);
  }

  reset(start: GroundPoint) {
    this.hazards.reset(this.state.chimneys, start);
    this.military.reset();
    this.traffic.reset();
    this.oddities.reset();
    this.aurora.reset();
    this.weather.reset();
    this.passages.reset();
  }
  /** For the ending: everything stops and gets out of the picture. */
  still() {
    this.hazards.still();
    this.military.still();
    this.traffic.still();
    this.oddities.still();
    this.aurora.reset();
    this.course.clear();
    this.passages.reset();
  }
  /** All presents are delivered, and everything gets worse. */
  goHome() {
    this.hazards.goHome(this.state.pos, NORTH_POLE);
    this.military.goHome();
    this.traffic.goHome();
    this.oddities.goHome();
  }

  /** Lays out what the sleigh meets between here and the next goal. */
  planLeg() {
    const { state, passages, military } = this;
    if (!state.flying) {
      return;
    }
    const { pos, goal } = state;
    const home = state.headingHome ? 1 : 0;
    this.course.leg(pos, goal, home);
    this.weather.leg(pos, goal, home);
    passages.leg(pos, goal, this.occupied());
    military.leg(pos, goal, home);
    military.sites = military.sites.filter(
      (site) =>
        site.busy ||
        passages.all.every(
          (passage) => Math.hypot(passage.x - site.x, passage.z - site.z) > (site.kind === 'sub' ? 70 : 170),
        ),
    );
    this.oddities.leg(pos, goal, home);
    this.aurora.leg(pos, goal);
  }
  /** What caves and bridges must keep away from. */
  occupied(): KeepOut[] {
    return [
      ...this.state.chimneys.map((chimney): KeepOut => [chimney.x, chimney.z, 90]),
      ...this.minigames.flatMap((game) => game.spots.map((spot): KeepOut => [spot.x, spot.z, 50])),
      ...this.weather.storms.map((storm): KeepOut => [storm.x, storm.z, storm.r]),
      ...this.weather.twisters.map((twister): KeepOut => [twister.x, twister.z, 90]),
    ];
  }

  tick(dt: number) {
    const { state, military, weather, passages } = this;
    // any of these may shoot the sleigh down, and then the rest of them leave it alone
    const whileFlying = (tick: () => void) => {
      if (state.flying) {
        tick();
      }
    };
    this.hazards.tick(dt, state.nearPole);
    whileFlying(() => {
      this.course.tick(dt);
      passages.tick(dt);
    });
    military.indoors = !!passages.inside;
    military.calm = state.quiet > 0;
    military.snowed = weather.hidden;
    if (state.quiet > 0) {
      military.alert = 0;
      whileFlying(() => {
        state.quiet = Math.max(0, state.quiet - dt);
      });
    }
    military.tick(dt, state.nearPole);
    whileFlying(() => this.traffic.tick(dt, state.nearPole));
    whileFlying(() => this.oddities.tick(dt, state.nearPole));
    weather.near = 0;
    whileFlying(() => weather.tick(dt, state.pace));
    whileFlying(() => this.aurora.tick(dt));
  }
}
