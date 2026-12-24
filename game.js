// Fly the sleigh around Finland, hit things, watch the corner wireframe go red.
import * as THREE from 'three';
import { gallop, wireModel, ZONES } from './models.js';
import { newTrain, sky, Puffs, res, R, merge, box, matte, lit, parcelGeo } from './look.js';
import { Hazards } from './hazards.js';
import { Course } from './course.js';
import { Military } from './military.js';
import { Ending, report, homecoming } from './endings.js';
import { Traffic } from './traffic.js';
import { Oddities } from './oddities.js';
import { Chatter } from './chatter.js';
import { Aurora } from './aurora.js';
import { Sauna, SAUNA } from './sauna.js';
import { IceHole, HOLE } from './icehole.js';
import { Fishing } from './fishing.js';
import { Shooting, RANGE } from './shooting.js';
import { clearSpots } from './stops.js';
import { Passages, CAVE } from './passages.js';
import { Weather, STORM } from './weather.js';
import * as audio from './audio.js';
import { World, pickChimneys, ground, whereIs, latOf, fromLatLon, CITIES, MAP, EDGE, KM, PADS } from './world.js';

const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Numbers worth playing with
const TUNE = { presents: 6, startMagic: 70, turboCost: 7, repairCost: 28, missCost: 5, giftMagic: 100 / 3, refill: 18, bleed: .0022, catchRadius: 10, wind: 8, windHome: 12, cruise: 34, turbo: 82, turn: 1.15, climb: .62, ceiling: 130, pixels: 270 };

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .5, 900), heavens = sky(scene, 35, 310), world = new World(scene), puffs = new Puffs(scene), train = newTrain();
train.g.rotation.order = 'YZX'; scene.add(train.g);
const lantern = new THREE.PointLight('#ffb066', 6.5, 80, .6); lantern.position.set(-9, 6, 0); train.g.add(lantern);
// headlights: two lamps on the front of the sled; the beam starts ahead of the reindeer so it lights the path and not them
const beams = new THREE.SpotLight('#ffe2a8', 34, 260, .36, .6, .5); beams.position.set(6.5, 1.6, 0); beams.target.position.set(60, -10, 0); train.g.add(beams, beams.target);
const beamGeo = new THREE.CylinderGeometry(.15, 5.5, 60, 10, 4, true).translate(0, -30, 0).rotateZ(Math.PI / 2); { const p = beamGeo.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = Math.max(0, 1 - Math.abs(p.getX(i)) / 60) ** 1.6; c.push(k, k, k); } beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
const lampOn = new THREE.MeshBasicMaterial({ color: '#fff0c4', fog: false }), glowMat = new THREE.MeshBasicMaterial({ color: '#ffdf9a', vertexColors: true, transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
const lamps = new THREE.Group(); for (const s of [-1, 1]) { const l = new THREE.Mesh(box(.22, .3, .3), lampOn), c = new THREE.Mesh(beamGeo, glowMat); l.position.set(-2.35, 1.15, s * .62); c.position.set(-2.3, 1.15, s * .62); c.rotation.set(0, -s * .05, -.16); lamps.add(l, c); } train.g.add(lamps);
function headlights() { const d = damage.bow, bad = d >= 1 ? 0 : d > .5 ? (Math.sin(t * 31) + Math.sin(t * 17.3) > 2.2 - d * 2.2 ? .12 : 1 - (d - .5) * .7) : odd.near > .45 && Math.random() < .3 ? .1 : 1, k = mode === 'dead' || mode === 'falling' ? 0 : mode === 'won' ? .25 : bad; beams.intensity = 34 * k; glowMat.opacity = .12 * k; lampOn.color.set(k > .05 ? '#fff0c4' : '#2a2620'); }
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 8).scale(5, 1.1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#10181d', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 })); scene.add(shadow);

// overall flying speed, chosen by the player; missiles, jets, witches and the UFO keep up with it
const PACE = { min: .7, max: 3, step: .1, hold: .9 }; let pace = 1; try { pace = clamp(+localStorage.santaPace || 1, PACE.min, PACE.max); } catch (e) {}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const damage = Object.fromEntries(ZONES.map(z => [z[0], 0])), flash = {};
const pos = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3();
let pads = new Set(), yaw, pitch, roll, speed, t = 0, shake = 0, safe = 0, running = false, mode = 'title', magic = 100, list = [], clock = 0, thrown = [], hold = 0, putter = 0, turboOn = false, worst = 0, beat = 0, limp = 0, steerNow = 0, tension = 0, lastWhy = '', blessed = 0, freeTurbo = 0, quiet = 0, skipTo = '', stop = null, fade = 0, bound = null, taken = 0, missed = 0, deadY = 0, endT = 0, end = null, paused = false, stride = 0;

function begin() {
  gale.a = Math.random() * 6.28; gale.b = Math.random() * 100;
  mode = running ? 'fly' : 'title'; streaks.visible = false; magic = TUNE.startMagic; clock = 0; worst = 0; beat = 0; train.g.scale.setScalar(1); hold = 0; list = running ? pickChimneys(TUNE.presents, fromLatLon(66.62, 25.75)) : []; thrown.forEach(p => scene.remove(p.m)); thrown = []; $('#end').hidden = true; if (running) say(`${TUNE.presents} presents. Nobody is coming to help`); train.sled.rotation.x = 0; safe = 1; world.reset(); puffs.clear(); for (const z in damage) damage[z] = flash[z] = 0; markChimneys(); danger.reset(list, fromLatLon(66.62, 25.75)); army.reset(); air.reset(); odd.reset(); ending.clear(); heavens.day(false); train.g.visible = true; shadow.visible = true; lastWhy = ''; taken = missed = 0; chatter.reset(); lights.reset(); weather.reset(); passages.reset(); pads = new Set(); blessed = fade = 0; bound = null; $('#heat').style.opacity = 0; freeTurbo = 0; { const left = list.slice(), route = [fromLatLon(66.62, 25.75)]; while (left.length) { const p = route.at(-1); left.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); route.push(left.shift()); } route.push(POLE); clearSpots(); quiet = 0; for (const s of stops) s.reset(list.length ? route : []); } $('#fade').style.opacity = 0;
  const home = fromLatLon(66.62, 25.75); yaw = -Math.PI / 2 + .12; course.clear(); goTo(home.x, home.z); plan();
}
function goTo(x, z, stay) {
  pos.set(x, ground(x, z) + 34, z); if (course.plan.length && !stay) plan(); pitch = roll = 0; speed = TUNE.cruise * pace; place(); eye.copy(want()); look.copy(pos).addScaledVector(dir, 13); here = '';
}
// Mends the worst part, for as much magic as it needs or as much as is left.
function repair() {
  if (mode !== 'fly') return; const z = Object.keys(damage).reduce((a, b) => damage[b] > damage[a] ? b : a);
  if (damage[z] < .01) return say('Nothing to repair'); if (magic < 1) { audio.sfx.no(); return say('No magic left. Deliver a present to get some back'); }
  const fix = Math.min(damage[z], magic / TUNE.repairCost); damage[z] -= fix; if (damage[z] < .005) damage[z] = 0; magic -= fix * TUNE.repairCost; audio.sfx.repair(); say(`${NAME[z]} repaired`); v.set(z === 'reindeer' ? 1 : -4, 1.4, 0).applyMatrix4(train.g.matrixWorld); puffs.burst(v, 24, 4, 1, .25, .05, SPARK, -2);
}
function place() { dir.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw)); train.g.position.copy(pos); train.g.rotation.set(roll, yaw, pitch); train.g.updateMatrixWorld(); }
const want = () => v.set(pos.x - Math.cos(yaw) * 13, Math.max(pos.y + 4.9 - pitch * 5, ground(pos.x - Math.cos(yaw) * 13, pos.z + Math.sin(yaw) * 13) + 2.5), pos.z + Math.sin(yaw) * 13);

