// De store maskinene i den siste flukten: kloningstårnet, TV-studioet og leketøysfabrikken, det myke gulvet under dem, laserne, og maskinen som jager dere.
// Alt har det samme materialet, og det som rører seg, flyttes i shaderen. Derfor er en hel hall ett eneste kall. Hallene langt unna tegnes ikke.
import * as THREE from 'three';
import * as look from './flater.js';
import { BAGS, FLOORS, FOAM, GEL, RAILS, RUN, SHAFTS, SOFT, SPRINGS, wires } from './jaktvei.js';
import { PRESSES, RAM, pressed } from './jaktfart.js';
import { roll } from './smaatt.js';

const PICTURE = new URL('./bilder/kulisser-2.webp', import.meta.url).href;
const TOP = 26;
const TAU = Math.PI * 2;
const V = (...a) => new THREE.Vector3(...a);
// Hva en flate er laget av, og hvordan den rører seg. Tallene leses i shaderen.
const K = { stal: 0, fare: 1, lys: 2, hud: 3, gummi: 4, skjerm: 5, rist: 6, plysj: 7, taarn: 10, studio: 11, fabrikk: 12, tak: 13, sjakt: 14, gel: 20, puter: 21, skum: 22 };
const DO = { z: 1, x: 2, y: 3, presse: 4, fjaer: 5, bane: 6, sving: 7, vipp: 8, puls: 9 };

// Lyset i hallene, som også hendene fra taket står i.
export const LAMPS = /* glsl */`
      // Lyset i de tre hallene: grønt nedenfra i tårnet, kalde lyskastere i studioet, og ild i fabrikken.
      vec3 zone(vec3 p) { float b = smoothstep(26.0, 31.0, p.z), c = smoothstep(44.5, 48.0, p.z); return vec3(1.0 - b, b * (1.0 - c), c); }
      vec3 lamps(vec3 p, vec3 n, vec3 z, out vec3 key) {
        vec3 tower = vec3(0.10, 0.95, 0.52) * (0.18 + 0.9 * max(0.0, 0.35 - n.y)) * exp(-max(0.0, p.y - 5.0) * 0.105)
          + vec3(0.30, 0.52, 0.62) * (0.16 + 0.5 * max(n.y, 0.0)) + vec3(0.05, 0.5, 0.3) * max(0.0, dot(n, normalize(vec3(46.5, p.y, 12.5) - p + 0.001))) * 1.4 / (1.0 + 0.05 * dot(p.xz - vec2(46.5, 12.5), p.xz - vec2(46.5, 12.5)));
        vec3 show = vec3(0.62, 0.72, 0.95) * (0.13 + 0.85 * max(n.y, 0.0)) + vec3(0.9, 0.12, 0.2) * max(0.0, -n.x) * 0.32 + vec3(0.12, 0.3, 0.95) * max(0.0, n.x) * 0.45 + vec3(0.1, 0.13, 0.3) * max(0.0, -n.y);
        vec3 fire = normalize(vec3(58.5, 3.0, 57.0) - p);
        float near = length(vec3(58.5, 3.0, 57.0) - p);
        float lick = 0.86 + 0.14 * sin(uClock * 7.0) * sin(uClock * 4.3);
        vec3 plant = vec3(1.0, 0.36, 0.08) * lick * (1.25 * max(dot(n, fire), 0.0) + 0.25) * (1.0 / (1.0 + near * near * 0.006)) + vec3(1.0, 0.72, 0.38) * (0.1 + 0.55 * max(n.y, 0.0)) + vec3(0.75, 0.1, 0.05) * max(0.0, -n.y) * 0.5;
        key = z.x * vec3(0.4, 1.0, 0.75) + z.y * vec3(0.8, 0.9, 1.0) + z.z * vec3(1.0, 0.65, 0.3);
        return tower * z.x + show * z.y + plant * z.z;
      }
`;

// Samler former til én, med farge, stoff og bevegelse i hvert punkt.
export class Heap {
  constructor() { Object.assign(this, { at: [], n: [], tint: [], act: [], pivot: [], index: [] }); }

  // still er { act: [slag, fart, fase, mye], pivot: [x, y, z] }. pivot er også stedet i bildet på en skjerm.
  add(g, colour, kind = K.stal, { act = [0, 0, 0, 0], pivot = [0, 0, 0] } = {}) {
    const first = this.at.length / 3;
    const { position, normal } = g.attributes;
    const c = Array.isArray(colour) ? colour : new THREE.Color(colour).toArray();
    for (let i = 0; i < position.count; i++) {
      this.at.push(position.getX(i), position.getY(i), position.getZ(i));
      this.n.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.tint.push(...c, kind); this.act.push(...act); this.pivot.push(...pivot);
    }
    if (g.index) for (const i of g.index.array) this.index.push(i + first); else for (let i = 0; i < position.count; i++) this.index.push(i + first);
    g.dispose();
    return this;
  }

  // En eske med skrå kanter, så kantene fanger lyset. x, y og z er midten.
  box(w, h, d, x, y, z, colour, kind, more, turn = 0) { return this.add(chamfered(w, h, d).rotateY(turn).translate(x, y, z), colour, kind, more); }

  rod(r, a, b, colour, kind, more, sides = 9) {
    const way = b.clone().sub(a);
    return this.add(new THREE.CylinderGeometry(r, r, way.length(), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), colour, kind, more);
  }

  // En slange eller en kabel gjennom flere punkter.
  tube(points, r, colour, kind = K.gummi, more, long = 26) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), long, r, 8), colour, kind, more); }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.at, 3], ['normal', this.n, 3], ['tint', this.tint, 4], ['act', this.act, 4], ['pivot', this.pivot, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(this.index);
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

function chamfered(w, h, d, e = Math.min(0.05, w * 0.2, h * 0.2, d * 0.2)) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1).toNonIndexed();
  if (Math.max(w, h, d) < 0.25) return g;
  const out = [[], []];
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const quad = (a, b, c, f, n) => { const u = V(...b).sub(V(...a)).cross(V(...c).sub(V(...a))); const list = u.dot(V(...n)) > 0 ? [a, b, c, a, c, f] : [a, c, b, a, f, c]; for (const p of list) { out[0].push(...p); out[1].push(...n); } };
  const tri = (a, b, c, n) => { const u = V(...b).sub(V(...a)).cross(V(...c).sub(V(...a))); for (const p of u.dot(V(...n)) > 0 ? [a, b, c] : [a, c, b]) { out[0].push(...p); out[1].push(...n); } };
  const [X, Y, Z] = [x - e, y - e, z - e];
  const s2 = Math.SQRT1_2;
  const s3 = 1 / Math.sqrt(3);
  for (const s of [-1, 1]) {
    quad([s * x, -Y, -Z], [s * x, Y, -Z], [s * x, Y, Z], [s * x, -Y, Z], [s, 0, 0]);
    quad([-X, s * y, -Z], [X, s * y, -Z], [X, s * y, Z], [-X, s * y, Z], [0, s, 0]);
    quad([-X, -Y, s * z], [X, -Y, s * z], [X, Y, s * z], [-X, Y, s * z], [0, 0, s]);
    for (const t of [-1, 1]) {
      quad([s * x, t * Y, -Z], [s * x, t * Y, Z], [s * X, t * y, Z], [s * X, t * y, -Z], [s * s2, t * s2, 0]);
      quad([s * x, -Y, t * Z], [s * x, Y, t * Z], [s * X, Y, t * z], [s * X, -Y, t * z], [s * s2, 0, t * s2]);
      quad([-X, s * y, t * Z], [X, s * y, t * Z], [X, s * Y, t * z], [-X, s * Y, t * z], [0, s * s2, t * s2]);
      for (const k of [-1, 1]) tri([s * x, t * Y, k * Z], [s * X, t * y, k * Z], [s * X, t * Y, k * z], [s * s3, t * s3, k * s3]);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(out[0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out[1], 3));
  g.deleteAttribute('uv');
  return g;
}

// Et tannhjul, med tenner, eiker og nav. Det står i planet x og y.
function gear(r, teeth, thick, hole = 0.5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) for (const [k, far] of [[0, 0.88], [0.22, 0.88], [0.32, 1], [0.62, 1], [0.72, 0.88]]) {
    const a = ((i + k) / teeth) * TAU;
    shape[i || k ? 'lineTo' : 'moveTo'](Math.cos(a) * r * far, Math.sin(a) * r * far);
  }
  const spokes = 5;
  for (let i = 0; i < spokes; i++) {
    const [a, b] = [(i + 0.14) / spokes * TAU, (i + 0.86) / spokes * TAU];
    const cut = new THREE.Path();
    cut.absarc(0, 0, r * 0.72, a, b, false);
    cut.absarc(0, 0, r * hole * 0.6, b - 0.12, a + 0.12, true);
    shape.holes.push(cut);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -thick / 2);
}

