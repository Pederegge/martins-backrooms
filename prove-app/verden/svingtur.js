// Det som skjer når du svinger deg rundt i jungelen: lander du på en grein i fart, skrenser du et kort stykke bortover den og stopper av deg selv, og derfra hopper du til neste liane.
// Hvor alt er, står i svingkart.js, og lianene er i slenge.js.
import * as THREE from 'three';
import { DECK, VINES } from './svingkart.js';
import { PIECES } from './villmark.js';

const SLOW = 5.6;          // så hardt bremser barken, i meter i sekundet for hvert sekund
const PACE = [3.4, 4.4];   // farten du skrenser med, minst og mest. Det blir en til to meter
const ENOUGH = 1.2;        // kommer du saktere enn dette, blir du bare stående
const EDGE = 0.35;         // så langt fra enden stopper du uansett
const LEAP = [3.7, 4.3];   // hoppet fra greina til lianen: bortover og opp
const NEAR = 5;            // så nær må lianen være for at du skal hoppe rett på den
const SHOWN = 46;          // er du lenger unna enn dette, tegnes ikke løypa, i meter
const TIMES = 2;           // så mange ganger får du vite hvordan
const { clamp } = THREE.MathUtils;

const inside = (p, { x, z }) => x > p.x0 - 0.15 && x < p.x1 + 0.15 && z > p.z0 - 0.15 && z < p.z1 + 0.15;
const across = (p) => p.x1 - p.x0 > p.z1 - p.z0; // greina går langs x

export class Swingway {
  constructor(chapter) {
    const flat = PIECES.filter((p) => p.h0 === p.h1 && p.h0 > 2);
    Object.assign(this, { chapter, game: chapter.game, came: new THREE.Vector3(), way: 1, speed: 0, told: 0, quiet: 0, stands: flat, branches: flat.filter((p) => p.kind === 'gren') });
    this.jumps = undefined;
  }

  get skidding() { return this.speed > 0; }

  // Løypa i vest ligger langt fra leiren. Der den ikke synes, koster den ingenting.
  show() {
    const { head } = this.game;
    const { swing } = this.chapter.bane.scenery;
    if (swing) swing.group.visible = !this.chapter.first && Math.hypot(head.x - (DECK.x0 + DECK.x1) / 2, head.z - clamp(head.z, DECK.z0, VINES.at(-1).z)) < SHOWN;
  }

  update(delta) {
    const { game, came } = this;
    this.show();
    const { head, arms, slings } = game;
    const jumps = (arms.jumps ?? 0) + (game.jumps ?? 0);
    const jumped = this.jumps !== undefined && jumps > this.jumps;
    this.jumps = jumps;
    if (game.trip || slings?.hanging || arms.climbing) { came.set(0, 0, 0); this.speed = 0; this.air = true; return; }
    const here = this.chapter.bane.groundAt(head.x, head.z);
    const top = this.stands.find((p) => Math.abs(p.h0 - here) < 0.05 && inside(p, head));
    const on = top && game.low <= game.baseAt(head.x, head.z) + 0.05;
    if (jumped && top && head.y - top.h0 < 2) this.leap();
    if (!on) {
      this.speed = 0;
      this.air = true;
      const now = game.inVR ? arms.velocity : { x: game.gliding?.x ?? 0, z: game.gliding?.z ?? 0 };
      came.multiplyScalar(Math.exp(-3 * delta));
      if (Math.hypot(now.x, now.z) > came.length()) came.set(now.x, 0, now.z);
      return;
    }
    const branch = this.branches.includes(top) ? top : null;
    if (this.air && branch) this.land(branch);
    this.air = false;
    came.set(0, 0, 0);
    if (this.speed > 0) this.skid(delta, branch);
    this.hint(delta, top);
  }

  land(p) {
    const { game, game: { head } } = this;
    const along = across(p) ? this.came.x : this.came.z;
    if (Math.abs(along) < ENOUGH) return;
    this.way = Math.sign(along);
    this.speed = clamp(Math.abs(along), ...PACE);
    game.sound?.from('stot', [head.x, head.y - 0.7, head.z], { level: 0.5, rate: 1.3, reach: 3 });
    game.sound?.from('blader', [head.x, head.y - 0.7, head.z], { level: 0.8, rate: 0.8, reach: 3 });
    game.shudder?.(0.55, 90);
  }

  // Bare framover langs greina. Bildet ristes eller vippes aldri.
  skid(delta, p) {
    const { game } = this;
    const { head, body } = game;
    if (!p) { this.speed = 0; return; }
    const [a, b] = across(p) ? ['x', 'z'] : ['z', 'x'];
    const left = this.way > 0 ? p[`${a}1`] - EDGE - head[a] : head[a] - p[`${a}0`] - EDGE;
    const step = Math.min(this.speed * delta, left);
    if (step <= 0) { this.speed = 0; return; }
    body.position[b] += ((p[`${b}0`] + p[`${b}1`]) / 2 - head[b]) * (1 - Math.exp(-5 * delta));
    body.position[a] += this.way * step;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
    this.speed = Math.max(0, this.speed - SLOW * delta);
    game.dragged = Math.max(game.dragged ?? 0, 0.3);
    if ((this.beat = (this.beat ?? 0) - delta) > 0) return;
    this.beat = 0.07;
    game.shudder?.(0.1 + 0.06 * this.speed, 40);
    this.chapter.bane.shed?.({ x: head.x, y: p.h0 + 0.05, z: head.z }, 3, 0.35);
  }

  // Hopper du mot en liane, bærer hoppet akkurat fram til den, og den svinger deg i møte.
  leap() {
    const { game } = this;
    const { head, forward, slings } = game;
    const level = Math.hypot(forward.x, forward.z) || 1;
    let [best, to] = [0.85, null];
    for (const s of slings?.list ?? []) {
      if (!s.others) continue;
      const [x, z] = [s.x - head.x, s.z - head.z];
      const far = Math.hypot(x, z);
      const along = (x * forward.x + z * forward.z) / (far * level);
      if (far > 1 && far < NEAR && head.y < s.y - 4 && head.y > s.y - s.long + 0.2 && along > best) [best, to] = [along, { x: x / far, z: z / far, far }];
    }
    if (!to) return;
    const [least, up] = LEAP;
    const over = clamp(to.far * 1.1, least, 5);
    this.speed = 0;
    if (game.inVR) { game.arms.velocity.set(to.x * over, up, to.z * over); game.arms.flung = over; game.arms.propped = false; }
    else { game.fallSpeed = -up; game.gliding = { x: to.x * over, z: to.z * over }; }
  }

  hint(delta, top) {
    const { game } = this;
    this.quiet = Math.max(0, this.quiet - delta);
    if ((top !== DECK && !game.slings?.next) || this.quiet || this.told >= TIMES || game.note.visible || this.chapter.running) return;
    this.told++;
    this.quiet = 20;
    game.say(game.inVR ? 'Right hand, left hand!\nReach for the next vine.' : 'Hold SPACE to grab.\nLet go, then grab the next!', 4.5);
  }
}
