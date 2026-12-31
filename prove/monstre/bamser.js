// Bamsene på gresset. Om dagen spretter de opp foran deg, klemmer deg og forsvinner igjen. Da er de bare snille.
// Når sola går ned, vinker en av dem til deg, og så råtner den mens du ser på, vokser og jager deg. Slik fortsetter det hele natta,
// høyst to om gangen og med en pause imellom. De kommer aldri inn i husene, men er du der inne, står det en og vinker utenfor døra når du kommer ut.
// Resten sitter i gresset og følger deg med blikket. Ser du en annen vei, er de nærmere neste gang du ser.
// Når det blir dag igjen, eller du mister et liv, er de hele og snille.
import * as THREE from 'three';
import { CELL, SIZE } from '../verden/bane.js';
import { Drops } from '../verden/vann.js';
import { Figure } from './figur.js';
import { Hunter } from './jeger.js';
import { KINDS, Monster } from './monster.js';
import { Voice } from './stemme.js';
import { GroundShadow } from './bakkeskygge.js';
import { note } from '../verden/funn.js';
import { wrap } from '../verden/smaatt.js';

const COLOURS = [[1.0, 0.13, 0.38], [1.0, 0.72, 0.03], [0.02, 0.70, 0.72], [0.38, 0.12, 1.0], [0.22, 0.85, 0.08]];
const SIZES = [1, 0.85, 1.12, 0.92, 1.05];
const FIRST = 5;             // sekunder før den første klemmen
const BETWEEN = [6, 11];     // og mellom dem
const HUG = 2.4;             // så lenge varer den
const POP = 0.45;            // sekunder den bruker på å sprette opp
const DEEP = 1.4;
const WALK = 0.7;
const NEAR = 1.15;           // så langt unna står den når den klemmer, så du ser forbi den
const DUSK = 0.05;
const CREEP = [6, 11];       // sekunder mellom hver gang en av dem flytter seg om natta
const CLOSEST = 3.4;         // nærmere enn dette kommer de aldri av seg selv
const ROTS = 7;              // sekunder den bruker på å råtne
const HEALS = 2.5;           // og på å bli hel igjen
const STANDS = 8;            // nærmere enn dette står den med armene ute
const SHINE = [0.62, 0.7, 0.5]; // øynene i mørket

// Jakten
const HUNTERS = 2;           // så mange kan jage deg samtidig
const BIGGER = 1.35;         // så stor blir den når den råtner
const GAP = [7, 12];         // sekunder fra en av dem har begynt til den neste vinker
const SOON = [3, 6];         // og fra en av dem har gitt seg
const LEFT = 9;              // går du så langt fra den mens den vinker, dukker det opp en ny foran deg
const HITS = 2.3;            // så langt når den når den kaster seg fram
const [CLOSE, WIDE] = [2.9, 6]; // så langt unna kan den stå når den begynner
const WAVES = 2;             // sekunder den vinker før det skjer noe
const LOOKS = 6;             // og så lenge venter den på at du skal se på den
const TURNS = 3.4;           // sekunder forvandlingen tar
const STARES = 1.2;          // og så lenge står den med armene ute før den løper
const LIT = 7;               // så mye lys faller på den imens
const CALLS = [2.2, 6];      // den hyler så mange sekunder før den er framme hos deg, og ikke oftere enn så
const HOLDS = 1.4;           // og så lenge etter hylet venter den minst før den slår
const DONE = 4;              // har den ikke sett deg på så lenge, går den ned i gresset igjen
KINDS.bamsejeger = {
  hold: [0.46, 0.5, 0.55],
  figure: 'bamse', own: true, health: 3, size: BIGGER, pitch: 0.75, moves: ['bamseklem'], glow: { RåttenØyne: [1.3, 1.45, 0.95] }, stride: { Gå: 0.5, Løp: 0.75 },
  choices: { walk: 1.5, chase: 2.9, sight: 18, hearing: 9, memory: 5, stamina: 18, reach: 1.0 },
};

const { lerp: mix, smoothstep: smooth } = THREE.MathUtils;
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const soft = (delta, fast) => 1 - Math.exp(-delta * fast);

