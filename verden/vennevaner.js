// Det Pip, Bo og Kiki kan gjøre med kroppen når dagen er deres: tromme, grille, mikse kokosdrikke, skru på radioen, stå på hendene, løfte stokker, sove og slå i hånda.
// Hva de velger å gjøre, og når, bestemmes i vennedag.js. Det andre de kan, kommer fra Mate i apeliv.js og Friend i leder.js.
import * as THREE from 'three';
import { Friend } from './leder.js';
import { FAKTER } from './fakter.js';
import { gap } from './smaatt.js';
import { FACING } from './sitteplass.js';
import { SITS } from './toppkrok.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const STAYS = new Set(['drumming', 'roast', 'brew', 'tinker', 'scope', 'handstand', 'dance', 'raise', 'lamp', 'munch', 'sip', 'startle', 'shrug', 'point', 'sulk', 'soften', 'nods', 'chill', 'lean', 'taunt', 'scheme', 'clash', 'kiss']); // dem går den ikke fra selv om du kommer nær
const HELD = new Set(['settle', 'snooze', 'upon']);
// Trommeslagene i en takt på fire: når, hvilken hånd, og hvor hardt.
const GROOVE = [[0, 1, 0.75], [1.5, -1, 0.3], [2, 1, 0.5], [3, -1, 0.4], [3.5, 1, 0.3]];
const COOKED = [2.2, 4.5];
const STICK = 0.6;

export class Buddy extends Friend {
  constructor(...a) {
    super(...a);
    // Ser du på den en stund, ser den tilbake på deg, uansett hva den holder på med.
    const { chimp } = this;
    const step = chimp.update.bind(chimp);
    chimp.update = (delta, eye, pose) => { this.glance = Math.max(0, (this.glance ?? 0) - delta); step(delta, eye, this.glance > 0 && !chimp.closed && !chimp.spin ? { ...pose, look: eye } : pose); };
  }

  // Kommer den ikke forbi deg, for eksempel på en bru, klemmer den seg forbi på siden.
  get rude() { return this.squeeze > this.time; }

  begin(name, more) {
    super.begin(name, more);
    if (HELD.has(name)) this.act.held = true;
    if (STAYS.has(name)) this.act.calm = true;
  }

  leave() {
    if (this.act) this.ended = this.key;
    super.leave();
  }

  // Et nytt ønske med en ny key begynner på nytt, også når det er det samme den gjorde sist.
  update(delta, eye, wish = null) {
    if (wish && wish.key !== this.key) { if (this.act) this.leave(); this.key = wish.key; }
    this.grip = null;
    // Den som er midt i noe, blir stående og vrir seg bare litt unna.
    const { room } = this.place;
    if (this.act?.calm) this.place.room = 0.8;
    super.update(delta, eye, wish);
    this.place.room = room;
    if (!this.coming || !this.stood || gap(this, this.stood) > 0.5) this.stood = { x: this.x, z: this.z, at: this.time };
    this.blocked = this.time - this.stood.at; // så lenge har den prøvd å gå uten å komme noen vei
    if (this.blocked > 0.8 && !this.rude && gap(eye, this) < 2.4) this.squeeze = this.time + 1.6;
    this.carry();
  }

