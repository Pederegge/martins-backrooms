// De to filmene i havet, sett utenfra. Først dyret som har den siste perlen og blir sint. Og når du har tatt perlen:
// porten åpner seg, dyret våkner, og du svømmer rett mot kameraet med det like bak deg.
// Etter den siste filmen er du vendt mot porten, med dyret bak deg, så du vet hvor du skal.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';

const BLUE = evenLight([0.26, 0.4, 0.48], [0.4, 0.6, 0.68], [0.1, 0.2, 0.22]);
const SNOUT = 1.9;                    // fra halsen til munnen i forhold til størrelsen
const SWIMS = 1.7;                    // meter i sekundet når du flykter
const FRONT = [2.3, 1.5];             // så langt foran deg er kameraet i begynnelsen og på slutten
const BITES = [2.3, 4.2];             // sekunder: den glefser
const FLIGHT = [30, 46];              // så langt fra porten begynner du flukten, i meter
const V = (...a) => new THREE.Vector3(...a);
const { smoothstep: smooth, lerp: mix } = THREE.MathUtils;

// En rett vei gjennom åpent vann der du er. Dyret er stort, så den går dit det er færrest steiner.
// at0(fram, ut) er et sted på veien, målt fra deg.
function lane(f) {
  const { bane, head } = f.game;
  const { x, z } = f.start;
  const low = f.deep = Math.max(3.2 - bane.deepAt(x, z), Math.min(-5, head.y));
  const inside = (px, pz) => bane.isInside(px, pz);
  const hits = (px, pz, r) => Boolean(bane.massive?.touches(px, low + 0.5, pz, r));
  const best = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).map((way) => {
    const [sx, sz] = [Math.sin(way), Math.cos(way)];
    let score = 0;
    for (let k = -16; k <= 9; k++) {
      const [px, pz] = [x + sx * k, z + sz * k];
      if (k > -7 && !inside(px, pz)) score -= 3;
      if (hits(px, pz, k < 6 ? 1.7 : 1)) score -= k > -7 ? 4 : 1;
    }
    return { way, score };
  }).reduce((p, q) => (q.score > p.score ? q : p));
  const way = f.heading = best.way;
  f.at0 = (along, out = 0) => ({ x: x + Math.sin(way) * along + Math.cos(way) * out, z: z + Math.cos(way) * along - Math.sin(way) * out });
}

// Under vann, også når du lå i overflaten da filmen begynte. clears er det som ellers står i veien for bildet.
export function submerge(f, ...clears) {
  f.game.water.under = true;
  f.hidden = [];
  f.game.world.group.traverse((o) => { if (clears.includes(o.name) && o.visible) f.hidden.push(o); });
  for (const o of f.hidden) o.visible = false;
}

// Et sted i vannet der du ser hele porten, med god plass til fjellet rundt. Porten er på bunnen av gropa, og sidene der er bratte.
export function seesGate(f, at, want = 0) {
  const { bane } = f.game;
  const low = -bane.deepAt(at.x, at.z);
  const door = V(at.x, low + 3, at.z);
  let best = null;
  for (let k = 0; k < 24; k++) for (const far of [8.5, 7.5, 6.5]) for (const up of [2.6, 4]) {
    const turn = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 12;
    const eye = V(at.x + Math.sin(want + turn) * far, low + up, at.z + Math.cos(want + turn) * far);
    if (!bane.isInside(eye.x, eye.z) || eye.y < 1 - bane.deepAt(eye.x, eye.z) || bane.massive?.touches(eye.x, eye.y, eye.z, 1.2)) continue;
    const near = door.clone().lerp(eye, 2.4 / far); // selve porten skal ikke telle med
    if (bane.massive && !bane.massive.sees(eye, near)) continue;
    const worth = far - 3 * Math.abs(Math.sin(want + turn)) - (Math.cos(want + turn) < 0 ? 6 : 0) - 0.4 * up;
    if (!best || worth > best.worth) best = { eye, worth };
  }
  const { x, y, z } = best?.eye ?? V(at.x, low + 2.6, at.z + 6);
  f.stand(x, z, at, 0.05);
  f.raise(y);
}

