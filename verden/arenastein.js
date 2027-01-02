// Steinen i arenaen. Muren er bygget av blokker med ekte dybde: de følger skjøtene i bildet av steinen, og noen stikker ut eller har seget inn.
// Søylene, kantsteinen og steinene langs muren bruker det samme bildet i samme målestokk, så alt er hugget i samme berg.
import * as THREE from 'three';
import * as look from './flater.js';
import { HEIGHT } from './bane.js';
import { roll } from './smaatt.js';

const TILE = 2.7;               // bildet av steinen dekker så mange meter
const px = TILE / 1024;
// Skjøtene i bildet: høyden nederst og øverst på hver rad, og hvor de loddrette skjøtene er.
const COURSES = [[1024, 738, [170, 523, 873]], [738, 525, [57, 375, 703]], [525, 235, [300, 662, 960]], [235, 0, [85, 512, 810]]].map(([a, b, cuts]) => ({ low: TILE - a * px, high: TILE - b * px, cuts: cuts.map((c) => c * px) }));
const SHELF = 2.42;             // her begynner gesimsen
const JOINT = -0.03;            // så dypt går skjøten mellom to blokker
const OUT = 0.15;               // lengst ut en blokk i muren stikker
const PIER = 0.2;               // og støttepilarene i hjørnene
export const UV = (a, y) => [a / TILE, y / TILE];

// En side av muren sett innenfra: a er bortover mot høyre fra midten, y er opp og o er ut fra muren. put får fire hjørner og legger dem i formen.
export class Side {
  constructor(k, { middle, flat, slant }) {
    const w = k * Math.PI / 4, far = k % 2 ? slant : flat;
    Object.assign(this, { k, inward: [-Math.sin(w), -Math.cos(w)], half: k % 2 ? flat - (slant * Math.SQRT2 - flat) : slant * Math.SQRT2 - flat });
    if (k % 2) this.half /= Math.SQRT2;
    this.at = [middle + far * Math.sin(w), middle + far * Math.cos(w)];
    this.right = [this.inward[1], -this.inward[0]];
    this.shift = roll(k * 3.7) * TILE;      // så sidene ikke er like
  }

  place(a, y, o) { return [this.at[0] + this.right[0] * a + this.inward[0] * o, y, this.at[1] + this.right[1] * a + this.inward[1] * o]; }

  way([a, y, o]) { return [this.right[0] * a + this.inward[0] * o, y, this.right[1] * a + this.inward[1] * o]; }
}

// Lyset på en stein i muren. Det måles litt ute i rommet, og det som vender bort fra ilden, er nesten svart.
export function lightOn(light, side, [a, y, o], n) {
  const at = side.place(Math.max(-side.half + 0.12, Math.min(side.half - 0.12, a + n[0] * 0.05)), Math.max(0.06, y), Math.max(0.05, o) + 0.06);
  const [l, front] = [light.at(...at, ...side.way(n)), light.at(...at, ...side.way([0, 0, 1]))];
  return l.map((c, i) => c * 0.8 + front[i] * 0.2);
}

export class Mason {
  // part er samlingen med flater i parts, og light lyset i banen.
  constructor(parts, part, light) { Object.assign(this, { parts, part, light }); }

  // En flate med tre eller flere hjørner, mot klokka sett innenfra. Hvert hjørne er [a, y, o, mørke, u, v], og u og v kan utelates.
  face(side, points, shade = 1, fan = false) {
    const { parts, part, light } = this;
    const [p, q, r] = points, [u, v] = [q.map((c, i) => c - p[i]), (points[3] ?? r).map((c, i) => c - p[i])];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const long = Math.hypot(...n); if (long < 1e-7) return;
    n = n.map((c) => c / long);
    const add = ([a, y, o, dark = 1, ua = a, va = y]) => parts.point(part, side.place(a, y, o), UV(ua + side.shift, va), lightOn(light, side, [a, y, o], n), dark * shade);
    const ids = points.map(add);
    if (fan) { // med et punkt i midten, så lyset fra ilden blir mykt over hele blokken
      const mid = add(points[0].map((_, i) => points.reduce((s, c) => s + c[i], 0) / points.length));
      ids.forEach((id, i) => part.index.push(mid, id, ids[(i + 1) % ids.length]));
    } else for (let i = 1; i < ids.length - 1; i++) part.index.push(ids[0], ids[i], ids[i + 1]);
  }

