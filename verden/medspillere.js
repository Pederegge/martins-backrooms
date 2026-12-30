// Medspillere som styres av spillet, men skal oppføre seg som andre som er med. De har hvert sitt navn, sin egen ape og sitt eget lynne.
// De vet bare det de har sett eller hørt, de bruker tid på å reagere, og de velger feil iblant.
// Det de gjør når de ikke skal noe, kommer fra Mate i apeliv.js. Hva de vil i hver modus, står i lagkamerater.js, bytte.js og utforskere.js.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { Mate } from './apeliv.js';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { FAKTER } from './fakter.js';
import { along, fill } from './flokk.js';
import { Jokes } from './ablegoyer.js';
import { FRIENDS } from './apeliv.js';
import { talk } from './venneprat.js';
import { Hunter } from '../monstre/jeger.js';
import { chosenApe } from '../monstre/valgt.js';

// nerve er hvor modig den er, wits hvor klokt den velger, og restless hvor vanskelig den har for å stå stille, alle fra 0 til 1.
// ape er kroppen. Hver er sin egen apeart: gibbon, orangutang, brøleape, tamarin, mandrill og saki. Kroppene bygges av monstre/verktoy/lag_spiller.py.
// react er sekunder før den skjønner hva den ser, og speed farten når den løper, i meter i sekundet.
export const PLAYERS = [
  { name: 'Ooka', ape: 'gibbon', size: 0.96, nerve: 0.35, wits: 0.45, restless: 0.8, react: 0.3, speed: 2.6, likes: { tumble: 3, hop: 2.5, sit: 0.3 } },
  { name: 'Gombe', ape: 'orang', size: 1.12, nerve: 0.8, wits: 0.85, restless: 0.2, react: 0.5, speed: 2.1, likes: { sit: 2, scratch: 2 } },
  { name: 'Howla', ape: 'brole', size: 0.98, nerve: 0.55, wits: 0.7, restless: 0.45, react: 0.35, speed: 2.4, likes: { scratch: 2, hop: 1.5 } },
  { name: 'Lulu', ape: 'tamarin', size: 0.76, nerve: 0.2, wits: 0.55, restless: 0.55, react: 0.4, speed: 2.3, likes: { sit: 1.5, tumble: 1.5 } },
  { name: 'Rumba', ape: 'mandrill', size: 1.1, nerve: 0.95, wits: 0.35, restless: 0.6, react: 0.45, speed: 2.2, likes: { beat: 5 } },
  { name: 'Saki', ape: 'saki', size: 0.96, nerve: 0.65, wits: 0.65, restless: 0.35, react: 0.28, speed: 2.5, likes: { hop: 2, beat: 1.3 } },
];

// Vennene dine, når de er med, se flokk.js. pal er nummeret deres i FRIENDS i apeliv.js. Bo er modig og treg, Kiki er rask og kan ikke stå stille, og Pip er redd og lur.
export const PALS = [
  { ape: 'bo', nerve: 1, wits: 0.6, restless: 0.2, react: 0.45, speed: 2.3 },
  { ape: 'kiki', nerve: 0.85, wits: 0.6, restless: 0.95, react: 0.24, speed: 2.9 },
  { ape: 'pip', nerve: 0.25, wits: 0.95, restless: 0.4, react: 0.26, speed: 2.4 },
].map((p, pal) => ({ ...FRIENDS[pal], ...p, id: pal, pal }));
// Er dette navnet på en av våre? Navn som kommer over nettet, sjekkes her før de vises, så ingen kan sette inn sine egne ord på tavla.
export const known = (name) => PLAYERS.find((p) => p.name === name) ?? PALS.find((p) => p.name === name);

const TAG = [2, 9];        // navnet synes fra så nær til så langt unna, i meter
const SIDE = 1.25;         // så langt til hver side ser de, i radianer fra dit hodet peker
const MEET = 3.2;          // så nær må du være før de hilser
const JOINS = 0.7;         // sekunder det tar å komme inn i spillet

const V = (...a) => new THREE.Vector3(...a);
export const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const between = (a, b) => a + Math.random() * (b - a);
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = THREE.MathUtils.smoothstep;