export class Bears {
  constructor(file, light, bane, scene, sound, context, buzz = () => {}, fierce = 1) {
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
    this.paths = new Hunter(bane); // veien ut av husene
    // De som jager, er vanlige monstre, så alt som virker på de andre, virker på dem også.
    this.hunters = Array.from({ length: HUNTERS }, () => {
      const m = new Monster({ bamse: file }, light, bane, sound, context, { kind: 'bamsejeger', fierce });
      m.teddy = true;
      for (let i = 0; i < m.hunter.free.length; i++) if (!bane.outdoorsAt(i % SIZE, Math.floor(i / SIZE))) m.hunter.free[i] = 0;
      return m;
    });
    this.stars = COLOURS.map((c) => new Drops(scene, 26, c, { lit: { value: 1 }, size: 0.03 }));
    this.wait = FIRST;
    this.creep = CREEP[1];
    this.time = 0;
  }

  static livesOn(bane) { return bane.floor.some((f, i) => f && bane.outdoorsAt(i % SIZE, Math.floor(i / SIZE))); }

  // En ny dag, enten du nettopp er kommet eller en av dem tok deg.
  reset() {
    this.wait = FIRST;
    this.next = 0;
    this.turning = null;
    for (const m of this.hunters) { m.settle(); m.banish(); m.sunk = 1; m.root.visible = false; }
    this.hugging = null;
    for (const b of this.bears) { b.state = 'borte'; b.sunk = 1; b.open = b.woken = false; b.big = 1; b.figure.rot.set(0); b.figure.root.visible = b.shadow.mesh.visible = false; }
    for (const s of this.stars) s.clear();
  }

  // Kan en bamse stå her?
  free(x, z) {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    return this.bane.outdoorsAt(cx, cy) && !this.bane.blocked(cx, cy) && !this.bane.waterAt(cx, cy) && !this.bane.things.some((t) => t.type === 'ild' && t.x === cx && t.y === cy);
  }

  place(bear, x, z, turn, state) {
    Object.assign(bear, { x, z, turn, state, clock: 0, sunk: 1, big: 1, open: false });
    bear.figure.rot.set(0);
  }

  // Skal sola gå ned nå? Har du det du kom for, venter de på deg på veien tilbake. Ellers følger de dagen og natta.
  get dusk() { return this.hurried; }

  update(delta, { head, forward, night, calm, hurried = false }) {
    this.time += delta;
    this.hurried = hurried;
    const day = night < DUSK;
    if (day && this.turning) { Object.assign(this.turning, { state: 'går', clock: 0, big: 1, woken: false }); this.turning.figure.rot.turn({ goal: 0, long: HEALS }); this.turning = null; }
    for (const s of this.stars) s.fly(delta);
    this.wait -= day && !calm ? delta : 0;
    if (day && !calm && this.wait <= 0 && !this.hugging) this.surprise(head, forward);
    if (day) this.wander(head);
    else if (!calm) {
      this.sneak(delta, head, forward);
      this.stir(delta, head, forward);
    }
    for (const bear of this.bears) {
      if (bear.state === 'borte') { bear.figure.root.visible = false; continue; }
      bear.clock += delta;
      this[{ sprett: 'pop', klem: 'hug', går: 'walk', ned: 'leave', sitter: 'sit', lokker: 'lure', råtner: 'spoil' }[bear.state]](delta, bear, head, day, forward);
      this.show(delta, bear, head);
    }
    this.voice.update((this.hugging ?? this.turning)?.figure.root.position ?? head, head, { present: false, chasing: false });
  }

