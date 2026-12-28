// Snikingen på øya: vakter som går faste runder, lyskastere som sveiper, og øyet som viser hvor nær du er å bli oppdaget.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { behindWall, reach } from './leir.js';
import { GUARD, Guard } from './vakter.js';
import { gap as flat, pick, wrap } from './smaatt.js';
import { bendArm } from '../monstre/kropp.js';
import { streaks } from './striper.js';

export const RUSH = 2.5;        // så fort løper vaktene når alarmen går. Du er raskere hvis du drar godt i
export const SIGHT = 11;        // så langt ser en vakt
const WIDE = 0.6;        // og så bredt, i radianer til hver side
const AWAKE = 0.85;             // det samme mens alarmen går
const SEEKS = 7.5;              // og så langt ser den når den leter og ikke vet hvor du er
const FEEL = 1.7;               // nærmere enn dette merker den deg uansett, hvis det ikke er en mur mellom dere
const BLIND = 1.95;              // så langt fra rett fram, i radianer, er du bak ryggen på den. Der merker den deg ikke, så du kan stjele det den har i beltet
const WALK = 1.05;
const REACHES = 14;             // så langt fra tårnet leter en lyskaster etter deg
const BULB = 0.6;              // så nær lampa i tårnet må en kokosnøtt komme for å knuse den
const STOPS = 3.8;             // så lenge står den på hvert hjørne av runden. Mens den står, speider den, klør seg i hodet eller gjesper
const LIVES = 26;              // lenger unna enn dette er det ingen som ser hva den gjør med hånden
const [MISSES, FEELS] = [6, 3.2]; // sekunder etter at du tok nøkkelen, da leter den etter den, og så lenge
const START = 1;                // så lenge brøler den før den løper, så du får et forsprang
const [YELLOW, RED] = [new THREE.Color(1, 0.72, 0.25), new THREE.Color(1, 0.07, 0.03)];

const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

// Er det fri sikt fra øyet til hodet ditt? Murer, steiner og kasser er i veien når de er høyere enn linjen mellom dere.
export function clear(bane, from, to) {
  if (behindWall(bane.walls, from, to)) return false;
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const long = dx * dx + dz * dz || 1e-6;
  for (const t of bane.trunks) {
    if (t.r < 0.5) continue; // en palme er for smal
    const k = ((t.x - from.x) * dx + (t.z - from.z) * dz) / long;
    if (k <= 0.02 || k >= 1) continue;
    if (Math.hypot(from.x + dx * k - t.x, from.z + dz * k - t.z) < t.r * 0.95 && from.y + (to.y - from.y) * k < t.top) return false;
  }
  return true;
}

