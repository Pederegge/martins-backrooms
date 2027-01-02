// Smia: våpnene er bygget av mange små former som blir til én, og hver form har sin egen blankhet. Slik blir stål, tre, lær, maling og lys til i ett eneste tegnekall.
// Formene er i alvebue.js (buen) og vaapenformer.js (resten).
import * as THREE from 'three';
import { Kit, MIRROR, MIRROR_UNIFORMS, NOISE } from './klinge.js';

export const [WOOD, PALE, SILVER, GOLD, LEATHER, STEEL, FEATHER] = [[0.33, 0.17, 0.075], [0.6, 0.42, 0.22], [0.78, 0.84, 0.9], [1, 0.68, 0.22], [0.13, 0.065, 0.04], [0.72, 0.78, 0.84], [0.86, 0.9, 0.86]];
export const [DULL, SMOOTH, PAINT, BRIGHT, LIGHT] = [0.12, 0.3, 0.6, 1, 2]; // hvor blankt det er. PAINT er slitt maling på metall, og LIGHT lyser av seg selv
const V = (...n) => new THREE.Vector3(...n);
const up = V(0, 1, 0);
const a = V();
let rough = false; // færre flater, for det du bare ser på avstand

export function coarse(build) { rough = true; try { return build(); } finally { rough = false; } }

export class Craft extends Kit {
  constructor() { super(); this.gloss = []; }

  put(shine, ...parts) { this.add(...parts); while (this.gloss.length < this.position.length / 3) this.gloss.push(shine); return this; }

  // Et rør mellom to punkter. Er end satt, smalner det dit, eller det vider seg ut.
  rod(shine, from, to, r, tint, parts = 16, end = r) {
    const [p, q] = [V(...from), V(...to)];
    const g = new THREE.CylinderGeometry(end, r, p.distanceTo(q), rough ? Math.max(6, parts >> 1) : parts);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, q.clone().sub(p).normalize())).translate(...p.add(q).multiplyScalar(0.5).toArray());
    return this.put(shine, g, tint);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['tint', 3], ['gloss', 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    return g;
  }

  mesh(material) { const m = new THREE.Mesh(this.geometry(), material); m.frustumCulled = false; return m; }
}

// Et avlangt snitt som følger en bane. rows er [y, z, bredde, tykkelse], og ridge gjør ryggen spiss, så lyset får en kant å gli langs.
export function sweep(rows, m, { sides = 10, fine = 4, ridge = 0.35 } = {}) {
  if (rough) [sides, fine] = [Math.min(sides, 6), 2];
  const line = new THREE.CatmullRomCurve3(rows.map(([y, z]) => V(0, m * y, z)));
  const size = new THREE.CatmullRomCurve3(rows.map(([, , w, t]) => V(w, t, 0)));
  const n = (rows.length - 1) * fine;
  const [position, index] = [[], []];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [at, way, wide] = [line.getPoint(t), line.getTangent(t), size.getPoint(t)];
    const back = V(1, 0, 0).cross(way).normalize();
    for (let k = 0; k < sides; k++) {
      const w = (k / sides) * Math.PI * 2;
      const s = Math.sin(w);
      position.push(...at.clone().add(V(Math.cos(w) * wide.x, 0, 0)).addScaledVector(back, Math.sign(s) * Math.abs(s) ** (1 + ridge) * wide.y).toArray());
      if (i < n) { const [p, q] = [i * sides + k, i * sides + ((k + 1) % sides)]; index.push(...(m > 0 ? [p, q, p + sides, q, q + sides, p + sides] : [p, p + sides, q, q, p + sides, q + sides])); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Vender flatene feil vei, snus de. Da er det lyse alltid utenpå.
  const [p, o] = [V().fromBufferAttribute(g.attributes.position, 0), V().fromBufferAttribute(g.attributes.normal, 0)];
  if (o.dot(p.sub(line.getPoint(0))) < 0) { index.reverse(); g.setIndex(index); g.computeVertexNormals(); }
  return g;
}

// Et blad med spiss og en rygg i midten. Det peker langs Y.
export function leaf(long, wide, thick, bend = 0.14) {
  const rows = rough ? 5 : 9;
  const position = [];
  const at = (i) => { const t = i / rows; return [t * long, wide * Math.sin(Math.PI * t ** 0.72) * (1 - 0.25 * t), bend * long * t * t]; };
  for (let i = 0; i < rows; i++) for (const side of [-1, 1]) for (const face of [-1, 1]) {
    const [[y, w, z], [y2, w2, z2]] = [at(i), at(i + 1)];
    const [p, q, r, s] = [[0, y, z + face * thick], [side * w, y, z], [side * w2, y2, z2], [0, y2, z2 + face * thick * (i === rows - 1 ? 0 : 1)]];
    position.push(...(side * face > 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]).flat());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  // Hver halvdel er én slipt flate, så lyset deler bladet på langs.
  const normal = [];
  for (let i = 0; i < rows; i++) for (const side of [-1, 1]) for (const face of [-1, 1]) for (let k = 0; k < 6; k++) { a.set(side * 0.55, -face * 2 * bend * (i + 0.5) / rows, face).normalize(); normal.push(a.x, a.y, a.z); }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

export const ring = (r, t) => new THREE.TorusGeometry(r, t, rough ? 4 : 6, rough ? 9 : 18).rotateX(Math.PI / 2);

// En kloss med skrå kanter, så lyset får noe å gli langs.
export function block(w, h, d, cut = 0.008) {
  const [x, y] = [w / 2 - cut, h / 2 - cut];
  const c = Math.min(cut, 0.7 * x, 0.7 * y);
  const s = new THREE.Shape([[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]].map(([p, q]) => new THREE.Vector2(p, q)));
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * cut, bevelThickness: cut, bevelSize: cut, bevelSegments: 1, steps: 1 }).translate(0, 0, cut - d / 2);
}

// En form som er dreid rundt Y. rows er [radius, høyde].
export const turned = (rows, parts = 20) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), rough ? Math.max(8, parts >> 1) : parts);

