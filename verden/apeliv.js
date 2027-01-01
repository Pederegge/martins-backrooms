// Aper som oppfører seg som aper. De sitter og klør seg, slår kollbøtter, klatrer i det som er i nærheten, leker sisten,
// plukker i pelsen til hverandre og dunker seg på brystet. Når noen ber dem gå et sted, går de dit, og finner på noe der også.
// Brukes i jungelen i starten, i arenaen og hjemme igjen til slutt.
import * as THREE from 'three';
import { chuckle } from './venneprat.js';
import { Chimp, bodyOf, leapAt } from './ape.js';
import { wear } from './pynt.js';
import { Spring } from '../monstre/fjaer.js';
import { Berth } from '../monstre/fri.js';
import { between, gap, pick, wrap } from './smaatt.js';

const APART = 0.75;      // så langt fra hverandre holder de seg når de går
const [STROLL, RUN, CATCH] = [1.5, 2.7, 4]; // meter i sekundet: når de rusler, leker og skal ta deg igjen
const CLEAR = 4;       // mens du slåss, holder de seg ute av synet ditt så langt fra deg
const ASIDE = 0.6;     // og så langt til siden, i radianer
const BACK = 0.8;      // like langt ut fra ryggen din holder de seg også, så du kan rygge
const ARMS = 1.12;       // men så nær går de når de rekker deg noe
const FACE = 1.35;       // så langt fra ansiktet ditt holder de seg, når de ikke gir deg en klem. place.room kan gi deg mer plass
const WITH = ['seek', 'pat', 'five', 'kiss', 'wave', 'fallen', 'knocked', 'cower', 'mourn', 'greet', 'copy', 'show', 'dress', 'preen', 'couch', 'pong', 'clap', 'grope', 'unpick', 'warn', 'peek', 'hold', 'shield', 'offer']; // mens de gjør dette, blir de stående selv om du kommer
const [ASKS, HUGS] = [0.7, 2.6]; // sekunder den står med åpne armer, og så lenge klemmen varer
const AWAY = 2.3;        // og de slår seg ikke ned nærmere enn dette
const LEANS = 0.22;      // så mye kan du flytte hodet i en klem før den slipper og går unna
const HUG = 1.02;        // så nær kommer de når de gir deg en klem
const SPIN = 7;          // så fort kan de snu seg, i radianer i sekundet
const DETOUR = 0.7;      // sekunder de holder på veien de valgte rundt noe
const [JAM, GIVES] = [0.8, 2.4]; // sekunder uten å komme noen vei før den klemmer seg forbi de andre, og før den gir seg
const FALL = 7;          // hvor fort de kommer ned hvis de slipper taket
const CALLS = ['sjimp-klynk2', 'sjimp-glad', 'sjimp-rop'];

const CHATTER = 5;         // så mange sekunder er det minst mellom to småprat, uansett hvem av dem det er. Skrik kommer alltid.
const spoke = { at: -99, name: '' };

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

// Hvor lenge hver ting varer, i sekunder. often er hvor ofte den velges. far er sant for det som tar dem med et annet sted.
const ACTS = {
  sit: { often: 2, long: [2.5, 5] },
  scratch: { often: 2.5, long: [2, 3.6] },
  beat: { often: 1, long: [1.6, 2.2] },
  hop: { often: 1.2, long: [1.2, 2] },
  tumble: { often: 2.5, long: [0.95, 0.95] },
  wander: { often: 1.5, long: [5, 7], far: true },
  climb: { often: 3, long: [14, 14], far: true },
  tag: { often: 3, long: [6, 8], far: true },
  groom: { often: 1, long: [8, 10], far: true },
};

// Ansiktet de har når de holder på med noe.
const FACES = { scratch: 'busy', beat: 'brave', hop: 'laugh', tumble: 'laugh', flee: 'laugh', tag: 'laugh', kiss: 'cosy', groom: 'busy', climb: 'happy', cower: 'horror', knocked: 'horror', seek: 'happy', pat: 'cosy', mourn: 'sad', reach: 'horror', clap: 'happy', grope: 'scared', unpick: 'busy', warn: 'horror', peek: 'scared', hold: 'scared', shield: 'brave' };
const NEAR = 4.5;        // så nær må et monster være før det synes på dem

export class Mate {
  // place er stedet de er: ground(x, z) er høyden på bakken, free(x, z) om det går an å stå der, perches er stammer med { x, z, r, top },
  // home er { x, z, r } der de holder seg, yields er sant når de skal gå ut av veien for deg, og pals er alle apene. route(mate, goal) kan finne en vei rundt vegger.
  constructor(file, light, group, place, { x, z, heading = 0, who = null, size = who?.size ?? 1, legs = false, sound = null }) {
    this.chimp = new Chimp(bodyOf(file, who), light, group, { x, z, heading, legs, whole: true });
    this.chimp.root.scale.setScalar(size);
    if (who?.wears) wear(this.chimp, who.wears);
    if (who?.also) this.also = wear(this.chimp, who.also);
    Object.assign(this, { who, place, size, sound, act: null, time: Math.random() * 20, call: between(2, 9), rate: 1.12 - 0.14 * size + 0.05 * Math.random(), last: null });
    this.chimp.ground = place.ground(x, z, this);
    this.bounce = new Spring(260, 15); // kroppen strekker seg i spranget og trykkes sammen når den lander
    this.was = this.chimp.ground;
    this.berth = new Berth();
    place.pals.push(this);
  }

  get x() { return this.chimp.x; }
  get z() { return this.chimp.z; }
  get rude() { return false; } // sant for den som skal helt bort til deg
  get aloft() { return this.chimp.ground > this.place.ground(this.x, this.z, this) + 0.3; }

  begin(name, more = {}) {
    this.leave();
    this.last = name;
    this.act = { name, time: 0, length: between(...(ACTS[name]?.long ?? [3, 5])), ...more };
  }

