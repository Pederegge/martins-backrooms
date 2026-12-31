// Masken i leken ved tromma. Den som har den på, jakter. Den er skåret i tre og har tre øyne, som Mimicen til Martin, og tørre palmeblader rundt, så den synes bakfra også.
// Alle maskene er ett tegnekall. Kroppen under skifter aldri farge. Masken flyr fra den som tar deg, og flyter opp når du mister den i lagunen.
// Øynene er på gløtt til den er nær noen som løper. Da våkner den, og det tredje øyet åpner seg.
// Den som har den på, ser lysende håndavtrykk der de andre har løpt. Apene går på hendene, så det er hender og ikke føtter. De andre ser dem ikke.
import * as THREE from 'three';
import { shared } from './flater.js';
import { picture } from './gjormehender.js';
import { skullOf } from './hattemaal.js';
import { DUSTY, air } from './ruinlys.js';

const MOST = 26;
const FLIES = 0.45;      // sekunder fra ansikt til ansikt
const FLOATS = 7;        // så lenge ligger den i vannet
const SEEN = 60;         // meter
const [ACROSS, UP] = [30, 40];
// Øynene: x, y og hvor store. Det tredje sitter i panna.
export const EYES = [[-0.4, 0.12, 0.235], [0.4, 0.12, 0.235], [0.0, 0.62, 0.17]];

const V = (...a) => new THREE.Vector3(...a);
const { abs, cos, exp, hypot, max, min, sin, sqrt, PI } = Math;
const step = THREE.MathUtils.smoothstep;
const roll = (n) => abs(sin(n * 12.9898) * 43758.5453) % 1;

// Halve bredden i høyden y, fra haka (-1) til toppen (1).
const wide = (y) => 0.98 * sqrt(max(0, 1 - abs(y) ** 2.6)) * (y < 0 ? 1 - 0.2 * y * y : 1);
// Munnen er et skjevt glis. Svarer med hvor langt inni den stedet er, over 0 er inni.
const mouth = (x, y) => { const mid = -0.52 + 0.2 * x * x + 0.05 * x; return 1 - hypot(x / 0.62, (y - mid) / 0.17); };
const tooth = (x, y) => { const mid = -0.52 + 0.2 * x * x + 0.05 * x; const k = abs(((x * 5.2 + 40) % 1) - 0.5) * 2; const d = (y - mid) / 0.17; return d > 0 ? d > 0.15 + 0.75 * k : -d > 0.25 + 0.7 * (1 - k); };

