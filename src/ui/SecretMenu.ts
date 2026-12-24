import { byId } from '../core/dom';

const PASSWORD = 'hohoho';
const TAPS = 5;

/** The buttons of the menu, and where each of them takes the player. */
const BUTTONS = {
  skipwin: 'won',
  skipdead: 'dead',
  skiphome: 'home',
  skipsauna: 'sauna',
  skiphole: 'hole',
  skipfish: 'fishing',
  skiprange: 'range',
  skipstorm: 'storm',
  skiptwister: 'twister',
  skipcave: 'cave',
  skipbridge: 'bridge',
  skipsky: 'sky',
} as const;

export type Destination = (typeof BUTTONS)[keyof typeof BUTTONS];

/** The menu for skipping ahead: type hohoho, or tap the title or the word Paused five times. */
export class SecretMenu {
  private readonly screen = byId('secret');
  private typed = '';
  private taps = 0;

  constructor(
    private readonly onToggle: (open: boolean) => void,
    skipTo: (destination: Destination) => void,
  ) {
    for (const [id, destination] of Object.entries(BUTTONS)) {
      byId(id).addEventListener('click', () => {
        this.screen.hidden = true;
        skipTo(destination);
      });
    }
    byId('closesecret').addEventListener('click', () => this.close());
    for (const heading of document.querySelectorAll('#title h1, #paused h1')) {
      heading.addEventListener('click', () => {
        if (++this.taps >= TAPS) {
          this.taps = 0;
          this.open();
        }
      });
    }
  }

  get isOpen() {
    return !this.screen.hidden;
  }
  /** Takes every key that is typed. Returns true when it was the last letter of the password. */
  listen(key: string) {
    this.typed = (this.typed + key.toLowerCase()).slice(-PASSWORD.length);
    if (this.typed !== PASSWORD) {
      return false;
    }
    this.typed = '';
    this.open();
    return true;
  }
  private open() {
    this.screen.hidden = false;
    this.onToggle(true);
    byId('skipwin').focus();
  }
  close() {
    this.screen.hidden = true;
    this.onToggle(false);
  }
}