// Navnet over hodet.
// role er en linje til under navnet, for dem som har valgt seg en rolle. userData.tall er hvor mye høyere skiltet da er.
export function nameTag(name, colour = '#ece6d4', role = null) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: role === 'OWNER' ? 116 : role ? 104 : 64 });
  const pen = canvas.getContext('2d');
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const line = (words, size, y, tone, deep, back = 'rgba(7, 8, 8, .55)') => {
    const font = (s) => { pen.font = `700 ${s}px ui-rounded, system-ui, sans-serif`; };
    font(size);
    const long = pen.measureText(words).width;
    if (long > 212) font(Math.floor((size * 212) / long));
    const wide = Math.min(long, 212) + size;
    pen.fillStyle = back;
    pen.beginPath();
    pen.roundRect(128 - wide / 2, y - deep / 2, wide, deep, deep / 2);
    pen.fill();
    pen.fillStyle = tone;
    pen.fillText(words, 128, y + 2);
  };
  line(name, 40, 32, colour, 54);
  if (role === 'OWNER') line(role, 40, 88, '#1c1204', 50, '#ffbe3c'); else if (role) line(role, 28, 82, '#ffd27a', 38);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
  tag.userData.tall = canvas.height / 64;
  tag.scale.set(0.48, 0.12 * tag.userData.tall, 1);
  tag.visible = false;
  tag.renderOrder = 3; // foran lysende skilt som henger lenger bak
  return tag;
}

// Den svarte streken rundt en ape, av eller på.
export function outlined(mate, on) {
  if (!mate.lines) { mate.lines = []; mate.chimp.root.traverse((o) => { if (o.isMesh && / ?strek$/.test(o.name)) mate.lines.push(o); }); }
  for (const o of mate.lines) o.visible = on;
}

export class Bot extends Mate {
  constructor(squad, file, who, at) {
    super(file, squad.light, squad.group, squad.place, { ...at, who: who.pal === undefined ? null : who, size: who.size, sound: squad.game.sound });
    this.who = { id: -1, ...who };
    this.squad = squad;
    this.plate = nameTag(who.name);
    squad.group.add(this.plate);
    Object.assign(this, { noticed: new Map(), pace: 0, pause: 0, glance: 0, gaze: null, feeling: null, met: -99, risen: 0, tired: 0, call: Infinity });
    this.chimp.onStep = (foot) => { if (this.pace > 1.6 && foot.distanceTo(squad.game.head) < 14) this.sound?.from('steg', foot.toArray(), { level: 0.35, rate: 1.5, reach: 3 }); };
  }

  get name() { return this.who.name; }

  // En av vennene dine sier noe. De andre snakker ikke.
  says(text, what) { if (this.who.pal !== undefined) talk(this.squad.game, this, text, what); }
  get head() { return V(this.x, this.chimp.ground + 0.72 * this.size, this.z); }

  // Ser den dette stedet? Den ser ikke bak seg og ikke gjennom vegger. blind er steder som skjuler mer, som et forheng.
  sees(at, far = 14) {
    const d = gap(at, this);
    if (d > far) return false;
    if (d > 0.8 && Math.abs(wrap(Math.atan2(at.x - this.x, at.z - this.z) - this.chimp.heading - this.chimp.nod.y)) > SIDE) return false;
    return !this.squad.bane.wallsBetween(this.x, this.z, at.x, at.z) && !this.squad.blind?.(this, at);
  }

  // Det tar litt tid fra den ser noe til den skjønner det, og det er litt forskjellig hver gang. Svarer ja når det er gått opp for den.
  notices(what, seen, delta, slow = 1) {
    const n = this.noticed.get(what) ?? { much: 0, need: this.who.react * between(0.7, 1.7) };
    n.much = seen ? n.much + delta : Math.max(0, n.much - 0.5 * delta);
    if (!n.much) this.noticed.delete(what); else this.noticed.set(what, n);
    return n.much > n.need * slow;
  }

  forget() { this.noticed.clear(); }

  // Farten bygger seg opp og varierer litt, og den som har løpt lenge, blir sliten.
  walk(delta, goal, speed, close) {
    const worn = 1 - 0.35 * smooth(this.tired, 3.5, 6);
    this.pace += (speed * worn * (0.93 + 0.1 * Math.sin(this.time * 1.7)) - this.pace) * Math.min(1, delta * 4);
    this.moved = true;
    return super.walk(delta, goal, this.pace, close);
  }

  // Stopper opp og gjør noe et øyeblikk før den går videre.
  stop(act, seconds, more = {}) {
    this.pause = seconds;
    this.begin(act, { length: seconds, ...more });
  }