  // En hugget stein. corners er fire hjørner [a, y] mot klokka, out er hvor langt fram den går, og foot hvor den begynner.
  // Kantene er skrå og litt lysere. over er hvor mye mørkere den er øverst, under noe som stikker ut. ends er sider som ikke trengs.
  block(side, corners, out, { foot = JOINT, bevel = 0.035, tone = 1, over = 1, chip = -1, mitre = null, fan = true } = {}) {
    const mid = [0, 1].map((i) => corners.reduce((s, c) => s + c[i], 0) / corners.length);
    const inset = (by, o, dark) => corners.map(([a, y], i) => {
      const [p, q] = [corners[(i + 3) % 4], corners[(i + 1) % 4]];
      const [e, f] = [[a - p[0], y - p[1]], [q[0] - a, q[1] - y]].map(([x, z]) => { const l = Math.hypot(x, z); return [-z / l, x / l]; }); // inn fra de to kantene
      const k = by / (1 + e[0] * f[0] + e[1] * f[1]), much = i === chip ? 3.2 : 1;
      let [x, z] = [a + (e[0] + f[0]) * k * much, y + (e[1] + f[1]) * k * much];
      if (mitre !== null && Math.abs(a - mitre) < 1e-3) x = mitre - Math.sign(mitre) * o * Math.tan(Math.PI / 8); // hjørnet der to sider møtes
      const d = (y > mid[1] ? over : 1) * dark;
      return [x, z, i === chip && by > 0.02 ? o - 0.03 : o, d];
    });
    const wall = (low, high, shade) => corners.forEach((c, i) => {
      const j = (i + 1) % 4;
      if (mitre !== null && Math.abs(c[0] - mitre) < 1e-3 && Math.abs(corners[j][0] - mitre) < 1e-3) return;
      // Bildet brettes inn over kanten, så det ikke strekkes ut på sidene.
      const fold = (p, by) => { const [dx, dy] = [mid[0] - p[0], mid[1] - p[1]], flat = Math.abs(c[1] - corners[j][1]) < Math.abs(c[0] - corners[j][0]); return [...p, p[0] + (flat ? 0 : Math.sign(dx) * by), p[1] + (flat ? Math.sign(dy) * by : 0)]; };
      const deep = Math.abs(high[i][2] - low[i][2]), from = out < foot ? 0.05 : 0; // i de som har seget inn, hentes sidene litt unna den mørke skjøten i bildet
      this.face(side, [fold(low[i], deep + from), fold(low[j], deep + from), fold(high[j], from), fold(high[i], from)], shade);
    });
    const front = inset(bevel, out, tone);
    if (out > foot + 0.06) {
      const [root, edge] = [inset(0, foot, 0.3 * tone), inset(0.004, out - bevel * 0.9, 0.95 * tone)];
      wall(root, edge, 1); wall(edge, front, 1.3);
    } else wall(inset(0, foot, (out < foot ? 0.6 : 0.34) * tone), front, out < foot ? 0.8 : 1.15);
    this.face(side, front, 1, fan);
  }

