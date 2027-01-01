// Apene i den store jungelen vil være med deg. Alle tar imot en high five, og så følger de etter deg i et tog og gjør det du gjør.
// Noen av dem ber deg med på «gjør som meg»: de viser en bevegelse, så to, så tre. De har navn, og de husker deg til neste gang.
// Du kan også dytte dem overende. Da triller de, tar gjerne med seg den neste, plasker i vannet når det er en kant der, og ler. Og så erter de deg tilbake. Selv flyttes du aldri.
// Hvem de er og hvor de står, er i skogfolk.js og landsby.js, og de tegnes av mylder.js. Alt her skjer bare hos deg, vennene i rommet ser dem hjemme.
import * as THREE from 'three';
import { Antics } from './skogfolk.js';
import { between, clamp, gap, pick, wrap } from './smaatt.js';
import { TESTING } from './tester.js';
import { SURFACE } from './vann.js';
import { bubbleAt } from './venneprat.js';

const { atan2, hypot, sin, cos, abs, max, min } = Math;
const MOST = 5;              // så mange er det plass til i toget. Hver av dem er litt å tegne
const [AFTER, SPACE] = [1.5, 1.05]; // meter fra deg til den første, og mellom dem, langs veien du har gått
const FAR = 60;              // så langt hjemmefra blir de med
const [CRUMB, KEEPS] = [0.3, 30]; // meter mellom hvert punkt på veien din, og så mange meter huskes
const LOST = 14;             // sekunder de venter på deg når du er et sted de ikke kommer til
const [MEETS, OFFERS, AGAIN] = [2.3, 4.5, 28]; // så nær må du være for at en holder opp hendene, så lenge, og så lenge til neste gang, i sekunder
const [REACHES, LOW, HIGH] = [0.44, 0.62, 1.65]; // der hånda di treffer hendene dens, i meter
const STILL = 1.3;           // sekunder du står stille før en ber deg med på en lek
const [HOSTS, QUIET] = [3.4, 45]; // så nær må den være, og sekunder mellom lekene
const [SHOWS, WAITS, ROUNDS, MISSES] = [1.35, 9, 5, 3]; // sekunder per bevegelse, sekunder du har på hver, hvor mange til slutt, og så mange ganger viser den på nytt
const [PUSH, BELLY] = [1.7, 0.62]; // så fort må hånda gå for at det er et dytt, og over denne høyden er det en high five (etter en high five går det litt før den kan dyttes)
const [THROWS, UP, PULL] = [3.3, 2.7, 9]; // farten bortover og oppover når en blir dyttet, og tyngden
const LIES = 1.5;            // sekunder den ligger og ler
const TEASES = [35, 70];     // sekunder mellom hver gang en i toget sniker seg fram og dulter borti deg
const STAYS = new Set(['bade', 'henge', 'oppned', 'line', 'rore', 'hamre', 'fiske', 'tromme', 'bryte']); // de som er opptatt, tar high five, men blir der de er

