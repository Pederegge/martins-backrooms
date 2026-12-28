// Filmene med kjempen inne i ruinbyen: når den får ferten av deg, og når den tramper på deg.
// Kameraet står stille i hvert bilde, og det er mørkt når du flyttes, se klipp.js.
import * as THREE from 'three';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { gap } from './smaatt.js';
import { Run } from './titanlop.js';

const DAY = evenLight([0.3, 0.29, 0.27], [0.4, 0.39, 0.36], [0.08, 0.07, 0.05]);
const FACE = 23;                          // så høyt er øynene dens
const [FAR, HIGH] = [25, 12.5];           // meter: så langt unna og så høyt oppe du ser ansiktet fra
const [TURNS, SEES, ROARS] = [0.9, 1.7, 2.3]; // sekunder: den stanser, øynene blir røde, og den brøler
const [LIFTED, FALLS, UP] = [8.5, 0.75, 1.45]; // meter over deg er foten, og sekundene den faller og løftes igjen
const DROP = 0.2;                         // så lenge bruker foten på å falle
const smooth = THREE.MathUtils.smoothstep;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const around = (n) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);

// Er det fritt mellom to steder nede på bakken?
const free = (bane, a, b) => {
  const many = Math.ceil(gap(a, b) / 0.7);
  for (let i = 0; i <= many; i++) {
    const [x, z] = [a.x + (b.x - a.x) * i / many, a.z + (b.z - a.z) * i / many];
    if (!bane.clearAt(x, z) || Math.abs(bane.groundAt(x, z) - bane.groundAt(b.x, b.z)) > 1.2) return false;
  }
  return true;
};

// Der du ser ansiktet dens fra når den står i at og har byttet sitt i head: et sted uten hus i veien.
function stage(titan, at, head) {
  const way = Math.atan2(head.x - at.x, head.z - at.z);
  const y = titan.bane.earth(at.x, at.z) + HIGH;
  for (const far of [FAR, 20, 16]) for (const a of [0, 0.35, -0.35, 0.7, -0.7]) {
    const p = { x: at.x + Math.sin(way + a) * far, y, z: at.z + Math.cos(way + a) * far };
    if (titan.bane.isInside(p.x, p.z) && titan.clear({ x: at.x, y: 10, z: at.z }, p) && titan.clear({ x: p.x, y: y - 2, z: p.z }, { x: at.x, y, z: at.z })) return p;
  }
  return null;
}

// Stedet kjempen kan stå og se deg fra, helst foran deg og et godt stykke unna.
export function lookout(titan, head, forward) {
  const ahead = Math.atan2(forward.x, forward.z);
  let [best, most] = [null, -Infinity];
  for (const a of around(24)) for (const far of [44, 38, 32, 27]) {
    const at = titan.roads.nearest(head.x + Math.sin(a) * far, head.z + Math.cos(a) * far);
    const long = at ? gap(at, head) : 0;
    if (long < 25 || long > 47 || !titan.clear(head, { x: at.x, y: FACE, z: at.z })) continue;
    const score = long - (stage(titan, at, head) ? 0 : 30) + 14 * Math.cos(Math.atan2(at.x - head.x, at.z - head.z) - ahead);
    if (score > most) [best, most] = [at, score];
  }
  return best;
}

// Figuren holdes i den stillingen filmen vil ha, og lyset fra øynene følger blikket.
function hold(f, delta, { feet, heading, look, roar = 0, run }) {
  const { titan } = f.city;
  titan.spot.copy(look);
  titan.figure.update(delta, { feet, heading, look, roar, tint: titan.tint, run });
  titan.shine(delta);
}

