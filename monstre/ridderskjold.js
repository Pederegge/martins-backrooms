// Skjoldet spilleren finner: et høyt ridderskjold med apeansikt, glorie og vinger, spent fast utenpå venstre underarm med to reimer.
// I brillene tar det imot bare når armen er løftet foran deg, og på skjermen når du holder knappen inne. Tar du imot for mye på rad, blir du slått ut av balanse selv.
// Løfter du armen foran deg i brillene, låser det seg i vakt: det retter seg opp der det sitter, vender utover og tar alt som kommer forfra til du senker armen.
// Det skal alltid sitte utenpå armen, og aldri gå gjennom den. Når du finner det, sitter det der med en gang og glimter. Det snur seg rolig, også når armen peker rett opp eller ned, eller når du vrir hånden.
// Slår du med det, mister fienden pusten et øyeblikk. I brillene slår du med armen. På skjermen holder du X inne og klikker.
// Løfter du det like før slaget kommer, er blokken perfekt, og den som slo, står åpen. Kuler spretter tilbake til den som skjøt.
// Hver blokk samler kraft, som lyser i tre steiner på baksiden. Er det fullt, blir neste slag med skjoldet en bølge som velter alle rundt deg.
// Løfter du det foran deg, blir det større, så du kan gjemme deg bak det, og det blir lite igjen når du senker armen. Det vokser mest nedover, så du fortsatt ser over kanten.
// Det første er lite og av tre. Med neste del får det beslag av jern, så blir det av stål, og til slutt av stål og gull med hellig lys.
// Lyset er kraften i det. Hvert slag tømmer det litt, og er det tomt, mister du balansen. Får det være i fred, lader det seg opp igjen.
// Formene lages i verktoy/lag_ridderskjold.py. Der er x langs armen, y opp og z ut fra den, og armen ligger bak skjoldet.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { loadFigure } from './figur.js';

const FILES = { tre: './figurer/ridderskjold-tre.glb', stål: './figurer/ridderskjold.glb' };
const SIZES = [0.62, 0.78, 0.9, 1]; // hvor stort det er for hver del. De to første er av tre
const MORE = 0.34;       // så mye større blir det når du gjemmer deg bak det, lagt til tallene over
const HINGE = 0.2;       // høyden på skjoldet som står stille når det vokser. Alt under går nedover
const SPRING = [260, 23]; // hvor fort det spretter ut, og hvor fort det roer seg
const HALF = 0.213;      // fra midten og ut til siden
const STRAP = 0.056;     // så tykk er armen reimene er laget til, i meter
const SMALL = 0.72;      // de av tre er tegnet mindre, med like store reimer
const PAD = 0.01;        // og så tykk er puta mellom armen og skjoldet
const BENT = 1.9;       // så mye rettes det ut
const AIR = 0.022;       // luft, så pelsen ikke stikker gjennom
const ALONG = 0.6;       // så langt fra albuen mot håndleddet midten av skjoldet sitter
const HOLDS = 2;         // så mange slag på rad tar det, og ett til for hver del du har funnet. Så mister du balansen
export const HOLY = 4;   // så mange deler til det er ferdig og lyser. Etter det blir det bare sterkere
const EACH = 2.4;        // sekunder uten slag før det tåler ett til
const TIRED = 3;       // så lenge er armen nede når det ble for mye
const SHARP = [0.55, 0.85]; // løfter du det så kort tid før slaget, er det perfekt, i sekunder. Det andre tallet er på easy
const LOWERED = 0.3;     // men det må ha vært nede så lenge først, så det ikke hjelper å vifte med det
export const FULL = 3;   // så mye kraft samler det. En vanlig blokk gir én, en perfekt gir to
const KEEPS = 25;        // så lenge holder det på kraften, i sekunder
const GLEAMS = 1.1;      // så lenge glimter det på armen når det er nytt, i sekunder
const FACES = 0.42;      // så rett mot den som slår må det vende
const COVER = 0.42;      // så langt fra linja mellom øynene dine og den kan midten være
const CATCH = 0.33;      // og så nær midten tar det kuler
const GUARD = { high: 0.52, low: 0.68, near: 0.75, close: 0.62, higher: 0.16, wait: 0.1, wide: 0.05, catch: 0.62, turns: 5 }; // vakten: hvor høyt armen må for å låse og slippe, og hvor fort den snur seg i radianer i sekundet
const TWIST = 0.25;      // så mye av vridningen i håndleddet følger det med på
const EASY = 7;          // så fort kan det snu seg rundt armen, i radianer i sekundet
const BASH = 2.1;        // så fort må skjoldet gå for å slå noen, i meter i sekundet
const FAR = 0.16;        // og så langt i samme retning
const AGAIN = 0.7;       // sekunder mellom hvert slag med det
const THRUST = 0.32;     // så lenge varer slaget på skjermen
export const REACH = 0.42; // så langt fra midten når slaget, i tillegg til hvor tykk fienden er

