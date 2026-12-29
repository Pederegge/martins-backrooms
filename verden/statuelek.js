// Be a statue: du og fem aper bytter på å være statuer og å være vakt i en hall full av apestatuer. En omgang er fire runder, se STATUES i lett.js.
// Når lyset er på, må den som er statue stå helt stille. Når det er av, kan alle flytte seg, ta gullbananer og finne en ny positur.
// I brillene er posituren din egen: hodet og hendene er der du holder dem. På skjermen velger du en med Q.
// Vakten dunker på den den tror er levende. Det koster tid å dunke på stein.
// Hallen er statuehall.js, statuene støpes i statuer.js, og apene i statueaper.js. Med venner over nett er en av dere vakt, se statuenett.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { number } from './fellesskap.js';
import { newSeed, same } from './froe.js';
import { Gate } from './ganger.js';
import * as look from './flater.js';
import { STATUES as D } from './lett.js';
import { livesOf, rules } from './nivaa.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { bananaShape } from './ovelser.js';
import { PLAYERS } from './medspillere.js';
import { Race } from './rekordjakt.js';
import { Keepers } from './statueaper.js';
import { hall } from './statuehall.js';
import { StatueNet } from './statuenett.js';
import { POSES, Statues, apart, boldness, poseOf, strike } from './statuer.js';
import { between, clamp, gap, shuffled, wrap } from './smaatt.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { livesIn } from './valg.js';
import { APES, PALS, chosenApe } from '../monstre/valgt.js';

const KNOCKS = 1.9;      // så nær må du være for å dunke på en statue
const SAFE = 3.5;        // sekunder de lar deg være etter at du ble funnet
const WAITS = 14;        // så lenge venter vi på apene før første runde
const OVER = 10;         // sekunder resultatet står før en ny omgang
const QUIET = 18;        // sekunder uten funn før en av apene gir deg et hint
const RESTS = 0.4;       // sekunder du må ha vært i ro før du er en statue igjen
const BLINK = [0.18, 0.3, 0.65]; // mørkt, åpner seg, ferdig, i sekunder
const LEARNS = 8;        // så mange av positurene dine husker statuene

const isApe = (name) => [...APES, ...PALS].includes(name) || PLAYERS.some((p) => p.ape === name); // bare det som finnes, slipper gjennom fra nettet

const V = (...a) => new THREE.Vector3(...a);

export async function map() {
  const bane = await hall();
  Object.assign(bane, { name: 'Be a statue', key: 'ting' });
  bane.settings = { ...bane.settings, darkness: 0, fog: 0.02, fogColour: 'gul', music: '', surprises: 0, danger: 0 };
  bane.chapter = (quest) => new BeAStatue(quest);
  return bane;
}

// Runden slik den er på graden du spiller på.
const planOf = (plan) => ({ ...plan, sharp: (plan.sharp ?? 0.9) * rules().aim, run: (plan.run ?? 1.8) * rules().fierce });

