// To gjensyn. Pip får brillene på øya og ser at det er deg, og Bo får skjerfet sitt igjen hos kopiene.
// Først ser de deg, så kommer gleden, og til slutt sier de hva dere skal gjøre nå.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { lying } from './pynt.js';

const [BO, , PIP] = FRIENDS;
const { smoothstep: smooth, lerp: mix } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
const breathe = (t, n) => 0.008 * Math.sin(1.7 * t + n);

// To som står vendt mot hverandre. way er veien fra den ene til den andre, apart er avstanden, og bildet ses fra den siden det er plass.
function pair(f, who, apart) {
  const { spot: { x, z }, axis: way } = f;
  const [s, c] = [Math.sin(way), Math.cos(way)];
  f.me = f.hero({ x: x - (apart / 2) * s, z: z - (apart / 2) * c, heading: way });
  f.pal = f.hero({ x: x + (apart / 2) * s, z: z + (apart / 2) * c, heading: way + Math.PI, who });
}

// Bildet av dem fra siden. far er hvor langt unna, og ahead er hvor mye du ser den ene mer forfra.
// shift flytter midten av bildet mot deg, i meter.
function beside(f, far, high, ahead = 0.35, shift = 0) {
  const { side } = f;
  const [s, c] = [Math.sin(f.axis), Math.cos(f.axis)];
  const [x, z] = [f.spot.x - shift * s, f.spot.z - shift * c];
  far = Math.min(far, f.room - 0.25);
  f.stand(x + side * far * c - ahead * far * s, z - side * far * s - ahead * far * c, { x, z }, 0);
  f.raise(f.floor + high);
}

const PIPS = [
  // Verden er uklar, så blunker han, og så er du der.
  portrait({ long: 3.8, far: [0.95, 0.8], turn: 12, high: 0.05, who: (f) => { pair(f, PIP, 1.3); f.me?.chimp.root.scale.setScalar(0.001); return f.pal; }, beats: [
    [0, { mood: 'scared', closed: true }],
    [0.5, { closed: false, to: (f) => f.star.at(1.2, 0.9, 2) }],
    [0.95, { closed: true }],
    [1.1, { closed: false, to: (f) => f.game.head }],
    [1.5, { mood: 'happy' }],
    [2.1, { mood: 'laugh', hands: (h, t) => ({ L: h.at(0.3, 0.75 + 0.06 * Math.sin(13 * t), 0.22), R: h.at(-0.3, 0.75 - 0.06 * Math.sin(13 * t), 0.22) }) }],
  ], play(f, t) {
    if (f.at(1.5)) { f.hear('sjimp-glad', f.game.head, 1.1, 5); f.think('“Ace! It’s you!”', 2); }
  } }),
  // Han hopper rett i armene på deg, så du nesten går over ende.
  { long: 3.8, lens: 54, go(f) {
    pair(f, PIP, 1.9);
    beside(f, 1.9, 0.75, 0.2, 0.55);
  }, play(f, t, delta) {
    const { me, pal } = f;
    if (!me || !pal) return;
    const go = smooth(t, 0.35, 1.05);
    const hit = 1.05;
    const held = smooth(t, 0.9, 1.2);
    const [s, c] = [Math.sin(f.axis), Math.cos(f.axis)];
    const near = mix(1.9, 0.5, go);
    Object.assign(pal.chimp, { x: me.x + near * s, z: me.z + near * c });
    const jolt = Math.exp(-(((t - hit - 0.12) / 0.16) ** 2));
    const swing = 0.5 * Math.sin((t - hit) * 3) * smooth(t, hit, hit + 0.5) * (1 - smooth(t, 3, 3.6));
    me.to = pal.at(0, 0.72, 0);
    pal.to = me.at(0, 0.75, 0);
    me.pose(delta, { high: breathe(t, 0), spin: -0.22 * jolt, roll: 0.12 * swing, mood: t > hit ? 'laugh' : 'happy', hands: { L: me.at(0.4, 0.55, 0.3).lerp(pal.at(-0.14, 0.42, -0.16), held), R: me.at(-0.4, 0.55, 0.3).lerp(pal.at(0.14, 0.34, -0.16), held) } });
    pal.pose(delta, { high: 0.42 * Math.sin(Math.PI * Math.min(1, go * 0.75)) + 0.02, moving: t > 0.3 && t < hit - 0.2, roll: 0.12 * swing, mood: 'cosy', hands: t > 0.5 ? { L: pal.at(0.4, 0.9, 0.3).lerp(me.at(-0.12, 0.6, -0.14), held), R: pal.at(-0.4, 0.9, 0.3).lerp(me.at(0.12, 0.6, -0.14), held) } : null });
    if (f.at(hit)) { f.hear('klapp', pal.chimp, 0.5, 4); f.game.shudder?.(0.5, 200); }
    if (f.at(1.5)) f.think('“You came for me!”', 2);
  } },
  // Og så er han alvorlig, for det er noe du må vite.
  portrait({ long: 4.6, far: [0.9, 0.78], turn: -16, who: (f) => { pair(f, PIP, 1.2); f.me?.chimp.root.scale.setScalar(0.001); return f.pal; }, beats: [
    [0, { mood: 'happy', to: (f) => f.game.head }],
    [0.5, { mood: 'sad' }],
    [2.3, { mood: 'busy', to: (f) => f.star.at(-1.4, 1.1, 2) }],
    [2.7, { mood: 'brave', to: (f) => f.game.head }],
  ], play(f, t) {
    if (f.at(0.5)) f.think('“They took\nBo and Kiki!”', 1.8);
    if (f.at(2.6)) f.think(f.laptop ? '“I can hack\nthe portal!”' : '“And my laptop!\nI need it!”', 1.8);
  } }),
];

