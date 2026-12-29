// De fem steinene i leken ved tromma, se sisten.js. De som ikke har maling på seg, skal sette håndavtrykket sitt på alle fem før tiden er ute.
// Steinene står der alltid. Mens leken går, lyser omrisset av en hånd på dem som mangler, og det svever et merke der de er, så alle finner fram.
// Med venner er det den som leder leken, som avgjør hvilke som er satt, se sistenett.js.
import * as THREE from 'three';
import { picture } from './gjormehender.js';
import { Pile, ROCK } from './ruinlys.js';
import { grounded } from './underskygge.js';
import { CAMP, RUIN, ground, roll } from './villmark.js';

export const PRESS = 2.4;       // sekunder du holder hånden på steinen
const [TALL, HALF, DEEP] = [1.2, 0.36, 0.17]; // høyde, halv bredde og halv dybde
const PRINT = 0.68;             // hvor høyt hånden står, og så stor er den
const SIZE = 0.5;
const [TOUCH, BESIDE] = [0.36, 1.9]; // så nær må hånden være, og så nær må du stå på skjerm
const STANDS = 0.95;            // apene står så langt foran
const GOLD = '#ffb52e';
const PALE = '#fff0cf';
const DIM = '#2c2620';
const REST = 22;                // lenger unna tegnes de ikke

// Hvor de står: på stranden, mellom kjempetrærne, i soppskogen, inne i gangen under ruinen og i skogen ved landsbyen. x, z, høyden når det ikke er bakken, og hvilken vei de vender. Uten vender de mot leiren.
const PLACES = [[93, 53], [112, 82], [106.2, 117.5], [RUIN.x, RUIN.z, RUIN.base, Math.PI / 2], [49, 86]];
export const MANY = PLACES.length;
export const EVERY = 2 ** MANY - 1;

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

// En reist stein, flat foran der hånden skal stå, med mose på toppen og jord nederst. seed gjør dem ulike.
function monolith(pile, seed) {
  const g = new THREE.SphereGeometry(1, 20, 16);
  const [p, tint] = [g.attributes.position, []];
  const lean = 0.07 * (roll(seed) - 0.5);
  for (let i = 0; i < p.count; i++) {
    const n = V().fromBufferAttribute(p, i);
    const pinch = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    const y = pinch(n.y, 0.5);
    const up = (y + 1) / 2;
    const bump = 1 + 0.07 * Math.sin(n.x * 5 + seed * 3) * Math.cos(n.y * 6 + seed) + 0.04 * Math.sin(n.z * 9 + n.y * 11 + seed * 7);
    const slim = 1.08 - 0.3 * up * up;
    const at = V(pinch(n.x, 0.62) * HALF * slim * bump + lean * up * 4, up * TALL - 0.08, pinch(n.z, 0.55) * DEEP * (1.15 - 0.3 * up) * bump);
    if (at.z > 0) at.z = Math.min(at.z, DEEP * 0.86); // flat foran
    p.setXYZ(i, at.x, at.y, at.z);
    const moss = smooth(up + 0.16 * Math.sin(n.x * 7 + n.z * 5 + seed), 0.8, 1.02);
    const earth = 0.5 + 0.5 * smooth(up, 0, 0.2);
    const grain = earth * (0.88 + 0.24 * roll(i + seed * 50));
    tint.push(...[1.42 - 0.75 * moss, 1.36 - 0.2 * moss, 1.22 - 0.85 * moss].map((c) => c * grain));
  }
  g.computeVertexNormals();
  pile.add(g, new THREE.Matrix4(), tint, 0.5);
  // Små steiner rundt foten.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + roll(seed + i) * 0.4;
    if (Math.sin(a) > 0.75) continue; // åpent der du står
    const r = 0.09 + 0.08 * roll(seed * 3 + i);
    const m = new THREE.Matrix4().makeRotationY(a * 3).setPosition(Math.cos(a) * (HALF + 0.1), r * 0.3, Math.sin(a) * (DEEP + 0.16));
    const shade = 0.95 + 0.4 * roll(seed + i * 7);
    pile.add(new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.8, 1), m, [shade, shade * 0.97, shade * 0.9], 0.5);
  }
}

