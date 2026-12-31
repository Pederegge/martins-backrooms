// Formen på krigsskipene: et langt, smalt skrog med høy baug, to tårn framme, bro med vindusrekke, radarmast, to skorsteiner og et tårn akter.
// Skipet er bygget i to halvdeler som møtes ved z = 0, så det kan knekke. Baugen peker mot lavere z. Alt er i skipets egne mål, om lag 38 langt.
import * as THREE from 'three';
import { Pile, air } from './ruinlys.js';

const smooth = THREE.MathUtils.smoothstep;
export const STEEL = [0.5, 0.56, 0.62];
export const DARK = [0.17, 0.19, 0.21];
const PALE = STEEL.map((v) => v * 1.18);
const DECK = [0.27, 0.3, 0.32];
const BELOW = [0.42, 0.16, 0.12];  // bunnmalingen
const RIBS = 28;
const [STERN, LONG, WIDE] = [18, 35.5, 2.35];

// Et snitt gjennom skroget. t går fra akterspeilet til baugen.
function rib(t) {
  const bow = smooth(t, 0.55, 1), narrow = Math.max(0, (t - 0.42) / 0.58);
  const wide = WIDE * Math.sqrt(Math.max(0, 1 - narrow ** 2.1)) * (0.84 + 0.16 * smooth(t, 0, 0.22)) + 0.03;
  const z = STERN - LONG * t;
  // Baugen er høy og faller utover, og ved vannet er den mye smalere enn ved rekka.
  return { z, rake: 3 * bow ** 2, wide, top: 1.75 + (t > 0.34 ? 0.55 * smooth(t, 0.34, 0.37) : 0) + 1.5 * bow ** 1.5, line: wide * (0.95 - 0.5 * bow), keel: -1.6 + 1.1 * bow ** 3 };
}
export const deckAt = (z) => rib((STERN - z) / LONG).top;

function hull(pile, from, to) {
  const at = (r, x, y, lean) => [x, y, r.z - r.rake * lean];
  for (let i = Math.round(from * RIBS); i < Math.round(to * RIBS); i++) {
    const [p, q] = [rib(i / RIBS), rib((i + 1) / RIBS)];
    for (const s of [-1, 1]) {
      const band = (r, k) => [at(r, s * r.wide, r.top, 1), at(r, s * (r.wide * 0.45 + r.line * 0.55), r.top * 0.5 + 0.2, 0.55), at(r, s * r.line, 0.38, 0.25), at(r, s * r.line * 0.97, 0.08, 0.18), at(r, s * 0.1, r.keel, 0)][k];
      for (const [k, tint] of [STEEL.map((v) => v * (i % 5 ? 1.03 : 0.95)), STEEL.map((v) => v * 0.92), DARK, BELOW].entries()) {
        const quad = [band(p, k), band(q, k), band(q, k + 1), band(p, k + 1)];
        pile.quad(...(s < 0 ? quad : [quad[1], quad[0], quad[3], quad[2]]), tint, null, 0.3);
      }
      // Rekka: stolper og to vaiere.
      const [f, g] = [at(p, s * p.wide * 0.96, p.top, 1), at(q, s * q.wide * 0.96, q.top, 1)];
      pile.rod(f, [f[0], f[1] + 0.62, f[2]], 0.025, STEEL, 4);
      for (const h of [0.32, 0.62]) pile.rod([f[0], f[1] + h, f[2]], [g[0], g[1] + h, g[2]], 0.016, STEEL, 3);
    }
    pile.quad(at(p, -p.wide, p.top, 1), at(p, p.wide, p.top, 1), at(q, q.wide, q.top, 1), at(q, -q.wide, q.top, 1), DECK, null, 0.3);
  }
  // Tverrskottene. Der det knekker, er stålet revet opp.
  for (const [t, s] of [[from, 1], [to, -1]]) {
    const r = rib(t);
    const edge = [[-r.wide, r.top], [r.wide, r.top], [r.line, 0.1], [0.1, r.keel], [-r.line, 0.1]].map(([x, y]) => [x, y, r.z - (t === 1 ? r.rake : 0)]);
    const mid = [0, 0.6, r.z];
    for (let i = 0; i < 5; i++) { const [k, l] = [edge[i], edge[(i + 1) % 5]]; pile.quad(...(s > 0 ? [mid, l, k, k] : [mid, k, l, l]), t > 0 && t < 1 ? DARK : STEEL); }
    if (t > 0 && t < 1) for (let i = 0; i < 12; i++) {
      const x = (i / 11 - 0.5) * 4.4, y = i % 2 ? r.top : 0.2 + 1.4 * Math.abs(Math.sin(i * 4));
      pile.box([x, y, r.z + s * -0.22], [0.5, 0.07, 0.9], { tint: i % 3 ? DARK : STEEL, skew: 0.8, seed: i, turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5 * Math.sin(i * 9), i, 0.6 * Math.cos(i * 5))) });
    }
  }
}

