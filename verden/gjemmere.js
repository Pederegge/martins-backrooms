// Medspillerne i Gjemsel. De leter etter et sted mens lyset er på, åpner feil forheng, angrer seg og rekker det ikke alltid.
// I mørket står de stille så godt de kan. Noen mister nervene når det snuser, og noen flytter seg i det dummeste øyeblikket.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { centre } from './ganger.js';
import { Bot, Squad, between, gap } from './medspillere.js';

const HOLD = 0.4;        // så langt inn fra midten av ruta står de, bort fra forhenget
const LISTENS = 8;       // så langt unna hører de monsteret gå
const SPIES = 6.5;       // og så langt ser de det i mørket
const TAKEN = 0.9;       // sekunder monsteret står igjen etter at det tok en av dem
const NEVER = 1e9;

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;

class Hider extends Bot {
  // Skjult for monsteret?
  get safe() { return Boolean(this.nook) && this.nook.open < 0.35 && !this.spotted; }
}

export class Hiders extends Squad {
  constructor(chapter) {
    const { game, bane, group, curtains } = chapter;
    const { den } = bane;
    super(game, group, {
      count: 3, door: centre({ x: den.x, y: den.y + 0.5 }), Kind: Hider,
      // Et forheng som er for, skjuler det som er bak.
      blind: (bot, at) => { const [a, b] = [curtains.at(bot.x, bot.z), curtains.at(at.x, at.z)]; return a !== b && ((a && a.open < 0.35 && gap(at, bot) > 3) || (b && b.open < 0.35)); },
    });
    this.chapter = chapter;
    this.corners = bane.corners.map((c) => centre(c));
  }

  get monster() { return this.chapter.monster; }
  get dark() { return this.chapter.state === 'natt'; }
  get left() { return this.bots.filter((b) => b.state !== 'ute'); }

  // En ny natt. De som ble tatt, er med igjen.
  begin() {
    this.drop();
    for (const b of this.bots) {
      if (b.state === 'jubler') continue;
      if (b.state === 'ute') this.back(b);
      this.ready(b, between(0.4, 2.6));
      if (b.former) b.wrong.add(b.former); // samme sted to ganger er for dumt
    }
  }

  ready(b, wait) {
    b.forget();
    Object.assign(b, { state: 'leter', wait, plan: null, mark: null, spotted: false, feeling: null, secret: false, nerves: 0, patience: between(9, 30) * (1.4 - b.who.restless), wrong: new Set() });
  }

  back(b) {
    const at = this.spawn();
    Object.assign(b.chimp, { x: at.x, z: at.z, heading: at.heading ?? 0 });
    b.leave();
    b.chimp.root.visible = true;
    b.join();
  }

  // Forhenget en av dem står bak.
  behind(nook) { return this.bots.find((b) => b.state !== 'ute' && b.nook === nook); }

  // Hvor godt det lukter ape bak et forheng. Det trekker monsteret dit, og mer jo lenger de har stått der.
  smells(nook) {
    const b = this.behind(nook);
    return b ? 4 + Math.min(3, (b.stayed ?? 0) / 10) : 1;
  }

  // Alle som skal kunne dra forhengene til side.
  get walkers() { return this.left; }

  update(delta) {
    super.update(delta);
    if (this.waiting?.length && this.chapter.state === 'lys' && (this.pauseJoin = (this.pauseJoin ?? 0) - delta) <= 0) {
      this.pauseJoin = 0.8;
      const b = this.admit();
      if (b) this.ready(b, between(0.8, 2));
    }
    const { head } = this.game;
    for (const b of this.bots) {
      if (b.state === 'ute') { b.chimp.root.visible = b.plate.visible = false; continue; }
      const nook = this.chapter.curtains.at(b.x, b.z) ?? null;
      if (nook !== b.nook) { b.nook = nook; if (nook && this.monster.prey?.mate === b && this.monster.hunter.lost < 0.6) b.spotted = true; }
      if (b.state !== 'flykter') b.spotted = false;
      b.secret = this.dark && b.safe;
      b.update(delta, head, this.think(b, delta) ?? { x: b.x, z: b.z });
      this.draw(b, delta, head);
    }
    this.hunted(delta);
  }

  // Det som ikke kan ses, tegnes ikke.
  draw(b, delta, head) {
    b.spies = (b.spies ?? 0) - delta;
    if (b.spies > 0) return;
    b.spies = 0.1;
    const open = (dx, dz) => !this.bane.wallsBetween(head.x, head.z, b.x + dx, b.z + dz);
    const far = gap(b, head);
    b.chimp.root.visible = far < 4 || (far < 24 && (open(0, 0) || open(0.8, 0) || open(-0.8, 0) || open(0, 0.8) || open(0, -0.8)));
  }