export class BeAStatue {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, state: 'venter', wait: 0, time: 0, round: 0, part: 0, lit: true, score: 0, hearts: livesIn('ting', livesOf), thing: null, safe: 0, gliding: false, plan: D.rounds[0], seed: 0, hunter: null, coming: null, last: null, held: {}, shape: 0, bold: 0, moved: 9, learned: [], shade: 0 });
    setAside(quest);
    openList('ting');
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.race = new Race(game, this.group, 'ting', { jump: 4 });
    this.gate = new Gate(bane, this.group, [1, 0.62, 0.2]);
    this.gate.set(false);
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    this.statues = new Statues(this.group, bane, () => game.figureLight);
    this.net = new StatueNet(this);
    this.apes = new Keepers(this);
    this.statues.sizes = this.apes.sizes;
    this.statues.load(chosenApe(), this.apes.coming.map((w) => w.ape)).then(() => { game.cold = true; }).catch((error) => { console.warn(error); this.broken = true; });
    this.gold = shuffled(bane.pedestals).slice(0, D.bananas).map(() => {
      const mesh = new THREE.Mesh(bananaShape(), look.prop('#ffbe2a', { light: [0.8, 0.6, 0.3], shine: 0.9, glow: 0.5 }));
      mesh.visible = false;
      mesh.scale.setScalar(1.15);
      this.group.add(mesh);
      return { mesh, at: V(), on: false };
    });
    this.click = (e) => { if (e.button === 0) this.clicked = true; };
    this.key = (e) => { if (e.code === 'KeyQ' && !e.repeat && !game.inVR) this.pose(1); };
    addEventListener('mousedown', this.click);
    addEventListener('keydown', this.key);
    game.sound.prepare('ping', 'horn', 'jubel', 'gjennom', 'stot', 'kast', 'port', 'kokos', 'alarm', 'bit', 'steg', 'knapp');
  }

  get hello() { return 'Stand still like a statue.\nMove when it is dark!'; }

  // Er du en statue, ser de andre steinen i stedet for apen din, se gjest.js. Dine egne armer ser du som før.
  get posing() { return Boolean(this.thing); }

  // Der de andre ser deg.
  get spot() { return this.game.head; }

  // Kalles av spill.js hvert bilde. Vakten står stille mens den ikke ser noe.
  steer() { return this.role === 'seek' && this.state === 'leter' && !this.lit; }

  // Det du gjør i denne runden, og det runden handler om. Med venner kan du være vakt mens de andre er statuer.
  get role() { return ['gjem', 'leter'].includes(this.state) ? this.plan.you : ''; }
  get kind() { return D.rounds[this.round].you; }

  // Er det nå noen kan bli sett?
  get watched() { return this.state === 'leter' && this.lit; }

  // Så mange er det igjen å finne.
  get hiding() { return this.apes.hiders.length + (this.kind === 'hide' ? this.net.hiding : 0); }

  get below() { return this.plan.you === 'hide' && this.state !== 'slutt' ? `${'♥'.repeat(Math.max(0, this.hearts))} ${Math.floor(this.score)}` : `${Math.floor(this.score)} points`; }

  get lines() {
    if (this.state === 'venter') return ['Be a statue', '...'];
    if (this.state === 'slutt') return ['Score', String(Math.floor(this.score))];
    const time = clock(Math.max(0, Math.ceil(this.wait)));
    if (this.plan.you === 'seek') return [this.state === 'gjem' ? 'They pose' : this.lit ? `${this.hiding} left` : 'They move', time];
    if (!this.watched) return ['Move now!', time];
    return [this.gliding ? 'Moving!' : this.bold > 0.66 ? 'Bold! x3' : this.bold > 0.33 ? 'Bold! x2' : 'Stand still', time];
  }

  get mood() {
    if (this.state !== 'leter') return { tension: 0.15, hunted: false, heat: 0 };
    const heat = Math.min(1, this.round / 4 + this.part * 0.12);
    if (this.plan.you === 'seek') return { tension: this.lit ? 0.45 : 0.7, hunted: false, heat };
    if (!this.lit) return { tension: 0.3, hunted: false, heat };
    return { tension: clamp(1.1 - this.nearest / 9, 0.3, 0.95), hunted: this.apes.seekers.some((b) => b.chase), heat };
  }

  // --- Rundene ---

  match(how) {
    Object.assign(this, { score: 0, round: 0, last: null });
    this.begin(0, how);
  }

  // Tallet statuene står etter, og den av dere som er vakt.
  deal(round) { return { round, seed: newSeed(), hunter: D.rounds[round].you === 'hide' ? this.net.hunter() : null, kinds: this.net.company ? this.net.kinds : null }; }

  begin(round, { seed, hunter, kinds = null } = this.deal(round)) {
    const { game, apes, statues, net } = this;
    Object.assign(this, { round, seed, hunter, kinds, outcome: null });
    this.plan = planOf(D.rounds[round]);
    const together = hunter !== null;
    if (hunter === net.room.seat && net.company) this.plan = { ...this.plan, you: 'seek' };
    const seek = this.plan.you === 'seek';
    this.shed();
    Object.assign(this, { state: 'gjem', part: 0, lit: false, wait: this.plan.head, hearts: livesIn('ting', livesOf), safe: 0, quiet: 0, happy: false, gliding: false, bold: 0 });
    game.world.lights?.(false, Boolean(game.trip));
    same(seed, () => (kinds ? statues.furnish(this.plan.statues, [], kinds) : statues.furnish(this.plan.statues, this.learned)));
    net.fresh();
    if (net.follows) apes.idle();
    else {
      apes.gather(); // de som ble hentet etter at vi begynte
      apes.begin(this.kind === 'seek' ? Math.max(0, apes.bots.length - this.plan.hiders) : Math.max(1, this.plan.guards - (together ? 1 : 0)));
    }
    this.gate.set(seek);
    this.treats(!seek);
    game.cold = true;
    if (seek) { game.say('They strike a pose.\nThen you find them!', 4.5); return; }
    this.thing = statues.add(statues.mine, { x: game.head.x, z: game.head.z, fake: 'you' });
    game.say(round ? 'Find a new pose!\nStand still in the light.' : `Go in and strike a pose!\n${game.inVR ? 'Use your arms.' : 'Q changes your pose.'}`, 5);
  }

  // Lyset kommer. Fra nå av må statuene stå stille.
  light(part = this.part) {
    const { game, statues, plan } = this;
    const first = this.state === 'gjem';
    Object.assign(this, { state: 'leter', part, lit: true, wait: plan.lit[part], grace: D.grace, quiet: 0, moved: 9, gliding: false });
    game.world.lights?.(true);
    this.treats(false);
    if (this.net.follows) this.apes.clear(); else this.apes.freeze();
    game.sound.once('knapp');
    game.shudder?.(0.5, 60);
    if (first) game.sound.once('horn');
    if (plan.you === 'seek') {
      if (first) {
        this.gate.set(false);
        game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.7, reach: 6 });
      }
      game.say(first ? `Who is alive?\n${game.inVR ? 'Trigger' : 'Click'} to knock.` : 'Did they move?', first ? 4 : 1.6);
    } else game.say(first ? 'Freeze!\nDo not move.' : 'Freeze!', first ? 2.4 : 1.2);
  }

  // Lyset går. Statuene bytter positur, og noen av dem står et annet sted når det kommer tilbake. Med venner står de der de er, for da må de være like hos alle.
  dark(part = this.part + 1) {
    const { game, statues, plan } = this;
    Object.assign(this, { part, lit: false, wait: plan.dark, gliding: false, bold: 0 });
    game.world.lights?.(false);
    if (plan.you === 'hide' && this.stood && !this.net.company) this.learned = [this.stood.pose, ...this.learned].slice(0, LEARNS);
    same(this.seed + 7919 * part, () => (this.net.company ? statues.shift(0.6, 0) : statues.shift(0.45, 0.2, this.learned)));
    if (!this.net.follows) this.apes.stir();
    this.apes.clear();
    game.sound.from('port', [this.bane.middle.x, 3, this.bane.middle.z], { level: 0.6, rate: 0.6, reach: 9 });
    this.treats(plan.you === 'hide');
    game.say(plan.you === 'hide' ? 'Lights out. Move!' : 'Lights out!\nListen...', 1.8);
  }

  // Runden er slutt. won er om det gikk din vei.
  finish(won, words) {
    const { game } = this;
    this.state = 'ferdig';
    this.wait = 4.5;
    this.happy = !won;
    this.lit = true;
    game.world.lights?.(true);
    this.treats(false);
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
    const { round, seed, hunter, kinds } = this.coming ?? this;
    return { s: this.state, r: round, n: seed, j: hunter, k: kinds ?? [], p: 2 * this.part + (this.lit ? 1 : 0), w: Math.round(this.wait * 10) / 10, o: this.outcome };
  }

  // Det lederen sier.
  stands(d) {
    if (this.coming || this.game.trip || !this.statues.ready || !Number.isInteger(d.r) || !D.rounds[d.r] || !Number.isInteger(d.n)) return;
    if (d.n !== this.seed) {
      const kinds = Array.isArray(d.k) ? d.k.slice(0, 24).filter(isApe) : [];
      if (!this.net.has(kinds)) return; // de støpes nå, og lederen sier det igjen
      if (d.n > 0 && ['hjem', 'gjem', 'leter'].includes(d.s)) this.travel({ round: d.r, seed: d.n, hunter: Number.isInteger(d.j) ? d.j : null, kinds: kinds.length ? kinds : null });
      return;
    }
    if (d.s === 'leter' && ['gjem', 'leter'].includes(this.state)) {
      const goal = number(d.p, 0, 2 * this.plan.lit.length - 1);
      // Kom du sent, tas de du har mistet i riktig rekkefølge, så statuene står likt hos alle.
      for (let n = 0; n < 9 && (this.state === 'gjem' || 2 * this.part + (this.lit ? 1 : 0) !== goal); n++) {
        if (this.state === 'gjem' || !this.lit) this.light(); else if (this.part + 1 < this.plan.lit.length) this.dark(); else break;
      }
    }
    if (d.s === 'ferdig' && ['gjem', 'leter'].includes(this.state)) this.ended(d.o === 'alle' ? 'alle' : 'tid');
    if (d.s === 'slutt' && this.state === 'ferdig') this.close();
    if (d.s === this.state) this.wait = number(d.w, -5, 999);
  }

  // Du er funnet for siste gang, og blir med og leter etter de andre.
  turn(name) {
    const { game, net } = this;
    this.plan = { ...this.plan, you: 'seek' };
    this.shed();
    game.say(net.hiding ? `${name} got you!\nHelp find the rest.` : `${name} got you!`, 3);
  }

  update(delta) {
    const { game, apes, statues } = this;
    this.time += delta;
    this.race.race(delta, ['gjem', 'leter'].includes(this.state), this.score, { time: this.wait, others: this.net.pals.map((p) => ({ id: p.seat, name: p.name, score: p.score ?? 0 })) });
    this.gate.update(delta);
    this.veils(delta);
    game.glimt = 60; // ingen falske skremsler her
    if (this.state === 'venter') {
      const here = this.net.follows ? 0 : apes.gather();
      statues.update(delta, game.head);
      if (this.net.follows || this.net.waits(this.time)) return; // lederen begynner, og venter på dem som er på vei
      if (statues.ready && here && (here >= D.apes || apes.fetched || this.time > WAITS)) this.match();
      else if (this.broken || (this.time > WAITS * 3 && !here)) { if (!this.alone) { this.alone = true; game.say('No apes came.\nTry again later.', 6); } }
      return;
    }
    if (this.state !== 'hjem') this.wait -= delta;
    this.safe = Math.max(0, this.safe - delta);
    this.stand(delta);
    this.point(delta);
    this.pick(delta);
    if (this.state === 'gjem') {
      if (this.wait < 3 && this.ticks(delta)) game.flat('klikk', 0.5);
      if (this.wait <= 0 && !this.net.follows) this.light();
    } else if (this.state === 'leter') this.play(delta);
    else if (this.wait <= 0 && !this.net.follows) { if (this.state === 'ferdig') this.next(); else if (this.state === 'slutt') this.travel(this.deal(0)); }
    apes.update(delta);
    statues.update(delta, game.head, apes.walkers);
  }

  // Er det gått et helt sekund siden sist?
  ticks(delta) { return this.wait > 0 && Math.ceil(this.wait) < Math.ceil(this.wait + delta); }

  play(delta) {
    const { game, plan, apes } = this;
    if (this.wait < (this.lit ? 5 : 3) && this.ticks(delta)) game.flat('klikk', this.lit ? 0.3 : 0.5);
    if (plan.you === 'hide' && this.watched && !this.gliding && this.safe <= 0 && this.grace <= 0) {
      const near = this.nearest;
      this.score += delta * (D.stand * (1 + D.bold * (this.bold > 0.66 ? 1 : this.bold > 0.33 ? 0.5 : 0)) + (near < D.close[0] ? D.close[1] : near < D.near[0] ? D.near[1] : 0));
    }
    if (this.net.follows) return; // lederen sier når det er slutt
    if (this.kind === 'seek' ? !apes.hiders.length : plan.you === 'seek' && !this.net.hiding) { this.ended('alle'); return; }
    if (this.wait <= 0) {
      if (!this.lit) this.light();
      else if (this.part + 1 < plan.lit.length) this.dark();
      else this.ended('tid');
      return;
    }
    if (plan.you === 'hide' || !this.lit) return;
    this.quiet += delta;
    if (this.quiet > QUIET) {
      this.quiet = QUIET - 8;
      const t = apes.hint();
      if (t) game.sound.from('sjimp-klynk2', [t.x, 0.7, t.z], { level: 1.5, rate: 1.5, reach: 7 });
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
      const extra = mine ? Math.max(0, Math.round(this.wait + plan.lit.slice(this.part + 1).reduce((sum, s) => sum + s, 0))) : 0;
      this.score += extra;
      this.finish(mine, mine ? `You found them all! +${extra}` : 'They found you all!');
      return;
    }
    if (!this.net.follows) for (const b of apes.hiders) apes.pop(b, game.head);
    this.finish(false, `${n} fooled you!`);
  }

  // Hvor nær den nærmeste vakten er.
  get nearest() {
    const { spot } = this;
    return Math.min(99, ...[...this.apes.seekers, ...this.net.seekers].map((b) => gap(b, spot)));
  }

  // --- Å være en statue ---

  // Stillingen din akkurat nå. På skjermen er det posituren du har valgt, vendt dit du ser.
  now() {
    const { game, statues } = this;
    if (game.inVR) return poseOf(game.head, game.camera.getWorldQuaternion(new THREE.Quaternion()), game.hands(), game.bane.groundAt?.(game.head.x, game.head.z) ?? 0);
    const { tall } = statues.moulds.get(statues.mine);
    this.struck ??= strike(POSES[this.shape], tall);
    return { x: game.head.x, z: game.head.z, turn: Math.atan2(game.forward.x, game.forward.z), tilt: game.forward.y, pose: this.struck };
  }

  // Hvor mye du har rørt deg siden du ble stein. 1 er nok til at det synes.
  drift(one, two) {
    if (this.game.inVR) return apart(one, two, D);
    return Math.max(Math.hypot(one.x - two.x, one.z - two.z) / D.still[0], Math.abs(wrap(one.turn - two.turn)) / D.look, Math.abs(one.tilt - two.tilt) / 0.6, one.pose === two.pose ? 0 : 2);
  }

  // Armene dine er av stein mens du er statue.
  petrify(on) {
    const { uPale, uDye } = this.game.me?.figure.uniforms ?? {};
    if (!uPale || this.stony === on) return;
    if (on) this.dye ??= uDye.value.clone();
    uPale.value = on ? 0.72 : 0;
    if (on) uDye.value.set(0.95, 0.93, 0.9, 1); else if (this.dye) { uDye.value.copy(this.dye); this.dye = null; }
    this.stony = on;
  }

  stand(delta) {
    this.petrify(Boolean(this.thing) && ['gjem', 'leter'].includes(this.state));
    const { thing: t, game, statues } = this;
    if (!t || !statues.ready) { statues.hidePortrait(); return; }
    const now = this.now();
    this.grace = Math.max(0, (this.grace ?? 0) - delta);
    this.moved += delta;
    if (!this.watched || this.grace > 0 || this.safe > 0 || !this.stood) {
      Object.assign(this, { stood: now, gliding: false, checked: null });
      if (this.watched && this.grace <= 0 && this.safe <= 0.05) this.grace = 0.05;
    } else {
      const off = this.drift(this.stood, now);
      this.off = off;
      if (off > 1) { Object.assign(this, { gliding: true, moved: 0, stood: now, rests: RESTS, checked: now }); game.shudder?.(0.5, 60); }
      else if (this.gliding) {
        // Et lite øyeblikk i ro, og du er stein igjen der du er nå.
        if (this.drift(this.checked, now) > 0.4) { this.rests = RESTS; this.checked = now; }
        this.stood = now;
        this.moved = 0;
        if ((this.rests -= delta) <= 0) this.gliding = false;
      } else if (off > 0.65 && (this.warned = (this.warned ?? 0) - delta) <= 0) { this.warned = 0.25; game.shudder?.(0.18, 30); }
    }
    const { stood } = this;
    this.bold = this.watched ? boldness(stood.pose) : 0;
    Object.assign(t, { x: now.x, z: now.z, turn: stood.turn, pose: stood.pose, high: Math.max(0.6, now.pose.h[1] + 0.25) });
    if (!game.inVR && ['gjem', 'leter'].includes(this.state) && !game.trip) statues.portrait(game.camera, stood.pose); else statues.hidePortrait();
  }

  // Neste positur på skjermen.
  pose(step) {
    if (!this.thing || this.game.light) return;
    this.shape = (this.shape + step + POSES.length) % POSES.length;
    this.struck = null;
    this.game.flat?.('klikk', 0.4);
    this.game.say(POSES[this.shape].name, 0.9);
  }

  shed() {
    if (this.thing) this.statues.remove(this.thing);
    this.thing = null;
    this.stood = null;
    this.gliding = false;
  }

  // Du dukker opp et annet sted, langt fra vaktene.
  appear() {
    const { game, apes, statues, net } = this;
    const far = (p) => Math.min(12, ...[...apes.seekers, ...net.seekers].map((b) => gap(b, p)));
    const place = shuffled(statues.vacant).slice(0, 14).sort((a, b) => far(b) - far(a))[0];
    if (!place) return;
    const turn = place.turn;
    const facing = game.camera.rotation.y;
    game.place({ x: place.x / CELL - 0.5, y: place.z / CELL - 0.5, turn: game.inVR ? -game.body.rotation.y / (Math.PI / 2) : -facing / (Math.PI / 2) });
    if (!game.inVR) game.camera.rotation.set(0, turn + Math.PI, 0);
    this.stood = null;
  }

  // --- Gullbananene ---

  // Nye bananer på sokkelene, eller ingen.
  treats(on) {
    const places = shuffled(this.bane.pedestals);
    this.gold.forEach((g, i) => {
      g.on = on;
      if (on) g.at.set(places[i].x, 1.13, places[i].z);
    });
  }

  pick(delta) {
    const { game, thing } = this;
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h.position) : [];
    for (const g of this.gold) {
      const grown = THREE.MathUtils.damp(g.mesh.userData.big ?? 0, g.on ? 1 : 0, 9, delta);
      g.mesh.userData.big = grown;
      g.mesh.visible = grown > 0.02;
      if (!g.mesh.visible) continue;
      g.mesh.position.copy(g.at).setY(g.at.y + 0.03 * Math.sin(this.time * 2.2 + g.at.x));
      g.mesh.rotation.set(0, this.time * 1.3 + g.at.x, 0.25);
      g.mesh.scale.setScalar(1.15 * grown);
      if (!g.on || !thing || game.trip || !(gap(g.at, game.head) < (game.inVR ? 0.45 : 0.95) || hands.some((h) => h.distanceTo(g.at) < 0.24))) continue;
      g.on = false;
      this.score += D.banana;
      game.sound.once('ping');
      game.spark?.(g.at.clone(), 22);
      game.shudder?.(0.5, 70);
      game.say(`Golden banana! +${D.banana}`, 1.3);
    }
  }

  // --- Å være vakt ---

  // Vakten ser ingenting i mørket, og alle får et kort blunk når de flyttes.
  veils(delta) {
    const { game, blink } = this;
    const want = this.plan.you === 'seek' && this.state === 'leter' && !this.lit ? 1 : 0;
    this.shade += clamp(want - this.shade, -delta * 3.5, delta * 5);
    let much = this.shade;
    if (blink) {
      blink.time += delta;
      const [shut, opens, done] = BLINK;
      if (blink.time >= shut && !blink.done) { blink.done = true; blink.then(); }
      much = Math.max(much, clamp(blink.time < shut ? blink.time / shut : 1 - (blink.time - opens) / (done - opens), 0, 1));
      if (blink.time >= done) this.blink = null;
    }
    if (game.trip || (!much && !this.veiled)) return;
    this.veiled = much > 0;
    game.veil.visible = this.veiled;
    game.veil.material.opacity = much;
  }

  wink(then) { this.blink = { time: 0, then, done: false }; }

  // Den du peker på, lyser litt. Avtrekkeren, et klikk eller et slag med hånda dunker på den.
  point(delta) {
    const { game, statues } = this;
    const { clicked } = this;
    this.clicked = false;
    for (const t of statues.list) t.glow = Math.max(0, t.glow - delta * 4);
    if (game.trip || this.role !== 'seek' || !this.watched) { this.was = null; return; }
    const hands = game.inVR ? Object.entries(game.hands()) : [['mus', { position: game.head, direction: game.forward }]];
    const pressed = {};
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) { const side = { left: 'L', right: 'R' }[s.handedness]; if (side) pressed[side] = Boolean(s.gamepad?.buttons[0]?.pressed); }
    for (const [side, { position, direction }] of hands) {
      const t = statues.aimed(position, direction, KNOCKS);
      const now = side === 'mus' ? clicked : pressed[side] && !this.held[side];
      this.held[side] = pressed[side];
      const last = (this.was ??= {})[side];
      const speed = last && game.inVR ? position.distanceTo(last) / Math.max(delta, 0.001) : 0;
      this.was[side] = position.clone();
      const slapped = speed > 1.2 && speed < 12 ? statues.list.find((o) => position.y < o.high + 0.15 && gap(position, o) < 0.27) : null;
      const at = slapped ?? t;
      if (!at) {
        if (now && statues.aimed(position, direction, 6)) game.say('Get closer!', 1);
        continue;
      }
      at.glow = Math.max(at.glow, 0.45);
      if (!now && !slapped) continue;
      this.knock(at, side);
      break;
    }
  }

  // Du dunker på noe. Er det en ape, hopper den fram. Er det bare stein, mister du litt tid.
  knock(t, side) {
    const { game, apes } = this;
    if (this.time < (this.rested ?? 0)) return;
    this.rested = this.time + 0.45;
    game.shudder?.(0.7, 80, side === 'mus' ? undefined : side);
    if (t.fake?.friend) { this.gotcha(t.fake); return; }
    if (t.fake) { this.net.finds(t.fake); this.found(t.fake, null); return; }
    game.sound.from('stot', [t.x, 0.7, t.z], { level: 0.8, rate: 1.7, reach: 4 });
    t.glow = 1.2;
    apes.checked.add(t);
    this.wait -= D.wrong;
    this.net.wrong(D.wrong);
    game.say(`Just stone. -${D.wrong} s`, 1.4);
  }

  // Statuen var en av vennene dine.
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
    if (!b.thing) return;
    apes.pop(b, by ?? game.head);
    game.sound.from('gjennom', [b.x, 0.8, b.z], { level: 0.9, rate: 1.5, reach: 5 });
    if (this.plan.you === 'hide') { game.say(`${by.name} found ${b.name}!`, 1.6); return; }
    this.quiet = 0;
    const n = this.hiding;
    if (by) { game.say(`${by.name} found ${b.name}.\n${n} left`, 2); return; }
    this.score += D.find;
    game.sound.once('ping');
    game.say(`${b.name}! +${D.find}\n${n} left`, 2);
  }

  // Noen så at du rørte deg. Du mister et hjerte, og står et annet sted når du ser igjen.
  caught(b) {
    const { game, apes, thing } = this;
    if (this.state !== 'leter' || this.safe > 0 || !thing || this.plan.you !== 'hide') return;
    this.hearts--;
    this.safe = SAFE;
    this.gliding = false;
    game.sound.once('bit');
    game.shudder?.(1, 250);
    if (b.stop) { // en av apene her. Ellers ler de hos den som leder
      apes.laugh(thing);
      b.pause = 0;
      b.stop('giggle', 2.6, { to: V(thing.x, 0.7, thing.z) });
    }
    if (this.hearts <= 0 && this.net.company) { this.turn(b.name); return; }
    if (this.hearts <= 0) { this.finish(false, `${b.name} got you!`); return; }
    this.wink(() => this.appear());
    game.say(`${b.name} saw you move!\nNew pose, quick!`, 2.6);
  }

  puff(t, much) {
    const { game } = this;
    game.spark?.(V(t.x, 0.6, t.z), Math.round(24 * much));
    game.sound.from('kast', [t.x, 0.6, t.z], { level: 0.7 * much + 0.2, rate: 0.8, reach: 4 });
  }

  // Ingen monstre her.
  lose() { return false; }

  reset() {}

  leave() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    removeEventListener('keydown', this.key);
    if (this.veiled) this.game.veil.visible = false;
    this.petrify(false);
    const score = Math.floor(this.score);
    if (this.state !== 'slutt' && score > 0) { beat('ting', { score }); enter('ting', { score }); }
    this.net.dispose();
    this.race.dispose();
    this.apes.dispose();
    this.statues.dispose();
    for (const { mesh } of this.gold) { mesh.geometry.dispose(); mesh.material.dispose(); }
    giveBack(this.quest);
  }
}
