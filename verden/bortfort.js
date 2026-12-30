// Når porten på første bane er åpen og du kommer mot den, ser du Kiki. En vakt bærer henne inn i portalen, og hun strekker seg etter deg.
// Du går etter, men portalen fører deg til havet, og der er hun ikke. Neste gang du ser henne, henger hun i et bur over ruinbyen, se fangeskip.js.
// Ingenting flytter deg mens det skjer. Du kan løpe mot henne, men du rekker det aldri.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { Figure } from '../monstre/figur.js';
import { bendArm } from '../monstre/kropp.js';
import { FRIENDS } from './apeliv.js';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { CELL } from './bane.js';
import { COMPASS } from './smaatt.js';
import { loadGuards } from './vakter.js';

const V = (...a) => new THREE.Vector3(...a);
const [SEES, CLOSE] = [12, 6];  // så langt unna begynner det når du ser mot porten, og så nær når du ikke gjør det
const STARTS = 5.4;             // meter foran porten vakten er da
const WALKS = 1.35;             // meter i sekundet. Kommer du nærmere enn RUSH, løper han
const [RUSH, RUNS] = [3.2, 3];
// Hun ligger over den venstre skulderen hans: magen hennes er på skulderen, overkroppen henger ned mot deg, og armen hans ligger rundt livet på henne.
const HANGS = 1.9;              // så mye er hun bøyd framover, i radianer. Mindre enn dette, og det ser ut som om hun sitter på skulderen
const BELLY = V(0, 0.2, 0.05);  // stedet på henne som ligger på skulderen, målt fra bunnen av kroppen
const ON = [0.02, 0.12, 0.12];  // og så langt ut, opp og bakover fra leddet i skulderen det ligger
const WAIST = [-0.04, 0.4, 0.24]; // der hånden hans tar tak, målt på henne: til siden, oppover og framover. Armen går utenpå henne og inn under brystet, så du ser at han holder
const GRABS = 6.5;              // så fort griper hun etter deg, i radianer i sekundet
const [HOLDS, PULLED] = [1.15, 0.45]; // hun får tak i kanten og holder så lenge, og så lang tid tar rykket
const GLIMPSE = 0.35;            // er du helt framme hos henne, rekker du så vidt å strekke ut hånda
const AFTER = 0.9;              // før du kan gå etter
const smooth = THREE.MathUtils.smoothstep;

export class Taken {
  constructor(quest, portal) {
    const { game, bane } = quest;
    const [dx, dy] = COMPASS[game.wayOut(portal, bane)];
    Object.assign(this, { quest, game, time: 0, state: 'venter', out: { x: dx, z: dy }, far: STARTS, held: 0 });
    this.gate = V((portal.x + 0.5) * CELL, bane.groundAt((portal.x + 0.5) * CELL, (portal.y + 0.5) * CELL), (portal.y + 0.5) * CELL);
    this.group = new THREE.Group();
    this.group.visible = false;
    quest.group.add(this.group);
    game.sound.prepare?.('sjimp-skrik', 'sjimp-klynk2', 'apeop-kiki', 'steg', 'metall', 'loft');
    Promise.all([loadApes(), loadGuards()]).then(([apes, { f }]) => {
      if (this.gone) return;
      this.kiki = new Chimp(bodyOf(apes, FRIENDS[1]), game.figureLight, this.group, { x: this.gate.x, z: this.gate.z, heading: 0, whole: true });
      // Blomsten har hun mistet på veien, så håret er tomt til hun er fri.
      this.guard = new Figure(f, game.figureLight, { own: true, form: formOf('vakt') });
      this.guard.uniforms.uSkin.value = 0.6;
      this.guard.uniforms.uAura.value.set(0.012, 0.014, 0.013);
      this.kiki.figure.uniforms.uAura.value.set(0.012, 0.014, 0.013);
      this.guard.play('Bær', { speed: WALKS / 1.9 });
      this.group.add(this.guard.root);
      game.cold = true;
    }).catch((error) => { console.error(error); this.state = 'borte'; });
  }

  // Så lenge dette går, slipper ingen gjennom porten.
  get busy() { return this.state === 'bæres' || this.state === 'holder' || this.state === 'dras' || (this.state === 'borte' && this.time < AFTER); }

  noise(name, at, more) { this.game.sound.from(name, [at.x, at.y, at.z], more); }