  // Hva vil den nå? Svarer med et ønske, se Mate.update i apeliv.js.
  think(b, delta) {
    if (b.pause > 0) return null;
    b.wait -= delta;
    const here = { x: b.x, z: b.z };
    if (b.state === 'jubler') return b.wait > 0 ? this.cheer(b, delta) : (this.ready(b, 0), b.wrong.add(b.former), here);
    if (b.state === 'flykter') return this.run(b, delta);
    if (this.dark && this.fear(b, delta)) return here;
    if (b.state === 'leter') return this.look(b, delta) ?? here;
    return this.stay(b, delta);
  }

  // --- Mens de leter etter et sted ---

  look(b, delta) {
    const { head } = this.game;
    if (b.wait > 0) return { x: b.x, z: b.z, act: b.act?.name === 'hop' ? 'hop' : 'search' };
    if (!this.dark && this.greet(b, delta)) return null;
    if (!b.plan) {
      // Den må tenke seg om først.
      b.plan = this.choose(b);
      if (!b.plan) { b.wait = 1; return null; }
    }
    const { plan } = b;
    const hurry = this.dark || this.chapter.wait < 7;
    // Midt på veien stopper den og ser seg om, eller ombestemmer seg.
    b.doubt = (b.doubt ?? between(2, 6)) - delta;
    if (b.doubt < 0) {
      b.doubt = between(3, 9);
      if (!hurry && Math.random() < 0.6) {
        if (Math.random() < 0.35 * (1.3 - b.who.wits)) { b.wrong.add(plan); b.plan = null; }
        b.stop('search', between(0.5, 1.3));
        return null;
      }
      // Vet den om et ledig sted, og du ikke har funnet noe, peker den.
      const tip = !this.dark && !this.chapter.nook && gap(b, head) < 5 && b.sees(head, 5) && this.chapter.curtains.list.find((c) => c !== plan && !this.behind(c) && gap(c.middle, b) < 9 && b.sees(c.front, 9));
      if (tip && Math.random() < b.who.nerve) { b.stop('point', 1.5, { to: tip.middle.clone().setY(1) }); return null; }
    }
    // Er det noen der fra før? Det ser den først når den er framme.
    const { nook } = plan;
    if (nook) {
      const other = this.chapter.nook === nook ? head : this.behind(nook);
      if (other && other !== b && gap(b, plan.front) < 0.7) {
        b.wrong.add(nook);
        b.plan = null;
        b.stop('oops', between(0.7, 1.1), { to: other === head ? head : other.head });
        return null;
      }
    }
    const goal = nook && !this.inside(b, nook) && gap(b, plan.front) > 0.5 && !b.through ? plan.front : plan.at;
    b.through = goal === plan.at;
    if (goal === plan.at && gap(b, plan.at) < 0.2) { this.settle(b); return { x: b.x, z: b.z }; }
    const speed = this.dark ? (b.sneaks ? 1.1 : 1.9) : hurry ? b.who.speed : 1.3 + 0.5 * b.who.restless;
    return { x: goal.x, z: goal.z, close: 0.14, speed };
  }

  inside(b, nook) { return b.nook === nook; }

  // Et gjemmested. Den vet om dem som er i nærheten og dem den har vært innom, og de kloke tenker på hvor langt det er.
  choose(b) {
    const { list } = this.chapter.curtains;
    const steps = this.steps(b);
    const known = this.dark ? this.monster.hunter : null;
    const taken = new Set(this.bots.filter((o) => o !== b && o.plan?.nook && (o.nook === o.plan.nook || Math.random() < b.who.wits)).map((o) => o.plan.nook));
    if (this.chapter.nook && b.sees(this.game.head)) taken.add(this.chapter.nook);
    let best = null;
    for (const nook of list) {
      const far = steps[cellIndex(nook.x, nook.y)];
      if (far < 0 || b.wrong.has(nook) || taken.has(nook) || (this.dark && nook === this.chapter.nook)) continue;
      let cost = far * (1 + (1 - b.who.wits) * between(-0.6, 0.6)) + between(0, 4);
      if (nook === b.former) cost += 6;
      if (known && b.heard) cost -= 0.8 * Math.min(8, gap(nook.middle, b.heard));
      if (!best || cost < best.cost) best = { cost, nook };
    }
    // Er det kort tid igjen, eller tar den feil, blir det bare et hjørne.
    const time = this.dark ? 6 : this.chapter.wait;
    if (!best || (best.cost > time * 1.4 && Math.random() < 0.7) || Math.random() < 0.12 * (1.4 - b.who.wits)) {
      const corner = this.corners.filter((c) => gap(c, b) < 7 && this.bots.every((o) => o === b || gap(o.plan?.at ?? o, c) > 1.5) && gap(c, this.game.head) > 2).sort(() => Math.random() - 0.5)[0];
      if (corner) return { at: corner, front: corner };
    }
    b.through = false;
    if (!best) { b.wrong.clear(); return null; }
    const { nook } = best;
    return { nook, at: nook.middle.clone().addScaledVector(nook.out, -HOLD), front: nook.front };
  }

