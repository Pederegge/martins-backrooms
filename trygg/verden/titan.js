// Titanen i ruinbyen. Den er stengt inne av murene, og leter etter deg med et lys fra øynene.
// Her bestemmes hvor den går, hva den ser og hvor den tramper. Figuren ligger i monstre/titan.js, og får bare vite hvor føttene skal stå.
import * as THREE from 'three';
import { GLANCE } from './lett.js';
import { air } from './ruinlys.js';
import { shared } from './flater.js';

// Alle tider er i sekunder, og avstander i meter.
export const TITAN = {
  tall: 26,
  sole: [1.35, 2.3],   // halve bredden og lengden på fotsålen
  stride: 8.5,         // det lengste steget
  walk: [1.7, 1.15],    // så lenge varer et steg når den leter, og når den jager
  follow: 0.6,         // skyggen følger deg så lenge
  locked: 2.3,         // og så lenge står den stille før foten kommer
  slam: 0.3,           // den siste delen av det, når foten faller
  rest: [1.9, 1.2],    // pusten mellom hvert tramp, til å begynne med og når strømmen er på
  reach: 14,           // så nær må den være for å trampe
  gaze: 6.5,           // så bredt er lyset fra øynene på bakken, i radius
  sweep: [7.5, 24],    // så fort flytter blikket seg når den leter, og når den jager
  close: 8,            // er du så nær, merker den deg uten å se rett på deg
  lost: 3,             // så lenge må du være i dekning før den mister deg
  search: 11,          // og så lenge leter den rundt der den så deg sist
};

const [PALE, RED] = [new THREE.Color(1, 0.82, 0.45), new THREE.Color(1, 0.09, 0.03)];
const smooth = THREE.MathUtils.smoothstep;
const way = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const mix = THREE.MathUtils.lerp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Skyggen på bakken der foten kommer. Den legger seg etter bakken under.
function warning() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 12).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 0 }, uClose: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uMuch, uClose, uTime; varying vec2 vAt;
      void main() {
        float r = length(vAt * vec2(1.0 + 0.12 * vAt.y, 1.0));
        float soft = mix(0.75, 0.12, uClose);
        float a = smoothstep(1.0, 1.0 - soft, r) * uMuch * mix(0.45, 0.9, uClose);
        float rim = smoothstep(0.1, 0.0, abs(r - 0.93)) * uMuch * (0.35 + 0.65 * uClose);
        gl_FragColor = vec4(mix(vec3(0.0), vec3(0.42, 0.03, 0.01), rim), max(a, rim * 0.85));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  const start = g.attributes.position.array.slice();
  return {
    mesh,
    lay(at, heading, bane, sole) {
      const p = g.attributes.position;
      const [c, s] = [Math.cos(heading), Math.sin(heading)];
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [start[i * 3] * 2 * sole[0] * 1.25, -start[i * 3 + 2] * 2 * sole[1] * 1.2];
        const [x, z] = [at.x + u * c + v * s, at.z - u * s + v * c];
        p.setXYZ(i, x, bane.topAt(x, z) + 0.06, z);
      }
      p.needsUpdate = true;
    },
  };
}

