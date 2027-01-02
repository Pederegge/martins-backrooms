// Husene på gresset sett utenfra: karmer, hjørnebord, mønebord, pipe og grunnmur, og rom bak vinduene.
// Rommene er ikke bygget. Hver rute regner ut hvor i et rom du ser, fra der du står (interior mapping).
// Regnestykket for rommet og bildet av rommene er fra three-fenestra av Edgar Perez (MIT).
import * as THREE from 'three';
import { CELL, GRASS, HEIGHT } from './bane.js';
import { dusk } from './lys.js';
import * as look from './flater.js';
import { roll } from './smaatt.js';

export const OUT = 0.1;                       // veggene på kartet er så tykke ut fra streken
const EAVES = 0.45;                           // så langt stikker taket ut
const [WHITE, WOOD, STONE, DARK] = [0, 1, 2, 3]; // stripene i hus-list.webp
const PANE = { wide: 0.92, high: 1.28, sill: 0.86 };
const DOOR = 2.2;                             // hvor høy døråpningen ser ut

// Et hus med rom inni, eller et spøkelseshus man går rett gjennom, halvveis nede i bakken.
export class House {
  constructor(parts, bane, t, number, panes, own) {
    Object.assign(this, { parts, bane, t, number, panes });
    if (own) { this.set(own); this.build(); return; } // kjempehuset setter målene selv, se kjempehus.js
    this.ghost = !bane.floorAt(t.x, t.y) || bane.outdoorsAt(t.x, t.y);
    const [w, d] = [t.w * CELL, t.h * CELL];
    const [cx, cz] = [t.x * CELL + w / 2, t.y * CELL + d / 2];
    this.ground = bane.groundAt(cx, cz);
    this.half = [w / 2 + (this.ghost ? 0 : OUT + 0.005), d / 2 + (this.ghost ? 0 : OUT + 0.005)];
    this.sunk = this.ghost ? 1.1 : 0;
    this.top = t.floors * HEIGHT - this.sunk;
    // Bare spøkelseshusene heller mye. Ellers ville taket kommet inn i rommet.
    const lean = this.ghost ? t.lean : 0;
    this.lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean * 0.35, lean * 0.5, lean * 0.45)).setPosition(cx, this.ground, cz);
    this.turn = new THREE.Matrix3().setFromMatrix4(this.lean);
    this.build();
  }

  place(p) { return new THREE.Vector3(...p).applyMatrix4(this.lean); }
  way(n) { return new THREE.Vector3(...n).applyMatrix3(this.turn); }

  // Lyset på en flate. Bål i nærheten er med.
  lit(p, n) {
    if (this.ghost) { const l = new Float32Array(10); l.set(dusk(n.x, n.y, n.z)); return l; }
    return this.parts.light.at(p.x + n.x * 0.35, p.y + n.y * 0.35, p.z + n.z * 0.35, n.x, n.y, n.z);
  }

  // En firkant eller trekant med hjørnene mot klokka sett utenfra.
  face(material, corners, uvs, n, shade = 1, both = false) {
    const part = this.parts.get(material, this.t.x, this.t.y);
    const normal = this.way(n);
    const at = corners.map((c) => this.place(c));
    const middle = at.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(at.length);
    const light = this.lit(middle, normal);
    for (const side of both ? [0, 1] : [0]) {
      const ids = at.map((p, i) => this.parts.point(part, [p.x, p.y, p.z], uvs[i], light, (Array.isArray(shade) ? shade[i] : shade) * (side ? 0.5 : 1)));
      for (let i = 2; i < ids.length; i++) part.index.push(...(side ? [ids[0], ids[i], ids[i - 1]] : [ids[0], ids[i - 1], ids[i]]));
    }
  }

  // En list eller et bord. strip er hva den er laget av. skip er flatene ingen ser.
  board(x0, y0, z0, x1, y1, z1, strip, { shade = 1, skip = '' } = {}) {
    const sides = {
      s: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], n: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
      e: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]], w: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
      t: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]], b: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]],
    };
    const from = roll(x0 * 3.1 + y0 * 1.7 + z0 * 2.3 + this.number);
    for (const [name, f] of Object.entries(sides)) {
      if (skip.includes(name)) continue;
      const long = Math.hypot(...f[1].map((c, i) => c - f[0][i]));
      const high = Math.hypot(...f[2].map((c, i) => c - f[1][i]));
      // Årene i treet går langs bordet.
      const uv = [[0, 0], [long, 0], [long, high], [0, high]].map(([a, b]) => { const [across, along] = long > high ? [b, a] : [a, b]; return [(strip + 0.06 + 0.88 * Math.min(1, across / 1.1)) / 4, from + along / 2.2]; });
      this.face(`trim${GRASS}`, f.slice(0, 4), uv, f[4], shade * (name === 'b' ? 0.55 : 1));
    }
  }

  // De fire veggene. to(u, d) gir x og z for et sted u bortover veggen og d utenfor den, og inside er ruta på kartet innenfor.
  walls() {
    const [x, z] = this.half;
    const { t } = this;
    const [w, d] = [t.w * CELL / 2, t.h * CELL / 2];
    return [
      { name: 'n', cells: t.w, half: w, line: z, n: [0, 0, -1], to: (u, o) => [-u, -z - o], cell: (i) => [t.x + t.w - 1 - i, t.y], out: [0, -1] },
      { name: 's', cells: t.w, half: w, line: z, n: [0, 0, 1], to: (u, o) => [u, z + o], cell: (i) => [t.x + i, t.y + t.h - 1], out: [0, 1] },
      { name: 'w', cells: t.h, half: d, line: x, n: [-1, 0, 0], to: (u, o) => [-x - o, u], cell: (i) => [t.x, t.y + i], out: [-1, 0] },
      { name: 'e', cells: t.h, half: d, line: x, n: [1, 0, 0], to: (u, o) => [x + o, -u], cell: (i) => [t.x + t.w - 1, t.y + t.h - 1 - i], out: [1, 0] },
    ];
  }

  // Hva som er på veggen i første etasje: vegg, dør eller ingenting, når noe annet står inntil.
  ground0(wall, i) {
    if (this.ghost) return 'vegg';
    const [x, y] = wall.cell(i);
    const [ox, oy] = [x + wall.out[0], y + wall.out[1]];
    if (!this.bane.outdoorsAt(ox, oy)) return null;
    const edge = wall.out[0] ? this.bane.edge(true, Math.max(x, ox), y) : this.bane.edge(false, x, Math.max(y, oy));
    return edge === 1 || edge === 2 ? 'vegg' : 'dor';
  }

  build() {
    const { t, top, sunk, number } = this;
    const [x, z] = this.half;
    const shutters = number % 3 !== 1;
    const low = this.ghost ? -sunk : HEIGHT;
    const wall = `wall${GRASS}`;
    for (const side of this.walls()) {
      const list = (u0, y0, u1, y1, o0, o1, strip, more) => {
        const [a, b] = [side.to(u0, o0), side.to(u1, o1)];
        this.board(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), strip, more);
      };
      const back = { n: 's', s: 'n', w: 'e', e: 'w' }[side.name]; // siden som ligger inntil veggen
      const flat = (u0, y0, u1, y1, shade) => {
        const p = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
        this.face(wall, p.map(([u, y]) => { const [px, pz] = side.to(u, 0); return [px, y, pz]; }), p.map(([u, y]) => [(u + side.half) / CELL + number * 0.37, (y + sunk) / HEIGHT]), side.n, shade, this.ghost);
      };
      const edge = side.half + side.line * 0 + (this.ghost ? 0 : OUT + 0.005);
      // Mørkere rett under taket.
      if (top > low) { if (top - low > 0.6) flat(-edge, low, edge, top - 0.5, 1); flat(-edge, Math.max(low, top - 0.5), edge, top, [1, 1, 0.5, 0.5]); }
      for (let f = 1; f < t.floors; f++) list(-edge, f * HEIGHT - sunk - 0.07, edge, f * HEIGHT - sunk + 0.07, 0, 0.045, WHITE, { skip: `${back}b` });
      for (let i = 0; i < side.cells; i++) {
        const u = -side.half + (i + 0.5) * CELL;
        for (let f = 0; f < t.floors; f++) {
          const base = f * HEIGHT - sunk;
          const kind = f ? 'vegg' : this.ground0(side, i);
          if (kind === 'vegg') this.window(side, list, u, base + PANE.sill, f, i, shutters, back);
          if (kind === 'dor') this.door(side, list, flat, u, back);
          if (kind === 'vegg' && !f && !this.ghost) list(u - 1, -0.7, u + 1, 0.16, 0, 0.05, STONE, { skip: `${back}b` });
        }
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.board(sx * x - 0.1 + sx * 0.03, this.ghost ? -sunk : -0.5, sz * z - 0.1 + sz * 0.03, sx * x + 0.1 + sx * 0.03, top - 0.1, sz * z + 0.1 + sz * 0.03, WHITE, { skip: 'tb' });
    if (!t.roofless) this.roof(); // mølla i MEADOW har et tårn oppå i stedet
  }

  window(side, list, u, y, f, i, shutters, back) {
    const [h, hh] = [PANE.wide / 2, PANE.high];
    const b = 0.1;
    const seed = roll(this.number * 17.3 + f * 5.1 + i * 2.7 + side.name.charCodeAt(0));
    const skip = back;
    list(u - h - b, y - b, u - h, y + hh + b, 0, 0.06, WHITE, { skip });
    list(u + h, y - b, u + h + b, y + hh + b, 0, 0.06, WHITE, { skip });
    list(u - h, y + hh, u + h, y + hh + b, 0, 0.06, WHITE, { skip });
    list(u - h - b - 0.05, y + hh + b, u + h + b + 0.05, y + hh + b + 0.045, 0, 0.12, WHITE, { skip });
    list(u - h - b - 0.05, y - b - 0.05, u + h + b + 0.05, y - b + 0.03, 0, 0.14, WHITE, { skip });
    list(u - 0.022, y, u + 0.022, y + hh, 0.012, 0.04, WHITE, { skip: `${skip}tb` });
    list(u - h, y + hh * 0.52 - 0.024, u + h, y + hh * 0.52 + 0.024, 0.012, 0.046, WHITE, { skip });
    if (shutters && side.cells < 4) for (const s of [-1, 1]) {
      const c = u + s * (h + b + 0.17);
      list(c - 0.155, y - 0.06, c + 0.155, y + hh + 0.06, 0, 0.045, WOOD, { skip });
      for (const v of [0.2, 0.8]) list(c - 0.13, y + hh * v - 0.05, c + 0.13, y + hh * v + 0.05, 0.045, 0.065, WOOD, { skip, shade: 0.8 });
    }
    const [px, pz] = side.to(u, 0.018);
    const [qx, qz] = side.to(u + 1, 0.018);
    this.panes.push({ at: this.place([px, y + hh / 2, pz]), across: this.way([qx - px, 0, qz - pz]), up: this.way([0, 1, 0]), seed: seed + Math.floor(seed * 97) });
  }

  // Åpningen er like bred som ruta på kartet, så rammen står helt i kanten.
  door(side, list, flat, u, back) {
    flat(u - 1, DOOR, u + 1, HEIGHT, 0.95);
    list(u - 1, DOOR - 0.1, u + 1, DOOR + 0.03, -0.2, 0.06, WHITE, {});
    list(u - 1.08, DOOR + 0.03, u + 1.08, DOOR + 0.08, 0, 0.13, WHITE, { skip: back });
    for (const s of [-1, 1]) list(u + s * 0.95 - 0.06, -0.3, u + s * 0.95 + 0.06, DOOR - 0.1, -0.2, 0.06, WHITE, { skip: 'tb' });
    list(u - 1, -0.35, u + 1, 0.012, -0.05, 0.42, STONE, { skip: `${back}b` });
  }

  roof() {
    const { top, half: [x, z], number } = this;
    const long = x >= z;
    const [half, reach] = long ? [z, x] : [x, z];
    const rise = 0.62 * half + 0.7;
    const slope = rise / half;
    const [wide, out, thick] = [half + EAVES, reach + EAVES * 0.8, 0.13];
    const eave = top - EAVES * slope;
    const p = (a, b, y) => (long ? [b, y, a] : [a, y, b]); // a er ut fra mønet, og b er langs det
    const vec = (a, b, y) => p(a, b, y);
    for (const s of [-1, 1]) {
      const n = vec(slope, 0, 1).map((c, i) => c * ((long ? i === 2 : i === 0) ? s : 1));
      const l = Math.hypot(...n);
      const up = n.map((c) => c / l);
      const run = Math.hypot(wide, rise + EAVES * slope);
      const flip = long ? s < 0 : s > 0;
      const order = (list) => (flip ? [...list].reverse() : list);
      const uv = [[-out / 2, 0], [out / 2, 0], [out / 2, run / 2], [-out / 2, run / 2]];
      this.face(`roof${GRASS}`, order([p(s * wide, -out, eave + thick), p(s * wide, out, eave + thick), p(0, out, top + rise + thick), p(0, -out, top + rise + thick)]), order(uv), up, [0.85, 0.85, 1, 1]);
      // Undersiden av takskjegget er av tre og ligger i skyggen.
      const plank = [[0.06, 0], [0.06, out], [0.22, out], [0.22, 0]];
      this.face(`trim${GRASS}`, order([p(s * wide, -out, eave), p(s * wide, out, eave), p(0, out, top + rise), p(0, -out, top + rise)]).reverse(), order(plank).reverse(), up.map((c) => -c), 0.7);
      this.face(`trim${GRASS}`, order([p(s * wide, -out, eave - 0.03), p(s * wide, out, eave - 0.03), p(s * wide, out, eave + thick), p(s * wide, -out, eave + thick)]), order(plank), vec(s, 0, 0));
      for (const e of [-1, 1]) {
        // Vindskiene i gavlen.
        const q = [p(s * wide, e * out, eave - 0.05), p(0, e * out, top + rise - 0.05), p(0, e * out, top + rise + thick + 0.02), p(s * wide, e * out, eave + thick + 0.02)];
        this.face(`trim${GRASS}`, q, [[0.03, 0], [0.03, 2], [0.2, 2], [0.2, 0]], vec(0, e, 0), 1, true);
      }
    }
    for (const e of [-1, 1]) {
      const g = [p(-half, e * reach, top), p(half, e * reach, top), p(0, e * reach, top + rise)];
      const guv = [[0, top / HEIGHT], [2 * half / CELL, top / HEIGHT], [half / CELL, (top + rise) / HEIGHT]];
      const forward = long ? e < 0 : e > 0;
      this.face(`wall${GRASS}`, forward ? g : [g[1], g[0], g[2]], forward ? guv : [guv[1], guv[0], guv[2]], vec(0, e, 0), 0.9, true);
    }
    this.board(...p(-0.1, -out, top + rise + thick - 0.05), ...p(0.1, out, top + rise + thick + 0.05), DARK, {});
    // Pipa.
    if (Math.min(x, z) > 1.5) {
      const [a, b] = p(half * 0.34, reach * (number % 2 ? 0.45 : -0.45), 0).filter((_, i) => i !== 1);
      const tip = top + rise + 0.75;
      this.board(a - 0.3, top, b - 0.3, a + 0.3, tip, b + 0.3, STONE, { skip: 'tb' });
      this.board(a - 0.37, tip, b - 0.37, a + 0.37, tip + 0.13, b + 0.37, STONE, {});
      this.board(a - 0.2, tip + 0.13, b - 0.2, a + 0.2, tip + 0.2, b + 0.2, DARK, {});
    }
  }
}