  settle(b) {
    Object.assign(b, { state: 'gjemt', wait: between(1, 3), sneaks: false, last: b.plan.nook ?? null, stayed: 0, through: false, doubt: null });
    b.wrong.clear();
    if (b.plan.nook) b.plan.nook.bot = b;
  }

  // --- Mens de gjemmer seg ---

  stay(b, delta) {
    const { plan } = b;
    const { game } = this;
    b.stayed += delta;
    const out = plan.nook ? plan.nook.front : b.squad.door;
    b.turn(delta, out.x, out.z, 4);
    // Du kom inn til den. Da må en av dere ut.
    if (plan.nook && this.chapter.nook === plan.nook && b.notices('trangt', true, delta, 2)) {
      b.wrong.add(plan.nook);
      Object.assign(b, { state: 'leter', plan: null, wait: 0, sneaks: this.dark });
      if (!this.dark) b.stop('shrug', 0.9);
      return null;
    }
    const { hunter } = this.monster;
    const near = this.dark && this.monster.sunk < 0.5 ? gap(b, hunter) : 99;
    const heard = near < LISTENS && b.notices('lyd', true, delta);
    b.heard = heard ? { x: hunter.x, z: hunter.z } : b.heard;
    const scared = clamp(1.3 - near / 5 - 0.5 * b.who.nerve, 0, 1);
    b.feeling = near < 4 ? (b.who.nerve > 0.8 ? 'brave' : 'scared') : this.dark ? 'calm' : 'happy';
    // Forhenget rører litt på seg når noen bak det ikke klarer å stå stille. Det ser du, og det ser monsteret også.
    if (plan.nook) {
      const still = 0.5 + 0.5 * Math.sin(b.time * 0.7) ** 3;
      if (this.chapter.search?.nook !== plan.nook) plan.nook.shiver = (0.004 + 0.02 * b.who.restless * still + 0.012 * scared) * (1 + Math.sin(b.time * (6 + 11 * scared)));
    }
    if (near < 5) return { x: b.x, z: b.z, act: 'freeze', more: { fear: 1 - 0.7 * b.who.nerve, to: V(hunter.x, 1.2, hunter.z) } };
    // Er du like ved, legger den en finger på munnen.
    if (this.dark && gap(b, game.head) < 2.6 && b.wait < 0 && b.sees(game.head, 3)) { b.wait = between(6, 12); b.stop('hush', 1.6); return null; }
    if (b.wait < 0) {
      b.wait = between(2.5, 7);
      const r = Math.random();
      if (r < 0.25 * b.who.restless + 0.05) b.cry(Math.random() < 0.5 ? 'sjimp-klynk' : 'sjimp-klynk2', 0.45);
      else if (r < 0.55) { b.stop('scratch', between(0.8, 1.6)); return null; }
    }
    // Etter en stund blir det for kjedelig, eller for skummelt, og den bytter plass. Den tror det er trygt.
    if (this.dark && b.stayed > b.patience && !heard && this.chapter.wait > 9) {
      b.wrong.add(plan.nook);
      Object.assign(b, { state: 'leter', plan: null, wait: between(0.2, 0.8), sneaks: b.who.wits > 0.4, patience: between(12, 32) * (1.4 - b.who.restless) });
      return null;
    }
    return { x: b.x, z: b.z, act: this.dark ? 'freeze' : 'sit', more: { fear: 0.15 } };
  }

