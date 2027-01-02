// Frukten dyret ditt liker. Den ligger på faste steder i den store jungelen og synes bare når dyret er med deg og er sultent.
// Du tar den med hånda, eller går bort til den på skjermen, og så kommer dyret og hopper opp etter den. Selve måltidet står i dyrevenn.js, og veksten i dyret.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { feedPet, fullPet, growth, nameOfPet, petAway, petKind } from './dyret.js';
import { Pile, gritMany } from './ruinlys.js';
import { gap } from './smaatt.js';

// Ved stiene fra leiren: ved bålet, butikken, stranda, landsbyen, kjempetrærne, soppskogen, tempelet og byggeplassen.
const SPOTS = [[80.5, 87.5], [83.5, 94.5], [71.5, 60], [66, 57], [54, 79.5], [47, 76], [89, 80.5], [100, 107], [110, 118], [63, 95], [44, 108], [34, 78]];
const SEEN = 34;             // lenger unna er det bare skinnet du ser, i meter
const GROWS = 75;            // sekunder før det er en ny der du tok en
const [REACH, WALKS] = [0.3, 1.05]; // så nær må hånda være, og så nær må du gå på skjermen
const DROPS = 40;            // sekunder du bærer på den før den går tilbake
const V = (...a) => new THREE.Vector3(...a);

// En rund, rosa frukt med lyse prikker, stilk og to blader. Midten er i null.
function fruit() {
  const p = new Pile();
  const g = new THREE.SphereGeometry(0.085, 20, 14);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { // smalere øverst, med en grop der stilken sitter
    const [x, y, z] = [at.getX(i) / 0.085, at.getY(i) / 0.085, at.getZ(i) / 0.085];
    const r = 0.085 * (1 - 0.16 * y + 0.03 * Math.cos(3 * Math.atan2(x, z)));
    at.setXYZ(i, x * r, 0.092 * y - 0.024 * Math.max(0, y - 0.7) / 0.3, z * r);
  }
  g.computeVertexNormals();
  const first = p.tint.length;
  p.add(g, new THREE.Matrix4(), [1, 1, 1], 0.3);
  for (let i = 0; i < at.count; i++) { // gul øverst og rosa nederst
    const k = THREE.MathUtils.smoothstep(at.getY(i), -0.05, 0.085);
    [[2.9, 3.1], [0.42, 1.9], [0.62, 0.32]].forEach(([low, high], c) => { p.tint[first + i * 3 + c] = low + (high - low) * k; });
  }
  for (let i = 0; i < 16; i++) { // prikkene
    const [a, y] = [i * 2.4, 0.055 - 0.12 * (i / 15)];
    const r = 0.085 * Math.sqrt(Math.max(0, 1 - (y / 0.092) ** 2)) * (1 - 0.16 * y / 0.085);
    p.add(new THREE.SphereGeometry(0.006, 6, 4), new THREE.Matrix4().makeTranslation(Math.sin(a) * r, y, Math.cos(a) * r), [3.2, 2.5, 1.2], 0.3);
  }
  p.tube([0, 0.062, 0], [0.012, 0.118, 0.004], 0.008, [0.6, 0.36, 0.18], 7, 0.006);
  for (const way of [0.4, 3.3]) {
    const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.026, 0.004, 0.052).translate(0, 0, 0.05).rotateX(-0.45).rotateY(way);
    p.add(leaf, new THREE.Matrix4().makeTranslation(0.01, 0.104, 0), [0.35, 1.7, 0.4], 0.3);
  }
  return p.geometry();
}

