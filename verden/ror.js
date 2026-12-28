// Jernrøret du finner i byen og slår vaktene med. Det holdes og svinges som sverdet, så bare skikkelige slag teller.
import * as THREE from 'three';
import * as look from './flater.js';
import { Sword } from '../monstre/sverd.js';
import { Pile } from './ruinlys.js';

const LONG = 0.78;     // fra hånden til enden, i meter
const REACH = 0.55;    // så nær må hånden være for å ta det
const NEAR = 1.4;      // og så nær du må gå på skjermen
const RUST = [1.05, 0.62, 0.42];

// Et rustent vannrør med en kobling og en brukket bit i enden. Hånden holder rett under origo.
export function pipeModel(mats) {
  const pile = new Pile();
  pile.rod([0, -0.2, 0], [0, LONG - 0.12, 0], 0.021, RUST, 9);
  pile.rod([0, -0.215, 0], [0, -0.17, 0], 0.026, [0.8, 0.55, 0.42], 9);
  pile.rod([0, LONG - 0.18, 0], [0, LONG - 0.07, 0], 0.036, [0.85, 0.6, 0.48], 9);
  pile.add(new THREE.SphereGeometry(0.037, 9, 6), new THREE.Matrix4().makeTranslation(0, LONG - 0.06, 0), [0.8, 0.52, 0.4]);
  pile.rod([0, LONG - 0.06, 0], [0.085, LONG - 0.02, 0], 0.034, [0.9, 0.6, 0.45], 9);
  pile.rod([0.08, LONG - 0.022, 0], [0.13, LONG + 0.004, 0.006], 0.022, RUST, 7);
  const root = new THREE.Group();
  root.add(pile.mesh(mats.gear));
  return { root, length: LONG, update() {} };
}

export class Pipe extends Sword {
  constructor(game, group, mats, spots) {
    super();
    this.model.dispose?.();
    this.game = game;
    this.model = pipeModel(mats);
    this.root = this.model.root;
    this.root.visible = false;
    group.add(this.root);
    // Det står på skrå i bakken flere steder. Tar du ett, har du det.
    this.lying = spots.map((at, i) => {
      const { root } = pipeModel(mats);
      root.position.copy(at).setY(at.y + 0.5);
      root.rotation.set(0.28, i * 2.1, 0.22);
      group.add(root);
      return root;
    });
    this.glow = look.billboards(spots.map((s) => ({ place: [s.x, s.y + 0.75, s.z, 0], size: [1.7, 1.7], tint: [0.75, 0.42, 0.2, 0] })), look.halo());
    group.add(this.glow);
    this.whoosh = false;
  }

  // Svarer sant når du tar det.
  find(hands) {
    if (this.owned) return false;
    const { game } = this;
    const near = this.lying.some((r) => (game.inVR
      ? Object.values(hands).some((h) => Math.hypot(h.position.x - r.position.x, h.position.z - r.position.z) < REACH && Math.abs(h.position.y - r.position.y - 0.2) < 0.75)
      : r.position.distanceTo(game.head) < NEAR));
    if (!near) return false;
    this.take();
    return true;
  }

  take() {
    this.owned = true;
    for (const r of this.lying) r.visible = false;
    this.glow.visible = false;
  }

  drop() {
    this.owned = false;
    this.root.visible = this.glow.visible = false;
    for (const r of this.lying) r.visible = false;
  }
}

// Slår våpenet i hånden ned noen av vaktene? Brukes av røret i byen, og av sverdet der man har det med.
export function beat(game, weapon, guards) {
  const blade = weapon === game.sword; // sverdet har en strek av lys å slå langs, se monstre/finesse.js
  if (blade && weapon.root.visible) for (const g of guards) if (g.up && Math.hypot(g.x - game.head.x, g.z - game.head.z) < 5) game.finesse.offer(g, g.x, g.y + 1.25, g.z);
  if (!weapon.swinging) return false;
  let any = false;
  for (const g of guards) {
    if (!g.up || !weapon.strikes(g, g.x, g.z, g.y + 0.25, g.y + 1.85, 0.34)) continue;
    // Veien våpenet går. På skjermen er det rett fram.
    const way = weapon.swing > 0 ? game.forward.clone().setY(0).setLength(9) : weapon.way.clone().setY(0).multiplyScalar(3);
    if (way.length() < 2) way.set(g.x - game.head.x, 0, g.z - game.head.z).setLength(7);
    if (blade && weapon.clean && g.cut) { const { along, finish } = game.slice(g.cut, weapon.end.clone()); if (along || finish) way.multiplyScalar(1.5); }
    g.hit(way, new THREE.Vector3(g.x, THREE.MathUtils.clamp(weapon.end.y, g.y + 0.6, g.y + 1.7), g.z));
    game.sound.from('rorslag', [g.x, g.y + 1.3, g.z], { level: 1.8, reach: 4, rate: 0.94 + 0.12 * Math.random() });
    game.shudder(1, 170);
    any = true;
  }
  return any;
}
