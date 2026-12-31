// Slik ser strømsverdet ut: et bredt, slitt blad med gravert skrift, og et hjalt av bronse med hodeskaller.
// Det er det samme sverdet hele veien. For hver del får det noe nytt man ser:
//   1 en ny, slipt egg på hver side, så bladet blir bredere og lengre
//   2 en elektrochip ved roten av bladet, som får skriften til å lyse og strømmen til å gå
//   3 kobberspoler på begge sider
//   4 et rolig, glatt blad med en lysende linje langs hele eggen, og full strøm
import * as THREE from 'three';
import { AROUND, AROUND_UNIFORMS } from '../verden/flater.js';

export const NOISE = /* glsl */`
  float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
  float wave(float x, float seed) { float i = floor(x), f = fract(x); return mix(rand(i + seed), rand(i + 1.0 + seed), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
  float rand2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(rand2(i), rand2(i + vec2(1, 0)), f.x), mix(rand2(i + vec2(0, 1)), rand2(i + 1.0), f.x), f.y); }
`;
// Metallet speiler et tenkt rom: mørkt under, lys ovenfra og en kald stripe fra siden. Oppå det kommer det som er rundt deg på ordentlig.
export const MIRROR_UNIFORMS = AROUND_UNIFORMS;
export const MIRROR = /* glsl */`
  ${AROUND}
  vec3 room(vec3 r) {
    vec3 c = mix(vec3(0.03, 0.035, 0.04), vec3(0.34, 0.37, 0.40), smoothstep(-0.25, 0.9, r.y));
    c += vec3(1.0, 0.93, 0.82) * 1.5 * pow(max(dot(r, normalize(vec3(0.35, 0.8, 0.45))), 0.0), 18.0);
    c += vec3(0.45, 0.65, 0.85) * 0.7 * pow(max(dot(r, normalize(vec3(-0.85, 0.25, -0.3))), 0.0), 10.0);
    return c * (1.0 - 0.45 * uAroundOn) + around(r, 0.22) * 1.5;
  }
`;

export const BRONZE = [0.48, 0.25, 0.10];
export const DARK = [0.10, 0.10, 0.12];
export const GRIP = [0.05, 0.04, 0.045];
export const COPPER = [0.85, 0.36, 0.14];
export const STEEL = [0.55, 0.56, 0.58];

// --- Bygging: mange små former blir til én, så hele hjaltet tegnes i én omgang ---

export class Kit {
  constructor() { this.position = []; this.normal = []; this.tint = []; }

  // shade gir hvor mørkt det er i hvert punkt, sett fra selve formen.
  add(geometry, tint, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, shade = () => 1 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3().setScalar(1).multiply(Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size)));
    const { position, normal } = g.attributes;
    const p = new THREE.Vector3();
    const around = new THREE.Matrix3().getNormalMatrix(place);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const k = shade(p);
      this.tint.push(tint[0] * k, tint[1] * k, tint[2] * k);
      p.applyMatrix4(place);
      this.position.push(p.x, p.y, p.z);
      p.fromBufferAttribute(normal, i).applyMatrix3(around).normalize();
      this.normal.push(p.x, p.y, p.z);
    }
    return this;
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    return new THREE.Mesh(g, material);
  }
}