  // Tingen i hånda: { kind, form, mesh }. lay(mesh, kind, form, grepet) legger den der, se toppleker.js.
  carry() {
    const { item } = this;
    if (!item) return;
    const moving = this.chimp.pace > 0.3;
    if (item.kind === 'hatt' && moving) this.grip = { at: this.at(0, 1.04, 0.02), way: V(Math.sin(this.chimp.heading), 0, Math.cos(this.chimp.heading)) }; // hatten på hodet når hun løper
    if (this.act?.name === 'hop' && !moving) this.grip = { at: this.at(0, 1.08 + 0.1 * Math.sin(this.time * 13), 0.1), way: V(Math.sin(this.chimp.heading), 0, Math.cos(this.chimp.heading)) }; // viser den fram
    if (this.act?.name === 'offer' && this.act.palm) this.grip = { at: this.item.kind === 'kopp' ? this.act.palm.clone().add(V(0.11 * Math.sin(this.chimp.heading), 0, 0.11 * Math.cos(this.chimp.heading))) : this.act.palm, way: this.at(-0.45, 1.2, 0.35).sub(this.at(0, 0.3, 0.2)).normalize() }; // pinnen peker opp, og ikke i ansiktet ditt
    const grip = this.grip ?? (moving ? { at: this.at(-0.1, 0.55, 0.32), way: V(Math.cos(this.chimp.heading), 0, -Math.sin(this.chimp.heading)) } : { at: this.at(-0.16, 0.36, 0.26), way: this.at(-0.1, 0.9, 0.9).sub(this.at(-0.16, 0.36, 0.26)).normalize() });
    item.at = grip.at;
    if (item.mesh) { item.mesh.visible = this.chimp.root.visible; this.lay?.(item.mesh, item.kind, item.form, { up: V(0, 1, 0), ...grip }); }
  }

  face() { return this.act?.mood ?? super.face(); }

  // --- Bo ---

  // Trommer rolig i takt med musikken. act.beat() er hvor i takten vi er, og act.hit(hardt) er lyden. Tromming fra deg hører han på, og så gjentar han den.
  drumming(delta, act, eye) {
    const { at } = act;
    this.turn(delta, at.x, at.z, 6);
    const b = act.beat();
    if (!(Math.abs(b - act.was) < 1)) act.was = b; // musikken byttet eller hoppet
    const lift = { 1: 1, '-1': 1 };
    const { echo } = act;
    if (echo) { // først hører han på deg, så kommer svaret
      const t = act.time - echo.from;
      for (const [i, n] of echo.notes.entries()) {
        const s = i % 2 ? -1 : 1;
        if (t > 0) lift[s] = Math.min(lift[s], smooth(Math.abs(t - n.at), 0, 0.16));
        if (t >= n.at && !n.done) { n.done = true; act.hit(n.hard, n.i); }
      }
      if (t > (echo.notes.at(-1)?.at ?? 0) + 0.9) { act.echo = null; act.onEcho?.(); }
      act.was = b;
    } else {
      const from = Math.floor(act.was / 4) * 4;
      for (const bar of [from, from + 4]) for (const [place, s, hard] of GROOVE) {
        const n = bar + place;
        lift[s] = Math.min(lift[s], smooth(Math.abs(b - n), 0, 0.3));
        if (n > act.was && n <= b) act.hit(hard);
      }
      act.was = b;
    }
    const top = V(at.x, at.y, at.z);
    const hand = (s) => this.at(s * 0.12, 0.5, 0.3).lerp(top, 0.9).setY(at.y + 0.03 + 0.24 * lift[s]).add(V(s * 0.07 * Math.cos(this.chimp.heading), 0, -s * 0.07 * Math.sin(this.chimp.heading)));
    const listens = echo && act.time < echo.from;
    return { look: listens || Math.sin(act.time * 0.37) > 0.55 ? eye : top, roll: 0.07 * Math.sin(Math.PI * b / 2), mood: listens ? 'happy' : 'brave', hands: { L: hand(1), R: hand(-1) } };
  }

  // Holder pinnen over ilden til den er gyllen. act.at er midten av ilden.
  roast(delta, act, eye) {
    const { at } = act;
    this.turn(delta, at.x, at.z, 6);
    act.cook = (act.cook ?? 0) + delta;
    if (this.item) this.item.form = COOKED.filter((s) => act.cook > s).length;
    const from = this.at(-0.16, 0.42, 0.3);
    const tip = V(at.x, at.y + 0.44 + 0.03 * Math.sin(act.time * 2), at.z).lerp(from.clone().setY(at.y + 0.44), 0.32); // i kanten av flammen, så du ser den
    const way = tip.clone().sub(from).normalize();
    const hand = tip.addScaledVector(way, -STICK);
    const far = hand.distanceTo(this.at(0, 0.5, 0));
    if (far > 0.75 * this.size) hand.lerp(this.at(0, 0.5, 0), 1 - 0.75 * this.size / far);
    this.grip = { at: hand, way };
    return { look: Math.sin(act.time * 0.9) > 0.7 ? eye : V(at.x, at.y + 0.3, at.z), mood: act.cook > COOKED[1] ? 'happy' : 'calm', hands: { R: hand, L: this.at(0.2, 0.25, 0.22) } };
  }

