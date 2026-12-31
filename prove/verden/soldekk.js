// Soldekket i lobbyen: vinterhagen med glass mot verdensrommet, og det man kan gjøre der. Man kan ligge i solstolene, se i kikkerten, vanne blomstene
// til de springer ut, drikke av kokosnøtt i juicebaren, og styre hele dekket: rattet svinger, og spaken tar dere til et nytt sted i hyperfart.
// Vennene ser alt sammen. Å sitte og holde noe er det samme som på toppen av jungelen, se toppleker.js. Hvordan det ser ut, står i dekkbygg.js, og det utenfor i dekkrom.js.
// I brillene tar man på tingene, og A er bare til å sette seg. På skjerm er alt F.
import * as THREE from 'three';
import { BELL, BLOCKS, CANS, CHAIR, CUPS, Heap, LEVER, LOUNGERS, POTS, SCOPE, STOOLS, WHEEL, can, coconut, deckFloor, deckLight, deckPaint, glints, growing, lever, plants, room, wheel } from './dekkbygg.js';
import { Outside, PLACES } from './dekkrom.js';
import { shared } from './flater.js';
import * as style from './tavlestil.js';
import { TopPlay } from './toppleker.js';
import { grounded } from './underskygge.js';

const { clamp, smoothstep } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
const UP = V(0, 1, 0);
const short = (x) => Math.round(x * 100) / 100;
const TURN = 0.075;            // radianer i sekundet når rattet står helt over. Mer enn det kan gjøre noen uvel
const MOST = 1.6;              // så langt går rattet hver vei
const [CHARGE, RAMP, STAY] = [1.1, 1.7, 3.4]; // sekunder: spaken går ned, farten øker, og dere er i tunnelen. Så like lenge ned igjen
const TRIP = CHARGE + 2 * RAMP + STAY;
const POUR = 0.17;             // så mye en plante vokser i sekundet når den får vann
const DRY = 240;               // sekunder før en blomst har begynt å krympe
const SMALL = 0.2;
const DROPS = 26;
const TOUCH = 0.17;            // så nær må hånden være
const SITS = [
  ...LOUNGERS.map(({ x, z }) => ({ x, z: z + 0.16, y: 0.14, to: { x, z: -4 } })),
  ...STOOLS.map(({ x, z, high }) => ({ x, z, y: high, to: { x, z: 8 } })),
  { x: CHAIR.x, z: CHAIR.z, y: CHAIR.high, to: { x: 60, z: CHAIR.z } },
];

export class SunDeck extends TopPlay {
  // door er skyvedøra, se dekkdor.js.
  static async make(door) {
    const { game } = door;
    const outside = await Outside.make(game.renderer);
    return new SunDeck(door, outside);
  }

  constructor(door, outside) {
    const { game } = door;
    const group = new THREE.Group();
    const light = deckLight();
    const paint = deckPaint(light);
    super({ game, top: { open: true }, group }, { topic: 'dekk', parent: group, wood: paint, SITS, CUPS, BELL, DRUMS: [], RACKS: [], JARS: [], HEARTHS: [], fire: { x: 0, z: 0 } });
    Object.assign(this, { door, outside, light, paint, place: group, heading: 0, helm: 0, spin: 0, warp: 0, flight: null, aim: 0, lit: 0, grip: {}, seen: {}, since: 0, told: 0, drops: [], grown: POTS.map((_, i) => ({ g: i === 1 ? 0.75 : SMALL + 0.08 * i, left: DRY, bloomed: false })) });
    // Koppene og kanna har de samme stoffene som resten av lobbyen.
    for (const list of Object.values(this.forms)) for (const g of list) g.dispose();
    const cup = (taste) => coconut(new Heap(), [0, -0.03, 0], taste).geometry(false);
    this.forms = { pinne: [cup(0)], kopp: [cup(0), cup(1), cup(2), cup(-1)], ting: [can()] };
    this.build();
    game.scene.add(group, outside.root);
    // Det settes på skjermkortet litt om gangen, og døra åpner seg ikke før alt er der.
    game.cold = true;
    this.waits = 0;
    const { furniture } = door.lobby.bane;
    if (furniture && !furniture.deck) { furniture.deck = true; furniture.add(BLOCKS); }
  }