// Hvor et spøkelseshus står i høyde med øynene, som en boks til moebler.js. I historien går man rett gjennom det, men i Gun Ape PvP er det fast.
export function standing(bane, t) {
  const [w, d] = [t.w * CELL / 2, t.h * CELL / 2];
  const [x, z] = [t.x * CELL + w, t.y * CELL + d];
  const low = bane.groundAt(x, z);
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(t.lean * 0.35, t.lean * 0.5, t.lean * 0.45));
  // Hjørnene heller, så de treffes der de er like høye.
  const [nw, ne, sw, se] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
    const [from, to] = [-2, 4].map((y) => new THREE.Vector3(a * w, y, b * d).applyMatrix4(lean));
    return from.lerp(to, (0.6 - from.y) / (to.y - from.y));
  });
  const wide = ne.clone().sub(nw).add(se).sub(sw).multiplyScalar(0.5);
  const deep = sw.clone().sub(nw).add(se).sub(ne).multiplyScalar(0.5);
  return { x: x + (nw.x + ne.x + sw.x + se.x) / 4, z: z + (nw.z + ne.z + sw.z + se.z) / 4, turn: Math.atan2(-wide.z, wide.x), wide: Math.hypot(wide.x, wide.z), deep: Math.hypot(deep.x, deep.z), high: low + t.floors * HEIGHT };
}