  // Slutter med det den holder på med. Er den oppe i et tre, slipper den seg ned.
  leave() {
    this.act = null;
    this.chimp.closed = false;
    this.chimp.spin = 0;
  }

  // Finner på noe nytt. near er sant når den skal holde seg der den er.
  choose(near) {
    const { place, chimp } = this;
    const pals = place.pals.filter((p) => p !== this && !p.busy && !p.aloft && gap(p, this) < 7);
    const perch = (place.perches ?? []).filter((t) => gap(t, this) < 9 && gap(t, this) > t.r + 0.4 && !place.pals.some((p) => p.act?.perch === t));
    const ahead = { x: this.x + Math.sin(chimp.heading) * 1.5, z: this.z + Math.cos(chimp.heading) * 1.5 };
    const can = Object.entries(ACTS).filter(([name, a]) => name !== this.last && !(near && a.far)
      && (name !== 'climb' || perch.length) && (!['tag', 'groom'].includes(name) || pals.length) && (name !== 'tumble' || place.free(ahead.x, ahead.z, this)));
    const often = ([name, a]) => a.often * (this.who?.likes[name] ?? 1);
    let left = Math.random() * can.reduce((sum, c) => sum + often(c), 0);
    const name = can.find((c) => (left -= often(c)) <= 0)?.[0] ?? 'sit';
    if (name === 'climb') this.begin(name, { perch: pick(perch), step: 'to', up: 0 });
    else if (name === 'wander') this.begin(name, { goal: this.somewhere() });
    else if (name === 'tag' || name === 'groom') {
      const pal = pick(pals);
      this.begin(name, { pal });
      pal.begin(name === 'tag' ? 'flee' : 'sit', { length: this.act.length, goal: pal.somewhere() });
    } else this.begin(name);
  }

  // Midt i noe med en annen.
  get busy() { return ['tag', 'groom', 'flee', 'climb', 'seek', 'pat', 'mourn', 'reach', 'knocked'].includes(this.act?.name); }

  somewhere() {
    const { home, free } = this.place;
    for (let i = 0; i < 12; i++) {
      const [a, r] = [Math.random() * 2 * Math.PI, home.r * Math.sqrt(Math.random())];
      const at = { x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r };
      if (this.eye && this.place.yields && gap(at, this.eye) < AWAY) continue; // ikke rett ved deg
      if (free(at.x, at.z, this)) return at;
    }
    return { x: this.x, z: this.z };
  }

  cry(name = pick(CALLS), level = 1) {
    this.chimp.alive.say(name.includes('skrik') ? 0.9 : 0.5);
    if (!name.includes('skrik') && this.sound) {
      const now = this.sound.context.currentTime;
      if (now < spoke.at) spoke.at = -99; // en ny lydklokke
      if (now - spoke.at < (name === spoke.name ? 2 : 1) * CHATTER) return;
      Object.assign(spoke, { at: now, name });
      if (chuckle(this, name)) return;
    }
    this.sound?.from(name, [this.x, this.chimp.ground + 0.7, this.z], { level, rate: this.rate, reach: 4 });
  }

  turn(delta, x, z, quick = 6) {
    const { chimp } = this;
    this.swing(delta, Math.atan2(x - chimp.x, z - chimp.z), quick);
  }

  // Snur seg mykt mot en vei, og aldri i et rykk.
  swing(delta, way, quick) {
    const off = wrap(way - this.chimp.heading);
    this.chimp.heading += THREE.MathUtils.clamp(off * Math.min(1, delta * quick), -SPIN * delta, SPIN * delta);
  }

  // Hvor mange sekunder den har prøvd å gå uten å komme noen vei. Etter litt klemmer den seg forbi de andre, og hjelper ikke det, gjør den noe annet en stund.
  jams(delta) {
    const { chimp } = this;
    const from = this.jamAt ??= { x: chimp.x, z: chimp.z };
    if (this.time - (this.gone ?? -9) > 0.4 || gap(from, chimp) > 0.5) { Object.assign(from, { x: chimp.x, z: chimp.z }); this.jam = 0; }
    this.jam += delta;
    if (this.jam > JAM && this.jam - delta <= JAM) this.squeezes = this.time + 1.3;
    if (this.jam > GIVES) { this.rests = this.time + between(1.2, 2.4); this.jam = 0; this.way = null; if (ACTS[this.act?.name]?.far || this.act?.name === 'flee') this.act.length = 0; }
    return this.jam;
  }