  next(state) { this.state = state; this.time = 0; }

  update(delta) {
    const { game, gate, out, kiki, guard } = this;
    if (!kiki) return;
    const { head, forward: f } = game;
    this.time += delta;
    if (this.state === 'venter') {
      if (this.time < 1.5 || game.scare || game.trip) return;
      const [dx, dz] = [gate.x - head.x, gate.z - head.z];
      const far = Math.hypot(dx, dz);
      const seen = far < SEES && (dx * f.x + dz * f.z) / (far * (Math.hypot(f.x, f.z) || 1)) > 0.8;
      if (!(seen || far < CLOSE) || game.bane.wallsBetween(head.x, head.z, gate.x + 1.2 * out.x, gate.z + 1.2 * out.z)) return;
      this.far = Math.max(1.4, Math.min(STARTS, far - 3.2)); // aldri oppå deg
      this.group.visible = true;
      this.next('bæres');
      this.noise('sjimp-skrik', { ...this.at(this.far), y: 1.5 }, { level: 2.2, rate: 1.12, reach: 14 });
      game.sound.listen?.(4);
      game.say('Kiki!', 2.5);
    }
    if (this.state === 'borte') { if (this.time > AFTER) this.group.visible = false; return; }
    for (const m of game.monsters) if (m.hunter && m.root.visible) m.hunter.stun = Math.max(m.hunter.stun, 0.4); // ingenting tar deg mens du ser på
    const near = Math.hypot(kiki.x - head.x, kiki.z - head.z);
    if (this.state === 'bæres') {
      this.far -= (near < RUSH || this.hurry ? RUNS : WALKS) * delta;
      this.step = (this.step ?? 0) - delta;
      if (this.step < 0) { this.step = 0.5; this.noise('steg', this.at(this.far), { level: 1.1, rate: 0.7, reach: 7 }); }
      if (this.far <= -0.1) {
        this.next('holder');
        this.noise('metall', { ...this.at(0), y: 1.4 }, { level: 1.2, rate: 1.4, reach: 7 });
        this.noise('apeop-kiki', { ...this.at(0.4), y: 1.4 }, { level: 2, reach: 12 });
      }
    } else if (this.state === 'holder' && (this.time > HOLDS || (near < 1.6 && this.time > GLIMPSE))) {
      this.next('dras');
      this.noise('sjimp-skrik', { ...this.at(0), y: 1.4 }, { level: 2.4, rate: 1.2, reach: 14 });
      this.noise('loft', { ...this.at(0), y: 1.4 }, { level: 1.6, reach: 9 });
    } else if (this.state === 'dras' && this.time > PULLED) {
      kiki.root.visible = guard.root.visible = false;
      this.next('borte');
      game.shudder?.(0.7, 300);
      game.spark?.(V(gate.x + 0.2 * out.x, gate.y + 1.3, gate.z + 0.2 * out.z), 50);
      return;
    }
    this.pose(delta, head);
  }

  // Stedet så langt foran porten.
  at(far) { return V(this.gate.x + far * this.out.x, this.gate.y, this.gate.z + far * this.out.z); }

  get walking() { return this.state === 'bæres'; }

  // Hvor langt inn i lyset hun er dratt.
  get pull() { return this.state === 'dras' ? smooth(this.time, 0, PULLED) : 0; }

  pose(delta, head) {
    const { kiki, guard, out, gate, pull, walking } = this;
    // Vakten går inn i lyset med ryggen til deg.
    const walk = this.at(walking ? this.far : -0.15);
    guard.root.visible = walking;
    guard.root.position.copy(walk);
    guard.root.rotation.y = Math.atan2(-out.x, -out.z);
    guard.update(delta, head); // lyset i gangen faller på ham også
    if (walking) { this.sway?.(); this.carry(delta, head); return; }
    const bob = 0.02 * Math.sin(this.time * 31);
    const spot = this.at(0.36 - 0.7 * pull);
    Object.assign(kiki, { x: spot.x, z: spot.z, ground: gate.y + 0.98 + bob, heading: Math.atan2(out.x, out.z) });
    const t = this.time;
    const reach = (s) => {
      const way = V(head.x - kiki.x, 0, head.z - kiki.z).setLength(0.5);
      return V(kiki.x + way.x + s * 0.62 * way.z, kiki.ground + 0.44 + 0.08 * Math.sin(t * 11 + s), kiki.z + way.z - s * 0.62 * way.x); // på hver side, så du ser ansiktet hennes
    };
    // Kanten på porten er på siden av henne.
    const edge = (s) => V(gate.x + 0.72 * s * out.z + 0.12 * out.x, gate.y + 1.65, gate.z - 0.72 * s * out.x + 0.12 * out.z);
    kiki.update(delta, head, { look: head, mood: 'horror', hands: { L: reach(1), R: pull < 0.5 ? edge(-1) : reach(-1) } });
    this.light(0.6);
    kiki.root.scale.setScalar(FRIENDS[1].size * (1 - 0.75 * pull));
  }

