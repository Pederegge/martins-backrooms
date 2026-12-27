// Du er løftet opp fra toppen av trærne, og ser deg selv utenfra i noen sekunder: den blå apen spreller oppover i strålen over kronene
// og blir borte i skipet. Så skyter skipet av gårde, og filmen går videre inne i det, se intro.js. Bygger på klipp.js og helt.js.
import * as THREE from 'three';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { HIGH } from './ufo.js';
import { inBeam } from './ufojakt.js';
import { chatter } from './venneprat.js';

const [INSIDE, SHUT, LEAVES, LONG] = [3.4, 3.9, 4.3, 6]; // sekunder: den er inne, strålen slukkes, skipet drar, og bildet er slutt
const [ASIDE, ABOVE] = [12, 5.5];       // så langt unna og så høyt over dekket du ser det fra
const BIG = 1.7;                        // litt større enn ekte, så man ser hva som skjer
const smooth = THREE.MathUtils.smoothstep;

// raid er det som tok deg, se ufojakt.js, og base høyden på dekket du sto på.
const lifted = (raid, base) => ({ long: LONG, go(f) {
  const { spot } = raid;
  f.me = f.hero({ x: spot.x, z: spot.y, y: base, heading: 2.4, light: evenLight([0.3, 0.62, 0.5], [0.3, 0.6, 0.5], [0.1, 0.12, 0.12]) });
  if (f.me) inBeam(f.me.chimp);
  f.me?.chimp.root.scale.setScalar(BIG);
  f.stand(spot.x + ASIDE * 0.86, spot.y + ASIDE * 0.5, { x: spot.x, z: spot.y }, 0.1);
  f.raise(base + ABOVE);
}, play(f, t, delta) {
  const { me, game } = f;
  const { spot, ufo } = raid;
  const up = Math.min(1, t / INSIDE);
  const top = raid.up + HIGH - base; // så høyt over deg er skipet
  const y = 2 + (top - 3) * up ** 1.5;
  if (me) {
    me.chimp.root.visible = up < 1;
    Object.assign(me.chimp, { x: spot.x + 0.25 * Math.sin(t * 1.3), z: spot.y + 0.25 * Math.cos(t * 1.7), heading: 2.4 + 0.9 * t });
    const w = t * 7;
    const hand = (s) => me.at(s * (0.42 + 0.1 * Math.sin(w * 0.7 + s)), 0.95 + 0.3 * Math.sin(w + 1.6 * s), 0.25);
    me.pose(delta, { high: y, roll: 0.35 * Math.sin(t * 2.1), spin: 0.3 * Math.sin(t * 1.4), hands: { L: hand(1), R: hand(-1) }, mood: 'horror' });
  }
  if (!game.inVR) game.camera.rotation.x += (Math.atan2(Math.min(y, top - 3) - ABOVE, ASIDE) * 0.8 - game.camera.rotation.x) * Math.min(1, delta * 2.5);
  if (f.at(0.5)) chatter(game, 'deg', 'hjelp');
  if (f.at(SHUT)) game.sound.once('avgang');
  const beam = 0.7 * (1 - smooth(t, INSIDE, SHUT));
  ufo.update(40 + t, { spot, ground: base, come: 1, beam, head: game.head, up: raid.up, away: smooth(t, LEAVES, LEAVES + 1.9) ** 3 });
  raid.lay(beam);
} });

export function seenTaken(raid, base, done) {
  raid.quiet();
  const { game } = raid;
  game.quest.finale = new Cuts(game, [lifted(raid, base)], done);
}
