// Pip hacker datamaskinen ved portalen, og du holder vaktene unna. De kommer gjennom den nederste porten og vil ha ham vekk fra tastene.
// Når de fram til ham, står hackingen stille et øyeblikk, men det han har klart, mister han aldri. Det koster ikke liv.
// Når han er inne, tar filmen i peilefilm.js over.
import * as THREE from 'three';
import { note } from './funn.js';
import { rules } from './nivaa.js';
import { keepsake } from './pynt.js';
import { talk } from './venneprat.js';
import { gap } from './smaatt.js';
import { GUARD, Guard, loadGuards } from './vakter.js';

const LONG = 26;           // sekunder han trenger når ingen forstyrrer
const COMES = [0.5, 2, 8.5, 10, 16, 17.5, 22]; // når hver av dem kommer, i sekunder han har jobbet
const [BACK, PAST] = [3.6, 1.3]; // så langt bak porten begynner de, og så langt på denne siden er de gjennom, i meter
const YOURS = 3.4;         // står du så nær en vakt, går den på deg i stedet
const CUT = 3.2;           // så lenge er han satt ut når de når ham
const RESTS = 6;           // og så lenge etterpå får han være i fred
const NUTS = [[1.9, -1.7], [2.4, -2.5], [-1.6, -2.1], [-2.3, -1.5], [0.4, -2.9]]; // kokosnøtter rundt pulten
const PATIENCE = 7;        // så lenge ventes det på at han kommer fram til pulten
const SAYS = [[0.02, 'I fixed their old radio!', 'jubel'], [0.34, 'Almost... no. Wait.', 'undring'], [0.6, 'I found something!', 'jubel'], [0.86, 'Nearly in!', 'kom']];

export class Siege {
  // island er kapittelet, line er strekningen med porten de kommer gjennom, og done kalles når han er inne.
  constructor(island, line, done) {
    const { game, bane, console: desk, friends, throwing } = island;
    Object.assign(this, { island, game, bane, desk, friends, done, work: 0, cut: 0, waited: 0, sent: 0, said: 0, hurt: 0, crew: [] });
    [this.pip] = friends.mates;
    const [a, b] = [...line.gaps].sort((p, q) => Math.abs((p[0] + p[1]) / 2 - desk.at.x) - Math.abs((q[0] + q[1]) / 2 - desk.at.x))[0];
    this.gate = { x: (a + b) / 2, z: line.z + PAST };
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    const at = (x, z) => new THREE.Vector3(x, bane.groundAt(x, z), z);
    this.nuts = NUTS.map(([dx, dz]) => at(desk.at.x + dx, desk.at.z + dz)).filter((p) => bane.clearAt(p.x, p.z, 0.2)).map((p) => p.setY(p.y + 0.09));
    for (const p of this.nuts) { const m = throwing.make(); m.position.copy(p); this.group.add(m); }
    throwing.spots.push(...this.nuts);
    this.radio = keepsake('radio', 0.7);
    this.radio.position.set(desk.at.x - 0.1, desk.at.y + 0.69, desk.at.z + 0.38);
    this.radio.rotation.y = -Math.PI / 2;
    this.radio.scale.setScalar(0.7);
    this.group.add(this.radio);
    note('minne-radio');
    friends.stay = null;
    friends.post = () => ({ x: desk.at.x - 0.62, z: desk.at.z, act: 'unpick', more: { at: desk.at.clone().setY(desk.at.y + 0.8), faces: desk.at }, speed: 3.4 });
    game.sound.prepare?.('holo', 'horn', 'knapp', 'kroppsfall');
    loadGuards().then((file) => {
      if (this.gone) return;
      for (let i = 0; i < 3; i++) {
        const x = this.gate.x + (i - 1) * 0.9;
        const z = line.z - BACK;
        const g = new Guard(file, game, bane, this.group, { x, y: bane.groundAt(x, z), z }, { round: 0 });
        Object.assign(g, { hungry: true, state: 'borte' });
        g.root.visible = false;
        this.crew.push(g);
      }
      game.cold = true;
    }).catch(console.error);
  }

