// De store formene i gangene, bare på Quest 3: bjelker og søyler, buer over åpningene, panel langs veggene, og det som har falt ned der taket mangler.
// Alt legges i de samme samlingene som veggene, så det tegnes sammen med dem. Lyset gjennom hullene er ett kall for seg.
// Det stikker høyst 17 cm ut fra veggen, så midten av rutene er fri, og ingenting her er med når det regnes ut hvor man kan gå.
import * as THREE from 'three';
import { CELL, HEIGHT, cellIndex } from './bane.js';
import * as look from './flater.js';

const HALF = 0.1;
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest
// wide og deep er bjelken under taket, out er hvor langt søylen står ut, arch er hvor stor buen i hjørnet er, og round hvor mange biter den har.
const KINDS = {
  1: { arch: 0.5, round: 9, panel: true, slab: 'gangtak' },
  2: { wide: 0.15, deep: 0.12, out: 0.13, arch: 0.72, round: 10, stuff: 'wall2', cove: 0.24, slab: 'wall2' },
  3: { wide: 0.15, deep: 0.24, out: 0.16, arch: 0.38, round: 1, stuff: 'wall3', foot: true, slab: 'floor3' },
  4: { wide: 0.12, deep: 0.2, out: 0.12, arch: 0.46, round: 1, stuff: 'wall4', flange: true, slab: 'wall4' },
};
const RAYS = 7;
const under = (v) => 1 - 0.5 * Math.min(1, Math.max(0, (v - (HEIGHT - 0.2)) / 0.2)) ** 2; // mørkere inn mot taket
const stands = (v) => (0.5 + 0.5 * Math.min(1, Math.max(0, v) / 0.5)) * under(v); // og der søylen står
const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