function carved() {
  const lists = { position: [], tint: [], kind: [] };
  const height = (x, y) => {
    let z = 0.46 * sqrt(max(0, 1 - 0.8 * x * x - 0.45 * y * y));
    z += 0.16 * exp(-((x / 0.15) ** 2)) * step(y, -0.3, -0.12) * step(-y, -0.42, -0.1); // nesa
    z += 0.13 * exp(-(((y - 0.4 - 0.12 * abs(x)) / 0.075) ** 2)) * step(abs(x), 0.08, 0.2) * step(-abs(x), -0.85, -0.6); // brynene
    z += 0.07 * exp(-(((abs(x) - 0.62) / 0.16) ** 2) - (((y + 0.2) / 0.16) ** 2)); // kinnene
    for (const [ex, ey, r] of EYES) { const d = hypot(x - ex, y - ey) / r; z += 0.07 * exp(-(((d - 1.12) / 0.2) ** 2)) - 0.1 * step(-d, -1, -0.72); }
    const m = mouth(x, y);
    z += 0.05 * exp(-(((m + 0.12) / 0.14) ** 2)) - (m > 0 ? 0.13 * step(m, 0, 0.25) * (tooth(x, y) ? 0.25 : 1) : 0);
    z -= 0.022 * exp(-(((((abs(x) * 5 + y * 1.4 + 20) % 1) - 0.5) / 0.1) ** 2)) * step(abs(x), 0.62, 0.72); // riss på sidene
    return z;
  };
  const colour = (x, y) => {
    const m = mouth(x, y);
    if (m > 0.02) return tooth(x, y) ? [0.62, 0.52, 0.36] : [0.03, 0.02, 0.016];
    const near = min(...EYES.map(([ex, ey, r]) => hypot(x - ex, y - ey) / r));
    if (near < 0.98) return [0.03, 0.022, 0.016];
    if (near < 1.32) return [0.5, 0.43, 0.32]; // kritt rundt øynene
    const worn = 0.75 + 0.5 * exp(-((x / 0.2) ** 2)) * step(y, -0.35, 0.1);
    const stripe = abs(x) > 0.6 && ((abs(x) * 5 + y * 1.4 + 20) % 1) > 0.36 && ((abs(x) * 5 + y * 1.4 + 20) % 1) < 0.64 ? 0.35 : 1;
    return [0.3, 0.18, 0.105].map((c) => c * worn * stripe);
  };
  const put = (p, tint, kind) => { lists.position.push(...p); lists.tint.push(...tint); lists.kind.push(...kind); };
  const at = (i, j) => { const y = -1 + (2 * j) / UP; const x = wide(y) * (-1 + (2 * i) / ACROSS); return [x, y]; };
  const index = [];
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) { const [x, y] = at(i, j); put([x, y, height(x, y)], colour(x, y), [0, x, y]); }
  const n = ACROSS + 1;
  for (let j = 0; j < UP; j++) for (let i = 0; i < ACROSS; i++) { const a = j * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  // Bladene stikker ut fra kanten, i to rader. Den bakerste er lengst.
  for (let k = 0; k < 34; k++) {
    const row = k % 2;
    const a = -0.42 + ((k + 0.5) / 34) * (PI + 0.84);
    const long = (row ? 1.3 : 0.75) * (0.75 + 0.5 * roll(k + 3)) * (0.7 + 0.42 * max(0, sin(a)));
    const [cx, cy] = [cos(a), sin(a)];
    const foot = [cx * 0.9, cy * 0.94, -0.02 - 0.1 * row];
    const lean = 0.4 * (roll(k * 7) - 0.5);
    const tone = row ? [0.22, 0.19, 0.1] : [0.31, 0.25, 0.135];
    const base = lists.position.length / 3;
    const parts = 5;
    for (let s = 0; s <= parts; s++) {
      const t = s / parts;
      const w = 0.1 * sin(PI * min(1, 0.18 + 0.82 * t)) + 0.004;
      const [dx, dy] = [cx - lean * cy * t, cy + lean * cx * t];
      const out = long * t;
      const p = [foot[0] + dx * out, foot[1] + dy * out - 0.22 * long * t * t * abs(cx), foot[2] - 0.34 * long * t * t];
      for (const side of [-1, 0, 1]) put([p[0] - dy * w * side, p[1] + dx * w * side, p[2] - (side ? 0.035 : 0)], tone.map((c) => c * (0.7 + 0.5 * t) * (side ? 1 : 0.65)), [1, t, k]);
      if (s) for (const o of [0, 1]) { const q = base + (s - 1) * 3 + o; index.push(q, q + 3, q + 4, q, q + 4, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry().setIndex(index);
  for (const [name, list] of Object.entries(lists)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.computeVertexNormals();
  return g;
}

const material = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { ...air, uNoise: shared.uNoise, uFine: shared.uFine, uEyes: { value: EYES.map((e) => V(...e)) } },
  vertexShader: /* glsl */`
    attribute vec3 tint, kind; attribute float wake; uniform float uTime; varying float vWake; varying vec3 vN, vP, vTint, vKind, vAt;
    void main() {
      vec3 p = position;
      if (kind.x > 0.5) p += kind.y * kind.y * 0.05 * vec3(sin(uTime * 2.3 + kind.z * 1.7), 0.0, cos(uTime * 1.9 + kind.z * 2.3));
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vP = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vTint = tint; vKind = kind; vAt = position; vWake = wake;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uFine; uniform vec3 uEyes[3]; varying float vWake; varying vec3 vN, vP, vTint, vKind, vAt;
    ${DUSTY}
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
      float glow = 0.0, lid = 0.0;
      if (vKind.x < 0.5) {
        for (int i = 0; i < 3; i++) {
          float d = distance(vAt.xy, uEyes[i].xy) / uEyes[i].z;
          if (!gl_FrontFacing && d < 0.85) discard; // innenfra ser du ut gjennom øynene
          // Lokket går ned over øyet når masken døser. Det i panna er helt igjen.
          float open = i == 2 ? vWake : 0.36 + 0.64 * vWake;
          float over = smoothstep(open - 0.06, open + 0.06, abs(vAt.y - uEyes[i].y) / uEyes[i].z / 0.9) * smoothstep(0.98, 0.9, d);
          lid = max(lid, over);
          glow += (1.0 - over) * (smoothstep(0.5, 0.34, d) + 0.16 * smoothstep(0.95, 0.3, d)) * (0.5 + 0.7 * vWake);
        }
      }
      if (!gl_FrontFacing) n = -n;
      vec3 c = vTint;
      c = mix(c, vec3(0.17, 0.1, 0.055), lid);
      float shine = 0.0;
      if (vKind.x < 0.5) {
        float grain = texture2D(uNoise, vec2(vAt.x * 1.9 + 0.06 * sin(vAt.y * 5.0), vAt.y * 0.16)).g;
        float spots = texture2D(uNoise, vAt.xy * 0.6).r;
        c *= 0.5 + 0.9 * grain + 0.5 * (spots - 0.4);
        shine = 0.12 * grain;
        if (!gl_FrontFacing) c = vec3(0.09, 0.055, 0.032) * (0.5 + grain);
      } else c *= 0.75 + 0.5 * texture2D(uNoise, vec2(vKind.y * 0.4, vKind.z * 0.13)).g;
      vec3 lit = c * (lightOn(n) + firesOn(vP, n));
      lit += shine * uSunny * pow(max(dot(reflect(-v, n), uWay), 0.0), 14.0);
      float dim = 0.82 + 0.18 * sin(uTime * 2.1 + vP.x);
      lit += glow * dim * vec3(1.0, 0.86, 0.52) * 1.35 * float(gl_FrontFacing);
      gl_FragColor = vec4(tone(throughAir(lit, vP)), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Bladene rundt håndleddene dine når du har masken på.
function cuff() {
  const g = carved();
  const kind = g.attributes.kind;
  const index = [...g.index.array].filter((v, i, all) => kind.getX(all[i - (i % 3)]) > 0.5);
  g.setIndex(index);
  return g;
}

// Hvor langt fram snuten går, i figurens egne mål.
const muzzles = new WeakMap();
function muzzle(figure, eyes) {
  if (muzzles.has(figure)) return muzzles.get(figure);
  let far = -9;
  for (const { name, userData, geometry: { attributes: { position } } } of figure.meshes) {
    if (userData.pynt || / ?strek$/.test(name)) continue;
    for (let i = 0; i < position.count; i++) if (abs(position.getX(i)) < 0.07 && abs(position.getY(i) - eyes.y + 0.1) < 0.09) far = max(far, position.getZ(i));
  }
  muzzles.set(figure, far);
  return far;
}

// --- Sporene ---

const [TRACKS, LASTS, STRIDE] = [220, 11, 0.75]; // så mange avtrykk, så mange sekunder synes de, og så langt er det mellom dem
const NEARBY = 34;

export class Tracks {
  // floor(x, z, h) er høyden på det man går på.
  constructor(group, floor) {
    Object.assign(this, { floor, list: [], last: new Map() });
    const g = new THREE.PlaneGeometry(0.52, 0.52).rotateX(-PI / 2);
    g.setAttribute('fade', this.fade = new THREE.InstancedBufferAttribute(new Float32Array(TRACKS), 1).setUsage(THREE.DynamicDrawUsage));
    this.map = picture();
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uMap: { value: this.map } },
      vertexShader: 'attribute float fade; varying vec2 vUv; varying float vFade; void main() { vUv = uv; vFade = fade; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vFade;
        void main() {
          float a = texture2D(uMap, vec2(vUv.x * 0.5, vUv.y)).a, soft = texture2D(uMap, vec2(vUv.x * 0.5, vUv.y), 4.0).a;
          gl_FragColor = vec4(mix(vec3(0.1, 0.05, 0.02), vec3(1.0, 0.86, 0.42), a), max(a, 0.8 * soft * smoothstep(0.7, 0.4, length(vUv - 0.5))) * vFade);
          #include <colorspace_fragment>
        }`,
    }), TRACKS);
    Object.assign(this.mesh, { frustumCulled: false, visible: false, count: 0, renderOrder: 2 });
    group.add(this.mesh);
  }

  // runners er de som løper: { id, x, z, h, air }. Sporene settes hele tiden, så de er der når du får masken. shown er om du ser dem.
  update(delta, runners, shown, eye) {
    for (const t of this.list) t.age += delta;
    while (this.list.length && this.list[0].age > LASTS) this.list.shift();
    const here = new Set();
    for (const { id, x, z, h, air } of runners) {
      here.add(id);
      const was = this.last.get(id);
      if (!was) { this.last.set(id, { x, z, side: 1 }); continue; }
      const [dx, dz] = [x - was.x, z - was.z];
      const far = hypot(dx, dz);
      if (far < STRIDE) continue;
      const side = -was.side;
      this.last.set(id, { x, z, side });
      if (air || far > 3) continue;
      const way = Math.atan2(dx, dz);
      const [px, pz] = [x + side * 0.2 * cos(way), z - side * 0.2 * sin(way)];
      const y = this.floor(px, pz, h);
      if (abs(y - h) > 0.5 || y < 0.03) continue; // i lufta, eller i vann
      const slope = (ax, az) => THREE.MathUtils.clamp((this.floor(px + ax, pz + az, h) - this.floor(px - ax, pz - az, h)) / 0.3, -1, 1);
      const up = V(-slope(0.15, 0), 1, -slope(0, 0.15)).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), way + PI));
      this.list.push({ at: V(px, y + 0.025, pz), turn, side, age: 0 });
      if (this.list.length > TRACKS) this.list.shift();
    }
    for (const id of this.last.keys()) if (!here.has(id)) this.last.delete(id);
    let n = 0;
    if (shown) for (const t of this.list) {
      if (t.at.distanceTo(eye) > NEARBY) continue;
      this.mesh.setMatrixAt(n, spare.m.compose(t.at, t.turn, spare.s.set(t.side, 1, 1)));
      this.fade.setX(n++, 0.9 * (1 - step(t.age, LASTS * 0.35, LASTS)));
    }
    Object.assign(this.mesh, { count: n, visible: n > 0 });
    this.mesh.instanceMatrix.needsUpdate = this.fade.needsUpdate = true;
  }

  clear() { this.list.length = 0; this.last.clear(); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.map.dispose(); }
}