  // Løfter stokken over hodet. Den siste gangen med bare én hånd, og da ser han om du ser på.
  raise(delta, act, eye) {
    if (gap(eye, this) < 7) this.turn(delta, eye.x, eye.z, 2);
    const LAPS = 4;
    const n = Math.min(LAPS, Math.floor(act.time / 2));
    if (n >= LAPS) return null;
    const t = act.time / 2 - n;
    const last = n === LAPS - 1;
    const up = smooth(t, 0.1, 0.4) * (1 - smooth(t, 0.72, 0.95));
    if (up > 0.95 && act.said !== n) { act.said = n; this.cry('sjimp-rop', 0.5); }
    const shake = last ? 0.015 * Math.sin(act.time * 31) * up : 0;
    const hand = (s) => this.at(s * (last ? 0.05 : 0.34), 0.28 + 0.95 * up + shake, 0.3 - 0.24 * up);
    const mid = last ? hand(-1).add(V(0, 0.08 * up, 0)) : hand(1).lerp(hand(-1), 0.5);
    this.grip = { at: mid, way: V(Math.cos(this.chimp.heading), shake, -Math.sin(this.chimp.heading)) };
    const free = last ? smooth(t, 0.3, 0.45) * up : 0;
    return { look: last ? eye : this.at(0, 0.8, 2), mood: last && up > 0.5 ? 'laugh' : 'brave', hands: { R: hand(-1), L: hand(1).lerp(this.at(0.4, 0.4, 0.1), free) } };
  }

  // Bærer Pip på skuldrene.
  bears(delta, act, eye) {
    if (gap(eye, this) < 6) this.turn(delta, eye.x, eye.z, 1.5);
    act.high = 0.04 * Math.abs(Math.sin(act.time * 4));
    return { look: eye, mood: 'happy', hands: { L: this.at(0.21, 0.6, 0.18), R: this.at(-0.21, 0.6, 0.18) } };
  }

  // Sover. Av og til snufser han.
  snooze(delta, act, eye) {
    const pose = this.settle(delta, act, eye);
    this.chimp.closed = true;
    act.snort = (act.snort ?? 1.5) - delta;
    if (act.snort < 0) { act.snort = 4.2; this.sound?.from('pust', [this.x, this.chimp.ground + 0.6, this.z], { level: 0.35, rate: 0.62, reach: 2.5 }); }
    const breath = Math.sin(act.time * 1.5);
    return { ...pose, look: null, nod: V(0.4 + 0.07 * breath, 0, 0.22), mood: 'cosy', hands: { L: this.at(-0.04, 0.33 + 0.015 * breath, 0.25), R: this.at(0.04, 0.29 + 0.015 * breath, 0.25) } };
  }

  // --- Pip ---

  // Mikser kokosdrikke: rister skallet ved øret, heller, og smaker.
  brew(delta, act) {
    this.turn(delta, act.at.x, act.at.z, 7);
    act.high = 0.2; // han står på en kasse, så han når opp
    const t = act.time % 6;
    const wild = smooth(t, 0.4, 0.8) * (1 - smooth(t, 2.6, 3));
    const pour = smooth(t, 3, 3.5) * (1 - smooth(t, 4.8, 5.4));
    if (t > 0.5 && t < 2.8 && Math.floor(t * 6) !== act.beat) { act.beat = Math.floor(t * 6); this.sound?.from('kokos', [this.x, this.chimp.ground + 0.6, this.z], { level: 0.1, rate: 2.2, reach: 2 }); }
    if (t > 3.4 && act.poured !== Math.floor(act.time / 6)) { act.poured = Math.floor(act.time / 6); this.sound?.from('bobler', [this.x, this.chimp.ground + 0.5, this.z], { level: 0.35, rate: 1.4, reach: 3 }); }
    const y = 0.5 + 0.28 * wild + 0.07 * wild * Math.sin(act.time * 24);
    const mid = this.at(0.2 * wild, y, 0.3 + 0.08 * pour);
    this.grip = { at: mid, way: V(0, 0, 1), up: V(0.9 * pour * Math.sin(this.chimp.heading), 1, 0.9 * pour * Math.cos(this.chimp.heading)).normalize() };
    const side = this.at(0.09, 0, 0).sub(this.at(0, 0, 0));
    return { look: wild > 0.5 ? null : mid, nod: wild > 0.5 ? V(0, 0, 0.16 * Math.sin(act.time * 12)) : null, mood: wild > 0.5 ? 'laugh' : 'busy', hands: { L: mid.clone().add(side), R: mid.clone().sub(side) } };
  }

