// Bo, Kiki og Pip i lobbyen når de er med deg. De går etter den som spurte dem, og finner på sitt når du står stille: Bo legger armene i kors, Kiki erter, og Pip legger planer.
// Går du inn i en portal, er de med på den andre siden, se flokk.js og medspillere.js.
import { Bot, Squad, between, gap } from './medspillere.js';
import { NAMES, along, owner } from './flokk.js';
import { pick } from './smaatt.js';
import { talk } from './venneprat.js';

const [NEAR, FAR, LOST] = [1.9, 3, 14];  // så nær stopper de, så langt unna går de etter, og så langt unna dukker de opp ved siden av deg, i meter
const DOES = [['chill', 'chill', 'beat', 'scratch'], ['tumble', 'taunt', 'lean', 'hop'], ['scheme', 'search', 'scratch']];
const RESTS = [6, 13];                   // sekunder mellom hver ting de finner på
const HELLO = [['Snacks first?', 'hei'], ['Try to keep up!', 'kom'], ['The brain is here.', 'jubel']];

export class Followers extends Squad {
  // inside(x, z) sier om noe i lobbyen står der.
  constructor(lobby) {
    const { game, position } = lobby;
    super(game, game.world.group, { count: 0, names: [], door: { x: position.x, z: position.z }, Kind: Bot });
    Object.assign(this, { lobby, seats: new Map() });
    this.block = (x, z) => lobby.pals.blocks(x, z);
  }

  // Den de går etter.
  leader(b) {
    const { together } = this.game;
    const seat = owner(b.who.pal, 'du');
    if (seat === 'du') return this.game.head;
    const guest = together.guests.get(seat);
    return guest?.shown ? guest.head : null;
  }

  // Et ledig sted ved den som spurte.
  spawn(who) {
    const lead = this.leader({ who }) || this.game.head;
    for (let i = 0; i < 40; i++) {
      const [a, r] = [Math.random() * 6.28, between(1.4, 1.8 + 0.05 * i)];
      const at = { x: lead.x + Math.sin(a) * r, z: lead.z + Math.cos(a) * r };
      if (this.free(at.x, at.z) && !this.bane.wallsBetween(lead.x, lead.z, at.x, at.z) && this.bots.every((b) => gap(b, at) > 0.8)) return { ...at, heading: Math.atan2(lead.x - at.x, lead.z - at.z) };
    }
    return super.spawn();
  }

  update(delta) {
    super.update(delta);
    const { game } = this;
    const { head } = game;
    if (game.trip || game.travelling) return;
    const here = this.lobby.where() !== 'ute';
    const names = here ? along().map((id) => NAMES[id]).filter((n) => this.leader({ who: { pal: NAMES.indexOf(n) } })) : [];
    const b = this.follow(names);
    if (b) { b.rest = between(...RESTS); if (gap(b, head) < 6) { b.stop(['chill', 'taunt', 'scheme'][b.who.pal], 1.8); talk(game, b, ...HELLO[b.who.pal]); } }
    this.jokes(delta, here);
    for (const m of this.bots) {
      m.rest -= delta;
      const lead = this.leader(m) || head;
      const far = gap(m, lead);
      m.lost = far > FAR && gap(m, m.stood ?? lead) < 0.4 ? (m.lost ?? 0) + delta : 0; // kommer den ikke fram, dukker den opp hos deg
      if (!m.lost) m.stood = { x: m.x, z: m.z };
      if (far > LOST || m.lost > 4) { m.lost = 0; if (m.act) m.leave(); this.flash(m, 1.2); Object.assign(m.chimp, this.spawn(m.who)); m.join(); }
      let wish = { x: m.x, z: m.z };
      if (far > FAR || (m.coming && far > NEAR + 0.1)) wish = { x: lead.x, z: lead.z, close: NEAR, speed: m.who.speed * Math.min(1.7, 0.7 + 0.2 * far), slack: 0.2 };
      else if (m.rest < 0 && m.pause <= 0) { m.rest = between(...RESTS); m.stop(pick(DOES[m.who.pal]), between(1.2, 2)); }
      m.update(delta, lead, m.pause > 0 ? null : wish);
      m.chimp.root.visible = gap(m, head) < 22;
    }
  }
}