  // wish er det samme som hos Mate. Uten et ønske finner den på ting selv.
  update(delta, eye, wish = null) {
    this.moved = false;
    this.pause -= delta;
    this.peer(delta, eye, wish);
    super.update(delta, eye, this.pause > 0 ? { x: this.x, z: this.z } : wish);
    if (!this.moved) this.pace = Math.max(0, this.pace - 6 * delta);
    this.tired = Math.max(0, this.tired + (this.pace > 1.9 ? delta : -0.7 * delta));
    this.rise(delta);
    this.label(eye);
  }

  // Hvor den ser mens den går: mest framover, iblant til siden, og iblant på deg.
  peer(delta, eye, wish) {
    this.glance -= delta;
    if (this.glance > 0 && this.kind !== 'you') return;
    if (this.glance <= 0) {
      this.glance = between(0.5, 1.8);
      const r = Math.random();
      this.kind = wish?.look ? 'goal' : r < 0.25 && this.sees(eye, 7) ? 'you' : 'way';
      const a = this.chimp.heading + (r > 0.75 ? between(-1.1, 1.1) : between(-0.15, 0.15));
      this.gaze = this.kind === 'goal' ? V(wish.look.x, wish.look.y ?? 0.9, wish.look.z) : V(this.x + 4 * Math.sin(a), this.chimp.ground + between(0.4, 1.1), this.z + 4 * Math.cos(a));
    }
    if (this.kind === 'you') this.gaze = eye;
  }

  face() { return this.feeling ?? (this.act || this.pace < 1.9 ? super.face() : 'happy'); }

  // Kommer inn i spillet i et lysglimt.
  join() {
    this.risen = 0;
    const { game } = this.squad;
    this.squad.flash(this, 1.4);
    game.sound.from('gjennom', [this.x, 1, this.z], { level: 0.8, rate: 1.35, reach: 5 });
  }

  // Om omrisset skal tegnes. Uten det koster den et kall mindre.
  inked(on) { outlined(this, on); }

  rise(delta) {
    if (this.risen >= 1) return;
    this.risen = Math.min(1, this.risen + delta / JOINS);
    const k = smooth(this.risen, 0, 1);
    this.chimp.root.scale.multiplyScalar(Math.max(0.01, k));
    this.chimp.figure.uniforms.uAura.value.set(0.9, 0.8, 0.5).multiplyScalar(1 - k);
  }

  label(eye) {
    const { plate, squad } = this;
    const far = gap(this, eye);
    const { forward } = squad.game;
    // På skjerm er alle i kampen like små, så der er vennene merket med grønt, også på lang avstand.
    const pals = !squad.game.inVR && Boolean(squad.game.arena);
    const edge = pals ? 24 : TAG[1];
    const ahead = ((this.x - eye.x) * forward.x + (this.z - eye.z) * forward.z) / (far || 1);
    const on = this.chimp.root.visible && !this.secret && far < (this.floored ? 3 : 1) * edge && ahead > 0.8 ? smooth(far, 0.7, 1.1) * (this.floored ? 1 : 1 - smooth(far, edge - 2.5, edge)) : 0;
    const m = plate.material;
    m.color.setRGB(pals && !this.floored ? 0.45 : 1, this.floored ? 0.35 : 1, this.floored ? 0.25 : pals ? 0.5 : 1); // rødt når den trenger hjelp
    m.opacity += (0.9 * on - m.opacity) * 0.15;
    plate.visible = m.opacity > 0.02;
    if (!plate.visible) return;
    plate.position.set(this.x, this.chimp.root.position.y + 1.24 * this.size + (this.act?.name === 'hop' ? 0.1 : 0), this.z);
    const big = Math.max(1, far / TAG[0] / 1.6);
    plate.scale.set(0.48 * big, 0.12 * big, 1);
  }

  // --- Det de sier med kroppen ---