// Strålen fra et øye. Lyset regnes ut der blikket ditt går nærmest midten av strålen, så kantene blir myke og ingen flater synes.
class Ray {
  constructor(scene) {
    this.uniforms = { ...air, uNoise: shared.uNoise, uTint: { value: PALE.clone() }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uWide: { value: new THREE.Vector2(0.2, 5) }, uMuch: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.06, 1, 20, 1, false).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform vec3 uTint, uFrom, uTo; uniform vec2 uWide; uniform float uMuch, uTime, uDim; varying vec3 vP;
        void main() {
          vec3 d = normalize(vP - cameraPosition), axis = uTo - uFrom, w = cameraPosition - uFrom;
          float long_ = length(axis); axis /= long_;
          float b = dot(d, axis), e = dot(axis, w), k = max(1.0 - b * b, 0.09);
          float s = max((b * e - dot(d, w)) / k, 0.0);          // så langt fram langs blikket
          float t = clamp(dot(w + d * s, axis), 0.0, long_);    // og så langt ut i strålen
          vec3 near = uFrom + axis * t;
          s = max(dot(near - cameraPosition, d), 0.0);
          vec3 at = cameraPosition + d * s;
          float wide = mix(uWide.x, uWide.y, t / long_);
          float r = length(at - near) / wide;
          float thick = exp(-r * r * 3.2) * smoothstep(1.0, 0.7, r);
          // Støv som driver gjennom lyset.
          float dust = texture2D(uNoise, at.xy * 0.045 + vec2(uTime * 0.012, -uTime * 0.02)).r * texture2D(uNoise, at.zy * 0.11 - uTime * 0.017).g;
          float out_ = t / long_;
          float glow = (0.5 / (0.25 + wide * 0.45)) * (0.55 + 0.45 / sqrt(k)) * smoothstep(1.0, 0.8, out_) * smoothstep(0.0, 0.09, out_) * (1.0 - 0.45 * out_);
          gl_FragColor = vec4(uTint * thick * glow * (0.35 + 2.6 * dust) * uMuch * uDim * smoothstep(0.3, 5.0, s), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  aim(from, to, radius, eye) {
    const long = way.subVectors(to, from).length();
    this.uniforms.uFrom.value.copy(from);
    this.uniforms.uTo.value.copy(to);
    this.uniforms.uWide.value.y = radius;
    this.mesh.position.copy(from);
    way.normalize();
    this.mesh.quaternion.setFromUnitVectors(UP, way);
    this.mesh.scale.set(radius * 1.12, long, radius * 1.12);
    // Står du inne i strålen, tegnes den fra innsiden.
    const along = Math.max(0, Math.min(long, eye.clone().sub(from).dot(way)));
    const inside = eye.distanceTo(from.clone().addScaledVector(way, along)) < 0.6 + radius * 1.2 * (along / long);
    const { material } = this.mesh;
    material.side = inside ? THREE.BackSide : THREE.FrontSide;
    material.depthTest = !inside;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

export class Titan {
  // onStep(sted, tungt, traff) kalles hver gang en fot treffer bakken.
  // onSeen(sant eller usant) kalles når den oppdager deg, og når den mister deg.
  // houses er det som er i veien for blikket: { x0, z0, x1, z1, high }. area er der den kan gå.
  constructor(game, bane, scene, { figure, houses = [], area, onStep = () => {}, onSeen = () => {} } = {}) {
    Object.assign(this, { game, bane, figure, houses, area, onStep, onSeen });
    this.shadow = warning();
    this.beams = [-1, 1].map(() => new Ray(scene));
    this.tint = PALE.clone();
    this.spot = new THREE.Vector3();
    scene.add(figure.root, this.shadow.mesh);
    this.hide();
  }

  hide() {
    this.state = 'borte';
    this.figure.root.visible = this.shadow.mesh.visible = false;
    air.uGaze.value.set(0, 0, 0);
    for (const b of this.beams) b.mesh.visible = false;
    this.level = 0;
  }

  // Dukker opp et sted. fierce går fra 0 til 1 og gjør pausene kortere.
  appear(x, z, heading = Math.PI) {
    const r = { x: Math.cos(heading), z: -Math.sin(heading) };
    const foot = (s) => new THREE.Vector3(x + r.x * s * 1.7, this.bane.topAt(x + r.x * s * 1.7, z + r.z * s * 1.7), z + r.z * s * 1.7);
    this.feet = { L: foot(1), R: foot(-1) };
    this.heading = heading;
    this.swing = null;
    this.wait = 1;
    this.roar = 0;
    this.calling = 0;
    this.turn = 'L';
    this.state = 'leter'; // leter, jager
    this.level = 0;       // hvor nær den er å oppdage deg, eller hvor lenge det er til den mister deg
    this.away = 0;        // sekunder du har vært i dekning
    this.warm = 0;        // sekunder den fortsatt leter rundt der den så deg
    this.last = null;     // der den så deg sist
    this.fierce ??= 0;
    this.spot.set(x + Math.sin(heading) * 16, 0, z + Math.cos(heading) * 16);
    this.aim = null;
    this.stomps = 0;
    this.before = null;
    this.speed = new THREE.Vector3();
    this.figure.root.visible = true;
    this.figure.update(0, { feet: this.feet, heading, look: this.game.head, roar: 0 });
    this.figure.root.visible = true;
    this.drift = new THREE.Vector3();
    this.lit = 0;
    for (const b of this.beams) b.mesh.visible = true;
  }

  get at() { return { x: (this.feet.L.x + this.feet.R.x) / 2, z: (this.feet.L.z + this.feet.R.z) / 2 }; }

  // Hvor nær er den, fra 0 til 1?
  get near() { return this.state === 'borte' ? 0 : 1 - smooth(flat(this.at, this.game.head), 10, 60); }

  call(seconds = 2.4) {
    this.calling = seconds;
    this.game.sound?.from('titanbrol', [this.at.x, 22, this.at.z], { level: 2.6, reach: 26 });
  }

  // Er det fri sikt fra øynene til deg? Hus og tak er i veien.
  clear(head) {
    if (this.bane.covered(head.x, head.z)) return false;
    const from = this.figure.head;
    return !this.houses.some(({ x0, z0, x1, z1, high }) => {
      // Den delen av siktlinjen som går gjennom huset, sett ovenfra. Den er lavest nærmest deg.
      let [a, b] = [0, 1];
      for (const [p, q, lo, hi] of [[from.x, head.x, x0, x1], [from.z, head.z, z0, z1]]) {
        const d = q - p;
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
        const [u, v] = [(lo - p) / d, (hi - p) / d];
        a = Math.max(a, Math.min(u, v));
        b = Math.min(b, Math.max(u, v));
      }
      return a < b && mix(from.y, head.y, b) < high;
    });
  }

  // blind er sant når du er usynlig. calm er sant den første tiden, før den begynner å lete etter deg.
  update(delta, { blind = false, calm = false } = {}) {
    if (this.state === 'borte') return;
    const { game } = this;
    const { head } = game;
    // Farten din, litt jevnet ut.
    if (this.before && delta) this.speed.lerp(way.subVectors(head, this.before).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 5));
    this.before = (this.before ?? new THREE.Vector3()).copy(head);
    this.watch(delta, head, blind || calm || Boolean(game.trip || game.scare), calm);
    this.calling = Math.max(0, this.calling - delta);
    this.roar += ((this.calling > 0 ? 1 : 0) - this.roar) * Math.min(1, delta * 4);
    const target = this.state === 'jager' ? this.last : this.spot;
    if (this.swing) this.move(delta);
    else {
      this.wait -= delta;
      if (this.wait <= 0) this.choose(target);
    }
    // Kroppen snur seg sakte mot målet.
    const want = Math.atan2(target.x - this.at.x, target.z - this.at.z);
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, delta * (this.state === 'jager' ? 1.4 : 0.9));
    // Er du i dekning mens den er nær, bøyer den seg ned og kikker.
    this.bend = (this.bend ?? 0) + ((this.away > 0.6 && this.state === 'jager' ? 1 : 0) - (this.bend ?? 0)) * Math.min(1, delta * 2);
    this.figure.update(delta, { feet: this.feet, heading: this.heading, look: this.spot, roar: this.roar, bend: this.bend });
    this.shine(delta);
  }

  // Blikket: det sveiper over bakken, og er du i lyset uten dekning, oppdager den deg.
  watch(delta, head, off, calm) {
    const open = !off && this.clear(head);
    const { spot, state } = this;
    const hunting = state === 'jager';
    if (open) this.last = (this.last ?? new THREE.Vector3()).copy(head);
    if (hunting) this.aim = this.last;
    else {
      this.pause = (this.pause ?? 0) - delta;
      if (!this.aim || (flat(spot, this.aim) < 0.6 && this.pause < 0)) { this.aim = this.look(head, calm); this.pause = flat(spot, this.aim) / TITAN.sweep[0] + 0.7 + 0.8 * Math.random(); }
    }
    this.warm = Math.max(0, this.warm - delta);
    const far = flat(spot, this.aim);
    // Blikket har tyngde: det skyter fart og bremser mykt i stedet for å hoppe.
    const fast = TITAN.sweep[hunting ? 1 : 0] * Math.min(1, far * (hunting ? 0.5 : 0.28));
    way.set(this.aim.x - spot.x, 0, this.aim.z - spot.z).multiplyScalar(far > 0.01 ? fast / far : 0);
    this.drift.lerp(way, 1 - Math.exp(-delta * (hunting ? 7 : 3)));
    spot.addScaledVector(this.drift, delta);
    spot.y = mix(spot.y, this.bane.topAt(spot.x, spot.z), 1 - Math.exp(-delta * 4));
    if (!hunting) {
      const seen = open && (flat(spot, head) < TITAN.gaze * 0.9 || flat(this.at, head) < TITAN.close);
      this.seen = seen;
      this.level = THREE.MathUtils.clamp(this.level + (seen ? 1.1 * GLANCE : -0.5) * delta, 0, 1);
      if (this.level < 1) return;
      this.state = 'jager';
      this.away = 0;
      this.stomps = 0;
      this.wait = Math.min(this.wait, 0.3);
      this.call();
      this.onSeen(true);
      return;
    }
    this.seen = open;
    this.away = open ? 0 : this.away + delta;
    this.level = 1 - this.away / TITAN.lost;
    if (this.away < TITAN.lost || this.stomping) return;
    this.state = 'leter';
    this.level = 0;
    this.warm = TITAN.search;
    this.aim = null;
    this.onSeen(false);
  }

  // Det neste stedet den ser. Først rundt der du ble borte, og så i gatene i nærheten av deg.
  look(head, calm) {
    const { area } = this;
    const near = this.warm > 0 && this.last ? this.last : head;
    const [least, most] = this.warm > 0 ? [5, 13] : calm ? [30, 45] : [6, 24];
    let at = null;
    for (let i = 0; i < 20; i++) {
      const [a, r] = [Math.random() * 6.28, mix(least, most, Math.random())];
      at = { x: THREE.MathUtils.clamp(near.x + Math.sin(a) * r, area.x0, area.x1), z: THREE.MathUtils.clamp(near.z + Math.cos(a) * r, area.z0, area.z1) };
      if (this.bane.street(at.x, at.z) && flat(at, near) >= least * 0.8) break;
    }
    return at;
  }

  // Lyset fra øynene. Gult når den leter, og rødt når den har sett deg.
  shine(delta) {
    const { spot, figure, beams, tint } = this;
    tint.lerp(this.state === 'jager' || this.seen ? RED : PALE, 1 - Math.exp(-delta * 5));
    this.lit = Math.min(1, this.lit + delta);
    const ahead = spot.clone().sub(figure.head).normalize();
    const side = new THREE.Vector3(-ahead.z, 0, ahead.x).normalize().multiplyScalar(0.55);
    // Strålen går litt ned i bakken, så enden ikke synes.
    const to = spot.clone().addScaledVector(ahead, 3);
    beams.forEach((b, i) => {
      const from = figure.head.clone().addScaledVector(side, i ? 1 : -1).addScaledVector(ahead, 1.3);
      b.aim(from, to, TITAN.gaze * 0.95, this.game.head);
      b.uniforms.uTint.value.copy(tint);
      b.uniforms.uMuch.value = 0.3 * this.lit;
    });
    // Lysflekken er ikke noe eget. Den er lyset som treffer bakken, husene og bilene.
    air.uGazeFrom.value.copy(figure.head);
    air.uGazeWay.value.copy(ahead);
    air.uGazeTight.value = Math.cos(Math.atan(TITAN.gaze * 1.1 / Math.max(6, spot.distanceTo(figure.head))));
    air.uGaze.value.set(tint.r, tint.g, tint.b).multiplyScalar(1.7 * this.lit);
  }

  get stomping() { return this.swing?.kind === 'tramp'; }

  choose(target) {
    const { feet, bane, game, area } = this;
    const hunting = this.state === 'jager';
    const side = this.turn;
    const stand = feet[side === 'L' ? 'R' : 'L'];
    const far = flat(stand, target);
    if (hunting && far < TITAN.reach && !game.trip && !game.scare) {
      // Foten som er lengst unna, blir løftet over deg.
      this.stomps++;
      const ahead = this.away === 0 && this.stomps % (this.fierce > 0.4 ? 2 : 3) === 0; // noen tramp kommer der du er på vei, så da må du svinge
      this.swing = { kind: 'tramp', side, time: 0, from: feet[side].clone(), to: new THREE.Vector3(target.x, 0, target.z), ahead, way: Math.atan2(target.x - stand.x, target.z - stand.z) };
      this.shadow.mesh.visible = true;
      this.game.sound?.from('titanloft', [target.x, 8, target.z], { level: 1.1, reach: 8 });
      return;
    }
    // Vanlig steg mot målet. Den holder litt avstand, så den ikke går forbi.
    const long = THREE.MathUtils.clamp(far - (hunting ? 6 : 15), 0, TITAN.stride);
    if (long < 1.5) { this.wait = 0.4; return; }
    const way_ = Math.atan2(target.x - stand.x, target.z - stand.z);
    const s = side === 'L' ? 1.7 : -1.7;
    let to = null;
    for (const [turn, part] of [[0, 1], [0.35, 1], [-0.35, 1], [0, 0.6], [0.8, 0.8], [-0.8, 0.8]]) {
      const [x, z] = [stand.x + Math.sin(way_ + turn) * long * part + Math.cos(way_) * s, stand.z + Math.cos(way_ + turn) * long * part - Math.sin(way_) * s];
      to ??= new THREE.Vector3(x, 0, z);
      if (bane.street(x, z)) { to.set(x, 0, z); break; }
    }
    // Murene er for høye til at den kommer over.
    to.x = THREE.MathUtils.clamp(to.x, area.x0, area.x1);
    to.z = THREE.MathUtils.clamp(to.z, area.z0, area.z1);
    to.y = bane.topAt(to.x, to.z);
    // Den tramper ikke på deg uten å sikte først.
    if (flat(to, game.head) < 4.5) { const a = Math.atan2(to.x - game.head.x, to.z - game.head.z); to.x = game.head.x + Math.sin(a) * 5; to.z = game.head.z + Math.cos(a) * 5; to.y = bane.topAt(to.x, to.z); }
    this.swing = { kind: 'steg', side, time: 0, from: feet[side].clone(), to, lift: 4.2, long: TITAN.walk[hunting ? 1 : 0] * (0.85 + 0.15 * Math.random()) };
  }

  move(delta) {
    const { swing: w, feet, bane, game } = this;
    w.time += delta;
    const foot = feet[w.side];
    if (w.kind === 'steg') {
      const t = Math.min(1, w.time / w.long);
      const s = t * t * (3 - 2 * t);
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, w.to.y, s) + w.lift * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.9;
      if (t >= 1) this.land(false);
      return;
    }
    const { follow, locked, slam, sole } = TITAN;
    const { shadow } = this;
    if (w.time < follow || !w.set) {
      // Er du i dekning, sikter den der den så deg sist.
      w.to.x = this.last.x + (w.ahead ? this.speed.x * locked * 0.95 : 0);
      w.to.z = this.last.z + (w.ahead ? this.speed.z * locked * 0.95 : 0);
      if (w.time >= follow) w.set = true;
      w.to.y = bane.topAt(w.to.x, w.to.z);
      shadow.lay(w.to, w.way, bane, sole);
    }
    const { uMuch, uClose } = shadow.mesh.material.uniforms;
    uMuch.value = smooth(w.time, 0, 0.35);
    uClose.value = smooth(w.time, follow * 0.6, follow + locked);
    const end = follow + locked;
    const over = Math.min(1, w.time / (end - slam));
    const s = over * over * (3 - 2 * over);
    const high = w.to.y + 8.5;
    if (w.time < end - slam) {
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, high, Math.sin(over * Math.PI / 2));
    } else {
      const d = Math.min(1, (w.time - end + slam) / slam);
      foot.copy(w.to);
      foot.y = mix(high, w.to.y, d * d);
      if (d >= 1) this.land(true);
    }
  }

  land(heavy) {
    const { swing: w, game, bane } = this;
    this.feet[w.side].copy(w.to);
    this.swing = null;
    this.turn = w.side === 'L' ? 'R' : 'L';
    this.shadow.mesh.visible = false;
    let hit = false;
    if (heavy) {
      const [dx, dz] = [game.head.x - w.to.x, game.head.z - w.to.z];
      const along = dx * Math.sin(w.way) + dz * Math.cos(w.way);
      const across = dx * Math.cos(w.way) - dz * Math.sin(w.way);
      const inside = (across / (TITAN.sole[0] - 0.05)) ** 2 + (along / (TITAN.sole[1] - 0.1)) ** 2 < 1;
      // Er det et dekk mellom deg og foten, er det dekket som får støyten.
      hit = inside && game.head.y > w.to.y - 0.4 && !bane.covered(game.head.x, game.head.z);
      this.wait = mix(...TITAN.rest, this.fierce) * (0.85 + 0.3 * Math.random());
      if (this.stomps % 4 === 0) this.call(1.8);
    } else this.wait = 0.12;
    this.onStep(w.to, heavy, hit);
  }

  dispose() {
    this.figure.dispose();
    air.uGaze.value.set(0, 0, 0);
    for (const b of this.beams) b.dispose();
    this.shadow.mesh.geometry.dispose();
    this.shadow.mesh.material.dispose();
    this.shadow.mesh.removeFromParent();
  }
}