export function emerge(f) { for (const o of f.hidden ?? []) o.visible = true; f.hidden = []; }

// Filmen låner dyret. Alt settes tilbake når filmen er over.
function borrow(f) {
  const { eel } = f.game;
  if (!eel?.big || f.beast) return;
  const { turn, tilt, gape, state, woken, mad, lit } = eel;
  f.beast = { at: eel.at.clone(), track: eel.track.map((p) => p.clone()), rest: { turn, tilt, gape, state, woken, mad, lit } };
}

function giveBack(f) {
  const { eel } = f.game;
  if (!f.beast) return;
  eel.at.copy(f.beast.at);
  Object.assign(eel, f.beast.rest, { track: f.beast.track });
  eel.lay();
  eel.paint(0);
  f.beast = null;
}

// Munnen er i { x, z }, og kroppen ligger rett bak. look er hvor langt hodet er snudd, i radianer.
function beast(f, delta, mouth, { y = f.deep, turn = f.heading, look = 0, tilt = 0, gape = 0, woken = 0, mad = 0, wave = 2.4 }) {
  if (!f.beast) return;
  const { eel } = f.game;
  const far = SNOUT * eel.kind.size;
  eel.at.set(mouth.x - Math.sin(turn) * far, y, mouth.z - Math.cos(turn) * far);
  Object.assign(eel, { turn, tilt });
  eel.straight();
  Object.assign(eel, { turn: turn + look, gape, woken, mad });
  eel.time += delta;
  eel.wave += delta * wave;
  eel.lay();
  eel.mad = 0.35 * mad; // øynene er røde, men huden skal synes
  eel.paint(delta);
  eel.figure.uniforms.uAura.value.set(0.012 + 0.03 * mad, 0.034, 0.042);
  for (const { mesh } of eel.fine) if (!mesh.userData.gone) mesh.visible = true;
  eel.root.visible = true;
  eel.figure.update(0, f.game.head);
}

const roar = (f, loud = 1.3, pitch = 0.5) => { f.game.eel?.voice?.once?.('dyp', loud, undefined, pitch); f.game.shudder?.(0.8, 900); };

// --- Dyret som har den siste perlen ---

const ANGRY = [
  // Et lys i mørket. Så ser du hva det henger på.
  { long: 4.6, go(f) {
    lane(f);
    submerge(f, 'maneter', 'sverm', 'sover');
    borrow(f);
    const eye = f.at0(6.5, 3.4);
    f.stand(eye.x, eye.z, f.at0(-2), 0);
    f.raise(f.deep + 0.2);
  }, play(f, t, delta) {
    beast(f, delta, f.at0(mix(-6.5, -2.4, smooth(t, 0, 4.4))), { look: 0.1 * Math.sin(t * 0.8), gape: 0.08 });
    if (f.at(1)) f.think('It has the last pearl!', 2.8);
  }, end: emerge },
  // Den ser deg.
  { long: 4.4, go(f) {
    submerge(f, 'maneter', 'sverm', 'sover');
    const eye = f.at0(5.6, 0.7);
    f.stand(eye.x, eye.z, f.at0(-3), 0);
    f.raise(f.deep - 0.1);
  }, play(f, t, delta) {
    const angry = smooth(t, 0.9, 1.7);
    beast(f, delta, f.at0(mix(-3.4, -1.6, smooth(t, 0.8, 4.2))), { look: 0.5 * (1 - smooth(t, 0.2, 1)), gape: 0.05 + 0.95 * angry * (0.8 + 0.2 * Math.sin(t * 5)), woken: angry, mad: angry, wave: 2 + 4 * angry });
    if (f.at(1)) roar(f, 1.5);
    if (f.at(1.7)) f.think('It is angry!\nGrab the pearl!', 2.4);
  }, end(f) { emerge(f); giveBack(f); } },
];

