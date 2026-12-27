// Apene i Be a thing. De som gjemmer seg, gjør seg til en ting langs veggen. De klarer ikke å være helt stille: de kikker, skjelver når du er nær,
// piper litt, og flytter seg når ingen ser. De som leter, ser etter det som står rart eller rører seg, og dunker i det de tror er noen.
// De vet aldri mer enn det de har sett og hørt, og de tar ofte feil.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Paths } from './finsti.js';
import { centre, shuffled } from './ganger.js';
import { DISGUISES } from './lett.js';
import { Bot, Squad, between, gap, wrap } from './medspillere.js';
import { KINDS } from './ting.js';

const SIGHT = 8.5;       // så langt unna legger de merke til at noe er rart
const SURE = 1;          // så mistenksomme må de være for å gå bort og dunke
const KNOCK = 0.55;      // sekunder fra de løfter hånda til de dunker
const REACHES = 0.62;    // så nær tingen må de være, utenfor kanten av den
const LAUGH = 2.4;       // sekunder de ler når de har funnet noen
const HEARS = 9;         // så langt unna hører de en som lager lyd
const PEEPS = [8, 15];   // sekunder mellom lydene fra en ape som er en ting
const SNEAK = 0.75;      // farten når en ting flytter seg, i meter i sekundet

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

class Pretender extends Bot {
  // Løfter hånda og dunker i tingen. act.to er midten av den, og act.then det som skjer når den treffer.
  knock(delta, act) {
    this.turn(delta, act.to.x, act.to.z, 9);
    const t = act.time / KNOCK;
    const up = t < 0.7 ? smooth(t, 0, 0.7) : 1 - smooth(t, 0.7, 1);
    if (t >= 1 && !act.done) { act.done = true; act.then(); }
    return { look: act.to, hands: { R: this.at(-0.1, 0.42 + 0.55 * up, 0.24 + 0.24 * (1 - up)) } };
  }

  // Hendene foran øynene mens den teller.
  count(delta, act) {
    act.off ??= Math.random() * 9;
    const peek = Math.sin(act.time * 0.7 + act.off) > 0.8 ? 0.1 : 0;
    return { look: null, nod: V(0.12 + 0.04 * Math.sin(act.time * 5), 0, 0), hands: { L: this.at(0.085 + peek, 0.72 - peek, 0.27), R: this.at(-0.085 - peek * 0.4, 0.72 - peek, 0.27) } };
  }

  // Ler så den rister.
  giggle(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 1.1); }
    if (act.to) this.turn(delta, act.to.x, act.to.z, 6);
    const shake = 0.03 * Math.sin(act.time * 17);
    return { look: act.to ?? eye, nod: V(0.12 + shake, 0, 0), hands: { L: this.at(0.16, 0.36 + shake, 0.2), R: this.at(-0.16, 0.36 - shake, 0.2) } };
  }

  // Står den stille som en ting?
  get posing() { return Boolean(this.thing); }

  face() { return this.act?.name === 'giggle' ? 'laugh' : super.face(); }
}

export class Pretenders extends Squad {
  constructor(chapter) {
    const { game, bane, group } = chapter;
    super(game, group, { count: DISGUISES.apes, door: centre(bane.den), Kind: Pretender });
    Object.assign(this, { chapter, things: chapter.things, visits: new Map() });
    this.rooms = bane.inside.map((c) => centre(c));
    this.paths = new Paths(bane);
  }

  // Veien rundt både vegger og møbler, regnet ut et par ganger i sekundet.
  route(bot, goal) {
    const way = (bot.way ??= {});
    if (way.until > this.clock && gap(way.goal, goal) < 0.5 && gap(way.to, bot) > 0.15) return way.to;
    Object.assign(way, { until: this.clock + between(0.25, 0.45), goal: { x: goal.x, z: goal.z }, to: this.paths.next(bot, goal) ?? goal });
    return way.to;
  }

