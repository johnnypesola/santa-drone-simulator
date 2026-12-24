import { bellToll, fart, noiseBurst, sleighBells, tone } from './synth';
import { getAudio } from './audioEngine';

export type SoundEffects = typeof soundEffects;

/** The sounds that need no settings, so that anything can ask for them by name. */
export type SoundName = {
  [K in keyof SoundEffects]: SoundEffects[K] extends () => void ? K : never;
}[keyof SoundEffects];

// Where an effect takes a number, that is how loud or strong it should be, from 0 to 1.

export const soundEffects = {
  turbo: () => {
    fart(0.95, 0.75, 105);
    sleighBells(2, 0.5);
  },
  putter: () => {
    fart(0.2 + Math.random() * 0.2, 0.35, 70 + Math.random() * 45);
  },
  drop: () => tone('triangle', 700, 220, 0.3, 0.25),
  good: () => {
    noiseBurst(420, 0.35, 0.8);
    bellToll(196, 0.5, 0.12);
  },
  perfect: () => {
    noiseBurst(300, 0.3, 0.7);
    bellToll(196, 0.5, 0.1);
    bellToll(294, 0.4, 0.5);
  },
  miss: () => {
    tone('triangle', 330, 150, 0.4, 0.25);
  },
  repair: () => {
    for (let i = 0; i < 3; i++) {
      noiseBurst(1500, 0.07, 0.7, i * 0.16);
      tone('triangle', 210 + i * 25, 120, 0.09, 0.3, i * 0.16);
    }
    bellToll(330, 0.16, 0.5);
  },
  full: () => {
    bellToll(262, 0.35);
    bellToll(392, 0.3, 0.3);
  },
  no: () => tone('square', 150, 110, 0.18, 0.12),
  cackle: (g: number) => {
    for (let i = 0; i < 9; i++) {
      const f = 980 * (1 - i * 0.05) * (i % 2 ? 0.86 : 1);
      tone('sawtooth', f, f * 0.72, 0.085, 0.11 * g, i * 0.1);
      tone('square', f * 1.5, f, 0.06, 0.04 * g, i * 0.1);
    }
  },
  swoop: () => {
    tone('sawtooth', 1500, 260, 0.8, 0.07);
    noiseBurst(3200, 0.7, 0.35);
  },
  thunder: (g: number) => {
    noiseBurst(6000, 0.16, 0.9 * g);
    noiseBurst(520, 2.4, 1.1 * g, 0.06);
    tone('sine', 70, 25, 1.5, 0.5 * g, 0.05);
  },
  goose: () => {
    noiseBurst(2600, 0.18, 0.5);
    tone('sawtooth', 620, 210, 0.35, 0.16);
  },
  witch: () => {
    noiseBurst(1300, 0.3, 0.7);
    tone('square', 1250, 330, 0.5, 0.1);
  },
  bolt: () => {
    tone('sawtooth', 2200, 80, 0.45, 0.22);
    noiseBurst(5000, 0.4, 0.8);
  },
  tree: () => noiseBurst(1800, 0.3, 0.6),
  house: () => {
    noiseBurst(1100, 0.5, 0.8);
    tone('sine', 110, 40, 0.35, 0.5);
  },
  down: () => tone('sawtooth', 700, 70, 2.6, 0.12),
  crash: () => {
    noiseBurst(2600, 2.2, 1.1);
    tone('sine', 90, 24, 1.4, 0.8);
    sleighBells(4, 0.7);
  },
  ping: () => {
    tone('sine', 1250, 1230, 0.9, 0.16);
    tone('sine', 1250, 1235, 0.7, 0.05, 0.35);
  },
  lock: (g: number) => tone('square', 900 + g * 700, 900 + g * 700, 0.06, 0.07 + g * 0.06),
  alarm: () => {
    for (let i = 0; i < 4; i++) {
      tone('sawtooth', 340, 520, 0.34, 0.1, i * 0.4);
    }
  },
  jet: (g: number) => {
    noiseBurst(4200, 2.6, 1.1 * g);
    noiseBurst(900, 3.4, 1.2 * g, 0.1);
    tone('sawtooth', 420, 70, 2.4, 0.12 * g, 0.1);
  },
  gulp: () => {
    tone('sine', 180, 420, 0.13, 0.22);
    tone('sine', 330, 160, 0.1, 0.1, 0.1);
  },
  burp: () => {
    fart(1.1, 0.8, 125);
    tone('sawtooth', 130, 62, 0.9, 0.14);
  },
  bubbles: (g: number) => {
    for (let i = 0; i < 6 + g * 16; i++) {
      const f = 160 + Math.random() * 520;
      tone('sine', f, f * 2.1, 0.07 + Math.random() * 0.06, 0.1, 0.1 + Math.random() * 1.1);
    }
  },
  cave: () => {
    noiseBurst(240, 1.8, 0.5);
    tone('sine', 140, 70, 1.6, 0.12);
    for (let i = 0; i < 4; i++) {
      tone('sine', 900 + i * 130, 1300, 0.05, 0.05, 0.5 + i * 0.37);
    }
  },
  honk: () => {
    tone('square', 330, 330, 0.22, 0.1);
    tone('square', 392, 392, 0.22, 0.1);
    tone('square', 330, 330, 0.5, 0.1, 0.3);
  },
  gust: () => {
    noiseBurst(1500, 2.4, 0.8);
    noiseBurst(500, 2.8, 0.7, 0.2);
    tone('sine', 300, 190, 2, 0.05, 0.1);
  },
  roar: (g: number) => {
    noiseBurst(260 + g * 300, 0.9, 0.35 + g * 0.9);
  },
  shot: () => {
    noiseBurst(9000, 0.1, 1.5);
    noiseBurst(1400, 0.5, 1.3, 0.01);
    tone('sine', 120, 34, 0.3, 0.5);
  },
  reload: () => {
    noiseBurst(5200, 0.05, 0.5);
    noiseBurst(3600, 0.07, 0.6, 0.12);
    tone('square', 900, 700, 0.03, 0.06, 0.12);
  },
  fling: () => {
    tone('triangle', 160, 620, 0.16, 0.22);
    noiseBurst(2200, 0.12, 0.4);
  },
  rip: () => {
    for (let i = 0; i < 5; i++) {
      noiseBurst(8000, 0.07, 0.5, i * 0.05);
    }
    sleighBells(1, 0.3);
  },
  breathe: (g: number) => {
    noiseBurst(1500, 0.75, 0.3 * g);
    noiseBurst(700, 0.9, 0.25 * g, 0.08);
  },
  shiver: () => {
    for (let i = 0; i < 9; i++) {
      noiseBurst(5200, 0.025, 0.3, i * 0.055);
    }
    tone('triangle', 210, 150, 0.4, 0.1);
  },
  pop: (g: number) => {
    tone('sine', 260 + Math.random() * 300, 900, 0.06, 0.16 * g);
    noiseBurst(2600, 0.06, 0.2 * g);
  },
  tick: () => noiseBurst(5200, 0.03, 0.22),
  plop: () => {
    tone('sine', 240, 620, 0.12, 0.2);
    noiseBurst(1400, 0.2, 0.25);
  },
  bite: () => {
    tone('square', 520, 500, 0.09, 0.1);
    tone('square', 780, 760, 0.14, 0.1, 0.1);
    noiseBurst(1600, 0.3, 0.4);
  },
  strike: () => {
    noiseBurst(6000, 0.25, 0.4);
    tone('triangle', 200, 700, 0.2, 0.15);
  },
  pull: () => {
    noiseBurst(900, 0.5, 0.7);
    tone('sawtooth', 90, 60, 0.4, 0.12);
  },
  snap: () => {
    tone('sawtooth', 1400, 120, 0.16, 0.2);
    noiseBurst(7000, 0.12, 0.8);
  },
  splash: () => {
    noiseBurst(3800, 0.9, 0.9);
    tone('sine', 300, 900, 0.15, 0.12);
  },
  cheer: () => {
    sleighBells(2, 0.4);
  },
  ladle: () => {
    noiseBurst(1800, 0.18, 0.25);
    tone('sine', 300, 700, 0.2, 0.08);
  },
  loyly: (g: number) => {
    noiseBurst(11000, 1.9, 0.9 * g);
    noiseBurst(5200, 2.6, 0.5 * g, 0.15);
    for (let i = 0; i < 6; i++) {
      noiseBurst(7000, 0.05, 0.4 * g, 0.1 + Math.random() * 0.8);
    }
  },
  hell: () => {
    for (const [f, d] of [
      [55, 0],
      [58.3, 0.1],
      [82, 0.2],
      [116, 0.4],
    ]) {
      tone('sawtooth', f, f * 0.98, 3.2, 0.16, d);
    }
    noiseBurst(9000, 2.6, 1);
    noiseBurst(300, 3, 1.2, 0.1);
    bellToll(110, 0.6, 0.3);
  },
  royal: () => {
    fart(0.7 + Math.random() * 0.9, 0.75, 58 + Math.random() * 50);
  },
  sip: () => {
    for (let i = 0; i < 4; i++) {
      tone('sine', 320 + i * 60, 520 + i * 70, 0.12, 0.05, i * 0.16);
    }
    noiseBurst(2400, 0.5, 0.12);
  },
  shimmer: () => {
    const f = [880, 1109, 1319, 1661, 1976][(Math.random() * 5) | 0];
    tone('sine', f, f * 1.004, 1.1, 0.05);
    tone('triangle', f * 2, f * 2, 0.5, 0.012);
  },
  burner: (g: number) => noiseBurst(1500, 1.1, 0.8 * g),
  balloon: () => {
    noiseBurst(900, 0.5, 0.7);
    tone('sine', 240, 70, 0.5, 0.3);
    noiseBurst(4200, 1.8, 0.25, 0.15);
  },
  ufo: (g: number) => {
    for (const f of [311, 330, 466]) {
      tone('sine', f, f * (1 + (Math.random() - 0.5) * 0.12), 0.7, 0.09 * g);
    }
  },
  beam: () => {
    tone('sine', 180, 1400, 1.4, 0.16);
    tone('triangle', 187, 1320, 1.4, 0.1);
  },
  jumbo: (g: number) => {
    noiseBurst(700, 5, 1.1 * g);
    tone('sawtooth', 190, 95, 4.5, 0.06 * g);
    tone('sine', 62, 44, 5, 0.5 * g);
  },
  launch: () => {
    noiseBurst(3600, 0.9, 0.8);
    tone('sawtooth', 160, 700, 0.7, 0.1);
  },
  boom: (g: number) => {
    noiseBurst(3000, 0.25, 1.1 * g);
    noiseBurst(480, 1.8, 1.2 * g, 0.03);
    tone('sine', 85, 24, 1.1, 0.7 * g);
  },
  blast: () => {
    noiseBurst(3800, 0.5, 1);
    noiseBurst(420, 2, 1.2, 0.04);
    tone('sine', 95, 22, 1.4, 0.9);
  },
  buzz: (g: number) => {
    tone('sawtooth', 96 + Math.random() * 8, 88, 0.12, 0.13 * g);
    tone('square', 193, 180, 0.1, 0.035 * g);
  },
  surface: () => {
    noiseBurst(1600, 1.6, 1);
    noiseBurst(300, 2.6, 1, 0.2);
    tone('sine', 60, 130, 1.8, 0.4);
    tone('sine', 980, 960, 1.2, 0.12, 0.7);
  },
  radio: () => {
    noiseBurst(5200, 0.1, 0.14);
    noiseBurst(3000, 0.5, 0.05, 0.08);
    tone('square', 1700, 1700, 0.05, 0.025, 0.62);
  },
  win: () => {
    bellToll(196, 0.5);
    bellToll(247, 0.4, 0.7);
    bellToll(294, 0.4, 1.4);
  },
  heart: (g: number) => {
    tone('sine', 78, 40, 0.16, 0.75 * g);
    tone('sine', 66, 36, 0.2, 0.55 * g, 0.2);
  },
  breath: (g: number) => {
    const audio = getAudio();
    if (!audio) {
      return;
    }
    const { context, output } = audio;
    for (const [at, f, l] of [
      [0, 900, 0.5],
      [0.75, 620, 0.8],
    ]) {
      const s = context.createBufferSource();
      const b = context.createBiquadFilter();
      const a = context.createGain();
      const t = context.currentTime + at;
      s.buffer = audio.noise;
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = 2.2;
      a.gain.setValueAtTime(0.0001, t);
      a.gain.linearRampToValueAtTime(0.16 * g, t + l * 0.45);
      a.gain.linearRampToValueAtTime(0.0001, t + l);
      s.connect(b).connect(a).connect(output);
      s.start(t, Math.random());
      s.stop(t + l);
    }
  },
  grab: () => {
    noiseBurst(900, 0.4, 0.8);
    tone('sawtooth', 300, 700, 0.5, 0.14);
  },
  creak: () =>
    tone('sawtooth', 90 + Math.random() * 60, 60 + Math.random() * 110, 0.35 + Math.random() * 0.4, 0.07),
  snort: () => {
    noiseBurst(1300, 0.22, 0.35);
    noiseBurst(800, 0.3, 0.3, 0.25);
  },
};