export class AngryFilm extends Cuts {
  constructor(game, done) { super(game, ANGRY, done, { clear: true }); }

  get mood() { return { tension: 0.8, hunted: false }; }

  dispose() { super.dispose(); giveBack(this); }
}

// --- Porten åpner seg, og jakten begynner ---

const HUNT = [
  { long: 4.2, go(f) {
    const { gate: at } = f;
    lane(f);
    submerge(f, 'tang');
    seesGate(f, at, Math.atan2(f.start.x - at.x, f.start.z - at.z));
  }, play(f, t) {
    if (f.at(0.3)) { f.hear('porttung', { ...f.gate, y: f.low + 3 }, 1.5, 20); f.game.shudder?.(0.4, 600); }
    if (f.at(1.3)) { f.dive.openGate(); f.hear('port', { ...f.gate, y: f.low + 1.5 }, 1.6, 20); f.game.shudder?.(0.6, 700); }
    if (f.at(1.7)) f.think('The gate is open!', 2.1);
  }, end: emerge },
  // Lyset er borte, og den er rasende.
  { long: 3, go(f) {
    submerge(f, 'maneter', 'sverm', 'sover');
    borrow(f);
    const eye = f.at0(5.6, -0.6);
    f.stand(eye.x, eye.z, f.at0(-3), 0);
    f.raise(f.deep - 0.2);
  }, play(f, t, delta) {
    const angry = smooth(t, 0.5, 1.1);
    beast(f, delta, f.at0(mix(-4, 0.6, smooth(t, 0.9, 3) ** 2)), { look: -0.6 * (1 - smooth(t, 0.1, 0.7)), gape: angry * (0.85 + 0.15 * Math.sin(t * 7)), woken: 0.3 + 0.7 * angry, mad: 1, wave: 3 + 5 * angry });
    if (f.at(0.5)) roar(f, 1.6);
    if (f.at(0.7)) f.think('It wants the pearl back!', 2);
  }, end: emerge },
  // Du kråler for livet rett mot kameraet, og det rygger foran deg. Bak deg glefser den, to ganger, og bommer så vidt.
  { long: 5.4, still: true, lens: 58, go(f) {
    submerge(f, 'maneter', 'sverm', 'sover');
    f.me = f.hero({ ...f.at0(-7), y: f.deep, heading: f.heading, light: BLUE });
    const eye = f.at0(-7 + FRONT[0], 0.12);
    f.stand(eye.x, eye.z, f.at0(-7, 0.12), 0);
    f.raise(f.deep + 0.42);
    f.moves(0, 0, -(SWIMS + (FRONT[1] - FRONT[0]) / 5.4));
  }, play(f, t, delta) {
    const { me } = f;
    const along = -7 + SWIMS * t;
    const bite = Math.max(...BITES.map((b) => Math.exp(-(((t - b) / 0.2) ** 2)))); // kjevene slår sammen rett bak føttene dine
    if (me) {
      const jolt = Math.max(...BITES.map((b) => smooth(t, b - 0.05, b + 0.1) * (1 - smooth(t, b + 0.1, b + 0.6))));
      Object.assign(me.chimp, f.at0(along + 0.18 * jolt, 0.07 * Math.sin(t * 5)));
      const stroke = t * 11;
      const hand = (s) => { const a = stroke + (s > 0 ? 0 : Math.PI); return me.at(s * (0.34 + 0.08 * Math.cos(a)), 0.75 + 0.42 * Math.sin(a), 0.35 + 0.42 * Math.cos(a)); }; // annenhver arm, så fort den kan
      const back = BITES.some((b) => t > b + 0.15 && t < b + 0.75);
      me.to = back ? me.at(2.4, 0.8, 0.6) : V(f.game.head.x, f.game.head.y + 0.2, f.game.head.z);
      me.pose(delta, { high: 0.07 * Math.sin(stroke), roll: 0.16 * Math.sin(stroke), spin: 0.75, hands: { L: hand(1), R: hand(-1) }, mood: 'horror' });
    }
    const gap = mix(4.6, 2.6, smooth(t, 0, 2)) - 1.35 * Math.max(...BITES.map((b) => smooth(t, b - 0.5, b) * (1 - smooth(t, b, b + 0.7))));
    beast(f, delta, f.at0(along - gap, -0.15), { y: f.deep + 0.35, gape: (0.7 + 0.3 * smooth(t, 0.4, 1.6)) * (1 - 0.85 * bite), tilt: 0.05 * Math.sin(t * 4), woken: 1, mad: 1, wave: 7 });
    if (f.at(0.4)) { f.game.sound.once('bobler'); f.think('SWIM!', 1.6); }
    if (f.at(0.9)) roar(f, 1.5, 0.6);
    for (const b of BITES) if (f.at(b)) { f.game.eel?.voice?.once?.('glefs', 1.5, undefined, 0.7); f.game.shudder?.(1, 260); }
    if (f.at(3)) f.game.sound.once('bobler');
  }, end(f) { emerge(f); giveBack(f); } },
];

