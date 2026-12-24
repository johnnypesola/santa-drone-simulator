import { byId } from '../core/dom';
import { clamp } from '../core/math';
import { loadSetting, saveSetting } from '../core/storage';

const SETTING = 'santaInvert';
/** How far a finger moves, in pixels, for full steering. */
const STICK_REACH = 70;

const FLYING_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
]);

/** What the player holds down right now: keys, the stick under a finger or the mouse, and the turbo button. */
export class Controls {
  /** Up and down swap places. */
  inverted = loadSetting(SETTING) === '1';
  /** The throttle keys that are held down, and which way each of them goes. */
  readonly throttleKeys = new Map<string, number>();

  private readonly keys = new Set<string>();
  private readonly knob = byId('knob');
  private readonly stick = { x: 0, y: 0, startX: 0, startY: 0, pointer: null as number | null };
  private boostHeld = false;

  /** surface is where a finger can steer, as long as mayGrab says yes. */
  constructor(
    private readonly surface: HTMLElement,
    mayGrab: () => boolean,
  ) {
    surface.addEventListener('pointerdown', (event) => {
      if (mayGrab() && this.stick.pointer === null) {
        this.grab(event);
      }
    });
    surface.addEventListener('pointermove', (event) => this.move(event));
    surface.addEventListener('pointerup', (event) => this.letGo(event));
    surface.addEventListener('pointercancel', (event) => this.letGo(event));

    const boost = byId('boost');
    boost.addEventListener('pointerdown', () => {
      this.boostHeld = true;
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      boost.addEventListener(type, () => {
        this.boostHeld = false;
      });
    }
  }

  /** The arrow keys alone, from -1 to 1. */
  get arrowsX() {
    return this.isHeld('ArrowRight', 'KeyD') - this.isHeld('ArrowLeft', 'KeyA');
  }
  get arrowsY() {
    return this.isHeld('ArrowUp', 'KeyW') - this.isHeld('ArrowDown', 'KeyS');
  }
  /** Right is 1 and left is -1. */
  get steer() {
    return clamp(this.arrowsX + this.stick.x, -1, 1);
  }
  /** Up is 1 and down is -1. */
  get climb() {
    return clamp(this.arrowsY + this.stick.y, -1, 1) * (this.inverted ? -1 : 1);
  }
  get turbo() {
    return this.boostHeld || !!this.isHeld('ShiftLeft', 'ShiftRight');
  }

  /** Returns true if the key is one that flies the sleigh. */
  press(code: string) {
    if (!FLYING_KEYS.has(code)) {
      return false;
    }
    this.keys.add(code);
    return true;
  }
  release(code: string) {
    this.keys.delete(code);
    this.throttleKeys.delete(code);
  }
  releaseKeys() {
    this.keys.clear();
  }
  releaseThrottle() {
    this.throttleKeys.clear();
  }
  centerStick() {
    this.stick.x = this.stick.y = 0;
  }
  toggleInverted() {
    this.inverted = !this.inverted;
    saveSetting(SETTING, this.inverted ? '1' : '0');
  }

  private isHeld(...codes: string[]) {
    return codes.some((code) => this.keys.has(code)) ? 1 : 0;
  }
  private grab({ pointerId, clientX, clientY }: PointerEvent) {
    const { stick, knob } = this;
    stick.pointer = pointerId;
    stick.startX = clientX;
    stick.startY = clientY;
    this.surface.setPointerCapture(pointerId);
    knob.hidden = false;
    knob.style.left = clientX + 'px';
    knob.style.top = clientY + 'px';
  }
  private move({ pointerId, clientX, clientY }: PointerEvent) {
    const { stick } = this;
    if (pointerId === stick.pointer) {
      stick.x = clamp((clientX - stick.startX) / STICK_REACH, -1, 1);
      stick.y = clamp((stick.startY - clientY) / STICK_REACH, -1, 1);
      this.showStick(`translate(${stick.x * 34}px,${-stick.y * 34}px)`);
    }
  }
  private letGo({ pointerId }: PointerEvent) {
    if (pointerId === this.stick.pointer) {
      this.stick.pointer = null;
      this.centerStick();
      this.knob.hidden = true;
      this.showStick('');
    }
  }
  private showStick(transform: string) {
    (this.knob.firstElementChild as HTMLElement).style.transform = transform;
  }
}
