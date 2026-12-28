// Pip hacker datamaskinen ved portalen, og du holder vaktene unna. De kommer ut av porten lengst borte, løper bortover stranden og vil ha ham vekk fra tastene.
// Pip har bygget en nøttesprøyte som ligger ved pulten, se maskingevaer.js. Kokosnøtter virker også.
// Når de fram til ham, står hackingen stille et øyeblikk, men det han har klart, mister han aldri. Det koster ikke liv.
// Når han er inne, tar filmen i peilefilm.js over.
import * as THREE from 'three';
import * as look from './flater.js';
import { note } from './funn.js';
import { nut } from './kokos.js';
import { Gatling, PEA, whole } from './maskingevaer.js';
import { rules } from './nivaa.js';
import { keepsake } from './pynt.js';
import { talk } from './venneprat.js';
import { Pile, grit } from './ruinlys.js';
import { gap } from './smaatt.js';
import { GUARD, Guard, loadGuards } from './vakter.js';

const LONG = 32;           // sekunder han trenger når ingen forstyrrer
const COMES = [0.2, 1, 1.9, 7, 7.7, 8.6, 14, 14.6, 15.4, 20, 20.7, 21.5, 24]; // når hver av dem kommer, i sekunder han har jobbet
const CREW = 5;            // så mange er det av dem
const HURRY = 1.25;        // de løper litt fortere enn vaktene ellers, for veien er lang
const GUN = { x: -1.7, z: -1.1, near: 1.05, hand: 0.42 }; // hvor nøttesprøyta ligger, målt fra pulten, og så nær må du være for å ta den
const PEAS = { many: 40, speed: 26, far: 14, hits: 4, wide: 0.72, stops: 0.22 }; // nøttene i lufta, farten, hvor langt de går, hvor mange en vakt tåler, og så lenge stopper hver av dem den
const [BACK, PAST] = [3.6, 1.3]; // så langt bak porten begynner de, og så langt på denne siden er de gjennom, i meter
const YOURS = 3.4;         // står du så nær en vakt, går den på deg i stedet
const CUT = 3.2;           // så lenge er han satt ut når de når ham
const RESTS = 6;           // og så lenge etterpå får han være i fred
const NUTS = [[1.9, -1.7], [2.4, -2.5], [-1.6, -2.1], [-2.3, -1.5], [0.4, -2.9]]; // kokosnøtter rundt pulten
const NEARS = 5;           // så nær deg eller Pip går den rett på
const PATIENCE = 7;        // så lenge ventes det på at han kommer fram til pulten
const SAYS = [[0.02, 'I fixed their old radio!', 'jubel'], [0.34, 'Password... 1234?', 'undring'], [0.6, 'It WAS 1234!', 'jubel'], [0.86, 'In! I am a genius.', 'kom']];

const spot = new THREE.Matrix4();

export class Siege {
  // island er kapittelet, line er strekningen med porten de kommer gjennom, og done kalles når han er inne.
  constructor(island, line, done) {
    const { game, bane, console: desk, friends, throwing } = island;
    Object.assign(this, { island, game, bane, desk, friends, done, work: 0, cut: 0, waited: 0, sent: 0, said: 0, hurt: 0, crew: [] });
    [this.pip] = friends.mates;
    const [a, b] = [...line.gaps].sort((p, q) => Math.abs((q[0] + q[1]) / 2 - desk.at.x) - Math.abs((p[0] + p[1]) / 2 - desk.at.x))[0]; // den lengst borte, så du har tid og plass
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
    this.arm();
    note('minne-radio');
    friends.stay = null;
    friends.post = () => ({ x: desk.at.x - 0.62, z: desk.at.z, act: 'unpick', more: { at: desk.at.clone().setY(desk.at.y + 0.8), faces: desk.at }, speed: 3.4 });
    game.sound.prepare?.('holo', 'horn', 'knapp', 'kroppsfall');
    loadGuards().then((file) => {
      if (this.gone) return;
      for (let i = 0; i < CREW; i++) {
        const x = this.gate.x + ((i % 3) - 1) * 0.9;
        const z = line.z - BACK;
        const g = new Guard(file, game, bane, this.group, { x, y: bane.groundAt(x, z), z }, { round: 0 });
        Object.assign(g, { hungry: true, state: 'borte' });
        g.root.visible = false;
        this.crew.push(g);
      }
      game.cold = true;
    }).catch(console.error);
  }

