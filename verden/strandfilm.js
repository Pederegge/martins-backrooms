// Båten er borte, og du skylles i land. Først øya sett fra vannet, og deg selv i vannkanten. Så spiller du selv: du gjemmer deg for lastebilen, se lastebil.js.
// Når den er inne i leiren, ser du Pip i buret og nøkkelen du må finne. Mellom hvert bilde er det mørkt, så du flyttes aldri mens du ser.
import * as THREE from 'three';
import { Cuts } from './klipp.js';

const PATIENCE = 6;                  // så lenge ventes det på at apen er hentet
const SEA = { x: 31.5, z: 65.5, high: 0.75 };
const smooth = THREE.MathUtils.smoothstep;

// Hvert bilde: hvor lenge det varer, hva som skjer når det begynner, og i hvert bilde etterpå.
const SHOTS = {
  sea: { long: 5.4, go(f) { const { cage } = f.island; f.stand(SEA.x, SEA.z, cage, 0.03); f.raise(SEA.high); }, play(f, t) {
    if (f.at(0.9)) f.think('strand1', '“That is the island!”', 2);
    f.island.signal.material.uniforms.uMuch.value = 1 + 5 * smooth(t, 2.2, 3.4);
    if (f.at(2.7)) f.hear('sjimp-rop', f.mate, 1.2, 40);
    if (f.at(3.4)) f.think('strand2', '“Hold on, Pip!”', 1.8);
  } },
  // Deg selv i vannkanten, sett utenfra. Du hoster vann og kommer deg opp på hendene.
  washed: { long: 5.4, go(f) {
    const { bane } = f.game;
    const [x, z] = [(bane.start().x + 0.5) * 2, (bane.start().y + 0.5) * 2];
    f.me = f.hero({ x, z, heading: Math.PI - 0.3 });
    f.stand(x + 2.1, z - 1.5, { x, z: z - 0.1 }, -0.24);
    f.raise(bane.groundAt(x, z) + 0.8);
  }, play(f, t, delta) {
    f.island.bush.visible = false;
    if (f.at(1.4)) f.hear('gisp', f.me ?? f.game.head, 1.1, 6);
    f.me?.washed(delta, t, [1.5, 2.2], 2.9);
  } },
  cage: { long: 4.6, go(f) {
    const { cage, friends } = f.island;
    const [s, c] = [Math.sin(cage.heading), Math.cos(cage.heading)];
    f.stand(cage.x + 1.75 * s + 0.35 * c, cage.z + 1.75 * c - 0.35 * Math.abs(s), cage, -0.22);
    friends.caged = true;
    cage.lock.group.visible = false; // først når du står der selv
  }, play(f, t, delta) {
    if (f.at(0.1)) f.hear('kjetting', f.mate, 1.2, 4);
    if (f.at(1.0)) { f.mate.cry('sjimp-klynk2', 1.6); f.mate.begin('grope', { length: 9 }); }
    f.island.friends.update(delta);
    if (f.at(1.2)) f.think('strand5', '“They locked him up.”', 2.6);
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
    if (f.at(0.5)) f.think('strand6', '“I need a key.”', 2.2);
  } },
};

export class ShoreFilm extends Cuts {
  // names er bildene som skal vises, i rekkefølge. clear er sant når det er lyst når filmen begynner.
  constructor(game, island, names, done, clear = false) {
    super(game, names.map((name) => SHOTS[name]), done, { clear });
    Object.assign(this, { island, waited: 0 });
    this.key = game.quest.items.find((i) => i.kind === 'nokkel' && i.id === 0);
    game.sound.prepare('gisp', 'kjetting', 'sjimp-skrik', 'sjimp-klynk2', 'husk-strand1', 'husk-strand2', 'husk-strand3', 'husk-strand4', 'husk-strand5', 'husk-strand6');
    island.sheathe();
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  // Mørkt til apen og vaktene er der.
  ready(delta) {
    [this.mate] = this.island.friends?.mates ?? [];
    if (this.mate && this.island.guards.length && this.file !== undefined) { this.island.blind(this.mate); return true; }
    this.waited += delta;
    if (this.waited > PATIENCE) this.finish();
    return false;
  }

  dispose() {
    if (!this.over) this.mate?.leave();
    this.island.cage.lock.group.visible = true;
    super.dispose();
  }
}
