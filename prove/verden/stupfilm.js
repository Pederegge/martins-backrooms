// Første gang du kommer til havet: portalen åpner seg i løse lufta over det åpne vannet, og Ace ruller ut. Den henger der akkurat lenge nok til å se ned.
// Så faller den ut av bildet, og du er i dine egne øyne, på vei ned. Fallet er plunge i spill.js. Se klipp.js og helt.js.
import * as THREE from 'three';
import { cloudLook, DROP } from './dypet.js';
import * as look from './flater.js';
import { Cuts } from './klipp.js';
import { keyed } from './naerbilde.js';
import { roll } from './smaatt.js';

const BEHIND = 2.6;                      // så langt bak deg er portalen
const OUT = [1.9, 2.2];                   // vidt bilde: når den kommer ut, og sekundene til den er stille
const [ROLLS, STOPS, DOWN, BACK, FALLS] = [0, 1.3, 2.1, 3.2, 4.1]; // nært bilde: den ruller, stopper, ser ned, ser på deg, og faller
const CUTS = 0.6;                         // så langt har den rullet når det klippes
const CLOSER = 0.66;
const [G, PUFFS] = [9.8, 14];
const { smoothstep: smooth, clamp } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);

const MOONWARD = Math.atan2(look.MOON[0], look.MOON[2]); // veien til månen. Begge bildene ser den veien, så havet har lys på seg

// Et sted i lufta, målt fra der du faller: til høyre for Ace, opp fra der du begynner, og fram. way er veien Ace ruller.
function sets(f, way) {
  const { x, z } = f.start;
  const [s, c] = [Math.sin(way), Math.cos(way)];
  const top = f.game.bane.groundAt(x, z) + DROP;
  f.heading = way;
  f.spot = (right, up, ahead) => V(x - right * c + ahead * s, top + up, z + right * s + ahead * c);
}

// Noen lave skyer under deg, så du kjenner høyden. De er i månelys til portalen åpner seg, og da får de nærmeste farge av den.
function clouds(f) {
  f.near = [];
  const list = Array.from({ length: PUFFS }, (_, i) => {
    const [a, r] = [i * 2.4, 3 + 9 * roll(i + 0.2)];
    const at = f.spot(Math.cos(a) * r, -4 - 3.5 * roll(i + 0.5), -BEHIND + Math.sin(a) * r);
    f.near.push(Math.exp(-((r / 6) ** 2)));
    return { place: [at.x, at.y, at.z, roll(i)], size: [5.5, 1.7], tint: [0, 0, 0, 0] };
  });
  f.puffs = look.billboards(list, cloudLook());
  f.puffs.renderOrder = 5; // bak portalen, men over havet
  f.game.world.group.add(f.puffs);
  opens(f, 0);
}

// Hvor åpen portalen er, og hvor mye av lyset som når skyene.
function opens(f, much) {
  f.door.open = much;
  const { tint } = f.puffs.geometry.attributes;
  f.near.forEach((n, i) => { const g = 0.8 * n * much; tint.setXYZ(i, 0.09 + 0.1 * g, 0.12 + 0.42 * g, 0.16 + 0.24 * g); });
  tint.needsUpdate = true;
}

function sweep(f) {
  f.puffs?.removeFromParent();
  f.puffs?.geometry.dispose();
  f.puffs?.material.dispose();
  f.puffs = null;
}

// Portalen, skyene og Ace, med grønt lys i ryggen og månelys forfra.
function comes(f) {
  const gate = f.spot(0, -0.5, -BEHIND);
  f.door = f.doorway({ x: gate.x, y: gate.y, z: gate.z, colour: 'gronn' });
  f.door.group.traverse((o) => { if (o.material === f.door.mats.pool) o.visible = false; }); // her er det ikke noe gulv å skinne på
  clouds(f);
  const at = f.spot(0, 0, 0);
  f.ace = f.hero({ x: at.x, y: at.y, z: at.z, heading: f.heading, light: keyed(f.heading + 0.7, [0.5, 0.6, 0.72], [0.1, 0.22, 0.2], [0.2, 0.34, 0.32]) });
}

