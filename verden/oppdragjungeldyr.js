// Oppdraget til dyret ditt. En gave er blitt borte i jungelen, og bare dyret kan lukte hvor den er. Det løper foran, og du følger etter.
// Det vises bare for dem som har et dyr, og teller ikke blant de tolv før festen. Hvordan dyret snuser, står i dyrevenn.js.
import * as THREE from 'three';
import { PIC, SHAPES, pulse } from './oppdragjungelbygg.js';
import { nameOfPet, petKind } from './dyret.js';
import { petThing } from './dyrepynt.js';
import { Favour } from './oppdragjungelgrunn.js';
import * as tasks from './oppgaver.js';
import { CLOTH, Pile } from './ruinlys.js';
import { clamp, gap, smooth } from './smaatt.js';

const { sin, cos, min, max, hypot, atan2 } = Math;
// Der gaven kan ligge. Hit går det en vei på bakken helt fra landsbyen.
export const HIDDEN = [[24.7, 96], [61.3, 88], [62.7, 97], [80.5, 87.5], [66, 57], [90.1, 104.7], [17.7, 107.3], [100, 107]];
const [STOPS, LEAST] = [4, 34]; // steder den snuser, og så lang må turen være
const [NEAR, REST] = [0.9, 1.5]; // så nær et punkt snur den mot det neste, og pausen etter et funn
const SHOWS = 2.4;           // sekunder gaven står åpen før det er over
const STUCK = 5;             // sekunder dyret kan bruke på et stykke uten å komme nærmere, før det hopper
const PRIZE = 'pet-detective';
const WAITS = 3;             // sekunder en venn uten dyr må lete på stedet
const FOUND = ['a ribbon', 'a tiny bell', 'a card with a paw'];
const PARTY = [[1, 0.35, 0.6], [1, 0.78, 0.2], [0.35, 0.8, 1], [0.6, 1, 0.35]];

// Lua som ligger i gaven, i samme stoff som resten av tingene.
function cap() {
  const p = new Pile();
  const g = petThing(PRIZE);
  const c = g?.attributes.color;
  if (c) p.as(CLOTH).add(g, new THREE.Matrix4().makeScale(1.7, 1.7, 1.7), Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v * 3)).flat(), 0.3);
  return p;
}

export class Sniff extends Favour {
  static id = 'snuse';
  static title = 'FOLLOW THAT NOSE';
  static giver = 'Kofi';
  static pic = PIC.paw - 1;
  static asks = ['I lost a gift for your pet! Help?', 'Your pet has a great nose! Help me?'];

  begin() {
    const { kit } = this;
    const { ways } = kit.chapter.tag;
    const p = kit.who(Sniff.giver);
    const home = p?.home ?? { x: 36, z: 78 };
    const from = { x: home.x, z: home.z, h: kit.floor(home.x, home.z, 1) };
    // Veien dit på bakken. Stedene er prøvd, men har noen bygget midt i veien, tar vi det neste.
    for (const [x, z] of this.draw(HIDDEN, HIDDEN.length)) {
      const way = ways.find(from, { x, z, h: kit.floor(x, z, 3) }, null, (l) => l.how === 'go').map(({ to }) => to);
      let long = 0;
      way.forEach((n, i) => { long += i ? gap(n, way[i - 1]) : 0; n = way[i] = { x: n.x, z: n.z, h: n.h, long }; });
      if (long > (this.way?.at(-1).long ?? 0)) this.way = way;
      if (long >= LEAST && gap(way.at(-1), { x, z }) < 3) break;
    }
    const { long } = this.way.at(-1);
    this.stops = Array.from({ length: STOPS }, (_, i) => max(0, this.way.findIndex((n) => n.long >= (long * (i + 1)) / STOPS - 0.01)));
    this.things = [SHAPES.bow(), SHAPES.bell(), SHAPES.card(), SHAPES.gift(), SHAPES.lid(), cap()].map((pile) => kit.props.add(pile));
    this.at = 0;           // hvor langt dyret er kommet
    this.rest = 1.2;
    this.prints = [];
    this.stood = 0;
  }

  get pet() { return this.kit.chapter.pets?.pet ?? null; }
  get name() { return nameOfPet(petKind()) || 'The pet'; }
  get next() { return [0, 1, 2, 3].find((i) => !this.got.has(i)); }
  get many() { return STOPS + 2; } // fire steder, så skal gaven åpnes, og så får dere se hva som var i den
  get says() { return 'Yay! Let your pet sniff!'; }
  get brief() { return petKind() ? `${this.name} smells something!\nFollow!` : 'Follow the pet!'; }
  get thanks() { return this.won && petKind() !== 'klone' ? `A Detective cap!\n${this.name} loves it!` : this.pet ? `${this.name} loves it!` : 'What a nose!'; }
  get progress() { return this.next === undefined ? 'The gift!' : `${this.got.size} of ${STOPS} found`; }
  get known() { return !this.pet || this.next === undefined; }
  get goal() { if (this.opened) return null; const n = this.spot(this.next ?? STOPS - 1); return { x: n.x, y: n.h + 0.5, z: n.z }; }
  spot(i) { return this.way[this.stops[i]]; }

