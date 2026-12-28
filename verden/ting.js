// Tingene i Be a thing: møblene fra stueting.js, men hver av dem kan flyttes, for noen av dem er aper.
// De ekte og de falske tegnes likt, i ett kall for hver slags ting. Ellers kunne man sett forskjell på lyset.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { Furniture } from './moebler.js';
import { loadBelongings } from './stueting.js';
import { between, pick, wrap } from './smaatt.js';

// size er hvor stor den er mot modellen, big om den trenger en hel vegg, often hvor ofte den står i rommene, og eyes hvor høyt oppe øynene sitter, fra 0 til 1.
export const KINDS = {
  sofa: { name: 'sofa', size: 0.78, big: true, often: 1.2 },
  dagseng: { name: 'daybed', size: 0.72, big: true, often: 0.7 },
  lenestol: { name: 'armchair', size: 0.8, big: true, often: 1.6 },
  gyngestol: { name: 'rocking chair', size: 0.82, big: true, often: 1.2, eyes: 0.42 },
  skap: { name: 'cabinet', size: 0.76, big: true, often: 1 },
  kommode: { name: 'dresser', size: 0.75, big: true, often: 1.2 },
  bord: { name: 'table', size: 0.82, big: true, often: 1, eyes: 0.97 },
  ovn: { name: 'stove', size: 1, big: true, often: 0.8 },
  nattbord: { name: 'nightstand', size: 0.88, big: true, often: 1.3 },
  koffert: { name: 'suitcase', size: 0.95, often: 1.2 },
  krakk: { name: 'stool', size: 0.9, often: 1.6, eyes: 0.92 },
  nisse: { name: 'gnome', size: 1, often: 1.3, eyes: 0.5 },
  tv: { name: 'TV', size: 0.9, often: 1.2 },
  lampe: { name: 'lamp', size: 0.95, often: 1.4, eyes: 0.36 },
  kurv: { name: 'basket', size: 1.15, often: 1.2 },
  hest: { name: 'toy horse', size: 2.4, often: 1 },
};
export const TOPS = ['tv', 'lampe', 'kurv', 'hest']; // det som kan stå oppå noe annet
const UNDER = ['skap', 'kommode', 'nattbord', 'bord'];
const MOST = 26;         // så mange av hver slags er det plass til
export const CLOSE = 0.14;      // så nær veggen står de, i meter
const EYES = 14;         // så mange øyepar kan være åpne samtidig
const LIT = 0.28;        // høyden lyset måles i, over tingen

export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest

const matrix = new THREE.Matrix4();
const turned = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const [at, scale] = [new THREE.Vector3(), new THREE.Vector3()];
const tint = new THREE.Color();

function material(map) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMap: { value: map } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN, vW, vTint; varying float vLow;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          mat4 m = modelMatrix * instanceMatrix;
          vTint = instanceColor;
        #else
          mat4 m = modelMatrix;
          vTint = vec3(0.7);
        #endif
        vN = mat3(m) * normal;
        vec4 w = m * vec4(position, 1.0);
        vLow = w.y;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec2 vUv; varying vec3 vN, vW, vTint; varying float vLow;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
        vec3 base = pow(texture2D(uMap, vUv).rgb, vec3(1.05));
        float up = 0.62 + 0.38 * n.y;
        float side = 0.86 + 0.14 * n.x - 0.06 * n.z;
        float low = 0.55 + 0.45 * smoothstep(0.0, 0.35, vLow); // mørkere nede ved gulvet
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        float gloss = pow(max(dot(reflect(-view, n), normalize(vec3(0.15, 1.0, 0.1))), 0.0), 18.0);
        vec3 c = base * vTint * up * side * low + vTint * (0.05 * rim + 0.10 * gloss) * low;
        c = mix(c, uFogColour * vTint * 0.4, fogAmount(distance(vW, cameraPosition)));
        gl_FragColor = vec4(finish(c, vW, vTint * 0.5), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function shadow() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; void main() { vec2 e = smoothstep(vec2(1.0), vec2(0.35), abs(vUv)); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.62 * e.x * e.y); }',
  });
}