// wake er hvor sterkt det som lyser, gjør det. six er lyset på den som holder det (uSix i figur.js), så våpenet er like mørkt som hånden. Uten er det fullt lys.
// Med at husker hvert punkt hvor det sto før delen ble flyttet, så slitasjen ligger i ro når flere deler er sydd sammen.
export const paint = ({ wake = 0.7, six = null, at = false } = {}) => new THREE.ShaderMaterial({
  uniforms: { ...MIRROR_UNIFORMS, uWake: { value: wake }, ...(six && { uSix: six }) }, side: THREE.DoubleSide, defines: { ...(six && { SIX: 1 }), ...(at && { AT: 1 }) },
  vertexShader: `
    #ifdef AT
      attribute vec3 at;
    #else
      #define at position
    #endif
    attribute vec3 tint; attribute float gloss; varying vec3 vTint, vAt, vN, vWorld; varying float vGloss;
    void main() { vTint = tint; vGloss = gloss; vAt = at; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform float uWake;
    #ifdef SIX
      uniform vec3 uSix[6];
    #endif
     varying vec3 vTint, vAt, vN, vWorld; varying float vGloss; ${NOISE} ${MIRROR}
    void main() {
      vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
      if (dot(n, view) < 0.0) n = -n;
      vec3 seen = room(reflect(-view, n)), c;
      if (vGloss > 1.5) c = vTint * (0.5 + 0.75 * uWake) + vec3(0.14) * uWake * uWake;
      else if (vGloss > 0.9) {
        // Metallet er børstet og litt matt der det er brukt.
        float worn = cloud(vAt.xy * 170.0 + vAt.z * vec2(130.0, 210.0));
        c = vTint * seen * (1.2 + 1.0 * worn) + vTint * (0.15 + 0.14 * n.y);
      } else if (vGloss > 0.5) {
        // Malingen er skallet av i flekker, og der skinner metallet. Skitten samler seg i store skyer.
        float chip = 0.4 * cloud(vAt.zy * 60.0 + vAt.x * 41.0) + 0.35 * cloud(vAt.xy * 210.0 + vAt.z * 170.0) + 0.25 * cloud(vAt.yz * 520.0 + vAt.x * 430.0);
        float dirt = cloud(vAt.zx * 11.0 + vAt.y * 9.0);
        float bare = smoothstep(0.68, 0.71, chip);
        c = vTint * (0.24 + 0.26 * n.y + 0.5 * dirt) + (0.12 + 0.55 * vTint) * seen * 0.6;
        c *= 1.0 - 0.5 * smoothstep(0.6, 0.68, chip) * (1.0 - bare);
        c = mix(c, vec3(0.5, 0.52, 0.55) * seen * 1.5 + 0.09, bare);
      }
      else {
        // Årene i treet går på langs, og kantene er slitt lysere.
        float vein = cloud(vec2(vAt.x * 420.0 + vAt.z * 300.0, vAt.y * 16.0)) * 0.6 + cloud(vec2(vAt.x * 900.0, vAt.y * 60.0 + vAt.z * 50.0)) * 0.4;
        c = vTint * (0.62 + 0.75 * vein) * (0.62 + 0.36 * n.y) + mix(vec3(0.3), vTint, 0.5) * seen * vGloss * 1.5;
      }
      #ifdef SIX
        vec3 q = n * n, lit = q.x * uSix[n.x > 0.0 ? 0 : 1] + q.y * uSix[n.y > 0.0 ? 2 : 3] + q.z * uSix[n.z > 0.0 ? 4 : 5];
        if (vGloss < 1.5) c *= clamp(0.1 + 1.7 * lit, 0.0, 1.3);
      #endif
      c += vec3(0.4, 0.7, 0.8) * 0.12 * pow(1.0 - max(dot(n, view), 0.0), 3.0);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