// Et lys på bakken som følger bakkene. Hel sirkel for lyskasterne, og en vifte for det vakten ser. Det stopper ved murene.
const [RINGS, SIDES] = [5, 24];
export class Glow {
  // low er det laveste lyset legger seg, så det ikke havner under vannet.
  constructor(group, ground, strength, { low = -0.2, lift = 0.07 } = {}) {
    Object.assign(this, { ground, low, lift });
    const g = new THREE.BufferGeometry();
    const n = (RINGS + 1) * (SIDES + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const place = [];
    const index = [];
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= SIDES; i++) {
      place.push(j / RINGS, (i / SIDES) * 2 - 1);
      if (j < RINGS && i < SIDES) { const a = j * (SIDES + 1) + i; index.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1); }
    }
    g.setAttribute('place', new THREE.Float32BufferAttribute(place, 2).setUsage(THREE.DynamicDrawUsage)); // hvor langt ut, og hvor langt til siden
    g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(THREE.DynamicDrawUsage)); // 0 der en mur skygger
    this.edge = Array.from({ length: SIDES + 1 }, () => [0, 0]); // ytterkanten, til radaren
    g.setIndex(index);
    this.uniforms = { uTint: { value: YELLOW.clone() }, uMuch: { value: strength }, uFan: { value: 0 }, uDim: air.uDim };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec2 place; attribute float lit; varying vec2 vAt; varying float vLit; void main() { vAt = place; vLit = lit; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTint; uniform float uMuch, uFan, uDim; varying vec2 vAt; varying float vLit;
        void main() {
          float round = (1.0 - smoothstep(0.75, 1.0, vAt.x)) * 0.8 + 0.5 * smoothstep(0.8, 0.9, vAt.x) * smoothstep(1.0, 0.95, vAt.x);
          float fan = (1.0 - vAt.x * vAt.x) * (0.55 + 0.45 * smoothstep(0.75, 0.93, abs(vAt.y))) * smoothstep(1.0, 0.93, abs(vAt.y)) * smoothstep(0.0, 0.1, vAt.x);
          gl_FragColor = vec4(uTint * mix(round, fan, uFan) * uMuch * uDim * vLit, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1; // rett etter sanden og før alt som står på den, så lyset ikke legger seg utenpå gresset
    group.add(this.mesh);
  }

  // walls er murene lyset stopper mot. Med lamp er det lys ovenfra, og da er det bare skyggen bak muren som er mørk.
  lay(x, z, radius, heading = 0, half = Math.PI, walls = null, lamp = null) {
    const { position, place, lit } = this.mesh.geometry.attributes;
    // Bare murene som er nær nok, så det går fort.
    if (walls) {
      const [x0, x1, z0, z1] = [Math.min(x - radius, lamp?.x ?? x), Math.max(x + radius, lamp?.x ?? x), Math.min(z - radius, lamp?.z ?? z), Math.max(z + radius, lamp?.z ?? z)];
      walls = walls.filter(([ax, az, bx, bz]) => Math.max(ax, bx) > x0 && Math.min(ax, bx) < x1 && Math.max(az, bz) > z0 && Math.min(az, bz) < z1);
    }
    for (let i = 0; i <= SIDES; i++) {
      const a = heading + ((i / SIDES) * 2 - 1) * half;
      const [dx, dz] = [Math.sin(a), Math.cos(a)];
      const far = walls && !lamp ? reach(walls, x, z, dx, dz, radius) : radius;
      for (let j = 0; j <= RINGS; j++) {
        const k = j * (SIDES + 1) + i;
        const r = (j / RINGS) * far;
        const [px, pz] = [x + dx * r, z + dz * r];
        const y = Math.max(this.ground(px, pz), this.low) + this.lift;
        position.setXYZ(k, px, y, pz);
        place.setX(k, r / radius);
        if (lamp) lit.setX(k, behindWall(walls, lamp, { x: px, y, z: pz }) ? 0 : 1);
      }
      this.edge[i][0] = x + dx * far;
      this.edge[i][1] = z + dz * far;
    }
    position.needsUpdate = place.needsUpdate = true;
    if (lamp) lit.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// En vakt som går en fast runde. Den undersøker det den hører og ser litt av, løper etter deg når alarmen går, og leter der den så deg sist.
// Står du bak ryggen på vakten?
export const behind = (g, head) => Math.abs(wrap(Math.atan2(head.x - g.x, head.z - g.z) - g.heading)) > BLIND;

export class Watch extends Guard {
  // veiled(hode, avstand) svarer på om du er gjemt for en vakt så langt unna. ways er veien rundt murene.
  constructor(file, game, bane, group, route, { ground, veiled, ways }) {
    super(file, game, bane, group, { x: route[0][0], y: ground(...route[0]), z: route[0][1] }, { round: 0 });
    Object.assign(this, { route, veiled, ways });
    this.fan = new Glow(group, ground, 0.17);
    this.fan.uniforms.uFan.value = 1;
    this.reset();
  }

  // Den begynner på hjørnet from av runden.
  reset(from = 0) {
    if (this.route) {
      const [x, z] = this.route[from];
      this.home = { x, y: this.bane.earth(x, z), z };
    }
    super.reset();
    this.strength = 0;
    this.lure = null;
    this.there = 0;
    this.rested = 0;
    this.step = null;
    if (!this.route) return;
    this.next = (from + 1) % this.route.length;
    this.wait = 0.5;
    this.idle = null;
    this.going = false;
    this.heading = Math.atan2(this.route[this.next][0] - this.x, this.route[this.next][1] - this.z);
    this.fan.mesh.visible = true;
  }

  // Går av vakt for godt.
  leaves() { this.off = true; this.state = 'borte'; this.strength = 0; this.root.visible = this.fan.mesh.visible = false; }

  get mad() { return this.state === 'alarm' || this.state === 'stikk'; }

  // Hvor tydelig ser den deg, fra 0 til 1?
  looks(head, alarm = false, sight = SIGHT) {
    const far = flat(this, head);
    if (far > sight || !this.up) return 0;
    if (Math.abs(wrap(Math.atan2(head.x - this.x, head.z - this.z) - this.heading)) > (alarm ? AWAKE : WIDE) && (far > FEEL || behind(this, head))) return 0;
    const veil = this.veiled(head, far);
    if (veil >= 1 || !clear(this.bane, { x: this.x, y: this.y + 1.65, z: this.z }, head)) return 0;
    return (0.3 + 0.7 * (1 - smooth(far, 3, SIGHT))) * (1 - veil);
  }

  // Den hører eller ser noe, og går dit for å sjekke.
  hear(at) {
    if (!this.up || this.mad) return;
    if (this.state !== 'hører') this.voice.once('knurr', 0.6, undefined, 1.5);
    this.state = 'hører';
    this.time = 0;
    this.there = 0;
    this.lure = { x: at.x + (this.x - at.x) * 0.08, z: at.z + (this.z - at.z) * 0.08 };
    this.play('Stå', { fade: 0.2 });
  }

  rush() {
    if (!this.up || this.mad) return;
    this.state = 'alarm';
    this.time = 0;
    this.lure = null;
    this.ran = false;
    this.voice.once('knurr', 1, undefined, 1.25);
    this.play('Angrep', { once: true, fade: 0.1 });
  }

  // De har mistet deg. Den går tilbake til runden sin.
  relax() {
    if (!this.up) return;
    this.state = 'vakt';
    this.lure = null;
    this.going = false;
    this.wait = 1.2 + Math.random();
    this.idle = null;
    let near = Infinity;
    for (const [i, [x, z]] of this.route.entries()) { const far = Math.hypot(x - this.x, z - this.z); if (far < near) { near = far; this.next = i; } }
    this.play('Stå', { fade: 0.3 });
  }

  play(name, how = {}) { this.doing = name; this.figure.play(name, how); }

  // Den stopper og gjør noe mens den står der. idle er 'speider', 'klør', 'gjesper' eller 'leter'.
  stops(idle = pick(['speider', 'speider', 'klør', 'gjesper']), long = STOPS) {
    Object.assign(this, { idle, long, wait: long, going: false, faces: this.heading, yawned: false });
    this.play('Stå');
  }

  // Hodet går fra side til side mens den speider, og bak til hofta når den leter etter nøkkelen.
  watching() {
    const at = super.watching();
    if (at || this.state !== 'vakt' || this.going || !this.idle || this.wait < 0) return at;
    const t = this.long - this.wait;
    const side = this.idle === 'leter' ? 1.2 * Math.sign(Math.sin(t * 2.4)) : 0.95 * Math.sin(t * 1.9 - 0.5);
    const up = { speider: 1.6, klør: 1.3, gjesper: 3.4, leter: 0.3 }[this.idle];
    return { x: this.x + 4 * Math.sin(this.heading + side), y: this.y + up, z: this.z + 4 * Math.cos(this.heading + side) };
  }

  place(delta) {
    super.place(delta);
    if (this.real && this.idle) this.gesture(delta);
  }

  // Venstre hånd: over øynene, i nakken, foran munnen eller bak på beltet. Den høyre holder spydet.
  gesture(delta) {
    const { idle, wait, long } = this;
    const on = this.state === 'vakt' && !this.going && wait > 0.9 && wait < long - 0.25 && flat(this, this.game.head) < LIVES;
    this.raised = (this.raised ?? 0) + ((on ? 1 : 0) - (this.raised ?? 0)) * Math.min(1, delta * 5);
    if (this.raised < 0.02) return;
    const { bones } = this.figure;
    const t = long - wait;
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    const from = (left, up, ahead) => new THREE.Vector3(c * left + s * ahead, up, -s * left + c * ahead);
    const hip = idle === 'leter';
    const [reach, points] = {
      speider: [from(0.15, 0.2, 0.2), from(-0.9, 0.05, 0.25)],
      klør: [from(0.17, 0.2 + 0.03 * Math.sin(t * 17), -0.04), from(-0.8, 0.3, -0.3)],
      gjesper: [from(0.06, 0.02, 0.27), from(-0.8, 0.4, -0.2)],
      leter: [from(0.27 + 0.05 * Math.sin(t * 9), 0.05, -0.12), from(-0.3, -0.8, -0.3)],
    }[idle];
    if (idle === 'gjesper' && on) {
      this.poise.mouth = Math.max(this.poise.mouth, 1.1);
      this.poise.said = 0.1;
      if (!this.yawned) { this.yawned = true; this.voice.once('knurr', 0.25, undefined, 0.6); }
    }
    const arm = ['OverarmL', 'UnderarmL', 'HåndL'].map((name) => bones[name]);
    if (arm.some((b) => !b)) return;
    const was = arm.map((b) => b.quaternion.clone());
    this.root.updateWorldMatrix(true, true);
    bendArm(bones, 'L', { position: (hip ? bones.Hofte : bones.Hode).getWorldPosition(new THREE.Vector3()).add(reach), direction: points.normalize() }, this.heading);
    for (const [i, b] of arm.entries()) b.quaternion.copy(was[i].slerp(b.quaternion, this.raised));
  }

  walk(delta, to, speed) {
    // Veien regnes ut fire ganger i sekundet, og når målet flytter seg.
    this.ask = (this.ask ?? 0) - delta;
    if (this.ask < 0 || !this.step || Math.hypot(to.x - this.aim.x, to.z - this.aim.z) > 0.4 || flat(this, this.step) < 0.15) {
      this.ask = 0.25;
      this.aim = { x: to.x, z: to.z };
      this.field = this.ways.to(to.x, to.z, this.field);
      this.step = this.ways.next(this, to, this.field);
    }
    return this.go(delta, this.step, speed);
  }

  look(want, delta, quick) { this.heading += wrap(want - this.heading) * Math.min(1, delta * quick); }

  // known er der de tror du er, og lost sekunder siden noen så deg.
  update(delta, head, { alarm = false, chase = false, known = null, lost = 0 } = {}) {
    if (this.state === 'borte') {
      this.fan.mesh.visible = false;
      this.rested += delta;
      return null;
    }
    this.time += delta;
    let what = null;
    if (this.robbed !== undefined && this.state === 'vakt' && (this.robbed += delta) > MISSES) { this.robbed = undefined; this.stops('leter', FEELS); this.voice.once('knurr', 0.4, undefined, 1.5); }
    if (this.state === 'nede') {
      this.down(delta);
    } else if (alarm && chase && !this.mad) this.rush();
    else if (this.state === 'vakt') {
      this.wait -= delta;
      if (this.wait < 0) {
        const to = { x: this.route[this.next][0], z: this.route[this.next][1] };
        if (!this.going) { this.going = true; this.play('Gå', { speed: 1.15 }); }
        if (!this.walk(delta, to, WALK * (this.slow ?? 1)) || flat(this, to) < 0.25) { this.next = (this.next + 1) % this.route.length; this.stops(undefined, STOPS * (this.stands ?? 1)); }
      } else {
        // På hjørnet stopper den og snur seg rolig før den går videre. Da rekker du å komme deg forbi.
        const to = this.route[this.next];
        if (this.wait > 1.1 && this.idle) this.look(this.faces + 0.5 * Math.sin((this.long - this.wait) * 1.9), delta, 2.2);
        if (this.wait < 1.1) this.look(Math.atan2(to[0] - this.x, to[1] - this.z), delta, 2.6);
      }
    } else if (this.state === 'hører') {
      if (this.time < 0.8) this.look(Math.atan2(this.lure.x - this.x, this.lure.z - this.z), delta, 5);
      else if (this.time < 16 && flat(this, this.lure) > 1.1 && !this.there) {
        if (this.doing !== 'Gå') this.play('Gå', { speed: 1.6 });
        if (!this.walk(delta, this.lure, WALK * 1.4)) this.there = this.time;
      } else {
        if (!this.there) this.there = this.time;
        if (this.doing !== 'Stå') this.play('Stå');
        this.heading += Math.sin((this.time - this.there) * 1.6) * delta * 0.9;
        if (this.time - this.there > 4) { this.state = 'vakt'; this.there = 0; this.going = false; this.idle = null; this.wait = 0.4; }
      }
    } else if (this.state === 'alarm' && !this.ran) {
      this.look(Math.atan2(known.x - this.x, known.z - this.z), delta, 6);
      if (this.time > START) { this.ran = true; this.play('Jakt', { fade: 0.15, speed: 0.8 }); }
    } else if (this.state === 'alarm') {
      if (lost < 1.5) this.lure = null;
      const goal = this.lure ?? known ?? head;
      if (flat(this, goal) > 0.9) {
        if (this.doing !== 'Jakt') this.play('Jakt', { fade: 0.2, speed: 0.8 });
        if (!this.walk(delta, goal, this.lure ? RUSH * 0.7 : RUSH)) this.lure = this.somewhere(known);
        this.there = 0;
      } else if (lost > 0.3) {
        // Framme, og du er ikke der. Den ser seg rundt og prøver et sted i nærheten.
        this.there += delta;
        if (this.doing !== 'Stå') this.play('Stå', { fade: 0.2 });
        this.heading += Math.sin(this.time * 2.2) * delta * 1.6;
        if (this.there > 1.4) { this.there = 0; this.lure = this.somewhere(known); }
      }
      if (lost < 0.4 && flat(this, head) < GUARD.stabs && Math.abs(head.y - 0.7 - this.y) < 1.6 && !behindWall(this.bane.walls, this.position, head)) { this.state = 'stikk'; this.time = 0; this.stuck = false; this.play('Angrep', { once: true, fade: 0.08 }); this.voice.once('sving', 0.9); }
    } else if (this.state === 'stikk') {
      if (!this.stuck && this.time > GUARD.spear[0]) {
        this.stuck = true;
        if (flat(this, head) < GUARD.spear[1] + 0.3 && Math.abs(head.y - 0.7 - this.y) < 1.7 && !behindWall(this.bane.walls, this.position, head)) what = 'tatt';
      }
      if (this.time > 1) { this.state = 'alarm'; this.time = 0; this.play('Jakt', { fade: 0.15, speed: 0.8 }); }
    }
    const sight = alarm && lost > 1 ? SEEKS : SIGHT;
    this.strength = this.up ? this.looks(head, alarm, sight) : 0;
    const wary = this.state === 'hører' || (this.mad && lost > 0.5);
    const seen = this.strength > 0;
    const { uRed, uMuch } = this.sign.material.uniforms;
    uRed.value = seen || (this.mad && !wary) ? 1 : 0;
    uMuch.value += ((this.mad || seen || wary ? 1 : 0) - uMuch.value) * Math.min(1, delta * 10);
    this.fan.mesh.visible = this.up;
    this.fan.uniforms.uTint.value.lerp(this.mad || seen ? RED : YELLOW, Math.min(1, delta * 8));
    // Lyset foran den legges ut annethvert bilde, og sjeldnere når den er langt unna.
    this.turnOf = ((this.turnOf ?? Math.floor(Math.random() * 6)) + 1) % (flat(this, this.game.head) > 22 ? 6 : 2);
    if (this.up && !this.turnOf) this.fan.lay(this.x, this.z, sight, this.heading, alarm ? AWAKE : WIDE, this.bane.walls);
    this.place(delta);
    return what;
  }

  // Et sted i nærheten som det går an å komme til.
  somewhere(known) {
    if (!known) return null;
    for (let i = 0; i < 12; i++) {
      const [a, r] = [Math.random() * 6.28, 2.5 + Math.random() * 4];
      const to = { x: known.x + Math.sin(a) * r, z: known.z + Math.cos(a) * r };
      if (this.bane.clearAt(to.x, to.z, 0.5) && this.ways.cell(to.x, to.z) >= 0) return to;
    }
    return null;
  }

  dispose() { this.fan.dispose(); super.dispose(); }
}

// En kjegle av lys fra ett punkt til et annet.
export class Beam {
  constructor(group, strength) {
    this.uniforms = { uTint: { value: new THREE.Color(1, 0.92, 0.7) }, uMuch: { value: strength }, uDim: air.uDim };
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.07, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vY = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 uTint; uniform float uMuch, uDim; varying float vY; varying vec3 vN, vV;
        void main() { float e = abs(dot(normalize(vN), normalize(vV)));
          gl_FragColor = vec4(uTint * uMuch * uDim * e * e * mix(1.6, 0.35, vY) * smoothstep(1.0, 0.82, vY) * smoothstep(0.5, 3.0, length(vV)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    group.add(this.mesh);
  }

  aim(from, to, radius) {
    const way = to.clone().sub(from);
    const long = way.length();
    this.mesh.position.copy(from);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    this.mesh.scale.set(radius, long, radius);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// En lyskaster på et tårn. Lyset går rolig fra sted til sted og venter litt på hvert. En kokosnøtt i lampa slukker den for godt.
export class Lamp {
  constructor(group, ground, { at, high = 5.6, path, radius = 2.7, speed = 2.6 }) {
    Object.assign(this, { path, radius, speed, next: 1, wait: 1, broken: false });
    this.top = new THREE.Vector3(at[0], ground(...at) + high, at[1]);
    this.spot = new THREE.Vector3(path[0][0], 0, path[0][1]);
    this.pool = new Glow(group, ground, 0.28);
    this.ground = ground;
    this.beam = new Beam(group, 0.045);
    // Selve lyset i lampa og stripa ut fra det. De får samme farge som strålen.
    this.head = streaks([{ at: [0, 0, 0], size: [0.85, 0.85], tint: [1.7, 1.7, 1.7], pull: 0.4, round: true }, { at: [0, 0, 0], size: [0.55, 0.022], tint: [0.34, 0.44, 0.66], pull: 0.6 }], { uniforms: { uTint: this.beam.uniforms.uTint, uDim: air.uDim } });
    this.head.position.copy(this.top);
    group.add(this.head);
  }

  // Det kokosnøttene treffer. aimed er om det var lampa du så på da du kastet, og ikke vakten under den.
  target(forward, onHit) {
    const { top } = this;
    const way = new THREE.Vector3();
    return {
      position: top, radius: BULB, lamp: this,
      aimed: (from) => {
        way.copy(top).sub(from);
        const rise = Math.atan2(way.y, Math.hypot(way.x, way.z));
        const looks = Math.asin(clamp(forward.y, -1, 1));
        return Math.abs(looks - rise) < Math.max(0.12, rise * 0.45);
      },
      hit: (speed) => { if (!this.broken) { this.broken = true; onHit(this, speed); } },
    };
  }

  reset() { this.next = 1; this.wait = 1; this.spot.set(this.path[0][0], 0, this.path[0][1]); }

  // Svarer med hvor tydelig du står i lyset.
  // Mens alarmen går, leter de nærmeste tårnene der de tror du er. Lyset går saktere enn du løper, så du kan komme deg ut av det.
  update(delta, head, { bane, hidden, alarm = false, known = head, off = false }) {
    const { spot } = this;
    off ||= this.broken;
    alarm = alarm && Math.hypot(known.x - this.top.x, known.z - this.top.z) < REACHES;
    const [x, z] = alarm ? [known.x, known.z] : this.path[this.next];
    const far = Math.hypot(x - spot.x, z - spot.z);
    if (this.wait > 0 && !alarm) this.wait -= delta;
    else if (far > 0.1) { const s = Math.min(1, (this.speed * (alarm ? 0.8 : 1) * Math.min(1, 0.25 + far * 0.6) * delta) / far); spot.x += (x - spot.x) * s; spot.z += (z - spot.z) * s; } else if (!alarm) { this.next = (this.next + 1) % this.path.length; this.wait = 1.3; }
    spot.y = Math.max(0, this.ground(spot.x, spot.z));
    this.beam.mesh.visible = this.pool.mesh.visible = this.head.visible = !off;
    if (off) return 0;
    // Skyggene regnes bare ut når lyset har flyttet seg litt.
    const { laid } = this;
    if (!laid || Math.hypot(spot.x - laid.x, spot.z - laid.z) > 0.12) {
      this.pool.lay(spot.x, spot.z, this.radius, 0, Math.PI, bane.walls, this.top);
      this.laid = { x: spot.x, z: spot.z };
    }
    this.beam.aim(this.top, spot, this.radius * 0.8);
    const inside = Math.hypot(head.x - spot.x, head.z - spot.z) < this.radius * 0.92;
    const lit = inside && !hidden(head) && clear(bane, this.top, head);
    const tint = lit ? RED : null;
    this.pool.uniforms.uTint.value.lerp(tint ?? new THREE.Color(1, 0.9, 0.62), Math.min(1, delta * 8));
    this.beam.uniforms.uTint.value.lerp(tint ?? new THREE.Color(1, 0.92, 0.7), Math.min(1, delta * 8));
    return lit ? 0.85 : 0;
  }

  dispose() { this.pool.dispose(); this.beam.dispose(); this.head.geometry.dispose(); this.head.material.dispose(); this.head.removeFromParent(); }
}

// Øyet foran deg. Det åpner seg mens du blir sett, fylles opp, og blir rødt når du er oppdaget.
export class Eye {
  constructor(game) {
    this.game = game;
    this.uniforms = { uFull: { value: 0 }, uOpen: { value: 0 }, uRed: { value: 0 }, uSafe: { value: 0 }, uTime: air.uTime };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = (uv * 2.0 - 1.0) * vec2(1.7, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uFull, uOpen, uRed, uSafe; varying vec2 vAt;
        void main() {
          // To buer møtes i hver ende. Mellom dem er øyet, og det fylles nedenfra.
          float lid = 0.78 * uOpen * (1.0 - vAt.x * vAt.x / 2.2);
          float inside = lid - abs(vAt.y);
          float soft = fwidth(vAt.y) * 1.5;
          vec3 tone = mix(mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.6, 0.08), smoothstep(0.2, 0.7, uFull)), vec3(1.0, 0.06, 0.03), max(uRed, smoothstep(0.7, 1.0, uFull)));
          tone = mix(tone, vec3(0.2, 1.0, 0.35), uSafe);
          float line = smoothstep(0.1 + soft, 0.1, abs(inside)) * step(abs(vAt.x), 1.5);
          float r = length(vAt);
          float ball = smoothstep(0.43 + soft, 0.43, r) * smoothstep(0.0, soft, inside);
          float slit = smoothstep(0.1, 0.1 - soft, abs(vAt.x) + 0.16 * abs(vAt.y));
          float full = smoothstep(soft, -soft, vAt.y - mix(-0.45, 0.45, uFull));
          float a = max(line, ball * (0.25 + 0.75 * full) * (1.0 - slit));
          float back = 0.42 * smoothstep(-0.12, 0.1, inside);
          gl_FragColor = vec4(tone * a / max(max(a, back), 0.001), max(a, back) * smoothstep(0.02, 0.15, uOpen));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 930;
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
  }

  // safe er sant et øyeblikk etter at den som jaget, har mistet deg. Da blir øyet grønt før det lukker seg.
  update(delta, level, alarm, safe = false) {
    const { uFull, uOpen, uRed, uSafe } = this.uniforms;
    uFull.value = safe ? 1 : level;
    uRed.value = alarm ? 1 : 0;
    if (safe || uOpen.value < 0.05) uSafe.value = safe ? 1 : 0;
    if (alarm) uSafe.value = 0;
    uOpen.value += ((alarm || safe ? 1 : clamp(level * 2.4, 0, 1)) - uOpen.value) * Math.min(1, delta * 9);
    this.mesh.visible = uOpen.value > 0.03;
    const { camera } = this.game;
    camera.updateWorldMatrix(true, false);
    this.mesh.position.set(0, 0.3, -1.25).applyMatrix4(camera.matrixWorld);
    camera.getWorldQuaternion(this.mesh.quaternion);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