// To øyne med pupiller, midt på 0 og med forsiden mot z.
function eyes() {
  const ball = new THREE.SphereGeometry(0.036, 12, 8).scale(1, 1.15, 0.55);
  const dot = new THREE.SphereGeometry(0.017, 8, 6).scale(1, 1.2, 0.5).translate(0, 0, 0.0155);
  const [parts, shades] = [[], []];
  for (const x of [-0.044, 0.044]) for (const [g, shade] of [[ball, 0.72], [dot, 0.02]]) {
    parts.push(g.clone().translate(x, 0, 0));
    shades.push(...new Array(g.attributes.position.count * 3).fill(shade));
  }
  const out = look.join(parts);
  out.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  return out;
}

// Koffertene er to ved siden av hverandre i fila. Her er de hver for seg, så den ene kan være deg.
function oneOf(pair) {
  const g = pair.clone();
  const { position: p } = g.attributes;
  const at = (i) => g.index.getX(i);
  const keep = [];
  for (let i = 0; i < g.index.count; i += 3) if (p.getX(at(i)) + p.getX(at(i + 1)) + p.getX(at(i + 2)) < 0) keep.push(at(i), at(i + 1), at(i + 2));
  const used = [...new Set(keep)];
  const place = new Map(used.map((v, i) => [v, i]));
  for (const [name, a] of Object.entries(g.attributes)) {
    const out = new THREE.Float32BufferAttribute(used.length * a.itemSize, a.itemSize);
    used.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) out.setComponent(i, c, a.getComponent(v, c)); });
    g.setAttribute(name, out);
  }
  g.setIndex(keep.map((v) => place.get(v)));
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  return g.translate(-(min.x + max.x) / 2, 0, 0);
}