  // Nøttesprøyta ligger på en kasse ved pulten til du tar den. Nøttene den skyter, er alle i ett.
  arm() {
    const { game, desk, group, bane, island: { world } } = this;
    const [x, z] = [desk.at.x + GUN.x, desk.at.z + GUN.z];
    const y = bane.groundAt(x, z);
    const pile = new Pile();
    whole(pile);
    this.look = grit(world.mats.boards.uniforms.uMap.value, { pale: 0.95, bright: 2.6, side: THREE.FrontSide }); // samme trevirke som ellers på øya, men lysere
    this.lying = pile.mesh(this.look);
    this.lying.position.set(x, y + 0.5, z);
    this.lying.rotation.set(0.12, Math.PI / 2 - 0.5, 0);
    const box = new Pile();
    box.box([x, y + 0.2, z], [0.42, 0.42, 0.75], { tint: [0.8, 0.6, 0.42], skew: 0.05, seed: 3 });
    this.halo = look.billboards([{ place: [x, y + 0.6, z, 0], size: [2.2, 1.9], tint: [0.8, 0.48, 0.1, 0] }], look.halo());
    group.add(this.lying, box.mesh(world.mats.boards), this.halo);
    this.peas = [];
    this.flock = new THREE.InstancedMesh(nut(), look.prop('#8a5a26', { light: [0.8, 0.74, 0.62], shine: 0.3 }), PEAS.many);
    this.flock.frustumCulled = false;
    this.flock.count = 0;
    group.add(this.flock);
    // Den går aldri tom her. Det er varmen som sier når du må vente.
    this.gat = new Gatling({
      game, group, me: { gatling: 1 }, law: { carry: { gatling: { most: 1 } } }, match: { spend: () => true }, puffs: world.puffs,
      wall: () => false, fire: (from, way) => { if (this.peas.length < PEAS.many) this.peas.push({ at: from.clone(), way: way.clone(), gone: 0 }); },
    }, this.look);
  }

  // Tar du den, sitter den i høyre hånd til Pip er ferdig.
  grabs() {
    const { game, lying, gat } = this;
    if (gat.owned) return;
    const at = lying.position;
    const near = Math.hypot(at.x - game.head.x, at.z - game.head.z) < GUN.near || Object.values(game.hands()).some((h) => h.position.distanceTo(at) < GUN.hand);
    if (!near || this.island.throwing.held.R) return;
    lying.visible = this.halo.visible = false;
    gat.put(true);
    this.island.throwing.busy = 'R';
    game.shudder(0.8, 160, 'R');
    game.say(game.inVR ? 'Turn the crank\nwith your left hand!' : 'Hold click to shoot!', 4);
  }

  // Nøttene i lufta. En vakt som blir truffet, stopper et øyeblikk, og etter noen treff går den i bakken.
  fly(delta) {
    const { game, peas, flock, bane } = this;
    for (const p of [...peas]) {
      const from = p.at.clone();
      p.at.addScaledVector(p.way, PEAS.speed * delta);
      p.gone += PEAS.speed * delta;
      const line = p.at.clone().sub(from);
      const hit = this.crew.find((g) => {
        if (!g.up) return false;
        const k = THREE.MathUtils.clamp(g.position.clone().sub(from).dot(line) / Math.max(1e-6, line.lengthSq()), 0, 1);
        const at = from.clone().addScaledVector(line, k);
        return Math.hypot(at.x - g.x, at.z - g.z) < PEAS.wide && Math.abs(at.y - g.position.y) < 1.25;
      });
      if (hit) this.struck(hit, p);
      const low = p.at.y < bane.groundAt(p.at.x, p.at.z) + 0.03;
      if (low && !hit) this.island.world.puffs.puff(p.at.x, p.at.y + 0.05, p.at.z, 0.25, 0.5, 0, 0.5, 0);
      if (hit || low || p.gone > PEAS.far) peas.splice(peas.indexOf(p), 1);
    }
    flock.count = peas.length;
    for (const [i, p] of peas.entries()) flock.setMatrixAt(i, spot.makeScale(PEA * 6, PEA * 6, PEA * 6).setPosition(p.at));
    flock.instanceMatrix.needsUpdate = true;
  }

