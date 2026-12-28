// Be a thing: du og fem aper bytter på å gjøre dere til ting og å lete etter dem. En omgang er fire runder, se DISGUISES i lett.js.
// Når dere gjemmer dere, er du en ting hele tiden. Du ser den bakfra og styrer den selv, se styring.js.
// Du får poeng for hvert sekund du står stille, og flere jo nærmere de som leter er. Når du leter, er du deg selv, og det koster tid å dunke i noe som bare er en ting.
// Huset er tinghus.js, tingene står i ting.js, og apene i tingaper.js. Med venner over nett er en av dere med og leter, se tingnett.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { number } from './fellesskap.js';
import { newSeed, same } from './froe.js';
import { Gate } from './ganger.js';
import { DISGUISES as D } from './lett.js';
import { livesOf, rules } from './nivaa.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { Steering } from './styring.js';
import { CLOSE, KINDS, TOPS, Things } from './ting.js';
import { house } from './tinghus.js';
import { Pretenders } from './tingaper.js';
import { ThingNet } from './tingnett.js';
import { Race } from './rekordjakt.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { pick, shuffled, within } from './smaatt.js';
import { livesIn } from './valg.js';

const REACH = 3.4;       // så langt unna kan du peke på en ting for å bli den
const KNOCKS = 2.3;      // og så nær må du være for å dunke i en
const SAFE = 3.5;        // sekunder de lar deg være etter at du ble funnet
const CHANGE = 1.2;      // og hver gang du kan bli noe annet
const TAUNT = 5;         // sekunder mellom hver gang du kan lage lyd
const WAITS = 14;        // så lenge venter vi på apene før første runde
const OVER = 10;         // sekunder resultatet står før en ny omgang
const QUIET = 16;        // sekunder uten funn før en av apene gir deg et hint

const V = (...a) => new THREE.Vector3(...a);
const SMALL = [...TOPS, 'krakk', 'koffert', 'nisse']; // det du kan være når en runde begynner
const clamp = THREE.MathUtils.clamp;

export async function map() {
  const bane = await house();
  Object.assign(bane, { name: 'Be a thing', key: 'ting' });
  bane.settings = { ...bane.settings, darkness: 0, fog: 0.02, fogColour: 'gul', music: '', surprises: 0, danger: 0 };
  bane.chapter = (quest) => new BeAThing(quest);
  return bane;
}

