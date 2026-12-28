// Kiki er løs. Du ser det med dine egne øyne: hun løper til deg og klemmer deg, og så kommer de to andre. Etterpå går kampen videre der den var.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';

const [BO, KIKI, PIP] = FRIENDS;
const WARM = evenLight([0.4, 0.36, 0.32], [0.5, 0.44, 0.36], [0.08, 0.06, 0.03]);
const [RUNS, NEAR] = [5.2, 0.62];          // så langt løper hun, og så nær deg stopper hun
const [STARTS, ARRIVES] = [0.35, 2.2];     // sekunder
const LETS = 5.2;                          // når hun slipper og ser på deg
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

const EMBRACE = { long: 7, still: true, go(f) {
  const { game } = f;
  const { x, z, forward } = f.start;
  // Dit det er best plass foran deg.
  const want = Math.atan2(forward.x, forward.z);
  const room = (turn) => { let n = 0; while (n < RUNS && game.bane.isInside(x + Math.sin(want + turn) * (n + 0.5), z + Math.cos(want + turn) * (n + 0.5))) n += 0.5; return n; };
  const turn = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI].find((a) => room(a) >= RUNS) ?? 0;
  const [s, c] = f.way = [Math.sin(want + turn), Math.cos(want + turn)];
  f.spot = (side, ahead) => ({ x: x + side * c + ahead * s, z: z - side * s + ahead * c });
  f.stand(x, z, f.spot(0, 5), -0.05);
  f.raise(game.bane.groundAt(x, z) + 0.82);
  const heading = want + turn + Math.PI;
  f.kiki = f.hero({ ...f.spot(0.1, RUNS), heading, who: KIKI, light: WARM });
  f.bo = f.hero({ ...f.spot(-2.6, RUNS + 0.6), heading, who: BO, light: WARM });
  f.pip = f.hero({ ...f.spot(2.2, RUNS), heading, who: PIP, light: WARM });
}, play(f, t, delta) {
  const { kiki, bo, pip } = f;
  const { head } = f.game;
  f.hide();
  if (!kiki) return;
  const run = smooth(t, STARTS, ARRIVES);
  const held = smooth(t, ARRIVES - 0.35, ARRIVES + 0.15) * (1 - smooth(t, LETS, LETS + 0.5));
  const back = 0.3 * smooth(t, LETS, LETS + 0.6);
  Object.assign(kiki.chimp, f.spot(0.1, mix(RUNS, NEAR, run) + back));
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
  constructor(game, done) {
    super(game, [EMBRACE], done, { clear: true });
    this.foes = (game.monsters ?? []).filter((m) => m.root.visible); // de er borte fra bildet så lenge, men de er ikke slått
    game.sound.prepare('sjimp-glad', 'kroppsfall');
  }

  // De ekte figurene er med i bildet i stedet, og din egen kropp skal ikke stå mellom deg og henne.
  hide() {
    const { quest, me } = this.game;
    for (const m of quest.friends?.mates ?? []) m.chimp.root.visible = false;
    if (me) me.root.visible = false;
  }

  get mood() { return { tension: 0.1, hunted: false }; }

  dispose() {
    if (this.over) return;
    super.dispose();
    for (const m of this.game.quest.friends?.mates ?? []) m.chimp.root.visible = true;
    for (const m of this.foes) m.root.visible = true; // ellers står de usynlige og stille, og kampen tar aldri slutt
  }
}