  struck(g, p) {
    const { game } = this;
    g.dents = (g.dents ?? 0) + 1;
    g.stops = PEAS.stops;
    game.spark?.(p.at, 5);
    game.sound.from('stot', p.at.toArray(), { level: 0.5, rate: 1.5 + 0.3 * Math.random(), reach: 7 });
    game.struck?.(PEAS.hits - g.dents, PEAS.hits);
    if (g.dents >= PEAS.hits) g.hit({ x: p.way.x * 9, z: p.way.z * 9 });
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
      if (!this.told && this.work > 1.2) { this.told = true; if (!this.gat.owned) game.say('Take the nut gun!\nProtect Pip!', 4); }
      if (this.work > (COMES[this.sent] ?? Infinity)) this.send();
    }
    desk.show(this.working ? { title: this.cut ? 'STOPPED' : 'HACKING', done: Math.min(1, this.work / LONG), cut: this.cut > 0 } : {});
    this.grabs();
    this.fly(delta);
    for (const g of this.crew) this.move(delta, g);
    if (this.work < LONG) return;
    this.over = true;
    this.done();
  }

  // En til løper gjennom porten. Er alle opptatt, venter den.
  send() {
    const { game } = this;
    const g = this.crew.find((o) => o.state === 'borte');
    if (!g) return;
    if (this.sent % 2 === 0) game.sound.from('horn', [this.gate.x, 2, this.gate.z - 6], { level: 0.9, reach: 14 });
    this.sent++;
    g.reset();
    Object.assign(g, { state: 'jager', heading: 0, dents: 0, stops: 0, step: null });
    g.figure.play('Jakt', { speed: 0.8 });
    this.island.aims();
  }

  move(delta, g) {
    const { game, pip, gate } = this;
    if (g.state === 'borte') return;
    const quick = delta * rules().fierce * HURRY;
    if (g.up && g.stops > 0) { g.stops -= delta; g.place(delta); return; } // den fikk en nøtt i brystet
    if (g.up && g.z < gate.z - 0.3) { g.time += delta; g.go(quick, gate, GUARD.run); g.place(delta); return; } // gjennom porten først
    // Bortover stranden går den rundt trærne og kassene.
    if (g.up && g.state === 'jager' && gap(g, pip) > NEARS && gap(g, game.head) > NEARS) {
      const { ways } = this.island;
      g.time += delta;
      g.asks = (g.asks ?? 0) - delta;
      if (g.asks < 0 || !g.step || gap(g, g.step) < 0.2) { g.asks = 0.3; g.field = ways.to(pip.x, pip.z, g.field); g.step = ways.next(g, pip, g.field); }
      g.go(quick, g.step, GUARD.run);
      g.sign.material.uniforms.uRed.value = g.sign.material.uniforms.uMuch.value = 1;
      g.place(delta);
      return;
    }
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
    this.gat.put(false);
    this.gat.dispose();
    throwing.busy = null;
    this.flock.dispose();
    this.look.dispose();
    for (const p of this.nuts) throwing.spots.splice(throwing.spots.indexOf(p), 1);
    friends.post = null;
    this.group.removeFromParent(); // kokosnøttene deler form med de andre på øya
  }
}
