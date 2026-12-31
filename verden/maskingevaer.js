// Nøttesprøyta: et tungt gevær med seks bambusløp som du sveiver rundt. Løpene skyter småe nøtter fra en kokosnøtt på toppen.
// I brillene holder og sikter høyre hånd, og venstre hånd tar sveiven på siden. Så fort du sveiver, så fort skyter den, og ingen knapp må holdes.
// På skjerm holder du inne museknappen, og da sveiver den seg i gang selv.
// Den blir varm av å skyte. Blir den for varm, damper den og står en liten stund.
import * as THREE from 'three';
import * as look from './flater.js';
import { nut } from './kokos.js';
import { Pile } from './ruinlys.js';

const BARRELS = 6;                                  // løp, og like mange skudd på én runde med sveiven
const MIDDLE = new THREE.Vector3(0, 0.1, 0);        // løpene går rundt denne linja, sett fra høyre hånd
const NOSE = -0.8;                                  // så langt fram er munningen
const AXLE = new THREE.Vector3(-0.2, 0.09, -0.17);  // midten av runden venstre neve går i
const ARM = 0.075;                                  // og hvor stor den er
const GRAB = { side: 0.17, near: 0.21, lose: 0.36 }; // så nær sveiven tar hånden den, og så langt unna slipper den
const STILL = 0.2;                                  // meter i sekundet. Saktere enn dette er bare en hånd som skjelver
const ROUND = 0.45;                                 // så stor del av en runde må hånden ha gått samme vei før den skyter
const BEND = 1.3;                                   // svinger hånden brattere enn dette mellom to bilder, i radianer, har den snudd. Da begynner runden på nytt
const TINY = 0.028;                                 // runder mindre enn dette, i meter, er bare risting
const PER_HAND = 0.85;                              // og så mange runder går løpene for hver runde med hånden
const FULL = 1.5;                                   // runder i sekundet når den går for fullt. Fortere sveiving gir ikke mer
const SLOW = 0.3;                                   // og så sakte at den ikke skyter
const LAZY = 0.55;                                  // det samme i brillene. Der må du sveive ordentlig
const [UP, UP_SELF, DOWN, DOWN_HAND] = [7, 2.4, 2, 7]; // hvor fort den kommer opp i fart når du sveiver og når den går selv, og hvor fort den stopper på skjerm og i brillene
const HEAT = { shot: 0.043, cool: 0.13, rest: 0.4, stop: 2.4 }; // varme per skudd, kjøling mens den går og når den står, og sekunder den må stå
const LOOSE = [0.018, 0.034];                       // hvor skjevt skuddene går i radianer, kald og så mye mer når den er varm
const SPEED = 30;                                   // meter i sekundet
export const PEA = 0.055;                             // størrelsen på det den skyter
export const PEAS = [0.75, 0.36, 0.1];                 // og fargen

const [BAMBOO, JOINT, BRASS, WOOD, DARK, ROPE] = [[1.25, 0.98, 0.42], [0.78, 0.56, 0.22], [1.7, 1.15, 0.36], [0.72, 0.42, 0.22], [0.2, 0.16, 0.14], [1.3, 1.02, 0.66]];
const FLASH = 0.05;                                   // sekunder munningen lyser etter hvert skudd
const SOUNDS = ['nottskudd', 'nottskudd-2', 'nottskudd-3', 'nottskudd-4', 'nottsveiv'];
const ME = { name: 'you' };
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// Løpene rundt linja si. De ligger for seg selv, for de går rundt.
function barrels(pile, [x, y, z] = [0, 0, 0]) {
  for (let i = 0; i < BARRELS; i++) {
    const w = (i / BARRELS) * Math.PI * 2;
    const [u, v] = [x + 0.05 * Math.cos(w), y + 0.05 * Math.sin(w)];
    pile.tube([u, v, z - 0.2], [u, v, z + NOSE], 0.021, BAMBOO, 12, 0.019);
    for (const k of [-0.33, -0.52, -0.68]) pile.tube([u, v, z + k + 0.006], [u, v, z + k - 0.006], 0.024, JOINT, 12);
    pile.tube([u, v, z + NOSE + 0.012], [u, v, z + NOSE - 0.004], 0.024, DARK, 12);
  }
  for (const k of [-0.26, -0.74]) pile.tube([x, y, z + k + 0.014], [x, y, z + k - 0.014], 0.079, BRASS, 24);
  for (const k of [-0.42, -0.435, -0.45, -0.6, -0.615]) pile.tube([x, y, z + k + 0.007], [x, y, z + k - 0.007], 0.0755, ROPE, 20);
}