const NOTICE = [
  // Den står og snuser. Så snur den hodet mot deg, og øynene blir røde.
  { long: 4.4, go(f) {
    const { city: { titan }, spot, start, game } = f;
    const way = f.line = Math.atan2(start.x - spot.x, start.z - spot.z);
    titan.appear(spot.x, spot.z, way + 1);
    const from = stage(titan, spot, start) ?? { x: spot.x + Math.sin(way) * FAR, z: spot.z + Math.cos(way) * FAR };
    f.stand(from.x, from.z, spot, 0.3);
    f.raise(game.bane.earth(spot.x, spot.z) + HIGH);
    f.eyes = game.head.clone();
    f.away = new THREE.Vector3(spot.x + Math.sin(way + 1.3) * 30, 3, spot.z + Math.cos(way + 1.3) * 30);
    f.look = f.away.clone();
    titan.figure.reset();
    hold(f, 0, { feet: titan.feet, heading: way + 1, look: f.look });
  }, play(f, t, delta) {
    const { city: { titan }, line: way, game } = f;
    if (f.at(0.3)) { game.sound.from('pust', titan.figure.head.toArray(), { level: 2.4, rate: 0.5, reach: 30 }); f.think('The giant is hungry...', 1.7); }
    if (f.at(TURNS)) game.shudder?.(0.3, 300);
    f.look.lerpVectors(f.away, f.eyes, smooth(t, TURNS, TURNS + 0.5));
    if (f.at(SEES)) titan.state = 'jager'; // rødt lys, se shine
    if (f.at(ROARS)) { game.sound.from('titanbrol', titan.figure.head.toArray(), { level: 2.6, reach: 30 }); game.shudder?.(0.9, 900); f.think('...and you look yummy!', 2); }
    hold(f, delta, { feet: titan.feet, heading: way + 1 - 0.75 * smooth(t, TURNS, TURNS + 1.6), look: f.look, roar: smooth(t, ROARS, ROARS + 0.35) });
  } },
  // Bak deg selv, med den på vei mot deg oppe i gata.
  { long: 3.8, go(f) {
    const { city, spot, start, game: { bane }, line: way } = f;
    const { titan } = city;
    const near = around(20).flatMap((a) => [5, 4, 3].map((far) => ({ x: start.x + Math.sin(way + a) * far, z: start.z + Math.cos(way + a) * far, a, far })))
      .filter((p) => Math.cos(p.a) > 0.6 && free(bane, p, start)).sort((p, q) => q.far - p.far + 5 * (Math.abs(Math.abs(wrap(p.a)) - 0.4) - Math.abs(Math.abs(wrap(q.a)) - 0.4)))[0] ?? { x: start.x + Math.sin(way) * 2.5, z: start.z + Math.cos(way) * 2.5 };
    f.stand(near.x, near.z, spot, 0.24);
    f.raise(bane.groundAt(start.x, start.z) + 1.5);
    f.me = f.hero({ x: start.x, z: start.z, heading: way + Math.PI, light: DAY });
    const path = titan.roads.path(spot, start) ?? [spot, start];
    const stop = 14 / gap(spot, start); // så langt fra deg slutter veien
    const stretch = path.filter((p, i) => i % 4 === 3 && gap(p, spot) > 3 && gap(p, start) > 16);
    f.run = new Run({ way: [spot, ...stretch, { x: start.x + (spot.x - start.x) * stop, z: start.z + (spot.z - start.z) * stop }], stops: false, roads: titan.roads, topAt: (x, z) => bane.topAt(x, z), onLand: (at) => city.step(at, false, false) });
    titan.figure.reset();
    f.prey = new THREE.Vector3(start.x, bane.groundAt(start.x, start.z) + 0.8, start.z);
    f.stride(0);
  }, play(f, t, delta) {
    const { me, game, line: way } = f;
    if (!f.run.done && t > 0.5) f.run.update(delta);
    f.stride(delta, 1 - smooth(t, 1, 1.8));
    if (f.at(0.5)) f.think('RUN! Hide\nunder a roof!', 2.6);
    if (!me) return;
    // Du ser opp på den, skvetter, og løper.
    const gone = Math.max(0, t - 1.5);
    const turned = smooth(t, 1, 1.5);
    me.chimp.heading = way + Math.PI * (1 - turned);
    Object.assign(me.chimp, { x: f.start.x + Math.sin(way + 0.5) * 2.4 * gone, z: f.start.z + Math.cos(way + 0.5) * 2.4 * gone });
    me.y = game.bane.groundAt(me.chimp.x, me.chimp.z);
    me.to = turned < 0.5 ? game.quest.chapter.titan.figure.head : null;
    me.pose(delta, { moving: gone > 0, high: gone ? 0.08 * Math.abs(Math.sin(t * 9)) : 0.25 * Math.max(0, Math.sin((t - 0.7) * 9)) * (t > 0.7 && t < 1.05 ? 1 : 0), mood: 'horror' });
  } },
];

export class NoticeFilm extends Cuts {
  constructor(game, city, spot, done) {
    super(game, NOTICE, done, { clear: true });
    Object.assign(this, { city, spot });
    city.sheathe();
    game.sound.prepare?.('titanbrol', 'pust');
  }

  get mood() { return { tension: 0.9, hunted: true }; }

  stride(delta, roar = 1) {
    const { feet, heading, pose } = this.run;
    hold(this, delta, { feet, heading, look: this.prey, roar, run: pose });
  }

  finish() { this.city.titan.hide(); super.finish(); }
}