export class SeaGateFilm extends Cuts {
  // dive er det som skjer i havet, se hav.js. done kalles i mørket.
  constructor(game, dive, done) {
    super(game, HUNT, done, { clear: true });
    const door = game.bane.things.find((t) => t.type === 'portal');
    Object.assign(this, { dive, gate: { x: (door.x + 0.5) * CELL, z: (door.y + 0.5) * CELL } });
    this.low = -game.bane.deepAt(this.gate.x, this.gate.z);
  }

  get mood() { return { tension: 1, hunted: true }; }

  dispose() { super.dispose(); giveBack(this); }

  // Der flukten begynner: så langt unna at den blir spennende, og med fri vei og fri sikt til porten.
  begins() {
    const { gate, start, game: { eel, bane, head } } = this;
    const high = (x, z) => Math.max(3 - bane.deepAt(x, z), Math.min(-3, head.y));
    const [from, to] = [V(), V(gate.x, this.low + 3, gate.z)];
    const fits = (x, z) => {
      const far = Math.hypot(x - gate.x, z - gate.z);
      const y = high(x, z);
      return far > FLIGHT[0] && far < FLIGHT[1] && !bane.massive?.touches(x, y, z, 1.5) && eel.clear(from.set(x, y, z), gate.x, gate.z) && (!bane.massive || bane.massive.sees(from, to));
    };
    if (!eel?.big) return null;
    if (fits(start.x, start.z)) return { ...start, y: high(start.x, start.z) };
    let best = null;
    for (let x = 1; x < 64; x += CELL) for (let z = 1; z < 64; z += CELL) {
      const off = Math.hypot(x - start.x, z - start.z);
      if (eel.inWater(x, z) && !(best && best.off <= off) && fits(x, z)) best = { x, y: high(x, z), z, off };
    }
    return best;
  }
}

// Filmen vises én gang. show svarer usant når det ikke passer.
function show(dive, name, make) {
  const { game, quest } = dive;
  dive.films ??= new Set();
  if (dive.films.has(name) || quest.finale || game.trip) return false;
  dive.films.add(name);
  quest.finale = make((then) => {
    then();
    const { travelled } = game;
    game.travelled = false; // ellers falt du ned i havet en gang til
    game.arrive(true);
    game.travelled = travelled;
  });
  return true;
}

// Du har de to på bunnen, og den siste henger foran munnen på dyret.
export const showAngry = (dive, then) => show(dive, 'sint', (back) => new AngryFilm(dive.game, () => back(then)));

// Du har alle perlene. Kommer filmen ikke, åpnes porten likevel.
export const showGate = (dive, then) => show(dive, 'port', (back) => {
  const { game } = dive;
  const film = new SeaGateFilm(game, dive, () => back(() => {
    dive.openGate(); // også når filmen ble hoppet over
    const at = film.begins();
    if (at) { film.stand(at.x, at.z, film.gate, 0); film.raise(at.y); }
    then();
  }));
  return film;
});
