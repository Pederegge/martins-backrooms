// Båten er borte, og du skylles i land. Fire korte bilder: øya sett fra vannet, en vakt som drar Pip bort mens du våkner, Pip i buret, og nøkkelen du må finne.
// Er du ikke kommet hit med båten, vises bare de to siste. Mellom hvert bilde er det mørkt, så du flyttes aldri mens du ser.
import * as THREE from 'three';
import { Cuts } from './klipp.js';

const PATIENCE = 6;                  // så lenge ventes det på at apen er hentet
const SEA = { x: 31.5, z: 65.5, high: 0.75 };
const DRAG = { from: [34.2, 49.6], to: [24, 46.4], fast: 1.15 }; // vakten drar ham gjennom den første åpningen i piggtråden
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// Hvert bilde: hvor lenge det varer, hva som skjer når det begynner, og i hvert bilde etterpå.
const SHOTS = {
  sea: { long: 5.4, go(f) { const { cage } = f.island; f.stand(SEA.x, SEA.z, cage, 0.03); f.raise(SEA.high); }, play(f, t) {
    if (f.at(0.9)) f.think('strand1', '“Where am I?”', 2);
    f.island.signal.material.uniforms.uMuch.value = 1 + 5 * smooth(t, 2.2, 3.4);
    if (f.at(2.7)) f.hear('sjimp-rop', f.mate, 1.2, 40);
    if (f.at(3.2)) f.think('strand2', '“Is that Pip?”', 1.8);
  } },
  wake: { long: 7.6, go(f) {
    const { bane } = f.game;
    f.stand((bane.start().x + 0.5) * 2, (bane.start().y + 0.5) * 2, { x: 31.6, z: 49.4 }, -0.06);
    [f.x, f.z] = DRAG.from;
  }, play(f, t, delta) {
    f.island.bush.visible = false; // den ligger i veien for blikket
    if (f.at(0.2)) f.game.sound.once('gisp');
    // Øynene går opp to ganger.
    f.dip = t < 0.5 ? 1 : t < 1.4 ? 1 - 0.6 * Math.sin((t - 0.5) / 0.9 * Math.PI) : Math.max(0, 1 - (t - 1.4) / 0.9);
    f.drag(delta, t > 1.6 ? DRAG.fast : 0);
    if (f.at(2.2)) { f.hear('sjimp-skrik', f.mate, 1.5, 12); f.game.say('“Help me!”', 1.8); }
    if (f.at(4.4)) f.think('strand3', '“PIP!”', 1.6);
  } },
  cage: { long: 4.6, go(f) {
    const { cage, friends } = f.island;
    const [s, c] = [Math.sin(cage.heading), Math.cos(cage.heading)];
    f.home();
    f.stand(cage.x + 1.75 * s + 0.35 * c, cage.z + 1.75 * c - 0.35 * Math.abs(s), cage, -0.22);
    friends.caged = true;
    cage.lock.group.visible = false; // først når du står der selv
  }, play(f, t, delta) {
    if (f.at(0.1)) f.hear('kjetting', f.mate, 1.2, 4);
    if (f.at(1.0)) { f.mate.cry('sjimp-klynk2', 1.6); f.mate.begin('grope', { length: 9 }); }
    f.island.friends.update(delta);
    if (f.at(1.2)) f.think('strand4', '“They locked him up.”', 2.6);
  } },
  key: { long: 3.6, go(f) {
    const { x, z } = f.key.home;
    const y = f.game.bane.groundAt(x, z);
    const from = [[0, 2], [1.4, 1.4], [-1.4, 1.4], [2, 0], [-2, 0]].map(([a, b]) => [x + a, z + b]).find(([a, b]) => f.game.bane.clearAt(a, b, 0.4)) ?? [x, z + 2];
    f.stand(...from, f.key.home, -0.3);
    f.key.mesh.visible = f.key.halo.visible = true;
    f.raise(y + 0.95);
  }, play(f, t, delta) {
    f.key.mesh.rotation.y += delta * 1.1;
    if (f.at(0.5)) f.think('strand5', '“I need a key.”', 2.2);
  } },
};

export class ShoreFilm extends Cuts {
  // wrecked er sant når du nettopp har mistet båten.
  constructor(game, island, wrecked, done) {
    const shots = (wrecked ? ['sea', 'wake', 'cage', 'key'] : ['cage', 'key']).map((name) => SHOTS[name]);
    super(game, shots, done);
    Object.assign(this, { island, waited: 0 });
    this.key = game.quest.items.find((i) => i.kind === 'nokkel' && i.id === 0);
    game.sound.prepare('gisp', 'kjetting', 'sjimp-skrik', 'sjimp-klynk2', 'husk-strand1', 'husk-strand2', 'husk-strand3', 'husk-strand4', 'husk-strand5');
    island.sheathe();
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  // Mørkt til apen og vaktene er der.
  ready(delta) {
    [this.mate] = this.island.friends?.mates ?? [];
    if (this.mate && this.island.guards.length) { this.island.blind(this.mate); return true; }
    this.waited += delta;
    if (this.waited > PATIENCE) this.finish();
    return false;
  }

  // Vakten går først og drar Pip etter seg. Han strekker hendene mot deg.
  drag(delta, fast) {
    const { mate, island: { guards: [guard] }, game: { head, bane } } = this;
    const [dx, dz] = [DRAG.to[0] - DRAG.from[0], DRAG.to[1] - DRAG.from[1]];
    const l = Math.hypot(dx, dz);
    this.x += (dx / l) * fast * delta;
    this.z += (dz / l) * fast * delta;
    if (this.fast !== fast) { this.fast = fast; guard.play(fast ? 'Gå' : 'Stå', { speed: 1.15 }); }
    Object.assign(guard, { x: this.x + (dx / l) * 0.75, z: this.z + (dz / l) * 0.75, heading: Math.atan2(dx, dz) });
    guard.y = bane.earth(guard.x, guard.z);
    guard.fan.mesh.visible = false;
    guard.place(delta);
    const { chimp } = mate;
    Object.assign(chimp, { x: this.x, z: this.z, ground: bane.earth(this.x, this.z) + 0.12 + 0.05 * Math.abs(Math.sin(this.t * 7)) });
    chimp.root.visible = true;
    mate.turn(delta, head.x, head.z, 9);
    const hand = (s) => mate.at(s * 0.2, 0.75 + 0.08 * Math.sin(this.t * 8 + s), 0.42);
    chimp.update(delta, head, { look: V(head.x, head.y, head.z), mood: 'horror', roll: 0.12 * Math.sin(this.t * 6), hands: { L: hand(1), R: hand(-1) } });
  }

  // Alle tilbake der de skal være.
  home() {
    const { mate, island: { cage, guards: [guard] }, x } = this;
    if (x === undefined) return;
    this.x = undefined;
    this.island.bush.visible = !this.island.owned;
    guard.reset();
    guard.fan.mesh.visible = true;
    Object.assign(mate.chimp, { x: cage.x, z: cage.z, ground: this.game.bane.earth(cage.x, cage.z) });
  }

  dispose() {
    if (!this.over && this.mate) { this.home(); this.mate.leave(); }
    this.island.cage.lock.group.visible = true;
    super.dispose();
  }
}