const [a, b, c, side, up, out] = Array.from({ length: 6 }, () => new THREE.Vector3());
const basis = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

const material = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  // Reimene og spennene strekkes så de går rundt armen din, uansett hvilken figur du er.
  vertexShader: `uniform float uFit, uGrow; attribute float strap; varying vec3 vN, vWorld, vOwn; varying vec2 vAt; varying float vStrap; varying mat3 vTurn;
    void main() { vAt = uv; vOwn = position; vStrap = strap; vTurn = mat3(modelMatrix); vN = vTurn * normal; vec3 p = position;
      if (strap > 0.5) { p.y *= uFit; p.z = (p.z + ${PAD.toFixed(3)}) * uFit - ${PAD.toFixed(3)}; }
      else { p.x *= 1.0 + uGrow; p.y = ${HINGE.toFixed(2)} + (p.y - ${HINGE.toFixed(2)}) * (1.0 + uGrow); }
      vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uMap, uWay, uKind, uNoise; uniform vec3 uSix[6]; uniform float uOn, uFlash, uLevel, uWood, uHoly, uPower;
    varying vec3 vN, vWorld, vOwn; varying vec2 vAt; varying float vStrap; varying mat3 vTurn;
    ${look.FINISH}
    ${look.AROUND}
    void main() {
      vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), c, lit = vec3(0.0);
      float metal, rough;
      if (vAt.x < 1.5) {
        // Forsiden: retningen ligger ferdig i bildet, sett fra skjoldet selv.
        n = normalize(vTurn * (texture2D(uWay, vAt).xyz * 2.0 - 1.0));
        c = pow(texture2D(uMap, vAt).rgb, vec3(2.2));
        vec3 kind = texture2D(uKind, vAt).rgb;
        rough = kind.g;
        if (uWood > 0.5) {
          // Av tre: beslagene er lær og utskåret tre til du har funnet den andre delen.
          float fit = smoothstep(0.45, 0.6, kind.r), hide = step(kind.r, 0.675);
          metal = fit * step(1.5, uLevel);
          float grey = dot(c, vec3(0.3, 0.6, 0.1));
          c = mix(c, mix(vec3(0.62, 0.36, 0.18), vec3(0.30, 0.15, 0.075), hide) * (0.12 + 0.95 * grey), fit - metal);
          rough = mix(rough, 0.6, fit - metal);
        } else {
        metal = step(0.25, kind.r);
        // Delene du ikke har ennå, er av jern: først blir kanten gull, så ansiktet og slyngene, og til slutt glorien og vingene.
        float iron = kind.r > 0.85 ? step(uLevel, 3.5) : kind.r > 0.675 ? step(uLevel, 2.5) : kind.r > 0.53 ? step(uLevel, 1.5) : 0.0;
        c = mix(c, (0.035 + 0.42 * dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 0.95, 1.05), iron);
        c *= 1.0 - 0.1 * max(0.0, 4.0 - uLevel) * metal * (1.0 - iron);
        rough = min(1.0, rough + 0.14 * iron);
        float glow = kind.b * kind.b;
        lit = c * glow * (2.6 * uOn * min(1.0, 0.03 + 0.11 * (uLevel - 1.0) * (uLevel - 1.0)) + 5.0 * uFlash);
        c *= 1.0 - min(1.0, glow * 8.0);
        // Det hellige lyset: gullet gløder svakt, og et drag av lys går over det.
        float sweep = exp(-pow((fract(vAt.y * 0.8 + vAt.x * 0.35 - uTime * 0.16) - 0.5) * 9.0, 2.0));
        lit += c * metal * (1.0 - iron) * vec3(1.0, 0.86, 0.55) * uHoly * (0.35 + 1.5 * sweep);
        }
      } else if (vAt.x < 3.5) {
        vec2 p = vAt * vec2(9.0, 6.0);
        float grain = texture2D(uNoise, p).r * 0.6 + texture2D(uNoise, p * 3.1).g * 0.4;
        metal = 0.0; rough = 0.62;
        if (vStrap > 0.5) c = mix(vec3(0.060, 0.026, 0.012), vec3(0.190, 0.085, 0.036), grain); // reimene er av lær
        else {
          // Baksiden er den du selv ser hele tiden: planker som står ved siden av hverandre, med to tverrbord. Før var den nesten svart.
          float bar = step(abs(abs(vOwn.y - 0.02) - 0.17), 0.026);
          vec2 at = bar > 0.5 ? vOwn.yx : vOwn.xy;
          float board = floor(at.x / 0.075 + 0.5), side = abs(fract(at.x / 0.075 + 0.5) - 0.5) * 2.0;
          float vein = texture2D(uNoise, vec2(at.x * 9.0 + board * 0.37, at.y * 0.9 + board * 0.21)).r * 0.65 + texture2D(uNoise, vec2(at.x * 31.0, at.y * 2.3 + board * 0.4)).g * 0.35;
          c = mix(vec3(0.23, 0.118, 0.052), vec3(0.64, 0.38, 0.18), vein) * (0.82 + 0.36 * fract(board * 0.618 + 0.3));
          c *= bar > 0.5 ? 1.18 : (1.0 - 0.72 * smoothstep(0.86, 0.98, side)) * (1.0 - 0.45 * smoothstep(0.050, 0.026, abs(abs(vOwn.y - 0.02) - 0.17)));
          rough = 0.72;
          // Tre steiner på det øverste tverrbordet viser kraften. De lyser opp én etter én, og banker når det er fullt.
          for (int i = 0; i < 3; i++) {
            float far = length(vec2(vOwn.x - (float(i) - 1.0) * 0.07, vOwn.y - 0.19));
            float on = clamp(uPower - float(i), 0.0, 1.0), full = step(2.99, uPower) * (0.5 + 0.5 * sin(uTime * 9.0));
            float stone = smoothstep(0.021, 0.018, far);
            c = mix(c, vec3(0.30, 0.22, 0.10), smoothstep(0.029, 0.026, far));
            c = mix(c, vec3(0.05, 0.06, 0.08), stone);
            lit += vec3(1.0, 0.66, 0.20) * on * (stone * (1.5 + 1.2 * full) + (0.30 + 0.5 * full) * exp(-far * 34.0));
          }
        }
      } else { c = vec3(0.55, 0.33, 0.12); metal = 1.0; rough = 0.3; }
      vec3 q = n * n;
      vec3 light = q.x * (n.x > 0.0 ? uSix[0] : uSix[1]) + q.y * (n.y > 0.0 ? uSix[2] : uSix[3]) + q.z * (n.z > 0.0 ? uSix[4] : uSix[5]);
      vec3 r = reflect(-view, n);
      vec3 rq = r * r;
      vec3 room = rq.x * (r.x > 0.0 ? uSix[0] : uSix[1]) + rq.y * (r.y > 0.0 ? uSix[2] : uSix[3]) + rq.z * (r.z > 0.0 ? uSix[4] : uSix[5]);
      // Metallet drar mot varmt og hvitt, så gull er gull også i blått lys.
      light = mix(light, dot(light, vec3(0.35, 0.5, 0.15)) * vec3(1.12, 1.0, 0.86), 0.65);
      room = mix(room, dot(room, vec3(0.35, 0.5, 0.15)) * vec3(1.12, 1.0, 0.86), 0.65);
      float edge = pow(1.0 - max(dot(n, view), 0.0), 4.0);
      vec3 tint = mix(vec3(0.035 + 0.30 * edge * (1.0 - rough)), c + (1.0 - c) * edge * 0.6, metal);
      vec3 o = c * light * mix(1.15, 0.85, metal);
      o += tint * (around(r, rough) * 1.7 + room * 1.3);
      o += tint * light * pow(max(dot(r, normalize(vec3(0.25, 1.0, 0.2))), 0.0), mix(60.0, 8.0, rough)) * 2.2;
      o *= mix(0.45, 1.0, uOn);
      gl_FragColor = vec4(finish(o + lit), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Skinnet rundt det ferdige skjoldet: en myk krans og stråler, og ingenting midt på, så det aldri dekker for det du ser etter.
const aura = (uniforms) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7).translate(0, 0, -0.03), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // Dybden skyves 16 cm bort fra øyet, så lyset alltid ligger bak skjoldet, både forfra og bakfra.
    vertexShader: /* glsl */`
      uniform float uGrow; varying vec2 vAt;
      void main() {
        vAt = position.xy;
        vec3 p = position; p.x *= 1.0 + uGrow; p.y = ${HINGE.toFixed(2)} + (p.y - ${HINGE.toFixed(2)}) * (1.0 + uGrow);
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        vec4 away = projectionMatrix * vec4(at.xyz * (1.0 + 0.16 / max(length(at.xyz), 0.05)), 1.0);
        gl_Position = projectionMatrix * at;
        gl_Position.z = away.z / away.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uHoly, uTime, uFlash; varying vec2 vAt;
      void main() {
        vec2 p = vAt / vec2(0.215, 0.375);
        float d = pow(pow(abs(p.x), 3.0) + pow(abs(p.y), 3.0), 1.0 / 3.0), a = atan(vAt.x, vAt.y - 0.105);
        float rays = 0.5 + 0.28 * sin(a * 16.0 + uTime * 0.25) + 0.22 * sin(a * 9.0 - uTime * 0.4);
        float ring = smoothstep(0.8, 0.98, d) * exp(-max(d - 1.0, 0.0) * 6.5);
        float edge = smoothstep(1.0, 0.7, max(abs(vAt.x) / 0.75, abs(vAt.y) / 0.85));
        float o = ring * mix(0.5, 1.0, rays) * edge * uHoly * (0.42 + 0.05 * sin(uTime * 1.7) + 0.5 * uFlash);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.42) * o, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 4;
  return mesh;
};

