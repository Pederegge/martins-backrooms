// Forsøket: et teppe av lys måler deg, planen deres vises som et hologram av deg som blir jaget, først med bein og så uten, og så tennes laseren.
// Romvesenene er bare skygger på det matte glasset. Ansiktet over benken var for skummelt for de yngste, og det er planen som forteller hva som skjer.
// Laseren treffer deg aldri mens du ser det, og det er ikke noe blod.
//
// Rommet: origo er øynene dine, og du ser mot minus Z. Benken ligger 0,66 under.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { shared } from './flater.js';
import { GLOWING, shader } from './kosmos.js';
import { Drops } from './vann.js';
import { Figure } from '../monstre/figur.js';
import { aim } from '../monstre/kropp.js';
import { Fright } from '../monstre/stemme.js';

// Når ting skjer. Tallene er fra den lange utgaven, og denne begynner ved FROM.
const [FROM, SCAN, SCANNED, SHOW, RUNS, GONE, PLAN, CRAWLS, DIMS, ARM, TEST, BURN, TURN, END] = [10.8, 11.0, 14.2, 14.6, 15.4, 17.3, 18.6, 21.2, 23.6, 24.2, 25.6, 26.4, 27.7, 29.7];
export const LOSES = PLAN + 2 - FROM; // da er beina borte på hologrammet
export const WORK = END - FROM; // sekunder til det blir svart. Laseren går langs benken, svinger inn mot leggen, og så blir det svart rett før den er framme
const TOP = -0.612;      // så høyt ligger benken
// Veien laseren brenner: langs kanten av benken, og så rett inn mot leggen.
const PATH = [[0.4, -1.7], [0.39, -1.3], [0.275, -1.26]];
const HOLOGRAM = [-0.76, 0.0, -1.3];
const [ROUND, RUN, CRAWL] = [0.25, 3.6, 0.95]; // så langt fra midten løper den, og hvor fort den går rundt med og uten bein, i radianer i sekundet
const MOUNT = [0.62, 1.7, -1.25]; // der laseren henger i taket

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const [a, b, c] = [V(), V(), V()];
const UP = V(0, 1, 0);
const NOTHING = V(0, 0, 0);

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
  // motor er hvor sterkt laseren går, fra 0 til 1.
  constructor(group, game, uniforms, { onCut = () => {} } = {}) {
    Object.assign(this, { group, game, onCut, room: uniforms });
    this.time = FROM;
    this.motor = 0;
    this.fright = new Fright(game.context);
    this.cues = [
      [SCAN - 0.1, 'skann'], [SHOW, 'holo'], [PLAN, 'varsel'], [CRAWLS + 0.2, 'gisp'], [CRAWLS + 0.9, 'mumle', 0.4, -0.1, 0.8],
      [ARM, 'servo'], [TEST - 0.9, 'lad', 0.4, 0.3, 0.8], [BURN, 'spenn'],
    ];
    this.parts = [];
    this.scan();
    this.laser();
    this.sparks = new Drops(group, 150, [3, 1.3, 0.4], { lit: { value: 1 }, size: 0.009 });
    this.fumes();
    this.glows = { uShow: { value: 0 } };
    this.ghostly = { uShow: { value: 0 }, uLegs: { value: 1 }, uWarn: { value: 0 }, uTime: uniforms.uTime ?? { value: 0 } };
  }

  add(geometry, material, parent = this.group) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    parent.add(mesh);
    this.parts.push(mesh);
    return mesh;
  }

  // Du, slik de ser deg. file er figuren av apen.
  project(file) {
    const holo = this.holo = new Figure(file, { at: () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, { own: true });
    this.legs = [];
    for (const m of holo.meshes) {
      const [leg, stump] = [m.name.startsWith('Bein'), m.name.startsWith('Stubber')];
      m.material = ghost(this.ghostly, leg);
      m.visible = !stump; // stubbene hang bak som to små bein når det krabbet
      m.renderOrder = 4;
      if (leg) this.legs.push(m);
    }
    holo.root.scale.setScalar(0.5);
    holo.root.position.set(...HOLOGRAM);
    holo.root.visible = false;
    holo.play('Stå', { fade: 0 });
    this.group.add(holo.root);
    // Det som jager deg der inne: en liten, rund kropp med mange bein og åpen kjeft.
    this.hunts = { uShow: { value: 0 }, uLegs: { value: 1 }, uWarn: { value: 1 }, uTime: this.ghostly.uTime };
    const limbs = [0, 1, 2, 3, 4, 5].flatMap((i) => {
      const [side, along] = [i % 2 ? 1 : -1, (Math.floor(i / 2) - 1) * 0.05];
      return [new THREE.CylinderGeometry(0.008, 0.011, 0.1, 6).rotateZ(-side * 1.0).translate(side * 0.085, 0.125, along), new THREE.CylinderGeometry(0.002, 0.008, 0.13, 6).rotateZ(side * 0.3).translate(side * 0.145, 0.065, along * 1.5)];
    });
    const jaws = [-1, 1].flatMap((k) => [0, 1, 2, 3].map((i) => new THREE.ConeGeometry(0.008, 0.03, 5).rotateX(k > 0 ? 0 : Math.PI).translate((i - 1.5) * 0.022, 0.105 - k * 0.028, 0.085)));
    this.hunter = this.add(mergeGeometries([new THREE.SphereGeometry(0.075, 18, 12, Math.PI * 0.75, Math.PI * 1.5).scale(1, 0.8, 1.15).translate(0, 0.11, 0), ...limbs, ...jaws].map((g) => (g.index ? g.toNonIndexed() : g))), ghost(this.hunts, true));
    this.hunter.scale.setScalar(1.5);
    this.hunter.renderOrder = 4;
    // Lyset det står i kommer fra en skive på bordet.
    this.plate = this.add(new THREE.CylinderGeometry(0.17, 0.03, 0.42, 28, 1, true).translate(0, 0.21, 0), shader({ uShow: this.glows.uShow }, `uniform float uShow; void main() {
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
      if (name === 'gisp') this.game.sound.beyond('publikum-gisp', [this.game.head.x, this.game.head.y + 1, this.game.head.z - 4], { level: 0.3, dull: 900 });
      else if (name === 'hvisk') this.game.sound.once('hvisking');
      else if (how.length) this.fright.play(name, ...how);
      else this.game.sound.once(name);
    }
    this.scanning(t);
    this.burning(delta, t);
    this.showing(delta, t);
    if (t < END) return;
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

  // Hologrammet av deg er en liten forestilling. Med bein løper du fra det som jager deg og hopper ut av bildet, og de som ser på, mister interessen.
  // Så blinker beina og blir borte. Nå må du dra deg fram med armene, med det rett bak deg, og da lener de seg inn mot glasset. Ingen sier hvorfor.
  showing(delta, t) {
    const { holo, ghostly } = this;
    if (!holo) return;
    // Når laseren kommer, er det bare den. Hologrammet er sluknet, ellers vet man ikke hvor man skal se (Peder 31.12.2026).
    const left = 1 - smooth(t, DIMS, DIMS + 0.5);
    const shiver = 0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 7);
    const warn = t > PLAN && t < PLAN + 1.2 ? 0.5 + 0.5 * Math.sin((t - PLAN) * 10) : smooth(t, PLAN + 1.1, PLAN + 1.3);
    this.glows.uShow.value = smooth(t, SHOW, SHOW + 0.9) * left * shiver; // skiva
    ghostly.uShow.value = (t < PLAN - 0.6 ? smooth(t, SHOW, SHOW + 0.9) * (1 - smooth(t, GONE - 0.1, GONE + 0.35)) : smooth(t, PLAN - 0.6, PLAN - 0.1)) * left * shiver;
    ghostly.uWarn.value = warn;
    ghostly.uLegs.value = 1 - smooth(t, PLAN + 1.2, PLAN + 2.4);
    const [runs, crawls] = [t > RUNS && t < PLAN - 0.6, t > CRAWLS];
    // Det som jager: langt bak når du løper, og helt innpå når du krabber.
    this.hunts.uShow.value = (runs ? smooth(t, RUNS, RUNS + 0.3) * (1 - smooth(t, GONE + 0.3, GONE + 0.9)) : 0.9 * smooth(t, CRAWLS, CRAWLS + 0.5)) * left * shiver;
    if (runs) this.race(delta, RUN * (t - RUNS), { behind: 2.1 + 0.4 * (t - RUNS), leap: smooth(t, GONE - 0.35, GONE + 0.35) });
    else if (crawls) this.race(delta, CRAWL * (t - CRAWLS), { behind: 1.25 + 0.22 * Math.sin(t * 2.3), crawl: true });
    else this.turn(delta);
  }

  // Hvor spente de bak glasset er, fra 0 til 1.
  get interest() {
    const { time: t } = this;
    return 0.5 * smooth(t, FROM, SHOW + 1) - 0.5 * smooth(t, GONE, GONE + 0.9) + 0.35 * smooth(t, PLAN, PLAN + 1.2) + 0.65 * smooth(t, CRAWLS, CRAWLS + 1.1);
  }

  // Etterpå står det der fortsatt, slik du er nå, og blir jaget.
  after(delta, show) {
    const { holo, ghostly } = this;
    if (!holo) return;
    this.lap = (this.lap ?? 0) + delta;
    ghostly.uShow.value = this.glows.uShow.value = show;
    this.hunts.uShow.value = 0.9 * show;
    ghostly.uWarn.value = ghostly.uLegs.value = 0;
    this.race(delta, CRAWL * this.lap, { behind: 1.25 + 0.22 * Math.sin(this.lap * 2.3), crawl: true });
  }

  see() {
    const { holo, ghostly } = this;
    holo.root.visible = ghostly.uShow.value > 0.01;
    this.plate.visible = this.glows.uShow.value > 0.01;
    this.hunter.visible = this.hunts.uShow.value > 0.01;
    for (const m of this.legs) m.visible = ghostly.uLegs.value > 0.01;
    holo.spot ??= V();
  }

  // Rundt og rundt på skiva. far er hvor langt du er kommet, og behind hvor langt bak det som jager er, i radianer.
  race(delta, far, { behind, leap = 0, crawl = false }) {
    const { holo, hunter } = this;
    this.see();
    const on = (o, angle, wide = ROUND) => {
      o.position.set(HOLOGRAM[0] + wide * Math.sin(angle), HOLOGRAM[1], HOLOGRAM[2] + wide * Math.cos(angle));
      o.rotation.set(0, angle + Math.PI / 2, 0, 'YXZ');
    };
    on(holo.root, far, ROUND + 0.35 * leap);
    holo.root.position.y += 0.5 * leap;
    on(hunter, far - behind);
    hunter.position.y += 0.018 * Math.abs(Math.sin(far * 9));
    hunter.rotation.z = 0.12 * Math.sin(far * 9);
    if (!crawl) {
      if (!this.running) { this.running = true; holo.play('Løp', { speed: 1.5, fade: 0.1 }); }
      holo.update(delta, holo.spot);
      return;
    }
    if (this.running) { this.running = false; holo.play('Stå', { fade: 0 }); }
    const pull = far * 6;
    holo.root.rotation.x = 1.2; // på magen
    holo.root.position.y += 0.07 + 0.012 * Math.sin(2 * pull);
    holo.root.rotation.z = 0.1 * Math.sin(pull);
    holo.update(delta, holo.spot);
    holo.root.updateWorldMatrix(true, true);
    const way = (x, y, z) => b.set(x, y, z).normalize().transformDirection(holo.root.matrixWorld).clone();
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const k = Math.sin(pull + (s > 0 ? 0 : Math.PI));
      if (!holo.bones[`Overarm${side}`]) continue;
      aim(holo.bones[`Overarm${side}`], way(0.55 * s, 0.35 + 0.75 * k, 0.5));
      aim(holo.bones[`Underarm${side}`], way(0.1 * s, 0.55 + 0.45 * k, 0.75));
      aim(holo.bones[`Hånd${side}`], way(0, 1, 0.35));
      holo.bones[`Lår${side}`]?.scale.setScalar(0.01); // ingenting henger igjen bak
    }
    if (holo.bones.Hode) aim(holo.bones.Hode, way(0, 0.55, -0.8));
  }

  turn(delta) {
    const { holo } = this;
    if (this.running) { this.running = false; holo.play('Stå', { fade: 0 }); }
    this.see();
    holo.root.position.set(...HOLOGRAM);
    holo.root.rotation.set(0, holo.root.rotation.y + delta * 0.7, 0, 'YXZ');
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
    const going = this.lengths[0] * smooth(t, BURN, TURN) + this.lengths[1] * THREE.MathUtils.clamp((t - TURN) / (END - TURN), 0, 1);
    const target = this.along(going, V());
    if (t < TEST) target.x += 0.05 * Math.sin(Math.floor(t * 3) * 2.1) * (1 - smooth(t, TEST - 0.6, TEST - 0.1));
    const pulse = t > TEST && t < TEST + 0.25 ? 1 : 0;
    this.motor = Math.max(pulse, smooth(t, BURN, BURN + 0.25));
    this.beamed.uOn.value = Math.max(this.motor, 0.35 * smooth(t, TEST - 0.9, TEST));
    this.done.value = this.motor > 0 || t > TEST ? going : 0;
    this.trail.visible = t > TEST;
    const on = this.beam.visible = this.spot.visible = this.motor > 0.01;
    const head = V(target.x + mix(0.18, 0.1, smooth(t, BURN, TURN)), mix(1.35, 0.12, down), target.z + 0.02);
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

  // Du lukker øynene: 1 når det er helt svart.
  get covered() { return smooth(this.time, END - 0.6, END - 0.15); }

  // Alt som hører til forsøket blir borte i mørket. Bare hologrammet blir stående.
  hide() {
    this.motor = this.room.uHot.value = this.room.uScanned.value = 0;
    this.beamed.uOn.value = 0;
    this.sparks.clear();
    this.sparks.fly(0);
    this.smoke.visible = false;
    for (const m of [this.gantry, this.sheet, this.beam, this.spot, this.trail]) m.visible = false;
  }

  stop() {
    this.gone = true;
    this.fright.hush();
    this.holo?.dispose();
  }
}