  // De du kan treffe nå.
  get targets() { return this.crew.filter((g) => g.up); }

  get lines() { return this.working ? ['Pip hacks', `${Math.floor((100 * this.work) / LONG)}%`] : ['Protect', 'Pip']; }

  update(delta) {
    const { game, desk, pip } = this;
    if (this.over) return;
    this.waited += delta;
    this.working ||= pip.act?.name === 'unpick' || this.waited > PATIENCE;
    this.cut = Math.max(0, this.cut - delta);
    this.hurt = Math.max(0, this.hurt - delta);
    this.rest = Math.max(0, (this.rest ?? 0) - delta);
    if (this.working && !this.cut) {
      this.work += delta;
      this.tick = (this.tick ?? 0) - delta;
      if (this.tick < 0) { this.tick = 0.1 + 0.12 * Math.random(); game.sound.from('knapp', desk.at.toArray(), { level: 0.35, rate: 1.2 + 0.3 * Math.random(), reach: 4 }); }
      const next = SAYS[this.said];
      if (next && this.work / LONG > next[0]) { this.said++; talk(game, pip, next[1], next[2]); }
      if (!this.told && this.work > 2.6) { this.told = true; game.say(game.inVR ? 'Throw coconuts!\nProtect Pip!' : 'Click to throw coconuts!\nProtect Pip!', 4.5); }
      if (this.work > (COMES[this.sent] ?? Infinity)) this.send();
    }
    desk.show(this.working ? { title: this.cut ? 'STOPPED' : 'HACKING', done: Math.min(1, this.work / LONG), cut: this.cut > 0 } : {});
    for (const g of this.crew) this.move(delta, g);
    if (this.work < LONG) return;
    this.over = true;
    this.done();
  }

  // En til løper gjennom porten. Er alle tre opptatt, venter den.
  send() {
    const { game } = this;
    const g = this.crew.find((o) => o.state === 'borte');
    if (!g) return;
    if (this.sent % 2 === 0) game.sound.from('horn', [this.gate.x, 2, this.gate.z - 6], { level: 0.9, reach: 14 });
    this.sent++;
    g.reset();
    g.state = 'jager';
    g.heading = 0;
    g.figure.play('Jakt', { speed: 0.65 });
    this.island.aims();
  }

  move(delta, g) {
    const { game, pip, gate } = this;
    if (g.state === 'borte') return;
    const quick = delta * rules().fierce;
    if (g.up && g.z < gate.z - 0.3) { g.time += delta; g.go(quick, gate, GUARD.run); g.place(delta); return; } // gjennom porten først
    const you = gap(g, game.head) < YOURS && !this.hurt;
    const goal = you ? game.head : { x: pip.x, y: pip.chimp.ground + 1.2, z: pip.z };
    if (g.update(quick, goal) !== 'tatt') return;
    // De skubber bare. Vakta står og brøler etterpå, så du rekker å ta den.
    g.state = 'brøl';
    g.time = -1;
    if (you) {
      this.hurt = 3;
      game.shudder?.(1, 300);
      game.flat('sjokk', 0.6);
      return;
    }
    if (this.rest > 0) return;
    this.cut = CUT;
    this.rest = CUT + RESTS;
    game.sound.from('kroppsfall', [pip.x, 0.5, pip.z], { level: 1.1, reach: 6 });
    talk(game, pip, 'Get them away!', 'redd');
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    const { friends, island: { throwing } } = this;
    for (const g of this.crew) g.dispose();
    for (const p of this.nuts) throwing.spots.splice(throwing.spots.indexOf(p), 1);
    friends.post = null;
    this.group.removeFromParent(); // kokosnøttene deler form med de andre på øya
  }
}