/* ---------- controls ---------- */
const throttle = new Map(); let wheel = 0, paceT = 0; const keys = new Set(), stick = { x: 0, y: 0, id: null };
let invert = false; try { invert = localStorage.santaInvert === '1'; } catch (e) {}
const showInvert = () => { $('#invert').setAttribute('aria-pressed', invert); $('#invert b').textContent = invert ? 'on' : 'off'; }; showInvert();
const GAME = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'];
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (GAME.includes(e.code)) { keys.add(e.code); if (running) e.preventDefault(); }
  const push = e.key === '+' || e.key === '=' || e.code === 'NumpadAdd' || e.code === 'KeyE' ? 1 : e.key === '-' || e.code === 'NumpadSubtract' || e.code === 'KeyQ' ? -1 : 0;
  if (push && (mode === 'fly' || e.code !== 'KeyE' && e.code !== 'KeyQ')) { if (!e.repeat) { setPace(push); throttle.set(e.code, push); } return; }
  if (e.repeat) return; typed = (typed + e.key.toLowerCase()).slice(-6); if (typed === 'hohoho') { typed = ''; return openSecret(true); } if (!$('#secret').hidden) { if (e.code === 'Escape') openSecret(false); return; }
  if (!running) return;
  if (mode === 'stop' && !paused) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) stop.press(); } else if (e.code === 'KeyF') stop.alt(); else if (e.code === 'Escape') { if (!stop.over) goOut(false); } else if (e.code === 'KeyP') pause(true); else if (e.code === 'KeyN') $('#music').click(); return; }
  if (e.code === 'KeyN' && (paused || !$('#map').hidden)) return $('#music').click();
  if (e.code === 'KeyM') { openMap($('#map').hidden); return; } if (!$('#map').hidden) { if (e.code === 'Escape') openMap(false); return; }
  if (e.code === 'Space') { e.preventDefault(); toss(); } if (e.code === 'KeyR') repair(); if (e.code === 'KeyN') $('#music').click(); if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused);
});
addEventListener('keyup', e => { if (mode === 'stop' && (e.code === 'Space' || e.code === 'Enter')) stop.release(); keys.delete(e.code); throttle.delete(e.code); });
addEventListener('blur', () => { if (stop) stop.release(); keys.clear(); throttle.clear(); if (running && $('#map').hidden) pause(true); });
// Flying speed, the throttle: E and Q or + and - (tap or hold) or the scroll wheel.
function setPace(d) {
  const was = pace; pace = clamp(pace + d * PACE.step, PACE.min, PACE.max); if (Number.isInteger(d)) pace = Math.round(pace * 20) / 20; try { localStorage.santaPace = pace.toFixed(3); } catch (e) {} showPace(); paceT = 1.2;
  if (mode === 'fly' && pace === was && sayT <= 0) say(d > 0 ? 'The reindeer cannot go any faster' : 'Any slower and you would fall out of the sky');
}
const showPace = () => { $('#thr').textContent = Math.round(pace * 100) + '%'; }; showPace();
addEventListener('wheel', e => {
  if (e.ctrlKey || mode !== 'fly' || paused || !$('#map').hidden || !$('#secret').hidden) return; e.preventDefault(); wheel -= e.deltaY * [1, 33, 400][e.deltaMode]; const n = Math.trunc(wheel / 100); if (n) { wheel -= n * 100; setPace(clamp(n, -3, 3)); }
}, { passive: false });
// The secret menu: type hohoho, or tap the word Paused (or the title) five times.
let typed = '', taps = 0; function openSecret(v) { if (v && (mode === 'won' || mode === 'dead')) $('#end').hidden = true; else if (!v && end?.shown && (mode === 'won' || mode === 'dead')) $('#end').hidden = false; $('#secret').hidden = !v; keys.clear(); if (v) { if (!$('#map').hidden) openMap(false); pause(true); $('#skipwin').focus(); } }
for (const id of ['#title h1', '#paused h1']) $(id).addEventListener('click', () => { if (++taps >= 5) { taps = 0; openSecret(true); } });
function skip(to) {
  if (to === 'storm' || to === 'twister') { skipTo = to; }
  $('#secret').hidden = true; $('#title').hidden = true; $('#hud').hidden = false; running = true; audio.start(); audio.freeze(false); paused = false; $('#paused').hidden = true; if (mode === 'stop') goOut(false); if (mode !== 'fly') begin();
  if (to === 'dead') { if (!lastWhy) lastWhy = 'Hit by a missile from a submarine'; pos.y = ground(pos.x, pos.z); place(); audio.sfx.crash(); finish(false); endT = 3.6; return; }
  if (skipTo) { skipTo = ''; const g = goal(), a = Math.atan2(-(g.z - pos.z), g.x - pos.x), x = pos.x + Math.cos(a) * 420, z = pos.z - Math.sin(a) * 420; weather.storms = []; weather.twisters = []; if (to === 'storm') weather.storms.push({ x, z, r: 260, side: 1, a: -a }); else weather.twisters.push({ cx: x, cz: z, x, z, nx: Math.sin(a), nz: Math.cos(a), b: 0, t: 0 }); yaw = a; eye.copy(want()); return; }
  if (to === 'cave' || to === 'bridge') { const find = () => passages.all.find(o => o.type === to && !o.used); if (!find()) { passages.reset(); course.plan = course.plan.filter(o => o.type !== 'cave' && o.type !== 'bridge'); for (const c of [goal(), ...CITIES.filter(c => c.r > 90)]) { passages.leg(pos, c, busy(), to); if (find()) break; } } const o = find(); if (!o) return say('Nothing like that around here'); const g = passages.gate(o, to === 'cave' ? 300 : 230); weather.storms = []; goTo(g.x, g.z, true); pos.y = Math.max(ground(pos.x, pos.z) + 14, g.y); yaw = g.yaw; place(); eye.copy(want()); look.copy(pos).addScaledVector(dir, 13); return; }
  if (to === 'sky') { const p = PADS.filter(p => p.city === PADS.reduce((a, b) => flat(b) < flat(a) ? b : a).city).sort((a, b) => b.top - a.top)[0]; goTo(p.x - 170, p.z); pos.y = p.top + 14; yaw = 0; place(); eye.copy(want()); look.copy(pos).addScaledVector(dir, 13); return; }
  const h = { sauna, hole: iceHole, fishing, range }[to]; if (h) { const s = h.spots.find(s => !s.used); if (!s) return say({ sauna: 'You have used up every sauna', hole: 'You have used up every ice hole', fishing: 'You have emptied every fishing hole', range: 'The elves have no presents left to throw' }[to]); goTo(s.x, s.z); return goIn([h, s]); }
  list.forEach(c => { c.done = true; }); thrown.forEach(p => scene.remove(p.m)); thrown = []; markChimneys(); if (to === 'home') { magic = 100; danger.goHome(pos, POLE); army.goHome(); air.goHome(); odd.goHome(); plan(); return say('All presents delivered. Now get home alive'); }
  goTo(POLE.x, POLE.z + 60); pos.y = ground(pos.x, pos.z) + .3; place(); audio.sfx.win(); finish(true); endT = 2;
}
$('#skipwin').onclick = () => skip('won'); $('#skipdead').onclick = () => skip('dead'); $('#skiphome').onclick = () => skip('home'); $('#skipsauna').onclick = () => skip('sauna'); $('#skiphole').onclick = () => skip('hole'); $('#skipfish').onclick = () => skip('fishing'); $('#skiprange').onclick = () => skip('range'); $('#skipstorm').onclick = () => skip('storm'); $('#skiptwister').onclick = () => skip('twister'); $('#skipcave').onclick = () => skip('cave'); $('#skipbridge').onclick = () => skip('bridge'); $('#skipsky').onclick = () => skip('sky'); $('#closesecret').onclick = () => openSecret(false);
const on = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
const view = $('#view'), knob = $('#knob');
view.addEventListener('pointerdown', e => { if (!running || paused || mode === 'stop' || !$('#map').hidden || stick.id !== null) return; stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; view.setPointerCapture(e.pointerId); knob.hidden = false; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; });
view.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; stick.x = clamp((e.clientX - stick.x0) / 70, -1, 1); stick.y = clamp((stick.y0 - e.clientY) / 70, -1, 1); knob.firstElementChild.style.transform = `translate(${stick.x * 34}px,${-stick.y * 34}px)`; });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; knob.hidden = true; knob.firstElementChild.style.transform = ''; });
let boostHeld = false; const boost = $('#boost'); boost.addEventListener('pointerdown', () => { boostHeld = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) boost.addEventListener(n, () => { boostHeld = false; });
$('#repair').onclick = e => { repair(); e.currentTarget.blur(); }; $('#toss').onclick = e => { toss(); e.currentTarget.blur(); };
const showMusic = () => { $('#music b').textContent = audio.musicOn() ? 'on' : 'off'; }; showMusic(); $('#music').onclick = e => { audio.toggleMusic(); showMusic(); e.currentTarget.blur(); }; $('#hold').onclick = e => { pause(true); };
const showSound = () => { $('#sound b').textContent = audio.isOn() ? 'on' : 'off'; }; showSound(); $('#sound').onclick = e => { audio.toggle(); showSound(); e.currentTarget.blur(); }; $('#invert').onclick = () => { invert = !invert; try { localStorage.santaInvert = invert ? '1' : '0'; } catch (e) {} showInvert(); };
function pause(p) { if (p && mode !== 'fly' && mode !== 'stop') return; paused = p; audio.freeze(p); $('#paused').hidden = !p; if (p) $('#resume').focus(); }
$('#resume').onclick = () => pause(false);
$('#go').onclick = () => { $('#title').hidden = true; $('#hud').hidden = false; running = true; audio.start(); $('#go').blur(); begin(); };
$('#again').onclick = () => { $('#hud').hidden = false; begin(); $('#again').blur(); };

/* ---------- damage ---------- */
let sayT = 0, here = ''; const say = s => { $('#say').textContent = s; sayT = 2.2; };
const NAME = Object.fromEntries(ZONES);
function hurt(zone, k, why, snd) {
  if (blessed > 0) { shake = Math.max(shake, .25); audio.sfx.loyly(.4); puffs.burst(pos, 40, 14, .9, .5, .1, ['#ffd84a', '#ff8a2a', '#fff0c0'], 4); return say(why + '. Santa did not notice'); }
  lastWhy = why; taken += k; damage[zone] = Math.min(1, damage[zone] + k); flash[zone] = .5; shake = Math.max(shake, k * 2);
  say(`${why}. ${NAME[zone]} ${Math.round(damage[zone] * 100)}% damaged`);
  if (snd) audio.sfx[snd](); else why === 'Hit a spruce' ? audio.sfx.tree() : audio.sfx.house();
  check();
}
function check() {
  const sled = ['bow', 'cabin', 'cargo', 'runners'].filter(z => damage[z] >= 1).length;
  if (mode === 'fly' && (damage.santa >= 1 || damage.reindeer >= 1 || sled >= 3)) { mode = 'falling'; endT = 0; audio.sfx.down(); say(damage.reindeer >= 1 ? 'The reindeer have had enough' : damage.santa >= 1 ? 'Santa has let go of the reins' : 'The sleigh is coming apart'); sayT = 9; }
}

/* ---------- wind: slowly turning, gusting, weaker near the ground, stronger on the way home ---------- */
const gale = { x: 0, z: 0, s: 0, a: 0, b: 0 };
function blow(dt) {
  if (mode === 'title') { gale.x = gale.z = gale.s = 0; return; } const T = clock + gale.b, base = list.length && !todo().length ? TUNE.windHome : TUNE.wind;
  const a = gale.a + 1.5 * Math.sin(T * .031) + .8 * Math.sin(T * .083), s = base * Math.min(1, pace) * clamp(.75 + .45 * Math.sin(T * .06) + .3 * Math.sin(T * .37) * Math.sin(T * .23), .12, 1.5);
  gale.n = (gale.n || 0) + (s * (1 + 1.1 * Math.max(danger.turbulence, course.turbulence, air.wake)) - (gale.n || 0)) * Math.min(1, dt); const rough = Math.max(danger.turbulence, course.turbulence, air.wake, weather.thick * .45, weather.near * .7); if (rough && !calm.matches) shake = Math.max(shake, rough * .3); { const n = gale.n * (1 - .7 * weather.thick); gale.x = Math.cos(a) * n + weather.wx; gale.z = Math.sin(a) * n + weather.wz; gale.s = Math.hypot(gale.x, gale.z); }
}
const shelter = y => .35 + .65 * clamp(y / 35, 0, 1) + .8 * clamp((y - 45) / 75, 0, 1);
const LINES = 70, streakP = new Float32Array(LINES * 6), streakG = new THREE.BufferGeometry(); streakG.setAttribute('position', new THREE.BufferAttribute(streakP, 3));
const streaks = new THREE.LineSegments(streakG, new THREE.LineBasicMaterial({ color: '#dff2ff', transparent: true, opacity: .4, fog: false, depthWrite: false })); streaks.frustumCulled = false; scene.add(streaks);
const flakes = Array.from({ length: LINES }, () => ({ x: 0, y: 0, z: 0, l: 0 }));
function drawWind(dt) {
  const k = gale.s / 12; streaks.visible = mode !== 'title' && k > .12; if (!streaks.visible) return; streaks.material.opacity = Math.min(.6, .12 + k * .4);
  flakes.forEach((f, i) => { if ((f.l -= dt) <= 0 || Math.hypot(f.x - eye.x, f.z - eye.z) > 85) { const a = -yaw + R(-1, 1), d = R(12, 80); f.x = eye.x + Math.cos(a) * d; f.z = eye.z + Math.sin(a) * d; f.y = eye.y + R(-14, 18); f.l = R(.5, 1.6); f.on = Math.random() < .35 + k * .6; }
    f.x += gale.x * 2.4 * dt; f.z += gale.z * 2.4 * dt; const o = i * 6, L = f.on ? .55 : 0; streakP[o] = f.x; streakP[o + 1] = f.y; streakP[o + 2] = f.z; streakP[o + 3] = f.x - gale.x * L; streakP[o + 4] = f.y; streakP[o + 5] = f.z - gale.z * L; }); streakG.attributes.position.needsUpdate = true;
}

/* ---------- presents and chimneys ---------- */
const SPARK = ['#d9a24a', '#8f2a1e', '#e8d6a8', '#6b5a44'];
const candy = (() => { const P = []; for (let i = 0; i < 6; i++) P.push([box(4.4, 1.6, 4.4), i % 2 ? '#fff' : '#d0281e', [0, -4.2 + i * 1.6, 0]]); P.push([box(5.4, .8, 5.4), '#f3f8fb', [0, 4.9, 0]]); return merge(P); })(), hole = merge([[box(3.4, .3, 3.4), '#ffb040', [0, 5.3, 0]]]);
const beamMat = new THREE.MeshBasicMaterial({ color: '#a8291a', transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
const marks = Array.from({ length: TUNE.presents }, () => { const g = new THREE.Group(), beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 170, 6, 1, true).translate(0, 90, 0), beamMat); g.add(new THREE.Mesh(candy, matte), new THREE.Mesh(hole, lit), beam); g.userData.beam = beam; g.visible = false; scene.add(g); return g; });
const ring = new THREE.Mesh(new THREE.RingGeometry(TUNE.catchRadius - 1.6, TUNE.catchRadius, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthTest: false, side: THREE.DoubleSide, fog: false })); ring.visible = false; scene.add(ring);
function markChimneys() { marks.forEach((m, i) => { const c = list[i]; m.visible = !!c; if (c) { m.position.set(c.x, c.top - 5, c.z); m.userData.beam.visible = !c.done; } }); }
const todo = () => list.filter(c => !c.done), POLE = CITIES.at(-1);
const flat = c => Math.hypot(c.x - pos.x, c.z - pos.z);
const goal = () => { const t = todo(); return t.length ? t.reduce((a, b) => flat(a) < flat(b) ? a : b) : POLE; };
const fall = (p, vel, dt) => { vel.y -= 26 * dt; vel.x += (gale.x - vel.x) * .22 * dt; vel.z += (gale.z - vel.z) * .22 * dt; p.addScaledVector(vel, dt); };
const launch = (p, vel) => { p.set(-4.6, .8, 0).applyMatrix4(train.g.matrixWorld); vel.copy(dir).multiplyScalar(speed * .92); vel.y -= 2; };
function toss() {
  if (mode !== 'fly' || hold > 0) return; const left = todo().length; if (!left) return say('The sack is empty. Fly home'); if (thrown.length >= left) return;
  hold = .45; const p = { m: new THREE.Mesh(parcelGeo, matte), vel: new THREE.Vector3() }; launch(p.m.position, p.vel); p.m.scale.setScalar(1.9); scene.add(p.m); thrown.push(p); audio.sfx.drop();
}
function presents(dt) {
  hold -= dt;
  thrown = thrown.filter(p => {
    const y = p.m.position.y; fall(p.m.position, p.vel, dt); p.m.rotation.x += dt * 5; p.m.rotation.z += dt * 3; const q = p.m.position;
    const c = todo().find(c => y >= c.top && q.y < c.top && Math.hypot(c.x - q.x, c.z - q.z) < TUNE.catchRadius);
    if (c) { const spot = Math.hypot(c.x - q.x, c.z - q.z) < 4; c.done = true; magic = Math.min(100, magic + TUNE.giftMagic); markChimneys(); audio.sfx[spot ? 'perfect' : 'good'](); q.set(c.x, c.top + 1, c.z); puffs.burst(q, 90, 16, 1.6, .7, .1, SPARK, 12); const n = todo().length; army.delivered(); chatter.gift(); if (!n) { danger.goHome(pos, POLE); army.goHome(); air.goHome(); odd.goHome(); } plan(); say((spot ? 'Straight down the chimney. ' : 'Off the roof and in. ') + (n ? `Magic restored. ${n} left` : 'That was the last one. Now get home alive')); sayT = n ? 3 : 7; }
    else if (q.y < ground(q.x, q.z)) { missed++; magic = Math.max(0, magic - TUNE.missCost); puffs.burst(q, 24, 8, .9, .5, .1, ['#fff', '#dcebf2', '#c22a24'], 14); audio.sfx.miss(); say(`Missed. Magic brings the present back (-${TUNE.missCost})`); } else return true;
    scene.remove(p.m); return false;
  });
  const c = goal(); ring.visible = mode === 'fly' && c !== POLE && flat(c) < 330 && pos.y > c.top + 2;
  if (ring.visible) { const a = v.clone(), b = new THREE.Vector3(); launch(a, b); for (let i = 0; i < 200 && a.y > c.top; i++) fall(a, b, 1 / 30); ring.position.set(a.x, c.top + .5, a.z); ring.material.color.set(Math.hypot(a.x - c.x, a.z - c.z) < TUNE.catchRadius ? '#7fd08a' : '#b9c2c4'); }
}