// open er rutene uten tak, tall de som hører til den høye hallen, og box lager en boks, se gangrom.js.
export function forms(parts, bane, { open, tall, box, seed }) {
  const kind = (x, y) => KINDS[bane.floorAt(x, y)];
  const edge = (x, y, side) => bane.edge(side % 2 === 1, x + (side === 1), y + (side === 2));
  const hideouts = new Set(bane.spots.map(({ x, y }) => cellIndex(x, y)));
  const bare = (x, y) => open.has(cellIndex(x, y));

  // En flate med fire hjørner som vender dit normal peker.
  const quad = (part, points, normal, uv, dark) => {
    const first = part.position.length / 3;
    points.forEach((p, i) => parts.point(part, p, uv[i], parts.light.at(...p.map((c, k) => c + normal[k] * 0.1), ...normal), Array.isArray(dark) ? dark[i] : dark));
    const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3(...points[i]));
    const right = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...normal)) > 0;
    part.index.push(...(right ? [first, first + 1, first + 2, first, first + 2, first + 3] : [first, first + 2, first + 1, first, first + 3, first + 2]));
  };

  // Hjørnet mellom en søyle og det som ligger over: en bue i flis og tapet, en skrå kant i betong og jern.
  // along er 0 når buen vokser langs x og 2 når den vokser langs z. start er der den begynner, og way er retningen.
  const arch = (stuff, along, line, half, start, way, top, { arch: r, round }) => {
    const at = (o, v, side) => (along ? [line + side * half, v, start + way * o] : [start + way * o, v, line + side * half]);
    const part = parts.get(stuff, Math.floor((along ? line : start) / CELL), Math.floor((along ? start : line) / CELL));
    for (let i = 0; i < round; i++) {
      const [s, t] = [i, i + 1].map((k) => (k / round) * Math.PI / 2);
      const [a, b] = [s, t].map((q) => [r * (1 - Math.cos(q)), top - r + r * Math.sin(q)]);
      const m = (s + t) / 2;
      const n = along ? [0, -Math.sin(m), way * Math.cos(m)] : [way * Math.cos(m), -Math.sin(m), 0];
      quad(part, [at(a[0], a[1], -1), at(a[0], a[1], 1), at(b[0], b[1], 1), at(b[0], b[1], -1)], n, [[0, s * r / 2], [half, s * r / 2], [half, t * r / 2], [0, t * r / 2]], 0.72);
      for (const side of [-1, 1]) quad(part, [at(0, a[1], side), at(a[0], a[1], side), at(b[0], b[1], side), at(0, b[1], side)], along ? [side, 0, 0] : [0, 0, side],
        [[0, a[1] / 2], [a[0] / 2, a[1] / 2], [b[0] / 2, b[1] / 2], [0, b[1] / 2]], 0.9);
    }
  };

  // Bjelkene ligger på streken mellom to ruter, og der enden møter en vegg, står det en søyle.
  for (const vertical of [true, false]) for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
    const [a, b] = [[x, y], vertical ? [x - 1, y] : [x, y - 1]];
    const k = kind(...a);
    if (!k || !kind(...b) || bane.edge(vertical, x, y) || [a, b].some((c) => hideouts.has(cellIndex(...c)) || bane.cornerAt(...c) || tall?.has(cellIndex(...c)))) continue;
    const [line, begin] = vertical ? [x * CELL, y * CELL] : [y * CELL, x * CELL];
    const along = vertical ? 2 : 0;
    const put = (stuff, half, from, to, low, high, more) => box(parts, stuff, vertical ? [line - half, low, from] : [from, low, line - half], vertical ? [line + half, high, to] : [to, high, line + half], more);
    // Vegg på tvers i hver ende, på minst én av sidene.
    const meets = [0, 1].map((n) => (vertical ? [x - 1, x].some((i) => bane.edge(false, i, y + n)) : [y - 1, y].some((i) => bane.edge(true, x + n, i))));
    const goes = [-1, 1].map((n) => (vertical ? bane.edge(true, x, y + n) : bane.edge(false, x + n, y)) > 0);
    const ground = -Math.max(bane.depthAt(...a), bane.depthAt(...b));
    const roofed = !bare(...a) && !bare(...b);
    if (k.panel) { // gule rom: bare buer i åpningene, der det står en karm fra før
      const ends = goes.map((g, n) => g && !meets[n]);
      const over = (goes[0] || meets[0]) && (goes[1] || meets[1]) && (ends[0] || ends[1]);
      // Er det bare vegg på den ene siden av karmen, ville buen hengt i lufta.
      const held = [0, 1].map((n) => goes[n] || (vertical ? [x - 1, x].every((i) => bane.edge(false, i, y + n)) : [y - 1, y].every((i) => bane.edge(true, x + n, i))));
      if (over) for (const n of [0, 1]) if (held[n]) {
        if (!ends[n]) put('floor7', 0.15, n ? begin + CELL - 0.2 : begin + 0.06, n ? begin + CELL - 0.06 : begin + 0.2, 0, HEIGHT, { faces: 'xXzZ', dark: stands });
        arch('floor7', along, line, 0.13, begin + (n ? CELL - 0.2 : 0.2), n ? -1 : 1, 2.33, k);
      }
      continue;
    }
    if (roofed) {
      const low = HEIGHT - k.deep;
      if (k.flange) {
        put(k.stuff, 0.03, begin, begin + CELL, low, HEIGHT, { faces: vertical ? 'xX' : 'zZ', dark: 0.7 });
        put(k.stuff, k.wide, begin, begin + CELL, low - 0.03, low, { faces: vertical ? 'xXyY' : 'zZyY' });
      } else put(k.stuff, k.wide, begin, begin + CELL, low, HEIGHT, { faces: vertical ? 'xXy' : 'zZy', dark: under });
    }
    for (const n of [0, 1]) if (meets[n] && !goes[n ? 1 : 0]) {
      const wall = begin + (n ? CELL - HALF : HALF);
      const [from, to] = n ? [wall - k.out, wall] : [wall, wall + k.out];
      const faces = (vertical ? 'xX' : 'zZ') + (vertical ? (n ? 'z' : 'Z') : n ? 'x' : 'X');
      if (k.flange) {
        put(k.stuff, 0.03, from, to, ground, HEIGHT, { faces, dark: 0.7 });
        const face = n ? [from - 0.03, from] : [to, to + 0.03];
        put(k.stuff, k.wide, ...face, ground, HEIGHT, { faces: 'xXzZ', dark: stands });
      } else put(k.stuff, k.wide + 0.02, from, to, ground, HEIGHT, { faces, dark: stands });
      if (k.foot) put(k.stuff, k.wide + 0.08, n ? from - 0.05 : from, n ? to : to + 0.05, ground, 0.24, { faces: faces + 'Y', dark: 0.62 });
      if (roofed) arch(k.stuff, along, line, k.flange ? 0.03 : k.wide, n ? from : to, n ? -1 : 1, HEIGHT - k.deep + 0.005, k);
    }
  }

  // Langs veggene: panel og lister i de gule rommene, og skrå overgang til taket i flisrommene.
  const start = [-1, 0, 1].flatMap((d) => [0, 1].map((e) => ({ x: bane.den.x + d, y: bane.den.y + e })));
  for (const { x, y } of [...bane.inside.filter((c) => !start.some((s) => s.x === c.x && s.y === c.y)), ...start]) for (const [side, [dx, dy]] of SIDES.entries()) {
    const k = kind(x, y);
    const type = edge(x, y, side);
    if (!k || (type !== 1 && type !== 3) || bane.waterAt(x, y)) continue;
    const face = CELL / 2 - (type === 3 ? 0 : HALF);
    const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    const inner = (dx ? 'xX' : 'zZ')[(dx || dy) > 0 ? 0 : 1];
    // u går langs veggen fra 0 til 2, og out er hvor langt ut den stikker.
    // Går veggen rundt et hjørne her, går lista også rundt.
    const turns = [-1, 1].map((e) => (dx ? !edge(x, y, e < 0 ? 0 : 2) && !bane.edge(true, x + (dx > 0), y + e) : !edge(x, y, e < 0 ? 3 : 1) && !bane.edge(false, x + e, y + (dy > 0))));
    const strip = (stuff, u0, u1, low, high, out, more = {}) => {
      if (u0 === 0 && turns[0]) u0 = -HALF - out;
      if (u1 === CELL && turns[1]) u1 += HALF + out;
      const [p, q] = [face - out, face].map((d) => (dx || dy) * d).sort((s, t) => s - t);
      box(parts, stuff, dx ? [cx + p, low, cz - 1 + u0] : [cx - 1 + u0, low, cz + p], dx ? [cx + q, high, cz - 1 + u1] : [cx - 1 + u1, high, cz + q], { faces: inner, ...more });
    };
    if (k.panel) {
      const ends = dx ? 'zZ' : 'xX', caps = inner + ends + 'Y';
      strip('floor7', 0, CELL, 0, 0.9, 0.012, { faces: inner + ends, dark: 0.62 });
      strip('floor7', 0, CELL, 0, 0.17, 0.045, { faces: caps, dark: 0.66 });
      strip('floor7', 0, CELL, 0.88, 0.96, 0.06, { faces: caps + 'y', dark: 1 });
      strip('floor7', 0, CELL, 0.77, 0.88, 0.034, { faces: inner + 'y', dark: 0.85 });
      for (const u of [0.25, 0.75, 1.25, 1.75]) strip('floor7', u - 0.045, u + 0.045, 0.17, 0.77, 0.034, { faces: inner + ends, dark: 0.85 });
      if (!bare(x, y)) { strip('floor7', 0, CELL, 2.55, HEIGHT, 0.05, { faces: inner + 'y', dark: 0.7 }); strip('floor7', 0, CELL, 2.63, HEIGHT, 0.11, { faces: inner + 'y', dark: 0.8 }); }
    } else if (k.cove && !bare(x, y)) {
      const at = (u, v, o) => (dx ? [cx + dx * (face - o), v, cz - 1 + u] : [cx - 1 + u, v, cz + dy * (face - o)]);
      const part = parts.get('wall2', x, y), c = k.cove, w = Math.SQRT1_2;
      for (const u of [0, 1]) quad(part, [at(u, HEIGHT - c, 0), at(u + 1, HEIGHT - c, 0), at(u + 1, HEIGHT, c), at(u, HEIGHT, c)], [-dx * w, -w, -dy * w], [[u / 2, 0], [(u + 1) / 2, 0], [(u + 1) / 2, c * 0.7], [u / 2, c * 0.7]], [0.9, 0.9, 0.7, 0.7]);
    }
  }
  // Over hullene ligger det bjelker i mørket, så det ikke bare er svart.
  for (const { x, y } of bane.inside) {
    if (!bare(x, y) || tall?.has(cellIndex(x, y))) continue;
    for (const u of [0.5, 1.5]) box(parts, 'wall4', [x * CELL + u - 0.05, HEIGHT + 0.22, y * CELL], [x * CELL + u + 0.05, HEIGHT + 0.46, y * CELL + CELL], { faces: 'xXy', dark: 0.5 });
  }
  fallen(parts, bane, { open, tall, kind, edge, seed });
}