  // Vinker til den du er.
  wave(delta, act, eye) {
    act.side ??= Math.random() < 0.7 ? 'R' : 'L';
    const s = act.side === 'L' ? 1 : -1;
    this.turn(delta, act.at?.x ?? eye.x, act.at?.z ?? eye.z, 5);
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 0.7); }
    const up = smooth(act.time, 0, 0.25) * (1 - smooth(act.time, act.length - 0.25, act.length));
    return { look: act.at ?? eye, roll: 0.12 * s, hands: { [act.side]: this.at(s * (0.3 + 0.13 * Math.sin(act.time * 11) * up), 0.45 + 0.52 * up, 0.16) } };
  }

  // Peker på noe. act.to er stedet.
  point(delta, act, eye) {
    this.turn(delta, act.to.x, act.to.z, 5);
    if (!act.said) { act.said = true; this.cry(act.cry ?? 'sjimp-rop', 0.8); }
    const jab = 0.05 * Math.max(0, Math.sin(act.time * 9));
    return { look: act.time % 1.2 > 0.7 ? eye : act.to, hands: { R: this.at(-0.12, 0.66, 0.5 + jab) } };
  }

  // Trekker på skuldrene, med begge hender ut.
  shrug(delta, act, eye) {
    const up = Math.sin(Math.PI * Math.min(1, act.time / act.length));
    return { look: eye, roll: 0.16 * up, hands: { L: this.at(0.36, 0.42 + 0.14 * up, 0.2), R: this.at(-0.36, 0.42 + 0.14 * up, 0.2) } };
  }

  // Åpnet du feil forheng? Den skvetter, og ler litt av seg selv.
  oops(delta, act) {
    const back = act.time < 0.35 ? 1 : 0.4;
    if (!act.said) { act.said = true; this.cry('sjimp-klynk2', 0.9); }
    this.turn(delta, act.to.x, act.to.z, 9);
    return { look: act.to, hands: { L: this.at(0.24, 0.62 + 0.12 * back, 0.24), R: this.at(-0.24, 0.62 + 0.12 * back, 0.24) } };
  }

  // Ser seg rundt og vet ikke helt hvor den skal.
  search(delta, act) {
    act.look ??= between(-1, 1);
    act.wait = (act.wait ?? 0) - delta;
    if (act.wait < 0) { act.wait = between(0.35, 0.8); act.look = act.look > 0 ? between(-1.3, -0.4) : between(0.4, 1.3); }
    return { look: this.chimp.spot(2 * Math.sin(act.look), between(0.7, 0.75), 2 * Math.cos(act.look)) };
  }

  // Hånda over munnen.
  hush(delta, act, eye) {
    return { look: act.to ?? eye, hands: { R: this.at(-0.02, 0.63, 0.2) } };
  }

  // Helt stille, og skjelver litt. act.to er dit den ser.
  freeze(delta, act, eye) {
    const shake = (act.fear ?? 0.5) * 0.012 * Math.sin(this.time * 43);
    return { look: act.to ?? eye, roll: shake, hands: { L: this.at(0.07, 0.6 + shake, 0.17), R: this.at(-0.07, 0.6 - shake, 0.17) } };
  }

  // Snubler, og må samle seg.
  stumble(delta, act) {
    const t = Math.min(1, act.time / act.length);
    this.chimp.spin = 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.3)) * (t < 0.77 ? 1 : 0);
    if (!act.said) { act.said = true; this.cry('sjimp-klynk2', 1); }
    return { hands: { L: this.at(0.26, 0.06, 0.34), R: this.at(-0.26, 0.06, 0.34) } };
  }

  // Puster ut etter å ha løpt.
  pant(delta, act) {
    if (!act.said) { act.said = true; this.sound?.from('pesing', [this.x, 0.8, this.z], { level: 0.6, rate: 1.25, reach: 3 }); }
    return { nod: V(0.35 + 0.08 * Math.sin(act.time * 8), 0, 0), hands: { L: this.at(0.18, 0.12, 0.26), R: this.at(-0.18, 0.12, 0.26) } };
  }

  // Strekker hånda i været og venter på at du slår i den.
  five(delta, act, eye) {
    const { game } = this.squad;
    this.turn(delta, eye.x, eye.z, 8);
    const up = smooth(act.time, 0.1, 0.4);
    const hand = this.at(-0.16, 0.5 + 0.42 * up, 0.3);
    act.hit ??= 0;
    if (up === 1 && !act.hit) {
      const met = game.inVR ? Object.entries(game.hands()).find(([, h]) => h.position.distanceTo(hand) < 0.24) : gap(eye, this) < 1.5 && (this.x - eye.x) * game.forward.x + (this.z - eye.z) * game.forward.z > 0.6 && act.time > 1.1 && [null];
      if (met) {
        act.hit = act.time;
        act.length = act.time + 0.9;
        this.sound?.from('kokos', hand.toArray(), { level: 0.9, rate: 1.6, reach: 3 });
        this.cry('sjimp-glad', 1);
        game.shudder?.(0.7, 70, met[0]);
        game.spark?.(hand, 10);
      }
    }
    if (act.hit) hand.y += 0.1 * Math.sin((act.time - act.hit) * 12) - 0.1;
    return { look: eye, hands: { R: hand } };
  }

  dispose() {
    this.plate.removeFromParent();
    this.plate.material.map.dispose();
    this.plate.material.dispose();
    super.dispose();
  }
}

