// Apene i den store jungelen vil være med deg. Alle tar imot en high five, og så følger de etter deg i et tog og gjør det du gjør.
// Noen av dem ber deg med på «gjør som meg»: de viser en bevegelse, så to, så tre. De har navn, og de husker deg til neste gang.
// Hvem de er og hvor de står, er i skogfolk.js og landsby.js, og de tegnes av mylder.js. Alt her skjer bare hos deg, vennene i rommet ser dem hjemme.
import * as THREE from 'three';
import { Antics } from './skogfolk.js';
import { between, clamp, gap, pick, wrap } from './smaatt.js';
import { TESTING } from './tester.js';
import { bubbleAt } from './venneprat.js';

const { atan2, hypot, sin, cos, abs, max, min } = Math;
const MOST = 5;              // så mange er det plass til i toget. Hver av dem er litt å tegne
const [AFTER, SPACE] = [1.5, 1.05]; // meter fra deg til den første, og mellom dem, langs veien du har gått
const FAR = { skog: 42, landsby: 20 }; // så langt hjemmefra blir de med
const [CRUMB, KEEPS] = [0.3, 30]; // meter mellom hvert punkt på veien din, og så mange meter huskes
const LOST = 14;             // sekunder de venter på deg når du er et sted de ikke kommer til
const [MEETS, OFFERS, AGAIN] = [2.3, 4.5, 28]; // så nær må du være for at en holder opp hendene, så lenge, og så lenge til neste gang, i sekunder
const [REACHES, LOW, HIGH] = [0.44, 0.55, 1.65]; // der hånda di treffer hendene dens, i meter
const STILL = 1.3;           // sekunder du står stille før en ber deg med på en lek
const [HOSTS, QUIET] = [3.4, 45]; // så nær må den være, og sekunder mellom lekene
const [SHOWS, WAITS, ROUNDS, MISSES] = [1.35, 9, 5, 3]; // sekunder per bevegelse, sekunder du har på hver, hvor mange til slutt, og så mange ganger viser den på nytt
const STAYS = new Set(['bade', 'henge', 'oppned', 'line', 'rore', 'hamre', 'fiske', 'tromme', 'bryte']); // de som er opptatt, tar high five, men blir der de er

const WORDS = { hopp: 'Jump!', klapp: 'Clap!', vink: 'Wave!', rop: 'Both hands up!', bryst: 'Beat your chest!' };
const NAMES = ('Tiko Mumba Bibi Zuzu Kofi Pogo Nana Tuk Wobo Figgy Mocha Bongo Sumo Pepi Lolo Gozo Tamu Waka Nibs Jojo Moto Kip Doodo Fifi Bobo Tango Chichi Rafi Bee Zola Pim Juba Toto Keke Woof Boba '
  + 'Simi Tumba Lala Oki Nugget Pudding Biscuit Pickle Waffle Noodle Peanut Button Turnip Muffin Bubbles Crumb Dumpling Radish Coco Sprout Pepper Olive Truffle Pretzel Fudge Ginger Clover Pebble Twig Acorn Mossy Fern Puddle Breeze '
  + 'Zigzag Hiccup Giggle Wiggle Tumble Skipper Scooter Rocky Dizzy Bouncy Snooze Whistle Scribble Jingle Zippy Loopy Flip Flop Boing Hoot Tippy Topsy Bumble Fidget Rumble Doodle Nifty Dash Squeak Mimi Yaya Popo Kuku Riri Bam Boom').split(' ');
const SAYS = {
  stranger: ['High five!', 'Hey! Up high!', 'New here? High five!', 'Slap it!'],
  friend: ['You again! High five!', 'You came back!', 'My friend! Up high!', 'I saved you a five!'],
  joins: ["Wait for me!", "I'm coming too!", "Let's go!", 'You lead!'],
  busy: ['Nice one!', 'Ooh, good slap!', 'My hand tingles!'],
  full: ['So many friends!', 'What a parade!'],
  along: ['Where are we going?', 'Are we there yet?', 'Best parade ever!', 'Do a jump!', 'Clap! We clap too!', 'Who has snacks?', 'Left foot! Other foot!', 'Not so fast!', "I'm right behind you!", 'Wave! We all wave!'],
  bye: ['Bye! Come back!', 'I go home now!', 'That was fun!'],
  lost: ['Hey! Down here!', "I can't get up there!"],
  invite: ['Do what I do!', 'Copy me!', 'Bet you can copy me!'],
  turn: ['Your turn!', 'Now you!'],
  good: ['Yes!', 'Ha! Good!', 'One more!', 'Ooh, you are good!'],
  miss: ['Hee hee! Like this:', 'Almost! Look:'],
  over: ['Fun! Again later!', 'You made me laugh!'],
  won: ['You got them ALL!', 'You are a real ape!'],
};