export function machinery(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...uniforms }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 tint, act; attribute vec3 pivot;
      uniform float uClock, uRam[3], uSunk[6]; uniform vec4 uDent; uniform float uOwn;
      varying vec3 vN, vP, vTint, vSpot; varying float vKind; varying vec3 vOwnP;
      mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      void main() {
        vec3 p = position, n = normal; float t = uClock; int what = int(act.x + 0.5);
        if (what == 1 || what == 8) { mat2 r = turn(what == 1 ? act.y * t + act.z : act.w * sin(act.y * t + act.z)); p.xy = r * (p.xy - pivot.xy) + pivot.xy; n.xy = r * n.xy; }
        else if (what == 2) { mat2 r = turn(act.y * t + act.z); p.yz = r * (p.yz - pivot.yz) + pivot.yz; n.yz = r * n.yz; }
        else if (what == 3 || what == 7) { mat2 r = turn(what == 3 ? act.y * t + act.z : act.w * sin(act.y * t + act.z)); p.xz = r * (p.xz - pivot.xz) + pivot.xz; n.xz = r * n.xz; }
        else if (what == 4) p.y -= uRam[int(act.y + 0.5)] * act.w;
        else if (what == 5) p.y -= uSunk[int(act.y + 0.5)] * act.w;
        else if (what == 6) { p.x += mod(act.z + act.y * t, act.w) - act.z; p.x -= 0.1 * sin(t * 1.7 + act.z * 3.0) * max(0.0, pivot.y - p.y); }
        else if (what == 9) p += n * act.w * (0.5 + 0.5 * sin(act.y * t + act.z - p.y * 1.3));
        vKind = tint.w; vTint = tint.rgb; vSpot = pivot; vOwnP = p;
        if (vKind > 19.5) { // det myke gulvet gynger, og gir etter der du traff
          float d = distance(p.xz, uDent.xy), age = uDent.w;
          float wave = 0.07 * sin(p.x * 1.1 + t * 1.3) * sin(p.z * 0.9 - t);
          p.y += (vKind < 20.5 ? wave : 0.25 * wave) - uDent.z * exp(-d * d * 0.5) * cos(age * 9.0) * exp(-age * 2.6);
          if (vKind < 20.5) p.y += 0.16 * sin(d * 3.0 - age * 9.0) * exp(-age * 1.6 - d * 0.22);
        }
        vec4 w = uOwn > 0.5 ? modelMatrix * vec4(p, 1.0) : vec4(p, 1.0);
        vN = uOwn > 0.5 ? mat3(modelMatrix) * n : n;
        vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uMap; uniform float uClock, uFear; uniform vec4 uDent; uniform float uOwn;
      varying vec3 vN, vP, vTint, vSpot, vOwnP; varying float vKind;
      ${look.FINISH}
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float line(float v, float wide) { float d = abs(v), w = fwidth(v) + 1e-4; return smoothstep(wide + w, wide - w * 0.5, d) * min(1.0, wide / w + 0.2); }
      ${LAMPS}
      vec3 picture(vec2 uv, float cell) { return texture2D(uMap, (vec2(mod(cell, 4.0), 1.0 - floor(cell / 4.0)) + clamp(uv, 0.01, 0.99)) / vec2(4.0, 2.0)).rgb; }
      void main() {
        vec3 v = cameraPosition - vP; float far = length(v); v /= far;
        vec3 n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
        vec3 z = zone(vP), key; vec3 light = lamps(vP, n, z, key);
        vec3 own = abs(n); vec3 at = uOwn > 0.5 ? vOwnP : vP;
        vec2 f = own.y > 0.65 ? at.xz : own.x > own.z ? at.zy : at.xy;
        vec4 noise = texture2D(uNoise, f * 0.21), fine = texture2D(uNoise, f * 1.7);
        float kind = vKind; vec3 c, glow = vec3(0.0); float shine = 0.0, tight = 30.0;
        if (kind < 0.5 || (kind > 5.5 && kind < 6.5)) { // stål: plater med skjøter og nagler, rust og olje som har rent
          float rust = smoothstep(0.52, 0.72, noise.r * 0.65 + fine.g * 0.35);
          vec2 q = f / vec2(1.3, 0.9), id = floor(q); vec2 e = abs(fract(q) - 0.5);
          float seam = max(line(e.x - 0.5, 0.012), line(e.y - 0.5, 0.016)) * smoothstep(16.0, 4.0, far);
          float nail = smoothstep(0.03, 0.018, length((e - vec2(0.44, 0.41)) * vec2(1.3, 0.9))) * smoothstep(9.0, 3.0, far);
          float streak = smoothstep(0.45, 0.8, texture2D(uNoise, vec2(f.x * 1.3, f.y * 0.07)).b) * (1.0 - own.y);
          c = vTint * (0.7 + 0.5 * fine.r) * (0.9 + 0.2 * h1(id));
          c = mix(c, vec3(0.17, 0.065, 0.025) * (0.6 + fine.b), 0.75 * rust);
          c *= (1.0 - 0.6 * seam) * (1.0 - 0.45 * streak); c += nail * 0.07;
          shine = (0.75 - 0.6 * rust) * (0.5 + 0.7 * fine.g); tight = 26.0;
        } else if (kind < 1.5) { // gule og svarte striper, slitt der noen har gått
          float s = fract((f.x + f.y) * 1.7), w = fwidth((f.x + f.y) * 1.7);
          float yes = smoothstep(0.5 - w, 0.5 + w, s) * smoothstep(1.0, 1.0 - 2.0 * w, s);
          float worn = smoothstep(0.55, 0.7, fine.r * 0.6 + noise.g * 0.4);
          c = mix(mix(vec3(0.022), vec3(0.85, 0.5, 0.03), yes), vec3(0.13, 0.13, 0.135), 0.8 * worn); shine = 0.35;
        } else if (kind < 2.5) { c = vec3(0.0); glow = vTint * (0.9 + 0.12 * sin(uClock * 3.0 + vP.y)); }
        else if (kind < 3.5) { // vått kjøtt: årer, folder og glans
          float vein = 1.0 - smoothstep(0.0, 0.1, abs(texture2D(uNoise, f * 0.45 + 0.13 * fine.rg).g - 0.5));
          float beat = 0.6 + 0.4 * sin(uClock * 4.2 - vP.y * 0.9);
          c = vTint * (0.55 + 0.8 * noise.b) * (0.75 + 0.5 * fine.r); c = mix(c, vec3(0.16, 0.012, 0.035), 0.65 * vein);
          glow = vTint * vec3(0.5, 0.07, 0.08) * (0.18 + 0.25 * beat * vein); shine = 1.5; tight = 48.0;
        } else if (kind < 4.5) { c = vTint * (0.6 + 0.6 * fine.g) * (0.82 + 0.18 * sin(length(at) * 60.0) * smoothstep(5.0, 1.0, far)); shine = 0.7; }
        else if (kind < 5.5) { // skjermer med linjer, støy og bilder som skifter
          vec2 uv = vSpot.xy; float cell = floor(vSpot.z + 0.5), t = uClock * 0.23 + cell * 1.7;
          float cut = h1(vec2(floor(t), cell)); float swap = smoothstep(0.0, 0.05, fract(t));
          float shown = mod(cell * 3.0 + floor(t) * 5.0, 8.0);
          vec2 s = uv; s.x += (1.0 - swap) * 0.2 * (h1(vec2(floor(uv.y * 24.0), floor(uClock * 12.0))) - 0.5);
          c = picture(s, shown); float lum = dot(c, vec3(0.4, 0.5, 0.1));
          c = mix(vec3(lum) * vTint, c * vTint, 0.55);
          float snow = h1(floor(uv * vec2(90.0, 60.0)) + floor(uClock * 10.0));
          c = mix(vec3(snow) * 0.5 * vTint, c, 0.3 + 0.7 * swap * step(0.12, cut));
          float rows = 0.86 + 0.14 * sin(uv.y * 420.0) * smoothstep(7.0, 2.0, far);
          vec2 rim = smoothstep(vec2(0.0), vec2(0.03), min(uv, 1.0 - uv));
          glow = c * rows * rim.x * rim.y * 1.45 + vTint * 0.03; c = vec3(0.01); shine = 0.4;
        } else if (kind < 7.5) { // plysj, skitten og nuppete
          c = vTint * (0.55 + 0.6 * fine.r) * (0.7 + 0.5 * noise.g); c += vTint * 0.35 * pow(1.0 - max(dot(n, v), 0.0), 2.0) * light;
        } else if (kind < 10.5) { // veggen i tårnet: hundrevis av små glass med noe inni
          vec2 q = vec2(own.x > own.z ? vP.z : vP.x, vP.y) / vec2(1.35, 2.3), id = floor(q), e = fract(q) - 0.5;
          float r = h1(id), lit = step(0.16, r), t = uClock * (0.3 + 0.5 * r) + r * 40.0;
          vec2 g = e * vec2(1.35, 2.3); float cap = length(vec2(g.x, max(abs(g.y) - 0.42, 0.0))) - 0.42;
          float in_ = smoothstep(0.02 + fwidth(g.x), -0.02, cap);
          vec2 b = g + vec2(0.04 * sin(t), 0.06 * sin(t * 0.7) + 0.02);
          float body = min(length((b - vec2(0.0, 0.3)) * vec2(1.0, 0.95)) - 0.17, length((b + vec2(0.0, 0.1)) * vec2(1.15, 0.8)) - 0.23);
          body = min(body, min(length(vec2(abs(b.x) - 0.2, b.y - 0.34)) - 0.065, length(vec2(abs(b.x) - 0.1, (b.y + 0.42) * 0.6)) - 0.075));
          float dark = smoothstep(0.03 + fwidth(g.x), -0.01, body);
          vec3 water = mix(vec3(0.05, 0.75, 0.42), vec3(0.75, 0.42, 0.06), step(0.9, r)) * (0.24 + 0.5 * smoothstep(0.8, -0.8, g.y)) * (0.75 + 0.5 * noise.r);
          c = vec3(0.04, 0.055, 0.058) * (0.6 + 0.6 * fine.r) * (1.0 - 0.6 * line(e.x - 0.5, 0.03) );
          glow = in_ * lit * water * (1.0 - 0.9 * dark) * (0.85 + 0.15 * sin(t * 2.0));
          float eye = smoothstep(0.035, 0.015, length(vec2(abs(b.x) - 0.06, b.y - 0.32))) * step(0.9, sin(t * 0.8 + r * 9.0));
          glow += in_ * lit * eye * vec3(1.6, 0.9, 0.3); c *= 1.0 - in_; shine = 0.4;
          glow += vec3(0.03, 0.4, 0.22) * exp(-abs(cap) * 9.0) * 0.18 * lit;
        } else if (kind < 11.5) { // veggen i studioet: lydplater, og losjer der de sitter og ser på
          float u = own.x > own.z ? vP.z : vP.x, y = vP.y - 10.0; vec2 q = vec2(u / 4.1, y / 4.0), id = floor(q), e = fract(q) - 0.5; float r = h1(id + 3.0);
          vec2 k = abs(fract(vec2(u, vP.y) / 0.68) - 0.5); float pad = smoothstep(0.5, 0.1, max(k.x, k.y));
          c = vec3(0.045, 0.05, 0.075) * (0.35 + pad) * (0.7 + 0.5 * noise.r);
          vec2 w = e * vec2(4.1, 4.0); float glass = step(abs(w.x), 1.6) * step(abs(w.y), 1.25) * step(0.42, r) * step(1.0, id.y);
          if (glass > 0.5) {
            vec2 s = w - vec2(0.3 * sin(uClock * 0.3 + r * 20.0), -0.25 + 0.06 * sin(uClock * (1.0 + r)));
            float edge = 0.03 + fwidth(u);
            float b = max(smoothstep(edge, -edge, length(s * vec2(1.35, 1.0)) - 0.56), smoothstep(edge, -edge, length((s + vec2(0.0, 1.15)) * vec2(0.7, 1.0)) - 0.75));
            glow = mix(mix(vec3(0.5, 0.14, 0.05), vec3(0.12, 0.02, 0.03), smoothstep(-1.2, 1.2, w.y)), vec3(0.008), b);
            float blink = smoothstep(0.0, 0.05, abs(fract(uClock * 0.13 + r) - 0.5) - 0.012);
            glow += vec3(1.0, 0.92, 0.7) * smoothstep(0.1, 0.05, length(vec2(abs(s.x) - 0.19, (s.y - 0.03) / max(0.1, blink)) * vec2(0.8, 1.4))); c = vec3(0.0);
          }
          c = mix(c, vec3(0.015), line(e.y - 0.5, 0.05));
        } else if (kind < 12.5) { // veggen i fabrikken: mursten av stål, rør og luker det lyser av
          float u = own.x > own.z ? vP.z : vP.x; vec2 q = vec2(u / 3.2, vP.y / 3.0), id = floor(q), e = fract(q) - 0.5; float r = h1(id + 7.0);
          float rib = 0.5 + 0.5 * sin(u * 9.0); c = vec3(0.11, 0.06, 0.04) * (0.4 + 0.5 * rib) * (0.5 + 0.9 * noise.r);
          float beam_ = max(line(e.x - 0.5, 0.05), line(e.y - 0.5, 0.06)); c = mix(c, vec3(0.05, 0.035, 0.03), beam_);
          float vent = step(abs(e.x), 0.3) * step(abs(e.y), 0.22) * step(0.62, r), bars = smoothstep(0.25, 0.45, abs(fract(e.y * 14.0) - 0.5));
          glow = vent * bars * vec3(1.0, 0.3, 0.05) * (0.5 + 0.5 * sin(uClock * (1.0 + 2.0 * r) + r * 30.0) * 0.6 + 0.2); c *= 1.0 - vent; shine = 0.5;
        } else if (kind < 13.5) { // taket: fagverk langt der oppe
          vec2 q = vP.xz / vec2(3.4, 2.7), e = abs(fract(q) - 0.5), id = floor(q); float on = step(0.45, h1(id));
          float beams = max(max(line(e.x - 0.5, 0.05), line(e.y - 0.5, 0.05)), 0.6 * line(e.x - e.y, 0.03));
          float r = length((fract(q) - 0.5) * vec2(3.4, 2.7));
          c = vec3(0.02) + 0.08 * beams; glow = on * key * (0.9 * smoothstep(0.34, 0.2, r) + 0.09 * exp(-r * 1.5));
        } else if (kind < 14.5) { // sjakten: rør, plater og røde lamper som blir borte oppover
          vec2 q = vec2(own.x > own.z ? vP.z : vP.x, vP.y); float ring_ = fract(q.y / 1.6); c = vec3(0.075, 0.085, 0.09) * (0.5 + 0.7 * noise.r) * (0.6 + 0.4 * sin(q.x * 16.0));
          c = mix(c, vec3(0.02), line(ring_ - 0.5, 0.05)); glow = vec3(1.0, 0.1, 0.04) * line(ring_ - 0.5, 0.018) * (0.35 + 0.65 * step(0.6, sin(uClock * 3.0 - q.y * 1.3))) * 0.8; shine = 0.6;
        } else if (kind < 20.5) { // hinnen over væsken: noe rører seg under
          vec2 q = vP.xz; float t = uClock * 0.12;
          float a = texture2D(uNoise, q * 0.09 + vec2(t * 0.3, -t * 0.2)).r, b = texture2D(uNoise, q * 0.17 - vec2(t * 0.25, t * 0.31)).g;
          float cells = smoothstep(0.04, 0.0, abs(a - b)); vec3 deep = mix(vec3(0.005, 0.10, 0.065), vec3(0.05, 0.62, 0.34), smoothstep(0.35, 0.8, a * 0.6 + b * 0.6));
          float eyes = 0.0; vec2 cell_ = floor(q / 3.4), o = fract(q / 3.4) - 0.5; float r = h1(cell_ + 5.0);
          vec2 s = (o - 0.2 * vec2(sin(uClock * 0.2 + r * 30.0), cos(uClock * 0.17 + r * 20.0))) * 3.4; float body = smoothstep(0.9, 0.35, length(s * vec2(1.0, 0.65 + 0.5 * r)));
          deep *= 1.0 - 0.8 * body * step(0.4, r);
          glow = deep * 0.75 + vec3(0.1, 0.9, 0.5) * cells * 0.22; c = vec3(0.02, 0.1, 0.07); shine = 2.2; tight = 90.0;
          n = normalize(n + 0.35 * vec3(a - 0.5, 0.0, b - 0.5)); glow += vec3(0.2, 1.0, 0.6) * 0.5 * exp(-uDent.w * 2.0) * smoothstep(1.2, 0.0, abs(distance(q, uDent.xy) - uDent.w * 4.0)) * step(0.01, uDent.z);
        } else if (kind < 21.5) { // luftputene
          vec2 q = vP.xz / vec2(2.7, 2.4), id = floor(q), e = abs(fract(q) - 0.5); float puff = 1.0 - pow(max(e.x, e.y) * 2.0, 5.0);
          float cross_ = min(abs(e.x - e.y), 1.0); vec3 a = mod(id.x + id.y, 2.0) < 0.5 ? vec3(0.03, 0.10, 0.42) : vec3(0.75, 0.42, 0.02);
          c = a * (0.25 + 0.85 * puff) * (0.8 + 0.4 * noise.r) * (0.86 + 0.14 * smoothstep(0.0, 0.03, cross_)); n = normalize(n + 0.7 * vec3(sign(fract(q.x) - 0.5) * pow(e.x * 2.0, 3.0), 0.0, sign(fract(q.y) - 0.5) * pow(e.y * 2.0, 3.0))); light = lamps(vP, n, z, key); shine = 0.8; tight = 18.0;
        } else { // terninger av skumgummi
          vec2 q = vP.xz * 1.9; q = mat2(0.9, 0.43, -0.43, 0.9) * q; vec2 id = floor(q), e = abs(fract(q) - 0.5); float r = h1(id);
          vec3 a = r < 0.25 ? vec3(0.65, 0.06, 0.05) : r < 0.5 ? vec3(0.75, 0.42, 0.03) : r < 0.75 ? vec3(0.05, 0.16, 0.5) : vec3(0.08, 0.38, 0.14);
          c = a * (0.4 + 0.6 * h1(id + 9.0)) * (0.35 + 0.65 * smoothstep(0.5, 0.36, max(e.x, e.y))) * (0.75 + 0.4 * fine.r);
        }
        vec3 half_ = normalize(v + normalize(vec3(0.25, 1.0, 0.2)));
        vec3 lit = c * light * 1.7 + key * shine * (0.16 * pow(max(dot(n, half_), 0.0), tight) + 0.05 * pow(1.0 - max(dot(n, v), 0.0), 3.0));
        lit += glow;
        // Er maskinen som jager like bak deg, blir det rødt i kantene av alt.
        lit += uFear * vec3(0.5, 0.02, 0.0) * pow(1.0 - max(dot(n, v), 0.0), 2.0) * (0.5 + 0.5 * sin(uClock * 6.0)) * 0.35;
        vec3 haze = z.x * vec3(0.012, 0.075, 0.05) + z.y * vec3(0.028, 0.034, 0.075) + z.z * vec3(0.095, 0.035, 0.014);
        lit = mix(lit, haze, (1.0 - exp(-far * 0.021)) * (kind > 19.5 ? 0.5 : 0.8));
        gl_FragColor = vec4(finish(lit), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const [STEEL, DARK, PALE, RUSTY, FLESH] = ['#59646b', '#22292d', '#8b969b', '#6b4632', '#8a3a40'];

// Dekkene: rister med faremerket kant, bjelker under og stag opp i taket.
function deck(h, { x0, x1, z0, z1, h: y, run }, hangs = true) {
  const [mx, mz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  if (run) return;
  const many = Math.round(w / 0.22);
  for (let i = 0; i < many; i++) h.box(0.14, 0.06, d - 0.16, x0 + (i + 0.5) * w / many, y - 0.03, mz, STEEL, K.stal);
  for (const s of [-1, 1]) { h.box(w + 0.04, 0.24, 0.1, mx, y - 0.1, mz + s * (d / 2 - 0.04), '#fff', K.fare); h.box(0.1, 0.24, d + 0.04, mx + s * (w / 2 - 0.04), y - 0.1, mz, '#fff', K.fare); }
  for (const s of [-0.7, 0, 0.7]) h.box(0.14, 0.3, d, mx + s * w / 2, y - 0.24, mz, DARK);
  for (const s of [-1, 1]) h.box(w, 0.4, 0.14, mx, y - 0.45, mz + s * d * 0.3, DARK);
  if (hangs) for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) h.rod(0.045, V(a, y - 0.2, b), V(a + (a - mx) * 0.25, TOP, b + (b - mz) * 0.25), DARK, K.gummi, undefined, 6);
}

function rails(h, z0, z1) {
  for (const { x, z, wide, deep, high } of RAILS) {
    if (z < z0 || z >= z1) continue;
    const y = high + 0.5;
    const flat = wide > deep;
    const long = flat ? wide : deep;
    for (const k of [0, 0.42]) h.box(flat ? long : 0.05, 0.05, flat ? 0.05 : long, x, y - k, z, '#d08a18');
    const many = Math.max(2, Math.round(long / 1.2) + 1);
    for (let i = 0; i < many; i++) { const s = (i / (many - 1) - 0.5) * (long - 0.06); h.box(0.055, 0.92, 0.055, flat ? x + s : x, y - 0.46, flat ? z : z + s, '#a86c14'); }
  }
}

function springs(h, from, to) {
  for (let i = from; i < to; i++) {
    const { x, z, r, top, toy } = SPRINGS[i];
    const act = { act: [DO.fjaer, i, 0, 0.32] };
    if (toy) { // en bamse på ryggen med stor mage, som du spretter på
      h.add(new THREE.SphereGeometry(r, 20, 12).scale(1, 0.62, 1).translate(x, top - 0.6 * r, z), '#7b4a2c', K.plysj, act);
      h.add(new THREE.SphereGeometry(r * 0.72, 16, 8, 0, TAU, 0, 1).scale(1, 0.5, 1).translate(x, top - 0.33 * r, z), '#b98a58', K.plysj, act);
      h.add(new THREE.SphereGeometry(r * 0.5, 14, 10).translate(x - r * 1.25, top - 0.45, z), '#7b4a2c', K.plysj, act);
      for (const s of [-1, 1]) {
        h.add(new THREE.SphereGeometry(r * 0.2, 10, 8).translate(x - r * 1.55, top - 0.2, z + s * r * 0.4), '#5e3620', K.plysj, act);
        h.add(new THREE.SphereGeometry(0.08, 8, 6).translate(x - r * 1.35, top + 0.02, z + s * r * 0.2), [1.6, 0.14, 0.05], K.lys, act);
        for (const k of [-0.7, 0.75]) h.add(new THREE.SphereGeometry(r * 0.3, 10, 8).scale(1.5, 0.8, 0.8).translate(x + k * r * 1.1, top - 0.6, z + s * r * 1.02), '#6b3f24', K.plysj, act);
      }
      h.add(new THREE.CylinderGeometry(r * 0.7, r * 0.9, top - 0.9 - FOAM + 0.4, 14).translate(x, (top - 1.1 + FOAM) / 2, z), RUSTY);
      continue;
    }
    h.add(new THREE.CylinderGeometry(r, r * 0.94, 0.14, 24).translate(x, top - 0.07, z), PALE, K.stal, act);
    h.add(new THREE.TorusGeometry(r - 0.02, 0.06, 6, 28).rotateX(Math.PI / 2).translate(x, top - 0.05, z), '#fff', K.fare, act);
    h.add(new THREE.RingGeometry(r * 0.42, r * 0.56, 24).rotateX(-Math.PI / 2).translate(x, top + 0.006, z), [0.3, 1.5, 0.8], K.lys, act);
    h.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 2.4, 14).translate(x, top - 1.3, z), '#a9b4b8', K.stal, act);
    const low = i ? GEL - 1 : 0;
    h.add(new THREE.CylinderGeometry(r * 0.46, r * 0.6, top - 1 - low, 14).translate(x, (top - 1 + low) / 2, z), RUSTY);
    if (i) for (let k = 0; k < 3; k++) h.add(new THREE.TorusGeometry(r * 0.56, 0.09, 6, 16).rotateX(Math.PI / 2).translate(x, low + 1.2 + k * (top - low - 2) / 3, z), DARK);
  }
}

// Veggen man klatrer i: rør og trinn, og skjermer i den andre.
function wall(h, { x, z, wide, out: [, dz], low, high }, tv) {
  const front = z + 0.12 * dz;
  if (tv) {
    const [cols, rows] = [4, Math.round((high - 0.3 - low) / 1.25)];
    for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) {
      const [w, t] = [wide / cols, (high - 0.3 - low) / rows];
      const [cx, cy] = [x + (i + 0.5 - cols / 2) * w, low + (k + 0.5) * t];
      h.box(w - 0.02, t - 0.02, 0.22, cx, cy, front - 0.06 * dz, DARK);
      screen(h, cx, cy, front + 0.055 * dz, w - 0.2, t - 0.22, 0, dz, i + k * 5, [0.75, 0.95, 1.15]);
      h.box(w - 0.1, 0.05, 0.1, cx, cy - t / 2, front + 0.12 * dz, '#c4821a');
    }
    return;
  }
  for (const s of [-0.44, -0.15, 0.15, 0.44]) h.rod(0.06, V(x + s * wide, low, front + 0.06 * dz), V(x + s * wide, high, front + 0.06 * dz), '#8a4a2a');
  for (let y = low + 0.35; y < high; y += 0.38) for (const s of [-0.3, 0, 0.3]) h.box(wide * 0.26, 0.05, 0.05, x + s * wide, y, front + 0.09 * dz, '#d08a18');
  for (let k = 0; k < 3; k++) h.box(wide, (high - low) / 3 - 0.04, 0.12, x, low + (k + 0.5) * (high - low) / 3, z, STEEL);
}