  // Muren på én side. gates er åpningene, { half, high, wide }: halve bredden og høyden på hullet, og hvor bred karmen er. calm(a, y) er over null der noe henger foran, og jo mer, jo mørkere er det der.
  wall(side, gates, calm = () => 0) {
    const { half, shift, k } = side;
    const gate = gates[0], gap = gate ? gate.half + 0.06 : 0;
    const spans = gate ? [[-half, -gap], [gap, half]] : [[-half, half]];
    let before = [];                        // steinene i raden over, så de som stikker ut, kaster skygge nedover
    for (let c = COURSES.length - 1; c >= 0; c--) {
      const { high: top, cuts } = COURSES[c], low = c ? COURSES[c].low : -0.08, high = Math.min(top, SHELF), row = [];
      for (const [from, to] of spans) {
        const pier = [0.62, 0.9][c % 2];
        const [l, r] = [from === -half ? from + pier : from, to === half ? to - pier : to];
        const joints = [];
        for (let t = Math.floor((l + shift) / TILE); t <= (r + shift) / TILE; t++) for (const x of cuts) { const a = t * TILE + x - shift; if (a > l + 0.2 && a < r - 0.2) joints.push(a); }
        const list = [l, ...joints, r];
        if (from === -half) row.push({ a: from, b: l, out: PIER, mitre: from });
        for (let i = 0; i < list.length - 1; i++) {
          const n = k * 100 + c * 23 + list[i] * 7.3, luck = roll(n), mine = (list[i] + list[i + 1]) / 2;
          const hidden = calm(mine, (low + high) / 2);
          let out = 0.028 * roll(n + 2);
          if (!hidden) { if (luck < 0.24) out = 0.08 + (OUT - 0.08) * roll(n + 5); else if (luck > 0.9) out = -0.07 - 0.06 * roll(n + 5); }
          row.push({ a: list[i], b: list[i + 1], out, tone: (0.84 + 0.3 * roll(n + 9)) * (hidden > 1 ? 1 / hidden : 1), chip: roll(n + 11) < (out > 0.05 ? 0.6 : 0.16) ? Math.floor(roll(n + 12) * 4) : -1 });
        }
        if (to === half) row.push({ a: r, b: to, out: PIER, mitre: to });
      }
      for (const { a, b, out, mitre = null, tone = 1, chip = -1 } of row) {
        const shade = c === COURSES.length - 1 ? 0.42 : Math.min(1, ...before.filter((o) => o.a < b - 0.1 && o.b > a + 0.1).map((o) => 1 - 4.5 * Math.max(0, Math.min(0.13, o.out - out))));
        this.block(side, [[a, low], [b, low], [b, high], [a, high]], out, { tone: tone * (c ? 1 : 0.86), over: shade, mitre, chip, bevel: mitre === null ? 0.035 : 0.045 });
      }
      before = row;
    }
    if (gate) for (let i = 0; i < 4; i++) { // muren over åpningen
      const [a, b] = [i, i + 1].map((t) => (t / 2 - 1) * (gate.half + gate.wide + 0.1));
      this.face(side, [[a, gate.high + 0.06, 0], [b, gate.high + 0.06, 0], [b, HEIGHT, 0], [a, HEIGHT, 0]], 0.7);
    }
    this.shelf(side, gate ? gate.half + gate.wide + 0.06 : 0);
  }

  // Gesimsen øverst: tunge steiner som stikker 0,3 meter ut, over hodene på alle. Noen er brukket.
  shelf(side, gap) {
    const SHAPE = [[-0.02, SHELF - 0.03, 0.2], [0.1, SHELF, 0.4], [0.13, 2.5, 0.5], [0.27, 2.55, 0.5], [0.3, 2.585, 1.1], [0.3, 2.69, 1.15], [0.27, 2.725, 1.2], [-0.02, 2.75, 1]];
    const { half, k } = side;
    for (const [from, to] of gap ? [[-half, -gap], [gap, half]] : [[-half, half]]) {
      const many = Math.round((to - from) / 1.15);
      for (let i = 0; i < many; i++) {
        const n = k * 41 + i * 3.1 + from, [a, b] = [i, i + 1].map((t) => from + (to - from) * t / many + (t && t < many ? 0.25 * (roll(k * 17 + t + from) - 0.5) : 0));
        const broken = roll(n) < 0.16 && i && i < many - 1, back = broken ? 0.13 : 0.022 * roll(n + 1);
        const at = (e, [o, y]) => { const q = Math.min(o, 0.3 - back - (broken ? 0.06 * roll(n + y * 9 + e) : 0)); return Math.abs(Math.abs(e) - half) < 1e-3 ? e - Math.sign(e) * q * Math.tan(Math.PI / 8) : e + (e === a ? 0.008 : -0.008); };
        const point = (e, s) => { const q = Math.min(s[0], 0.3 - back - (broken ? 0.06 * roll(n + s[1] * 9 + e) : 0)); return [at(e, s), s[1] - 0.012 * roll(n + 4), q, s[2], e, s[1] + q]; };
        for (let j = 0; j < SHAPE.length - 1; j++) this.face(side, [point(a, SHAPE[j]), point(b, SHAPE[j]), point(b, SHAPE[j + 1]), point(a, SHAPE[j + 1])]);
        for (const [e, turn] of [[a, 1], [b, 0]]) { // endene synes i skjøtene, og der en stein er brukket
          if (Math.abs(Math.abs(e) - half) < 1e-3) continue;
          const points = SHAPE.slice(2).map((s) => { const [x, y, o] = point(e, s); return [x, y, o, 0.5, x + o, y]; });
          this.face(side, turn ? points.reverse() : points);
        }
      }
    }
  }