// Et hus på dekket, med skrå hjørner foran og vegger som heller innover, så det er formet som et krigsskip og ikke som en kasse.
function house(pile, [z0, z1], [y0, y1], wide, { chamfer = 0.6, lean = 0.1, front = 0.2, tint = PALE } = {}) {
  const foot = [[-1, 1, 0], [1, 1, 0], [1, 0, chamfer], [1, 0, -chamfer], [-1, 0, -chamfer], [-1, 0, chamfer]].map(([s, back, c]) => {
    const [x, z] = [c < 0 ? s * (wide + c) : s * wide, back ? z1 : z0 + Math.max(0, c)];
    return { low: [x, y0, z], high: [x - Math.sign(x) * lean, y1, back ? z - lean : z + front] };
  });
  const mid = [0, y1, (z0 + z1) / 2];
  foot.forEach((p, i) => {
    const q = foot[(i + 1) % foot.length];
    pile.quad(p.low, q.low, q.high, p.high, [tint.map((v) => v * 0.86), tint.map((v) => v * 0.86), tint, tint], null, 0.3);
    pile.quad(mid, p.high, q.high, q.high, DECK, null, 0.3);
  });
}

// En skorstein: bredere enn den er tykk, skrå bakover og svart på toppen.
function funnel(pile, z, y0, y1) {
  const ring = (y, k) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [Math.sin(a) * 0.72 * k, y, z + (y - y0) * 0.16 + Math.cos(a) * 1.05 * k]; });
  const levels = [[y0, 1.08, PALE], [y0 + (y1 - y0) * 0.76, 0.94, PALE], [y1, 0.92, DARK]];
  for (let n = 0; n < 2; n++) {
    const [low, high] = [ring(levels[n][0], levels[n][1]), ring(levels[n + 1][0], levels[n + 1][1])];
    low.forEach((p, i) => pile.quad(p, low[(i + 1) % 14], high[(i + 1) % 14], high[i], levels[n + 1][2], null, 0.3));
  }
  const top = ring(y1 - 0.12, 0.86), mid = [0, y1 - 0.12, z + (y1 - y0) * 0.16];
  top.forEach((p, i) => pile.quad(mid, p, top[(i + 1) % 14], top[(i + 1) % 14], [0.04, 0.04, 0.04]));
  for (const s of [-1, 1]) pile.rod([s * 0.5, y0, z - 1.1], [s * 0.5, y1 + 0.3, z - 0.75], 0.05, DARK, 5);
}

// Hvor det som rører på seg, sitter: kanonene, rakettstativet, lyset i broa, brannene og toppen av skorsteinene.
export const PLACES = {
  guns: { bow: [0, 3.0, -11.9], high: [0, 3.95, -9], stern: [0, 1.95, 13.6] },
  rack: [0, 4.05, 8.6],
  bridge: [0, 6, -6.2],
  fire: { fore: [0.4, 3.2, -8.4], aft: [-0.3, 3.4, 5.4] },
};