const spare = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), p: V(), p2: V(), s: V(), s2: V(), e: new THREE.Euler() };

export class Masks {
  constructor(group) {
    Object.assign(this, { group, worn: new Map(), loose: [], time: 0, rest: null, from: null, mine: null });
    const make = (g, n) => { const m = new THREE.InstancedMesh(g, this.paint, n); g.setAttribute('wake', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1).setUsage(THREE.DynamicDrawUsage)); m.frustumCulled = false; m.count = 0; m.visible = false; group.add(m); return m; };
    this.paint = material();
    this.mesh = make(carved(), MOST);
    this.make = make;
  }

  // Der masken sitter på denne kroppen.
  seat(figure, out) {
    const skull = skullOf(figure);
    if (!skull) return false;
    const { bone, inverse, eyes, wide: half } = skull;
    bone.updateWorldMatrix(true, false);
    const size = half * 1.25;
    const back = eyes.z - 0.27 * size;
    // Snuten skal være bak masken, så den er dypere på dem som har en stor.
    const deep = THREE.MathUtils.clamp((muzzle(figure, eyes) - back) / 0.24, size, 2.2 * size);
    out.multiplyMatrices(bone.matrixWorld, inverse).multiply(spare.m.compose(spare.p.set(0, eyes.y - 0.1 * size, back), spare.q.identity(), spare.s.set(size, size, deep)));
    return true;
  }

  // De neste maskene som settes på, kommer herfra.
  comes(from, many = 1) { this.from = from.clone(); this.many = many; }

  // Den faller av i vannet og flyter en stund.
  drop(at) { this.loose.push({ at: V(at.x, 0.03, at.z), age: 0, turn: Math.random() * 6 }); }

  // Den kommer mot deg og legger seg over ansiktet ditt. Du ser ut gjennom øynene et øyeblikk, og så kjenner du den ikke mer.
  onto(from) { this.mine = { from: from.clone(), age: 0 }; }

  // wearers er alle andre med maske: { id, figure, wake }, der wake er hvor våken den er, fra 0 til 1. eye er hodet ditt, og hands hendene dine når de skal ha blader på seg.
  update(delta, wearers, { head, look, hands = [] }) {
    this.time += delta;
    const { mesh, worn } = this;
    let n = 0;
    const wakes = mesh.geometry.attributes.wake;
    const put = (m, wake = 1) => { if (n < MOST) { wakes.setX(n, wake); mesh.setMatrixAt(n++, m); } };
    const seen = new Set();
    for (const { id, figure, wake = 1 } of wearers) {
      seen.add(id);
      let w = worn.get(id);
      if (!w) { worn.set(id, w = { wake: 0, from: this.from, age: this.from ? 0 : FLIES, at: new THREE.Matrix4() }); if (!(--this.many > 0)) this.from = null; }
      w.age += delta;
      w.wake += (wake - w.wake) * Math.min(1, 6 * delta);
      if (!this.seat(figure, w.at)) continue;
      spare.p.setFromMatrixPosition(w.at);
      if (spare.p.distanceTo(head) > SEEN) continue;
      if (w.age < FLIES) this.flight(w.from, w.at, w.age / FLIES);
      put(w.at, w.wake);
    }
    for (const id of worn.keys()) if (!seen.has(id)) worn.delete(id);
    if (this.rest && this.rest.at.distanceTo(head) < SEEN) put(spare.m.compose(this.rest.at, spare.q.setFromEuler(spare.e.set(-0.12, this.rest.turn, 0.05 * sin(this.time * 0.9))), spare.s.setScalar(this.rest.size)), this.rest.at.distanceTo(head) < 5 ? 1 : 0.25);
    for (const l of this.loose) {
      l.age += delta;
      const sink = step(l.age, FLOATS - 1.5, FLOATS);
      put(spare.m.compose(spare.p.copy(l.at).add(spare.p2.set(0, 0.025 * sin(l.age * 2.2) - 0.4 * sink, 0)), spare.q.setFromEuler(spare.e.set(-PI / 2 + 0.12 * sin(l.age * 1.7), 0, l.turn + 0.2 * l.age, 'YXZ')), spare.s.setScalar(0.2)));
    }
    this.loose = this.loose.filter((l) => l.age < FLOATS);
    if (this.mine) {
      const m = this.mine;
      m.age += delta;
      const [t, off] = [step(m.age, 0, 0.4), step(m.age, 0.75, 1.1)];
      // Den er vendt samme vei som deg, så du ser innsiden.
      spare.q.setFromUnitVectors(V(0, 0, 1), V(look.x, 0, look.z).normalize());
      const goal = spare.p2.copy(head).addScaledVector(look, 0.1 + 0.02 * t);
      goal.y -= 0.02;
      put(spare.m.compose(spare.p.lerpVectors(m.from, goal, t), spare.q, spare.s.setScalar(0.17 + 0.5 * off)));
      if (m.age > 1.1) this.mine = null;
    }
    this.show(mesh, n);
    if (hands.length && !this.cuffs) this.cuffs = this.make(cuff(), 2);
    if (this.cuffs) {
      hands.forEach((h, i) => {
        spare.q.setFromUnitVectors(V(0, 0, 1), spare.p2.copy(h.direction ?? V(0, 0, -1)).normalize());
        this.cuffs.setMatrixAt(i, spare.m.compose(spare.p.copy(h.position).addScaledVector(spare.p2, -0.09), spare.q, spare.s.setScalar(0.055)));
      });
      this.show(this.cuffs, hands.length);
    }
  }

  // Fra ett ansikt til det neste, i en bue og med en hel runde.
  flight(from, at, t) {
    at.decompose(spare.p, spare.q, spare.s);
    const k = t * t * (3 - 2 * t);
    spare.p.lerpVectors(from, spare.p2.copy(spare.p), k).y += 0.5 * sin(PI * k);
    spare.q.multiply(spare.q2.setFromEuler(spare.e.set(0, 2 * PI * k, 0)));
    at.compose(spare.p, spare.q, spare.s);
  }

  show(mesh, n) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.wake.needsUpdate = true; }

  dispose() {
    for (const m of [this.mesh, this.cuffs]) { if (!m) continue; m.removeFromParent(); m.geometry.dispose(); m.dispose(); }
    this.paint.dispose();
  }
}