  // Et skritt mot målet. Svarer ja når den er framme.
  walk(delta, goal, speed, close = 0.25) {
    const { chimp, place } = this;
    const far = gap(goal, chimp);
    if (far < close) return true;
    const to = place.route?.(this, goal) ?? goal;
    const jam = this.jams(delta);
    const push = V(to.x - chimp.x, 0, to.z - chimp.z).normalize();
    const { x: fx, z: fz } = push;
    // De går til siden for det som er i veien, og forbi det. Møtes to, går begge til høyre. Står de likevel og skyver, klemmer de seg forbi.
    const past = (p, d, much, back) => {
      const [nx, nz] = [(chimp.x - p.x) / d, (chimp.z - p.z) / d];
      const ahead = -(nx * fx + nz * fz);
      const off = nz * fx - nx * fz; // over null er den til høyre for det som er i veien
      push.add(V(nx, 0, nz).multiplyScalar(much * (ahead > 0 ? back : 1)));
      if (ahead > 0) { const s = (off < -0.25 ? -1 : 1) * ahead * Math.min(1, 1.6 * much); push.x -= fz * s; push.z += fx * s; }
    };
    if (!(this.squeezes > this.time)) for (const p of place.pals) {
      const d = gap(p, chimp);
      const apart = APART + chimp.build.room + p.chimp.build.room;
      if (p !== this && d < apart && d > 0.01) past(p, d, (apart - d) * 1.6, 0.35);
    }
    // Ikke midt i ansiktet ditt.
    const { eye } = this;
    const face = eye && !this.rude ? gap(eye, chimp) : 9;
    if (face < FACE + 0.25 && face > 0.01 && this.act?.name !== 'seek') past(eye, face, (FACE + 0.25 - face) * 4, 1);
    // Veien endrer seg mykt. Trekker målet den én vei og du eller en venn en annen, blir den stående i stedet for å riste fram og tilbake.
    if (!this.going || this.time - this.gone > 0.3) this.going = push.clone();
    else this.going.lerp(push, Math.min(1, delta * 10));
    this.gone = this.time;
    if (this.going.length() < 0.3) return false;
    const way = Math.atan2(this.going.x, this.going.z);
    const go = Math.min(far, speed * delta);
    // Står noe i veien, går den rundt på den siden den først prøvde, og holder seg til den veien en stund.
    this.side ??= Math.random() < 0.5 ? 1 : -1;
    const round = this.round > this.time ? [this.bend, 0, 0.5, 1, 1.5, 2.1] : [0, 0.5, 1, 1.5, 2.1];
    const inside = jam > JAM && !place.free(chimp.x, chimp.z, this); // den står inne i noe, og må få gå ut igjen
    for (const off of round) {
      const at = way + off * this.side;
      const [x, z] = [chimp.x + Math.sin(at) * go, chimp.z + Math.cos(at) * go];
      if (!inside && !place.free(x + Math.sin(at) * 0.12, z + Math.cos(at) * 0.12, this)) continue;
      if (off && off !== this.bend) { this.bend = off; this.round = this.time + DETOUR; }
      if (!off) this.bend = 0;
      chimp.x = x;
      chimp.z = z;
      this.swing(delta, at, 9);
      return false;
    }
    if (!(this.stuck > this.time)) { this.side *= -1; this.stuck = this.time + DETOUR; }
    return false;
  }

  // Stopper flere på samme sted, går de litt fra hverandre, så de aldri blir stående inni hverandre. Holder de på med noe sammen, får de stå tett.
  makesRoom(delta) {
    const { chimp, place } = this;
    const still = (a) => !a.busy && !a.aloft && !a.rude && !a.act?.held;
    const scared = this.act?.name === 'cower'; // redde krøp de sammen inni hverandre på romskipet
    if (!still(this) || (!scared && (!Number.isFinite(this.act?.length) || WITH.includes(this.act.name)))) return; // på vei et sted går de rundt hverandre selv, og har de fått en plass, blir de der
    for (const p of place.pals ?? []) {
      if (p === this || !still(p) || Math.abs(p.chimp.ground - chimp.ground) > 0.8) continue;
      const d = gap(p, chimp);
      const apart = 0.62 + chimp.build.room + p.chimp.build.room;
      if (d > apart) continue;
      const [nx, nz] = d > 0.02 ? [(chimp.x - p.x) / d, (chimp.z - p.z) / d] : [Math.sin(this.time), Math.cos(this.time)];
      const go = Math.min(1.3 * delta, (apart - d) * 5 * delta);
      const [x, z] = [chimp.x + nx * go, chimp.z + nz * go];
      if (place.free(x, z, this)) Object.assign(chimp, { x, z });
      else if (place.free(chimp.x - nz * go, chimp.z + nx * go, this)) Object.assign(chimp, { x: chimp.x - nz * go, z: chimp.z + nx * go }); // langs veggen
    }
  }

  // wish er noe den skal: { x, z, close, speed, act } er et sted, og act det den gjør når den er framme, om noe spesielt.
  // Uten et ønske finner den på ting selv.
  update(delta, eye, wish = null) {
    const { chimp, place } = this;
    this.time += delta;
    this.call -= delta;
    this.eye = eye;
    let pose = null;
    if (wish && this.travelling(wish)) {
      if (this.act) this.leave();
      this.coming = !this.walk(delta, wish, wish.speed ?? CATCH, wish.close ?? 0.4);
      pose = { moving: true, look: this.gaze ?? eye };
    } else {
      this.coming = false;
      if (wish?.act && this.act?.name !== wish.act) this.begin(wish.act, { length: Infinity, ...wish.more });
      if (!this.act) this.choose(Boolean(wish));
      this.act.time += delta;
      const { name, time, length } = this.act;
      pose = this[name](delta, this.act, eye);
      if (time > length || pose === null) this.leave();
    }
    const near = gap(eye, chimp);
    const stood = { x: chimp.x, z: chimp.z };
    if (!this.rude && !this.act?.held && !this.aloft) {
      const close = WITH.includes(this.act?.name);
      const to = this.berth.step(delta, chimp, eye, close ? (this.act.name === 'seek' ? (HUG + this.chimp.build.room) * 0.94 : FACE * 0.8) : (place.room ?? FACE) + this.chimp.build.room, (x, z) => place.free(x, z, this), !close && Boolean(place.yields));
      if (to) Object.assign(chimp, to);
    }
    // Mens du slåss, går de ut av synsfeltet ditt og bort fra ryggen din, så de ikke står foran det du sikter på eller der du rygger.
    const { sight } = place;
    if (sight && near < CLEAR && near > 0.01 && !this.busy && !this.apart && !this.act?.held) {
      const [dx, dz] = [chimp.x - eye.x, chimp.z - eye.z];
      const off = wrap(Math.atan2(dx, dz) - sight.way);
      const front = Math.max(0, 1 - Math.abs(off) / ASIDE);
      const back = Math.max(0, 1 - (Math.PI - Math.abs(off)) / BACK);
      const much = Math.max(front, back);
      if (much > 0) {
        const go = (off < 0 ? -1 : 1) * (front ? 1 : -1) * Math.min(1, much * 3) * 2.6 * delta;
        const [x, z] = [chimp.x + (dz / near) * go, chimp.z - (dx / near) * go];
        if (place.free(x, z, this)) Object.assign(chimp, { x, z });
      }
    }
    this.makesRoom(delta);
    // Flytter den på seg for deg, går den. Ellers ser det ut som den sklir.
    if (gap(stood, chimp) > 0.4 * delta && !this.busy && !WITH.includes(this.act?.name) && this.act?.name !== 'tumble') this.shuffles = this.time + 0.2;
    if (this.shuffles > this.time && pose && !this.act?.held && !this.busy) pose = { ...pose, moving: true };
    // Bakken under den. Den faller mykt hvis den har sluppet en stamme.
    if (!this.act?.held) {
      const floor = place.ground(chimp.x, chimp.z, this) + (this.act?.high ?? 0);
      chimp.ground = chimp.ground > floor + 0.4 ? Math.max(floor, chimp.ground - FALL * delta) : chimp.ground + (floor - chimp.ground) * Math.min(1, delta * 12);
    }
    if (this.call < 0) { this.call = between(8, 20); this.cry(undefined, 0.8); }
    chimp.update(delta, eye, { mood: this.face(), ...pose });
    this.stretch(delta);
  }

