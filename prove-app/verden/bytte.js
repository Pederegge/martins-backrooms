// Apene i Be the monster. Først velger de monster ved skjermen sammen med deg. Er de ikke monster denne runden, løper de for å finne et sted, kikker ut når de ikke
// klarer å vente, erter på avstand, mister nervene, snubler og flytter seg i det dummeste øyeblikket. Den som blir tatt, jakter på de andre, også på deg.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { centre, shuffled } from './ganger.js';
import { CATCH } from './lett.js';
import { Bot, Squad, between, gap } from './medspillere.js';
import { throwable } from '../monstre/kastevaapen.js';

// Vennene over nett er med som apene, se Pal i monsternett.js. Leder en av dem, tenker apene der, og her gjør de bare det samme.

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest
const HOLD = 0.35;       // så langt inn fra midten av ruta står de, bort fra forhenget
const NOTICE = 6.5;      // så nær må du være før en som ikke er skjult, legger på sprang
const LISTENS = 5;       // så langt unna hører de deg gå
const NEAR = 3.2;        // er du så nær, løper den en ny vei hvis den er på vei mot deg
const SHOWN = 20;        // lenger unna enn dette tegnes de ikke, i meter
const PEEPS = [5, 11];   // sekunder mellom lydene fra en som gjemmer seg
const TOUCH = 0.7;       // så nær må en på laget ditt være for å ta en annen
const LUCK = 0.55;       // og så ofte får den tak når den prøver
const SIGHT = 9;         // så langt ser de på laget ditt
const TURNS = 1.7;       // sekunder det tar å bli med på laget
const [STUCK, DIZZY, SLOW] = [5, 2.4, 5]; // sekunder den sitter i nettet, er ør etter et smell, og går sakte etter syre
const LIMPS = 0.5;       // så mye av farten har den da
const BLOWN = 1.2;       // sekunder forhenget blafrer etter et smell
const NEVER = 1e9;
const NOISY = 0.3;       // så mye kan en venn røre seg mens det snuser
const SOUNDS = { 'sjimp-klynk': [1.2, 3.5], 'sjimp-klynk2': [1.2, 3.5], 'sjimp-skrik': [1.1, 5], 'sjimp-skrik2': [1.1, 5] }; // hvor høyt, og hvor langt det bærer
// Monstrene de kan velge. Figurene er laget for å gå i trange ganger.
export const BEASTS = ['vanlig', 'liten', 'stor', 'sag', 'kryper', 'hornet', 'sagmann'];

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

class Runner extends Bot {
  // Navnet den har i reglene.
  get id() { return this.name; }
  // Skjult bak et forheng som er for?
  get safe() { return Boolean(this.nook) && this.nook.open < 0.35 && !this.spotted; }

  // Hendene foran øynene. Av og til kikker den mellom fingrene.
  cover(delta, act) {
    act.off ??= Math.random() * 9;
    const peek = Math.sin(act.time * 0.8 + act.off) > 0.55 ? 0.13 : 0;
    const shake = 0.008 * Math.sin(this.time * 31);
    return { look: null, hands: { L: this.at(0.085 + peek * 0.6 + shake, 0.72 - peek * 1.6, 0.27), R: this.at(-0.085 - peek * 0.6 + shake, 0.72 - peek * 1.6, 0.27) } };
  }

  // Skjelver, krøker seg sammen og reiser seg som en av dine.
  turned(delta, act, eye) {
    const t = Math.min(1, act.time / act.length);
    const rise = smooth(t, 0.55, 0.85);
    const shake = 0.05 * (1 - rise) * Math.sin(act.time * 37);
    this.turn(delta, eye.x, eye.z, 4 * rise);
    if (rise > 0.3 && !act.said) { act.said = true; this.cry('sjimp-rop', 1.2); }
    return { look: rise > 0.2 ? eye : null, roll: shake, nod: V(0.5 * (1 - rise), 0, 0), hands: { L: this.at(0.12 + 0.3 * rise, 0.5 + 0.35 * rise + shake, 0.2), R: this.at(-0.12 - 0.3 * rise, 0.5 + 0.35 * rise - shake, 0.2) } };
  }

  face() {
    if (this.team) return this.act?.name === 'turned' && this.act.time < 0.9 ? 'horror' : 'brave';
    return super.face();
  }

  label(eye) {
    super.label(eye);
    if (this.team || this.beast) this.plate.material.color.setRGB(1, 0.5, 0.32);
  }
}

