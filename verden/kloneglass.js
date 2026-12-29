// Den lille klonen av deg i et eget glass på klonebanen. Den hermer etter deg og vinker. Du kan slippe den ut hvis du vil, og da smetter den opp i en luke i taket.
// Etter historien er den blant dyrene du kan velge på toppen av jungelen, se velgdyr.js. Den er ikke en av kopiene, og har ingenting med hvem som er ekte å gjøre.
import * as THREE from 'three';
import * as look from './flater.js';
import { HEIGHT } from './bane.js';
import { freeTiny } from './dyret.js';
import { TinyMe, loadTiny } from './miniklone.js';
import { plate, pressed } from './plate.js';
import { gap } from './smaatt.js';

const AT = { x: 27.6, z: 37.6, turn: 0.4 }; // hjørnet nordvest i hallen med porten
const [WIDE, LOW, TALL] = [0.36, 0.46, 0.92]; // glasset: radien, høyden på sokkelen og hvor høyt det er
const SEEN = 16;             // lenger unna tegnes det ikke
const NEAR = 3.4;            // her ser den deg
const V = (...a) => new THREE.Vector3(...a);
const { sin, cos, min, max } = Math;

export class CloneGlass {
  constructor(chapter) {
    const { game, group, bane } = chapter;
    Object.assign(this, { game, group: new THREE.Group(), time: 0, waves: 0, out: 0, opened: false, gone: false });
    group.add(this.group);
    const { x, z, turn } = AT;
    const steel = look.prop('#4a5052', { light: [0.6, 0.66, 0.68], shine: 1 });
    const ring = (r, tube, y) => new THREE.TorusGeometry(r, tube, 8, 36).rotateX(Math.PI / 2).translate(x, y, z);
    const drum = (a, b, h, y) => new THREE.CylinderGeometry(a, b, h, 28).translate(x, y, z);
    this.stand = new THREE.Mesh(look.join([
      drum(WIDE + 0.05, WIDE + 0.12, LOW - 0.08, (LOW - 0.08) / 2), drum(WIDE + 0.02, WIDE + 0.02, 0.08, LOW - 0.04), ring(WIDE + 0.03, 0.028, LOW - 0.02), ring(WIDE + 0.11, 0.022, 0.03),
      ...[0.5, 1.57, 2.64, 3.7, 4.72, 5.75].map((a) => new THREE.CylinderGeometry(0.018, 0.018, LOW - 0.06, 8).translate(x + (WIDE + 0.105) * sin(a), (LOW - 0.06) / 2, z + (WIDE + 0.105) * cos(a))),
      new THREE.CylinderGeometry(0.022, 0.03, 0.66, 10).translate(x + 0.68 * sin(turn + 0.98), 0.33, z + 0.68 * cos(turn + 0.98)), new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16).translate(x + 0.68 * sin(turn + 0.98), 0.015, z + 0.68 * cos(turn + 0.98)),
      // Luka i taket.
      ring(0.3, 0.04, HEIGHT - 0.03),
    ]), steel);
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(0.29, 28).rotateX(Math.PI / 2).translate(x, HEIGHT - 0.012, z), new THREE.MeshBasicMaterial({ color: '#04070a', fog: false }));
    this.lid = new THREE.Mesh(look.join([new THREE.CylinderGeometry(WIDE - 0.02, WIDE + 0.03, 0.09, 28), new THREE.TorusGeometry(WIDE + 0.02, 0.024, 8, 36).rotateX(Math.PI / 2).translate(0, -0.04, 0), new THREE.CylinderGeometry(0.1, 0.16, 0.1, 18).translate(0, 0.08, 0)]), steel);
    // Glasset er grønt, så det ikke ligner på cellene.
    this.glass = look.field([0.35, 1, 0.55], 0.10);
    const tube = new THREE.CylinderGeometry(WIDE, WIDE, TALL, 40, 1, true);
    const { uv } = tube.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2 * Math.PI * WIDE);
    this.tube = new THREE.Mesh(tube, this.glass);
    this.light = new THREE.Mesh(new THREE.RingGeometry(WIDE - 0.11, WIDE - 0.05, 36).rotateX(-Math.PI / 2).translate(x, LOW + 0.004, z), new THREE.MeshBasicMaterial({ color: '#7dffb0' }));
    this.group.add(this.stand, this.hole, this.lid, this.tube, this.light);
    this.raise(0);
    // Platen står på en egen stolpe til høyre for glasset, så hånda når den uten å støte borti sokkelen.
    const side = turn + 0.95;
    const at = V(x + 0.7 * sin(side), 0.7, z + 0.7 * cos(side));
    this.button = { at, held: 0, wide: 0.3, ...plate(at, turn) };
    this.button.group.rotation.set(-0.35, turn, 0, 'YXZ');
    this.button.group.scale.setScalar(0.72);
    this.group.add(this.button.group);
    bane.furniture.add([{ x, z, turn: 0, wide: 2 * WIDE, deep: 2 * WIDE, high: LOW + TALL, slim: true }]);
    loadTiny().then((file) => {
      if (this.gone) return;
      this.pet = new TinyMe(file, 'klone', game.figureLight, this.group, { x, z, heading: turn, ground: LOW, size: 1.15 });
      game.cold = true;
    }).catch((error) => console.error(error)); // da er glasset tomt
  }

  raise(k) {
    // Lokket vipper bakover på et hengsel, så veien opp til luka er fri.
    const lean = -1.75 * k;
    const [back, up] = [-WIDE + WIDE * cos(lean), LOW + TALL + 0.02 - WIDE * sin(lean)];
    this.lid.position.set(AT.x + back * sin(AT.turn), up, AT.z + back * cos(AT.turn));
    this.lid.rotation.set(lean, AT.turn, 0, 'YXZ');
    this.tube.position.set(AT.x, LOW + TALL / 2, AT.z);
    this.glass.uniforms.uPower.value = 1 - k;
    this.tube.visible = k < 1;
  }

  update(delta) {
    const { game, pet, button } = this;
    const { head } = game;
    const far = gap(AT, head);
    this.group.visible = far < SEEN && !game.quest.finale;
    if (!this.group.visible) return;
    this.time += delta;
    if (this.opened) { this.escape(delta); return; }
    if (!pet) return;
    const near = far < NEAR;
    if (near && (this.waves -= delta) < 0) { this.waves = 6; pet.wave(); pet.jump(); }
    if (near) pet.heading += (Math.atan2(head.x - pet.x, head.z - pet.z) - pet.heading) * min(1, delta * 3);
    // Når du står inntil, legger den begge hendene mot glasset.
    let hands = near ? pet.copy(game) : null;
    if (far < 1.5 && !hands?.L && !hands?.R && pet.waves <= 0) hands = { L: pet.spot(0.13, 0.30, WIDE - 0.09), R: pet.spot(-0.13, 0.30, WIDE - 0.09) };
    pet.update(delta, head, { look: near ? head : null, happy: near ? 1 : 0.3, hands });
    if (near && pressed(delta, game, button, game.hands())) this.open();
  }

  open() {
    const { game, button } = this;
    this.opened = true;
    button.bar.visible = false;
    button.front.material.color.setScalar(0.18);
    game.sound.from('feltav', [AT.x, 1, AT.z], { level: 0.7, reach: 4 });
    game.shudder?.(0.5, 160);
    freeTiny();
  }

  // Den hopper av glede, vinker og smetter opp i luka. Alt er over på under tre sekunder.
  escape(delta) {
    const { game, pet } = this;
    const before = this.out;
    const t = (this.out += delta);
    const at = (when) => before < when && t >= when;
    if (before < 0.6) this.raise(min(1, t / 0.6));
    if (!pet || t > 3) { if (pet?.root.visible) pet.root.visible = pet.shadow.mesh.visible = false; return; }
    if (at(0.5)) { pet.jump(); pet.wave(); game.sound.from('sjimp-glad', [AT.x, 0.9, AT.z], { level: 0.3, rate: 1.75, reach: 4 }); }
    if (at(0.8)) game.say('It got away!', 2.2);
    const up = max(0, t - 2);
    pet.ground = LOW + (HEIGHT + 0.3 - LOW) * min(1, up / 0.45) ** 0.7;
    if (up > 0.5 && pet.root.visible) { pet.root.visible = pet.shadow.mesh.visible = false; game.world.puffs?.ring(AT.x, HEIGHT - 0.2, AT.z, 0.25, { many: 6, size: 0.4, seconds: 0.8, up: -0.3 }); game.sound.from('metall', [AT.x, HEIGHT, AT.z], { level: 0.3, rate: 1.6, reach: 4 }); return; }
    if (pet.root.visible) pet.update(delta, game.head, { look: up ? null : game.head, happy: 1, hands: up ? { L: pet.spot(0.1, 0.62, 0.05), R: pet.spot(-0.1, 0.62, 0.05) } : null });
  }

  dispose() {
    this.gone = true;
    this.pet?.dispose();
    this.group.traverse((o) => { o.geometry?.dispose(); });
    this.group.removeFromParent();
  }
}
