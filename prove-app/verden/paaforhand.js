// Lager den store jungelen klar mens du leker ved pytten i åpningen. Ellers måtte du vente ti sekunder mellom bladene på vei dit.
// Den bygges ved siden av, litt om gangen, og gjøres klar i skjermkortet på samme måte. Reisen henter den ferdig, se reach og open i spill.js.
import * as THREE from 'three';
import { loadMap } from './bane.js';
import { Readying } from './klargjoring.js';

export class Beforehand {
  constructor(game, target) {
    Object.assign(this, { game, target, drawn: new WeakSet(), holder: new THREE.Group() });
    this.holder.visible = false; // den tegnes aldri herfra
    this.made = this.make();
    this.made.catch(() => {}).then(() => { this.built = true; }); // da lages den på vanlig måte på veien
  }

  async make() {
    const { game, target, holder } = this;
    const bane = await loadMap(target.to, target);
    if (this.gone) return null;
    const world = await bane.build(game.renderer);
    if (this.gone) { world.dispose(); return null; }
    this.world = world;
    holder.add(world.group);
    game.scene.add(holder);
    holder.updateMatrixWorld(true);
    holder.matrixWorldAutoUpdate = false;
    game.arrivals.overlook(holder);
    return { bane, world };
  }

  // Kalles for hvert bilde. pace er hvor mye som kan gjøres om gangen. Svarer med sant når alt er klart.
  update(now, pace) {
    if (this.done || !this.world) return Boolean(this.done);
    const { game, holder } = this;
    this.work ??= Object.assign(new Readying(game, null, { skip: game.scene.children.filter((o) => o !== holder) }), { drawn: this.drawn, holds: Infinity, calm: true });
    this.work.pace = pace;
    this.done = this.work.update(now);
    return this.done;
  }

  suits(target) { return !this.gone && target.to === this.target.to && Boolean(target.first) === Boolean(this.target.first) && !target.again && !target.resume; }

  // Du er på vei dit. Svarer med banen og alt som står på den, eller null når det ikke gikk.
  async take() {
    const made = await this.made.catch((error) => { console.warn(error); return null; });
    this.work?.stop();
    if (made) { this.holder.remove(made.world.group); made.world.group.matrixWorldNeedsUpdate = true; }
    this.game.scene.remove(this.holder);
    if (this.gone) return null;
    this.taken = true;
    return made;
  }

  // Du skal et annet sted likevel.
  drop() {
    if (this.gone || this.taken) return;
    this.gone = true;
    this.work?.stop();
    this.game.scene.remove(this.holder);
    this.world?.dispose();
  }
}