// Det som står stille: tønna, grepet, bøylen og kokosnøtta på toppen.
function body(pile) {
  const { y } = MIDDLE;
  pile.tube([0, y, 0.09], [0, y, -0.2], 0.083, WOOD, 24, 0.088);
  for (const z of [0.07, -0.05, -0.18]) pile.tube([0, y, z + 0.012], [0, y, z - 0.012], 0.092, BRASS, 24);
  pile.add(new THREE.SphereGeometry(0.083, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0.09), WOOD, 0.4);
  pile.tube([0, 0.02, 0.0], [0, -0.1, 0.03], 0.021, WOOD, 14, 0.026); // grepet
  pile.tube([0, -0.095, 0.029], [0, -0.108, 0.032], 0.029, BRASS, 14);
  // Trakta: en halv kokosnøtt full av småe nøtter.
  const top = y + 0.105;
  pile.tube([0, y + 0.07, -0.08], [0, top, -0.08], 0.026, BRASS, 14, 0.034);
  pile.add(new THREE.SphereGeometry(0.066, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.Matrix4().makeTranslation(0, top + 0.06, -0.08), [0.62, 0.36, 0.18], 0.5);
  pile.add(new THREE.TorusGeometry(0.065, 0.007, 8, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, top + 0.06, -0.08), [1.7, 1.55, 1.25]);
}

// Nøttene som ligger i trakta. De forsvinner etter hvert som du skyter.
const HEAP = [[0, 0.012, 0], [0.045, 0, 0.02], [-0.045, 0, 0.018], [0.012, 0, -0.05], [-0.012, 0, 0.055], [0.05, -0.004, -0.032], [-0.05, -0.004, -0.032]];
const heap = (pile, n) => { for (const [x, y, z] of HEAP.slice(0, n)) pile.add(nut().scale(0.2, 0.2, 0.2), new THREE.Matrix4().makeTranslation(x * 0.66, MIDDLE.y + 0.167 + y, z * 0.66 - 0.08), [1.25, 0.72, 0.36]); };

// Sveiven. Den går rundt en linje langs x, og neven holder knotten ytterst.
function handle(pile, [x, y, z] = [0, 0, 0]) {
  pile.tube([x + 0.12, y, z], [x + 0.045, y, z], 0.016, BRASS, 14);
  pile.add(new THREE.SphereGeometry(0.024, 12, 8), new THREE.Matrix4().makeTranslation(x + 0.05, y, z), BRASS);
  pile.tube([x + 0.05, y - 0.02, z], [x + 0.05, y + ARM + 0.014, z], 0.013, WOOD, 12);
  pile.tube([x + 0.058, y + ARM, z], [x - 0.052, y + ARM, z], 0.017, [1.5, 0.5, 0.2], 14, 0.02);
}

// Hele greia i ett stykke, til den som ligger på banen og den en venn holder.
export function whole(pile) {
  barrels(pile, MIDDLE.toArray());
  body(pile);
  heap(pile, HEAP.length);
  handle(pile, AXLE.toArray());
}

// Flammen i munningen: en skjev stjerne og en tunge framover. Lyset er sterkest i midten og borte ytterst.
function flame() {
  const [place, tint] = [[], []];
  const put = (p, c) => { place.push(...p); tint.push(...c); };
  const [hot, mid, none] = [[1, 0.86, 0.5], [0.9, 0.36, 0.05], [0, 0, 0]];
  const ray = (w, long, half, z) => { // en stråle i ringen
    const [x, y] = [Math.cos(w), Math.sin(w)];
    put([0, 0, 0], hot); put([-y * half + x * 0.03, x * half + y * 0.03, 0], mid); put([x * long, y * long, z], none);
    put([0, 0, 0], hot); put([x * long, y * long, z], none); put([y * half + x * 0.03, -x * half + y * 0.03, 0], mid);
  };
  for (let i = 0; i < 9; i++) ray((i / 9) * Math.PI * 2, 0.13 + 0.09 * ((i * 5) % 3), 0.035, -0.05);
  for (const w of [0, 1.05, 2.1]) for (const s of [-1, 1]) {
    const [x, y] = [0.055 * Math.cos(w) * s, 0.055 * Math.sin(w) * s];
    put([0, 0, 0], hot); put([x, y, -0.09], mid); put([0, 0, -0.42], none);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  m.renderOrder = 7;
  m.position.set(0, MIDDLE.y + 0.05, NOSE - 0.02);
  m.visible = false;
  return m;
}

export class Gatling {
  // range er modusen. mats er flatene som resten av våpnene har.
  constructor(range, mat) {
    Object.assign(this, { range, game: range.game, owned: false, spin: 0, load: 0, heat: 0, stop: 0, held: false, at: 0, kick: 0, tick: 0 });
    const part = (make) => { const pile = new Pile(); make(pile); return pile.mesh(mat); };
    this.root = new THREE.Group();
    this.drum = part((p) => barrels(p));
    this.drum.position.copy(MIDDLE);
    this.crank = part((p) => handle(p));
    this.crank.position.copy(AXLE);
    this.heaps = HEAP.map((_, i) => part((p) => heap(p, i + 1)));
    // Løpene gløder når de er varme.
    this.glow = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.5, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, NOSE + 0.27), new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vFar; void main() { vFar = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOn; varying float vFar; void main() { gl_FragColor = vec4(vec3(1.0, 0.24, 0.04) * uOn * smoothstep(${(NOSE + 0.52).toFixed(2)}, ${(NOSE + 0.05).toFixed(2)}, vFar), 1.0); }`,
    }));
    this.drum.add(this.glow);
    this.flash = flame();
    this.lit = 0;
    this.root.add(this.drum, this.crank, part(body), ...this.heaps, this.flash);
    this.game.sound?.prepare?.(...SOUNDS);
    this.root.visible = false;
    // Siktet: en ring der den peker, og en bue utenfor som fylles når den blir varm.
    const flat = (inner, outer, opacity) => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 48, 1, Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity, depthTest: false, side: THREE.DoubleSide }));
      mesh.renderOrder = 8;
      return mesh;
    };
    this.ring = new THREE.Group();
    this.ring.add(this.sight = flat(0.5, 0.6, 0.85), this.warm = flat(0.72, 0.92, 0.95));
    this.ring.visible = false;
    range.group.add(this.root, this.ring);
  }

  // Så mye tyngre du går med den.
  get burden() { return !this.owned ? 1 : this.spin > SLOW ? 0.55 : 0.8; }

  put(on) {
    Object.assign(this, { owned: on, spin: 0, load: 0, held: false });
    this.root.visible = this.ring.visible = false;
    this.hush();
    if (on) { this.heat = this.stop = 0; this.game.sound?.from('metall', this.game.head.toArray(), { level: 0.8, rate: 0.7, reach: 3 }); }
  }

  sheathe() { this.root.visible = this.ring.visible = false; this.hush(); }

  // Treverket som går rundt, hører du så lenge sveiven går.
  whirrs() {
    const { spin, game, root } = this;
    if (spin < 0.08) { this.whirr?.set({ level: 0 }); return; }
    this.whirr ??= game.sound?.hold?.('nottsveiv', root.position.toArray(), { reach: 2 });
    this.whirr?.set({ level: 0.42 * Math.min(1, spin), rate: 0.55 + 0.55 * spin, at: root.position.toArray() });
  }

  hush() { this.whirr?.stop(); this.whirr = null; }

  // Kalles i hvert bilde når hendene er på plass.
  carry(delta, hands, camera) {
    const { game, root, range } = this;
    if (!this.owned) return;
    const hand = hands.R;
    root.visible = !game.inVR || Boolean(hand);
    if (!root.visible) { this.held = this.ring.visible = false; return; } // hånden er ute av syne et øyeblikk
    const way = new THREE.Vector3();
    this.kick = Math.max(0, this.kick - delta * 9);
    if (hand) {
      way.copy(hand.direction);
      hand.hold = 1;
      root.position.copy(hand.position);
    } else {
      camera.getWorldDirection(way);
      root.position.set(0.24, -0.34, -0.34).applyMatrix4(camera.matrixWorld);
    }
    root.up.set(0, 1, 0);
    root.lookAt(a.copy(root.position).sub(way)); // munningen er mot minus z
    root.position.addScaledVector(way, -0.018 * this.kick);
    root.updateMatrixWorld(true);
    this.warms(delta);
    this.turn(delta, hands.L);
    this.drum.rotation.z -= this.spin * Math.PI * 2 * delta;
    this.crank.rotation.x = this.at;
    const left = Math.ceil((range.me.gatling / range.law.carry.gatling.most) * HEAP.length);
    this.heaps.forEach((m, i) => { m.visible = i === left - 1; });
    this.lit -= delta;
    this.shoot(delta, way);
    this.flash.visible = this.lit > 0;
    this.whirrs();
    this.aims(delta, way);
  }

  // Sveiven: hvor fort den går rundt nå, og hvor den står.
  turn(delta, hand) {
    const { game, root } = this;
    let want = 0;
    if (!game.inVR) {
      this.held = !this.stop && ([0, 2].includes(game.firing) || game.keys.has('KeyE') || game.keys.has('KeyR'));
      want = this.held ? FULL : 0;
      this.at -= this.spin * Math.PI * 2 * delta; // framover: toppen av runden går mot munningen
    } else if (hand) {
      const palm = root.worldToLocal(a.copy(hand.position).addScaledVector(hand.direction, 0.06)).sub(AXLE);
      const far = Math.hypot(palm.y, palm.z);
      const was = this.held;
      this.held = Math.abs(palm.x) < (was ? GRAB.lose : GRAB.side) && far < (was ? GRAB.lose : GRAB.near);
      if (this.held && !was) { this.last = null; game.shudder(0.5, 50, 'L'); game.sound?.from('metall', hand.position.toArray(), { level: 0.5, rate: 1.7, reach: 2 }); }
      if (this.held) {
        want = Math.min(FULL, PER_HAND * this.winds(delta, this.apart(palm)));
        if (far > 0.02) this.at = Math.atan2(palm.z, palm.y);
        this.fist(hand);
      }
    } else this.held = false;
    if (this.stop) want = 0;
    const [up, down] = game.inVR ? [UP, DOWN_HAND] : [UP_SELF, DOWN];
    this.spin += (want - this.spin) * (1 - Math.exp(-delta * (want > this.spin ? up : down)));
    if (this.spin < 0.01) this.spin = 0;
  }

  // Venstre hånd sett fra høyre, langs geværet, slik du holder dem i rommet ditt. Hendene i spillet stopper mot gulvet, og da ble bunnen av runden borte.
  apart(palm) {
    const { game, root } = this;
    const { L, R } = game.held ?? {};
    if (!L || !R) return palm;
    return b.copy(L.position).addScaledVector(L.direction, 0.06).sub(R.position).transformDirection(game.body.matrixWorld).multiplyScalar(L.position.clone().addScaledVector(L.direction, 0.06).distanceTo(R.position)).applyQuaternion(root.quaternion.clone().invert());
  }

  // Hvor mange runder i sekundet hånden går. Det er hvor mye veien dens svinger som teller, ikke hvor runden er eller hvor stor den er.
  // Da må du ikke se på den, og begge veier er like gode. Men en hånd som sikter, rister eller går fram og tilbake, sveiver ikke.
  winds(delta, palm) {
    if (!(delta > 0)) return 0;
    if (!this.last) Object.assign(this, { last: palm.clone(), path: [0, 0], head: null, round: 0, turns: 0 });
    const k = 1 - Math.exp(-delta / 0.035);
    this.path = [palm.y - this.last.y, palm.z - this.last.z].map((v, i) => this.path[i] + (v / delta - this.path[i]) * k);
    this.last.copy(palm);
    const was = this.head;
    this.head = Math.hypot(...this.path) > STILL ? Math.atan2(this.path[1], this.path[0]) : null;
    let bend = 0;
    if (this.head !== null && was !== null) {
      bend = Math.atan2(Math.sin(this.head - was), Math.cos(this.head - was)) / (Math.PI * 2);
      if (Math.abs(bend) > BEND / (Math.PI * 2)) bend = this.round = 0;
      if (bend * this.round < 0) this.round *= Math.exp(-delta * 14); // et lite hakk den andre veien gjør ingenting, men snur hånden, er runden glemt
      this.round = THREE.MathUtils.clamp(this.round + bend, -1, 1);
    } else this.round *= Math.exp(-delta * 8);
    this.turns += (bend / delta - this.turns) * (1 - Math.exp(-delta / 0.12));
    const wide = Math.hypot(...this.path) / (Math.PI * 2 * Math.max(0.1, Math.abs(this.turns)));
    if (wide < TINY) this.round *= Math.exp(-delta * 14);
    return Math.abs(this.round) > ROUND ? Math.max(0, this.turns * Math.sign(this.round)) : 0;
  }

  // Knotten på sveiven, der venstre neve holder.
  knob(out, at = this.at) { return this.root.localToWorld(out.set(AXLE.x, AXLE.y + ARM * Math.cos(at), AXLE.z + ARM * Math.sin(at))); }

  // Neven sitter på knotten, også når hånden din går litt utenfor runden.
  fist(hand) {
    const { root } = this;
    this.knob(b);
    hand.hold = 1;
    hand.fingers = c.set(0, 0, -1).applyQuaternion(root.quaternion).clone();
    hand.thumb = c.set(1, 0, 0).applyQuaternion(root.quaternion).clone();
    hand.position.copy(b).addScaledVector(hand.fingers, -0.06).addScaledVector(c.set(0, 1, 0).applyQuaternion(root.quaternion), 0.03);
  }

  warms(delta) {
    const { game, range } = this;
    this.heat = Math.max(0, this.heat - delta * (this.spin > SLOW ? HEAT.cool : HEAT.rest));
    this.glow.material.uniforms.uOn.value = 0.9 * Math.max(0, this.heat - 0.35) ** 1.5;
    if (!this.stop) return;
    this.stop = Math.max(0, this.stop - delta);
    this.heat = this.stop / HEAT.stop;
    if ((this.steam = (this.steam ?? 0) - delta) < 0) {
      this.steam = 0.07;
      const p = this.root.localToWorld(a.set(0, 0.16, NOSE + 0.5 * Math.random()));
      range.puffs.puff(p.x, p.y, p.z, 0.22, 0.8, 0, 0.9, 0);
    }
    if (!this.stop) { game.flat('klikk', 0.6, 1.3); game.shudder(0.5, 60); }
  }

  // Et klikk og et støt for hvert løp som går forbi, og et skudd når det er noe å skyte med.
  shoot(delta, way) {
    const { game, range } = this;
    if (this.spin < (game.inVR ? LAZY : SLOW) || !this.held) { this.load = Math.min(this.load, 0.9); return; }
    this.load += this.spin * BARRELS * delta;
    while (this.load >= 1) {
      this.load -= 1;
      if (this.stop || !range.match.spend('you', 'gatling')) { game.shudder(0.2, 25, 'L'); game.flat('klikk', 0.25, 1.6); continue; }
      const from = this.root.localToWorld(new THREE.Vector3(0, MIDDLE.y + 0.05, NOSE - 0.03));
      const goal = game.inVR ? null : game.aim;
      const line = goal ? goal.clone().sub(from).normalize() : way.clone();
      const off = (LOOSE[0] + LOOSE[1] * this.heat) * Math.sqrt(Math.random());
      const round = Math.random() * Math.PI * 2;
      b.set(-line.z, 0, line.x).normalize();
      c.crossVectors(b, line);
      line.addScaledVector(b, off * Math.cos(round)).addScaledVector(c, off * Math.sin(round)).normalize();
      if (range.wall(game.head, from)) from.copy(game.head).addScaledVector(way, 0.1).setY(from.y); // munningen er inne i en vegg
      if (range.fire) range.fire(from, line); else sendPea(game.blaster, from, line, ME); // på øya flyr nøttene for seg selv, se holdut.js
      this.heat += HEAT.shot;
      this.kick = 1;
      this.lit = FLASH;
      this.flash.rotation.z = Math.random() * 6.28;
      this.flash.scale.setScalar(0.45 + 0.3 * Math.random());
      if ((this.shots = (this.shots ?? 0) + 1) % 3 === 0) range.puffs?.puff(from.x + 0.15 * line.x, from.y + 0.02, from.z + 0.15 * line.z, 0.12, 0.45, line.x, 0.5, line.z);
      game.sound.from('nottskudd', from.toArray(), { level: 0.95, rate: 0.95 + 0.1 * Math.random(), reach: 6 });
      game.shudder(0.55, 40, 'R');
      game.shudder(0.35, 30, 'L');
      if (this.heat < 1) continue;
      this.stop = HEAT.stop;
      this.heat = 1;
      this.load = this.spin = 0;
      game.flat('damp', 0.7);
      game.shudder(1, 220);
      if (!this.told) { this.told = true; game.say('Too hot!\nLet it cool.', 2); }
    }
  }

  aims(delta, way) {
    const { ring, sight, warm, game } = this;
    const from = game.inVR ? this.root.localToWorld(a.set(0, MIDDLE.y, NOSE)) : game.head;
    b.copy(from).addScaledVector(way, 9);
    if (ring.visible) ring.position.lerp(b, Math.min(1, delta * 22)); else ring.position.copy(b);
    ring.visible = !this.range.quiet?.();
    ring.lookAt(game.head);
    ring.scale.setScalar(ring.position.distanceTo(game.head) * 0.05);
    warm.geometry.setDrawRange(0, 6 * Math.round(48 * Math.min(1, this.heat)));
    warm.material.color.setHSL(0.13 * (1 - Math.min(1, this.heat)), 1, 0.55);
    sight.material.color.set(this.stop ? 0x8a8a84 : 0xffffff);
  }

  dispose() {
    this.root.removeFromParent();
    this.ring.removeFromParent();
    this.hush();
    for (const m of [this.sight, this.warm, this.glow, this.flash]) { m.geometry.dispose(); m.material.dispose(); }
  }
}

// Eikenøttene den skyter på øya, i samme slag som lua til Pip: spissen foran, hatten bak, og et spor av lys etter dem. De ligger langs z.
// De tegnes mange i ett, og det kan ikke flatene i flater.js. Lyset ovenfra er derfor malt på hjørnene.
export function acorn() {
  const paint = (list) => {
    const tint = [];
    const shape = look.join(list.map(([g]) => g));
    let n = 0;
    for (const [g, [r, green, blue]] of list) for (let i = 0; i < g.attributes.position.count; i++, n++) {
      const much = 0.45 + 0.55 * Math.max(0, 0.35 + 0.65 * shape.attributes.normal.getY(n));
      tint.push(r * much, green * much, blue * much);
    }
    return shape.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  };
  const [BODY, CAP] = [[0.95, 0.52, 0.16], [0.3, 0.15, 0.06]];
  const nut = paint([
    [new THREE.SphereGeometry(0.052, 12, 9).scale(1, 1, 1.35), BODY], [new THREE.ConeGeometry(0.018, 0.035, 8).rotateX(Math.PI / 2).translate(0, 0, 0.08), CAP],
    [new THREE.SphereGeometry(0.063, 12, 6, 0, Math.PI * 2, 0, 1.45).rotateX(-Math.PI / 2).translate(0, 0, -0.014), CAP], [new THREE.CylinderGeometry(0.009, 0.012, 0.045, 6).rotateX(Math.PI / 2).translate(0, 0, -0.092), CAP],
  ]);
  const trail = new THREE.CylinderGeometry(0.02, 0.003, 1, 8, 4, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  const { position } = trail.attributes;
  const tint = [];
  for (let i = 0; i < position.count; i++) { const much = 0.2 * Math.max(0, 1 + position.getZ(i)) ** 1.6; tint.push(much, 0.5 * much, 0.12 * much); }
  trail.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const chip = paint([[new THREE.TetrahedronGeometry(0.03).scale(1, 0.5, 1), BODY]].map(([g, c]) => [g.index ? g : g.setIndex([...g.attributes.position.array.keys()].filter((k) => k % 3 === 0).map((k) => k / 3)), c]));
  return { nut, trail, chip };
}

// En liten nøtt på vei. Den ligger blant kulene til de andre, så den koster lite og drypper ikke. Svarer med kulen.
export function sendPea(blaster, from, way, who, speed = SPEED) {
  blaster.send(from, way, false, speed, PEA, 0, { who, kind: 'gatling' });
  const bolt = blaster.bolts.findLast((o) => o.live && o.who === who && o.gone === 0);
  bolt?.mesh.material.uniforms.uColour.value.set(...PEAS);
  return bolt;
}
