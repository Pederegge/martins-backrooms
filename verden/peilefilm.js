// Pulten ved portalen på øya, og filmen der vennen din viser hvor de andre er, og peiler portalen inn dit.
import * as THREE from 'three';
import * as look from './flater.js';
import { FRIENDS } from './apeliv.js';
import { Chimp, bodyOf } from './ape.js';
import { Glimpse } from './blikk.js';
import { wear } from './pynt.js';
import { outside } from './vakter.js';

const LONG = 11.6;
// Når det skjer, i sekunder: vennen begynner å vri, bildet kommer, den vrir igjen, og portalen åpner seg.
const [FIRST, SHOWS, SECOND, OPENS] = [2.4, 3.6, 7.4, 8.6];
const LINES = [[0.7, '“I know where they are!”', 2.6], [3.9, '“Look! They are locked up.”', 3.2], [OPENS + 0.2, '“Let us get them out!”', 2.8]];
const CRIES = [[0.6, 'sjimp-rop'], [8.9, 'sjimp-glad']];
const CELLS = [[-0.42, 0, [0.1, 0.1, 0.34]], [0.5, 1, [0.42, 0.1, 0.24]]]; // hvor i bildet hver av dem står, hvem det er, og fargen på lyset, så du kjenner dem igjen
const SMALL = 0.78;
const BLUE = new THREE.Color(0.35, 0.95, 1);
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// En pult av slitt metall med et stort ratt. Bare streken på rattet og lampa lyser.
export class Console {
  constructor(group, at, y) {
    this.at = V(at[0], y, at[1]);
    this.group = new THREE.Group();
    this.group.position.copy(this.at);
    const steel = look.prop('#474c4c', { light: [0.6, 0.64, 0.66], shine: 0.7 });
    const worn = look.prop('#6d6658', { light: [0.62, 0.62, 0.6], shine: 0.7 });
    this.group.add(new THREE.Mesh(look.join([new THREE.CylinderGeometry(0.13, 0.2, 0.72, 10).translate(0, 0.3, 0), new THREE.CylinderGeometry(0.3, 0.26, 0.1, 12).translate(0, 0.68, 0), new THREE.TorusGeometry(0.2, 0.02, 8, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0)]), steel));
    this.dial = new THREE.Group();
    this.dial.position.y = 0.76;
    this.dial.add(new THREE.Mesh(look.join([new THREE.CylinderGeometry(0.17, 0.19, 0.07, 28), ...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.024, 0.024, 0.09, 10).translate(0.15 * Math.sin(i * 1.571), 0.07, 0.15 * Math.cos(i * 1.571)))]), worn));
    this.lamp = new THREE.MeshBasicMaterial({ color: '#4a3a1e' });
    this.dial.add(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.12).translate(0, 0.038, 0.09), this.lamp));
    this.group.add(this.dial);
    group.add(this.group);
  }

  set lit(on) { this.lamp.color.set(on ? '#ffd890' : '#4a3a1e'); }

  // Grepet på rattet som hånda holder i, 0 eller 1.
  grip(n) { return this.dial.localToWorld(V(0.15 * (n ? -1 : 1), 0.13, 0)); }
}

export class AimFilm extends Glimpse {
  // portal er midten av portalen på bakken.
  constructor(game, island, portal, done) {
    super(game, LONG, done, { clear: true });
    Object.assign(this, { island, portal, said: 0, cried: 0, turned: 0, apes: [] });
    this.mate = island.friends.mates[0];
    game.sound.prepare?.('spak', 'holo', 'sjimp-klynk2');
  }

  get mood() { return { tension: 0.25, hunted: false }; }