// En løs form, med lyset fra stedet der den ligger. Bildet legges på fra den siden flaten vender mot.
function drop(parts, stuff, g, shade = () => 1) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  const { position: p, normal: n } = flat.attributes;
  const middle = new THREE.Box3().setFromBufferAttribute(p).getCenter(new THREE.Vector3());
  const part = parts.get(stuff, Math.floor(middle.x / CELL), Math.floor(middle.z / CELL));
  for (let i = 0; i < p.count; i++) {
    const [at, way] = [[p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]];
    const axis = way.map(Math.abs).indexOf(Math.max(...way.map(Math.abs)));
    const uv = [[at[2], at[1]], [at[0], at[2]], [at[0], at[1]]][axis].map((c) => c / 2);
    part.index.push(parts.point(part, at, uv, parts.light.at(...at.map((c, k) => c + way[k] * 0.08), ...way), shade(at)));
  }
  flat.dispose(); g.dispose();
}

// En bit av taket med skjeve kanter.
function chunk(w, h, d, seed) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = Math.sign(p.getX(i)) * 1.7 + Math.sign(p.getY(i)) * 3.1 + Math.sign(p.getZ(i)) * 5.3 + seed;
    p.setXYZ(i, p.getX(i) * (0.62 + 0.45 * roll(s)), p.getY(i) * (0.75 + 0.3 * roll(s + 1)), p.getZ(i) * (0.62 + 0.45 * roll(s + 2)));
  }
  return g;
}