  // En av dem spretter opp av gresset, rett foran deg.
  surprise(head, forward) {
    this.wait = 0.5;
    const flat = v.copy(forward).setY(0);
    if (flat.lengthSq() < 0.05) return;
    flat.normalize();
    const x = head.x + flat.x * 2;
    const z = head.z + flat.z * 2;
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
    if (away < NEAR + 0.3 && !bear.squeezed) { bear.squeezed = true; this.buzz(0.5, 350); }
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
    // De som er blitt igjen langt bak deg, sitter litt lenger framme på veien i stedet, der tåka skjuler dem.
    for (const bear of this.bears) if (bear.state === 'sitter' && Math.hypot(bear.x - head.x, bear.z - head.z) > 26) bear.state = 'borte';
    const spare = this.bears.filter((b) => b.state === 'borte');
    if (spare.length > 2) {
      const at = this.ahead(head, forward, 15, 20, 1.6);
      if (at) {
        this.place(spare[0], at.x, at.z, Math.atan2(head.x - at.x, head.z - at.z), 'sitter');
        spare[0].figure.rot.set(1);
        spare[0].figure.play('Sitt', { fade: 0 });
        Object.assign(spare[0], { sunk: 0, clock: 1 });
      }
    }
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

  // Står (x, z) midt i det du ser på?
  inView(head, forward, x, z, least = 0.75) {
    const long = Math.hypot(forward.x, forward.z) || 1;
    return ((x - head.x) * forward.x + (z - head.z) * forward.z) / (long * (Math.hypot(x - head.x, z - head.z) || 1)) > least;
  }

  // Et sted på gresset foran deg der ingen står fra før.
  ahead(head, forward, near, far, wide) {
    const way = Math.atan2(forward.x, forward.z) + (Math.random() - 0.5) * wide;
    const long = near + Math.random() * (far - near);
    const [x, z] = [head.x + Math.sin(way) * long, head.z + Math.cos(way) * long];
    const taken = [...this.bears.filter((b) => b.state !== 'borte'), ...this.hunters.filter((m) => m.root.visible && m.sunk < 1).map((m) => m.hunter)];
    return this.free(x, z) && !this.bane.wallsBetween(head.x, head.z, x, z) && !taken.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8) ? { x, z } : null;
  }

  // Jager minst én av dem deg nå?
  get hunting() { return this.hunters.some((m) => m.root.visible && m.away <= 0 && m.sunk < 1 && m.hunter.state === 'jager'); }

