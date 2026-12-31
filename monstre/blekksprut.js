// Blekksprutmonsteret i stormen, etter Martins tegning av monster 3. Banen bestemmer hvor kroppen og tuppene på armene er,
// og her bøyes resten. De åtte armene er én form som tegnes åtte ganger i samme omgang.
import * as THREE from 'three';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { loadFigure } from './figur.js';
import { Joints, PLAIN, hide } from './ledd.js';
import { wrap } from '../verden/smaatt.js';

export const ARMS = 8;
export const SORE = 0.5;         // så langt ute på armen sitter det såre stedet, fra 0 til 1. Der ryker den
const LOOSE = 3;                // så mange avrevne armer kan være i lufta samtidig
const ALL = ARMS + LOOSE;
const BENT = [0.35, 0.75, 0.55, -1.7]; // så mye bøyes hvert ledd framover når den sover, i radianer. Hodet bøyes tilbake, så det hviler på haken
const SIZE = 10;                 // figuren er 2,4 meter i Blender
const EYES = [0.162, 2.055, 0.318, 0.132]; // midten av øynene og størrelsen, i figurens mål
const ROOTS = [4.4, 7.6, 10.8, 12.6, 11.8, 9.6, 6.4, 3.2]; // så høyt på kroppen sitter armene, i meter
const LONG = 44;                 // ringer langs en arm
const ROUND = 12;                // hjørner rundt den
const CUPS = 17;                 // sugekopper i hver av de to radene

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const [a, b, out] = Array.from({ length: 3 }, () => new THREE.Vector3());
const q = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const near = (from, to, speed, delta) => mix(from, to, 1 - Math.exp(-speed * delta));
// Trekker et punkt mot målet som en tung ting i vann: det starter mykt og stopper mykt. pace er hvor fort, og v husker farten.
export function glide(at, v, goal, pace, delta) {
  const fade = Math.exp(-pace * delta);
  for (const k of ['x', 'y', 'z']) {
    const off = at[k] - goal[k];
    const push = (v[k] + pace * off) * delta;
    v[k] = (v[k] - pace * push) * fade;
    at[k] = goal[k] + (off + push) * fade;
  }
}

// Ute i stormen er huden nesten svart og dryppende våt. Lyset kommer bakfra, gjennom skyene, og tegner kanten. Sjøen under og øynene lyser på den forfra.
// wetAt er stedet på huden i meter.
const DRENCHED = /* glsl */`
  if (uOwn > 0.0) {
    vec3 v = normalize(cameraPosition - p);
    float pale = smoothstep(0.02, 0.16, min(c.r, c.g) - c.b);
    c *= mix(vec3(0.42, 0.34, 0.50), vec3(0.50, 0.54, 0.44), pale);
    c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.62); // lite farge: den skal være mørk og truende
    // Vannet renner nedover i render, og mellom dem står det i blanke buler.
    float run = cloud(vec3(p.x * 0.34, p.y * 0.05 + uTime * 0.9, p.z * 0.34)), thin = cloud(vec3(p.x * 1.1, p.y * 0.11 + uTime * 1.7, p.z * 1.1));
    float rill = smoothstep(0.5, 0.8, run * 0.55 + thin * 0.5);
    vec3 lumps = vec3(cloud(wetAt * 1.6), cloud(wetAt * 1.6 + 31.0), cloud(wetAt * 1.6 + 57.0)) - 0.5;
    vec3 m = normalize(n + 0.75 * lumps + 0.3 * vec3(thin - 0.5, run - 0.5, 0.5 - thin));
    float graze = pow(1.0 - max(dot(m, v), 0.0), 3.0), back = max(dot(m, uWay) + 0.35, 0.0);
    vec3 r = reflect(-v, m), burn = vec3(1.0, 0.92, 0.9);
    vec3 wetness = burn * 0.8 * graze * back; // kanten mot det lyse i skyene
    wetness += burn * (0.3 * pow(max(dot(r, uWay), 0.0), 12.0) + 0.42 * pow(max(dot(r, normalize(vec3(-0.5, 0.75, 0.42))), 0.0), 26.0)) * (0.55 + 0.9 * rill);
    wetness += (vec3(0.02, 0.028, 0.04) + c * 0.55) * (pow(max(dot(m, normalize(vec3(-0.6, 0.65, 0.4))), 0.0), 1.6) + graze * 0.6); // kaldt lys fra himmelen foran
    wetness += vec3(0.5, 0.6, 0.66) * rill * 0.045 * (0.4 + 0.6 * max(m.y + 0.5, 0.0));
    wetness += uBolt * vec3(0.7, 0.85, 1.0) * (0.5 * graze + 0.8 * pow(max(r.y, 0.0), 5.0) + 0.16);
    // Lyset som bor i vannet rundt den, slår opp under haka og armene.
    float low = exp(-max(p.y, 0.0) * 0.024);
    wetness += vec3(0.012, 0.050, 0.052) * low * (0.08 + 0.6 * max(-m.y * 0.8 + 0.3, 0.0)) * (0.85 + 0.15 * sin(uTime * 0.8));
    // Prikker i pistasj som lyser opp og slukner i bølger bortover huden, som på dyr fra dypet.
    vec3 cell = floor(wetAt * 1.5), in_ = fract(wetAt * 1.5) - 0.5;
    float dot_ = smoothstep(0.34, 0.05, length(in_)) * step(0.80, rnd(cell));
    wetness += vec3(0.34, 0.52, 0.42) * dot_ * (0.01 + 0.16 * pow(0.5 + 0.5 * sin(uTime * 1.3 - dot(wetAt, vec3(0.12, 0.5, 0.42))), 4.0));
    n = m;
    shine = shine * 0.25 + wetness * uOwn * uDim * exp(-distance(cameraPosition, p) * 0.0022);
  }`;
