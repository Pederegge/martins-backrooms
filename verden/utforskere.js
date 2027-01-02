// Medspillerne i de uendelige gangene. De leter etter portalen sammen med deg: går litt foran, titter inn i rom, kommer tilbake,
// og roper og peker når de ser den. Monstrene ser dem også. De løper, gjemmer seg eller blir tatt, og er med igjen på neste etasje.
import * as THREE from 'three';
import { cellIndex } from './bane.js';
import { along, fill } from './flokk.js';
import { lighten } from './flertall.js';
import { centre, shuffled } from './ganger.js';
import { Bot, Squad, between, gap } from './medspillere.js';
import { pick } from './smaatt.js';

const COUNT = 2;
const STRAY = [8, 15];   // så langt fra deg tør de å gå, i meter, fra den reddeste til den modigste
const FAR = 19;          // er du lenger unna enn dette, kommer de løpende
const FINDS = 9;         // så langt unna kjenner de igjen portalen
const SPIES = 7.5;        // og så langt ser de et monster
const PLAIN = [3, 8];    // meter. Lenger unna enn dette tegnes de i ett kall, og så med færre flater, se flertall.js
const INKED = 6;         // og lenger unna enn dette har de ingen strek
const SLACK = 0.8;       // så mye nærmere må de komme før de får det tilbake
const HOLD = 0.4;        // så langt inn bak forhenget står de
const TAKEN = 1.2;       // sekunder monsteret står igjen etter at det tok en av dem
// Det vennene dine kan her: Bo stiller seg i veien for monsteret som er etter deg, Kiki lokker det med seg, og Pip hacker seg fram til hvor portalen er.
const HELPS = [{ far: 6, near: 1.5, stun: 3.5, again: [22, 30] }, { far: 9, again: [18, 26] }, { first: [9, 14], again: [22, 32] }];
const SPARED = 14;        // og så lenge etterpå bryr det seg bare om deg

const V = (...a) => new THREE.Vector3(...a);

class Explorer extends Bot {
  get safe() { return Boolean(this.nook) && this.nook.open < 0.35 && !this.spotted; }

  // De langt unna er lettere å tegne. I mørket ser de like ut.
  update(delta, eye, wish) {
    super.update(delta, eye, wish);
    const far = gap(this, eye);
    if (this.less === undefined) for (const less of [2, 3, 0]) lighten(this.chimp, less); // formene lages nå, mens den er på vei inn
    const tier = PLAIN.filter((d, k) => far > d - (this.less > k + 1 ? SLACK : 0)).length;
    const less = tier ? tier + 1 : 0;
    if (less !== this.less) lighten(this.chimp, this.less = less);
    const lined = far < INKED - (this.lined ? 0 : SLACK);
    if (lined === this.lined) return;
    this.lined = lined;
    if (this.chimp.joined) this.chimp.joined.ink(lined); else this.inked(lined);
  }
}

let crew = null; // navnene på dem som er med, så det er de samme på neste etasje

export class Explorers extends Squad {
  constructor(chapter) {
    const { game, bane, group, curtains } = chapter;
    if (chapter.floor === 1) crew = null;
    super(game, group, { count: COUNT, names: crew && fill(crew, Math.max(COUNT, along().length)), door: centre(bane.den), Kind: Explorer,
      blind: (bot, at) => { const [a, b] = [curtains.at(bot.x, bot.z), curtains.at(at.x, at.z)]; return a !== b && ((a && a.open < 0.35 && gap(at, bot) > 3) || (b && b.open < 0.35)); } });
    crew = this.coming.map((p) => p.name);
    this.chapter = chapter;
    this.place.yields = true;
    this.cells = bane.inside.map((c) => ({ i: cellIndex(c.x, c.y), at: centre(c) })).filter(({ at }) => gap(at, chapter.exit) > 1.4);
    this.nooks = curtains.list.map((nook) => {
      const out = nook.holder.position.clone().sub(nook.middle).setY(0).normalize();
      return { nook, i: cellIndex(nook.x, nook.y), at: nook.middle.clone().addScaledVector(out, -HOLD) };
    });
    this.seen = new Set(); // rutene noen har vært i nærheten av
    this.found = false;
  }

