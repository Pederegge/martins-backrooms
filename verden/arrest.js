// Arrestasjonen i kopiverdenen. Når den siste vennen er ute av cella, får dere juble litt. Så går alarmen, kjempene reiser seg over veggene
// og ser ned på dere, taket rives av, og vaktene stormer inn. Pip finner en luftesjakt som bare han er liten nok til, ser på den, og kommer tilbake og tar deg i hånda.
// Så smekker det lås rundt håndleddene dine, og strålen tar dere én etter én. Straffen er arenaen, og dit blir dere kastet.
import * as THREE from 'three';
import { Beam } from './venner.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { mist, shade } from '../monstre/skygger.js';
import * as look from './flater.js';
import { loadGuards } from './vakter.js';

// Når det skjer, i sekunder etter at den siste ble fri.
const ALARM = 3.2;
const TORN = 4.4;       // taket rives av
const OPENS = 4.1;      // risten foran luftesjakten faller av
const STORM = 4.4;      // vaktene kommer inn
const STAYS = 7.2;      // Pip har bestemt seg, og kommer tilbake til deg
const CUFFS = 9.8;
const TAKEN = 11.2;     // vennene, én etter én
const YOU = 13.2;       // og så deg
const THROWN = 16.4;
const LIFT = 0.85;      // så fort løftes du, i meter i sekundet. Rolig og jevnt, så ingen blir kvalme
const ROSE = 2.6;       // sekunder kjempene bruker på å reise seg
const SIZE = 6.5;
const FAR = 14;         // meter fra deg til kjempene
const HIGH = 0.5;       // midten av kroppen, over gulvet
const DEEP = 18;
const WIDE = 15;        // så langt ut rives taket av, i meter
const AROUND = [0.62, -0.7, 2.7]; // der de står, målt fra veien du ser

const RING = [-1.15, -0.4, 0.4, 1.15]; // der vaktene stiller seg, målt fra veien til døra
const [CLOSE, MARCH] = [3.3, 2.9];     // så nær deg kommer de, og farten, i meter i sekundet
const HOLE = [0.62, 0.6];              // luftesjakten. Bare Pip får plass

const WRIST = 0.12;     // fra håndflaten til håndleddet

const ahead = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep;
const GIANT = './figurer/romvesen-2.glb';
export const prepare = () => { loadGuards().catch(() => {}); return loadFigure(GIANT); }; // hentes når banen åpner, så det ikke hakker når de kommer

