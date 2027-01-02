// De store formene på Martins kart, bare på Quest 3: panel, pilarer og portaler i de gule rommene, og stillaset med lyskastere i mørket over hele labyrinten.
// Trekantene i trimmed() har samme slags punkter som veggene fra Blender, og henter lyset sitt fra stedet på veggen der de sitter. De tegnes sammen med listene, så det koster ingen kall.
// Ingenting her er med når det regnes ut hvor man kan gå. Under to meter stikker det høyst 7 cm ut.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { shared, FINISH } from './flater.js';
import { shafts } from './gangformer.js';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const PILAR = [0.13, 0.055]; // halv bredde, og hvor langt den står ut
const EVERY = 4;             // meter mellom pilarene på en lang vegg
// Åpningene i de gule rommene som får en portal: fra og til i meter, og om det er bue i hver ende. Uten bue møter den en annen bjelke og ikke en vegg.
const PORTALS = [[10.15, 24, 17.85, 24, 1, 1], [16, 24.17, 16, 25.85, 0, 1], [16, 30.15, 16, 31.83, 1, 0], [4, 28.15, 4, 31.9, 1, 1], [8.1, 32, 19.9, 32, 1, 1]];
const BEAM = 2.66; // oversiden av bjelken. Høyere, og den skjuler romvesenene som kikker ned
const [SOFFIT, THICK] = [2.3, 0.17]; // undersiden av bjelken, og halve tykkelsen

// Leser veggene. Hvert stykke går fra a til b øverst, og n peker ut i rommet.
function pieces(geometry, top) {
  const { position: p, uv1 } = geometry.attributes, { index } = geometry, out = [];
  const read = (a, i, n) => Array.from({ length: n }, (_, k) => a.getComponent(i, k));
  const get = (i) => ({ at: read(p, i, 3), uv1: read(uv1, i, 2) });
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => get(index.getX(i + k))), low = v.findIndex((q) => q.at[1] < 0.1);
    if (low < 0 || v.filter((q) => q.at[1] > top - 0.03).length !== 2) continue;
    const [c, a, b] = [v[low], v[(low + 1) % 3], v[(low + 2) % 3]];
    const way = [b.at[0] - a.at[0], b.at[2] - a.at[2]], wide = Math.hypot(...way);
    if (wide < 0.05) continue;
    const [dx, dz] = way.map((d) => d / wide), s = ((c.at[0] - a.at[0]) * dx + (c.at[2] - a.at[2]) * dz) / wide;
    const rise = mix(a.uv1, b.uv1, s).map((q, k) => q - c.uv1[k]);
    // Står c under kanten, peker kryssproduktet av kanten og opp ut i rommet, for trekantene er vendt dit.
    const e1 = new THREE.Vector3(...b.at).sub(new THREE.Vector3(...a.at)), e2 = new THREE.Vector3(...c.at).sub(new THREE.Vector3(...a.at)), n = e1.cross(e2).normalize();
    out.push({ a, b, dx, dz, wide, nx: n.x, nz: n.z, lit: (u, y) => mix(a.uv1, b.uv1, Math.min(0.97, Math.max(0.03, u / wide))).map((q, k) => q - rise[k] * (1 - Math.min(top - 0.08, Math.max(0.06, y)) / top)) });
  }
  return out;
}