const BOS = [
  // Han ligger på gulvet, rister på hodet, og ser hva du har i hendene.
  portrait({ long: 3.4, far: [1.5, 1.28], turn: 14, high: 0.02, who: (f) => { pair(f, BO, 1.4); f.me?.chimp.root.scale.setScalar(0.001); bare(f); return f.pal; }, beats: [
    [0, { mood: 'scared', closed: true, roll: 0.12 }],
    [0.5, { closed: false, roll: -0.08 }],
    [0.8, { roll: 0, to: (f) => f.game.head }],
    [1.2, { mood: 'calm', to: (f) => f.game.head.clone().setY(f.game.head.y - 0.5) }],
    [1.6, { mood: 'happy' }],
  ], play(f) { if (f.at(1.3)) f.think('“Is that\nmy scarf?”', 1.8); } }),
  // Du legger det om halsen hans.
  { long: 4.2, lens: 50, go(f) {
    pair(f, BO, 1);
    bare(f);
    beside(f, 1.75, 0.8);
    f.scarf = lying('scarf', 0.9);
    f.scarf.scale.setScalar(1.35);
    f.game.world.group.add(f.scarf);
  }, play(f, t, delta) {
    const { me, pal, scarf } = f;
    if (!me || !pal) return;
    const over = smooth(t, 0.7, 1.9);
    const rest = smooth(t, 2.2, 2.9);
    const mid = me.at(0, 0.62, 0.32).lerp(pal.at(0, 0.62, 0.12), over).add(V(0, 0.22 * Math.sin(Math.PI * over), 0));
    const across = me.at(1, 0, 0).sub(me.at(0, 0, 0)).setLength(0.2);
    scarf.visible = over < 0.97;
    scarf.position.copy(mid).add(V(0, -0.1, 0));
    scarf.rotation.set(0.9, f.axis, 0, 'YXZ');
    if (pal.chimp.worn) pal.chimp.worn.visible = over >= 0.97;
    me.to = pal.at(0, 0.66, 0);
    pal.to = t < 2 ? mid.clone() : me.at(0, 0.75, 0);
    me.pose(delta, { high: breathe(t, 0) + 0.14 * over * (1 - rest), mood: 'happy', hands: { L: mid.clone().add(across).lerp(me.at(0.26, 0.22, 0.26), rest), R: mid.clone().sub(across).lerp(me.at(-0.26, 0.22, 0.26), rest) } });
    pal.pose(delta, { high: breathe(t, 2) - 0.03 * over * (1 - rest), mood: t < 1.9 ? 'calm' : 'cosy', hands: { L: pal.at(0.3, 0.2, 0.3), R: pal.at(-0.3, 0.2, 0.3).lerp(pal.at(-0.1, 0.34, 0.3), smooth(t, 2.3, 2.8)) } });
    if (f.at(1.85)) f.hear('blader', pal.chimp, 0.6, 3);
    if (f.at(2.2)) f.think('“You kept it!”', 1.8);
  }, end(f) { f.scarf?.removeFromParent(); f.scarf = null; } },
  // Og så en ordentlig high five. De slår med hendene som er nærmest deg, så armene ikke krysser.
  { long: 3.4, lens: 54, go(f) {
    pair(f, BO, 1.15);
    if (!f.mine) bare(f);
    beside(f, 1.9, 0.85, 0);
  }, play(f, t, delta) {
    const { me, pal, side } = f;
    if (!me || !pal) return;
    const HIT = 1.35;
    const up = smooth(t, 0.35, 0.8);
    const swing = smooth(t, 1.1, HIT) * (1 - smooth(t, HIT + 0.35, HIT + 0.8));
    const down = smooth(t, HIT + 0.35, HIT + 0.8);
    const [mine, his] = side > 0 ? ['L', 'R'] : ['R', 'L'];
    const out = (h) => (h === 'L' ? 1 : -1);
    const meet = me.at(out(mine) * 0.2, 0.92, 0.5).lerp(pal.at(out(his) * 0.2, 0.74, 0.42), 0.5);
    // Bo løfter ikke armen høyere enn hodet. Rett opp fylte den halve bildet.
    const hand = (h, who) => who.at(out(h) * 0.3, 0.25, 0.26).lerp(who === pal ? who.at(out(h) * 0.32, 0.72, 0.3) : who.at(out(h) * 0.34, 1, 0.2), up * (1 - down)).lerp(meet.clone().setY(meet.y + (who === pal ? -0.07 : 0.06)), swing); // hånda til Bo er mye lengre, så håndleddet hans må være lavere for at håndflatene skal møtes
    const joy = t > HIT;
    const hop = joy ? 0.07 * Math.abs(Math.sin((t - HIT) * 7)) * (1 - smooth(t, HIT + 0.9, HIT + 1.4)) : 0;
    me.to = pal.at(0, 0.7, 0);
    pal.to = me.at(0, 0.8, 0);
    me.pose(delta, { high: breathe(t, 0) + hop, mood: joy ? 'laugh' : 'happy', hands: { [mine]: hand(mine, me), [his]: me.at(out(his) * 0.26, 0.24, 0.26) } });
    pal.pose(delta, { high: breathe(t, 2) + 0.6 * hop, mood: joy ? 'laugh' : 'brave', hands: { [his]: hand(his, pal), [mine]: pal.at(out(mine) * 0.28, 0.24, 0.28) } });
    if (f.at(HIT)) { f.hear('klapp', pal.chimp, 1.3, 5); f.game.shudder?.(0.8, 140); f.game.spark?.(meet, 14); }
    if (f.at(HIT + 0.25)) f.think('“Now we get Kiki!”', 1.7);
  } },
];