Object.assign(Bot.prototype, FAKTER);

export class Squad {
  // count er hvor mange som er med, og door stedet de kommer inn, som { x, z }.
  // all tar også med den apen du har valgt selv, for når du er noe annet.
  // names er de som skal være med, når det er bestemt. guide finner veien, og trengs ikke der route, steps og free er noe annet.
  // blind(bot, at) sier om noe annet enn vegger er i veien for det den ser.
  constructor(game, group, { count, door, blind = null, Kind = Bot, all = false, names = null, guide = new Hunter(game.bane) }) {
    const { bane } = game;
    Object.assign(this, { game, group, bane, blind, door, Kind, bots: [], flashes: [], clock: 0, guide, called: new Set() });
    this.place = {
      home: { x: door.x, z: door.z, r: 4 }, pals: this.bots, perches: [],
      ground: (x, z, bot) => this.ground(x, z, bot),
      free: (x, z, bot) => this.free(x, z, bot),
      route: (bot, goal) => this.route(bot, goal),
    };
    game.sound.prepare?.('sjimp-klynk', 'sjimp-klynk2', 'sjimp-glad', 'sjimp-rop', 'sjimp-skrik', 'sjimp-skrik2', 'gjennom', 'pesing', 'steg', 'kokos');
    // Aldri samme ape som du har valgt.
    const free = PLAYERS.filter((p) => all || p.ape !== chosenApe()).map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    // Har du bedt med noen av vennene, tar de plassen til like mange av de andre.
    this.coming = (names ?? fill(free.map((p) => p.name), Math.max(count, along().length))).map(known);
    this.fetching = this.fetch();
  }

  get light() { return this.game.figureLight; }

  // Henter dem én om gangen mens du spiller. Kommer en av dem ikke fram, er vi én mindre.
  async fetch() {
    for (const who of this.coming) {
      const file = await loadApes(who.ape).catch((error) => { console.warn(who.ape, error); });
      if (this.gone) return;
      if (file) (this.waiting ??= []).push([file, who]);
    }
    this.fetched = true;
  }

  // De som er hentet, kommer inn når det passer. Svarer med den som kom. quiet er når ingen ser det.
  admit(quiet = false) {
    const next = this.waiting?.shift();
    if (!next) return null;
    const [file, who] = next;
    const bot = new this.Kind(this, file, who, this.spawn(who));
    bot.file = next;
    this.game.cold = true;
    if (!quiet) bot.join();
    return bot;
  }

  // Går ut igjen, og kan komme tilbake senere.
  part(b) {
    this.flash(b, 1.4);
    b.dispose();
    (this.waiting ??= []).push(b.file);
  }

  // Er det venner med over nett, er det ikke bruk for noen av dem. De kommer tilbake når du er alene igjen.
  apart(on) {
    if (!on) { if (this.resting?.length) { this.waiting = [...(this.waiting ?? []), ...this.resting]; this.resting = null; } return; }
    if (this.bots.length) this.calm?.();
    for (const b of [...this.bots]) { this.flash(b, 1.4); b.dispose(); (this.resting ??= []).push(b.file); }
    if (this.waiting?.length) (this.resting ??= []).push(...this.waiting.splice(0));
  }

  // Leder en venn, er det de samme her som der. Én kommer om gangen. Svarer med den som kom.
  follow(names) {
    for (const b of [...this.bots]) if (!names.includes(b.name)) this.part(b);
    for (const name of names) {
      if (this.bots.some((b) => b.name === name)) continue;
      const i = this.waiting?.findIndex(([, who]) => who.name === name) ?? -1;
      if (i >= 0) { this.waiting.unshift(...this.waiting.splice(i, 1)); return this.admit(); }
      const who = known(name);
      if (!who || this.called.has(name)) continue;
      this.called.add(name);
      loadApes(who.ape).then((file) => { if (!this.gone) (this.waiting ??= []).push([file, who]); }, () => { setTimeout(() => this.called.delete(name), 5000); });
    }
    return null;
  }