  // Skrur på radioen sin. Iblant får han støt, skvetter, og titter så på den en gang til. act.at er radioen.
  tinker(delta, act, eye) {
    this.turn(delta, act.at.x, act.at.z, 7);
    act.next = (act.next ?? 6 + 5 * Math.random()) - delta;
    act.tick = (act.tick ?? 1) - delta;
    if (act.tick < 0 && !act.shock) { act.tick = 0.5 + 1.4 * Math.random(); this.sound?.from('ping', act.at.toArray(), { level: 0.13, rate: 1.4 + Math.random(), reach: 2 }); }
    if (act.next < 0 && !act.shock) { act.shock = act.time; act.zap?.(); this.cry('sjimp-klynk2', 0.7); }
    const t = act.shock ? act.time - act.shock : 9;
    if (act.shock && t > 2.6) { act.shock = 0; act.next = 11 + 9 * Math.random(); }
    if (t < 2.6) {
      act.high = t < 0.4 ? 0.3 * Math.sin(Math.PI * t / 0.4) : 0;
      const wave = 0.05 * Math.sin(act.time * 30) * (1 - smooth(t, 0.7, 1.3));
      const near = smooth(t, 1.5, 2.3); // og så strekker han fram én finger
      return { look: t < 1.3 && t > 0.5 ? eye : act.at, mood: t < 1.2 ? 'horror' : 'scared', hands: { L: this.at(0.2, 0.6 + wave, 0.2), R: this.at(-0.2, 0.6 - wave, 0.2).lerp(act.at.clone().setY(act.at.y + 0.24), near) } };
    }
    const hand = (s) => this.at(s * 0.12, 0, 0).setY(act.at.y + 0.16).lerp(act.at.clone().setY(act.at.y + 0.2), 0.62).add(V(0, 0.02 * Math.sin(act.time * 5 + 2 * s), 0));
    const hears = Math.sin(act.time * 0.8) > 0.6; // legger øret inntil
    return { look: hears ? null : act.at, nod: hears ? V(0.35, 0.5, 0.4) : null, mood: 'busy', hands: { L: hand(1), R: hand(-1) } };
  }

  // Ser i kikkerten han har laget. act.to er det han ser på. Innimellom ser han på deg og peker.
  scope(delta, act, eye) {
    this.turn(delta, act.to.x, act.to.z, 5);
    const t = act.time % 8;
    const down = smooth(t, 5, 5.5) * (1 - smooth(t, 7.4, 7.9));
    const near = this.at(0, 0.66, 0.2);
    const way = act.to.clone().sub(near).normalize().lerp(this.at(0.1, 0.5, 1).sub(this.at(0, 0.4, 0)).normalize(), down).normalize();
    const at = near.lerp(this.at(0.12, 0.38, 0.24), down);
    this.grip = { at, way };
    const palm = (k) => at.clone().addScaledVector(way, k);
    const shows = gap(eye, this) < 6 && down > 0.6;
    return { look: down > 0.5 ? eye : act.to, mood: down > 0.5 ? 'happy' : 'busy', hands: { L: palm(0.26), R: palm(0.08).lerp(this.at(-0.2, 1.0, 0.42), shows ? down : 0) } };
  }

