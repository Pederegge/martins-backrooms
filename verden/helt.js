// Deg selv, sett utenfra i korte øyeblikk i filmene: den blå apen som tumler ut av en portal, skylles opp på stranda eller lander i arenaen.
// Bildet står helt stille mens du ser på, og det er mørkt hver gang det byttes mellom dette og dine egne øyne, se klipp.js.
import * as THREE from 'three';
import { bodyOf, Chimp } from './ape.js';
import { LAMP_COLOURS } from './bane.js';
import * as look from './flater.js';
import { opening, shineAround, pool, rays, specks } from './portaler.js';
import { wear } from './pynt.js';

const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);
const ENDLESS = 9;                // så langt frem ser den når den ikke ser på noe bestemt
const [BORN, FLIGHT, UP] = [0.7, 0.75, 1.5]; // sekunder: når den kommer ut av portalen, hvor lenge den er i luften, og når den har satt seg opp
const RISE = 1.25;                // midten av portalen, over bakken

// Et jevnt lys på en figur, uansett hvor den er: fra alle kanter, fra oven, og fra den ene siden.
export const evenLight = (round, above, side = [0, 0, 0]) => ({ at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? round[i] + above[i] * (0.5 + 0.5 * ny) + side[i] * nx : 0)) });
const SOFT = evenLight([0.2, 0.22, 0.26], [0.42, 0.44, 0.46], [0.08, 0.08, 0.06]);

export class Hero {
  // Er who en av vennene, er det den det gjelder i stedet. Med legs har den beina sine, slik det var før romvesenene tok dem.
  constructor(game, file, { x, z, y = game.bane.groundAt(x, z), heading = 0, who = null, light = game.bane.air ? game.me?.figure.light : SOFT, legs = false }) {
    this.size = who?.size ?? 1;
    this.chimp = new Chimp(bodyOf(file, who), light ?? SOFT, game.world.group, { x, z, heading, whole: true, legs });
    this.chimp.root.scale.setScalar(this.size);
    for (const kind of [who?.wears, who?.also]) if (kind) wear(this.chimp, kind);
    Object.assign(this, { game, x, y, z, heading, mood: 'calm' });
    this.to = null; // stedet den ser på
    for (let i = 0; i < 12; i++) this.chimp.figure.update(0.1, game.head); // lyset på den er ferdig tonet inn når bildet kommer
  }

  at(right, up, ahead) { return this.chimp.spot(right * this.size, up * this.size, ahead * this.size); }

  // En stilling: hvor høyt, hvor langt rundt magen, og hvor hendene er.
  pose(delta, { high = 0, spin = 0, hands = null, roll = 0, nod = null, moving = false, mood = this.mood } = {}) {
    const { chimp } = this;
    chimp.spin = spin;
    chimp.ground = this.y + high;
    const eyes = this.to ?? this.at(0, 0.7, ENDLESS);
    chimp.update(delta, this.game.head, { look: nod ? null : eyes, nod, hands, roll, moving, mood });
  }

  // Tumler ut av portalen bak seg, ruller rundt én gang, setter seg opp og ser seg om.
  tumble(delta, t, far = 1.7) {
    const s = t - BORN;
    this.chimp.root.visible = s > 0;
    const gone = THREE.MathUtils.clamp(s / (FLIGHT + 0.5), 0, 1);
    const go = 1 - (1 - gone) ** 2;
    Object.assign(this.chimp, { x: this.x + Math.sin(this.heading) * far * go, z: this.z + Math.cos(this.heading) * far * go });
    const air = Math.min(1, Math.max(0, s / FLIGHT));
    const high = RISE * 0.6 * (1 - air * air) + 0.1 * Math.sin(Math.PI * THREE.MathUtils.clamp((s - FLIGHT) / 0.35, 0, 1));
    const glance = Math.sin((t - BORN - UP) * 2.2) * smooth(s, UP, UP + 0.4);
    const down = smooth(s, UP - 0.5, UP);
    const hand = (side) => this.at(side * (0.5 - 0.2 * down), 0.9 - 0.75 * down, 0.3 - 0.05 * down);
    this.pose(delta, { high, spin: 2 * Math.PI * smooth(s, 0, FLIGHT + 0.45), nod: V(-0.1 * down, 0.6 * glance, 0), hands: { L: hand(1), R: hand(-1) }, mood: s < UP ? 'horror' : 'scared' });
  }