// Skjoldet er tegnet så buet at kantene gikk inn i armen. Her rettes det nesten ut, og reimene merkes, så de kan strekkes for seg selv.
function flatten(geometry) {
  if (geometry.attributes.strap) return;
  const { position, uv } = geometry.attributes;
  const index = geometry.index.array;
  // Delene som henger sammen. Reimene og spennene er smale, og alt annet er skjoldet selv.
  const root = Int32Array.from({ length: position.count }, (_, i) => i);
  const top = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { root[top(index[i + 1])] = top(index[i]); root[top(index[i + 2])] = top(index[i]); }
  const reach = new Map();
  for (let i = 0; i < position.count; i++) {
    const [k, x] = [top(i), position.getX(i)];
    const r = reach.get(k) ?? reach.set(k, [9, -9, 0]).get(k);
    r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); r[2] = Math.max(r[2], Math.abs(x));
  }
  const strap = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const [low, high, far] = reach.get(top(i));
    if (uv.getX(i) > 1.5 && high - low < 0.09 && far < 0.13) strap[i] = 1;
    else position.setZ(i, position.getZ(i) + BENT * position.getX(i) ** 2);
  }
  geometry.setAttribute('strap', new THREE.BufferAttribute(strap, 1));
  geometry.computeBoundingSphere();
}

