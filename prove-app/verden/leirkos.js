// Det man kan gjøre sammen rundt bålet i leiren: sitte på stokkene, grille på pinne, drikke av kokosnøtt og tromme så apene danser.
// Det er det samme som på toppen, se toppleker.js, men her er det åpent for alle fra start. Tingene tegnes sammen med resten av leiren.
import { gap } from './smaatt.js';
import { TopPlay } from './toppleker.js';
import { cup, drum, jar } from './toppkrok.js';
import { FIRE, ground } from './villmark.js';

const { cos, sin } = Math;
const NEAR = 9;       // så langt fra bålet gjelder det
const HEARS = 11;     // så langt unna danser apene til trommene
const DANCE = 3.2;    // sekunder apene danser for hvert slag
const LIVELY = 0.25;  // så mye må det trommes før noen danser

export const LOGS = [[73.4, 80, 1.75], [78.7, 80, -1.75], [76, 76.7, 0]]; // stokkene rundt bålet: midten og hvilken vei de ligger
const TABLE = { x: 72.4, z: 81.7, high: 0.42 };                           // stubben med noe å drikke
const at = (x, z, up = 0) => ({ x, z, y: ground.at(x, z) + up });

const DRUMS = [[0.75, 0.46, 0.26, 0.55], [0.96, 0.4, 0.21, 0.74], [1.14, 0.34, 0.17, 1]].map(([a, high, r, rate]) => ({ ...at(FIRE.x + cos(a) * 2.9, FIRE.z + sin(a) * 2.9, high), high, r, rate }));
const JARS = [[74.7, 81.7], [77.7, 77.2]].map(([x, z]) => ({ x, z, h: ground.at(x, z) }));
const CUPS = [0, 1, 2].map((i) => ({ ...at(TABLE.x, TABLE.z, TABLE.high + 0.05), x: TABLE.x + 0.17 * cos(i * 2.1), z: TABLE.z + 0.17 * sin(i * 2.1), taste: i }));
const SITS = LOGS.flatMap(([x, z, a]) => [-0.45, 0.45].map((k) => ({ ...at(x, z, 0.42), x: x + cos(a) * k, z: z - sin(a) * k, to: FIRE })));

// Legger tingene i haugene leiren tegnes med.
export function cosyCamp(wood, bark) {
  for (const d of DRUMS) drum(wood, bark, d);
  for (const j of JARS) jar(wood, bark, j);
  const y = ground.at(TABLE.x, TABLE.z);
  bark.tube([TABLE.x, y - 0.1, TABLE.z], [TABLE.x, y + TABLE.high - 0.02, TABLE.z], 0.34, [1, 0.92, 0.8], 14, 0.3);
  wood.tube([TABLE.x, y + TABLE.high - 0.03, TABLE.z], [TABLE.x, y + TABLE.high, TABLE.z], 0.29, [1.9, 1.5, 1], 14);
  for (const c of CUPS) cup(wood, [c.x, c.y - 0.035, c.z], c.taste);
}

export class CampPlay extends TopPlay {
  constructor(chapter) {
    super(chapter, {
      topic: 'leir', parent: chapter.group, wood: chapter.bane.scenery.mats.wood, fire: { x: FIRE.x, z: FIRE.z }, drumming: 'Drum and they dance!',
      SITS, JARS, CUPS, DRUMS, RACKS: [], BELL: null, HEARTHS: [{ ...at(FIRE.x, FIRE.z, 0.12), flame: 0.85 }],
    });
  }

  get on() {
    const { chapter, game } = this;
    return !this.top.open && !chapter.story && !game.trip && !chapter.hut.on && !chapter.tag.on && !chapter.race.on && gap(game.head, FIRE) < NEAR;
  }

  get day() { return null; } // vennene har sin egen dag på toppen

  // Sitter en av de andre apene der?
  taken(s) { return super.taken(s) || this.chapter.tag.bots.some((b) => gap(b, s) < 0.55); }

  beat() {
    if (this.heat < LIVELY) return;
    for (const b of this.chapter.tag.bots) if (!b.tied && !(b.pause > 0) && !b.plan?.busy && b.act?.name !== 'dance' && gap(b, FIRE) < HEARS) b.stop('dance', DANCE + Math.random());
  }

  agree() {} // døgnet her nede er det gongen som bestemmer
}
