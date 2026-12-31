// Flekker, sprekker, klør, mose og alt annet som ligger flatt på vegger, gulv og tak. Alle på en bane tegnes i ett.
// En flekk har ikke eget lys. Den gjør det som er bak den, mørkere eller lysere, så den alltid passer til lyset i rommet.
import * as THREE from 'three';
import { SETTLE, shared } from './flater.js';
import { roll } from './smaatt.js';

const [TILE, WIDE] = [256, 4]; // hvert bilde i punkter, og hvor mange det er på hver rad
export const KINDS = ['drypp', 'sprekk', 'sot', 'klor', 'hender', 'rust', 'fukt', 'mose', 'avskalling', 'riper', 'dam', 'spor', 'smuss', 'kritt', 'streker', 'lys'];
const SEEN = 24; // lenger unna enn dette tegnes de ikke, i meter

// Hvert bilde tegnes hvitt på svart. Det hvite er der flekken er sterkest.
const PAINT = {
  drypp(pen, r) {
    for (let i = 0; i < 26; i++) {
      const [x, long, w] = [24 + 208 * r(), 40 + 190 * r() ** 1.6, 2 + 9 * r()];
      const fade = pen.createLinearGradient(0, 6, 0, 6 + long);
      fade.addColorStop(0, `rgba(255,255,255,${0.45 + 0.5 * r()})`); fade.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = fade; pen.beginPath(); pen.moveTo(x - w, 4); pen.lineTo(x + w, 4); pen.lineTo(x + w * 0.3 + 5 * (r() - 0.5), 6 + long); pen.lineTo(x - w * 0.3, 6 + long); pen.fill();
    }
    soft(pen, 128, 6, 118, 20, 0.6);
  },
  sprekk(pen, r) {
    const crack = (x, y, a, long, w) => {
      pen.beginPath(); pen.moveTo(x, y);
      for (let i = 0; i < long; i++) { a += (r() - 0.5) * 1.7; x += Math.cos(a) * 6; y += Math.sin(a) * 6; pen.lineTo(x, y); if (w > 1.2 && r() < 0.24) { pen.lineWidth = w; pen.stroke(); crack(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + 0.6 * r()), long * 0.5, w * 0.55); pen.beginPath(); pen.moveTo(x, y); w *= 0.9; } }
      pen.lineWidth = w; pen.stroke();
    };
    pen.strokeStyle = '#fff'; pen.lineCap = 'round';
    for (let i = 0; i < 4; i++) crack(128 + 20 * (r() - 0.5), 128 + 20 * (r() - 0.5), i * 1.6 + r(), 15, 1.3);
    soft(pen, 128, 128, 60, 60, 0.16);
  },
  sot(pen, r) { for (let i = 0; i < 40; i++) soft(pen, 128 + 60 * (r() - 0.5) * (i / 20), 200 - i * 4.2, 34 + 14 * r(), 40, 0.17); },
  klor(pen, r) {
    for (let i = 0; i < 4; i++) {
      const x = 62 + i * 38 + 6 * r();
      pen.fillStyle = '#fff'; pen.beginPath(); pen.moveTo(x + 26, 18 + 22 * r());
      pen.quadraticCurveTo(x + 12, 120, x - 22, 226 - 20 * r()); pen.quadraticCurveTo(x + 2, 124, x + 26, 20); pen.fill();
    }
  },
  hender(pen, r) {
    for (const [x, y, s, turn] of [[84, 104, 1, -0.2], [176, 146, 0.85, 0.35]]) {
      pen.save(); pen.translate(x, y); pen.rotate(turn); pen.scale(s, s); pen.fillStyle = 'rgba(255,255,255,.9)';
      pen.beginPath(); pen.ellipse(0, 18, 25, 29, 0, 0, 7); pen.fill();
      for (let i = 0; i < 4; i++) { pen.beginPath(); pen.ellipse(-24 + i * 16, -32 - 7 * Math.sin(i + 0.6), 6.5, 23, (i - 1.5) * 0.13, 0, 7); pen.fill(); }
      pen.beginPath(); pen.ellipse(36, 12, 7, 20, 0.9, 0, 7); pen.fill();
      pen.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 60; i++) soft(pen, 80 * (r() - 0.5), 130 * (r() - 0.5), 9, 7, 0.4);
      pen.restore();
      for (let i = 0; i < 4; i++) { pen.fillStyle = 'rgba(255,255,255,.35)'; pen.fillRect(x - 22 + i * 13, y + 40, 2, 20 + 50 * r()); }
    }
  },
  rust(pen, r) { for (let i = 0; i < 9; i++) { const x = 40 + 176 * r(); soft(pen, x, 34 + 20 * r(), 15, 13, 0.8); for (let k = 0; k < 9; k++) soft(pen, x + 9 * (r() - 0.5), 40 + k * 20 * (0.5 + r() * 0.5), 5, 17, 0.4 * (1 - k / 9)); } },
  fukt(pen, r) {
    blotch(pen, r, 128, 128, 96, 60, 0.13);
    pen.globalCompositeOperation = 'source-over'; pen.strokeStyle = 'rgba(255,255,255,.12)';
    for (const k of [1, 0.72]) { pen.lineWidth = 3; pen.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, d = k * (86 + 14 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 7)); pen.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); } pen.stroke(); }
  },
  mose(pen, r) { for (let i = 0; i < 900; i++) { const a = r() * 6.2832, d = 104 * r() ** 0.75 * (0.72 + 0.28 * Math.sin(a * 5)); pen.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * r()})`; pen.beginPath(); pen.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5 + 4 * r(), 0, 7); pen.fill(); } },
  avskalling(pen, r) {
    for (let k = 0; k < 7; k++) {
      const [x, y, s] = [70 + 116 * r(), 70 + 116 * r(), 14 + 40 * r()];
      pen.fillStyle = 'rgba(255,255,255,.75)'; pen.beginPath();
      for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832, d = s * (0.6 + 0.6 * r()); pen.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      pen.closePath(); pen.fill(); pen.strokeStyle = '#fff'; pen.lineWidth = 2; pen.stroke();
    }
  },
  riper(pen, r) { for (let i = 0; i < 40; i++) { const [x, y, a, l] = [40 + 176 * r(), 60 + 136 * r(), 0.25 * (r() - 0.5), 30 + 90 * r()]; pen.strokeStyle = `rgba(255,255,255,${0.2 + 0.7 * r()})`; pen.lineWidth = 0.8 + 1.8 * r(); pen.beginPath(); pen.moveTo(x - l / 2, y - a * l); pen.lineTo(x + l / 2, y + a * l); pen.stroke(); } },
  dam(pen, r) { for (let i = 0; i < 7; i++) blotch(pen, r, 60 + 136 * r(), 60 + 136 * r(), 26 + 30 * r(), 12, 0.5); },
  spor(pen) { for (let i = 0; i < 4; i++) { const [x, y] = [i % 2 ? 150 : 106, 226 - i * 58]; soft(pen, x, y, 13, 21, 0.9); for (let k = 0; k < 4; k++) soft(pen, x - 12 + k * 8, y - 24, 4, 8, 0.9); soft(pen, x + (i % 2 ? -17 : 17), y - 8, 8, 5, 0.9); } },
  smuss(pen, r) { for (let i = 0; i < 420; i++) { const a = r() * 6.2832, d = 118 * Math.sqrt(r()); pen.fillStyle = `rgba(255,255,255,${0.9 * r() * (1 - d / 124)})`; pen.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + 5 * r() ** 3, 1 + 4 * r() ** 3); } blotch(pen, r, 128, 128, 90, 50, 0.1); },
  // Tegnet med kritt av noen som var her før: en ape som smiler, en sol og en pil.
  kritt(pen, r) {
    pen.strokeStyle = 'rgba(255,255,255,.9)'; pen.lineWidth = 5; pen.lineCap = 'round';
    const ring = (x, y, a, b = a) => { pen.beginPath(); pen.ellipse(x, y, a, b, 0, 0.2, 6.6); pen.stroke(); };
    ring(104, 134, 50, 46); ring(48, 126, 14); ring(160, 126, 14); ring(86, 122, 5); ring(122, 122, 5);
    pen.beginPath(); pen.arc(104, 138, 26, 0.3, 2.8); pen.stroke();
    ring(206, 52, 17); for (let i = 0; i < 9; i++) { const a = i * 0.7; pen.beginPath(); pen.moveTo(206 + 24 * Math.cos(a), 52 + 24 * Math.sin(a)); pen.lineTo(206 + 35 * Math.cos(a), 52 + 35 * Math.sin(a)); pen.stroke(); }
    pen.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 700; i++) { pen.fillStyle = 'rgba(0,0,0,.6)'; pen.fillRect(256 * r(), 256 * r(), 2, 2); }
  },
  // Noen har talt dagene.
  streker(pen, r) {
    pen.strokeStyle = 'rgba(255,255,255,.9)'; pen.lineWidth = 4; pen.lineCap = 'round';
    for (let g = 0; g < 6; g++) { const [x, y] = [34 + (g % 3) * 72, 50 + Math.floor(g / 3) * 96]; for (let i = 0; i < (g === 5 ? 2 : 4); i++) { pen.beginPath(); pen.moveTo(x + i * 12 + 3 * r(), y + 4 * r()); pen.lineTo(x + i * 12 + 4 * r(), y + 56 + 6 * r()); pen.stroke(); } if (g < 5) { pen.beginPath(); pen.moveTo(x - 9, y + 48); pen.lineTo(x + 47, y + 9); pen.stroke(); } }
  },
  lys(pen) { const g = pen.createRadialGradient(128, 128, 0, 128, 128, 124); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(0.7, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 256); },
};

function soft(pen, x, y, rx, ry, much) {
  pen.save(); pen.translate(x, y); pen.scale(rx, ry);
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(255,255,255,${much})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = g; pen.fillRect(-1, -1, 2, 2); pen.restore();
}
function blotch(pen, r, x, y, wide, many, much) {
  for (let i = 0; i < many; i++) { const a = r() * 6.2832, d = wide * 0.62 * Math.sqrt(r()), s = wide * (0.22 + 0.3 * r()); soft(pen, x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * (0.6 + 0.5 * r()), much); }
}

let sheet = null;
function picture() {
  if (sheet) return sheet;
  const canvas = Object.assign(document.createElement('canvas'), { width: TILE * WIDE, height: TILE * WIDE });
  const one = Object.assign(document.createElement('canvas'), { width: TILE, height: TILE });
  const [all, pen] = [canvas.getContext('2d'), one.getContext('2d', { willReadFrequently: true })];
  all.fillStyle = '#000'; all.fillRect(0, 0, TILE * WIDE, TILE * WIDE);
  KINDS.forEach((name, i) => {
    let n = i * 97 + 3;
    pen.save(); pen.clearRect(0, 0, TILE, TILE);
    PAINT[name](pen, () => roll(n += 1.618));
    pen.restore();
    // Kanten tones bort, så ingen flekk slutter i en rett strek.
    if (name !== 'drypp') { pen.save(); pen.globalCompositeOperation = 'destination-in'; const g = pen.createRadialGradient(128, 128, 96, 128, 128, 172); g.addColorStop(0, '#fff'); g.addColorStop(0.32, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, TILE, TILE); pen.restore(); }
    all.drawImage(one, (i % WIDE) * TILE, Math.floor(i / WIDE) * TILE);
  });
  sheet = new THREE.CanvasTexture(canvas);
  sheet.anisotropy = 4;
  return sheet;
}

let paint = null;
const material = () => paint ??= new THREE.ShaderMaterial({
  uniforms: { ...shared, uMap: { value: picture() } },
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  // Det som er der fra før, ganges med to ganger flekken. En halv er altså ingen flekk, under er mørkere, og over er lysere.
  blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: /* glsl */`
    attribute vec3 place, across, over; attribute vec4 tint; attribute float kind;
    varying vec2 vUv; varying vec3 vWorld; varying vec4 vTint; varying float vLong;
    void main() {
      vWorld = place + across * position.x + over * position.y;
      float d = distance(place, cameraPosition), away = max(d - length(across) - length(over), 0.0);
      vUv = (vec2(mod(kind, 4.0), 3.0 - floor(kind / 4.0)) + clamp(uv, 0.006, 0.994)) / 4.0;
      vTint = tint; vTint.a *= smoothstep(${SEEN.toFixed(1)}, ${(SEEN * 0.6).toFixed(1)}, away);
      gl_Position = vTint.a > 0.004 ? projectionMatrix * viewMatrix * vec4(vWorld, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uMap; uniform float uFog, uTime; varying vec2 vUv; varying vec3 vWorld; varying vec4 vTint;
    ${SETTLE}
    void main() {
      float d = distance(vWorld, cameraPosition);
      float much = texture2D(uMap, vUv).r * vTint.a * exp(-pow(d * uFog, 1.35)) * settle(vec3(1.0), vWorld, vec3(0.0)).r;
      gl_FragColor = vec4(mix(vec3(0.5), vTint.rgb, min(much, 1.0)), 1.0);
    }`,
});

// Hver flekk: { kind, at: [x, y, z], out: [x, y, z] ut fra flaten, wide, high, turn i radianer, tint: [r, g, b], much }.
// tint er halve styrken på det som skinner gjennom: 0,5 er uendret, 0 er svart og 1 er dobbelt så lyst.
export function stains(list) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('uv', plane.attributes.uv);
  const data = { place: [], across: [], over: [], tint: [], kind: [] };
  const [out, up, side, a, b] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (const { kind, at, out: way, wide, high = wide, turn = 0, tint = [0.2, 0.17, 0.14], much = 0.8 } of list) {
    out.set(...way);
    up.set(0, Math.abs(way[1]) > 0.7 ? 0 : 1, Math.abs(way[1]) > 0.7 ? -1 : 0);
    side.crossVectors(up, out).normalize();
    up.crossVectors(out, side);
    a.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn)).multiplyScalar(wide);
    b.copy(up).multiplyScalar(Math.cos(turn)).addScaledVector(side, -Math.sin(turn)).multiplyScalar(high);
    data.place.push(...at.map((v, i) => v + way[i] * 0.006));
    data.across.push(...a); data.over.push(...b); data.tint.push(...tint, much); data.kind.push(KINDS.indexOf(kind));
  }
  for (const [name, values] of Object.entries(data)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), values.length / list.length));
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, material());
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // rett etter det som er tett, og før tåke, lys og vann
  mesh.name = 'flekker';
  return mesh;
}