  // Karmen rundt en dør: kraftige steiner nedover sidene, annenhver bredere, og kileformede steiner i buen. arch er høyden på buen, edge bredden og front hvor langt den stikker ut.
  frame(side, { half, high }, { arch, edge, front }) {
    const spring = high - arch, rows = [0, 0.36, 0.92, 1.42, spring];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const wide = edge + [0.12, 0.0, 0.1, 0.0][i], [a, b] = [s * half, s * (half + wide)].sort((x, y) => x - y);
      this.block(side, [[a, rows[i]], [b, rows[i]], [b, rows[i + 1]], [a, rows[i + 1]]], front - [0, 0.05, 0.015, 0.05][i], { foot: -0.06, tone: 1.02 + 0.12 * roll(side.k + i * 3 + s), chip: roll(side.k * 7 + i + s) < 0.3 ? (s > 0 ? 2 : 3) : -1, bevel: 0.04 });
    }
    const stones = 7;
    for (let i = 0; i < stones; i++) {
      const [t, u] = [i, i + 1].map((c) => Math.PI * c / stones), key = i === 3, more = edge + (key ? 0.14 : i % 2 ? 0 : 0.05);
      const p = (w, e) => [Math.cos(w) * (half + e), spring + Math.sin(w) * (arch + e)];
      this.block(side, [p(t, 0), p(t, more), p(u, more), p(u, 0)], key ? front : front - 0.05 + 0.02 * (i % 2), { foot: -0.06, tone: 1.02 + 0.14 * roll(side.k + i * 5), bevel: 0.035 });
    }
  }

  // En form fra monumenter.glb. Hver trekant får bildet rett forfra, fra siden eller ovenfra, så det aldri strekkes. lit gir lyset i et punkt.
  carved(side, g, lit) {
    const { position: p, normal: n, color } = g.attributes, ids = g.index ? g.index.array : [...Array(p.count).keys()], seen = new Map();
    const [at, way] = [new THREE.Vector3(), new THREE.Vector3()], c = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < ids.length; i += 3) {
      for (let j = 0; j < 3; j++) c[j].fromBufferAttribute(p, ids[i + j]);
      way.crossVectors(at.subVectors(c[1], c[0]), c[2].clone().sub(c[0]));
      const [x, y, z] = way.toArray().map(Math.abs), axis = z * 1.1 >= x && z * 1.1 >= y ? 0 : x > y ? 1 : 2;
      for (let j = 0; j < 3; j++) {
        const key = ids[i + j] * 3 + axis;
        if (!seen.has(key)) {
          const [a, h, o] = c[j].toArray(), turn = way.fromBufferAttribute(n, ids[i + j]).normalize().toArray(), open = color ? color.getX(ids[i + j]) : 0.5;
          const [light, shade] = lit([a, h, o], turn, open);
          seen.set(key, this.parts.point(this.part, side.place(a, h, o), UV(...[[a + side.shift, h], [o + 1.3, h], [a + side.shift, o + 0.9]][axis]), light, shade));
        }
        this.part.index.push(seen.get(key));
      }
    }
  }
}