// --- Det de husker ---

const STORE = TESTING ? 'chimps.apevenner.test' : 'chimps.apevenner';
const known = (() => { try { const k = JSON.parse(localStorage.getItem(STORE)); return k && typeof k === 'object' && !Array.isArray(k) ? k : {}; } catch { return {}; } })();
const remember = (name) => { known[name] = (known[name] | 0) + 1; try { localStorage.setItem(STORE, JSON.stringify(known)); } catch { /* da møtes de på nytt neste gang */ } };

export class JoinIn {
  constructor(chapter) {
    const { game, bane, group, tag } = chapter;
    Object.assign(this, { chapter, game, bane, ways: tag.ways, all: [], flocks: new Set(), train: [], walkers: [], path: [], time: 0, talks: 0, still: 0, rest: 12, lost: 0, does: [], hands: { L: {}, R: {} }, sign: null, eyes: new Antics(game, null) });
    this.mouth = new THREE.Object3D(); // der bobla står
    group.add(this.mouth);
  }

  // Apene hentes etter hvert, så de kommer med her når de er kommet.
  meet() {
    const { folk, village } = this.chapter;
    for (const [place, flock, posts, first] of [['landsby', village?.throng, village?.solid.trunks, 0], ['skog', folk?.throng, folk?.posts, 20]]) {
      if (!flock || this.flocks.has(flock)) continue;
      this.flocks.add(flock);
      flock.people.forEach((p, i) => {
        if (p.legs) return; // de som løper rundt, har det travelt
        const post = posts?.find((t) => t.post && t.x === p.x && t.z === p.z);
        this.all.push(Object.assign(p, { flock, place, post, name: NAMES[(first + i) % NAMES.length], home: { x: p.x, z: p.z, h: p.h }, offered: -99, fived: -99, hosted: -999 }));
      });
    }
  }

  // Er du midt i noe annet, er apene i ro.
  get busy() {
    const { tag, race, course, use, camp, village, hut } = this.chapter;
    return Boolean(tag.on || race.on || course.on || use.resting || camp?.resting || village?.play.resting || hut.on);
  }

  // --- Snakk ---

  say(p, list, seconds = 2.2) {
    const text = Array.isArray(list) ? pick(list) : list;
    this.talker = p;
    this.follow();
    bubbleAt(this.mouth, text, seconds, text.split(' ').map((_, i) => 0.1 * i));
    this.talks = this.time + seconds;
    this.cry(p);
  }

  follow() { const { talker: p, mouth } = this; if (!p) return; mouth.position.set(p.x, p.h, p.z); mouth.scale.setScalar(p.size); }

  cry(p, name = 'sjimp-glad') { this.game.sound?.from(name, [p.x, p.h + 0.7, p.z], { level: 0.34, rate: (p.size < 0.8 ? 1.4 : 1.02) + between(0, 0.22), reach: 4 }); }

  turnTo(p, at, delta, fast = 7) { p.turn += wrap(atan2(at.x - p.x, at.z - p.z) - p.turn) * min(1, delta * fast); }

  // --- High five ---

  // Den du ser på, eller den som er nærmest hånda.
  facing(far, wide) {
    const { head, forward } = this.game;
    const flat = hypot(forward.x, forward.z) || 1;
    let best = null;
    for (const p of this.all) {
      const d = gap(p, head);
      if (d > far || abs(p.h + 1.2 - head.y) > 1.3 || p.away) continue;
      if (((p.x - head.x) * forward.x + (p.z - head.z) * forward.z) / (d * flat || 1) > wide && (!best || d < best.d)) best = { p, d };
    }
    return best?.p ?? null;
  }