export class Prey extends Squad {
  constructor(chapter) {
    const { game, bane, group, curtains } = chapter;
    super(game, group, {
      count: CATCH.apes, door: centre({ x: bane.den.x, y: bane.den.y + 0.4 }), Kind: Runner,
      // Et forheng som er for, skjuler det som er bak. Den som står bak det, ser ut gjennom sprekken når noen er nær.
      blind: (bot, at) => { const [a, b] = [curtains.at(bot.x, bot.z), curtains.at(at.x, at.z)]; return a !== b && ((a && a.open < 0.35 && gap(at, bot) > 3) || (b && b.open < 0.35)); },
    });
    this.chapter = chapter;
    this.webs = [];
    this.places = [
      ...curtains.list.map((nook) => {
        const out = V(SIDES[nook.side][0], 0, SIDES[nook.side][1]);
        return { nook, out, cell: cellIndex(nook.x, nook.y), at: nook.middle.clone().addScaledVector(out, -HOLD), front: nook.middle.clone().addScaledVector(out, 1.3) };
      }),
      ...bane.corners.map((c) => {
        const at = centre(c);
        const way = SIDES.find(([dx, dz]) => !bane.wallsBetween(at.x, at.z, at.x + 2 * dx, at.z + 2 * dz)) ?? SIDES[0];
        return { nook: null, out: V(way[0], 0, way[1]), cell: cellIndex(c.x, c.y), at, front: at };
      }),
    ];
    // Der det står noe i kroken, er det ikke plass til en ape.
    this.places = this.places.filter((p) => p.nook || !bane.furniture?.touches(p.at.x, 0.1, p.at.z, 0.35));
    this.inside = bane.inside.map((c) => centre(c));
    this.den = centre({ x: bane.den.x, y: bane.den.y + 0.5 });
  }

  get hunting() { return this.chapter.state === 'jakt'; }
  get net() { return this.chapter.net; }
  get pals() { return this.net.pals.filter((p) => p.here); }
  get everyone() { return [...this.bots, ...this.pals]; }
  get left() { return this.everyone.filter((b) => !b.team && !b.beast); }
  get team() { return this.bots.filter((b) => b.team); }
  // Apene i spillet som går her på egne bein.
  get walkers() { return this.bots.filter((b) => !b.beast); }

  // Den som gjemmer seg bak dette forhenget.
  behind(nook) { return this.left.find((b) => b.nook === nook); }

  // Alle som er farlige for en som ikke er tatt.
  get threats() {
    if (!this.hunting) return [];
    const { chapter } = this;
    return [...(chapter.beast ? [this.game.head] : []), ...chapter.seekers.filter((s) => s.monster.sunk < 0.5).map((s) => s.hunter), ...this.team.filter((b) => b.awake), ...this.pals.filter((p) => p.team)];
  }

  // Er det nok aper hentet til å begynne?
  get ready() { return this.fetched || this.bots.length >= this.room; }

  // Så mange aper er det plass til. En venn tar plassen til en av dem.
  get room() { return CATCH.apes - this.net.pals.length; }

  // En ape lager lyd, og vennene hører den også.
  sounds(b, name) {
    if (!(name in SOUNDS)) return;
    const [level, reach] = SOUNDS[name];
    this.game.sound.from(name, [b.x, 0.9, b.z], { level, rate: b.rate + 0.1 * Math.random(), reach });
    if (this.net.leads && this.net.company) this.net.tell('lyd', { b: b.id, n: name });
  }

  // Forhenget skjelver når den bak det er redd.
  shiver(b, near) {
    const fear = clamp(1.3 - near / 5 - 0.5 * b.who.nerve, 0, 1);
    if (b.nook) b.nook.shiver = near < 6 ? (0.004 + 0.02 * fear) * (1 + Math.sin(b.time * (7 + 12 * fear))) : 0.006 * b.who.restless * (1 + Math.sin(b.time * 3)) * Math.max(0, Math.sin(b.time * 0.6)) ** 3;
    return fear;
  }

  // --- I startrommet, mens alle velger ---

  // De kommer inn én om gangen den første gangen.
  arrive(delta) {
    if (this.bots.length > this.room) { const b = this.bots.at(-1); this.part(b); this.chapter.hunt.drop(b.id); return null; }
    if (!this.waiting?.length || this.bots.length >= this.room || (this.next = (this.next ?? 0) - delta) > 0) return null;
    this.next = 0.5;
    const b = this.admit();
    if (b) this.home(b, this.bots.length - 1);
    return b;
  }

  // Alle står i en halvsirkel rundt skjermen.
  gather() { this.bots.forEach((b, i) => { this.home(b, i); Object.assign(b.chimp, { x: b.seat.x, z: b.seat.z, heading: Math.atan2(this.chapter.board.at.x - b.seat.x, this.chapter.board.at.z + 1 - b.seat.z) }); }); }