// Der en stein i søylene eller kanten ikke har noen mur å følge, hentes den fra én blokk i bildet, så ingen skjøt går tvers over den. Hjørnet og størrelsen på hver, i meter.
const PIECES = [[110, 215, 330, 190], [325, 500, 315, 235], [75, 712, 275, 160], [395, 712, 205, 160]].map(([x, y, w, h]) => [x * px, TILE - y * px, w * px, h * px]);

// Bildet på en løs stein, i meter, rett på den siden hvert punkt vender mot. which er hvilken blokk den er hugget av. Rundt en søyle er round omkretsen.
export function grain(g, which, round = 0) {
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs);
    const at = round ? [uv.getX(i) * round, p.getY(i)] : y > x && y > z ? [p.getX(i), p.getZ(i)] : x > z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, at[0] + 16 * (which % PIECES.length), at[1]);
  }
  return g;
}

// En løs, hugget stein med skrå kanter og avslåtte hjørner. Bunnen mangler, for den ligger i sanden. rough er hvor ujevn den er, i meter.
export function boulder(seed, w, h, d, rough = 0.05) {
  const ring = (by, y, much) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([sx, sz], i) => {
    const cut = 0.05 + (0.08 + rough) * roll(seed + i * 3.1), [x, z] = [w / 2 - by, d / 2 - by];
    const at = [[sx * (x - cut), sz * z], [sx * x, sz * (z - cut)]];
    if (i % 2 === 0) at.reverse();
    at.push(i % 2 ? [sx * x, 0.2 * d * (roll(seed + i) - 0.5)] : [0.3 * w * (roll(seed + i) - 0.5), sz * z]); // midt på neste side
    return at.map(([a, b], j) => [a + much * (roll(seed + i * 5 + j) - 0.5), y + much * (roll(seed + i * 7 + j + y * 11) - 0.5), b + 1.6 * much * (roll(seed + i * 9 + j) - 0.5)]);
  });
  const rings = [ring(-0.02, -h * 0.6, rough), ring(0, h * 0.5 - 0.055, rough), ring(0.055, h * 0.5, rough)], at = [];
  const tri = (...p) => at.push(...p.flat());
  for (const [a, b] of [[0, 1], [1, 2]]) for (let i = 0; i < 12; i++) { const j = (i + 1) % 12; tri(rings[a][i], rings[b][i], rings[b][j]); tri(rings[a][i], rings[b][j], rings[a][j]); }
  const top = rings[2]; for (let i = 1; i < 11; i++) tri(top[0], top[i + 1], top[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2));
  g.setIndex([...Array(at.length / 3).keys()]);
  g.computeVertexNormals();
  return grain(g, Math.floor(roll(seed * 1.7) * 4));
}

// Mørkere nede ved sanden og inne i krokene mellom steinene.
// Fra punkt nummer stones er det ildfatene av jern, som er med i det samme tegnekallet. De har minus foran.
export function sheltered(geometry, stones) {
  const { position: p, normal: n } = geometry.attributes;
  const open = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) open[i] = i >= stones ? -0.9 : (0.42 + 0.58 * THREE.MathUtils.smoothstep(p.getY(i), -0.05, 0.3)) * (0.75 + 0.25 * n.getY(i));
  geometry.setAttribute('open', new THREE.BufferAttribute(open, 1));
  return geometry;
}