const WORDS = { hopp: 'Jump!', klapp: 'Clap!', vink: 'Wave!', rop: 'Both hands up!', bryst: 'Beat your chest!' };
const NAMES = ('Tiko Mumba Bibi Zuzu Kofi Pogo Nana Tuk Wobo Figgy Mocha Bongo Sumo Pepi Lolo Gozo Tamu Waka Nibs Jojo Moto Kip Doodo Fifi Bobo Tango Chichi Rafi Bee Zola Pim Juba Toto Keke Woof Boba '
  + 'Simi Tumba Lala Oki Nugget Pudding Biscuit Pickle Waffle Noodle Peanut Button Turnip Muffin Bubbles Crumb Dumpling Radish Coco Sprout Pepper Olive Truffle Pretzel Fudge Ginger Clover Pebble Twig Acorn Mossy Fern Puddle Breeze '
  + 'Zigzag Hiccup Giggle Wiggle Tumble Skipper Scooter Rocky Dizzy Bouncy Snooze Whistle Scribble Jingle Zippy Loopy Flip Flop Boing Hoot Tippy Topsy Bumble Fidget Rumble Doodle Nifty Dash Squeak Mimi Yaya Popo Kuku Riri Bam Boom '
  + 'Taffy Kiwi Bix Tofu Nacho Bagel Sunny Rolo Hobnob Fizz Wooky Pogi Marmalade Domino Gumbo Tuffy Hazel Chip Zazu Bixby Loko Mitsy Snuff Ruffle Beanie Koko Jambo Plum Tinker Wumbo Coconut Bruno').split(' ');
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
  hey: ['Hey! Ha ha!', 'Whoa!', 'Aaah! Hee hee!', 'Not again!'],
  revenge: ['Oh, it is ON!', 'My turn now!', "I'll get you!"],
  splash: ['SPLASH! Again!', 'The water is great!', 'Belly flop!'],
  boop: ['Boop!', 'Got you!', 'Hee hee!', 'Behind you!'],
  helped: ['Thanks! Ha ha!', 'Up again!'],
  up: ['Made it!', 'Wait for us!', 'Phew! So high!'],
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
        this.all.push(Object.assign(p, { flock, place, post, name: place === 'landsby' && i > 19 ? NAMES[NAMES.length - 1 - (i - 20)] : NAMES[(first + i) % NAMES.length], home: { x: p.x, z: p.z, h: p.h }, offered: -99, fived: -99, hosted: -999 }));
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
    if (next.asks) this.say(next, next.asks, 3.4); // den trenger hjelp, se oppdragjungel.js
    else if (this.time > this.talks) this.say(next, known[next.name] ? SAYS.friend : this.game.inVR || Object.keys(known).length ? SAYS.stranger : 'High five! Press V!');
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
      if (now && now !== this.sign && ['wave', 'five'].includes(now.id) && this.host?.phase !== 'du') { const p = this.facing(MEETS, 0.6); if (p) this.slap(p, null); }
      this.sign = now;
      return;
    }
    const hands = game.hands();
    const calm = this.eyes.pace < 1.3 && !game.arms?.climbing; // når du løper med armene, er det ikke et dytt
    for (const side of ['L', 'R']) {
      const h = hands[side]?.position;
      const s = this.hands[side];
      const own = h ? { x: h.x - head.x, z: h.z - head.z } : null;
      const [vx, vz] = own && s.own ? [(own.x - s.own.x) / max(delta, 0.004), (own.z - s.own.z) / max(delta, 0.004)] : [0, 0];
      s.own = own;
      const fast = hypot(vx, vz);
      if (h && calm && fast > PUSH) {
        const p = this.all.find((o) => o.gap < 2.4 && !o.fall && this.time > o.fived + 1.2 && hypot(h.x - o.x, h.z - o.z) < REACHES && h.y > o.h && h.y < o.h + (o.busy === 'five' || o === this.host?.p ? BELLY : 1.15) * o.size && ((o.x - head.x) * vx + (o.z - head.z) * vz) / (fast * (gap(o, head) || 1)) > 0.6);
        if (p) { this.shove(p, vx / fast, vz / fast, 1, side); s.ready = false; continue; }
      }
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
    if (this.chapter.favours?.slap(p, side)) return;
    if (p.fall) { if (p.fall.lies) { p.fall.lies = 0; p.fall.helped = true; } return; } // du hjelper den opp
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
    this.unpost(p);
    if (!this.train.length) { this.path = []; this.lost = 0; this.chats = this.time + between(9, 14); this.teases = this.time + between(20, 35); }
    this.train.push(p);
    if (!named) this.say(p, SAYS.joins);
  }

  unpost(p) { if (p.post && !p.bare && !p.loose) { this.bane.plant(p.post, true); this.forget(p); } p.bare = false; p.loose = true; }

  forget({ home: { x, z } }) { const [i, j] = [Math.floor(x / 2), Math.floor(z / 2)]; this.ways.forget(i, j, i, j); }

  get feet() { const { head } = this.game; return { x: head.x, z: head.z, h: this.ways.floor(head.x, head.z, head.y - 0.9) }; }

  // Veien du har gått. De går der du gikk, så de kommer aldri bort i noe.
  tread(delta) {
    const { path, game: { head } } = this;
    const me = this.feet;
    const last = path.at(-1);
    if (!last) { path.push({ ...me, s: 0 }); return; }
    const [d, up] = [gap(me, last), abs(me.h - last.h)];
    if (this.game.quest?.chapter?.rides?.on) { this.lost += delta; return; } // de kommer etter når du er nede, og ikke gjennom renna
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
    if (this.lost > 2.5 && head.y - this.feet.h < 1.6) this.climbUp();
    for (const [i, p] of train.entries()) {
      if (p.fall || this.sneak(p, delta)) continue;
      let goal = end - AFTER - SPACE * i;
      if (path.length > 1 && goal > path[0].s) { const at = this.spot(goal); if (at.leaps) goal = at.base; } // ingen stanser midt i et hopp
      const move = this.echo(i);
      let pace = 0;
      if (path.length < 2 || (!p.from && goal <= path[0].s)) this.turnTo(p, head, delta); // venter til du begynner å gå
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
    const tired = train.find((p) => !p.fall && !p.kept && gap(p, p.home) > FAR); // de du er på vei hjem med, blir med hele veien
    if (this.lost > LOST || this.busy) for (const p of train.filter((o) => !o.kept)) this.goHome(p); else if (tired) { this.say(tired, SAYS.bye); this.goHome(tired); }
  }

  // Er du kommet opp et sted de ikke kan gå til, klatrer de opp bak deg så snart du står stille der.
  climbUp() {
    const me = this.feet;
    this.path.splice(0, Infinity, { ...me, s: 0 }); // samme liste, for ride() holder på den
    this.lost = 0;
    let came = false;
    for (const p of this.train) p.from = null; // den gamle veien gjelder ikke lenger
    for (const p of this.train) if (!p.fall) came = this.popUp(p, me) || came;
    if (came) this.say(this.train[0], SAYS.up);
  }

  // Et ledig sted bak deg, og så kommer den opp over kanten der.
  popUp(p, me = this.feet) {
    const { forward } = this.game;
    const back = atan2(-forward.x, -forward.z);
    for (const far of [1.7, 1.2, 2.3]) for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const [x, z] = [me.x + far * sin(back + turn), me.z + far * cos(back + turn)];
      const h = this.ways.floor(x, z, me.h);
      if (abs(h - me.h) > 0.5 || !this.ways.open(x, z, h) || this.train.some((o) => o !== p && abs(o.h - h) < 1 && gap(o, { x, z }) < 0.6)) continue;
      Object.assign(p, { x, z, h, from: null, prank: null, joy: 0.8 });
      return true;
    }
    return false;
  }

  // --- Dytte og erte ---

  // Et klikk på skjerm.
  push() {
    if (this.game.inVR || this.busy || this.host) return false;
    const { head } = this.game;
    const p = this.facing(1.9, 0.82);
    if (!p || p.fall) return false;
    const d = gap(p, head) || 1;
    this.shove(p, (p.x - head.x) / d, (p.z - head.z) / d);
    return true;
  }

  shove(p, dx, dz, hard = 1, side = null) {
    if (p.fall || this.walkers.includes(p) || this.host?.p === p) return;
    if (p.task) { p.task(side); return; }
    if (this.offers === p) this.offers = null;
    this.unpost(p);
    p.busy = this.train.includes(p) ? 'tog' : 'fall';
    p.prank = null;
    p.rate = 1.9;
    p.fall = { x: dx * THROWS * hard, z: dz * THROWS * hard, up: UP * hard, turn: atan2(-dx, -dz), from: p.h, lies: LIES };
    this.game.sound?.from('armslag', [p.x, p.h + 0.5, p.z], { level: 0.9, rate: between(0.8, 1), reach: 4 });
    if (side) this.game.shudder?.(0.7, 90, side);
    if (this.time > this.talks || hard === 1) this.say(p, SAYS.hey, 1.4); else this.cry(p);
  }

  tumble(delta) {
    for (const p of this.all) {
      const f = p.fall;
      if (!f) continue;
      if (!f.down) {
        const [x, z] = [p.x + f.x * delta, p.z + f.z * delta];
        const under = this.ways.floor(x, z, p.h);
        if (this.ways.open(x, z, max(under, p.h)) && under < p.h + 0.4) { p.x = x; p.z = z; } else { f.x *= -0.3; f.z *= -0.3; } // spretter tilbake
        f.up -= PULL * delta;
        p.h += f.up * delta;
        p.turn += wrap(f.turn - p.turn) * min(1, delta * 12);
        p.flock.play(p, 'hjul');
        for (const o of this.all) if (o !== p && !o.fall && abs(o.h - p.h) < 0.8 && gap(o, p) < 0.62 && hypot(f.x, f.z) > 1.4) { const v = hypot(f.x, f.z); this.shove(o, f.x / v, f.z / v, 0.8); f.x *= 0.6; f.z *= 0.6; }
        const floor = this.ways.floor(p.x, p.z, p.h);
        if (p.h > floor || f.up > 0) continue;
        p.h = floor;
        f.down = true;
        p.rate = 1;
        if (floor < -0.2) this.splash(p, f.from - floor);
        else this.game.sound?.from('kroppsfall', [p.x, p.h, p.z], { level: 0.5, rate: 1.25, reach: 3 });
        continue;
      }
      const wet = p.h < -0.2;
      p.flock.play(p, wet ? 'rop' : 'sove');
      if ((f.lies -= delta) > 0) continue;
      p.fall = null;
      this.rises(p, wet, f.helped);
    }
  }

  splash(p, fallen) {
    const { game } = this;
    const big = clamp(fallen / 12, 0.25, 1);
    const spray = game.water?.spray;
    spray?.burst(p.x, SURFACE, p.z, 0.7 + 0.3 * big);
    for (let i = 0; i < 2; i++) spray?.ring(p.x, SURFACE, p.z, 1.2 + 1.4 * i * big, { foam: 0.7, seconds: 2.2, late: 0.2 * i });
    game.sound?.from('plaskstor', [p.x, 0, p.z], { level: 0.7 + big, rate: 1.25 - 0.35 * big, reach: 8 });
  }

  // Oppe igjen. De som kan, blir med i toget for å ta igjen.
  rises(p, wet, helped) {
    this.say(p, helped ? SAYS.helped : wet ? SAYS.splash : SAYS.revenge, 1.6);
    if (this.train.includes(p)) {
      const { feet: me } = this;
      if (gap(p, me) < 7 && abs(p.h - me.h) < 2) Object.assign(p, p.from ? { from: { x: p.x, z: p.z, h: p.h }, blend: 0 } : {}); else if (!this.popUp(p, me)) { this.goHome(p); return; }
    } else if (!STAYS.has(p.clip) && !p.stays && this.train.length < MOST && !wet) this.join(p, true);
    else { this.goHome(p); p.waves = 0.8; return; }
    if (!helped) p.vengeful = this.time + between(1.5, 4);
  }

  // Sniker seg fram bak deg, dulter borti deg og løper tilbake på plassen sin. Den kommer bare når veien er fri.
  sneak(p, delta) {
    const { game: { head, forward }, feet: me } = this;
    if (!p.prank) {
      const due = p.vengeful ? this.time > p.vengeful : this.time > this.teases && p === this.train.at(-1);
      if (!due || !p.from || p.blend < 1 || this.time < this.talks || this.host || gap(p, me) > 8) return false;
      if (!this.ways.clear(p, me)) { if (p.vengeful) p.vengeful = this.time + 2; else this.teases = this.time + 5; return false; } // noe er i veien, så den prøver igjen
      p.vengeful = 0;
      this.teases = this.time + between(...TEASES);
      p.prank = { since: this.time };
    }
    const flat = hypot(forward.x, forward.z) || 1;
    const goal = { x: head.x - (0.62 * forward.x) / flat, z: head.z - (0.62 * forward.z) / flat };
    const d = gap(p, goal);
    const near = gap(p, me);
    if (d < 0.3 || near < 0.7) {
      this.turnTo(p, head, 1, 1);
      this.say(p, SAYS.boop, 1.4);
      this.game.sound?.from('armslag', [p.x, p.h + 0.6, p.z], { level: 0.6, rate: 1.3, reach: 3 });
      for (const side of ['L', 'R']) this.game.shudder?.(0.5, 90, side);
      p.joy = 1.2;
    } else if (this.time < p.prank.since + 5) {
      const step = min(d, delta * 3.6);
      const [x, z] = [p.x + ((goal.x - p.x) / d) * step, p.z + ((goal.z - p.z) / d) * step];
      const h = this.ways.floor(x, z, p.h);
      if (abs(h - p.h) < 0.55 && this.ways.open(x, z, h)) { Object.assign(p, { x, z, h }); this.turnTo(p, goal, delta, 9); p.flock.play(p, 'lope'); return true; }
    }
    Object.assign(p, { prank: null, from: { x: p.x, z: p.z, h: p.h }, blend: 0 });
    return false;
  }

  // Landsbyen hviler når du er langt unna. Er noen derfra med deg, må de tegnes likevel.
  carry(delta) {
    const { village } = this.chapter;
    const flock = village?.throng;
    if (!flock) return;
    if (flock.group.parent !== this.chapter.group) this.chapter.group.add(flock.group);
    const out = this.all.some((p) => p.flock === flock && p.busy);
    flock.group.visible = flock.ran || out;
    if (!flock.ran && out) flock.update(delta, this.game.head, this.game.forward);
    flock.ran = false;
  }

  // --- Hjem igjen ---

  goHome(p) {
    this.train = this.train.filter((o) => o !== p);
    p.busy = 'hjem';
    p.rate = 1;
    p.trail = p.fall = p.prank = null;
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
    Object.assign(p, p.home, { turn: p.face, from: null, bare: Boolean(p.post), loose: false, fall: null, prank: null, rate: 1, light: -9 });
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
    this.tumble(delta);
    this.ride(delta);
    this.walkHome(delta);
    this.carry(delta);
    this.follow();
  }

  leave() { this.mouth.removeFromParent(); }
}
