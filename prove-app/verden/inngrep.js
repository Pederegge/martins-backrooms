// Romvesenene tar beina dine. Du ligger på benken og kan bare se deg rundt, mens de andre ser på bak glasset.
// Selve inngrepet vises aldri, og det er ikke noe blod. Da er det helt svart, og etterpå har du to korte lår med ren bandasje.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { shader } from './kosmos.js';
import { Experiment, LOSES, WORK, dark } from './forsok.js';
import { theatre } from './operasjonslys.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { theatreRoom } from './skiprom.js';
import { apeFile } from '../monstre/valgt.js';
import { aim } from '../monstre/kropp.js';

// Først ligger du flatt og ser rett opp i lampene. Så lukker du øynene, og når du åpner dem, er du reist halvt opp.
const [LIDS, RAISED, AWAKE] = [3.4, 3.75, 3.9];
const FLAT = -1.3; // så mye er rommet vippet mens du ligger, i radianer
// Når ting skjer, i sekunder: du skjønner hvor du er, forsøket begynner, det blir svart, og lyset kommer tilbake.
// Hva de gjør, og hvor lenge det varer, står i forsok.js.
const [LAMP, ENTER] = [4.5, 5.2];
const CUT = ENTER + WORK;
const [QUIET, BACK] = [CUT + 1.6, CUT + 2.4];
export const LENGTH = BACK + 4;
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Skyggene av romvesenene på det matte glasset. uNear er hvor nær de står.
const glass = () => shader({ uOn: { value: 0 }, uNear: { value: 0 } }, `uniform float uOn, uNear;
  float blob(vec2 p, vec2 r) { return length(p / r) - 1.0; }
  float limb(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * h) - w * (1.0 - 0.45 * h); }
  float alien(vec2 p, float seed) {
    float sway = 0.05 * sin(uTime * 0.9 + seed * 7.0);
    p.x -= sway * (p.y + 1.0);
    // Langt hode som heller, tynn hals og smale skuldre.
    vec2 q = p - vec2(0.03, 0.62); float a = 0.25 * sin(uTime * 0.55 + seed * 3.0); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float d = min(blob(q, vec2(0.2, 0.32)) * 0.2, blob(q + vec2(0.0, 0.2), vec2(0.11, 0.2)) * 0.11);
    d = min(d, limb(p, vec2(0.0, 0.45), vec2(0.0, -0.2), 0.1));
    d = min(d, min(blob(p + vec2(0.0, 0.12), vec2(0.27, 0.13)) * 0.13, limb(p, vec2(0.0, -0.1), vec2(0.0, -1.3), 0.21)));
    // Tentakler under haken.
    for (int k = 0; k < 4; k++) { float f = float(k) - 1.5; d = min(d, limb(p, vec2(0.06 * f, 0.42), vec2(0.1 * f + 0.05 * sin(uTime * 1.3 + f * 2.0 + seed * 8.0), 0.08), 0.03)); }
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0, up = 0.5 + 0.5 * sin(uTime * 0.7 + seed * 5.0 + s);
      vec2 elbow = vec2(s * 0.46, -0.5 + 0.15 * up), hand = vec2(s * (0.4 + 0.08 * sin(uTime + seed)), -0.75 + (seed * s > 0.5 ? 0.95 : 0.2) * up);
      d = min(d, min(limb(p, vec2(s * 0.2, 0.0), elbow, 0.05), limb(p, elbow, hand, 0.035)));
      for (int k = 0; k < 3; k++) { float f = float(k) - 1.0; d = min(d, limb(p, hand, hand + vec2(0.07 * f, (hand.y > elbow.y ? 1.0 : -1.0) * (0.17 + 0.03 * sin(uTime * 2.0 + f * 2.0 + seed * 9.0))), 0.014)); }
    }
    return d;
  }
  void main() {
    vec2 p = vP.xy; p.y -= 0.35;
    float grain = texture2D(uNoise, p * 0.8).r, fine = texture2D(uNoise, p * 5.0).g;
    float back = exp(-dot(p * vec2(0.62, 0.8), p * vec2(0.62, 0.8))) * (0.75 + 0.5 * grain);
    float soft = mix(0.22, 0.035, uNear);
    float size = mix(0.8, 1.45, uNear);
    float shade = 1.0;
    shade *= smoothstep(-soft * 0.4, soft, alien((p - vec2(-1.15, mix(-0.3, 0.0, uNear))) / size, 0.2) * size);
    shade *= smoothstep(-soft * 0.4, soft, alien((p - vec2(1.25, mix(-0.35, -0.08, uNear))) / (size * 0.92), 0.7) * size);
    shade *= smoothstep(-soft, soft * 1.5, alien((p - vec2(0.1, mix(-0.5, 0.05, uNear))) / (size * 1.08), 1.3) * size);
    vec3 c = mix(vec3(0.05, 0.42, 0.36), vec3(0.5, 1.0, 0.82), back) * back * shade * (0.85 + 0.15 * fine) * uOn;
    gl_FragColor = vec4(c + vec3(0.003, 0.006, 0.006), 1.0);
    #include <colorspace_fragment>
  }`);