  // Er et monster nær, blir de redde, og Bo setter opp sitt modigste fjes. Er noen borte, er de triste.
  face() {
    const { place, act, who } = this;
    if (!act?.said && (place.threat?.(this.x, this.z) ?? 99) < NEAR && !['beat', 'reach', 'cower'].includes(act?.name)) return who?.id === 0 ? 'brave' : 'scared';
    if (place.sad?.() && !['pat', 'seek', 'reach'].includes(act?.name)) return 'sad';
    if (this.mirth > 0) return 'laugh';
    return FACES[act?.name] ?? 'calm';
  }

  stretch(delta) {
    const { chimp, bounce, size } = this;
    if (delta <= 0) return;
    this.mirth = Math.max(0, (this.mirth ?? 0) - delta);
    const fast = Math.max(-4, Math.min(4, (chimp.ground - this.was) / delta));
    this.was = chimp.ground;
    const k = Math.max(-0.13, Math.min(0.13, bounce.step(delta, chimp.spin ? 0 : 0.045 * Math.abs(fast) - (fast < 0 && this.down ? 0.02 : 0))));
    if (this.down && Math.abs(fast) < 0.6) bounce.speed -= 1.3; // den lander
    this.down = fast < -1.1;
    const giggle = 0.045 * Math.min(1, this.mirth * 2) * Math.abs(Math.sin(this.time * 13)); // den rister når den ler
    chimp.root.scale.set(size * (1 - 0.5 * k + 0.4 * giggle), size * (1 + k - giggle), size * (1 - 0.5 * k + 0.4 * giggle));
  }

  travelling(wish) { return !(this.rests > this.time) && gap(wish, this) > (this.coming ? wish.close ?? 0.4 : (wish.close ?? 0.4) + (wish.slack ?? 0.9)); }

  // --- Alt de finner på. Hver av dem svarer med hvordan kroppen er, eller null når den er ferdig ---

  // Ser seg rundt, og av og til på deg.
  sit(delta, act, eye) {
    act.look ??= { at: null, wait: 0 };
    act.look.wait -= delta;
    if (act.look.wait < 0) {
      act.look.wait = between(0.9, 2);
      act.look.at = Math.random() < 0.45 ? eye : V(this.x + between(-3, 3), this.chimp.ground + between(0.2, 1.8), this.z + between(-3, 3));
    }
    if (act.look.at === eye && gap(eye, this) < 5) this.turn(delta, eye.x, eye.z, 2);
    return { look: act.look.at, roll: 0.1 * Math.sin(this.time * 0.9), sits: !act.held && !act.high };
  }

  // Klør seg på hodet, i siden eller under armen.
  scratch(delta, act) {
    const { chimp } = this;
    act.where ??= pick([[0.13, 0.72, 0.02], [0.17, 0.3, 0.12], [-0.1, 0.42, 0.14]]);
    act.side ??= Math.random() < 0.5 ? 'L' : 'R';
    const s = act.side === 'L' ? 1 : -1;
    const [x, y, z] = act.where;
    const rub = 0.035 * Math.sin(act.time * 24) * (Math.sin(act.time * 3.1) > -0.6 ? 1 : 0.1);
    return { hands: { [act.side]: this.at(s * x, y + rub, z + rub * 0.6) }, roll: s * 0.24, look: chimp.spot(s * 0.6, 0.3, 1) };
  }

  // Dunker seg på brystet og roper.
  beat(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-rop', 1); }
    if (gap(eye, this) < 6) this.turn(delta, eye.x, eye.z, 4);
    const hand = (s) => this.at(s * 0.08, 0.40, 0.16 + 0.13 * Math.max(0, Math.sin(act.time * 15 + (s > 0 ? 0 : Math.PI))));
    act.high = 0.05 * Math.abs(Math.sin(act.time * 7.5));
    return { look: eye, hands: { L: hand(1), R: hand(-1) } };
  }