/* ---------- storms, geese and witches live in hazards.js ---------- */
const danger = new Hazards(scene, puffs, { pos, dir, gale, drift: gale, sfx: audio.sfx, say, speed: () => speed, pace: () => pace, model: train.g, steer: () => steerNow, alive: () => mode === 'fly', grabbed() { if (mode !== 'fly') return false; say('She has hold of the sleigh! Shake her off: left, right, left, right'); sayT = 5; return true; }, tear(dt) { if (blessed > 0) return; const z = ['santa', 'cargo', 'cabin', 'reindeer'][clock * .7 % 4 | 0]; damage[z] = Math.min(1, damage[z] + dt * .055); flash[z] = .12; shake = Math.max(shake, .25); check(); }, hurt(zone, k, why, snd) { if (mode !== 'fly' || safe > 0 || passages.inside && why.includes('lightning')) return; safe = .4; hurt(zone, k, why, snd); }, knock(s) { yaw += s * R(.2, .35); roll += s * .5; speed *= .8; } });

const course = new Course(scene, world, puffs, danger, { ...danger.api, sfx: audio.sfx, clock: () => clock });
const chatter = new Chatter((who, text) => { const el = $('#radio'); if (!text) { if (el.firstChild) el.replaceChildren(); return; } const b = document.createElement('b'); b.textContent = who + ': '; el.replaceChildren(b, text); audio.sfx.radio(); }), radio = (text, who) => chatter.now(text, who);
const army = new Military(scene, world, puffs, danger, course, { ...danger.api, sfx: audio.sfx, clock: () => clock, radio, rock: p => !!passages.hit(p) });
const air = new Traffic(scene, puffs, course, army.api);
const odd = new Oddities(scene, puffs, course, { ...army.api, drain(m, a) { magic = Math.max(0, magic - m); army.alert = Math.min(1, army.alert + a); if (!calm.matches) shake = Math.max(shake, .22); } });
const sauna = new Sauna(scene, world, puffs, train.sled.getObjectByName('head'), army.api);
const iceHole = new IceHole(scene, world, puffs, train.sled.getObjectByName('head'), army.api), fishing = new Fishing(scene, world, puffs, train.sled.getObjectByName('head'), train.deer[0], army.api), range = new Shooting(scene, world, puffs, train.sled.getObjectByName('head'), camera, army.api), stops = [sauna, iceHole, fishing, range];
const passages = new Passages(scene, world, puffs, course, { ...army.api, charge(g) { magic = Math.min(100, magic + g); } });
const weather = new Weather(scene, puffs, course, { ...army.api, eye, spin(d) { yaw += d; if (!calm.matches) shake = Math.max(shake, .6); } });
const lights = new Aurora(scene, puffs, course, { ...army.api, charge(g) { magic = Math.min(100, magic + g); return true; } });
const plan = () => { if (mode === 'fly') { const home = !todo().length; course.leg(pos, goal(), home); weather.leg(pos, goal(), home ? 1 : 0); passages.leg(pos, goal(), busy()); army.leg(pos, goal(), home ? 1 : 0); army.sites = army.sites.filter(s => s.busy || passages.all.every(o => Math.hypot(o.x - s.x, o.z - s.z) > (s.kind === 'sub' ? 70 : 170))); odd.leg(pos, goal(), home ? 1 : 0); lights.leg(pos, goal()); } };
const busy = () => [...list.map(c => [c.x, c.z, 90]), ...stops.flatMap(h => h.spots.map(s => [s.x, s.z, 50])), ...weather.storms.map(s => [s.x, s.z, s.r]), ...weather.twisters.map(s => [s.x, s.z, 90])];   // what caves and bridges must keep away from
const ending = new Ending(scene);

