// Nærbildene i filmene: ett ansikt som forandrer seg mens du ser på. Hvordan bildene velges, står i .claude/agents/filmfotograf.md.
// Det du får se, er at en av dem skjønner noe og så velger noe. Øynene flytter seg først, så kommer uttrykket.
import * as THREE from 'three';

const FACE = 0.7;                       // midten av ansiktet, i meter over bakken på en ape i vanlig størrelse
const LENS = 46;                        // på skjerm ser bildet smalere enn ellers, i grader. I brillene er det avstanden som teller
const PROFILE = 0.8;                    // så langt bort fra deg kan den snu seg uten at du mister ansiktet, i radianer
const CLOSER = 0.8;                     // i brillene ser du mye rundt ansiktet, så der er du nærmere
const rad = THREE.MathUtils.degToRad;

// Lys fra én kant, så ansiktet får en lys og en mørk side. from er veien lyset kommer fra, i radianer rundt på kartet.
export const keyed = (from, key, fill, top = [0, 0, 0]) => ({ at: (x, y, z, nx, ny, nz) => {
  const hit = Math.max(0, nx * Math.sin(from) + nz * Math.cos(from));
  return new Float32Array(10).map((_, i) => (i < 3 ? fill[i] + key[i] * hit + top[i] * (0.5 + 0.5 * ny) : 0));
} });

// Setter øynene foran ansiktet til h. far er avstanden i begynnelsen og på slutten, turn er grader ut fra der den ser, high er meter over eller under ansiktet,
// og side er hvor fort bildet glir til siden, i meter i sekundet.
export function near(f, h, long, { far: [from, to = from], turn = 20, high = 0, side = 0 }) {
  h.pose(0);
  if (f.game.inVR) [from, to] = [from * CLOSER, to * CLOSER];
  if (typeof turn === 'function') turn = turn(f);
  const face = h.at(0, FACE, 0.1);
  const way = h.chimp.heading + rad(turn);
  const [s, c] = [Math.sin(way), Math.cos(way)];
  const aside = (side * long) / 2; // midt i bildet er du rett foran
  f.stand(face.x + from * s - aside * c, face.z + from * c + aside * s, { x: face.x - aside * c, z: face.z + aside * s }, -Math.atan2(high, from));
  f.raise(face.y + high);
  f.moves(side, 0, (from - to) / long);
}

// Et nikk ved sekundet when: så mye synker blikket, i meter.
export const nods = (t, when, deep = 0.45) => deep * Math.exp(-(((t - when - 0.15) / 0.13) ** 2));

// Det den gjør nå. beats er [sekund, { mood, to, closed, roll, nod, high, hands }], og det som ikke nevnes, er som før. to og hands kan være funksjoner av filmen.
function now(beats, t) {
  const all = {};
  for (const [when, what] of beats) if (t >= when) Object.assign(all, what);
  return all;
}

// Det den ser på, men aldri så langt til siden at du ser bakhodet. Øynene går først, så du skjønner hvor det er.
export function facing({ game: { head } }, h, to) {
  if (!to) return null;
  const { x, z } = h.at(0, FACE, 0);
  const you = Math.atan2(head.x - x, head.z - z);
  const off = Math.atan2(to.x - x, to.z - z) - you;
  const less = Math.atan2(Math.sin(off), Math.cos(off));
  if (Math.abs(less) < PROFILE) return to;
  const [way, far] = [you + Math.sign(less) * PROFILE, Math.hypot(to.x - x, to.z - z)];
  return new THREE.Vector3(x + far * Math.sin(way), to.y, z + far * Math.cos(way));
}

export function act(f, h, beats, t, delta, more = {}) {
  const { to, closed = false, hands, ...rest } = now(beats, t);
  h.to = facing(f, h, typeof to === 'function' ? to(f) : to);
  h.chimp.closed = closed;
  h.pose(delta, { high: 0.008 * Math.sin(1.7 * t), ...rest, hands: hands?.(h, t) ?? null, ...more });
}

// Et helt bilde. who(f) lager figuren, eller finner den blant dem den har laget. pose(f, h, t, delta) kan overta stillingen.
export const portrait = ({ long, who, beats, lens = LENS, go, play, end, more, ...how }) => ({ long, lens, go(f) {
  const h = f.star = who(f);
  if (h) { near(f, h, long, how); f.watch = () => h.at(0, FACE, 0.05); }
  go?.(f);
}, play(f, t, delta) {
  if (f.star) act(f, f.star, beats, t, delta, more?.(f, t));
  play?.(f, t, delta);
}, end(f) { end?.(f); f.star = null; } });