  home(b, i) {
    b.leave();
    b.forget();
    for (const arm of b.chimp.own) arm.foot = null;
    const { at } = this.chapter.board;
    const [x, z] = [[-1.12, -0.05], [1.15, -0.1], [-1.75, 0.3], [1.75, -0.3], [-1.6, -0.6], [1.5, -0.85]][i % 6];
    Object.assign(b, { state: 'velger', team: false, beast: false, awake: false, spotted: false, secret: false, shown: 0, red: 0, tired: 0, pause: 0, plan: null, known: null, goal: null, nook: null, feeling: null, webbed: 0, dizzy: 0, slow: 0, seat: V(at.x + x, 0, at.z + z), thinks: between(1.2, 5.5), minds: Math.random() < 0.35 + 0.5 * b.who.restless ? 1 : 0, wish: null });
    b.chimp.root.visible = true;
  }

  // Den ser på skjermen, peker på det den vil ha, og ombestemmer seg iblant.
  pick(b, delta) {
    const { hunt, board } = this.chapter;
    const p = hunt.get(b.id);
    if (gap(b, b.seat) > 0.25) return { x: b.seat.x, z: b.seat.z, close: 0.15, speed: 1.4 };
    const here = { x: b.x, z: b.z };
    if (hunt.state !== 'velger' || !p) return { ...here, act: hunt.state === 'slutt' && hunt.table[0]?.id === b.id ? 'hop' : undefined };
    if (p.ready) return { ...here, act: (b.calm = (b.calm ?? 0) - delta) < -3 && Math.random() < 0.01 ? 'scratch' : undefined };
    b.thinks -= delta;
    const hurry = hunt.wait < 4;
    if (b.wish) {
      if (b.thinks > 0 && !hurry) return { ...here, act: 'search' };
      hunt.choose(b.id, b.wish);
      b.wish = null;
      b.thinks = between(1, 3.5);
      return null;
    }
    if (b.thinks > 0 && !hurry) { b.turn(delta, board.at.x, board.at.z, 5); return { ...here, act: 'search' }; }
    if (!p.kind || b.minds > 0) {
      if (p.kind) b.minds--;
      b.wish = shuffled(BEASTS.filter((k) => k !== p.kind))[0];
      b.thinks = between(0.6, 1.1);
      b.stop('point', between(0.8, 1.2), { to: board.placeOf(b.wish) });
      return null;
    }
    hunt.ready(b.id);
    b.stop(p.monster ? 'beat' : Math.random() < 0.5 ? 'hop' : 'wave', between(0.9, 1.4));
    return null;
  }

  // --- Runden begynner ---

  // Alle som ikke er monster, finner et sted. Er de sammen med deg i rommet, løper de ut. Ellers er de alt på vei.
  scatter(away) {
    const { hunt } = this.chapter;
    const free = shuffled(this.places).sort((a, b) => Boolean(b.nook) - Boolean(a.nook));
    const apes = this.bots.filter((b) => !hunt.get(b.id)?.monster);
    const cloths = Math.min(Math.ceil(apes.length * 0.6), free.filter((p) => p.nook).length);
    const chosen = shuffled([...free.slice(0, cloths), ...shuffled(free.slice(cloths)).slice(0, apes.length - cloths)]);
    apes.forEach((b, i) => { this.start(b, chosen[i % chosen.length], away); });
    for (const b of this.bots) if (!apes.includes(b)) { b.leave(); Object.assign(b, { state: 'teller', team: false, beast: false }); }
  }

  // away setter den et stykke unna stedet den vil gjemme seg. Uten plan finner den et sted selv.
  start(b, plan, away) {
    const steps = away && this.steps(plan.at);
    const far = (p) => steps[cellIndex(Math.floor(p.x / CELL), Math.floor(p.z / CELL))];
    const from = !away ? null : shuffled(this.inside).find((p) => far(p) > 2 && far(p) < 7 && this.free(p.x, p.z) && (!this.hunting || this.bane.wallsBetween(p.x, p.z, this.game.head.x, this.game.head.z))) ?? plan.at;
    if (from) Object.assign(b.chimp, { x: from.x, z: from.z, heading: Math.random() * 6 });
    b.leave();
    b.forget();
    for (const arm of b.chimp.own) arm.foot = null;
    Object.assign(b, { team: false, awake: false, state: 'leter', plan, wait: between(0.2, away ? 3.5 : 1.6) * (1.3 - b.who.wits * 0.5), beast: false, spotted: false, nerves: 0, feeling: null, shown: 0, peep: between(...PEEPS), breath: CATCH.breath, tired: 0, pause: 0, nook: null, known: null, goal: null, mark: null, sneaks: false, webbed: 0, dizzy: 0, slow: 0 });
  }