export function build() {
  const [fore, aft] = [new Pile(), new Pile()];
  hull(aft, 0, 0.5);
  hull(fore, 0.5, 1);
  // Framme: soklene til tårnene, broa i to etasjer og masta.
  fore.tube([0, 2.2, -11.9], [0, 3.05, -11.9], 1, DARK, 18);
  house(fore, [-10.4, -7.2], [2.2, 3.35], 1.55, { chamfer: 0.7 });
  fore.tube([0, 3.3, -9], [0, 4, -9], 1, DARK, 18);
  house(fore, [-7.6, -1.2], [2.2, 4.3], 1.95, { chamfer: 0.8 });
  house(fore, [-7.3, -3], [4.3, 5.55], 1.75, { chamfer: 0.8 });
  house(fore, [-7.5, -3.6], [5.55, 6.4], 1.85, { chamfer: 0.8, lean: 0.02, front: -0.12, tint: DARK.map((v) => v * 1.1) }); // vindusrekka ligger i skygge
  house(fore, [-7.7, -3.3], [6.4, 6.62], 2, { chamfer: 0.85, lean: 0, front: 0 });
  for (const s of [-1, 1]) {
    house(fore, [-6.2, -4.7], [5.4, 5.62], 2.35, { chamfer: 0.1, lean: 0, front: 0 }); // bruvingene
    fore.rod([s * 0.75, 6.6, -3.4], [0, 10.4, -3.9], 0.09, STEEL, 6);
    fore.rod([s * 1.5, 9, -3.9], [0, 9, -3.9], 0.05, STEEL, 5);
    fore.rod([s * 1.45, 9, -3.9], [s * 1.7, 2.6, 0], 0.014, DARK, 3);
    fore.tube([s * 1.5, 4.7, -2.3], [s * 1.5, 4.7, -1.4], 0.26, PALE, 10); // redningsflåter
  }
  fore.rod([0, 6.6, -4.9], [0, 10.4, -3.9], 0.09, STEEL, 6);
  fore.rod([0, 10.3, -3.9], [0, 13, -3.9], 0.05, STEEL, 5);
  fore.box([0, 8.3, -4.1], [2.7, 0.5, 0.12], { tint: DARK });   // radaren
  fore.box([0, 10.4, -3.9], [0.9, 0.3, 0.9], { tint: PALE });
  fore.add(new THREE.SphereGeometry(0.52, 16, 10), new THREE.Matrix4().makeTranslation(0, 7.1, -5.9), PALE); // ildlederen
  funnel(fore, -1.4, 4.1, 7.6);
  // Akter: den andre skorsteinen, dekkshuset med rakettene, og tårnet.
  house(aft, [0.9, 11], [1.75, 3.2], 1.6, { chamfer: 0.4 });
  funnel(aft, 3.2, 3.1, 7);
  house(aft, [6.6, 10.5], [3.2, 3.7], 1.3, { chamfer: 0.3 });
  aft.tube([0, 1.75, 13.6], [0, 2, 13.6], 1, DARK, 18);
  aft.rod([0, 3.2, 5.9], [0, 9.2, 6.3], 0.09, STEEL, 6);
  aft.rod([-1.2, 7.6, 6.2], [1.2, 7.6, 6.2], 0.04, STEEL, 5);
  for (const s of [-1, 1]) {
    for (const z of [2.6, 4.4]) aft.tube([s * 1.75, 2.1, z], [s * 1.75, 2.1, z + 1.5], 0.3, PALE, 10);
    aft.box([s * 1.4, 2.05, 16.4], [0.5, 0.5, 1.8], { tint: DARK });
    aft.rod([s * 1.2, 7.6, 6.2], [s * 1.6, 1.9, 11], 0.014, DARK, 3);
  }
  return { fore, aft };
}

// Rutene i broa: mange små i rad, slik at skipet ser stort ut. Resten er noen få koøyer og lyktene i mastene.
export function panes() {
  const out = [];
  const pane = (w, h, turn, x, y, z) => out.push(new THREE.PlaneGeometry(w, h).rotateY(turn).translate(x, y, z));
  for (let i = 0; i < 6; i++) pane(0.3, 0.34, Math.PI, (i - 2.5) * 0.37, 6, -7.62);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) pane(0.38, 0.34, (s * Math.PI) / 2, s * 1.87, 6, -6.3 + i * 0.5);
    for (const [y, z] of [[3.4, -5.6], [3.4, -4.4], [3.4, -3.2]]) pane(0.17, 0.17, (s * Math.PI) / 2, s * 1.94, y, z);
  }
  out.push(new THREE.SphereGeometry(0.11, 8, 6).translate(0, 13, -3.9));
  return out;
}