  get seekers() { return this.bots.filter((b) => b.role === 'seek'); }
  get hiders() { return this.bots.filter((b) => b.role === 'hide'); }
  get hunting() { return this.chapter.state === 'leter'; }

  // Alle som er med, må være her før første runde. all er sant når det ikke kommer flere.
  gather() {
    while (this.waiting?.length) {
      this.admit();
    }
    return this.bots.length;
  }

  // En annen leder. Apene står klare til det den sier.
  idle() {
    this.paths.chart();
    this.checked = new Set();
    for (const b of this.bots) { b.leave(); Object.assign(b, { thing: null, plan: null, role: null, chase: null, found: false, secret: false, mimics: null }); b.chimp.root.visible = true; }
  }

  // Den som ledet, er borte. Nå tenker de her, og går videre der de er.
  awake() {
    this.checked ??= new Set();
    for (const b of this.bots) {
      b.leave();
      b.forget();
      const { thing: t } = b;
      Object.assign(b, { role: b.role ?? 'seek', plan: t ? { kind: t.kind, at: { x: t.x, z: t.z }, turn: t.turn } : null, doubts: new Map(), target: null, goal: null, chase: null, heard: null, pause: 0, wait: between(0.2, 1), peep: between(...PEEPS), glint: between(2, 6), settled: 0, move: null, step: 0, mimics: null });
    }
  }

  // En ny runde. seeking er hvor mange av dem som leter.
  begin(seeking) {
    this.visits.clear();
    this.paths.chart();
    this.checked = new Set();
    const order = shuffled(this.bots);
    // De samme skal ikke lete hver gang.
    order.sort((a, b) => (a.sought ?? 0) - (b.sought ?? 0));
    order.forEach((b, i) => {
      b.leave();
      b.forget();
      Object.assign(b, { role: i < seeking ? 'seek' : 'hide', thing: null, plan: null, feeling: null, doubts: new Map(), target: null, goal: null, chase: null, heard: null, pause: 0, tired: 0, found: false, wait: between(0.2, 2.2), peep: between(...PEEPS), glint: between(2, 6), shy: 0, secret: false });
      b.chimp.root.visible = true;
      if (b.role === 'seek') b.sought = (b.sought ?? 0) + 1;
      const { x, z } = this.spawn();
      Object.assign(b.chimp, { x, z });
      for (const arm of b.chimp.own) arm.foot = null;
    });
    // De som gjemmer seg, er alt på vei når runden begynner.
    for (const b of this.hiders) {
      b.plan = this.nookFor(b);
      const from = shuffled(this.rooms).find((p) => gap(p, b.plan?.at ?? p) < 7 && gap(p, this.door) > 3 && this.free(p.x, p.z));
      if (from) Object.assign(b.chimp, { x: from.x, z: from.z });
    }
  }

  // Et ledig sted å stå, og noe å være der. De kloke velger noe som passer inn.
  nookFor(b, near = null) {
    const { things } = this;
    const taken = this.hiders.filter((o) => o !== b && o.plan).map((o) => o.plan.at);
    const free = shuffled(things.vacant).filter((p) => { const at = { x: p.wall[0], z: p.wall[1] }; return taken.every((t) => gap(t, at) > 1.6) && (!near || (gap(near, at) < 6 && gap(near, at) > 1.5)); });
    for (const p of free.slice(0, 24)) {
      const kinds = shuffled(things.kinds.filter((k) => Boolean(KINDS[k].big) === p.big && things.boxes[k].wide < 1.1));
      for (const kind of kinds.slice(0, 4)) {
        const spot = things.spot(p, kind);
        if (!things.fits(kind, spot, 0.05)) continue;
        const silly = Math.random() > b.who.wits + 0.35;
        return { kind, at: { x: spot.x + (silly ? p.out[0] * between(0.3, 0.6) : 0), z: spot.z + (silly ? p.out[1] * between(0.3, 0.6) : 0) }, turn: spot.turn + (silly ? between(-0.7, 0.7) : between(-0.08, 0.08)), front: { x: p.wall[0] + p.out[0] * 0.85, z: p.wall[1] + p.out[1] * 0.85 } };
      }
    }
    return null;
  }

