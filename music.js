// An uneasy score made on the spot: a low drone, a few lonely notes in a big empty room, and a pulse that grows with danger.
// Only the North Pole gets a real tune. The flight home limps along on Carol of the Bells (Leontovych, public domain).
const hz = m => 440 * 2 ** ((m - 69) / 12), pick = a => a[Math.random() * a.length | 0], r = (a, b) => a + Math.random() * (b - a);
// lonely phrases: [semitone, seconds until the next note]
const GHOSTS = [[[69, .9], [72, .9], [71, 1.4], [64, 2]], [[76, 1.1], [75, 1.6], [71, 2.2]], [[72, .8], [71, .8], [69, .8], [68, 2.4]], [[65, 1.2], [64, 1.8], [63, 2.6]], [[81, .7], [80, 2.8]], [[57, 1.4], [63, 1.4], [62, 2.4]]];
const ROOTS = [33, 29, 28, 34];                          // A, F, E and a wrong B flat
const SAFE = [[45, 60, 64, 71], [41, 60, 64, 69], [48, 60, 67, 74], [43, 59, 62, 69], [45, 60, 64, 72], [41, 57, 64, 67], [38, 57, 65, 72], [40, 56, 62, 71]], TUNE = [[76, 0], [74, 6], [72, 0], [71, 3], [74, 0], [0, 0], [71, 0], [67, 6], [72, 0], [76, 4], [77, 0], [76, 4], [74, 0], [72, 6], [71, 0], [68, 4]];
const BELL = [[70, 0], [69, 2], [70, 3], [67, 4]], BASS = [31, 31, 29, 29, 27, 27, 26, 26];

