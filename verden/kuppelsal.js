// Andre etasje i statuehallen, bare på Quest 3: tolv høye søyler oppå ringen, buevinduer hele veien rundt og en kuppel av glass med månen over.
// Taket fra statuehall.py klippes bort i opened(). Det nye er ett kall for stein og metall. Himmelen i glasset er det samme kallet som før, i statuehall.js.
// Alt henger over 3,4 m, så ingenting er i veien for den som går. Lyset regnes ut her, for kartet med ferdig lys dekker bare første etasje.
import * as THREE from 'three';
import * as look from './flater.js';

const { shared } = look;
const TAU = Math.PI * 2;
const [LOW, DRUM, CAP, ROOF] = [3.4, 4.15, 9.1, 9.9];  // det gamle taket, toppen av ringen, kapitelene og det nye taket
const [RING, HALF] = [5.2, 11];                          // ringen med søyler, og halve bredden på hallen
export const DOME = { r: 5.05, y: 10.5 };                // kuppelen: radien, og der glasset begynner
const WINDOW = { at: [-8.1, -4.05, 0, 4.05, 8.1], half: 1.25, sill: 4.5, spring: 7.3 }; // buevinduene på hver vegg
// Farge og slag: 0 marmor, 1 gull, 2 malt vegg, 3 jern, 4 kalket tak
const MARBLE = [0.62, 0.57, 0.49, 0], GOLD = [0.72, 0.44, 0.12, 1], WALL = [0.055, 0.15, 0.15, 2], IRON = [0.07, 0.085, 0.1, 3], PLASTER = [0.5, 0.45, 0.37, 4];

// Tar bort taket og den gamle kuppelen, men lar ringen og den lave inngangen stå.
export function opened(geometry, { x, z }, [ox, oz]) {
  const p = geometry.attributes.position, { array } = geometry.index, keep = [];
  for (let i = 0; i < array.length; i += 3) {
    const t = [array[i], array[i + 1], array[i + 2]];
    const low = Math.min(...t.map((k) => p.getY(k))), high = Math.max(...t.map((k) => p.getY(k)));
    const far = Math.max(...t.map((k) => Math.hypot(p.getX(k) + ox - x, p.getZ(k) + oz - z)));
    const entry = Math.min(...t.map((k) => p.getZ(k))) > 21.99;
    if (low < 3.34 || entry || (far < 5.56 && high < DRUM + 0.01)) keep.push(...t);
  }
  geometry.setIndex(keep);
  return geometry;
}

// Himmelen: kuppelen og vinduene, som punkter og flater til sky() i statuehall.js.
export function panes({ x, z }, at, index) {
  const n = at.length / 3, around = 48, up = 12;
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const [a, b] = [(i / around) * TAU, (j / up) * Math.PI / 2], r = DOME.r + 0.12;
    at.push(x + r * Math.cos(b) * Math.cos(a), DOME.y + r * Math.sin(b), z + r * Math.cos(b) * Math.sin(a));
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const k = n + j * (around + 1) + i; index.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1); }
  for (let side = 0; side < 4; side++) for (const u of WINDOW.at) {
    const k = at.length / 3, w = WINDOW.half + 0.05;
    for (const [s, y] of [[-1, WINDOW.sill], [1, WINDOW.sill], [1, WINDOW.spring + w], [-1, WINDOW.spring + w]]) at.push(...onWall({ x, z }, side, u + s * w, y, 0.34));
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
}

// Et punkt på veggen: u langs, y opp, out utover fra rommet.
const onWall = ({ x, z }, side, u, y, out) => [[x + u, y, z - HALF - out], [x + HALF + out, y, z + u], [x - u, y, z + HALF + out], [x - HALF - out, y, z - u]][side];