  // Vennene dine kommer og går mens du er her, i jungelen. ids er de som skal være med nå.
  gather(ids) {
    for (const b of [...this.bots]) if (b.who.pal !== undefined && !ids.includes(b.who.pal)) { this.flash(b, 1.4); b.dispose(); }
    for (const id of ids) {
      const { name } = PALS[id];
      if (this.bots.some((b) => b.who.pal === id) || this.waiting?.some(([, who]) => who.pal === id) || this.called.has(name) || !this.fetched) continue;
      this.called.add(name);
      loadApes(PALS[id].ape).then((file) => { this.called.delete(name); if (!this.gone) (this.waiting ??= []).unshift([file, PALS[id]]); }, () => { setTimeout(() => this.called.delete(name), 5000); });
    }
    if (this.waiting) this.waiting = this.waiting.filter(([, who]) => who.pal === undefined || ids.includes(who.pal));
  }

  // Et ledig sted ved inngangen.
  spawn() {
    const { head } = this.game;
    for (let i = 0; i < 30; i++) {
      const [a, r] = [Math.random() * 2 * Math.PI, between(0.3, 1.2 + 0.05 * i)];
      const at = { x: this.door.x + Math.sin(a) * r, z: this.door.z + Math.cos(a) * r };
      if (this.free(at.x, at.z) && gap(at, head) > 1.2 && this.bots.every((b) => gap(b, at) > 0.7)) return { ...at, heading: Math.atan2(head.x - at.x, head.z - at.z) };
    }
    return { x: this.door.x, z: this.door.z };
  }

  ground(x, z) { return this.bane.groundAt?.(x, z) ?? 0; }

  free(x, z) {
    const { bane } = this;
    if (!bane.isInside(x, z)) return false;
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (!bane.floorAt(cx, cy) || bane.holeAt?.(cx, cy) || bane.waterAt(cx, cy) > 1 || this.guide.fires.has(cellIndex(cx, cy)) || bane.furniture?.touches(x, 0.1, z, 0.22)) return false;
    for (const [dx, dz] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) if (!bane.isInside(x + dx, z + dz) || bane.wallsBetween(x, z, x + dx, z + dz)) return false;
    return !this.block?.(x, z);
  }

  // Veien rundt veggene, regnet ut et par ganger i sekundet.
  route(bot, goal) {
    const way = (bot.way ??= {});
    if (way.until > this.clock && gap(way.goal, goal) < 0.5 && gap(way.to, bot) > 0.15) return way.to;
    Object.assign(this.guide, { x: bot.x, z: bot.z });
    Object.assign(way, { until: this.clock + between(0.2, 0.35), goal: { x: goal.x, z: goal.z }, to: this.guide.next(goal) ?? goal });
    return way.to;
  }

  // Hvor mange ruter det er å gå fra a til hver rute.
  steps(at) { return this.guide.distances(Math.floor(at.x / CELL), Math.floor(at.z / CELL)); }

  update(delta) {
    this.clock += delta;
    for (const f of [...this.flashes]) {
      f.age += delta / 0.5;
      f.halo.visible = f.age < 1;
      if (f.age < 1) continue;
      f.halo.removeFromParent();
      this.flashes.splice(this.flashes.indexOf(f), 1);
    }
  }

  // Vennene dine tuller når det er rolig, se ablegoyer.js.
  jokes(delta, calm = true) { if (this.bots.some((b) => b.who.pal !== undefined)) (this.fun ??= new Jokes(this.game)).update(delta, this.bots, calm); }

  // Et lysglimt der noen kommer eller går.
  flash({ x, z }, size = 2) {
    const halo = look.billboards([{ place: [x, 0.8, z, 0], size: [size, size], tint: [2.4, 1.9, 1, 0] }], look.halo());
    this.group.add(halo);
    this.flashes.push({ halo, age: 0 });
    this.game.spark?.(V(x, 0.8, z), 26);
  }

  // Hilser den som kommer nær for første gang på en stund. Svarer ja når den gjør det.
  greet(bot, delta) {
    const { head } = this.game;
    const seen = gap(bot, head) < MEET && bot.sees(head, MEET);
    if (this.clock - bot.met < 45 || !bot.notices('deg', seen, delta, 1.5)) return false;
    bot.met = this.clock;
    bot.stop('wave', between(1.1, 1.7));
    return true;
  }

  dispose() {
    this.gone = true;
    for (const f of this.flashes) f.halo.removeFromParent();
    for (const b of [...this.bots]) b.dispose();
  }
}