  build() {
    const { place, paint, light } = this;
    const { geometry, shine } = room();
    this.body = new THREE.Mesh(geometry, paint);
    this.floor = deckFloor();
    this.uGrow = { value: this.grown.map(({ g }) => g) };
    this.green = new THREE.Mesh(plants(), deckPaint(light, growing(this.uGrow)));
    this.wheel = new THREE.Mesh(wheel(), paint);
    this.wheel.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
    this.stick = new THREE.Mesh(lever(), paint);
    this.stick.position.set(LEVER.x + 0.13, LEVER.y + 0.03, LEVER.z);
    this.cans = [-0.17, 0.17].map((k, i) => { const m = new THREE.Mesh(this.forms.ting[0], paint); m.position.set(CANS.x + k, CANS.high + 0.09, CANS.z + 0.03); m.rotation.y = i ? -0.5 : 0.35; return m; });
    const around = [...BLOCKS.map(({ x, z, wide, deep, open }) => ({ at: [x, 0.002, z], wide: [wide / 2 - 0.05, deep / 2 - 0.05], soft: open ? 0.3 : 0.4, round: wide === deep ? 1 : 0, much: 0.62 })), { at: [CHAIR.x, 0.018, CHAIR.z], wide: [0.2, 0.2], round: 1, soft: 0.35, much: 0.6 }];
    this.water = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.011, 1), new THREE.MeshBasicMaterial({ color: '#9fdcff' }), DROPS);
    this.water.frustumCulled = this.water.visible = false;
    this.water.count = 0;
    place.add(this.body, this.floor.mesh, this.green, this.wheel, this.stick, ...this.cans, grounded(around), shine, glints(), this.water);
    this.lens();
  }

  // Skjermen i kikkerten: det samme verdensrommet en gang til, tegnet lite og nært.
  lens() {
    this.target = new THREE.WebGLRenderTarget(384, 384, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, se speil.js
    this.eye = new THREE.PerspectiveCamera(20, 1, 0.5, 170);
    this.gaze = null;
    this.glass = new THREE.Mesh(new THREE.CircleGeometry(SCOPE.r, 48), new THREE.ShaderMaterial({
      uniforms: { ...shared, uMap: { value: this.target.texture }, uOn: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap; uniform float uOn; varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0; float r = length(p);
          vec3 c = pow(texture2D(uMap, vUv).rgb, vec3(2.2)) * uOn;
          float line = max(smoothstep(0.012, 0.004, abs(p.x)) * step(0.72, abs(p.y)), smoothstep(0.012, 0.004, abs(p.y)) * step(0.72, abs(p.x)));
          line = max(line, smoothstep(0.012, 0.004, abs(r - 0.7)) * 0.6);
          c = c * smoothstep(1.0, 0.86, r) + vec3(0.25, 0.75, 1.0) * line * 0.5 * smoothstep(0.98, 0.9, r) + vec3(0.012, 0.02, 0.035);
          c += vec3(0.3, 0.45, 0.7) * smoothstep(0.35, 0.0, abs(dot(p - vec2(-0.45, 0.5), vec2(0.6, 0.8)))) * smoothstep(0.7, 1.0, r) * 0.12;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.glass.position.set(SCOPE.x, SCOPE.y, SCOPE.z + 0.004);
    const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 96 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false }));
    sign.position.set(SCOPE.x, SCOPE.y - SCOPE.r - 0.13, SCOPE.z - 0.013);
    this.place.add(this.glass, sign);
    this.plate();
  }

  // Navnet på det kikkerten ser på.
  plate() {
    const { pen } = this;
    pen.fillStyle = '#081019';
    pen.fillRect(0, 0, 384, 96);
    style.headline(pen, this.sight[0], 192, 50, 46, style.ICE, { room: 350 });
    this.map.needsUpdate = true;
  }

  get sight() { const { see } = PLACES[this.outside.at]; return see[this.aim % see.length]; }

  get on() { return this.lit > 0 && this.within && !this.game.trip && !this.game.light; }

  // Er denne hånden opptatt av noe her?
  busy(side) { return Boolean(this.held[side] || this.grip[side]); }

  // Døra kan åpnes når alt er lastet og klart.
  get ready() {
    if (this.set) return true;
    if (this.waits++ < 4 || this.game.cold) return false;
    let waits = false;
    for (const root of [this.place, this.outside.root]) root.traverse((o) => { if (o.userData.waits) waits = true; });
    this.set = !waits;
    return this.set;
  }

  // --- Det man kan bruke ---

  *things() {
    yield* super.things();
    const holds = Object.values(this.held).filter((t) => t?.kind === 'ting').length;
    this.cans.forEach((m, i) => { m.visible = i >= holds; });
    for (const m of this.cans) if (m.visible) yield { what: 'thing', name: 'water', hand: true, form: 0, wide: 0.06, at: m.position.clone() };
    yield { what: 'scope', name: 'next', at: V(SCOPE.x, SCOPE.y, SCOPE.z) };
    yield { what: 'steer', at: this.wheel.position.clone() };
    if (!this.flight) yield { what: 'jump', name: 'jump', at: V(LEVER.x + 0.06, LEVER.y + 0.27, LEVER.z) };
  }

  act(t) {
    if (t.what === 'scope') this.next();
    else if (t.what === 'jump') this.leap();
    else if (t.what === 'steer') { // hver gang du trykker, svinger dere den veien du ser på rattet
      const side = Math.sign(this.game.forward.clone().cross(t.at.clone().sub(this.game.head)).y) || 1;
      this.wanted = { to: side * MOST * 0.9, left: 3.2 };
      this.once('ratt', 'Look left or right to turn!');
    } else super.act(t);
  }

  picked() { this.once('kanne', this.game.inVR ? 'Tip it over the flowers!' : 'F: water the flowers'); }

  // F med kanna: vann når du ser på en plante, og ellers settes den ned.
  work(side, t) {
    if (this.pot(this.game.head, 1.7) < 0) return false;
    t.pours = 1.9;
    return true;
  }

  // Planten som er nærmest og foran deg.
  pot(from, reach) {
    let [best, near] = [-1, reach];
    for (const [i, p] of POTS.entries()) {
      const far = Math.hypot(p.x - from.x, p.z - from.z);
      const facing = V(p.x, 0.6, p.z).sub(from).normalize().dot(this.game.forward);
      if (far - facing * 0.8 < near && facing > 0.6) { near = far - facing * 0.8; best = i; }
    }
    return best;
  }

  // Kanna ligger i hanken og peker dit hånden peker.
  lay(mesh, kind, form, p) {
    if (kind !== 'ting') { super.lay(mesh, kind, form, p); return; }
    mesh.geometry = this.forms.ting[0];
    mesh.position.copy(p.at);
    const back = p.way.clone().negate();
    const right = (p.up ?? UP).clone().cross(back).normalize();
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, back.clone().cross(right), back));
  }

  palm(side) {
    const p = super.palm(side);
    const t = this.held[side];
    if (!p || t?.kind !== 'ting') return p;
    if (this.game.inVR) { const h = this.game.hands()[side]; p.way = h.direction.clone(); return p; }
    const { matrixWorld } = this.game.camera;
    const tip = t.pours > 0 ? smoothstep(Math.min(1.9 - t.pours, t.pours), 0, 0.35) : 0;
    p.at = V(0.2 - 0.06 * tip, -0.2 + 0.08 * tip, -0.42 - 0.1 * tip).applyMatrix4(matrixWorld);
    p.way = V(-0.12, -0.05 - 0.85 * tip, -1).normalize().transformDirection(matrixWorld);
    p.up = V(0, 1, 0).transformDirection(matrixWorld);
    return p;
  }

  handle(side, t, delta, p) {
    t.pours = Math.max(0, (t.pours ?? 0) - delta);
    const nose = p.at.clone().addScaledVector(p.way, 0.37).addScaledVector(p.up ?? UP, 0.08);
    if (p.way.y > -0.34) { t.runs = false; return; }
    if (!t.runs) { t.runs = true; this.sound('drypp', nose, { level: 0.6, rate: 1.3, reach: 3 }); }
    this.spill(nose, p.way, delta);
    const i = this.game.inVR ? POTS.findIndex((o) => Math.hypot(o.x - nose.x, o.z - nose.z) < 0.34) : this.pot(this.game.head, 1.7);
    if (i < 0) return;
    if (Math.random() < delta * 5) this.game.shudder?.(0.1, 25, side);
    this.feed(i, POUR * delta);
    t.sent = (t.sent ?? 0) - delta;
    if (t.sent < 0) { t.sent = 0.5; this.tell('gro', { i, g: short(this.grown[i].g) }); }
    if ((t.plask = (t.plask ?? 0) - delta) < 0) { t.plask = 0.55; this.sound('drypp', POTS[i], { level: 0.35, rate: 1.1 + 0.5 * Math.random(), reach: 3 }); }
  }

  // --- Blomstene ---

  feed(i, more) {
    const p = this.grown[i];
    p.left = DRY;
    p.g = Math.min(1, p.g + more);
    if (p.g < 0.97 || p.bloomed) return;
    p.bloomed = true;
    p.g = 1;
    const at = V(POTS[i].x, 0.95, POTS[i].z);
    this.sound('ping', at, { level: 0.7, rate: 1.4, reach: 6 });
    this.sound('blader', at, { level: 0.5, rate: 1.3, reach: 5 });
    this.game.spark?.(at, 22);
    if (this.within) this.game.say('It bloomed!', 2.5);
    this.tell('gro', { i, g: 1 });
  }

  spill(from, way, delta) {
    this.pouring = (this.pouring ?? 0) + delta * 34;
    while (this.pouring > 1) {
      this.pouring--;
      if (this.drops.length >= DROPS) this.drops.shift();
      this.drops.push({ at: from.clone().add(V((Math.random() - 0.5) * 0.045, 0, (Math.random() - 0.5) * 0.045)), speed: way.clone().multiplyScalar(0.55).add(V(0, -0.2, 0)) });
    }
  }

  rain(delta) {
    const { water } = this;
    const m = new THREE.Matrix4();
    this.drops = this.drops.filter((d) => { d.speed.y -= 6 * delta; d.at.addScaledVector(d.speed, delta); return d.at.y > (d.at.z > 5.1 ? 0.33 : 0.01); });
    water.count = this.drops.length;
    water.visible = water.count > 0;
    this.drops.forEach((d, i) => water.setMatrixAt(i, m.makeScale(0.8, 1.9, 0.8).setPosition(d.at)));
    if (water.count) water.instanceMatrix.needsUpdate = true;
  }

  // --- Kikkerten, rattet og spaken ---

  next(mine = true) {
    if (mine) this.aim = (this.aim + 1) % PLACES[this.outside.at].see.length;
    this.plate();
    this.sound('klikker', SCOPE, { level: 0.5, rate: 1.4, reach: 3 });
    if (!mine) return;
    this.game.shudder?.(0.3, 40);
    this.tell('sikt', { n: this.aim });
  }

  leap(mine = true, to = (this.outside.at + 1) % PLACES.length) {
    if (this.flight) return;
    this.flight = { time: 0, to, heard: false };
    this.sound('klikker', LEVER, { level: 0.8, rate: 0.7, reach: 6 });
    if (this.within) { this.game.say('Hold on!', 1.6); this.game.shudder?.(0.6, 120); }
    if (mine) this.tell('hopp', { n: to });
  }

  fly(delta) {
    const { flight, outside } = this;
    if (!flight) { this.warp = 0; return; }
    const t = flight.time += delta;
    if (!flight.heard && t > CHARGE * 0.4) { flight.heard = true; if (this.within) this.sound('hyper', V(44, 1, 3), { level: 0.55, rate: 1, reach: 12 }); }
    const up = smoothstep(t, CHARGE, CHARGE + RAMP);
    const down = smoothstep(t, CHARGE + RAMP + STAY, TRIP);
    this.warp = up * (1 - down);
    outside.leaving = t < CHARGE + RAMP + STAY / 2;
    if (!outside.leaving && outside.at !== flight.to) { outside.go(flight.to); this.aim = 0; this.heading = 0; this.gaze = null; this.plate(); }
    if (t < TRIP) return;
    this.flight = null;
    this.warp = 0;
    if (!this.within) return;
    this.game.say(PLACES[outside.at].name, 3);
    this.sound('ping', LEVER, { level: 0.6, rate: 1.1, reach: 9 });
  }

  // Hendene på rattet og spaken i brillene, og på bryteren til kikkerten.
  reach(delta) {
    super.reach(delta);
    const { game } = this;
    if (!game.inVR) return;
    const hands = game.hands();
    for (const side of ['L', 'R']) {
      const hand = hands[side];
      const down = game.holding(side);
      if (!hand || this.held[side]) { this.grip[side] = null; this.seen[side] = null; continue; }
      const palm = hand.position.clone().addScaledVector(hand.direction, 0.06);
      const near = (x, y, z, r = TOUCH) => palm.distanceTo(V(x, y, z)) < r;
      const was = this.seen[side];
      const fresh = down && !was?.down;
      this.seen[side] = { down };
      if (!down) { this.grip[side] = null; } else if (fresh) {
        const [y, z] = [palm.y - WHEEL.y, palm.z - WHEEL.z];
        if (Math.abs(palm.x - WHEEL.x) < 0.24 && Math.hypot(y, z) < WHEEL.r + 0.2) this.grip[side] = { what: 'ratt', angle: Math.atan2(y, z) };
        else if (near(LEVER.x + 0.13 - 0.1, LEVER.y + 0.27, LEVER.z, 0.24)) this.grip[side] = { what: 'spak', x: palm.x };
      }
      const g = this.grip[side];
      if (g) hand.hold = 1;
      if (g?.what === 'ratt') {
        const now = Math.atan2(palm.y - WHEEL.y, palm.z - WHEEL.z);
        const turned = Math.atan2(Math.sin(now - g.angle), Math.cos(now - g.angle));
        g.angle = now;
        this.helm = clamp(this.helm + turned, -MOST, MOST);
        this.steered = 0.4;
        if (Math.abs(turned) > 0.02 && Math.random() < 0.3) game.shudder?.(0.12, 20, side);
      } else if (g?.what === 'spak') {
        this.pulled = clamp((palm.x - g.x) / 0.16, 0, 1);
        if (this.pulled >= 1) { this.grip[side] = null; this.leap(); }
      }
      const knob = near(SCOPE.x + SCOPE.r + 0.12, SCOPE.y, SCOPE.z - 0.05, 0.13) || (Math.abs(palm.z - SCOPE.z) < 0.07 && Math.hypot(palm.x - SCOPE.x, palm.y - SCOPE.y) < SCOPE.r);
      if (knob && !this[`knob${side}`]) this.next();
      this[`knob${side}`] = knob;
    }
  }

  steer(delta) {
    const { wanted } = this;
    if (wanted) {
      wanted.left -= delta;
      this.helm += clamp(wanted.to - this.helm, -delta * 2.2, delta * 2.2);
      if (wanted.left < 0) this.wanted = null;
    } else if ((this.steered = (this.steered ?? 0) - delta) < 0) this.helm *= Math.exp(-delta * 0.9); // rattet går sakte tilbake
    if (Math.abs(this.helm) < 0.01) this.helm = 0;
    const goal = this.flight ? 0 : (this.helm / MOST) * TURN;
    this.spin += (goal - this.spin) * Math.min(1, delta * 1.4);
    this.heading = (this.heading + this.spin * delta) % (Math.PI * 2);
    this.wheel.rotation.x = -this.helm;
    const mine = Boolean(wanted) || this.steered > 0;
    if (mine) { this.quiet = (this.quiet ?? 0) - delta; if (this.quiet < 0) { this.quiet = 0.4; this.tell('ror', { w: short(this.helm), h: short(this.heading) }); } }
    const pull = this.flight ? smoothstep(this.flight.time, 0, 0.35) * (1 - smoothstep(this.flight.time, TRIP - 1, TRIP)) : (this.pulled ?? 0);
    if (!Object.values(this.grip).some((g) => g?.what === 'spak')) this.pulled = Math.max(0, (this.pulled ?? 0) - delta * 4);
    this.stick.rotation.z = 0.5 - 1.05 * pull;
  }

  // Tegner det kikkerten ser. Bare når noen står ved den, og aldri i hvert bilde.
  peek(delta) {
    const { game, eye, target, outside, glass } = this;
    const { uOn } = glass.material.uniforms;
    const far = Math.hypot(game.head.x - SCOPE.x, game.head.z - SCOPE.z);
    const on = far < 3 && game.forward.dot(glass.position.clone().sub(game.head)) > 0;
    uOn.value = clamp(uOn.value + (far < 3 ? delta : -delta) * 2, 0, 1);
    this.turn = (this.turn ?? 0) + 1;
    if (!on || this.turn % 3) return;
    const [, name, wide] = this.sight;
    const at = outside.spot(name, V());
    eye.position.copy(outside.root.position);
    this.gaze ??= at.clone();
    this.gaze.lerp(at, Math.min(1, delta * 3 * 2.6)); // den svinger bort til det neste
    eye.lookAt(this.gaze);
    this.zoom = (this.zoom ?? wide) + (wide - (this.zoom ?? wide)) * Math.min(1, delta * 7);
    if (Math.abs(eye.fov - this.zoom) > 0.01) { eye.fov = this.zoom; eye.updateProjectionMatrix(); }
    eye.updateMatrixWorld(true);
    const { renderer } = game;
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.setRenderTarget(target);
    renderer.render(outside.root, eye);
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
  }

  // --- Venner ---

  taken(s) { return super.taken(s) || Boolean(this.door.lobby.followers?.bots?.some((b) => Math.hypot(b.x - s.x, b.z - s.z) < 0.5)); }

  heard(d, seat) {
    if (!d || typeof d !== 'object') return;
    const num = (x, most) => (Number.isFinite(x) && Math.abs(x) <= most ? x : null);
    if (d.d === 'gro') { if (POTS[d.i] && num(d.g, 1) !== null && d.g > this.grown[d.i].g) this.feed(d.i, d.g - this.grown[d.i].g); } else if (d.d === 'ror') {
      const [w, h] = [num(d.w, MOST), num(d.h, 7)];
      if (w === null || h === null || this.wanted?.left > 0) return;
      this.helm = w;
      this.steered = 0;
      const off = Math.atan2(Math.sin(h - this.heading), Math.cos(h - this.heading));
      this.heading += Math.abs(off) > 0.5 && !this.within ? off : off * 0.25;
    } else if (d.d === 'hopp') { if (PLACES[d.n] && d.n !== this.outside.at) this.leap(false, d.n); } else if (d.d === 'sikt') { if (Number.isInteger(d.n) && d.n >= 0 && d.n < 9) { this.aim = d.n; this.next(false); } } else if (d.d === 'hvor') { // en venn kom inn og vil vite hvordan det er her
      if (this.within || this.since) this.tell('her', { n: this.flight?.to ?? this.outside.at, h: short(this.heading), g0: short(this.grown[0].g), g1: short(this.grown[1].g), g2: short(this.grown[2].g), g3: short(this.grown[3].g), g4: short(this.grown[4].g) });
    } else if (d.d === 'her') {
      if (this.told > this.time || !PLACES[d.n]) return; // bare det første svaret gjelder
      this.told = Infinity;
      if (!this.flight && d.n !== this.outside.at) { this.outside.go(d.n); this.aim = 0; this.plate(); }
      if (num(d.h, 7) !== null) this.heading = d.h;
      this.grown.forEach((p, i) => { const g = num(d[`g${i}`], 1); if (g > p.g) { p.g = g; p.bloomed = g >= 0.97; } });
    } else super.heard(d, seat);
  }

  // --- Hvert bilde ---

  // inside er om du er på dekket, og open om døra er åpen.
  update(delta, inside, open) {
    const { game, place, outside } = this;
    this.within = inside;
    const seen = inside || open || !this.set; // før alt er klart, må det være med, så skjermkortet får det
    this.lit = seen ? 1 : 0;
    place.visible = outside.root.visible = seen;
    for (const p of this.grown) { p.left -= delta; if (p.left < 0 && p.g > SMALL) { p.g = Math.max(SMALL, p.g - delta * 0.01); if (p.g < 0.8) p.bloomed = false; } }
    this.fly(delta);
    if (inside && !this.since) { this.since = 1; this.told = this.time; this.tell('hvor', {}); this.once('hei', game.inVR ? 'Touch things to use them' : 'F: use things', 3); }
    super.update(delta);
    if (!seen) return;
    this.steer(delta);
    this.rain(delta);
    this.uGrow.value.forEach((g, i, list) => { list[i] = g + (this.grown[i].g - g) * Math.min(1, delta * 3); });
    outside.update(delta, game.head, this.heading, this.warp);
    const power = 1 - this.warp;
    this.light.shine(outside.sun, power, this.warp);
    this.floor.uniforms.uSun.value.copy(outside.sun);
    this.floor.uniforms.uSunny.value = power;
    this.floor.uniforms.uWarp.value = this.warp;
    if (inside) this.peek(delta);
  }

  dispose() {
    this.leave();
    this.place.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== this.paint) o.material.dispose(); });
    this.place.removeFromParent();
    this.paint.dispose();
    this.map.dispose();
    this.target.dispose();
    this.outside.dispose();
  }
}
