// Det som skjer i svingløypa: lander du på en grein i fart, skrenser du et kort stykke bortover den og stopper av deg selv, og derfra hopper du til neste liane.
// Hvor alt er, står i svingkart.js, og lianene er i slenge.js.
import * as THREE from 'three';
import { BRANCHES, DECK, STANDS, VINES } from './svingkart.js';

const SLOW = 5.6;          // så hardt bremser barken, i meter i sekundet for hvert sekund
const PACE = [3.4, 4.4];   // farten du skrenser med, minst og mest. Det blir en til to meter
const ENOUGH = 1.2;        // kommer du saktere enn dette, blir du bare stående
const EDGE = 0.35;         // så langt fra enden stopper du uansett
const LEAP = [3.7, 4.3];   // hoppet fra greina til lianen: bortover og opp
const SHOWN = 46;          // er du lenger unna enn dette, tegnes ikke løypa, i meter
const TIMES = 2;           // så mange ganger får du vite hvordan
const { clamp } = THREE.MathUtils;

const middle = (p) => (p.x0 + p.x1) / 2;
const inside = (p, { x, z }) => x > p.x0 - 0.15 && x < p.x1 + 0.15 && z > p.z0 - 0.15 && z < p.z1 + 0.15;

export class Swingway {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, came: 0, speed: 0, told: 0, quiet: 0 });
    this.jumps = undefined;
  }

  get skidding() { return this.speed > 0; }

  // Løypa ligger langt fra leiren. Der den ikke synes, koster den ingenting.
  show() {
    const { head } = this.game;
    const { swing } = this.chapter.bane.scenery;
    if (swing) swing.group.visible = !this.chapter.first && Math.hypot(head.x - middle(DECK), head.z - clamp(head.z, DECK.z0, VINES.at(-1).z)) < SHOWN;
  }

  update(delta) {
    const { game } = this;
    this.show();
    const { head, arms, forward } = game;
    const jumps = (arms.jumps ?? 0) + (game.jumps ?? 0);
    const jumped = this.jumps !== undefined && jumps > this.jumps;
    this.jumps = jumps;
    if (game.trip || game.slings?.hanging || arms.climbing) { this.came = this.speed = 0; this.air = true; return; }
    const at = BRANCHES.find((p) => inside(p, head));
    const top = STANDS.find((p) => inside(p, head) && p.h0 === p.h1);
    const on = top && Math.abs(this.chapter.bane.groundAt(head.x, head.z) - top.h0) < 0.05 && game.low <= game.baseAt(head.x, head.z) + 0.05;
    if (jumped && top && forward.z > 0.6 && head.z > top.z1 - 2.6 && head.y - top.h0 < 2) this.leap();
    if (!on) {
      this.speed = 0;
      this.air = true;
      this.came = Math.max(game.inVR ? arms.velocity.z : game.gliding?.z ?? 0, this.came - 8 * delta);
      return;
    }
    if (this.air && at && this.came > ENOUGH) this.land();
    this.air = false;
    this.came = 0;
    if (this.speed > 0) this.skid(delta, at);
    this.hint(delta, top);
  }

  land() {
    const { game, game: { head } } = this;
    this.speed = clamp(this.came, ...PACE);
    game.sound?.from('stot', [head.x, head.y - 0.7, head.z], { level: 0.5, rate: 1.3, reach: 3 });
    game.sound?.from('blader', [head.x, head.y - 0.7, head.z], { level: 0.8, rate: 0.8, reach: 3 });
    game.shudder?.(0.55, 90);
  }

  // Bare framover langs greina. Bildet ristes eller vippes aldri.
  skid(delta, p) {
    const { game } = this;
    const { head, body } = game;
    const step = p ? Math.min(this.speed * delta, p.z1 - EDGE - head.z) : 0;
    if (step <= 0) { this.speed = 0; return; }
    const aside = (middle(p) - head.x) * (1 - Math.exp(-5 * delta));
    body.position.x += aside;
    body.position.z += step;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
    this.speed = Math.max(0, this.speed - SLOW * delta);
    game.dragged = Math.max(game.dragged ?? 0, 0.3);
    if ((this.beat = (this.beat ?? 0) - delta) > 0) return;
    this.beat = 0.07;
    game.shudder?.(0.1 + 0.06 * this.speed, 40);
    this.chapter.bane.shed?.({ x: head.x, y: p.h0 + 0.05, z: head.z + 0.1 }, 3, 0.35);
  }

  // Hoppet bærer akkurat fram til lianen som svinger mot deg.
  leap() {
    const { game } = this;
    const [over, up] = LEAP;
    const x = clamp((middle(DECK) - game.head.x) * 1.5, -1, 1);
    this.speed = 0;
    if (game.inVR) { game.arms.velocity.set(x, up, over); game.arms.flung = over; game.arms.propped = false; }
    else { game.fallSpeed = -up; game.gliding = { x, z: over }; }
  }

  hint(delta, top) {
    const { game } = this;
    this.quiet = Math.max(0, this.quiet - delta);
    if (top !== DECK || this.quiet || this.told >= TIMES || game.note.visible || this.chapter.running) return;
    this.told++;
    this.quiet = 20;
    game.say(game.inVR ? 'Right hand, left hand!\nReach for the next vine.' : 'Hold SPACE to grab.\nLet go, then grab the next!', 4.5);
  }
}