  arrive() {
    const { game, island, portal, mate } = this;
    const { console: desk } = island;
    island.sheathe();
    // Vennen står på siden av pulten, så du ser både den, rattet og portalen.
    mate?.leave();
    if (mate) Object.assign(mate.chimp, { x: desk.at.x - 0.62, z: desk.at.z, heading: Math.PI / 2 });
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    const y = this.floor = portal.y + 0.42;
    for (const [x, id, light] of CELLS) {
      const who = FRIENDS[id];
      const ape = new Chimp(bodyOf(island.friends.file, who), outside, this.group, { x: portal.x + x, z: portal.z + 0.3, heading: 0, whole: true });
      for (const kind of [who.wears, who.also]) if (kind) wear(ape, kind);
      ape.ground = y;
      ape.root.scale.setScalar(who.size * SMALL);
      ape.figure.uniforms.uAura.value.set(...light);
      this.apes.push(ape);
    }
    // Gitteret foran dem, og gulvet i cellene.
    const bars = [];
    for (let i = 0; i <= 12; i++) bars.push(new THREE.CylinderGeometry(0.011, 0.011, 1.3, 6).translate(-1.02 + 0.17 * i, 0.65, 0));
    for (const h of [0, 1.3]) bars.push(new THREE.BoxGeometry(2.1, 0.03, 0.03).translate(0, h, 0));
    this.bars = new THREE.Mesh(look.join(bars), new THREE.MeshBasicMaterial({ color: BLUE.clone().multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.bars.position.set(portal.x, y - 0.03, portal.z + 0.62);
    this.bars.renderOrder = 6;
    this.group.add(this.bars);
    desk.lit = true;
    this.stand(portal.x - 1.35, portal.z + 3.5, { x: portal.x - 1.2, z: portal.z }, 0);
    this.picture(0);
  }

  // Bildet av cellene, fra 0 til 1.
  picture(much) {
    this.group.visible = much > 0.02;
    this.bars.material.opacity = much;
    for (const [i, a] of this.apes.entries()) a.root.scale.setScalar(FRIENDS[CELLS[i][1]].size * SMALL * Math.max(0.01, much));
  }

  play(delta) {
    const { game, island, mate, time } = this;
    const { console: desk } = island;
    if (LINES[this.said]?.[0] < time) { const [, words, long] = LINES[this.said++]; game.say(words, long); }
    if (CRIES[this.cried]?.[0] < time) mate?.cry(CRIES[this.cried++][1], 1.4);
    // Rattet går rundt i to tak.
    const turning = [FIRST, SECOND].some((t) => time > t && time < t + 1.1);
    if (turning && !this.turning) { game.sound.from('spak', desk.at.toArray(), { level: 1, reach: 4 }); game.shudder(0.3, 120); }
    this.turning = turning;
    desk.dial.rotation.y = 1.5 * smooth(time, FIRST, FIRST + 1.1) + 2.2 * smooth(time, SECOND, SECOND + 1.1);
    const shown = smooth(time, SHOWS, SHOWS + 0.5) * (1 - smooth(time, OPENS - 0.6, OPENS - 0.2));
    if (shown > 0 && !this.hummed) { this.hummed = true; game.sound.from('holo', this.portal.toArray(), { level: 0.9, reach: 5 }); }
    this.picture(shown);
    if (time < OPENS) game.world.tunePortal(1 - 0.22 * smooth(time, FIRST, SHOWS) - 0.1 * shown);
    else this.aim();
    for (const [i, a] of this.apes.entries()) {
      // De holder i gitteret og ser på deg.
      const sway = 0.03 * Math.sin(time * 2.1 + i * 2);
      a.update(delta, game.head, { look: game.head, mood: 'sad', roll: sway, hands: { L: a.spot(0.13, 0.5 + sway, 0.3), R: a.spot(-0.13, 0.46 - sway, 0.3) } });
    }
    if (time > SHOWS + 1.1 && !this.called) { this.called = true; game.sound.from('sjimp-klynk2', [this.portal.x, this.floor + 0.5, this.portal.z], { level: 1, rate: 1.15, reach: 4 }); }
    if (!mate) return;
    const { chimp } = mate;
    chimp.root.visible = true; // sto den bak deg da filmen begynte, var den ikke tegnet
    chimp.ground = game.bane.groundAt(chimp.x, chimp.z);
    const busy = time > FIRST - 0.4 && time < FIRST + 1.3 ? 1 : time > SECOND - 0.4 && time < SECOND + 1.3 ? 1 : 0;
    const points = !busy && time > SHOWS && time < SECOND;
    const happy = time > OPENS;
    if (happy) chimp.ground += 0.2 * Math.abs(Math.sin((time - OPENS) * 6.2));
    const want = points ? Math.PI * 0.62 : busy ? Math.PI / 2 : 0.5; // mot portalen, rattet og deg
    chimp.heading += Math.atan2(Math.sin(want - chimp.heading), Math.cos(want - chimp.heading)) * Math.min(1, delta * 6);
    const middle = V(this.portal.x, this.floor + 0.6, this.portal.z);
    const reach = (n) => desk.grip(n);
    const hands = busy ? { L: reach(0), R: reach(1) }
      : points ? { L: mate.at(0.5, 0.86, 0.34), R: mate.at(-0.16, 0.36, 0.16) }
      : happy ? { L: mate.at(0.34, 1.0, 0.1), R: mate.at(-0.34, 1.0, 0.1) }
      : time < FIRST ? { L: mate.at(0.3, 0.8 + 0.06 * Math.sin(time * 9), 0.25), R: mate.at(-0.16, 0.36, 0.16) } : null;
    chimp.update(delta, game.head, { look: busy ? desk.at.clone().setY(desk.at.y + 0.8) : points && time < SHOWS + 1.6 ? middle : game.head, hands, mood: happy ? 'laugh' : shown > 0.5 ? 'sad' : 'brave' });
  }

  // Portalen er stilt inn. Det skjer også når du hopper over filmen.
  aim() {
    if (this.aimed) return;
    this.aimed = true;
    this.game.unlock();
    this.game.shudder(0.7, 260);
  }

  finish() {
    if (!this.over) this.aim();
    super.finish();
  }

  dispose() {
    super.dispose();
    for (const a of this.apes) a.dispose();
    this.apes = [];
    this.group?.removeFromParent();
    this.bars?.geometry.dispose();
    this.bars?.material.dispose();
  }
}