// Et flatt tak over én rute.
export function lid(parts, bane, x, y) {
  const part = parts.get(`trim${GRASS}`, x, y);
  const [x0, z0, x1, z1] = [x * CELL - 0.22, y * CELL - 0.22, (x + 1) * CELL + 0.22, (y + 1) * CELL + 0.22];
  const low = bane.groundAt((x + 0.5) * CELL, (y + 0.5) * CELL) + HEIGHT;
  const quad = (corners, n) => {
    const light = parts.light.at((x + 0.5) * CELL + n[0] * 1.5, low + 0.4, (y + 0.5) * CELL + n[2] * 1.5, ...n);
    const ids = corners.map((p, i) => parts.point(part, p, [[0.8, 0], [0.8, 1.1], [0.95, 1.1], [0.95, 0]][i], light, 1));
    part.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  };
  const top = low + 0.16;
  quad([[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [0, 1, 0]);
  quad([[x0, low, z1], [x1, low, z1], [x1, top, z1], [x0, top, z1]], [0, 0, 1]);
  quad([[x1, low, z0], [x0, low, z0], [x0, top, z0], [x1, top, z0]], [0, 0, -1]);
  quad([[x1, low, z1], [x1, low, z0], [x1, top, z0], [x1, top, z1]], [1, 0, 0]);
  quad([[x0, low, z0], [x0, low, z1], [x0, top, z1], [x0, top, z0]], [-1, 0, 0]);
}

// Alle vinduene på en bane, i én omgang.
export function windows(panes, rooms) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, plane.attributes[name]);
  const add = (name, list, size) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
  add('at', panes.flatMap((p) => [...p.at.toArray(), p.seed]), 4);
  add('across', panes.flatMap((p) => p.across.toArray()), 3);
  add('up', panes.flatMap((p) => p.up.toArray()), 3);
  g.instanceCount = panes.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uRooms: { value: rooms } },
    vertexShader: /* glsl */`
      attribute vec4 at; attribute vec3 across, up;
      varying vec2 vUv; varying vec3 vWorld; flat varying vec3 vEye, vOut; flat varying float vSeed;
      void main() {
        vec3 w = at.xyz + across * position.x * ${PANE.wide.toFixed(2)} + up * position.y * ${PANE.high.toFixed(2)};
        vec3 out_ = cross(across, up), eye = cameraPosition - at.xyz;
        vUv = uv; vWorld = w; vSeed = at.w; vOut = out_;
        vEye = vec3(dot(eye, across), dot(eye, up), dot(eye, out_)); // hvor du står, sett fra vinduet
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uRooms, uNoise; uniform float uDay, uLow; uniform vec3 uDaylight;
      varying vec2 vUv; varying vec3 vWorld; flat varying vec3 vEye, vOut; flat varying float vSeed;
      ${look.SUN}
      ${look.FINISH}
      float hash(float n) { return fract(sin(n * 91.7) * 437.5); }
      void main() {
        // Rommet er 2,3 meter bredt, 2,5 høyt og 2,6 dypt, og ruta sitter midt på den ene veggen.
        const vec3 ROOM = vec3(2.3, 2.5, 2.6);
        vec3 from = vec3((vUv - 0.5) * vec2(${PANE.wide.toFixed(2)}, ${PANE.high.toFixed(2)}), 0.0), way = normalize(from - vEye);
        from = vec3(from.xy / ROOM.xy + vec2(0.0, 0.08), 0.0);
        vec3 dir = way / ROOM, inv = 1.0 / dir;
        vec3 far = max((vec3(-0.5, -0.5, -1.0) - from) * inv, (vec3(0.5, 0.5, 0.0) - from) * inv);
        vec3 hit = from + dir * min(min(far.x, far.y), far.z);
        // Bildet er tatt utenfra med bakveggen halvparten så stor som åpningen.
        vec2 cell = hit.xy / (1.0 - hit.z) + 0.5;
        float pick = floor(hash(vSeed) * 16.0);
        if (hash(vSeed + 0.3) > 0.5) cell.x = 1.0 - cell.x;
        vec2 uv = (vec2(mod(pick, 4.0), floor(pick / 4.0)) + 0.03 + 0.94 * clamp(cell, 0.0, 1.0)) / 4.0;
        vec3 room = textureGrad(uRooms, uv, dFdx(vUv) * 0.12, dFdy(vUv) * 0.12).rgb;
        // Om natta er det lys i noen få av dem.
        float on = step(0.84, hash(vSeed + 1.7)) * (0.92 + 0.08 * sin(uTime * 1.3 + vSeed * 9.0));
        float dark = 1.0 - uDay;
        vec3 c = room * mix(vec3(0.75, 0.82, 0.9), vec3(0.03, 0.045, 0.06), dark) + room * dark * on * vec3(3.4, 1.9, 0.75);
        // Gardiner like innenfor ruta: til sidene, eller en rullegardin.
        float kind = hash(vSeed + 2.9), depth = 0.1;
        vec2 on_ = vUv - 0.5 + way.xy / max(-way.z, 0.15) * depth / vec2(${PANE.wide.toFixed(2)}, ${PANE.high.toFixed(2)});
        float part = kind < 0.45 ? 0.3 + 0.12 * hash(vSeed + 4.0) + 0.03 * sin(on_.y * 5.0 + vSeed) - 0.1 * smoothstep(0.3, 0.5, on_.y) : 9.0;
        float cloth = kind < 0.45 ? smoothstep(part, part + 0.015, abs(on_.x)) : kind < 0.62 ? smoothstep(0.02, 0.03, on_.y - 0.4 + 0.5 * hash(vSeed + 5.0)) : 0.0;
        float fold = kind < 0.45 ? 0.8 + 0.2 * sin(on_.x * 48.0 + 1.5 * sin(on_.y * 3.0)) * smoothstep(0.05, 0.015, fwidth(on_.x)) : 0.95;
        vec3 linen = mix(vec3(0.5, 0.46, 0.38), vec3(0.42, 0.3, 0.26), step(0.5, hash(vSeed + 6.0))) * fold;
        c = mix(c, linen * (uDay * 0.5 * uDaylight * 0.4 + dark * (0.01 + on * vec3(0.5, 0.27, 0.1))), cloth);
        c *= 0.45 + 0.55 * smoothstep(0.0, 0.09, min(min(vUv.x, 1.0 - vUv.x), 1.0 - vUv.y)); // skyggen fra karmen
        // Glasset speiler himmelen, mest når du ser langs veggen.
        vec3 view = normalize(vWorld - cameraPosition), r = reflect(view, normalize(vOut));
        float edge = 0.05 + 0.95 * pow(1.0 - min(abs(dot(view, vOut)), 1.0), 5.0);
        float puff = texture2D(uNoise, r.xz / (max(r.y, 0.0) + 0.3) * 0.13 + 0.02 * hash(vSeed)).r;
        vec3 sky = mix(mix(vec3(0.42, 0.62, 0.95), vec3(1.2), smoothstep(0.5, 0.66, puff)), vec3(0.9, 0.36, 0.16), smoothstep(0.1, 0.6, uLow));
        sky = mix(vec3(0.16, 0.26, 0.1), sky, smoothstep(-0.03, 0.04, r.y)); // eller gresset
        c += sky * edge * (0.03 + 0.8 * uDay) + vec3(3.0, 2.2, 1.1) * uDay * uSunOn * pow(max(dot(r, uSunWay), 0.0), 350.0);
        c = mix(c, uFogColour * mix(0.06, 0.5, uDay), fogAmount(distance(vWorld, cameraPosition)) * (1.0 - 0.6 * dark * on));
        gl_FragColor = vec4(finish(c, vWorld, vec3(mix(0.06, 0.5, uDay))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