export class PetFood {
  constructor(chapter) {
    const { game, bane, group, tag } = chapter;
    Object.assign(this, { chapter, game, bane, time: 0, held: null, eaten: new Map() });
    const { ways } = tag;
    // Er det ikke plass akkurat der, legger den seg så nær som mulig.
    this.spots = SPOTS.flatMap(([x, z]) => {
      for (let r = 0; r < 3.2; r += 0.5) for (let a = 0; a < 6.2; a += 0.8) {
        const [u, v] = [x + r * Math.sin(a), z + r * Math.cos(a)];
        const h = ways.floor(u, v, 1);
        if (h > -0.1 && h < 2 && ways.open(u, v, h)) return [[u, h + 0.72, v]];
      }
      return [];
    });
    const base = fruit();
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array((SPOTS.length + 1) * size).fill(1), size));
    this.mesh = new THREE.Mesh(g, gritMany(bane.scenery.plank, { pale: 1, bright: 2.2 }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
    // Et svakt skinn, så du ser dem mellom trærne.
    this.shine = look.billboards(this.spots.map((at) => ({ place: [...at, 0], size: [1.0, 1.0], tint: [0.5, 0.2, 0.28, 0] })), look.halo());
    this.shine.renderOrder = 13;
    this.shine.visible = false;
    group.add(this.shine);
  }

  get on() { return Boolean(petKind()) && !fullPet() && !petAway(); }

  // Det dyret ser at du holder.
  offer() {
    const { held } = this;
    if (!held || held.taken) return null;
    return { at: held.at, take: () => {
      held.taken = true;
      held.from = held.at.clone();
      return {
        place: (to, size, k) => { held.at.lerpVectors(held.from, to, k); held.size = size; },
        eaten: () => { this.held = null; this.fed(); },
      };
    } };
  }

  fed() {
    const { game } = this;
    const grew = feedPet();
    const name = nameOfPet(petKind());
    game.sound?.once('liv');
    if (grew) game.say(growth(), 3); else if (fullPet()) game.say(`${name} is full!\nMore tomorrow.`, 4);
  }

  update(delta) {
    const { game, mesh, held } = this;
    this.time += delta;
    const hungry = this.on;
    const { head } = game;
    const busy = game.trip || this.chapter.join?.busy;
    if (hungry && !this.told && petKind()) { this.told = true; this.tell = 6; }
    if (this.tell > 0 && !busy && !this.chapter.petTrip?.state && !this.chapter.favours?.active && (this.tell -= delta) <= 0) game.say(`${nameOfPet(petKind())} is hungry.\nFind fruit!`, 4);
    const { place, turn } = mesh.geometry.attributes;
    let many = 0;
    const put = ([x, y, z], size, a) => { place.setXYZW(many, x, y, z, size); turn.setXYZW(many++, 0, Math.sin(a / 2), 0, Math.cos(a / 2)); };
    if (hungry) this.spots.forEach((at, i) => {
      const [x, y, z] = at;
      if (this.eaten.has(i)) { if (this.time - this.eaten.get(i) < GROWS) return; this.eaten.delete(i); }
      const far = Math.hypot(head.x - x, head.z - z);
      if (far > SEEN) return;
      put([x, y + 0.05 * Math.sin(this.time * 1.7 + i * 2), z], 1.25, this.time * 0.8 + i);
      if (this.held || busy || far > 2) return;
      const hand = game.inVR ? Object.entries(game.hands()).find(([, h]) => h.position.distanceTo({ x, y, z }) < REACH)?.[0] : far < WALKS && Math.abs(head.y - 0.5 - y) < 1.4 ? 'R' : null;
      if (hand) this.take(i, hand);
    });
    if (held) {
      if (!held.taken) {
        held.time += delta;
        const h = game.inVR ? game.hands()[held.hand] : null;
        const to = h ? h.position.clone().addScaledVector(h.direction, 0.05).add(V(0, 0.05, 0)) : this.front();
        held.at.lerp(to, Math.min(1, delta * (game.inVR ? 30 : 14)));
        if (held.time > DROPS || busy || !hungry) this.held = null;
      }
      if (this.held) put(held.at.toArray(), held.size, held.taken ? 0.6 : this.time * 0.3);
    }
    mesh.geometry.instanceCount = many;
    mesh.visible = many > 0;
    this.shine.visible = hungry && !this.held && this.spots.some(([x, , z], i) => !this.eaten.has(i) && gap({ x, z }, head) < SEEN * 1.6);
    place.needsUpdate = turn.needsUpdate = true;
  }

  // Dyret hadde spart en til deg. Du får den i hånda.
  hold(at, hand = 'R') { if (this.on) this.held = { at, hand, size: 1, time: 0, taken: false }; }

  // På skjermen holder du den litt til høyre foran deg.
  front() {
    const { head, forward } = this.game;
    const l = Math.hypot(forward.x, forward.z) || 1;
    const [fx, fz] = [forward.x / l, forward.z / l];
    return V(head.x + fx * 0.62 - fz * 0.24, head.y - 0.3 + 0.3 * forward.y, head.z + fz * 0.62 + fx * 0.24);
  }

  take(i, hand) {
    const { game } = this;
    this.eaten.set(i, this.time);
    this.held = { at: V(...this.spots[i]), hand, size: 1, time: 0, taken: false };
    game.sound?.from('nottgrep', this.spots[i], { level: 0.8, reach: 3 });
    game.shudder?.(0.4, 90, hand);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.shine.removeFromParent(); this.shine.geometry.dispose(); }
}
