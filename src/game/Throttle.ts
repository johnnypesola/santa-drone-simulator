import { PACE } from '../config';
import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { loadSetting, saveSetting } from '../core/storage';
import type { Messages } from '../ui/Messages';
import type { GameState } from './GameState';

const SETTING = 'santaPace';

/** The flying speed that the player has chosen. It is remembered until next time. */
export class Throttle {
  private readonly display = byId('thr');
  /** Seconds that the display stays lit after a change. */
  private lit = 0;

  constructor(
    private readonly state: GameState,
    private readonly messages: Messages,
  ) {
    state.pace = clamp(Number(loadSetting(SETTING)) || 1, PACE.min, PACE.max);
    this.show();
  }
  get justChanged() {
    return this.lit > 0;
  }

  /** Up or down by a number of steps. Whole steps land on round numbers. */
  change(steps: number) {
    const { state } = this;
    const before = state.pace;
    state.pace = clamp(state.pace + steps * PACE.step, PACE.min, PACE.max);
    if (Number.isInteger(steps)) {
      state.pace = Math.round(state.pace * 20) / 20;
    }
    saveSetting(SETTING, state.pace.toFixed(3));
    this.show();
    this.lit = 1.2;
    if (state.flying && state.pace === before && this.messages.isQuiet()) {
      this.messages.say(
        steps > 0 ? 'The reindeer cannot go any faster' : 'Any slower and you would fall out of the sky',
      );
    }
  }
  /** While a key is held down. */
  hold(direction: number, dt: number) {
    const { pace } = this.state;
    if (direction > 0 ? pace < PACE.max : pace > PACE.min) {
      this.change((direction * dt * PACE.hold) / PACE.step);
    }
  }
  tick(dt: number) {
    this.lit = Math.max(0, this.lit - dt);
    this.display.classList.toggle('on', this.justChanged);
  }
  private show() {
    this.display.textContent = Math.round(this.state.pace * 100) + '%';
  }
}
