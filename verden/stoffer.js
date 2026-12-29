// Hva tingene i lobbyen er laget av: tre med årer, vevd stoff, krom, lakk med riper, plast, skinn og mat.
// Alt som er malt med paint() i formfarge.js, tegnes med det samme materialet, så stoffet følger med fargen i hvert hjørne og koster ingen nye tegnekall.
// Den røde fargen er fra 0 til litt over 1. Er tingen laget av noe, legges HOLD ganger nummeret til stoffet på, og materialet trekker det fra igjen.
import * as THREE from 'three';
import { AROUND, AROUND_UNIFORMS } from './flater.js';

const HOLD = 4;
// Årene i treet går langs x, y eller z. WOOD velger den lengste siden selv.
export const [WOOD, WOOD_X, WOOD_Y, WOOD_Z, CHROME, LACQUER, CLOTH, VINYL, PLASTIC, VELVET, FOOD, EMBER, PILE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Legger stoffet i fargen. rgb er tre tall for hvert hjørne.
export function pack(g, rgb, stuff) {
  let kind = stuff;
  if (stuff === WOOD) {
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new THREE.Vector3()).toArray();
    kind = 1 + size.indexOf(Math.max(...size));
  }
  for (let i = 0; i < rgb.length; i += 3) rgb[i] += HOLD * kind + 1;
}