/* ---------- endings: a last look at the sleigh, a cut, then the scene and its paperwork (endings.js) ---------- */
function finish(won) {
  mode = won ? 'won' : 'dead'; endT = 0; world.clear(pos.x, pos.z, 27); danger.still(); army.still(); air.still(); odd.still(); lights.reset(); course.clear(); passages.reset(); marks.forEach(m => { m.userData.beam.visible = false; }); ring.visible = false; streaks.visible = false; $('#hud').hidden = true; audio.wind(won ? .1 : .3); headlights();
  const got = list.length - todo().length, m = Math.floor(clock / 60), time = `${m}:${String(Math.floor(clock % 60)).padStart(2, '0')}`, place = whereIs(pos.x, pos.z).text;
  end = won ? homecoming({ time, secs: clock, all: list.length, hurt: taken, missed, stats: army.stats, places: list.map(c => c.name.replace('cottage', 'a cottage')) }) : report({ place, time, got, all: list.length, why: lastWhy, stats: army.stats }); end.cut = false; end.shown = false; end.left = list.length - got;
}
function paperwork() {
  const make = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }, q = $('#end blockquote');
  $('#end').classList.toggle('won', mode === 'won'); $('#end .kind').textContent = end.kind; $('#end h1').textContent = end.title; $('#end dl').replaceChildren(...end.rows.flatMap(([a, b]) => [make('dt', a), make('dd', b)])); $('#end ul').replaceChildren(...end.items.map(i => make('li', i))); q.replaceChildren(make('div', end.quote && `"${end.quote}"`), make('span', end.by)); $('#rank').replaceChildren(...(end.rank ? [make('small', 'Rank'), document.createTextNode(end.rank)] : [])); $('#end').hidden = false; $('#end').scrollTop = 0; $('#again').focus({ preventScroll: true });
}
function after(dt) {
  t += dt; endT += dt; const won = mode === 'won', cut = won ? 3 : 4.6; $('#fade').style.opacity = clamp(1 - Math.abs(endT - cut) / .9, 0, 1).toFixed(2);
  if (!end.cut && endT >= cut) { end.cut = true; puffs.clear(); if (won) { pitch = roll = 0; yaw = .35; place(); for (const z in damage) damage[z] = 0; train.sled.rotation.x = 0; train.sled.getObjectByName('head').rotation.set(0, 0, 0); ending.home(world, train, pos, audio.sfx); train.g.visible = false; shadow.visible = false; } else { ending.crash(world, train, pos.x, pos.z, end.left); train.g.visible = shadow.visible = false; heavens.day(true); } }
  if (end.cut) {
    if (!end.shown && endT > cut + 2.6) { end.shown = true; paperwork(); }
    const [x, y, z, a, b, c] = ending.view(endT); eye.set(x, y, z); look.set(a, b, c); const wide = !won && innerWidth > 700 && end.shown ? 1 : 0; end.side = (end.side || 0) + (wide - (end.side || 0)) * Math.min(1, dt * 1.5); camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); camera.rotateY(-end.side * .3); if (!won && !wide && end.shown) camera.rotateX(-.22); ending.tick(dt, t, puffs);
    if (won) { if (camera.aspect < 1) camera.position.z += 7 * (1 / camera.aspect - .8), camera.lookAt(look); }
    else for (let i = 0; i < 2; i++) puffs.add(eye.x + R(-20, 20), eye.y + R(0, 10), eye.z - R(2, 32), 1, -2, 0, 4, .13, .13, '#eef2f4');
  } else {
    const a = endT * .22 + 1, d = won ? 26 : 17; v.set(pos.x + Math.cos(a) * d, 0, pos.z + Math.sin(a) * d); v.y = Math.max(pos.y + 6, ground(v.x, v.z) + 3); eye.lerp(v, 1 - Math.exp(-dt * 2)); look.lerp(pos, 1 - Math.exp(-dt * 4)); camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look.x, look.y + (won ? 4 : 1), look.z);
    if (!won && Math.random() < dt * 30) { v.set(-4 + R(-.8, .8), .8, R(-.4, .4)).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, .8, 4, .3, 2.4, .5, 2, pick3()); }
  }
  puffs.tick(dt); world.update(end.cut ? ending.g.visible ? { x: ending.x, y: 0, z: ending.z } : pos : pos, eye);
}
/* ---------- sauna, ice hole and fishing: the flight stands still while Santa is there ---------- */
function goIn([h, s]) { stop = h; weather.lift(); bound = null; mode = 'stop'; s.used = true; keys.clear(); stick.x = stick.y = 0; puffs.clear(); streaks.visible = false; $('#hud').hidden = true; audio.wind(0); stop.enter(s); fade = 1; }
function goOut(done) {
  mode = 'fly'; stop.leave(); $('#hud').hidden = false; puffs.clear(); const s = stop.spot; stop.huts[stop.spots.indexOf(s)].userData.beam.visible = false; pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 34); pitch = roll = 0; place(); eye.copy(want()); look.copy(pos).addScaledVector(dir, 13); fade = 1; safe = 2.5;
  if (done && stop === iceHole) { magic = 100; freeTurbo = HOLE.turbo; audio.sfx.turbo(); say('The elf has gone home. Hold Shift for 20 seconds of free turbo'); sayT = 4; }
  else if (done && stop === range) { quiet = RANGE.quiet; army.calm = true; army.missiles.forEach(m => { m.life = Math.min(m.life, .1); }); audio.sfx.full(); say('Air defence saw that. They look the other way for 30 seconds'); sayT = 4; }
  else if (done && stop === fishing) { for (const z in damage) damage[z] = 0; audio.sfx.full(); say('The reindeer ate all six. Everything is repaired'); sayT = 4; }
  else if (done) { blessed = SAUNA.blessed; magic = 100; audio.sfx.turbo(); say('666 degrees. Nothing can touch you for 20 seconds'); sayT = 4; } else say('Santa left before it got interesting');
}
function bathe(dt) {
  t += dt; stop.steer(on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), dt); const r = stop.tick(dt), [x, y, z, a, b, c] = stop.view(camera.aspect < 1), closing = stop.over > 2.1 ? 1 : 0; fade = clamp(fade + (closing ? dt * 2.4 : -dt * 2), 0, 1); $('#fade').style.opacity = fade.toFixed(2); eye.set(x, y, z); camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(a, b, c); puffs.tick(dt); if (r) goOut(true);
}
for (const h of stops) { const q = k => h.ui.querySelector(k); q('.main').addEventListener('pointerdown', e => { e.preventDefault(); h.press(); }); q('.alt')?.addEventListener('pointerdown', e => { e.preventDefault(); h.alt(); }); q('.out').onclick = () => { if (mode === 'stop' && !stop.over) goOut(false); }; }
const point = e => stop.aim(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
view.addEventListener('pointermove', e => { if (mode === 'stop' && !paused) point(e); }); view.addEventListener('pointerdown', e => { if (mode === 'stop' && !paused) { point(e); stop.press(); } }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (mode === 'stop') stop.release(); });
const pick3 = () => ['#2a3036', '#59636b', '#c8641e'][Math.random() * 3 | 0];
// places on the sleigh that can touch something: [zone, forward, up]
const TOUCH = [['reindeer', 4.6, 1.2], ['reindeer', 1.4, 1], ['bow', -2.7, 1], ['santa', -3.9, 1.9], ['runners', -3.9, .1], ['cabin', -4, .8], ['cargo', -5, 1.2]];
// Rock walls, bridge parts: how it hurts and where the sleigh ends up afterwards.
function bump(q, zone) {
  if (q.deck !== undefined && !q.below && dir.y > -.3) { pos.y = q.deck + 1.7; pitch = Math.max(pitch, 0); if (!q.o.honk) { q.o.honk = 1; say('You are holding up the traffic'); audio.sfx.honk(); } return; }   // sliding along the road is fine
  hurt(q.cable ? 'reindeer' : zone, q.o.type === 'cave' ? (q.out ? .2 : CAVE.dmg) : .2, q.why); safe = .7; puffs.burst(v, 36, 11, 1.1, .6, .1, q.cable ? ['#e8f4ff', '#d9a24a'] : ['#59636b', '#3a4046', '#a9b5ba'], 14); if (q.cable) return;
  if (q.rock) { speed *= .75; return; }
  if (q.deck !== undefined) { pos.y += q.below ? -3 : 3; pitch = q.below ? -.25 : .3; speed *= .7; return; }
  if (q.side) { pos.x += q.o.cx * q.side * 4; pos.z += q.o.cz * q.side * 4; speed *= .6; return; }
  if (q.out) { speed *= .5; if (q.over < 12) { pos.y += q.over + 3; pitch = .45; } else { const g = q.v > 0 ? 1 : -1; pos.x += q.o.cx * g * 3 - dir.x * 9; pos.z += q.o.cz * g * 3 - dir.z * 9; const side = dir.x * q.o.cz * g - dir.z * q.o.cx * g; yaw += side > 0 ? -.8 : .8; pitch = .4; } return; }
  // inside: off the wall, and turned to face along the tunnel
  speed *= .75; if (Math.abs(q.v) < q.w * .6) { pos.y -= 4; pitch = -.2; } else { const g = -Math.sign(q.v); pos.x += q.o.cx * g * 4; pos.z += q.o.cz * g * 4; const along = Math.sign(dir.x * q.o.tx + dir.z * q.o.tz) || 1, a = passages.lead(q.o, pos.x, pos.z, along * 26), e = Math.atan2(-(a[1] - pos.z), a[0] - pos.x) - yaw; yaw += Math.atan2(Math.sin(e), Math.cos(e)) * .75; }
}
// Touching down on a helipad: the sleigh gets looked at, once for each roof.
function helipad(b) {
  const key = b.x + ',' + b.z; pos.y = b.top + .9; pitch = Math.max(pitch, 0); if (pads.has(key)) return; pads.add(key); const z = Object.keys(damage).reduce((a, b) => damage[b] > damage[a] ? b : a); damage[z] = Math.max(0, damage[z] - .4); magic = Math.min(100, magic + 10); audio.sfx.repair(); v.set(0, 1, 0).applyMatrix4(train.g.matrixWorld); puffs.burst(v, 40, 8, 1.1, .4, .05, SPARK, -1); say(['Landed on the helipad. Worst damage patched up', 'Helipad. Quick repair, and a parking fine of 80 euros', 'Helipad. Someone fixed the sleigh and took a selfie'][pads.size % 3]); sayT = 3.5;
}
function collide(dt) {
  if (mode === 'fly' && dir.y > -.45) { const b = world.hitHouse(pos.x, pos.y - 1.2, pos.z); if (b?.pad && b.top - pos.y < 1.6) return helipad(b); }
  if (safe > 0) return;
  if (passages.all.some(o => o.g)) for (const [zone, f, u] of TOUCH) { v.set(f, u, 0).applyMatrix4(train.g.matrixWorld); const q = passages.hit(v); if (q) return bump(q, zone); }
  for (const [zone, f, u] of TOUCH) {
    v.set(f, u, 0).applyMatrix4(train.g.matrixWorld); const b = world.hitHouse(v.x, v.y, v.z); if (!b) continue;
    hurt(zone, R(.16, .28), 'Hit ' + b.what); safe = .7; speed *= .5; puffs.burst(v, 40, 12, 1.2, .7, .1, ['#f3f8fb', '#8a6a5a', '#cfc3b2', '#ffcf5a'], 14);
    if (b.top - pos.y < 9) { pos.y = b.top + 1.5; pitch = .35; } else { const dx = pos.x - b.x, dz = pos.z - b.z, l = Math.hypot(dx, dz) || 1; pos.x += dx / l * 5; pos.z += dz / l * 5; const side = dir.x * dz - dir.z * dx; yaw += side > 0 ? -.7 : .7; }
    return;
  }
  for (let i = 0; i < TOUCH.length; i++) {               // reindeer lead, so half the hits are branches whipping back onto some other part
    const [zone, f, u] = TOUCH[i]; v.set(f, u, 0).applyMatrix4(train.g.matrixWorld);
    const tree = world.hitTree(v.x, v.y, v.z, .9); if (!tree) continue;
    world.fell(tree); hurt(Math.random() < .5 ? zone : ZONES[Math.random() * ZONES.length | 0][0], R(.14, .24), 'Hit a spruce'); safe = .35; speed *= .72;
    puffs.burst(v, 40, 13, 1.3, .7, .1, ['#e4f0f5', '#1f5a44', '#174436', '#fff'], 14); return;
  }
}

