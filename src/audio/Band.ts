import { pickRandom } from '../core/random';
import { CAROL_BASS, CAROL_MOTIF, DRONE_ROOTS, GHOST_PHRASES, SAFE_CHORDS, SAFE_TUNE } from './score';

// Not the shared seeded generator: the music must never change how the world looks.
const unseededBetween = (min: number, max: number) => min + Math.random() * (max - min);

// An uneasy score made on the spot: a low drone, a few lonely notes in a big empty room, and a pulse that grows with danger.
// Only the North Pole gets a real tune. The flight home limps along on Carol of the Bells (Leontovych, public domain).
const midiToHz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** What is happening, as far as the music is concerned. */
export type Mood = 'explore' | 'home' | 'safe' | 'won' | 'dead';

type Voice = 'ghost' | 'root' | 'strings' | 'scrape' | 'pulse' | 'bar';

/** How loud the drone is under each kind of music. */
const DRONE_VOLUME: Record<Mood, number> = { explore: 0.13, home: 0.19, safe: 0.012, won: 0.012, dead: 0.17 };

const DRONE_VOICES: [ratio: number, detune: number][] = [
  [1, 0],
  [1, 11],
  [1.5, -7],
  [2, 5],
];

interface Drone {
  filter: BiquadFilterNode;
  gain: GainNode;
  voices: { oscillator: OscillatorNode; ratio: number }[];
}

