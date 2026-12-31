// Det første minnekortet. Det ligger på veien til den tredje nøkkeldelen i labyrinten, og der forklarer Mango hva det er til.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { gap } from './smaatt.js';

const AFTER = 2;             // så mange nøkkeldeler har du funnet når kortet kommer
const STEPS = [3, 5];        // så langt fram på veien ligger det, i ruter
const NEAR = 6;              // så nær forteller Mango om det
const LOW = 0.75;            // høyden over gulvet

export class FirstCard {
  constructor(quest) { Object.assign(this, { quest, game: quest.game, item: null, told: false }); }

  // Fra ruta der du står og mot den nærmeste delen. Helst bak et hjørne, så du ikke ser at det kommer.
  spot() {
    const { quest: { bane, help, items }, game: { head } } = this;
    const at = { x: Math.floor(head.x / CELL), y: Math.floor(head.z / CELL) };
    const ways = items.filter((i) => i.kind === 'bit' && !i.taken).map((i) => help.through(at, i.home)).filter(Boolean).sort((a, b) => a.far - b.far);
    const path = (ways[0]?.path ?? []).slice(STEPS[0], STEPS[1] + 1).filter((p) => {
      const [x, y] = [Math.floor(p.x / CELL), Math.floor(p.z / CELL)];
      // Der veggen går på skrå, er midten av ruta inne i veggen.
      return bane.floorAt(x, y) && !bane.waterAt(x, y) && !bane.cornerAt(x, y) && !bane.holeAt(x, y) && !bane.furniture?.crowded(0.6).has(cellIndex(x, y)) && !bane.things.some((t) => t.x === x && t.y === y);
    });
    return path.find((p) => bane.wallsBetween(head.x, head.z, p.x, p.z)) ?? path.at(-1);
  }

  update() {
    const { quest, game, item } = this;
    if (item) {
      if (this.told || item.taken || game.note.visible || gap(game.head, item.home) > NEAR || quest.bane.wallsBetween(game.head.x, game.head.z, item.home.x, item.home.z)) return;
      this.told = true;
      game.say('A memory card! It gives\nyour bracelet a power.', 4);
      return;
    }
    if (!quest.table || quest.key || quest.placed.size + quest.carried.size !== AFTER || game.skills?.owned.size || game.bracelet?.waiting.length) return;
    const at = this.spot();
    if (at) this.item = quest.addItem('evne', new THREE.Vector3(at.x, quest.bane.groundAt(at.x, at.z) + LOW, at.z), 'fart');
  }
}
