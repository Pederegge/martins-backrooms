// Bamsene på gresset. Om dagen spretter de opp foran deg, klemmer deg og forsvinner igjen. De tar aldri liv.
// Når sola går ned, setter de seg, og så råtner de. De blir der hele natta og følger deg med blikket.
// Ser du en annen vei, er de nærmere neste gang du ser, og de nærmeste har reist seg og vil ha en klem. De gjør deg aldri noe.
// Når sola står opp, blir de hele og snille igjen.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { Drops } from '../verden/vann.js';
import { Figure } from './figur.js';
import { Voice } from './stemme.js';
import { GroundShadow } from './bakkeskygge.js';
import { wrap } from '../verden/smaatt.js';

const COLOURS = [[1.0, 0.13, 0.38], [1.0, 0.72, 0.03], [0.02, 0.70, 0.72], [0.38, 0.12, 1.0], [0.22, 0.85, 0.08]];
const SIZES = [1, 0.85, 1.12, 0.92, 1.05];
const FIRST = 5;             // sekunder før den første klemmen
const BETWEEN = [6, 11];     // og mellom dem
const HUG = 2.4;             // så lenge varer den
const POP = 0.45;            // sekunder den bruker på å sprette opp
const DEEP = 1.4;
const WALK = 0.7;
const NEAR = 0.5;            // så nær øynene dine er magen når den klemmer
const DUSK = 0.05;
const CREEP = [6, 11];       // sekunder mellom hver gang en av dem flytter seg om natta
const CLOSEST = 3.4;         // nærmere enn dette kommer de aldri av seg selv
const ROTS = 7;              // sekunder den bruker på å råtne
const HEALS = 2.5;           // og på å bli hel igjen
const STANDS = 8;            // nærmere enn dette står den med armene ute
const SHINE = [0.62, 0.7, 0.5]; // øynene i mørket

const { lerp: mix, smoothstep: smooth } = THREE.MathUtils;
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const soft = (delta, fast) => 1 - Math.exp(-delta * fast);

export class Bears {
  constructor(file, light, bane, scene, sound, context, buzz = () => {}) {
    this.bane = bane;
    this.buzz = buzz;
    this.group = new THREE.Group();
    this.voice = new Voice(context, bane, sound);
    this.bears = COLOURS.map((colour, i) => {
      const figure = new Figure(file, light, { own: true });
      figure.uniforms.uPlush.value = 1;
      const part = (name) => figure.meshes.find((m) => m.name === name).material;
      part('Kropp').color.setRGB(...colour.map((c) => 0.10 + 0.88 * c), THREE.LinearSRGBColorSpace).multiplyScalar(1.5);
      part('Råtten').color.setRGB(...colour.map((c) => 1.35 + 0.35 * c), THREE.LinearSRGBColorSpace); // litt av fargen er igjen
      figure.uniforms.uTorch.value = 0.25;
      this.group.add(figure.root);
      return { figure, shadow: new GroundShadow(this.group), eyes: [part('RåttenØyne').userData.glow], shine: 0, size: SIZES[i], x: 0, z: 0, turn: 0, state: 'borte', clock: 0, sunk: 1, colour };
    });
    scene.add(this.group);
    this.stars = COLOURS.map((c) => new Drops(scene, 26, c, { lit: { value: 1 }, size: 0.03 }));
    this.wait = FIRST;
    this.creep = CREEP[1];
    this.time = 0;
  }

  static livesOn(bane) { return bane.floor.some((f, i) => f && bane.outdoorsAt(i % 32, Math.floor(i / 32))); }

  reset() {
    this.wait = FIRST;
    this.hugging = null;
    for (const b of this.bears) { b.state = 'borte'; b.sunk = 1; b.open = false; b.figure.rot.set(0); b.figure.root.visible = b.shadow.mesh.visible = false; }
    for (const s of this.stars) s.clear();
  }

  // Kan en bamse stå her?
  free(x, z) {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    return this.bane.outdoorsAt(cx, cy) && !this.bane.blocked(cx, cy) && !this.bane.waterAt(cx, cy) && !this.bane.things.some((t) => t.type === 'ild' && t.x === cx && t.y === cy);
  }