// En skjerm. turn er veien den vender når den ikke henger på en vegg langs x.
function screen(h, x, y, z, w, t, turn, dz, cell, colour) {
  const g = new THREE.PlaneGeometry(w, t);
  if (dz < 0) g.rotateY(Math.PI);
  g.rotateY(turn).translate(x, y, z);
  const { count } = g.attributes.position;
  const uv = [...g.attributes.uv.array];
  const first = h.at.length / 3;
  h.add(g, colour, K.skjerm);
  for (let i = 0; i < count; i++) { h.pivot[(first + i) * 3] = uv[i * 2]; h.pivot[(first + i) * 3 + 1] = uv[i * 2 + 1]; h.pivot[(first + i) * 3 + 2] = cell; }
}

// En vegg fra (ax, az) til (bx, bz), i ett stykke.
function side(h, ax, az, bx, bz, low, high, kind) {
  const g = new THREE.PlaneGeometry(Math.hypot(bx - ax, bz - az), high - low).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, (low + high) / 2, (az + bz) / 2);
  h.add(g, '#888', kind);
}
const ground = (h, { x0, x1, z0, z1, h: y }, kind) => h.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) * 1.6), Math.ceil((z1 - z0) * 1.6)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), '#fff', kind);
const roof = (h, x0, x1, z0, z1) => h.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, TOP, (z0 + z1) / 2), '#888', K.tak);

