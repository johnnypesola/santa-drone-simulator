import { getAudio } from './audioEngine';

// Building blocks for the sound effects. Frequencies in hertz, times in seconds, volumes from 0 to about 1.

export const tone = (
  type: OscillatorType,
  from: number,
  to: number,
  length: number,
  volume: number,
  delay = 0,
) => {
  const audio = getAudio();
  if (!audio) {
    return;
  }
  const { context, output } = audio;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(start + length);
};

export const noiseBurst = (cutoff: number, length: number, volume: number, delay = 0) => {
  const audio = getAudio();
  if (!audio) {
    return;
  }
  const { context, output } = audio;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const start = context.currentTime + delay;
  source.buffer = audio.noise;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, start);
  filter.frequency.exponentialRampToValueAtTime(60, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  source.connect(filter).connect(gain).connect(output);
  source.start(start, Math.random());
  source.stop(start + length);
};

export const bellToll = (frequency: number, volume: number, delay = 0) => {
  for (const [ratio, level, length] of [
    [1, 1, 2.6],
    [2.76, 0.35, 1.4],
    [5.4, 0.14, 0.7],
    [0.5, 0.5, 3],
  ]) {
    tone('sine', frequency * ratio, frequency * ratio * 0.997, length, volume * level * 0.5, delay);
  }
};

// The Christmas fart: a buzzing low note that flaps, sags and squeaks at the end, followed by sleigh bells.
export function fart(length: number, volume: number, frequency: number) {
  const audio = getAudio();
  if (!audio) {
    return;
  }
  const { context, output } = audio;
  const start = context.currentTime;
  const oscillator = context.createOscillator();
  const flap = context.createOscillator();
  const depth = context.createGain();
  const amp = context.createGain();
  const env = context.createGain();
  const filter = context.createBiquadFilter();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(frequency, start);
  for (let i = 1; i < 9; i++) {
    oscillator.frequency.linearRampToValueAtTime(
      frequency * (1 - i * 0.05) * (0.88 + Math.random() * 0.24),
      start + (length * i) / 10,
    );
  }
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 2.1, start + length);
  flap.type = 'square';
  flap.frequency.setValueAtTime(34, start);
  flap.frequency.linearRampToValueAtTime(17, start + length);
  depth.gain.value = 0.45;
  amp.gain.value = 0.55;
  flap.connect(depth).connect(amp.gain);
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  filter.Q.value = 5;
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(volume, start + 0.02);
  env.gain.setValueAtTime(volume, start + length * 0.8);
  env.gain.linearRampToValueAtTime(0.0001, start + length);
  oscillator.connect(filter).connect(amp).connect(env).connect(output);
  oscillator.start(start);
  flap.start(start);
  oscillator.stop(start + length);
  flap.stop(start + length);
  noiseBurst(500, length * 0.7, volume * 0.7);
}

export const sleighBells = (count: number, delay = 0) => {
  for (let i = 0; i < count; i++) {
    for (const frequency of [3950, 5300]) {
      tone('sine', frequency + Math.random() * 350, frequency, 0.09, 0.07, delay + i * 0.1);
    }
  }
};