  place(bear, x, z, turn, state) {
    Object.assign(bear, { x, z, turn, state, clock: 0, sunk: 1 });
  }

  update(delta, { head, forward, night, calm }) {
    this.time += delta;
    const day = night < DUSK;
    for (const s of this.stars) s.fly(delta);
    this.wait -= day && !calm ? delta : 0;
    if (day && !calm && this.wait <= 0 && !this.hugging) this.surprise(head, forward);
    if (day) this.wander(head);
    else if (!calm) this.sneak(delta, head, forward);
    for (const bear of this.bears) {
      if (bear.state === 'borte') { bear.figure.root.visible = false; continue; }
      bear.clock += delta;
      this[{ sprett: 'pop', klem: 'hug', går: 'walk', ned: 'leave', sitter: 'sit' }[bear.state]](delta, bear, head, day);
      this.show(delta, bear, head);
    }
    this.voice.update(this.hugging ? this.hugging.figure.root.position : head, head, { present: false, chasing: false });
  }

  // En av dem spretter opp av gresset, rett foran deg.
  surprise(head, forward) {
    this.wait = 0.5;
    const flat = v.copy(forward).setY(0);
    if (flat.lengthSq() < 0.05) return;
    flat.normalize();
    const x = head.x + flat.x * 1.5;
    const z = head.z + flat.z * 1.5;
    if (!this.free(x, z) || this.bane.wallsBetween(head.x, head.z, x, z)) return;
    const rest = this.bears.filter((b) => b.state === 'borte');
    const far = (b) => Math.hypot(b.x - head.x, b.z - head.z);
    const bear = rest[Math.floor(Math.random() * rest.length)] ?? this.bears.reduce((p, n) => (far(n) > far(p) ? n : p));
    this.place(bear, x, z, Math.atan2(-flat.x, -flat.z), 'sprett');
    this.hugging = bear;
    this.voice.once('boing', 0.8);
    this.voice.once('fnis', 0.7, undefined, 1.1 / bear.size);
    this.buzz(0.4, 120);
    const ground = this.bane.groundAt(x, z);
    this.stars[this.bears.indexOf(bear)].burst(26, ground, (d) => {
      const way = Math.random() * Math.PI * 2;
      d.at.set(x + Math.cos(way) * 0.3, ground + 0.1, z + Math.sin(way) * 0.3);
      d.speed.set(Math.cos(way) * 1.2, 2 + Math.random() * 2.2, Math.sin(way) * 1.2);
    });
  }

  // Resten rusler rundt der du kan se dem.
  wander(head) {
    if (this.bears.filter((b) => b.state === 'går').length >= 3) return;
    const bear = this.bears.find((b) => b.state === 'borte');
    if (!bear || this.bears.filter((b) => b.state === 'borte').length < 2) return;
    const way = Math.random() * Math.PI * 2;
    const far = 6 + Math.random() * 7;
    const [x, z] = [head.x + Math.sin(way) * far, head.z + Math.cos(way) * far];
    if (!this.free(x, z)) return;
    this.place(bear, x, z, Math.random() * 6, 'går');
  }

  face(bear, x, z, delta, fast) { bear.turn += wrap(Math.atan2(x - bear.x, z - bear.z) - bear.turn) * soft(delta, fast); }

  pop(delta, bear, head) {
    const t = bear.clock / POP;
    // Litt for høyt først, og så ned på gresset.
    bear.sunk = t >= 1 ? 0 : 1 - smooth(t, 0, 0.6) - 0.35 * Math.sin(Math.PI * smooth(t, 0.4, 1));
    this.face(bear, head.x, head.z, delta, 12);
    bear.figure.play('Klem', { speed: 0, fade: 0.05 }); // står med armene ut
    if (t < 1.15) return;
    bear.state = 'klem';
    bear.clock = 0;
    bear.figure.now?.reset();
    bear.figure.play('Klem', { fade: 0.1 });
    this.voice.once('spilledåse', 0.7);
  }