// Merkene over steinene som mangler, alle i ett tegnekall. De er like store uansett avstand og synes gjennom skogen. place er stedet og størrelsen, og 0 er borte.
function floating(map) {
  const g = new THREE.InstancedBufferGeometry();
  const flat = new THREE.PlaneGeometry(1, 1);
  g.index = flat.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, flat.attributes[name]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(4 * MANY), 4));
  g.instanceCount = MANY;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uMap: { value: map }, uColour: { value: new THREE.Color(GOLD) } },
    vertexShader: /* glsl */`
      attribute vec4 place; varying vec2 vUv;
      void main() {
        vUv = vec2(uv.x * 0.5, uv.y);
        vec4 at = viewMatrix * vec4(place.xyz, 1.0);
        at.xy += position.xy * place.w * max(0.0, -at.z);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uColour; varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(uColour, texture2D(uMap, vUv).a);
        #include <colorspace_fragment>
      }`,
  }));
  Object.assign(mesh, { visible: false, frustumCulled: false, renderOrder: 20 });
  return mesh;
}

export class Stones {
  constructor(tag) {
    const { bane, chapter: { group } } = tag;
    Object.assign(this, { tag, game: tag.game, done: 0, on: false, held: null, hold: 0, time: 0, told: false });
    const print = picture();
    const outline = print.clone();
    print.repeat.set(0.5, 1);
    outline.repeat.set(0.5, 1);
    outline.offset.set(0.5, 0);
    this.maps = [print, outline];
    const paint = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // Hugget i steinen når ingen leker, lys når den venter på deg, gull når den er satt.
    this.looks = { rest: paint(print, DIM, 0.5), open: paint(outline, PALE, 1), done: paint(print, GOLD, 1) };
    this.signs = floating(print);
    group.add(this.signs);
    const palm = new THREE.PlaneGeometry(SIZE, SIZE);
    this.list = PLACES.map(([x, z, h = ground.at(x, z), turn = Math.atan2(CAMP.x - x, CAMP.z - z)], i) => {
      const pile = new Pile();
      monolith(pile.as(ROCK), i + 1);
      const root = pile.mesh(bane.scenery.mats.wood);
      root.position.set(x, h, z);
      root.rotation.y = turn;
      const face = new THREE.Mesh(palm, this.looks.rest);
      face.position.set(0, PRINT, DEEP * 0.86 + 0.012);
      root.add(face);
      const shade = grounded([{ at: [x, h, z], turn, wide: [HALF, HALF], round: 1, soft: 0.55, much: 0.55 }]);
      shade.frustumCulled = false;
      this.signs.geometry.attributes.place.setXYZW(i, x, h + TALL + 0.75, z, 0);
      group.add(root, shade);
      bane.plant({ x, z, r: 0.34, top: h + TALL - 0.1, wide: 0, toy: true });
      for (const m of [root, shade]) bane.rests.add(m, x, z, REST);
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      return { stone: i, root, shade, face, x: x + s * STANDS, z: z + c * STANDS, h, at: V(x + s * DEEP, h + PRINT, z + c * DEEP) };
    });
    // Fargen som vokser fram mens du holder.
    this.fill = new THREE.Mesh(palm, paint(print, GOLD, 0));
    this.fill.position.set(0, PRINT, DEEP * 0.86 + 0.018);
    this.fill.visible = false;
  }

  has(i) { return Boolean(this.done & (1 << i)); }
  get many() { return this.list.filter((s) => this.has(s.stone)).length; }
  get all() { return this.done === EVERY; }

  // Leken begynner eller slutter. Uten on er de bare steiner.
  begin() { Object.assign(this, { on: true, done: 0, glows: 0, told: false }); this.let(); this.dress(); }
  end() { this.on = false; this.let(); this.dress(); this.glows = 5; } // de satte lyser litt til

