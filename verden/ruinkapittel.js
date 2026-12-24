// Det som skjer i ruinbyen: titanen jager deg, du finner tre håndtak som åpner muren, og på stranden trenger du bensin til båten.
import * as THREE from 'three';
import * as look from './flater.js';
import { BEACH, CANS, LEVERS, LONG, STONES, WALL, WIDE, base } from './ruinby.js';
import { Pile, many } from './ruinlys.js';
import { Titan } from './titan.js';
import { Throwing } from './kast.js';
import { Pipe, beat } from './ror.js';
import { Guard, loadGuards, outside } from './vakter.js';
import { boatModel, canModel } from './baat.js';
import { Ride } from './storm.js';
import { boat, wild } from './sjo.js';
import { LEVERS as NEEDED, TITAN as COMES } from './lett.js';

const FAR = 320;
const GRIP = 0.34;           // så nær håndtaket må hånden være
const [HIGH, LOW] = [1.18, 0.5]; // håndtaket oppe og nede, i meter over bakken
const MIDDLE = { x: 16, y: 43, turn: 0 }; // hit kommer du tilbake når du har dratt ned minst ett håndtak
const PIPES = [[35, 138], [26, 98], [33, 60]]; // der jernrøret kan ligge: ved start, midtveis og ved muren
export const MOORED = { x: 35.5, z: 4 };

const RED = new THREE.Color('#ff3018');
const GREEN = new THREE.Color('#4dff8a');
const mix = THREE.MathUtils.lerp;
const flat = (x, z, at) => Math.hypot(x - at.x, z - at.z);
const pick = (list, n) => [...list].map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, v]) => v);

