// Det du ser når noe treffer: lyset som henger etter bladet, merket der det traff, ringen når du parerer, og gnistene fra en rasende boss.
// Alt er korte lysglimt som toner ut, og bare det som skjer akkurat nå, tegnes: ett kall for sporet og ett for alle merkene.
import * as THREE from 'three';

const TRAIL = 0.19;    // så lenge henger lyset etter bladet, i sekunder
const KEPT = 20;       // så mange steder bladet har vært, huskes
const FINE = 3;        // og så mange biter mellom hvert av dem, så buen er rund
const MARKS = 14;      // så mange merker kan lyse samtidig

// form: 0 er et kutt, 1 er en ring med stråler, 2 er en stjerne, 3 er et matt støt som ikke bet på, 4 er en lang, skarp strek med stjerne og en tynn ring, og 5 er en ring på bakken.
const LOOKS = {
  treff: { form: 0, size: 0.62, last: 0.2, tint: [0.45, 0.8, 1] },
  hardt: { form: 0, size: 0.95, last: 0.26, tint: [0.6, 0.88, 1] },
  svakt: { form: 2, size: 1.5, last: 0.42, tint: [1, 0.66, 0.2] },
  parert: { form: 1, size: 1.25, last: 0.4, tint: [0.75, 0.9, 1] },
  blokkert: { form: 3, size: 0.6, last: 0.22, tint: [0.6, 0.75, 1] },
  matt: { form: 3, size: 0.5, last: 0.2, tint: [1, 0.72, 0.4] },
  lett: { form: 0, size: 0.55, last: 0.16, tint: [0.45, 0.8, 1] },
  tungt: { form: 4, size: 1.3, last: 0.24, tint: [0.3, 0.52, 0.7] },
  perfekt: { form: 4, size: 1.6, last: 0.32, tint: [0.8, 0.52, 0.18] },
  sandring: { form: 5, size: 3.8, last: 0.6, tint: [0.95, 0.7, 0.42] },   // ligger flatt på bakken
  slått: { form: 2, size: 1, last: 0.34, tint: [1, 0.86, 0.6] },   // våpenet som ryker ut av hånden
  brøl: { form: 1, size: 5, last: 0.8, tint: [1, 0.2, 0.06] },
  falt: { form: 1, size: 6.5, last: 1.1, tint: [1, 0.7, 0.28] },
};

const [a, b] = Array.from({ length: 2 }, () => new THREE.Vector3());

// En myk kurve gjennom fire punkter. ages er når bladet var der, så kurven ikke slår krøll når bildene kommer ujevnt.
function curve(p, q, r, s, t, out, ages) {
  const step = ages[2] - ages[1];
  const [before, after] = [step / Math.max(1e-4, ages[2] - ages[0]), step / Math.max(1e-4, ages[3] - ages[1])];
  const [t2, t3] = [t * t, t * t * t];
  for (const k of ['x', 'y', 'z']) out[k] = (2 * t3 - 3 * t2 + 1) * q[k] + (t3 - 2 * t2 + t) * (r[k] - p[k]) * before + (3 * t2 - 2 * t3) * r[k] + (t3 - t2) * (s[k] - q[k]) * after;
  return out;
}