export class Things {
  // light gir lyset i rommet, som i lys.js. Det kommer først etter at kapittelet er laget.
  constructor(group, bane, light) {
    Object.assign(this, { group, bane, light, list: [], meshes: {}, boxes: {}, fakes: [], dirty: new Set() });
    bane.furniture = new Furniture(bane.fixed ?? []); // det som hører til huset, er fast også før runden er i gang
    // Du stopper mot de falske også. Ellers var det bare å gå rett gjennom dem og se.
    const { furniture } = bane;
    const push = furniture.push.bind(furniture);
    furniture.push = (x, z, reach, over = 0) => {
      const p = push(x, z, reach, over);
      for (const f of this.fakes) {
        if (f.fake === 'you' || f.y + f.high <= over) continue;
        const [dx, dz] = [p.x - f.x, p.z - f.z];
        const [far, room] = [Math.hypot(dx, dz), reach + 0.42 * Math.min(f.wide, f.deep)];
        if (far < room && far > 0.001) { p.x = f.x + dx / far * room; p.z = f.z + dz / far * room; }
      }
      return p;
    };
    bane.solidAt = (x, y, z) => furniture.touches(x, y, z);
    // Myke skygger under det som står på gulvet.
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shadow(), 160);
    this.shade.frustumCulled = false;
    this.shade.count = 0;
    this.shade.renderOrder = 1;
    group.add(this.shade);
    this.eyes = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), EYES);
    this.eyes.frustumCulled = false;
    this.eyes.count = 0;
    group.add(this.eyes);
  }

  async load() {
    const [forms, map] = await Promise.all([loadBelongings(), new THREE.TextureLoader().loadAsync(new URL('./bilder/stueting.webp', import.meta.url).href)]);
    if (this.gone) return;
    map.flipY = false;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    this.map = map;
    this.material = material(map);
    this.eyes.geometry = eyes();
    for (const [kind, { size }] of Object.entries(KINDS)) {
      const g = kind === 'koffert' ? oneOf(forms[kind]) : forms[kind];
      if (!g) continue;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      this.boxes[kind] = { wide: (max.x - min.x) * size, deep: (max.z - min.z) * size, high: max.y * size };
      const mesh = new THREE.InstancedMesh(g, this.material, MOST);
      mesh.setColorAt(0, tint.setScalar(1));
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshes[kind] = mesh;
      this.group.add(mesh);
    }
    this.ready = true;
  }

  get kinds() { return Object.keys(this.meshes); }

  // Setter ut en ting. fake er den som er forkledd som den.
  add(kind, x, z, turn, { y = 0, fake = null } = {}) {
    const t = { kind, x, y, z, turn, fake, ...this.boxes[kind], hop: 0, lean: 0, squash: 0, glow: 0, open: 0, grown: fake ? 0 : 1 };
    this.list.push(t);
    if (fake) this.fakes.push(t);
    this.dirty.add(kind);
    return t;
  }

  remove(t) {
    this.list = this.list.filter((o) => o !== t);
    this.fakes = this.fakes.filter((o) => o !== t);
    this.dirty.add(t.kind);
  }

  clear() {
    for (const k of this.kinds) this.dirty.add(k);
    this.list = [];
    this.fakes = [];
    this.free = [];
  }

  // Lyset der tingen står.
  lightAt(t) {
    if (t.lx === undefined || Math.hypot(t.lx - t.x, t.lz - t.z) > 0.12) {
      const l = this.light().at(t.x, Math.min(1.4, t.y + t.high + LIT), t.z, 0, 0, 0);
      Object.assign(t, { lx: t.x, lz: t.z, lit: [0, 1, 2].map((c) => 0.10 + 2.3 * (l[c] + l[3 + c] + l[6 + c])) });
    }
    return t.lit;
  }

  matrixOf(t, out = matrix) {
    const s = KINDS[t.kind].size * THREE.MathUtils.smoothstep(t.grown, 0, 1);
    turned.setFromEuler(euler.set(0, t.turn, t.lean));
    return out.compose(at.set(t.x, t.y + t.hop, t.z), turned, scale.set(s * (1 + 0.5 * t.squash), s * (1 - t.squash), s * (1 + 0.5 * t.squash)));
  }

  update(delta) {
    for (const t of this.list) {
      if (t.grown < 1) { t.grown = Math.min(1, t.grown + delta * 5); t.squash = 0.25 * Math.sin(t.grown * Math.PI); this.dirty.add(t.kind); }
      else if (t.fake || t.was !== t.glow) this.dirty.add(t.kind);
      t.was = t.glow;
    }
    for (const kind of this.dirty) {
      const mesh = this.meshes[kind];
      if (!mesh) continue;
      let n = 0;
      for (const t of this.list) {
        if (t.kind !== kind || n >= MOST) continue;
        const lit = this.lightAt(t);
        mesh.setMatrixAt(n, this.matrixOf(t));
        mesh.setColorAt(n++, tint.setRGB(lit[0] + 0.9 * t.glow, lit[1] + 0.8 * t.glow, lit[2] + 0.3 * t.glow));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    if (this.dirty.size) {
      let i = 0;
      for (const t of this.list) {
        if (t.y > 0 || i >= 160) continue;
        const k = 0.62 * THREE.MathUtils.smoothstep(t.grown, 0, 1) * (1 - 2 * t.hop);
        turned.setFromEuler(euler.set(0, t.turn, 0));
        this.shade.setMatrixAt(i++, matrix.compose(at.set(t.x, 0.014, t.z), turned, scale.set(t.wide * k + 0.08, 1, t.deep * k + 0.08)));
      }
      this.shade.count = i;
      this.shade.instanceMatrix.needsUpdate = true;
    }
    this.dirty.clear();
    let n = 0;
    for (const t of this.fakes) {
      if (t.open <= 0.03 || n >= EYES) continue;
      this.eyes.setMatrixAt(n++, this.eyesOf(t));
    }
    this.eyes.count = n;
    this.eyes.visible = n > 0;
    if (n) this.eyes.instanceMatrix.needsUpdate = true;
  }

  // Øynene sitter på forsiden, øverst på tingen, og glipper opp.
  eyesOf(t) {
    const [y, z] = [t.y + t.hop + Math.max(0.08, t.high * (KINDS[t.kind].eyes ?? (KINDS[t.kind].big ? 0.7 : 0.62))), t.deep / 2 + 0.005];
    const s = t.high < 0.4 ? 0.8 : 1.15;
    turned.setFromEuler(euler.set(0, t.turn, 0));
    return matrix.compose(at.set(t.x + Math.sin(t.turn) * z, y, t.z + Math.cos(t.turn) * z), turned, scale.set(s, s * t.open, s));
  }

  // --- Å møblere ---

  // Plassene langs veggene, der bakenden står inntil: { x, z, turn, big }.
  places() {
    const { bane } = this;
    const out = [];
    for (const { x, y } of bane.inside) {
      const mid = [(x + 0.5) * CELL, (y + 0.5) * CELL];
      for (const [side, [dx, dy]] of SIDES.entries()) {
        if (!bane.wallsBetween(...mid, mid[0] + dx * CELL, mid[1] + dy * CELL)) continue;
        for (const off of [0, -0.66, 0.66]) out.push({ cell: `${x},${y}`, side, off, big: off === 0, wall: [mid[0] + dx * CELL / 2 - dy * off, mid[1] + dy * CELL / 2 + dx * off], out: [-dx, -dy], turn: Math.atan2(-dx, -dy) });
      }
    }
    return out.filter(({ wall: [x, z], out: [ox, oz], big }) => !(bane.fixed ?? []).some((b) => Furniture.distance({ ...b, cos: Math.cos(b.turn), sin: Math.sin(b.turn) }, x + ox * 0.35, z + oz * 0.35) < (big ? 0.62 : 0.38)));
  }

  // Stedet til en slags ting på en plass.
  spot(place, kind) {
    const off = this.boxes[kind].deep / 2 + CLOSE;
    return { x: place.wall[0] + place.out[0] * off, z: place.wall[1] + place.out[1] * off, turn: place.turn };
  }

  // Er det plass til den her, uten å stå i en annen?
  fits(kind, { x, z }, room = 0.06) {
    const r = Math.max(this.boxes[kind].wide, this.boxes[kind].deep) / 2;
    const solid = (this.bane.fixed ?? []).some((b) => Furniture.distance({ ...b, cos: Math.cos(b.turn), sin: Math.sin(b.turn) }, x, z) < r * 0.8);
    return !solid && !this.list.some((t) => t.y === 0 && Math.hypot(t.x - x, t.z - z) < room + r * 0.86 + 0.43 * Math.max(t.wide, t.deep));
  }

  // Nye rom hver runde. full er hvor stor del av plassene som blir brukt.
  furnish(full = 0.62) {
    this.clear();
    const places = this.places().map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    const [big, small] = [true, false].map((b) => this.kinds.filter((k) => Boolean(KINDS[k].big) === b));
    const count = {};
    const choose = (kinds) => {
      const can = kinds.filter((k) => (count[k] ?? 0) < MOST - 8);
      let left = Math.random() * can.reduce((sum, k) => sum + KINDS[k].often / (1 + 0.25 * (count[k] ?? 0)), 0);
      return can.find((k) => (left -= KINDS[k].often / (1 + 0.25 * (count[k] ?? 0))) <= 0) ?? can[0];
    };
    const walls = {}; // sidene det står noe stort på i hver rute, så det alltid går an å komme forbi
    const put = (kind, spot, more) => { count[kind] = (count[kind] ?? 0) + 1; return this.add(kind, spot.x, spot.z, spot.turn, more); };
    for (const p of places.filter((q) => q.big)) {
      if (Math.random() > full || walls[p.cell]) continue;
      const kind = choose(big);
      const spot = this.spot(p, kind);
      spot.turn += between(-0.06, 0.06);
      if (!this.fits(kind, spot)) continue;
      walls[p.cell] = true;
      put(kind, spot);
      if (UNDER.includes(kind) && Math.random() < 0.6) put(pick(TOPS.filter((k) => this.meshes[k])), { ...spot, turn: spot.turn + between(-0.4, 0.4) }, { y: this.boxes[kind].high - 0.01 });
    }
    for (const p of places) {
      if (Math.random() > full * 0.5) continue;
      const kind = choose(small);
      const spot = this.spot(p, kind);
      spot.turn += between(-0.35, 0.35);
      if (this.fits(kind, spot)) put(kind, spot);
    }
    this.vacant = places.filter((p) => this.fits(p.big ? 'nattbord' : 'krakk', this.spot(p, p.big ? 'nattbord' : 'krakk'), 0.1));
    this.settle();
  }

  // Møblene som er i veien for deg og apene.
  settle() {
    const { furniture } = this.bane;
    furniture.boxes = [];
    furniture.add(this.bane.fixed ?? []);
    furniture.add(this.list.filter((t) => !t.fake && t.y === 0));
  }

  // Hvor rart den står, fra 0 til 1. Ting står med ryggen mot en vegg og har litt plass rundt seg.
  odd(t) {
    if (t.y > 0) return TOPS.includes(t.kind) ? 0.05 : 0.4;
    const cell = [Math.floor(t.x / CELL), Math.floor(t.z / CELL)];
    let best = 1;
    for (const [dx, dy] of SIDES) {
      if (!this.bane.wallsBetween(t.x, t.z, t.x + dx * CELL, t.z + dy * CELL)) continue;
      const to = dx ? Math.abs((cell[0] + (dx > 0 ? 1 : 0)) * CELL - t.x) : Math.abs((cell[1] + (dy > 0 ? 1 : 0)) * CELL - t.z);
      const off = Math.abs(wrap(Math.atan2(-dx, -dy) - t.turn));
      const gap = Math.max(0, to - t.deep / 2 - 0.2);
      best = Math.min(best, Math.min(1, gap / 0.7) + (KINDS[t.kind].big ? 0.35 : 0.12) * Math.min(1, Math.max(0, off - 0.35)));
    }
    const crowd = this.list.some((o) => o !== t && o.y === 0 && Math.hypot(o.x - t.x, o.z - t.z) < 0.36 * (Math.min(o.wide, o.deep) + Math.min(t.wide, t.deep)));
    return Math.min(1, best + (crowd ? 0.5 : 0));
  }

  // Tingen du peker på, innenfor reach meter fra near, eller fra der du peker.
  aimed(from, way, reach, skip = null, near = null) {
    let best = null;
    for (const t of this.list) {
      if (t === skip) continue;
      at.set(t.x, t.y + t.high / 2, t.z).sub(from);
      const far = at.length();
      if ((near ? Math.hypot(t.x - near.x, t.z - near.z) : far) > reach + 0.5 * t.wide) continue;
      const along = at.dot(way);
      if (along <= 0) continue;
      const off = Math.sqrt(Math.max(0, far * far - along * along));
      const wide = 0.12 + 0.5 * Math.min(t.high, Math.max(t.wide, t.deep));
      const score = off / wide + far * 0.08;
      if (off < wide && (!best || score < best.score) && !this.bane.wallsBetween(from.x, from.z, t.x, t.z)) best = { t, score };
    }
    return best?.t ?? null;
  }

  dispose() {
    this.gone = true;
    for (const m of Object.values(this.meshes)) m.dispose(); // formene deles med husene på gresset
    this.shade.geometry.dispose();
    this.shade.material.dispose();
    this.shade.dispose();
    this.eyes.geometry.dispose();
    this.eyes.material.dispose();
    this.eyes.dispose();
    this.material?.dispose();
    this.map?.dispose();
  }
}
