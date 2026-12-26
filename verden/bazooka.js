// Bazookaen du finner blant vrakene i stormen. Den ligger på skulderen og sikter dit høyre hånd peker. Rakettene søker litt mot målet.
// Etter hvert skudd er røret tomt. Da tar du en rakett fra stativet foran med venstre hånd og drar den bakover inn i luken.
import * as THREE from 'three';
import { shared } from './flater.js';
import { Pile } from './ruinlys.js';
import { Blasts } from './smell.js';

const FAST = 34;       // meter i sekundet
const AGAIN = 0.9;     // sekunder før den kan skyte igjen, om den er ladd
const RACK = new THREE.Vector3(-0.12, 0.14, -0.42); // der rakettene sitter, sett fra høyre hånd
const HATCH = new THREE.Vector3(-0.1, 0.13, -0.02); // og luken de skal inn i
const REACH = { take: 0.2, load: 0.11, lose: 0.75 }; // så nær må venstre hånd være for å ta en og for å lade, og så langt unna mister du den
const ALONE = 1.3;     // sekunder det tar når det går av seg selv: på skjerm, eller når venstre hånd ikke er å se
export const HELP = 0.12; // så skjevt kan du sikte og fortsatt treffe, i radianer

function model(mats) {
  const pile = new Pile();
  const [green, dark, bare] = [[0.62, 0.72, 0.42], [0.3, 0.3, 0.32], [1.0, 0.92, 0.8]];
  // Løpet ligger langs z, og munningen er mot minus z. Hånden er ved origo.
  pile.tube([0, 0.13, 0.62], [0, 0.13, -0.6], 0.066, green, 28);
  // Munningen og trakten bakpå utvider seg.
  pile.tube([0, 0.13, -0.56], [0, 0.13, -0.68], 0.07, dark, 28, 0.09);
  pile.tube([0, 0.13, 0.56], [0, 0.13, 0.78], 0.07, dark, 28, 0.112);
  for (const z of [-0.52, -0.3, 0.125, 0.4, 0.56]) pile.tube([0, 0.13, z + 0.014], [0, 0.13, z - 0.014], 0.074, bare, 28);
  // Varmeskjoldet mot kinnet, med hull.
  pile.tube([0, 0.133, 0.36], [0, 0.133, 0.1], 0.079, [0.5, 0.36, 0.26], 28);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) pile.box([s * 0.068, 0.17, 0.13 + i * 0.05], [0.012, 0.012, 0.026], { tint: [0.08, 0.08, 0.08], turn: new THREE.Matrix4().makeRotationZ(s * -0.5) });
  // Grepet, avtrekkeren og håndtaket foran.
  pile.tube([0, 0.07, -0.004], [0, -0.065, 0.034], 0.02, dark, 14, 0.023);
  pile.tube([0, 0.07, -0.24], [0, -0.05, -0.236], 0.018, dark, 14, 0.021);
  pile.box([0, 0.066, -0.06], [0.022, 0.03, 0.2], { tint: dark });
  pile.tube([0, 0.05, -0.05], [0, 0.018, -0.056], 0.006, bare, 8);
  pile.tube([0, 0.012, -0.018], [0, 0.012, -0.09], 0.005, dark, 8);
  pile.tube([0, 0.012, -0.09], [0, 0.05, -0.1], 0.005, dark, 8);
  // Skulderstøtten.
  pile.box([0, 0.035, 0.27], [0.05, 0.03, 0.17], { tint: [0.34, 0.27, 0.2] });
  pile.box([0, 0.055, 0.2], [0.02, 0.05, 0.03], { tint: dark });
  // Kikkerten.
  pile.tube([-0.07, 0.215, -0.08], [-0.07, 0.215, -0.24], 0.021, dark, 18, 0.026);
  pile.tube([-0.07, 0.215, -0.235], [-0.07, 0.215, -0.25], 0.031, bare, 18);
  pile.box([-0.05, 0.19, -0.16], [0.05, 0.022, 0.05], { tint: dark });
  // Siktet foran, og reima som henger under løpet.
  pile.box([0, 0.215, -0.5], [0.006, 0.04, 0.008], { tint: bare });
  let last = [0.03, 0.07, -0.46];
  for (let i = 1; i <= 9; i++) { const t = i / 9, next = [0.03 + 0.03 * Math.sin(t * 3.14), 0.07 - 0.17 * Math.sin(t * 3.14), -0.46 + 0.96 * t]; pile.box(last.map((c, k) => (c + next[k]) / 2), [0.026, 0.005, Math.hypot(next[1] - last[1], next[2] - last[2]) + 0.006], { tint: [0.42, 0.36, 0.26], turn: new THREE.Matrix4().makeRotationX(-Math.atan2(next[1] - last[1], next[2] - last[2])) }); last = next; }
  const root = new THREE.Group();
  root.add(pile.mesh(mats.iron));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24).rotateY(Math.PI).translate(0, 0.13, -0.683), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide }));
  root.add(hole);
  // Luken på venstre side av røret: et mørkt hull, og et lokk som henger ned når røret er tomt.
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.085).rotateY(-Math.PI / 2).translate(-0.071, 0.13, -0.02), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide }));
  const lid = new Pile();
  lid.box([-0.005, 0.05, 0], [0.01, 0.1, 0.25], { tint: [0.6, 0.56, 0.5] });
  lid.box([-0.018, 0.085, 0], [0.026, 0.012, 0.07], { tint: dark });
  const hatch = lid.mesh(mats.iron);
  hatch.position.set(-0.07, 0.08, -0.02);
  root.add(gap, hatch);
  root.userData = { gap, hatch };
  return root;
}