  update(delta) {
    super.update(delta);
    const { head } = this.game;
    this.recover(delta);
    for (const c of this.chapter.curtains.list) c.shiver = 0;
    for (const b of this.bots) {
      if (b.beast) { b.chimp.root.visible = b.plate.visible = false; continue; } // nå er den et monster, se leteren.js
      b.nook = this.chapter.curtains.at(b.x, b.z) ?? null;
      if (b.state !== 'flykter') b.spotted = false;
      b.shown = Math.max(0, b.shown - delta);
      b.secret = !b.team && b.safe;
      this.draw(b, delta, head);
      if (!this.net.leads) { this.net.puppet(b, delta); if (b.state === 'gjemt') this.shiver(b, Math.min(99, ...this.threats.map((t) => gap(t, b)))); this.colour(b, delta, head); continue; }
      b.update(delta, head, this.want(b, delta) ?? { x: b.x, z: b.z, act: b.state === 'flykter' && b.pause <= 0 ? 'freeze' : undefined });
      this.colour(b, delta, head);
    }
  }

  want(b, delta) {
    if (b.pause > 0) return null;
    if (b.state === 'velger') return this.pick(b, delta);
    if (b.state === 'teller') return { x: b.x, z: b.z, act: 'cover' }; // den teller med hendene foran øynene
    return b.team ? this.stalk(b, delta) : this.think(b, delta);
  }

  // Det som ikke kan ses, tegnes ikke.
  draw(b, delta, head) {
    b.spies = (b.spies ?? 0) - delta;
    const far = gap(b, head);
    if (b.spies <= 0) {
      b.spies = 0.1;
      const open = (dx, dz) => !this.bane.wallsBetween(head.x, head.z, b.x + dx, b.z + dz);
      const clear = far < SHOWN && open(0, 0);
      const cloth = b.nook && b.safe && this.chapter.curtains.at(head.x, head.z) !== b.nook;
      b.seen = clear && !cloth;
      b.drawn = far < SHOWN && (clear || far < 4 || open(0.8, 0) || open(-0.8, 0) || open(0, 0.8) || open(0, -0.8));
    }
    b.chimp.root.visible = b.drawn || b.shown > 0;
    b.inked(!b.team && far < (b.state === 'velger' ? 1.8 : b.lined ? 5.5 : 4.5)); // gløden er omriss nok for dem på laget ditt
    b.lined = !b.team && far < 5.5 && (b.lined || far < 4.5);
  }

  // Et monster ser godt i mørket. Etter et brøl skinner de gjennom veggene, og de på laget ditt gløder rødt.
  colour(b, delta, head) {
    const { uFront, uAura, uTorch } = b.chimp.figure.uniforms;
    uTorch.value = 0.55 * Math.max(0, 1 - gap(b, head) / 9);
    const glow = Math.min(1, b.shown / 0.8);
    uFront.value = glow > 0 ? 1 : 0;
    b.red = (b.red ?? 0) + ((b.team ? 1 : 0) - (b.red ?? 0)) * Math.min(1, delta * 1.6);
    const red = b.red * (0.8 + 0.2 * Math.sin(b.time * 2.3)) + (b.act?.name === 'turned' ? 1.5 * Math.sin(Math.PI * Math.min(1, b.act.time / b.act.length)) : 0);
    uAura.value.set(0.5 * glow + 0.2 * red, 0.2 * glow + 0.025 * red, 0.03 * glow + 0.01 * red);
  }

  // Har den nerver til å stå stille mens det snuser? Svarer ja når den røper seg.
  sniffed(b, delta, limit, time) {
    // En venn må stå stille, akkurat som du.
    if (b.pal) {
      if (time < delta * 2) b.noise = 0;
      if (time > 1) b.noise = Math.max(0, b.noise + delta * (1.6 * Math.max(0, b.pace - 0.2) + 0.5 * Math.max(0, b.wave - 0.45) - 0.08));
      return b.noise > NOISY;
    }
    b.nerves ||= Math.random() < 0.35 + 0.45 * (1 - b.who.nerve) + 0.25 * b.who.restless * Math.random() ? between(0.35, 0.95) * limit : NEVER;
    b.sniffs = (b.sniffs ?? 0) + delta;
    if (b.sniffs < b.nerves) return false;
    b.sniffs = b.nerves = 0;
    return true;
  }