export class Band {
  constructor(C, dest) {
    this.C = C; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; this.out = C.createGain(); this.out.gain.value = .75; this.out.connect(lp).connect(dest);
    const n = C.sampleRate * 3.4 | 0, imp = C.createBuffer(2, n, C.sampleRate); for (const c of [0, 1]) { const d = imp.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * (1 - i / n) ** 2.6; } }
    this.room = C.createConvolver(); this.room.buffer = imp; const wet = C.createGain(); wet.gain.value = .9; this.room.connect(wet).connect(this.out);
    this.noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.name = null; this.tension = 0; this.t = {};
  }
  bed() {                                                // the drone never stops, it only fades
    const C = this.C, f = this.df = C.createBiquadFilter(), g = this.dg = C.createGain(); f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 3; g.gain.value = 0; f.connect(g); g.connect(this.out); g.connect(this.room);
    this.drones = [[1, 0], [1, 11], [1.5, -7], [2, 5]].map(([k, det]) => { const o = C.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.value = hz(33) * k; o.connect(f); o.start(); return { o, k }; });
  }
  env(node, t, a, len, v, wet = 1, dry = 1) { const C = this.C, g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + len); node.connect(g); if (dry) g.connect(this.out); if (wet) { const w = C.createGain(); w.gain.value = wet; g.connect(w).connect(this.room); } }
  piano(m, t, v, len = 2.6, old = 1) { const C = this.C; for (const [k, a, d] of [[1, 1, 0], [2.001, .32, 5], [3.01, .12, -8], [1, .5, 9 * old]]) { const o = C.createOscillator(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = hz(m) * k; o.detune.value = d + r(-6, 6) * old; this.env(o, t, .008, len / Math.sqrt(k), v * a, .8); o.start(t); o.stop(t + len); } }
  strings(ms, t, len, v) { const C = this.C, f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1900, t + len * .7); const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); f.connect(g); g.connect(this.out); g.connect(this.room); for (const m of ms) for (const d of [-9, 8]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.setValueAtTime(d, t); o.detune.linearRampToValueAtTime(d - 25, t + len); o.connect(f); o.start(t); o.stop(t + len + .05); } }
  thud(t, v, f = 62) { const C = this.C, o = C.createOscillator(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + .25); this.env(o, t, .004, .5, v, .35); o.start(t); o.stop(t + .5); }
  scrape(t, v) { const C = this.C, s = C.createBufferSource(), b = C.createBiquadFilter(), len = r(1.5, 3); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 24; b.frequency.setValueAtTime(r(500, 1300), t); b.frequency.linearRampToValueAtTime(r(300, 1700), t + len); s.connect(b); this.env(b, t, len * .4, len, v, 1, 0); s.start(t); s.stop(t + len); }
  play(name) { if (name === this.name) return; this.name = name; const n = this.C.currentTime; if (!this.dg) this.bed(); this.t = { ghost: n + 2.5, root: n, str: n + 12, scr: n + 8, pulse: n + .2, bar: n + .3 }; this.i = this.k = this.b = 0; }
  tick() {
    const C = this.C, now = C.currentTime, lim = now + .3, T = this.t, x = this.tension, N = this.name; if (!N) return;
    const due = (k, gap, f) => { if (T[k] < now - .5) T[k] = now + .05; while (T[k] < lim) { const at = T[k]; T[k] += Math.max(.05, gap()); f(at); } };
    this.dg.gain.setTargetAtTime({ explore: .13 + x * .09, home: .19, safe: .012, won: .012, dead: .17 }[N] || .1, now, 1.2); this.df.frequency.setTargetAtTime(130 + x * 260 + 40 * Math.sin(now * .23), now, .6);
    due('root', () => 14, at => { const m = ROOTS[this.k++ % 4] + (N === 'home' ? -2 : 0); this.drones.forEach(d => d.o.frequency.setTargetAtTime(hz(m) * d.k, at, 1.5)); });
    if (N === 'safe' || N === 'won') return due('bar', () => 3.4, at => { const b = this.b++ % 8, c = SAFE[b]; c.forEach((m, i) => this.piano(m, at + i * .42, i ? .06 : .1, 3.6, .3)); this.piano(c[2], at + 4 * .42, .045, 3, .3); this.piano(c[1], at + 5 * .42, .04, 3, .3); for (const [m, d] of [TUNE[b * 2], TUNE[b * 2 + 1]]) if (m) this.piano(m, at + d * .42, .1, 3.4, .3); });
    if (N === 'dead') return due('bar', () => 5.5, at => { const b = this.b++; this.thud(at, .5, 48); this.piano([57, 56, 53, 52][b % 4], at + .8, .11, 5); this.piano([64, 63, 60, 59][b % 4], at + 2.2, .06, 5); });
    due('scr', () => r(11, 26), at => this.scrape(at, .5)); due('str', () => r(16, 30) - x * 9, at => this.strings(pick([[57, 58], [52, 58], [64, 65, 70], [45, 51]]), at, r(4, 7), .018 + x * .012));
    if (N === 'home') { const q = .2; due('bar', () => q * 6, at => { const b = this.b++; if (b % 16 < 12) for (const [m, d] of BELL) if (Math.random() > .08) this.piano(m - (b % 32 > 15 ? 12 : 0), at + d * q, .055, 1.5, 1.6); this.thud(at, .4, 55); this.thud(at + q * 1.5, .2, 50); if (b % 2 === 0) { this.piano(BASS[(b >> 1) % 8] + 12, at, .13, 2.6); } if (b % 16 === 12) this.strings([62, 63, 69], at, 4.6, .03); }); return; }
    due('ghost', () => r(7, 13) + x * 6, at => { let t = at; for (const [m, d] of pick(GHOSTS)) { this.piano(m, t, .085, 4, 1.3); t += d; } });
    due('pulse', () => 60 / (62 + x * 50), at => { if (x > .3) { this.thud(at, .18 + x * .3); this.thud(at + .2, .1 + x * .2, 52); } if (x > .6 && this.i++ % 4 === 0) this.piano(pick([33, 34, 39]), at, .16, 2.2, 2); });
  }
}