  // Den gjør seg til en ting i en liten sky.
  become(b, plan) {
    b.thing = this.things.add(plan.kind, plan.at.x, plan.at.z, plan.turn, { fake: b });
    b.leave();
    b.secret = true;
    b.chimp.root.visible = false;
    Object.assign(b.chimp, { x: plan.at.x, z: plan.at.z });
    this.chapter.puff(b.thing, 0.5);
    b.settled = 0;
  }

  // Den er funnet, og blir med på å lete.
  pop(b, by) {
    const { thing } = b;
    if (!thing) return;
    this.things.remove(thing);
    this.chapter.puff(thing, 1);
    b.secret = false;
    b.chimp.root.visible = true;
    const out = { x: thing.x + Math.sin(thing.turn) * 0.5, z: thing.z + Math.cos(thing.turn) * 0.5 };
    Object.assign(b.chimp, this.free(out.x, out.z) ? out : { x: thing.x, z: thing.z });
    b.chimp.heading = thing.turn;
    Object.assign(b, { thing: null, plan: null, role: 'seek', found: true, doubts: new Map(), target: null, goal: null });
    this.game.sound.from('sjimp-skrik2', [b.x, 0.9, b.z], { level: 0.9, rate: b.rate + 0.15, reach: 5 });
    b.stop(Math.random() < 0.5 ? 'giggle' : 'shrug', between(1.4, 2.2), by ? { to: V(by.x, 0.7, by.z) } : {});
  }

  update(delta) {
    super.update(delta);
    const { head } = this.game;
    const { net } = this.chapter;
    if (net.follows) {
      if (net.rows.size) this.follow([...net.rows.keys()]);
      for (const b of [...this.bots]) net.puppet(b, delta);
      return;
    }
    for (const b of this.bots) {
      if (b.thing) { this.pose(b, delta, head); b.label(head); b.time += delta; continue; }
      const wish = b.role === 'seek' ? this.seek(b, delta) : this.hide(b, delta);
      if (b.thing) continue; // ble en ting nå
      b.update(delta, head, wish ?? { x: b.x, z: b.z });
      this.show(b);
    }
  }

  // Den tegnes bare når du kan se den.
  show(b) {
    const { head } = this.game;
    const far = gap(b, head);
    const clear = far < 22 && (far < 3 || !this.bane.wallsBetween(head.x, head.z, b.x, b.z) || [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([dx, dz]) => !this.bane.wallsBetween(head.x, head.z, b.x + dx, b.z + dz)));
    b.chimp.root.visible = clear;
    b.inked(far < 5);
  }

  // --- De som gjemmer seg ---

  hide(b, delta) {
    if (b.pause > 0) return null;
    if ((b.wait -= delta) > 0) return { x: b.x, z: b.z, act: 'search' };
    b.plan ??= this.nookFor(b);
    const { plan } = b;
    if (!plan) return { x: b.x, z: b.z, act: 'cower' };
    // Rekker den ikke fram i tide, må den ta det første og beste.
    const late = this.hunting || this.chapter.wait < 1.5;
    if (gap(b, plan.front) < 0.45 || late) { this.become(b, plan); return null; }
    return { x: plan.front.x, z: plan.front.z, close: 0.3, speed: b.who.speed * 0.95 };
  }

  // Dere som leter.
  get people() {
    const { chapter, game } = this;
    return [...(chapter.role === 'seek' ? [game] : []), ...chapter.net.seekers.map((p) => ({ head: p, forward: p.forward }))];
  }