export class Arrest {
  // hatch er stedet på veggen der luftesjakten er, og door er der vaktene kommer inn.
  constructor(quest, { hatch = null, door = null } = {}) {
    this.quest = quest;
    this.time = 0;
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.beam = new Beam(this.group, 1.1);
    this.uniforms = { uTime: { value: 0 }, uFloor: { value: 0 } };
    this.skins = { body: shade(this.uniforms, { near: 0.55 }), eyes: shade(this.uniforms, { glow: 1.6 }) };
    this.giants = [];
    this.guards = [];
    Object.assign(this, { hatch, door });
    if (hatch) this.shaft(hatch);
    if (door) loadGuards().then(({ f }) => { if (!this.gone) this.enlist(f); }).catch((error) => { console.error(error); });
    const steel = new THREE.MeshBasicMaterial({ color: '#8dffd2' });
    this.cuffs = { L: null, R: null };
    for (const side of ['L', 'R']) {
      const m = this.cuffs[side] = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 24), steel);
      m.visible = false;
      this.group.add(m);
    }
    prepare().then((file) => { if (!this.gone) this.cast(file); }).catch((error) => { console.error(error); }); // uten kjempene tar strålen dere likevel
  }

  cast(file) {
    for (const _ of AROUND) {
      const figure = new Figure(file, this.quest.game.figureLight, { own: true });
      for (const m of figure.meshes) { m.material.dispose(); m.material = m.name.startsWith('Øyne') ? this.skins.eyes : this.skins.body; }
      figure.root.visible = false;
      figure.root.scale.setScalar(SIZE);
      const back = mist();
      back.visible = false;
      this.group.add(figure.root, back);
      this.giants.push({ figure, back });
    }
  }

  // Et mørkt hull nede ved gulvet, med en rist foran.
  shaft({ x, z }) {
    const [w, h] = HOLE;
    const y = 0.08 + h / 2;
    const steel = look.prop('#565d5f', { light: [0.6, 0.66, 0.68], shine: 0.9 });
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, z + 0.022), new THREE.MeshBasicMaterial({ color: '#020403' }));
    const bar = (a, b, ...at) => new THREE.BoxGeometry(a, b, 0.05).translate(...at);
    const rim = new THREE.Mesh(look.join([bar(w + 0.12, 0.06, x, y + h / 2, z + 0.03), bar(w + 0.12, 0.06, x, y - h / 2, z + 0.03), bar(0.06, h, x - w / 2, y, z + 0.03), bar(0.06, h, x + w / 2, y, z + 0.03)]), steel);
    this.grate = new THREE.Mesh(look.join([...Array.from({ length: 7 }, (_, i) => new THREE.BoxGeometry(w, 0.03, 0.03).translate(0, 0.05 + (i * h) / 6.6, 0)), ...[-1, 0, 1].map((s) => new THREE.BoxGeometry(0.03, h, 0.02).translate((s * w) / 2.1, h / 2, 0))]), steel);
    this.grate.position.set(x, 0.08, z + 0.07);
    this.group.add(hole, rim, this.grate);
  }

  enlist(file) {
    const { game } = this.quest;
    for (const [i, a] of RING.entries()) {
      const figure = new Figure(file, game.figureLight, { own: true });
      figure.uniforms.uSkin.value = 0.6;
      figure.uniforms.uAura?.value.set(0.022, 0.015, 0.013); // så du ser mer enn omrisset av dem i mørket
      figure.root.visible = false;
      this.group.add(figure.root);
      this.guards.push({ figure, a, wait: 0.35 * [1, 0, 2, 3][i], x: this.door.x, z: this.door.z, turn: Math.PI });
    }
  }

  // De løper inn døra og stiller seg i ring rundt dere, med spydene mot dere.
  storm(delta) {
    const { game, bane } = this.quest;
    const { x, z } = this.from;
    const way = Math.atan2(this.door.x - x, this.door.z - z);
    for (const g of this.guards) {
      const { figure } = g;
      if (this.time < STORM + g.wait) continue;
      if (!figure.root.visible) { figure.root.visible = true; figure.play('Jakt', { speed: MARCH / 3.1 }); }
      const goal = { x: x + CLOSE * Math.sin(way + g.a), z: z + CLOSE * Math.cos(way + g.a) };
      const [dx, dz] = [goal.x - g.x, goal.z - g.z];
      const far = Math.hypot(dx, dz);
      const there = far < 0.15 || g.there;
      if (there && !g.there) { g.there = true; figure.play('Stå', { fade: 0.25 }); game.sound.from('metall', [g.x, 1, g.z], { level: 0.7, rate: 1.3, reach: 5 }); }
      const want = there ? Math.atan2(game.head.x - g.x, game.head.z - g.z) : Math.atan2(dx, dz);
      g.turn += Math.atan2(Math.sin(want - g.turn), Math.cos(want - g.turn)) * Math.min(1, delta * 7);
      if (!there) {
        const go = Math.min(far, MARCH * delta);
        g.x += (dx / far) * go;
        g.z += (dz / far) * go;
        g.step = (g.step ?? 0) - delta;
        if (g.step < 0) { g.step = 0.34; game.sound.from('steg', [g.x, 0.2, g.z], { level: 0.9, rate: 0.75, reach: 6 }); }
      }
      figure.root.position.set(g.x, bane.groundAt(g.x, g.z), g.z);
      figure.root.rotation.y = g.turn;
      figure.move(delta);
    }
  }

  // Pip og sjakten, og Bo som stiller seg foran deg.
  pals(delta, x, z) {
    const { game, friends } = this.quest;
    const { hatch } = this;
    if (hatch && this.now(OPENS, delta)) { game.sound.from('metall', [hatch.x, 0.4, hatch.z], { level: 1.6, reach: 6 }); this.tipped = 0.001; }
    if (this.tipped && this.tipped < 1) { this.tipped = Math.min(1, this.tipped + delta * 2.6); this.grate.rotation.x = 1.45 * this.tipped ** 2; if (this.tipped === 1) game.sound.from('metall', [hatch.x, 0.1, hatch.z], { level: 1, rate: 0.7, reach: 5 }); }
    const way = this.from?.way ?? Math.atan2(game.forward.x, game.forward.z);
    const palm = () => game.hands().L?.position ?? new THREE.Vector3(game.head.x, game.head.y - 0.5, game.head.z);
    if (this.time > ALARM + 0.4 && friends) {
      const from = this.guards.length ? { x: this.door.x, y: 1.2, z: this.door.z } : null;
      const facing = from ? Math.atan2(from.x - x, from.z - z) : way;
      const side = Math.atan2(game.forward.x, game.forward.z) + 0.75; // til venstre for deg, der du ser ham
      friends.post = (mate) => {
        if (mate.id === 2 && hatch && this.time > OPENS && this.time < STAYS) return { x: hatch.x, z: hatch.z + 0.55, act: 'peek', more: { at: new THREE.Vector3(hatch.x, 0.35, hatch.z - 0.6) }, speed: 3.6 };
        if (mate.id === 2) return { x: x + 0.95 * Math.sin(side), z: z + 0.95 * Math.cos(side), close: 0.5, act: 'hold', more: { hand: palm }, speed: 3.2 };
        return { x: x + 1.7 * Math.sin(facing), z: z + 1.7 * Math.cos(facing), act: 'shield', more: { from: from ?? { x: x + 9 * Math.sin(way), y: 1.2, z: z + 9 * Math.cos(way) } } };
      };
      const pip = friends.mates.find((m) => m.id === 2);
      if (pip?.act?.name === 'hold' && !this.held) { this.held = true; game.shudder?.(0.45, 250, 'L'); pip.cry('sjimp-klynk2', 1.2); }
    }
  }

  // Skjer dette i dette bildet?
  now(at, delta) { return this.time >= at && this.time - delta < at; }

  update(delta) {
    const { quest: { game, bane, friends } } = this;
    this.time += delta;
    this.uniforms.uTime.value = this.time;
    const { x, z } = game.head;
    const floor = bane.groundAt(x, z);
    if (this.now(ALARM, delta)) {
      this.from = { x, z, way: Math.atan2(game.forward.x, game.forward.z) };
      this.uniforms.uFloor.value = floor;
      game.relock(new Set());
      game.world.setAlarm(true);
      game.sound.once('alarm');
      game.flat?.('dyp', 1);
      game.shudder?.(0.6, 900);
    }
    if (this.time > ALARM) this.rise(delta, floor);
    if (this.now(TORN, delta)) {
      game.world.fittings?.tear({ x, z }, WIDE);
      game.sound.once('ras');
      game.flat?.('uhyre', 0.9);
      game.shudder?.(1, 900);
    }
    if (this.now(CUFFS, delta)) {
      game.trip = { kind: 'holdt', time: 0, speed: 0 }; // herfra kan du bare se
      game.sound.once('metall');
      game.shudder?.(1, 300);
      game.say('Under arrest!', 3);
    }
    this.hold();
    if (this.time < CUFFS) this.pals(delta, x, z);
    if (this.time > STORM) this.storm(delta);
    if (this.now(TAKEN, delta)) {
      game.sound.once('straale');
      game.sound.once('loft');
      friends?.snatch(0.5);
    }
    if (this.time > YOU) {
      if (this.now(YOU, delta)) { game.sound.once('straale'); game.say('Your punishment:\nthe arena', 3.5); }
      this.beam.set(0.45 * Math.min(1, (this.time - YOU) * 2.5), x, floor, z);
      if (this.time < THROWN) {
        game.low += LIFT * smooth(this.time, YOU + 0.4, YOU + 1.2) * delta;
        game.body.position.y = game.low;
      }
    }
    if (this.time > THROWN && !(game.trip?.target)) game.startTrip('kart', { to: 'arena', thrown: true });
  }

  rise(delta, floor) {
    const { head } = this.quest.game;
    this.giants.forEach(({ figure, back }, i) => {
      const { root } = figure;
      const up = smooth(this.time - ALARM - 0.35 * i, 0, ROSE);
      const a = this.from.way + AROUND[i];
      const [x, z] = [this.from.x + Math.sin(a) * (FAR + 2 * i), this.from.z + Math.cos(a) * (FAR + 2 * i)];
      root.visible = back.visible = true;
      root.position.set(x, floor + HIGH - DEEP * (1 - up) + 0.25 * Math.sin(this.time * 0.6 + i * 2), z);
      root.rotation.set(0.45 + 0.12 * smooth(this.time, CUFFS, YOU), Math.atan2(head.x - x, head.z - z), 0.05 * Math.sin(this.time * 0.4 + i), 'YXZ'); // de bøyer seg inn over veggen
      figure.play('Stå', { speed: 0.35 });
      figure.move(delta);
      back.position.set(x + Math.sin(a) * 8, floor + 9, z + Math.cos(a) * 8);
      back.scale.set(34, 32, 1);
      back.lookAt(head.x, floor + 9, head.z);
      back.material.uniforms.uShow.value = up;
      back.material.uniforms.uTime.value = this.time;
    });
  }

  // Låsene sitter på håndleddene.
  hold() {
    if (this.time < CUFFS) return;
    const hands = this.quest.game.hands();
    const snap = 1 + 1.6 * (1 - smooth(this.time, CUFFS, CUFFS + 0.18));
    for (const [side, m] of Object.entries(this.cuffs)) {
      const h = hands[side];
      m.visible = Boolean(h);
      if (!h) continue;
      m.position.copy(h.position).addScaledVector(h.direction, -WRIST);
      m.lookAt(ahead.copy(m.position).add(h.direction));
      m.scale.setScalar(snap);
    }
  }

  dispose() {
    this.gone = true;
    for (const { figure } of this.guards) figure.dispose();
    for (const { figure, back: b } of this.giants) { figure.dispose(); b.geometry.dispose(); b.material.dispose(); }
    for (const m of Object.values(this.skins)) m.dispose();
    for (const m of Object.values(this.cuffs)) { m.geometry.dispose(); m.material.dispose(); }
    this.beam.dispose();
    this.group.removeFromParent();
  }
}