  // Ligger på ryggen i vannkanten, hoster to ganger, og setter seg opp. coughs er når den hoster, og wakes når den setter seg.
  washed(delta, t, coughs, wakes) {
    const up = smooth(t, wakes, wakes + 1);
    const jolt = coughs.reduce((sum, c) => sum + Math.exp(-(((t - c) / 0.12) ** 2)), 0);
    const hand = (side) => this.at(side * (0.5 - 0.2 * up), 0.3 - 0.22 * up, 0.05 + 0.25 * up);
    this.pose(delta, { high: -0.2 * (1 - up) + 0.04 * jolt, spin: -1.3 * (1 - up) + 0.28 * jolt, hands: { L: hand(1), R: hand(-1) }, nod: V(0.35 * jolt, 0.35 * up * Math.sin((t - wakes) * 2), 0.12 * (1 - up)), mood: up > 0.6 ? 'scared' : 'sad' });
    this.chimp.closed = up < 0.35;
    this.chimp.heading = this.heading - 1.1 * smooth(t, wakes + 0.5, wakes + 2); // og så ser den seg om
  }

  // Stillingen når den flyter i vannet og holder seg oppe med armene.
  treads(t) {
    const hand = (side) => this.at(side * (0.5 + 0.08 * Math.sin(t * 3)), 0.42 + 0.12 * Math.sin(t * 3 + 1.2 * side), 0.22);
    return { high: 0.07 * Math.sin(t * 1.5), spin: 0.12 + 0.05 * Math.sin(t * 1.1), hands: { L: hand(1), R: hand(-1) } };
  }

  float(delta, t) { this.pose(delta, { ...this.treads(t), mood: 'scared' }); }

  // Faller ned og lander på hendene. lands er når.
  land(delta, t, lands) {
    const high = Math.max(0, 7 * (1 - (t / lands) ** 2));
    const squash = Math.exp(-(((t - lands - 0.08) / 0.12) ** 2));
    const hand = (side) => (high > 0 ? this.at(side * 0.55, 1 + 0.1 * Math.sin(t * 17 + side), 0.1) : this.at(side * (0.3 + 0.12 * squash), 0.04, 0.28));
    this.chimp.root.visible = t > 0;
    this.pose(delta, { high: high - 0.14 * squash, spin: high > 0 ? 0.35 * Math.sin(t * 5) : 0.3 * squash, hands: { L: hand(1), R: hand(-1) }, mood: high > 0 ? 'horror' : 'brave' });
  }

  dispose() { this.chimp.dispose(); }
}

// En åpen portal som bare er her i filmen. Den lukker seg når den har sluppet deg ut.
export class Doorway {
  constructor(game, { x, z, y = game.bane.groundAt(x, z), colour = 'gronn' }) {
    this.group = new THREE.Group();
    const { rgb } = LAMP_COLOURS[colour] ?? LAMP_COLOURS.gronn;
    this.mats = { portal: opening(), rays: rays(), specks: specks(), pool: pool() };
    this.disc = look.billboards([{ place: [x, y + RISE, z, 0.4], size: [2.3, 2.7], tint: [...rgb, 0] }], this.mats.portal);
    this.shine = shineAround([x, y + RISE, z], y, rgb, this.mats);
    this.group.add(this.disc, this.shine);
    this.group.traverse((o) => { o.renderOrder = 6; }); // etter gulv og vegger
    game.world.group.add(this.group);
  }

  // Hvor åpen den er, fra 0 til 1.
  set open(much) {
    this.group.visible = much > 0.02;
    this.disc.geometry.attributes.tint.setW(0, 1 - much);
    this.disc.geometry.attributes.tint.needsUpdate = true;
    this.shine.visible = much > 0.5;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry?.dispose());
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
