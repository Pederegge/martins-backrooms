// Forsøket: et romvesen undersøker deg på benken. Det måler deg, viser deg planen som et hologram, og setter i gang laseren.
// Laseren brenner seg over benken mot leggen din, stopper, og starter igjen. Rett før den er framme, legger noen du ikke har sett,
// en hånd over øynene dine bakfra.
// Den treffer deg aldri mens du ser det, og det er ikke noe blod.
//
// Rommet: origo er øynene dine, og du ser mot minus Z. Benken ligger 0,66 under.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { shared } from './flater.js';
import { GLOWING, shader } from './kosmos.js';
import { Drops } from './vann.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { gape } from '../monstre/gap.js';
import { layArm } from '../monstre/kjemper.js';
import { aim } from '../monstre/kropp.js';
import { Fright } from '../monstre/stemme.js';

const FILES = ['./figurer/romvesen-2.glb', './figurer/romvesen-arm.glb'];
export const WORK = 25.4;  // sekunder fra døra går opp til det blir svart. Laseren tennes, og mer enn det trenger du ikke å se
const WHOLE = 36.4;        // så langt går bevegelsene, for den som vil ha resten tilbake
// Når ting skjer.
const [OUT, CREEP, PEEK, RISE, LEAN, SCAN, SCANNED, SHOW, PLAN, TOUCH, ARM, TEST, BURN, TURN, HALT, STARE, AGAIN, COVER] = [0.7, 1.5, 4.0, 7.2, 9.3, 11.0, 14.2, 14.6, 16.4, 18.8, 20.8, 23.0, 24.2, 27.4, 29.2, 29.6, 33.4, 34.2];
const DARKER = [[OUT, RISE + 0.75], [LEAN, LEAN + 0.7]]; // da er lampa slukket. Når den tennes igjen, står det nærmere
export const VISIT = 5.6; // så lenge etter at lyset er tilbake, kommer ansiktet ned ovenfra
const JOINTS = 10;
const SIZE = 0.72;       // hodet er dobbelt så bredt som ditt
const HAND = 0.3;
const GLEAM = { Gap: 2.4, Tenner: 2.2 }; // hvor mye lysere gapet er enn huden
const TAIL = 0.62;       // kroppen ender i en tykk tentakel ned i gulvet
const SKIN = [0.05, 0.16, 0.11]; // lyset som skinner gjennom huden er grønt, ikke rødt
const TOP = -0.612;      // så høyt ligger benken
// Veien laseren brenner: langs kanten av benken, og så rett inn mot leggen.
const PATH = [[0.39, -1.68], [0.37, -1.02], [0.285, -0.99]];
const HOLOGRAM = [-0.76, 0.0, -1.3];
const MOUNT = [0.62, 1.7, -1.25]; // der laseren henger i taket

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const [a, b, c] = [V(), V(), V()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const matrix = new THREE.Matrix4();
const UP = V(0, 1, 0);
const NOTHING = V(0, 0, 0);

// Kalles på forhånd, så det ikke hakker når scenen begynner.
export const loadExperiment = () => Promise.all(FILES.map(loadFigure));

// Et punkt som går fra sted til sted. Hvert steg er [når det begynner, når det er framme, x, y, z].
function route(t, steps) {
  const at = V(...steps[0].slice(2));
  for (const [from, to, ...place] of steps.slice(1)) at.lerp(a.set(...place), smooth(t, from, to));
  return at;
}

// Setter en knokkel til en retning i verden.
function setWorld(bone, wanted) {
  bone.parent.getWorldQuaternion(r);
  bone.quaternion.copy(r.invert().multiply(wanted));
  bone.updateWorldMatrix(false, true);
}

// Lyset og tåka fra kartet utenfor skal ikke nå inn hit. Uten dette blir romvesenet liggende i et jevnt, grått lys.
export function dark({ uniforms }) {
  uniforms.uHazeMix.value = 0;
  const { r, g, b } = shared.uAmbient.value;
  for (const side of uniforms.uSix.value) side.set(side.x - r, side.y - g, side.z - b).divideScalar(shared.uGain.value).max(NOTHING);
}

// Apen som et hologram. uLegs er hvor mye som er igjen av beina.
const ghost = (uniforms, legs) => new THREE.MeshBasicMaterial({
  ...GLOWING,
  ...(legs && { blending: THREE.NormalBlending }), // ellers blir det oransje hvitt mot glasset
  onBeforeCompile(s) {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFrom;')
      .replace('#include <fog_vertex>', `vAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vFrom = vAt - cameraPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uShow, uLegs, uWarn; varying vec3 vAt, vFrom;')
      .replace('#include <opaque_fragment>', `
        vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
        float rim = 1.0 - abs(dot(n, normalize(vFrom)));
        float line = 0.55 + 0.45 * smoothstep(-0.2, 0.6, sin(vAt.y * 420.0 - uTime * 5.0));
        float sweep = smoothstep(0.02, 0.0, abs(fract(vAt.y * 0.9 - uTime * 0.22) - 0.5) * 0.6);
        vec3 tint = vec3(0.16, 0.85, 0.72);
        float left = 1.0;
        ${legs ? `tint = mix(tint, vec3(1.0, 0.27, 0.03), uWarn);
        // Beina går i oppløsning, bit for bit.
        float bit = fract(sin(dot(floor(vAt * 95.0), vec3(12.99, 78.23, 37.7))) * 43758.5);
        left = step(bit, uLegs);
        tint += vec3(0.9, 0.5, 0.2) * smoothstep(0.12, 0.0, uLegs - bit) * step(0.01, 1.0 - uLegs);` : ''}
        float bright = (0.05 + ${legs ? '0.5 * uWarn + ' : ''}0.6 * rim * rim + 0.5 * sweep) * line * uShow * left;
        gl_FragColor = ${legs ? 'vec4(tint * 1.2, min(1.0, bright * 1.3))' : 'vec4(tint * bright, 1.0)'};`);
  },
  customProgramCacheKey: () => `hologram${legs}`,
});

export class Experiment {
  // group er rommet med origo i øynene dine. uniforms er lyset i rommet. onCut kalles når det skal bli helt svart.
  // motor er hvor sterkt laseren går, grip hvor hardt det holder leggen din, og close hvor nær ansiktet er. Alt fra 0 til 1.
  constructor(group, game, uniforms, { onCut = () => {} } = {}) {
    Object.assign(this, { group, game, onCut, room: uniforms });
    this.shade = 1; // hvor mye av lyset ovenfra som når romvesenet
    this.power = 1; // strømmen til lampa over benken
    this.time = this.motor = this.grip = this.close = 0;
    this.lamp = 1;
    this.fright = new Fright(game.context);
    this.cues = [
      [OUT, 'knapp'], [CREEP + 0.5, 'negler', 0.3, -0.2, 0.7], [CREEP + 1.7, 'negler', 0.35, 0.2, 0.6], [PEEK + 0.9, 'klikker'],
      [RISE + 0.75, 'stot'], [LEAN, 'knapp'], [LEAN + 0.7, 'stot'], [LEAN + 0.9, 'mumle', 0.4, 0.1, 0.6],
      [SCAN - 0.1, 'skann'], [SHOW, 'holo'], [PLAN, 'varsel'], [PLAN + 1.3, 'mumle', 0.4, -0.1, 0.8],
      [TOUCH + 0.75, 'klask', 0.35, -0.1, 0.8], [ARM, 'servo'], [TEST - 0.9, 'lad', 0.4, 0.3, 0.8],
      [BURN, 'spenn'], [HALT, 'knapp'], [STARE + 1.5, 'klikker'], [STARE + 2.9, 'pustnær', 0.9, 0, 0.7], [AGAIN, 'knapp'], [AGAIN + 0.5, 'hvisk', 0.8],
    ];
    this.parts = [];
    this.scan();
    this.laser();
    this.sparks = new Drops(group, 150, [3, 1.3, 0.4], { lit: { value: 1 }, size: 0.009 });
    this.fumes();
    this.ghostly = { uShow: { value: 0 }, uLegs: { value: 1 }, uWarn: { value: 0 }, uTime: uniforms.uTime ?? { value: 0 } };
    loadExperiment().then(([body, arm]) => { if (!this.gone) this.build(body, arm); }).catch(console.error);
  }

  add(geometry, material, parent = this.group) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    parent.add(mesh);
    this.parts.push(mesh);
    return mesh;
  }

  // Lyset på romvesenet: lampa ovenfra, glasset bak, hologrammet fra siden og laseren nedenfra.
  light() {
    return { at: (x, y, z, nx, ny, nz) => {
      const { elements: m } = this.group.matrixWorld;
      const side = nx * m[0] + ny * m[1] + nz * m[2];
      const front = nx * m[8] + ny * m[9] + nz * m[10];
      // Det meste av det er i skygge. Lampene tar bare toppen, og glasset bak gir en kant.
      const lamp = this.lamp * (0.004 + 0.13 * Math.max(0, ny) ** 3) * this.shade;
      const cold = 0.006 + 0.16 * Math.max(0, -front) ** 2 + 0.07 * this.ghostly.uShow.value * Math.max(0, -side);
      const red = this.motor * (0.02 + 0.2 * Math.max(0, 0.75 * side - 0.5 * ny));
      return [lamp + 0.3 * cold + red, lamp + cold + 0.08 * red, 0.9 * lamp + 0.85 * cold + 0.03 * red, 0, 0, 0, 0, 0, 0, 0];
    } };
  }

  build(body, arm) {
    const light = this.light();
    this.body = body;
    const figure = this.figure = new Figure(body, light, { own: true, wet: 0.7 });
    figure.uniforms.uFlesh.value.set(...SKIN);
    figure.spot = V();
    figure.root.scale.setScalar(SIZE);
    figure.root.visible = false;
    this.group.add(figure.root);
    figure.play('Stå', { speed: 0.55 });
    figure.update(0, figure.spot);
    figure.root.updateWorldMatrix(true, true);
    this.straight = figure.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(figure.bones.Hode.getWorldQuaternion(new THREE.Quaternion()));
    this.arms = [-1, 1, 0, 2].map((side) => {
      const one = new Figure(arm, light, { own: true, wet: 0.7 });
      one.uniforms.uFlesh.value.set(...SKIN);
      one.spot = V();
      one.root.visible = false;
      this.group.add(one.root);
      const joints = Array.from({ length: JOINTS }, (_, i) => one.bones[`Ledd${i}`]);
      for (const j of joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      const claws = Object.values(one.bones).filter((o) => o.name.startsWith('Klo'));
      return { side, figure: one, joints, claws, straight: claws.map((o) => o.quaternion.clone()) };
    });
  }

  // Du, slik de ser deg. file er figuren av apen.
  project(file) {
    const holo = this.holo = new Figure(file, { at: () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, { own: true });
    this.legs = [];
    this.stumps = [];
    for (const m of holo.meshes) {
      const [leg, stump] = [m.name.startsWith('Bein'), m.name.startsWith('Stubber')];
      m.material = ghost(this.ghostly, leg);
      m.visible = !stump;
      m.renderOrder = 4;
      if (leg) this.legs.push(m);
      if (stump) this.stumps.push(m);
    }
    holo.root.scale.setScalar(0.5);
    holo.root.position.set(...HOLOGRAM);
    holo.root.visible = false;
    holo.play('Stå', { fade: 0 });
    this.group.add(holo.root);
    // Lyset det står i kommer fra en skive på bordet.
    this.plate = this.add(new THREE.CylinderGeometry(0.17, 0.03, 0.42, 28, 1, true).translate(0, 0.21, 0), shader({ uShow: this.ghostly.uShow }, `uniform float uShow; void main() {
      gl_FragColor = vec4(vec3(0.16, 0.85, 0.72) * 0.16 * uShow * pow(1.0 - vUv.y, 1.6) * (0.7 + 0.3 * sin(vUv.x * 60.0 + uTime * 2.0)), 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, side: THREE.DoubleSide }));
    this.plate.position.set(HOLOGRAM[0], -0.5, HOLOGRAM[2]);
  }

  // Et tynt teppe av lys som går fra tærne til ansiktet ditt.
  scan() {
    this.sheet = this.add(new THREE.PlaneGeometry(1.5, 1.7).translate(0, 0.24, 0), shader({ uOn: { value: 0 } }, `uniform float uOn; void main() {
      float wide = mix(0.75, 0.06, vUv.y);
      float fan = smoothstep(wide, wide - 0.02, abs(vP.x));
      float lines = 0.6 + 0.4 * smoothstep(0.2, 0.9, sin(vP.x / wide * 46.0));
      float grain = texture2D(uNoise, vec2(vP.x * 1.3, vP.y * 0.6 - uTime * 0.2)).r;
      gl_FragColor = vec4(vec3(0.2, 1.0, 0.82) * fan * lines * (0.05 + 0.14 * vUv.y * vUv.y + 0.12 * grain * grain) * uOn, 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, side: THREE.DoubleSide }));
    this.sheet.visible = false;
  }

  // Laseren henger i en leddet arm i taket. steel og dark er de samme materialene som resten av rommet.
  laser() {
    const { steel, dark } = this.room;
    const flat = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
    this.gantry = new THREE.Group();
    this.gantry.visible = false; // til den kommer ned fra taket
    this.group.add(this.gantry);
    const tube = (long, wide) => flat([
      new THREE.CylinderGeometry(wide * 0.72, wide, long, 14).translate(0, long / 2, 0), new THREE.SphereGeometry(wide * 1.35, 14, 10),
      new THREE.CylinderGeometry(wide * 0.2, wide * 0.2, long * 0.8, 6).translate(wide * 1.3, long / 2, 0), new THREE.TorusGeometry(wide * 0.95, wide * 0.14, 6, 16).rotateX(Math.PI / 2).translate(0, long * 0.62, 0),
    ]);
    this.reach = [0.78, 0.7];
    this.upper = this.add(tube(this.reach[0], 0.055), steel, this.gantry);
    this.lower = this.add(tube(this.reach[1], 0.042), steel, this.gantry);
    this.add(new THREE.CylinderGeometry(0.17, 0.2, 0.1, 20).translate(...MOUNT), dark, this.gantry);
    // Hodet peker langs minus Y.
    this.muzzle = new THREE.Group();
    this.gantry.add(this.muzzle);
    this.add(flat([
      new THREE.CylinderGeometry(0.075, 0.062, 0.17, 18), new THREE.CylinderGeometry(0.05, 0.024, 0.09, 18).translate(0, -0.13, 0), new THREE.TorusGeometry(0.075, 0.012, 8, 20).rotateX(Math.PI / 2).translate(0, 0.04, 0),
      ...[0, 1, 2].map((i) => new THREE.BoxGeometry(0.014, 0.17, 0.05).translate(0.072, -0.07, 0).rotateY((i * Math.PI * 2) / 3)),
    ]), steel, this.muzzle);
    const u = this.beamed = { uOn: { value: 0 }, uLong: { value: 1 } };
    this.lens = this.add(new THREE.SphereGeometry(0.024, 14, 10).translate(0, -0.175, 0), shader(u, `uniform float uOn; void main() {
      gl_FragColor = vec4(mix(vec3(0.05, 0.02, 0.02), vec3(1.8, 0.7, 0.5), uOn), 1.0);
      #include <colorspace_fragment>
    }`), this.muzzle);
    this.beam = this.add(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, -0.5, 0), shader(u, `uniform float uOn, uLong; varying float vEdge; void main() {
      // En tykk stav av lys: hvit innerst, rød ytterst, og et slør rundt.
      float core = smoothstep(0.86, 0.94, vEdge), tube = smoothstep(0.7, 0.9, vEdge), halo = pow(vEdge, 3.0);
      float shiver = 0.85 + 0.15 * texture2D(uNoise, vec2(vP.y * uLong * 1.5 + uTime * 3.0, 0.4)).r;
      gl_FragColor = vec4((vec3(1.0, 0.9, 0.82) * core * 1.3 + vec3(1.0, 0.09, 0.04) * (tube * 0.9 + halo * 0.42)) * uOn * shiver, 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, vertexShader: 'varying vec2 vUv; varying vec3 vP; varying float vEdge; void main() { vUv = uv; vP = position; vec4 at = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vEdge = abs(dot(n, normalize(at.xyz))); gl_Position = projectionMatrix * at; }' }));
    this.spot = this.add(new THREE.CircleGeometry(0.34, 28).rotateX(-Math.PI / 2), shader(u, `uniform float uOn; void main() {
      float r = length(vP.xz) / 0.34;
      gl_FragColor = vec4((vec3(1.0, 1.0, 0.95) * smoothstep(0.17, 0.07, r) * 1.5 + vec3(1.0, 0.22, 0.05) * pow(max(0.0, 1.0 - r), 3.0) * 1.1) * uOn, 1.0);
      #include <colorspace_fragment>
    }`, GLOWING));
    // Sporet i stålet: glødende der strålen nettopp var, og svidd etterpå. uDone er hvor langt den har kommet, i meter.
    const corners = PATH.map(([x, z]) => V(x, TOP + 0.003, z));
    this.lengths = [corners[0].distanceTo(corners[1]), corners[1].distanceTo(corners[2])];
    this.done = { value: 0 };
    let before = 0;
    const strips = this.lengths.map((long, i) => {
      const g = new THREE.PlaneGeometry(long + 0.03, 0.11).rotateX(-Math.PI / 2);
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k++) uv.setX(k, before + uv.getX(k) * long);
      before += long;
      const way = corners[i + 1].clone().sub(corners[i]);
      return g.rotateY(-Math.atan2(way.z, way.x)).translate(...corners[i].clone().lerp(corners[i + 1], 0.5).toArray());
    });
    this.trail = this.add(mergeGeometries(strips), shader({ uDone: this.done }, `uniform float uDone; void main() {
      float side = abs(vUv.y - 0.5) * 2.0, age = uDone - vUv.x;
      if (age < 0.0) discard;
      float rough = 0.12 * (texture2D(uNoise, vec2(vUv.x * 9.0, vUv.y)).r - 0.5);
      float cut = smoothstep(0.2, 0.1, side + rough), burnt = smoothstep(1.0, 0.25, side + 2.0 * rough);
      vec3 glow = mix(vec3(0.5, 0.06, 0.01), vec3(1.6, 0.95, 0.45), exp(-age * 9.0)) * (0.25 + 0.75 * exp(-age * 2.2));
      gl_FragColor = vec4(glow * cut + vec3(0.9, 0.25, 0.04) * exp(-age * 14.0) * burnt * 0.5, max(cut, burnt * 0.75));
      #include <colorspace_fragment>
    }`, { transparent: true, depthWrite: false }));
    this.total = this.lengths[0] + this.lengths[1];
    for (const m of [this.beam, this.spot, this.trail]) m.visible = false;
    this.trail.renderOrder = 1;
    this.beam.renderOrder = this.spot.renderOrder = 6;
  }

  // Røyken der laseren brenner. Den stiger, brer seg og blir borte.
  fumes() {
    const many = 26;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3));
    g.setAttribute('age', new THREE.BufferAttribute(new Float32Array(many).fill(1), 1));
    this.smoke = new THREE.Points(g, shader({ uHot: this.room.uHot, uHigh: { value: 700 } }, `uniform float uHot; varying float vAge; varying float vSeed; void main() {
      vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0;
      float curl = texture2D(uNoise, gl_PointCoord * 0.55 + vSeed + vec2(0.0, uTime * 0.03)).r;
      float thick = smoothstep(1.0, 0.15, r + 0.7 * (curl - 0.45)) * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge) * 0.3;
      vec3 c = vec3(0.13, 0.13, 0.125) + vec3(1.1, 0.16, 0.05) * uHot * exp(-vAge * 3.2);
      gl_FragColor = vec4(c * (0.6 + 0.8 * curl), thick);
      #include <colorspace_fragment>
    }`, { transparent: true, depthWrite: false, vertexShader: `attribute float age; uniform float uHigh; varying float vAge; varying float vSeed; void main() {
      vAge = age; vSeed = fract(float(gl_VertexID) * 0.618);
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      gl_Position = age < 1.0 ? projectionMatrix * at : vec4(0.0, 0.0, 9.0, 1.0);
      gl_PointSize = min(420.0, uHigh * (0.05 + 0.42 * age) / max(0.25, -at.z));
    }` }));
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 5;
    this.group.add(this.smoke);
    this.next = this.owing = 0;
  }

  puff(delta, from) {
    const { position, age } = this.smoke.geometry.attributes;
    for (let i = 0; i < age.count; i++) {
      if (age.getX(i) >= 1) continue;
      const k = age.getX(i) + delta / 3.4;
      age.setX(i, Math.min(1, k));
      position.setXYZ(i, position.getX(i) + delta * 0.05 * Math.sin(i * 2.4 + k * 4), position.getY(i) + delta * (0.34 - 0.2 * k), position.getZ(i) + delta * 0.04 * Math.cos(i * 1.7 + k * 3));
    }
    this.owing += from ? delta * 7 : 0;
    if (this.owing > 1) {
      this.owing = 0;
      const i = this.next++ % age.count;
      age.setX(i, 0);
      position.setXYZ(i, from.x, from.y + 0.02, from.z);
    }
    position.needsUpdate = age.needsUpdate = true;
  }

  // Stedet på benken når laseren har gått så langt.
  along(far, out) {
    const [first, second] = this.lengths;
    const i = far < first ? 0 : 1;
    const k = i ? (far - first) / second : far / first;
    return out.set(mix(PATH[i][0], PATH[i + 1][0], k), TOP, mix(PATH[i][1], PATH[i + 1][1], k));
  }

  update(delta) {
    if (this.gone || this.finished) return;
    this.time += delta;
    const t = this.time;
    while (this.cues.length && t >= this.cues[0][0]) {
      const [, name, ...how] = this.cues.shift();
      if (name === 'hvisk') this.game.sound.once('hvisking');
      else if (how.length) this.fright.play(name, ...how);
      else this.game.sound.once(name);
    }
    this.grip = smooth(t, TOUCH + 0.5, TOUCH + 0.9) * (1 - 0.6 * smooth(t, COVER - 0.6, COVER));
    this.close = smooth(t, STARE, STARE + 2.2);
    this.power = DARKER.some(([from, to]) => t > from && t < to) ? 0 : t > HALT && t < AGAIN ? 0.45 : 1;
    this.scanning(t);
    this.burning(delta, t);
    this.showing(delta, t);
    if (this.figure) this.act(delta, t);
    if (t < WORK) return;
    this.finished = true;
    this.fright.hush();
    this.hide();
    this.onCut();
  }

  scanning(t) {
    const k = smooth(t, SCAN, SCANNED);
    const on = smooth(t, SCAN - 0.1, SCAN + 0.2) * (1 - smooth(t, SCANNED - 0.35, SCANNED));
    this.sheet.visible = on > 0;
    this.sheet.position.z = this.room.uScan.value = mix(-1.75, -0.12, k);
    this.sheet.material.uniforms.uOn.value = this.room.uScanned.value = on;
  }

  // Hologrammet av deg. Først står du der hel. Så blinker beina, og så er de borte.
  showing(delta, t) {
    const { holo, ghostly } = this;
    if (!holo) return;
    const warn = t > PLAN && t < PLAN + 1.5 ? 0.5 + 0.5 * Math.sin((t - PLAN) * 10) : smooth(t, PLAN + 1.4, PLAN + 1.6);
    ghostly.uShow.value = smooth(t, SHOW, SHOW + 0.9) * (0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 7));
    ghostly.uWarn.value = warn;
    ghostly.uLegs.value = 1 - smooth(t, PLAN + 1.5, PLAN + 2.9);
    this.turn(delta);
  }

  // Etterpå står det der fortsatt, slik du er nå.
  after(delta, show) {
    const { holo, ghostly } = this;
    if (!holo) return;
    ghostly.uShow.value = show;
    ghostly.uWarn.value = ghostly.uLegs.value = 0;
    for (const m of this.stumps) m.visible = true;
    this.turn(delta);
  }

  turn(delta) {
    const { holo, ghostly } = this;
    holo.root.visible = this.plate.visible = ghostly.uShow.value > 0.01;
    for (const m of this.legs) m.visible = ghostly.uLegs.value > 0.01;
    holo.root.rotation.y += delta * 0.7;
    holo.spot ??= V();
    holo.update(delta, holo.spot);
    // Det står oppreist, så du ser beina godt.
    const way = (x, y, z) => b.set(x, y, z).normalize().transformDirection(holo.root.matrixWorld).clone();
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      if (!holo.bones[`Lår${side}`]) continue;
      holo.bones[`Lår${side}`].scale.setScalar(1.35);
      holo.root.updateWorldMatrix(true, true);
      aim(holo.bones[`Lår${side}`], way(0.16 * s, -1, 0.05));
      aim(holo.bones[`Legg${side}`], way(0.02 * s, -1, -0.05));
      aim(holo.bones[`Fot${side}`], way(0.15 * s, -0.25, 1));
    }
  }

  burning(delta, t) {
    const { gantry } = this;
    // Armen kommer ned fra taket og stiller seg inn, med små rykk som en maskin.
    const down = smooth(t, ARM, ARM + 1.6);
    const going = t < TURN ? this.lengths[0] * smooth(t, BURN, TURN) : this.lengths[0] + (this.lengths[1] - 0.008) * (0.62 * smooth(t, TURN + 0.4, HALT + 0.2) + 0.38 * smooth(t, AGAIN, WHOLE));
    const target = this.along(going, V());
    if (t < TEST) target.x += 0.05 * Math.sin(Math.floor(t * 3) * 2.1) * (1 - smooth(t, TEST - 0.6, TEST - 0.1));
    const pulse = t > TEST && t < TEST + 0.25 ? 1 : 0;
    this.motor = Math.max(pulse, t > HALT && t < AGAIN ? 0 : smooth(t, BURN, BURN + 0.25));
    this.beamed.uOn.value = Math.max(this.motor, 0.35 * smooth(t, TEST - 0.9, TEST));
    this.done.value = this.motor > 0 || t > TEST ? going : 0;
    this.trail.visible = t > TEST;
    const on = this.beam.visible = this.spot.visible = this.motor > 0.01;
    const head = V(target.x + mix(0.18, 0.1, smooth(t, BURN, WHOLE)), mix(1.35, 0.12, down), target.z + 0.02);
    this.fold(head);
    this.muzzle.position.copy(head);
    this.muzzle.quaternion.setFromUnitVectors(a.set(0, -1, 0), b.copy(target).sub(head).normalize());
    gantry.visible = t > ARM;
    if (on) {
      const from = c.set(0, -0.19, 0).applyQuaternion(this.muzzle.quaternion).add(head);
      const long = this.beamed.uLong.value = from.distanceTo(target);
      const wide = 0.066 + 0.004 * Math.sin(t * 53) + 0.003 * Math.sin(t * 31); // sløret er med. Selve staven er omtrent halvparten
      this.beam.position.copy(from);
      this.beam.quaternion.copy(this.muzzle.quaternion);
      this.beam.scale.set(wide, long, wide);
      this.spot.position.copy(target).setY(TOP + 0.006);
      this.owed = (this.owed ?? 0) + delta * 95;
      const many = Math.floor(this.owed);
      this.owed -= many;
      this.sparks.burst(many, TOP, (d) => {
        d.at.copy(target).setY(TOP + 0.01);
        d.speed.set(Math.random() - 0.35, 0.6 + 1.7 * Math.random(), Math.random() - 0.5).multiplyScalar(0.9);
      });
    }
    this.puff(delta, on ? target : null);
    this.sparks.fly(delta);
    this.room.uHot.value = this.motor * (0.9 + 0.1 * Math.sin(t * 41));
    this.room.uSpot.value.copy(target).setY(TOP + 0.05);
  }

  // Albuen peker ut mot veggen, så du alltid ser forbi armen.
  fold(end) {
    const [l1, l2] = this.reach;
    const from = V(...MOUNT);
    const top = end.clone().setY(end.y + 0.08);
    const way = top.clone().sub(from);
    const far = Math.min(way.length(), l1 + l2 - 0.002);
    way.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1);
    const out = V(1, 0, -0.5);
    out.addScaledVector(way, -way.dot(out)).normalize();
    const elbow = from.clone().addScaledVector(way, cos * l1).addScaledVector(out, Math.sqrt(1 - cos * cos) * l1);
    this.upper.position.copy(from);
    this.upper.quaternion.setFromUnitVectors(UP, a.copy(elbow).sub(from).normalize());
    this.lower.position.copy(elbow);
    this.lower.quaternion.setFromUnitVectors(UP, a.copy(top).sub(elbow).normalize());
  }

  // Romvesenet er rolig hele tiden. Det er nysgjerrig, ikke sint, og det er det som er ekkelt.
  act(delta, t) {
    const { figure, group } = this;
    const { root, bones } = figure;
    const breath = Math.sin(t * 1.1);
    // Hodet går hit, og kroppen henger etter, på skrå bak det.
    const head = route(t, [[0, 0, 0.2, -1.6, -2.5], [PEEK, PEEK + 2.2, 0.1, -0.76, -2.3], [RISE, RISE + 0.1, 0.2, 0.34, -2.3], [LEAN, LEAN + 0.1, 0.12, 0.0, -1.62], [SCAN + 0.4, SCANNED, 0.12, 0.4, -1.95], [SHOW + 0.2, SHOW + 1.4, -0.12, 0.3, -1.85],
      [TOUCH - 0.6, TOUCH + 0.6, -0.12, 0.14, -1.62], [ARM + 0.2, ARM + 1.5, -0.3, 0.32, -1.85], [STARE, STARE + 2.6, -0.05, -0.26, -0.8], [STARE + 2.6, WHOLE, -0.03, -0.27, -0.66]]);
    head.y += 0.012 * breath;
    const over = 0.12 + 0.4 * smooth(t, LEAN, LEAN + 0.1) - 0.1 * smooth(t, SCAN, SCANNED) + 0.75 * smooth(t, STARE, STARE + 2.6);
    root.quaternion.setFromEuler(new THREE.Euler(over, 0.12 * Math.sin(t * 0.4), 0.05 * Math.sin(t * 0.63)));
    figure.spot.copy(group.localToWorld(a.copy(head)));
    figure.spot.y -= 1.2;
    figure.update(delta, figure.spot);
    dark(figure);
    // Når ansiktet er helt inntil deg, åpner gapet seg sakte, og tunga lukter på deg.
    const wide = smooth(t, STARE + 1.4, STARE + 2.8) * (0.8 + 0.2 * Math.sin(t * 2.3)) * (1 - 0.7 * smooth(t, AGAIN + 0.3, AGAIN + 0.9));
    gape(figure, wide, wide * (0.55 + 0.45 * Math.sin(t * 3.1)));
    figure.uniforms.uTorch.value = 0.07 * this.close;
    // Ansiktet er i skygge, men det våte gapet fanger det lille lyset som er.
    for (const o of figure.meshes) if (GLEAM[o.name]) o.material.color.setScalar(GLEAM[o.name] * (1 + 1.6 * this.close));
    root.visible = true;
    root.position.set(0, 0, 0);
    root.updateWorldMatrix(true, true);
    const off = group.worldToLocal(bones.Hode.getWorldPosition(a)); // regnes ut før roten flyttes
    root.position.copy(head).sub(off);
    root.updateWorldMatrix(true, true);
    const eye = route(t, [[0, 0, 0, 0, 0], [SCAN - 0.2, SCAN + 0.1, 0, -0.5, -1.3], [SCAN + 0.6, SCANNED - 0.3, 0, -0.3, -0.3], [SHOW, SHOW + 0.4, ...HOLOGRAM], [PLAN + 1.1, PLAN + 1.4, 0, -0.5, -1.0],
      [PLAN + 1.9, PLAN + 2.2, 0, 0, 0], [TOUCH - 0.4, TOUCH, -0.12, -0.5, -1.15], [ARM - 0.1, ARM + 0.3, 0.5, 0.2, -1.2], [TEST, TEST + 0.4, 0.38, -0.6, -1.4], [STARE - 0.1, STARE + 0.4, 0, 0, 0.15]]);
    const tilt = 0.4 * smooth(t, PEEK + 1.8, PEEK + 2.8) * (1 - smooth(t, SCAN, SCAN + 1)) - 0.3 * smooth(t, PLAN + 2.0, PLAN + 2.6) * (1 - smooth(t, TOUCH, TOUCH + 0.5)) + 0.42 * smooth(t, STARE + 2.2, STARE + 3.6) - 0.7 * smooth(t, AGAIN + 0.2, AGAIN + 1.4);
    bones.Hode.getWorldPosition(b);
    matrix.lookAt(group.localToWorld(eye), b, c.set(0, 1, 0));
    const look = new THREE.Quaternion().setFromRotationMatrix(matrix).multiply(q.setFromAxisAngle(a.set(0, 0, 1), tilt)).multiply(this.straight);
    setWorld(bones.Hode, bones.Hode.getWorldQuaternion(new THREE.Quaternion()).slerp(look, 0.9));
    for (const arm of this.arms) {
      if (arm.side === 2) this.behind(arm, t);
      else if (arm.side) this.stretch(arm, t, root);
      else this.tail(arm, root);
    }
  }

  // Lange, myke armer med klør. Først ser du bare fingrene over kanten av benken. Senere holder den ene foten din.
  stretch(arm, t, root) {
    const { side, joints, claws } = arm;
    const mine = side < 0;
    const hand = mine
      ? route(t, [[0, 0, -0.34, -1.1, -2.0], [CREEP, CREEP + 1.4, -0.34, -0.57, -1.76], [SHOW, SHOW + 1, -0.62, -0.1, -1.5], [PLAN + 1.4, PLAN + 1.8, -0.7, -0.24, -1.42], [TOUCH - 0.9, TOUCH + 0.1, -0.16, -0.12, -1.3], [TOUCH + 0.1, TOUCH + 0.7, -0.12, -0.43, -1.08]])
      : route(t, [[0, 0, 0.36, -1.1, -2.0], [CREEP + 1.1, CREEP + 2.5, 0.36, -0.57, -1.76], [ARM, ARM + 1.2, 0.72, -0.1, -1.75], [TEST + 0.6, BURN + 1, 0.62, -0.35, -1.85], [STARE, STARE + 2, 0.42, -0.5, -0.95]]);
    hand.x += 0.012 * Math.sin(t * 0.9 + side);
    hand.y += 0.012 * Math.sin(t * 1.2 + side * 2);
    const curl = mine ? mix(0.15 + 0.1 * Math.sin(t * 1.4), 0.75, smooth(t, TOUCH + 0.4, TOUCH + 0.8)) : 0.3 + 0.12 * Math.sin(t * 1.1 + 1);
    const up = smooth(t, RISE, RISE + 0.1); // før det reiser seg, kommer armene nedenfra
    claws.forEach((o, i) => o.quaternion.copy(arm.straight[i]).multiply(q.setFromAxisAngle(a.set(1, 0, 0), 0.8 * curl + (1 - up) * 0.55 * Math.max(0, Math.sin(t * 2.6 - (i >> 1) * 0.8)))));
    const on = (x, y, z) => this.group.worldToLocal(root.localToWorld(V(x, y, z)));
    const from = on(side * 0.6, 0.1, -0.05);
    const high = on(side * 1.3, 0.35, 0.3);
    const near = hand.clone().add(V(side * 0.16 * up, mix(0.12, 0.42, up), mix(-0.34, -0.2, up)));
    layArm(joints, (k, out) => {
      const s = 1 - k;
      out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(high, 3 * s * s * k).addScaledVector(near, 3 * s * k * k).addScaledVector(hand, k * k * k);
      return this.group.localToWorld(out);
    }, HAND);
    this.settle(arm, hand);
  }

  // En hånd du ikke har sett før, kommer ned bakfra og legger seg over øynene dine.
  behind(arm, t) {
    const { claws } = arm;
    if (t < AGAIN - 0.9) return;
    const hand = route(t, [[0, 0, 0.12, 0.95, 0.1], [AGAIN - 0.9, COVER + 0.4, 0.05, 0.42, -0.3], [COVER + 0.5, WHOLE - 0.2, 0.02, 0.1, -0.27]]);
    hand.x += 0.006 * Math.sin(t * 3);
    claws.forEach((o, i) => o.quaternion.copy(arm.straight[i]).multiply(q.setFromAxisAngle(a.set(1, 0, 0), 0.25 + 0.2 * Math.sin(t * 2.2 - (i >> 1) * 0.7))));
    const [from, high] = [V(0.3, 0.5, 1.4), V(0.2, 1.1, 0.5)];
    layArm(arm.joints, (k, out) => {
      const s = 1 - k;
      out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(high, 3 * s * s * k).addScaledVector(V(hand.x + 0.03, hand.y + 0.45, hand.z + 0.12), 3 * s * k * k).addScaledVector(hand, k * k * k);
      return this.group.localToWorld(out);
    }, HAND * 0.9);
    this.settle(arm, hand);
  }

  // Etterpå, når du tror du er alene: ansiktet kommer ned ovenfra, opp ned, og ser på deg. t er tiden siden lyset kom tilbake.
  visit(delta, t) {
    const { figure } = this;
    if (!figure || t < VISIT) return;
    const { root } = figure;
    const head = V(0.02, mix(1.75, 0.36, smooth(t, VISIT, VISIT + 2.4) ** 0.8), -0.62);
    root.visible = true;
    root.quaternion.setFromEuler(new THREE.Euler(-0.15, 0, Math.PI + 0.05 * Math.sin(t)));
    figure.uniforms.uTorch.value = 0.1;
    this.hang(figure, head, V(0, 0, 0), V(0, -1, 0), delta);
    if (!this.seen) { this.seen = true; this.game.sound.once('klikker'); }
  }

  tail(arm, root) {
    const from = this.group.worldToLocal(root.localToWorld(V(0, 0.05, -0.25)));
    const low = V(0.15, -1.5, Math.min(-2.35, from.z - 0.35));
    layArm(arm.joints, (k, out) => {
      const s = 1 - k;
      out.set(0, 0, 0).addScaledVector(from, s * s).addScaledVector(V(from.x, from.y - 0.35, from.z - 0.45), 2 * s * k).addScaledVector(low, k * k);
      return this.group.localToWorld(out);
    }, TAIL);
    this.settle(arm, from);
  }

  settle({ claws, figure }, hand) {
    for (const o of claws) o.updateMatrixWorld(true);
    figure.root.visible = true;
    figure.spot.copy(this.group.localToWorld(a.copy(hand)));
    figure.update(0, figure.spot);
    dark(figure);
  }

  // Før forsøket ligger du og ser opp i lampene. Da bøyer to av dem seg inn over deg, helt svarte mot lyset.
  over(delta, t, until) {
    if (!this.figure) return;
    this.twin ??= this.double();
    const show = t < until;
    for (const [i, one] of [this.figure, this.twin].entries()) {
      one.root.visible = show;
      if (!show) continue;
      const s = i ? 1 : -1;
      const lean = smooth(t, 3 + 1.1 * i, 5.4 + 1.1 * i);
      const head = V(s * mix(2.9, 0.7 + 0.06 * i, lean), 0.95 + 0.1 * i, -0.42 + 0.3 * i);
      head.y += 0.012 * Math.sin(t * 1.1 + i);
      one.root.quaternion.setFromEuler(new THREE.Euler(0, -s * Math.PI / 2, 0)).multiply(q.setFromAxisAngle(a.set(1, 0, 0), 0.75 + 0.35 * lean));
      this.hang(one, head, V(0, 0, 0), V(-s, 0.2, 0), delta);
    }
    if (!show) { this.twin.dispose(); this.twin = { root: this.twin.root }; this.over = () => {}; }
  }

  double() {
    const one = new Figure(this.body, { at: () => [0.004, 0.006, 0.006, 0, 0, 0, 0, 0, 0, 0] }, { own: true, wet: 0.5 });
    one.uniforms.uFlesh.value.set(...SKIN);
    one.spot = V();
    one.root.scale.setScalar(SIZE);
    one.play('Stå', { speed: 0.4 });
    this.group.add(one.root);
    return one;
  }

  // Setter hodet på figuren på et sted, og lar det se mot eye. up er hvilken vei som er opp for hodet.
  hang(figure, head, eye, up, delta) {
    const { group } = this;
    const { root, bones } = figure;
    figure.spot.copy(group.localToWorld(a.copy(head)));
    figure.spot.y -= 1.2;
    figure.update(delta, figure.spot);
    dark(figure);
    root.position.set(0, 0, 0);
    root.updateWorldMatrix(true, true);
    const off = group.worldToLocal(bones.Hode.getWorldPosition(a));
    root.position.copy(head).sub(off);
    root.updateWorldMatrix(true, true);
    bones.Hode.getWorldPosition(b);
    matrix.lookAt(group.localToWorld(eye), b, up.transformDirection(group.matrixWorld));
    setWorld(bones.Hode, new THREE.Quaternion().setFromRotationMatrix(matrix).multiply(this.straight));
  }

  // Hånden over øynene: 1 når den dekker alt.
  get covered() { return smooth(this.time, WORK - 0.6, WORK - 0.15); }

  // Alt som hører til forsøket blir borte i mørket. Bare hologrammet blir stående.
  hide() {
    this.motor = this.room.uHot.value = this.room.uScanned.value = 0;
    this.beamed.uOn.value = 0;
    this.sparks.clear();
    this.sparks.fly(0);
    this.smoke.visible = false;
    for (const m of [this.gantry, this.sheet, this.beam, this.spot, this.trail]) m.visible = false;
    if (this.figure) for (const f of [this.figure, ...this.arms.map((o) => o.figure)]) f.root.visible = false;
  }

  stop() {
    this.gone = true;
    this.fright.hush();
    this.figure?.dispose();
    this.holo?.dispose();
    for (const arm of this.arms ?? []) arm.figure.dispose();
  }
}