// map er bildet av steinen i muren.
export function sandstone(map) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uStone: { value: map } },
    vertexShader: /* glsl */`
      attribute float open; uniform vec3 uBowls[8]; uniform vec4 uSpots[2];
      varying vec3 vN, vWorld, vWay, vCold; varying float vOpen, vFire, vIron; varying vec2 vUv;
      void main() {
        vUv = uv; vN = normal; vWorld = position; vOpen = abs(open); vIron = step(open, 0.0);
        // Ilden samlet til ett lys: veien mot den, og hvor sterk den er.
        vec3 way = vec3(0.0, 0.02, 0.0); float all = 0.0;
        for (int i = 0; i < 8; i++) {
          vec3 to = uBowls[i] + vec3(0.0, 0.3, 0.0) - position; float far = length(to);
          float w = 7.0 * pow(max(0.0, 1.0 - far / 22.0), 2.0) / (far * far * 0.6 + 3.0);
          way += to / far * w; all += w;
        }
        vWay = way; vFire = all;
        vCold = vec3(0.13, 0.125, 0.12);
        for (int i = 0; i < 2; i++) vCold += uSpots[i].w * 0.3 * smoothstep(1.15, 0.7, length(position.xz - uSpots[i].xy) / uSpots[i].z) * vec3(0.72, 0.9, 1.0) * smoothstep(3.0, 0.5, position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uStone; uniform vec4 uLevels; uniform float uFine;
      varying vec3 vN, vWorld, vWay, vCold; varying float vOpen, vFire, vIron; varying vec2 vUv;
      ${look.FINISH}
      const vec4 PIECES[4] = vec4[4](${PIECES.map((p) => `vec4(${p.map((c) => c.toFixed(4)).join(', ')})`).join(', ')});
      vec3 rock(vec2 at, vec4 piece) { return texture2D(uStone, (piece.xy + abs(mod(at / piece.zw, 2.0) - 1.0) * piece.zw) / ${TILE.toFixed(1)}).rgb; }
      float rise(vec2 at, vec4 piece) { return dot(rock(at, piece), vec3(0.33)); }
      void main() {
        vec3 n = normalize(vN), side = abs(n), view = cameraPosition - vWorld; float d = length(view); view /= d;
        bool flat_ = side.y > 0.7;
        vec3 across = flat_ ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)), up = flat_ ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        float which = floor((vUv.x + 8.0) / 16.0);
        vec4 piece = PIECES[int(which + 0.5)];
        vec2 at = vec2(vUv.x - 16.0 * which, vUv.y);
        vec3 c = mix(rock(at, piece), rock(at.yx * 0.8 + 0.13, piece), 0.5); float h = dot(c, vec3(0.33));
        float near = smoothstep(7.0, 2.0, d) * uFine;
        if (near > 0.0) {
          const float S = 0.008;
          vec2 slope = clamp((vec2(rise(at + vec2(S, 0.0), piece), rise(at + vec2(0.0, S), piece)) - h) / (h + 0.03), -1.0, 1.0);
          n = normalize(n - (across * slope.x + up * slope.y) * 1.1 * near);
        }
        float stain = texture2D(uNoise, vWorld.xz * 0.23 + vWorld.y * vec2(0.11, 0.17)).r;
        c = mix(vec3(dot(c, vec3(0.36))), c, 0.8) * 2.5 * (0.62 + 0.62 * smoothstep(0.25, 0.7, stain));
        h *= 2.0;
        c = mix(c, vec3(0.34, 0.25, 0.15), 0.6 * smoothstep(0.16, 0.0, vWorld.y + 0.1 * (stain - 0.5)) * step(0.0, n.y)); // sand som har lagt seg
        if (vIron > 0.5) c = mix(vec3(0.05, 0.042, 0.038), vec3(0.16, 0.07, 0.03), smoothstep(0.5, 0.7, stain)); // jern med rust
        vec3 l = normalize(vWay); float level = vFire * uLevels.w;
        float facing = max((dot(n, l) + 0.22) / 1.22, 0.0);
        vec3 warm = vec3(1.0, 0.5, 0.2);
        vec3 light = warm * level * (0.35 + facing) * 1.7 + warm * 0.3 * (0.55 + 0.45 * n.y) * smoothstep(13.0, 9.0, length(vWorld.xz - 33.0)) + // kantsteinen ligger langt fra ilden, og må synes så du ikke går i vannet
          vCold * (0.6 + 0.4 * n.y);
        c *= light * vOpen;
        c += warm * level * vOpen * 0.06 * pow(max(dot(n, normalize(l + view)), 0.0), 18.0) * smoothstep(0.3, 0.7, h); // kornene glimter litt
        c = mix(c, uFogColour * 0.05, fogAmount(d));
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.2 * level)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