const named = (name) => `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;

// Runden slik den er på graden du spiller på.
const planOf = (plan) => ({ ...plan, sharp: (plan.sharp ?? 0.8) * rules().aim, run: plan.run && plan.run * rules().fierce });

export class BeAThing {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, state: 'venter', wait: 0, time: 0, round: 0, score: 0, hearts: livesIn('ting', livesOf), thing: null, safe: 0, taunted: 0, gliding: false, earned: 0, plan: D.rounds[0], seed: 0, hunter: null, coming: null, last: null, held: {} });
    setAside(quest);
    openList('ting');
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.race = new Race(game, this.group, 'ting', { jump: 4 });
    this.gate = new Gate(bane, this.group, [1, 0.62, 0.2]);
    this.gate.set(false);
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    this.things = new Things(this.group, bane, () => game.figureLight);
    this.net = new ThingNet(this);
    this.apes = new Pretenders(this);
    this.steering = new Steering(this);
    this.things.load().then(() => { game.cold = true; }).catch((error) => { console.warn(error); this.broken = true; });
    this.click = (e) => { if (e.button === 0) this.clicked = true; };
    addEventListener('mousedown', this.click);
    game.sound.prepare('ping', 'horn', 'jubel', 'gjennom', 'stot', 'kast', 'port', 'kokos', 'alarm', 'bit');
  }

  get hello() { return 'Turn into a thing.\nFool the others!'; }

  // Er du en ting, ser verken du eller andre apen din. Se jaktspill.js.
  get bodiless() { return Boolean(this.thing); }

  // Der de andre ser deg: tingen når du er en, ellers deg selv.
  get spot() { return this.thing ?? this.game.head; }

  // Kalles av spill.js hvert bilde. Svarer ja når det er tingen som flyttes.
  steer(delta, move, fast) { return this.steering.steer(delta, move, fast); }

  // Det du gjør i denne runden, og det runden handler om. Med venner kan du lete mens de andre gjemmer seg.
  get role() { return ['gjem', 'leter'].includes(this.state) ? this.plan.you : ''; }
  get kind() { return D.rounds[this.round].you; }

  // Så mange er det igjen å finne.
  get hiding() { return this.apes.hiders.length + (this.kind === 'hide' ? this.net.hiding : 0); }

  get below() { return this.plan.you === 'hide' && this.state !== 'slutt' ? `${'♥'.repeat(this.hearts)} ${Math.floor(this.score)}` : `${Math.floor(this.score)} points`; }

  get lines() {
    if (this.state === 'venter') return ['Be a thing', '...'];
    if (this.state === 'slutt') return ['Score', String(Math.floor(this.score))];
    const time = clock(Math.max(0, Math.ceil(this.wait)));
    if (this.plan.you === 'seek') return [this.state === 'gjem' ? 'They hide' : `${this.hiding} left`, time];
    return [this.gliding ? 'Moving!' : this.steering.locked ? 'Locked' : this.fit < 0.3 ? 'Blends in' : this.fit < 0.6 ? 'A bit odd' : 'Stands out', time];
  }

  get mood() {
    if (this.state !== 'leter') return { tension: 0.15, hunted: false, heat: 0 };
    const heat = Math.min(1, this.round / 4 + (this.wait < 20 ? 0.35 : 0));
    if (this.plan.you === 'seek') return { tension: this.wait < 20 ? 0.8 : 0.4, hunted: false, heat };
    const near = this.nearest;
    return { tension: clamp(1.1 - near / 10, 0.25, 0.95), hunted: this.apes.seekers.some((b) => b.chase), heat };
  }

  // --- Rundene ---

  match(how) {
    Object.assign(this, { score: 0, round: 0, last: null });
    this.begin(0, how);
  }

  // Tallet tingene står etter, og den av dere som leter.
  deal(round) { return { round, seed: newSeed(), hunter: D.rounds[round].you === 'hide' ? this.net.hunter() : null }; }

  begin(round, { seed, hunter } = this.deal(round)) {
    const { game, apes, things, net } = this;
    Object.assign(this, { round, seed, hunter, outcome: null });
    this.plan = planOf(D.rounds[round]);
    const together = hunter !== null;
    if (hunter === net.room.seat && net.company) this.plan = { ...this.plan, you: 'seek' };
    const seek = this.plan.you === 'seek';
    this.shed();
    Object.assign(this, { state: 'gjem', wait: this.plan.head, hearts: livesIn('ting', livesOf), safe: 0, taunted: 0, quiet: 0, happy: false, fit: 1, changed: 0, hush: within(D.hiccup) });
    same(seed, () => things.furnish());
    net.fresh();
    if (net.follows) apes.idle();
    else {
      apes.gather(); // de som ble hentet etter at vi begynte
      apes.begin(this.kind === 'seek' ? Math.max(0, apes.bots.length - this.plan.hiders) : Math.max(1, this.plan.seekers - (together ? 1 : 0)));
    }
    this.gate.set(seek);
    game.cold = true;
    if (seek) { game.say('They hide.\nThen you find them!', 5); return; }
    const kind = this.first = pick(SMALL.filter((k) => things.meshes[k]));
    // Er du alt på vei gjennom mørket, er du en ting når det blir lyst.
    const wake = () => this.appear(round === 0);
    if (game.trip) wake(); else this.steering.wink(wake);
    game.say(`You are ${named(KINDS[kind].name)}!\n${game.inVR ? 'Stick moves. Grip locks.' : 'WASD moves. C locks.'}`, 5);
  }

  // Du dukker opp som en liten ting. first er første runde, og da står du midt i stua og ser mot peisen.
  appear(first = false) {
    const { bane, apes, things, steering } = this;
    const { fire } = bane;
    const far = (p) => Math.min(99, ...[...apes.seekers, ...this.net.seekers].map((b) => Math.hypot(b.x - p.x, b.z - p.z)));
    let place = { x: fire.x, z: fire.z + 5.6 };
    if (!first || this.net.company) {
      const free = shuffled(things.vacant).slice(0, 16).map((p) => ({ x: p.wall[0] + p.out[0] * 0.9, z: p.wall[1] + p.out[1] * 0.9 }));
      place = free.sort((a, b) => Math.min(12, far(b)) - Math.min(12, far(a)))[0] ?? place;
    }
    this.shed();
    steering.stop();
    // Du ser den veien det er lengst fri sikt.
    const ways = [0, 1, 2, 3].map((n) => n * Math.PI / 2);
    const open = (a) => { let d = 0; while (d < 9 && !bane.wallsBetween(place.x, place.z, place.x - Math.sin(a) * d, place.z - Math.cos(a) * d)) d += 0.5; return d + (first && a === 0 ? 20 : 0); };
    const way = ways.sort((a, b) => open(b) - open(a))[0];
    this.become(this.first ?? pick(SMALL.filter((k) => things.meshes[k])), place, way + Math.PI);
    this.first = null;
    steering.fresh(way);
  }

  go() {
    const { game, plan } = this;
    Object.assign(this, { state: 'leter', wait: plan.time, quiet: 0 });
    game.sound.once('horn');
    if (plan.you === 'seek') {
      this.gate.set(false);
      game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.7, reach: 6 });
      game.say(`Find the fakes!\n${game.inVR ? 'Trigger' : 'Click'} to knock.`, 4);
    } else game.say(`They are coming!\n${game.inVR ? 'X' : 'F'} to tease them.`, 3.5);
  }

  // Runden er slutt. won er om det gikk din vei.
  finish(won, words) {
    const { game } = this;
    this.state = 'ferdig';
    this.wait = 4.5;
    this.happy = !won;
    game.sound.once(won ? 'jubel' : 'horn');
    game.say(`${words}\n${Math.floor(this.score)} points`, 4.2);
  }

  next() {
    if (this.round + 1 < D.rounds.length) this.travel(this.deal(this.round + 1)); else this.close();
  }

  // Omgangen er ferdig.
  close() {
    const { game } = this;
    const score = Math.floor(this.score);
    const record = beat('ting', { score });
    this.last = { score, record, place: enter('ting', { score }) };
    Object.assign(this, { state: 'slutt', wait: OVER, happy: true });
    game.sound.once('jubel');
    const first = leaderOf('ting');
    game.say(`${this.last.place === 1 ? 'The best ever!' : first ? `${first.who} leads with ${first.text}.` : 'Good game!'}\n${score} points`, 6);
  }

  // Bildet blir mørkt, og du står i startrommet igjen. sheathe kalles mens det er mørkt.
  travel(coming) {
    this.state = 'hjem';
    this.coming = coming;
    this.game.startTrip('hjem', { ...this.start, again: true });
  }

  sheathe() {
    if (!this.coming || !this.game.trip?.moved) return;
    const { coming } = this;
    this.coming = null;
    if (coming.round) this.begin(coming.round, coming); else this.match(coming);
  }

  // --- Med venner over nett ---

  get standing() {
    const { round, seed, hunter } = this.coming ?? this;
    return { s: this.state, r: round, n: seed, j: hunter, w: Math.round(this.wait * 10) / 10, o: this.outcome };
  }

  // Det lederen sier.
  stands(d) {
    if (this.coming || this.game.trip || !this.things.ready || !Number.isInteger(d.r) || !D.rounds[d.r] || !Number.isInteger(d.n)) return;
    if (d.n !== this.seed) {
      if (d.n > 0 && ['hjem', 'gjem', 'leter'].includes(d.s)) this.travel({ round: d.r, seed: d.n, hunter: Number.isInteger(d.j) ? d.j : null });
      return;
    }
    if (d.s === 'leter' && this.state === 'gjem') this.go();
    if (d.s === 'ferdig' && ['gjem', 'leter'].includes(this.state)) this.ended(d.o === 'alle' ? 'alle' : 'tid');
    if (d.s === 'slutt' && this.state === 'ferdig') this.close();
    if (d.s === this.state) this.wait = number(d.w, -5, 999);
  }

  // Du er funnet for siste gang, og blir med og leter etter de andre.
  turn(name) {
    const { game, thing, net } = this;
    this.plan = { ...this.plan, you: 'seek' };
    const at = { x: thing.x / CELL - 0.5, y: thing.z / CELL - 0.5 };
    this.steering.wink(() => {
      const facing = game.camera.rotation.y;
      this.shed();
      this.steering.stop();
      game.place({ ...at, turn: game.inVR ? -game.body.rotation.y / (Math.PI / 2) : -facing / (Math.PI / 2) });
    });
    game.say(net.hiding ? `${name} got you!\nHelp find the rest.` : `${name} got you!`, 3);
  }

  update(delta) {
    const { game, apes, things } = this;
    this.time += delta;
    this.race.race(delta, ['gjem', 'leter'].includes(this.state), this.score, { time: this.wait, others: this.net.pals.map((p) => ({ id: p.seat, name: p.name, score: p.score ?? 0 })) });
    this.gate.update(delta);
    game.glimt = 60; // ingen falske skremsler her
    if (this.state === 'venter') {
      const here = this.net.follows ? 0 : apes.gather();
      if (this.net.follows || this.net.waits(this.time)) return; // lederen begynner, og venter på dem som er på vei
      if (things.ready && here && (here >= D.apes || apes.fetched || this.time > WAITS)) this.match();
      else if (this.broken || (this.time > WAITS * 3 && !here)) { if (!this.alone) { this.alone = true; game.say('No apes came.\nTry again later.', 6); } }
      return;
    }
    if (this.state !== 'hjem') this.wait -= delta;
    this.safe = Math.max(0, this.safe - delta);
    this.taunted = Math.max(0, this.taunted - delta);
    if (this.thing) this.judge(delta); else this.gliding = false;
    this.steering.beam.visible = false;
    this.point(delta);
    this.steering.show(delta);
    if (this.state === 'gjem') {
      if (this.wait < 4 && Math.ceil(this.wait) < Math.ceil(this.wait + delta) && this.wait > 0) game.flat('klikk', 0.5);
      if (this.wait <= 0 && !this.net.follows) this.go();
    } else if (this.state === 'leter') this.play(delta);
    else if (this.wait <= 0 && !this.net.follows) { if (this.state === 'ferdig') this.next(); else if (this.state === 'slutt') this.travel(this.deal(0)); }
    apes.update(delta);
    things.update(delta);
  }

  play(delta) {
    const { game, plan, apes } = this;
    if (this.wait < 10 && Math.ceil(this.wait) < Math.ceil(this.wait + delta) && this.wait > 0) game.flat('klikk', 0.4);
    if (plan.you === 'hide') {
      this.hiccup(delta);
      if (this.thing && !this.gliding) {
        const near = this.nearest;
        this.score += delta * (D.still + (near < D.close[0] ? D.close[1] : near < D.near[0] ? D.near[1] : 0));
      }
    }
    if (this.net.follows) return; // lederen sier når det er slutt
    if (this.kind === 'seek' ? !apes.hiders.length : plan.you === 'seek' && !this.net.hiding) this.ended('alle');
    else if (this.wait <= 0) this.ended('tid');
    if (plan.you === 'hide' || this.state !== 'leter') return;
    this.quiet += delta;
    if (this.quiet > QUIET) {
      this.quiet = QUIET - 8;
      const t = apes.hint();
      if (t) { game.sound.from('sjimp-klynk2', [t.x, 0.5, t.z], { level: 1.5, rate: 1.5, reach: 7 }); t.squash = 0.12; }
    }
  }

  // Slik gikk det: alle ble funnet, eller tiden gikk ut.
  ended(outcome) {
    const { game, apes, plan } = this;
    const n = this.hiding;
    this.outcome = outcome;
    if (plan.you === 'hide') { this.score += D.lasted; this.finish(true, `You fooled them! +${D.lasted}`); return; }
    const mine = this.kind === 'seek' || this.hunter === this.net.room.seat; // ble du funnet, var det ikke du som skulle finne dem
    if (outcome === 'alle') {
      const extra = mine ? Math.max(0, Math.round(this.wait)) : 0;
      this.score += extra;
      this.finish(mine, mine ? `You found them all! +${extra}` : 'They found you all!');
      return;
    }
    if (!this.net.follows) for (const b of apes.hiders) apes.pop(b, game.head);
    this.finish(false, `${n} fooled you!`);
  }

  // Hvor nær den nærmeste som leter er.
  get nearest() {
    const { spot } = this;
    return Math.min(99, ...[...this.apes.seekers, ...this.net.seekers].map((b) => Math.hypot(b.x - spot.x, b.z - spot.z)));
  }

  // --- Å være en ting ---

  become(kind, at = this.thing, turn = at.turn) {
    const { game, things } = this;
    const { y = 0 } = KINDS[kind].big ? {} : at;
    if (this.thing) things.remove(this.thing);
    this.thing = things.add(kind, at.x, at.z, turn, { y, fake: 'you' });
    Object.assign(this.thing, this.steering.collide(this.thing, at.x, at.z, y));
    this.puff(this.thing, 0.7);
    game.shudder?.(0.6, 110);
    this.changed = this.time + CHANGE;
    this.measure = 0;
  }

  shed() {
    if (this.thing) this.things.remove(this.thing);
    this.thing = null;
    this.gliding = false;
  }

  // Slipper du stikka nær en vegg, stiller tingen seg pent inntil den, så du slipper å treffe på centimeteren.
  line() {
    const { thing: t, things } = this;
    let best = null;
    for (const p of things.places()) {
      if (p.off) continue;
      const along = (t.x - p.wall[0]) * -p.out[1] + (t.z - p.wall[1]) * p.out[0];
      const away = (t.x - p.wall[0]) * p.out[0] + (t.z - p.wall[1]) * p.out[1];
      if (Math.abs(along) > 1 || away < 0 || away > 0.95) continue;
      if (!best || away < best.away) best = { p, along, away };
    }
    t.goal = null;
    if (!best) return;
    const { p, along } = best;
    const off = t.deep / 2 + CLOSE;
    const goal = { x: p.wall[0] - p.out[1] * along + p.out[0] * off, z: p.wall[1] + p.out[0] * along + p.out[1] * off, turn: p.turn };
    const free = this.steering.collide(t, goal.x, goal.z);
    if (Math.hypot(free.x - goal.x, free.z - goal.z) < 0.06) t.goal = goal;
  }

  // Hvor godt du passer inn der du står.
  judge(delta) {
    this.gliding = this.steering.moving;
    this.measure = (this.measure ?? 0) - delta;
    if (this.measure <= 0) { this.measure = 0.3; this.fit = this.things.odd(this.thing); }
  }

  // Det du peker på lyser litt. Avtrekkeren eller et klikk gjør noe med det.
  point(delta) {
    const { game, things, plan } = this;
    const { clicked } = this;
    this.clicked = false;
    for (const t of things.list) t.glow = Math.max(0, t.glow - delta * 4);
    const hide = plan.you === 'hide';
    if (game.trip || (hide && !this.thing) || !(hide ? ['gjem', 'leter'] : ['leter']).includes(this.state)) return;
    const hands = game.inVR ? Object.entries(game.hands()) : [['mus', { position: game.head, direction: game.forward }]];
    const pressed = {};
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) { const side = { left: 'L', right: 'R' }[s.handedness]; if (side) pressed[side] = Boolean(s.gamepad?.buttons[0]?.pressed); }
    for (const [side, { position, direction }] of hands) {
      const t = things.aimed(position, direction, hide ? REACH : KNOCKS, this.thing, hide ? this.thing : null);
      const now = side === 'mus' ? clicked : pressed[side] && !this.held[side];
      this.held[side] = pressed[side];
      // I brillene kan du også slå på tingen med hånda.
      const last = (this.was ??= {})[side];
      const speed = last && game.inVR ? position.distanceTo(last) / Math.max(delta, 0.001) : 0;
      this.was[side] = position.clone();
      const slapped = !hide && speed > 1.3 && speed < 12 ? things.list.find((o) => position.y < o.y + o.high + 0.12 && Math.hypot(position.x - o.x, position.z - o.z) < 0.12 + 0.5 * Math.min(o.wide, o.deep)) : null;
      const at = slapped ?? t;
      if (hide && side === 'R') this.steering.aim(position, direction, at ? V(at.x, at.y + at.high / 2, at.z) : null);
      if (!at) {
        if (now && !hide && things.aimed(position, direction, 6, this.thing)) game.say('Get closer!', 1);
        continue;
      }
      at.glow = Math.max(at.glow, 0.45);
      if (!now && !slapped) continue;
      if (hide) { if (at.kind !== this.thing?.kind && this.time > this.changed) { this.become(at.kind); this.loud(0.3); } } else this.knock(at, side);
      break;
    }
  }

  // Du dunker i noe. Er det en ape, hopper den fram. Er det bare en ting, mister du litt tid.
  knock(t, side) {
    const { game, apes } = this;
    if (this.time < (this.rested ?? 0)) return;
    this.rested = this.time + 0.45;
    game.shudder?.(0.7, 80, side === 'mus' ? undefined : side);
    if (t.fake?.friend) { this.gotcha(t.fake); return; }
    if (t.fake) { this.net.finds(t.fake); this.found(t.fake, null); return; }
    game.sound.from('stot', [t.x, 0.5, t.z], { level: 0.8, rate: 1.25, reach: 4 });
    t.glow = 1.2;
    apes.checked.add(t);
    this.wait -= D.wrong;
    this.net.wrong(D.wrong);
    game.say(`Just ${named(KINDS[t.kind].name)}. -${D.wrong} s`, 1.4);
  }

  // Tingen var en av vennene dine.
  gotcha(pal) {
    const { game, net } = this;
    if (pal.safe) return;
    pal.safe = true;
    net.catches(pal);
    this.score += D.find;
    game.sound.once('ping');
    game.say(`${pal.name}! +${D.find}`, 2);
  }

  // En ape ble funnet. by er den som fant den, og ingen når det var deg.
  found(b, by) {
    const { game, apes } = this;
    const { thing } = b;
    if (!thing) return;
    apes.pop(b, by ?? game.head);
    game.sound.from('gjennom', [b.x, 0.8, b.z], { level: 0.9, rate: 1.5, reach: 5 });
    if (this.plan.you === 'hide') { game.say(`${by.name} found ${b.name}!`, 2); return; }
    this.quiet = 0;
    const n = this.hiding;
    if (by) { game.say(`${by.name} found ${b.name}.\n${n} left`, 2); return; }
    this.score += D.find;
    game.sound.once('ping');
    game.say(`${b.name}! +${D.find}\n${n} left`, 2);
  }

  // Noen fant deg. Du mister et hjerte, og dukker opp som noe annet et stykke unna.
  caught(b) {
    const { game, apes, thing } = this;
    if (this.state !== 'leter' || this.safe > 0 || !thing || this.plan.you !== 'hide') return;
    this.hearts--;
    this.safe = SAFE;
    game.sound.once('bit');
    game.shudder?.(1, 250);
    if (b.stop) { // en av apene her. Ellers ler de hos den som leder
      apes.laugh(thing);
      b.pause = 0;
      b.stop('giggle', 2.6, { to: V(thing.x, 0.7, thing.z) });
    }
    this.puff(thing, 1);
    if (this.hearts <= 0 && this.net.company) { this.turn(b.name); return; }
    if (this.hearts <= 0) { this.finish(false, `${b.name} got you!`); return; }
    this.steering.wink(() => this.appear());
    game.say(`${b.name} found you!\nHide again.`, 2.8);
  }

  // I brillene er A å hoppe og X å erte. På skjermen er det mellomrom og F.
  pressUse() { if (this.game.inVR) this.hop(); else this.tease(); }

  pressNext() { if (this.plan.you !== 'hide') return false; if (this.game.inVR) this.tease(); return true; }

  pressJump() { this.hop(); }

  pressSwing() { this.hop(); return Boolean(this.thing); }

  hop() { if (this.thing && ['gjem', 'leter'].includes(this.state)) this.steering.jump(); }

  // Du klarer ikke å være helt stille du heller, akkurat som apene.
  hiccup(delta) {
    const { game, thing } = this;
    this.hush = (this.hush ?? within(D.hiccup)) - delta * (this.steering.locked ? 0.5 : 1);
    if (this.hush > 0 || !thing || this.safe > 0) return;
    this.hush = within(D.hiccup);
    game.sound.from('sjimp-klynk', [thing.x, 0.5, thing.z], { level: 0.8, rate: 1.7, reach: 4 });
    game.shudder?.(0.3, 50);
    thing.squash = 0.13;
    this.loud(0.4, 1);
  }

  // De som er nær nok, hører deg.
  loud(much, kind = 0) {
    if (this.state !== 'leter') return;
    this.net.noise(much, kind);
    if (!this.net.follows) this.apes.alert(this.thing, much);
  }

  // Lag lyd og ert dem. Tør du det når de er nær, får du poeng.
  tease() {
    const { game, thing } = this;
    if (this.state !== 'leter' || this.plan.you !== 'hide' || !thing) return;
    if (this.taunted > 0) { game.flat('klikk', 0.4); return; }
    this.taunted = TAUNT;
    const near = this.nearest;
    game.sound.from(Math.random() < 0.5 ? 'sjimp-klynk2' : 'sjimp-glad', [thing.x, 0.5, thing.z], { level: 1.2, rate: 1.55, reach: 6 });
    thing.squash = 0.16;
    this.loud(0.5, 2);
    if (near < D.daring) { this.score += D.dare; game.sound.once('ping'); game.say(`Tease! +${D.dare}`, 1.2); } else game.say('Too far away.', 1.2);
  }

  puff(t, much) {
    const { game } = this;
    game.spark?.(V(t.x, t.y + t.high * 0.6, t.z), Math.round(24 * much));
    game.sound.from('kast', [t.x, 0.6, t.z], { level: 0.7 * much + 0.2, rate: 0.8, reach: 4 });
  }

  // Ingen monstre her.
  lose() { return false; }

  reset() {}

  leave() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    const score = Math.floor(this.score);
    if (this.state !== 'slutt' && score > 0) { beat('ting', { score }); enter('ting', { score }); }
    this.net.dispose();
    this.race.dispose();
    this.apes.dispose();
    this.steering.dispose();
    this.things.dispose();
    giveBack(this.quest);
  }
}
