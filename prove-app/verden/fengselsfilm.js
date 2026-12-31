// Åpningen i ruinbyen: romvesenene har stengt en kjempe inne her. Den har sultet så lenge at den bare er bein, og den slår på porten for å komme ut.
// Det er alt du trenger å vite: får dere opp porten, kommer dere bort. Hva som er på utsiden, ser du først når du er der, se portfilm.js.
import * as THREE from 'three';
import { WALL } from './ruinby.js';
import { Cuts } from './klipp.js';
import { keyed, portrait } from './naerbilde.js';

const GATE = 32;                          // midten av porten
const [REACH, HITS] = [1.8, 21];          // hver hånd treffer så langt til siden for midten, og så høyt oppe
const DUST = keyed(2.4, [0.5, 0.42, 0.32], [0.17, 0.17, 0.19], [0.13, 0.12, 0.12]);
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// Kjempen foran porten. Hånda trekkes tilbake og slås i muren ved hvert av sekundene i slams.
function stands(f, slams, see = null) {
  const { city } = f;
  const top = (x, z) => city.bane.topAt(x, z);
  Object.assign(f, { slams, see, hits: 0, side: 'R', feet: { L: V(30, top(30, 41.6), 41.6), R: V(34, top(34, 43), 43) } });
  city.titan.figure.reset();
  city.titan.figure.root.visible = true;
  pounds(f, 0, 0);
}

function pounds(f, t, delta, roar = 0) {
  const { city, slams } = f;
  while (f.hits < slams.length && t > slams[f.hits]) { f.hits++; city.slam(GATE + (f.side === 'R' ? REACH : -REACH), 1.2); f.side = f.side === 'R' ? 'L' : 'R'; }
  const near = (slams[f.hits] ?? Infinity) - t;
  const since = t - (slams[f.hits - 1] ?? -9);
  const hitting = near < 0.8;
  const much = hitting ? (1 - smooth(near, 0.02, 0.8)) ** 2 : 1 - smooth(since, 0.25, 0.9);
  const side = hitting ? f.side : f.side === 'R' ? 'L' : 'R'; // under slaget er det hånden på vei inn som teller, og etterpå den som traff
  city.titan.figure.update(delta, { feet: f.feet, heading: Math.PI, look: f.see ?? V(GATE, 22, WALL.z1 - 30), roar, reach: { side, at: V(GATE + (side === 'R' ? REACH : -REACH), HITS, WALL.z1 + 0.6), much, hold: 0.7 } });
}

const SHOTS = [
  // Nede fra gata, bak ryggen på den. Bildet stiger mens den slår.
  { long: 5.6, still: true, go(f) {
    f.stand(31, 68, { x: 32, z: 36 }, 0.2);
    f.raise(7);
    f.moves(-0.1, 0.55, 0.5);
    stands(f, [1.5, 3.1, 4.6]);
  }, play(f, t, delta) {
    pounds(f, t, delta);
    if (f.at(0.9)) f.think('They locked up a giant.', 2.8);
  } },
  // Ansiktet dens. Den puster tungt, og så brøler den.
  { long: 4.6, still: true, go(f) {
    stands(f, []);
    const { head } = f.city.titan.figure;
    f.stand(head.x + 8.5, head.z - 1, head, 0.12);
    f.raise(head.y - 1.4);
    f.moves(-0.25, 0, 0.35);
    f.see = V(head.x + 6, head.y - 9, head.z - 14);
  }, play(f, t, delta) {
    const { head } = f.city.titan.figure;
    if (f.at(0.3)) f.game.sound.from('pust', head.toArray(), { level: 2.4, rate: 0.5, reach: 30 });
    if (f.at(0.6)) f.think('So hungry he is\nonly bones.', 2.4);
    if (f.at(2.9)) { f.game.sound.from('titanbrol', head.toArray(), { level: 2.4, reach: 26 }); f.game.shudder?.(0.8, 900); }
    pounds(f, t, delta, smooth(t, 2.9, 3.2));
  } },
  // Du, langt der nede. Bakken rister, og du skjønner hva du må gjøre.
  portrait({ long: 3.4, far: [1.15, 0.85], turn: 20, who(f) {
    f.city.titan.hide();
    const { x, z } = f.start;
    return f.hero({ x, z, heading: Math.atan2(GATE - x, WALL.z1 - z), light: DUST });
  }, beats: [
    [0, { mood: 'scared', to: (f) => V(GATE, 20, WALL.z1).lerp(f.star.at(0, 3.4, 6), 0.5) }],
    [0.9, { mood: 'horror' }],
    [1.7, { to: (f) => f.star.at(0.3, 0.9, 6) }],
    [2, { mood: 'brave' }],
  ], play(f) { for (const s of [0.8, 2.4]) if (f.at(s)) f.city.slam(GATE + REACH, 0.8); } }),
  // Porten, nede fra bakken. Den gir etter litt for hvert slag.
  { long: 4.6, still: true, go(f) {
    stands(f, [1.2, 3]);
    f.stand(GATE + 5, 53, { x: GATE - 0.6, z: 37 }, 0.3);
    f.raise(f.city.bane.groundAt(GATE + 5, 53) + 1);
    f.moves(-0.15, 0, 0.3);
  }, play(f, t, delta) {
    pounds(f, t, delta);
    if (f.at(0.7)) f.think('Open that gate,\nand we get out!', 2.9);
  } },
];

export class PrisonFilm extends Cuts {
  constructor(game, city, { dark = false } = {}) {
    super(game, SHOTS, () => { game.arrive(true); city.filmed(); }, { clear: !dark });
    this.city = city;
    city.titan.hide();
    city.sheathe();
    game.sound.prepare?.('titanbrol', 'pust');
  }

  get mood() { return { tension: 0.9, hunted: false }; }

  dispose() { if (this.over) return; super.dispose(); this.city.titan.hide(); }
}
