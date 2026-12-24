import { byId } from '../core/dom';

/** The line of text in the middle of the screen. */
export class Messages {
  private readonly element = byId('say');
  private timeLeft = 0;

  say(text: string, seconds = 2.2) {
    this.element.textContent = text;
    this.timeLeft = seconds;
  }
  /** Nothing is on the screen, or it is about to go. */
  isQuiet(within = 0) {
    return this.timeLeft <= within;
  }
  tick(dt: number) {
    if (this.timeLeft > 0 && (this.timeLeft -= dt) <= 0) {
      this.element.textContent = '';
    }
  }
}
