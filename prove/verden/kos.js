// Det du og vennene dine gjør når det er rolig: de kommer og gir deg en klem, og du kan klappe dem på hodet. Første gang får du vite hva de heter.
import * as THREE from 'three';
import { did, play } from './oppgaver.js';
import { gap } from './smaatt.js';
import { Claps, answer } from './klapp.js';

const [FIRST, WAIT] = [15, [28, 45]]; // sekunder før den første kommer, og mellom hver gang
const SEEN = 0.5;        // bare en du ser, kommer. Ellers står det plutselig noen inntil deg
const STILL = 0.5;       // så sakte må du bevege deg, i meter i sekundet
const TOUCH = 0.23;      // så nær hodet må hånda være
const HEARS = 14;        // så langt unna hører de at du klapper, i meter
const V = (...a) => new THREE.Vector3(...a);

export class Cuddle {
  // claps er klappingen din når noen andre følger med på den. Ellers gjøres det her.
  constructor(game, claps = null) {
    Object.assign(this, { game, claps: claps ?? new Claps(game), own: !claps, wait: FIRST, speed: 0, last: null, known: new Set() });
  }

  update(delta, mates) {
    const { game } = this;
    const { head, forward } = game;
    if (this.last) this.speed += (gap(head, this.last) / Math.max(delta, 0.001) - this.speed) * Math.min(1, delta * 3);
    this.last = { x: head.x, z: head.z };
    const free = mates.filter((m) => m.who && !m.aloft && !m.coming && !m.busy && gap(m, head) < 9 && ((m.x - head.x) * forward.x + (m.z - head.z) * forward.z) / (gap(m, head) || 1) > SEEN * Math.hypot(forward.x, forward.z));
    if (this.own) this.claps.update(delta);
    if (this.claps.twice) this.reply(mates);
    if (game.inVR) this.pat(delta, mates);
    if (this.met && !game.note.visible) { this.name(this.met); this.met = null; }
    this.wait -= delta;
    if (this.wait > 0 || this.speed > STILL || !free.length || mates.some((m) => m.act?.name === 'seek')) return;
    this.wait = WAIT[0] + Math.random() * (WAIT[1] - WAIT[0]);
    let left = Math.random() * free.reduce((sum, m) => sum + m.who.fond, 0);
    this.send(free.find((m) => (left -= m.who.fond) <= 0) ?? free[0]);
  }

  // Du klappet to ganger. Den nærmeste svarer med ett.
  reply(mates) {
    const { head } = this.game;
    const [mate] = mates.filter((m) => m.who && !m.aloft && gap(m, head) < HEARS && !['seek', 'climb', 'knocked', 'reach', 'mourn'].includes(m.act?.name)).sort((a, b) => gap(a, head) - gap(b, head));
    if (!mate) return;
    answer(mate);
    this.wait = Math.max(this.wait, 5);
  }

  send(mate) {
    mate.onHug = (m) => {
      this.name(m);
      m.hugs = (m.hugs ?? 0) + 1;
      did('klem');
      play('klem', m.at(0, 1, 0));
      this.game.shudder?.(0.18, 500);
    };
    mate.begin('seek', { length: 14 });
  }

  pat(delta, mates) {
    const hands = Object.entries(this.game.hands());
    for (const m of mates) {
      if (m.aloft || gap(m, this.game.head) > 1.6 || ['seek', 'climb'].includes(m.act?.name)) continue;
      const top = m.at(0, 0.88, 0.02);
      const [side, hand] = hands.find(([, h]) => h.position.distanceTo(top) < TOUCH * (0.7 + 0.3 * m.size)) ?? [];
      if (!hand) continue;
      if (m.act?.name !== 'pat') { m.begin('pat', { length: 1 }); this.name(m); }
      m.act.length = m.act.time + 0.7; // den blir så lenge hånda er der
      m.act.side = m.chimp.spot(0, 0, 0, V()).sub(hand.position).dot(V(Math.cos(m.chimp.heading), 0, -Math.sin(m.chimp.heading))) > 0 ? -1 : 1;
      this.stroke = (this.stroke ?? 0) - delta;
      if (this.stroke < 0) { this.stroke = 0.32; this.game.shudder?.(0.12, 60, side); }
    }
  }

  name(m) {
    if (this.known.has(m.who.id) || this.quiet?.()) return;
    if (this.game.note.visible) { this.met = m; return; } // navnet kommer når det andre er lest
    this.known.add(m.who.id);
    this.game.say(m.who.name, 2);
  }
}