// Våt hud: et skarpt lys fra himmelen, og en blek kant som skiller den fra mørket.
const WET = /* glsl */`
  vec3 v = normalize(cameraPosition - p);
  float edge = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float haze = exp(-distance(cameraPosition, p) * 0.022 * uClose);
  shine += (uSunny + uSoft * 1.6 + uBolt * vec3(0.6, 0.7, 0.8)) * (pow(max(dot(reflect(-uWay, n), v), 0.0), 20.0) * 0.55 + edge * 0.16) * haze * uDim;
  // Ute i stormen har den sitt eget lys: huden gløder i lilla og blått, og kanten er blek pistasj, så formen skiller seg fra skyene.
  shine += uOwn * uDim * (c * vec3(0.38, 0.32, 0.48) * (0.1 + 0.9 * pow(max(dot(n, normalize(vec3(-0.6, 0.65, 0.4))), 0.0), 1.5)) + vec3(0.10, 0.16, 0.10) * edge * (0.45 + 0.55 * max(n.y, 0.0)));`;
// Flekkene i pistasj lyser svakt av seg selv, som på dyr fra dypet.
const SKIN = /* glsl */`
  c = pow(c, vec3(0.72)) * 1.75;
  float fine = cloud(o * 60.0) * 0.6 + cloud(o * 170.0) * 0.4;
  c *= 0.72 + 0.56 * fine;
  float nut = smoothstep(0.02, 0.16, min(c.r, c.g) - c.b);
  shine += vec3(0.20, 0.34, 0.09) * nut * (0.35 + 0.25 * sin(uTime * 0.9 + p.y * 0.5));
  vec3 wetAt = o * ${SIZE.toFixed(1)};
  ${DRENCHED}
  // Øynene lyser på pannen, kinnene og nesa.
  if (uOwn > 0.0) {
    float eye = length(vec3(abs(o.x) - ${EYES[0]}, o.y - ${EYES[1]}, max(o.z - ${EYES[2]}, 0.0) * 0.6));
    shine += uOwn * uDim * (1.0 - uOut) * vec3(0.50, 0.33, 0.07) * (0.13 * exp(-eye * 15.0) + 0.010 * exp(-eye * 5.0)) * (0.4 + 0.6 * fine) * smoothstep(0.05, 0.25, o.z);
  }
  ${WET}`;