// Glassene i tårnet, i tre etasjer rundt søylen.
export const TANKS = [6.6, 10.4, 14.2, 18].flatMap((y, k) => Array.from({ length: 9 }, (_, i) => { const a = ((i + 0.5 * (k % 2)) / 9) * TAU; return { place: [46.5 + Math.cos(a) * 3.5, y + 1.45, 12.6 + Math.sin(a) * 3.5, roll(i + 9 * k + 2)], tint: [0.16, 1.05, 0.58].map((c) => c * (0.8 + 0.4 * roll(i + 7 * k))), low: y }; }));

function tower() {
  const h = new Heap();
  // Rommet.
  side(h, 34, 2, 56, 2, 0, TOP, K.taarn); side(h, 34, 2, 34, 30, 0, TOP, K.taarn); side(h, 42, 18, 56, 18, 0, TOP, K.taarn); side(h, 42, 18, 42, 30, 0, TOP, K.taarn);
  side(h, 56, 2, 56, 8, 0, TOP, K.taarn); side(h, 56, 11, 56, 18, 0, TOP, K.taarn); side(h, 56, 8, 56, 11, 0, 8.5, K.taarn); side(h, 56, 8, 56, 11, 13.5, TOP, K.taarn);
  roof(h, 34, 56, 2, 18); roof(h, 34, 42, 18, 30);
  // Sjakten: den er trang, og stempelet skyter deg ut gjennom hullet øverst.
  side(h, 56, 8, 60, 8, 0, TOP, K.sjakt); side(h, 60, 8, 60, 14, 0, TOP, K.sjakt); side(h, 56, 11, 56, 14, 0, TOP, K.sjakt); side(h, 56, 14, 60, 14, 7.4, TOP, K.sjakt); side(h, 56, 14, 56, 22, 2.7, TOP, K.sjakt); side(h, 60, 14, 60, 22, 2.7, TOP, K.sjakt); side(h, 56, 22, 60, 22, 2.7, TOP, K.sjakt);
  h.box(0.4, 0.5, 3.2, 56, 13.5, 9.5, '#fff', K.fare); h.box(0.4, 0.3, 3.2, 56, 8.45, 9.5, '#fff', K.fare);
  for (const [x, z] of [[56.4, 9], [59.6, 9], [59.6, 13.2]]) { h.rod(0.16, V(x, 4.4, z), V(x, TOP, z), '#7a4228'); h.rod(0.09, V(x, 4.4, z + 0.36), V(x, TOP, z + 0.36), STEEL); }
  ground(h, SOFT.gel, K.gel); ground(h, SOFT.gel2, K.gel);
  for (const k of ['hylla', 'a', 'b', 'c']) deck(h, FLOORS[k], k !== 'hylla');
  rails(h, 0, 29.9);
  springs(h, 0, 4);
  wall(h, SHAFTS[0]);
  // Søylen: en ryggrad av stål og kjøtt, med glassene hengende rundt.
  const [cx, cz] = [46.5, 12.6];
  h.add(new THREE.CylinderGeometry(1.5, 2.1, TOP - 4, 24).translate(cx, (TOP + 4) / 2, cz), STEEL);
  for (let y = 5.2; y < TOP; y += 1.9) h.add(new THREE.TorusGeometry(1.95, 0.22, 8, 28).rotateX(Math.PI / 2).translate(cx, y, cz), DARK);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const points = Array.from({ length: 9 }, (_, k) => V(cx + Math.cos(a + 0.45 * Math.sin(k * 1.1 + i)) * (1.95 + 0.25 * Math.sin(k * 2 + i)), 3.6 + k * 2.8, cz + Math.sin(a + 0.45 * Math.sin(k * 1.1 + i)) * (1.95 + 0.25 * Math.sin(k * 2 + i))));
    h.tube(points, i % 3 ? 0.15 : 0.27, i % 3 ? FLESH : '#7c2f3c', K.hud, { act: [DO.puls, 4.2, i, 0.06] }, 44);
  }
  for (const y of [6.6, 10.4, 14.2, 18]) {
    h.add(new THREE.RingGeometry(1.9, 4.3, 36).rotateX(-Math.PI / 2).translate(cx, y - 0.02, cz), STEEL);
    h.add(new THREE.CylinderGeometry(4.3, 4.3, 0.3, 36, 1, true).translate(cx, y - 0.16, cz), '#fff', K.fare);
    h.add(new THREE.RingGeometry(1.9, 4.3, 36).rotateX(Math.PI / 2).translate(cx, y - 0.31, cz), DARK);
    h.add(new THREE.TorusGeometry(4.34, 0.04, 5, 40).rotateX(Math.PI / 2).translate(cx, y - 0.02, cz), [0.2, 1.3, 0.7], K.lys);
  }
  for (const { place: [x, , z], low } of TANKS) {
    h.add(new THREE.CylinderGeometry(0.64, 0.74, 0.34, 16).translate(x, low + 0.17, z), PALE);
    h.add(new THREE.CylinderGeometry(0.5, 0.68, 0.34, 16).translate(x, low + 2.72, z), PALE);
    h.tube([V(x, low + 2.85, z), V(x * 0.8 + cx * 0.2, low + 3.4, z * 0.8 + cz * 0.2), V(x * 0.4 + cx * 0.6, low + 3.3, z * 0.4 + cz * 0.6)], 0.07, FLESH, K.hud, { act: [DO.puls, 4.2, x, 0.02] }, 8);
  }
  // Kronen øverst går rundt, med lange armer som henger klørne sine ned mellom deg og glassene.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const at = (r, y) => V(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    const act = { act: [DO.y, 0.22, 0, 0], pivot: [cx, 0, cz] };
    const long = 12.2 + 1.9 * (i % 3);
    h.rod(0.28, at(1.4, 22.4), at(6.6, 21), STEEL, K.stal, act); h.rod(0.17, at(6.6, 21), at(6.3, long + 1.6), '#a86c14', K.stal, act);
    h.add(new THREE.SphereGeometry(0.42, 12, 10).translate(...at(6.6, 21).toArray()), DARK, K.stal, act);
    h.add(new THREE.SphereGeometry(0.36, 12, 10).translate(...at(6.3, long + 1.5).toArray()), DARK, K.stal, act);
    for (let k = 0; k < 4; k++) {
      const b = a + k * TAU / 4;
      const p = at(6.3, long + 1.4);
      const o = (r, y) => p.clone().add(V(Math.cos(b) * r, y, Math.sin(b) * r));
      h.rod(0.07, o(0.1, 0), o(0.62, -0.55), PALE, K.stal, act, 6); h.rod(0.05, o(0.62, -0.55), o(0.2, -1.25), PALE, K.stal, act, 6);
    }
    h.add(new THREE.SphereGeometry(0.13, 10, 8).translate(...at(6.3, long + 1.05).toArray()), [1.8, 0.12, 0.05], K.lys, act);
    h.tube([at(1.5, 23), at(4, 19.4), at(6.4, 20.8)], 0.11, '#1a1f22', K.gummi, act, 12);
  }
  // Slanger tykke som trær fra veggene og ned i væsken, og hjerter som pumper.
  for (const [x, z, a] of [[35, 3.2, 0], [55, 16.8, 2], [35.2, 16.6, 4], [54.6, 3, 1]]) {
    h.tube([V(x, TOP, z), V(x + 0.9 * Math.sin(a), 18, z + 0.6), V(x - 0.7, 12, z - 0.4 * Math.cos(a)), V(x + 0.5, 7, z), V(x, 3, z)], 0.42, '#5c2a33', K.hud, { act: [DO.puls, 3.1, a, 0.13] }, 34);
    h.add(new THREE.SphereGeometry(1.05, 18, 14).scale(1, 1.25, 1).translate(x - 0.2, 13.2, z), '#92343f', K.hud, { act: [DO.puls, 4.2, a, 0.22] });
  }
  // Broa mellom tårnet og skjermveggen: rør langs veggene.
  for (const [x, r] of [[34.35, 0.24], [34.9, 0.13], [41.6, 0.26], [41.1, 0.12]]) for (const y of [7.4, 12.6, 16.4]) h.rod(r, V(x, y + r, 18), V(x, y + r, 30), y > 12 ? STEEL : '#7a4228');
  const list = wires();
  for (const { x, y, z } of list.slice(0, 2)) { h.box(7.4, 0.3, 0.3, x + 1.4, y + 0.15, z, DARK); h.box(0.5, 0.34, 0.5, x, y - 0.05, z, '#fff', K.fare); }
  return h;
}

