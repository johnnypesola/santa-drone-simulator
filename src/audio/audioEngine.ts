import { loadSetting, saveSetting } from '../core/storage';
import { Band, type Mood } from './Band';

// Browsers only allow sound after a click, so nothing exists until startAudio.
interface AudioGraph {
  context: AudioContext;
  /** Where sound effects go. */
  output: GainNode;
  /** Two seconds of white noise. */
  noise: AudioBuffer;
  musicBus: GainNode;
  band: Band;
  wind: { filter: BiquadFilterNode; gain: GainNode };
}

const EFFECTS_VOLUME = 0.5;

let graph: AudioGraph | null = null;
let soundEnabled = loadSetting('santaSound') !== '0';
let musicEnabled = loadSetting('santaMusic') !== '0';

export const getAudio = () => graph;

export const isSoundOn = () => soundEnabled;

export const isMusicOn = () => musicEnabled;

function createAudioGraph(): AudioGraph {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = soundEnabled ? EFFECTS_VOLUME : 0;
  const limiter = context.createDynamicsCompressor();
  output.connect(limiter).connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  const musicBus = context.createGain();
  musicBus.gain.value = musicEnabled ? 0.9 : 0;
  musicBus.connect(limiter);
  const band = new Band(context, musicBus);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const wind = { filter, gain: context.createGain() };
  source.buffer = noise;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 400;
  filter.Q.value = 1.4;
  wind.gain.gain.value = 0;
  source.connect(filter).connect(wind.gain).connect(output);
  source.start();
  return { context, output, noise, musicBus, band, wind };
}

export function startAudio() {
  try {
    if (graph) {
      void graph.context.resume();
    } else {
      graph = createAudioGraph();
    }
  } catch {
    graph = null; // a silent game is better than none
  }
}

export function toggleSound() {
  soundEnabled = !soundEnabled;
  if (graph) {
    graph.output.gain.value = soundEnabled ? EFFECTS_VOLUME : 0;
  }
  saveSetting('santaSound', soundEnabled ? '1' : '0');
}

export function toggleMusic() {
  musicEnabled = !musicEnabled;
  graph?.musicBus.gain.setTargetAtTime(musicEnabled ? 0.8 : 0, graph.context.currentTime, 0.03);
  saveSetting('santaMusic', musicEnabled ? '1' : '0');
}

/** Call on every frame. The tension goes from 0 to 1. */
export function playMusic(mood: Mood, tension = 0) {
  if (graph?.context.state !== 'running') {
    return;
  }
  const { band } = graph;
  band.tension += (tension - band.tension) * 0.02;
  band.play(mood);
  band.tick();
}

export function freezeAudio(frozen: boolean) {
  if (frozen) {
    void graph?.context.suspend();
  } else {
    void graph?.context.resume();
  }
}

export function setWind(strength: number) {
  if (graph) {
    const { context, wind } = graph;
    wind.gain.gain.setTargetAtTime(strength * 0.16, context.currentTime, 0.3);
    wind.filter.frequency.setTargetAtTime(280 + strength * 650, context.currentTime, 0.3);
  }
}