  // Sitter på skuldrene til Bo. act.on er den han sitter på.
  upon(delta, act, eye) {
    const { on } = act;
    const { chimp } = this;
    const seat = on.at(0, 0.7, -0.06);
    const t = Math.min(1, act.time / 0.6);
    act.from ??= { x: chimp.x, z: chimp.z, h: chimp.ground };
    chimp.x = act.from.x + (seat.x - act.from.x) * t;
    chimp.z = act.from.z + (seat.z - act.from.z) * t;
    chimp.ground = act.from.h + (seat.y + on.chimp.height - act.from.h) * t + 0.4 * Math.sin(Math.PI * t);
    this.swing(delta, on.chimp.heading, 9);
    if (t === 1 && !act.said) { act.said = true; this.cry('sjimp-glad', 1); }
    const head = (s) => on.at(s * 0.13, 0.98, 0.1);
    const points = Math.sin(act.time * 0.9) > 0.3;
    return { look: points ? this.at(0, 0.7, 5) : eye, mood: 'laugh', hands: { L: head(1), R: points ? this.at(-0.12, 0.75 + 0.03 * Math.sin(act.time * 7), 0.5) : head(-1) } };
  }

  // Lei seg for hatten: hendene på det bare hodet.
  sulk(delta, act) {
    const { crown } = this.chimp.build;
    if (act.at) this.turn(delta, act.at.x, act.at.z, 6);
    return { look: act.at, mood: 'sad', hands: { L: this.at(0.09, crown, 0.08), R: this.at(-0.09, crown, 0.08) } };
  }

  // --- Kiki ---

  // Står på hendene, tar noen skritt, og vingler.
  handstand(delta, act) {
    const { chimp, place } = this;
    const end = act.length - 0.5;
    const up = smooth(act.time, 0, 0.5) * (1 - smooth(act.time, end, act.length));
    chimp.spin = Math.PI * up + 0.16 * Math.sin(act.time * 2.3) * up;
    const HIGH = 0.56;
    act.high = HIGH * this.size * up;
    if (up === 1) { const [x, z] = [this.x + Math.sin(chimp.heading) * 0.2 * delta, this.z + Math.cos(chimp.heading) * 0.2 * delta]; if (place.free(x, z, this) && gap(this.eye, { x, z }) > 2) Object.assign(chimp, { x, z }); else chimp.heading += delta; }
    const step = (s) => 0.07 * Math.max(0, Math.sin(act.time * 5 + (s > 0 ? 0 : Math.PI))) * up;
    const hand = (s) => { const p = this.at(s * 0.24, 0, 0.05 * Math.sin(act.time * 5 + (s > 0 ? 0 : Math.PI)) + 0.04); p.y = chimp.ground - act.high + 0.03 + step(s); return Object.assign(p, { way: V(Math.sin(chimp.heading), 0, Math.cos(chimp.heading)) }); };
    return { mood: 'laugh', nod: V(-0.5 * up, 0, 0), hands: { L: hand(1), R: hand(-1) } };
  }

  // Danser i takt. Hver fjerde takt snurrer hun rundt.
  dance(delta, act, eye) {
    const b = act.beat();
    const bar = ((b % 16) + 16) % 16;
    act.faces ??= gap(eye, this) < 8 ? Math.atan2(eye.x - this.x, eye.z - this.z) : this.chimp.heading;
    const spin = bar > 14 ? 2 * Math.PI * smooth(bar, 14, 16) : 0;
    this.chimp.heading = act.faces + 0.45 * Math.sin(Math.PI * b / 2) + spin;
    act.high = 0.13 * Math.abs(Math.sin(Math.PI * b));
    const hand = (s) => this.at(s * (0.3 + 0.08 * Math.sin(Math.PI * b)), 0.62 + 0.34 * Math.sin(Math.PI * b / 2 + (s > 0 ? 0 : Math.PI)), 0.16);
    return { look: spin ? null : eye, roll: 0.2 * Math.sin(Math.PI * b), mood: 'laugh', hands: { L: hand(1), R: hand(-1) } };
  }

