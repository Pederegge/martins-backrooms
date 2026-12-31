// Kameraene hos kopiene. De henger i hjørnene og lyser på gulvet på veien mellom rommene, og alle skanner på hver sin måte.
// Står du i lyset et lite øyeblikk, går alarmen, og da kommer vaktene. Foran burene skanner de ikke, så der får du tenke i fred.
import * as THREE from 'three';
import * as look from './flater.js';
import { Hunter } from '../monstre/jeger.js';
import { rules } from './nivaa.js';
import { ShipGuards } from './skipsvakter.js';
import { GuardGun } from './vaktpistol.js';

const HIGH = 2.32;            // så høyt henger de, i meter
const WIDE = 1.05;            // radien på lyset på gulvet
const [CATCH, FORGET] = [0.45, 0.7]; // sekunder i lyset før alarmen går, og hvor fort den glemmer deg
const ALARM = 12;             // så lenge uler alarmen
const REST = 9;               // og så lenge er det rolig etter at vaktene er borte
const FOLLOWS = 8;            // den som så deg, følger deg så langt mens alarmen går
const [NEAR, SEEN] = [6.5, 18]; // herfra får du vite hva de er, og så langt unna tegnes de
const [CALM, WARY, RED] = [[0.35, 0.85, 1], [1, 0.72, 0.15], [1, 0.08, 0.03]];
// at er hjørnet, way er punktene lyset går mellom, speed er meter i sekundet, og stop er pausen i hvert punkt. room er rommet du leter i når den er på.
const PLACES = [
  { at: [18.5, 40.45], way: [[20.4, 41], [20.4, 43.1]], speed: 1.1, stop: 0.9 },                                 // gangen til det første rommet
  { at: [17.5, 47.5], way: [[14.6, 39.6], [14.6, 45], [8, 44.5]], speed: 1.5, stop: 0.5 },                         // det første rommet
  { at: [45.5, 43.55], way: [[41.6, 41], [44.4, 43]], speed: 1.3, stop: 0.7 },                                     // gangen til tankene
  { at: [46.5, 34.5], way: [[49, 37], [53, 36.4], [51, 40]], speed: 1.8, stop: 0.2 },                              // mellom tankene
  { at: [44.5, 27.5], way: [[53, 24.5], [49, 22], [54, 18], [48, 17]], speed: 1.6, stop: 0.6 },                    // det andre rommet
  { at: [39.5, 20.5], way: [[29.5, 23], [36.5, 23]], speed: 2.1, stop: 1.2 },                                      // hallen mot nord
  { at: [22.5, 17.5], way: [[33, 15.4], [33, 11], [27, 13]], speed: 1.4, stop: 0.8 },                              // det siste rommet
  // Låsene på dørene videre. from er hvor mange rom som er løst før det slås på, så veien blir vanskeligere for hvert rom (Peder 31.12.2026).
  { at: [39.4, 36.6], way: [[38.6, 39.6], [31, 40.6]], speed: 1.5, stop: 0.8, from: 1 },
  { at: [26.6, 36.6], way: [[34.4, 37.5], [28.6, 38.8]], speed: 1.9, stop: 0.7, from: 2 },
];

const down = new THREE.Vector3(0, -1, 0), way = new THREE.Vector3(), place = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), flat = new THREE.Quaternion(), matrix = new THREE.Matrix4();

// De samme vaktene som på romskipet, men de kommer bare når alarmen har gått. Annenhver har plasmapistol, og resten har spyd.
class CopyGuards extends ShipGuards {
  constructor(quest) { super(quest); this.wait = Infinity; this.turn = 0; }

  send() {
    const g = this.crew.find((o) => o.state === 'borte');
    if (!super.send()) return false;
    (g.gun ??= new GuardGun(g, this.group)).arm(this.turn++ % 2 === 1);
    return true;
  }

  move(g, delta) {
    if (!g.gun?.on) { super.move(g, delta); return; }
    if (!(g.up && g.gun.shoots(delta * rules().fierce))) super.move(g, delta);
    if (g.state === 'borte') g.gun.hide(); else g.gun.hold(delta);
  }

  clear() { super.clear(); for (const g of this.crew) g.gun?.hide(); }

  // Kulene deres. Et treff teller som et stikk.
  impact(bolt, from) {
    const g = bolt.who?.guard;
    if (!g || bolt.back || !g.gun.touches(bolt, from)) return undefined;
    this.game.spark(bolt.at, 40);
    const { state } = g;
    this.stab(g, 'Ouch!\nKeep moving!');
    if (g.up) g.state = state;
    return true;
  }

  dispose() { for (const g of this.crew) g.gun?.dispose(); super.dispose(); }

  get rest() { return Infinity; }

  call(many) {
    if (!this.crew.length || this.due || this.up.length) return;
    this.paths = new Hunter(this.bane); // dørene kan ha åpnet seg siden sist
    Object.assign(this, { due: many, wait: 1.2, told: true });
  }
}

