// Ålen i vannet. Den svømmer i ring rundt deg, stopper, åpner kjeften og stuper rett fram. Da kan du svømme til siden.
// Går du inn der det er for trangt for den store, får den ikke tak i deg.
// I havet er den nesten 40 meter lang, nesten svart, og glir rundt deg som et spøkelse. Du ser bleke øyne og noen få, svake lys langs kroppen.
// Den glir rolig rundt til du tar den første perlen, se Dive i verden/hav.js. Fra da av er den sint (rage): fortere, tettere på og med flere stup.
// Først følger den etter deg og blir mørk (STALK). Så har den røde øyne (mad), ligger rett bak deg og stuper når den har siktet (CHASE). Mister den deg av syne, leter den en stund (LOST).
// Den store tar ikke liv. Et bitt eller piggene langs kroppen svir, dytter deg unna og slår ut litt av lufta, se sting i jaktspill.js.
// En dyp puls går fortere jo nærmere den er. I de dype bassengene bor det en liten slektning, som bare biter om du blir for lenge.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, SIZE, cellIndex } from '../verden/bane.js';
import { shared } from '../verden/flater.js';
import { Figure } from './figur.js';
import { Voice } from './stemme.js';
import { SEEN, Wake, deepen } from './dypdrakt.js';
import { wrap } from '../verden/smaatt.js';
import { rules } from '../verden/nivaa.js';

export const EELS = {
  // top er hvor dypt halsen minst er, så ryggen og stilken ikke stikker opp av vannet, og rise er det samme mens den stuper.
  // chosen er hvor lenge før den stuper den har valgt retning, i sekunder. Da rekker du å svømme til siden. dash er hvor lenge stupet varer.
  // turn er hvor fort den svinger, og steer hvor mye den kan rette opp mens den stuper, i radianer i sekundet.
  // calm er hvor lenge du får ro etter et bomstup.
  hav: { size: 3, depth: 4, top: 3.4, rise: 2.4, wide: 3, swim: 2.5, dive: 7, dash: 3.2, chosen: 0.8, turn: 0.95, steer: 0.1, keep: 16, first: 20, wait: [6, 11], aim: 2.2, again: 1.6, most: 2, calm: 4, far: SEEN, deep: 4 },
  basseng: { size: 0.36, depth: 2, top: 0.15, swim: 1.5, dive: 3.6, turn: 2.6, steer: 0.1, keep: 2.6, first: 22, wait: [9, 14], aim: 1.7, again: 1.4, most: 1, calm: 9, bite: 0.42, far: 14, deep: 0, dash: 2.6, chosen: 0.65 },
};
// Slik blir den store når du har tatt en perle.
const RAGE = { swim: 3.5, dive: 8, turn: 1.15, aim: 1.7, again: 1.3, chosen: 0.7, most: 2, calm: 4, keep: 16, first: 11, wait: [6, 10], far: SEEN };
const RISE = 2.6;      // sekunder fra du tar perlen til den er på vei
const LOST = [4, 11];  // så lenge må du være ute av syne før den mister deg, og så lenge leter den
const CHASE = { room: 3.6, gain: 0.6, most: 5, first: 6, far: [19, 29] }; // avstanden bak deg i forhold til størrelsen, hvor fort den tar igjen forspranget, toppfart, ro før første stup, og hvor langt unna den er når jakten begynner
// Har du alle perlene, ligger den rett bak deg hele veien til porten, og snapper etter føttene dine.
const LAST = { room: 3.1, gain: 0.9, most: 6.5, first: 6, far: [12, 20], chew: [0.9, 0.8], dives: 2.9, lose: 19 };
const REST = 3.5;      // sekunder ro etter et stup
// Før den jager, følger den etter deg. Først svømmer den fram og tilbake der du ser, nærmere og nærmere, og blir mørk. Så slukner lysene, og det blir helt stille (hush).
// first er etter den første perlen, again etter den neste, between når den har stupt ferdig, og bare det samme når du må ha den nær for å ta den siste perlen.
const STALK = { first: 20, again: 17, between: 17, bare: 7, room: [18, 9], hush: 3 };
const PASS = { from: [16, 25], side: 0.95, clear: 10, long: 13 }; // når du kommer ned: så langt unna begynner den, hvor langt til siden, hvor nær den går, og hvor lenge
// Når bare perlen foran munnen er igjen, blir den sliten etter hvert stup. Den stopper opp så lenge, og litt lenger for hver gang.
// Avstanden er fra halsen til deg, og patience er hvor lenge den holder ut uten å få stupt.
const DROOP = [0.4, 0.05, 0, 0, 0]; // så mye er hvert ledd i stilken bøyd framover, så perlen henger rett foran munnen
const TIRED = { first: 7, more: 1.5, most: 14, away: 11.5, patience: 20 };
const VIEW = Math.cos(1.2); // utenfor dette synes den ikke, og tegnes ikke
const LIGHT = new THREE.Vector3(0.10, 0.85, 1.0);
const LEAST = 6;       // så mange ruter vann må henge sammen før det bor noe der
const JOINTS = 16;
const NECK = 1.30;     // meter fra midten av hodet til halsen
const STEP = (13 - NECK) / JOINTS;
const SNOUT = 1.9;     // fra halsen til snuten
const TRACK = 0.16;    // meter mellom hvert punkt i sporet den legger etter seg
const THICK = 0.6;
const RUB = [0.5, 0.7]; // så tykke hodet og kroppen er når du kommer borti dem. Piggene rekker litt lenger ut
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const { lerp: mix, smoothstep: smooth, clamp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const crown = new THREE.Vector3(0, 1, 0); // det som er opp på leddet foran, se put
const beside = new THREE.Vector3(1, 0, 0); // det som var til siden sist, se along
const [a, b, c, right] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [m, q, m0] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];

// Bare rutene der det er plass til å snu: de som er del av et åpent felt på wide ganger wide.
function roomy(bane, cells, wide) {
  const fine = new Set();
  const middle = (i) => (i + 0.5) * CELL;
  for (const i of cells) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    const field = [];
    for (let dx = 0; dx < wide; dx++) for (let dy = 0; dy < wide; dy++) if (x + dx < SIZE && y + dy < SIZE) field.push([x + dx, y + dy]);
    if (field.length < wide * wide || !field.every(([u, w]) => cells.has(cellIndex(u, w)))) continue;
    if (!field.every(([u, w]) => (u === x || !bane.wallsBetween(middle(u - 1), middle(w), middle(u), middle(w))) && (w === y || !bane.wallsBetween(middle(u), middle(w - 1), middle(u), middle(w))))) continue;
    for (const [u, w] of field) fine.add(cellIndex(u, w));
  }
  return fine;
}

// Det største vannet av riktig dybde på kartet, som rutenummer. Svarer null når det er for lite.
function lake(bane, depth) {
  const seen = new Set();
  let best = null;
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (seen.has(i) || bane.waterAt(i % SIZE, Math.floor(i / SIZE)) !== depth) continue;
    const cells = [i];
    seen.add(i);
    for (const at of cells) for (const [n] of nextTo(bane, at, depth)) if (!seen.has(n)) { seen.add(n); cells.push(n); }
    if (!best || cells.length > best.length) best = cells;
  }
  return best && best.length >= LEAST ? new Set(best) : null;
}

function nextTo(bane, i, depth) {
  const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
  return SIDES.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < SIZE && y + dy < SIZE && bane.waterAt(x + dx, y + dy) === depth
    && (dx ? bane.edge(true, Math.max(x, x + dx), y) : bane.edge(false, x, Math.max(y, y + dy))) === 0).map(([dx, dy]) => [cellIndex(x + dx, y + dy)]);
}