const kindOf = (level) => (level < 3 ? 'tre' : 'stål');
export const sizeOf = (level) => SIZES[Math.min(level, SIZES.length) - 1] ?? SIZES[0];
// Så mye større er det når det er helt ute. grown går fra 0 til 1.
export const growth = (level, grown) => (MORE / sizeOf(level)) * grown;

// Bare selve skjoldet, i den størrelsen det har på armen. level er hvor mange deler det har.
export function kiteMesh(level = 1, uniforms = kiteUniforms(level)) {
  const root = new THREE.Group();
  root.scale.setScalar(sizeOf(level));
  loadFigure(FILES[kindOf(level)]).then((file) => {
    const from = file.scene.getObjectByName('Ridderskjold');
    flatten(from.geometry);
    const old = from.userData.original ??= from.material;
    for (const t of [old.map, old.normalMap, old.roughnessMap]) { t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; }
    root.add(new THREE.Mesh(from.geometry, material({ ...uniforms, uMap: { value: old.map }, uWay: { value: old.normalMap }, uKind: { value: old.roughnessMap }, uWood: { value: Number(kindOf(level) === 'tre') } })));
    if (level >= HOLY) root.add(aura(uniforms));
  }).catch(console.error);
  return root;
}

export const kiteUniforms = (level = 1) => ({ ...look.shared, uSix: { value: SIX.map(() => new THREE.Vector3(0.3, 0.27, 0.23)) }, uOn: { value: 1 }, uPower: { value: 0 }, uFlash: { value: 0 }, uFit: { value: 1 }, uGrow: { value: 0 }, uLevel: { value: Math.min(HOLY, level) }, uHoly: { value: Number(level >= HOLY) } });