  // Hopper opp og ned med armene i været. act.low er når det er tak rett over.
  hop(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 1); }
    if (gap(eye, this) < 8) this.turn(delta, eye.x, eye.z, 4);
    act.high = (act.low ? 0.09 : 0.26) * Math.abs(Math.sin(act.time * 6.2));
    const { rises } = this.chimp; // beina skyver fra, så den hopper ikke på rumpa
    const hand = (s) => this.at(s * (act.low ? 0.22 : 0.4), (act.low ? 0.72 : 1.02) + 0.8 * rises + 0.1 * Math.sin(this.time * 13 + s), 0.1);
    return { look: eye, leap: leapAt(((act.time * 6.2) / Math.PI) % 1, act.form ??= []), hands: { L: hand(1), R: hand(-1) } };
  }

  // Løfter hendene høyt og klapper så mange ganger den skal. Den tenker seg om først, så du rekker å se på den.
  clap(delta, act, eye) {
    const { wait = 0.5, times = 1 } = act;
    if (gap(eye, this) < 26) this.turn(delta, eye.x, eye.z, 5);
    const t = act.time - wait;
    const beat = Math.floor(t / 0.45 + 0.5); // hvilket klapp som er nærmest
    act.done ??= 0;
    if (act.done < times && t >= act.done * 0.45) {
      act.done++;
      this.chimp.alive.say(0.3);
      this.sound?.from('klapp-2', [this.x, this.chimp.ground + 0.7 * this.size, this.z], { level: act.loud ?? 1.1, rate: this.rate, reach: act.far ?? 5 });
    }
    // Åpne før hvert klapp, sammen akkurat når det smeller, og så et lite hopp.
    const off = beat >= 0 && beat < times ? Math.abs(t - beat * 0.45) : t < 0 ? -t : t - (times - 1) * 0.45;
    const wide = 0.03 + 0.3 * smooth(off, 0.02, 0.2);
    act.high = act.done ? 0.05 * Math.max(0, 1 - Math.abs(t - (act.done - 1) * 0.45 - 0.1) / 0.1) : 0;
    const up = smooth(act.time, 0, 0.25) * (1 - smooth(act.time, act.length - 0.3, act.length));
    const hand = (s) => this.at(s * (0.16 + (wide - 0.16) * up), 0.35 + 0.17 * up, 0.2 + 0.13 * up);
    return { look: eye, hands: { L: hand(1), R: hand(-1) } };
  }

  // Slenger et kyss i forbifarten: hånda til munnen, og så ut mot deg. Uskyldig og ertende. act.onBlow(hånda) er når det slippes.
  kiss(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 7);
    const t = act.time;
    const [up, out] = [smooth(t, 0.05, 0.4), smooth(t, 0.7, 0.95)];
    if (out > 0.5 && !act.blown) { act.blown = true; this.cry('sjimp-glad', 0.7); }
    const hand = this.at(-0.16, 0.3, 0.16).lerp(this.at(-0.03, 0.56, 0.27), up).lerp(this.at(-0.42, 0.44, 0.5), out);
    if (out === 1 && !act.sent) { act.sent = true; act.onBlow?.(hand); }
    return { look: eye, roll: 0.24 * up - 0.1 * out, mood: out > 0.5 ? 'laugh' : 'cosy', hands: { R: hand, L: this.at(0.2, 0.26, 0.1) } };
  }

  // Går det siste stykket bort til deg, så hendene deres når hverandre. Står du lenger unna enn most, blir den stående.
  closeIn(delta, eye, speed, most) {
    const { chimp } = this;
    const far = gap(eye, chimp);
    if (far <= ARMS || far >= most) return;
    const go = Math.min(far - ARMS, speed * delta) / far;
    chimp.x += (eye.x - chimp.x) * go;
    chimp.z += (eye.z - chimp.z) * go;
  }

  // Håndhilsenen: hånda i været, og et slag til for hver gang dere er blitt bedre kjent. act.touch(hånda) sier om du slo, act.hit er når det skjedde.
  // act.tease er sant når Bo tuller og trekker hånda unna den første gangen.
  five(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 8);
    this.closeIn(delta, eye, 1.4, 3);
    act.n ??= 0;
    const since = act.hit ? act.time - act.hit : 9;
    const s = act.n % 2 ? 1 : -1;
    const up = smooth(act.time, 0.1, 0.4);
    const high = Math.max(this.chimp.ground + 0.45, Math.min(eye.y - 0.02, this.chimp.ground + 1.05 * this.size)); // i høyde med øynene dine, om den når
    const hand = this.at(s * 0.14, 0.5, 0.32);
    hand.y += (high - hand.y) * up;
    if (act.tease && act.fooled) hand.y += 0.45 * smooth(act.time - act.fooled, 0, 0.12) * (1 - smooth(act.time - act.fooled, 1.2, 1.5));
    if (up === 1 && since > 0.45 && act.n < act.times) {
      if (act.tease && !act.fooled) { if (act.touch(hand, 0.42)) { act.fooled = act.time; act.onFool?.(); } }
      else if ((!act.fooled || act.time - act.fooled > 1.5) && act.touch(hand, 0.25)) { act.hit = act.time; act.n++; act.onHit?.(hand, act.n); if (act.n >= act.times) { act.length = act.time + 0.55; act.onDone?.(); } }
    }
    if (since < 0.45) hand.y -= 0.12 * Math.sin(Math.PI * since / 0.45);
    const other = this.at(-s * 0.18, 0.32, 0.22);
    return { look: eye, mood: act.fooled && act.time - act.fooled < 1.4 ? 'laugh' : 'happy', hands: s < 0 ? { R: hand, L: other } : { L: hand, R: other } };
  }

  // Ser nesten ingenting, og famler foran seg med hendene.
  grope(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 3);
    const hand = (s) => this.at(s * 0.16 + 0.1 * Math.sin(act.time * 2.3 + s), 0.42 + 0.07 * Math.sin(act.time * 3.1 + 2 * s), 0.36 + 0.05 * Math.sin(act.time * 2.7 - s));
    return { look: this.chimp.spot(0.5 * Math.sin(act.time * 1.1), 0.65 * this.size, 1), roll: 0.08 * Math.sin(act.time * 1.6), hands: { L: hand(1), R: hand(-1) } };
  }

  // Advarer deg med hele kroppen: rister på hodet og vifter med begge hendene.
  warn(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    const hand = (s) => this.at(s * (0.2 + 0.13 * Math.sin(act.time * 11)), 0.6 + 0.05 * Math.sin(act.time * 7 + s), 0.32);
    return { look: this.chimp.spot(0.7 * Math.sin(act.time * 9), 0.62 * this.size, 1), hands: { L: hand(1), R: hand(-1) } };
  }

  // Bøyer seg inn i noe og ser, og ser så tilbake på deg. act.at er åpningen.
  peek(delta, act, eye) {
    const back = act.time > 1.3;
    const to = back ? eye : act.at;
    this.turn(delta, to.x, to.z, back ? 4 : 8);
    return { look: to, roll: back ? 0.15 * Math.sin(act.time * 2.2) : 0, hands: back ? null : { L: this.at(0.2, 0.5, 0.42), R: this.at(-0.2, 0.5, 0.42) } };
  }

  // Tar deg i hånda og slipper ikke. act.hand() er der hånda di er.
  hold(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 5);
    const palm = act.hand();
    const from = this.at(0, 0.5, 0);
    const near = from.clone().lerp(palm, Math.min(1, (0.72 * this.size) / Math.max(0.2, palm.distanceTo(from))));
    return { look: eye, ...(act.mood && { mood: act.mood }), hands: { R: this.at(-0.16, 0.35, 0.2).lerp(near, smooth(act.time, 0, 0.35)) } };
  }

  // Rekker deg noe. act.palm er der hånda er. Er act.given sant, har du fått det, og den legger hodet på skakke og venter.
  offer(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    this.closeIn(delta, eye, 0.6, 2); // det siste skrittet
    act.gave = Math.min(1, Math.max(0, (act.gave ?? 0) + (act.given ? 2 : -2) * delta));
    const rest = this.at(-0.12, 0.42, 0.2);
    act.palm = rest.clone().lerp(this.at(-0.17, 0.5, 0.44), smooth(act.time, 0, 0.6)).lerp(rest, act.gave);
    return { look: eye, mood: act.gave > 0.5 ? 'cosy' : 'happy', roll: -0.2 * act.gave, hands: { R: act.stick ? this.chimp.fist('R', act.palm, this.at(0.15, 0, 1).sub(this.at(0, 0, 0)), act.stick) : act.palm, L: this.at(0.1, 0.42, 0.2) } };
  }

  // Stiller seg mellom deg og det som kommer, med armene ut.
  shield(delta, act, eye) {
    this.turn(delta, act.from.x, act.from.z, 6);
    const hand = (s) => this.at(s * 0.62, 0.62 + 0.03 * Math.sin(act.time * 2 + s), 0.16);
    return { look: act.from, hands: { L: hand(1), R: hand(-1) } };
  }

  // Slår med begge nevene på noe foran seg, ett slag hvert act.beat sekund.
  smash(delta, act) {
    this.turn(delta, act.at.x, act.at.z, 7);
    const t = (act.time % act.beat) / act.beat;
    const up = smooth(t, 0, 0.55) * (1 - smooth(t, 0.62, 0.74));
    act.high = 0.14 * up;
    const hand = (s) => this.at(s * 0.15, 0.5, 0.5).lerp(this.at(s * 0.2, 1.1, -0.02), up);
    return { look: act.at, mood: 'brave', hands: { L: hand(1), R: hand(-1) } };
  }

  // Fikler med låsen på armbåndet ditt. act.at er stedet.
  unpick(delta, act, eye) {
    const { x, z } = act.faces ?? eye;
    this.turn(delta, x, z, 6);
    const up = smooth(act.time, 0, 0.6);
    const near = this.at(0, 0.5, 0.3).lerp(act.at, Math.min(0.85, 0.75 / Math.max(0.5, act.at.distanceTo(this.at(0, 0.5, 0))))); // den når bare så langt
    // Fingrene peker mot det den holder på med. Er act.keys satt, er det tastene, en til hver hånd.
    const way = this.at(0, 0, 1).sub(this.at(0, 0, 0)).setY(-0.3).normalize();
    const goal = (s) => (act.keys ? act.keys[s > 0 ? 0 : 1].clone().addScaledVector(way, -0.09).add(V(0, 0.05 + 0.04 * Math.max(0, Math.sin(act.time * 13 + 1.6 * s)), 0)) : near.clone().add(this.at(s * 0.06, 0.02 * Math.sin(act.time * 13 + 2 * s), 0).sub(this.at(0, 0, 0))));
    const hand = (s) => Object.assign(this.at(s * 0.16, 0.35, 0.2).lerp(goal(s), up), { way });
    return { look: act.at, hands: { L: hand(1), R: hand(-1) } };
  }

  // En kollbøtte.
  tumble(delta, act) {
    const { chimp, place } = this;
    const t = Math.min(1, act.time / act.length);
    const [x, z] = [chimp.x + Math.sin(chimp.heading) * 1.4 * delta, chimp.z + Math.cos(chimp.heading) * 1.4 * delta];
    if (place.free(x, z, this)) { chimp.x = x; chimp.z = z; }
    chimp.spin = 2 * Math.PI * smooth(t, 0.12, 0.95);
    act.high = 0.12 * Math.sin(Math.PI * t);
    return {};
  }

  wander(delta, act, eye) {
    if (this.walk(delta, act.goal, STROLL)) return null;
    return { moving: true, look: eye };
  }

  // Løper fra den som leker sisten med den.
  flee(delta, act, eye) {
    if (this.walk(delta, act.goal, RUN)) act.goal = this.somewhere();
    return { moving: true, look: eye };
  }

  tag(delta, act) {
    const { pal } = act;
    if (pal.act?.name !== 'flee') return null;
    if (this.walk(delta, pal, RUN * 1.12, 0.6)) {
      // Tatt! Begge hopper.
      this.begin('hop');
      pal.begin('hop');
      return {};
    }
    return { moving: true, look: V(pal.x, pal.chimp.ground + 0.6, pal.z) };
  }

  // Setter seg bak en annen og plukker i pelsen.
  groom(delta, act) {
    const { pal } = act;
    if (pal.act?.name !== 'sit' && !act.there) return null;
    const { heading, ground, build } = pal.chimp;
    const behind = 0.55 + build.room;
    act.there ||= this.walk(delta, { x: pal.x - Math.sin(heading) * behind, z: pal.z - Math.cos(heading) * behind }, STROLL, 0.2);
    if (!act.there) return { moving: true };
    if (gap(pal, this) > 1.1) return null;
    this.turn(delta, pal.x, pal.z);
    const hand = (s) => V(pal.x, ground + (s > 0 ? 0.62 : 0.42) * pal.size + 0.03 * Math.sin(act.time * 7 + s), pal.z)
      .add(V(this.x - pal.x, 0, this.z - pal.z).normalize().multiplyScalar((0.16 + build.deep) * (build.room ? pal.size : 1) + 0.05 * Math.max(0, Math.sin(act.time * 5 + 2 * s))));
    return { look: V(pal.x, ground + 0.5, pal.z), hands: { L: hand(1), R: hand(-1) } };
  }

  // Klatrer opp i en stamme, henger der og ser seg om, og kommer ned igjen.
  climb(delta, act, eye) {
    const { chimp, place } = this;
    const { perch } = act;
    const [dx, dz] = [this.x - perch.x, this.z - perch.z];
    const far = Math.hypot(dx, dz) || 1;
    if (act.step === 'to') {
      const edge = perch.r + 0.3;
      if (!this.walk(delta, { x: perch.x + (dx / far) * edge, z: perch.z + (dz / far) * edge }, STROLL, 0.35)) return { moving: true };
      act.step = 'up';
      act.top = Math.min(perch.top, between(1.6, 3));
      act.from = place.ground(chimp.x, chimp.z, this);
      act.held = true;
    }
    // Magen inntil stammen.
    const close = perch.r + 0.17 + 1.5 * chimp.build.deep;
    chimp.x += (perch.x + (dx / far) * close - chimp.x) * Math.min(1, delta * 6);
    chimp.z += (perch.z + (dz / far) * close - chimp.z) * Math.min(1, delta * 6);
    this.turn(delta, perch.x, perch.z, 10);
    if (act.step === 'up') { act.up += 1.0 * delta; if (act.up >= act.top) { act.step = 'hang'; act.wait = between(2, 4.5); } }
    if (act.step === 'hang') { act.wait -= delta; if (act.wait < 0) act.step = 'down'; }
    if (act.step === 'down') { act.up -= 1.3 * delta; if (act.up <= 0) return null; }
    // Grepene ligger fast på stammen mens kroppen glir forbi, en hånd om gangen.
    const REACH = 0.42;
    const grip = (s) => {
      const phase = act.up / REACH + (s > 0 ? 0 : 0.5);
      const held = (Math.ceil(phase) - (s > 0 ? 0 : 0.5)) * REACH;
      const lift = smooth(phase % 1, 0.8, 1) * REACH; // like før den slipper, griper den etter det neste
      return this.at(s * Math.min(0.2, perch.r * 0.6), 0.5 + held - act.up + lift, 0.19);
    };
    chimp.ground = act.from + act.up + 0.04 * Math.abs(Math.sin((act.up / REACH) * Math.PI));
    const wave = act.step === 'hang' && gap(eye, this) < 9;
    return { look: act.step === 'hang' ? eye : null, hands: { L: grip(1), R: wave ? this.at(-0.45, 0.85 + 0.1 * Math.sin(this.time * 8), -0.1) : grip(-1) }, roll: act.step === 'hang' ? 0.15 * Math.sin(this.time * 2) : 0 };
  }

  // Redd: holder armene over hodet og skjelver.
  cower(delta, act) {
    const shake = 0.012 * Math.sin(this.time * 47);
    const { crown } = this.chimp.build;
    return { hands: { L: this.at(0.09, crown + shake, 0.12), R: this.at(-0.09, crown - shake, 0.12) }, look: this.chimp.spot(0, 0.05, 0.5), roll: shake * 3 };
  }

  // Kommer bort til deg med åpne armer, og gir deg en klem hvis du blir stående.
  seek(delta, act, eye) {
    const far = gap(eye, this);
    if (far > (act.there ? 1.5 : 12)) return null;
    if (!act.there) {
      if (!this.walk(delta, eye, STROLL * 1.2, HUG + this.chimp.build.room)) return { moving: true, look: eye };
      act.there = true;
      act.since = 0;
      act.eye = V(eye.x, eye.y, eye.z);
      act.length = Infinity;
      this.cry('sjimp-klynk2', 0.7);
    }
    act.since += delta;
    if (act.eye.distanceTo(eye) > LEANS) return null; // du bøyer deg eller går, og da slipper den
    this.turn(delta, eye.x, eye.z, 8);
    const hug = smooth(act.since, ASKS, ASKS + 0.6);
    if (hug > 0 && !act.hugged) { act.hugged = true; this.onHug?.(this); }
    if (act.since > ASKS + HUGS) return null;
    this.chimp.closed = hug > 0.6;
    // Hendene går fra åpne armer til hver sin side av deg.
    const [dx, dz] = [(eye.x - this.x) / (far || 1), (eye.z - this.z) / (far || 1)];
    const wide = 0.27 + 0.5 * this.chimp.build.room;
    const hand = (s) => this.at(s * 0.42, 0.62 + 0.04 * Math.sin(this.time * 5), 0.26).lerp(V(eye.x - dx * 0.16 + dz * s * wide, Math.min(eye.y - 0.36, this.chimp.ground + 0.6), eye.z - dz * 0.16 - dx * s * wide), hug);
    // og fingrene legger seg rundt ryggen din.
    const round = (s) => Object.assign(hand(s), { way: V(dx - 0.35 * dz * s, 0.35, dz + 0.35 * dx * s).multiplyScalar(hug).add(V(0, 1 - hug, 0)).normalize() });
    return { look: hug > 0.6 ? null : eye, roll: 0.3 * hug, hands: { L: round(1), R: round(-1) } };
  }

  // Slått over ende. Den ligger der et øyeblikk, ser etter deg og kommer seg opp igjen.
  knocked(delta, act, eye) {
    const { length } = act;
    this.chimp.spin = -1.35 * smooth(act.time, 0, 0.28) * (1 - smooth(act.time, length - 0.5, length));
    act.high = 0.12 * Math.sin(Math.PI * Math.min(1, act.time / 0.3));
    const kick = 0.06 * Math.sin(act.time * 11);
    return { look: act.time > 0.5 ? eye : null, hands: { L: this.at(0.4, 0.12 + kick, -0.2), R: this.at(-0.4, 0.12 - kick, -0.2) } };
  }

  // Du klapper den på hodet. Den lukker øynene og lener seg inn i hånda.
  pat(delta, act) {
    this.chimp.closed = true;
    if (!act.said) { act.said = true; this.cry('sjimp-klynk2', 0.6); }
    return { nod: V(-0.18, 0, 0.2 * (act.side ?? 1) + 0.05 * Math.sin(act.time * 4)), hands: { L: this.at(0.1, 0.3, 0.2), R: this.at(-0.1, 0.3, 0.2) } };
  }

  // Sitter ved det som ligger igjen etter en venn. act.at er stedet.
  mourn(delta, act) {
    this.turn(delta, act.at.x, act.at.z, 3);
    act.sob ??= between(0.5, 3);
    act.sob -= delta;
    if (act.sob < 0) { act.sob = between(3.5, 6); this.sound?.from('sjimp-klynk', [this.x, this.chimp.ground + 0.6, this.z], { level: 0.7, rate: 0.72 * this.rate, reach: 4 }); }
    this.chimp.closed = Math.sin(act.time * 0.5 + this.rate * 9) > -0.2;
    const touch = V(act.at.x, act.at.y + 0.08, act.at.z).lerp(this.at(0.12, 0.12, 0.3), gap(act.at, this) > 0.9 ? 1 : 0);
    return { nod: V(0.42 + 0.03 * Math.sin(act.time * 1.2), 0, 0.08), hands: { L: touch, R: this.at(-0.07, 0.66, 0.2) } };
  }

  // Strekker seg etter en venn som blir tatt.
  reach(delta, act) {
    const { to } = act;
    this.turn(delta, to.x, to.z, 8);
    if (!act.said) { act.said = true; this.cry('sjimp-skrik', 1.2); }
    const hand = (s) => this.at(s * 0.16, 1.05 + 0.05 * Math.sin(this.time * 9 + s), 0.34);
    return { look: to, hands: { L: hand(1), R: hand(-1) } };
  }

  // Lurer på noe den aldri har sett før: ser på det med hodet på skakke, og klør seg på haka. Med touch strekker den ut hånda og rører ved det.
  wonder(delta, act) {
    this.turn(delta, act.at.x, act.at.z, 5);
    const t = act.time + 2.1 * (this.who?.id ?? 0);
    const chin = smooth(Math.sin(t * 0.9), -0.2, 0.3);
    const rest = this.at(-0.16, 0.24, 0.2);
    const hand = act.touch ? rest.lerp(this.at(-0.06, 0.8, 0.62), smooth(act.time, 0.3, 0.9)) : rest.lerp(this.at(-0.05, 0.47 + 0.012 * Math.sin(act.time * 11), 0.24), chin);
    return { look: act.at, roll: 0.2 * Math.sin(t * 0.7), hands: { R: hand, L: this.at(0.17, 0.2, 0.2) } };
  }

  // Taster fort. act.at er tastene, og act.screen det den ser på. Med act.keys ligger hendene på en ekte maskin, se typing i laptop.js.
  type(delta, act) {
    this.turn(delta, act.at.x, act.at.z, 8);
    if (act.keys) return { look: act.screen, mood: 'busy', hands: act.keys(act.time) };
    const side = V(Math.cos(this.chimp.heading), 0, -Math.sin(this.chimp.heading));
    const hand = (s) => act.at.clone().addScaledVector(side, s * (0.1 + 0.04 * Math.sin(act.time * 7 + s))).setY(act.at.y + 0.05 + 0.04 * Math.abs(Math.sin(act.time * 15 + s * 1.3)));
    return { look: act.screen, mood: 'busy', hands: { L: hand(1), R: hand(-1) } };
  }

  // Et sted på kroppen, målt i dens egen størrelse. Under haken er noen bredere enn andre.
  at(right, up, ahead) {
    const { wide, deep } = this.chimp.build;
    const low = 1 - smooth(up, 0.55, 0.75);
    return this.chimp.spot(right * this.size * (1 + (wide - 1) * low), up * this.size, (ahead + (ahead > 0 ? deep * low : 0)) * this.size);
  }

  dispose() {
    const { pals } = this.place;
    pals.splice(pals.indexOf(this), 1);
    this.chimp.dispose();
  }
}

// De fire som var sammen med deg i jungelen. likes er hva de helst gjør, der 1 er som alle andre, fond hvor ofte de vil ha en klem,
// og wears og also det de har på seg, se pynt.js. Brillene til Pip er also, for de er ikke noe han kan være uten. Kroppene deres står i ape.js. Hva de hjelper deg med i kampen, står i venner.js.
export const FRIENDS = [
  { id: 0, name: 'Bo', size: 1.22, wears: 'scarf', fond: 1, likes: { beat: 4, climb: 1.4, sit: 0.7 } },        // stor og modig, og passer på
  { id: 1, name: 'Kiki', size: 0.92, wears: 'flower', fond: 1.4, likes: { tumble: 3, hop: 2.5, tag: 2, sit: 0.3 } }, // kan ikke sitte stille
  { id: 2, name: 'Pip', size: 0.7, also: 'glasses', fond: 2, likes: { sit: 2.5, climb: 1.5, beat: 0.1, tumble: 0.5 } }, // minst, og hører alt
];