// Der du ser trampet fra: fritt fram til deg, og helst fra siden av kjempen.
function side(f, distances) {
  const { game: { bane }, city: { titan }, spot, turn } = f;
  return around(24).flatMap((a) => distances.map((far) => ({ x: spot.x + Math.sin(turn + a) * far, z: spot.z + Math.cos(turn + a) * far, score: far + 3 * Math.abs(Math.sin(a)) })))
    .filter((p) => bane.street(p.x, p.z) && !bane.covered(p.x, p.z) && titan.clear({ x: spot.x, y: spot.y + 0.4, z: spot.z }, { x: p.x, y: spot.y + 1.3, z: p.z }) && free(bane, p, spot)).sort((p, q) => q.score - p.score)[0];
}

const STOMP = [
  // Hele kjempen, med foten løftet over deg.
  { long: 2.1, go(f) {
    const { city: { titan }, spot, turn, game } = f;
    // Helst litt på skrått bak deg, så du ser ansiktet dens.
    const at = around(24).flatMap((a) => [19, 15].map((far) => ({ x: spot.x + Math.sin(turn + a) * far, z: spot.z + Math.cos(turn + a) * far, score: Math.cos(a - 0.6) + far / 40 })))
      .filter((p) => game.bane.isInside(p.x, p.z) && titan.clear({ x: spot.x, y: spot.y + 1, z: spot.z }, { x: p.x, y: spot.y + HIGH - 5, z: p.z })).sort((p, q) => q.score - p.score)[0] ?? { x: spot.x + Math.sin(turn) * 15, z: spot.z + Math.cos(turn) * 15 };
    f.stand(at.x, at.z, spot, 0.1);
    f.raise(spot.y + HIGH - 5);
    f.me = f.hero({ x: spot.x, z: spot.z, y: spot.y, heading: turn + Math.PI, light: DAY });
    titan.state = 'jager';
    titan.figure.reset();
    f.foot(0, LIFTED);
  }, play(f, t, delta) {
    if (f.at(0.5)) f.game.sound.from('titanloft', [f.spot.x, 8, f.spot.z], { level: 1.6, reach: 14 });
    f.foot(delta, LIFTED, smooth(t, 0.4, 0.8));
    f.cower(delta, t);
  } },
  // Helt nær deg. Så kommer foten.
  { long: 2.7, go(f) {
    const { spot, turn } = f;
    const at = side(f, [6.4, 5.6, 4.8, 4]) ?? { x: spot.x + Math.sin(turn) * 7, z: spot.z + Math.cos(turn) * 7 };
    f.stand(at.x, at.z, spot, 0.05);
    f.raise(spot.y + 1.3);
    f.me = f.hero({ x: spot.x, z: spot.z, y: spot.y, heading: Math.atan2(at.x - spot.x, at.z - spot.z) + 0.4, light: DAY });
    f.foot(0, LIFTED);
  }, play(f, t, delta) {
    const { me, spot, city, game } = f;
    const down = THREE.MathUtils.clamp((t - FALLS) / DROP, 0, 1) ** 2;
    f.foot(delta, t < UP ? LIFTED * (1 - down) : 4.5 * smooth(t, UP, UP + 0.7));
    if (f.at(FALLS + DROP)) {
      city.step(spot, true, false);
      game.flat('smell', 0.9);
      if (me) me.chimp.root.scale.set(1.5 * me.size, 0.1 * me.size, 1.5 * me.size); // flat som en pannekake
    }
    if (t < FALLS + DROP) f.cower(delta, t + 2);
    if (f.at(UP + 0.2)) f.think('Ouch!', 1);
  } },
];

export class StompFilm extends Cuts {
  // spot er stedet foten kom ned. short viser bare det siste bildet.
  constructor(game, city, spot, { short = false } = {}, done) {
    super(game, short ? STOMP.slice(1) : STOMP, done);
    const { feet, heading, at } = city.titan;
    Object.assign(this, { city, spot: spot.clone(), turn: heading, side: gap(feet.L, spot) < gap(feet.R, spot) ? 'L' : 'R', feet: { L: feet.L.clone(), R: feet.R.clone() }, stood: at });
    city.sheathe();
  }

  get mood() { return { tension: 1, hunted: true }; }

  foot(delta, high, roar = 0) {
    const { feet, side: s, spot, turn } = this;
    feet[s].copy(spot).y += high;
    (this.eyes ??= spot.clone()).copy(spot).y += 0.6;
    hold(this, delta, { feet, heading: turn, look: this.eyes, roar });
  }

  // Du ser opp og holder hendene over hodet.
  cower(delta, t) {
    const { me, city } = this;
    if (!me) return;
    me.to = city.titan.figure.head;
    const hand = (s) => me.at(0.32 * s, 1.1 + 0.04 * Math.sin(t * 17 + s), 0.12);
    me.pose(delta, { high: 0.02 * Math.abs(Math.sin(t * 19)), hands: t > 0.8 ? { L: hand(1), R: hand(-1) } : null, mood: 'horror' });
  }
}