export class Kite {
  constructor(scene) {
    this.uniforms = kiteUniforms();
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.middle = new THREE.Vector3();
    this.low = new THREE.Vector3(); // midt i den nederste delen
    this.facing = new THREE.Vector3(0, 0, 1);
    this.way = new THREE.Vector3();
    this.level = 0; // så mange deler du har funnet. Uten noen har du ikke skjoldet
    this.reset();
  }

  // Figuren hentes først når skjoldet er ditt, og byttes når det får en ny del.
  dress() {
    const look_ = Math.min(HOLY, this.level);
    if (this.look === look_) return;
    this.look = look_;
    for (const o of [...this.group.children]) { o.removeFromParent(); o.traverse((m) => m.material?.dispose()); }
    this.group.add(kiteMesh(look_, this.uniforms));
  }

  // Er det lite, må du treffe bedre med det.
  get cover() { return 0.45 + 0.55 * (sizeOf(this.level) + MORE * this.grown); }

  get earned() { return this.level > 0; }

  get holds() { return HOLDS + this.level + (this.easy ? 1 : 0); }

  // Du fant en del til. Skjoldet sitter på armen med en gang, og glimter.
  grow() {
    this.level++;
    this.gleam = GLEAMS;
    this.left = this.holds;
    this.tired = 0;
    this.uniforms.uFlash.value = 1;
  }

  reset() {
    this.left = this.holds;
    this.idle = this.tired = this.raised = this.gleam = this.thrust = this.wait = this.lifted = this.lock = 0;
    this.power = this.kept = this.since = 0;
    this.down = LOWERED;     // sekunder siden det var oppe
    this.sharp = false;      // var det løftet akkurat i tide?
    this.locked = false;     // står det i vakt foran deg?
    this.owned = false;
    this.grown = this.growing = 0; // hvor langt ute det er, fra 0 til 1, og farten
    this.still();
  }

  still() { this.grain = {}; this.tilt = {}; this.last = null; this.pace = this.sweep = 0; this.bashing = false; }

