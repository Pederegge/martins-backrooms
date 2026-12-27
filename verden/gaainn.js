// Første gang du går inn i portalen Kiki ble dratt gjennom, ser du deg selv utenfra i noen sekunder: den blå apen løper fram, ser inn i lyset
// og hopper etter henne. Så er du tilbake i egne øyne, og turen gjennom portalen begynner. Se klipp.js og helt.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Cuts } from './klipp.js';

const LONG = 4.8;
const [FROM, STOPS, RUNS] = [2.7, 1.15, 0.9];  // meter foran porten den kommer fra og stopper, og sekundene det tar
const [LEAPS, GONE] = [3.5, 0.55];            // når den hopper, og så lenge hoppet varer
const [AWAY, HIGH] = [3.6, 1.05];              // der du ser det fra
const smooth = THREE.MathUtils.smoothstep;

const leap = (gate, out) => ({ long: LONG, go(f) {
  const { bane } = f.game;
  const spot = (far) => ({ x: gate.x + far * out.x, z: gate.z + far * out.z });
  Object.assign(f, { gate, spot, me: f.hero({ ...spot(FROM), heading: Math.atan2(-out.x, -out.z) }) });
  // På skrå bakfra, på den siden der det er plass.
  const way = Math.atan2(out.x, out.z);
  const look = spot(0.7);
  const edges = [-0.85, 0, 0.85].map((s) => ({ x: gate.x + 0.35 * out.x + s * out.z, z: gate.z + 0.35 * out.z - s * out.x })); // hele porten skal synes
  for (const turn of [0.8, -0.8, 0.62, -0.62, 0.46, -0.46, 0.32, -0.32, 0.2]) {
    const at = { x: gate.x + Math.sin(way + turn) * AWAY, z: gate.z + Math.cos(way + turn) * AWAY };
    if (turn !== 0.2 && (!bane.isInside(at.x, at.z) || edges.some((e) => bane.wallsBetween(at.x, at.z, e.x, e.z)))) continue;
    f.stand(at.x, at.z, look, 0);
    break;
  }
  f.raise(gate.y + HIGH);
}, play(f, t, delta) {
  const { me, game } = f;
  if (!me) return;
  const ran = smooth(t, 0, RUNS);
  const jump = Math.min(1, Math.max(0, (t - LEAPS) / GONE));
  const far = FROM + (STOPS - FROM) * ran - (STOPS + 0.2) * jump;
  Object.assign(me.chimp, f.spot(far));
  me.chimp.root.visible = jump < 1;
  me.chimp.root.scale.setScalar(1 - 0.6 * smooth(jump, 0.6, 1));
  me.to = new THREE.Vector3(gate.x, gate.y + 1.2, gate.z);
  const reach = smooth(t, RUNS + 0.3, RUNS + 0.8) * (1 - smooth(t, LEAPS - 0.5, LEAPS - 0.2)); // den strekker en hånd mot lyset
  const crouch = smooth(t, LEAPS - 0.35, LEAPS - 0.05) * (1 - jump);
  const hand = (s) => (jump ? me.at(0.3 * s, 0.95, 0.5) : me.at(s * (0.32 - 0.12 * (s > 0 ? reach : 0)), 0.12 + 0.65 * (s > 0 ? reach : 0), 0.25 + 0.3 * (s > 0 ? reach : 0)));
  me.pose(delta, { high: 0.75 * Math.sin(Math.PI * Math.min(1, jump * 0.75)) - 0.1 * crouch, moving: ran < 1, hands: ran < 1 ? null : { L: hand(1), R: hand(-1) }, mood: 'brave' });
  if (f.at(0.7)) f.think('They took Kiki!\nWe must save her!', 2.4);
  if (f.at(LEAPS)) f.hear('sjimp-rop', gate, 1.2, 6);
  if (f.at(LEAPS + GONE)) { f.hear('loft', gate, 1.2, 6); game.spark?.(new THREE.Vector3(gate.x + 0.2 * out.x, gate.y + 1.3, gate.z + 0.2 * out.z), 40); }
} });

// Svarer ja hvis filmen tar over. Når den er slutt, er det portalen sin tur.
export function leapsIn(quest, portal) {
  const { game, seized } = quest;
  if (!seized || seized.leapt || quest.watched.has('inn') || portal.to !== 'havet') return false;
  seized.leapt = true;
  quest.watched.add('inn');
  const gate = seized.gate.clone();
  quest.finale = new Cuts(game, [leap(gate, seized.out)], () => {
    game.trip = null;
    game.startTrip('kart', portal);
  }, { clear: true });
  return true;
}