  // Monsteret er i nærheten av en som er ute på gulvet. Først stivner den, og så løper den. Svarer ja mens den står stiv.
  fear(b, delta) {
    if (b.state !== 'leter' || b.safe) return false;
    const { hunter } = this.monster;
    const at = V(hunter.x, 1.2, hunter.z);
    const near = gap(b, hunter);
    const seen = this.monster.sunk < 0.5 && (near < SPIES && b.sees(hunter, SPIES) || near < 2);
    if (!b.notices('monster', seen, delta)) return false;
    b.heard = { x: hunter.x, z: hunter.z };
    this.bolt(b, 0.25 + 0.5 * (1 - b.who.nerve) * Math.random(), at);
    return true;
  }

  // Legger på sprang. first er hvor lenge den står stiv av skrekk før det.
  bolt(b, first = 0, at = null) {
    if (first > 0.15) b.stop('freeze', first, { fear: 1, to: at });
    b.cry(Math.random() < 0.5 ? 'sjimp-skrik' : 'sjimp-skrik2', 1.2);
    b.former = b.plan?.nook ?? b.former;
    Object.assign(b, { state: 'flykter', feeling: 'horror', plan: null, trip: between(1.2, 5) + 3 * b.who.nerve, fled: 0 });
  }

  run(b, delta) {
    const { hunter } = this.monster;
    const chased = this.monster.prey?.mate === b;
    b.fled += delta;
    b.trip -= delta;
    if (b.trip < 0) {
      b.trip = between(4, 9);
      if (Math.random() < 0.45 * (1.2 - b.who.wits)) { b.stop('stumble', 0.75); return null; }
    }
    // Den ser seg over skulderen når den løper.
    if (chased && b.glance < 0.2 && Math.random() < 0.3) { b.gaze = V(hunter.x, 1.3, hunter.z); b.glance = 0.5; }
    if (!b.plan || (b.plan.nook && b.plan.nook === this.chapter.nook)) b.plan = this.escape(b, hunter);
    if (!b.plan) return this.away(b, hunter);
    if (gap(b, b.plan.at) < 0.25) {
      // Den er framme. Så ingen den, blir den her. Ellers må den videre.
      if (chased && b.spotted) { b.former = b.plan.nook; b.plan = null; return null; }
      if (b.fled > 1.5 && !chased) {
        if (b.who.nerve < 0.6 || Math.random() < 0.5) b.stop('pant', between(1, 2));
        this.settle(b);
        b.feeling = 'scared';
        return null;
      }
      if (b.fled > 6 && gap(b, hunter) < 5) b.plan = null;
      return { x: b.x, z: b.z, act: 'freeze', more: { fear: 1, to: V(hunter.x, 1.2, hunter.z) } };
    }
    return { x: b.plan.at.x, z: b.plan.at.z, close: 0.2, speed: b.who.speed * 0.95 };
  }

  // Et sted å løpe til: den må komme dit før monsteret.
  escape(b, hunter) {
    const [mine, its] = [this.steps(b), this.steps(hunter)];
    const spots = [...this.chapter.curtains.list.filter((c) => c !== b.former && c !== this.chapter.nook && !this.behind(c)).map((nook) => ({ nook, i: cellIndex(nook.x, nook.y), at: nook.middle.clone().addScaledVector(nook.out, -HOLD), front: nook.front })),
      ...this.corners.map((c) => ({ i: cellIndex(Math.floor(c.x / CELL), Math.floor(c.z / CELL)), at: c, front: c, corner: true }))];
    let best = null;
    for (const s of spots) {
      if (mine[s.i] < 2) continue;
      const lead = (its[s.i] < 0 ? 12 : its[s.i]) - mine[s.i];
      const good = 2 * Math.min(4, lead) - 0.35 * mine[s.i] - (s.corner ? 4 : 0) + between(0, 5) * (1.3 - b.who.wits);
      if (!best || good > best.good) best = { ...s, good };
    }
    return best;
  }

  away(b, hunter) {
    const at = this.guide.near(b, 2, 5);
    return at && gap(at, hunter) > gap(b, hunter) ? { ...at, close: 0.4, speed: b.who.speed } : { x: b.x, z: b.z, act: 'cower' };
  }

  // --- Monsteret ---

  // Det snuser ved forhenget til en av dem. Hvor lenge holder den ut?
  sniffed(b, delta, limit) {
    b.nerves ||= Math.random() < 0.35 + 0.45 * (1 - b.who.nerve) + 0.25 * b.who.restless * Math.random() ? between(0.35, 0.95) * limit : NEVER;
    b.sniffs = (b.sniffs ?? 0) + delta;
    if (b.sniffs < b.nerves) return false;
    b.sniffs = b.nerves = 0;
    return true;
  }

