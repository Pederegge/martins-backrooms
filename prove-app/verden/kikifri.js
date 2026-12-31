// Kiki er løs. Du ser det med dine egne øyne: hun løper til deg og klemmer deg, og så kommer de to andre. Etterpå går kampen videre der den var.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';

const [BO, KIKI, PIP] = FRIENDS;
const WARM = evenLight([0.4, 0.36, 0.32], [0.5, 0.44, 0.36], [0.08, 0.06, 0.03]);
const NEAR = 0.62;                         // så nær deg stopper hun
const FAR = 7;                             // er de to andre lenger unna enn dette, kommer de derfra
const [STARTS, ARRIVES] = [0.35, 2.2];     // sekunder
const LETS = 5.2;                          // når hun slipper og ser på deg
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

const EMBRACE = { long: 7, still: true, go(f) {
  const { game } = f;
  const { x, z, forward } = f.start;
  // Du ser mot henne der hun landet, og alle begynner der de er.
  const turn = Math.atan2(f.landed.x - x, f.landed.z - z);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  f.runs = Math.max(NEAR + 0.5, Math.hypot(f.landed.x - x, f.landed.z - z));
  f.spot = (side, ahead) => ({ x: x + side * c + ahead * s, z: z - side * s + ahead * c });
  f.stand(x, z, f.spot(0, 5), -0.05);
  f.raise(game.bane.groundAt(x, z) + 0.82);
  f.kiki = f.hero({ ...f.landed, heading: turn + Math.PI, who: KIKI, light: WARM });
  const mates = game.quest.friends?.mates ?? [];
  const come = (id, who, side) => {
    const mate = mates.find((m) => m.id === id);
    const [dx, dz] = mate ? [mate.x - x, mate.z - z] : [side * c + f.runs * s, -side * s + f.runs * c];
    const k = Math.min(1, FAR / (Math.hypot(dx, dz) || 1));
    let [aside, ahead] = [k * (dx * c - dz * s), k * (dx * s + dz * c)];
    if (ahead < 1) aside = Math.sign(aside || side) * Math.max(2, Math.abs(aside)); // ikke tvers gjennom deg
    const at = f.spot(aside, ahead);
    return f.hero({ ...at, heading: Math.atan2(x - at.x, z - at.z), who, light: WARM });
  };
  f.bo = come(0, BO, -2.6);
  f.pip = come(2, PIP, 2.2);
}, play(f, t, delta) {
  const { kiki, bo, pip } = f;
  const { head } = f.game;
  f.hide();
  if (!kiki) return;
  const run = smooth(t, STARTS, ARRIVES);
  const held = smooth(t, ARRIVES - 0.35, ARRIVES + 0.15) * (1 - smooth(t, LETS, LETS + 0.5));
  const back = 0.3 * smooth(t, LETS, LETS + 0.6);
  Object.assign(kiki.chimp, f.spot(0.1 * run, mix(f.runs, NEAR, run) + back));
  kiki.to = head;
  kiki.chimp.closed = t > ARRIVES + 0.2 && t < LETS;
  const arm = (s) => kiki.at(s * mix(0.3, 0.36, held), mix(0.55, 0.36, held), mix(0.35, 0.4, held)); // rundt livet ditt, lavt nok til at de ikke dekker bildet
  kiki.pose(delta, { moving: t > STARTS && t < ARRIVES - 0.1, high: 0.22 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - ARRIVES + 0.45) / 0.45, 0, 1)) + 0.012 * Math.sin(t * 2), hands: t > ARRIVES - 0.5 ? { L: arm(1), R: arm(-1) } : null, mood: t < ARRIVES || t > LETS + 0.5 ? 'laugh' : 'cosy', roll: 0.12 * smooth(t, LETS + 0.4, LETS + 0.9) });
  for (const [h, side, late] of [[bo, -1.05, 2.3], [pip, 0.95, 2.8]]) {
    if (!h) continue;
    const come = smooth(t, late, late + 1.7);
    const from = { x: h.x, z: h.z }, to = f.spot(side, 1.15);
    Object.assign(h.chimp, { x: mix(from.x, to.x, come), z: mix(from.z, to.z, come) });
    h.to = t < LETS ? kiki.at(0, 0.7, 0) : head;
    h.pose(delta, { moving: come > 0 && come < 1, high: come === 1 && h === pip ? 0.1 * Math.abs(Math.sin(t * 6)) : 0, mood: h === bo ? (t < 4.4 ? 'calm' : 'happy') : 'laugh' });
  }
  if (f.at(0.5)) f.hear('sjimp-glad', kiki.chimp, 1.4, 9);
  if (f.at(ARRIVES)) { f.game.shudder?.(0.5, 260); f.hear('kroppsfall', kiki.chimp, 0.3, 4); }
  if (f.at(5.4)) f.think('“You saved me!”', 1.4);
  if (f.at(4.2)) { f.game.shudder?.(0.2, 400); if (pip) f.hear('sjimp-glad', pip.chimp, 0.8, 5); }
} };

export class FreedFilm extends Cuts {
  // from er stedet hun landet, se ofring.js. Etterpå står de rundt deg der filmen slapp dem.
  constructor(game, from, done) {
    super(game, [EMBRACE], () => { this.around(); done(); }, { clear: true });
    this.landed = from;
    this.foes = (game.monsters ?? []).filter((m) => m.root.visible); // de er borte fra bildet så lenge, men de er ikke slått
    game.sound.prepare('sjimp-glad', 'kroppsfall');
  }

  // De ekte figurene er med i bildet i stedet, og din egen kropp skal ikke stå mellom deg og henne.
  hide() {
    const { quest, me } = this.game;
    for (const m of quest.friends?.mates ?? []) m.chimp.root.visible = false;
    if (me) me.root.visible = false;
  }

  around() {
    const { friends } = this.game.quest;
    for (const [id, side, ahead] of this.spot ? [[1, 0.2, 1.5], [0, -1.3, 1.5], [2, 1.3, 1.4]] : []) {
      const mate = friends?.mates.find((m) => m.id === id);
      const at = this.spot(side, ahead);
      if (mate && !mate.floored && friends.free(at.x, at.z)) Object.assign(mate.chimp, at);
    }
  }

  get mood() { return { tension: 0.1, hunted: false }; }

  dispose() {
    if (this.over) return;
    super.dispose();
    for (const m of this.game.quest.friends?.mates ?? []) m.chimp.root.visible = true;
    for (const m of this.foes) m.root.visible = true; // ellers står de usynlige og stille, og kampen tar aldri slutt
  }
}
