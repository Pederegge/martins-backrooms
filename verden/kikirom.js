// Rommet der Kiki sitter fanget. Bo vet hvor hun er: han løper dit, slår ned ståldøra og roper på deg. Hun hører dere og roper om hjelp,
// og når du kommer fram til glasset, blir hun helt vill av glede. Prøver du å slippe henne ut, går alarmen, strålen tar henne, og dere tre er omringet, se arrest.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL, HEIGHT } from './bane.js';
import { FRIENDS, Mate } from './apeliv.js';
import { Arrest } from './arrest.js';
import { plate, pressed } from './plate.js';
import { gap } from './smaatt.js';
import { Beam } from './venner.js';
import { talk } from './venneprat.js';

export const CELLS = [[5, 2]];                        // cella hennes
export const ROOM = [3, 3, 6, 7];                     // rommet foran den
export const HALL = [9, 6, 2, 1];                     // gangen fra det siste rommet
export const NOOK = [4, 10, 1, 1];                    // der halvparten av vaktene står og venter
const DOOR = ['v', 11, 6, 1];
const HATCH = ['h', 4, 10, 1];
const GLASS = ['h', 5, 3, 1];
const AT = { x: 22, z: 13 };                          // midten av ståldøra
const SMASHES = { x: 22.95, z: 13 };                  // der Bo står og slår
const WAITS = { x: 13.6, z: 8.6 };                    // og der han venter på deg etterpå
const PIPS = { x: 9.2, z: 8.2 };
const BEAT = 0.9;                                     // sekunder mellom slagene
const [HITS, HEARD] = [3, 7.5];                       // så mange slag tåler døra, og så nær må du være før det siste
const CALLS = [['Hey! Anyone?', 'hjelp'], ['HELP! In here!', 'hjelp'], ['Hurry up, slowpoke!', 'hjelp']];
const [OFTEN, SEES] = [4.6, 7];                       // sekunder mellom ropene, og så nær du må være før hun ser deg
// Når hun har sett deg: sekundet, hva hun sier, og hva hun gjør.
const GLAD = [[0, 'Took you long enough!', 'jubel', 'hop'], [2.5, 'I was almost out!', 'jubel', 'clap'], [5.2, 'Now get me out!', 'kom', 'warn']];
const READY = 6.4;                                    // så snakker Mango, og platen lyser
const TAKES = 3.4;                                    // sekunder strålen bruker på henne

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