  // De som kan se den nå. Du teller bare når det er du som leter.
  watchers(t) {
    const out = [];
    for (const { head, forward } of this.people) {
      const far = gap(head, t);
      const off = Math.abs(wrap(Math.atan2(t.x - head.x, t.z - head.z) - Math.atan2(forward.x, forward.z)));
      if (far < 15 && off < 0.95 && !this.bane.wallsBetween(head.x, head.z, t.x, t.z)) out.push({ at: head, far, off });
    }
    for (const s of this.seekers) if (!s.found && s.sees(t, 9)) out.push({ at: s, far: gap(s, t), off: 0.4 });
    return out;
  }

  // En ape som er en ting.
  pose(b, delta, head) {
    const { thing: t } = b;
    const { chapter } = this;
    b.settled += delta;
    const nearest = Math.min(99, ...this.people.map((p) => gap(p.head, t)), ...this.seekers.map((s) => gap(s, t)));
    b.look = (b.look ?? 0) - delta;
    if (b.look <= 0) { b.look = 0.12; b.seenBy = this.watchers(t); }
    const seen = b.seenBy ?? [];
    const straight = seen.some((w) => w.off < 0.3 && w.far < 9);
    // Skjelver når noen er nær. De modige klarer å stå stille.
    const fear = this.hunting ? clamp(1.3 - nearest / 3.6, 0, 1) * (1.15 - b.who.nerve) : 0;
    b.shake = (b.shake ?? 0) + (fear - (b.shake ?? 0)) * Math.min(1, delta * 3);
    t.lean = 0.036 * b.shake * Math.sin(b.time * 34);
    // Kikker når den tror ingen ser rett på den, og lukker øynene fort når noen gjør det.
    b.glint -= delta;
    const slow = 1.1 - 0.8 * (chapter.plan.sly ?? 0.3) - 0.2 * b.who.wits;
    b.eyed = straight && b.glint < 0 ? (b.eyed ?? 0) + delta : 0;
    if (b.glint < -2 || b.eyed > slow) b.glint = between(1.6, 4.2) * (1.3 - 0.6 * b.who.restless);
    const open = b.glint < 0 && !(b.step > 0) ? 1 : 0;
    t.open += (open - t.open) * Math.min(1, delta * (open ? 7 : 16));
    this.shuffle(b, t, delta, seen);
    if (!this.hunting) return;
    b.peep -= delta;
    if (b.peep < 0) {
      const last = chapter.wait < 25 ? 0.6 : 1;
      b.peep = between(...PEEPS) * last * (1.25 - 0.5 * b.who.restless);
      this.game.sound.from(Math.random() < 0.5 ? 'sjimp-klynk' : 'sjimp-klynk2', [t.x, 0.5, t.z], { level: 1.1, rate: b.rate + 0.35 + 0.2 * Math.random(), reach: 3.5 });
      t.squash = 0.1;
      for (const s of this.seekers) if (!s.found && gap(s, t) < HEARS) this.hears(s, t, 0.45);
    }
    if (t.grown >= 1) t.squash = Math.max(0, t.squash - delta * 0.35);
  }