  // Løfter himmellykten, ønsker seg noe, og slipper den.
  lamp(delta, act, eye) {
    const up = smooth(act.time, 0.6, 2.2);
    const at = this.at(0, 0.62 + 0.4 * up, 0.32);
    if (act.time < 2.6) this.grip = { at: at.clone().add(V(0, -0.02, 0)), way: V(0, 1, 0) };
    else if (!act.gone) { act.gone = true; act.flies?.(at); }
    const rise = act.gone ? this.at(0, 1 + 0.55 * (act.time - 2.6), 1.2) : at;
    this.chimp.closed = act.time > 1.1 && act.time < 2.3; // ønsket
    const open = smooth(act.time, 2.5, 2.9) * (1 - smooth(act.time, 4, 4.6));
    const hand = (s) => this.at(s * (0.15 + 0.16 * open), 0.62 + 0.4 * up * (1 - smooth(act.time, 4, 5) * 0.8), 0.28);
    return { look: act.time > 5.5 ? eye : rise, mood: 'cosy', hands: { L: hand(1), R: hand(-1) } };
  }

  // --- Alle ---

  // Sitter i et sete, og ser dit det vender: ilden, sola eller disken. act.seat er { x, z, h, to }.
  settle(delta, act, eye) {
    const { chimp } = this;
    const { seat } = act;
    const go = Math.min(1, delta * 6);
    chimp.x += (seat.x - chimp.x) * go;
    chimp.z += (seat.z - chimp.z) * go;
    chimp.ground += (seat.h + 0.012 * Math.sin(1.5 * this.time) - chimp.ground) * go;
    const way = seat.to ? Math.atan2(seat.to.x - seat.x, seat.to.z - seat.z) : FACING;
    this.swing(delta, way, 5);
    act.wait = (act.wait ?? 2 + 2 * this.id) - delta;
    if (act.wait < 0) { act.glances = !act.glances; act.wait = act.glances ? 2 : 5 + 4 * Math.random(); }
    const seen = gap(eye, chimp) < 5 && Math.cos(Math.atan2(eye.x - chimp.x, eye.z - chimp.z) - way) > -0.3;
    const ahead = seat.to ? V(seat.to.x, seat.h + 0.35, seat.to.z) : V(chimp.x + 40 * Math.sin(FACING), chimp.ground + 5, chimp.z + 40 * Math.cos(FACING));
    if (this.item) this.grip = { at: this.at(-0.13, 0.4, 0.28), way: this.at(0.05, 0.6, 1).sub(this.at(-0.13, 0.4, 0.28)).normalize() };
    return { look: act.glances && seen ? eye : ahead, mood: 'cosy', ...(this.item && { hands: { R: this.grip.at, L: this.at(0.16, 0.24, 0.24) } }) };
  }

  // Spiser det som er på pinnen. act.sour er sant når det ikke smakte.
  munch(delta, act, eye) {
    const t = act.time;
    const up = smooth(t, 0.1, 0.7) * (1 - smooth(t, 2.6, 3));
    const mouth = this.at(0, 0.6, 0.22);
    const way = mouth.clone().sub(this.at(-0.5, 0.36, 0.34)).normalize();
    const hand = this.at(-0.16, 0.36, 0.26).lerp(mouth.clone().addScaledVector(way, -STICK), up);
    this.grip = { at: hand, way };
    if (t > 0.9 && !act.bit) { act.bit = true; if (this.item) this.item.form = 4; this.sound?.from('blader', mouth.toArray(), { level: 0.4, rate: 1.9, reach: 2.5 }); }
    const chews = act.bit && t < 2.8;
    return { look: t > 1.4 ? eye : hand, nod: chews && t < 1.4 ? V(0.05 * Math.sin(t * 18), 0, 0) : null, roll: act.sour && t > 1.2 ? 0.12 * Math.sin(t * 16) : 0, mood: act.sour && t > 1.1 ? 'scared' : t > 1 ? 'laugh' : 'happy', hands: { R: hand, L: this.at(0.16, 0.3, 0.24) } };
  }

