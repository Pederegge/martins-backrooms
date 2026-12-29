// Fra romskipet og hjem: jageren kommer ut av solnedgangen og daler ned i løvet, og så klatrer dere opp på kanten av paviljongen, en etter en.
// Du er den siste, og Bo rekker deg hånda. Så setter dere dere, og slutten begynner, se fullsirkel.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { Fighter } from './jager.js';
import { Cuts } from './klipp.js';
import { nods, portrait } from './naerbilde.js';
import { SUN, seat, spot } from './sitteplass.js';
import { SET } from './toppdogn.js';
import { DECKS } from './toppkart.js';

const [BO, KIKI, PIP] = FRIENDS;
const [, , EDGE, , FLOOR] = DECKS[4];      // kanten dere klatrer over, og gulvet
const EVENING = [4, 6];                    // solnedgangen i toppdogn.js
const [FAR, NEAR, ABOVE] = [230, 26, 22];  // meter til jageren når den kommer og når den stanser, og hvor høyt den er
const [ARRIVES, SINKS, LOST] = [4.4, 4, 7]; // sekunder: den er framme, den begynner å synke, og den er borte i løvet
const DEEP = 9;                            // så langt under gulvet er den da
// De som klatrer: hvem, hvor langt bortover kanten, og når hendene kommer over den.
const CLIMBERS = [{ who: KIKI, x: 55.4, at: 0.7 }, { who: PIP, x: 53.7, at: 2 }, { who: BO, x: 57, at: 1.3 }];
const [HANGS, UP, IN] = [0.5, 1.3, 1.9];   // sekunder etter det: de henger, de er oppe, og de er kommet inn på dekket
const RIM = evenLight([0.42, 0.3, 0.24], [0.42, 0.28, 0.18], [-0.12, -0.06, -0.02]);
const GOLD = evenLight([0.62, 0.42, 0.28], [0.5, 0.34, 0.2], [-0.12, -0.06, -0.02]);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const eyes = (f, at, to, y, tilt) => { f.stand(at.x, at.z, to, tilt); f.raise(FLOOR + y); };