  // Flytter seg et stykke når ingen ser, i små hopp. Ser noen på den, står den bom stille.
  shuffle(b, t, delta, seen) {
    const sly = this.chapter.plan.sly ?? 0.3;
    b.step = (b.step ?? 0);
    if (!b.move) {
      t.hop = Math.max(0, t.hop - delta * 0.8);
      if (!this.hunting || b.settled < 24 / (0.6 + sly) * (1.4 - b.who.restless) || seen.length) return;
      const next = this.nookFor(b, t);
      b.settled = between(-6, 4);
      if (!next) return;
      // Noen ganger er det lurere å bli til noe annet der den kommer.
      b.move = next;
      b.moving = 9;
      return;
    }
    const watched = seen.some((w) => w.off < 0.75 && w.far < 12);
    if (watched && Math.random() > 0.004) { b.step = 0; t.hop = Math.max(0, t.hop - delta * 1.2); return; }
    const { move } = b;
    // Kommer den ikke fram, blir den stående der den er.
    if ((b.moving -= delta) < 0) { b.move = null; b.step = 0; b.plan = { ...b.plan, at: { x: t.x, z: t.z } }; return; }
    const way = this.route(b, move.at);
    const far = gap(t, move.at);
    if (far < 0.08) {
      t.hop = 0;
      b.step = 0;
      b.move = null;
      b.plan = { ...move };
      if (move.kind !== t.kind && !seen.length) { this.things.remove(t); this.become(b, move); } else t.turn = move.turn;
      return;
    }
    const to = far < 0.8 ? move.at : way;
    const a = Math.atan2(to.x - t.x, to.z - t.z);
    const go = Math.min(far, SNEAK * (0.8 + 0.5 * sly) * delta);
    const before = b.step;
    b.step += delta * 3.2;
    t.hop = 0.055 * Math.abs(Math.sin(b.step * Math.PI));
    t.turn += wrap((far < 0.8 ? move.turn : a) - t.turn) * Math.min(1, delta * 6);
    t.x += Math.sin(a) * go;
    t.z += Math.cos(a) * go;
    Object.assign(b.chimp, { x: t.x, z: t.z });
    if (Math.floor(before) !== Math.floor(b.step)) this.game.sound.from('kokos', [t.x, 0.1, t.z], { level: 0.4, rate: 0.75 + 0.1 * Math.random(), reach: 3 });
  }

  // --- De som leter ---

  // Den hørte noe. Den vet omtrent hvor, og ser nøyere på det som står der.
  hears(b, at, much) {
    const off = 0.5 + 1.1 * (1 - b.who.wits);
    b.heard = { x: at.x + between(-off, off), z: at.z + between(-off, off), until: this.clock + 7 };
    for (const t of this.things.list) if (t.y === 0 && gap(t, at) < 1.5) this.doubt(b, t, much * between(0.3, 1));
  }

  doubt(b, t, much) {
    if (this.checked.has(t)) return;
    b.doubts.set(t, (b.doubts.get(t) ?? 0) + much);
  }

  // Alt den ser, vurderes. Det som står rart eller rører seg, blir den mistenksom på.
  suspect(b, delta) {
    const { chapter } = this;
    const sharp = (chapter.plan.sharp ?? 0.8) * (0.6 + 0.7 * b.who.wits) * (b.found ? 0.5 : 1);
    for (const t of this.things.list) {
      const person = t.fake === 'you' || t.fake?.friend;
      if ((t.y > 0 && !person) || this.checked.has(t)) continue;
      const far = gap(b, t);
      if (far > SIGHT || !b.sees(t, SIGHT)) continue;
      const close = 1.25 - far / SIGHT;
      const moves = person ? this.glides(t) : t.fake?.step > 0 && t.fake.move;
      const eyes = t.open > 0.5 && far < 4 ? 0.5 : 0;
      t.hunch ??= Math.random() ** 2; // noen ting ser bare mer mistenkelige ut
      t.weird ??= t.fake ? null : this.things.odd(t);
      const odd = t.weird ?? this.things.odd(t);
      this.doubt(b, t, delta * sharp * close * (t.hunch * 0.24 + 0.9 * odd ** 1.5 + eyes + (moves ? 2.6 : 0) + (t.fake?.shake > 0.5 ? 0.15 : 0)));
    }
  }

  // Rører denne seg? Det er en av dere.
  glides(t) { return t.fake === 'you' ? this.chapter.gliding : t.fake.gliding; }

  // Den av dere som den er etter, eller helst ville sett.
  quarry(b) {
    const { chapter } = this;
    const all = [...(chapter.plan.you === 'hide' && chapter.safe <= 0 && chapter.thing ? [chapter.thing] : []), ...chapter.net.hidden];
    if (b.chase && all.includes(b.chase.of)) return b.chase.of;
    return all.sort((p, q) => (this.glides(q) - this.glides(p)) * 99 + gap(p, b) - gap(q, b))[0] ?? null;
  }