// Lyset etter bladet.
class Trail {
  constructor(scene) {
    this.past = [];
    const rows = (KEPT - 1) * FINE + 1;
    const g = this.shape = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('at', new THREE.BufferAttribute(new Float32Array(rows * 4), 2).setUsage(THREE.DynamicDrawUsage)); // hvor langt ut på bladet, og hvor ferskt
    const index = [];
    for (let i = 0; i < rows - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Vector3(0.25, 0.62, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 at; varying vec2 vAt; void main() { vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform vec3 uTint; varying vec2 vAt;
        float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
        // Tynne streker som følger buen, som strøkene i en tegnefilm. De er lengst ytterst og løser seg opp bakfra.
        float lines(float n) { float x = vAt.x * n, i = floor(x), f = fract(x); return smoothstep(0.0, 0.35, f) * smoothstep(1.0, 0.65, f) * smoothstep(0.0, 0.25, vAt.y - 0.85 * hash(i + n)); }
        void main() {
          float fresh = clamp(vAt.y, 0.0, 1.0), out_ = vAt.x;
          // Buen er smal bakerst og bred ved bladet, så den ser ut som en sigd.
          float in_ = mix(0.93, 0.3, smoothstep(0.0, 0.9, fresh));
          float shape = smoothstep(in_, in_ + 0.22, out_) * smoothstep(1.0, 0.985, out_);
          float edge = smoothstep(0.9, 0.975, out_) * smoothstep(1.0, 0.985, out_);
          float strokes = 0.35 + 0.65 * max(lines(9.0), lines(21.0));
          vec3 steel = mix(uTint, vec3(0.85, 0.95, 1.0), 0.45 + 0.4 * fresh);
          vec3 c = steel * shape * strokes * 0.42 * fresh + vec3(1.0) * edge * pow(fresh, 1.3) * 0.75;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }

  // on er sant mens du svinger. force er hvor hardt.
  update(delta, on, from, end, force = 1) {
    const { past, shape } = this;
    for (const p of past) p.age += delta;
    while (past.length && past[past.length - 1].age > TRAIL) past.pop();
    // Et langt hopp er ikke et sving, men et nytt sted.
    if (past.length && end && past[0].end.distanceTo(end) > 1.6) past.length = 0;
    if (from && end && (on || past.length)) past.unshift({ from: from.clone(), end: end.clone(), age: 0, much: on ? Math.min(1, 0.55 + 0.3 * force) : 0 });
    past.length = Math.min(past.length, KEPT);
    this.mesh.visible = past.length > 1 && past.some((p) => p.much > 0);
    if (!this.mesh.visible) { if (!on) past.length = 0; return; }
    const { position, at } = shape.attributes;
    let n = 0;
    const put = (i, t) => {
      const four = [i - 1, i, i + 1, i + 2].map((k) => past[Math.min(past.length - 1, Math.max(0, k))]);
      const fresh = THREE.MathUtils.lerp(four[1].much * (1 - four[1].age / TRAIL), four[2].much * (1 - four[2].age / TRAIL), t);
      const ages = four.map((p) => p.age);
      curve(...four.map((p) => p.from), t, a, ages);
      curve(...four.map((p) => p.end), t, b, ages);
      position.setXYZ(2 * n, a.x, a.y, a.z);
      position.setXYZ(2 * n + 1, b.x, b.y, b.z);
      at.setXY(2 * n, 0, fresh);
      at.setXY(2 * n + 1, 1, fresh);
      n++;
    };
    for (let i = 0; i < past.length - 1; i++) for (let k = 0; k < FINE; k++) put(i, k / FINE);
    put(past.length - 2, 1);
    shape.setDrawRange(0, (n - 1) * 6);
    position.needsUpdate = at.needsUpdate = true;
  }
}

export class Marks {
  constructor(scene) {
    this.trail = new Trail(scene);
    this.live = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const own = (size) => new THREE.InstancedBufferAttribute(new Float32Array(MARKS * size), size).setUsage(THREE.DynamicDrawUsage);
    this.data = { place: own(4), way: own(4), tint: own(4) }; // sted og størrelse, retning og form, farge og alder
    for (const [name, o] of Object.entries(this.data)) g.setAttribute(name, o);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 place, way, tint; varying vec2 vAt; varying vec4 vTint; varying float vForm, vSeed;
        void main() {
          vAt = position.xy; vTint = tint; vForm = way.w; vSeed = fract(place.x * 7.3 + place.z * 3.1);
          vec4 at = viewMatrix * vec4(place.xyz, 1.0);
          float wide = min(place.w, 0.62 * length(at.xyz)); // aldri så stort at det fyller hele synet
          // Kuttet ligger langs veien bladet gikk, slik du ser den.
          vec2 along = (viewMatrix * vec4(way.xyz, 0.0)).xy;
          along = length(along) > 0.05 ? normalize(along) : vec2(1.0, 0.0);
          at.xy += (along * position.x + vec2(-along.y, along.x) * position.y) * wide;
          at.xyz *= 1.0 - min(0.35, 0.3 / max(0.4, length(at.xyz))); // litt foran huden
          if (way.w > 4.5) at = viewMatrix * vec4(place.xyz + vec3(position.x, 0.0, position.y) * place.w, 1.0);
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vAt; varying vec4 vTint; varying float vForm, vSeed;
        float rays(float w, float n) { return pow(abs(sin(w * n + vSeed * 6.28)), 9.0); }
        void main() {
          float t = vTint.w, r = length(vAt), w = atan(vAt.y, vAt.x), left = 1.0 - t, light = 0.0, white = 0.0;
          float quick = 1.0 - pow(left, 3.0); // fort ut, og så rolig
          if (vForm < 0.5) {
            float wide = 0.15 * left * (1.0 - vAt.x * vAt.x);
            float span = smoothstep(1.0, 0.7, abs(vAt.x) / (0.35 + 0.65 * quick));
            light = smoothstep(wide * 2.6 + 0.01, 0.0, abs(vAt.y - 0.12 + 0.34 * vAt.x * vAt.x)) * span;
            white = smoothstep(wide + 0.004, 0.0, abs(vAt.y - 0.12 + 0.34 * vAt.x * vAt.x)) * span;
            light += exp(-r * 6.0) * 0.6;
          } else if (vForm < 1.5) {
            float at = 0.1 + 0.85 * quick, thick = 0.015 + 0.10 * left;
            light = smoothstep(thick, 0.0, abs(r - at)) * 0.6 + rays(w, 5.0) * smoothstep(at, at * 0.4, r) * smoothstep(0.02, 0.2, r) * left * 0.35;
            white = exp(-r * 13.0) * left;
          } else if (vForm < 2.5) {
            float ray = max(rays(w, 3.0), 0.7 * rays(w + 0.7, 2.0));
            light = ray * smoothstep(0.25 + 0.7 * quick, 0.05, r) + exp(-r * 7.0) + smoothstep(0.09 * left, 0.0, abs(r - 0.9 * quick)) * 0.5;
            white = exp(-r * 14.0) + ray * smoothstep(0.3, 0.0, r) * 0.45;
          } else if (vForm > 4.5) {
            float at = 0.15 + 0.8 * quick, rough = 0.035 * sin(w * 9.0 + vSeed * 6.0) * sin(w * 5.0 + 1.0);
            light = smoothstep(0.05 + 0.13 * left, 0.0, abs(r - at + rough)) * (0.75 + 0.25 * sin(w * 23.0 + vSeed * 9.0));
          } else if (vForm > 3.5) {
            // Streken er nålespiss i endene og går tvers gjennom kroppen.
            float span = 0.45 + 0.55 * quick, thin = 0.055 * left * max(0.0, 1.0 - abs(vAt.x) / span);
            white = smoothstep(thin + 0.006, 0.0, abs(vAt.y)) * step(abs(vAt.x), span);
            light = smoothstep(thin * 3.5 + 0.01, 0.0, abs(vAt.y)) * step(abs(vAt.x), span) * 0.8;
            light += rays(w, 2.0) * smoothstep(0.34, 0.0, r) * 0.7 + exp(-r * 11.0) * 0.5;
            white = white * 0.8 + exp(-r * 24.0) * 0.7;
            light += smoothstep(0.035, 0.0, abs(r - 0.15 - 0.55 * quick)) * 0.25 * left;
          } else {
            light = exp(-r * 6.0) * 0.7 + rays(w, 4.0) * smoothstep(0.5 * quick + 0.1, 0.0, r) * 0.6;
            white = exp(-r * 14.0);
          }
          gl_FragColor = vec4((vTint.rgb * light + vec3(white)) * left * smoothstep(1.0, 0.86, r), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
  }

  // Et merke der noe skjedde. way er veien bladet gikk.
  mark(kind, at, { way = null, big = 1 } = {}) {
    const how = LOOKS[kind];
    this.live.push({ ...how, size: how.size * big, at: at.clone(), way: way ? way.clone() : new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), age: 0 });
    if (this.live.length > MARKS) this.live.shift();
  }

  // Skinnet på våpenet som ligger der og kan tas. pulse går rolig fra 0 til 1.
  gleam(at, pulse) { this.still ??= []; this.still.push([at, pulse]); }

  update(delta) {
    const { place, way, tint } = this.data;
    this.live = this.live.filter((m) => (m.age += delta) < m.last);
    let n = 0;
    for (const m of this.live) {
      place.setXYZW(n, m.at.x, m.at.y, m.at.z, 0.5 * m.size);
      way.setXYZW(n, m.way.x, m.way.y, m.way.z, m.form);
      tint.setXYZW(n++, ...m.tint, m.age / m.last);
    }
    for (const [at, pulse] of this.still ?? []) {
      if (n >= MARKS) break;
      place.setXYZW(n, at.x, at.y + 0.05, at.z, 0.32);
      way.setXYZW(n, 1, 0, 0, 2);
      tint.setXYZW(n++, 0.55, 0.42, 0.22, 0.72 - 0.3 * pulse);
    }
    this.still = null;
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const o of Object.values(this.data)) o.needsUpdate = true;
  }

  clear() { this.live.length = 0; this.trail.past.length = 0; this.trail.mesh.visible = this.mesh.visible = false; }
}

// Veien bladet går akkurat nå, der det traff.
export function wayOf(sword, last, out = new THREE.Vector3()) {
  if (!last || !sword.end) return out.set(1, -0.3, 0);
  out.copy(sword.end).sub(last);
  return out.lengthSq() < 1e-6 ? out.set(1, -0.3, 0) : out.normalize();
}