// En eske med avrundede kanter. Kanten er det som fanger lyset, og uten den ser alt ut som klosser.
export function block(w, h, d, r = 0.008) {
  const half = [w, h, d].map((s) => s / 2);
  const e = Math.min(r, ...half.map((s) => s * 0.45));
  const [at, normal] = [[], []];
  // Et hjørne sett fra en av de tre sidene det er med i.
  const corner = (s, axis) => ({ p: half.map((k, i) => s[i] * (i === axis ? k : k - e)), n: [0, 1, 2].map((i) => (i === axis ? s[i] : 0)) });
  const add = (...list) => {
    const [a, b, c] = list.map((q) => new THREE.Vector3(...q.p));
    const out = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...list[0].n).add(new THREE.Vector3(...list[1].n)).add(new THREE.Vector3(...list[2].n)));
    for (const q of out < 0 ? [list[0], list[2], list[1]] : list) { at.push(...q.p); normal.push(...q.n); }
  };
  const four = (a, b, c, f) => { add(a, b, c); add(a, c, f); };
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const sign = (a, b, c) => { const s = [0, 0, 0]; s[axis] = a; s[u] = b; s[v] = c; return s; };
    for (const a of [-1, 1]) four(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(sign(a, b, c), axis)));
    for (const b of [-1, 1]) for (const c of [-1, 1]) four(corner(sign(-1, b, c), u), corner(sign(1, b, c), u), corner(sign(1, b, c), v), corner(sign(-1, b, c), v));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) add(...[0, 1, 2].map((axis) => corner([x, y, z], axis)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

// Settes på litMaterial() i monstre/figur.js. p er stedet på tingen, så mønsteret følger med når du tar den opp.
export function stuffed(shader) {
  Object.assign(shader.uniforms, AROUND_UNIFORMS);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('vSpot = position;', 'vSpot = position; vOn = normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vOn;
      ${AROUND}
      float kind_;`)
    .replace('void main() {', `vec3 sixOn(vec3 n) { vec3 q = n * n; return q.x * (n.x > 0.0 ? uSix[0] : uSix[1]) + q.y * (n.y > 0.0 ? uSix[2] : uSix[3]) + q.z * (n.z > 0.0 ? uSix[4] : uSix[5]); }
    void main() {`)
    .replace('#include <color_fragment>', `kind_ = floor(vColor.r / ${HOLD}.0);
      diffuseColor.rgb *= vec3(vColor.r - (kind_ > 0.5 ? kind_ * ${HOLD}.0 + 1.0 : 0.0), vColor.gb);`)
    .replace('vec3 wN = normalize(vWn), six = vSix;', /* glsl */`
      vec3 wN = normalize(vWn), six = vSix, stuff_ = vec3(0.0);
      if (kind_ > 0.5) {
        if (!gl_FrontFacing) wN = -wN;
        vec3 p = vSpot, eye = -normalize(vView), own = abs(vOn), c = outgoingLight;
        float far = length(vView), near = smoothstep(5.0, 1.2, far) * uFine;
        // Stedet på den siden vi ser, i meter.
        vec2 at = own.y > 0.65 ? p.xz : own.x > own.z ? p.zy : p.xy;
        float spots = texture2D(uNoise, at * 0.9 + p.y * 0.31).r, grain = texture2D(uNoise, at * 5.3).g;
        float h = 0.0, deep = 0.0;       // hvor høyt det er akkurat her, og hvor mye det betyr for lyset, i meter
        float gloss = 0.0, tight = 30.0, mirror = 0.0, rough_ = 0.4;
        vec3 metal = vec3(1.0);
        c *= 0.86 + 0.28 * spots;
        if (kind_ < 3.5) {               // tre
          float along = kind_ < 1.5 ? p.x : kind_ < 2.5 ? p.y : p.z;
          vec2 over = kind_ < 1.5 ? p.yz : kind_ < 2.5 ? p.xz : p.xy;
          float end_ = kind_ < 1.5 ? own.x : kind_ < 2.5 ? own.y : own.z;
          float side = over.x + over.y;
          float wave = texture2D(uNoise, vec2(along * 0.42, side * 1.9)).r;
          float ring = 0.5 + 0.5 * sin(end_ > 0.8 ? length(over) * 260.0 + wave * 9.0 : side * 95.0 + wave * 26.0);
          float line = texture2D(uNoise, vec2(along * 0.9, side * 17.0)).g;
          h = 0.45 * ring + 0.9 * line; deep = 0.0011;
          c *= mix(0.55, 1.42, smoothstep(0.2, 1.05, h)) * mix(vec3(0.92, 0.84, 0.74), vec3(1.07, 1.02, 0.96), ring);
          gloss = 0.1 + 0.12 * line; tight = 16.0;
        } else if (kind_ < 4.5) {        // krom, messing og stål
          float brush = texture2D(uNoise, at * vec2(1.4, 23.0)).r;
          metal = c * 1.25; c *= 0.34;
          mirror = 0.95 * (0.62 + 0.55 * smoothstep(0.3, 0.65, spots)); rough_ = 0.16 + 0.3 * grain; gloss = 0.9; tight = 70.0;
          h = brush; deep = 0.00012;
        } else if (kind_ < 5.5) {        // lakk på stål, slitt av i flekker
          float chip = smoothstep(0.725, 0.75, grain * 0.4 + texture2D(uNoise, at * 17.0).r * 0.6 + 0.22 * (spots - 0.5)) * uFine;
          float dust = texture2D(uNoise, at * 2.1).b;
          c *= 0.8 + 0.4 * dust;
          c = mix(c, c * 0.35 + vec3(0.05, 0.048, 0.045), chip * 0.8);
          h = -chip + 0.12 * grain; deep = 0.0008;
          gloss = 0.32 * (1.0 - 0.5 * chip); tight = 34.0; mirror = 0.05; rough_ = 0.5;
        } else if (kind_ < 6.5) {        // vevd stoff
          vec2 q = at * 620.0;
          float seen = smoothstep(1.6, 0.4, max(fwidth(q.x), fwidth(q.y))) * uFine;
          float thread = mix(0.5, 0.5 + 0.25 * (sin(q.x) * sign(sin(q.y * 0.5)) + sin(q.y)), seen);
          float tuft = texture2D(uNoise, at * vec2(9.0, 7.0)).r;
          h = 0.6 * thread + 0.8 * tuft; deep = 0.0016;
          c *= (0.66 + 0.4 * thread) * (0.72 + 0.6 * tuft);
          float edge = 1.0 - max(dot(wN, eye), 0.0);
          stuff_ += outgoingLight * edge * edge * 0.5; // loet i kanten fanger lyset
        } else if (kind_ < 7.5) {        // skinn og vinyl
          float cell = texture2D(uNoise, at * 11.0).r;
          h = 0.5 * smoothstep(0.34, 0.56, cell) + 0.3 * grain; deep = 0.0007;
          c *= 0.78 + 0.3 * smoothstep(0.3, 0.6, cell);
          gloss = 0.4; tight = 20.0; mirror = 0.1; rough_ = 0.55;
        } else if (kind_ < 8.5) {        // plast, gummi, glass og emalje
          c = outgoingLight * (0.93 + 0.14 * spots);
          gloss = 0.75; tight = 90.0; mirror = 0.07; rough_ = 0.18;
          h = grain; deep = 0.0001;
        } else if (kind_ < 9.5) {        // fløyel
          float lay = texture2D(uNoise, at * vec2(3.0, 1.1)).r, edge = 1.0 - max(dot(wN, eye), 0.0);
          c *= 0.42 + 0.75 * lay * lay * 1.7;
          stuff_ += outgoingLight * (0.16 + 1.5 * edge * edge * edge) * (0.4 + 0.9 * lay);
          h = grain; deep = 0.0006;
        } else if (kind_ < 10.5) {       // mat og frukt
          float dot_ = smoothstep(0.62, 0.72, texture2D(uNoise, at * 8.0).g);
          c *= (0.88 + 0.24 * grain) * (1.0 - 0.16 * dot_);
          h = grain; deep = 0.0008; gloss = 0.3; tight = 26.0;
        } else if (kind_ < 11.5) {       // glør og lyspærer
          stuff_ += outgoingLight * (1.1 + 0.5 * spots);
        } else {                         // teppe med lo
          float lo_ = texture2D(uNoise, at * 13.0).r, big = texture2D(uNoise, at * 2.3).g;
          float seen = mix(0.5, lo_, near * 0.7 + 0.3);
          c *= (0.4 + 1.15 * seen) * (0.78 + 0.44 * big);
          h = lo_ + 0.5 * big; deep = 0.005;
        }
        if (near > 0.0 && deep > 0.0) {
          vec3 px = dFdx(vView), py = dFdy(vView), a = cross(py, wN), b = cross(wN, px);
          float det = dot(px, a);
          vec3 slope = (dFdx(h) * a + dFdy(h) * b) * sign(det);
          float steep = deep * near / max(abs(det), 1e-9);
          wN = normalize(wN - slope * min(steep, 0.9 / max(length(slope), 1e-9)));
        }
        six = sixOn(wN);
        float rim = pow(1.0 - max(dot(wN, eye), 0.0), 4.0);
        vec3 back = reflect(-eye, wN);
        float lamp = pow(max(dot(back, normalize(vec3(0.28, 1.0, 0.2))), 0.0), tight) + 0.5 * pow(max(dot(back, normalize(vec3(-0.55, 0.6, -0.4))), 0.0), tight);
        stuff_ += gloss * lamp * uSix[2] * mix(vec3(1.0), metal, step(3.5, kind_) * step(kind_, 4.5));
        if (mirror > 0.0) {
          // Rommet slik det speiler seg: lyst tak, mørk stripe i øyehøyde og litt lys fra gulvet. Bildet av rommet legges oppå når det finnes.
          vec3 room = uSix[2] * (0.05 + 0.75 * smoothstep(0.12, 0.75, back.y)) + uSix[3] * 0.35 * smoothstep(0.0, -0.7, back.y);
          room = mix(room, room * 0.45 + 1.5 * around(back, rough_), uAroundOn);
          stuff_ += room * (mirror + (1.0 - mirror) * rim) * mix(metal, vec3(1.0), rim);
        }
        outgoingLight = c;
      }`)
    .replace('vec3 sheen = vec3(0.0);', 'vec3 sheen = stuff_;');
}

// Hva en farge er laget av når den brukes på møbler og utstyr. Alt annet må si det selv.
const MADE = new Map([
  [CHROME, ['#c9ced2', '#d5dade', '#e4e8ea', '#8d979c', '#b9bec4', '#d9dde2', '#c9ced4', '#e2b43a', '#c99a2e', '#ffc93a', '#565d62', '#b9bec0', '#e3bd6a', '#e8bf66']],
  [WOOD, ['#8a5c34', '#6a4727', '#5d3a22', '#8a5a30', '#7a4a22', '#4c3620', '#3a2418', '#d9975a', '#8f4a40', '#a97842', '#7a4a24', '#5a3a1e', '#7a5230', '#e2b06a', '#7a4a26', '#4a2a16', '#6b4a1c', '#c98f4e', '#2e1b0f']],
  [LACQUER, ['#22292c', '#23272a', '#2c3134', '#30373a', '#3a4346', '#4c5c60', '#7e8b90', '#3b2a1c', '#15191b', '#ff6a1f', '#ffcf3a', '#e0672a']],
].flatMap(([kind, list]) => list.map((c) => [c, kind])));
export const madeOf = (colour) => (typeof colour === 'string' ? MADE.get(colour) : undefined);