const EYE = /* glsl */`
  if (hue.a < 0.5) {
    vec2 e = vec2(abs(o.x) - ${EYES[0]}, o.y - ${EYES[1]}) / ${EYES[3]};
    e.x *= sign(o.x);
    float r = length(e), w = atan(e.y, e.x);
    float rays = cloud(vec3(cos(w) * 7.0, sin(w) * 7.0, r * 1.6)) * 0.6 + cloud(vec3(cos(w) * 19.0, sin(w) * 19.0, r * 3.0)) * 0.4;
    vec3 iris = mix(vec3(0.86, 0.80, 0.24), vec3(0.30, 0.50, 0.13), smoothstep(0.12, 0.74, r + 0.30 * (rays - 0.5)));
    iris *= 0.45 + 1.0 * rays;
    iris = mix(iris, vec3(0.06, 0.02, 0.08), smoothstep(0.70, 0.86, r));
    float slit = abs(e.x) - (0.045 + 0.07 * uWide) * sqrt(max(0.0, 1.0 - e.y * e.y * 1.75));
    iris *= smoothstep(-0.005, 0.045, slit);
    iris *= smoothstep(0.62, 0.15, abs(e.y + 0.05)) * 0.8 + 0.2; // skygge fra lokkene
    iris *= mix(vec3(1.0), vec3(0.78, 0.50, 0.55), uOwn); // i stormen mørkt rav, ikke gult
    c = iris * 0.5;
    shine = iris * (0.30 + 0.30 * uWide + uOwn * 0.12) + uOwn * vec3(0.95, 0.46, 0.08) * smoothstep(0.62, 0.05, r) * smoothstep(0.0, 0.05, slit) * 0.34; // i stormen ulmer de innenfra
    shine *= 1.0 - 0.9 * uOut;
    // Lokkene møtes litt under midten. Med uLid 1 er øyet igjen, og da er det bare en mørk strek der.
    float gap = 1.25 * (1.0 - uLid), off = abs(e.y + 0.18 + 0.10 * e.x * e.x);
    float lid = smoothstep(gap - 0.03, gap + 0.03, off + 0.02) * step(0.001, uLid);
    vec3 fold = vec3(0.10, 0.028, 0.17) * (0.55 + 0.7 * cloud(vec3(e * 5.0, 2.0))) * smoothstep(0.0, 0.10, off) * (0.8 + 0.2 * sin(off * 26.0));
    c = mix(c, fold, lid);
    shine *= 1.0 - lid;
  }
  ${WET}`;