  // Det farligste den vet om, som { at, near, seen }. Den må se det eller høre det.
  danger(b) {
    let worst = null;
    for (const at of this.threats) {
      const near = gap(b, at);
      if (near > SHOWN || (worst && near > worst.near)) continue;
      const seen = near < NOTICE * 1.6 && b.sees(at, NOTICE * 1.6);
      if (seen || near < LISTENS) worst = { at, near, seen };
    }
    return worst;
  }

  // --- De som ikke er tatt ---

  think(b, delta) {
    if (b.pause > 0) return null;
    b.wait -= delta;
    const risk = this.danger(b);
    this.peep(b, delta);
    if (b.state === 'flykter') return this.flee(b, delta, risk);
    if (b.state === 'gjemt') return this.sit(b, delta, risk);
    return this.seek(b, delta, risk);
  }

  // Helt stille klarer de ikke å være.
  peep(b, delta) {
    if (!this.hunting || b.state !== 'gjemt') return;
    b.peep -= delta;
    if (b.peep > 0) return;
    b.peep = between(...PEEPS) * (this.left.length > 1 ? 1 : 0.5);
    this.sounds(b, Math.random() < 0.5 ? 'sjimp-klynk' : 'sjimp-klynk2');
    // De på laget ditt hører det også, men ikke helt nøyaktig hvor det kom fra.
    for (const o of this.team) if (!o.known && gap(o, b) < 9 && Math.random() < 0.3 + 0.5 * o.who.wits) o.goal = shuffled(this.places).sort((p, q) => gap(p.at, b) - gap(q.at, b))[Math.random() < o.who.wits ? 0 : 1];
  }

  // På vei til et gjemmested.
  seek(b, delta, risk) {
    if (b.wait > 0) return { x: b.x, z: b.z, act: 'search' };
    if (risk && b.notices('fare', risk.seen && risk.near < NOTICE || risk.near < 2, delta)) { this.bolt(b, risk); return null; }
    b.plan ??= this.escape(b);
    const { plan } = b;
    if (!plan) return { x: b.x, z: b.z, act: 'cower' };
    if (gap(b, plan.at) < 0.22) { this.settle(b); return null; }
    const goal = plan.nook && b.nook !== plan.nook && gap(b, plan.front) > 0.5 && !b.through ? plan.front : plan.at;
    b.through = goal === plan.at && Boolean(plan.nook);
    return { x: goal.x, z: goal.z, close: 0.15, speed: b.sneaks ? 1.15 : 0.95 * this.pace(b) };
  }

  // Så fort løper den nå.
  pace(b) { return this.chapter.plan.run * (b.who.speed / 2.35) * (b.slow > 0 ? LIMPS : 1); }

  settle(b) {
    const { round } = this.chapter;
    b.forget();
    Object.assign(b, { state: 'gjemt', through: false, sneaks: false, wait: between(4, 11) * (1.3 - 0.7 * b.who.restless), stayed: 0, breath: CATCH.breath, patience: between(22, 60) * (1.35 - b.who.restless), tease: Math.random() < 0.75 * b.who.nerve,
      jumpy: Math.random() < clamp((0.25 + 0.12 * round) * (1.35 - b.who.nerve), 0, 0.8) ? 2.3 : 0 });
  }