/* ---------- one step of flight ---------- */
// At high speed one frame covers many metres, so it is split up: nothing gets skipped through.
function step(dt) { const n = mode === 'fly' ? clamp(Math.ceil(dt * Math.max(speed, 75 * pace) / 2.2), 1, 6) : 1, m = mode; for (let i = 0; i < n && mode === m; i++) move(dt / n); }
function move(dt) {
  if (mode === 'dead' || mode === 'won') return after(dt); if (mode === 'stop') return bathe(dt);
  t += dt; safe -= dt; shake = Math.max(0, shake - dt * 1.6);
  let ix = running ? clamp(on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA') + stick.x, -1, 1) : Math.sin(t * .25) * .35;
  let iy = running ? clamp(on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS') + stick.y, -1, 1) * (invert ? -1 : 1) : clamp((ground(pos.x + dir.x * 40, pos.z + dir.z * 40) + 24 - pos.y) * .05, -.6, .6);
  if (running && (pos.x < EDGE.x0 || pos.x > EDGE.x1 || pos.z < EDGE.z0 || pos.z > EDGE.z1)) { const a = Math.atan2(pos.z, -pos.x) - yaw, d = Math.atan2(Math.sin(a), Math.cos(a)); ix = clamp(-d * 2, -1, 1); if (sayT < .5) say('Rudolf refuses to go any further and turns back'); }
  if (mode === 'falling') { ix = .8; iy = -1; stick.x = stick.y = 0; endT += dt; }
  const ask = mode === 'fly' && (on('ShiftLeft', 'ShiftRight') || boostHeld), fast = ask && (magic > 0 || freeTurbo > 0); if (mode === 'fly') freeTurbo = Math.max(0, freeTurbo - dt);
  if (fast && !turboOn) { audio.sfx.turbo(); chatter.on('turbo', 60); putter = 1; if (!calm.matches) shake = .5; } if (ask && !fast && turboOn) { audio.sfx.no(); say('No magic left. Deliver a present to get some back'); } turboOn = fast;
  if (fast) { if (freeTurbo <= 0) magic = Math.max(0, magic - TUNE.turboCost * dt); if ((putter -= dt) < 0) { putter = R(.25, .5); audio.sfx.putter(); } for (let i = 0; i < 3; i++) { v.set(-5.6, 1, R(-.4, .4)).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, dir.x * speed * .45 + R(-3, 3), R(-1, 3), dir.z * speed * .45 + R(-3, 3), 1.1, .5, 1.5, ['#5c6b3c', '#44512f', '#7a7440', '#38402c'][Math.random() * 4 | 0]); } }
  if (mode === 'fly') { clock += dt; if (flat(POLE) < 150) { if (magic < 100) { magic = Math.min(100, magic + TUNE.refill * dt); if (magic >= 100) { audio.sfx.full(); say('Magic full'); } if (Math.random() < dt * 40) { v.set(R(-6, 5), R(0, 3), R(-1.5, 1.5)).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, dir.x * speed, 3, dir.z * speed, .8, .4, .05, SPARK[Math.random() * 4 | 0]); } } } }
  const top = pos.y - ground(pos.x, pos.z); if (top > TUNE.ceiling && iy > 0) iy = 0;
  steerNow = ix;
  // injuries: hurt reindeer pull less and limp, a hurt Santa steers late, a bent sleigh pulls to one side
  const D = damage, bent = Math.max(D.runners, D.bow); if (mode === 'fly') {
    const top3 = [D.bow, D.cabin, D.cargo, D.runners].sort((a, b) => b - a)[2]; worst = Math.max(D.santa, D.reindeer, top3); limp += dt * 5.2; ix = clamp(ix * (1 - .3 * D.santa) + bent * bent * .3 * Math.sin(t * .8 + 1) + D.santa * .16 * Math.sin(t * 1.9), -1, 1); iy = clamp(iy - (D.reindeer > .5 ? (D.reindeer - .5) * .35 : 0) + D.santa * .1 * Math.sin(t * 1.3), -1, 1);
    for (const z in D) if (D[z] >= .75 && D[z] < 1) { D[z] = Math.min(1, D[z] + TUNE.bleed * dt); if (D[z] >= 1) check(); }
    if ((beat -= dt) < 0) { beat = worst > .5 ? 1.15 - worst * .6 : 1.2; if (worst > .5) audio.sfx.heart(worst); if (D.santa > .4 && Math.random() < .4) audio.sfx.breath(D.santa); if (D.reindeer > .4 && Math.random() < .22) audio.sfx.snort(); if (bent > .4 && Math.random() < .3) audio.sfx.creak(); }
  } else worst = mode === 'falling' ? 1 : 0;
  tension += ((mode === 'fly' ? clamp(Math.max(army.heat(), odd.held ? 1 : odd.near * .9 || 0, worst > .45 ? worst : 0, danger.turbulence * .8, course.inside ? 1 : course.turbulence, danger.holder ? 1 : danger.witches.some(w => w.on) ? .65 : 0), 0, 1) : 0) - tension) * Math.min(1, dt * .8);
  roll += (ix * .75 - roll) * Math.min(1, dt * 4.5); pitch += (iy * TUNE.climb - pitch) * Math.min(1, dt * 3.2);
  if (mode === 'fly') for (const [, d] of throttle) if ((d > 0 ? pace < PACE.max : pace > PACE.min)) setPace(d * dt * PACE.hold / PACE.step);
  paceT = Math.max(0, paceT - dt); $('#thr').classList.toggle('on', paceT > 0);
  yaw -= TUNE.turn * roll / .75 * dt; speed += ((fast ? TUNE.turbo : TUNE.cruise) * pace * (1 - .26 * damage.reindeer + .1 * damage.reindeer * Math.sin(limp)) - pitch * 9 - speed) * Math.min(1, dt * (fast ? 2.4 : paceT > 0 ? 3 : 1.3));
  blow(dt); drawWind(dt); if (passages.inside) streaks.visible = false; audio.wind(running ? (passages.inside ? .15 : 1) * Math.min(2, gale.s / 14 + weather.near * .6) : 0);
  { const k = shelter(top) * dt * (passages.inside ? .08 : 1); pos.x += gale.x * k; pos.z += gale.z * k; yaw += (gale.x * -Math.sin(yaw) - gale.z * Math.cos(yaw)) * (.0035 + STORM.yaw * weather.thick) * k; }   // drift, plus a gentle weathercock turn
  place(); pos.addScaledVector(dir, speed * dt);
  // skis on snow: a gentle touch slides, a dive hurts
  let floor = 0; for (const f of [-4.6, 0, 4.4]) floor = Math.max(floor, ground(pos.x + Math.cos(yaw) * f, pos.z - Math.sin(yaw) * f)); floor += .15;
  if (pos.y < floor) {
    const rise = (ground(pos.x + Math.cos(yaw) * 7, pos.z - Math.sin(yaw) * 7) - ground(pos.x - Math.cos(yaw) * 3, pos.z + Math.sin(yaw) * 3)) / 10, slope = Math.max(0, rise), sink = (slope * Math.cos(pitch) - dir.y) * speed; pos.y = floor; if (mode === 'falling') { pitch = 0; roll = 0; place(); train.sled.rotation.x = .75; pos.y -= .3; place(); shake = 0; audio.sfx.crash(); puffs.burst(pos, 200, 24, 2.4, 1.6, .3, ['#fff', '#dcebf2', '#ffb040', '#2a3036', '#a81c1c'], 13); return finish(false); }
    if (mode === 'fly' && safe <= 0 && sink > 8) { hurt(sink > 13 ? 'reindeer' : 'runners', clamp(sink / 55, .1, .4), slope > .2 ? 'Hit the hillside' : 'Hard landing'); if (slope > .2) { pitch = Math.max(pitch, .45); speed *= .6; } safe = .6; puffs.burst(pos, 60, 15, 1.2, .9, .2, ['#a9b5ba', '#8d999f', '#c3ccd0'], 16); }
    if (pitch < Math.atan(slope)) pitch += (Math.atan(slope) - pitch) * Math.min(1, dt * 8);
    if (pitch < 0) pitch *= Math.max(0, 1 - dt * 12);
    v.set(-5, 0, 0).applyMatrix4(train.g.matrixWorld); for (const s of [-1, 1]) puffs.add(v.x + R(-1, 1), v.y + .1, v.z + R(-1, 1), R(-2, 2), R(2, 5), R(-2, 2), .7, .4, .1, '#a9b5ba', 12);
  }
  place(); if (mode === 'fly') { collide(dt); if (!todo().length && flat(POLE) < 110) { pos.y = ground(pos.x, pos.z) + .3; pitch = roll = 0; place(); audio.sfx.win(); return finish(true); } }
  if (mode !== 'title') { presents(dt); danger.tick(dt, flat(POLE) < 420); if (mode === 'fly') { course.tick(dt); passages.tick(dt); } army.indoors = !!passages.inside; army.calm = quiet > 0; army.snowed = weather.hidden; if (quiet > 0) { army.alert = 0; if (mode === 'fly') quiet = Math.max(0, quiet - dt); } army.tick(dt, flat(POLE) < 420); if (mode === 'fly') air.tick(dt, flat(POLE) < 420); if (mode === 'fly') odd.tick(dt, flat(POLE) < 420); weather.near = 0; if (mode === 'fly') weather.tick(dt, pace); if (mode === 'fly') lights.tick(dt); }
  if (mode === 'fly') {
    for (const h of stops) { const s = h.look(dt); if (s && !danger.holder && !bound) bound = [h, s]; } if (bound) { fade += dt * 2.4; safe = Math.max(safe, .2); $('#fade').style.opacity = Math.min(1, fade).toFixed(2); if (fade >= 1) goIn(bound); } else if (fade > 0) { fade = Math.max(0, fade - dt * 1.6); $('#fade').style.opacity = fade.toFixed(2); }
    if (blessed > 0) { blessed -= dt; for (let i = 0; i < 2; i++) { v.set(R(-5.5, 5), R(0, 2.4), R(-1, 1)).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, dir.x * speed * .7, R(1, 4), dir.z * speed * .7, .9, .45, .1, ['#ffd84a', '#ff8a2a', '#fff0c0', '#ff4a18'][Math.random() * 4 | 0]); } if (blessed <= 0) { say('The heat has worn off'); audio.sfx.no(); } }
  }
  headlights(); if (mode === 'fly') { chatter.home = !todo().length; if (flat(POLE) > 420) { if (worst > .7) chatter.on('hurt', 120); if (army.alert > .3 && top < 16) chatter.on('low', 110); if (lights.inside) chatter.on('light', 90); } chatter.tick(dt); }
  // legs, bobbing, smoke
  stride += dt * (5 + speed * .11); train.deer.forEach((d, i) => { gallop(d, stride + i * 1.3); d.position.y = Math.sin(stride + i * 1.3 + 1) * .05; });
  const head = train.sled.getObjectByName('head'); head.rotation.y = -ix * .5; head.rotation.z = -damage.santa * .55; head.position.y = 1.58 - damage.santa * .12; train.deer.forEach((d, i) => { d.rotation.x = damage.reindeer * .16 * Math.sin(stride * .5 + i * 2); d.rotation.z = -damage.reindeer * .1 * (i % 2 ? 1 : .4); }); lantern.intensity = 6.5 * (1 - .45 * worst) * (Math.random() < .03 + worst * .1 ? .55 : 1); train.sled.rotation.z = Math.sin(t * 1.7) * .02 + (calm.matches ? 0 : Math.sin(t * 47) * .05 * Math.min(1, shake));
  const SPOT = { santa: [-3.95, 1.7], bow: [-2.9, 1.1], cabin: [-3.9, 1], cargo: [-4.9, 1.4], runners: [-4, .2], reindeer: [.6, 1.4] };
  for (const z in SPOT) if (damage[z] >= .5 && Math.random() < dt * 16 * damage[z]) { v.set(SPOT[z][0], SPOT[z][1], R(-.3, .3)).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, dir.x * speed * .55, 1.6, dir.z * speed * .55, 1, .12, .36, damage[z] > .75 ? ['#14181b', '#22282c', '#c8641e', '#e09030'][Math.random() * 4 | 0] : (Math.random() < .5 ? '#2c3337' : '#3d464b')); }
  if (!calm.matches && !passages.inside) for (let i = 0; i < 3; i++) puffs.add(eye.x + dir.x * 25 + R(-24, 24), eye.y + R(-6, 16), eye.z + dir.z * 25 + R(-24, 24), gale.x, -3, gale.z, 1.4, .11, .11, '#7d8a90');
  for (const c of world.cabins) if (Math.random() < dt * 1.6 && Math.hypot(c.x - pos.x, c.z - pos.z) < 260) { const a = Math.cos(c.a), b = Math.sin(c.a); puffs.add(c.x + 2 * a - .8 * b, c.y + 9, c.z - 2 * b - .8 * a, gale.x * .6, 2.2, gale.z * .6, 3, .7, 1.9, '#9fb2c0'); }
  puffs.tick(dt); world.update(pos, eye);
  shadow.position.set(pos.x, ground(pos.x, pos.z) + .25, pos.z); shadow.rotation.y = yaw; shadow.scale.setScalar(clamp(1.1 - (pos.y - shadow.position.y) / 110, .3, 1));
  const chase = Math.max(1, speed / 90); eye.lerp(want(), 1 - Math.exp(-dt * 5 * chase)); if (mode === 'fly') passages.keep(eye); v.copy(pos).addScaledVector(dir, 13); v.y += 2; look.lerp(v, 1 - Math.exp(-dt * 9 * chase));
  if (mode === 'falling') for (let i = 0; i < 2; i++) { const p = [R(-5, 4), R(.5, 1.5), R(-.6, .6)]; v.set(...p).applyMatrix4(train.g.matrixWorld); puffs.add(v.x, v.y, v.z, 0, 3, 0, 1.8, .5, 1.8, ['#2a3036', '#59636b', '#ffb040'][Math.random() * 3 | 0]); }
  const s = calm.matches ? 0 : Math.min(shake, 1) * .8; camera.position.set(eye.x + R(-s, s), eye.y + R(-s, s), eye.z + R(-s, s)); camera.up.set(0, 1, 0); camera.lookAt(look); camera.rotateZ(-roll * .12);
  if (sayT > 0 && (sayT -= dt) <= 0) $('#say').textContent = '';
}