  hug(delta, bear, head, day) {
    const [dx, dz] = [head.x - bear.x, head.z - bear.z];
    const away = Math.hypot(dx, dz) || 1;
    const go = (away - NEAR) * soft(delta, 9);
    // Den følger med om du flytter deg, men gir slipp hvis du drar.
    if (away < 3 && this.bane.outdoorsAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL))) {
      bear.x += (dx / away) * go;
      bear.z += (dz / away) * go;
      this.face(bear, head.x, head.z, delta, 10);
    } else bear.clock = HUG;
    if (away < 0.9 && !bear.squeezed) { bear.squeezed = true; this.buzz(0.5, 350); }
    if (bear.clock < HUG) return;
    bear.squeezed = false;
    bear.state = 'går';
    bear.clock = 0;
    // Går sin vei bak deg etterpå, så den ikke står i veien.
    bear.goal = { x: bear.x - Math.sin(bear.turn - 0.9) * 4, z: bear.z - Math.cos(bear.turn - 0.9) * 4 };
    bear.waved = 0;
    bear.clock = -9;
    this.hugging = null;
    this.wait = mix(...BETWEEN, Math.random());
    this.voice.once('fnis', 0.5, undefined, 1.1 / bear.size);
  }

  walk(delta, bear, head, day) {
    bear.sunk = Math.max(0, bear.sunk - delta * 1.6);
    const away = Math.hypot(head.x - bear.x, head.z - bear.z);
    if (!day && away > 1.2) {
      bear.state = 'sitter';
      bear.clock = -Math.random() * 3;
      bear.figure.rot.turn({ wait: 1.5 - bear.clock + Math.random() * 3, long: ROTS });
      // Spilledåsa i den første går tom.
      if (this.bears.filter((b) => b.state === 'sitter').length === 1) this.voice.once('spilledåse', 0.45, undefined, 0.42);
      return;
    }
    if (away > 17) { bear.state = 'ned'; bear.clock = 0; return; }
    if (bear.clock > 0 && away < 5 && !bear.waved) { bear.waved = 2.5; }
    if (bear.waved > 0) {
      // Vinker når du kommer.
      bear.waved -= delta;
      this.face(bear, head.x, head.z, delta, 5);
      bear.figure.play('Vink');
      if (bear.waved <= 0) { bear.waved = 0; bear.clock = -9; }
      return;
    }
    if (!bear.goal || Math.hypot(bear.goal.x - bear.x, bear.goal.z - bear.z) < 0.3) {
      const way = bear.turn + (Math.random() - 0.5) * 3;
      bear.goal = { x: bear.x + Math.sin(way) * 3, z: bear.z + Math.cos(way) * 3 };
    }
    this.face(bear, bear.goal.x, bear.goal.z, delta, 4);
    const [x, z] = [bear.x + Math.sin(bear.turn) * WALK * delta, bear.z + Math.cos(bear.turn) * WALK * delta];
    const ahead = [x + Math.sin(bear.turn) * 0.4, z + Math.cos(bear.turn) * 0.4];
    // De går ikke inn i deg eller hverandre, men de får alltid gå vekk.
    const others = [head, ...this.bears.filter((b) => b !== bear && b.state !== 'borte')];
    const crowded = others.some((o) => Math.hypot(o.x - x, o.z - z) < Math.min(1, Math.hypot(o.x - bear.x, o.z - bear.z)));
    if (this.free(...ahead) && !this.bane.wallsBetween(bear.x, bear.z, ...ahead) && !crowded) { bear.x = x; bear.z = z; }
    else { bear.goal = null; bear.turn += 2 * delta + 0.4; }
    bear.figure.play('Gå', { speed: 1.05 / bear.size });
  }

  leave(delta, bear) {
    bear.sunk += delta * 1.5;
    if (bear.sunk >= 1) bear.state = 'borte';
  }

  // Natt. De sitter der de satte seg.
  sit(delta, bear, head, day) {
    if (bear === this.hugging) this.hugging = null;
    bear.sunk = Math.max(0, bear.sunk - delta * 1.6);
    if (day) {
      Object.assign(bear, { state: 'går', clock: 0, open: false });
      bear.figure.rot.turn({ goal: 0, long: HEALS });
      return;
    }
    if (bear.open) bear.figure.play('Klem', { speed: 0, fade: 0 });
    else if (bear.clock > 0) bear.figure.play('Sitt', { fade: 0.8 });
  }

  // Den som ikke er i synsfeltet, flytter seg litt nærmere og sitter helt stille igjen.
  sneak(delta, head, forward) {
    this.creep -= delta;
    if (this.creep > 0) return;
    const long = Math.hypot(forward.x, forward.z) || 1;
    const seen = (x, z) => ((x - head.x) * forward.x + (z - head.z) * forward.z) / (long * (Math.hypot(x - head.x, z - head.z) || 1)) > 0.2;
    for (const bear of this.bears) {
      const away = Math.hypot(bear.x - head.x, bear.z - head.z);
      if (bear.state !== 'sitter' || bear.clock < 3 || away < CLOSEST + 1 || away > 24 || seen(bear.x, bear.z)) continue;
      const near = Math.max(CLOSEST, away * 0.6) / away;
      const [x, z] = [mix(head.x, bear.x, near), mix(head.z, bear.z, near)];
      if (!this.free(x, z) || this.bane.wallsBetween(bear.x, bear.z, x, z) || this.bears.some((b) => b !== bear && b.state !== 'borte' && Math.hypot(b.x - x, b.z - z) < 1.5)) continue;
      Object.assign(bear, { x, z, turn: Math.atan2(head.x - x, head.z - z), look: 0, open: away * near < STANDS });
      this.creep = mix(...CREEP, Math.random());
      return;
    }
  }

  show(delta, bear, head) {
    const { figure } = bear;
    const { root } = figure;
    const away = Math.hypot(bear.x - head.x, bear.z - head.z);
    root.visible = away < 26 && bear.sunk < 1;
    bear.shadow.lay(bear.x, 0, bear.z, root.visible ? 0.75 * bear.size * (1 - bear.sunk) : 0, figure, (a, b) => this.bane.groundAt(a, b));
    root.position.set(bear.x, this.bane.groundAt(bear.x, bear.z) - bear.sunk * DEEP * bear.size, bear.z);
    root.rotation.set(0, bear.turn, 0);
    root.scale.setScalar(bear.size);
    if (!root.visible) return;
    figure.update(delta, head);
    // Øynene fanger lyset i mørket, som på et dyr.
    bear.shine = mix(bear.shine, bear.state === 'sitter' && bear.clock > 2 ? 1 : 0, soft(delta, 0.7));
    for (const eye of bear.eyes) eye.setRGB(...SHINE).multiplyScalar(bear.shine);
    // Den råtne løfter hodet, så du ser munnen.
    if (!bear.open) figure.bones.Hode.rotateX(-0.42 * figure.rot.value);
    // Bare hodet følger etter deg, sakte, og så langt rundt at det ikke stemmer helt.
    const { Hode } = figure.bones;
    const want = bear.state === 'sitter' && bear.clock > 2 ? THREE.MathUtils.clamp(wrap(Math.atan2(head.x - bear.x, head.z - bear.z) - bear.turn), -2.4, 2.4) : 0;
    bear.look = mix(bear.look ?? 0, want, soft(delta, want ? 0.9 : 6));
    if (Math.abs(bear.look) > 0.01) {
      root.updateWorldMatrix(true, true);
      Hode.parent.getWorldQuaternion(q);
      Hode.getWorldQuaternion(r).premultiply(new THREE.Quaternion().setFromAxisAngle(w.set(0, 1, 0), bear.look));
      Hode.quaternion.copy(q.invert().multiply(r));
    }
  }

  dispose() {
    this.voice.stop();
    for (const { figure } of this.bears) figure.dispose();
    for (const s of this.stars) { s.points.geometry.dispose(); s.points.material.dispose(); s.points.removeFromParent(); }
    this.group.removeFromParent();
  }
}