  sit(b, delta, risk) {
    const { plan } = b;
    const { nook } = plan;
    b.stayed += delta;
    if (b.act?.name !== 'wave' && b.act?.name !== 'beat') b.turn(delta, b.x + plan.out.x, b.z + plan.out.z, 4);
    const near = risk?.near ?? 99;
    const heard = b.notices('lyd', near < LISTENS, delta) && Boolean(risk);
    b.feeling = heard ? (b.who.nerve > 0.85 ? 'busy' : near < 3 ? 'horror' : 'scared') : this.hunting ? 'calm' : 'happy';
    const fear = this.shiver(b, near);
    // Noen drar forhenget til side, eller nervene ryker.
    if (nook && ((heard && near < b.jumpy) || (nook.open > 0.4 && near < 1.7 && b.notices('funnet', true, delta)))) { this.bolt(b, risk); return null; }
    if (!nook && risk && b.notices('fare', risk.seen && near < NOTICE + (b.tease ? 2.5 : 0), delta)) {
      // De modige erter deg litt før de stikker.
      if (b.tease && near > 4.2) {
        b.tease = false;
        b.forget();
        b.feeling = 'laugh';
        b.stop(Math.random() < 0.5 ? 'wave' : 'beat', between(0.8, 1.4), { at: V(risk.at.x, 1.2, risk.at.z) });
        return null;
      }
      this.bolt(b, risk);
      return null;
    }
    if (!this.hunting) return { x: b.x, z: b.z, act: nook ? 'hush' : 'sit' };
    if (heard) return { x: b.x, z: b.z, act: b.who.nerve < 0.5 && !risk.seen ? 'cover' : 'freeze', more: { fear, to: risk.seen ? V(risk.at.x, 1.3, risk.at.z) : null } };
    // Det er for spennende å ikke kikke ut.
    if (nook && b.looks) {
      b.looks -= delta;
      if (b.looks > 0) return gap(b, b.slit) > 0.12 ? { x: b.slit.x, z: b.slit.z, close: 0.1, speed: 0.8 } : { x: b.x, z: b.z, act: 'search' };
      b.looks = 0;
    }
    if (nook && gap(b, plan.at) > 0.3) return { x: plan.at.x, z: plan.at.z, close: 0.15, speed: 1.1 };
    if (b.wait < 0) {
      b.wait = between(5, 14) * (1.3 - 0.7 * b.who.restless);
      if (nook && Math.random() < 0.35 + 0.4 * b.who.restless) { b.looks = between(1.4, 2.6); b.slit = nook.middle.clone().addScaledVector(plan.out, 0.75); return null; }
      b.stop('scratch', between(0.8, 1.5));
      return null;
    }
    // Etter en stund tror den at det er lurt å flytte seg.
    if (b.stayed > b.patience) {
      b.former = plan;
      Object.assign(b, { state: 'leter', plan: null, sneaks: true, wait: between(0.3, 0.9) });
      return null;
    }
    return { x: b.x, z: b.z, act: b.who.nerve < 0.5 ? 'cover' : 'sit' };
  }

  // Den legger på sprang.
  bolt(b, risk) {
    if (b.webbed > 0 || b.dizzy > 0) return; // den kommer seg ingen vei
    const stiff = 0.45 * (1 - b.who.nerve) * Math.random();
    b.former = b.plan;
    b.forget();
    Object.assign(b, { state: 'flykter', feeling: 'horror', sneaks: false, looks: 0, trip: between(1.5, 5) + 2 * b.who.nerve, again: 1.2, through: false });
    this.sounds(b, Math.random() < 0.5 ? 'sjimp-skrik' : 'sjimp-skrik2');
    if (stiff > 0.15) b.stop('freeze', stiff, { fear: 1, to: risk ? V(risk.at.x, 1.2, risk.at.z) : null });
    b.plan = this.escape(b);
  }

  // Et nytt sted: langt fra dem som jakter, og et den kan nå før dem. De kloke regner bedre.
  escape(b) {
    const mine = this.steps(b);
    const its = this.threats.filter((t) => gap(t, b) < 14).map((t) => this.steps(t));
    const taken = new Set(this.left.filter((o) => o !== b && o.plan).map((o) => o.plan.cell));
    let best = null;
    for (const p of this.places) {
      if (taken.has(p.cell) || p === b.former || mine[p.cell] < 2) continue;
      const away = Math.min(12, ...its.map((s) => (s[p.cell] < 0 ? 12 : s[p.cell])));
      const score = away + 2 * clamp(away - mine[p.cell], -6, 3) - 0.3 * mine[p.cell] + (p.nook ? 1.5 : 0) + between(0, 3 + 5 * (1 - b.who.wits));
      if (!best || score > best.score) best = { p, score };
    }
    return best?.p ?? null;
  }

  flee(b, delta, risk) {
    b.breath -= delta;
    b.again -= delta;
    b.trip -= delta;
    if (b.trip < 0) {
      b.trip = between(4, 9);
      if (Math.random() < 0.4 * (1.2 - b.who.wits)) { b.stop('stumble', 0.75); return null; }
    }
    const at = risk?.at;
    // Den ser seg over skulderen.
    if (at && b.glance < 0.2 && Math.random() < 0.3) { b.gaze = V(at.x, 1.4, at.z); b.kind = 'goal'; b.glance = 0.45; }
    b.plan ??= this.escape(b);
    const { plan } = b;
    if (!plan) return { x: b.x, z: b.z, act: 'cower' };
    // Er den på vei rett mot deg, snur den.
    if (at && risk.near < NEAR && b.again <= 0) {
      const to = b.way?.to ?? plan.at;
      const [dx, dz] = [to.x - b.x, to.z - b.z];
      if ((dx * (at.x - b.x) + dz * (at.z - b.z)) / ((Math.hypot(dx, dz) || 1) * risk.near) > 0.3) { b.again = 1.2; b.former = plan; b.plan = this.escape(b) ?? plan; }
    }
    if (gap(b, plan.at) < 0.25) {
      // Så noen hvor den ble av, må den videre.
      if (risk?.seen && risk.near < NOTICE && b.breath > 0) { b.former = plan; b.plan = this.escape(b); return null; }
      const spent = b.breath < 1;
      this.settle(b);
      if (spent) b.stop('pant', between(1.2, 2.2));
      return null;
    }
    const worn = smooth(-b.breath, -0.5, 0.5);
    b.tired = 0; // her er det breath som bestemmer
    if (b.breath < 0 && gap(b, this.game.head) < 9 && (b.puff = (b.puff ?? 0) - delta) <= 0) { b.puff = 2.2; this.game.sound.from('pesing', [b.x, 0.9, b.z], { level: 0.7, rate: 1.2, reach: 3 }); }
    return { x: plan.at.x, z: plan.at.z, close: 0.2, speed: this.pace(b) + (CATCH.tired - this.pace(b)) * worn };
  }