export function trimmed(geometry, top) {
  const walls = pieces(geometry, top), out = [];
  const quad = (points, uv1, uv, shade) => { const q = points.map((at, i) => ({ at, uv: uv[i], uv1: uv1[i], shade: Array.isArray(shade) ? shade[i] : shade })); out.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  // En boks på veggen. u går langs den, og o er hvor langt ut. Bildet av treet ligger langs den lengste siden.
  const box = (w, [u0, u1], [y0, y1], [o0, o1], { ends = [1, 1], dark = 1, foot = 1, over = true, under = true } = {}) => {
    const at = (u, y, o) => [w.a.at[0] + w.dx * u + w.nx * o, y, w.a.at[2] + w.dz * u + w.nz * o];
    const grain = u1 - u0 > y1 - y0, base = w.a.at[0] * w.dx + w.a.at[2] * w.dz + (w.nx + w.nz) * 0.37;
    const face = (corners, shade) => quad(corners.map(([u, y, o]) => at(u, y, o)), corners.map(([u, y]) => w.lit(u, y)),
      corners.map(([u, y, o]) => (grain ? [(y + o) * 0.5 + 0.13, (base + u) * 0.5] : [(base + u + o) * 0.5, y * 0.5])), shade);
    face([[u0, y0, o1], [u1, y0, o1], [u1, y1, o1], [u0, y1, o1]], [dark * foot, dark * foot, dark, dark]);
    if (over) face([[u0, y1, o0], [u1, y1, o0], [u1, y1, o1], [u0, y1, o1]], dark * 1.25);
    if (under) face([[u0, y0, o0], [u1, y0, o0], [u1, y0, o1], [u0, y0, o1]], dark * 0.35);
    if (ends[0]) face([[u0, y0, o0], [u0, y0, o1], [u0, y1, o1], [u0, y1, o0]], dark * 0.62);
    if (ends[1]) face([[u1, y0, o0], [u1, y0, o1], [u1, y1, o1], [u1, y1, o0]], dark * 0.72);
  };
  const same = (p, q) => Math.hypot(p.at[0] - q.at[0], p.at[2] - q.at[2]) < 0.06;
  for (const w of walls) {
    if (w.wide < 0.3) { // enden av en fri vegg: en kraftig stolpe rundt hele enden
      box(w, [-0.06, w.wide + 0.06], [0, top + 0.25], [-0.3, 0.06], { foot: 0.55, over: false, under: false });
      box(w, [-0.1, w.wide + 0.1], [0, 0.26], [-0.34, 0.1], { foot: 0.5, under: false });
      box(w, [-0.1, w.wide + 0.1], [SOFFIT - 0.12, SOFFIT], [-0.34, 0.1]);
      continue;
    }
    // Går veggen rundt et hjørne, går listene også rundt.
    const turn = [[w.a, -1], [w.b, 1]].map(([p, e]) => { const next = walls.find((v) => v !== w && (same(v.a, p) || same(v.b, p)) && Math.abs(v.nx * w.nx + v.nz * w.nz) < 0.95); return next ? (next.nx * w.dx + next.nz * w.dz) * e : 0; });
    const strip = (y, o, more) => box(w, [turn[0] > 0.3 ? -o * turn[0] : 0, w.wide + (turn[1] > 0.3 ? o * turn[1] : 0)], y, [0, o], { ends: [0, 0], ...more });
    strip([0, 0.2], 0.035, { foot: 0.55, under: false });
    strip([0.2, 0.9], 0.012, { dark: 0.62, foot: 0.8, over: false, under: false });
    strip([0.2, 0.3], 0.026, { dark: 0.85, under: false });
    strip([0.8, 0.88], 0.026, { dark: 0.85, over: false });
    strip([0.88, 0.95], 0.05, {});
    strip([2.1, 2.16], 0.03, { dark: 0.95 });
    const many = Math.max(1, Math.round(w.wide / 0.5));
    for (let i = 0; i < many; i++) { const u = ((i + 0.5) / many) * w.wide; box(w, [u - 0.045, u + 0.045], [0.3, 0.8], [0, 0.026], { dark: 0.85, over: false, under: false }); }
    // Pilarer på de lange veggene og i hjørnene som stikker ut i rommet.
    for (const [p, u, e] of [[w.a, 0, 0], [w.b, w.wide, 1]]) {
      const along = Math.abs(w.dx) > 0.5 ? p.at[0] : p.at[2], on = Math.abs(((Math.round(along) % EVERY) + EVERY) % EVERY) === 2 && Math.abs(along - Math.round(along)) < 0.06 && Math.abs(turn[e]) < 0.3;
      if (!on && turn[e] < 0.3) continue;
      const wide = turn[e] >= 0.3 ? (e ? [u - 0.24, u + PILAR[1]] : [u - PILAR[1], u + 0.24]) : e ? [u - PILAR[0], u] : [u, u + PILAR[0]];
      const ends = turn[e] >= 0.3 ? [e ? 1 : 0, e ? 0 : 1] : [e ? 1 : 0, e ? 0 : 1];
      box(w, wide, [0, top + 0.3], [0, PILAR[1]], { ends, foot: 0.55, over: false, under: false });
      box(w, [wide[0] - (ends[0] ? 0.04 : 0), wide[1] + (ends[1] ? 0.04 : 0)], [0, 0.26], [0, PILAR[1] + 0.03], { ends, foot: 0.5, under: false });
      box(w, [wide[0] - (ends[0] ? 0.04 : 0), wide[1] + (ends[1] ? 0.04 : 0)], [2.06, 2.2], [0, PILAR[1] + 0.03], { ends });
    }
  }
  for (const line of PORTALS) portal(walls, line, quad);
  return out;
}

// En bjelke over åpningen med en bue i hver ende. Lyset går jevnt fra veggen i den ene enden til veggen i den andre.
function portal(walls, [x0, z0, x1, z1, ...arched], quad) {
  const long = Math.hypot(x1 - x0, z1 - z0), [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
  // Veggen nærmest enden, og helst en som ser samme vei.
  const near = (x, z, nx, nz) => walls.filter((w) => w.wide > 0.3).map((w) => { const u = Math.min(w.wide, Math.max(0, (x - w.a.at[0]) * w.dx + (z - w.a.at[2]) * w.dz)); return { w, u, d: Math.hypot(w.a.at[0] + w.dx * u - x, w.a.at[2] + w.dz * u - z) + (1 - w.nx * nx - w.nz * nz) * 0.5 }; }).sort((a, b) => a.d - b.d)[0];
  const r = Math.min(0.85, long * 0.32), low = (t) => { const d = Math.min(t, long - t); return d >= r || !arched[t < long / 2 ? 0 : 1] ? SOFFIT : SOFFIT - r + Math.sqrt(Math.max(0, r * r - (r - d) ** 2)); };
  const stops = [];
  for (let i = 0; i <= 8; i++) stops.push(r * (1 - Math.cos((i / 8) * Math.PI / 2)));
  const middle = Math.max(1, Math.round((long - 2 * r) / 1));
  for (let i = 1; i < middle; i++) stops.push(r + ((long - 2 * r) * i) / middle);
  const all = [...stops, ...Array.from({ length: 9 }, (_, i) => long - stops[8 - i])];
  for (const side of [-1, 1]) {
    const [nx, nz] = [-dz * side, dx * side], ends = [near(x0, z0, nx, nz), near(x1, z1, nx, nz)];
    // Hver vegg har sin egen plass i bildet med lys, så hvert stykke må hente alt fra den ene av dem.
    for (let i = 0; i + 1 < all.length; i++) {
      const [s, t] = [all[i], all[i + 1]], e = ends[(s + t) / 2 < long / 2 ? 0 : 1], fade = 1 - 0.25 * Math.sin((Math.PI * (s + t)) / 2 / long);
      const at = (u, y, o) => [x0 + dx * u + nx * o, y, z0 + dz * u + nz * o];
      const put = (corners, shade) => quad(corners.map((c) => at(...c)), corners.map(([, y]) => e.w.lit(e.u, y - 0.2)), corners.map(([u, y, o]) => [(y + o) * 0.9, u * 0.55]), shade);
      const [a, b] = [low(s + 1e-4), low(t - 1e-4)];
      put([[s, a, THICK], [t, b, THICK], [t, BEAM, THICK], [s, BEAM, THICK]], fade);
      put([[s, a, 0], [t, b, 0], [t, b, THICK], [s, a, THICK]], 0.45 * fade);
      put([[s, a, THICK + 0.035], [t, b, THICK + 0.035], [t, b + 0.1, THICK + 0.035], [s, a + 0.1, THICK + 0.035]], 1.2 * fade); // en lys list som følger buen
      put([[s, a, THICK], [t, b, THICK], [t, b, THICK + 0.035], [s, a, THICK + 0.035]], 0.4 * fade);
      put([[s, BEAM - 0.06, THICK + 0.05], [t, BEAM - 0.06, THICK + 0.05], [t, BEAM, THICK + 0.05], [s, BEAM, THICK + 0.05]], 1.15 * fade);
      put([[s, BEAM - 0.06, THICK], [t, BEAM - 0.06, THICK], [t, BEAM - 0.06, THICK + 0.05], [s, BEAM - 0.06, THICK + 0.05]], 0.35 * fade);
      put([[s, BEAM, 0], [t, BEAM, 0], [t, BEAM, THICK + 0.05], [s, BEAM, THICK + 0.05]], 1.1 * fade);
      put([[s, a + 0.1, THICK], [t, b + 0.1, THICK], [t, b + 0.1, THICK + 0.035], [s, a + 0.1, THICK + 0.035]], 1.3 * fade);
    }
  }
}

// --- Stillaset over labyrinten ---
// Romvesenene har bygd labyrinten, og her ser man det: fagverk av stål, et rør og lyskastere høyt over veggene. Selv kikker de ned mellom bjelkene.
const [LOW, HIGH, HALF] = [5.1, 6.0, 0.28];
const LINES = [18, 26, 34, 42, 50, 58]; // bjelkene går langs x, på disse stedene langs z
const DUCTS = [[12, 8, 46]]; // rørene går langs z: x, fra og til
// Lyskasterne: der lyset treffer gulvet, og hvilken bjelke de henger i.
const SPOTS = [[13.9, 25.2, 26], [20.4, 27.9, 26], [6.1, 18.9, 18], [17.6, 34.2, 34], [25.2, 41.2, 42], [38.6, 16.4, 18], [50.4, 15.6, 18], [41.2, 24.6, 26], [36.8, 47.2, 50], [55.2, 44.2, 42], [12.6, 52.6, 50], [15.6, 44.4, 42], [20.5, 60.4, 58]];
const COLD = [0.62, 0.78, 0.95];

export function overhead(bane, lamps) {
  const position = [], colour = [], index = [];
  const spots = SPOTS.filter(([x, z]) => bane.floorAt(Math.floor(x / CELL), Math.floor(z / CELL)) && !bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)))
    .map(([x, z, line]) => ({ foot: [x, bane.groundAt(x, z) + 0.02, z], head: [x + (roll(x + z) - 0.5) * 1.4, LOW - 0.42, line + (z < line ? -0.3 : 0.3)] }));
  const sources = [...lamps.map((l) => ({ at: [l.x, 2.9, l.z], rgb: l.rgb, much: 1 })), ...spots.map((s) => ({ at: s.head, rgb: COLD, much: 0.22 }))];
  let dim = () => 1; // det som går ut i mørket, blir svart før det slutter
  const point = (p, n, glow = 0) => {
    const c = [0.012, 0.016, 0.02];
    if (!glow) for (const s of sources) {
      const d = s.at.map((v, k) => v - p[k]), far = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      if (far > 90) continue;
      const much = (s.much * (0.18 + 0.82 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / Math.sqrt(far)))) / (1 + far * 0.28);
      for (let k = 0; k < 3; k++) c[k] += s.rgb[k] * much * 0.5;
    }
    position.push(...p); colour.push(...c.map((v) => v * dim(p)), glow);
    return position.length / 3 - 1;
  };
  const V = (a) => new THREE.Vector3(...a), side = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3();
  // En stang med fire sider, eller flere for det som er rundt.
  const bar = (from, to, w, h = w, sides = 4, steps = 1, glow = 0) => {
    way.copy(V(to)).sub(V(from)).normalize();
    side.set(0, 1, 0).cross(way); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); up.copy(way).cross(side);
    for (let s = 0; s < sides; s++) {
      const [a, b] = [s, s + 1].map((k) => ((k + 0.5) / sides) * Math.PI * 2), m = (a + b) / 2, grow = sides === 4 ? Math.SQRT2 : 1;
      const n = side.clone().multiplyScalar(Math.cos(m)).addScaledVector(up, Math.sin(m)).toArray();
      const at = (t, q) => from.map((v, k) => v + (to[k] - v) * t + side.getComponent(k) * Math.cos(q) * w * grow + up.getComponent(k) * Math.sin(q) * h * grow);
      for (let i = 0; i < steps; i++) {
        const q = [at(i / steps, a), at(i / steps, b), at((i + 1) / steps, b), at((i + 1) / steps, a)].map((p) => point(p, n, glow));
        index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    }
  };
  const reaches = [];
  for (const z of LINES) {
    const on = [];
    for (let x = 0; x < 32; x++) if ([-2, -1, 0, 1].some((d) => isMaze(bane, x, Math.floor(z / CELL) + d))) on.push(x * CELL);
    // Sammenhengende stykker. Korte hull bygges over.
    const runs = [];
    for (const x of on) { const last = runs.at(-1); if (last && x - last[1] <= 4) last[1] = x + CELL; else runs.push([x, x + CELL]); }
    for (const [x0, x1] of runs) {
      reaches.push([z, x0, x1]);
      dim = ([x]) => Math.min(1, Math.max(0, Math.min(x - x0 + 4, x1 + 4 - x) / 4)) ** 2;
      for (const [y, s] of [[LOW, -1], [LOW, 1], [HIGH, -1], [HIGH, 1]]) bar([x0 - 4, y, z + s * HALF], [x1 + 4, y, z + s * HALF], 0.055, 0.055, 4, Math.ceil((x1 - x0 + 8) / 2));
      for (let x = x0 - 4, i = 0; x < x1 + 3.9; x += 1, i++) {
        for (const s of [-1, 1]) bar([x, i % 2 ? HIGH : LOW, z + s * HALF], [x + 1, i % 2 ? LOW : HIGH, z + s * HALF], 0.03, 0.03, 3);
        bar([x, LOW, z + (i % 2 ? HALF : -HALF)], [x + 1, LOW, z + (i % 2 ? -HALF : HALF)], 0.026, 0.026, 3);
      }
    }
  }
  for (const [x, z0, z1] of DUCTS) {
    dim = ([, , z]) => Math.min(1, Math.max(0, Math.min(z - z0, z1 - z) / 7)) ** 2;
    for (const z of LINES) if (z > z0 && z < z1) for (const s of [-1, 1]) bar([x + s * 0.57, HIGH - 0.05, z], [x + s * 0.57, HIGH + 1.2, z], 0.03); // bøylene som holder røret
    bar([x, HIGH + 0.62, z0], [x, HIGH + 0.62, z1], 0.5, 0.5, 12, Math.round((z1 - z0) / 2));
    for (let z = z0 + 1; z < z1; z += 2) bar([x, HIGH + 0.62, z - 0.04], [x, HIGH + 0.62, z + 0.04], 0.55, 0.55, 12);
  }
  dim = () => 1;
  // Kabler som henger i buer mellom bjelkene.
  for (let i = 0; i < 14; i++) {
    const a = spots[i % spots.length].head, x = a[0] + (i < spots.length ? 0.4 : 2.1), [z0, z1] = [a[2], a[2] + 8], sag = 0.5 + 0.8 * roll(i);
    if (!reaches.some(([z, x0, x1]) => Math.abs(z - z1) < 0.5 && x > x0 && x < x1)) continue;
    for (let k = 0; k < 8; k++) { const at = (t) => [x + t * (roll(i + 3) - 0.5) * 3, LOW - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t]; bar(at(k / 8), at((k + 1) / 8), 0.018, 0.018, 3); }
  }
  for (const { head, foot } of spots) { // selve lyskasteren peker mot gulvet
    const d = V(foot).sub(V(head)).normalize(), on = (t) => head.map((v, k) => v + d.getComponent(k) * t);
    bar(on(-0.55), on(0), 0.2, 0.2, 10); bar(on(-0.02), on(0.16), 0.27, 0.27, 10); bar(on(-0.75), on(-0.55), 0.1, 0.1, 8);
    bar(on(0.02), on(0.06), 0.2, 0.2, 10, 1, 1);
    const q = Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2, s = new THREE.Vector3(0, 0, 1).cross(d).normalize(), u = d.clone().cross(s); return point(on(0.07).map((v, c) => v + (s.getComponent(c) * Math.cos(a) + u.getComponent(c) * Math.sin(a)) * 0.2), [0, -1, 0], 1); });
    for (let k = 1; k < 9; k++) index.push(q[0], q[k], q[k + 1]);
    bar([head[0], LOW - 0.02, head[2]], [head[0], head[1] + 0.25, head[2]], 0.02);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(colour, 4));
  g.setIndex(index);
  const mesh = Object.assign(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 tone; varying vec4 vTone; varying vec3 vP; void main() { vTone = tone; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; uniform float uGain; varying vec4 vTone; varying vec3 vP;
      ${FINISH}
      void main() {
        float far = distance(vP, cameraPosition), rust = texture2D(uNoise, vP.xz * 0.21 + vP.y * 0.17).r;
        vec3 metal = mix(vec3(0.5, 0.56, 0.6), vec3(0.55, 0.3, 0.17), smoothstep(0.45, 0.68, rust)) * (0.7 + 0.6 * texture2D(uNoise, vP.zx * 1.3 + vP.y).g);
        vec3 c = metal * vTone.rgb * uGain * (0.15 + 0.85 * uLevels.x) + vTone.a * vec3(0.8, 0.95, 1.1) * 1.6 * uLevels.x;
        c = mix(c, vec3(0.0) * 0.5, 0.8 * fogAmount(far));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  })), { name: 'stillas', frustumCulled: false });
  return [mesh, shafts(spots), pools(spots)];
}

// Flekkene på gulvet. Lyset ganges med det som ligger der fra før, så teppet og betongen synes i det.
function pools(spots) {
  const position = [], at = [], index = [], R = 1.35;
  spots.forEach(({ foot: [x, y, z] }, i) => { for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { position.push(x + u * R, y + 0.004, z + v * R); at.push(u, v); } index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
  g.setIndex(index);
  return Object.assign(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute vec2 at; varying vec2 vAt; void main() { vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec4 uLevels; uniform float uRich; varying vec2 vAt; void main() { float d = length(vAt); gl_FragColor = vec4(vec3(0.85, 0.96, 1.0) * (smoothstep(1.0, 0.55, d) * 0.7 + 0.3 * smoothstep(0.9, 0.0, d)) * uLevels.x * uRich, 1.0); }`,
  })), { name: 'lysflekker', frustumCulled: false, renderOrder: 12 });
}

const isMaze = (bane, x, y) => { const f = bane.floorAt(x, y); return f >= 1 && f <= 4; };
