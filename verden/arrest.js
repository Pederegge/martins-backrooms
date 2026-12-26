// Arrestasjonen i kopiverdenen. Når den siste vennen er ute av cella, får dere juble litt. Så går alarmen, kjempene reiser seg over veggene
// og ser ned på dere, taket rives av, det smekker lås rundt håndleddene dine, og strålen tar dere én etter én. Straffen er arenaen, og dit blir dere kastet.
import * as THREE from 'three';
import { Beam } from './venner.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { mist, shade } from '../monstre/skygger.js';

// Når det skjer, i sekunder etter at den siste ble fri.
const ALARM = 3.2;
const TORN = 4.4;       // taket rives av
const CUFFS = 6.6;
const TAKEN = 8;      // vennene, én etter én
const YOU = 10;       // og så deg
const THROWN = 13.2;
const LIFT = 0.85;      // så fort løftes du, i meter i sekundet. Rolig og jevnt, så ingen blir kvalme
const ROSE = 2.6;       // sekunder kjempene bruker på å reise seg
const SIZE = 6.5;
const FAR = 14;         // meter fra deg til kjempene
const HIGH = 0.5;       // midten av kroppen, over gulvet
const DEEP = 18;
const WIDE = 15;        // så langt ut rives taket av, i meter
const SPREAD = 0.42;    // radianer mellom dem
const AHEAD = 2.7;      // og så langt foran deg stiller vennene seg, så du ser dem bli tatt
const AROUND = [0.62, -0.7, 2.7]; // der de står, målt fra veien du ser

const WRIST = 0.12;     // fra håndflaten til håndleddet

const ahead = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep;
const GIANT = './figurer/romvesen-2.glb';
export const prepare = () => loadFigure(GIANT); // hentes når banen åpner, så det ikke hakker når de kommer

export class Arrest {
  constructor(quest) {
    this.quest = quest;
    this.time = 0;
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.beam = new Beam(this.group, 1.1);
    this.uniforms = { uTime: { value: 0 }, uFloor: { value: 0 } };
    this.skins = { body: shade(this.uniforms, { near: 0.55 }), eyes: shade(this.uniforms, { glow: 1.6 }) };
    this.giants = [];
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
    if (friends && this.time < CUFFS) {
      const way = Math.atan2(game.forward.x, game.forward.z);
      friends.post = (mate) => { // side om side, så ingen står foran en annen
        const a = way + SPREAD * (friends.mates.indexOf(mate) - (friends.mates.length - 1) / 2);
        return { x: x + Math.sin(a) * AHEAD, z: z + Math.cos(a) * AHEAD };
      };
    }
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
    for (const { figure, back: b } of this.giants) { figure.dispose(); b.geometry.dispose(); b.material.dispose(); }
    for (const m of Object.values(this.skins)) m.dispose();
    for (const m of Object.values(this.cuffs)) { m.geometry.dispose(); m.material.dispose(); }
    this.beam.dispose();
    this.group.removeFromParent();
  }
}