  // hand er venstre hånd i brillene. På skjermen er den tom, og up_ er om knappen holdes inne. head er øynene dine.
  update(delta, hand, camera, up_, big = 1, { six = null, head = null, forward = null, free = true, yaw = 0 } = {}) {
    const { group, uniforms } = this;
    this.step = delta;
    // Snur du deg med stikka, skal skjoldet snu seg like mye med en gang.
    this.swung = yaw - (this.yaw ?? yaw);
    this.yaw = yaw;
    for (const o of [...Object.values(this.grain), this.ahead]) o?.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.swung);
    this.idle += delta;
    this.wait = Math.max(0, this.wait - delta);
    this.thrust = Math.max(0, this.thrust - delta);
    this.tired = Math.max(0, this.tired - delta);
    // Så lenge armen er slått ned, lader det ikke.
    if (this.tired > 0) this.idle = 0;
    else if (this.left < 1) this.left = 1;
    if (this.idle > EACH && this.left < this.holds) { this.left++; this.idle = 0; this.filled = this.left === this.holds && this.level >= HOLY; }
    uniforms.uLevel.value = Math.min(HOLY, this.level);
    const holy = this.level >= HOLY && !this.tired ? Math.max(0, this.left - 1 + Math.min(1, this.idle / EACH)) / this.holds : 0;
    uniforms.uHoly.value += (Math.min(1, holy) - uniforms.uHoly.value) * (1 - Math.exp(-(this.tired ? 9 : 4) * delta));
    uniforms.uFlash.value *= Math.exp(-7 * delta);
    uniforms.uOn.value += ((this.tired > 0 ? 0 : 0.4 + 0.6 * Math.min(1, this.left / this.holds)) - uniforms.uOn.value) * Math.min(1, 5 * delta);
    group.visible = this.owned && Boolean(hand || !this.worn);
    if (!group.visible) { this.lifted = this.lock = this.since = this.grown = this.growing = 0; this.locked = false; this.still(); return; }
    this.dress();
    this.unfold(delta);
    if (six) uniforms.uSix.value = six; // det samme lyset som kroppen din får
    this.gleam = Math.max(0, this.gleam - delta);
    const kick = this.gleam ? 0 : uniforms.uFlash.value * 0.06; // glimtet dytter det ikke
    if (this.gleam) uniforms.uFlash.value = Math.max(uniforms.uFlash.value, Math.sin(Math.PI * this.gleam / GLEAMS));
    if (hand) {
      // Fram til kroppen har bøyd armen, står det langs hånden. strap() setter det på selve underarmen.
      this.raised = 1;
      this.lay(a.copy(hand.position).addScaledVector(hand.direction, -0.13), hand.direction, this.over(hand), kick, 'hånd');
    } else {
      this.raised += ((up_ || this.thrust ? 1 : 0) - this.raised) * (1 - Math.exp(-14 * delta));
      const r = this.raised;
      const push = Math.sin(Math.PI * this.thrust / THRUST) * 0.34;
      const wide = HALF * sizeOf(this.level) * 0.72 * uniforms.uGrow.value; // det vokser bort fra siktet
      group.position.set(-0.66 + 0.52 * r + 0.10 * push - wide, -0.62 + 0.46 * r, -0.66 + 0.08 * r + kick - push).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(group.quaternion);
      group.quaternion.multiply(turn.setFromAxisAngle(a.set(0, 1, 0), Math.PI + 0.75 * (1 - r) + 0.15)).multiply(turn.setFromAxisAngle(a.set(0, 0, 1), 0.35 * (1 - r)));
    }
    group.scale.setScalar(hand ? big : big * (1 - 0.28 * this.raised)); // på skjermen skal du se forbi det
    this.settle();
    if (hand && head) this.measure(delta, a.copy(this.middle).sub(head));
    if (hand && head && forward) { this.lift(delta, hand, head, forward, big, free); }
    this.time(delta);
  }

  // Det spretter ut når du gjemmer deg bak det, og går inn igjen når du senker det.
  unfold(delta) {
    const step = Math.min(delta, 1 / 30);
    this.growing += ((this.ready ? 1 : 0) - this.grown) * SPRING[0] * step - this.growing * SPRING[1] * step;
    this.grown = THREE.MathUtils.clamp(this.grown + this.growing * step, 0, 1.15);
    this.uniforms.uGrow.value = growth(this.level, this.grown);
  }

  // Hvor lenge det har vært oppe. Løftet du det like før slaget kom, er blokken perfekt.
  time(delta) {
    if (this.ready) { if (!this.since) this.fair = this.down >= LOWERED; this.since += delta; this.down = 0; } else { this.since = 0; this.down += delta; }
    this.sharp = this.since > 0 && this.fair && this.since < SHARP[Number(Boolean(this.easy))];
    this.kept = Math.max(0, this.kept - delta);
    if (!this.kept) this.power = 0;
    const { uPower } = this.uniforms;
    uPower.value += (this.power - uPower.value) * (1 - Math.exp(-10 * delta));
  }

  // Slaget du tok imot, blir til kraft. Svarer ja når det ble fullt nå.
  store(much) {
    const was = this.power;
    this.power = Math.min(FULL, was + much);
    this.kept = KEEPS;
    return was < FULL && this.power === FULL;
  }

  // En perfekt blokk koster ingenting, og gir litt tilbake.
  spare() { this.uniforms.uFlash.value = 1; this.idle = 0; this.left = Math.min(this.holds, this.left + 1); }

  // Vrir du håndleddet, følger skjoldet bare litt med, så det ikke vipper rundt på armen.
  over(hand) { return hand.up ? new THREE.Vector3(0, 1, 0).lerp(hand.up, TWIST) : THREE.Object3D.DEFAULT_UP; }

  // Er armen løftet foran deg, og ikke strakt fram for å sikte?
  lift(delta, hand, head, forward, big, free) {
    const away = a.copy(hand.position).sub(head);
    const on = this.locked;
    this.ahead ??= new THREE.Vector3();
    if (!on && this.lock < 0.05) this.ahead.copy(forward).setY(0).normalize();
    // Når det er låst, er det armen og ikke blikket som styrer, så du kan se deg rundt bak det.
    const to = on ? this.ahead : forward;
    const aims = hand.direction.x * to.x + hand.direction.z * to.z;
    const front = away.x * to.x + away.z * to.z;
    // Peker armen fram fordi du sikter med blasteren, er det ingen blokk. Holder du den tett foran deg, eller har du ingen blaster, er det det, men da må den litt høyere, så du ikke blokkerer bare ved å stå der.
    const close = !this.aimed || Math.hypot(away.x, away.z) < GUARD.close * big;
    const up_ = free && !this.tired && away.y > -((on ? GUARD.low : GUARD.high) - (close && aims > 0.6 ? GUARD.higher : 0)) * big && Math.hypot(away.x, away.z) < GUARD.near * big * (on ? 1.25 : 1)
      && front > (on ? -0.05 : 0.05) && aims < (close ? 2 : on ? 0.8 : 0.6) && hand.direction.y > -0.4;
    this.lifted = up_ ? this.lifted + delta : 0;
    this.locked = up_ && (on || this.lifted > GUARD.wait);
    if (this.locked && !on) { this.clicked = true; this.uniforms.uFlash.value = Math.max(this.uniforms.uFlash.value, 0.5); }
    this.lock += ((this.locked ? 1 : 0) - this.lock) * (1 - Math.exp(-(this.locked ? 7 : 6) * delta));
    (this.gaze ??= new THREE.Vector3()).copy(forward).setY(0).normalize();
    // Det vender utover fra deg, der armen er.
    if (this.lock > 0.05) {
      b.set(away.x, 0, away.z).addScaledVector(this.ahead, 0.35 * big).normalize();
      const off = Math.atan2(b.x, b.z) - Math.atan2(this.ahead.x, this.ahead.z);
      this.ahead.applyAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, 6 * delta), -GUARD.turns * delta, GUARD.turns * delta));
    }
  }

  // Setter det utenpå armen. side, up og out er retningene til skjoldet.
  place(middle, kick) {
    const { group } = this;
    const size = sizeOf(this.level) * group.scale.x;
    const drawn = this.level < 3 ? STRAP / SMALL : STRAP;
    const thick = this.thick ? this.thick + AIR * group.scale.x : drawn * size;
    this.uniforms.uFit.value = thick / (drawn * size);
    group.position.copy(middle).addScaledVector(out, thick + PAD * size - kick * group.scale.x).addScaledVector(up, -0.05 * size);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
  }

  // Legger det utenpå armen: middle er midt i den, along er veien mot hånden og over er opp fra håndbaken.
  // I vakt snur det seg rundt armen til det vender utover, og reiser seg så spissen peker ned. Det ligger hele tiden flatt utenpå, så armen aldri går gjennom det,
  // og det går alltid korteste vei og med jevn fart, så det aldri spretter.
  lay(middle, along, over, kick = 0, who = 'arm') {
    const { step } = this;
    const near = (off, fast) => THREE.MathUtils.clamp(off * (1 - Math.exp(-14 * fast * step)), -EASY * step, EASY * step);
    // Peker armen rett dit du vokter, finnes det ingen ytterside som vender dit.
    const guards = this.locked && out.copy(this.ahead).addScaledVector(along, -this.ahead.dot(along)).lengthSq() > 0.05;
    if (guards) out.normalize(); else out.crossVectors(over, along);
    // Peker armen nesten rett opp eller ned, er det ikke gitt hva som er utsiden. Da blir det stående som det sto.
    const sure = Math.min(1, out.lengthSq());
    const was = this.grain[who];
    if (was) {
      was.addScaledVector(along, -was.dot(along));
      if (was.lengthSq() > 0.01) {
        was.normalize();
        const off = near(Math.atan2(up.crossVectors(was, out).dot(along), was.dot(out)), sure * sure);
        out.copy(was).applyAxisAngle(along, off);
      }
    }
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0).addScaledVector(along, -along.x);
    out.normalize();
    (this.grain[who] ??= new THREE.Vector3()).copy(out);
    up.crossVectors(along, out).normalize();
    side.set(0, 1, 0).addScaledVector(out, -out.y);
    const lean = guards && side.lengthSq() > 0.01 ? Math.atan2(b.crossVectors(up, side).dot(out), up.dot(side)) : 0;
    const tilt = this.tilt[who] ?? 0;
    this.tilt[who] = tilt + near(Math.atan2(Math.sin(lean - tilt), Math.cos(lean - tilt)), 1);
    up.applyAxisAngle(out, this.tilt[who]);
    side.crossVectors(up, out);
    this.place(middle, kick);
  }

  // Kroppen har bøyd armen. arm er der underarmen er nå, fra albuen til håndleddet.
  strap(arm, hand, camera, big = 1) {
    if (!arm || !hand || !this.group.visible) return;
    const along = b.copy(arm.to).sub(arm.from).normalize();
    this.thick = arm.thick;
    this.lay(c.lerpVectors(arm.from, arm.to, ALONG).clone(), along.clone(), this.over(hand), this.gleam ? 0 : this.uniforms.uFlash.value * 0.06, 'arm');
    this.settle();
  }

  settle() {
    const { group } = this;
    group.updateMatrixWorld(true);
    this.middle.set(0, 0.03, 0.02).applyMatrix4(group.matrixWorld);
    this.low.set(0, -0.3 * sizeOf(this.level), 0.02).applyMatrix4(group.matrixWorld);
    this.facing.set(0, 0, 1).applyQuaternion(group.quaternion);
  }

  // Måler om du slår med det. at er midten sett fra hodet, så det ikke slår bare fordi du går.
  measure(delta, at) {
    if (!this.last || delta <= 0) { this.last = at.clone(); return; }
    b.copy(at).sub(this.last).divideScalar(delta);
    this.last.copy(at);
    if (b.length() > 20) return; // brillene mistet kontrolleren et øyeblikk
    this.pace += (b.length() - this.pace) * 0.6;
    this.way.lerp(b, 0.4);
    if (b.dot(this.way) < 0 || this.pace < 0.6) { this.sweep = 0; this.way.copy(b); } else this.sweep += b.length() * delta;
    this.bashing = this.pace > BASH && this.sweep > FAR && !this.tired;
  }

  // Klikket på skjermen, når skjoldet er oppe. Svarer ja når det blir et slag.
  push() {
    if (this.worn || !this.ready || this.thrust > 0) return false;
    this.thrust = THRUST;
    return true;
  }

  // Slår skjoldet akkurat nå, og er det klart for et nytt treff?
  get hits() { return this.owned && this.group.visible && this.wait <= 0 && (this.worn ? this.bashing : this.thrust > 0 && this.thrust < THRUST * 0.75); }

  hit() { this.wait = AGAIN; this.uniforms.uFlash.value = 0.7; }

  get ready() { return (this.locked || !this.worn) && this.owned && this.group.visible && this.tired <= 0 && this.raised > 0.6; }

  // Er skjoldet mellom deg og dette stedet?
  meets(from, head) {
    if (!this.ready) return false;
    b.set(from.x - head.x, 0, from.z - head.z).normalize();
    if (this.locked) return Math.max(this.ahead.x * b.x + this.ahead.z * b.z, this.gaze.x * b.x + this.gaze.z * b.z) > GUARD.wide; // i vakt tar det alt som kommer forfra
    if (this.facing.x * b.x + this.facing.z * b.z < FACES) return false;
    c.copy(this.middle).sub(head);
    const ahead = c.x * b.x + c.z * b.z;
    return ahead > 0.08 && Math.hypot(c.x - b.x * ahead, c.z - b.z * ahead) < COVER * this.cover && c.y > -0.62 && c.y < 0.35;
  }

  // Treffer kulen skjoldet på veien fra a til b?
  stops(was, at, passes, size) {
    if (!this.ready) return false;
    const far = (this.locked ? GUARD.catch : CATCH * this.cover) + size;
    if (passes(was, at, this.middle) < far) return true;
    // Det som har vokst ut nedover, tar også imot.
    return this.grown > 0.5 && passes(was, at, this.low) < far;
  }

  // Tok støyten. Tunge slag teller for to. Svarer ja når det ble for mye, og du mister balansen.
  spend(much = 1) {
    this.uniforms.uFlash.value = 1;
    this.idle = 0;
    this.left -= much;
    if (this.left > 0) return false;
    this.left = 0; // tomt. Det må lades fra bunnen av igjen
    this.tired = TIRED;
    return true;
  }
}