  // Kommer du bort til en, holder den hendene opp.
  offer(delta) {
    const { game: { head } } = this;
    const p = this.offers;
    if (p) {
      this.turnTo(p, head, delta);
      p.flock.play(p, 'rop');
      if (this.time > p.offered + OFFERS || gap(p, head) > MEETS + 0.8) this.free(p);
      return;
    }
    if (this.host) return;
    const next = this.facing(MEETS, 0.8);
    if (!next || next.busy || this.time < next.offered + AGAIN || next.clip === 'sove' && gap(next, head) > 1.4) return;
    Object.assign(next, { busy: 'five', offered: this.time });
    this.offers = next;
    if (this.time > this.talks) this.say(next, known[next.name] ? SAYS.friend : this.game.inVR || Object.keys(known).length ? SAYS.stranger : 'High five! Press V!');
  }

  free(p) {
    if (this.offers === p) this.offers = null;
    if (this.host?.p === p) this.host = null;
    p.busy = null;
    p.met = 99; // den har alt hilst
    p.flock.play(p, p.clip);
  }

  feel(delta) {
    const { game } = this;
    const { head } = game;
    if (!game.inVR) {
      const now = game.signs?.now ?? null;
      if (now && now !== this.sign && now.id === 'wave' && this.host?.phase !== 'du') { const p = this.facing(MEETS, 0.6); if (p) this.slap(p, null); }
      this.sign = now;
      return;
    }
    const hands = game.hands();
    for (const side of ['L', 'R']) {
      const h = hands[side]?.position;
      const s = this.hands[side];
      if (!h || h.y < head.y - 0.55) { s.ready = true; continue; }
      let hit = null;
      for (const p of this.all) {
        if (p.gap > 2.4) continue;
        const [x, z] = [p.x + 0.2 * sin(p.turn), p.z + 0.2 * cos(p.turn)];
        if (hypot(h.x - x, h.z - z) < REACHES && h.y > p.h + LOW * p.size && h.y < p.h + HIGH * p.size) { hit = p; break; }
      }
      if (hit && s.ready && this.host?.p !== hit) this.slap(hit, side, h);
      s.ready = !hit;
    }
  }

  slap(p, side, at = null) {
    if (this.time < p.fived + 0.9) return;
    p.fived = this.time;
    const { game } = this;
    const first = !known[p.name];
    game.sound?.from('klapp', at ? [at.x, at.y, at.z] : [p.x, p.h + p.size, p.z], { level: 0.9, rate: between(0.95, 1.1), reach: 4 });
    if (side) game.shudder?.(0.6, 70, side);
    remember(p.name);
    if (this.train.includes(p)) { p.joy = 1; this.cry(p); return; }
    if (this.walkers.includes(p)) return;
    this.free(p);
    p.offered = this.time;
    p.joy = 1;
    const comes = !STAYS.has(p.clip) && !p.stays;
    if (first) this.say(p, `I'm ${p.name}!`, 1.8); else if (!comes) this.say(p, SAYS.busy);
    if (comes && this.train.length < MOST) this.join(p, first); else { p.busy = 'joy'; if (comes) this.say(p, SAYS.full); }
  }

  // --- Toget ---

  join(p, named) {
    p.busy = 'tog';
    p.from = null;
    if (p.post && !p.bare) { this.bane.plant(p.post, true); this.forget(p); }
    p.bare = false;
    if (!this.train.length) { this.path = []; this.lost = 0; this.chats = this.time + between(9, 14); }
    this.train.push(p);
    if (!named) this.say(p, SAYS.joins);
  }

  forget({ home: { x, z } }) { const [i, j] = [Math.floor(x / 2), Math.floor(z / 2)]; this.ways.forget(i, j, i, j); }

  get feet() { const { head } = this.game; return { x: head.x, z: head.z, h: this.ways.floor(head.x, head.z, head.y - 0.9) }; }