  // Porten lyser bak henne, så uten et lys forfra er hun bare en skygge. Mer enn dette, og hun lyser mot alt rundt.
  light(much) {
    const { kiki, guard, out, gate } = this;
    for (const [figure, share] of [[kiki.figure, 1], [guard, 1.4]]) {
      figure.uniforms.uLamp.value.set(0.85, 0.9, 0.8).multiplyScalar(much * share);
      figure.uniforms.uLampAt.value.set(kiki.x + 1.3 * out.x, gate.y + 2.1, kiki.z + 1.3 * out.z);
    }
  }

  // Kalles når vakten står slik han skal dette bildet. Hun følger skulderen hans, så hun aldri svever ved siden av.
  carry(delta, head) {
    const { kiki, guard, out, time: t } = this;
    const { root } = kiki;
    const size = FRIENDS[1].size;
    const heading = Math.atan2(out.x, out.z);
    guard.root.updateWorldMatrix(true, true);
    const on = guard.bones.OverarmL;
    const place = on.getWorldPosition(V()).add(V(-ON[0] * out.z + ON[2] * out.x, ON[1], ON[0] * out.x + ON[2] * out.z));
    const near = 1 - smooth(Math.hypot(head.x - place.x, head.z - place.z), 1.6, 6); // jo nærmere du er, jo mer strekker hun seg
    const lies = new THREE.Quaternion().setFromEuler(new THREE.Euler(HANGS - 0.14 * near + 0.05 * Math.sin(t * 12), heading, 0, 'YXZ'));
    const foot = place.clone().sub(BELLY.clone().multiplyScalar(size).applyQuaternion(lies));
    Object.assign(kiki, { x: foot.x, z: foot.z, ground: foot.y, heading });
    // Hendene strekker seg mot deg. Kroppen bøyes etterpå, så målene regnes tilbake til slik hun er før det.
    const way = V(head.x - place.x, 0, head.z - place.z).setLength(1);
    const upright = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), heading);
    const back = lies.clone().invert();
    // Den ene hånden griper etter deg mens den andre trekkes til seg, om og om igjen.
    const grabs = (s) => 0.72 + (0.25 + 0.25 * near) * (0.5 + 0.5 * Math.sin(t * GRABS + (s > 0 ? 0 : Math.PI)));
    const reach = (s) => V(place.x + grabs(s) * way.x + s * 0.27 * way.z, place.y - 0.38 + 0.12 * near + 0.05 * Math.sin(t * 11 + s), place.z + grabs(s) * way.z - s * 0.27 * way.x)
      .sub(foot).applyQuaternion(back).applyQuaternion(upright).add(foot);
    kiki.update(delta, head, { nod: { x: -1.5, y: 0.12 * Math.sin(t * 3), z: 0.22 + 0.1 * Math.sin(t * 2.3) }, mood: 'horror', hands: { L: reach(1), R: reach(-1) } });
    root.scale.setScalar(size);
    root.quaternion.copy(lies);
    root.position.copy(foot);
    // Armen hans ligger over henne, og hånden holder rundt livet.
    const hand = V(...WAIST).multiplyScalar(size).applyQuaternion(lies).add(foot);
    const across = V(1, 0.1, 0).applyQuaternion(lies);
    on.scale.setScalar(1);
    bendArm(guard.bones, 'L', { position: hand, direction: across, elbow: V(-out.z + 1.2 * out.x, -0.1, out.x + 1.2 * out.z) }, guard.root.rotation.y);
    this.light(0.3);
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    this.kiki?.dispose();
    this.guard?.dispose();
    this.group.removeFromParent();
  }
}