// Et stort jernhåndtak på en betongsokkel, med en lampe og en lysstripe opp i lufta så du ser det langt unna.
class Lever {
  constructor(place, mats) {
    Object.assign(this, { place, value: 0, done: false, held: null });
    this.y = place.h || base.at(place.x, place.z);
    this.group = new THREE.Group();
    this.group.position.set(place.x, this.y, place.z);
    const box = new Pile();
    box.box([0, 0.3, 0], [0.9, 0.66, 0.6], { tint: [0.6, 0.56, 0.52], skew: 0.06, seed: place.x });
    const iron = new Pile();
    iron.box([0, 0.78, 0], [0.5, 0.34, 0.36], { tint: [0.95, 0.66, 0.3] });
    for (const s of [-1, 1]) iron.box([s * 0.16, 0.98, 0], [0.05, 0.3, 0.3], { tint: [0.6, 0.45, 0.35] });
    this.group.add(box.mesh(mats.wall), iron.mesh(mats.iron));
    this.arm = new THREE.Group();
    this.arm.position.set(0, 0.86, 0);
    const rod = new Pile();
    rod.rod([0, 0, 0], [0, 0.42, 0], 0.03, [0.9, 0.85, 0.8], 8);
    this.arm.add(rod.mesh(mats.iron));
    this.red = look.prop('#ff3018', { glow: 0.7 });
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.44, 0), this.red);
    this.arm.add(grip);
    this.group.add(this.arm);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.16, 34, 10, 1, true).translate(0, 18, 0), new THREE.ShaderMaterial({
      uniforms: { uTint: { value: RED.clone() }, uMuch: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 uTint; uniform float uMuch; varying vec2 vUv; varying vec3 vN, vV;
        void main() { float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uTint * uMuch * 0.42 * e * e * pow(1.0 - vUv.y, 1.6) * smoothstep(1.5, 9.0, length(vV)), 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    this.group.add(this.beam);
    this.show();
  }

  // Midt på grepet, i verden.
  get grip() { return this.arm.localToWorld(new THREE.Vector3(0, 0.44, 0)); }

  show() {
    // Det dras ned mot deg, fra rett opp til litt under vannrett.
    this.arm.rotation.x = mix(-0.15, 1.95, this.value);
    const colour = this.done ? GREEN : RED;
    this.red.uniforms.uColour.value.copy(colour);
    this.beam.material.uniforms.uTint.value.copy(colour);
    this.beam.material.uniforms.uMuch.value = this.done ? 0.35 : 1;
  }

  // Svarer sant når det er dratt helt ned.
  update(delta, game) {
    if (this.done) return false;
    const { grip } = this;
    let pulled = false;
    const far = grip.distanceTo(game.head);
    // Håndtaket snur seg mot deg, så du alltid drar mot deg selv.
    if (!this.value && far < 4) this.group.rotation.y = Math.atan2(game.head.x - this.place.x, game.head.z - this.place.z);
    if (game.inVR) {
      for (const [side, h] of Object.entries(game.hands())) {
        const palm = h.position.clone().addScaledVector(h.direction, 0.08);
        const gap = palm.distanceTo(grip);
        if (this.held === side ? gap > GRIP * 2.6 : gap > GRIP) { if (this.held === side) this.held = null; continue; }
        if (this.held !== side) { this.held = side; game.shudder(0.4, 40); game.sound.once('metall'); }
        const want = (HIGH + 0.1 - (palm.y - this.y)) / (HIGH - LOW);
        this.value = Math.max(this.value, Math.min(want, this.value + delta * 2.6));
        pulled = true;
      }
    } else if (far < 2.1) {
      const to = grip.clone().sub(game.head).normalize();
      if (game.keys.has('Space') || game.keys.has('Enter') || (game.mouseDown && to.dot(game.forward) > 0.8)) { this.value += delta / 0.8; pulled = true; }
    }
    if (!pulled) this.value = Math.max(0, this.value - delta * 1.2);
    if (this.value >= 0.8) { this.value = 1; this.done = true; }
    this.show();
    return this.done;
  }
}

export class City {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    this.game = game;
    this.bane = bane;
    this.far = game.camera.far;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.head.y;
    bane.arrival = null;
    bane.air = 'by';
    bane.gate(true);
    wild.value = 0.07;
    boat.value.set(0, 0, 0, 0);
    this.world = game.world;
    this.group = new THREE.Group();
    this.world.group.add(this.group);
    this.stage = 'by';      // by, strand, båt
    this.time = 0;
    this.pulled = 0;
    this.can = null;        // null, 'ligger' eller 'med'
    this.gone = false;
    this.hello = `The city is locked in.\nFind ${NEEDED} levers and pull them down!`;
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.titan = new Titan(game, bane, this.group, { figure: this.world.titan, onStep: (...how) => this.step(...how) });
    this.wait = COMES;
    this.levers = pick(LEVERS, NEEDED).map((p) => new Lever(p, this.world.mats));
    for (const l of this.levers) this.group.add(l.group);
    this.guards = [];
    loadGuards().then((file) => {
      if (this.gone) return;
      for (const l of this.levers) {
        const g = new Guard(file, game, bane, this.group, this.beside(l), { round: 1.8 });
        this.guards.push(g);
        if (l.done) g.crush();
      }
      game.cold = true; // gjør dem klare i skjermkortet
      this.aims();
    }).catch(console.error);
    this.layStones();
    this.pipe = new Pipe(game, this.group, this.world.mats, PIPES.map(([x, z]) => this.free(x, z)));
    if (game.sword?.owned) this.pipe.drop(); // du har noe bedre
    this.mooring();
    this.mouse = (e) => { if (e.button === 0) game.mouseDown = e.type === 'mousedown'; };
    addEventListener('mousedown', this.mouse);
    addEventListener('mouseup', this.mouse);
  }

  // Vakten står noen meter fra håndtaket, på det samme dekket.
  beside(l) {
    const { bane } = this;
    for (let i = 0; i < 40; i++) {
      const [a, r] = [Math.random() * 6.28, 3.4 - i * 0.05];
      const [x, z] = [l.place.x + Math.sin(a) * r, l.place.z + Math.cos(a) * r];
      const y = bane.floorFor(x, z, l.y + 1.2);
      if (bane.isInside(x, z) && Math.abs(y - l.y) < 0.6 && !bane.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.5)) return { x, y, z };
    }
    return { x: l.place.x, y: l.y, z: l.place.z + 1 };
  }

  // Nærmeste ledige sted på bakken.
  free(x, z) {
    const { bane } = this;
    for (let i = 0; i < 60; i++) {
      const [px, pz] = [x + Math.sin(i * 2.4) * i * 0.08, z + Math.cos(i * 2.4) * i * 0.08];
      const y = bane.floorFor(px, pz, base.at(px, pz) + 1.7);
      if (bane.isInside(px, pz) && Math.abs(y - base.at(px, pz)) < 0.3 && !bane.trunks.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + 0.6)) return new THREE.Vector3(px, y, pz);
    }
    return new THREE.Vector3(x, base.at(x, z), z);
  }

  // Kalles for hvert bilde med hendene som tegnes, så grepet følger hånden din.
  armed(delta, hands, camera) {
    const { game, pipe } = this;
    if (this.stage === 'båt') return;
    if (pipe.find(hands)) {
      game.sound.once('metall');
      game.shudder(0.7, 110);
      game.say(game.inVR ? 'An iron pipe!\nSwing it hard at the guards.' : 'An iron pipe!\nClick to swing it at the guards.', 4);
    }
    this.throwing.busy = pipe.owned && game.inVR ? 'R' : null;
    pipe.carry(delta, hands.R ?? null, game.inVR && !hands.R ? null : camera, Math.sqrt(game.big ?? 1));
    // På skjermen slår du når du klikker, om du ikke holder en stein eller står ved en.
    if (pipe.owned && !game.inVR && this.throwing.clicked && !this.throwing.holding && (this.guards.some((g) => g.up && flat(g.x, g.z, game.head) < 3) || !this.throwing.reachable)) {
      this.throwing.clicked = false;
      pipe.slash();
    }
    const weapon = pipe.owned ? pipe : game.sword;
    if (pipe.owned && pipe.swinging && !pipe.whoosh) game.flat('sving', 0.4);
    pipe.whoosh = pipe.swinging;
    if (weapon?.owned && beat(game, weapon, this.guards)) this.aims();
  }

  // Når noe annet tar over bildet, er røret borte.
  sheathe() { this.pipe.root.visible = false; }

  aims() { this.throwing.targets = this.guards.filter((g) => g.up); }

  layStones() {
    const { game, bane } = this;
    const shape = () => { const p = new Pile(); p.add(new THREE.DodecahedronGeometry(0.1, 0), new THREE.Matrix4().makeScale(1.15, 0.85, 1), [1, 0.97, 0.92]); return p.geometry(); };
    const spots = STONES.map(([x, z]) => new THREE.Vector3(x, base.at(x, z) + 0.09, z));
    // Ved hvert håndtak ligger det tre steiner et stykke unna, på veien dit.
    for (const l of this.levers) for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const [a, r] = [Math.random() * 6.28, 6 + Math.random() * 4];
        const [x, z] = [l.place.x + Math.sin(a) * r, l.place.z + Math.cos(a) * r];
        const y = bane.floorFor(x, z, l.y + 1.2);
        if (!bane.isInside(x, z) || Math.abs(y - l.y) > 1.2) continue;
        spots.push(new THREE.Vector3(x, y + 0.09, z));
        break;
      }
    }
    const { mats } = this.world;
    this.throwing = new Throwing(game, this.group, {
      make: () => new THREE.Mesh(shape(), mats.wall), spots, floor: (x, z, eyes) => bane.floorFor(x, z, eyes),
      onLand: (at) => this.world.puffs.puff(at.x, at.y, at.z, 0.5, 0.7, 0, 0.4, 0),
    });
    // Tre steiner i hver haug, og et svakt skinn så du finner dem.
    const heap = shape();
    this.heaps = many(heap, spots.flatMap((s, i) => [0, 1, 2].map((k) => ({ at: [s.x + 0.13 * Math.cos(k * 2.1 + i), s.y, s.z + 0.13 * Math.sin(k * 2.1 + i)], size: 0.8 + 0.4 * ((i * 7 + k * 3) % 5) / 5, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(i + k, k * 2, i)), tone: 1.5 }))), mats.chips);
    this.group.add(this.heaps, look.billboards(spots.map((s) => ({ place: [s.x, s.y + 0.1, s.z, 0], size: [0.9, 0.9], tint: [0.5, 0.42, 0.3, 0] })), look.halo()));
  }

  // Båten ved brygga, og jerrykannen et sted på stranden.
  mooring() {
    this.boat = boatModel(this.world.mats);
    this.boat.root.position.set(MOORED.x, 0, MOORED.z);
    this.group.add(this.boat.root);
    const [x, z] = CANS[Math.floor(Math.random() * CANS.length)];
    this.canAt = new THREE.Vector3(x, base.at(x, z), z);
    this.canMesh = canModel();
    this.canMesh.position.copy(this.canAt);
    this.canMesh.rotation.set(0.2, 1, 0.12);
    this.canGlow = look.billboards([{ place: [x, this.canAt.y + 0.3, z, 0], size: [2.6, 2.6], tint: [2, 0.6, 0.2, 0] }], look.halo());
    this.boatGlow = look.billboards([{ place: [MOORED.x, 0.9, MOORED.z, 0], size: [3.4, 3.4], tint: [0.4, 1.6, 0.8, 0] }], look.halo());
    this.canGlow.renderOrder = this.boatGlow.renderOrder = 3; // etter sjøen
    this.group.add(this.canMesh, this.canGlow, this.boatGlow);
    this.can = 'ligger';
    this.showCan();
  }

  showCan() {
    this.canGlow.visible = this.can === 'ligger' && this.stage === 'strand';
    this.boatGlow.visible = this.can === 'med';
    if (this.can === 'ligger') { this.canMesh.position.copy(this.canAt); this.canMesh.rotation.set(0.2, 1, 0.12); }
  }

  get lines() {
    if (this.stage === 'by') return this.pulled < NEEDED ? ['Levers', `${this.pulled} of ${NEEDED}`] : ['The gate', 'is open'];
    return this.can === 'med' ? ['Get to', 'the boat'] : ['Find the', 'fuel can'];
  }

  get again() { return this.stage === 'by' ? 'The levers you pulled stay down.' : 'You wake up on the beach.'; }

  get mood() {
    const near = this.titan.near;
    return { tension: Math.max(0.25, near), hunted: near > 0.55 && !(this.titan.lost > 0) };
  }

  // En fot traff bakken.
  step(at, heavy, hit) {
    const { game, world } = this;
    const far = flat(at.x, at.z, game.head);
    game.sound?.from(heavy ? 'titantramp' : 'titansteg', [at.x, at.y + 0.5, at.z], { level: heavy ? 2.6 : 2, rate: 0.92 + 0.14 * Math.random(), reach: heavy ? 9 : 14 });
    game.shudder(Math.min(1, (heavy ? 9 : 5) / Math.max(4, far)), heavy ? 260 : 110);
    world.puffs.ring(at.x, at.y, at.z, heavy ? 5 : 3, heavy ? { many: 12, size: 4.2, seconds: 2.8, up: 1.4 } : { many: 6, size: 3, seconds: 2 });
    // Er du under et dekk når det smeller over deg, drysser det.
    if (heavy && far < 6 && this.bane.covered(game.head.x, game.head.z)) for (let i = 0; i < 5; i++) world.puffs.puff(game.head.x + (Math.random() - 0.5) * 4, game.head.y + 1.3, game.head.z + (Math.random() - 0.5) * 4, 1.1, 1.8, 0, -0.9, 0);
    if (heavy) for (const g of this.guards) if (g.up && flat(at.x, at.z, g) < 1.7 && Math.abs(g.y - at.y) < 1) { g.crush(); this.aims(); }
    if (hit) this.die('Flattened!');
  }

  die(why) {
    const { game, bane } = this;
    if (game.trip || game.scare) return;
    if (game.skills?.use?.('sjokk')) { game.say('Your shock saved you!\nRun!', 2.5); for (const g of this.guards) if (flat(g.x, g.z, game.head) < 3) g.hit({ x: g.x - game.head.x, z: g.z - game.head.z }); this.aims(); return; }
    this.throwing.drop();
    game.shudder(1, 500);
    game.flat('sjokk', 0.9);
    game.startTrip('hull', bane.start(), why);
  }

  // Livet er borte, og du begynner på nytt et stykke tilbake.
  reset() {
    this.titan.hide();
    this.wait = this.stage === 'by' ? COMES : 20;
    this.throwing?.drop();
    this.guards.forEach((g, i) => { if (!this.levers[i]?.done) g.reset(); });
    this.aims();
    if (this.can === 'med') { this.can = 'ligger'; this.showCan(); }
  }

  update(delta) {
    const { game, titan, world } = this;
    const { head } = game;
    this.time += delta;
    // Titanen kommer bakfra, over muren.
    if (titan.state === 'borte') {
      this.wait -= delta;
      if (this.wait < 0) {
        const z = Math.min(LONG + 9, head.z + 40);
        titan.appear(THREE.MathUtils.clamp(head.x, 14, WIDE - 14), z);
        titan.fierce = this.stage === 'by' ? this.pulled / NEEDED : 0.8;
        titan.call(3);
        if (this.stage === 'by') game.say(this.met ? 'It is back. RUN!' : 'Something is behind you.\nRUN! Hide under a roof!', 4);
        this.met = true;
      }
    } else titan.update(delta);
    // Vaktene.
    const blind = Boolean(game.skills?.active('usynlig'));
    for (const g of this.guards) {
      if (g.update(delta, head, { blind }) !== 'tatt') continue;
      this.die('The guard got you');
      return;
    }
    if (this.throwing.targets.some((g) => !g.up)) this.aims();
    this.throwing.update(delta);
    if (this.stage === 'by') this.city(delta, world, head);
    else this.beach(delta, head);
    this.boat.idle();
    if (this.can === 'med') this.carry();
  }

  city(delta, world, head) {
    const { game } = this;
    for (const l of this.levers) {
      if (l.done || Math.abs(head.y - 0.75 - l.y) > 1.6 || flat(l.place.x, l.place.z, head) > 4) continue;
      if (!l.told) { l.told = true; game.say(game.inVR ? 'Grab the lever\nand pull it down!' : 'Hold SPACE\nto pull the lever', 3); }
      if (!l.update(delta, game)) continue;
      this.pulled++;
      game.sound.from('spak', [l.place.x, l.y + 1, l.place.z], { level: 1.8, reach: 5 });
      game.shudder(1, 220);
      world.gate.show(this.pulled);
      this.titan.fierce = this.pulled / NEEDED;
      this.bane.arrival = MIDDLE;
      if (this.titan.state !== 'borte') this.titan.call(2.6);
      if (this.pulled < NEEDED) { game.say(`${NEEDED - this.pulled} more to go!`, 3); continue; }
      world.gate.goal = 1;
      this.bane.gate(false);
      game.sound.from('porttung', [32, 5, WALL.z1], { level: 3, reach: 24 });
      game.say('The gate is open!\nRun north, to the beach!', 5);
    }
    if (this.pulled === NEEDED && head.z < WALL.z0 - 1) {
      this.stage = 'strand';
      this.bane.arrival = BEACH;
      // Titanen må over muren, så her får du litt tid.
      this.titan.hide();
      this.wait = 40;
      this.showCan();
      game.say('Find fuel for the boat!\nThe titan is still coming.', 5);
    }
  }

  beach(delta, head) {
    const { game } = this;
    if (this.can === 'ligger') {
      const hands = Object.values(game.hands());
      if (this.canAt.distanceTo(head) > 1.5 && !hands.some((h) => h.position.distanceTo(this.canAt) < 0.6)) return;
      this.can = 'med';
      this.showCan();
      game.sound.once('metall');
      game.shudder(0.6, 90);
      game.say('Fuel! Take it to the boat\nat the end of the pier.', 4);
    } else if (Math.hypot(head.x - MOORED.x, (head.z - MOORED.z) * 0.6) < 2.6) this.board();
  }

  // Kannen henger i hånden din.
  carry() {
    const { game, canMesh } = this;
    const hands = game.hands();
    const h = (this.pipe.owned ? hands.L : null) ?? hands.R ?? hands.L; // røret er i høyre hånd
    if (h) {
      canMesh.position.copy(h.position).add(new THREE.Vector3(0, -0.42, 0));
      canMesh.rotation.set(0, Math.atan2(h.direction.x, h.direction.z), 0);
    } else {
      canMesh.position.set(0.36, -0.62, -0.62).applyMatrix4(game.camera.matrixWorld);
      canMesh.rotation.set(0, Math.atan2(game.forward.x, game.forward.z), 0);
    }
  }

  board() {
    const { game, quest } = this;
    if (game.trip) return;
    this.stage = 'båt';
    this.titan.hide();
    this.throwing.drop();
    this.sheathe();
    this.canMesh.visible = this.canGlow.visible = this.boatGlow.visible = false;
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    quest.finale = new Ride(game, this);
  }

  // Stormen tok det siste livet ditt, eller du er framme.
  ashore() {
    this.stage = 'strand';
    this.can = 'ligger';
    this.canMesh.visible = true;
    this.showCan();
  }

  leave() {
    const { game } = this;
    this.gone = true;
    removeEventListener('mousedown', this.mouse);
    removeEventListener('mouseup', this.mouse);
    game.mouseDown = false;
    this.throwing.dispose();
    this.titan.dispose();
    for (const g of this.guards) g.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}