/* ---------- drawing ---------- */
// film grain, dark corners, and red creeping in from the edges with every heartbeat
const grain = $('#grain'), blood = $('#blood'); { const g = grain.getContext('2d'), d = g.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const q = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = q; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); document.body.style.setProperty('--grain', `url(${grain.toDataURL()})`); }
let grainT = 0; function mood(dt) { if (!calm.matches && (grainT -= dt) < 0) { grainT = .07; $('#film').style.backgroundPosition = `${Math.random() * 320 | 0}px ${Math.random() * 320 | 0}px`; } const k = mode === 'fly' && worst > .5 ? (worst - .4) * (calm.matches ? 1 : .75 + .35 * Math.max(0, beat)) : 0; blood.style.opacity = Math.min(.9, k).toFixed(2); }
let W = 0, H = 0;
function size() { const w = innerWidth, h = innerHeight; if (w === W && h === H) return; W = w; H = h; const k = Math.min(1, TUNE.pixels / Math.min(w, h)); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * k), Math.round(h * k), false); res.value.set(w * k, h * k); camera.aspect = w / h; camera.fov = w < h ? 78 : 60; camera.updateProjectionMatrix(); puffs.u.s.value = h * k / 2 / Math.tan(camera.fov * Math.PI / 360); }
const WIRE = wireModel(), wire = $('#wire'), BASE = [120, 150, 132], HOT = [200, 24, 12];
function drawWire(dt) {
  const w = wire.clientWidth, h = wire.clientHeight; if (!w) return; const r = .5; if (wire.width !== Math.round(w * r)) { wire.width = Math.round(w * r); wire.height = Math.round(h * r); }
  const g = wire.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.lineWidth = 1.7; g.lineJoin = 'round';
  const a = -.42 + Math.sin(t * .5) * .2, dy = h * .1, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(.42), se = Math.sin(.42), k = Math.min(w / 9.9, h / 5.2);
  // heartbeat trace
  const c = worst > .7 ? '#c8281a' : worst > .3 ? '#c08a2c' : '#6f9a72', rate = 1.1 + worst * 2.4; g.strokeStyle = c; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, q = ((u * 3.2 - t * rate * .5) % 1 + 1) % 1, amp = mode === 'falling' ? 0 : 1 - worst * .35, y = q < .06 ? -q * 60 : q < .12 ? (q - .06) * 260 - 3.6 : q < .2 ? 12 - (q - .12) * 150 : q > .4 && q < .52 ? -Math.sin((q - .4) / .12 * Math.PI) * 3 : 0; i ? g.lineTo(w * .36 + u * w * .6, h * .15 + y * amp * -1.7) : g.moveTo(w * .36, h * .15 + y * amp * -1.7); } g.stroke(); const S = worst > .7 ? 'Danger' : worst > .3 ? 'Caution' : 'Fine', el = $('#state'); if (el.textContent !== S) el.textContent = S; el.style.color = c;
  for (const [z] of ZONES) {
    const d = damage[z], hit = (flash[z] = Math.max(0, (flash[z] || 0) - dt)) > 0, off = d >= 1 && Math.sin(t * 9) < 0;
    g.strokeStyle = hit ? '#fff' : `rgba(${BASE.map((b, i) => Math.round(b + (HOT[i] - b) * Math.min(1, d * 1.15)))},${off ? .3 : .62 + d * .38})`; g.beginPath();
    const L = WIRE[z]; for (let i = 0; i < L.length; i += 3) { const x = L[i] - 3.15, y = L[i + 1] - 1.15, q = L[i + 2], X = x * ca + q * sa, Q = -x * sa + q * ca, sx = w / 2 + X * k, sy = h / 2 + dy - (y * ce - Q * se) * k; i % 6 ? g.lineTo(sx, sy) : g.moveTo(sx, sy); } g.stroke();
  }
}
// one parcel for each present on the list: red while it is still in the sack, a green tick once delivered
let sackWas = '', sackGot = 0; const GIFT = '<path d="M1 5h14v10H1z" fill="#c22a24"/><path d="M0 4h16v3H0zM7 4h2v11H7z" fill="#ffd070"/><path d="M4 1h3v3H4zM9 1h3v3H9z" fill="#ffd070"/>', DONE = '<path d="M1 5h14v10H1zM0 4h16v3H0z" fill="#1d3a2a"/><path d="M3 9l3 3 7-8" fill="none" stroke="#63e08c" stroke-width="2.6"/>';
function showSack() {
  const all = list.length, got = all - todo().length, key = got + '/' + all; if (key === sackWas) return; sackWas = key; $('#left').textContent = got === all ? `All ${all} delivered. Fly home` : `${got} delivered, ${all - got} left`;
  $('#gifts').innerHTML = list.map((_, i) => `<svg viewBox="0 0 16 16"${i < got && i >= sackGot ? ' class="new"' : ''}>${i < got ? DONE : GIFT}</svg>`).join(''); sackGot = got;
}
let hudT = 0;
function draw(dt) { if ((mode === 'dead' || mode === 'won') && weather.dome.visible) weather.lift(); size(); mood(dt); heavens.tick(t, camera.position, clamp((latOf(pos.z) - 65.5) / 3, 0, 1)); renderer.render(scene, camera); if (running) { drawWire(dt); if ((hudT -= dt) <= 0) { hudT = .12; $('#alt').textContent = Math.max(0, Math.round(pos.y - ground(pos.x, pos.z))) + ' m'; $('#spd').textContent = Math.round(speed * 3.6) + ' km/h'; locate(); drawMini(); showSack(); $('#gust').textContent = Math.round(gale.s) + ' m/s'; { const c = Math.cos(yaw), s = Math.sin(yaw); $('#vane').style.transform = `rotate(${Math.atan2(gale.x * s + gale.z * c, gale.x * c - gale.z * s)}rad)`; } } $('#magic i').style.width = magic + '%'; { const a = army.alert, r = $('#radar'), s = army.lock > .05 ? 'Locking on' : army.jets.some(j => j.on) ? 'Hunted' : a > .5 ? 'On radar' : a > .12 ? 'Being looked for' : 'Hidden'; r.firstElementChild.style.width = a * 100 + '%'; r.classList.toggle('seen', a > .5); r.classList.toggle('hot', army.lock > .05 || a >= 1); if (r.lastElementChild.textContent !== s) r.lastElementChild.textContent = s; } { const m = $('#magic'), s = blessed > 0 ? `Untouchable ${Math.ceil(blessed)} s` : freeTurbo > 0 ? `Free turbo ${Math.ceil(freeTurbo)} s` : 'Christmas magic'; m.classList.toggle('blessed', blessed > 0 || freeTurbo > 0); if (m.lastElementChild.textContent !== s) m.lastElementChild.textContent = s; } $('#magic').classList.toggle('low', magic < 20); pointer(); } }