// Skjerfet er ikke på ham ennå.
function bare(f) { if (f.pal?.chimp.worn) f.pal.chimp.worn.visible = false; }

class Reunion extends Cuts {
  // spot er stedet midt mellom dem, og from er der du kommer fra. done kalles i mørket.
  constructor(game, shots, { spot, from, mates, avoid = null, laptop = true }, done) {
    super(game, shots, done, { clear: true });
    const { bane } = game;
    this.laptop = laptop; // har dere den, eller må den hentes?
    this.spot = { x: spot.x, z: spot.z };
    this.floor = bane.groundAt(spot.x, spot.z);
    // De står slik dere møttes, eller vridd til en vei der det er plass til å se dem fra siden.
    const met = Math.atan2(spot.x - from.x, spot.z - from.z);
    const clear = (x, z) => !bane.trunks?.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 0.35) && !(avoid && Math.hypot(x - avoid.x, z - avoid.z) < avoid.r) && (bane.clearAt ? bane.clearAt(x, z, 0.15) : bane.isInside(x, z));
    const free = (w, far) => {
      let long = 0;
      while (long < far && clear(spot.x + (long + 0.2) * Math.sin(w), spot.z + (long + 0.2) * Math.cos(w)) && !bane.wallsBetween(spot.x, spot.z, spot.x + (long + 0.4) * Math.sin(w), spot.z + (long + 0.4) * Math.cos(w))) long += 0.2;
      return long;
    };
    const ways = [];
    for (let i = 0; i < 8; i++) for (const side of [1, -1]) {
      const way = met + (i * Math.PI) / 4;
      const room = free(way + (side * Math.PI) / 2, 2.8);
      ways.push({ way, side, room, good: room + Math.min(free(way, 1.2), free(way + Math.PI, 1.2)) - 0.05 * Math.min(i, 8 - i) });
    }
    const { way, side, room } = ways.sort((p, q) => q.good - p.good)[0];
    Object.assign(this, { axis: way, side, room: Math.max(1.4, room) });
    this.hid = mates.map((m) => m.chimp.root).filter((o) => o.visible);
    for (const o of this.hid) o.visible = false;
    game.sound.prepare?.('sjimp-glad', 'klapp', 'blader');
  }

  get mood() { return { tension: 0.05, hunted: false }; }

  dispose() {
    if (this.over) return;
    super.dispose();
    for (const o of this.hid) o.visible = true;
  }
}

export class PipFilm extends Reunion { constructor(game, where, done) { super(game, PIPS, where, done); } }

export class BoFilm extends Reunion {
  // mine er om du har skjerfet hans. Har du ikke det, er det bare gleden.
  constructor(game, where, mine, done) { super(game, mine ? BOS : BOS.slice(2), where, done); this.mine = mine; }

  get indoors() { return true; }
}