  took(i, mine) {
    const { kit } = this;
    this.rest = REST;
    this.aim = null;
    this.stood = 0;
    if (i > STOPS) return;
    if (i === STOPS) {
      this.opened = this.time;
      kit.game.sound?.once('jubel');
      if (mine) kit.game.shudder?.(0.8, 200);
      kit.game.sound?.once('nokkel');
      if (this.pet) { this.pet.jump(); this.pet.loved(); }
      this.won = petKind() ? tasks.gift?.(PRIZE) ?? false : false; // står i butikken etterpå, og dyret får den på med en gang
      return;
    }
    const s = this.spot(i);
    this.pop = { i, at: this.time };
    this.at = max(this.at, this.stops[i]);
    kit.told = null;
    kit.game.sound?.once('nokkel');
    kit.shine({ x: s.x, y: s.h + 0.5, z: s.z });
    if (mine) kit.game.shudder?.(0.4, 90);
    if (i < STOPS - 1) kit.game.say(`${this.pet ? this.name : 'The pet'} found ${FOUND[i]}!`, 3); else kit.game.say('The gift!\nOpen it!', 3.5);
  }

  use(what) { if (!what.gift) return false; this.kit.hit(STOPS); return true; }

  update(delta) {
    const { kit, kit: { game: { head }, chapter: { pets } }, pet, next } = this;
    this.rest -= delta;
    this.tip = null;
    if (next !== undefined) {
      if (pet) this.lead(pet, next, delta);
      // Uten dyr finner du det til slutt selv, så ingen blir stående fast.
      else if (gap(this.spot(next), head) < 2.2 && (this.stood += delta) > WAITS) kit.hit(next);
    } else {
      if (this.aim) { pets?.track(null); this.aim = null; }
      if (this.opened) { if (this.time - this.opened > SHOWS) { kit.hit(STOPS + 1); return; } this.show(); return; }
      const s = this.spot(STOPS - 1);
      const lid = { x: s.x, y: s.h + 0.32, z: s.z };
      if (this.pop && this.time - this.pop.at > 0.8) {
        if (kit.hand(lid, 0.3)) { kit.hit(STOPS); return; }
        if (kit.faces(lid, 2.6, 0.7)) this.tip = { gift: true, words: 'open', at: { ...lid, y: lid.y + 0.4 } };
      }
    }
    this.show();
  }

  // Ett stykke av gangen langs veien. Først på stedet stopper den og snuser.
  lead(pet, next, delta) {
    if (this.rest > 0) return;
    const { way, stops, kit } = this;
    const { ways } = kit.chapter.tag;
    const end = stops[next];
    const last = this.aim?.i === end;
    if (this.aim && gap(pet, kit.game.head) < 4.4) { // henger det fast i noe, hopper det dit
      const far = gap(way[this.aim.i], pet);
      if (far < this.aim.far - 0.3 || far < 0.4) Object.assign(this.aim, { far, slow: 0 }); else if ((this.aim.slow += delta) > STUCK && far < 9) { this.aim.slow = 0; pet.leap(way[this.aim.i]); }
    }
    if (this.aim && (last || gap(way[this.aim.i], pet) > NEAR)) return;
    if (this.aim) this.at = this.aim.i; else kit.chapter.pets.track(null);
    // Det lengste stykket den kan gå rett fram.
    let i = min(end, this.at + 1);
    while (i < end && way[i + 1].long - way[this.at].long < 7 && ways.clear({ x: pet.x, z: pet.z, h: pet.ground }, way[i + 1])) i++;
    this.aim = { i, far: Infinity, slow: 0 };
    kit.chapter.pets.track({ x: way[i].x, z: way[i].z }, i === end ? () => kit.hit(next) : null);
  }