function studio() {
  const h = new Heap();
  side(h, 28, 30, 28, 46.4, 0, TOP, K.studio); side(h, 44, 30, 44, 46.4, 0, TOP, K.studio); side(h, 28, 30, 34, 30, 0, TOP, K.studio); side(h, 42, 30, 44, 30, 0, TOP, K.studio); side(h, 34, 30, 42, 30, 0, 14.5, K.studio);
  roof(h, 28, 44, 30, 46.4);
  ground(h, SOFT.bags, K.puter);
  for (const k of ['d', 'e']) deck(h, FLOORS[k]);
  h.box(8, 0.5, 0.4, 38, 14.72, 29.98, '#fff', K.fare);
  rails(h, 30, 46.3);
  wall(h, SHAFTS[1], true);
  // To digre skjermer der dere selv er på lufta, og en rad mindre under.
  for (const [x, z, turn, k] of [[28.25, 37.4, Math.PI / 2, 0], [43.75, 38.6, -Math.PI / 2, 4]]) {
    h.box(0.4, 6.2, 10, x - 0.2 * Math.sin(turn), 18.6, z, DARK); screen(h, x + 0.03 * Math.sin(turn), 18.6, z, 9.4, 5.6, turn, 1, k, [1, 1, 1.05]);
    for (let i = 0; i < 4; i++) { h.box(0.3, 1.7, 2.3, x - 0.1 * Math.sin(turn), 13.4, z - 3.75 + i * 2.5, DARK); screen(h, x + 0.07 * Math.sin(turn), 13.4, z - 3.75 + i * 2.5, 2.1, 1.45, turn, 1, k + 1 + i, i % 2 ? [1.2, 0.55, 0.5] : [0.6, 0.9, 1.3]); }
    for (const s of [-5.15, 5.15]) h.box(0.3, 6.6, 0.14, x, 18.6, z + s, [1.7, 0.1, 0.12], K.lys);
  }
  // Kameraene: store som biler, på kraner som svinger etter deg.
  const camera = (x, y, z, size, phase, way) => {
    const act = { act: [DO.sving, 0.55, phase, 0.6], pivot: [x, 0, z] };
    const g = (f, colour, kind) => h.add(f.scale(size, size, size).rotateY(way).translate(x, y, z), colour, kind, act);
    g(chamfered(1, 1.1, 1.9), '#2b3034'); g(chamfered(0.7, 0.5, 0.9).translate(0, 0.76, -0.35), '#1a1e21');
    for (const s of [-0.32, 0.32]) g(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 20).rotateZ(Math.PI / 2).translate(0, 0.92, s * 1.5 - 0.3), '#14181a');
    g(new THREE.CylinderGeometry(0.36, 0.5, 0.75, 20).rotateX(Math.PI / 2).translate(0, 0, 1.25), '#16191b');
    g(new THREE.TorusGeometry(0.47, 0.06, 8, 24).translate(0, 0, 1.62), '#b88a2a');
    g(new THREE.CircleGeometry(0.4, 24).translate(0, 0, 1.6), [0.06, 0.12, 0.34], K.lys); g(new THREE.CircleGeometry(0.17, 18).translate(0.02, 0.03, 1.61), [2.2, 0.12, 0.05], K.lys);
    g(new THREE.SphereGeometry(0.1, 8, 6).translate(0.3, 0.68, 0.9), [2, 0.06, 0.04], K.lys);
    h.rod(0.16 * size, V(x, y + 0.5 * size, z), V(x, TOP, z), '#a86c14', K.stal);
    h.add(new THREE.SphereGeometry(0.34 * size, 12, 10).translate(x, y + 0.8 * size, z), DARK, K.stal);
  };
  camera(31, 16.6, 33.6, 1.7, 0, 0.9); camera(41.6, 15.8, 43, 1.9, 2.1, -2.3); camera(34.2, 20.4, 42.8, 1.5, 4, 2.8);
  // Rader av lyskastere på rigger.
  for (const z of [32.6, 37.4, 42.6]) {
    for (const s of [0, 0.5]) for (const y of [22.4, 22.9]) h.rod(0.05, V(28, y, z + s), V(44, y, z + s), PALE, K.stal, undefined, 6);
    for (let x = 28.6; x < 44; x += 0.8) h.rod(0.03, V(x, 22.4, z), V(x + 0.4, 22.9, z + 0.5), PALE, K.stal, undefined, 5);
    for (let i = 0; i < 6; i++) { const x = 29.6 + i * 2.5; h.add(new THREE.CylinderGeometry(0.22, 0.34, 0.6, 14).translate(x, 21.9, z + 0.25), DARK); h.add(new THREE.CircleGeometry(0.31, 16).rotateX(Math.PI / 2).translate(x, 21.59, z + 0.25), i % 3 ? [1.6, 1.7, 2] : [1.9, 0.3, 0.35], K.lys); }
  }
  const [a, b] = RUN.way;
  for (const { x, y, z } of wires().slice(2)) { h.box(7, 0.3, 0.3, x, y + 0.15, z, DARK, K.stal, undefined, Math.atan2(a, b)); h.box(0.5, 0.34, 0.5, x, y - 0.05, z, '#fff', K.fare); for (const s of [-1, 1]) h.rod(0.06, V(x + s * 3.3 * b, y, z - s * 3.3 * a), V(x + s * 3.3 * b, TOP, z - s * 3.3 * a), DARK, K.gummi, undefined, 6); }
  return h;
}