export class Cameras {
  // På romskipet henger de andre steder, og vaktene er de som alt er der, se jakten.js. low: de ser bare den som er nede på gulvet.
  constructor(chapter, { places = PLACES, guards = null, low = false } = {}) {
    const { game, quest } = chapter;
    Object.assign(this, { low, chapter, game, quest, time: 0, alarm: 0, rest: 0, told: false });
    this.guards = guards ?? new CopyGuards(quest);
    this.group = new THREE.Group();
    this.eyes = places.map((p, i) => ({ ...p, x: p.way[0][0], z: p.way[0][1], to: 1, wait: i * 0.4, seen: 0, colour: new THREE.Color(...CALM) }));
    const many = this.eyes.length;
    const light = (geometry, code) => {
      const material = new THREE.ShaderMaterial({
        uniforms: { uNoise: look.shared.uNoise, uTime: look.shared.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`
          attribute vec3 tone; varying vec3 vTone, vAt, vN; varying vec3 vP;
          void main() {
            vTone = tone; vP = position;
            vec4 p = instanceMatrix * vec4(position, 1.0); vAt = p.xyz;
            vec3 wide = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            vN = mat3(instanceMatrix) * (normal / (wide * wide));
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: /* glsl */`
          uniform sampler2D uNoise; uniform float uTime; varying vec3 vTone, vAt, vN, vP;
          void main() {
            float light;
            ${code}
            gl_FragColor = vec4(vTone * light, 1.0);
            #include <colorspace_fragment>
          }`,
      });
      geometry.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(geometry, material, many);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.group.add(m);
      return m;
    };
    // Strålen gjennom støvet, og flekken på gulvet med en tydelig kant, så du ser akkurat hvor du kan gå.
    this.rays = light(new THREE.CylinderGeometry(0.05, 1, 1, 26, 1, true).translate(0, -0.5, 0), /* glsl */`
      vec3 to = cameraPosition - vAt; float far = length(to);
      float edge = abs(dot(normalize(vN), to / max(far, 1e-3)));
      float dust = texture2D(uNoise, vAt.xz * 0.12 + vec2(uTime * 0.01, vAt.y * 0.15 - uTime * 0.015)).b;
      light = pow(edge, 3.2) * mix(0.3, 0.0, smoothstep(0.0, 1.0, -vP.y)) * (0.5 + smoothstep(0.3, 0.7, dust)) * smoothstep(0.3, 1.8, far)
        * smoothstep(0.02, 1.15, vAt.y) * smoothstep(0.0, 0.12, -vP.y);`); // den tynnes ut mot gulvet, ellers slutter den i en skarp kant
    this.pools = light(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), /* glsl */`
      float r = length(vP.xz);
      light = 0.2 * (1.0 - 0.4 * r) + 0.75 * smoothstep(0.86, 0.94, r) * smoothstep(1.0, 0.96, r) + 0.12 * smoothstep(0.06, 0.0, abs(fract(r * 2.0 - uTime * 0.7) - 0.5));`);
    // Selve kameraet: en kasse med et rør foran, og en lampe som viser hva det tenker.
    const body = look.join([
      new THREE.BoxGeometry(0.2, 0.34, 0.17).translate(0, 0.14, 0),
      new THREE.CylinderGeometry(0.075, 0.085, 0.12, 14).translate(0, -0.07, 0),
      new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8).translate(0, 0.42, 0),
    ]);
    this.steel = look.prop('#4d5558', { light: [0.5, 0.55, 0.58], shine: 0.9 });
    this.bodies = this.eyes.map(({ at }) => { const m = new THREE.Mesh(body, this.steel); m.position.set(at[0], HIGH, at[1]); this.group.add(m); return m; });
    this.lens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.066, 12, 8), new THREE.MeshBasicMaterial(), many);
    this.lens.frustumCulled = false;
    this.group.add(this.lens);
    chapter.group.add(this.group);
    game.sound.prepare('ping', 'alarm', 'servo', 'horn');
  }

  // De slås av når Bo er i den siste strålen, for da kommer det andre ting.
  get on() { const { rooms, free } = this.chapter; if (!rooms) return this.chapter.watched; return !free && !rooms.at(-1).done; }

  wakes(e) { return !((e.from ?? 0) > (this.chapter.freed ?? Infinity)); }

  // Er det lys der, eller kommer det snart? Brukes av testrobotene.
  lit(x, z, more = 0) { return this.on && !this.alarm ? this.eyes.find((e) => this.wakes(e) && Math.hypot(e.x - x, e.z - z) < WIDE + more) : undefined; }

  sweep(delta, e) {
    const { head, bane } = this.game;
    if (this.alarm && e === this.caught) {
      const far = Math.hypot(head.x - e.at[0], head.z - e.at[1]);
      if (far < FOLLOWS && !bane.wallsBetween(e.at[0], e.at[1], head.x, head.z)) { const k = Math.min(1, delta * 3); e.x += (head.x - e.x) * k; e.z += (head.z - e.z) * k; }
      return;
    }
    if (e.seen > 0.15) return; // den stopper og ser etter
    if ((e.wait -= delta) > 0) return;
    const [x, z] = e.way[e.to];
    const far = Math.hypot(x - e.x, z - e.z);
    const step = e.speed * (rules().tough < 1 ? 0.75 : 1) * delta;
    if (far <= step) {
      Object.assign(e, { x, z, wait: e.stop, to: (e.to + 1) % e.way.length });
      if (Math.hypot(e.at[0] - head.x, e.at[1] - head.z) < 8) this.game.sound.from('servo', [e.at[0], HIGH, e.at[1]], { level: 0.35, rate: 1.5, reach: 3 });
    } else { e.x += ((x - e.x) / far) * step; e.z += ((z - e.z) / far) * step; }
  }

  watch(delta, e) {
    const { game } = this;
    const { head } = game;
    const inside = Math.hypot(e.x - head.x, e.z - head.z) < WIDE && !game.skills?.active('usynlig') && !this.rest && !this.chapter.hunters?.length && !(this.low && this.chapter.high);
    const before = e.seen;
    e.seen = inside ? e.seen + delta : Math.max(0, e.seen - delta * FORGET);
    if (!before && inside) { game.sound.from('ping', [e.at[0], HIGH, e.at[1]], { level: 1.2, rate: 1.5, reach: 7 }); game.shudder?.(0.4, 90); }
    if (e.seen >= CATCH) this.ring(e);
  }

  ring(e) {
    const { game } = this;
    Object.assign(this, { alarm: ALARM, caught: e, rest: REST, told: true });
    for (const o of this.eyes) o.seen = 0;
    game.sound.once('alarm');
    game.shudder?.(0.9, 400);
    game.say('Alarm!\nGuards are coming!', 3);
    this.guards.call(rules().tough < 1 ? 1 : 2);
  }

  hush() { Object.assign(this, { alarm: 0, caught: null }); for (const e of this.eyes) e.seen = 0; }

  update(delta) {
    const { game, chapter, guards } = this;
    const { head } = game;
    this.group.visible = this.on;
    if (!this.on) { if (!this.off) { this.off = true; this.hush(); guards.clear(); } return; }
    this.off = false;
    if (game.trip) { if (this.alarm || guards.up.length || guards.due) { this.hush(); guards.clear(); } return; }
    if (game.scare) return;
    guards.update(delta);
    if (game.trip) return;
    this.time += delta;
    this.alarm = Math.max(0, this.alarm - delta);
    if (!this.alarm) { this.caught = null; if (!guards.up.length && !guards.due) this.rest = Math.max(0, this.rest - delta); }
    const hot = this.alarm || guards.up.length;
    this.eyes.forEach((e, i) => {
      const wakes = this.wakes(e);
      if (wakes) this.sweep(delta, e);
      if (wakes && !this.alarm) this.watch(delta, e);
      const far = Math.hypot(e.at[0] - head.x, e.at[1] - head.z);
      if (wakes && !this.told && far < NEAR + 2 && Math.hypot(e.x - head.x, e.z - head.z) < NEAR && !game.note.visible && !game.bane.wallsBetween(e.at[0], e.at[1], head.x, head.z)) { this.told = true; game.say('Cameras!\nStay out of the light.', 3.5); }
      const [r, g, b] = hot ? RED : e.seen ? WARY : CALM;
      const k = Math.min(1, delta * 14);
      e.colour.r += (r - e.colour.r) * k; e.colour.g += (g - e.colour.g) * k; e.colour.b += (b - e.colour.b) * k;
      const much = far < SEEN && wakes ? (hot ? 0.75 + 0.35 * Math.sin(this.time * 9) : 1) * (this.rest && !hot ? 0.35 : 1) : 0;
      for (const m of [this.rays, this.pools]) m.geometry.attributes.tone.setXYZ(i, e.colour.r * much, e.colour.g * much, e.colour.b * much);
      this.lens.setColorAt(i, e.colour);
      place.set(e.at[0], HIGH, e.at[1]);
      way.set(e.x - e.at[0], -HIGH, e.z - e.at[1]);
      const long = way.length();
      turn.setFromUnitVectors(down, way.divideScalar(long));
      this.bodies[i].quaternion.copy(turn);
      this.bodies[i].visible = far < SEEN;
      this.lens.setMatrixAt(i, matrix.compose(way.multiplyScalar(0.13).add(place), turn, size.setScalar(much ? 1 : 0)));
      this.rays.setMatrixAt(i, matrix.compose(place, turn, size.set(WIDE, long, WIDE)));
      this.pools.setMatrixAt(i, matrix.compose(place.set(e.x, 0.035, e.z), flat, size.setScalar(WIDE)));
    });
    for (const m of [this.rays, this.pools, this.lens]) m.instanceMatrix.needsUpdate = true;
    for (const m of [this.rays, this.pools]) m.geometry.attributes.tone.needsUpdate = true;
    this.lens.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.guards.dispose();
    for (const m of [this.rays, this.pools, this.lens]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    this.bodies[0].geometry.dispose();
    this.steel.dispose();
    this.group.removeFromParent();
  }
}