// En hodeskalle med ansiktet langs Z. Den er omtrent 1 i radius.
export function skull() {
  const g = new THREE.SphereGeometry(1, 34, 26);
  const { position } = g.attributes;
  const v = new THREE.Vector3();
  const dent = (x, y, r) => Math.exp(-(((v.x - x) ** 2 + (v.y - y) ** 2) / (r * r)));
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const face = Math.max(0, v.z);
    const jaw = THREE.MathUtils.smoothstep(-v.y, 0.15, 0.7);
    let z = v.z;
    if (face > 0) {
      z -= 0.75 * (dent(0.38, 0, 0.25) + dent(-0.38, 0, 0.25)) * face;
      z -= 0.5 * dent(0, -0.36, 0.14) * face;
      z += 0.16 * dent(0, 0.32, 0.5) * face;
      if (jaw > 0.3 && Math.abs(v.y + 0.62) < 0.2) z -= 0.07 * Math.abs(Math.sin(v.x * 16));
    }
    position.setXYZ(i, v.x * (1 - 0.36 * jaw), v.y * 1.08 - 0.12 * jaw, z * (1 - 0.22 * jaw * (v.z < 0 ? 1.6 : 0)));
  }
  g.computeVertexNormals();
  return g;
}
export const pits = (p) => {
  if (p.z < 0) return 0.7;
  const eye = Math.exp(-(((Math.abs(p.x) - 0.38) ** 2 + p.y ** 2) ** 2) / 0.006);
  const nose = Math.exp(-(((p.x * 1.4) ** 2 + (p.y + 0.4) ** 2) ** 2) / 0.0006);
  const teeth = p.y < -0.62 && p.y > -1 ? 0.55 * Math.abs(Math.cos(p.x * 14)) + (Math.abs(p.y + 0.82) < 0.05 ? 0.4 : 0) : 0;
  return 1.25 * (1 - 0.96 * Math.min(1, eye + nose + teeth));
};

export const lathe = (rows, parts = 14) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), parts);

// --- Bladet ---

const ROOT = 0.05;      // så langt over hånden begynner bladet
const WIDE = 0.034;     // halve bredden
const TIP = 0.84;       // her begynner spissen

// across er tvers over bladet, fra -1 til 1. Tverrsnittet har egg, flate og en renne i midten.
const PROFILE = [[-1, 0], [-0.74, 0.0068], [-0.2, 0.0072], [-0.13, 0.0036], [0.13, 0.0036], [0.2, 0.0072], [0.74, 0.0068], [1, 0]];