  show() {
    const { kit, kit: { dots, props, game: { head } }, things, time, pet, way, next } = this;
    // Lukta: et mykt, farget bånd fra snuten og bortover.
    if (pet && next !== undefined && this.rest < 0.6) {
      let [x, z, y, left] = [pet.x, pet.z, pet.ground, 5];
      const end = this.stops[next];
      for (let i = this.aim?.i ?? this.at + 1, k = 0; i <= end && left > 0; i++) {
        const n = way[i], far = hypot(n.x - x, n.z - z), way2 = atan2(n.x - x, n.z - z);
        for (let s = 0.3; s < far && s < left; s += 0.34, k++) {
          const t = s / far, sway = 0.13 * sin(time * 2.2 - k * 0.7);
          const c = PARTY[k % 2 ? 0 : 2];
          dots.glow(x + sin(way2) * s + cos(way2) * sway, y + (n.h - y) * t + 0.24 + 0.09 * sin(time * 1.7 + k), z + cos(way2) * s - sin(way2) * sway, 0.34, c, 1.1 * smooth(5, 1.5, 5 - left + s) * (0.6 + 0.4 * sin(time * 4 - k * 0.8)));
        }
        left -= far;
        [x, z, y] = [n.x, n.z, n.h];
      }
    }
    // Potesporene etter dyret.
    if (pet) {
      const was = this.prints.at(-1);
      if (!was || gap(was, pet) > 0.2) {
        const a = was ? atan2(pet.x - was.px, pet.z - was.pz) : 0, side = was?.side > 0 ? -1 : 1;
        this.prints.push({ x: pet.x + cos(a) * 0.05 * side, z: pet.z - sin(a) * 0.05 * side, px: pet.x, pz: pet.z, y: pet.ground + 0.03, side, turn: a + Math.PI, at: time });
        if (this.prints.length > 40) this.prints.shift();
      }
      for (const p of this.prints) dots.dot(p.x, p.y, p.z, 0.15, PIC.print, { alpha: 0.9 * clamp((14 - time + p.at) / 5, 0, 1), lies: 2, turn: p.turn });
      // Jord som spruter når den snuser.
      const s = next !== undefined && this.spot(next);
      if (s && gap(s, pet) < 0.5) for (let i = 0; i < 6; i++) { const t = (time * 1.4 + i / 6) % 1, a = i * 2.4; dots.dot(s.x + sin(a) * 0.4 * t, s.h + 0.05 + 0.9 * t * (1 - t), s.z + cos(a) * 0.4 * t, 0.07, PIC.crumb, { tint: [0.5, 0.36, 0.24], alpha: 1 - t, turn: a }); }
    }
    // Det den fant, spretter opp og blir med deg. Gaven blir stående.
    const { pop } = this;
    if (!pop) return;
    const s = this.spot(pop.i), t = time - pop.at;
    if (pop.i < STOPS - 1) {
      if (t > 2.2) { props.hide(things[pop.i]); return; }
      const k = smooth(1.4, 2.2, t), up = s.h + 0.75 * (1 - (1 - min(1, t * 2.2)) ** 2) + 0.03 * sin(t * 4);
      props.put(things[pop.i], { x: s.x + (head.x - s.x) * k, y: up + (head.y - 0.5 - up) * k, z: s.z + (head.z - s.z) * k }, { yaw: atan2(head.x - s.x, head.z - s.z) + 0.7 * sin(t * 4), size: 1.8 * min(1, t * 5) * (1 - k) + 0.001 });
      return;
    }
    const rise = min(1, t * 1.8), hop = 0.35 * Math.abs(sin(rise * Math.PI)) + 0.012 * pulse(time, 5);
    const yaw = atan2(head.x - s.x, head.z - s.z);
    this.yaw ??= yaw;
    props.put(things[3], { x: s.x, y: s.h - 0.34 * (1 - rise) + hop, z: s.z }, { yaw: this.yaw, size: 1 });
    const u = this.opened ? time - this.opened : 0;
    if (u) { // lokket flyr av, og det regner konfetti
      props.put(things[4], { x: s.x + sin(yaw) * -0.7 * min(1, u * 1.6), y: max(s.h + 0.02, s.h + 0.26 + 2.6 * u - 4.4 * u * u), z: s.z + cos(yaw) * -0.7 * min(1, u * 1.6) }, { yaw: this.yaw + min(1, u * 1.4) * 2, pitch: min(1, u * 1.4) * 2 * Math.PI });
      const lift = smooth(0.1, 0.9, u);
      if (things[5].pile.index.length) props.put(things[5], { x: s.x, y: s.h + 0.1 + 0.5 * lift + 0.02 * sin(u * 5), z: s.z }, { yaw: this.yaw + u * 2.2, size: 0.4 + 0.6 * lift });
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4, out = (0.25 + 0.09 * (i % 9)) * (1 - Math.exp(-2.5 * u)) * 1.6;
        dots.dot(s.x + cos(a) * out, max(s.h + 0.02, s.h + 0.3 + (1.7 + 0.22 * (i % 6)) * u - 1.35 * u * u), s.z + sin(a) * out, 0.07, PIC.bit, { tint: PARTY[i % 4], alpha: clamp((SHOWS - u) * 3, 0, 1), turn: u * (3 + i % 5) + i });
      }
      dots.glow(s.x, s.h + 0.35, s.z, 1.6, [1, 0.8, 0.4], 0.9 * smooth(SHOWS, 0.2, u));
      return;
    }
    props.put(things[4], { x: s.x, y: s.h + 0.26 - 0.34 * (1 - rise) + hop + 0.014 * pulse(time, 7), z: s.z }, { yaw: this.yaw, size: 1 });
    dots.glow(s.x, s.h + 0.3, s.z, 1.3, [1, 0.75, 0.35], 0.35 + 0.15 * pulse(time, 3));
  }

  end() { this.kit.chapter.pets?.track(null); }
}