  // Slik det står hos den som leder.
  match(done) { if (this.done === done) return; this.done = done; this.dress(); }

  // En til er satt.
  set(i) {
    if (this.has(i)) return;
    this.done |= 1 << i;
    if (this.held === i) this.let();
    this.dress();
    const { game, many } = this;
    const at = this.list[i].at.toArray();
    game.sound?.from('kokos', at, { level: 1.5, rate: 0.5 + 0.12 * many, reach: 14 });
    game.sound?.once('ping');
    game.spark?.(this.list[i].at, 26);
    game.world.puffs?.ring(at[0], at[1], at[2], 0.35, { many: 7, size: 0.25, seconds: 0.7, up: 0.5 });
    this.lit = [i, 0];
  }

  dress() {
    this.signs.visible = this.on;
    for (const s of this.list) {
      const done = this.has(s.stone);
      s.face.material = done ? this.looks.done : this.on ? this.looks.open : this.looks.rest;
    }
  }

  hide() { for (const s of this.list) s.root.visible = s.shade.visible = false; }

  let() { this.held = null; this.hold = 0; this.fill.visible = false; this.fill.removeFromParent(); }

  // Den du holder hånden på, eller står ved på skjerm.
  touched() {
    const { game } = this;
    const { head } = game;
    const hands = game.inVR ? Object.values(game.hands()).filter(Boolean) : null;
    return this.list.find((s) => !this.has(s.stone) && Math.hypot(head.x - s.at.x, head.z - s.at.z) < 2.6 && (hands ? hands.some((h) => h.position.distanceTo(s.at) < TOUCH) : Math.hypot(head.x - s.at.x, head.z - s.at.z) < BESIDE && Math.abs(head.y - 0.5 - s.at.y) < 1.4)) ?? null;
  }

  // Du er ren og kan sette avtrykk. Svarer med nummeret når du har holdt lenge nok, ellers null.
  press(delta) {
    const s = this.touched();
    if (!s) { if (this.held !== null) this.let(); return null; }
    if (this.held !== s.stone) {
      this.let();
      this.held = s.stone;
      s.root.add(this.fill);
      this.fill.visible = true;
      if (!this.told) { this.told = true; this.game.say(this.game.inVR ? 'Keep your hand there!' : 'Stay here!', 2); }
    }
    const beat = Math.floor(this.hold / 0.4);
    this.hold += delta;
    if (Math.floor(this.hold / 0.4) !== beat) this.game.shudder?.(0.25 + 0.2 * this.hold, 60);
    this.fill.material.opacity = Math.min(1, this.hold / PRESS);
    if (this.hold < PRESS) return null;
    this.let();
    return s.stone;
  }

  update(delta) {
    if (this.glows > 0 && (this.glows -= delta) <= 0) { this.done = 0; this.dress(); }
    if (!this.on) return;
    this.time += delta;
    const { head } = this.game;
    const breath = 0.5 + 0.5 * Math.sin(this.time * 2.6);
    this.looks.open.opacity = 0.65 + 0.35 * breath;
    if (this.lit && (this.lit[1] += delta) > 0.8) this.lit = null;
    const { place } = this.signs.geometry.attributes;
    place.needsUpdate = true;
    for (const s of this.list) {
      const lit = this.lit?.[0] === s.stone;
      const seen = lit || (!this.has(s.stone) && Math.hypot(head.x - s.at.x, head.z - s.at.z) > 5);
      place.setW(s.stone, seen ? 0.08 + 0.006 * breath + (lit ? 0.05 * Math.sin(Math.PI * this.lit[1] / 0.8) : 0) : 0);
    }
  }

  dispose() {
    for (const s of this.list) { for (const m of [s.root, s.shade]) m.removeFromParent(); s.root.geometry.dispose(); s.shade.geometry.dispose(); s.shade.material.dispose(); }
    this.signs.removeFromParent();
    this.signs.geometry.dispose();
    this.fill.geometry.dispose();
    for (const m of [...Object.values(this.looks), this.signs.material, this.fill.material, ...this.maps]) m.dispose();
  }
}