export class Band {
  /** From 0 to 1. */
  tension = 0;
  private readonly out: GainNode;
  private readonly room: ConvolverNode;
  private readonly noise: AudioBuffer;
  private mood: Mood | null = null;
  private drone: Drone | null = null;
  /** When each voice plays next. */
  private schedule: Record<Voice, number> = { ghost: 0, root: 0, strings: 0, scrape: 0, pulse: 0, bar: 0 };
  private pulses = 0;
  private roots = 0;
  private bars = 0;
  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
  ) {
    const C = context;
    const lp = C.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    this.out = C.createGain();
    this.out.gain.value = 0.75;
    this.out.connect(lp).connect(destination);
    const n = (C.sampleRate * 3.4) | 0;
    const imp = C.createBuffer(2, n, C.sampleRate);
    for (const c of [0, 1]) {
      const d = imp.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) {
        y += (Math.random() * 2 - 1 - y) * 0.35;
        d[i] = y * (1 - i / n) ** 2.6;
      }
    }
    this.room = C.createConvolver();
    this.room.buffer = imp;
    const wet = C.createGain();
    wet.gain.value = 0.9;
    this.room.connect(wet).connect(this.out);
    this.noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }

  // the drone never stops, it only fades
  private startDrone(): Drone {
    const { context } = this;
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = 160;
    filter.Q.value = 3;
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(this.out);
    gain.connect(this.room);
    const voices = DRONE_VOICES.map(([ratio, detune]) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.detune.value = detune;
      oscillator.frequency.value = midiToHz(33) * ratio;
      oscillator.connect(filter);
      oscillator.start();
      return { oscillator, ratio };
    });
    return { filter, gain, voices };
  }

  /** Lets a sound swell and die away, partly through the big empty room. */
  private envelope(
    node: AudioNode,
    start: number,
    attack: number,
    length: number,
    volume: number,
    wet = 1,
    dry = 1,
  ) {
    const { context } = this;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0004, start + length);
    node.connect(gain);
    if (dry) {
      gain.connect(this.out);
    }
    if (wet) {
      const send = context.createGain();
      send.gain.value = wet;
      gain.connect(send).connect(this.room);
    }
  }

  private piano(note: number, start: number, volume: number, length = 2.6, wear = 1) {
    const { context } = this;
    for (const [ratio, level, detune] of [
      [1, 1, 0],
      [2.001, 0.32, 5],
      [3.01, 0.12, -8],
      [1, 0.5, 9 * wear],
    ]) {
      const oscillator = context.createOscillator();
      oscillator.type = ratio === 1 ? 'triangle' : 'sine';
      oscillator.frequency.value = midiToHz(note) * ratio;
      oscillator.detune.value = detune + unseededBetween(-6, 6) * wear;
      this.envelope(oscillator, start, 0.008, length / Math.sqrt(ratio), volume * level, 0.8);
      oscillator.start(start);
      oscillator.stop(start + length);
    }
  }

  private strings(notes: number[], start: number, length: number, volume: number) {
    const { context } = this;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, start);
    filter.frequency.linearRampToValueAtTime(1900, start + length * 0.7);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + length * 0.7);
    gain.gain.linearRampToValueAtTime(0, start + length);
    filter.connect(gain);
    gain.connect(this.out);
    gain.connect(this.room);
    for (const note of notes) {
      for (const detune of [-9, 8]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = midiToHz(note);
        oscillator.detune.setValueAtTime(detune, start);
        oscillator.detune.linearRampToValueAtTime(detune - 25, start + length);
        oscillator.connect(filter);
        oscillator.start(start);
        oscillator.stop(start + length + 0.05);
      }
    }
  }

  private thud(start: number, volume: number, frequency = 62) {
    const { context } = this;
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(frequency * 1.7, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.6, start + 0.25);
    this.envelope(oscillator, start, 0.004, 0.5, volume, 0.35);
    oscillator.start(start);
    oscillator.stop(start + 0.5);
  }

  private scrape(start: number, volume: number) {
    const { context } = this;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const length = unseededBetween(1.5, 3);
    source.buffer = this.noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = 24;
    filter.frequency.setValueAtTime(unseededBetween(500, 1300), start);
    filter.frequency.linearRampToValueAtTime(unseededBetween(300, 1700), start + length);
    source.connect(filter);
    this.envelope(filter, start, length * 0.4, length, volume, 1, 0);
    source.start(start);
    source.stop(start + length);
  }

  play(mood: Mood) {
    if (mood === this.mood) {
      return;
    }
    this.mood = mood;
    const now = this.context.currentTime;
    this.drone ??= this.startDrone();
    this.schedule = {
      ghost: now + 2.5,
      root: now,
      strings: now + 12,
      scrape: now + 8,
      pulse: now + 0.2,
      bar: now + 0.3,
    };
    this.pulses = this.roots = this.bars = 0;
  }

  /** Plays whatever is due in the next moment. */
  tick() {
    const { context, schedule, tension, mood, drone } = this;
    if (!mood || !drone) {
      return;
    }
    const now = context.currentTime;
    const horizon = now + 0.3;
    const due = (voice: Voice, gap: () => number, playAt: (time: number) => void) => {
      if (schedule[voice] < now - 0.5) {
        schedule[voice] = now + 0.05;
      }
      while (schedule[voice] < horizon) {
        const at = schedule[voice];
        schedule[voice] += Math.max(0.05, gap());
        playAt(at);
      }
    };
    drone.gain.gain.setTargetAtTime(DRONE_VOLUME[mood] + (mood === 'explore' ? tension * 0.09 : 0), now, 1.2);
    drone.filter.frequency.setTargetAtTime(130 + tension * 260 + 40 * Math.sin(now * 0.23), now, 0.6);
    due(
      'root',
      () => 14,
      (at) => {
        const m = DRONE_ROOTS[this.roots++ % 4] + (mood === 'home' ? -2 : 0);
        drone.voices.forEach((d) => d.oscillator.frequency.setTargetAtTime(midiToHz(m) * d.ratio, at, 1.5));
      },
    );
    if (mood === 'safe' || mood === 'won') {
      return due(
        'bar',
        () => 3.4,
        (at) => {
          const b = this.bars++ % 8;
          const c = SAFE_CHORDS[b];
          c.forEach((m, i) => this.piano(m, at + i * 0.42, i ? 0.06 : 0.1, 3.6, 0.3));
          this.piano(c[2], at + 4 * 0.42, 0.045, 3, 0.3);
          this.piano(c[1], at + 5 * 0.42, 0.04, 3, 0.3);
          for (const [m, d] of [SAFE_TUNE[b * 2], SAFE_TUNE[b * 2 + 1]]) {
            if (m) {
              this.piano(m, at + d * 0.42, 0.1, 3.4, 0.3);
            }
          }
        },
      );
    }
    if (mood === 'dead') {
      return due(
        'bar',
        () => 5.5,
        (at) => {
          const b = this.bars++;
          this.thud(at, 0.5, 48);
          this.piano([57, 56, 53, 52][b % 4], at + 0.8, 0.11, 5);
          this.piano([64, 63, 60, 59][b % 4], at + 2.2, 0.06, 5);
        },
      );
    }
    due(
      'scrape',
      () => unseededBetween(11, 26),
      (at) => this.scrape(at, 0.5),
    );
    due(
      'strings',
      () => unseededBetween(16, 30) - tension * 9,
      (at) =>
        this.strings(
          pickRandom([
            [57, 58],
            [52, 58],
            [64, 65, 70],
            [45, 51],
          ]),
          at,
          unseededBetween(4, 7),
          0.018 + tension * 0.012,
        ),
    );
    if (mood === 'home') {
      const q = 0.2;
      due(
        'bar',
        () => q * 6,
        (at) => {
          const b = this.bars++;
          if (b % 16 < 12) {
            for (const [m, d] of CAROL_MOTIF) {
              if (Math.random() > 0.08) {
                this.piano(m - (b % 32 > 15 ? 12 : 0), at + d * q, 0.055, 1.5, 1.6);
              }
            }
          }
          this.thud(at, 0.4, 55);
          this.thud(at + q * 1.5, 0.2, 50);
          if (b % 2 === 0) {
            this.piano(CAROL_BASS[(b >> 1) % 8] + 12, at, 0.13, 2.6);
          }
          if (b % 16 === 12) {
            this.strings([62, 63, 69], at, 4.6, 0.03);
          }
        },
      );
      return;
    }
    due(
      'ghost',
      () => unseededBetween(7, 13) + tension * 6,
      (at) => {
        let t = at;
        for (const [m, d] of pickRandom(GHOST_PHRASES)) {
          this.piano(m, t, 0.085, 4, 1.3);
          t += d;
        }
      },
    );
    due(
      'pulse',
      () => 60 / (62 + tension * 50),
      (at) => {
        if (tension > 0.3) {
          this.thud(at, 0.18 + tension * 0.3);
          this.thud(at + 0.2, 0.1 + tension * 0.2, 52);
        }
        if (tension > 0.6 && this.pulses++ % 4 === 0) {
          this.piano(pickRandom([33, 34, 39]), at, 0.16, 2.2, 2);
        }
      },
    );
  }
}