/* ---------- the marker that points at the next chimney ---------- */
function pointer() {
  const el = $('#next'), c = goal(); el.hidden = mode !== 'fly'; if (el.hidden) return alarms.forEach(a => { a.hidden = true; }); const top = c === POLE ? ground(c.x, c.z) + 46 : c.top + 3;
  v.set(c.x, Math.max(top, 0), c.z).applyMatrix4(camera.matrixWorldInverse); const behind = v.z > -1, h = Math.tan(camera.fov * Math.PI / 360), k = Math.max(1, Math.abs(v.z));
  const lim = 1 - (W < 600 ? 200 : 270) / W; let x = v.x / (k * h * camera.aspect), y = v.y / (k * h); if (behind) { x = x >= 0 ? 2 : -2; y = 0; } const off = Math.abs(x) > lim; x = clamp(x, -lim, lim); y = clamp(y, -.1, .6);
  warnings();
  el.style.left = (x + 1) / 2 * W + 'px'; el.style.top = (1 - y) / 2 * H + 'px'; const d = flat(c) / KM; $('#next b').textContent = (off ? (x < 0 ? '◀ ' : '') : '▼ ') + (d < 10 ? d.toFixed(1) : Math.round(d)) + ' km' + (off && x > 0 ? ' ▶' : ''); $('#next span').textContent = c.name;
}
const alarms = [...document.querySelectorAll('.warn')];
function warnings() { const T = [...army.threats(), ...danger.threats(), ...air.threats(), ...odd.threats(), ...weather.threats()]; alarms.forEach((el, i) => { const w = T[i]; el.hidden = !w; if (!w) return; v.copy(w.p); v.y += 5; v.applyMatrix4(camera.matrixWorldInverse); const h = Math.tan(camera.fov * Math.PI / 360), k = Math.max(1, Math.abs(v.z)); let x = v.x / (k * h * camera.aspect), y = v.y / (k * h); if (v.z > -1) { x = x >= 0 ? 2 : -2; y = -.2; } el.style.left = (clamp(x, -.93, .93) + 1) / 2 * W + 'px'; el.style.top = (1 - clamp(y, -.3, .7)) / 2 * H + 'px'; el.classList.toggle('now', w.state === 'swoop'); }); }
const mark = (g, o, X, Y, k) => { if (o.type === 'cave' || o.type === 'bridge') return; const l = (o.type === 'front' ? 430 : 450) / KM * k, x = X(o.x), y = Y(o.z); if (o.type === 'mast') { for (const [a, b] of o.at) { g.fillStyle = '#06090b'; g.fillRect(X(a) - 2.5, Y(b) - 5, 5, 8); g.fillStyle = '#ff3018'; g.fillRect(X(a) - 1, Y(b) - 4, 2, 6); } return; }
  g.lineCap = 'butt'; g.beginPath(); g.moveTo(x - o.cx * l, y - o.cz * l); g.lineTo(x + o.cx * l, y + o.cz * l); if (o.type === 'front') { g.strokeStyle = '#06090b'; g.lineWidth = Math.max(6, 26 * k); g.stroke(); g.strokeStyle = '#4c5468'; g.lineWidth = Math.max(4, 26 * k - 3); g.stroke(); } else { g.strokeStyle = '#06090b'; g.lineWidth = 1.6; g.setLineDash([5, 3]); g.stroke(); g.setLineDash([]); } };