  get left() { return this.bots.filter((b) => b.state !== 'ute'); }
  get walkers() { return this.left; }
  get dangers() { return this.game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0); }

  update(delta) {
    super.update(delta);
    const { head } = this.game;
    // De kommer inn etter deg, én om gangen.
    if (this.waiting?.length && !this.game.trip && (this.pauseJoin = (this.pauseJoin ?? between(0.8, 2)) - delta) <= 0) {
      this.pauseJoin = between(0.7, 1.6);
      const b = this.admit();
      Object.assign(b, { state: 'leter', wait: between(0.6, 1.8), goal: null, mark: between(4, 9) });
      if (this.brave === b.name) {
        this.brave = null;
        const m = this.chaser(14);
        if (m) this.lure(m, b);
        this.game.say(`${b.name} is back to help!`, 2.5);
      }
    }
    this.look = (this.look ?? 0) - delta;
    if (this.look <= 0) {
      this.look = 0.4;
      for (const c of this.cells) if (!this.seen.has(c.i) && [head, ...this.left].some((w) => gap(w, c.at) < 2.6)) this.seen.add(c.i);
    }
    this.jokes(delta, this.bots.every((b) => ['leter', 'ute'].includes(b.state)) && this.dangers.every((m) => gap(m.hunter, head) > 11));
    for (const b of this.bots) {
      if (b.state === 'ute') { b.chimp.root.visible = b.plate.visible = false; continue; }
      const nook = this.chapter.curtains.at(b.x, b.z) ?? null;
      if (nook !== b.nook) { b.nook = nook; b.spotted = Boolean(nook) && this.game.monsters.some((m) => m.prey?.mate === b && m.hunter.lost < 0.6); }
      b.update(delta, head, this.think(b, delta) ?? { x: b.x, z: b.z, act: b.state === 'flykter' && b.pause <= 0 ? 'freeze' : undefined });
      this.draw(b, delta, head);
    }
    this.hunted(delta);
  }

  draw(b, delta, head) {
    b.spies = (b.spies ?? 0) - delta;
    if (b.spies > 0) return;
    b.spies = 0.1;
    const open = (dx, dz) => !this.bane.wallsBetween(head.x, head.z, b.x + dx, b.z + dz);
    const far = gap(b, head);
    b.chimp.root.visible = far < 4 || (far < 22 && (open(0, 0) || open(0.8, 0) || open(-0.8, 0) || open(0, 0.8) || open(0, -0.8)));
  }

  think(b, delta) {
    if (b.pause > 0) return null;
    b.wait -= delta;
    const { head } = this.game;
    if (b.who.pal !== undefined) { const wish = this.aid(b, delta); if (wish) return wish; if (b.pause > 0) return null; }
    if (this.fear(b, delta)) return null;
    if (b.state === 'flykter') return this.run(b, delta);
    if (b.state === 'gjemt') return this.hide(b);
    if (b.wait > 0) return { x: b.x, z: b.z, act: 'search' };
    if (this.greet(b, delta)) return null;
    const { exit } = this.chapter;
    const far = gap(b, head);
    // Der er den! Den roper, peker og venter på deg ved portalen.
    if (!b.sure && b.notices('portal', gap(b, exit) < FINDS && b.sees(exit, FINDS), delta, 1.4)) {
      b.sure = true;
      b.feeling = 'laugh';
      if (!this.found) { this.found = true; this.game.say(`${b.name} found it!`, 2); }
      b.stop('point', 1.4, { to: exit });
      return null;
    }
    if (b.sure) return this.waitThere(b, delta, exit, far, head);
    // Den andre fikk det med seg hvis den hørte det.
    if (this.found && this.left.some((o) => o.sure && gap(o, b) < 12) && Math.random() < delta) b.sure = true;
    if (far > FAR) { b.goal = null; return { x: head.x, z: head.z, close: 2.6, speed: b.who.speed }; }
    b.mark -= delta;
    if (b.mark < 0) {
      b.mark = between(5, 12);
      const r = Math.random();
      // Ser den noe å ta, peker den på det.
      const thing = (this.game.quest.items ?? []).find((t) => !t.taken && t.mesh && gap(t.mesh.position, b) < 6 && b.sees(t.mesh.position, 6));
      if (thing && far < 9) { b.stop('point', 1.4, { to: thing.mesh.position.clone() }); return null; }
      if (r < 0.4) { b.stop('search', between(0.6, 1.4)); return null; }
      if (r < 0.5 && far < 4) { b.stop('shrug', 0.9); return null; }
    }
    if (!b.goal || gap(b, b.goal) < 0.6) {
      const first = !b.goal;
      b.goal = this.next(b, head);
      if (!first && Math.random() < 0.45) { b.stop('search', between(0.4, 1.2)); return null; }
    }
    if (!b.goal) return far > 3.4 ? { x: head.x, z: head.z, close: 2.2, speed: 1.6 } : null;
    return { x: b.goal.x, z: b.goal.z, close: 0.5, speed: 1.65 + 0.5 * b.who.restless };
  }

  // Monsteret som er etter deg akkurat nå.
  chaser(reach) { const { head } = this.game; return this.dangers.filter((m) => !m.prey && !m.twin && m.hunter.state === 'jager' && m.hunter.stun <= 0 && gap(m.hunter, head) < reach).sort((p, q) => gap(p.hunter, head) - gap(q.hunter, head))[0]; }

  // Hjelpen fra en av vennene dine. Svarer med dit den skal, eller null.
  aid(b, delta) {
    const how = HELPS[b.who.pal];
    const { head } = this.game;
    b.ready = (b.ready ?? (how.first ? between(...how.first) : 2)) - delta;
    if (b.saves) {
      const { m, time } = b.saves;
      b.saves.time += delta;
      const { hunter } = m;
      if (time > 4 || hunter.stun > 0 || m.sunk > 0.5 || m.away > 0) { b.saves = null; return null; }
      if (gap(b, hunter) > how.near) return { x: hunter.x, z: hunter.z, close: how.near * 0.9, speed: 4.2 };
      hunter.stun = Math.max(hunter.stun, how.stun);
      m.shaking = true;
      this.game.spark?.(V((b.x + hunter.x) / 2, 1, (b.z + hunter.z) / 2), 24);
      b.saves = null;
      b.stop('beat', 1.6);
      return null;
    }
    if (b.ready > 0 || b.state === 'gjemt') return null;
    if (b.who.pal === 2) {
      const { exit } = this.chapter;
      if (this.found || b.state !== 'leter' || gap(b, head) > 6 || !b.sees(head, 7)) return null;
      // Han peker dit du må gå først, ikke rett gjennom veggen.
      b.ready = between(...how.again);
      const steps = this.steps(exit);
      const first = this.cells.filter(({ i, at }) => steps[i] >= 0 && gap(at, head) < 5 && !this.bane.wallsBetween(head.x, head.z, at.x, at.z)).sort((p, q) => steps[p.i] - steps[q.i])[0]?.at;
      if (!first) return null;
      b.says(pick(['This way. I am a genius.', 'I hacked the walls.', 'Trust me. This way.']), 'kom');
      b.stop('point', 2.2, { to: V(first.x, 1, first.z), said: true });
      b.goal = first;
      return null;
    }
    const m = this.chaser(how.far);
    if (!m || gap(b, m.hunter) > how.far + 3 || this.bane.wallsBetween(b.x, b.z, m.hunter.x, m.hunter.z)) return null;
    b.ready = between(...how.again);
    if (b.who.pal === 0) { b.says('Get behind me!', 'redd'); b.saves = { m, time: 0 }; b.feeling = 'brave'; Object.assign(b, { state: 'leter', plan: null }); return null; }
    b.says(pick(['Catch me, slowpoke!', 'Too slow!']), 'kom');
    this.lure(m, b);
    return null;
  }

  waitThere(b, delta, exit, far, head) {
    if (far > FAR + 6) { b.sure = false; return null; }
    if (gap(b, exit) > 2.1) return { x: exit.x, z: exit.z, close: 1.7, speed: b.who.speed * 0.85 };
    b.called = (b.called ?? between(2, 4)) - delta;
    if (b.called < 0) { b.called = between(3, 7); b.stop(b.sees(head, 14) ? 'wave' : 'hop', 1.4); if (far > 4) b.cry('sjimp-rop', 1.2); return null; }
    return { x: b.x, z: b.z, act: 'sit' };
  }

  // Et sted ingen har sett ennå, ikke for langt fra deg.
  next(b, head) {
    const mine = this.steps(b);
    const reach = STRAY[0] + (STRAY[1] - STRAY[0]) * b.who.nerve;
    const { forward } = this.game;
    let best = null;
    for (const { i, at } of this.cells) {
      if (mine[i] < 1 || gap(at, head) > reach) continue;
      const other = this.left.some((o) => o !== b && o.goal && gap(o.goal, at) < 4);
      const ahead = ((at.x - head.x) * forward.x + (at.z - head.z) * forward.z) / (gap(at, head) || 1);
      const cost = mine[i] + (this.seen.has(i) ? 9 : 0) + (other ? 4 : 0) - 2.5 * ahead + between(0, 6) * (1.3 - b.who.wits);
      if (!best || cost < best.cost) best = { cost, at };
    }
    return best?.at ?? null;
  }

  // --- Monstrene ---

  nearest(b, reach) {
    let best = null;
    for (const m of this.dangers) { const near = gap(m.hunter, b); if (near < reach && (!best || near < best.near) && (near < 2 || b.sees(m.hunter, reach))) best = { m, near }; }
    return best;
  }

  // Ser den et monster, stivner den, og så løper den. Svarer ja når den nettopp fikk øye på det.
  fear(b, delta) {
    if (b.state === 'flykter' || b.state === 'gjemt') return false;
    const risk = this.nearest(b, SPIES);
    if (!b.notices('monster', Boolean(risk), delta) || !risk) return false;
    this.bolt(b, risk.m.hunter, 0.25 + 0.5 * (1 - b.who.nerve) * Math.random());
    // Roper den, vet du hvor monsteret er.
    if (gap(b, this.game.head) < 12 && risk.near > 4 && Math.random() < b.who.nerve) b.stop('point', 0.7, { to: V(risk.m.hunter.x, 1.2, risk.m.hunter.z), cry: 'sjimp-skrik' });
    return true;
  }

  bolt(b, from, first = 0) {
    b.forget();
    b.cry(Math.random() < 0.5 ? 'sjimp-skrik' : 'sjimp-skrik2', 1.2);
    if (first > 0.15) b.stop('freeze', first, { fear: 1, to: V(from.x, 1.2, from.z) });
    Object.assign(b, { state: 'flykter', feeling: 'horror', goal: null, plan: null, fled: 0, trip: between(1.5, 5) + 2 * b.who.nerve });
  }

  run(b, delta) {
    const prey = this.game.monsters.find((m) => m.prey?.mate === b);
    const risk = prey ? { m: prey, near: gap(prey.hunter, b) } : this.nearest(b, SPIES);
    b.fled += delta;
    b.trip -= delta;
    if (b.trip < 0) { b.trip = between(4, 9); if (Math.random() < 0.45 * (1.2 - b.who.wits)) { b.stop('stumble', 0.75); return null; } }
    if (risk && b.glance < 0.2 && Math.random() < 0.3) { b.gaze = V(risk.m.hunter.x, 1.3, risk.m.hunter.z); b.glance = 0.5; }
    if (!risk && b.fled > 2.5) return this.calm(b);
    b.plan ??= this.escape(b, risk?.m.hunter ?? this.game.head);
    if (!b.plan) return { x: b.x, z: b.z, act: 'cower' };
    if (gap(b, b.plan.at) < 0.3) {
      if (b.plan.nook && !b.spotted) { Object.assign(b, { state: 'gjemt', feeling: 'scared', wait: between(4, 9) * (1.4 - b.who.nerve) }); return null; }
      b.plan = null;
      return null;
    }
    return { x: b.plan.at.x, z: b.plan.at.z, close: 0.2, speed: b.who.speed * 0.95 };
  }

  calm(b) {
    Object.assign(b, { state: 'leter', feeling: null, plan: null, goal: null, wait: between(0.3, 1) });
    b.forget();
    if (b.fled > 4) b.stop('pant', between(1, 2));
    return null;
  }

  hide(b) {
    const risk = this.dangers.map((m) => gap(m.hunter, b)).sort((p, q) => p - q)[0] ?? 99;
    if (b.spotted) { b.state = 'flykter'; b.plan = null; return null; }
    if (b.wait < 0 && risk > 5) { b.fled = 0; return this.calm(b); }
    return { x: b.x, z: b.z, act: 'freeze', more: { fear: 1 - 0.7 * b.who.nerve } };
  }

  // Bort fra monsteret, helst bak et forheng eller mot deg.
  escape(b, from) {
    const [mine, its] = [this.steps(b), this.steps(from)];
    const { head } = this.game;
    let best = null;
    for (const s of [...this.nooks.filter((n) => !this.bots.some((o) => o !== b && o.plan?.nook === n.nook)), ...shuffled(this.cells).slice(0, 30)]) {
      if (mine[s.i] < 2 || mine[s.i] > 14) continue;
      const lead = (its[s.i] < 0 ? 12 : its[s.i]) - mine[s.i];
      const good = 2 * Math.min(4, lead) - 0.3 * mine[s.i] + (s.nook ? 3 : 0) - 0.12 * gap(s.at, head) + between(0, 5) * (1.3 - b.who.wits);
      if (!best || good > best.good) best = { ...s, good };
    }
    return best;
  }

  // En som er tatt, kommer inn igjen her og lokker med seg monsteret som er etter deg. Den som styrer sendingen, kan be om det, se tvganger.js.
  rally(at) {
    const b = this.bots.find((o) => o.state === 'ute');
    if (!b) return;
    this.door = at;
    b.dispose();
    (this.waiting ??= []).unshift(b.file);
    Object.assign(this, { pauseJoin: 0, brave: b.name });
  }

  // De skal være med på moroa, men det er deg monstrene helst vil ha.
  hunted(delta) {
    const { game } = this;
    const { head } = game;
    for (const m of game.monsters) {
      const { hunter, prey } = m;
      if (m.twin) continue; // en venn over nett har det
      if (prey) {
        const b = prey.mate;
        Object.assign(prey.at, { x: b.x, z: b.z, hidden: b.safe || b.state === 'ute', running: b.pace > 1.8 });
        prey.eye.set(b.x, b.chimp.ground + 0.62 * b.size, b.z);
        // Kommer du i veien, er det deg det går etter.
        const you = !(b.who.pal === 1 && this.clock - prey.since < 5) && gap(hunter, head) < Math.max(gap(hunter, b), 5) && gap(hunter, head) < 9 && !this.bane.wallsBetween(hunter.x, hunter.z, head.x, head.z);
        if (hunter.state !== 'jager' || you || b.state === 'ute' || m.sunk > 0) { m.prey = null; m.fed = SPARED; }
        continue;
      }
      m.fed = (m.fed ?? 0) - delta;
      if (m.fed > 0 || hunter.stalks || hunter.state !== 'lusker' || m.sunk > 0 || m.away > 0 || hunter.wait > 0 || hunter.stun > 0) continue;
      for (const b of this.left) {
        if (b.safe || !hunter.sees({ x: b.x, z: b.z, running: b.pace > 1.8 })) continue;
        this.lure(m, b);
        break;
      }
    }
  }

  // Monsteret går etter b i stedet.
  lure(m, b) {
    const { hunter } = m;
    m.prey = { mate: b, at: { x: b.x, z: b.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(b.x, 0.62, b.z), since: this.clock, hit: () => this.take(b, m) };
    Object.assign(hunter, { state: 'jager', lost: 0, goal: { x: b.x, z: b.z } });
    m.voice.once('knurr', 1);
    if (b.state !== 'flykter') this.bolt(b, hunter, between(0.1, 0.4));
  }

  take(b, m) {
    const { game } = this;
    b.cry('sjimp-skrik2', 1.6);
    this.flash(b);
    game.sound.from('gjennom', [b.x, 0.9, b.z], { level: 0.9, rate: 1.6, reach: 5 });
    b.leave();
    Object.assign(b, { state: 'ute', nook: null, plan: null });
    m.prey = null;
    Object.assign(m.hunter, { state: 'lusker', goal: null, stun: TAKEN });
    game.say(this.told ? `${b.name} is out!` : `${b.name} is out!\nBack on the next floor.`, 2.5);
    this.told = true;
  }

  dispose() {
    this.letGo();
    super.dispose();
  }

  letGo() { for (const m of this.game.monsters ?? []) if (!m.twin) m.prey = null; }
}