  // Brølet. De skvetter, og et øyeblikk skinner de gjennom veggene. De på laget ditt svarer. at er stedet det kom fra, og en annens brøl viser deg ingenting.
  roar(reach, shows, at = this.game.head) {
    const mine = at === this.game.head;
    for (const b of this.everyone) {
      if (b.beast) continue;
      const far = gap(b, at);
      if (b.team) { if (!b.pal && far < reach && !b.known && b.awake) b.stop('beat', between(0.9, 1.4)); continue; }
      if (far > reach && this.left.length > 1) continue; // den siste hører deg overalt
      if (mine) b.shown = shows;
      if (b.pal || !this.net.leads) continue;
      b.peep = 0.35 + 0.05 * far + 0.4 * Math.random();
      if (b.state === 'gjemt' && far < 5 && Math.random() < 0.6 * (1 - b.who.nerve)) this.bolt(b, { at, near: far });
    }
  }

  // Den nærmeste klynker og skinner et øyeblikk gjennom veggene.
  giveAway(shows) {
    const { head } = this.game;
    const b = this.left.sort((p, q) => Boolean(p.pal) - Boolean(q.pal) || gap(p, head) - gap(q, head))[0];
    if (!b) return;
    b.shown = shows;
    if (b.pal) return; // en venn lyser bare
    this.game.sound.from('sjimp-klynk2', [b.x, 0.9, b.z], { level: 1.6, rate: b.rate, reach: 8 });
  }

  // --- De som er tatt, og nå jakter sammen med deg ---

  // Evnen til et monster traff b: nettet holder den fast, syren gjør den treg, og et smell gjør den ør. Svarer nei når den har det slik fra før.
  daze(b, what) {
    if (b.team || b.beast) return false;
    const how = what === 'nett' ? 'webbed' : what === 'skudd' ? 'slow' : 'dizzy';
    if (b[how] > 0) return false;
    b[how] = { webbed: STUCK, slow: SLOW, dizzy: DIZZY }[how];
    b.shown = Math.max(b.shown, 0.8);
    if (b.nook && how !== 'slow') this.blow(b.nook);
    if (!this.net.leads) return true; // hos den som leder, stopper den
    this.sounds(b, 'sjimp-klynk2');
    if (how === 'slow') return true;
    b.former = b.plan;
    b.forget();
    Object.assign(b, { state: 'flykter', feeling: 'horror', plan: null, sneaks: false, looks: 0, through: false, trip: between(2, 5), again: 1.2 });
    b.stop(how === 'webbed' ? 'freeze' : 'cower', b[how], { fear: 1 });
    return true;
  }

  // Forhenget blåser til side.
  blow(nook) { nook.torn = true; nook.blown = BLOWN; }

  recover(delta) {
    const { list } = this.chapter.curtains;
    for (const c of list) if (c.blown > 0 && (c.blown -= delta) <= 0) c.torn = this.chapter.seekers.some((s) => s.rip?.nook === c);
    let used = 0;
    for (const b of this.bots) {
      for (const how of ['webbed', 'dizzy', 'slow']) b[how] = Math.max(0, (b[how] ?? 0) - delta);
      if (!b.webbed || b.beast) continue;
      const web = (this.webs[used++] ??= this.weave());
      web.visible = b.chimp.root.visible;
      web.position.set(b.x, (b.chimp.ground ?? 0) + 0.42 * b.size, b.z);
      web.scale.setScalar(0.36 * b.size * Math.min(1, 6 * (STUCK - b.webbed) + 0.3, 5 * b.webbed));
    }
    for (const web of this.webs.slice(used)) web.visible = false;
  }

  weave() {
    const web = throwable('nett');
    this.chapter.group.add(web);
    return web;
  }

  dispose() {
    for (const web of this.webs) { web.geometry.dispose(); web.material.dispose(); }
    super.dispose();
  }