// Øynene. I brillene ser du mye rundt det du ser på, så der er du nærmere.
function eye(f, right, up, ahead, to, tilt) {
  if (f.game.inVR) [right, up, ahead] = [right * CLOSER, up * CLOSER, ahead * CLOSER];
  const at = f.spot(right, up, ahead);
  f.stand(at.x, at.z, f.spot(...to), tilt);
  f.raise(at.y);
}

// Ruller fram fra portalen. u er hvor langt den har kommet, og turns er hvor mange ganger den går rundt.
function rolls(f, delta, u, turns, more = {}) {
  const { ace } = f;
  const go = 1 - (1 - u) ** 2;
  const at = f.spot(0, 0, -BEHIND * (1 - go));
  Object.assign(ace.chimp, { x: at.x, z: at.z });
  ace.chimp.root.visible = u > 0;
  const curl = 1 - smooth(u, 0.7, 1);
  const hand = (side) => ace.at(side * (0.62 - 0.3 * curl), 0.75 - 0.2 * curl, 0.15 + 0.2 * curl);
  ace.pose(delta, { high: 0.5 * Math.sin(Math.PI * u), spin: 2 * Math.PI * turns * go, hands: { L: hand(1), R: hand(-1) }, mood: 'horror', ...more });
}

const FILM = [
  // Bare hav og himmel. Så åpner den seg, og noe lite kommer ut.
  { long: 3.6, lens: 58, go(f) {
    sets(f, MOONWARD + Math.PI / 2);
    comes(f);
    f.ace.chimp.root.visible = false;
    eye(f, -9.5, -2.2, 0.6, [0, 0, -0.9], 0.1);
    f.moves(0, 0, 0.45);
  }, play(f, t, delta) {
    opens(f, smooth(t, 0.8, 1.5));
    if (f.at(0.8)) f.hear('port', f.game.head, 0.9, 8);
    if (f.at(OUT[0] - 0.1)) f.hear('sjimp-rop', f.game.head, 0.8, 8);
    if (f.at(OUT[0])) f.game.shudder?.(0.4, 200);
    if (f.at(OUT[0] + 0.05)) f.game.spark?.(f.spot(0, 0.7, -BEHIND + 0.2), 30);
    rolls(f, delta, clamp((t - OUT[0]) / OUT[1], 0, 1), 2);
  }, end: sweep },
  // Den stopper midt i lufta. Den skjønner det litt etter deg.
  { long: 5.6, lens: 50, go(f) {
    sets(f, MOONWARD + Math.PI);
    comes(f);
    opens(f, 1);
    eye(f, 0.7, 0.5, 2.7, [0, 0.4, 0], 0.03);
  }, play(f, t, delta) {
    const { ace } = f;
    opens(f, 1 - smooth(t, FALLS + 0.3, FALLS + 1));
    if (t < STOPS) { rolls(f, delta, CUTS + (1 - CUTS) * clamp((t - ROLLS) / (STOPS - ROLLS), 0, 1), 2); return; }
    const fell = Math.max(0, t - FALLS);
    const down = smooth(t, DOWN, DOWN + 0.35) * (1 - smooth(t, BACK, BACK + 0.25));
    const flap = t > BACK + 0.35 ? 1 : 0;
    const hand = (side) => ace.at(side * (0.6 + 0.04 * Math.sin(t * 3)), 0.72 + flap * 0.32 * Math.sin(t * 24 + side) + 0.4 * smooth(fell, 0, 0.2), 0.12);
    ace.to = t > BACK ? f.game.head : null;
    ace.pose(delta, { high: 0.03 * Math.sin(t * 4) - 0.5 * G * fell ** 2, nod: down > 0.02 ? V(0.95 * down, 0, 0) : null, hands: { L: hand(1), R: hand(-1) }, mood: t < DOWN + 0.4 ? 'calm' : 'horror' });
    if (f.at(DOWN + 0.45)) f.hear('gisp', f.game.head, 0.8, 5);
    if (f.at(FALLS)) f.hear('sjimp-rop', f.game.head, 1.1, 6);
  }, end: sweep },
];

export class TossedFilm extends Cuts {
  constructor(game, done) { super(game, FILM, done); }

  get mood() { return { tension: 0.1, hunted: false }; }
}