  // Gresset rett utenfor døra i huset du er i.
  outside(head) {
    const steps = this.paths.distances(Math.floor(head.x / CELL), Math.floor(head.z / CELL));
    const out = [...steps.keys()].filter((i) => steps[i] >= 0 && this.bane.outdoorsAt(i % SIZE, Math.floor(i / SIZE))).sort((a, b) => steps[a] - steps[b]);
    if (!out.length) return null;
    const step = this.paths.spot(out[0] % SIZE, Math.floor(out[0] / SIZE));
    const spots = out.slice(0, 40).map((i) => this.paths.spot(i % SIZE, Math.floor(i / SIZE)));
    const far = (p) => Math.abs(Math.hypot(p.x - step.x, p.z - step.z) - 3); // tre meter fra døra
    return spots.filter((p) => this.free(p.x, p.z) && !this.bane.wallsBetween(step.x, step.z, p.x, p.z)).sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  // Natt: hvem av dem som reiser seg, og når.
  stir(delta, head, forward) {
    const ready = (m) => !m.root.visible || (m.sunk >= 1 && m.tip === null);
    for (const m of this.hunters) {
      if (ready(m) || m.away > 0 || m.tip !== null) continue;
      m.idle = m.hunter.state === 'jager' ? 0 : (m.idle ?? 0) + delta;
      if (m.idle > DONE) { m.banish(); this.next = Math.min(this.next, mix(...SOON, Math.random())); }
    }
    // Du skal alltid høre hvor den kommer fra i god tid før den tar deg.
    for (const m of this.hunters) {
      m.cried = (m.cried ?? 0) - delta;
      if (m.cried > 0 || m.attack || !m.root.visible || m.away > 0 || m.sunk > 0 || m.hunter.state !== 'jager') continue;
      if (Math.hypot(m.hunter.x - head.x, m.hunter.z - head.z) - HITS > CALLS[0] * Math.max(1, m.hunter.speed)) continue;
      m.cried = CALLS[1];
      m.rest = Math.max(m.rest ?? 0, HOLDS);
      m.voice.once('hyl2', 1, undefined, 0.8);
    }
    this.next -= delta;
    // Hvor fort du går. Er du på vei et sted, dukker den opp lenger framme, så du rekker å se den.
    this.pace = mix(this.pace ?? 0, this.was ? Math.min(4, Math.hypot(head.x - this.was.x, head.z - this.was.z) / Math.max(delta, 0.001)) : 0, soft(delta, 2));
    this.was = { x: head.x, z: head.z };
    if (this.turning || this.hugging || this.next > 0 || !this.hunters.some(ready)) return;
    const indoors = !this.bane.outdoorsAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL));
    const door = indoors && this.outside(head);
    if (indoors && !door) { this.next = 1; return; }
    // Sitter det en rett foran deg, er det den. Ellers spretter det opp en snill en.
    const far = (b) => Math.hypot(b.x - head.x, b.z - head.z);
    const good = (b) => far(b) > CLOSE && far(b) < WIDE && this.inView(head, forward, b.x, b.z) && !this.bane.wallsBetween(head.x, head.z, b.x, b.z);
    let bear = !indoors && this.bears.find((b) => ['går', 'sitter'].includes(b.state) && b.sunk === 0 && good(b) && (this.met || b.figure.rot.value === 0));
    if (!bear) {
      const at = door || this.ahead(head, forward, 3.3 + 2 * this.pace, 4.4 + 2 * this.pace, 0.8);
      if (!at) { this.next = 0.2; return; }
      bear = this.bears.find((b) => b.state === 'borte') ?? this.bears.filter((b) => b !== this.hugging).reduce((p, n) => (far(n) > far(p) ? n : p));
      this.place(bear, at.x, at.z, Math.atan2(head.x - at.x, head.z - at.z), 'lokker');
      if (!indoors) this.voice.once('boing', 0.8, undefined, 0.8);
    } else Object.assign(bear, { state: 'lokker', clock: 0, open: false });
    bear.figure.rot.turn({ goal: bear.figure.rot.value, long: 1 }); // den venter med å råtne til du ser på
    this.turning = bear;
    bear.waits = indoors;
    if (!indoors && bear.figure.rot.value < 0.1) this.voice.once('fnis', 0.7, undefined, 0.95);
  }

  // Den er snill og vinker til deg, helt til du ser på den.
  lure(delta, bear, head, day, forward) {
    bear.sunk = Math.max(0, bear.sunk - delta / POP);
    this.face(bear, head.x, head.z, delta, 8);
    const away = Math.hypot(bear.x - head.x, bear.z - head.z);
    // Den ved døra venter til du er kommet ut til den.
    if (bear.waits) {
      bear.figure.play('Vink', { fade: 0.25 });
      bear.clock = 0;
      const near = away < WIDE && !this.bane.wallsBetween(head.x, head.z, bear.x, bear.z);
      if (near) { bear.waits = false; bear.clock = WAVES / 2; this.voice.once('fnis', 0.7, undefined, 0.95); }
      else if (away < LEFT * 2) return;
    }
    if (away > LEFT && !this.inView(head, forward, bear.x, bear.z, 0)) {
      Object.assign(bear, { state: 'sitter', clock: 0 }); // du gikk forbi den
      bear.figure.rot.turn({ wait: 1, long: ROTS });
      this.turning = null;
      this.next = 1;
      return;
    }
    const rotten = bear.figure.rot.value > 0.5;
    bear.figure.play(rotten ? 'Stå' : 'Vink', { fade: 0.25 });
    if (bear.clock < (rotten ? 0.5 : WAVES) || (bear.clock < LOOKS && !this.inView(head, forward, bear.x, bear.z))) return;
    Object.assign(bear, { state: 'råtner', clock: 0 });
    bear.figure.rot.turn({ long: TURNS / (1 + 0.3 * this.pace) }); // og er du i fart, går det fortere
    this.voice.once('spilledåse', 0.75, undefined, 0.42); // spilledåsa går tom
  }

  // Så råtner den, vokser og skjelver. Til slutt slår den ut armene, og så løper den.
  spoil(delta, bear, head) {
    const { figure } = bear;
    const { rot } = figure;
    this.face(bear, head.x, head.z, delta, 4);
    bear.big = mix(1, BIGGER / bear.size, smooth(rot.value, 0.15, 1));
    if (rot.value < 1) {
      figure.play('Stå', { speed: 0.4 + 2.2 * rot.value, fade: 0.5 });
      bear.shake = 0.03 * smooth(rot.value, 0.1, 0.5);
      bear.creak = (bear.creak ?? 0) - delta;
      if (bear.creak <= 0) { bear.creak = 0.9; this.voice.once('negler', 0.5, undefined, 0.7); this.buzz(0.15 + 0.3 * rot.value, 90); }
      bear.clock = 0;
      return;
    }
    if (!bear.woken) {
      bear.woken = true;
      bear.shake = 0;
      figure.play('Klem', { speed: 0, fade: 0.12 });
      this.voice.once('uhyre', 1, undefined, 1.15);
      this.buzz(0.8, 350);
    }
    if (bear.clock < STARES) return;
    this.release(bear);
  }

  // Herfra er den et monster som de andre.
  release(bear) {
    const m = this.hunters.find((o) => !o.root.visible || (o.sunk >= 1 && o.tip === null));
    this.turning = null;
    this.next = mix(...GAP, Math.random());
    if (!m) { bear.state = 'sitter'; bear.woken = false; return; }
    m.rise('bamsejeger', bear);
    m.figure.rot.set(1);
    for (const o of m.figure.meshes) if (o.name === 'Råtten') o.material.color.copy(bear.figure.meshes.find((b) => b.name === 'Råtten').material.color);
    Object.assign(m, { sunk: 0, idle: 0, rest: this.met ? 1 : 2.5, cried: 2 }); // den aller første gir deg litt bedre tid
    this.met = true;
    note('monster-bamsejeger');
    Object.assign(m.hunter, { turn: bear.turn, state: 'jager', lost: 0, notice: 0, goal: null });
    m.figure.uniforms.uTorch.value = LIT * 0.3;
    m.figure.play('Klem', { speed: 0, fade: 0 });
    m.show();
    Object.assign(bear, { state: 'borte', sunk: 1, big: 1, woken: false });
    bear.figure.root.visible = bear.shadow.mesh.visible = false;
    bear.figure.rot.set(0);
  }

  show(delta, bear, head) {
    const { figure } = bear;
    const { root } = figure;
    const away = Math.hypot(bear.x - head.x, bear.z - head.z);
    root.visible = away < 26 && bear.sunk < 1;
    bear.shadow.lay(bear.x, 0, bear.z, root.visible ? 0.75 * bear.size * (1 - bear.sunk) : 0, figure, (a, b) => this.bane.groundAt(a, b));
    const shake = bear.state === 'råtner' ? (bear.shake ?? 0) * Math.sin(this.time * 47) : 0;
    const size = bear.size * (bear.big ?? 1);
    root.position.set(bear.x + shake, this.bane.groundAt(bear.x, bear.z) - bear.sunk * DEEP * size, bear.z);
    root.rotation.set(0, bear.turn, 0);
    root.scale.setScalar(size);
    if (!root.visible) return;
    // Lyset ditt faller på den som forvandler seg, så du ser hva som skjer.
    const torch = figure.uniforms.uTorch;
    torch.value = mix(torch.value, bear === this.turning ? LIT : 0.25, soft(delta, 1.6));
    figure.update(delta, head);
    // Øynene fanger lyset i mørket, som på et dyr.
    bear.shine = mix(bear.shine, (bear.state === 'sitter' && bear.clock > 2) || (bear.state === 'råtner' && figure.rot.value > 0.6) ? 1 : 0, soft(delta, bear.state === 'råtner' ? 2.5 : 0.7));
    for (const eye of bear.eyes) eye.setRGB(...SHINE).multiplyScalar(bear.shine);
    // Den råtne løfter hodet, så du ser munnen.
    if (!bear.open && !bear.woken) figure.bones.Hode.rotateX(-0.42 * figure.rot.value);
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