const cloud = (g, x, y, s) => { g.fillStyle = '#06141f'; for (const [a, b, r] of [[-.5, .1, .62], [.5, .1, .62], [0, -.25, .8]]) { g.beginPath(); g.arc(x + a * s, y + b * s, r * s + 1.5, 0, 7); g.fill(); } g.fillStyle = '#5c6480'; for (const [a, b, r] of [[-.5, .1, .62], [.5, .1, .62], [0, -.25, .8]]) { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, 7); g.fill(); } g.fillStyle = '#ffe15a'; g.beginPath(); g.moveTo(x + s * .2, y - s * .2); g.lineTo(x - s * .35, y + s * .55); g.lineTo(x, y + s * .5); g.lineTo(x - s * .2, y + s * 1.25); g.lineTo(x + s * .42, y + s * .3); g.lineTo(x + s * .05, y + s * .32); g.closePath(); g.fill(); };
const gift = (g, x, y, s) => { g.fillStyle = '#06141f'; g.fillRect(x - s / 2 - 2, y - s / 2 - 2, s + 4, s + 4); g.fillStyle = '#ff3018'; g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle = '#ffe15a'; g.fillRect(x - 1, y - s / 2, 2, s); if (s > 9) { g.fillRect(x - s / 2, y - s / 2, s, 3); g.fillRect(x - 4, y - s / 2 - 4, 3, 3); g.fillRect(x + 1, y - s / 2 - 4, 3, 3); } };
const tick = (g, x, y) => { g.lineWidth = 6; g.strokeStyle = '#06141f'; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 1, y + 5); g.lineTo(x + 7, y - 6); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#2fbf62'; g.stroke(); };

/* ---------- maps ---------- */
function locate() { const w = whereIs(pos.x, pos.z); $('#where').textContent = w.text; if (w.text !== here) { if (w.city && sayT <= 0) say(w.city === POLE ? 'North Pole. You are safe here' : w.city.name); else if (!w.city && !w.home) say(`You have left Finland. This is ${w.text}.`); here = w.text; } }
const arrow = (g, x, y, s) => { g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI / 2); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .7, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .7, s * .8); g.closePath(); g.lineWidth = 3; g.strokeStyle = '#06141f'; g.stroke(); g.fillStyle = '#ff3018'; g.fill(); g.restore(); };
const label = (g, s, x, y, px, al = 'left') => { g.font = `${px}px VT323, "Courier New", monospace`; g.textAlign = al; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#06141f'; g.strokeText(s, x, y); g.fillStyle = '#fff'; g.fillText(s, x, y); };
const fit = c => { const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'); if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } g.setTransform(r, 0, 0, r, 0, 0); g.imageSmoothingEnabled = false; return [g, w, h]; };
function drawMini() { const [g, w, h] = fit($('#mini')); if (!w) return; const span = 210, k = w / span, kx = pos.x / KM, kz = pos.z / KM; g.fillStyle = '#0b1a22'; g.fillRect(0, 0, w, h); g.drawImage(MAP.c, w / 2 + (MAP.x0 - kx) * k, h / 2 + (MAP.z0 - kz) * k, MAP.c.width * k, MAP.c.height * k);
  for (const c of CITIES) { const x = w / 2 + (c.x / KM - kx) * k, y = h / 2 + (c.z / KM - kz) * k; if (x < 0 || y < 0 || x > w || y > h) continue; const s = c.r > 90 ? 6 : 4; g.fillStyle = '#06141f'; g.fillRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2); g.fillStyle = '#ffcf5a'; g.fillRect(x - s / 2, y - s / 2, s, s); if (c.r >= 70) label(g, c.name, x + (x > w * .6 ? -6 : 6), y + 4, 16, x > w * .6 ? 'right' : 'left'); }
  for (const o of course.plan) mark(g, o, x => w / 2 + (x / KM - kx) * k, z => h / 2 + (z / KM - kz) * k, k);
  for (const p of PADS) { const x = w / 2 + (p.x / KM - kx) * k, y = h / 2 + (p.z / KM - kz) * k; if (x > 0 && y > 0 && x < w && y < h) { g.fillStyle = '#06090b'; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 2, 2); } }
  for (const o of [passages, weather, lights, ...stops, army, air, odd]) o.draw(g, x => w / 2 + (x / KM - kx) * k, z => h / 2 + (z / KM - kz) * k, k);
  for (const s of danger.storms) { const x = w / 2 + (s.p.x / KM - kx) * k, y = h / 2 + (s.p.z / KM - kz) * k; if (x > -12 && y > -12 && x < w + 12 && y < h + 12) cloud(g, x, y, 10); }
  for (const q of danger.witches) if (q.on) { g.fillStyle = '#ff5ad0'; g.fillRect(w / 2 + (q.p.x / KM - kx) * k - 2, h / 2 + (q.p.z / KM - kz) * k - 2, 5, 5); }
  for (const c of todo().length ? todo() : mode === 'fly' ? [POLE] : []) { let dx = (c.x / KM - kx) * k, dy = (c.z / KM - kz) * k; const m = Math.max(Math.abs(dx), Math.abs(dy)) / (w / 2 - 10); if (m > 1) { dx /= m; dy /= m; } gift(g, w / 2 + dx, h / 2 + dy, m > 1 ? 7 : 11); }
  arrow(g, w / 2, h / 2, 9); }
const VIEW = { x0: -375, z0: -870, w: 680, h: 1465 }; let mapK = 1;
function drawBig() { const [g, w] = fit($('#bigmap')), k = mapK = w / VIEW.w, X = x => (x / KM - VIEW.x0) * k, Y = z => (z / KM - VIEW.z0) * k; g.drawImage(MAP.c, (MAP.x0 - VIEW.x0) * k, (MAP.z0 - VIEW.z0) * k, MAP.c.width * k, MAP.c.height * k);
  const small = w < 330; for (const c of CITIES) { const s = c.r > 90 ? 8 : 5, x = X(c.x), y = Y(c.z); g.fillStyle = '#06141f'; g.fillRect(x - s / 2 - 1.5, y - s / 2 - 1.5, s + 3, s + 3); g.fillStyle = '#ffcf5a'; g.fillRect(x - s / 2, y - s / 2, s, s); if (small && c.r < 95 && !c.mark) continue; const L = x > w * .72; label(g, c.name, x + (L ? -8 : 8), y + 5, small ? 15 : 18, L ? 'right' : 'left'); }
  for (const o of course.plan) mark(g, o, X, Y, k);
  passages.draw(g, X, Y, k); weather.draw(g, X, Y, k); lights.draw(g, X, Y, k); for (const s of stops) s.draw(g, X, Y, k, true); army.draw(g, X, Y, k); air.draw(g, X, Y, k); odd.draw(g, X, Y, k);
  for (const s of danger.storms) cloud(g, X(s.p.x), Y(s.p.z), 9);
  for (const c of list) c.done ? tick(g, X(c.x), Y(c.z)) : gift(g, X(c.x), Y(c.z), 14);
  arrow(g, X(pos.x), Y(pos.z), 12); }
function openMap(v) { if (v && mode !== 'fly') return; $('#map').hidden = !v; if (v) { pause(false); keys.clear(); drawBig(); $('#closemap').focus(); } }
$('#maps').onclick = $('#mini').onclick = () => openMap(true); $('#closemap').onclick = () => { openMap(false); $('#closemap').blur(); };
$('#bigmap').onclick = e => { const b = $('#bigmap').getBoundingClientRect(); let x = ((e.clientX - b.x) / mapK + VIEW.x0) * KM, z = ((e.clientY - b.y) / mapK + VIEW.z0) * KM; const c = CITIES.find(c => Math.hypot(c.x - x, c.z - z) < 16 / mapK * KM); if (c) { x = c.x - Math.cos(yaw) * (c.r + 90); z = c.z + Math.sin(yaw) * (c.r + 90); } goTo(clamp(x, EDGE.x0 + 80, EDGE.x1 - 80), clamp(z, EDGE.z0 + 80, EDGE.z1 - 80)); openMap(false); };
document.fonts?.ready.then(() => { if (!$('#map').hidden) drawBig(); }); addEventListener('resize', () => { if (!$('#map').hidden) drawBig(); });

begin();
window.sleigh = { passages, plan, PADS, get pads() { return pads; }, weather, eye, range, get quiet() { return quiet; }, camera, hole: iceHole, fishing, stops, get stop() { return stop; }, get freeTurbo() { return freeTurbo; }, sauna, get blessed() { return blessed; }, get pace() { return pace; }, setPace, skip, chatter, lights, odd, beams, army, air, ending, heavens, get taken() { return taken; }, course, danger, gale, audio, begin, toss, repair, launch, fall, finish, get mode() { return mode; }, get magic() { return magic; }, set magic(x) { magic = x; }, get list() { return list; }, get thrown() { return thrown; }, get speed() { return speed; }, goTo, world, ground, whereIs, CITIES, set yaw(v) { yaw = v; }, step, draw, damage, hurt, TUNE, keys, pos, get state() { return { yaw, pitch, roll, speed }; }, hold: false };
let last = 0; requestAnimationFrame(function loop(n) { requestAnimationFrame(loop); const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; if (!window.sleigh.hold) { const still = paused || !$('#map').hidden; if (!still) step(dt); if (mode !== 'title' && !paused) audio.music(mode === 'won' ? 'won' : mode === 'dead' ? 'dead' : mode === 'stop' ? (stop.tense() ? 'home' : 'safe') : flat(POLE) < 420 ? 'safe' : list.length && !todo().length ? 'home' : 'explore', tension); draw(still ? 0 : dt); } });
$('#go').disabled = false; $('#go').textContent = 'Fly';