function factory() {
  const h = new Heap();
  side(h, 28, 46.4, 28, 51, 0, TOP, K.fabrikk); side(h, 28, 54, 28, 60, 0, TOP, K.fabrikk); side(h, 28, 51, 28, 54, 5.9, TOP, K.fabrikk); side(h, 28, 60, 58, 60, 0, TOP, K.fabrikk); side(h, 58, 44, 58, 60, 0, TOP, K.fabrikk);
  side(h, 44, 46.4, 58, 46.4, 0, TOP, K.fabrikk); side(h, 28, 46.4, 44, 46.4, 0, 9.7, K.fabrikk);
  roof(h, 28, 58, 46.4, 60);
  ground(h, SOFT.foam, K.skum);
  for (const k of ['f', 'g']) deck(h, FLOORS[k], k === 'f');
  rails(h, 46.3, 62);
  springs(h, 4, 6);
  // Sklia: blankt stål som er slitt av alle bamsene som har gått den veien.
  const s = FLOORS.sklie;
  const [mx, my, long, tilt] = [(s.x0 + s.x1) / 2, (s.h + s.h1) / 2, Math.hypot(s.x1 - s.x0, s.h - s.h1), Math.atan2(s.h1 - s.h, s.x1 - s.x0)];
  h.add(chamfered(long, 0.12, 3.3).translate(0, -0.06, 0).rotateZ(tilt).translate(mx, my, 48.5), '#a9b6bb');
  for (const z of [46.75, 50.25]) h.add(chamfered(long, 0.75, 0.14).translate(0, 0.3, 0).rotateZ(tilt).translate(mx, my, z), '#fff', K.fare);
  for (let i = 0; i < 12; i++) { const x = s.x0 + 1 + i * 1.75; const y = s.h + (s.h1 - s.h) * (x - s.x0) / (s.x1 - s.x0); h.box(0.12, 0.4, 3.6, x, y - 0.35, 48.5, DARK); if (i % 3 === 1) h.box(0.3, y - 0.5, 0.3, x, (y - 0.5) / 2, 50, RUSTY); for (const z of [46.7, 50.3]) h.add(new THREE.SphereGeometry(0.07, 8, 6).translate(x, y + 0.72, z), [1.8, 0.6, 0.1], K.lys); }
  // Båndene, med ruller under. Mønsteret går mot deg.
  for (const k of ['band1', 'band2']) {
    const { x0, x1, z0, z1, h: y, run } = FLOORS[k];
    const [w, d] = [x1 - x0, z1 - z0];
    h.box(w, 0.1, d - 0.3, (x0 + x1) / 2, y - 0.06, (z0 + z1) / 2, '#1d1f21', K.gummi);
    const many = Math.round(w / 0.7);
    for (let i = 0; i < many; i++) h.box(0.1, 0.05, d - 0.34, x0 + 0.05 + (i / many) * w, y, (z0 + z1) / 2, '#c98a1c', K.gummi, { act: [DO.bane, run, (i / many) * w, w], pivot: [0, -99, 0] });
    for (const z of [z0 + 0.08, z1 - 0.08]) h.box(w, 0.45, 0.18, (x0 + x1) / 2, y - 0.2, z, '#fff', K.fare);
    for (const x of [x0, x1]) h.add(new THREE.CylinderGeometry(0.3, 0.3, d - 0.4, 16).rotateX(Math.PI / 2).translate(x, y - 0.36, (z0 + z1) / 2), PALE, K.stal, { act: [DO.z, 5, 0, 0], pivot: [x, y - 0.36, 0] });
    for (let x = x0 + 1; x < x1; x += 2.6) for (const z of [z0 + 0.4, z1 - 0.4]) h.box(0.24, y - 0.4, 0.24, x, (y - 0.4) / 2, z, RUSTY);
  }
  // Pressene: tonn med stål på fire søyler, og på undersiden er det et ansikt.
  PRESSES.forEach(({ x, z, h: y }, i) => {
    const act = { act: [DO.presse, i, 0, RAM.up - RAM.down] };
    const low = y + RAM.up;
    h.box(RAM.half * 2, 0.9, 3, x, low + 0.45, z, '#7d878c', K.stal, act); h.box(RAM.half * 2 + 0.06, 0.22, 3.06, x, low + 0.12, z, '#fff', K.fare, act);
    for (const s2 of [-0.9, 0.9]) h.rod(0.2, V(x, low + 0.9, z + s2), V(x, low + 5.4, z + s2), '#c2ccd0', K.stal, act, 12);
    for (const s2 of [-1, 1]) for (const k of [-1, 1]) h.box(0.3, 9, 0.3, x + s2 * (RAM.half + 0.24), y + 3.6, z + k * 1.86, RUSTY);
    h.box(RAM.half * 2 + 1, 1.6, 4.3, x, y + 7.1, z, STEEL); h.box(RAM.half * 2 + 1.1, 0.4, 4.4, x, y + 6.3, z, '#fff', K.fare);
    for (const k of [-1, 1]) h.add(new THREE.SphereGeometry(0.17, 10, 8).translate(x + k * 0.5, y + 6.9, z + 2.2), [2, 0.12, 0.04], K.lys);
    h.tube([V(x, y + 7.9, z), V(x + 0.6, y + 10, z + 0.7), V(x, TOP, z + 0.5)], 0.2, '#1a1f22', K.gummi, undefined, 14);
  });
  // Tannhjul så høye som hus langs den lange veggen.
  for (const [x, y, r, teeth, speed, phase, tone] of [[36.5, 9.5, 4.6, 22, 0.32, 0, RUSTY], [43.9, 13.6, 3.4, 16, -0.44, 0.1, STEEL], [50.4, 11.6, 3.1, 15, 0.47, 0.2, '#7a5a20'], [55.3, 15.4, 2.6, 12, -0.58, 0.06, STEEL], [31.4, 17.2, 3.1, 15, -0.47, 0, '#7a5a20'], [46.8, 20.4, 3.2, 15, 0.46, 0.2, RUSTY], [39, 19.6, 3.8, 18, 0.38, 0.1, STEEL]]) {
    const more = { act: [DO.z, speed, phase, 0], pivot: [x, y, 0] };
    h.add(gear(r, teeth, 0.5).translate(x, y, 59.2), tone, K.stal, more);
    h.add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, 1.2, 14).rotateX(Math.PI / 2).translate(x, y, 59), PALE, K.stal, more);
  }
  // Ovnen de ødelagte havner i.
  h.box(0.8, 5.4, 5.2, 57.7, 2.7, 57.2, DARK); h.add(new THREE.PlaneGeometry(3.6, 3.4).rotateY(-Math.PI / 2).translate(57.26, 2.4, 57.4), [2.1, 0.62, 0.1], K.lys);
  for (let i = 0; i < 7; i++) h.box(0.14, 3.5, 0.14, 57.18, 2.4, 55.7 + i * 0.56, DARK);
  // Kjettingen med bamser på kroker, som går rundt oppe under taket. Selve bamsene legges til når figuren er hentet.
  h.rod(0.09, V(28, 16.4, 51.6), V(58, 16.4, 51.6), PALE); h.rod(0.09, V(28, 14.2, 57), V(58, 14.2, 57), PALE);
  for (const o of HOOKS) for (const [r, y0, y1] of [[0.03, 0, -1.1]]) h.rod(r, V(o.x, o.y + y0, o.z), V(o.x, o.y + y1, o.z), PALE, K.stal, { act: [DO.bane, o.speed, o.x - 28, 30], pivot: [0, o.y, 0] }, 5);
  // Ansiktet på endeveggen: du går ut gjennom munnen på den største bamsen av alle.
  const face = (g, colour, kind, more) => h.add(g.rotateY(Math.PI / 2).translate(28.2, 9, 52.5), colour, kind, more);
  face(new THREE.SphereGeometry(4.6, 32, 20, Math.PI, Math.PI).rotateY(Math.PI).scale(1.05, 1, 0.42).translate(0, 1.6, 0), '#6b4028', K.plysj);
  for (const k of [-1, 1]) {
    face(new THREE.SphereGeometry(1.7, 20, 14).scale(1, 1, 0.5).translate(k * 3.9, 5.3, 0), '#583220', K.plysj); face(new THREE.SphereGeometry(1.05, 16, 12).scale(1, 1, 0.5).translate(k * 3.9, 5.2, 0.5), '#8f5a4a', K.plysj);
    face(new THREE.SphereGeometry(0.92, 20, 14).scale(1, 1, 0.5).translate(k * 1.65, 2.7, 1.55), '#101010', K.gummi); face(new THREE.SphereGeometry(0.42, 16, 12).scale(1, 1, 0.5).translate(k * 1.6, 2.65, 1.95), [2.6, 0.22, 0.05], K.lys, { act: [DO.puls, 2.4, k, 0.06] });
    face(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 8).rotateZ(Math.PI / 2 + k * 0.32).translate(k * 1.7, 4.05, 1.5), '#2c190f', K.plysj);
  }
  face(new THREE.SphereGeometry(1.9, 24, 14).scale(1.25, 0.62, 0.6).translate(0, 0.35, 1.5), '#a67a50', K.plysj); face(new THREE.SphereGeometry(0.6, 16, 12).scale(1.3, 0.8, 0.8).translate(0, 1.15, 2.6), '#0c0a09', K.gummi);
  for (const [y, dir] of [[-3.0, -1], [-6.3, 1]]) for (let i = 0; i < 6; i++) if (dir < 0 || i === 0 || i === 5) face(new THREE.ConeGeometry(0.27, dir < 0 ? 0.85 : 0.6, 8).rotateZ(dir < 0 ? Math.PI : 0).translate(-1.4 + i * 0.56, y - dir * -0.35, 0.55), '#c9c2a8', K.stal);
  h.tube([V(28.6, 5.95, 50.7), V(29, 6.25, 51.6), V(29.05, 6.35, 52.5), V(29, 6.25, 53.4), V(28.6, 5.95, 54.3)], 0.28, '#5a1e20', K.hud, { act: [DO.puls, 3, 0, 0.04] }, 16);
  for (const z of [50.75, 54.25]) h.tube([V(28.5, 2.2, z), V(28.9, 3.6, z), V(28.6, 5.95, z)], 0.24, '#5a1e20', K.hud, { act: [DO.puls, 3, z, 0.04] }, 12);
  h.add(new THREE.PlaneGeometry(3.4, 2.8).rotateY(Math.PI / 2).translate(27.96, 4.75, 52.5), '#4a161a', K.hud, { act: [DO.puls, 3, 0, 0.05] }); // ganen, så man ikke ser over veggene på den andre siden
  return h;
}
const HOOKS = Array.from({ length: 16 }, (_, i) => ({ x: 28 + (i % 8) * 3.75, y: i < 8 ? 16.4 : 14.2, z: i < 8 ? 51.6 : 57, speed: i < 8 ? 0.9 : -0.7 }));