export function upper(middle) {
  const P = [], N = [], C = [], U = [], I = [];
  const add = (p, n, paint, u) => { P.push(...p); N.push(...n); C.push(...paint); U.push(...u); return P.length / 3 - 1; };
  const { x: mx, z: mz } = middle;
  const V = (...a) => new THREE.Vector3(...a);
  // En ferdig form, flyttet på plass.
  const put = (g, paint, x, y, z, turn = 0, tilt = null) => {
    const m = new THREE.Matrix4().compose(V(x, y, z), tilt ?? new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(1, 1, 1));
    g.applyMatrix4(m);
    const { position, normal, uv } = g.attributes, first = P.length / 3;
    for (let i = 0; i < position.count; i++) add([position.getX(i), position.getY(i), position.getZ(i)], [normal.getX(i), normal.getY(i), normal.getZ(i)], paint, [uv.getX(i), uv.getY(i)]);
    for (const i of g.index.array) I.push(first + i);
  };
  // Dreid om midten: en rekke av radius og høyde.
  const turned = (profile, paint, many = 60) => profile.slice(1).forEach(([r1, y1], k) => {
    const [r0, y0] = profile[k], long = Math.hypot(r1 - r0, y1 - y0), first = P.length / 3;
    const [nr, ny] = [-(y1 - y0) / long, (r1 - r0) / long]; // ut til venstre for veien, altså inn mot midten når den går opp
    for (let i = 0; i <= many; i++) { const a = (i / many) * TAU, [c, s] = [Math.cos(a), Math.sin(a)]; for (const [r, y, v] of [[r0, y0, 0], [r1, y1, long]]) add([mx + c * r, y, mz + s * r], [c * nr, ny, s * nr], paint, [a * r0, v]); }
    for (let i = 0; i < many; i++) { const q = first + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  });
  // Utsiden og toppen av ringen der taket var, og gesimsen søylene står på.
  turned([[RING + 0.3, DRUM], [RING + 0.3, LOW - 0.02]], MARBLE); turned([[RING + 0.46, DRUM + 0.14], [RING + 0.46, DRUM - 0.02], [RING + 0.3, DRUM - 0.02]], GOLD);
  turned([[RING - 0.16, DRUM - 0.02], [RING - 0.16, DRUM + 0.14]], MARBLE); turned([[RING, DRUM - 0.02], [RING - 0.16, DRUM - 0.02]], MARBLE); turned([[RING - 0.16, DRUM + 0.14], [RING + 0.46, DRUM + 0.14]].reverse(), MARBLE);
  turned([[RING + 0.3, LOW - 0.05], [RING - 0.28, LOW - 0.05]], MARBLE); // undersiden av ringen
  // Innsiden av ringen var svart. Den får en frise av marmor mellom to lister av gull.
  turned([[RING - 0.22, LOW - 0.04], [RING - 0.22, DRUM]], MARBLE); turned([[RING - 0.22, LOW - 0.02], [RING - 0.28, LOW + 0.03], [RING - 0.28, LOW + 0.1], [RING - 0.22, LOW + 0.13]], GOLD); turned([[RING - 0.22, DRUM - 0.16], [RING - 0.28, DRUM - 0.12], [RING - 0.28, DRUM - 0.03], [RING - 0.22, DRUM]], GOLD);
  // Søylene
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU, [x, z] = [mx + (RING + 0.14) * Math.cos(a), mz + (RING + 0.14) * Math.sin(a)], foot = DRUM + 0.14;
    const body = new THREE.LatheGeometry([[0.36, 0], [0.38, 0.06], [0.31, 0.14], [0.285, 0.2], [0.28, 1.6], [0.25, CAP - foot - 0.5], [0.27, CAP - foot - 0.46]].map((p) => new THREE.Vector2(...p)), 18);
    const { uv, position } = body.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.7 + k * 3.1, position.getY(i));
    put(body, MARBLE, x, foot, z);
    put(new THREE.LatheGeometry([[0.25, 0], [0.3, 0.05], [0.27, 0.1], [0.32, 0.3], [0.46, 0.46]].map((p) => new THREE.Vector2(...p)), 18), GOLD, x, CAP - 0.48, z);
    put(new THREE.BoxGeometry(0.94, 0.12, 0.94), MARBLE, x, CAP + 0.04, z, -a);
  }
  // Ringen over søylene, med gull inni, og kanten kuppelen står på.
  turned([[RING + 0.62, CAP + 0.1], [RING - 0.3, CAP + 0.1]].reverse().reverse(), MARBLE);
  turned([[RING - 0.3, CAP + 0.1], [RING - 0.3, CAP + 0.42]], MARBLE); turned([[RING - 0.3, CAP + 0.42], [RING - 0.38, CAP + 0.46], [RING - 0.38, CAP + 0.58], [RING - 0.26, CAP + 0.62]], GOLD);
  turned([[RING - 0.26, CAP + 0.62], [RING - 0.26, DOME.y - 0.16]], WALL); turned([[RING - 0.26, DOME.y - 0.16], [RING - 0.4, DOME.y - 0.1], [RING - 0.4, DOME.y + 0.02], [RING - 0.1, DOME.y + 0.04]], GOLD);
  turned([[RING + 0.62, ROOF + 0.02], [RING + 0.62, CAP + 0.1]], MARBLE);
  // Sprossene i kuppelen
  for (let k = 0; k < 16; k++) put(new THREE.TorusGeometry(DOME.r, k % 4 ? 0.045 : 0.08, 5, 18, Math.PI / 2), IRON, mx, DOME.y, mz, (k / 16) * TAU);
  for (const b of [0.3, 0.58, 0.82]) put(new THREE.TorusGeometry(DOME.r * Math.cos(b * Math.PI / 2), 0.045, 5, 48), IRON, mx, DOME.y + DOME.r * Math.sin(b * Math.PI / 2), mz, 0, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  // Taket rundt, med kassetter: bjelker ut fra ringen og en flate over.
  const square = (a) => { const [c, s] = [Math.cos(a), Math.sin(a)], f = HALF / Math.max(Math.abs(c), Math.abs(s)); return [c * f, s * f]; };
  for (let k = 0; k < 48; k++) {
    const [a, b] = [(k / 48) * TAU, ((k + 1) / 48) * TAU], [p, q] = [square(a), square(b)], r = RING + 0.6, down = [0, -1, 0];
    const n = [[Math.cos(a) * r, Math.sin(a) * r], p, q, [Math.cos(b) * r, Math.sin(b) * r]].map(([x, z]) => add([mx + x, ROOF, mz + z], down, PLASTER, [x, z]));
    I.push(n[0], n[1], n[2], n[0], n[2], n[3]);
    if (k % 2 === 0) { const t = a + TAU / 96 * 2, e = square(t), long = Math.hypot(...e) - r; put(new THREE.BoxGeometry(long, 0.26, 0.2), MARBLE, mx + Math.cos(t) * (r + long / 2), ROOF - 0.13, mz + Math.sin(t) * (r + long / 2), -t); }
  }
  // Veggene med buevinduer
  for (let side = 0; side < 4; side++) {
    const shape = new THREE.Shape([[-HALF, LOW - 0.02], [HALF, LOW - 0.02], [HALF, ROOF], [-HALF, ROOF]].map((p) => new THREE.Vector2(...p)));
    const { half, sill, spring } = WINDOW, inward = onWall({ x: 0, z: 0 }, side, 0, 0, -1).map((v, i) => (i === 1 ? 0 : v / (HALF - 1)));
    const outline = (u, w) => [[u - w, sill - (w - half)], ...Array.from({ length: 13 }, (_, i) => [u - w * Math.cos((i / 12) * Math.PI), spring + w * Math.sin((i / 12) * Math.PI)]), [u + w, sill - (w - half)]];
    for (const u of WINDOW.at) shape.holes.push(new THREE.Path(outline(u, half).map((p) => new THREE.Vector2(...p))));
    const g = new THREE.ShapeGeometry(shape, 1), first = P.length / 3, q = g.attributes.position;
    for (let i = 0; i < q.count; i++) add(onWall(middle, side, q.getX(i), q.getY(i), 0), inward, WALL, [q.getX(i), q.getY(i)]);
    for (const i of g.index.array) I.push(first + i);
    for (const u of WINDOW.at) {
      const [inner, outer] = [outline(u, half), outline(u, half + 0.2)];
      // Listen av marmor rundt vinduet, og dybden inn til glasset
      const strip = (from, to, o0, o1, paint, normal) => { for (let i = 0; i < from.length - 1; i++) { const nn = normal ?? ((a) => { const t = Math.PI * (Math.min(12, Math.max(0, i - 0.5)) / 12); const s = onWall({ x: 0, z: 0 }, side, Math.cos(t), 0, -HALF); return [s[0], -Math.sin(t), s[2]]; })(); const n = [[from[i], o0], [from[i + 1], o0], [to[i + 1], o1], [to[i], o1]].map(([p, o]) => add(onWall(middle, side, p[0], p[1], o), nn, paint, p)); I.push(n[0], n[1], n[2], n[0], n[2], n[3]); } };
      strip(inner, outer, -0.07, -0.07, MARBLE, inward); strip(outer, outer, -0.07, 0, MARBLE, null); strip(inner, inner, -0.07, 0.3, MARBLE, null);
      const bar = (w, h, du, y, paint, deep, out) => { const [x, yy, z] = onWall(middle, side, u + du, y, out); put(new THREE.BoxGeometry(...(side % 2 ? [deep, h, w] : [w, h, deep])), paint, x, yy, z); };
      bar(half * 2 + 0.7, 0.16, 0, sill - 0.1, MARBLE, 0.42, 0.02);
      bar(0.07, spring + half - sill, 0, (spring + half + sill) / 2, IRON, 0.07, 0.24);
      for (const y of [5.45, 6.4, spring]) bar(half * 2, 0.06, 0, y, IRON, 0.06, 0.24);
      for (const d of [-0.62, 0.62]) bar(0.04, spring + 0.9 - sill, d, (spring + 0.9 + sill) / 2, IRON, 0.05, 0.24);
    }
    // Pilastre mellom vinduene, og gesims oppe og nede
    for (const u of [-10.1, -6.07, -2.02, 2.02, 6.07, 10.1]) {
      const bit = (w, h, y, paint, deep) => { const [x, yy, z] = onWall(middle, side, u, y, -deep / 2); put(new THREE.BoxGeometry(...(side % 2 ? [deep, h, w] : [w, h, deep])), paint, x, yy, z); };
      bit(0.5, ROOF - LOW - 0.9, (ROOF + LOW) / 2 - 0.2, MARBLE, 0.16); bit(0.66, 0.24, ROOF - 0.72, GOLD, 0.26); bit(0.7, 0.3, LOW + 0.35, MARBLE, 0.24);
    }
    for (const [y, h, deep, paint] of [[LOW + 0.1, 0.2, 0.2, MARBLE], [LOW + 0.24, 0.07, 0.24, GOLD], [ROOF - 0.18, 0.36, 0.34, MARBLE], [ROOF - 0.42, 0.1, 0.2, GOLD]]) { const [x, yy, z] = onWall(middle, side, 0, y, -deep / 2); put(new THREE.BoxGeometry(...(side % 2 ? [deep, h, HALF * 2] : [HALF * 2, h, deep])), paint, x, yy, z); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['paint', C, 4], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(I);
  return new THREE.Mesh(g, stone(middle));
}

const stone = ({ x, z }) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uMid: { value: new THREE.Vector2(x, z) } }, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    attribute vec4 paint; varying vec4 vPaint; varying vec3 vWorld, vN; varying vec2 vAt;
    void main() { vPaint = paint; vWorld = position; vN = normal; vAt = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform vec2 uMid; uniform vec4 uLevels; uniform vec3 uAmbient; uniform float uGain;
    varying vec4 vPaint; varying vec3 vWorld, vN; varying vec2 vAt;
    ${look.FINISH}
    const vec3 MOON = vec3(-0.3138, 0.9231, 0.2215), PALE = vec3(0.42, 0.6, 1.0), WARM = vec3(1.0, 0.76, 0.48);
    void main() {
      vec3 n = normalize(vN), eye = normalize(cameraPosition - vWorld), c = vPaint.rgb;
      float kind = floor(vPaint.a + 0.5);
      float a = texture2D(uNoise, vAt * 0.23).r, b = texture2D(uNoise, vAt * 0.9 + 0.37).g;
      float gloss = 0.25;
      if (kind < 0.5) { float vein = abs(a + 0.35 * b - 0.66); c *= mix(0.62, 1.0, smoothstep(0.0, 0.05, vein)) * (0.86 + 0.28 * b); gloss = 0.5; }
      else if (kind < 1.5) { c *= 0.75 + 0.5 * b; gloss = 2.2; }
      else if (kind < 2.5) { vec2 q = abs(fract(vec2(vAt.x + vAt.y, vAt.x - vAt.y) * 0.9) - 0.5); c *= 0.8 + 0.4 * b + 0.5 * smoothstep(0.03, 0.0, abs(length(q) - 0.33)); }
      else if (kind > 3.5) c *= 0.85 + 0.3 * a;
      // Varmt lys opp fra lampene og kula. Det blir svakere oppover.
      vec3 to = vec3(uMid.x, 4.42, uMid.y) - vWorld; float far = length(to); to /= far;
      float lamps = exp(-max(vWorld.y - 2.6, 0.0) * 0.27) * (0.62 - 0.38 * n.y);
      float warm = lamps * 0.75 + 11.0 * max(dot(n, to), 0.0) / (5.0 + far * far);
      // Månen gjennom glasset i kuppelen, og nattehimmelen gjennom vinduene.
      vec2 hit = vWorld.xz + MOON.xz * ((${DOME.y.toFixed(2)} - vWorld.y) / MOON.y) - uMid;
      float through = smoothstep(${(DOME.r + 0.05).toFixed(2)}, ${(DOME.r - 0.25).toFixed(2)}, length(hit));
      float high = smoothstep(3.4, 9.0, vWorld.y);
      float cold = 1.15 * through * max(dot(n, MOON), 0.0) + (0.1 + 0.13 * high) * (0.75 + 0.25 * n.y) + 0.22 * (1.0 - smoothstep(0.0, 6.0, abs(length(vWorld.xz - uMid) - 5.3))) * high;
      vec3 light = WARM * warm * uLevels.x + PALE * cold * uLevels.y + uAmbient;
      vec3 r = reflect(-eye, n);
      float shine = gloss * (0.1 + 0.9 * pow(1.0 - max(dot(n, eye), 0.0), 4.0));
      vec3 seen = WARM * uLevels.x * (pow(max(dot(r, to), 0.0), 24.0) * 14.0 / (4.0 + far) + 0.35 * smoothstep(0.1, -0.6, r.y)) + PALE * uLevels.y * (0.22 * smoothstep(-0.1, 0.8, r.y) + through * pow(max(dot(r, MOON), 0.0), 40.0) * 2.0);
      vec3 col = c * light + seen * shine * mix(vec3(0.5), c * 1.5, step(0.5, kind) * step(kind, 1.5));
      gl_FragColor = vec4(finish(col * uGain, vWorld, light), 1.0);
      #include <colorspace_fragment>
    }`,
});