// Nummeret på baugen, malt i hvitt med mørk skygge. which er 0, 1 eller 2.
const NAMES = ['47', '12', '31'];
let sheet = null;
export function number(which) {
  if (!sheet) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 384 });
    const pen = canvas.getContext('2d');
    Object.assign(pen, { font: '900 118px Arial, sans-serif', textAlign: 'center', textBaseline: 'middle' });
    NAMES.forEach((name, i) => { pen.fillStyle = '#000'; pen.fillText(name, 134, 70 + i * 128); pen.fillStyle = '#fff'; pen.fillText(name, 128, 64 + i * 128); });
    sheet = new THREE.CanvasTexture(canvas);
    sheet.anisotropy = 4;
  }
  const g = new THREE.BufferGeometry();
  const [place, uv, index] = [[], [], []];
  const [z0, z1] = [-10.2, -13.4];
  for (const s of [-1, 1]) {
    const k = place.length / 3;
    const side = (z, h) => { const r = rib((STERN - z) / LONG); const y = r.top * 0.5 + 0.2 + h * (r.top * 0.5 - 0.2); return [s * ((r.wide * 0.45 + r.line * 0.55) * (1 - h) + r.wide * h + 0.03), y, z - r.rake * (0.55 + 0.45 * h)]; };
    for (const [z, u] of [[z0, s > 0 ? 0 : 1], [z1, s > 0 ? 1 : 0]]) for (const h of [0.02, 0.86]) { place.push(...side(z, h)); uv.push(u, 1 - (which + 1 - (h > 0.5 ? 1 : 0)) / 3); }
    index.push(k, k + 2, k + 3, k, k + 3, k + 1);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return [g, sheet];
}

// Svart røyk som velter opp fra skipene og driver med vinden. Alle kildene er én tegning. sources er [x, y, z, hvor mye].
const [COLUMNS, EACH] = [6, 22];
class Sources {
  set(i, at, much) { this.sources[i].set(at.x, at.y, at.z, much); }

  show() { this.mesh.visible = this.sources.some((s) => s.w > 0.01); }

  clear() { for (const s of this.sources) s.w = 0; this.mesh.visible = false; }
}