function bladeGeometry() {
  const position = [];
  const uv = [];
  const width = (y) => (y < TIP ? 1 - 0.1 * y : (1 - 0.1 * TIP) * Math.sqrt(Math.max(0, 1 - ((y - TIP) / (1 - TIP)) ** 1.7)));
  const rows = [0, 0.2, 0.36, 0.42, 0.62, 0.76, TIP, 0.88, 0.92, 0.95, 0.975, 0.99, 1];
  const at = (k, y, side) => {
    const [x, z] = PROFILE[k];
    const w = width(y);
    const full = THREE.MathUtils.smoothstep(y, 0.36, 0.42); // renna slutter der skriften begynner
    const deep = Math.abs(x) < 0.15 ? THREE.MathUtils.lerp(z, 0.0074, full) : z;
    return [x * w * WIDE, y, side * deep * Math.min(1, w * 1.3)];
  };
  for (const side of [1, -1]) for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < PROFILE.length - 1; k++) {
    const quad = [[k, rows[i]], [k + 1, rows[i]], [k + 1, rows[i + 1]], [k, rows[i + 1]]];
    for (const n of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      position.push(...at(...quad[n], side));
      uv.push(PROFILE[quad[n][0]][0] * side, quad[n][1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// En slipt kant langs den ene siden av bladet: tykk innerst og skarp ytterst, smalere mot begge ender.
function rim(m, out, thick, from = -0.002) {
  const position = [];
  const rows = Array.from({ length: 25 }, (_, i) => 0.17 + (i / 24) * 0.755);
  const point = (y, k) => {
    const along = (y - 0.17) / 0.755;
    const swell = Math.sin(Math.PI * along) ** 0.55;
    const w = (y < TIP ? 1 - 0.1 * y : (1 - 0.1 * TIP) * Math.sqrt(Math.max(0, 1 - ((y - TIP) / (1 - TIP)) ** 1.7))) * WIDE;
    return [m * (w + (k === 2 ? out : from) * swell), y + ROOT, [thick, -thick, 0][k] * swell];
  };
  for (let i = 0; i < rows.length - 1; i++) for (const [j, k] of [[0, 2], [2, 1]]) {
    const quad = [point(rows[i], j), point(rows[i], k), point(rows[i + 1], k), point(rows[i + 1], j)];
    for (const n of m > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) position.push(...quad[n]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

// Skriften på bladet er vår egen: tegn satt sammen av streker og buer, i to linjer.
let script = null;
function carving() {
  if (script) return script;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 1024, 256);
  pen.strokeStyle = pen.fillStyle = '#fff';
  pen.lineWidth = 11;
  pen.lineCap = 'round';
  let seed = 5;
  const next = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (const line of [0, 1]) for (let i = 0; i < 13; i++) {
    const x = 50 + i * 72 + (line ? 20 : 0);
    const y = 24 + line * 128;
    const [w, h] = [40, 80];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x, y + h);
    const [first, second] = [next(5), next(5)];
    for (const [k, top] of [[first, 0], [second, h / 2]]) {
      if (k === 0) { pen.moveTo(x, y + top); pen.lineTo(x + w, y + top + h / 4); pen.lineTo(x, y + top + h / 2); }
      if (k === 1) { pen.moveTo(x + w, y + top + h / 4); pen.arc(x + w / 2, y + top + h / 4, w / 2 - 2, 0, Math.PI * 1.5); }
      if (k === 2) { pen.moveTo(x, y + top + h / 2); pen.lineTo(x + w, y + top); }
      if (k === 3) { pen.moveTo(x + w, y + top); pen.lineTo(x + w, y + top + h / 2); pen.moveTo(x, y + top + h / 4); pen.lineTo(x + w, y + top + h / 4); }
      if (k === 4) { pen.moveTo(x + w / 2 + 8, y + top + h / 4); pen.arc(x + w / 2, y + top + h / 4, 7, 0, Math.PI * 2); }
    }
    pen.stroke();
  }
  script = new THREE.CanvasTexture(canvas);
  script.generateMipmaps = true;
  script.anisotropy = 4;
  return script;
}

const VERTEX = /* glsl */`
  varying vec3 vN, vWorld;
  void place() {
    vN = mat3(modelMatrix) * normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// Metallet på hjaltet og delene. tint er fargen, og glow gjør det lysende.
export function metal(uniforms, glow = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...MIRROR_UNIFORMS, ...uniforms, uGlow: { value: glow } },
    vertexShader: `attribute vec3 tint; varying vec3 vTint, vAt; ${VERTEX} void main() { vTint = tint; vAt = position; place(); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uPower, uFlash, uGlow; uniform vec3 uColour; varying vec3 vTint, vAt, vN, vWorld; ${NOISE} ${MIRROR}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
        float worn = cloud(vAt.xy * 260.0 + vAt.z * 190.0);
        vec3 c = vTint * room(reflect(-view, n)) * (1.1 + 0.8 * worn) + vTint * (0.10 + 0.10 * n.y);
        c += uColour * (uGlow + uFlash * 0.3) * (0.7 + 0.3 * sin(uTime * 3.0 - vAt.y * 40.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Hele sverdet. Skaftet er i origo, og bladet peker langs Y.
export function swordMesh() {
  const root = new THREE.Group();
  const uniforms = { ...MIRROR_UNIFORMS, uTime: { value: 0 }, uPower: { value: 0 }, uFlash: { value: 0 }, uLive: { value: 0 }, uColour: { value: new THREE.Color() }, uScript: { value: carving() } };
  const steel = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; ${VERTEX} void main() { vUv = uv; place(); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uPower, uFlash, uLive; uniform vec3 uColour; uniform sampler2D uScript;
      varying vec2 vUv; varying vec3 vN, vWorld; ${NOISE} ${MIRROR}
      float cut(vec2 p) {
        // Skriften står i to linjer på de to flatene ved siden av midten.
        vec2 q = vec2((p.y - 0.24) / 0.5, p.x * 0.62 + 0.5);
        return q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ? 0.0 : texture2D(uScript, q).r;
      }
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
        float grain = cloud(vec2(vUv.x * 9.0, vUv.y * 420.0)) * 0.6 + cloud(vec2(vUv.x * 40.0, vUv.y * 60.0)) * 0.4;
        float stain = cloud(vec2(vUv.x * 3.0, vUv.y * 11.0));
        float groove = cut(vUv);
        float lip = groove - cut(vUv + vec2(0.05, 0.004)); // lys i den ene kanten av hvert tegn
        n = normalize(n + 0.10 * (grain - 0.5) * vec3(1.0, 1.0, -1.0) + 0.5 * lip * vec3(0.4, 0.8, 0.2));
        float edge = smoothstep(0.76, 0.97, abs(vUv.x));
        float nick = edge * step(0.72, cloud(vec2(vUv.y * 60.0, 3.0)));
        vec3 c = room(reflect(-view, n)) * mix(vec3(0.62, 0.60, 0.57), vec3(1.05, 1.08, 1.12), edge) * (0.42 + 0.42 * grain);
        c += vec3(0.075, 0.078, 0.08) * (0.6 + 0.8 * stain);
        c = mix(c, c * vec3(0.55, 0.42, 0.32), smoothstep(0.55, 0.85, stain) * 0.6); // gammel rust
        c *= 1.0 - 0.75 * groove - 0.4 * nick;
        // Med elektrochipen går strømmen gjennom skriften mot spissen, og eggen gløder.
        float run = 0.55 + 0.45 * sin(vUv.y * 11.0 - uTime * 5.0);
        c += uColour * groove * uLive * (0.8 + 0.4 * uPower) * run;
        c += uColour * smoothstep(0.7, 1.0, abs(vUv.x)) * (0.02 + uLive * 0.12 * uPower) + uColour * uFlash * 0.35;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const blade = new THREE.Mesh(bladeGeometry(), steel);
  blade.position.y = ROOT;
  root.add(blade);

  // Hjaltet.
  const kit = new Kit();
  const bone = skull();
  const wrap = Array.from({ length: 25 }, (_, i) => [0.0135 + 0.0018 * Math.abs(Math.sin((i * Math.PI) / 3)), -0.125 + i * 0.0052]);
  kit.add(lathe(wrap, 12), GRIP);
  kit.add(lathe([[0.0145, -0.012], [0.021, -0.007], [0.021, 0.0], [0.0155, 0.006], [0.018, 0.018], [0.018, 0.03]], 14), BRONZE, { shade: () => 0.9 });
  kit.add(lathe([[0.012, -0.158], [0.019, -0.152], [0.019, -0.146], [0.013, -0.141], [0.0195, -0.133], [0.0195, -0.127], [0.0135, -0.122]], 14), BRONZE);
  kit.add(bone, BRONZE, { at: [0, -0.178, 0], turn: [0, 0, 0], size: 0.0245, shade: pits });
  const arm = lathe([[0, 0.112], [0.021, 0.110], [0.021, 0.100], [0.013, 0.094], [0.0105, 0.072], [0.0135, 0.066], [0.0135, 0.060], [0.0105, 0.054], [0.012, 0.030], [0.017, 0.024], [0.017, 0.0]], 12);
  for (const m of [-1, 1]) kit.add(arm, BRONZE, { at: [0, 0.036, 0], turn: [0, 0, -m * Math.PI / 2] });
  kit.add(new THREE.CylinderGeometry(0.03, 0.03, 0.024, 10), BRONZE, { at: [0, 0.036, 0], turn: [Math.PI / 2, 0, 0], shade: () => 0.6 });
  for (let i = 0; i < 10; i++) { // tannhjulet rundt skallen
    const w = (i / 10) * Math.PI * 2;
    kit.add(new THREE.BoxGeometry(0.009, 0.009, 0.02), BRONZE, { at: [Math.cos(w) * 0.032, 0.036 + Math.sin(w) * 0.032, 0], turn: [0, 0, w] });
  }
  for (const m of [-1, 1]) kit.add(bone, BRONZE, { at: [0, 0.040, m * 0.014], turn: [0, m > 0 ? 0 : Math.PI, 0], size: 0.0255, shade: pits });
  // Platene ved roten av bladet, med fjær av mørkt stål og kant av bronse.
  for (const z of [-1, 1]) for (const m of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(0.005, 0.15, 0.007), BRONZE, { at: [m * 0.0405, 0.135, z * 0.008], turn: [0, 0, m * 0.03] });
    for (let k = 0; k < 6; k++) kit.add(new THREE.BoxGeometry(0.0052, 0.125 - k * 0.013, 0.0035), k % 2 ? DARK : STEEL, { at: [m * (0.036 - k * 0.0052), 0.125 - k * 0.006, z * (0.0115 - k * 0.0006)], turn: [z * 0.06, 0, m * 0.05], shade: (p) => 0.35 + 0.65 * (p.z * z > 0 ? 1 : 0) });
  }
  const hilt = kit.mesh(metal(uniforms));
  root.add(hilt);

  // Delene. Hver av dem glir på plass når den kommer på.
  const parts = [];
  const part = (build, from, glow = 0) => {
    const k = new Kit();
    build(k);
    const mesh = k.mesh(metal(uniforms, glow));
    mesh.userData.from = from;
    root.add(mesh);
    parts.push(mesh);
    return mesh;
  };
  const edges = part((k) => { // en egg i ett stykke på hver side, som følger bladet i en myk bue
    for (const m of [-1, 1]) k.add(rim(m, 0.0105, 0.0036), STEEL, { shade: (p) => 0.8 + 0.5 * Math.min(1, Math.max(0, Math.abs(p.x) - WIDE * 0.9) / 0.012) });
  }, [0, 0.35, 0]);
  const chip = part((k) => {
    // En modul i svart keramikk med stållokk, kjøleribber, gullbein og små komponenter, skrudd fast i en ramme.
    const octagon = (w, h, cut) => new THREE.Shape([[-w + cut, -h], [w - cut, -h], [w, -h + cut], [w, h - cut], [w - cut, h], [-w + cut, h], [-w, h - cut], [-w, -h + cut]].map(([x, y]) => new THREE.Vector2(x, y)));
    const block = (w, h, cut, deep, bevel) => new THREE.ExtrudeGeometry(octagon(w - bevel, h - bevel, cut), { depth: deep - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
    for (const z of [-1, 1]) {
      const turn = [0, z < 0 ? Math.PI : 0, 0];
      const add = (g, tint, x, y, out) => k.add(g, tint, { at: [z * x, 0.235 + y, z * out], turn });
      add(block(0.0150, 0.0250, 0.004, 0.0060, 0.0008), [0.030, 0.034, 0.040], 0, 0, 0.0082);
      add(block(0.0100, 0.0145, 0.002, 0.0030, 0.0006), STEEL, 0, 0.002, 0.0138);
      add(new THREE.BoxGeometry(0.0125, 0.0125, 0.0008), DARK, 0, 0.002, 0.0166);
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.0190, 0.0009, 0.0030), [0.20, 0.21, 0.22], 0, -0.0215 + i * 0.0022, 0.0150);
      for (const m of [-1, 1]) {
        for (let i = 0; i < 11; i++) add(new THREE.BoxGeometry(0.0036, 0.0013, 0.0016), [0.95, 0.62, 0.20], m * 0.0160, -0.0165 + i * 0.0033, 0.0105);
        for (const y of [-0.0205, 0.0215]) k.add(new THREE.CylinderGeometry(0.0015, 0.0015, 0.0014, 8), STEEL, { at: [m * 0.0115, 0.235 + y, z * 0.0146], turn: [Math.PI / 2, 0, 0] });
        for (let i = 0; i < 2; i++) add(new THREE.BoxGeometry(0.0022, 0.0014, 0.0012), i ? COPPER : [0.45, 0.42, 0.36], m * (0.0035 + i * 0.0035), 0.0205, 0.0146);
      }
    }
  }, [0, 0, 0.25]);
  const lights = new Kit();
  for (const z of [-1, 1]) {
    // Lyset ligger i smale spor: en firkant rundt kjernen, selve kjernen og to baner ned mot kjøleribbene.
    for (const m of [-1, 1]) {
      lights.add(new THREE.BoxGeometry(0.0008, 0.0100, 0.0006), [0, 0, 0], { at: [m * 0.0050, 0.237, z * 0.0172] });
      lights.add(new THREE.BoxGeometry(0.0100, 0.0008, 0.0006), [0, 0, 0], { at: [0, 0.237 + m * 0.0050, z * 0.0172] });
      lights.add(new THREE.BoxGeometry(0.0007, 0.0300, 0.0005), [0, 0, 0], { at: [m * 0.0122, 0.236, z * 0.0143] });
    }
    lights.add(new THREE.BoxGeometry(0.0046, 0.0046, 0.0008), [0, 0, 0], { at: [0, 0.237, z * 0.0173] });
  }
  chip.add(lights.mesh(metal(uniforms, 0.9)));
  part((k) => { // kobberspoler rundt armene på hjaltet og opp langs bladet
    for (const m of [-1, 1]) {
      for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.0155, 0.0024, 6, 12), COPPER, { at: [m * (0.034 + i * 0.0055), 0.036, 0], turn: [0, Math.PI / 2, 0] });
      k.add(new THREE.CylinderGeometry(0.006, 0.006, 0.10, 8), DARK, { at: [m * 0.054, 0.12, 0] });
      for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.0085, 0.0022, 6, 10), COPPER, { at: [m * 0.054, 0.082 + i * 0.0088, 0], turn: [Math.PI / 2, 0, 0] });
      k.add(new THREE.SphereGeometry(0.0105, 10, 8), BRONZE, { at: [m * 0.054, 0.178, 0] });
    }
  }, [0, -0.2, 0]);
  const line = part((k) => { // den lysende linja ytterst på eggen, og to rolige buer på hjaltet
    for (const m of [-1, 1]) k.add(rim(m, 0.0128, 0.0014, 0.0085), [0.1, 0.3, 0.4]);
  }, [0, 0.12, 0], 1.1);
  const guard = new Kit();
  for (const m of [-1, 1]) {
    const bow = new THREE.CatmullRomCurve3([[0.105, 0.036], [0.128, 0.052], [0.136, 0.085], [0.126, 0.122]].map(([x, y]) => new THREE.Vector3(m * x, y, 0)));
    guard.add(new THREE.TubeGeometry(bow, 14, 0.0062, 8), BRONZE);
    guard.add(new THREE.SphereGeometry(0.0085, 12, 8), BRONZE, { at: [m * 0.126, 0.124, 0] });
  }
  const bows = guard.mesh(metal(uniforms));
  line.add(bows);

  // Lynene rundt bladet: én flate som snur seg rundt bladet mot øynene.
  const bolts = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 axis = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vec3 middle = (modelMatrix * vec4(0.0, position.y, 0.0, 1.0)).xyz;
        vec3 way = normalize(cameraPosition - middle);
        vec3 aside = normalize(cross(axis, way) + vec3(1e-4));
        float wide = length(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(middle + aside * position.x * wide + way * 0.02, 1.0);
      }`,
    fragmentShader: `uniform float uTime, uPower, uFlash, uLive; uniform vec3 uColour; varying vec2 vUv; ${NOISE}
      void main() {
        float x = vUv.x * 2.0 - 1.0;
        float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(1.0, 0.7, abs(x));
        float light = 0.008 * uLive * uPower * exp(-9.0 * x * x);
        // Flere stråler for hver del. De bukter seg mykt, så det aldri blinker.
        for (int i = 0; i < 4; i++) {
          float seed = float(i) * 17.0;
          float on = uLive * clamp(uPower * 1.35 - 1.2 - float(i), 0.0, 1.0);
          float path = 0.5 * wave(vUv.y * 5.0 + uTime * (1.3 + 0.4 * float(i)), seed) + 0.18 * wave(vUv.y * 17.0 - uTime * 3.0, seed + 5.0);
          light += on * max(0.0, 0.0085 / (abs(x - path) + 0.009) - 0.035) * (0.55 + 0.45 * wave(uTime * 1.6 + vUv.y * 2.0, seed + 9.0));
        }
        gl_FragColor = vec4(uColour * (light + uFlash * 0.35 * exp(-5.0 * x * x)) * ends, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 1.08, 1, 6).translate(0, 0.55, 0), bolts);
  glow.frustumCulled = false;
  root.add(glow);

  let look = null; // et utseende fra butikken, eller null når det er strømsverdet
  const state = { power: 0, long: 0.7 };
  const colour = uniforms.uColour.value;
  return {
    root,
    get length() { return blade.scale.y; },
    uniforms,
    // Bytter bare hvordan sverdet ser ut. next er fra swordLook i sverdpynt.js, eller null.
    dress(next) {
      if (next === look) return;
      if (look) root.remove(look.blade, look.hilt);
      look = next;
      if (look) root.add(look.blade, look.hilt);
      blade.visible = hilt.visible = !look;
      this.update(0, state.power);
    },
    // power er 0 til 4, og flash er et kort skinn når det treffer noe.
    update(delta, power, flash = 0) {
      state.power += (power - state.power) * Math.min(1, delta * 2);
      if (Math.abs(power - state.power) < 0.01) state.power = power;
      const p = state.power;
      uniforms.uTime.value += delta;
      uniforms.uPower.value = p;
      uniforms.uLive.value = THREE.MathUtils.clamp(p - 1, 0, 1);
      uniforms.uFlash.value = flash;
      colour.setRGB(0.10 + 0.04 * p, 0.62 + 0.04 * p, 1.0);
      if (look) colour.setRGB(...look.colour);
      const first = Math.min(1, p);
      const long = 0.70 + 0.14 * first + 0.055 * Math.max(0, p - 1);
      const wide = 0.86 + 0.2 * first + 0.06 * Math.max(0, p - 1);
      blade.scale.set(wide, long, 1 + 0.1 * p);
      glow.scale.set(0.8 + 0.14 * p, long, 0.8 + 0.14 * p);
      glow.visible = p > 1 || flash > 0.02;
      parts.forEach((o, i) => {
        const on = THREE.MathUtils.clamp(p - i, 0, 1);
        o.visible = on > 0.02 && !look;
        o.position.fromArray(o.userData.from).multiplyScalar((1 - on) ** 2);
      });
      // Eggene og linja følger bladet, mens buene på hjaltet står i ro.
      edges.scale.set(wide, long, 1.2);
      line.scale.set(wide, long, 1.2);
      bows.scale.set(1 / wide, 1 / long, 1 / 1.2);
      look?.blade.scale.set(0.9 + 0.05 * p, long, 1 + 0.05 * p);
    },
    dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}

// Å bygge et helt sverd for å ta ut én del av det er tungt. Der delene skal deles ut midt i en kamp, bygges de derfor på forhånd og ligger her.
const made = new Map();
export function readySwordParts() {
  const whole = swordMesh();
  whole.update(100, 4);
  whole.root.children.slice(2, 2 + MOST).forEach((mesh, level) => made.set(level, swordPart(mesh)));
  return [...made.values()];
}

// Delen som ligger og venter. level er kraften sverdet har fra før, så man finner den neste.
export function swordPartMesh(level = 1) {
  const which = THREE.MathUtils.clamp(level, 0, MOST - 1);
  const ready = made.get(which);
  if (ready) { made.delete(which); return ready; }
  const whole = swordMesh();
  whole.update(100, 4);
  return swordPart(whole.root.children[2 + which]);
}

function swordPart(mesh) {
  const root = new THREE.Group();
  mesh.removeFromParent();
  const middle = new THREE.Box3().setFromObject(mesh);
  const size = middle.getSize(new THREE.Vector3()).length();
  const hold = new THREE.Group();
  hold.add(mesh);
  mesh.position.sub(middle.getCenter(new THREE.Vector3()));
  hold.scale.setScalar(0.34 / size);
  const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vRim; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vRim = dot(normalize(normalMatrix * normal), normalize(-at.xyz)); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'varying float vRim; void main() { gl_FragColor = vec4(vec3(0.1, 0.55, 1.0) * pow(max(vRim, 0.0), 2.0) * 0.3, 1.0); }',
  }));
  root.add(hold, halo);
  return root;
}
const MOST = 4;
