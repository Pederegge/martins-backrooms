// Porten i vannet åpner seg langt borte. Så ser du deg selv fra siden: en liten ape som svømmer alt den kan, og det svære dyret rett bak.
// Kameraet er så langt unna at begge er med. Etterpå er du tilbake der du var, og dyret er like langt unna som før.
import * as THREE from 'three';
import { CELL, SEA } from './bane.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';

const BLUE = evenLight([0.26, 0.4, 0.48], [0.4, 0.6, 0.68], [0.1, 0.2, 0.22]);
const [OPENS, SIDE, SWIMS] = [0.9, 10.5, 2.6];   // når porten åpner seg, hvor langt unna du ser flukten fra, og meter i sekundet
const [SNOUT, BEHIND, GAINS] = [1.9, 2.9, 0.12];  // fra halsen til munnen i forhold til størrelsen, så langt bak deg er munnen, og så mye tar den igjen i sekundet
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

const shots = (dive) => [
  { long: 3.8, go(f) {
    const { bane } = f.game;
    const door = bane.things.find((t) => t.type === 'portal');
    const at = f.gate = { x: (door.x + 0.5) * CELL, z: (door.y + 0.5) * CELL };
    const want = Math.atan2(f.start.x - at.x, f.start.z - at.z);
    const spot = [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2].flatMap((turn) => [11, 8, 5.5].map((far) => [far - Math.abs(turn), at.x + Math.sin(want + turn) * far, at.z + Math.cos(want + turn) * far])).filter(([, x, z]) => bane.isInside(x, z) && !bane.wallsBetween(x, z, at.x, at.z)).sort((p, q) => q[0] - p[0])[0];
    f.stand(spot?.[1] ?? at.x, spot?.[2] ?? at.z + 6, at, 0.04);
    f.raise(bane.groundAt(at.x, at.z) - SEA + 2.4);
  }, play(f, t) {
    if (f.at(OPENS)) { dive.openGate(); f.hear('port', { ...f.gate, y: -SEA + 1.5 }, 1.6, 20); f.game.shudder?.(0.5, 700); }
    if (f.at(1.5)) f.think('The gate is open!', 2);
  } },
  { long: 5.4, go(f) {
    const { game } = f;
    const { bane, eel } = game;
    // Den veien der det er lengst fritt vann, og med plass til kameraet på siden.
    const { x, z } = f.start;
    const free = (a, most) => { let n = 0; while (n < most && bane.isInside(x + Math.sin(a) * (n + 1), z + Math.cos(a) * (n + 1))) n++; return n; };
    // Så mange steder veien går gjennom stein eller vrak, og så mange steder noe står foran deg i bildet. Dyret er stort og begynner langt bak deg.
    const low = Math.min(-5, game.head.y);
    const hits = (px, pz, r) => Boolean(bane.massive?.touches(px, low + 0.5, pz, r));
    const count = (n, at) => { let sum = 0; for (let i = 0; i < n; i++) if (at(i)) sum++; return sum; };
    const spots = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).flatMap((a) => {
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      const rocks = count(24, (i) => hits(x + sx * (i - 12), z + sz * (i - 12), 1.5));
      const room = free(a, 14) + 0.5 * free(a + Math.PI, 8);
      return [1, -1].map((side) => {
        const out = Math.min(SIDE, free(a + (side * Math.PI) / 2, 11));
        const [ex, ez] = [x + sx * 3.5 + side * sz * out, z + sz * 3.5 - side * sx * out];
        // Tre blikk fra kameraet: bak deg, på deg og foran deg.
        const hidden = [-5, 2, 9].reduce((sum, to) => sum + count(8, (i) => hits(ex + (x + sx * to - ex) * (i / 9), ez + (z + sz * to - ez) * (i / 9), 0.5)), 0);
        return { a, side, out, score: room + out - 2 * rocks - 4 * hidden - (hits(ex, ez, 1.5) ? 20 : 0) };
      });
    });
    const { a: way, side, out: far } = spots.sort((p, q) => q.score - p.score)[0];
    f.heading = way;
    f.deep = low;
    f.at0 = (along, out = 0) => ({ x: x + Math.sin(way) * along + Math.sin(way + (side * Math.PI) / 2) * out, z: z + Math.cos(way) * along + Math.cos(way + (side * Math.PI) / 2) * out });
    f.me = f.hero({ ...f.at0(0), y: f.deep, heading: way, light: BLUE });
    const eye = f.at0(3.5, far);
    f.stand(eye.x, eye.z, f.at0(3), 0);
    f.raise(f.deep + 0.5);
    if (eel?.big) f.beast = { at: eel.at.clone(), turn: eel.turn, tilt: eel.tilt, track: eel.track.map((p) => p.clone()), gape: eel.gape, state: eel.state };
  }, play(f, t, delta) {
    const { game: { eel }, me } = f;
    const along = SWIMS * t - 3;
    if (me) {
      Object.assign(me.chimp, f.at0(along));
      const stroke = t * 7;
      const hand = (s) => me.at(s * (0.5 - 0.15 * Math.cos(stroke)), 0.62 + 0.42 * Math.sin(stroke), 0.45 + 0.3 * Math.cos(stroke)); // begge armene samtidig, som i brystsvømming
      me.to = V(...Object.values(f.at0(along + 9)).flatMap((v, i) => (i ? [f.deep + 0.6, v] : [v])));
      me.pose(delta, { high: 0.08 * Math.sin(stroke), spin: 0.95, hands: { L: hand(1), R: hand(-1) }, mood: 'horror' });
    }
    if (f.beast) {
      const { x, z } = f.at0(along - SNOUT * eel.kind.size - BEHIND + GAINS * t);
      eel.at.set(x, f.deep + 0.5, z);
      Object.assign(eel, { turn: f.heading, tilt: 0, gape: 0.35 + 0.45 * smooth(Math.sin(t * 2.6), 0, 1) });
      eel.wave += delta * 3.2;
      eel.root.visible = true;
      eel.straight();
      eel.lay();
    }
    if (f.at(0.5)) { f.game.sound.once('bobler'); f.think('SWIM! It is\nright behind you!', 2.6); }
    if (f.at(1.6)) { eel?.voice?.once?.('dyp', 1.2, undefined, 0.5); f.game.shudder?.(0.7, 900); }
  }, end(f) {
    const { eel } = f.game;
    if (!f.beast) return;
    const { at, track, ...rest } = f.beast;
    eel.at.copy(at);
    Object.assign(eel, rest, { track });
    eel.lay();
    f.beast = null;
  } },
];

export class SeaGateFilm extends Cuts {
  // dive er det som skjer i havet, se hav.js. done kalles i mørket.
  constructor(game, dive, done) { super(game, shots(dive), done, { clear: true }); this.dive = dive; }

  get mood() { return { tension: 1, hunted: true }; }
}

// Kalles i stedet for dive.openGate() når porten skal åpne seg. Filmen vises én gang, og etterpå svømmer du videre der du var.
export function showGate(dive) {
  const { game, quest } = dive;
  if (dive.shown || quest.finale || game.trip) { dive.openGate(); return; }
  dive.shown = true;
  quest.finale = new SeaGateFilm(game, dive, () => {
    dive.openGate(); // også når filmen ble hoppet over
    const { travelled } = game;
    game.travelled = false; // ellers falt du ned i havet en gang til
    game.arrive(true);
    game.travelled = travelled;
  });
}