// En arm som rett rør: x er tvers over, y er ut fra huden, og z er hvor langt ut på armen, fra 0 til 1. Undersiden har sugekopper.
function armShape() {
  const [position, bump, index] = [[], [], []]; // bump er: på en sugekopp, og hvor langt inn i den
  for (let i = 0; i <= LONG; i++) for (let k = 0; k < ROUND; k++) {
    const w = (k / ROUND) * Math.PI * 2;
    const y = Math.sin(w);
    position.push(Math.cos(w), y < -0.5 ? -0.5 - (Math.abs(y) - 0.5) * 0.45 : y, (i / LONG) ** 0.9);
    bump.push(0, 0);
    if (i === LONG) continue;
    const [p, r] = [i * ROUND + k, i * ROUND + ((k + 1) % ROUND)];
    index.push(p, r, p + ROUND, r, r + ROUND, p + ROUND);
  }
  // Hver kopp er en krage med en grop. De er størst innerst.
  for (let i = 0; i < CUPS; i++) for (const m of [-1, 1]) {
    const t = 0.10 + 0.86 * (i / (CUPS - 1)) ** 0.85 + (m > 0 ? 0.018 : 0);
    const first = position.length / 3;
    const rings = [[1.0, -0.62, 0], [0.92, -1.0, 0.35], [0.58, -0.94, 0.7], [0.30, -0.70, 1]];
    for (const [r, y, deep] of rings) for (let k = 0; k < 7; k++) {
      const w = (k / 7) * Math.PI * 2;
      position.push(m * 0.46 + Math.cos(w) * r * 0.36, y, t + 0.0001 * Math.sin(w) * r);
      bump.push(1 + Math.sin(w) * r * 0.5, deep);
    }
    for (let j = 0; j < 3; j++) for (let k = 0; k < 7; k++) {
      const [p, r] = [first + j * 7 + k, first + j * 7 + ((k + 1) % 7)];
      index.push(p, p + 7, r, r, p + 7, r + 7);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('bump', new THREE.Float32BufferAttribute(bump, 2));
  g.setAttribute('which', new THREE.InstancedBufferAttribute(Float32Array.from({ length: ALL }, (_, i) => i), 1));
  g.setIndex(index);
  g.userData.tube = LONG * ROUND * 6; // så mye av den er røret, uten sugekoppene
  g.instanceCount = ALL;
  return g;
}

function armMaterial({ DUSTY, air }) {
  const list = () => ({ value: Array.from({ length: ALL }, () => new THREE.Vector3()) });
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uA: list(), uB: list(), uC: list(), uD: list(), uUnder: list(), uState: list(), uPart: { value: Array.from({ length: ALL }, (_, i) => new THREE.Vector3(0, i < ARMS ? 1 : 0, 0)) } },
    vertexShader: /* glsl */`
      attribute vec2 bump; attribute float which; uniform float uTime;
      uniform vec3 uA[${ALL}], uB[${ALL}], uC[${ALL}], uD[${ALL}], uUnder[${ALL}], uState[${ALL}], uPart[${ALL}]; // uPart er hvor på armen den begynner og slutter, og hvor mye det såre stedet lyser
      varying vec3 vN, vP; varying vec4 vAt; varying vec2 vBump;
      vec3 path(int i, float t, out vec3 along) {
        float s = 1.0 - t;
        along = normalize(3.0 * s * s * (uB[i] - uA[i]) + 6.0 * s * t * (uC[i] - uB[i]) + 3.0 * t * t * (uD[i] - uC[i]) + 1e-4);
        vec3 p = s * s * s * uA[i] + 3.0 * s * s * t * uB[i] + 3.0 * s * t * t * uC[i] + t * t * t * uD[i];
        // Den ytterste delen ruller seg opp som en bregne når armen løftes, og slår seg ut på vei ned.
        float u = (t - 0.52) / 0.48, curl = uState[i].z;
        if (u > 0.0 && abs(curl) > 0.01) {
          float r2 = 0.48;
          vec3 k = r2 * r2 * r2 * uA[i] + 3.0 * r2 * r2 * 0.52 * uB[i] + 3.0 * r2 * 0.2704 * uC[i] + 0.140608 * uD[i];
          vec3 f = normalize(3.0 * r2 * r2 * (uB[i] - uA[i]) + 6.0 * r2 * 0.52 * (uC[i] - uB[i]) + 0.8112 * (uD[i] - uC[i]) + 1e-4);
          vec3 lift = normalize(-uUnder[i] + f * dot(uUnder[i], f) + 1e-5);
          float turn = curl * u * u, far = distance(uD[i], k) * u;
          // Så langt ut og så langt opp en bue med stadig sterkere krumning kommer.
          vec3 rolled = k + far * (f * (cos(turn * 0.6) * (1.0 - 0.10 * turn)) + lift * sin(turn * 0.6));
          p = mix(p, rolled, smoothstep(0.0, 0.35, u) * smoothstep(0.0, 0.5, abs(curl)));
        }
        // Den bukter seg hele tiden, mest på midten og minst når den er spent.
        float calm = sin(3.1416 * t) * (1.0 - 0.7 * uState[i].x), k = float(i) * 2.4;
        return p + calm * (vec3(1.1, 0.7, 0.9) * sin(uTime * vec3(0.9, 1.2, 0.75) + k + t * vec3(7.0, 5.0, 6.0)));
      }
      void main() {
        int i = int(which + 0.5);
        float whole = clamp(position.z, 0.0, 1.0), t = clamp(whole, uPart[i].x, uPart[i].y);
        vec3 along, x2, p = path(i, t, along), ahead = path(i, min(t + 0.012, 1.0), x2), back = path(i, max(t - 0.012, 0.0), x2);
        along = normalize(ahead - back + 1e-5);
        vec3 under = uUnder[i] - along * dot(uUnder[i], along);
        vec3 up = -normalize(under + 1e-5), side = normalize(cross(up, along));
        // Tykk innerst, litt tykkere på midten og spiss ytterst, som på tegningen.
        float thick = 1.72 * pow(1.0 - t, 0.72) * (1.0 + 0.22 * sin(3.1416 * smoothstep(0.02, 0.62, t))) + 0.10 * (1.0 - t * 0.8);
        // Spyttet kommer som en bul som vandrer mot tuppen.
        thick *= 1.0 + 0.55 * uState[i].y * smoothstep(0.16, 0.0, abs(t - uState[i].y));
        // Verkebyllen der huden er tynn. Det er dit du skal skyte.
        thick *= 1.0 + 0.55 * uPart[i].z * smoothstep(0.055, 0.0, abs(t - ${SORE}));
        if (abs(whole - t) > 0.0001 || uPart[i].y < 0.01) thick = 0.0;
        vec2 round = position.xy * vec2(1.12, 0.88);
        float cup = step(0.001, bump.x);
        vP = p + (side * round.x + up * round.y) * thick + along * cup * (bump.x - 1.0) * thick * 0.72;
        vec3 n = side * position.x / 1.12 + up * position.y / 0.88;
        vN = normalize(mix(n, -up + side * (position.x - 0.46 * sign(position.x)) * 1.3 + along * (bump.x - 1.0), cup));
        vAt = vec4(position.xy, t, float(i)); vBump = vec2(cup, bump.y);
        vP = (modelMatrix * vec4(vP, 1.0)).xyz; // i arenaen er hele dyret mindre, og står et annet sted
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vP; varying vec4 vAt; varying vec2 vBump; uniform vec3 uState[${ALL}], uPart[${ALL}];
      ${DUSTY}
      float rnd(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float cloud(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rnd(i), rnd(i + vec3(1, 0, 0)), f.x), mix(rnd(i + vec3(0, 1, 0)), rnd(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(rnd(i + vec3(0, 0, 1)), rnd(i + vec3(1, 0, 1)), f.x), mix(rnd(i + vec3(0, 1, 1)), rnd(i + 1.0), f.x), f.y), f.z);
      }
      void main() {
        vec3 n = normalize(vN), p = vP, shine = vec3(0.0);
        vec3 o = vec3(vAt.xy * 1.2, vAt.z * 38.0 + vAt.w * 9.0);
        float a = cloud(o * 0.7), b = cloud(o * 1.9 + 7.0), fine = cloud(o * 6.0) * 0.6 + cloud(o * 15.0) * 0.4;
        vec3 purple = vec3(0.155, 0.040, 0.300), blue = vec3(0.025, 0.105, 0.360), navy = vec3(0.012, 0.018, 0.070), nut = vec3(0.40, 0.62, 0.22);
        vec3 c = mix(purple, blue, smoothstep(0.35, 0.68, a + 0.25 * (vAt.z - 0.4)));
        c = mix(c, navy, 0.75 * smoothstep(0.50, 0.72, b));
        float spot = smoothstep(0.70, 0.78, cloud(o * 3.1 + 20.0)) * smoothstep(-0.2, 0.3, vAt.y);
        c = mix(c, nut * 0.7, spot);
        // Undersiden er lysere, og kantene på sugekoppene er pistasjgrønne.
        c = mix(c, vec3(0.34, 0.17, 0.44), smoothstep(-0.25, -0.55, vAt.y) * (1.0 - vBump.x));
        vec3 cup = mix(nut, navy, smoothstep(0.55, 0.85, vBump.y));
        c = mix(c, cup, vBump.x);
        c *= 0.75 + 0.7 * fine;
        n = normalize(n + 0.45 * (vec3(cloud(o * 6.0 + 3.0), cloud(o * 6.0 + 31.0), cloud(o * 6.0 + 57.0)) - 0.5));
        shine += nut * (spot * 0.10 + vBump.x * 0.05 * smoothstep(0.8, 0.3, vBump.y)) * (0.7 + 0.3 * sin(uTime * 1.1 + vAt.z * 20.0));
        vec3 wetAt = o;
        ${DRENCHED}
        ${WET}
        // Syra lyser gjennom huden på vei mot tuppen.
        vec3 s = uState[int(vAt.w + 0.5)];
        float acid = s.y * (smoothstep(0.20, 0.0, abs(vAt.z - s.y)) + smoothstep(0.80, 1.0, vAt.z));
        shine += vec3(0.34, 0.85, 0.06) * acid * (0.55 + 0.45 * fine);
        vec3 part = uPart[int(vAt.w + 0.5)];
        // Det såre stedet: tynn, spent hud som lyser og banker.
        float sore = part.z * smoothstep(0.045, 0.01, abs(vAt.z - ${SORE}));
        shine += vec3(0.62, 0.95, 0.24) * sore * (0.35 + 0.75 * fine) * (0.7 + 0.3 * sin(uTime * 5.0 + vAt.w * 1.3));
        // Der armen er revet av, er den lys og ujevn inni.
        float torn = max(step(part.y, 0.99) * smoothstep(0.022, 0.0, part.y - vAt.z), step(0.01, part.x) * smoothstep(0.022, 0.0, vAt.z - part.x));
        c = mix(c, mix(vec3(0.42, 0.16, 0.40), nut, fine) * (0.6 + 0.7 * b), torn);
        shine += nut * torn * 0.18 * fine;
        gl_FragColor = vec4(dusty(c, n, p) + shine, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Er den mange ganger større, må lufta mellom dere regnes som tynnere. Ellers blir den bare en skygge i tåka.
function clearer({ DUSTY, air }) {
  const own = { uClose: { value: 1 }, uOwn: { value: 0 }, uOut: { value: 0 } }; // uOut er 1 når øynene har sluknet
  return { air: { ...air, ...own }, DUSTY: `uniform float uClose, uOwn, uOut;\n${DUSTY.replace('float d = length(to);\n    float thick', 'float d = length(to) * uClose;\n    float thick').replace('mix(airAt(to / max(d, 0.01)), c', 'mix(airAt(to / max(d, 0.01)) * (1.0 - 0.7 * uOwn), c')}` };
}

// En egen utgave av figuren, til en bane som kan være åpen samtidig med en annen som bruker den. Merkelappene på delene kan ikke kopieres.
function copyOf(scene) {
  const kept = new Map();
  scene.traverse((o) => { kept.set(o, o.userData); o.userData = {}; });
  const mine = clone(scene);
  for (const [o, data] of kept) o.userData = data;
  const skins = [];
  scene.traverse((o) => { if (o.isMesh) skins.push(o.userData.skin ?? o.material.map ?? false); });
  mine.traverse((o) => { if (o.isMesh) o.userData.skin = skins.shift(); });
  return mine;
}

// own gir en egen utgave av figuren, og loose er om armene kan rives av.
export async function makeKraken(around = PLAIN, { own = false, tears = true } = {}) {
  const look = clearer(around);
  const file = await loadFigure(new URL('./figurer/blekksprut-lett.glb', import.meta.url).href);
  const root = new THREE.Group();
  const body = own ? copyOf(file.scene) : file.scene;
  body.scale.setScalar(1);
  body.position.set(0, 0, 0);
  body.quaternion.identity();
  const [wide, lid] = [{ value: 0 }, { value: 0 }];
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const map = o.userData.skin ??= o.material.map ?? false; // figuren brukes om igjen når banen åpnes på nytt
    o.material = map ? hide(look, { map, extra: SKIN }) : hide(look, { extra: EYE, uniforms: { uWide: wide, uLid: lid }, side: THREE.DoubleSide });
    if (!map) o.material.fragmentShader = `uniform float uWide, uLid;\n${o.material.fragmentShader}`;
  });
  const joints = new Joints(body);
  const { by } = joints;
  body.scale.setScalar(SIZE);
  const arms = new THREE.Mesh(armShape(), armMaterial(look));
  arms.frustumCulled = false;
  if (!tears) arms.geometry.instanceCount = ARMS;
  root.add(body, arms);
  const { uA, uB, uC, uD, uUnder, uState, uPart } = arms.material.uniforms;
  const loose = Array.from({ length: LOOSE }, () => ({ left: 0, push: [0, 1, 2, 3].map(() => new THREE.Vector3()) }));
  const beard = Array.from({ length: 6 }, (_, i) => [0, 1, 2].map((k) => `Skjegg${i}_${k}`));

  const sides = Array.from({ length: ARMS }, (_, i) => ({
    turn: wrap(((i + 0.5) / ARMS) * Math.PI * 2), goal: i < ARMS / 2 ? 1 : -1, side: 0, curl: 0,
    b: new THREE.Vector3(), c: new THREE.Vector3(), vb: new THREE.Vector3(), vc: new THREE.Vector3(), // de to bøyene, som kommer etter resten av armen
  }));

  let time = 0;
  let fresh = true;
  const now = { x: 0, y: 0, mouth: 0, hurt: 0 };
  return {
    root,
    head: new THREE.Vector3(), // der hodet er nå, til lyd
    eyes: [new THREE.Vector3(), new THREE.Vector3()], // og øynene, til skinnet rundt dem

    // Et sted på arm nummer i, der t er hvor langt ut. Samme regning som i skyggeleggeren, uten krøllen ytterst.
    spot(i, t, to) {
      const s = 1 - t;
      to.set(0, 0, 0).addScaledVector(uA.value[i], s * s * s).addScaledVector(uB.value[i], 3 * s * s * t).addScaledVector(uC.value[i], 3 * s * t * t).addScaledVector(uD.value[i], t * t * t);
      const calm = Math.sin(Math.PI * t) * (1 - 0.7 * uState.value[i].x);
      const now_ = look.air.uTime.value;
      const k = i * 2.4;
      to.x += calm * 1.1 * Math.sin(now_ * 0.9 + k + t * 7);
      to.y += calm * 0.7 * Math.sin(now_ * 1.2 + k + t * 5);
      to.z += calm * 0.9 * Math.sin(now_ * 0.75 + k + t * 6);
      return to;
    },

    // Hvor mye det såre stedet på armene lyser, fra 0 til 1.
    // which sier om det gjelder arm nummer i.
    sore(much, which = () => true) { for (let i = 0; i < ARMS; i++) uPart.value[i].z = uPart.value[i].y < 1 ? 0 : much * which(i); },

    // Armen ryker. Stumpen blir sittende, og resten virvler ned i sjøen. fling er veien den kastes.
    cut(i, fling = null) {
      if (uPart.value[i].y < 1) return;
      uPart.value[i].set(0, SORE, 0);
      if (!fling) return;
      const n = loose.reduce((best, l, j) => (l.left < loose[best].left ? j : best), 0);
      const j = ARMS + n;
      for (const u of [uA, uB, uC, uD, uUnder, uState]) u.value[j].copy(u.value[i]);
      uState.value[j].y = 0;
      uPart.value[j].set(SORE, 1, 0);
      loose[n].left = 3;
      // Bruddet kastes høyest, og tuppen henger etter.
      loose[n].push.forEach((p, k) => p.copy(fling).multiplyScalar(1 - 0.12 * k).y += 13 - 3.2 * k);
    },

    // close er hvor mye av tåka som gjelder den, og own hvor mye den lyser selv.
    stand(close, own) { look.air.uClose.value = close; look.air.uOwn.value = own; },

    whole() { uPart.value.forEach((p, i) => p.set(0, i < ARMS ? 1 : 0, 0)); for (const l of loose) l.left = 0; },

    // hurt er 1 når den blir truffet og faller mot 0. dying går fra 0 til 1 mens den segner om.
    update(delta, { at, heading, look: eye, mouth = 0, hurt = 0, dying = 0, sleep = 0, lids = 0, arms: goals }) {
      time += delta;
      const speed = fresh ? 1e6 : 1;
      body.position.copy(at);
      body.rotation.y = heading;
      now.mouth = near(now.mouth, mouth, 7 * speed, delta);
      now.hurt = near(now.hurt, hurt, (hurt > now.hurt ? 9 : 2.5) * speed, delta);
      wide.value = now.mouth;
      lid.value = lids;
      look.air.uOut.value = look.air.uOwn.value * clamp(dying * 1.3 - 0.2, 0, 1);

      // Kroppen svaier tungt, og hodet følger båten.
      const bone = (name, x, y, z = 0) => joints.place(name).turn.copy(by[name].parent.turn).multiply(q.setFromAxisAngle(Y, y)).multiply(q.setFromAxisAngle(X, x)).multiply(q.setFromAxisAngle(Z, z));
      by.Rot.turn.identity();
      b.set(0, mix(20, 7, sleep), 0).add(at);
      b.subVectors(eye, b);
      const yaw = clamp(wrap(Math.atan2(b.x, b.z) - heading), -1.1, 1.1);
      const down = clamp(-Math.atan2(b.y, Math.hypot(b.x, b.z)), -0.3, 0.95);
      now.y = near(now.y, yaw, 2 * speed, delta);
      now.x = near(now.x, down, 2 * speed, delta);
      const sway = Math.sin(time * 0.55);
      // Et treff kaster overkroppen bakover, og når den dør, siger den om på siden.
      const lunge = 0.10 * now.mouth * (1 - now.hurt) - 0.20 * now.hurt - 0.10 * dying;
      const slump = 0.26 * dying + 0.10 * now.hurt * Math.sin(time * 5);
      bone('Kropp0', 0.02 + 0.02 * Math.sin(time * 0.8) + BENT[0] * sleep, now.y * 0.10, 0.035 * sway + slump * 0.6);
      bone('Kropp1', 0.05 + 0.03 * Math.sin(time * 0.8 - 0.7) + lunge + BENT[1] * sleep, now.y * 0.18, 0.05 * Math.sin(time * 0.55 - 0.6) + slump * 0.8);
      bone('Kropp2', 0.05 + 0.03 * Math.sin(time * 0.8 - 1.4) + lunge + BENT[2] * sleep, now.y * 0.22, 0.05 * Math.sin(time * 0.55 - 1.2) + slump);
      bone('Hode', now.x * 0.75 * (1 - 0.8 * sleep) - 0.12 - 2 * lunge + BENT[3] * sleep, now.y * 0.5, 0.06 * Math.sin(time * 0.55 - 2));
      bone('Kjeve', 0.03 * Math.sin(time * 1.3) + 0.62 * now.mouth - 0.05, 0);
      // Øynene er alltid på deg, også når hodet henger etter.
      for (const e of ['ØyeL', 'ØyeR']) bone(e, clamp(now.x * 0.25 + down - now.x, -0.3, 0.3), clamp(yaw - now.y, -0.35, 0.35));
      beard.forEach((names, i) => names.forEach((n, k) => {
        const w = time * 1.5 + i * 1.7 - k * 0.9;
        bone(n, 0.10 * Math.sin(w) - now.x * 0.18, 0, (i % 2 ? -1 : 1) * (0.05 * k + 0.12 * now.mouth) + 0.08 * Math.cos(w * 0.8));
      }));
      joints.apply();
      this.head.copy(by.Hode.at).applyAxisAngle(Y, heading).multiplyScalar(SIZE).add(at);

      ['ØyeL', 'ØyeR'].forEach((e, i) => this.eyes[i].copy(by[e].at).applyAxisAngle(Y, heading).multiplyScalar(SIZE).add(at));

      loose.forEach((l, n) => {
        if (l.left <= 0) return;
        l.left -= delta;
        [uA, uB, uC, uD].forEach((u, k) => {
          const p = u.value[ARMS + n];
          l.push[k].y -= 15 * delta;
          p.addScaledVector(l.push[k], delta);
          if (p.y < -1) l.push[k].multiplyScalar(Math.exp(-3 * delta)); // sjøen bremser den
        });
        if (l.left <= 0) uPart.value[ARMS + n].set(0, 0, 0);
      });

      goals.forEach(({ tip, power = 0, spit = 0, curl = 0.9 * power, whip = 0, lie = 0 }, i) => { // lie er 1 når armen ligger langs bunnen
        // Armen sitter på den siden der tuppen er, så den ikke krysser foran ansiktet.
        const arm = sides[i];
        const to = wrap(Math.atan2(tip.x - at.x, tip.z - at.z) - heading);
        arm.turn += wrap(to - arm.turn) * (1 - Math.exp(-2.5 * speed * delta));
        if (Math.abs(wrap(arm.turn)) > 0.4) arm.goal = Math.sign(wrap(arm.turn));
        arm.side = near(arm.side, arm.goal, 3 * speed, delta);
        const w = heading + arm.turn;
        const ahead = Math.max(0, Math.cos(arm.turn));
        const high = ROOTS[i] * (1 - 0.45 * ahead);
        // Roten følger kroppen når den svaier.
        const joint = by[high > 9 ? 'Kropp2' : high > 5 ? 'Kropp1' : 'Kropp0'];
        a.set(Math.sin(w - heading) * 0.13, high / SIZE, Math.cos(w - heading) * 0.13).sub(joint.rest).applyQuaternion(joint.turn).add(joint.at);
        uA.value[i].copy(a.applyAxisAngle(Y, heading).multiplyScalar(SIZE)).add(at);
        uD.value[i].copy(tip);
        out.set(Math.sin(w), 0, Math.cos(w));
        const far = b.subVectors(tip, uA.value[i]).length();
        // Først rett ut fra kroppen, så opp i en bue, og ned mot tuppen ovenfra.
        const [mid, end] = [uB.value[i], uC.value[i]];
        mid.copy(uA.value[i]).addScaledVector(out, 0.30 * far + 1.5).y += far * (0.14 + 0.36 * power);
        end.copy(tip).lerp(uA.value[i], 0.22).y += far * (0.12 + 0.40 * power);
        if (lie) { mid.y = mix(mid.y, tip.y + 1.5, lie); end.y = mix(end.y, tip.y + 0.3, lie); }
        // Armene foran bøyer seg ut til hver sin side, så ansiktet ikke blir skjult.
        const front = ahead * arm.side * (1 - 0.4 * power);
        b.set(Math.cos(heading), 0, -Math.sin(heading));
        mid.addScaledVector(b, 9 * front);
        end.addScaledVector(b, 11 * front);
        // Bevegelsen begynner innerst og går utover, så armen svinger som en pisk og ikke som en stang. whip gjør slaget fortere.
        if (fresh || arm.b.distanceTo(mid) > 60) { arm.b.copy(mid); arm.c.copy(end); arm.vb.set(0, 0, 0); arm.vc.set(0, 0, 0); }
        glide(arm.b, arm.vb, mid, 6 + 16 * whip, delta);
        glide(arm.c, arm.vc, end, 4 + 14 * whip, delta);
        mid.copy(arm.b);
        end.copy(arm.c);
        arm.curl = near(arm.curl, curl, (4 + 10 * whip) * speed, delta);
        // Undersiden vender ned og innover, mot det den vil ta.
        uUnder.value[i].set(eye.x - uA.value[i].x, 0, eye.z - uA.value[i].z).normalize().multiplyScalar(0.55).y = -0.85;
        uState.value[i].set(power, spit, arm.curl);
      });
      fresh = false;
    },

    dispose() {
      body.traverse((o) => { if (o.isMesh) o.material.dispose(); });
      arms.geometry.dispose();
      arms.material.dispose();
      root.removeFromParent();
    },
  };
}
