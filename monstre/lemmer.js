// Stedene på kroppen som betyr noe: armene faller av, og halsen og hjertet er der det gjør mest.
// Det er ikke noe blod. Det som faller av, løser seg opp i lys, akkurat som hodene.
import * as THREE from 'three';
import { spotOf, weaponOf } from './duell.js';

const NEAR = 0.24;          // så nær midten av et sted må siktet være på skjermen, i meter for en figur i vanlig størrelse
const TOUGH = 2;            // så mange vanlige treff tåler en arm. Et tungt slag, eller et der det lyser, tar den med en gang
export const STUMP = 0.001; // så liten er en arm som er borte
export const HARM = { hals: 1.5, hjerte: 1.5 }; // så mye mer gjør et treff der, også når det ikke lyser

const [a, b, c, d] = Array.from({ length: 4 }, () => new THREE.Vector3());

// Bossene, bamsene og de som følger egne regler, beholder armene.
const loses = (m) => Boolean(m.figure?.bones.OverarmL && m.figure.bones.OverarmR) && m.kind.health < 10 && !m.kind.title && !m.kind.rots && !m.kind.chains;
const gone = (m, side) => Boolean(m.lost?.[side]);

// Stedene den har igjen. De som ikke er blant monstrene, har ingen.
export function partsOf(m) {
  if (!m.figure?.bones.Hode || m.kind.health >= 10) return [];
  return [...(loses(m) ? ['L', 'R'].filter((s) => !gone(m, s)).map((s) => `arm${s}`) : []), 'hals', 'hjerte'];
}

// Hvor stedet er akkurat nå. Svarer med ingenting når den ikke har det.
export function spotFor(m, part, out) {
  const { bones } = m.figure;
  if (part === 'hjerte') return spotOf(m, out);
  if (part === 'hals') {
    if (!bones.Hode) return null;
    bones.Hode.getWorldPosition(out);
    return bones.Bryst ? out.lerp(bones.Bryst.getWorldPosition(b), 0.18) : out;
  }
  const side = part.at(-1);
  const [upper, lower] = [bones[`Overarm${side}`], bones[`Underarm${side}`]];
  if (!upper || !lower || gone(m, side)) return null;
  return upper.getWorldPosition(out).lerp(lower.getWorldPosition(b), 0.55);
}

// Hvilket sted slaget traff. På skjermen er det dit du sikter, og i brillene er det dit bladet går.
export function partHit(m, sword, camera, screen) {
  let best = null;
  let near = NEAR * m.kind.size;
  if (screen) { camera.getWorldPosition(c); camera.getWorldDirection(d); }
  for (const part of partsOf(m)) {
    if (!spotFor(m, part, a)) continue;
    const off = screen ? a.sub(c).addScaledVector(d, -a.dot(d)).length() : 1.3 * sword.distance(a);
    if (off < near) { near = off; best = part; }
  }
  return best;
}

// Er det nok til å ta armen?
export function worn(m, side, sure) {
  if (!loses(m) || gone(m, side)) return false;
  m.sore ??= {};
  m.sore[side] = (m.sore[side] ?? 0) + (sure ? TOUGH : 1);
  return m.sore[side] >= TOUGH;
}

// Holder den våpenet sitt i den hånden?
export const holdsIn = (m, side) => Boolean(m.armed) && weaponOf(m)?.bone === `Hånd${side}`;

// Med en arm mindre bruker den lengre tid på å ta sats.
export const slower = (m) => 1 + 0.3 * (Number(gone(m, 'L')) + Number(gone(m, 'R')));

export function lose(m, side) { (m.lost ??= {})[side] = true; hide(m); }
export function whole(m) {
  if (m.lost) for (const side of 'LR') m.figure?.bones[`Overarm${side}`]?.scale.setScalar(1);
  m.lost = m.sore = null;
}

// Alt i armen samles i skulderen, som når hodet er borte. Kalles etter at bevegelsen har stilt knoklene.
export function hide(m) {
  if (m.lost) for (const side of 'LR') if (m.lost[side]) m.figure.bones[`Overarm${side}`]?.scale.setScalar(STUMP);
}

// Over nett: 1 for venstre og 2 for høyre.
export const lossOf = (m) => Number(gone(m, 'L')) + 2 * Number(gone(m, 'R'));