export class Smoke extends Sources {
  constructor(group, noise) {
    super();
    const plane = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: COLUMNS * EACH }, (_, i) => [Math.floor(i / COLUMNS) / EACH, i % COLUMNS]).flat()), 2));
    g.instanceCount = COLUMNS * EACH;
    this.sources = Array.from({ length: COLUMNS }, () => new THREE.Vector4());
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...air, uNoise: noise, uFrom: { value: this.sources } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec2 kind; uniform vec4 uFrom[${COLUMNS}]; uniform float uTime; varying vec2 vAt; varying float vAge, vSeed, vMuch, vFar;
        void main() {
          vec4 from = uFrom[int(kind.y + 0.5)];
          vAge = fract(kind.x + uTime * 0.13 + kind.y * 0.17); vSeed = kind.x * 7.3 + kind.y * 2.1; vMuch = from.w;
          float t = vAge * 7.7;
          vec3 c = from.xyz + vec3(3.1 * t + 0.16 * t * t, 5.2 * (1.0 - exp(-t * 0.42)) / 0.42 * (0.55 + 0.45 * from.w), 0.9 * t) + (0.35 + 0.35 * t) * vec3(sin(vSeed * 9.0), 0.5 * cos(vSeed * 13.0), cos(vSeed * 7.0));
          float s = (1.1 + 5.6 * sqrt(vAge)) * (0.6 + 0.5 * from.w);
          vec3 view = normalize(c - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
          vAt = position.xy; vFar = distance(c, cameraPosition);
          gl_Position = vMuch > 0.01 ? projectionMatrix * viewMatrix * vec4(c + (right * position.x + up * position.y) * s, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uDim, uTime; uniform vec3 uSoft, uLow; varying vec2 vAt; varying float vAge, vSeed, vMuch, vFar;
        void main() {
          float r = length(vAt), n = texture2D(uNoise, vAt * 0.17 + vSeed + vec2(0.0, -vAge * 0.3)).r * 0.65 + texture2D(uNoise, vAt * 0.45 - vSeed).g * 0.35;
          float a = smoothstep(1.0, 0.3, r + (0.5 - n) * 1.2) * smoothstep(1.0, 0.72, r) * smoothstep(0.0, 0.06, vAge) * pow(1.0 - vAge, 1.3) * smoothstep(5.0, 18.0, vFar);
          vec3 c = vec3(0.022, 0.022, 0.026) + uSoft * 0.2 * n + vec3(0.9, 0.3, 0.05) * smoothstep(0.1, 0.0, vAge) * smoothstep(0.7, 1.0, vMuch) * 0.6; // nederst lyser brannen den opp
          gl_FragColor = vec4(mix(c, uLow, 0.45 * (1.0 - exp(-vFar * 0.006))) * uDim, a * 0.8 * min(1.0, vMuch * 1.4));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    group.add(this.mesh);
  }
}

// Brannene om bord. Tre tunger ved hver kilde, som alltid snur seg mot deg og holder seg loddrette når skipet heller.
export class Blaze extends Sources {
  constructor(group, noise) {
    super();
    const plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: COLUMNS * 4 }, (_, i) => [i % 4, Math.floor(i / 4)]).flat()), 2));
    g.instanceCount = COLUMNS * 4;
    this.sources = Array.from({ length: COLUMNS }, () => new THREE.Vector4());
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...air, uNoise: noise, uFrom: { value: this.sources } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec2 kind; uniform vec4 uFrom[${COLUMNS}]; varying vec2 vAt; varying float vSeed, vFar;
        void main() {
          vec4 from = uFrom[int(kind.y + 0.5)];
          float k = kind.x; vSeed = k * 0.37 + kind.y * 0.21;
          vec3 c = from.xyz + from.w * vec3((k - 1.5) * 0.34, -0.1, 0.25 * sin(k * 5.0));
          vec3 view = c - cameraPosition; vFar = length(view);
          vec3 right = normalize(cross(vec3(view.x, 0.0, view.z), vec3(0.0, 1.0, 0.0)) + 1e-5);
          vAt = vec2(position.x, position.y);
          gl_Position = from.w > 0.01 ? projectionMatrix * viewMatrix * vec4(c + right * position.x * from.w * (1.25 - 0.14 * k) + vec3(0.0, position.y * from.w * (2.1 - 0.35 * k), 0.0), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uDim, uTime; varying vec2 vAt; varying float vSeed, vFar;
        void main() {
          float t = uTime + vSeed * 31.0, y = vAt.y;
          float sway = texture2D(uNoise, vec2(vAt.x * 0.35 + vSeed, y * 0.35 - t * 0.3)).r - 0.5;
          float lick = texture2D(uNoise, vec2(vAt.x * 0.8 - vSeed, y * 0.5 - t * 0.55)).g;
          float wide = 0.38 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.02, 0.18, y);
          float body = smoothstep(wide, wide * 0.15, abs(vAt.x + sway * 0.6 * y));
          float heat = body * smoothstep(0.1 + 0.85 * y, 0.5 + 0.75 * y, lick + 0.42 * body) * smoothstep(1.0, 0.7, y);
          vec3 c = mix(mix(vec3(0.8, 0.1, 0.01), vec3(1.0, 0.45, 0.07), smoothstep(0.1, 0.6, heat)), vec3(1.0, 0.82, 0.44), smoothstep(0.6, 1.0, heat * (1.15 - y)));
          gl_FragColor = vec4(c * heat * 1.5 * uDim * exp(-vFar * 0.004), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    group.add(this.mesh);
  }
}
