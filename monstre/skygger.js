// De enorme skyggene på romskipet. Lyset er på, illusjonen er borte, og over veggene står de og ser ned på deg.
// De er nesten helt svarte, bare med lys nedenfra og to glør til øyne. Hendene suser ned der du går.
//
// Hver hånd viser hvor den lander: skyggen vokser på gulvet, og du hører den komme. Én følger deg, og stopper før den slår.
// Den andre slår ned foran deg, litt til siden for dit du går. De treffer aldri på likt.
import * as THREE from 'three';
import { shared } from '../verden/flater.js';
import { Figure } from './figur.js';
import { layArm } from './kjemper.js';
import { Voice } from './stemme.js';

const SIZE = 13;          // hvor mange ganger større de er enn i Blender. Da er de over 30 meter høye
const FACE = 3.3;         // og ansiktet når det har tatt deg
const FAR = [23, 31];     // så langt unna deg står den første og den andre, så du ser hele skikkelsen over veggene
const TURN = [0.5, -0.45]; // og så mye til siden for der veien går, i radianer
const BASE = 9;           // så høyt over gulvet er midten av kroppen
const DEEP = 36;          // så langt ned synker de når de flytter seg
const MOVE = 3.8;         // sekunder det tar
const JOINTS = 10;
const ARM = 2.6;          // hvor tykk armen er
const SHOULDER = [0.72, 0.25, 0.10];
const PALM = 0.85;        // så høyt over gulvet ligger håndflaten når hånden hviler. Fingrene ligger utover, aldri ned i gulvet
const WRIST = [0.8, 2.4]; // håndleddet er så langt ute på armen, og så langt bak midten av hånden når den ligger
const OVER = 1.1;         // midten av hånden ligger over stedet den slo, og fingrene så langt forbi
const HIGH = 13;          // skulderen er aldri lavere enn dette, så armen ikke dras ned gjennom gulvet når kroppen synker
const GRASP = 0.85;       // er du så nær midten av hånden når den slår ned, har den deg
const HAND = 1.1;         // så nær må bladet komme
const TIMES = { sikte: 2.3, slag: 0.32, ligger: 0.85, tilbake: 1.3, vekk: 0.8 };
const REST = [2.0, 3.8];
const APART = 1.4;        // sekunder mellom to nedslag, minst
const FIRST = 20;         // så lenge får du gå i fred når du kommer til skipet
const AGAIN = 14;         // og når du begynner på nytt etter at noe har tatt deg
const SETTLE = 7;         // de begynner ikke før du har kommet deg så langt fra der du startet, i meter
const HEADS = 5;          // og da får du minst så mange sekunder til
const KIND = { sight: 0.18, rest: 0.6, most: 3 }; // for hver gang en hånd har tatt deg, sikter de litt lenger og hviler mer, opp til most ganger
const LESSONS = 2;        // de første slagene bommer med vilje, så du ser hva skyggen betyr før det gjelder
const GONE = 9;           // så lenge lar de deg være når du har slått hendene vekk tre ganger

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const [a, b, c, e] = Array.from({ length: 4 }, () => new THREE.Vector3());
const r = new THREE.Quaternion();