export class KikiRoom {
  // copies er banen, se kopiene.js.
  constructor(copies) {
    const { game, quest } = copies;
    Object.assign(this, { copies, game, quest, step: 'stengt', time: 0, calls: 0, wait: 1, up: 0 });
    this.group = new THREE.Group();
    this.room = new THREE.Group();
    copies.group.add(this.group);
    this.group.add(this.room);
    for (const line of [DOOR, HATCH, GLASS]) copies.edge(line, true);
    // Døra: tung, med nagler og et lite vindu det lyser rødt i.
    const box = (w, h, d, ...at) => new THREE.BoxGeometry(w, h, d).translate(...at);
    const steel = look.prop('#5b6366', { light: [0.6, 0.66, 0.68], shine: 0.9 });
    this.door = new THREE.Group();
    const slab = new THREE.Mesh(look.join([box(0.14, HEIGHT, 1.98, 0, HEIGHT / 2, 0), ...[0.25, 1.05, 2.5].flatMap((y) => [box(0.24, 0.14, 1.98, 0, y, 0)]), ...[-0.85, 0.85].map((z) => box(0.24, HEIGHT, 0.12, 0, HEIGHT / 2, z))]), steel);
    const slit = new THREE.Mesh(box(0.26, 0.16, 0.7, 0, 1.75, 0), new THREE.MeshBasicMaterial({ color: '#ff4a2c' }));
    this.door.add(slab, slit);
    this.door.position.set(AT.x, 0, AT.z);
    this.group.add(this.door);
    this.hatch = new THREE.Mesh(look.join([box(1.98, HEIGHT, 0.12, 0, HEIGHT / 2, 0), ...[0.5, 1.4, 2.3].map((y) => box(1.98, 0.1, 0.2, 0, y, 0))]), steel);
    this.hatch.position.set((HATCH[1] + 0.5) * CELL, 0, HATCH[2] * CELL);
    this.room.add(this.hatch);
    // Cella hennes, med en rød lampe som blinker.
    this.glass = look.field([1, 0.45, 0.7], 0.12);
    this.pane = new THREE.Mesh(new THREE.PlaneGeometry(CELL, HEIGHT), this.glass);
    this.middle = V((GLASS[1] + 0.5) * CELL, 0, (GLASS[2] - 0.5) * CELL);
    this.pane.position.set(this.middle.x, HEIGHT / 2, GLASS[2] * CELL);
    const at = V((GLASS[1] + 1) * CELL + 0.45, 0.82, GLASS[2] * CELL + 0.04);
    this.button = { at, held: 0, wide: 0.5, ...plate(at, 0) };
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10).translate(this.middle.x, 2.55, GLASS[2] * CELL + 0.1), new THREE.MeshBasicMaterial({ color: '#ff3a20' }));
    this.room.add(this.pane, this.button.group, this.lamp);
    this.beam = new Beam(this.group, 0.8);
    this.room.visible = false;
  }

  // Apene er hentet.
  fill(file) {
    const { x, z } = this.middle;
    this.kiki = new Mate(file, this.game.figureLight, this.room, { home: { x, z, r: 0 }, pals: [], ground: () => this.up, free: () => false }, { x, z, who: FRIENDS[1], heading: 0, sound: this.game.sound });
    this.kiki.chimp.worn.visible = false; // blomsten har hun mistet på veien
    this.kiki.call = Infinity; // hun roper når vi vil
  }

  // Det du skal bort til nå. Mango flyr dit.
  get goal() {
    if (this.step === 'dit' || this.step === 'slår') return V(SMASHES.x + 1, 1, SMASHES.z);
    return this.step === 'klar' ? this.button.at : V(this.middle.x, 1, this.middle.z + 1.6);
  }

  get lines() { return this.step === 'klar' ? ['Get Kiki', 'out'] : ['Find', 'Kiki']; }

  // Bo er fri og vet veien.
  begin() {
    this.game.sound.prepare('stalslag', 'stalbrak');
    this.go('dit');
    this.bo = this.copies.friends.mates.find((m) => m.id === 0);
    talk(this.game, this.bo, 'I know where Kiki is', 'kom');
    this.copies.friends.post = (mate) => this.wish(mate);
    this.quest.help.show();
  }

  go(step) { Object.assign(this, { step, time: 0 }); }

  wish(mate) {
    const bo = mate.id === 0;
    if (this.step === 'dit') return bo ? { ...SMASHES, speed: 3.4, act: 'sit' } : null;
    if (this.step === 'slår') return bo ? { ...SMASHES, act: 'smash', more: { at: V(AT.x, 1, AT.z), beat: BEAT } } : null;
    if (bo) return { ...WAITS, speed: 3.6, act: gap(this.game.head, WAITS) > 6 ? 'hop' : 'sit' };
    return this.met ? { ...PIPS, speed: 3.6, act: 'sit' } : null;
  }

  update(delta) {
    const { game, copies, kiki } = this;
    const { head } = game;
    const before = this.time;
    const t = this.time += delta;
    const now = (when) => before <= when && t > when;
    this.room.visible = this.step !== 'stengt' && this.step !== 'dit' && head.x < 34 && head.z < 26;
    this.lamp.material.color.setRGB(0.35 + 0.65 * Math.max(0, Math.sin(copies.time * 5)), 0.04, 0.02);
    if (this.step === 'stengt') return;
    if (this.fell !== undefined && this.fell < 1) this.topple(delta);
    if (this.step === 'dit') {
      const there = this.bo && gap(this.bo, SMASHES) < 0.8;
      if (now(3.2)) talk(game, this.bo, 'Follow me!', 'kom');
      if (there && !this.waited) { this.waited = true; talk(game, this.bo, 'She is in there.', 'undring'); }
      if ((there && gap(head, AT) < HEARD) || t > 25) this.go('slår');
      return;
    }
    if (this.step === 'slår') {
      for (let i = 1; i <= HITS; i++) if (now(i * BEAT - 0.25)) this.hit(i);
      if (now(1.3)) this.shout(0, V(AT.x - 2, 1, AT.z));
      return;
    }
    if (!kiki) return;
    if (this.taken) { this.lose(delta, this.taken += delta); return; }
    const near = gap(head, this.middle) < SEES && head.x < 18;
    if (!this.met) {
      kiki.update(delta, head, { x: kiki.x, z: kiki.z, act: 'warn' });
      this.wait -= delta;
      if (this.wait < 0) { this.wait = OFTEN; this.shout(1 + (this.calls++ % 2)); }
      if (near) { this.met = true; this.go('møter'); }
      return;
    }
    // Hun hopper, klapper og ler.
    for (const [when, text, what, act] of GLAD) if (this.step === 'møter' && (now(when) || (!when && !before))) { talk(game, kiki, text, what); this.act = act; kiki.leave(); }
    if (this.step === 'møter' && now(1.3)) game.sound.from('venn-kiki-latter1', kiki.at(0, 0.8, 0).toArray(), { level: 1.2, reach: 5 });
    if (this.step === 'møter' && now(3.6)) copies.friends.mates.find((m) => m.id === 2)?.begin('hop', { length: 1.6 });
    if (this.step === 'møter' && t > READY) { this.go('klar'); game.say(game.inVR ? 'Hold the plate.\nGet her out!' : 'Look at the plate.\nHold E!', 4); }
    kiki.update(delta, head, { x: kiki.x, z: kiki.z, act: this.act, more: this.act === 'clap' ? { times: 6 } : {} });
    if (this.step === 'klar' && pressed(delta, game, this.button, game.hands())) this.alarm();
  }

  // Hun roper. Før du ser henne, kommer det gjennom veggen.
  shout(i, from = null) {
    const { kiki, game } = this;
    const [text, what] = CALLS[i];
    game.sound.from('apeop-kiki', (from ?? V(this.middle.x, 1, this.middle.z)).toArray(), { level: 1.5, reach: 9 });
    if (kiki && this.room.visible && !from && gap(game.head, kiki) < 13) talk(game, kiki, text, what);
    else game.say(`“${text}”`, 2.2);
  }

  hit(i) {
    const { game } = this;
    game.sound.from('stalslag', [AT.x, 1, AT.z], { level: 2, rate: 0.85 + 0.07 * i, reach: 9 });
    game.shudder(0.3 + 0.2 * i, 160);
    game.spark(V(AT.x + 0.15, 1.1, AT.z), 14);
    this.door.rotation.z = 0.04 * i;
    if (i < HITS) return;
    this.fell = 0;
    this.copies.edge(DOOR, false);
    this.copies.friends.refresh();
    this.go('inn');
    talk(game, this.bo, 'Kiki! We are coming!', 'jubel');
  }

  // Døra velter inn i gangen.
  topple(delta) {
    this.fell = Math.min(1, this.fell + delta * 1.7);
    this.door.rotation.z = 0.12 + (Math.PI / 2 - 0.12) * this.fell ** 2;
    if (this.fell < 1) return;
    this.door.position.y = 0.06;
    this.game.sound.from('stalbrak', [AT.x - 1.2, 0.2, AT.z], { level: 2.4, reach: 12 });
    this.game.shudder(0.9, 220);
  }

  // Glasset er åpent et øyeblikk, og så kommer strålen.
  alarm() {
    const { game, copies, kiki } = this;
    this.taken = 0.001;
    this.pane.visible = false;
    this.button.front.material.color.setScalar(0.18);
    this.button.bar.visible = false;
    this.hatch.visible = false;
    copies.edge(HATCH, false);
    copies.friends.refresh();
    kiki.leave();
    game.say("It's a trap!", 2);
    for (const name of ['straale', 'loft']) game.sound.from(name, [kiki.x, 1.5, kiki.z], { level: 1.5, reach: 8 });
    game.sound.from('stalslag', this.hatch.position.toArray(), { level: 1.8, rate: 0.6, reach: 8 });
    talk(game, kiki, 'No! Not again!', 'hjelp');
    const { bane } = copies;
    copies.taken = new Arrest(this.quest, {
      doors: [
        { x: 9, z: 21, to: { x: 9, z: 18.8 }, wait: 0, around: [-2.1, -1.05, 0] },
        { x: 21, z: 13, to: { x: 16.6, z: 13 }, wait: 0.3, around: [3, 2.1, 1.05] },
      ],
      free: (x, z) => bane.isInside(x, z) && z > 6.5 && x > 6.5 && x < 17.5 && z < 19.5,
    });
  }

  // Strålen drar henne opp mens hun rekker hendene mot deg.
  lose(delta, t) {
    const { game, kiki } = this;
    if (!kiki.chimp.root.visible) return;
    this.up = 0.3 * smooth(t, 0, 0.8) + 2.4 * smooth(t, 1.6, TAKES) ** 2;
    kiki.chimp.ground = this.up;
    kiki.update(delta, game.head, { x: kiki.x, z: kiki.z, act: 'reach', more: { to: game.head, length: Infinity } });
    kiki.chimp.root.scale.setScalar(kiki.size * Math.max(0.01, 1 - smooth(t, TAKES - 0.7, TAKES)));
    this.beam.set(Math.min(1, t * 4) * Math.min(1, Math.max(0, TAKES + 0.4 - t) * 3), kiki.x, 0, kiki.z);
    if (t > TAKES + 0.4) { kiki.chimp.root.visible = false; this.beam.set(0); }
  }

  dispose() { this.kiki?.dispose(); this.beam.dispose(); }
}