  // Veien du har gått. De går der du gikk, så de kommer aldri bort i noe.
  tread(delta) {
    const { path, game: { head } } = this;
    const me = this.feet;
    const last = path.at(-1);
    if (!last) { path.push({ ...me, s: 0 }); return; }
    const [d, up] = [gap(me, last), abs(me.h - last.h)];
    if (head.y - me.h > 2.15) { this.lost += up > 2.4 || d > 6 ? delta : 0; return; } // du er i lufta
    if (d < CRUMB && up < 0.3) { this.lost = 0; return; }
    if ((d < 3.5 && up < 1.3) || (d < 9 && this.ways.clear(last, me))) {
      path.push({ ...me, s: last.s + max(d, 0.05) });
      this.lost = 0;
      while (path.length > 2 && last.s - path[1].s > KEEPS) path.shift();
    } else this.lost += delta;
  }

  // Stedet s meter ut på veien. Der det er et hopp, går det i en bue.
  spot(s) {
    const { path } = this;
    let i = path.length - 1;
    while (i > 1 && path[i - 1].s > s) i--;
    const [a, b] = [path[i - 1], path[i]];
    const k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
    const leaps = abs(b.h - a.h) > 0.35 || gap(a, b) > 1.6;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, h: a.h + (b.h - a.h) * k + (leaps ? 4 * k * (1 - k) * 0.5 : 0), leaps, base: a.s };
  }

  // Det du gjorde for litt siden. Bevegelsen går bakover gjennom toget.
  echo(i) { const at = this.time - 0.16 * (i + 1); let last = null; for (const d of this.does) if (d.at <= at && at < d.at + 0.85) last = d.what; return last; }

  ride(delta) {
    const { train, path, game: { head } } = this;
    if (!train.length) return;
    this.tread(delta);
    const end = path.at(-1).s;
    for (const [i, p] of train.entries()) {
      let goal = end - AFTER - SPACE * i;
      if (path.length > 1 && goal > path[0].s) { const at = this.spot(goal); if (at.leaps) goal = at.base; } // ingen stanser midt i et hopp
      const move = this.echo(i);
      let pace = 0;
      if (!p.from && (path.length < 2 || goal <= path[0].s)) this.turnTo(p, head, delta); // venter til du begynner å gå
      else {
        if (!p.from) Object.assign(p, { from: { x: p.x, z: p.z, h: p.h }, blend: 0, s: goal });
        const step = min(max(0, goal - p.s), delta * clamp((goal - p.s) * 3, 0, 8));
        p.s = max(p.s + step, path[0].s);
        pace = step / max(delta, 0.001);
        const to = this.spot(p.s);
        p.blend = min(1, p.blend + delta * 1.7);
        const k = p.blend * p.blend * (3 - 2 * p.blend);
        const [x, z] = [p.from.x + (to.x - p.from.x) * k, p.from.z + (to.z - p.from.z) * k];
        const [dx, dz] = [x - p.x, z - p.z];
        if (hypot(dx, dz) > 0.004) p.turn += wrap(atan2(dx, dz) - p.turn) * min(1, delta * 9); else this.turnTo(p, head, delta, 4);
        Object.assign(p, { x, z, h: p.from.h + (to.h - p.from.h) * k + (k < 1 ? 1.4 * k * (1 - k) : 0) });
        if ((to.leaps && step > 0) || k < 1) pace = max(pace, 3);
      }
      p.going = (p.going ?? 0) + (pace - (p.going ?? 0)) * min(1, delta * 6);
      p.idle = p.going < 0.25 ? (p.idle ?? 0) + delta : 0;
      const joy = (p.joy = max(0, (p.joy ?? 0) - delta)) > 0;
      const clip = move ?? (joy ? 'hopp' : p.going > 2 ? 'lope' : p.going > 0.25 ? 'konga' : p.idle > 1.2 ? (i % 2 ? 'klapp' : 'dans') : 'dans');
      p.rate = clip === 'lope' ? clamp(p.going / 2.2, 0.9, 1.8) : clip === 'konga' ? clamp(p.going / 0.9, 0.8, 1.7) : 1;
      p.flock.play(p, clip);
    }
    if (this.time > this.chats && this.time > this.talks) { this.chats = this.time + between(11, 20); this.say(pick(train), this.lost > 2 ? SAYS.lost : SAYS.along); }
    const tired = train.find((p) => gap(p, p.home) > FAR[p.place]);
    if (this.lost > LOST || this.busy) for (const p of [...train]) this.goHome(p); else if (tired) { this.say(tired, SAYS.bye); this.goHome(tired); }
  }

  // --- Hjem igjen ---

  goHome(p) {
    this.train = this.train.filter((o) => o !== p);
    p.busy = 'hjem';
    p.rate = 1;
    p.trail = null;
    p.waves = 1.5;
    this.walkers.push(p);
  }

  // Ser du dem ikke, er de hjemme med en gang.
  walkHome(delta) {
    const { head, forward } = this.game;
    let asked = false;
    for (const p of [...this.walkers]) {
      const d = gap(p, head);
      const behind = (p.x - head.x) * forward.x + (p.z - head.z) * forward.z < 0;
      const hidden = d > p.flock.reach || (behind && d > 5);
      const seenHome = gap(p.home, head) < 9;
      if (hidden && !seenHome || !p.trail?.length && p.trail) { this.settle(p); continue; }
      if ((p.waves -= delta) > 0) { this.turnTo(p, head, delta); p.flock.play(p, 'vink'); continue; }
      if (!p.trail) {
        if (asked) continue; // én om gangen, for det er litt å regne ut
        asked = true;
        p.trail = [...this.ways.find(p, p.home).slice(1).map((w) => w.to), p.home];
        p.from = { x: p.x, z: p.z, h: p.h };
        p.blend = 0;
      }
      const [to] = p.trail;
      const long = max(0.05, gap(p.from, to), abs(p.from.h - to.h));
      const leaps = abs(p.from.h - to.h) > 0.4;
      p.blend += (delta * 2.6) / long;
      const k = min(1, p.blend);
      p.turn += wrap(atan2(to.x - p.from.x, to.z - p.from.z) - p.turn) * min(1, delta * 9);
      Object.assign(p, { x: p.from.x + (to.x - p.from.x) * k, z: p.from.z + (to.z - p.from.z) * k, h: p.from.h + (to.h - p.from.h) * k + (leaps ? 2 * k * (1 - k) : 0) });
      if (!leaps) p.h = this.ways.floor(p.x, p.z, p.h); // følger bakken
      p.flock.play(p, 'lope');
      if (k >= 1) { p.trail.shift(); p.from = { x: p.x, z: p.z, h: p.h }; p.blend = 0; }
    }
    // Stolpen settes tilbake når du ikke står der.
    for (const p of this.all) if (p.bare && gap(p.home, head) > 0.8) { p.bare = false; this.bane.plant(p.post); this.forget(p); }
  }

  settle(p) {
    this.walkers = this.walkers.filter((o) => o !== p);
    Object.assign(p, p.home, { turn: p.face, from: null, bare: Boolean(p.post), rate: 1, light: -9 });
    this.free(p);
  }

  // --- Gjør som meg ---

  invite(delta) {
    const { game: { head } } = this;
    const was = this.was ?? head;
    this.still = gap(head, was) / max(delta, 0.001) > 0.5 ? 0 : this.still + delta;
    this.was = { x: head.x, z: head.z };
    this.rest -= delta;
    if (this.host || this.offers || this.rest > 0 || this.still < STILL || this.time < this.talks) return;
    const p = this.facing(HOSTS, 0.75);
    if (!p?.tricks || p.busy || p.clip === 'sove' || this.time < p.hosted + 120) return;
    Object.assign(p, { busy: 'lek', hosted: this.time });
    this.host = { p, list: [this.next()], n: 0, phase: 'hei', at: this.time + 1.6, misses: 0, held: 0 };
    this.say(p, SAYS.invite, 1.5);
  }

  next(before = []) { return pick(['hopp', 'klapp', 'vink', 'bryst', ...(this.game.inVR ? ['rop'] : [])].filter((m) => !before.slice(-2).includes(m))); }

  lead(delta, does) {
    const { host, game: { head } } = this;
    if (!host) return;
    const { p, list } = host;
    this.turnTo(p, head, delta);
    if (gap(p, head) > 6) { this.over(SAYS.over); return; }
    if (host.phase === 'hei') { p.flock.play(p, 'vink'); if (this.time > host.at) this.show(0); return; }
    if (host.phase === 'viser') {
      if (this.time < host.at) return;
      if (host.n + 1 < list.length) this.show(host.n + 1);
      else { Object.assign(host, { phase: 'du', n: 0, at: this.time + WAITS, last: null, held: 0 }); if (list.length > 1 || !host.told) { host.told = true; this.say(p, SAYS.turn, 1.2); } p.flock.play(p, 'dans'); }
      return;
    }
    if (host.phase === 'bra') { if (this.time > host.at) { list.push(this.next(list)); this.show(0); } return; }
    // Din tur. Det du gjør må vare litt, for når to hender skal opp, er den ene ofte først.
    if (does === 'dans') does = null;
    host.held = does && does === host.now ? host.held + delta : 0;
    host.now = does;
    if (!does) host.last = null;
    const want = list[host.n];
    if (does === want && host.held >= (does === 'vink' ? 0.25 : 0)) {
      Object.assign(host, { n: host.n + 1, at: this.time + WAITS, last: want });
      p.flock.play(p, want);
      this.game.sound?.from('ping', [p.x, p.h + 1, p.z], { level: 0.5, rate: 0.9 + 0.12 * host.n, reach: 4 });
      if (host.n < list.length) return;
      if (list.length >= ROUNDS) { this.win(p); return; }
      this.say(p, SAYS.good, 1);
      Object.assign(host, { phase: 'bra', at: this.time + 1.4 });
    } else if (does && does !== want && does !== host.last && does !== 'hopp' && host.held > 0.6) this.missed(SAYS.miss);
    else if (this.time > host.at) { if (host.n || host.shown) this.over(SAYS.over); else { host.shown = true; this.show(0); } }
  }

  show(n) {
    const { host, host: { p, list } } = this;
    Object.assign(host, { phase: 'viser', n, at: this.time + SHOWS * (list.length > 2 ? 0.75 : 1) });
    p.flock.play(p, list[n]);
    this.say(p, WORDS[list[n]], SHOWS * 0.7);
  }

  missed(words) {
    const { host, host: { p } } = this;
    this.cry(p, 'sjimp-klynk2');
    if (++host.misses > MISSES) { this.over(SAYS.over); return; }
    this.say(p, words, 1.2);
    p.flock.play(p, 'hopp');
    Object.assign(host, { phase: 'viser', n: -1, at: this.time + 1.3, held: 0, now: null });
  }

  over(words) {
    const { host: { p } } = this;
    this.say(p, words);
    this.rest = QUIET;
    this.free(p);
  }

  // Alle rundt jubler, og den som ba deg, blir med videre.
  win(p) {
    this.rest = QUIET;
    remember(p.name);
    this.free(p);
    this.say(p, SAYS.won, 2.8);
    for (const o of this.all) if (!o.busy && o.gap < 14 && !STAYS.has(o.clip)) Object.assign(o, { busy: 'joy', joy: between(2.5, 4) });
    if (!STAYS.has(p.clip) && this.train.length < MOST) this.join(p, true); else p.busy = 'joy';
    p.joy = 3;
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    this.meet();
    if (!this.all.length) return;
    const does = this.eyes.watch(delta);
    if (does && does !== 'dans' && (this.does.at(-1)?.what !== does || this.time > this.does.at(-1).at + 0.1)) this.does.push({ what: does, at: this.time });
    while (this.does.length && this.does[0].at < this.time - 2.5) this.does.shift();
    for (const p of this.all) if (p.busy === 'joy') { p.flock.play(p, 'hopp'); if ((p.joy -= delta) <= 0) this.free(p); }
    if (this.busy) { if (this.host) this.over(SAYS.over); if (this.offers) this.free(this.offers); }
    else {
      this.feel(delta);
      this.offer(delta);
      this.invite(delta);
      this.lead(delta, does);
    }
    this.ride(delta);
    this.walkHome(delta);
    this.follow();
  }

  leave() { this.mouth.removeFromParent(); }
}