// Svart figur med lys nedenfra. glow er for øynene.
export function shade(uniforms, { glow = 0, near = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uNoise: shared.uNoise, uFine: shared.uFine, uGlow: { value: glow }, uNear: { value: near }, uLit: uniforms.uLit ?? { value: 0 } },
    vertexShader: `#include <skinning_pars_vertex>
      varying vec3 vN, vW, vO;
      void main() {
        vO = position;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * objectNormal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform float uTime, uGlow, uNear, uFloor, uFine, uLit; uniform sampler2D uNoise; varying vec3 vN, vW, vO;
      void main() {
        vec3 n = normalize(vN), v = cameraPosition - vW; float far = length(v); v /= far;
        float high = max(0.0, vW.y - uFloor);
        // Hendene er helt nær deg. Da må huden ha folder og årer som tar lyset. Det som er finere enn skjermen, flates ut.
        float skin = uNear * uFine * smoothstep(16.0, 5.0, far), worn = 1.0;
        if (skin > 0.01) {
          vec2 s1 = vO.xy + vO.z * vec2(0.71, 0.62), s2 = vO.zy - vO.x * vec2(0.66, 0.74);
          float folds = texture2D(uNoise, s1 * vec2(0.9, 2.3)).r + texture2D(uNoise, s2 * vec2(1.0, 2.1)).g;
          float pores = texture2D(uNoise, s1 * 5.0).g + texture2D(uNoise, s2 * 4.6).b;
          float crease = abs(folds - 1.0), fine = fwidth(folds), grit = fwidth(pores);
          float line = smoothstep(0.0, 0.17 + 3.0 * fine, crease);
          float high = 0.06 * 0.17 / (0.17 + 3.0 * fine) * line + 0.05 * folds + 0.012 * pores / (1.0 + 400.0 * grit * grit);
          vec3 px = dFdx(vW), py = dFdy(vW), r1 = cross(py, n), r2 = cross(n, px);
          float det = dot(px, r1);
          vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) / max(abs(det), 1e-9);
          n = normalize(n - skin * slope / (1.0 + 0.7 * length(slope)));
          worn = mix(1.0, (0.45 + 0.55 * line) * (0.55 + 0.45 * pores), skin);
        }
        // Lyset fra gangene under når bare den nederste delen.
        float under = max(0.0, 0.25 - n.y) * exp(-high * mix(0.07, 0.30, uNear));
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 c = vec3(0.0006, 0.0008, 0.001) + mix(vec3(0.014, 0.019, 0.021), vec3(0.030, 0.038, 0.040), uNear) * under + vec3(0.007, 0.010, 0.011) * rim;
        c += vec3(0.022, 0.001, 0.001) * under * (0.5 + 0.5 * sin(uTime * 1.9));
        c += uNear * vec3(0.030, 0.029, 0.026) * max(dot(n, v), 0.0) / (1.0 + 0.10 * far * far);
        c *= worn;
        c += skin * vec3(0.05, 0.055, 0.055) * pow(max(dot(reflect(-v, n), normalize(vec3(0.2, -0.7, 0.3))), 0.0), 12.0); // fuktig hud speiler lampene i gangen
        // I studiohallen på romskipet henger det lamper rett over dem, og da er de ikke lenger bare skygger (Peder 31.12.2026).
        if (uLit > 0.0) {
          vec2 a1 = vO.xy + vO.z * vec2(0.71, 0.62);
          float mottle = texture2D(uNoise, a1 * 0.45).g, wrinkles = abs(texture2D(uNoise, a1 * vec2(0.5, 1.5)).r * 2.0 - 1.0);
          vec3 hide = mix(vec3(0.055, 0.062, 0.085), vec3(0.15, 0.085, 0.10), smoothstep(0.3, 0.7, mottle)) * (0.3 + 0.7 * smoothstep(0.0, 0.22, wrinkles));
          float lamps = 0.3 + 1.0 * max(n.y, 0.0) + 0.55 * max(dot(n, normalize(vec3(0.5, 0.25, 0.6))), 0.0);
          c += uLit * (0.68 * hide * lamps * (0.35 + 0.65 * worn) + vec3(0.07, 0.1, 0.13) * rim);
        }
        c += uGlow * vec3(1.0, 0.20, 0.03) * (0.75 + 0.25 * sin(uTime * 0.7));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Et svakt skinn av tåke bak dem, så de svarte formene synes mot det svarte.
export function mist() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uShow, uTime; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p * vec2(1.0, 1.0));
        float drift = 0.85 + 0.15 * sin(p.x * 4.0 + uTime * 0.23) * sin(p.y * 3.0 - uTime * 0.17);
        float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) / 255.0;
        gl_FragColor = vec4((vec3(0.062, 0.090, 0.098) + vec3(0.045, 0.0, 0.0) * (0.5 + 0.5 * sin(uTime * 1.9))) * pow(max(1.0 - r, 0.0), 1.7) * 1.25 * drift * (0.62 + 0.38 * sin(p.x * 7.0 + 2.0 * sin(p.y * 5.0 + uTime * 0.11)) * sin(p.y * 6.0 + 1.7 * sin(p.x * 4.0 - uTime * 0.09))) * uShow + dither * smoothstep(1.0, 0.5, r) * uShow, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// Skyggen av hånden på gulvet, med en tynn, rød rand. uHit er støvet som går utover når den har slått ned.
function spot(geometry, wall) {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 }, uHit: { value: 1 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: wall ? `uniform float uShow, uTime; varying vec2 vUv;
      void main() { float k = (1.0 - vUv.y) * (1.0 - vUv.y) * uShow; gl_FragColor = vec4(vec3(0.032, 0.001, 0.0) * k * (0.7 + 0.3 * sin(vUv.x * 50.0 + uTime * 3.0)), 0.25 * k); 
        #include <colorspace_fragment>
      }` : `uniform float uShow, uHit; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p) * 2.0; float at = atan(p.y, p.x);
        float edge = 1.0 + 0.10 * sin(at * 5.0) + 0.05 * sin(at * 11.0 + 2.0);
        float dark = smoothstep(edge, edge * 0.45, r) * 0.9 * uShow;
        float rim = smoothstep(0.10, 0.0, abs(r - edge)) * uShow;
        float dust = smoothstep(0.25, 0.0, abs(r - 0.6 - 1.3 * uHit)) * (1.0 - uHit) * (0.6 + 0.4 * sin(at * 17.0 + r * 9.0));
        gl_FragColor = vec4(vec3(0.11, 0.004, 0.001) * rim + vec3(0.09, 0.10, 0.10) * dust, max(dark, 0.6 * dust));
        #include <colorspace_fragment>
      }`,
  }));
  if (!wall) { mesh.material.polygonOffset = true; mesh.material.polygonOffsetFactor = -3; }
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

export class Shadows {
  // path() gir veien til poden som { x, z }, med to meter mellom. onHit(hvor nær) kalles når en hånd slår ned, og onAim() når en begynner å sikte.
  constructor(file, armFile, light, bane, sound, context, { path = () => [], onHit = () => {}, onAim = () => {} } = {}) {
    Object.assign(this, { bane, path, onHit, onAim });
    this.kind = { size: FACE };
    this.sunk = 0;
    this.group = new THREE.Group();
    // Ansiktet som tar deg. Det er skjult til da.
    this.figure = new Figure(file, light, { own: true, wet: 1.4 });
    this.root = this.figure.root;
    this.group.add(this.root);
    this.uniforms = { uTime: { value: 0 }, uFloor: { value: 0 }, uLit: { value: 0 } };
    const [dark, tooth, ember, hand] = [shade(this.uniforms), shade(this.uniforms), shade(this.uniforms, { glow: 0.9 }), shade(this.uniforms, { near: 1 })];
    this.materials = [dark, tooth, ember, hand];
    const dress = (figure, pick) => { for (const m of figure.meshes) { m.material.dispose(); m.material = pick(m); } };
    this.bodies = FAR.map(() => {
      const figure = new Figure(file, light, { own: true });
      dress(figure, (m) => (m.name.startsWith('Øyne') ? ember : m.name.startsWith('Tenner') ? tooth : dark));
      figure.root.scale.setScalar(SIZE);
      const back = mist();
      this.group.add(figure.root, back);
      return { figure, back, there: 0, spot: null, want: null };
    });
    this.arms = [0, 1].map((i) => {
      const figure = new Figure(armFile, light, { own: true });
      dress(figure, () => hand);
      const joints = Array.from({ length: JOINTS }, (_, k) => figure.bones[`Ledd${k}`]);
      for (const j of joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      const claws = Object.values(figure.bones).filter((o) => o.name.startsWith('Klo'));
      const disc = spot(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), false);
      const ring = spot(new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, true), true);
      this.group.add(figure.root, disc, ring);
      return { side: i ? 1 : -1, figure, joints, claws, straight: claws.map((o) => o.quaternion.clone()), disc, ring, hand: new THREE.Vector3(0, 12, 0), target: new THREE.Vector3(), curl: 0, state: 'venter', clock: 0, wait: 2 + 2 * i };
    });
    this.voice = new Voice(context, bane, sound, 0.5);
    this.voice.panner.refDistance = 6;
    this.reset();
  }

  shape() { this.root.scale.setScalar(FACE); }

  reset() {
    this.time ??= 0;
    this.root.visible = false;
    this.shape();
    this.root.rotation.set(0, 0, 0);
    this.blocks = 0;
    this.gone = this.met ? AGAIN : FIRST;
    this.from = null;
    this.met = false; // du har ikke sett en hånd siden du kom
    this.last = -9;
    this.pathAt = 0;
    for (const o of this.bodies) { o.there = 0; o.spot = null; o.figure.root.visible = o.back.visible = false; }
    this.arms.forEach((o, i) => { this.go(o, 'venter'); o.wait = 2 + 2 * i; o.lost = true; o.figure.root.visible = o.disc.visible = o.ring.visible = false; });
  }

  // Svarer «tatt» når en hånd har deg, og «slått» når sverdet traff.
  update(delta, { head, look, floor, danger, hidden, sword }) {
    this.time += delta;
    this.step = delta;
    for (const o of this.palms ?? []) o.hide();
    this.gone -= delta;
    // Den som står og ser seg rundt der banen begynner, får være i fred. Blir du flyttet, begynner det på nytt.
    if (!this.from || Math.hypot(head.x - this.was.x, head.z - this.was.z) > 3) this.from = { x: head.x, z: head.z, left: false };
    this.was = { x: head.x, z: head.z };
    this.from.left ||= Math.hypot(head.x - this.from.x, head.z - this.from.z) > SETTLE;
    if (!this.from.left) this.gone = Math.max(this.gone, HEADS);
    this.uniforms.uTime.value = this.time;
    this.uniforms.uFloor.value = floor;
    const path = this.path();
    this.follow(path, head);
    this.bodies.forEach((o, i) => this.stand(delta, o, i, path, head, floor));
    let out = null;
    const calm = hidden || this.gone > 0;
    for (const arm of this.arms) out = this.strike(delta, arm, { head, look, floor, danger, calm, sword }) ?? out;
    this.voice.update((this.loud ?? this.arms[0]).hand, head, { present: false, chasing: false });
    return out;
  }

  get mercy() { return Math.min(KIND.most, this.taken ?? 0); }

  // Hvor på veien er du?
  follow(path, head) {
    if (!path.length) return;
    let best = Infinity;
    path.forEach((p, i) => { const d = Math.hypot(p.x - head.x, p.z - head.z); if (d < best) { best = d; this.pathAt = i; } });
  }

  // Kroppene står langt foran deg, på hver sin side av veien. Når du nærmer deg eller snur, synker de og kommer opp et annet sted.
  stand(delta, o, i, path, head, floor) {
    const { figure, back } = o;
    let want = o.spot;
    const next = path[Math.min(path.length - 1, this.pathAt + 5)];
    const way = next && Math.hypot(next.x - head.x, next.z - head.z) > 1.5 ? Math.atan2(next.x - head.x, next.z - head.z) : this.way ?? Math.PI;
    this.way = way;
    const off = o.spot && Math.atan2(o.spot.x - head.x, o.spot.z - head.z) - way;
    const far = o.spot && Math.hypot(o.spot.x - head.x, o.spot.z - head.z);
    if (!o.spot || far < 13 || far > 44 || Math.cos(off) < 0.1) {
      want = o.want ?? { x: head.x + Math.sin(way + TURN[i]) * FAR[i], z: head.z + Math.cos(way + TURN[i]) * FAR[i] };
    }
    if (want !== o.spot) {
      o.want = want;
      o.there -= delta / MOVE;
      if (o.there <= 0) {
        o.spot = want;
        o.want = null;
        o.there = 0;
        this.loud = { hand: new THREE.Vector3(mix(head.x, want.x, 0.5), 8, mix(head.z, want.z, 0.5)) };
        this.voice.update(this.loud.hand, head, { present: false, chasing: false });
        this.voice.once('uhyre', 0.8, undefined, i ? 0.45 : 0.55);
      }
    } else o.there = Math.min(1, o.there + delta / MOVE);
    if (!o.spot) return;
    const gone = DEEP * (1 - smooth(o.there, 0, 1));
    const { root } = figure;
    root.visible = back.visible = !this.indoors; // under tak ser man bare armene
    const turn = Math.atan2(head.x - o.spot.x, head.z - o.spot.z);
    o.turn = o.turn === undefined || o.there < 0.05 ? turn : o.turn + Math.atan2(Math.sin(turn - o.turn), Math.cos(turn - o.turn)) * Math.min(1, delta * 1.2);
    const sway = Math.sin(this.time * 0.5 + i * 2);
    root.position.set(o.spot.x, floor + BASE - gone + 0.35 * sway, o.spot.z);
    root.rotation.set(0.42 + 0.05 * sway, o.turn, 0.04 * Math.sin(this.time * 0.37 + i), 'YXZ');
    root.scale.setScalar(SIZE);
    figure.play('Stå', { speed: 0.35 });
    figure.move(delta);
    root.updateMatrixWorld(true);
    // Tåka står bak, sett fra deg.
    a.set(o.spot.x - head.x, 0, o.spot.z - head.z).normalize();
    back.position.set(o.spot.x + a.x * 9, floor + 17, o.spot.z + a.z * 9);
    back.scale.set(62, 58, 1);
    back.lookAt(head.x, floor + 17, head.z);
    back.material.uniforms.uShow.value = smooth(o.there, 0.1, 1);
    back.material.uniforms.uTime.value = this.time;
  }

  go(arm, state) {
    arm.state = state;
    arm.clock = 0;
    if (state !== 'sikte' && state !== 'slag') arm.ring.visible = false;
  }

  strike(delta, arm, { head, look, floor, danger, calm, sword }) {
    arm.clock += delta;
    const { hand, target, disc, ring } = arm;
    // Den kroppen som er kommet opp og står nærmest, eier hånden.
    const owner = this.bodies.filter((o) => o.there > 0.9).sort((x, y) => Math.hypot(x.spot.x - head.x, x.spot.z - head.z) - Math.hypot(y.spot.x - head.x, y.spot.z - head.z))[0];
    if (owner) arm.owner = owner;
    if (!arm.owner?.spot) return null;
    const t = arm.clock;
    let done = null;
    let curl = 0.25 + 0.15 * Math.sin(this.time * 1.1 + arm.side);
    const { root } = arm.owner.figure;
    const from = b.set(arm.side * SHOULDER[0], SHOULDER[1], SHOULDER[2]).applyMatrix4(root.matrixWorld);
    from.y = Math.max(from.y, floor + HIGH);
    if (this.indoors) { // armene kommer rett ned gjennom taket, og aldri gjennom en vegg
      const spot = (arm === this.arms[0] ? this.grip : this.grip2)?.at ?? head;
      from.set(spot.x + 1.1 * arm.side, this.indoors, spot.z + 0.8);
    }
    // Skifter hånden eier, flytter skulderen seg dit i ro og mak, oppe i mørket.
    arm.from = arm.from && !arm.lost ? arm.from.lerp(from, 1 - Math.exp(-delta * 3)) : from.clone();
    if (this.grip) { const grip = arm === this.arms[0] ? this.grip : this.grip2; if (grip) return this.clasp(delta, arm, grip); if (this.indoors) return null; }
    let flat = 0;
    const hang = a.set(mix(from.x, head.x, 0.72), floor + 9 + 0.5 * Math.sin(this.time * 0.8 + arm.side * 2) + HIGH * (1 - smooth(arm.owner.there, 0, 1)), mix(from.z, head.z, 0.72));
    // Etter en ny start begynner hånden hos eieren, og ikke der den tok deg.
    if (arm.lost) { hand.copy(hang); arm.lost = false; }
    if (arm.state === 'venter') {
      hand.lerp(hang, 1 - Math.exp(-delta * 1.8));
      arm.wait -= delta;
      const other = this.arms.find((o) => o !== arm);
      if (arm.wait <= 0 && owner && !calm && this.time - this.last > APART && other.state !== 'slag') {
        this.last = this.time;
        this.aim(arm, other, { head, look, floor });
      }
    } else if (arm.state === 'sikte') {
      const k = t / (TIMES.sikte * (1 - 0.15 * danger) * (1 + KIND.sight * this.mercy));
      if (arm.follows && k < 0.5) target.set(head.x, floor, head.z);
      // Hånden løfter seg over stedet, og skyggen blir mindre og mørkere.
      hand.lerp(c.copy(target).setY(floor + 8.5 + 1.5 * smooth(k, 0.6, 1)), 1 - Math.exp(-delta * 4));
      curl = -0.5;
      this.warn(arm, floor, smooth(k, 0, 0.35), mix(4.6, 2.5, smooth(k, 0, 1)));
      if (k >= 1) {
        this.go(arm, 'slag');
        this.sound(arm, head, 'sveip', 1, 0.8);
        arm.start = hand.clone();
      }
    } else if (arm.state === 'slag') {
      const k = Math.min(1, t / TIMES.slag);
      hand.lerpVectors(arm.start, c.copy(target).setY(floor + PALM), k * k);
      curl = -0.1;
      flat = k;
      this.warn(arm, floor, 1, 2.5);
      if (this.touched(arm, sword)) return this.block(arm, head);
      if (k >= 1) {
        this.go(arm, 'ligger');
        arm.hit = 0;
        const near = Math.hypot(hand.x - head.x, hand.z - head.z);
        this.sound(arm, head, 'nedslag', 1, 1);
        this.onHit(1 - smooth(near, 1, 9));
        if (near < GRASP && head.y < floor + 2.2 && !arm.lesson) { done = 'tatt'; this.taken = (this.taken ?? 0) + 1; }
      }
    } else if (arm.state === 'ligger') {
      curl = 0.12;
      flat = 1;
      if (this.touched(arm, sword)) return this.block(arm, head);
      if (t > TIMES.ligger) this.go(arm, 'tilbake');
    } else {
      if (arm.state === 'holder') this.go(arm, 'vekk');
      hand.lerp(hang, 1 - Math.exp(-delta * (arm.state === 'vekk' ? 5 : 2)));
      if (t > TIMES[arm.state]) {
        this.go(arm, 'venter');
        arm.wait = mix(...REST, Math.random()) * (1 - 0.35 * danger) * (1 + KIND.rest * this.mercy);
      }
    }
    if (arm.hit !== undefined && arm.hit < 1) {
      arm.hit = Math.min(1, arm.hit + delta * 1.4);
      disc.visible = true;
      disc.scale.setScalar(5.2);
      disc.material.uniforms.uHit.value = arm.hit;
      disc.material.uniforms.uShow.value = arm.state === 'ligger' ? 0.8 : 0;
      disc.position.copy(target).setY(floor + 0.03);
    } else if (arm.state !== 'sikte' && arm.state !== 'slag') disc.visible = false;
    arm.curl = mix(arm.curl, curl, Math.min(1, delta * (arm.state === 'ligger' ? 14 : 6)));
    arm.flat = arm.state === 'slag' || arm.state === 'ligger' ? flat : (arm.flat ?? 0) * Math.exp(-delta * 3.5);
    this.bend(arm, arm.from);
    ring.material.uniforms.uTime.value = this.time;
    return done;
  }

  // En hånd som henter en venn, styrt av jakten.js: først skyggen på gulvet, så griper den og holder. grip er { at, spot, floor, shadow, holds, curl }.
  clasp(delta, arm, { at, spot, floor, shadow, holds, curl }) {
    if (arm.state !== 'holder') { this.go(arm, 'holder'); arm.hit = undefined; }
    const goal = holds ? c.copy(at) : c.copy(spot).setY(floor + 7.5 - 3 * shadow);
    arm.hand.lerp(goal, 1 - Math.exp(-delta * (holds ? 16 : 3.5)));
    arm.target.copy(spot);
    this.warn(arm, floor, shadow, mix(4.4, 2.4, shadow));
    arm.curl = mix(arm.curl, curl, Math.min(1, delta * 12));
    arm.flat = (arm.flat ?? 0) * Math.exp(-delta * 6);
    this.bend(arm, arm.from);
    return null;
  }

  // Annenhver gang følger skyggen deg. Ellers kommer hånden ned foran deg, litt til siden for dit du går.
  aim(arm, other, { head, look, floor }) {
    this.count = (this.count ?? 0) + 1;
    arm.lesson = this.count <= LESSONS;
    arm.follows = !arm.lesson && this.count % 2 === 0 && !(other.state === 'sikte' && other.follows);
    if (!arm.follows) {
      // Går du rett fram, bommer den så vidt. Den som svinger inn i skyggen, må stoppe eller løpe.
      const side = (Math.random() < 0.5 ? -1 : 1) * 1.25;
      const flat = a.copy(look).setY(0).normalize();
      const far = 3.2 + 2 * Math.random();
      arm.target.set(head.x + flat.x * far - flat.z * side, floor, head.z + flat.z * far + flat.x * side);
    } else arm.target.set(head.x, floor, head.z);
    arm.hit = undefined;
    this.met = true;
    this.onAim();
    this.go(arm, 'sikte');
    this.sound(arm, head, 'uhyre', 0.7, 0.8 + 0.2 * Math.random());
  }

  sound(arm, head, name, volume, pitch) {
    this.loud = arm;
    this.voice.update(arm.hand, head, { present: false, chasing: false });
    this.voice.filter.frequency.setValueAtTime(18000, this.voice.context.currentTime); // ingen vegger mellom deg og det som er over
    this.voice.once(name, volume, undefined, pitch);
  }

  warn(arm, floor, show, wide) {
    const { disc, ring, target } = arm;
    disc.visible = ring.visible = show > 0.01;
    disc.material.uniforms.uShow.value = show;
    disc.material.uniforms.uHit.value = 1;
    disc.position.copy(target).setY(floor + 0.03);
    disc.scale.setScalar(wide * 2);
    ring.material.uniforms.uShow.value = show;
    ring.position.copy(target).setY(floor + 0.4);
    ring.scale.set(wide, 0.8, wide);
  }

  touched(arm, sword) {
    if (!sword) return false;
    return sword.touches(this, arm.hand, HAND) || sword.touches(this, a.setFromMatrixPosition(arm.joints[8].matrixWorld), HAND * 0.8);
  }

  block(arm, head) {
    this.sound(arm, head, 'slag', 1, 0.7);
    this.voice.once('hyl2', 0.8, undefined, 0.6);
    this.go(arm, 'vekk');
    arm.disc.visible = false;
    if (++this.blocks >= 3) { this.blocks = 0; this.gone = GONE; }
    return 'slått';
  }

  // Armen går i en høy bue fra skulderen og rett ned.
  bend(arm, from) {
    const { hand, joints, claws, straight, figure } = arm;
    const mine = this.indoors && this.palms?.[this.arms.indexOf(arm)];
    figure.root.visible = !mine;
    if (mine) { mine.show(from, hand, arm.curl, this.time, this.step ?? 0.016, arm.flat ?? 0); return; }
    const one = b.copy(from);
    const high = Math.max(from.y, hand.y) + 1.5;
    const two = new THREE.Vector3(mix(from.x, hand.x, 0.6), high + 3, mix(from.z, hand.z, 0.6));
    const three = new THREE.Vector3(mix(hand.x, from.x, 0.10), hand.y + 0.55 * (high - hand.y) + 1, mix(hand.z, from.z, 0.10));
    const curve = (t, end, out) => {
      const s = 1 - t;
      return out.set(0, 0, 0).addScaledVector(one, s * s * s).addScaledVector(two, 3 * s * s * t).addScaledVector(three, 3 * s * t * t).addScaledVector(end, t * t * t);
    };
    // Når hånden ligger, bøyer den seg i håndleddet, så håndflaten og fingrene ligger langs gulvet.
    const { flat } = arm;
    const way = new THREE.Vector3(hand.x - from.x, 0, hand.z - from.z).normalize();
    const tip = hand.clone().addScaledVector(way, -OVER);
    const wrist = tip.clone().addScaledVector(way, -WRIST[1]);
    wrist.y += 0.5;
    layArm(joints, (t, out) => {
      curve(t, hand, out);
      if (flat < 0.01) return out;
      const low = t < WRIST[0] ? curve(t / WRIST[0], wrist, new THREE.Vector3()) : new THREE.Vector3().lerpVectors(wrist, tip, (t - WRIST[0]) / (1 - WRIST[0]));
      return out.lerp(low, flat);
    }, ARM);
    claws.forEach((claw, i) => {
      claw.quaternion.copy(straight[i]).multiply(r.setFromAxisAngle(e.set(1, 0, 0), arm.curl * (claw.name.endsWith('1') ? 0.9 : 0.5)));
      claw.updateMatrix();
      claw.matrixWorld.multiplyMatrices(claw.parent.matrixWorld, claw.matrix);
    });
  }

  // Skyggene tar ikke lys fra rommet.
  light() {}

  dispose() {
    this.voice.stop();
    this.figure.dispose();
    for (const o of this.bodies) { o.figure.dispose(); o.back.geometry.dispose(); o.back.material.dispose(); }
    for (const o of this.arms) { o.figure.dispose(); for (const m of [o.disc, o.ring]) { m.geometry.dispose(); m.material.dispose(); } }
    for (const m of this.materials) m.dispose();
    this.group.removeFromParent();
  }
}