// Alt i rommet får lys fra lampa over benken og fra glasset der framme. position er i rommet sitt.
const lit = (colour, uniforms, { fur = 0, shine = 0.4, map = null } = {}) => shader({ ...uniforms, uColour: { value: new THREE.Color(colour) }, ...(map && { uMap: { value: map } }) }, `${map ? 'uniform sampler2D uMap;' : ''} uniform float uLamp, uBack, uScan, uScanned, uHot; uniform vec3 uColour, uSpot; varying vec3 vN;
  void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    float grain = texture2D(uNoise, vP.xz * ${fur ? 'vec2(9.0, 1.6)' : 'vec2(0.8)'}).r, fine = texture2D(uNoise, (vP.xy + vP.zz) * ${fur ? '7.0' : '2.3'}).g;
    vec3 to = vec3(0.0, 1.05, -1.05) - vP; float d = length(to); vec3 l = to / d;
    vec3 v = normalize(-vP);
    float cone = smoothstep(0.45, 0.85, l.y);
    float hit = max(dot(n, l), 0.0);
    vec3 light = vec3(1.0, 0.97, 0.85) * uLamp * cone * (1.5 * hit + ${shine.toFixed(2)} * pow(max(dot(reflect(-l, n), v), 0.0), 18.0)) / (0.5 + d * d * d);
    light += vec3(0.25, 0.9, 0.72) * uBack * (0.03 + 0.2 * max(dot(n, normalize(vec3(0.0, 0.35, -1.0))), 0.0) + ${(shine * 0.3).toFixed(2)} * pow(1.0 - max(dot(n, v), 0.0), 4.0));
    vec3 hot = uSpot - vP; float near = length(hot);
    light += vec3(1.7, 0.16, 0.06) * uHot * (0.2 + 0.8 * max(dot(n, hot / near), 0.0)) * 0.5 / (0.25 + 4.0 * near * near);
    light += vec3(0.3, 1.6, 1.3) * uScanned * (smoothstep(0.02, 0.004, abs(vP.z - uScan)) + 0.12 * smoothstep(0.35, 0.0, abs(vP.z - uScan)));
    vec3 c = ${map ? 'texture2D(uMap, vUv).rgb * uColour * (0.75 + 0.4 * fine)' : 'uColour * (0.45 + 0.8 * grain) * (0.7 + 0.6 * fine)'} * light;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, {
  side: THREE.DoubleSide,
  vertexShader: 'uniform mat4 uRoom; varying vec2 vUv; varying vec3 vP, vN; void main() { vUv = uv; mat4 m = uRoom * modelMatrix; vP = (m * vec4(position, 1.0)).xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
});

// Slik ligger apen: halvt sittende, med beina rett fram og hendene på platene langs benken. Alt er i rommet sitt.
const LEAN = 0.72;                       // så langt bakover den lener seg, i radianer
const WRIST = [0.5, -0.5, -0.52];
const LEG = { Lår: [0.13, -0.07, -1], Legg: [-0.03, -0.1, -1], Fot: [0.05, 0.9, -0.45] };
const BIG = 1.08;
const LONG = 1.75;                       // beina er litt lengre her, så du ser dem godt
const V = (...a) => new THREE.Vector3(...a);
const [v, w] = [V(), V()];
const turned = new THREE.Quaternion();

export class Operation {
  constructor(game, group) {
    this.game = game;
    this.time = 0;
    this.done = new Set();
    this.root = new THREE.Group();
    this.root.visible = false;
    group.add(this.root);
    const u = this.uniforms = { uLamp: { value: 0 }, uBack: { value: 0 }, uRoom: { value: new THREE.Matrix4() }, uScan: { value: 0 }, uScanned: { value: 0 }, uHot: { value: 0 }, uGlare: { value: 1 }, uSpot: { value: new THREE.Vector3() } };
    const add = (g, m, parent = this.root) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    const steel = lit('#7c898c', u, { shine: 1.4 });
    const black = lit('#39454a', u, { shine: 0.8 });
    const strap = lit('#1d2326', u, { shine: 0.9 });
    this.glass = add(new THREE.PlaneGeometry(6.4, 3.8), glass());
    this.glass.position.set(0, 0.2, -3.6);
    // Rommet: ribber, vegger og et tak som forsvinner i mørket.
    add(new THREE.BoxGeometry(7, 5, 9).translate(0, 0.6, 0.85), black);
    theatreRoom(this.root, game.renderer, u, () => !this.over);
    for (const x of [-3.2, -1.07, 1.07, 3.2]) add(new THREE.BoxGeometry(0.09, 4, 0.14).translate(x, 0.2, -3.55), steel);
    // Benken.
    add(mergeGeometries([new THREE.BoxGeometry(0.86, 0.09, 1.9).translate(0, -0.66, -0.85), new THREE.BoxGeometry(0.05, 0.07, 1.9).translate(-0.45, -0.6, -0.85), new THREE.BoxGeometry(0.05, 0.07, 1.9).translate(0.45, -0.6, -0.85), new THREE.CylinderGeometry(0.16, 0.3, 1.2, 12).translate(0, -1.3, -0.9).toNonIndexed()].map((g) => g.index ? g.toNonIndexed() : g)), steel);
    // Armene ligger på hver sin plate.
    add(mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(0.42, 0.05, 0.76).translate(s * 0.62, -0.61, -0.32))), steel);
    // Reimene legges rundt armene og beina når apen er på plass. Spennene ligger på utsiden.
    this.strap = strap;
    this.metal = { steel, dark: black };
    this.straps = new THREE.Group();
    this.root.add(this.straps);
    this.open = add(mergeGeometries([-0.65, -1.1].flatMap((z) => [-1, 1].map((s) => new THREE.BoxGeometry(0.3, 0.012, 0.075).rotateZ(-s * 0.5).translate(s * 0.55, -0.67, z)))), strap);
    this.pull = { L: 0, R: 0 };
    this.was = {};
    this.rest = {};
    loadFigure(apeFile()).then((file) => { if (!this.over) { this.file = file; this.lie(file); } }).catch(console.error);
    // Lampene, røyken og støvet.
    theatre(add, u, black);
    // Bordet med verktøyet deres.
    add(mergeGeometries([new THREE.BoxGeometry(0.5, 0.03, 0.8), new THREE.CylinderGeometry(0.02, 0.02, 0.75, 8).translate(0, -0.38, 0).toNonIndexed(), ...[-0.3, -0.12, 0.05, 0.24].map((z, i) => new THREE.BoxGeometry(0.3 - 0.04 * i, 0.012, 0.03 + 0.012 * i).rotateY(0.2 * (i - 1.5)).translate(0, 0.024, z))].map((g) => (g.index ? g.toNonIndexed() : g))).translate(-1.02, -0.52, -0.95), steel);
  }

  // Legger apen på benken. Du er apen, så hodet vises ikke.
  lie(file) {
    const { uniforms, root } = this;
    const light = { at: (x, y, z, nx, ny, nz) => {
      // Lampa kommer ovenfra, og det kalde skinnet fra glasset foran deg.
      const lamp = 0.62 * uniforms.uLamp.value * (0.06 + 0.94 * Math.max(0, ny));
      const front = Math.max(0, -nx * root.matrixWorld.elements[8] - nz * root.matrixWorld.elements[10]);
      const back = uniforms.uBack.value * (0.03 + 0.05 * Math.max(0, ny) + 0.2 * front);
      const right = nx * root.matrixWorld.elements[0] + nz * root.matrixWorld.elements[2];
      const red = 0.24 * uniforms.uHot.value * (0.12 + Math.max(0, right));
      const cold = back + uniforms.uScanned.value * (0.05 + 0.12 * Math.max(0, ny));
      return [lamp + 0.2 * cold + red, 0.96 * lamp + 0.9 * cold + 0.3 * red, 0.84 * lamp + 0.75 * cold + 0.2 * red, 0, 0, 0, 0, 0, 0, 0];
    } };
    const ape = this.ape = new Figure(file, light, { own: true });
    ape.root.visible = true; // filen deles med din egen kropp, som er skjult nå
    for (const m of ape.meshes) { m.frustumCulled = false; m.visible = !m.name.startsWith('Hodet'); }
    ape.root.scale.setScalar(BIG);
    root.add(ape.root);
    ape.play('Stå', { fade: 0 });
    this.pose(0, 0);
    // Øynene skal være i origo.
    const eyes = root.worldToLocal(ape.bones.Øyne.getWorldPosition(V()));
    ape.root.position.sub(eyes).add(v.set(0, 0.02, 0.09));
    this.pose(0, 0);
    this.buckle();
    this.whole(true);
    this.game.cold = true;
  }

  whole(on) {
    for (const m of this.ape?.meshes ?? []) {
      if (m.name.startsWith('Bein')) m.visible = on;
      if (m.name.startsWith('Stubber')) m.visible = !on;
    }
  }

  // fear er hvor mye tærne spreller.
  pose(delta, t, fear = 0) {
    const { ape, root } = this;
    const { bones } = ape;
    ape.root.quaternion.setFromAxisAngle(v.set(1, 0, 0), LEAN).multiply(turned.setFromAxisAngle(w.set(0, 1, 0), Math.PI));
    root.updateWorldMatrix(true, false);
    ape.spot = root.getWorldPosition(ape.spot ?? V());
    ape.update(delta, ape.spot);
    dark(ape);
    ape.root.updateWorldMatrix(true, true);
    for (const side of ['L', 'R']) bones[`Lår${side}`].scale.setScalar(LONG);
    ape.root.updateWorldMatrix(false, true);
    const way = (x, y, z) => V(x, y, z).normalize().transformDirection(root.matrixWorld);
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      for (const [name, [x, y, z]] of Object.entries(LEG)) {
        const bone = bones[`${name}${side}`];
        if (!bone) continue;
        const much = { Lår: 0.12, Legg: 0.1, Fot: 1.6 }[name] * fear;
        aim(bone, way(s * x + 0.6 * much * Math.sin(t * 4.3 + s), y + much * Math.max(0, Math.sin(t * 6.1 + s * 1.3)), z));
      }
      const much = this.much?.[side] ?? 0;
      const tug = much * (0.5 + 0.5 * Math.sin(t * 11 + s * 2));
      const wrist = V(s * (WRIST[0] + 0.006 * Math.sin(t * 13) * much), WRIST[1] + 0.014 * tug, WRIST[2] + 0.02 * tug);
      this.bend(side, s, wrist);
      aim(bones[`Hånd${side}`], way(s * (-0.08 + 0.2 * Math.sin(t * 5 + s) * much), -0.12 + 0.55 * tug, -1));
    }
  }

  // Albuen peker ut til siden, så armen ligger på plata og ikke gjennom den.
  bend(side, s, wrist) {
    const { root } = this;
    const [upper, lower, palm] = ['Overarm', 'Underarm', 'Hånd'].map((n) => this.ape.bones[n + side]);
    const [shoulder, elbow, end] = [upper, lower, palm].map((b) => root.worldToLocal(b.getWorldPosition(V())));
    const [l1, l2] = [shoulder.distanceTo(elbow), elbow.distanceTo(end)];
    const along = wrist.clone().sub(shoulder);
    const far = Math.min(along.length(), l1 + l2 - 0.002);
    along.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1);
    const out = V(s, -0.12, 0.1).addScaledVector(along, -along.dot(v.set(s, -0.12, 0.1))).normalize();
    aim(upper, out.multiplyScalar(Math.sqrt(1 - cos * cos)).addScaledVector(along, cos).normalize().transformDirection(root.matrixWorld));
    aim(lower, wrist.clone().sub(root.worldToLocal(lower.getWorldPosition(v))).normalize().transformDirection(root.matrixWorld));
  }

  // En reim går i en bue rundt der den holder, fra den ene siden av benken til den andre.
  buckle() {
    const { root } = this;
    const { bones } = this.ape;
    const at = (name) => root.worldToLocal(bones[name].getWorldPosition(V()));
    const rows = [['L', -1], ['R', 1]].flatMap(([side, s]) => {
      const [hip, knee, ankle, elbow, wrist] = ['Lår', 'Legg', 'Fot', 'Underarm', 'Hånd'].map((n) => at(n + side));
      return [
        [hip.clone().lerp(knee, 0.78), 0.132, -0.7, s], [knee.clone().lerp(ankle, 0.62), 0.092, -0.7, s],
        [elbow.clone().lerp(wrist, 0.42), 0.074, -0.6, s], [elbow.clone().lerp(wrist, 0.92), 0.068, -0.6, s], // vid nok til å dekke frynsene ved håndleddet
      ];
    });
    const parts = rows.flatMap(([p, r, floor, s]) => {
      const drop = Math.max(0.01, p.y - floor);
      const band = (x) => new THREE.BoxGeometry(0.008, drop, 0.05).translate(x * r, -drop / 2, 0);
      return [
        new THREE.CylinderGeometry(r, r, 0.05, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), band(-1), band(1),
        new THREE.BoxGeometry(0.018, 0.045, 0.066).translate(s * (r + 0.008), -0.01, 0), new THREE.CylinderGeometry(0.007, 0.007, 0.05, 6).rotateX(Math.PI / 2).translate(s * (r + 0.02), -0.01, 0),
      ].map((g) => (g.index ? g.toNonIndexed() : g).translate(p.x, p.y, p.z));
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts), this.strap);
    mesh.frustumCulled = false;
    this.straps.add(mesh);
  }

  once(name, when) {
    if (this.time < when || this.done.has(name + when)) return;
    this.done.add(name + when);
    this.game.sound.once(name);
  }

  // Nå blir det svart. Romvesenet er ferdig, og beina er borte.
  black() {
    if (this.gone) return;
    this.gone = true;
    this.time = Math.max(this.time, CUT);
    if (this.game.me) this.game.me.legs = false;
    this.whole(false);
  }

  // Setter opp laseren og hologrammet. Kalles mens det er svart, så det ikke hakker når du våkner på benken.
  rig() {
    if (this.surgeon) return;
    this.surgeon = new Experiment(this.root, this.game, { ...this.uniforms, ...this.metal }, { onCut: () => this.black() });
    if (this.file) this.surgeon.project(this.file);
  }

  update(delta) {
    this.time += delta;
    const { uLamp, uBack, uRoom } = this.uniforms;
    this.root.visible = true;
    this.root.updateWorldMatrix(true, false);
    uRoom.value.copy(this.root.matrixWorld).invert();
    this.once('summing', 0.4);
    this.once('hvisking', 1.2);
    this.once('stot', 0.5);
    this.once('knapp', 0.5);
    this.once('pesing', 2.2);
    this.once('knirk', RAISED);              // ryggen på benken er reist
    this.once('metall', RAISED + 0.1);
    this.once('port', ENTER - 0.4);
    this.once('sjimp-klynk', ENTER + 1.6);   // lyset går over deg
    this.once('sjimp-rop', ENTER + LOSES);     // beina er borte på hologrammet, og du skjønner planen
    this.once('sjimp-klynk', CUT - 1.9);      // laseren svinger inn mot beinet
    // Mens du ligger flatt, er det rommet som er vippet. Byttet skjer mens øynene er lukket.
    this.root.rotation.x = this.time < RAISED ? FLAT : 0;
    this.root.updateWorldMatrix(true, false);
    if (!this.gone) {
      this.rig();
      if (this.time > ENTER) this.surgeon.update(delta);
      this.motor(this.surgeon.motor);
    }
    if (this.time >= CUT) this.black();
    const t = this.time;
    this.once('knapp', CUT);
    this.once('piping', QUIET - 0.4);
    this.once('knapp', BACK);
    this.once('sjimp-klynk2', BACK + 1);
    if (t > LAMP && !this.said) { this.said = true; this.game.say('You can not move.', 3); }
    if (t > BACK + 1.2 && !this.told) { this.told = true; this.game.say('Your legs ...', 2.6); }
    // I mørket hører du laseren, og så slås den av. Benken skjelver litt av den.
    const hum = t > CUT && t < QUIET ? 1 - smooth(t, QUIET - 1.2, QUIET - 0.4) : 0;
    if (t >= CUT) this.motor(hum);
    this.game.shake?.update(delta, Math.max(0.3 * hum, this.gone ? 0 : 0.12 * (this.surgeon?.motor ?? 0)));
    this.pulse(delta, t);
    this.struggle(delta, t);
    const after = t >= CUT;
    uLamp.value = after ? 0.7 * smooth(t, BACK, BACK + 1.6) * (t > LENGTH - 1.1 ? 0.15 : 1) : smooth(t, 0.4, 0.6) * (1 - 0.35 * (this.surgeon?.motor ?? 0) * (0.8 + 0.2 * Math.sin(t * 8))); // laseren tar strøm fra lampa
    uBack.value = after ? 0.4 * smooth(t, BACK, BACK + 2) : 0.8 * smooth(t, 0.4, 2.4);
    this.uniforms.uGlare.value = t < RAISED ? mix(2.6, 1, smooth(t, 0.8, 3.2)) : 0.75; // øynene må venne seg til lyset
    const g = this.glass.material.uniforms;
    g.uOn.value = 0.26 * uBack.value; // det meste av rommet er mørkt
    g.uNear.value = after ? 0 : this.surgeon?.interest ?? 0; // de lener seg inn når det blir spennende, se showing i forsok.js
    if (after) this.surgeon?.after(delta, t < BACK ? 0 : 0.9 * smooth(t, BACK + 0.6, BACK + 2));
    this.straps.visible = !after;
    this.open.visible = after;
    // Tærne spreller når du skjønner hva som skjer.
    const fear = 0.05 + 0.2 * smooth(t, LAMP, ENTER + 2) + 0.35 * smooth(t, CUT - 2.4, CUT - 1.4);
    if (this.ape) this.pose(delta, t, after ? 0.25 * smooth(t, BACK + 1, BACK + 2) : fear);
  }

  // Pusten følger det som skjer. Hjerteslagene er tatt bort, de gjorde det for skummelt.
  pulse(delta, t) {
    this.scared = this.gone ? 0.25 : Math.min(1, 0.15 * smooth(t, LAMP, ENTER) + 0.3 * smooth(t, ENTER, ENTER + 6) + 0.3 * (this.surgeon?.motor ?? 0));
    this.breath = (this.breath ?? 1.6) - delta;
    if (this.breath > 0) return;
    this.breath = mix(5.5, 3.2, this.scared);
    if (!(t > CUT && t < QUIET)) this.game.sound.once('pesing'); // da er det bare laseren
  }

  // Du drar i reimene, og de holder. Med kontrollerne rykker armen i takt med din egen, og på skjermen når du trykker på en tast.
  struggle(delta, t) {
    const { game } = this;
    const held = game.held ?? {};
    const keys = game.keys?.size > 0;
    const wild = (this.scared ?? 0) * (this.gone ? 0.25 : 0.6);
    this.much ??= {};
    for (const side of ['L', 'R']) {
      const now = held[side]?.position;
      let effort = keys ? 1 : 0;
      if (now && game.inVR) {
        if (this.was[side]) effort = Math.min(1, now.distanceTo(this.was[side]) / Math.max(delta, 0.001) / 0.7);
        this.was[side] = now.clone();
      }
      this.pull[side] += (effort - this.pull[side]) * Math.min(1, delta * (effort > this.pull[side] ? 25 : 5));
      this.much[side] = Math.min(1, wild * (0.5 + 0.5 * Math.sin(t * 1.7 + (side === 'L' ? 0 : 2))) + this.pull[side]);
      this.rest[side] = (this.rest[side] ?? 0) - delta;
      if (this.pull[side] > 0.5 && this.rest[side] < 0) {
        this.rest[side] = 0.6;
        game.sound.once('knirk');
        game.shudder?.(0.5, 70);
      }
    }
  }

  // Lyden av laseren. strength er fra 0 til 1.
  motor(strength) {
    if (strength < 0.02) { this.engine?.set({ level: 0 }); return; }
    this.engine ??= this.game.sound.hold('laser', this.root.localToWorld(new THREE.Vector3(0.35, -0.4, -1)).toArray(), { reach: 3 });
    this.engine.set({ level: 0.95 * strength, rate: 0.7 + 0.14 * smooth(this.time, CUT - 1.2, CUT) });
  }

  stop() {
    this.over = true;
    this.ape?.dispose();
    this.engine?.stop();
    this.surgeon?.stop();
  }

  // Hvor mørkt er det? Mot slutten lukker du øynene.
  get dark() {
    const t = this.time;
    if (this.blind) return 1;
    if (t > AWAKE + 1) return t < CUT ? this.surgeon?.covered ?? 0 : 0;
    // Øynene åpner seg, glipper igjen en gang, og lukkes helt.
    return Math.max(1 - smooth(t, 0.7, 1.5), 0.85 * smooth(t, 1.9, 2.1) * (1 - smooth(t, 2.15, 2.6)), smooth(t, LIDS, LIDS + 0.25) * (1 - smooth(t, AWAKE, AWAKE + 0.7)));
  }

  // Er det helt svart nå?
  get blind() { return this.time >= CUT && this.time < BACK; }
}