// Laserne i ett kall. Hver strek er en flate som vender mot deg, med hvit kjerne og rødt skinn.
function beams(many) {
  const g = new THREE.BufferGeometry();
  const a = new THREE.Float32BufferAttribute(new Float32Array(many * 12), 3).setUsage(THREE.DynamicDrawUsage);
  const b = new THREE.Float32BufferAttribute(new Float32Array(many * 12), 3).setUsage(THREE.DynamicDrawUsage);
  const on = new THREE.Float32BufferAttribute(new Float32Array(many * 4), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', a); g.setAttribute('to', b); g.setAttribute('on', on);
  g.setAttribute('side', new THREE.Float32BufferAttribute(Array.from({ length: many }, () => [-1, 0, 1, 0, -1, 1, 1, 1]).flat(), 2));
  g.setIndex(Array.from({ length: many }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + 4 * i)).flat());
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: look.shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 to; attribute vec2 side; attribute float on; varying float vS, vL, vOn;
      void main() {
        vec3 p = mix(position, to, side.y), way = normalize(to - position), out_ = normalize(cross(way, cameraPosition - p));
        vS = side.x; vL = side.y * length(to - position); vOn = on;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + out_ * side.x * 0.17, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying float vS, vL, vOn;
      void main() {
        float d = abs(vS), core = smoothstep(0.2, 0.06, d), halo = pow(1.0 - d, 2.5);
        float run = 0.85 + 0.15 * sin(vL * 9.0 - uTime * 26.0);
        gl_FragColor = vec4((vec3(1.0, 0.75, 0.65) * core + vec3(1.0, 0.05, 0.03) * halo * 0.8) * run * vOn, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, set(list) { list.forEach((o, i) => { for (let k = 0; k < 4; k++) { a.setXYZ(i * 4 + k, ...o.from); b.setXYZ(i * 4 + k, ...o.to); on.setX(i * 4 + k, o.on); } }); g.setDrawRange(0, list.length * 6); a.needsUpdate = b.needsUpdate = on.needsUpdate = true; } };
}

// Kjegler av lys i lufta. Fra lampene i studioet, og fra øyet på maskinen.
function cone(colour) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uColour: { value: V(...colour) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vL, vE; void main() { vL = position.z; vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0)); vE = abs(dot(n, normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 uColour; varying float vL, vE; void main() { gl_FragColor = vec4(uColour * pow(1.0 - clamp(vL, 0.0, 1.0), 1.4) * vE * vE * 0.4, 1.0); \n#include <colorspace_fragment>\n }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}

const free = (material) => { const m = material.clone(); for (const k of Object.keys(material.uniforms)) if (k !== 'uOwn') m.uniforms[k] = material.uniforms[k]; m.uniforms.uOwn = { value: 1 }; return m; };
let shared_ = null;
const movable = () => { shared_ ??= machinery(settings(1)); return shared_; };
export function settings(own = 0) { return { uClock: { value: 0 }, uRam: { value: [0, 0, 0] }, uSunk: { value: Array(6).fill(0) }, uDent: { value: new THREE.Vector4(0, 0, 0, 9) }, uFear: { value: 0 }, uOwn: { value: own }, uMap: { value: null } }; }
void free;

// Maskinen som jager dere: en vogn på skinner med sag, klør, slanger og ett rødt øye. Det var den som tok beina.
export function hunter() {
  const h = new Heap();
  h.box(2.5, 1.5, 2.9, 0, 0, 0, '#3c4347'); h.box(1.9, 0.9, 1.2, 0, -0.4, 1.7, DARK); h.box(2.62, 0.22, 3, 0, -0.62, 0, '#fff', K.fare);
  for (const s of [-1, 1]) {
    h.rod(0.12, V(s * 0.9, 0.6, -0.9), V(s * 1.7, 2.6, -1.3), '#a86c14'); h.rod(0.12, V(s * 0.9, 0.6, 0.9), V(s * 1.7, 2.6, 1.1), '#a86c14');
    // Armene med sagbladene.
    h.rod(0.17, V(s * 1.25, 0.1, 0.8), V(s * 2.2, -0.2, 2.5), STEEL); h.rod(0.13, V(s * 2.2, -0.2, 2.5), V(s * 1.15, -0.7, 3.6), PALE); h.add(new THREE.SphereGeometry(0.27, 10, 8).translate(s * 2.2, -0.2, 2.5), DARK);
    h.add(gear(0.85, 18, 0.05, 0.3).rotateY(Math.PI / 2).translate(s * 1.15, -0.7, 3.6), '#c9d2d6', K.stal, { act: [DO.x, s * 19, 0, 0], pivot: [0, -0.7, 3.6] });
    // Klørne under.
    for (const z of [0.4, 1.4]) { h.rod(0.08, V(s * 0.6, -0.7, z), V(s * 1.2, -1.6, z + 0.4), PALE, K.stal, { act: [DO.vipp, 6, z * 3 + s, 0.16], pivot: [s * 0.6, -0.7, 0] }); h.rod(0.055, V(s * 1.2, -1.6, z + 0.4), V(s * 0.45, -2.4, z + 0.7), PALE, K.stal, { act: [DO.vipp, 6, z * 3 + s, 0.16], pivot: [s * 0.6, -0.7, 0] }); }
    h.tube([V(s * 0.8, 0.8, -1), V(s * 1.6, 0.9, 0), V(s * 1.0, 0.2, 1.6)], 0.13, FLESH, K.hud, { act: [DO.puls, 8, s, 0.05] }, 14);
    h.add(new THREE.SphereGeometry(0.11, 8, 6).translate(s * 0.75, 0.35, 1.5), [2.2, 0.5, 0.06], K.lys);
  }
  h.add(new THREE.CylinderGeometry(0.66, 0.78, 0.5, 22).rotateX(Math.PI / 2).translate(0, -0.3, 2.4), '#14181a'); h.add(new THREE.TorusGeometry(0.66, 0.08, 8, 26).translate(0, -0.3, 2.66), PALE);
  h.add(new THREE.SphereGeometry(0.58, 20, 12).scale(1, 1, 0.5).translate(0, -0.3, 2.6), [2.4, 0.1, 0.03], K.lys, { act: [DO.puls, 7, 0, 0.05] }); h.add(new THREE.SphereGeometry(0.2, 12, 8).translate(0, -0.3, 2.86), [3, 2, 1.2], K.lys);
  for (let i = 0; i < 7; i++) h.add(new THREE.ConeGeometry(0.1, 0.42, 6).rotateX(Math.PI).translate(-0.72 + i * 0.24, -1, 2.2), '#d8d2bd');
  const m = h.mesh(movable());
  const light = cone([1, 0.09, 0.03]);
  light.scale.set(3.4, 3.4, 14);
  light.position.set(0, -0.3, 2.9);
  const root = new THREE.Group().add(m, light);
  root.visible = false;
  return root;
}

// Kameraet som flyr og filmer mens det slår.
export function drone() {
  const h = new Heap();
  h.box(0.62, 0.5, 0.72, 0, 0, 0, '#30363a'); h.box(0.66, 0.08, 0.76, 0, 0.12, 0, '#fff', K.fare);
  h.add(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 18).rotateX(Math.PI / 2).translate(0, 0, 0.5), '#14181a'); h.add(new THREE.CircleGeometry(0.19, 18).translate(0, 0, 0.675), [0.08, 0.16, 0.5], K.lys); h.add(new THREE.CircleGeometry(0.09, 14).translate(0, 0, 0.68), [2.6, 0.14, 0.05], K.lys);
  for (const s of [-1, 1]) {
    h.rod(0.035, V(s * 0.3, 0.2, 0), V(s * 0.62, 0.36, 0), PALE); h.add(new THREE.TorusGeometry(0.26, 0.035, 6, 18).rotateX(Math.PI / 2).translate(s * 0.66, 0.38, 0), DARK);
    for (const k of [0, 1]) h.box(0.44, 0.015, 0.06, s * 0.66, 0.38, 0, PALE, K.stal, { act: [DO.y, 24, k * 1.57, 0], pivot: [s * 0.66, 0, 0] });
    h.rod(0.04, V(s * 0.24, -0.22, 0.2), V(s * 0.42, -0.6, 0.42), '#a86c14'); h.add(new THREE.ConeGeometry(0.06, 0.3, 6).rotateX(2.2).translate(s * 0.42, -0.68, 0.52), PALE);
  }
  h.add(new THREE.SphereGeometry(0.055, 8, 6).translate(0.2, 0.32, 0.3), [2.4, 0.08, 0.04], K.lys);
  return h.mesh(movable());
}

// Bamsen med nøkkel i ryggen. Sømmene er røket, og øynene lyser.
export function bear() {
  const h = new Heap();
  const ball = (r, x, y, z, colour, sx = 1, sy = 1, sz = 1, kind = K.plysj, more) => h.add(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z), colour, kind, more);
  const fur = '#8a5632';
  ball(0.36, 0, 0.55, 0, fur, 1, 1.15, 0.9); ball(0.25, 0, 0.52, 0.17, '#c39a66', 1, 1.1, 0.7); ball(0.32, 0, 1.13, 0.02, fur); ball(0.15, 0, 1.05, 0.28, '#c39a66', 1.15, 0.85, 0.9); ball(0.055, 0, 1.12, 0.41, '#100c0a', 1.3, 0.9, 1, K.gummi);
  for (const s of [-1, 1]) {
    ball(0.13, s * 0.25, 1.39, 0, fur, 1, 1, 0.6); ball(0.062, s * 0.12, 1.2, 0.27, s < 0 ? [2.4, 0.3, 0.05] : '#0b0908', 1, 1, 1, s < 0 ? K.lys : K.gummi);
    ball(0.14, s * 0.2, 0.14, 0.08, fur, 1, 1, 1.35, K.plysj, { act: [DO.x, 0, 0, 0], pivot: [0, 0.4, 0] });
    ball(0.125, s * 0.42, 0.78, 0.14, fur, 0.85, 1.1, 1.7);
    for (const k of [-0.05, 0, 0.05]) h.add(new THREE.ConeGeometry(0.02, 0.15, 5).rotateX(Math.PI / 2).translate(s * 0.42 + k, 0.76, 0.4), '#d8d2bd');
  }
  for (let i = 0; i < 6; i++) h.add(new THREE.ConeGeometry(0.022, 0.075, 5).rotateX(Math.PI).translate(-0.1 + i * 0.04, 0.965, 0.37), '#d8d2bd');
  h.rod(0.03, V(0, 0.7, -0.3), V(0, 0.7, -0.62), PALE); for (const s of [-1, 1]) h.add(new THREE.TorusGeometry(0.11, 0.03, 6, 14).translate(s * 0.12, 0.7, -0.6), '#c08a22', K.stal, { act: [DO.z, 5, 0, 0], pivot: [0, 0.7, 0] });
  h.box(0.02, 0.4, 0.03, 0.12, 0.58, 0.345, '#20120a');
  return h.mesh(movable());
}

// Setter alt inn. s er hvor langt på veien du er, så det som er langt unna, slipper å tegnes.
export function buildMachines(parent, many) {
  const uniforms = settings();
  const material = machinery(uniforms);
  const group = new THREE.Group();
  const halls = [tower(), studio(), factory()].map((h) => h.mesh(material));
  const red = beams(many + 12);
  const lights = [cone([0.5, 0.6, 1]), cone([1, 0.2, 0.25]), cone([0.5, 0.65, 1])];
  group.add(...halls, red.mesh, ...lights);
  parent.add(group);
  let gone = false;
  const ready = new THREE.TextureLoader().loadAsync(PICTURE).then((map) => {
    if (gone) { map.dispose(); return; }
    map.colorSpace = THREE.SRGBColorSpace;
    uniforms.uMap.value = map;
  });
  const extra = [[], [], []];
  const hooks = { add(g, tint) { // det som henger på krokene i fabrikken
    const h = new Heap();
    for (const o of HOOKS) h.add(g.clone().translate(o.x, o.y - 1.1, o.z), tint, K.plysj, { act: [DO.bane, o.speed, o.x - 28, 30], pivot: [0, o.y, 0] });
    return h;
  } };
  return {
    group, ready, uniforms, material, halls, extra, hooks,
    // Stedet du traff det myke gulvet.
    dent(x, z, much = 0.8) { uniforms.uDent.value.set(x, z, much, 0); },
    update(delta, { rush, head, fear = 0, fences = [] }) {
      const { time } = rush;
      const mine = movable().uniforms;
      uniforms.uClock.value = mine.uClock.value = time;
      uniforms.uDent.value.w += delta;
      uniforms.uFear.value = mine.uFear.value = fear;
      PRESSES.forEach((o, i) => { uniforms.uRam.value[i] = pressed(o, time); });
      rush.springs.forEach((s, i) => { uniforms.uSunk.value[i] = s.sunk; });
      const { x, z, y } = head;
      const seen = [z < 31.5 || (y > 12 && z < 38), x < 57 && (z > 24 ? z < 51 || y > 4 : x < 42.4 && y > 6), z > 43.5 || (y > 9 && (z > 24 || x < 42.4))];
      const out = x < 27.9 || (z > 22.2 && x > 45 && y < 3); // i kontrollrommet og der dere våkner
      halls.forEach((m, i) => { m.visible = seen[i] && !out; for (const o of extra[i]) o.visible = m.visible; });
      red.mesh.visible = !out;
      if (!out) red.set([...rush.beams.filter((b) => Math.abs((b.from.z + b.to.z) / 2 - z) < 20), ...fences]);
      const lit = z > 29.5 && z < 47 && !out;
      lights.forEach((m, i) => {
        m.visible = lit;
        if (!lit) return;
        m.position.set(...[[31, 16.6, 33.6], [41.6, 15.8, 43], [36, 21.6, 38]][i]);
        const a = time * (0.5 + 0.13 * i) + i * 2;
        m.lookAt(36.5 + 4.5 * Math.sin(a), 11.5, 38.5 + 4 * Math.cos(a * 0.8));
        m.scale.set(1.9, 1.9, 13);
      });
    },
    dispose() {
      gone = true;
      uniforms.uMap.value?.dispose();
      group.traverse((o) => o.geometry?.dispose());
      for (const m of [material, red.mesh.material, ...lights.map((l) => l.material)]) m.dispose();
      group.removeFromParent();
    },
  };
}
export { BAGS };