  // b ble tatt. Etter et øyeblikk er den en av dine.
  take(b) {
    b.leave();
    Object.assign(b, { team: true, awake: false, state: 'jakter', feeling: null, plan: null, known: null, goal: null, shown: 0, tired: 0, tries: 0, webbed: 0, dizzy: 0, slow: 0, checked: new Set() });
    b.stop('turned', TURNS);
    this.flash(b, 1.6);
  }

  // Alle som kan tas av en som er tatt. Du er en av dem når du ikke er monster.
  get targets() {
    const { chapter, game } = this;
    if (chapter.beast || chapter.unseen) return this.left;
    this.you ??= { id: chapter.me, you: true };
    return [...this.left, Object.assign(this.you, { x: game.head.x, z: game.head.z, head: game.head, team: false })];
  }

  stalk(b, delta) {
    if (b.pause > 0) return null;
    b.awake = true;
    b.tries -= delta;
    const here = { x: b.x, z: b.z };
    if (!this.hunting) return { ...here, act: ['ferdig', 'slutt'].includes(this.chapter.state) ? (b.who.nerve > 0.7 ? 'beat' : 'hop') : 'sit' };
    const seen = this.targets.filter((o) => gap(o, b) < SIGHT && b.sees(o, SIGHT)).sort((p, q) => gap(p, b) - gap(q, b))[0];
    if (b.notices('bytte', Boolean(seen), delta) && seen) {
      if (!b.known) {
        // De forsiktige roper på deg og peker før de løper etter.
        const { head } = this.game;
        if (gap(b, head) < 12 && gap(b, seen) > 2 && Math.random() < 1.1 - b.who.nerve) b.stop('point', 0.8, { to: seen.head });
        else b.cry('sjimp-rop', 1);
      }
      b.known = { who: seen, x: seen.x, z: seen.z, until: this.clock + between(2, 4) };
    }
    if (b.pause > 0) return null;
    if (b.known) {
      const { known } = b;
      if (known.who.team || (known.who.you && (this.chapter.beast || this.chapter.unseen)) || this.clock > known.until) { b.known = null; b.forget(); if (!known.who.team) b.stop('shrug', 0.9); return null; }
      const near = gap(b, known.who);
      if (near < TOUCH && b.tries < 0 && !this.bane.wallsBetween(b.x, b.z, known.who.x, known.who.z)) {
        b.tries = between(1, 1.8);
        if (Math.random() < LUCK) { this.chapter.take(known.who.id, b.id); b.known = null; b.stop('beat', 1.3); } else b.stop('stumble', 0.8);
        return null;
      }
      if (gap(b, known) < 0.5 && !seen) { b.known = null; b.stop('search', between(0.7, 1.4)); return null; }
      return { x: known.x, z: known.z, close: 0.3, speed: 0.92 * this.pace(b) };
    }
    // Leter. Den går fra sted til sted, og husker omtrent hvor den har vært.
    if (!b.goal) {
      if (b.checked.size > 9) b.checked.clear();
      const steps = this.steps(b);
      const busy = new Set(this.team.filter((o) => o !== b).map((o) => o.goal));
      const cost = (p) => (steps[p.cell] < 0 ? 99 : steps[p.cell]) + (p.nook ? 0 : 3 * b.who.wits) + (busy.has(p) ? 5 : 0) + between(0, 7) * (1.4 - b.who.wits);
      b.goal = this.places.filter((p) => !b.checked.has(p) || Math.random() < 0.1 * (1 - b.who.wits)).map((p) => [cost(p), p]).sort((p, q) => p[0] - q[0])[0]?.[1];
      if (!b.goal) return { ...here, act: 'search' };
      b.stop('search', between(0.3, 0.9));
      return null;
    }
    const to = b.goal.nook ? b.goal.nook.middle.clone().addScaledVector(b.goal.out, 0.95) : b.goal.at;
    if (gap(b, to) < 0.35) {
      // Forhenget glir til side når den står inntil. Er det tomt, går den videre.
      b.turn(delta, b.goal.at.x, b.goal.at.z, 8);
      b.checks = (b.checks ?? between(0.8, 1.7)) - delta;
      if (b.checks > 0) return b.goal.nook ? { x: b.goal.nook.middle.x + 0.6 * b.goal.out.x, z: b.goal.nook.middle.z + 0.6 * b.goal.out.z, close: 0.1, speed: 0.9 } : { ...here, act: 'search' };
      b.checked.add(b.goal);
      b.goal = b.checks = null;
      return null;
    }
    return { x: to.x, z: to.z, close: 0.25, speed: 1.25 + 0.5 * b.who.restless };
  }
}