  // Drikker av koppen.
  sip(delta, act, eye) {
    const t = act.time;
    const up = smooth(t, 0.1, 0.7) * (1 - smooth(t, 1.9, 2.4));
    const at = this.at(-0.02, 0.36, 0.28).lerp(this.at(0, 0.54, 0.24), up);
    const { heading } = this.chimp;
    this.grip = { at, way: V(0, 0, 1), up: V(-0.7 * up * Math.sin(heading), 1, -0.7 * up * Math.cos(heading)).normalize() };
    if (t > 0.9 && !act.drunk) { act.drunk = true; if (this.item) this.item.form = 3; this.sound?.from('bobler', at.toArray(), { level: 0.4, rate: 1.6, reach: 2.5 }); }
    const side = this.at(0.08, 0, 0).sub(this.at(0, 0, 0));
    return { look: t > 2 ? eye : null, nod: up > 0.5 ? V(-0.3 * up, 0, 0) : null, mood: t > 2 ? 'laugh' : 'happy', hands: { L: at.clone().add(side), R: at.clone().sub(side) } };
  }

  // Skvetter av noe som smalt.
  startle(delta, act, eye) {
    const t = act.time;
    const to = act.at ?? eye;
    this.turn(delta, to.x, to.z, 9);
    act.high = t < 0.4 ? 0.28 * Math.sin(Math.PI * t / 0.4) : 0;
    if (!act.said) { act.said = true; this.cry('sjimp-klynk2', 0.8); }
    const back = 1 - smooth(t, 0.9, 1.5);
    return { look: to, mood: back > 0.4 ? 'horror' : 'scared', hands: { L: this.at(0.24, 0.45 + 0.25 * back, 0.24), R: this.at(-0.24, 0.45 + 0.25 * back, 0.24) } };
  }

  // Vinker tilbake til deg.
  wave(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    const up = smooth(act.time, 0, 0.25) * (1 - smooth(act.time, act.length - 0.3, act.length));
    const both = this.id === 1; // Kiki bruker begge armene
    const hand = (s) => this.at(s * (0.3 + 0.13 * Math.sin(act.time * (this.id ? 12 : 7)) * up), 0.45 + 0.52 * up, 0.16);
    if (both) act.high = 0.1 * Math.abs(Math.sin(act.time * 6)) * up;
    return { look: eye, mood: 'happy', roll: -0.1 * up, hands: { R: hand(-1), L: both ? hand(1) : this.at(0.16, 0.3, 0.22) } };
  }

  // Tommelen opp og et nikk.
  nods(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    const up = smooth(act.time, 0.1, 0.4) * (1 - smooth(act.time, act.length - 0.4, act.length));
    return { nod: V(0.22 * Math.max(0, Math.sin(act.time * 7)), 0, 0), mood: 'happy', hands: { R: Object.assign(this.at(-0.2, 0.32 + 0.24 * up, 0.36), { way: V(Math.sin(this.chimp.heading), 0.2, Math.cos(this.chimp.heading)).normalize() }), L: this.at(0.16, 0.3, 0.22) } };
  }

  // Trekker på skuldrene.
  shrug(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 5);
    const up = Math.sin(Math.PI * Math.min(1, act.time / act.length));
    return { look: eye, roll: 0.18 * up, hands: { L: this.at(0.36, 0.42 + 0.14 * up, 0.2), R: this.at(-0.36, 0.42 + 0.14 * up, 0.2) } };
  }

  // Peker på noe og ser tilbake på deg. act.to er stedet.
  point(delta, act, eye) {
    this.turn(delta, act.to.x, act.to.z, 5);
    const from = this.at(-0.12, 0.6, 0.1);
    const jab = 0.03 * Math.max(0, Math.sin(act.time * 9));
    return { look: act.time % 1.6 > 0.9 ? eye : act.to, mood: 'happy', hands: { R: from.addScaledVector(act.to.clone().sub(from).normalize(), 0.48 * this.size + jab) } };
  }

  // Håndhilsenen: hånda i været, og et slag til for hver gang dere er blitt bedre kjent. act.touch(hånda) sier om du slo, act.hit er når det skjedde.
  // act.tease er sant når Bo tuller og trekker hånda unna den første gangen.
  five(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 8);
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
}

Object.assign(Buddy.prototype, FAKTER);

export const seatAt = (n) => { const s = SITS[n]; return { x: s.x, z: s.z, h: s.y, to: s.to }; };