export class Bazooka {
  // targets() er en liste med { position, radius, hit(sted) }. load er rakettene du begynner med, og most er så mange du kan bære.
  // onEmpty() kalles når du skyter uten å ha noen igjen, og onMiss() når raketten bommer.
  constructor(game, group, mats, { targets, puffs, ground, load = 6, most = load, onEmpty = () => {}, onMiss = () => {} }) {
    Object.assign(this, { game, group, targets, puffs, ground, most, onEmpty, onMiss, owned: false, wait: 0, flying: [], down: false, ready: true, empty: 0, opened: 0 });
    this.root = model(mats);
    group.add(this.root);
    const nose = new Pile();
    nose.tube([0, 0, 0.16], [0, 0, -0.12], 0.045, [0.55, 0.62, 0.4], 16);
    nose.tube([0, 0, -0.1], [0, 0, -0.13], 0.05, [1, 0.92, 0.8], 16);
    for (let i = 0; i < 4; i++) nose.box([0, 0, 0.13], [0.15, 0.006, 0.07], { tint: [0.4, 0.4, 0.4], turn: new THREE.Matrix4().makeRotationZ(i * Math.PI / 4) });
    nose.add(new THREE.ConeGeometry(0.05, 0.16, 16).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, -0.2), [1.3, 0.4, 0.2]);
    this.rocket = nose.geometry();
    this.mats = mats;
    // Siktet: en ring der raketten treffer. Den blir rød når den har målet.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 8;
    this.ring.visible = false;
    group.add(this.ring);
    // Rakettene du har igjen, som prikker rundt siktet og i holderen på siden av løpet.
    this.dots = Array.from({ length: most }, (_, i) => {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), this.ring.material);
      const a = Math.PI * (0.5 + 0.13 * ((most - 1) / 2 - i)) + Math.PI;
      dot.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0);
      dot.renderOrder = 8;
      this.ring.add(dot);
      return dot;
    });
    this.spare = Array.from({ length: most }, (_, i) => {
      const m = new THREE.Mesh(this.rocket, mats.iron);
      m.scale.setScalar(0.62);
      m.position.set(i % 2 ? 0.105 : -0.105, 0.2 - 0.062 * (i >> 1), RACK.z);
      this.root.add(m);
      return m;
    });
    // Raketten du holder i venstre hånd mens du lader.
    this.shell = new THREE.Mesh(this.rocket, mats.iron);
    this.shell.scale.setScalar(0.62);
    this.shell.visible = false;
    group.add(this.shell);
    this.blasts = new Blasts(group, shared.uNoise);
    this.fill(load);
  }

  // Så mange raketter har du. Svarer med hvor mange det ble plass til.
  fill(n) {
    const was = this.load ?? 0;
    this.load = Math.min(this.most, Math.max(0, n));
    this.rack();
    this.dots.forEach((m, i) => { m.visible = i < this.load; });
    return this.load - was;
  }

  // Den som ligger i røret eller i hånden din, sitter ikke i stativet.
  rack() {
    const left = this.load - (this.ready && this.owned ? 1 : 0) - (this.holding ? 1 : 0);
    this.spare.forEach((m, i) => { m.visible = i < left; });
  }

  // Legger den et sted, så noen kan finne den.
  lie(at, turn) {
    this.root.visible = true;
    this.root.position.copy(at);
    this.root.rotation.set(0.35, turn, 0.3);
  }

  take() {
    this.owned = true;
    this.wait = 0.6;
    this.ready = this.load > 0;
    this.rack();
  }

  // Du har den ikke lenger. Modellen blir der den er, så den kan kastes.
  drop() {
    this.owned = this.ring.visible = false;
    this.let();
  }

  let() { this.holding = this.shell.visible = false; this.rack(); }

  // Røret er tomt: venstre hånd tar en rakett og drar den inn i luken.
  reload(delta, hand) {
    const { game, root, shell } = this;
    const { gap, hatch } = root.userData;
    const open = this.ready || !this.owned ? 0 : 1;
    this.opened += (open - this.opened) * (1 - Math.exp(-delta * 14));
    hatch.rotation.z = 2.3 * this.opened;
    gap.visible = this.opened > 0.05;
    if (this.ready || !this.load) { this.empty = 0; if (this.holding) this.let(); return; }
    this.empty += delta;
    if (!game.inVR || !hand) {
      // Går av seg selv: raketten glir bakover fra stativet.
      this.holding = true;
      const t = Math.min(1, Math.max(0, this.empty - 0.35) / (ALONE - 0.35));
      this.show(root.localToWorld(shell.position.lerpVectors(RACK, HATCH, t * t * (3 - 2 * t))));
      if (this.empty > ALONE) this.shut();
      return;
    }
    if (!this.knows && this.empty > 0.5 && (this.asked = (this.asked ?? 0) - delta) < 0) { this.asked = 6; game.say('Grab a rocket.\nPull it back!', 4); }
    const palm = hand.position.clone().addScaledVector(hand.direction, 0.06);
    const at = root.worldToLocal(palm.clone());
    if (!this.holding) {
      if (at.distanceTo(RACK) > REACH.take) return;
      this.holding = true;
      this.rack();
      game.sound?.from('metall', palm.toArray(), { level: 0.6, rate: 1.7, reach: 2 });
      game.shudder(0.4, 50);
    }
    hand.hold = 1;
    this.show(palm.clone().addScaledVector(shell.position.set(0, 0, -1).applyQuaternion(root.quaternion), 0.09)); // den stikker fram foran hånden
    if (at.z > HATCH.z - REACH.load && at.distanceTo(HATCH) < REACH.load * 2.6) this.shut();
    else if (at.distanceTo(RACK) > REACH.lose) this.let();
  }

  show(at) {
    const { shell, root } = this;
    shell.visible = true;
    shell.position.copy(at);
    shell.quaternion.copy(root.quaternion);
    this.rack();
  }

  // Luken smeller igjen, og den er klar.
  shut() {
    const { game } = this;
    this.ready = this.knows = true;
    this.wait = 0.15;
    this.let();
    game.sound?.from('metall', this.root.localToWorld(HATCH.clone()).toArray(), { level: 1.1, rate: 0.8, reach: 2 });
    game.sound?.once('knapp');
    game.shudder(0.7, 90);
  }

  sheathe() { this.ring.visible = this.shell.visible = false; if (this.owned) this.root.visible = false; }

  trigger(side) {
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if ({ left: 'L', right: 'R' }[s.handedness] === side) return Boolean(s.gamepad?.buttons[0]?.pressed);
    return false;
  }

  // Svarer sant når du skyter.
  carry(delta, hands, camera, clicked) {
    const { game, root } = this;
    if (!this.owned) return false;
    const hand = hands.R;
    root.visible = !game.inVR || Boolean(hand);
    this.wait = Math.max(0, this.wait - delta);
    if (root.visible) this.shell.visible = this.holding ?? false;
    this.kick = Math.max(0, (this.kick ?? 0) - delta * 4);
    if (game.inVR && !hand) { this.ring.visible = this.shell.visible = false; return false; } // hånden er ute av syne et øyeblikk
    const way = new THREE.Vector3();
    if (hand) {
      way.copy(hand.direction);
      hand.hold = 1;
      root.position.copy(hand.position);
    } else {
      camera.getWorldDirection(way);
      root.position.set(0.2, -0.27, -0.2).applyMatrix4(camera.matrixWorld);
    }
    // Båten kaster på seg, og løpet er tungt å holde i ro.
    if (this.sway) way.addScaledVector(new THREE.Vector3(-way.z, 0, way.x).normalize(), this.sway.x).add(new THREE.Vector3(0, this.sway.y, 0)).normalize();
    root.up.set(0, 1, 0);
    root.lookAt(root.position.clone().sub(way)); // munningen er mot minus z
    root.position.addScaledVector(way, -0.09 * this.kick);
    root.updateMatrixWorld(true);
    this.ring.visible = root.visible;
    if (!root.visible) return false;
    this.reload(delta, hands.L);
    const muzzle = root.localToWorld(new THREE.Vector3(0, 0.13, -0.75));
    let goal = null;
    let best = this.help ?? HELP;
    for (const t of this.targets()) {
      if (t.closed) continue; // den holder armene foran
      const to = t.position.clone().sub(muzzle);
      const off = Math.max(0, to.angleTo(way) - Math.atan(t.radius / to.length()));
      if (off < best) { best = off; goal = t; }
    }
    const spot = goal ? goal.position.clone() : muzzle.clone().addScaledVector(way, 30);
    this.ring.position.lerp(spot, Math.min(1, delta * 16));
    this.ring.lookAt(game.head);
    this.ring.scale.setScalar(this.ring.position.distanceTo(game.head) * 0.055 * (1 + 0.8 * (this.wait / AGAIN)));
    this.ring.material.color.set(!this.load || !this.ready ? 0x8a8a84 : goal ? 0xff3a20 : 0xffffff);
    this.ring.material.opacity = this.wait || !this.ready ? 0.3 : 0.85;
    const pressed = game.inVR ? this.trigger('R') : clicked;
    const fire = pressed && !this.down && !this.wait;
    this.down = game.inVR && pressed;
    if (!fire) return false;
    if (!this.load) {
      this.wait = 0.4;
      game.sound.once('knapp');
      this.onEmpty();
      return false;
    }
    if (!this.ready) { this.wait = 0.3; if (game.inVR) game.sound.once('knapp'); return false; }
    this.ready = false;
    this.fill(this.load - 1);
    this.wait = AGAIN;
    this.kick = 1;
    const mesh = new THREE.Mesh(this.rocket, this.mats.iron);
    mesh.position.copy(muzzle);
    this.group.add(mesh);
    this.flying.push({ mesh, way: way.clone(), goal, left: 3 });
    game.sound.once('bazooka');
    game.shudder(1, 260);
    const back = root.localToWorld(new THREE.Vector3(0, 0.13, 0.9));
    for (let i = 0; i < 4; i++) this.puffs.puff(back.x, back.y, back.z, 0.9, 1, -way.x * (3 + 2 * i), 0.4, -way.z * (3 + 2 * i));
    return true;
  }

  fly(delta) {
    for (const f of [...this.flying]) {
      const { position } = f.mesh;
      f.left -= delta;
      if (f.goal) f.way.lerp(f.goal.position.clone().sub(position).normalize(), Math.min(1, delta * 3)).normalize();
      const before = position.clone();
      position.addScaledVector(f.way, FAST * delta);
      f.mesh.lookAt(position.clone().sub(f.way));
      f.smoke = (f.smoke ?? 0) - delta;
      if (f.smoke < 0) { f.smoke = 0.035; this.puffs.puff(before.x, before.y, before.z, 0.7, 1.1, 0, 0.3, 0); }
      const hit = this.targets().find((t) => {
        const line = new THREE.Line3(before, position);
        return line.closestPointToPoint(t.position, true, new THREE.Vector3()).distanceTo(t.position) < t.radius;
      });
      if (!hit && f.left > 0 && position.y > Math.max(-0.3, this.ground(position.x, position.z))) continue;
      this.burst(position, hit ? 5.2 : 3.2, Boolean(hit));
      if (hit) hit.hit(position.clone()); else this.onMiss();
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
    }
    this.blasts.update(this.game.head);
  }

  // hit er sant når raketten traff blekkspruten.
  burst(at, size, hit) {
    const wet = this.sea !== false && !hit && at.y < 3; // i arenaen er det sand og ikke vann
    this.blasts.burst(at, size, hit);
    const { puffs } = this;
    for (let i = 0; i < 9; i++) { const a = i * 0.7; puffs.puff(at.x, at.y, at.z, size * 0.8, 2, Math.cos(a) * size * 1.2, 1 + 2 * Math.random(), Math.sin(a) * size * 1.2); }
    // I vannet slår den opp en søyle som faller ned igjen.
    if (wet) for (let i = 0; i < 9; i++) puffs.puff(at.x + (Math.random() - 0.5) * 1.6, 0.6 + i * 0.5, at.z + (Math.random() - 0.5) * 1.6, 2.4 + 0.2 * i, 1.5 + 0.08 * i, (Math.random() - 0.5) * 2, 9 + 1.3 * i, (Math.random() - 0.5) * 2);
    const { sound } = this.game;
    const spot = at.toArray();
    sound.from('eksplosjon', spot, { level: 3.4, rate: hit ? 0.82 : 1, reach: 16 });
    if (hit) sound.from('titantramp', spot, { level: 2, rate: 0.7, reach: 16 }); // dypet i smellet
    if (wet) sound.from('plaskstor', spot, { level: 1.6, rate: 0.8, reach: 10 });
    this.game.shudder(hit ? 1 : 0.6, hit ? 480 : 300);
  }

  clear() { for (const f of this.flying) f.mesh.removeFromParent(); this.flying = []; this.blasts.clear(); }
}