  // Noen lagde lyd. De som er nær nok, hører den.
  alert(thing, much) { if (this.hunting) for (const b of this.seekers) if (gap(b, thing) < 12) this.hears(b, thing, much); }

  seek(b, delta) {
    const { chapter } = this;
    if (b.pause > 0) return null;
    if (chapter.state === 'gjem') return chapter.plan.you === 'hide' || !b.found ? { x: b.x, z: b.z, act: 'count' } : null;
    if (!this.hunting) return { x: b.x, z: b.z, act: chapter.happy ? 'hop' : 'sit' };
    if ((b.wait -= delta) > 0) return { x: b.x, z: b.z, act: 'search' };
    b.look = (b.look ?? 0) - delta;
    if (b.look <= 0) { b.look = 0.2; this.suspect(b, 0.2); }
    // En ting som går! Den som ser det, løper etter.
    const you = this.quarry(b);
    if (you) {
      const seen = b.sees(you, 11);
      if (b.notices('deg', this.glides(you) && seen, delta) || (b.chase && seen)) {
        if (!b.chase) { b.cry('sjimp-rop', 1.2); this.game.sound.from('sjimp-rop', [b.x, 0.8, b.z], { level: 0.8, rate: b.rate, reach: 6 }); }
        b.chase = { of: you, x: you.x, z: you.z, until: this.clock + 2.2 };
      }
      if (b.chase) {
        // Du kom deg unna. Den ser nøye på det som står der den så deg sist.
        if (this.clock > b.chase.until) { this.hears(b, b.chase, 0.75); b.chase = null; b.stop('shrug', 0.8); return null; }
        if (gap(b, you) - Math.max(you.wide, you.deep) / 2 < 0.75 && seen) {
          b.stop('knock', KNOCK + 0.1, { to: V(you.x, Math.min(0.9, you.y + you.high * 0.7), you.z), then: () => this.hit(b, you) });
          return null;
        }
        return { x: b.chase.x, z: b.chase.z, close: 0.4, speed: chapter.plan.run * (b.who.speed / 2.35), look: V(you.x, you.y + you.high / 2, you.z) };
      }
    } else b.chase = null;
    // Går bort til det den er mest mistenksom på.
    if (b.target && (this.checked.has(b.target) || !this.things.list.includes(b.target))) b.target = null;
    if (!b.target) {
      const list = [...b.doubts].filter(([t, s]) => s > SURE && !this.checked.has(t) && this.things.list.includes(t) && !this.seekers.some((o) => o !== b && o.target === t));
      if (list.length) {
        b.target = list.map(([t, s]) => [s - 0.12 * gap(b, t), t]).sort((p, q) => q[0] - p[0])[0][1];
        b.tries = 9;
        if (Math.random() < 0.5) { b.stop('point', 0.7, { to: V(b.target.x, b.target.high / 2, b.target.z) }); return null; }
      }
    }
    if (b.target) {
      const { target: t } = b;
      const near = gap(b, t) - Math.max(t.wide, t.deep) / 2;
      b.tries -= delta;
      if (b.tries < 0) { this.checked.add(t); b.target = null; return null; } // kommer ikke fram
      if (near < REACHES && !this.bane.wallsBetween(b.x, b.z, t.x, t.z)) {
        b.stop('knock', KNOCK + 0.1, { to: V(t.x, Math.min(0.7, t.high * 0.7), t.z), then: () => this.hit(b, t) });
        return null;
      }
      const out = t.fake ? { x: t.x + Math.sin(t.turn) * (t.deep / 2 + 0.4), z: t.z + Math.cos(t.turn) * (t.deep / 2 + 0.4) } : { x: t.x + Math.sin(t.turn) * (t.deep / 2 + 0.4), z: t.z + Math.cos(t.turn) * (t.deep / 2 + 0.4) };
      return { ...out, close: 0.25, speed: 1.55, look: { x: t.x, y: t.high / 2, z: t.z } };
    }
    if (b.heard) {
      if (this.clock > b.heard.until || gap(b, b.heard) < 1.2) { b.heard = null; b.stop('search', between(0.8, 1.5)); return null; }
      return { x: b.heard.x, z: b.heard.z, close: 1, speed: 1.7 };
    }
    // Ellers går den dit den ikke har vært på en stund.
    if (!b.goal) {
      const steps = this.steps(b);
      const cell = (p) => Math.floor(p.z / CELL) * 32 + Math.floor(p.x / CELL);
      const cost = (p) => { const s = steps[cell(p)]; return s < 1 ? 99 : 0.5 * s + 9 * Math.max(0, 1 - (this.clock - (this.visits.get(cell(p)) ?? -99)) / 40) + between(0, 5) + (this.seekers.some((o) => o !== b && o.goal && gap(o.goal, p) < 4) ? 4 : 0); };
      b.goal = this.rooms.filter((p) => this.free(p.x, p.z)).map((p) => [cost(p), p]).sort((p, q) => p[0] - q[0])[0]?.[1];
      if (!b.goal) return { x: b.x, z: b.z, act: 'search' };
    }
    this.visits.set(Math.floor(b.z / CELL) * 32 + Math.floor(b.x / CELL), this.clock);
    if (gap(b, b.goal) < 0.4) { b.goal = null; b.stop('search', between(0.5, 1.4)); return null; }
    return { x: b.goal.x, z: b.goal.z, close: 0.3, speed: 1.5 + 0.4 * b.who.restless };
  }

