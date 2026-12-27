// Kopier i vinduene på gressbanen. I husene der noe venter på deg, sitter det en ape i et vindu. Den ser ut som en av vennene dine og roper på hjelp.
// Men den gjør nøyaktig det samme om og om igjen, og klapper du to ganger, klapper den to ganger tilbake. En venn hadde svart med ett.
// Bare ett vindu om gangen, det nærmeste.
import * as THREE from 'three';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import { CELL } from './bane.js';
import { earn } from './laaser.js';
import { gap } from './smaatt.js';
import { wear } from './pynt.js';

const WHO = [2, 1];          // hvem den første og den andre later som de er, se FRIENDS
const VOICE = { 1: 'apeop-kiki', 2: 'apeop-pip' };
const [COMES, GOES] = [30, 36]; // så nær må du være før den dukker opp, og så langt unna før den er borte, i meter
const CALLS = 15;            // så nær sier den ordene
const LOOP = 6.4;            // sekunder før alt begynner på nytt
const [CRY, WORDS] = [0.5, 1.1]; // når i runden den roper, og når ordene kommer
const FLAT = 0.07;           // den er klemt flat mot ruta, for rommet bak er bare et bilde
const HEARS = 13;            // så langt unna hører den at du klapper
const [THINKS, BEAT] = [0.8, 0.45]; // sekunder før den gjentar det du gjorde, og mellom de to klappene
const PANE = 1.28;           // høyden på en rute

const smooth = THREE.MathUtils.smoothstep;
const within = (h, x, z, more = 0) => x > h.x * CELL - more && x < (h.x + h.w) * CELL + more && z > h.y * CELL - more && z < (h.y + h.h) * CELL + more;

export class WindowApes {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, bane: quest.bane, apes: new Map(), said: 0, order: [] });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.game.sound.prepare('klapp-2', ...Object.values(VOICE));
    loadApes().then((file) => { this.file = file; }).catch((error) => console.error(error)); // da er vinduene tomme
  }

  // Den som hører til huset.
  ape(house) {
    if (!this.order.includes(house)) this.order.push(house);
    const id = WHO[this.order.indexOf(house) % WHO.length];
    if (!this.apes.has(id)) {
      const who = FRIENDS[id];
      const chimp = new Chimp(bodyOf(this.file, who), this.game.figureLight, this.group, { x: 0, z: 0, heading: 0, whole: true });
      wear(chimp, who.wears);
      if (who.also) wear(chimp, who.also);
      chimp.root.visible = false;
      this.apes.set(id, { id, chimp, size: who.size });
      this.game.cold = true;
    }
    return this.apes.get(id);
  }

  // Vinduet i første etasje som vender mest mot deg.
  pane(house) {
    const { head } = this.game;
    const to = new THREE.Vector3();
    let best = null;
    for (const p of this.bane.glass ?? []) {
      if (!within(house, p.at.x, p.at.z, 0.5) || p.at.y > this.bane.groundAt(p.at.x, p.at.z) + 2.2) continue;
      const out = new THREE.Vector3().crossVectors(p.across, p.up);
      const facing = out.dot(to.subVectors(head, p.at).setY(0).normalize());
      if (facing > 0.35 && (!best || facing > best.facing)) best = { ...p, out, facing };
    }
    return best;
  }

  // Finner det nærmeste huset. Den blir i det samme vinduet til du er langt unna eller inne.
  choose() {
    const { quest, game: { head } } = this;
    const middle = (h) => ({ x: (h.x + h.w / 2) * CELL, z: (h.y + h.h / 2) * CELL });
    const left = quest.traps;
    if (this.house && left.includes(this.house) && !within(this.house, head.x, head.z) && gap(middle(this.house), head) < GOES) return;
    this.hide();
    const house = left.filter((h) => gap(middle(h), head) < COMES && !within(h, head.x, head.z)).sort((a, b) => gap(middle(a), head) - gap(middle(b), head))[0];
    const pane = house && this.pane(house);
    if (!pane) return;
    const it = this.ape(house);
    Object.assign(this, { house, it, out: pane.out, time: 0, claps: null });
    const { chimp } = it;
    Object.assign(chimp, { x: pane.at.x + 0.035 * pane.out.x, z: pane.at.z + 0.035 * pane.out.z, heading: Math.atan2(pane.out.x, pane.out.z), ground: pane.at.y - PANE / 2 });
    chimp.root.visible = true;
  }

  hide() {
    if (this.it) this.it.chimp.root.visible = false;
    this.house = this.it = null;
  }

  update(delta) {
    if (!this.file) return;
    const { game, quest } = this;
    this.choose();
    const { it } = this;
    if (!it) return;
    const { head } = game;
    const { chimp, size } = it;
    const before = this.time;
    this.time += delta;
    const far = gap(chimp, head);
    const t = this.time % LOOP;
    const at = (when) => before % LOOP <= when && t > when;
    const from = [chimp.x, chimp.ground + 0.7, chimp.z];
    if (quest.claps.twice && far < HEARS) this.claps = { time: 0, done: 0 };
    let hands;
    const hand = (x, y) => (s) => chimp.spot(s * x * size, y * size, 0.3 * FLAT);
    if (this.claps) {
      // Den gjentar det du gjorde, og fortsetter der den slapp.
      const { claps } = this;
      this.time = before;
      claps.time += delta;
      const c = claps.time - THINKS;
      if (claps.done < 2 && c >= claps.done * BEAT) { if (++claps.done === 2) earn('ting'); game.sound.from('klapp-2', from, { level: 1.4, reach: 5 }); }
      const open = c < 0 ? 1 : Math.min(1, Math.abs(c - Math.round(Math.min(c, BEAT) / BEAT) * BEAT) * 5);
      hands = hand(0.05 + 0.2 * open, 0.55);
      if (c > BEAT + 0.7) this.claps = null;
    } else {
      if (at(CRY)) game.sound.from(VOICE[it.id], from, { level: 1.1, reach: 7 }); // alltid helt likt
      if (at(WORDS) && far < CALLS && this.said < 3) { this.said++; game.say('“Help me!”', 1.8); }
      const wave = smooth(t, 0.3, 0.8) * (1 - smooth(t, 3.4, 3.9));
      // Den ene hånda ligger på ruta, og den andre vinker godt ute til siden for hodet.
      hands = (s) => (s > 0 ? hand(0.2 + (0.28 + 0.07 * Math.sin(t * 9)) * wave, 0.32 + 0.36 * wave) : hand(0.2 + 0.06 * wave, 0.32))(s);
    }
    chimp.update(delta, head, { look: chimp.spot(0, 0.7 * size, 3), mood: 'scared', roll: 0.1 * Math.sin((t / LOOP) * 6 * Math.PI), hands: { L: hands(1), R: hands(-1) } });
    chimp.root.scale.set(size * 0.98, size * 0.98, size * FLAT);
  }

  dispose() {
    for (const { chimp } of this.apes.values()) chimp.dispose();
    this.group.removeFromParent();
  }
}