const SHOTS = [
  // Utsikten fra åpningen igjen. Noe blinker ved siden av sola, og så er det dere.
  { long: 6.4, still: true, go(f) {
    const ship = f.ship = new THREE.Group();
    f.game.world.group.add(ship);
    f.fighter = new Fighter(f.game, ship, { seen: true });
    f.fighter.trails.mesh.visible = f.fighter.vapour.mesh.visible = false; // de er laget for å ses fra setet
    ship.rotation.order = 'YXZ';
    ship.position.set(0, -200, 0);
    f.roar = f.game.sound.hold('motor', [ship.position.x, FLOOR, ship.position.z], { reach: 26 });
    eyes(f, spot(0, 3.3), spot(0, 40), 2.2, 0.1);
  }, play(f, t, delta) {
    const { ship, fighter } = f;
    const come = 1 - (1 - Math.min(1, t / ARRIVES)) ** 2.4;
    const down = smooth(t, SINKS, LOST);
    const p = spot(mix(-26, 5, come), mix(FAR, NEAR, come));
    ship.position.set(p.x, FLOOR + mix(ABOVE + 26, ABOVE - 13, come) - (ABOVE - 13 + DEEP) * down, p.z);
    const near = 1 - smooth(t, 2.6, ARRIVES);
    ship.rotation.set(0.16 * (1 - near) * (1 - down), Math.atan2(SUN.x, SUN.z) - 0.18 * near + 0.5 * down, -0.35 * near * Math.sin(t * 0.9)); // nesa løftes når den bremser
    ship.updateMatrixWorld(true);
    fighter.update(ship.matrixWorld.clone().invert(), { wings: 1 - 0.5 * down, thrust: 0.9 - 0.4 * down, air: [0.42, 0.33, 0.36], sun: [2.6, 1.3, 0.6], way: V(...SET).transformDirection(ship.matrixWorld.clone().invert()) });
    f.roar?.set({ level: 0.3 + 0.9 * come * (1 - down), at: ship.position.toArray() });
    if (f.at(2.4)) f.think('“Look! Our jungle!”', 2.2);
    // Løvet virvler der den går ned.
    if (down > 0.35 && (f.puff = (f.puff ?? 0) - delta) < 0) {
      f.puff = 0.12;
      const a = t * 9;
      f.top.look.bits.burst({ x: p.x + 5 * Math.cos(a), y: FLOOR - 4, z: p.z + 5 * Math.sin(a) }, 14, 2.6, 3.4);
    }
    if (f.at(5.4)) { f.hear('blader', { x: f.game.head.x, y: FLOOR, z: f.game.head.z - 6 }, 1.4, 14); f.game.shudder?.(0.3, 500); }
  }, end(f) {
    f.roar?.stop();
    f.fighter?.dispose();
    f.ship?.traverse((o) => { o.geometry?.dispose(); });
    f.ship?.removeFromParent();
    f.ship = f.fighter = f.roar = null;
  } },
  // Den tomme sittegruppa. Hender kommer over kanten, og så er de hjemme.
  { long: 4.6, still: true, go(f) {
    f.all = CLIMBERS.map(({ who, x }) => f.hero({ x, z: EDGE - 0.5, y: FLOOR, heading: 0, who, light: RIM }));
    eyes(f, { x: 56.3, z: EDGE + 4.1 }, { x: 55.6, z: EDGE }, 0.95, -0.04);
  }, play(f, t, delta) {
    for (const [i, h] of f.all.entries()) {
      if (!h) continue;
      const { x, at } = CLIMBERS[i];
      const s = t - at;
      h.chimp.root.visible = s > -0.5;
      const lift = smooth(s, HANGS, UP);
      const into = smooth(s, UP - 0.25, IN);
      h.chimp.z = mix(EDGE - 0.42, EDGE + 0.75, into);
      const grip = (side) => V(x + 0.22 * side * h.size, FLOOR + 0.1 + 0.25 * Math.max(0, side * Math.sin(6 * Math.min(0, s))), EDGE + 0.1);
      const hands = into < 0.6 ? { L: grip(1), R: grip(-1) } : null;
      h.to = i === 1 ? V(55.5, FLOOR + 0.8, EDGE + 2) : V(56, FLOOR + 0.9, EDGE + 5);
      h.pose(delta, { high: mix(-1.15 * h.size, 0, lift) + 0.1 * Math.sin(Math.PI * into), mood: 'happy', hands });
      if (f.at(at)) f.hear('knirk', { x, y: FLOOR, z: EDGE }, 0.7, 4);
      if (f.at(at + IN)) f.hear('steg', { x, y: FLOOR, z: EDGE }, 0.8, 4);
    }
    if (f.at(3.1)) f.hear('sjimp-glad', { x: 55.4, y: FLOOR, z: EDGE }, 0.9, 5);
  } },
  // Kiki ser sekkene deres. Den blå er tom. Så hører hun noe ved kanten.
  portrait({ long: 2.8, far: [0.95], turn: 25, side: 0.12, who(f) {
    const mine = seat('me');
    const at = { x: 55, z: EDGE + 0.75 };
    f.rest = [[PIP, 53.9, 0.7], [BO, 56.3, 0.55]].map(([who, x, z]) => f.hero({ x, z: EDGE + z, y: FLOOR, heading: 0, who, light: GOLD }));
    return f.hero({ ...at, y: FLOOR, heading: Math.atan2(mine.x - at.x, mine.z - at.z), who: KIKI, light: GOLD });
  }, beats: [
    [0, { mood: 'happy', to: () => V(seat('bo').x, FLOOR + 0.4, seat('bo').z) }],
    [0.8, { to: () => V(seat('me').x, FLOOR + 0.35, seat('me').z) }],
    [1, { mood: 'sad' }],
    [1.6, { to: (f) => f.star.at(-2, 0.3, 0.6) }],
    [1.8, { mood: 'laugh' }],
  ], play(f, t, delta) {
    for (const h of f.rest) if (h) { h.to = V(56, FLOOR + 0.6, EDGE + 4); h.pose(delta, { mood: 'happy' }); }
    if (f.at(1.5)) f.hear('knirk', { x: 55.6, y: FLOOR, z: EDGE }, 0.6, 4);
  } }),
  // Dine egne øyne, i det du kommer over kanten. Bo rekker deg hånda.
  { long: 3.6, go(f) {
    const at = { x: 55.6, z: EDGE - 0.15 };
    f.bo = f.hero({ x: 55.7, z: EDGE + 1.0, y: FLOOR, heading: Math.PI, who: BO, light: GOLD });
    f.kiki = f.hero({ x: 54.7, z: EDGE + 1.35, y: FLOOR, heading: Math.PI - 0.5, who: KIKI, light: GOLD });
    eyes(f, at, { x: 55.5, z: EDGE + 1 }, 0.42, 0.16);
  }, play(f, t, delta) {
    const { bo, kiki, game: { head } } = f;
    const out = smooth(t, 0.4, 1.3);
    if (bo) {
      bo.to = V(head.x, head.y - nods(t, 2, 0.12), head.z);
      const hand = bo.at(-0.25, 0.4, 0.3).lerp(V(head.x + 0.3, head.y - 0.16, head.z + 0.55), out);
      bo.pose(delta, { high: 0.01 * Math.sin(t * 1.5), roll: 0, mood: t < 1.5 ? 'calm' : 'happy', hands: { R: hand, L: V(55.15, FLOOR + 0.05, EDGE + 0.6) } });
    }
    if (kiki) { kiki.to = head; kiki.pose(delta, { high: 0.06 * Math.abs(Math.sin(t * 5)), mood: 'happy' }); }
    if (f.at(0.7)) f.think('“High five!”', 2);
    if (f.at(2.7)) { f.hear('klapp', { x: 55.6, y: FLOOR, z: EDGE }, 0.8, 4); f.game.shudder?.(0.5, 200); }
  } },
];

export class HomeFilm extends Cuts {
  // scene er den store jungelen, se villdag.js. done kalles i mørket.
  constructor(game, scene, done) {
    super(game, SHOTS, done);
    this.top = scene.top;
    game.sound.prepare('motor', 'blader', 'knirk', 'steg', 'sjimp-glad', 'klapp');
    this.top.jump(...EVENING);
    this.top.hold(true);
  }

  play(delta) { super.play(delta); if (!this.over) this.top.update(delta); }

  get mood() { return { tension: 0, heat: 1, hunted: false, theme: 'tretopp' }; }
}
