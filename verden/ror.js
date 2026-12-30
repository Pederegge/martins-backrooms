// Jernrøret du finner i byen, i Gun Ape og i Endless halls. Det holdes og svinges som sverdet, så bare skikkelige slag teller.
import * as THREE from 'three';
import * as look from './flater.js';
import { Sword } from '../monstre/sverd.js';
import { paint } from '../monstre/smie.js';
import { crafted, pipeCraft } from '../monstre/vaapenformer.js';

const LONG = 0.78;     // fra hånden til enden, i meter
const REACH = 0.55;    // så nær må hånden være for å ta det
const NEAR = 1.4;      // og så nær du må gå på skjermen

// Hånden holder rett under origo.
export function pipeModel(skin = paint()) {
  const root = new THREE.Group();
  root.add(crafted(pipeCraft).mesh(skin));
  return { root, length: LONG, update() {} };
}

// Røret når det er i hånden.
export class HeldPipe extends Sword {
  constructor(game, group) {
    super();
    this.model.dispose?.();
    this.game = game;
    this.skin = paint();
    this.model = pipeModel(this.skin);
    this.root = this.model.root;
    this.root.visible = this.whoosh = false;
    group.add(this.root);
  }

  // Suset når det svinges. Kalles i hvert bilde etter carry.
  sings() {
    if (this.owned && this.swinging && !this.whoosh) this.game.flat('sving', 0.4);
    this.whoosh = this.swinging;
  }
}

export class Pipe extends HeldPipe {
  // flat er om det ligger på gulvet. Ellers står det på skrå i bakken.
  constructor(game, group, spots, flat = false) {
    super(game, group);
    // Det står på skrå i bakken flere steder. Tar du ett, har du det.
    this.lying = spots.map((at, i) => {
      const { root } = pipeModel(this.skin);
      root.position.copy(at).setY(at.y + (flat ? 0.05 : 0.17));
      if (flat) root.rotation.set(Math.PI / 2, 0, 2.1 * i + 0.6); else root.rotation.set(0.28, i * 2.1, 0.22);
      group.add(root);
      return root;
    });
    this.glow = look.billboards(spots.map((s) => ({ place: [s.x, s.y + (flat ? 0.3 : 0.6), s.z, 0], size: [1.7, 1.7], tint: [0.75, 0.42, 0.2, 0] })), look.halo());
    group.add(this.glow);
  }

  // Legger et rør til deg her. Er det gamle tatt, er det det samme som brukes igjen.
  lay({ x, y, z }) {
    if (!this.lying.length) { const { root } = pipeModel(this.skin); this.root.parent.add(root); this.lying.push(root); }
    const [root] = this.lying;
    root.position.set(x, y + 0.05, z);
    root.rotation.set(Math.PI / 2, 0, 0.6);
    root.visible = true;
    const { place } = this.glow.geometry.attributes;
    if (place?.count) { place.setXYZW(0, x, y + 0.3, z, 0); place.needsUpdate = true; }
    this.glow.visible = true;
  }

  // Svarer sant når du tar det.
  find(hands) {
    if (this.owned) return false;
    const { game } = this;
    const near = this.lying.some((r) => r.visible && (game.inVR
      ? Object.values(hands).some((h) => Math.hypot(h.position.x - r.position.x, h.position.z - r.position.z) < REACH && Math.abs(h.position.y - r.position.y - 0.4) < 0.9)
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