  // Den ble funnet bak forhenget og må løpe.
  flush(b) {
    b.stop('oops', 0.35, { to: this.monster.root.position.clone().setY(1.4) });
    this.bolt(b);
    this.chase(b);
  }

  // Setter monsteret på sporet av en av dem.
  chase(b) {
    const { monster } = this;
    const { hunter } = monster;
    monster.prey = { mate: b, at: { x: b.x, z: b.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(b.x, 0.62, b.z), hit: () => this.take(b) };
    Object.assign(hunter, { state: 'jager', lost: 0, stun: 0, goal: { x: b.x, z: b.z } });
    monster.voice.once('knurr', 1);
    b.notices('monster', true, 9);
    if (b.state !== 'flykter') this.bolt(b, between(0.1, 0.4), V(hunter.x, 1.2, hunter.z));
  }

  // Ingen er jaget lenger.
  drop() { if (this.monster) this.monster.prey = null; }

  hunted(delta) {
    const { monster, chapter } = this;
    if (!this.dark || chapter.rip || monster.sunk > 0) { if (monster?.prey) this.drop(); return; }
    const { hunter } = monster;
    const { prey } = monster;
    if (prey) {
      const b = prey.mate;
      Object.assign(prey.at, { x: b.x, z: b.z, hidden: b.safe || b.state === 'ute', running: b.pace > 1.8 });
      prey.eye.set(b.x, b.chimp.ground + 0.62 * b.size, b.z);
      const { head } = this.game;
      // Kommer du i veien, er det deg det går etter.
      const you = !chapter.unseen && gap(hunter, head) < Math.min(gap(hunter, b), chapter.plan.sight * 0.8) && !this.bane.wallsBetween(hunter.x, hunter.z, head.x, head.z);
      if (hunter.state !== 'jager' || you) {
        this.drop();
        if (!you) { hunter.goal = null; chapter.choose(); }
        if (b.state === 'flykter') b.fled = Math.max(b.fled, 2);
      }
      return;
    }
    // Det ser dem når de er ute på gulvet, akkurat som det ser deg.
    if (hunter.state !== 'lusker' || hunter.tired > 0 || hunter.wait > 0 || hunter.stun > 0) return;
    const { sight } = hunter.choices;
    for (const b of this.left) {
      if (b.safe || b.state === 'jubler') continue;
      hunter.choices.sight = chapter.plan.sight * (b.pace < 0.3 ? 0.55 : 1);
      const seen = hunter.sees({ x: b.x, z: b.z, running: b.pace > 1.8 });
      hunter.choices.sight = sight;
      if (seen) { chapter.stopSearch(); this.chase(b); return; }
    }
  }

  // Tatt. Den er ute til neste natt.
  take(b) {
    const { monster, game } = this;
    b.cry('sjimp-skrik2', 1.6);
    this.flash(b);
    game.sound.from('gjennom', [b.x, 0.9, b.z], { level: 0.9, rate: 1.6, reach: 5 });
    b.leave();
    Object.assign(b, { state: 'ute', nook: null, plan: null });
    this.drop();
    Object.assign(monster.hunter, { state: 'lusker', goal: null, stun: TAKEN, chased: 0 });
    const left = this.left.length;
    game.say(`${b.name} is out!\n${left ? `${left + 1} left` : 'Only you left'}`, 2.5);
    this.chapter.choose();
  }

  // Natta er over. De som klarte seg, kommer fram og feirer.
  survive() {
    this.drop();
    for (const b of this.left) {
      const walked = b.state === 'flykter';
      Object.assign(b, { state: 'jubler', wait: between(5, 8), fived: false, feeling: null, hold: between(0.3, 1.4) });
      if (walked) b.stop('pant', 1);
    }
  }

  cheer(b, delta) {
    const { head } = this.game;
    b.secret = false;
    if ((b.hold -= delta) > 0) return { x: b.x, z: b.z, act: 'search' };
    const far = gap(b, head);
    // Er du i nærheten, kommer den for å slå i hånda di.
    if (!b.fived && far < 9 && !this.bots.some((o) => o !== b && o.act?.name === 'five')) {
      if (far > 1.25) return { x: head.x, z: head.z, close: 1.15, speed: b.who.speed * 0.8 };
      b.fived = true;
      b.wait = Math.max(b.wait, 3.6);
      b.stop('five', 3.2);
      return null;
    }
    return { x: b.x, z: b.z, act: b.who.nerve > 0.75 ? 'beat' : 'hop' };
  }
}