const DOTS = 30;
// Små lys langs kroppen, som på dyphavsfisk. De synes lenger enn kroppen, så du ser hvor stor den er i mørket.
function lanterns() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((DOTS + 1) * 2 * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: (DOTS + 1) * 2 }, (_, i) => (i < DOTS * 2 ? Math.floor(i / 2) : DOTS * 2 - 1 - i)), 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 1 }, uMad: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uTime, uOn, uMad; varying float vA, vEye; void main() {
      vEye = seed < 0.0 ? seed + 1.5 : 0.0; // 0,5 er det ene øyet og -0,5 det andre
      vec4 w = modelViewMatrix * vec4(position, 1.0); float far = length(w.xyz);
      vA = (0.45 + 0.55 * smoothstep(-0.2, 1.0, sin(uTime * 0.6 - seed * 0.42))) * exp(-far * 0.034) * smoothstep(0.5, 2.0, far);
      vA *= 1.0 - 0.8 * smoothstep(0.0, 0.25, uMad * 1.25 - 1.0 + seed / 30.0); // slukner fra halen og framover
      if (seed < 0.0) vA = (2.2 + 2.0 * uOn) * exp(-far * 0.026) * smoothstep(1.0, 3.0, far) * (1.0 - smoothstep(60.0, 86.0, far)); // øynene synes lengst
      gl_Position = projectionMatrix * w; gl_PointSize = clamp((150.0 + 70.0 * fract(seed * 0.618)) / max(far, 1.0), 2.0, 40.0); if (seed < 0.0) gl_PointSize = clamp(mix(330.0, 460.0, uMad) / max(far, 1.0), 6.0, mix(70.0, 200.0, uMad)); }`,
    fragmentShader: `uniform float uOn, uMad; varying float vA, vEye; void main() {
      vec2 at = gl_PointCoord * 2.0 - 1.0; float r = length(at); float core = smoothstep(0.35, 0.0, r) + 0.35 * exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r);
      vec3 c = vec3(0.42, 0.72, 0.82) * core;
      if (abs(vEye) > 0.1) {
        // Sint: et smalt, rødt øye med en loddrett spalte.
        float lid = smoothstep(0.42, 0.28, length(at * vec2(0.8, 1.7))), slit = smoothstep(0.03, 0.10, abs(at.x) + 0.10 * abs(at.y));
        vec3 red = (vec3(1.0, 0.16, 0.03) * lid * slit * 1.5 + vec3(0.5, 0.02, 0.0) * exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r));
        c = mix(c, red, uMad);
      }
      gl_FragColor = vec4(c * vA * uOn, 1.0); }`,
  }));
  points.frustumCulled = false;
  return points;
}

// Lange pigger langs ryggen og sidene. Spissene lyser, så du ser hva du ikke skal ta på.
const QUILLS = [-1.75, -0.95, 0.95, 1.75]; // hvor på kroppen de står, i radianer fra ryggen
function quills() {
  const count = (JOINTS - 2) * QUILLS.length;
  const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 1, 6, 3).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { uWoken: { value: 0 } }, transparent: true,
    vertexShader: `varying float vUp; varying vec3 vN, vWorld; void main() {
      vUp = position.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = w.xyz;
      vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uWoken; varying float vUp; varying vec3 vN, vWorld; void main() {
      vec3 to = vWorld - cameraPosition; float far = length(to); vec3 n = normalize(vN);
      float light = 0.25 + 0.5 * max(n.y, 0.0) + 0.35 * max(dot(n, -to / far), 0.0);
      vec3 c = mix(vec3(0.006, 0.012, 0.014), vec3(0.075, 0.095, 0.08), vUp * vUp) * light;
      c += mix(vec3(0.10, 0.24, 0.21), vec3(0.55, 0.10, 0.05), uWoken) * smoothstep(0.7, 1.0, vUp) * (0.25 + 0.4 * uWoken);
      gl_FragColor = vec4(mix(c, vec3(0.0006, 0.005, 0.0085), 1.0 - exp(-pow(far * 0.03, 1.5))), 1.0 - smoothstep(52.0, 86.0, far)); // svarte langt unna, som huden
      #include <colorspace_fragment>
    }`,
  }), count);
  mesh.renderOrder = -4;
  mesh.frustumCulled = false;
  return mesh;
}

// Skinnet rundt agnet. Det synes på langt hold i mørket.
function halo() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 1 }, uTime: { value: 0 }, uAt: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 uAt; varying vec2 vAt; varying float vFar; void main() {
      vec4 c = viewMatrix * vec4(uAt, 1.0); vFar = length(c.xyz); vAt = position.xy * 2.0;
      c.xy += position.xy * 9.0; c.xyz *= max(0.2, vFar - 0.6) / vFar; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uOn, uTime; varying vec2 vAt; varying float vFar; void main() {
      float r = length(vAt); float w = atan(vAt.y, vAt.x);
      float rays = 0.85 + 0.15 * sin(w * 7.0 + uTime * 0.3) * sin(w * 3.0 - uTime * 0.2);
      float soft = exp(-r * 3.4) * rays * smoothstep(1.0, 0.45, r), core = exp(-r * r * 900.0);
      gl_FragColor = vec4((vec3(0.02, 0.36, 0.46) * soft * exp(-vFar * 0.018) + vec3(0.55, 1.0, 1.0) * core * exp(-vFar * 0.012)) * uOn, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

// Finnene er tre deler med samme materiale, og tennene to. De slås sammen, så hver ål tegnes med færre kall.
function fuse(scene) {
  for (const names of [/^Finne/, /^Tenner/]) {
    const parts = [];
    scene.traverse((o) => { if (o.isSkinnedMesh && names.test(o.name)) parts.push(o); });
    if (parts.length < 2) continue;
    const whole = mergeGeometries(parts.map((o) => o.geometry));
    if (!whole) continue;
    parts[0].geometry = whole;
    for (const o of parts.slice(1)) o.removeFromParent();
  }
}

export class Eel {
  // Hva slags ål bor her, om noen?
  static kindFor(bane) {
    if (bane.bare) return null; // jungelen har sin egen, snille ål, se verden/villdyr.js
    return ['hav', 'basseng'].find((k) => lake(bane, EELS[k].depth)) ?? null;
  }

  constructor(file, kind, light, bane, sound, context) {
    this.bane = bane;
    this.angry = false;
    this.nature = this.choices = EELS[kind];
    this.kind = { size: this.choices.size, pitch: kind === 'hav' ? 0.6 : 1.2, loom: kind === 'hav' ? 1 : 0.6 };
    this.cells = lake(bane, this.choices.depth);
    if (this.choices.wide) {
      const most = [this.choices.wide, 2].map((n) => roomy(bane, this.cells, n)).find((c) => c.size >= LEAST);
      if (most) this.cells = most;
    }
    const lair = bane.things.find((t) => t.type === 'monster' && t.kind === 'aal');
    this.lair = lair && this.cells.has(cellIndex(lair.x, lair.y)) ? cellIndex(lair.x, lair.y) : null;
    this.roads = new Map([...this.cells].map((i) => [i, nextTo(bane, i, this.choices.depth).map(([n]) => n).filter((n) => this.cells.has(n))]));
    if (kind === 'hav') fuse(file.scene);
    this.figure = new Figure(file, light, { own: true, wet: 1.2 });
    this.root = this.figure.root;
    this.sunk = 0;
    const { bones } = this.figure;
    this.joints = Array.from({ length: JOINTS }, (_, i) => bones[`Ledd${i}`]);
    this.rest = new Map(['Hode', 'Kjeve', ...this.joints.map((j) => j.name)].map((n) => [n, { at: bones[n].position.clone(), turn: bones[n].quaternion.clone() }]));
    this.voice = new Voice(context, bane, sound, kind === 'hav' ? 1 : 1.7);
    this.big = kind === 'hav';
    if (this.big) {
      this.voice.panner.refDistance = 7; // den er så stor at den høres på langt hold
      this.glow = lanterns();
      this.quills = quills();
      this.root.add(this.glow, this.quills);
      this.deep = deepen(this.figure);
      this.wake_ = new Wake(this.root);
    }
    // Det du ikke ser på avstand, tegnes ikke der.
    this.fine = [[/Tråder/, 24], [/Tenner/, 34], [/Stilk/, SEEN], [/Øyne/, 60]].flatMap(([names, far]) => (this.big ? this.figure.meshes.filter((o) => names.test(o.name.normalize('NFC'))).map((mesh) => ({ mesh, far })) : []));
    if (bones.Agn) {
      this.lure = new THREE.Vector3(); // der lyset er
      this.lit = 1;                    // 0 når du har tatt det
      this.stalk = [0, 1, 2, 3, 4].map((i) => ({ bone: bones[`Stilk${i}`], turn: bones[`Stilk${i}`].quaternion.clone() }));
      this.halo = halo();
      this.root.add(this.halo);
    }
    // Huden blir mørk når den er sint. Øynene og tennene er som før.
    this.skin = this.big ? this.figure.meshes.filter((o) => !/Øyne|Tenner|Perle|Tråder/.test(o.name.normalize('NFC'))).map(({ material }) => ({ material, colour: material.color.clone() })) : [];
    this.mad = 0;
    this.pace = 0;
    this.middle = new THREE.Vector3(); // der blasteren og sverdet kan treffe den
    this.track = [];
    this.at = new THREE.Vector3();     // halsen
    this.snout = new THREE.Vector3();
    this.reset();
  }

  // Den står stille og hviler, og perlen er lett å ta.
  get resting() { return this.state === 'hviler' && this.clock > 0.8; }

  // Du kan være borti den uten at det svir.
  get mild() { return ['hviler', 'flykter', 'passerer'].includes(this.state); }

  tire() { this.rests = (this.rests ?? 0) + 1; this.goal = null; this.tries = 0; this.go('hviler'); this.voice.once('dyp', 0.7, undefined, 0.5); }

  // Du har tatt perlen dens, og lyset slukner.
  dim() {
    if (!this.lit) return;
    this.lit = 0;
    for (const o of this.figure.meshes) if (/Perle/.test(o.name.normalize('NFC'))) { o.visible = false; o.userData.gone = true; }
  }

  // Den har sett deg, men venter. Den jager ikke før tiden er ute.
  follow(seconds = STALK.first) {
    this.rage();
    this.bide = this.bides = STALK.hush + (seconds - STALK.hush) * rules().pause;
    this.stun = this.fear = this.lost = this.unseen = this.tries = 0;
    this.goal = null;
    this.go('følger');
    this.voice.once('dyp', 0.9, undefined, 0.45);
  }

  // Når du kommer ned i vannet: den glir forbi foran deg, stor og rolig, og blir borte i mørket.
  pass(head, look) {
    let [best, most] = [null, -Infinity];
    const ahead = Math.atan2(look.x, look.z);
    for (const i of this.cells) {
      const [x, z] = [((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL];
      const far = Math.hypot(x - head.x, z - head.z);
      if (far < PASS.from[0] || far > PASS.from[1]) continue;
      const off = wrap(Math.atan2(x - head.x, z - head.z) - ahead);
      const good = -Math.abs(Math.abs(off) - PASS.side);
      if (good <= most) continue;
      [most, best] = [good, { x, z, side: Math.sign(off) || 1 }];
    }
    if (!best) return;
    this.at.set(best.x, 0, best.z);
    this.at.y = this.level(this.at, head.y - 1);
    this.course = [0.35, -0.5, -1.6].map((k) => ahead + k * best.side); // retningene den skal innom, sett fra deg
    this.turn = Math.atan2(head.x + Math.sin(this.course[0]) * PASS.clear - best.x, head.z + Math.cos(this.course[0]) * PASS.clear - best.z);
    [this.tilt, this.veer, this.speed] = [0, 0, 0];
    this.straight();
    this.go('passerer');
    this.lay();
  }

  // Du har alle perlene. Den er rett bak deg, og slipper deg ikke før du er gjennom porten.
  chase(head, look) {
    this.last = true;
    this.loose(head, { x: -look.x, z: -look.z });
  }

  // Du tok en perle til. Den vet hvor du er, og kommer.
  recall() {
    this.follow(STALK.again);
  }

  // Sint for alltid, også når banen begynner på nytt.
  rage() {
    if (this.angry) return;
    this.angry = true;
    this.nature = { ...this.nature, ...RAGE };
    this.tame(this.fierce ?? 1);
  }

  // Perlen er tatt. Den reiser seg, brøler og kommer etter deg.
  wake() {
    this.rage();
    this.stun = this.fear = this.lost = this.unseen = 0;
    this.goal = null;
    this.go('våkner');
    this.wait = 1.5;
    this.voice.once('dyp', 1.3, undefined, 0.5);
    this.voice.once('brus', 1, undefined, 0.6);
  }

  // Den er et stykke unna, helst der du ser den, og på vei rett mot deg.
  loose(head, look) {
    this.wake();
    let [best, most] = [null, -Infinity];
    for (const i of this.cells) {
      const [x, z] = [((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL];
      const [dx, dz] = [x - head.x, z - head.z];
      const far = Math.hypot(dx, dz);
      const [least, longest] = this.last ? LAST.far : CHASE.far;
      if (far < least || far > longest) continue;
      b.set(x, 0, z);
      if (!this.clear(b, head.x, head.z)) continue;
      b.y = this.level(b, head.y + 2);
      const back = this.inWater(x + dx * 0.4, z + dz * 0.4) ? 1 : 0;
      const good = (dx * look.x + dz * look.z) / far + back + (!this.bane.massive || this.bane.massive.sees(b, head) ? 2 : 0);
      if (good > most) { most = good; best = b.clone(); }
    }
    if (best) {
      this.at.copy(best);
      this.turn = Math.atan2(head.x - best.x, head.z - best.z);
      [this.tilt, this.veer] = [0, 0];
      this.straight();
    }
    this.mad = 1;
    this.speed = CHASE.most;
    this.go('jager');
    this.wait = (this.last ? LAST : CHASE).first;
    this.lay();
  }

  // Er den ute etter deg akkurat nå?
  get hunting() { return this.angry && ['følger', 'våkner', 'jager', 'lurer', 'sikter', 'stuper', 'snur', 'hviler'].includes(this.state); }

  // Jager den deg for fullt? Følger den bare etter, eller hviler den, er det ennå ingen spenning i musikken.
  get chasing() { return this.hunting && !['følger', 'våkner', 'hviler'].includes(this.state); }

  shape() { this.root.scale.setScalar(1); }

  get near() { return this.state === 'sover' ? Infinity : this.gap ?? Infinity; }

  // Hvor nær faren er, fra 0 til 1. Styrer pulsen.
  get dread() {
    if (['sover', 'flykter'].includes(this.state)) return 0;
    if (this.state === 'hviler') return 0.25;
    if (this.state === 'passerer') return 0.12;
    if (this.state === 'følger') return this.bide < STALK.hush ? 0 : 0.1 + 0.4 * (1 - this.bide / this.bides);
    return this.state === 'stuper' || this.state === 'sikter' ? 1 : 0.85 * (1 - smooth(this.gap ?? 99, 5, 30));
  }

  // Pulsen: to like dype strøk og ett lysere. Den blir fortere og sterkere, og stopper brått når den stuper.
  pulse(delta) {
    const { dread } = this;
    if (!this.big || !this.chasing || dread <= 0.02 || this.state === 'stuper') { this.beat = 0.4; this.worn = 0; return; }
    this.worn = this.state === 'sikter' ? 0 : (this.worn ?? 0) + delta; // ligger den lenge på lur, blir pulsen lavere, og full igjen når den sikter
    this.beat -= delta;
    if (this.beat > 0) return;
    this.step = ((this.step ?? -1) + 1) % 3;
    this.beat = mix(1.5, 0.2, dread ** 0.7) * (this.step === 2 ? 1.35 : 1);
    this.voice.once(this.step === 2 ? 'jakt2' : 'jakt1', (0.35 + 0.6 * dread) * (1 - 0.55 * smooth(this.worn, 12, 35)), this.voice.output, 1 + 0.26 * dread);
  }

  // Tilbake så langt unna deg som den kommer.
  reset(head = null) {
    this.time ??= Math.random() * 50;
    this.wave ??= 0;
    this.sway = 1;
    this.top = this.choices.top;
    const cells = [...this.cells];
    const far = (i) => (head ? Math.hypot(((i % SIZE) + 0.5) * CELL - head.x, (Math.floor(i / SIZE) + 0.5) * CELL - head.z) : Math.random());
    // Plassen den har på kartet, men aldri nærmere deg enn 20 meter.
    const home = this.lair !== null && !(head && far(this.lair) < 20) ? this.lair : cells.reduce((x, y) => (far(y) > far(x) ? y : x));
    this.at.set(((home % SIZE) + 0.5) * CELL, 0, (Math.floor(home / SIZE) + 0.5) * CELL);
    this.at.y = this.level(this.at, -1);
    this.turn = Math.random() * 6;
    this.tilt = 0;
    this.veer = 0;
    this.woken = 0;
    this.speed = 0;
    this.gape = 0;
    this.state = 'sover';
    this.clock = 0;
    this.wait = this.choices.first;
    this.stun = this.fear = this.bide = 0;
    this.tries = 0;
    this.shut = 0;
    this.beat = 1;
    this.goal = null;
    this.lost = this.unseen = 0;
    this.track.length = 0;
    this.straight();
    this.wake_?.clear();
    if (this.glow) this.glow.visible = true;
    if (this.halo) this.halo.visible = true;
    if (this.quills) this.quills.visible = true;
    this.lay();
    this.root.visible = false;
  }

  // Sporet rett bakover fra der den er.
  straight() {
    this.track.length = 0;
    const way = this.way(new THREE.Vector3());
    const length = Math.ceil((13 * this.kind.size) / TRACK) + 4;
    for (let i = 0; i < length; i++) this.track.push(this.at.clone().addScaledVector(way, -i * TRACK));
  }

  way(out) { return out.set(Math.sin(this.turn) * Math.cos(this.tilt), Math.sin(this.tilt), Math.cos(this.turn) * Math.cos(this.tilt)); }

  // Holder den mellom bunnen og flaten.
  level(at, y, wide = 2.5) {
    const { size } = this.kind;
    const ground = this.bane.groundAt?.(at.x, at.z) ?? 0;
    const [x, z] = [Math.floor(at.x / CELL), Math.floor(at.z / CELL)];
    const bottom = Math.max(ground - (this.bane.abyss ? this.bane.deepAt(at.x, at.z) : this.bane.depthAt?.(x, z) || 1.9), this.big ? this.bane.massive?.topAt(at.x, at.z, wide) ?? -Infinity : -Infinity);
    return Math.min(Math.max(ground + y, bottom + THICK * size + 0.05), ground - this.top - THICK * size * 0.2);
  }

  inWater(x, z) { return this.cells.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL))); }

  // Er det åpent vann rett dit?
  clear(from, x, z) {
    if (this.bane.wallsBetween(from.x, from.z, x, z)) return false;
    const n = Math.ceil(Math.hypot(x - from.x, z - from.z) / 0.5);
    for (let i = 1; i <= n; i++) if (!this.inWater(mix(from.x, x, i / n), mix(from.z, z, i / n))) return false;
    return true;
  }

  // Bak vraket, steinhodet og store steiner er du i skjul.
  sees(head) { return !this.big || !this.bane.massive || this.bane.massive.sees(this.snout, head); }

  // Neste punkt å svømme mot, rundt hjørnene.
  steer(x, z) {
    if (this.clear(this.at, x, z)) return [x, z];
    const goal = cellIndex(Math.floor(x / CELL), Math.floor(z / CELL));
    if (this.map?.goal !== goal) {
      const steps = new Map([[goal, 0]]);
      const line = this.cells.has(goal) ? [goal] : [];
      for (const i of line) for (const n of this.roads.get(i)) if (!steps.has(n)) { steps.set(n, steps.get(i) + 1); line.push(n); }
      this.map = { goal, steps };
    }
    const { steps } = this.map;
    let i = cellIndex(Math.floor(this.at.x / CELL), Math.floor(this.at.z / CELL));
    let best = null;
    for (let k = 0; k < 5; k++) {
      const next = (this.roads.get(i) ?? []).filter((n) => steps.has(n)).sort((s, t) => steps.get(s) - steps.get(t))[0];
      if (next === undefined || steps.get(next) >= (steps.get(i) ?? Infinity)) break;
      i = next;
      const spot = [((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL];
      if (best && !this.clear(this.at, ...spot)) break;
      best = spot;
    }
    return best ?? [this.at.x, this.at.z];
  }

  somewhere() {
    const cells = [...this.cells];
    const i = cells[Math.floor(Math.random() * cells.length)];
    return new THREE.Vector3(((i % SIZE) + 0.5) * CELL, -1 - Math.random() * (4 + this.choices.deep), (Math.floor(i / SIZE) + 0.5) * CELL);
  }

  // Den får vondt og svømmer sin vei.
  hurt(seconds = 7) {
    if (this.fear > 0 || this.state === 'sover') return;
    this.fear = seconds;
    this.go('flykter');
    this.goal = this.somewhere();
    this.voice.once('dyp', 1, undefined, this.voice.pitch * 1.5);
  }

  // Under 1 er den tregere, venter lenger og varsler tidligere enn den pleier.
  tame(fierce) {
    this.fierce = fierce;
    const { nature: n } = this;
    const [swim, dive, turn, first, aim, again, chosen, dash] = [n.swim * fierce, n.dive * fierce, n.turn * fierce, n.first / fierce, n.aim / fierce, n.again / fierce, n.chosen / fierce, n.dash / fierce];
    this.choices = { ...n, swim, dive, turn, first, aim, again, chosen, dash, wait: n.wait.map((s) => s / fierce) };
  }

  go(state) { this.state = state; this.clock = 0; }

  // Svarer ja når den har deg.
  update(delta, { head, look, hidden }) {
    const { choices, at } = this;
    const { size } = this.kind;
    this.time += delta;
    // Bølgen gjennom kroppen går fortere jo fortere den svømmer. Den telles opp litt etter litt, så kroppen ikke hopper når farten skifter.
    this.wave += delta * (this.big ? 0.8 + 0.4 * this.speed : 2.2 + 0.7 * this.speed);
    const diving = this.state === 'stuper';
    this.sway += ((diving ? 0 : 1) - this.sway) * Math.min(1, delta * 5);
    // I stupet får den komme høyere opp mot flaten. Etterpå synker den rolig ned igjen.
    const top = diving ? Math.min(this.choices.rise ?? 0.6, this.choices.top) : this.choices.top;
    this.top += clamp(top - this.top, -4 * delta, 1.5 * delta);
    this.stun = Math.max(0, this.stun - delta);
    this.gap = this.snout.distanceTo(head);
    this.look = look;
    const surface = this.bane.groundAt?.(head.x, head.z) ?? 0;
    const wet = this.inWater(head.x, head.z) && head.y < surface + 0.75;
    let caught = false;
    if (this.stun <= 0) {
      this.clock += delta;
      this.fear = Math.max(0, this.fear - delta);
      const prey = wet && !hidden && this.fear <= 0;
      if (!prey && ['følger', 'jager', 'lurer', 'sikter', 'stuper', 'snur', 'hviler'].includes(this.state)) { this.go('sover'); this.goal = null; }
      if (this.state === 'flykter' && this.fear <= 0) this.go('sover');
      this.seek(delta, head);
      if (this.state === 'sover' && prey && !this.lost && (this.angry || !this.big)) { this.go('lurer'); this.wait = Math.max(this.wait, 3); }
      if (!wet) this.wait = Math.min(choices.first, this.wait + delta); // utenfor vannet får du ro igjen
      this.calm = Math.max(0, (this.calm ?? 0) - delta); // etter et bomstup får du ro
      // Kommer den aldri til å stupe, for eksempel fordi du er tett innpå den hele tiden, blir den sliten likevel.
      this.worked = this.bare && prey && !['hviler', 'følger'].includes(this.state) ? (this.worked ?? 0) + delta : 0;
      if (this.worked > TIRED.patience && ['jager', 'lurer', 'snur'].includes(this.state)) this.tire();
      caught = this.act(delta, head, surface);
    } else this.speed *= Math.exp(-delta * 4);
    this.pulse(delta);
    this.lay();
    const seen = Math.min(this.gap, at.distanceTo(head)) < choices.far;
    this.here = seen;
    this.root.visible = seen && this.shown(head, look);
    for (const { mesh, far } of this.fine) if (!mesh.userData.gone) mesh.visible = this.gap < far;
    this.figure.spot = this.middle;
    this.middle.copy(this.snout).lerp(at, 0.5);
    // Øynene og lysene våkner mens den sikter. Det er varselet.
    const lit = ['sikter', 'stuper', 'våkner'].includes(this.state) ? 1 : this.hunting ? 0.45 : 0;
    this.woken += (lit - this.woken) * Math.min(1, delta * (this.state === 'våkner' ? 4 : 1.5));
    // Mens den følger etter deg, blir den mørk litt etter litt.
    const dark = this.state === 'følger' ? Math.max(this.mad, 1 - Math.max(0, this.bide - STALK.hush) / Math.max(1, this.bides - STALK.hush)) : 1;
    this.mad += clamp((this.big && this.angry ? dark : 0) - this.mad, -delta, delta * 0.8);
    this.paint(delta);
    if (this.root.visible) this.figure.update(0, head);
    if (this.deep) {
      this.deep.uTide.value = this.time;
      this.deep.uFury.value = this.mad;
      if (seen) this.wake_.update(delta, this.time, this.speed, (s, out) => this.along(s, out), 12 * size);
    }
    this.voice.update(at, head, { present: false, chasing: false });
    return caught;
  }

  // Fargen og lysene, etter hvor våken og hvor sint den er.
  paint(delta) {
    const { uTorch, uAura, uPale, uSpots } = this.figure.uniforms;
    const { mad } = this;
    uTorch.value = this.big ? 0.3 : 1.1;
    // Flekkene langs siden lyser svakt, i bølger. De slukner når den blir sint.
    uPale.value = this.big ? 0.92 - 0.25 * mad : 0;
    if (this.big) uSpots.value = (0.10 + 0.05 * Math.sin(this.time * 0.7) + 0.35 * this.woken) * (1 - 0.9 * mad);
    for (const { material, colour } of this.skin) material.color.copy(colour).multiplyScalar(1 - 0.72 * mad);
    if (this.stun > 0) uAura.value.set(0.02, 0.1, 0.22);
    else if (this.big) uAura.value.set(mix(0.004, 0.016, mad), mix(0.010, 0.003, mad), mix(0.014, 0.003, mad)).multiplyScalar(0.35 + 0.8 * this.woken);
    else uAura.value.set(0, 0, 0);
    if (this.lure) {
      if (this.lit < 1) this.lit = Math.max(0, this.lit - delta * 1.2);
      this.gleam();
    }
  }

  act(delta, head, surface) {
    const { choices, at } = this;
    const { size } = this.kind;
    let [x, y, z] = [0, 0, 0];
    let [fast, bend, gape] = [choices.swim, choices.turn, 0.12 + 0.06 * Math.sin(this.time * 1.7)];
    this.shut = Math.max(0, this.shut - delta);
    if (this.state === 'våkner') {
      // Reiser hodet, snur seg mot deg og åpner kjeften.
      [x, y, z] = [head.x, head.y - surface + 2, head.z];
      [fast, bend, gape] = [1.3 + 1.4 * this.clock / RISE, choices.turn * 1.5, smooth(this.clock, 0.2, 1.1)];
      if (this.clock > RISE) this.go('lurer');
    } else if (this.state === 'passerer') {
      const way = this.course[Math.min(2, Math.floor((3 * this.clock) / PASS.long))];
      const wide = PASS.clear * (this.clock > PASS.long * 0.67 ? 2 : 1);
      [x, y, z] = [head.x + Math.sin(way) * wide, head.y - surface - 0.5, head.z + Math.cos(way) * wide];
      fast = 3;
      if (this.clock > PASS.long) this.go('sover');
    } else if (this.state === 'følger') {
      this.bide -= delta;
      const k = 1 - this.bide / this.bides;
      const hush = this.bide < STALK.hush;
      // Fram og tilbake der du ser. Mot slutten glir den ut av syne, bak deg.
      const way = Math.atan2(this.look.x, this.look.z) + (hush ? Math.PI : 0.85 * Math.sin(this.time * 0.32));
      const wide = hush ? CHASE.far[0] : mix(...STALK.room, k);
      [x, y, z] = [head.x + Math.sin(way) * wide, head.y - surface - 0.5, head.z + Math.cos(way) * wide];
      if (!this.inWater(x, z)) {
        if (!this.goal || this.goal.distanceTo(at) < 1.5) this.goal = this.somewhere();
        [x, z] = [this.goal.x, this.goal.z];
      }
      fast = hush ? 3 : 2 + 0.8 * k;
      gape = 0.05 + 0.2 * k;
      // Kommer du svømmende rett mot den, viker den til siden.
      if (Math.hypot(head.x - at.x, head.z - at.z) < 3 * size) { x = at.x + Math.sin(this.turn) * 5; z = at.z + Math.cos(this.turn) * 5; }
      if (this.bide <= 0) { if (this.root.visible) { this.wake(); this.go('jager'); this.wait = CHASE.first; } else this.loose(head, this.look); this.roused = true; }
    } else if (this.state === 'hviler') {
      // Sliten. Den glir til ro med hodet mot deg, så perlen henger mellom dere, i samme høyde som du er.
      const away = Math.hypot(head.x - at.x, head.z - at.z);
      [x, y, z] = [head.x, head.y - surface - (this.lure.y - at.y), head.z];
      [fast, bend, gape] = [clamp((away - TIRED.away) * 0.6, 0, 2.2), choices.turn * 1.2, 0.1 + 0.08 * Math.sin(this.time * 2.6)];
      if (!this.bare || this.clock > Math.min(TIRED.most, TIRED.first + TIRED.more * (this.rests - 1))) { this.go('jager'); this.wait = 2; }
    } else if (this.state === 'jager') {
      // Rett etter deg, like fort som du svømmer og litt til. Har du et forsprang, tar den det igjen. Så sikter den.
      this.wait -= delta;
      const away = Math.hypot(head.x - at.x, head.z - at.z);
      const how = this.last ? LAST : CHASE;
      const room = how.room * size + 1 + (this.held > 0 ? (this.last ? 2.5 : 7) : 0); // må du ha ro, blir den litt lenger bak
      [x, y, z] = [head.x, head.y - surface - 0.3 * size, head.z];
      const gone = this.bane.abyss ? Math.hypot(away, head.y - at.y - 0.3 * size) : away; // ned stupene er det langt også rett ned
      fast = clamp(this.pace + (gone - room) * how.gain, this.last ? 0 : 0.7, how.most * this.fierce);
      if (this.last && gone < room - 0.8) fast = 0; // den dytter deg ikke foran seg
      bend *= 1.3;
      gape = 0.3 + 0.25 * Math.sin(this.time * 2.2);
      const off = Math.abs(wrap(Math.atan2(head.x - at.x, head.z - at.z) - this.turn));
      if (this.wait <= 0 && this.turnToDive() && off < 0.5 && away > (this.last ? LAST.dives : 3.4) * size + 0.8 && away < room + 6 && this.clear(at, head.x, head.z) && this.sees(head)) {
        this.go('sikter');
        this.tries = 0;
        this.voice.once('dyp', 1);
      }
      // Svømmer du rett mot den, glir den forbi og snur, i stedet for å bli liggende oppå deg.
      if (away < (this.last ? 1.95 : 2.4) * size && this.state === 'jager') { this.tries = 0; this.go('snur'); }
      this.chew = (this.chew ?? 2) - delta;
      if (this.chew <= 0) { this.chew = this.last ? LAST.chew[0] + LAST.chew[1] * Math.random() : 1.8 + 1.5 * Math.random(); this.shut = 0.25; this.voice.once('glefs', this.last ? 1 : 0.8, undefined, 0.8); }
    } else if (this.state === 'sikter') {
      // Står nesten stille, ser rett på deg og åpner kjeften. Etter en bom går det fortere.
      const aim = this.tries > 0 ? choices.again : choices.aim;
      [x, y, z] = [head.x, head.y - surface, head.z];
      // Helt på slutten har den bestemt seg for retningen. Da er det på tide å svømme til siden.
      [fast, bend, gape] = [0.35, this.clock > aim - choices.chosen ? 0 : choices.turn * 2, smooth(this.clock, 0.1, aim * 0.8)];
      if (this.clock > aim) {
        this.go('stuper');
        this.tries++;
        this.voice.once(this.big ? 'brus' : 'plask', 1, undefined, this.big ? 1 : 0.5);
      }
    } else if (this.state === 'stuper') {
      [x, y, z] = [head.x, head.y - surface, head.z];
      [fast, bend, gape] = [choices.dive, choices.steer, 1];
      if (!this.big && this.gap < choices.bite + 0.15) return true;
      const passed = b.copy(head).sub(this.snout).dot(this.way(a)) < -0.3;
      if (passed || this.clock > choices.dash || this.blocked) {
        // Bom. Kjeften smeller igjen rett ved siden av deg.
        this.shut = 0.45;
        this.voice.once('glefs', this.gap < 6 ? 1 : 0.6, undefined, this.big ? 0.8 : 1.4);
        this.wait = mix(...choices.wait, Math.random());
        this.goal = null;
        this.calm = choices.calm;
        this.held = REST;
        this.go(this.tries < choices.most ? 'snur' : 'lurer');
        if (this.state === 'lurer') this.tries = 0;
        if (this.bare) this.tire();
        else if (this.angry && this.tries === 0 && !this.last) this.follow(this.bare ? STALK.bare : STALK.between);
      }
    } else if (this.state === 'snur') {
      // Rundt på flekken og rett på igjen.
      [x, y, z] = [head.x, head.y - surface - 0.3 * size, head.z];
      [fast, bend] = [choices.swim * 1.5, choices.turn * 1.8];
      const off = Math.abs(wrap(Math.atan2(head.x - at.x, head.z - at.z) - this.turn));
      const away = Math.hypot(head.x - at.x, head.z - at.z);
      if (away < 4.2 * size) { x = at.x + Math.sin(this.turn) * 5; z = at.z + Math.cos(this.turn) * 5; }
      else if (off < 0.35 && this.clear(at, head.x, head.z) && this.sees(head)) this.go(this.tries ? 'sikter' : 'jager');
      if (this.clock > 6) { this.go('lurer'); this.tries = 0; }
    } else if (this.state === 'lurer') {
      // Rundt og rundt deg, litt nærmere etter hvert.
      this.wait -= delta;
      const close = choices.keep * mix(1, this.big ? 0.8 : 0.65, 1 - clamp(this.wait / choices.first, 0, 1));
      const angle = Math.atan2(at.x - head.x, at.z - head.z) + 0.75;
      [x, y, z] = [head.x + Math.sin(angle) * close, head.y - surface - 0.8 * size - 0.4 - choices.deep * smooth(this.wait, 0, 5) + (this.angry ? 1.5 : 0), head.z + Math.cos(angle) * close];
      // Er det ikke plass til å gå i ring, svømmer den fram og tilbake.
      if (!this.inWater(x, z)) {
        if (!this.goal || this.goal.distanceTo(at) < 1.5 || this.clock > 6) { this.goal = this.somewhere(); this.clock = 0; }
        [x, z] = [this.goal.x, this.goal.z];
      }
      const away = Math.hypot(head.x - at.x, head.z - at.z);
      if (away > choices.keep * 2.2) { [x, z] = [head.x, head.z]; fast *= 1.5; }
      // Den store stuper helst fra et sted du ser. Har du snudd ryggen til lenge, kommer den likevel, og da hører du den.
      const shown = !this.big || this.wait < -5 || (this.look && (at.x - head.x) * this.look.x + (at.z - head.z) * this.look.z > 0.35 * away);
      if (this.wait <= 0 && shown && this.turnToDive() && away < choices.keep * 2 && away > (this.big ? 3.4 : 4.6) * size + 0.8 && this.clear(at, head.x, head.z) && this.sees(head)) {
        this.go('sikter');
        this.tries = 0;
        this.voice.once('dyp', 1);
      }
      // Glefser i vannet mens den går i ring, så du hører tennene.
      this.chew = (this.chew ?? 4) - delta;
      if (this.big) {
        // Den store synger for seg selv, langt nede.
        if (this.chew <= 0) { this.chew = 9 + 7 * Math.random(); this.voice.once('dyp', 0.55, undefined, 0.62 + 0.1 * Math.random()); }
      } else if (this.chew < 0.5) gape = 0.8;
      if (this.chew <= 0) {
        this.chew = 3 + 4 * Math.random();
        this.shut = 0.3;
        this.voice.once('glefs', 0.55, undefined, this.big ? 0.75 : 1.4);
      }
    } else {
      if (!this.goal || Math.hypot(this.goal.x - at.x, this.goal.z - at.z) < 1.5 || this.clock > 14) { this.goal = this.somewhere(); if (this.state === 'sover') this.clock = 0; }
      ({ x, y, z } = this.goal);
      if (this.state === 'flykter') { fast *= 2; bend *= 1.5; }
    }
    if (this.state !== 'stuper' && this.state !== 'sikter') [x, z] = this.steer(x, z);
    this.swim(delta, x, surface + y, z, fast, bend);
    if (this.shut > 0) gape = 0;
    this.gape += (gape - this.gape) * Math.min(1, delta * (this.shut > 0 ? 30 : this.big && this.state !== 'stuper' ? 1.6 : 7));
    return false;
  }

  turnToDive() { return !(this.held > 0); }

  // En sint ål mister deg når du har vært bak noe en stund. Da leter den litt andre steder før den kommer igjen.
  seek(delta, head) {
    this.held = Math.max(0, (this.held ?? 0) - delta);
    if (!this.angry) return;
    // På slutten slipper den deg aldri. Er den blitt hengende igjen, kommer den fram av mørket rett bak deg.
    if (this.last) {
      this.behind = this.at.distanceTo(head) > LAST.lose && this.state !== 'stuper' ? (this.behind ?? 0) + delta : 0;
      if (this.behind > 1.5 && this.look && !this.shown(head, this.look)) { this.behind = 0; const { wait } = this; this.chase(head, this.look); this.wait = Math.max(1.5, wait); }
    }
    this.lost = Math.max(0, this.lost - delta);
    // Hvor fort du svømmer.
    this.trail ??= head.clone();
    this.pace += (Math.min(3.5, this.trail.distanceTo(head) / Math.max(delta, 1e-3)) - this.pace) * Math.min(1, delta * 2);
    this.trail.copy(head);
    if (this.state === 'lurer') this.go(this.bide > 0 ? 'følger' : 'jager');
    if (!['lurer', 'jager'].includes(this.state)) return;
    this.peek = (this.peek ?? 0) - delta;
    if (this.peek <= 0) { this.peek = 0.5; this.seeing = this.gap < 60 && this.sees(head); } // synet er dyrt å regne ut
    this.unseen = this.seeing ? 0 : this.unseen + delta;
    if (this.unseen < LOST[0]) return;
    [this.unseen, this.lost] = [0, LOST[1]];
    this.goal = null;
    this.go('sover');
    this.voice.once('dyp', 0.8, undefined, 0.8);
  }

  // Er noe av den i synsfeltet?
  shown(head, look) {
    if (this.gap < 7) return true;
    return [this.snout, this.at, ...this.joints.map((j) => j.position)].some((p) => { b.subVectors(p, head); return b.dot(look) > VIEW * b.length() - 2 * this.kind.size; });
  }

  // Den store har fått tak i deg. Den svømmer videre, og lar deg få igjen pusten.
  sated() {
    this.shut = 0.45;
    this.tries = 0;
    this.goal = null;
    this.calm = this.angry ? 4 : 7;
    this.wait = mix(...this.choices.wait, 1) + 3;
    this.held = 5; // du får igjen pusten
    if (['sikter', 'stuper', 'snur'].includes(this.state)) this.go('lurer');
    if (this.bare) this.tire();
    else if (this.angry && !this.last) this.follow(this.bare ? STALK.bare : STALK.between);
  }

  // Er kulen at med radius r borti den store? Svarer med hvor dypt inne i kroppen den er og hvilken vei som er ut, eller null.
  // front er at det er hodet du er borti.
  touch(at, r) {
    if (!this.big || !this.here || at.distanceTo(this.at) > 14 * this.kind.size) return null;
    const { size } = this.kind;
    let deep = 0;
    let found = null;
    const ends = [this.snout, this.at, ...this.joints.map((j) => j.position)];
    for (let i = 0; i + 1 < ends.length; i++) {
      const [from, to] = [ends[i], ends[i + 1]];
      a.subVectors(to, from);
      const k = clamp(b.subVectors(at, from).dot(a) / Math.max(a.lengthSq(), 1e-6), 0, 1);
      const back = i ? ((i - 1 + k) / JOINTS) : 0;
      b.copy(from).addScaledVector(a, k);
      const wide = RUB[i < 2 ? 0 : 1] * size * (1 - 0.8 * back ** 2) + r;
      const far = b.distanceTo(at);
      if (wide - far <= deep) continue;
      deep = wide - far;
      found = { deep, front: i < 2, away: at.clone().sub(b).divideScalar(Math.max(far, 1e-4)) };
      // Rett foran snuten skal du ut til siden, ikke skyves foran den.
      if (i === 0) {
        this.way(c);
        const ahead = found.away.dot(c);
        if (ahead > 0.5) {
          found.away.addScaledVector(c, -ahead);
          if (found.away.lengthSq() < 0.01) found.away.crossVectors(c, up);
          found.away.normalize();
        }
      }
    }
    return found;
  }

  // Så bratt kan den svømme, i radianer. I det store dypet må den kunne følge etter deg ned stupene.
  get steep() { return this.bane.abyss ? 1 : 0.6; }

  swim(delta, x, y, z, fast, bend) {
    const { at } = this;
    const flat = Math.hypot(x - at.x, z - at.z);
    if (flat > 0.05) {
      const off = wrap(Math.atan2(x - at.x, z - at.z) - this.turn);
      // Den store svinger tungt: den tar tid på seg inn i svingen og ut av den.
      this.veer += (clamp(off * 1.6, -bend, bend) - this.veer) * (this.big ? Math.min(1, delta * 2.2) : 1);
      this.turn += clamp(this.veer * delta, -Math.max(Math.abs(off), 0.002), Math.max(Math.abs(off), 0.002));
      // Må den svinge mye, går den saktere.
      if (this.state !== 'stuper') fast *= 1 - 0.55 * Math.min(1, Math.abs(off) / 1.5);
    }
    const tilt = clamp(Math.atan2(y - at.y, Math.max(flat, 1)), -this.steep, this.steep);
    this.tilt += clamp(tilt - this.tilt, -bend * 0.8 * delta, bend * 0.8 * delta);
    this.speed += (fast - this.speed) * Math.min(1, delta * (this.state === 'stuper' ? (this.big ? 2.2 : 7) : this.big ? (this.state === 'jager' ? 2 : 0.9) : 2.5));
    this.way(a);
    const go = this.speed * delta;
    const nx = at.x + a.x * go;
    const nz = at.z + a.z * go;
    // Halsen holder seg i vannet. Går det ikke rett fram, glir den langs kanten.
    const room = 0.5 * this.kind.size;
    const free = (px, pz) => this.inWater(px, pz) && !this.bane.wallsBetween(at.x, at.z, px, pz);
    this.blocked = !free(nx + a.x * room, nz + a.z * room);
    if (free(nx, nz)) { at.x = nx; at.z = nz; }
    else if (free(nx, at.z)) at.x = nx;
    else if (free(at.x, nz)) at.z = nz;
    if (this.blocked) {
      // Snur mot midten av ruta si.
      const mid = Math.atan2((Math.floor(at.x / CELL) + 0.5) * CELL - at.x, (Math.floor(at.z / CELL) + 0.5) * CELL - at.z);
      if (this.state !== 'stuper' && this.state !== 'sikter') this.turn += clamp(wrap(mid - this.turn), -bend * delta, bend * delta) * 0.5;
    }
    const was = at.y;
    at.y = this.level(at, at.y + a.y * go - (this.bane.groundAt?.(at.x, at.z) ?? 0));
    // Over vraket og steinhodet stiger den i en rolig bue.
    if (this.big) at.y = was + clamp(at.y - was, -Math.max(2.5, fast) * delta, Math.max(2.5, fast) * delta);
    const { track } = this;
    // Sporet får et nytt punkt for hver TRACK meter. Det siste blir brukt om igjen.
    for (let gap = track[1].distanceTo(at); gap > TRACK; gap -= TRACK) {
      const last = track.pop();
      last.lerpVectors(track[1], at, TRACK / gap);
      track.splice(1, 0, last);
    }
    track[0].copy(at);
  }

  // Stedet så langt bak halsen, med bølgen som går gjennom kroppen.
  along(far, out) {
    const { track } = this;
    // Det første stykket er så langt som den har kommet siden forrige punkt. Resten er like lange.
    const lead = track[0].distanceTo(track[1]);
    const k = far < lead ? far / lead : 1 + (far - lead) / TRACK;
    const i = Math.min(track.length - 2, Math.floor(k));
    out.lerpVectors(track[i], track[i + 1], Math.min(1, k - i));
    const s = far / this.kind.size;
    const swing = (this.big ? 0.55 : 0.32) * this.kind.size * smooth(s, 0, 5) * Math.sin(s * (this.big ? 0.62 : 0.85) - this.wave);
    // Retningen måles over et lengre stykke, så den ikke rykker der sporet svinger brått.
    const span = Math.max(2, Math.round((0.6 * this.kind.size) / TRACK));
    const lean = k - i;
    const front = a.lerpVectors(track[Math.max(0, i - span)], track[Math.max(0, i + 1 - span)], lean);
    const back = b.lerpVectors(track[Math.min(track.length - 1, i + span)], track[Math.min(track.length - 1, i + 1 + span)], lean);
    right.subVectors(front, back).cross(up);
    if (right.lengthSq() < 0.02) right.copy(beside); // rett opp eller ned: samme side som stykket foran
    else beside.copy(right.normalize());
    return out.addScaledVector(right, swing);
  }

  put(bone, at, way) {
    const rest = this.rest.get(bone.name);
    // Peker kroppen rett opp eller ned, finnes det ingen side å regne ut fra opp. Da følger leddet det foran. Ellers klappet det sammen og ble borte.
    const steep = smooth(Math.abs(way.y), 0.6, 0.92);
    crown.multiplyScalar(steep).addScaledVector(up, 1 - steep);
    right.crossVectors(crown, way);
    if (right.lengthSq() < 1e-4) right.set(Math.cos(this.turn), 0, -Math.sin(this.turn)); // aldri uten side
    right.normalize();
    crown.copy(c.crossVectors(way, right));
    bone.quaternion.setFromRotationMatrix(m.makeBasis(right, c, way)).multiply(rest.turn);
    bone.position.copy(at);
    bone.scale.setScalar(this.kind.size);
  }

  // Legger hodet og leddene langs sporet.
  lay() {
    const { size } = this.kind;
    const { bones } = this.figure;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.way(a);
    // Hodet svinger litt fra side til side når den lurer.
    const sway = 0.10 * this.sway * Math.sin(this.time * (this.big ? 0.8 : 1.9));
    a.applyAxisAngle(up, sway);
    crown.copy(up);
    this.put(bones.Hode, this.at, a);
    this.snout.copy(this.at).addScaledVector(a, SNOUT * size);
    this.jaw(this.gape);
    if (this.stalk) this.dangle();
    if (this.glow) this.shine();
    if (this.quills) this.bristle();
    const here = new THREE.Vector3().copy(this.at);
    const next = new THREE.Vector3();
    for (let i = 0; i < JOINTS; i++) {
      this.along((i + 1) * STEP * size, next);
      this.put(this.joints[i], here, b.subVectors(here, next).normalize());
      here.copy(next);
    }
  }

  // Piggene følger kroppen. De reiser seg når den sikter.
  bristle() {
    const { size } = this.kind;
    const p = new THREE.Vector3();
    const ahead = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < JOINTS - 2; i++) {
      const s = 0.9 + i * 0.72;
      this.along((s - 0.3) * size, ahead);
      this.along(s * size, p);
      ahead.sub(p).normalize();
      const side = c.crossVectors(ahead, up);
      if (side.lengthSq() < 0.02) side.copy(right).addScaledVector(ahead, -right.dot(ahead));
      side.normalize();
      const thin = 1 - 0.8 * (s / 11.7) ** 2;
      const rise = b.crossVectors(side, ahead);
      QUILLS.forEach((angle, k) => {
        const out = a.copy(rise).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle)).normalize();
        const long = size * thin * (0.62 + 0.16 * Math.sin(i * 2.3 + k * 1.9));
        const base = out.clone().multiplyScalar(0.44 * size * thin).add(p);
        out.addScaledVector(ahead, -mix(0.9, 0.3, this.woken)).normalize();
        q.setFromUnitVectors(up, out);
        this.quills.setMatrixAt(n++, m.compose(base, q, right.set(size * thin, long, size * thin)));
      });
    }
    this.quills.instanceMatrix.needsUpdate = true;
    this.quills.material.uniforms.uWoken.value = this.woken;
  }

  // Stilken svaier etter hodet, og lyset sitter ytterst.
  dangle() {
    const slack = 0.10 + 0.05 * Math.min(1, this.speed / 3);
    this.stalk.forEach(({ bone, turn }, i) => {
      a.set(1, 0, 0);
      bone.quaternion.copy(turn).multiply(q.setFromAxisAngle(a, slack * Math.sin(this.time * 0.9 - i * 0.6) + DROOP[i] - 0.05 * this.speed / 5));
      a.set(0, 0, 1);
      bone.quaternion.multiply(q.setFromAxisAngle(a, slack * 0.8 * Math.sin(this.time * 0.67 - i * 0.7) - 0.12 * this.veer));
    });
  }

  gleam() {
    const { bones, uniforms } = this.figure;
    this.root.updateMatrixWorld(true);
    bones.Agn.getWorldPosition(this.lure);
    const on = this.lit * (0.86 + 0.14 * Math.sin(this.time * 1.3));
    uniforms.uLampAt.value.copy(this.lure);
    uniforms.uLamp.value.copy(LIGHT).multiplyScalar(1.5 * on);
    const { uOn, uTime, uAt } = this.halo.material.uniforms;
    uOn.value = on;
    uTime.value = this.time;
    uAt.value.copy(this.lure);
    for (const mesh of this.figure.meshes) if (mesh.name === 'Perle') mesh.visible = this.lit > 0.05;
  }

  // Lysprikkene langs sidene, og øynene.
  shine() {
    const { position } = this.glow.geometry.attributes;
    const { size } = this.kind;
    const side = new THREE.Vector3();
    const p = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < DOTS; i++) {
      const s = 0.6 + (i / DOTS) * 10.6;
      this.along(s * size, p);
      side.copy(right);
      const thick = 0.62 * (1 - 0.8 * (s / 11.7) ** 2) * size;
      for (const m of [-1, 1]) position.setXYZ(n++, p.x + side.x * m * thick, p.y + 0.12 * size * Math.sin(i * 1.7), p.z + side.z * m * thick);
    }
    // Øynene, litt utenfor huden så hodet ikke skjuler dem.
    const { Hode } = this.figure.bones;
    const turn = q.copy(Hode.quaternion).multiply(m0.copy(this.rest.get('Hode').turn).invert());
    for (const k of [-1, 1]) {
      p.set(k * 0.46, 0.44, 0.19).sub(this.rest.get('Hode').at).multiplyScalar(size).applyQuaternion(turn).add(Hode.position);
      position.setXYZ(n++, p.x, p.y, p.z);
    }
    position.needsUpdate = true;
    this.glow.material.uniforms.uTime.value = this.time;
    this.glow.material.uniforms.uMad.value = this.mad;
    this.glow.material.uniforms.uOn.value = this.glow.visible ? 0.30 + 0.5 * this.woken : 0;
  }

  jaw(open) {
    const { Kjeve } = this.figure.bones;
    Kjeve.quaternion.copy(q.setFromAxisAngle(a.set(1, 0, 0), 0)).copy(this.rest.get('Kjeve').turn).multiply(q.setFromAxisAngle(a, this.big ? 0.80 * open - 0.24 : JAW * open));
  }

  // I jumpscaren henger kroppen rett bak hodet, og kjeften går opp og igjen rundt deg. u er tiden siden den grep.
  bite(t, u) {
    const { bones } = this.figure;
    if (this.glow) this.glow.visible = false;
    if (this.halo) this.halo.visible = false;
    if (this.quills) this.quills.visible = false;
    this.figure.uniforms.uPale.value = 0.35; // nær deg skal du se tennene
    const wave = this.time + t * 6;
    for (const [name, { at, turn }] of this.rest) {
      bones[name].position.copy(at);
      bones[name].quaternion.copy(turn);
      bones[name].scale.setScalar(1);
    }
    this.joints.forEach((j, i) => { j.position.x += 0.4 * Math.sin(i * 0.8 - wave) * smooth(i, 0, 4); });
    this.jaw(u < 0 ? 0.75 + 0.25 * Math.sin(t * 3) : 1 - 0.75 * Math.max(0, Math.sin(u * 7)) ** 3);
  }

  dispose() {
    this.quills?.geometry.dispose();
    this.quills?.material.dispose();
    this.quills?.dispose();
    this.wake_?.dispose();
    this.halo?.geometry.dispose();
    this.halo?.material.dispose();
    this.glow?.geometry.dispose();
    this.glow?.material.dispose();
    this.voice.stop();
    this.figure.dispose();
  }
}

const JAW = 0.62; // så langt opp går kjeften, i radianer
