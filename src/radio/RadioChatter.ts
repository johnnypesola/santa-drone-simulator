import {
  type Exchange,
  type Line,
  type Situation,
  COMMAND,
  DELIVERY_TALK,
  HOME_TALK,
  IDLE_TALK,
  SITUATION_TALK,
} from './exchanges';

/** Air defence talking about the drone with antlers. */
export class RadioChatter {
  /** All presents are delivered, so there are other things to say. */
  home = false;
  private queue: Line[] = [];
  /** Seconds until the line on air is over, and until the next idle talk. */
  private left = 0;
  private next = 14;
  private decks = new Map<Exchange[], number[]>();
  private gifts = 0;
  /** Seconds until a situation may be talked about again. */
  private quiet = new Map<Situation, number>();

  constructor(private readonly show: (who: string, text: string) => void) {
    this.reset();
  }

  reset() {
    this.queue = [];
    this.left = 0;
    this.next = 14;
    this.decks = new Map();
    this.gifts = 0;
    this.quiet = new Map();
    this.home = false;
    this.show('', '');
  }

  // every exchange in a set is used once before any comes round again
  private deal(exchanges: Exchange[]) {
    let deck = this.decks.get(exchanges);
    if (!deck?.length) {
      deck = exchanges.map((_, i) => i).sort(() => Math.random() - 0.5);
      this.decks.set(exchanges, deck);
    }
    return exchanges[deck.pop()!];
  }

  private say(lines: Line[]) {
    this.queue = lines.slice();
    this.left = 0;
    this.next = Math.max(this.next, 22 + Math.random() * 16);
  }

  /** Something urgent: cuts in on whoever is talking. */
  now(text: string, who = COMMAND) {
    this.say([[who, text]]);
  }

  /** A present has been delivered. */
  gift() {
    this.say(DELIVERY_TALK[this.gifts++ % DELIVERY_TALK.length]);
  }

  /** Talks about a situation, unless somebody just did. */
  on(what: Situation, wait = 75) {
    if ((this.quiet.get(what) ?? 0) > 0 || this.queue.length || this.left > 0) {
      return;
    }
    this.quiet.set(what, wait);
    this.say(this.deal(SITUATION_TALK[what]));
  }

  tick(dt: number) {
    for (const [what, seconds] of this.quiet) {
      this.quiet.set(what, seconds - dt);
    }
    if (this.left > 0 && (this.left -= dt) > 0) {
      return;
    }
    const line = this.queue.shift();
    if (line) {
      const [who, text] = line;
      this.left = 1.9 + text.length * 0.045;
      this.show(who, text);
      return;
    }
    this.show('', '');
    if ((this.next -= dt) < 0) {
      this.say(this.deal(this.home && Math.random() < 0.7 ? HOME_TALK : IDLE_TALK));
    }
  }
}
