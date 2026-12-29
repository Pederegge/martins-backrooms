// Du er løftet opp fra toppen av trærne, og ser deg selv utenfra i noen sekunder: den blå apen spreller oppover i strålen over kronene
// og blir borte i skipet. Så ser du det langt fra, helt stille, før skipet skyter av gårde, og filmen går videre inne i det, se intro.js. Bygger på klipp.js og helt.js.
import * as THREE from 'three';
import { FilmSound } from './filmspraak.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { HIGH } from './ufo.js';
import { inBeam } from './ufojakt.js';
import { chatter } from './venneprat.js';

const [INSIDE, CUT] = [4.4, 2.7];       // sekunder: den er inne i skipet, og bildet byttes fra nært til vidt
const [SHUT, LEAVES, LONG] = [2.5, 4.1, 6.2]; // i det vide bildet: strålen slukkes, skipet drar, og filmen er slutt. Musikken går hele veien
const HEARD = 0.35;                     // lyden av at det drar, kommer litt etter, for det er langt unna
const [ASIDE, ABOVE] = [6.2, 3.4];       // så langt unna og så høyt over dekket du ser det fra
const VAST = { x: 13, z: 19, high: 2.6, up: 0.24 }; // og i det vide bildet, der apen er bitte liten under skipet
const BIG = 1.7;                        // litt større enn ekte, så man ser hva som skjer
const smooth = THREE.MathUtils.smoothstep;

// Den blå apen på vei opp. s er sekunder siden strålen tok den, og svaret er hvor høyt den er.
function hoist(f, raid, base, s, delta) {
  const { me } = f;
  const up = Math.min(1, s / INSIDE);
  const y = 2 + (raid.up + HIGH - base - 3) * up ** 1.5;
  if (!me) return y;
  const { spot } = raid;
  me.chimp.root.visible = up < 1;
  Object.assign(me.chimp, { x: spot.x + 0.25 * Math.sin(s * 1.3), z: spot.y + 0.25 * Math.cos(s * 1.7), heading: f.faces + 0.55 * Math.sin(s * 2.1) });
  // Du kaver alt du kan: armene hver sin vei, kroppen kaster på seg, og rykk for å komme løs.
  // Magen er der den er, så du ser at det er en som kjemper, og ikke noe som ruller rundt.
  const w = s * 11;
  const jerk = Math.sin(s * 5.2) ** 3;
  const hand = (side) => me.at(side * (0.58 + 0.12 * Math.cos(w * 0.7 + side)), 0.82 + 0.5 * Math.sin(w + 1.6 * side), 0.12 + 0.28 * Math.cos(w + 1.6 * side));
  me.pose(delta, { high: y + 0.12 * jerk, roll: 0.22 * Math.sin(s * 7.3), spin: 0.2 * Math.sin(s * 2.3) + 0.12 * jerk, hands: { L: hand(1), R: hand(-1) }, mood: 'horror' });
  // Beina sparker etter tur, langt ut.
  const { bones } = me.chimp.figure;
  for (const side of [1, -1]) {
    const name = side > 0 ? 'L' : 'R';
    bones[`Lår${name}`]?.rotateX(0.75 * Math.sin(w * 0.9 + (side > 0 ? 0 : Math.PI)));
    bones[`Legg${name}`]?.rotateX(0.5 + 0.5 * Math.sin(w * 0.9 + (side > 0 ? 1 : 1 + Math.PI)));
  }
  return y;
}

function appear(f, { spot }, base, size) {
  f.me = f.hero({ x: spot.x, z: spot.y, y: base, heading: 2.4, legs: true, light: evenLight([0.3, 0.62, 0.5], [0.3, 0.6, 0.5], [0.1, 0.12, 0.12]) });
  if (f.me) inBeam(f.me.chimp);
  f.me?.chimp.root.scale.setScalar(size);
}

// raid er det som tok deg, se ufojakt.js, og base høyden på dekket du sto på. Først nært, så du ser at det er deg.
const lifted = (raid, base) => ({ long: CUT, go(f) {
  const { spot } = raid;
  f.audio = new FilmSound(f.game.sound);
  appear(f, raid, base, BIG);
  f.faces = Math.atan2(0.86, 0.5); // ansiktet er mot deg
  f.stand(spot.x + ASIDE * 0.86, spot.y + ASIDE * 0.5, { x: spot.x, z: spot.y }, 0.1);
  f.raise(base + ABOVE);
}, play(f, t, delta) {
  const { game } = f;
  const y = hoist(f, raid, base, t, delta);
  if (!game.inVR) game.camera.rotation.x += (Math.atan2(y - ABOVE, ASIDE) * 0.8 - game.camera.rotation.x) * Math.min(1, delta * 2.5);
  if (f.at(0.5)) chatter(game, 'deg', 'hjelp');
  f.audio.update(delta, { drone: 0.6 });
  raid.ufo.update(40 + t, { spot: raid.spot, ground: base, come: 1, beam: 0.7, head: game.head, up: raid.up });
  raid.lay(0.7);
} });

// Så langt unna: skipet, skogen, og en liten prikk i strålen. Lyset slukkes, og ingenting skjer. Så drar det.
const vanish = (raid, base) => ({ long: LONG, go(f) {
  const { spot } = raid;
  appear(f, raid, base, BIG);
  f.faces = Math.atan2(VAST.x, VAST.z);
  f.stand(spot.x + VAST.x, spot.y + VAST.z, { x: spot.x, z: spot.y }, VAST.up);
  f.raise(base + VAST.high);
}, play(f, t, delta) {
  const { audio, game } = f;
  hoist(f, raid, base, CUT + t, delta);
  if (f.at(SHUT + 0.6)) audio.beat(1);
  if (f.at(LEAVES + HEARD)) { audio.brass(0.8); game.sound?.once('avgang'); game.shudder?.(0.7, 600); }
  audio.update(delta, { drone: 0.6 - 0.25 * smooth(t, SHUT - 0.35, SHUT) + 0.5 * smooth(t, LEAVES - 1, LEAVES) }); // lavere når lyset slukkes, men aldri helt borte
  const beam = 0.7 * (1 - smooth(t, SHUT - 0.35, SHUT));
  raid.ufo.update(40 + CUT + t, { spot: raid.spot, ground: base, come: 1, beam, head: game.head, up: raid.up, away: smooth(t, LEAVES, LEAVES + 1.9) ** 3 });
  raid.lay(beam);
} });

class TakenFilm extends Cuts {
  constructor(raid, base, done) {
    super(raid.game, [lifted(raid, base), vanish(raid, base)], done); // vises levende. Opptaket i opptak/hentet.webm er fra før du kavet slik
    this.raid = raid;
  }

  get mood() { return this.raid.mood; } // den samme musikken som da dere ble tatt

  dispose() { super.dispose(); this.audio?.dispose(); }
}

export function seenTaken(raid, base, done) {
  raid.quiet();
  const { game } = raid;
  game.quest.finale = new TakenFilm(raid, base, done);
}