// Der taket mangler: biter på gulvet inntil veggen, en plate som henger etter kanten, og ledninger og armeringsjern ut av hullet.
function fallen(parts, bane, { open, tall, kind, edge, seed }) {
  const turn = new THREE.Euler(), place = new THREE.Matrix4(), q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  const set = (g, x, y, z, a, b, c) => g.applyMatrix4(place.compose(new THREE.Vector3(x, y, z), q.setFromEuler(turn.set(a, b, c)), ONE));
  for (const { x, y } of bane.inside) {
    if (!open.has(cellIndex(x, y)) || tall?.has(cellIndex(x, y)) || bane.waterAt(x, y)) continue;
    const k = kind(x, y), n = x * 3.7 + y * 11.3 + seed, [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    const taken = bane.dressed.belongings?.some((o) => Math.hypot(o.x - cx, o.z - cz) < 1.1);
    const wall = [0, 1, 2, 3].filter((s) => edge(x, y, s) % 2 === 1), roof = [0, 1, 2, 3].filter((s) => !edge(x, y, s) && !open.has(cellIndex(x + SIDES[s][0], y + SIDES[s][1])));
    if (wall.length && !taken) {
      const [dx, dy] = SIDES[wall[Math.floor(roll(n) * wall.length)]], slide = (roll(n + 1) - 0.5) * 0.7;
      for (let i = 0; i < 9; i++) {
        const [u, o] = [slide + (roll(n + i) - 0.5) * 1.1, 0.72 - 0.42 * roll(n + i * 2.3) * (i > 3 ? 1.1 : 0.5)], s = i < 3 ? 0.42 - 0.07 * i : 0.1 + 0.12 * roll(n + i * 5);
        const thick = k.panel ? 0.035 : s * 0.45, lift = i < 3 ? thick * (0.5 + i * 0.9) : thick * 0.4;
        drop(parts, k.slab, set(chunk(s * 1.3, thick, s, n + i), cx + dx * o + dy * u, lift, cz + dy * o + dx * u, (roll(n + i * 3) - 0.5) * 0.7, roll(n + i) * 6, (roll(n + i * 4) - 0.5) * 0.7), (at) => 0.5 + 0.5 * Math.min(1, at[1] / 0.16));
      }
    }
    if (roof.length) {
      const [dx, dy] = SIDES[roof[Math.floor(roll(n + 4) * roof.length)]];
      const plate = roll(n + 6) < 0.6;
      if (plate) { // platen henger i kanten og peker ned i rommet
        const tilt = 0.85 + 0.35 * roll(n + 7), long = k.panel ? 0.9 : 0.6;
        const g = chunk(1.15, k.panel ? 0.055 : 0.11, long, n).translate(0, 0, -long * 0.42).rotateX(-tilt);
        g.rotateY(Math.atan2(dx, dy));
        drop(parts, k.slab, g.translate(cx + dx * 0.92, HEIGHT - 0.03, cz + dy * 0.92), () => 0.85);
      }
      if (!plate) for (let i = 0; i < 4; i++) {
        const u = (roll(n + i * 7) - 0.5) * 1.6, long = 0.35 + 0.75 * roll(n + i * 9), from = new THREE.Vector3(cx + dx * 0.95 + dy * u, HEIGHT + 0.05, cz + dy * 0.95 + dx * u);
        const bend = new THREE.QuadraticBezierCurve3(from, from.clone().add(new THREE.Vector3(-dx * 0.3, 0.05, -dy * 0.3)), from.clone().add(new THREE.Vector3(-dx * (0.25 + 0.2 * roll(n + i)), -long, -dy * (0.25 + 0.2 * roll(n + i)))));
        drop(parts, 'wall4', new THREE.TubeGeometry(bend, 5, k.panel || i > 1 ? 0.012 : 0.009, 3), () => 0.45);
      }
    }
  }
}

// Kaldt lys som faller ned gjennom noen av hullene, og flekken det lager på gulvet. Skyggen av ramma i taket ligger i flekken.
export function rays(bane, { open, tall, seed }) {
  const lamps = bane.things.filter((t) => t.type === 'lampe' && t.mode !== 'odelagt'), places = [];
  for (const c of [...bane.inside].sort((a, b) => roll(a.x * 7.1 + a.y * 2.9 + seed) - roll(b.x * 7.1 + b.y * 2.9 + seed))) {
    if (places.length >= RAYS) break;
    if (!open.has(cellIndex(c.x, c.y)) || tall?.has(cellIndex(c.x, c.y)) || bane.waterAt(c.x, c.y)) continue;
    if (lamps.some((l) => Math.abs(l.x - c.x) + Math.abs(l.y - c.y) < 1) || places.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 3)) continue;
    places.push(c);
  }
  if (!places.length) return null;
  return shafts(places.map(({ x, y }, i) => {
    const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    const [a, b] = [(roll(i + seed) - 0.5) * 0.5, (roll(i * 2 + seed) - 0.5) * 0.5]; // strålen heller litt
    return { foot: [cx + a, 0.02, cz + b], head: [cx - a * 0.6, 3.5, cz - b * 0.6] };
  }), false, seed);
}