  // Hånda traff.
  hit(b, t) {
    const { chapter } = this;
    b.target = null;
    if (!this.things.list.includes(t)) { b.stop('shrug', 0.9); return; } // den rakk å stikke av
    if (gap(b, t) - Math.max(t.wide, t.deep) / 2 > REACHES + 0.4) { b.stop('oops', 1, { to: V(t.x, 0.4, t.z) }); return; }
    if (t.fake === 'you') { chapter.caught(b); return; }
    if (t.fake?.friend) { if (!t.fake.safe) { chapter.net.catches(t.fake); t.fake.safe = true; this.laugh(t); b.pause = 0; b.stop('giggle', 2.6, { to: V(t.x, 0.7, t.z) }); } return; }
    if (t.fake) { chapter.found(t.fake, b); b.stop('giggle', 1.4, { to: V(t.x, 0.6, t.z) }); return; }
    this.checked.add(t);
    t.squash = 0;
    this.game.sound.from('stot', [t.x, 0.5, t.z], { level: 0.5, rate: 1.3, reach: 4 });
    b.stop(Math.random() < 0.5 ? 'oops' : 'shrug', between(1, 1.7), { to: V(t.x, 0.5, t.z) });
  }

  // Alle som leter, ler en stund, og du får et forsprang.
  laugh(at) {
    for (const b of this.seekers) {
      b.chase = b.target = b.heard = null;
      b.doubts.clear();
      b.forget();
      if (gap(b, at) < 12) b.stop('giggle', LAUGH + between(0, 0.5), { to: V(at.x, 0.7, at.z) });
    }
  }

  // En av dem som er funnet, peker mot en som ikke er det.
  hint() {
    const { head } = this.game;
    const b = this.seekers.filter((o) => gap(o, head) < 9 && o.pause <= 0 && !this.bane.wallsBetween(o.x, o.z, head.x, head.z))[0];
    const t = this.hiders.map((o) => o.thing).filter(Boolean).sort((p, q) => gap(p, head) - gap(q, head))[0];
    if (t && b) b.stop('point', 1.6, { to: V(t.x, 0.5, t.z) });
    return t ?? null;
  }
}