// Lyset fra head ned til foot, og flekken på gulvet. Fra en lyskaster er det smalt og sterkest øverst, og flekken er rund.
export function shafts(places, lamp = true, seed = 0) {
  const [position, at, index] = [[], [], []];
  const add = (points, kind, n) => { const k = position.length / 3; points.forEach(([p, u, v]) => { position.push(...p); at.push(u, v, kind, roll(n)); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  places.forEach(({ foot: [fx, fy, fz], head }, i) => {
    for (const [s, r] of lamp ? [[0, 1.5], [0.3, 0.8]] : [[0, 1], [0.35, 0.6], [-0.3, 0.45]]) { // flere stråler ved siden av hverandre, så lyset får striper
      const foot = [fx + s, fy, fz - s * 0.7], top = lamp ? head : [head[0] + s * 0.8, head[1], head[2] - s * 0.55];
      add([[foot, -1, 0], [foot, 1, 0], [top, 1, 1], [top, -1, 1]], r, i * 3 + s);
    }
    const w = lamp ? 1.15 : 0.85;
    add([[[fx - w, fy, fz + w], -1, 1], [[fx + w, fy, fz + w], 1, 1], [[fx + w, fy, fz - w], 1, -1], [[fx - w, fy, fz - w], -1, -1]], 0, i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 4));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared }, defines: lamp ? { LAMP: '' } : {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      #ifdef LAMP
        #define TOP 0.12
      #else
        #define TOP 0.4
      #endif
      attribute vec4 at; varying vec4 vAt; varying vec3 vP;
      void main() {
        vec3 p = position;
        if (at.z > 0.0) p += normalize(vec3(cameraPosition.z - p.z, 0.0, p.x - cameraPosition.x) + 1e-5) * at.x * at.z * mix(0.62, TOP, at.y);
        vAt = at; vP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uRich; uniform vec4 uLevels; varying vec4 vAt; varying vec3 vP;
      void main() {
        float far = distance(vP, cameraPosition), a;
        if (vAt.z > 0.0) {
          float edge = 1.0 - vAt.x * vAt.x;
          float streak = texture2D(uNoise, vec2(vAt.x * 0.13 + vAt.w + uTime * 0.005, vAt.w * 3.0 + vAt.y * 0.05)).r;
          a = edge * edge * (0.35 + 0.9 * smoothstep(0.35, 0.7, streak)) * smoothstep(0.0, 0.1, vAt.y) * smoothstep(0.7, 2.2, far);
          #ifdef LAMP
            a *= (0.35 + 1.3 * vAt.y * vAt.y) * 0.12 * uLevels.x;
          #else
            a *= smoothstep(1.0, 0.6, vAt.y) * (0.5 + 0.5 * vAt.y) * 0.095;
          #endif
        #ifdef LAMP
        } else {
          a = smoothstep(1.0, 0.3, length(vAt.xy)) * 0.055 * uLevels.x;
        }
        #else
        } else {
          vec2 q = abs(vAt.xy);
          float ragged = 0.3 * (texture2D(uNoise, vP.xz * 0.35).r - 0.5);
          a = smoothstep(0.95, 0.6, max(q.x, q.y) + ragged);
          vec2 bars = abs(fract(vAt.xy * 1.5 + 0.5 * vAt.w) - 0.5);
          a *= 0.25 + 0.75 * smoothstep(0.03, 0.09, min(bars.x, bars.y)); a *= 0.2;
        }
        #endif
        gl_FragColor = vec4(vec3(0.62, 0.78, 0.95) * a * uRich * exp(-far * 0.045), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'hullys';
  mesh.frustumCulled = false;
  mesh.renderOrder = 13;
  return mesh;
}
