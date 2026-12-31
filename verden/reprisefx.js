// Effektene i reprisene: penselbuen etter bladet, støv, stråler, gullblader og glør, og titlene som er tegnet i 2D.
// Reprisene tegnes bilde for bilde på mobil og PC, aldri i brillene. Derfor er gjennomsiktige lag i orden her, men ikke ellers i spillet.
// Alt er regnet ut fra t, som er filmtiden i sekunder. Samme t gir alltid samme bilde, også når man spoler. Ingen tilfeldige tall og ingen klokke.
import * as THREE from 'three';

const V = (...a) => new THREE.Vector3(...a);
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const TAU = Math.PI * 2;
const lin = (hex) => new THREE.Color(hex);

// Fargene på krukkene: gull, brent leire og blekk, og turkis fra apen.
export const PAINT = { white: '#fff8e2', gold: '#ffc94d', amber: '#ee8f1c', clay: '#b9431d', ink: '#1d0f0b', cream: '#ffeec4', sea: '#38dccb', deep: '#0f6f78' };

// Et fast tall mellom 0 og 1 for hvert nummer.
const hash = (n, k = 0) => {
  let h = (Math.imul(n | 0, 374761393) + Math.imul(k | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const out3 = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
// Smeller inn med litt for mye fart og legger seg til ro. 0 før, 1 etterpå.
const back = (x, over = 1.9) => { const k = clamp(x, 0, 1) - 1; return 1 + (over + 1) * k ** 3 + over * k ** 2; };

// Sky og penselhår i ett bilde som kan gjentas i alle retninger. r og g er to skyer, b er rygger, a er fine korn.
let clouds = null;
function noise() {
  if (clouds) return clouds;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const layer = (x, y, cells, seed) => {
    const [fx, fy] = [(x / size) * cells, (y / size) * cells];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const [ax, ay] = [fx - ix, fy - iy].map((f) => f * f * f * (f * (f * 6 - 15) + 10));
    const at = (i, j) => hash(((i + cells) % cells) + ((j + cells) % cells) * cells, seed);
    return lerp(lerp(at(ix, iy), at(ix + 1, iy), ax), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), ax), ay);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let [a, b, c, all] = [0, 0, 0, 0];
    for (let o = 0; o < 6; o++) {
      const much = 0.55 ** o;
      const n = layer(x, y, 4 << o, 11 + o);
      a += much * n; b += much * layer(x, y, 4 << o, 41 + o); c += much * (1 - Math.abs(2 * n - 1)); all += much;
    }
    const wide = (v) => clamp((v / all - 0.5) * 1.9 + 0.5, 0, 1) * 255;
    data.set([wide(a), wide(b), wide(c), layer(x, y, 128, 91) * 255], (y * size + x) * 4);
  }
  clouds = new THREE.DataTexture(data, size, size);
  Object.assign(clouds, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return clouds;
}

// Alle lagene blandes likt: fargen ganges med a, og body sier hvor mye den dekker det som er bak. 0 er rent lys, 1 er maling.
const material = (more) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  ...more,
  uniforms: { uNoise: { value: noise() }, uTime: { value: 0 }, uMuch: { value: 1 }, ...more.uniforms },
});
const PUT = /* glsl */`
  void put(vec3 colour, float a, float body) {
    gl_FragColor = vec4(max(colour, 0.0), 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * body);
  }`;
const SHADE = /* glsl */`uniform sampler2D uNoise; uniform float uTime, uMuch; ${PUT}`;

const free = (root) => { root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); };

// ---------------------------------------------------------------------------------------------------------------
// Penselbuen. from er der bladet begynner, to er spissen. Den eldste enden er spiss, og hårene i penselen skiller lag når malingen tar slutt.
const STEPS = 220;
const ACROSS = 10;
export class BladeTrail {
  constructor({ life = 0.35, wide = 0.8, over = 0.05, glow = 1, slow = 0.8, fast = 4 } = {}) {
    Object.assign(this, { life, wide, over, slow, fast, samples: [] });
    const g = new THREE.BufferGeometry();
    const n = (STEPS + 1) * (ACROSS + 1);
    this.position = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.stroke = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); // alder, på tvers, meter langs buen, fart
    g.setAttribute('position', this.position);
    g.setAttribute('stroke', this.stroke);
    const index = [];
    for (let i = 0; i < STEPS; i++) for (let j = 0; j < ACROSS; j++) {
      const a = i * (ACROSS + 1) + j; const b = a + ACROSS + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(index);
    this.root = new THREE.Mesh(g, material({
      uniforms: { uGold: { value: lin(PAINT.gold) }, uAmber: { value: lin(PAINT.amber) }, uSea: { value: lin(PAINT.sea) }, uDeep: { value: lin(PAINT.deep) }, uGlow: { value: glow } },
      vertexShader: 'attribute vec4 stroke; varying vec4 vS; void main() { vS = stroke; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform vec3 uGold, uAmber, uSea, uDeep; uniform float uGlow; varying vec4 vS;
        void main() {
          float age = vS.x, v = vS.y, s = vS.z; // v er 0 innerst og 1 ved spissen
          // Hårene: lange langs buen, fine på tvers. De ligger fast i lufta, så malingen ikke glir.
          float hair = texture2D(uNoise, vec2(s * 0.16, v * 0.9)).r * 0.55 + texture2D(uNoise, vec2(s * 0.09 + 0.4, v * 2.6)).g * 0.45;
          float blot = texture2D(uNoise, vec2(s * 0.5, v * 0.35 + 0.7)).b;
          float dry = smoothstep(0.12, 1.0, age) * 0.85 + (1.0 - v) * 0.30 * smoothstep(0.02, 0.4, age);
          float paint = smoothstep(dry - 0.16, dry + 0.12, hair * 0.8 + 0.22);
          float edge = smoothstep(0.0, 0.10 + 0.25 * age, v + 0.10 * (hair - 0.5)) * smoothstep(0.0, 0.035, 1.0 - v);
          float a = paint * edge * (1.0 - smoothstep(0.72, 1.0, age)) * vS.w;
          vec3 c = mix(uDeep, uSea, smoothstep(0.02, 0.14, v + 0.12 * (blot - 0.5)));
          c = mix(c, uAmber, smoothstep(0.13, 0.22, v + 0.34 * (hair - 0.5)));
          c = mix(c, uGold, smoothstep(0.30, 0.66, v + 0.5 * (hair - 0.5)));
          c = mix(c, uAmber * 0.55, 0.55 * smoothstep(0.58, 0.40, hair) * step(0.2, v)); // mørkere hår i strøket
          float hot = smoothstep(0.80, 0.94, v + 0.10 * (blot - 0.5)) * (1.0 - 0.75 * age);
          c = mix(c * (0.75 + 0.6 * hair), vec3(1.0, 0.95, 0.8), hot);
          c = mix(c, vec3(1.0, 0.97, 0.88), 0.7 * (1.0 - smoothstep(0.0, 0.10, age))); // nærmest bladet er den hvit
          put(c * (1.0 + 0.35 * uGlow * hot), a * uMuch, mix(0.86, 0.35, hot * uGlow));
        }`,
    }));
    this.root.frustumCulled = false;
    this.root.renderOrder = 20;
  }

  // Legges til én gang per bilde. Samme t to ganger bytter ut den gamle prøven.
  add(from, to, t) {
    const way = V().subVectors(to, from);
    const long = Math.max(way.length(), 1e-5);
    const one = { t, from: from.clone(), dir: way.divideScalar(long), long };
    const list = this.samples;
    let i = list.length;
    while (i > 0 && list[i - 1].t > t + 1e-6) i--;
    if (i > 0 && Math.abs(list[i - 1].t - t) < 1e-6) list[i - 1] = one; else list.splice(i, 0, one);
  }

  clear() { this.samples.length = 0; }

  // Bladet ved tiden t. Retningen glattes for seg, så buen blir rund også når det er langt mellom bildene.
  at(t, from, dir, list) {
    let i = 0;
    while (i < list.length - 2 && list[i + 1].t <= t) i++;
    const [p0, p1, p2, p3] = [list[Math.max(0, i - 1)], list[i], list[Math.min(list.length - 1, i + 1)], list[Math.min(list.length - 1, i + 2)]];
    const f = p2.t > p1.t ? clamp((t - p1.t) / (p2.t - p1.t), 0, 1) : 0;
    const k = [-0.5 * f + f * f - 0.5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, 0.5 * f + 2 * f * f - 1.5 * f ** 3, -0.5 * f * f + 0.5 * f ** 3];
    const mix = (to, key) => to.set(0, 0, 0).addScaledVector(p0[key], k[0]).addScaledVector(p1[key], k[1]).addScaledVector(p2[key], k[2]).addScaledVector(p3[key], k[3]);
    mix(from, 'from'); mix(dir, 'dir').normalize();
    return lerp(p1.long, p2.long, f);
  }

  update(t, much = 1) {
    const list = this.samples.filter((s) => s.t <= t + 1e-6); // det som kommer senere, skal ikke påvirke bildet når man spoler
    const m = this.root.material;
    m.uniforms.uTime.value = t; m.uniforms.uMuch.value = much;
    const last = list.length ? Math.min(t, list.at(-1).t) : 0;
    const first = list.length ? Math.max(t - this.life, list[0].t) : 0;
    this.root.visible = list.length > 1 && last - first > 1e-4;
    if (!this.root.visible) return this;
    // Meterne telles fra den første prøven, ellers glir hårene i penselen.
    const [from, dir, tip, was, at] = [V(), V(), V(), V(), V()];
    let far = 0;
    for (let i = 1; i < list.length && list[i].t <= first; i++) far += was.copy(list[i - 1].from).addScaledVector(list[i - 1].dir, list[i - 1].long).distanceTo(at.copy(list[i].from).addScaledVector(list[i].dir, list[i].long));
    const dt = (last - first) / STEPS;
    this.at(first, from, dir, list);
    for (let i = 0; i <= STEPS; i++) {
      const when = first + dt * i;
      const long = this.at(when, from, dir, list);
      tip.copy(from).addScaledVector(dir, long * (1 + this.over));
      const step = i ? tip.distanceTo(was) : 0;
      far += step;
      was.copy(tip);
      const h = 0.012;
      const long2 = this.at(Math.max(list[0].t, when - h), from, dir, list);
      const speed = at.copy(from).addScaledVector(dir, long2 * (1 + this.over)).distanceTo(tip) / h;
      this.at(when, from, dir, list);
      const age = (t - when) / this.life;
      const start = clamp((t - first) / this.life, 0.02, 1);
      // Bred like bak bladet, og smal der strøket begynte.
      const swell = (1 - clamp(age / start, 0, 1) ** 1.7) * (0.9 + 0.1 * smooth(age, 0, 0.2));
      const go = smooth(speed, this.slow, this.fast);
      const wide = this.wide * swell * (0.35 + 0.65 * go);
      const inner = long * (1 + this.over) * (1 - wide);
      for (let j = 0; j <= ACROSS; j++) {
        const v = j / ACROSS;
        const n = i * (ACROSS + 1) + j;
        at.copy(from).addScaledVector(dir, lerp(inner, long * (1 + this.over), v));
        this.position.setXYZ(n, at.x, at.y, at.z);
        this.stroke.setXYZW(n, age, v, far, go);
      }
    }
    this.position.needsUpdate = true; this.stroke.needsUpdate = true;
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Streken rundt halsen. root henges på halsknokkelen, med y langs halsen. Den tegner seg rundt, glimter én gang og blir stående svakt.
export class CutLine {
  constructor({ cut = 0, wide = 0.07, deep = wide, tilt = 0.22, turn = 0, delay = 0.15, thick = 0.006, rest = 0.42 } = {}) {
    Object.assign(this, { cut, delay, rest });
    this.root = new THREE.Group();
    const tall = thick * 14;
    const ring = new THREE.CylinderGeometry(1, 1, tall, 72, 1, true);
    this.ring = new THREE.Mesh(ring, material({
      uniforms: { uRound: { value: 0 }, uHead: { value: 0 }, uGold: { value: lin(PAINT.gold) } },
      vertexShader: 'varying vec2 vUv; varying float vFace; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); vFace = dot(n, normalize(-p.xyz)); gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform float uRound, uHead; uniform vec3 uGold; varying vec2 vUv; varying float vFace;
        void main() {
          float y = (vUv.y - 0.5) * 14.0 + 0.7 * (texture2D(uNoise, vec2(vUv.x * 1.0, 0.3)).r - 0.5);
          float on = 1.0 - smoothstep(uRound - 0.015, uRound + 0.005, vUv.x);
          float head = uHead * exp(-pow((vUv.x - uRound) * 11.0, 2.0));
          float line = exp(-y * y * 3.0), halo = exp(-abs(y) * 0.85) * smoothstep(7.0, 4.0, abs(y));
          float a = on * (line + 0.42 * halo) + head * halo * 1.2;
          put(mix(uGold, vec3(1.0, 0.97, 0.86), clamp(line + head, 0.0, 1.0)), clamp(a, 0.0, 1.0) * uMuch * smoothstep(-0.05, 0.25, vFace), 0.25);
        }`,
    }));
    this.ring.scale.set(wide, 1, deep);
    this.ring.rotation.set(tilt * 0.6, turn, tilt, 'ZXY');
    // Et lite firkantet stjerneglimt der streken møtes. Det vender seg mot kameraet selv.
    this.glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material({
      depthTest: false,
      uniforms: { uSize: { value: thick * 60 }, uGold: { value: lin(PAINT.gold) } },
      vertexShader: 'uniform float uSize; varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform vec3 uGold; varying vec2 vAt;
        void main() {
          vec2 q = abs(vAt); float r = length(vAt);
          float star = max(exp(-q.y * 38.0) * pow(max(0.0, 1.0 - q.x), 2.5), exp(-q.x * 38.0) * pow(max(0.0, 1.0 - q.y), 2.5));
          float a = clamp(star + exp(-r * 13.0) * 0.8, 0.0, 1.0) * smoothstep(1.0, 0.7, r);
          put(mix(uGold, vec3(1.0, 0.98, 0.9), star), a * uMuch, 0.2);
        }`,
    }));
    this.glint.position.set(0, 0, 0);
    this.root.add(this.ring, this.glint);
    this.glint.renderOrder = 22; this.ring.renderOrder = 21;
    for (const m of [this.ring, this.glint]) m.frustumCulled = false;
    this.away = wide * 1.05;
  }

  // camera trengs bare for å legge glimtet på den siden av halsen vi ser.
  update(t, { camera = null, much = 1 } = {}) {
    const s = t - this.cut - this.delay;
    this.root.visible = s > 0 && much > 0;
    if (!this.root.visible) return this;
    const u = this.ring.material.uniforms;
    u.uRound.value = out3(s / 0.3) * 1.03;
    u.uHead.value = 1 - smooth(s, 0.2, 0.4);
    u.uMuch.value = much * lerp(1, this.rest, smooth(s, 0.45, 1.3)) * (1 + 0.08 * Math.sin(s * 2.4));
    const gleam = smooth(s, 0.16, 0.3) * (1 - smooth(s, 0.32, 0.75));
    this.glint.visible = gleam > 0.001;
    this.glint.material.uniforms.uMuch.value = much * gleam;
    this.glint.material.uniforms.uSize.value = this.away * (3.2 + 2.2 * gleam);
    if (camera) {
      const at = V().setFromMatrixPosition(camera.matrixWorld);
      this.root.worldToLocal(at); at.y = 0;
      this.glint.position.copy(at.setLength(this.away));
    }
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Sand og støv. Puffene er skyer fra støybildet som slites opp innenfra, med lys fra sola på én side og kald skygge på den andre.
// kind 'landing' har ring, sprut og sky som blir hengende. kind 'fall' er lav og kort, til dem som velter.
const KINDS = {
  landing: { puffs: 96, low: 0.68, wide: 1.9, tall: 0.42, size: 0.46, last: 2.6, grains: 150, throwing: 1, ring: 1 },
  fall: { puffs: 34, low: 0.8, wide: 0.85, tall: 0.26, size: 0.36, last: 1.5, grains: 50, throwing: 0.55, ring: 0.45 },
};
const quads = (count, attributes) => {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index; g.setAttribute('position', plane.attributes.position);
  g.instanceCount = count;
  const made = {};
  for (const [name, size] of Object.entries(attributes)) {
    made[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, made[name]);
  }
  return [g, made];
};
export class Dust {
  // sun er retningen mot lyset. clear er hvor stor del av størrelsen puffene mellom helten og kameraet får beholde.
  constructor({ at = V(), start = 0, kind = 'landing', scale = 1, seed = 1, sun = V(-0.7, 0.75, -0.35), light = '#f2c078', shade = '#4a2c30', clear = 0.3, wind = V(0.1, 0, 0.03) } = {}) {
    const k = KINDS[kind];
    Object.assign(this, { at: at.clone(), start, k, scale, seed, clear, wind, sun: sun.clone().normalize() });
    this.root = new THREE.Group();
    const [g, made] = quads(k.puffs, { spot: 4, look: 4 }); // sted og størrelse, så dreining, slitasje, frø og styrke
    this.made = made;
    this.puffs = new THREE.Mesh(g, material({
      uniforms: { uSun: { value: V() }, uFloor: { value: at.y }, uLight: { value: lin(light) }, uShade: { value: lin(shade) }, uScale: { value: scale } },
      vertexShader: /* glsl */`
        attribute vec4 spot, look; varying vec2 vAt; varying vec4 vLook; varying float vHigh, vTurn;
        void main() {
          vAt = position.xy * 2.0; vLook = look;
          vec4 p = viewMatrix * vec4(spot.xyz, 1.0); p.xy += position.xy * spot.w * vec2(1.18, 0.95);
          vHigh = (inverse(viewMatrix) * p).y;
          vLook.w *= smoothstep(0.5, 1.7, -p.z);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        ${SHADE} uniform vec3 uSun, uLight, uShade; uniform float uFloor, uScale; varying vec2 vAt; varying vec4 vLook; varying float vHigh;
        float thick(vec2 q) {
          float c = cos(vLook.x), s = sin(vLook.x); vec2 r = mat2(c, s, -s, c) * q;
          vec2 seed = vec2(vLook.z, fract(vLook.z * 7.31));
          vec2 bend = texture2D(uNoise, r * 0.13 + seed.yx).rg - 0.5;
          float n = texture2D(uNoise, r * 0.17 + seed + bend * 0.22).r * 0.6 + texture2D(uNoise, r * 0.36 + seed.yx + bend * 0.3).b * 0.4;
          float ball = 1.0 - dot(q, q);
          return ball * 0.95 + (n - 0.55) * 1.7 - vLook.y;
        }
        void main() {
          if (vLook.w <= 0.001) discard;
          float d = thick(vAt);
          float a = smoothstep(0.0, 0.62, d) * (1.0 - smoothstep(0.80, 1.0, length(vAt)));
          a *= smoothstep(0.0, 0.16 * uScale, vHigh - uFloor);
          vec2 to = uSun.xy * 0.24;
          float lit = clamp(0.36 + 0.95 * (d - thick(vAt + to)) + 0.34 * dot(vAt, uSun.xy), 0.0, 1.0);
          vec3 c = mix(uShade, uLight, smoothstep(0.10, 1.0, lit));
          float thin = 1.0 - smoothstep(0.0, 0.5, d);
          c += uLight * 0.28 * thin * max(0.0, -uSun.z); // sola gjennom de tynne kantene, når den står bak
          c = mix(c, uShade * 0.75, 0.35 * (1.0 - smoothstep(0.0, 0.35 * uScale, vHigh - uFloor)));
          put(c, a * vLook.w * uMuch, 1.0);
        }`,
    }));
    this.puffs.renderOrder = 12;

    // Korn som kastes ut i bue og faller ned igjen. Hvert er en kort strek langs farten.
    const [h, sand] = quads(k.grains, { a: 3, b: 3, thick: 1 });
    this.sand = sand;
    this.grains = new THREE.Mesh(h, material({
      uniforms: { uLight: { value: lin(light) }, uShade: { value: lin(shade) } },
      vertexShader: /* glsl */`
        attribute vec3 a, b; attribute float thick; varying vec2 vAt; varying float vOn;
        void main() {
          vAt = position.xy * 2.0; vOn = thick;
          vec4 p = viewMatrix * vec4(a, 1.0), q = viewMatrix * vec4(b, 1.0);
          vec2 way = q.xy - p.xy; way = length(way) > 0.0001 ? normalize(way) : vec2(1.0, 0.0);
          vec4 m = mix(p, q, position.x + 0.5); m.xy += (vec2(-way.y, way.x) * position.y + way * position.x) * thick;
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: `${SHADE} uniform vec3 uLight, uShade; varying vec2 vAt; varying float vOn; void main() { if (vOn <= 0.0) discard; put(mix(uShade, uLight, 0.75 + 0.25 * vAt.y), (1.0 - smoothstep(0.3, 1.0, length(vAt))) * uMuch, 1.0); }`,
    }));
    this.grains.renderOrder = 13;

    // Støtringen på bakken, malt med samme pensel som buen.
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uAge: { value: 0 }, uLight: { value: lin(light) } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform float uAge; uniform vec3 uLight; varying vec2 vAt;
        void main() {
          float r = length(vAt); vec2 way = vAt / max(r, 0.001);
          float n = texture2D(uNoise, way * 0.35 + r * 0.05).r, hair = texture2D(uNoise, way * 0.16 + vec2(r * 1.7, 0.0)).g;
          float front = 0.90 - 0.08 * n, wide = mix(0.34, 0.13, uAge);
          float band = smoothstep(front - wide, front - 0.02, r) * (1.0 - smoothstep(front - 0.02, front + 0.02, r));
          float a = band * smoothstep(uAge * 0.95 - 0.2, uAge * 0.95 + 0.12, hair) * (1.0 - smoothstep(0.55, 1.0, uAge));
          put(mix(uLight, vec3(1.0, 0.93, 0.76), 0.35 * band), a * 0.6 * uMuch, 0.7);
        }`,
    }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.copy(this.at).y += 0.012;
    this.ring.renderOrder = 11;
    this.root.add(this.puffs, this.grains, this.ring);
    for (const m of this.root.children) m.frustumCulled = false;
  }

  update(t, camera, much = 1) {
    const { k, scale: S, seed } = this;
    const s = t - this.start;
    this.root.visible = s > 0 && s < k.last * 1.35 && much > 0;
    if (!this.root.visible) return this;
    camera.updateMatrixWorld();
    const eye = V().setFromMatrixPosition(camera.matrixWorld);
    const ahead = V().subVectors(eye, this.at).setY(0).normalize();
    const list = [];
    for (let i = 0; i < k.puffs; i++) {
      const r = (n) => hash(i + seed * 1000, n);
      const low = i < k.puffs * k.low; // de lave ruller utover bakken, resten står opp som en krone
      const turn = (i / k.puffs) * TAU * 7.236 + r(1) * 0.5;
      const born = (low ? 0.0 : 0.02) + r(2) * (low ? 0.05 : 0.12);
      const a = s - born;
      if (a <= 0) continue;
      const last = k.last * (0.55 + 0.5 * r(3)) * (low ? 1 : 0.92);
      const life = a / last;
      if (life >= 1) continue;
      const burst = 1 - Math.exp(-a * (low ? 4.2 : 5.5));
      const reach = (low ? 0.22 + burst * k.wide * (0.55 + 0.5 * r(4)) : 0.14 + burst * k.wide * (0.10 + 0.42 * r(4))) * S;
      const size = k.size * S * (0.55 + 0.6 * r(5)) * (0.35 + 0.65 * burst + 0.35 * life) * (low ? 0.8 : 1.05);
      // Opp i en fei, så henger den og siger ned igjen.
      const up = low ? 0.10 + 0.16 * burst * r(6) : 0.12 + k.tall * (0.35 + 0.9 * r(6)) * burst * (1 - 0.45 * life * life);
      const p = V(Math.cos(turn) * reach, up * S + size * (low ? 0.16 : 0.1), Math.sin(turn) * reach);
      // Foran helten holdes en vifte nesten fri, så støvet rammer inn i stedet for å dekke.
      const near = p.x * ahead.x + p.z * ahead.z;
      const aside = Math.abs(p.x * ahead.z - p.z * ahead.x);
      const before = smooth(near + 0.12 * S, 0, 0.3 * S) * (1 - 0.75 * smooth(aside, 0.45 * S, 1.1 * S));
      const small = lerp(1, this.clear, before);
      p.y *= lerp(1, this.clear, before);
      p.add(this.at).addScaledVector(this.wind, a);
      const on = smooth(a, 0, 0.06) * (1 - smooth(life, 0.55, 1)) * (low ? 0.9 : 0.8) * lerp(1, 0.28, before);
      list.push({ p, size: size * small * 2, turn: r(7) * TAU + (r(8) - 0.5) * 0.9 * burst, wear: 0.05 + 0.75 * life ** 1.4, seed: r(9), on, far: p.distanceToSquared(eye) });
    }
    list.sort((a, b) => b.far - a.far);
    const { spot, look } = this.made;
    for (let i = 0; i < k.puffs; i++) {
      const q = list[i];
      if (q) { spot.setXYZW(i, q.p.x, q.p.y, q.p.z, q.size); look.setXYZW(i, q.turn, q.wear, q.seed, q.on); } else { spot.setXYZW(i, 0, 0, 0, 0); look.setXYZW(i, 0, 0, 0, 0); }
    }
    spot.needsUpdate = true; look.needsUpdate = true;
    const u = this.puffs.material.uniforms;
    u.uSun.value.copy(this.sun).transformDirection(camera.matrixWorldInverse);
    u.uMuch.value = much; this.grains.material.uniforms.uMuch.value = much;

    const G = 7.5;
    for (let i = 0; i < k.grains; i++) {
      const r = (n) => hash(i + seed * 1000 + 500, n);
      const turn = r(1) * TAU;
      const out = (0.5 + 2.3 * r(2) ** 1.6) * k.throwing * S;
      const high = (0.8 + 2.4 * r(3)) * k.throwing * Math.sqrt(S);
      const lands = (2 * high) / G;
      const spotAt = (a) => V(Math.cos(turn) * (0.15 * S + out * a), high * a - 0.5 * G * a * a + 0.01, Math.sin(turn) * (0.15 * S + out * a)).add(this.at);
      const a = Math.min(s, lands);
      const [p, q] = [spotAt(a), spotAt(Math.max(0, a - 0.022))];
      const thick = (0.006 + 0.012 * r(4) ** 3) * S * (1 - smooth(s, lands + 0.1, lands + 0.7));
      this.sand.a.setXYZ(i, q.x, q.y, q.z); this.sand.b.setXYZ(i, p.x, p.y, p.z); this.sand.thick.setX(i, thick);
    }
    for (const x of Object.values(this.sand)) x.needsUpdate = true;

    const age = clamp(s / (0.75 * Math.sqrt(k.wide / 1.9)), 0, 1);
    this.ring.visible = age < 1;
    this.ring.scale.setScalar(k.wide * 1.35 * S * (0.12 + 0.88 * out3(age)));
    this.ring.material.uniforms.uAge.value = age;
    this.ring.material.uniforms.uMuch.value = k.ring * much;
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Fartsstreker som malte strøk fra kanten og inn. Dekker hele bildet og trenger ikke henge på kameraet.
export class Speed {
  constructor({ seed = 3, colour = PAINT.cream, tint = PAINT.sea } = {}) {
    this.root = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
      depthTest: false,
      uniforms: { uMid: { value: new THREE.Vector2() }, uHole: { value: 0.6 }, uWide: { value: 1 }, uSeed: { value: hash(seed) }, uA: { value: lin(colour) }, uB: { value: lin(PAINT.gold) }, uC: { value: lin(tint) } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform vec2 uMid; uniform float uHole, uWide, uSeed; uniform vec3 uA, uB, uC; varying vec2 vAt;
        float h(float n) { return fract(sin(n * 91.345 + uSeed * 47.0) * 4375.8545); }
        void main() {
          vec2 q = (vAt - uMid) * vec2(uWide, 1.0);
          float r = length((vAt - uMid) * vec2(mix(uWide, 1.0, 0.75), 1.0)), turn = atan(q.y, q.x) / 6.2831853 + 0.5;
          vec3 c = vec3(0.0); float all = 0.0;
          for (int layer = 0; layer < 2; layer++) {
            float many = layer == 0 ? 58.0 : 34.0;
            float cell = floor(turn * many), f = fract(turn * many) - 0.5;
            float id = cell + float(layer) * 100.0;
            // Hvert strøk har sin egen takt og glir utover, så ingenting blinker.
            float beat = uTime * (0.9 + 0.5 * h(id + 0.3)) + h(id), n = floor(beat), go = fract(beat);
            float pick = h(id * 1.7 + n * 13.1);
            float from = uHole * (0.95 + 0.40 * h(id + n * 3.7)) + go * 0.35;
            float along = (r - from) / (0.5 + 0.5 * h(id + n));
            float hair = texture2D(uNoise, vec2(r * 0.30 - uTime * 0.25 + h(id), turn * many * 0.33)).r;
            float slim = (0.05 + 0.24 * h(id + n * 5.1)) * smoothstep(0.0, 0.9, along);
            float line = 1.0 - smoothstep(slim * 0.55, slim + 0.015, abs(f + 0.4 * (h(id + n * 2.3) - 0.5)) + 0.05 * (hair - 0.5));
            line *= step(0.0, along) * smoothstep(0.26, 0.60, hair + 0.38 * smoothstep(0.0, 0.6, along));
            float on = step(0.25, pick) * sin(3.14159 * go) * line * (layer == 0 ? 0.62 : 0.85);
            vec3 tone = pick > 0.90 ? uC : (pick > 0.68 ? uB : uA);
            c = mix(c, tone, on > 0.0 ? on / max(on + all * (1.0 - on), 0.001) : 0.0); all = on + all * (1.0 - on);
          }
          put(c, all * uMuch, 0.7);
        }`,
    }));
    this.root.frustumCulled = false;
    this.root.renderOrder = 40;
  }

  // much 0 til 1. at er midten i bildet, fra -1 til 1 (NDC) eller et punkt i verden. hole er hvor stort område rundt midten som holdes fritt.
  update(t, { camera, much = 1, at = null, hole = 0.6 } = {}) {
    const u = this.root.material.uniforms;
    this.root.visible = much > 0.002;
    u.uTime.value = t; u.uMuch.value = much; u.uHole.value = hole;
    u.uWide.value = camera?.aspect ?? 9 / 16;
    if (at?.isVector3) { const p = at.clone().project(camera); u.uMid.value.set(p.x, p.y); } else u.uMid.value.set(at?.x ?? 0, at?.y ?? 0);
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Laurbærblader i gull. De daler, vugger fra side til side, vender seg og blir liggende. front er retningen mot kameraet, som holdes fri.
function leaf() {
  const [long, across] = [8, 4];
  const [p, uv, index] = [[], [], []];
  for (let i = 0; i <= long; i++) for (let j = 0; j <= across; j++) {
    const [y, x] = [i / long, (j / across) * 2 - 1];
    const wide = 0.27 * Math.sin(Math.PI * Math.min(1, y * 0.94 + 0.03) ** 0.82) ** 0.9;
    p.push(x * wide, y - 0.5, 0.16 * Math.abs(x) * wide * 2 + 0.22 * (y - 0.45) ** 2 + 0.02 * Math.sin(y * 19) * x);
    uv.push(x, y);
    if (i < long && j < across) { const a = i * (across + 1) + j; index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export class Confetti {
  constructor({ at = V(), start = 0, pour = 2.2, count = 320, wide = 2.6, high = 3.4, clear = 0.55, front = V(0, 0, 1), size = 0.075, seed = 5, sun = V(-0.5, 0.8, 0.4) } = {}) {
    Object.assign(this, { at: at.clone(), start, pour, count, wide, high, clear, size, seed, front: front.clone().setY(0).normalize() });
    this.root = new THREE.InstancedMesh(leaf(), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, toneMapped: false,
      uniforms: { uSun: { value: sun.clone().normalize() }, uLight: { value: lin('#ffd35c') }, uDark: { value: lin('#8a4a12') }, uGreen: { value: lin('#a9b23c') } },
      vertexShader: /* glsl */`
        varying vec3 vN, vTo; varying vec2 vUv; varying float vTone;
        void main() {
          vUv = uv; vTone = fract(float(gl_InstanceID) * 0.618);
          vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vTo = cameraPosition - p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uSun, uLight, uDark, uGreen; varying vec3 vN, vTo; varying vec2 vUv; varying float vTone;
        void main() {
          vec3 n = normalize(vN), to = normalize(vTo); if (dot(n, to) < 0.0) n = -n;
          float day = 0.5 + 0.5 * dot(n, uSun);
          float shine = pow(max(0.0, dot(n, normalize(uSun + to))), 14.0);
          float rib = 1.0 - smoothstep(0.03, 0.10, abs(vUv.x));
          float side = abs(fract(vUv.y * 6.0 - abs(vUv.x) * 1.6) - 0.5);
          vec3 c = mix(uDark, mix(uLight, uGreen, vTone > 0.8 ? 0.65 : 0.0), smoothstep(0.15, 0.8, day));
          c *= 1.0 - 0.22 * smoothstep(0.38, 0.5, side); c = mix(c, uDark, 0.55 * rib);
          c = mix(c, vec3(1.0, 0.93, 0.68), 0.85 * shine) + uLight * 0.25 * pow(1.0 - max(0.0, dot(n, to)), 3.0);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }), count);
    this.root.frustumCulled = false;
  }

  update(t, much = 1) {
    const side = V(this.front.z, 0, -this.front.x);
    const [m, q, turn, p, s] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), V(), V()];
    this.root.visible = t > this.start && much > 0;
    if (!this.root.visible) return this;
    for (let i = 0; i < this.count; i++) {
      const r = (n) => hash(i + this.seed * 1000, n);
      const a = t - this.start - r(0) ** 1.2 * this.pour;
      const falls = (0.62 + 0.4 * r(1)) * (this.high / 3.4);
      const top = this.high * (0.82 + 0.3 * r(2));
      const lands = top / falls;
      const b = Math.min(a, lands);
      const rest = smooth(a, lands - 0.45, lands);
      const sway = b * (1.5 + 1.1 * r(3)) + r(4) * TAU;
      let x = (r(5) * 2 - 1) * this.wide + Math.sin(sway) * 0.2;
      const z = (r(6) * 2 - 1) * this.wide * 0.8 + Math.cos(sway * 0.8) * 0.12;
      if (z > -0.15) x = Math.sign(x || 1) * (this.clear + Math.abs(x) * (1 - this.clear / (this.wide + 0.4)));
      const y = Math.max(0.012, top - falls * b - 0.05 * Math.cos(sway * 2) * (1 - rest));
      p.copy(this.at).addScaledVector(side, x).addScaledVector(this.front, z); p.y += y;
      // Vuggingen og vendingen henger sammen, som på et ekte blad.
      turn.set(lerp(Math.sin(sway) * 0.9 + b * (0.7 + 1.1 * r(7)), Math.PI / 2, rest), lerp(b * 0.8 * (r(8) - 0.5), 0, rest), lerp(r(9) * TAU + Math.cos(sway) * 0.7, r(9) * TAU, rest));
      s.setScalar(a > 0 && i < this.count * much ? this.size * (0.75 + 0.6 * r(10)) * smooth(a, 0, 0.15) : 0);
      this.root.setMatrixAt(i, m.compose(p, q.setFromEuler(turn), s));
    }
    this.root.instanceMatrix.needsUpdate = true;
    return this;
  }

  dispose() { free(this.root); this.root.dispose?.(); }
}

// ---------------------------------------------------------------------------------------------------------------
// Stråleglans bak helten: lange malte kiler i to lag som så vidt dreier hver sin vei. at er midten, gjerne bak brystet.
export class Rays {
  constructor({ at = V(), start = 0, wide = 3.2, many = 15, back: behind = 0.7, seed = 7 } = {}) {
    Object.assign(this, { at: at.clone(), start, wide, behind });
    this.root = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
      uniforms: { uMany: { value: many }, uSeed: { value: hash(seed) }, uGrow: { value: 1 }, uGold: { value: lin('#ffbe3c') }, uAmber: { value: lin(PAINT.amber) } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        ${SHADE} uniform float uMany, uSeed, uGrow; uniform vec3 uGold, uAmber; varying vec2 vAt;
        float h(float n) { return fract(sin(n * 71.17 + uSeed * 31.0) * 4375.8545); }
        float fan(float turn, float many, float r, float hair, float k) {
          float x = turn * many, near = 0.0;
          for (int i = -1; i <= 1; i++) {
            float id = mod(floor(x) + float(i), many), mid = floor(x) + float(i) + 0.5 + 0.35 * (h(id + k) - 0.5);
            float slim = 0.20 + 0.20 * h(id + k + 4.0), far = uGrow * (0.62 + 0.38 * h(id + k + 9.0));
            float soft = 0.10 + 0.26 * r;
            float body = 1.0 - smoothstep(slim - soft, slim + soft, abs(x - mid) + 0.22 * (hair - 0.5));
            near = max(near, body * (1.0 - smoothstep(far * 0.25, far, r)) * (0.7 + 0.3 * sin(uTime * 0.8 + id * 2.1)));
          }
          return near;
        }
        void main() {
          float r = length(vAt); if (r > 1.0) discard;
          float turn = atan(vAt.y, vAt.x) / 6.2831853 + 0.5;
          vec2 way = vAt / max(r, 0.001);
          float hair = texture2D(uNoise, way * 0.75 + r * 0.06).r * 0.6 + texture2D(uNoise, way * 1.7 + vec2(0.3, r * 0.05)).g * 0.4;
          float a = fan(fract(turn + uTime * 0.0035), uMany, r, hair, 0.0);
          float b = fan(fract(turn - uTime * 0.0025 + 0.02), uMany * 2.0 - 1.0, r, hair, 50.0);
          float haze = texture2D(uNoise, vAt * 0.35 + vec2(uTime * 0.008, uTime * -0.012)).g;
          float halo = exp(-r * r * 9.0) * 0.55;
          float all = (0.62 * a + 0.34 * b) * (0.65 + 0.7 * haze) + halo;
          vec3 c = mix(uAmber * 0.9, uGold, smoothstep(0.15, 0.95, all)); c = mix(c, vec3(1.0, 0.86, 0.50), 0.5 * smoothstep(0.75, 1.25, all));
          all *= smoothstep(-0.42, 0.02, vAt.y); // svakere mot bakken
          put(c, clamp(all, 0.0, 1.0) * uMuch * (1.0 - smoothstep(0.6, 1.0, r)), 0.22);
        }`,
    }));
    this.root.frustumCulled = false;
    this.root.renderOrder = 5;
  }

  update(t, camera, much = 1) {
    const s = t - this.start;
    this.root.visible = s > 0 && much > 0;
    if (!this.root.visible) return this;
    const eye = V().setFromMatrixPosition(camera.matrixWorld);
    this.root.position.copy(this.at).addScaledVector(V().subVectors(this.at, eye).normalize(), this.behind);
    this.root.quaternion.setFromRotationMatrix(camera.matrixWorld);
    this.root.scale.setScalar(this.wide);
    const u = this.root.material.uniforms;
    u.uTime.value = s; u.uGrow.value = 0.25 + 0.75 * out3(s / 0.9); u.uMuch.value = 0.58 * much * smooth(s, 0, 0.6);
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Glør som stiger, svinger i varmen og slukner. De kommer på nytt hele tiden.
export class Embers {
  constructor({ at = V(), count = 90, wide = 2.6, high = 2.6, size = 0.011, seed = 9 } = {}) {
    Object.assign(this, { at: at.clone(), count, wide, high, size, seed });
    const [g, made] = quads(count, { a: 4, b: 4 }); // sted og størrelse, så fart og styrke
    this.made = made;
    this.root = new THREE.Mesh(g, material({
      uniforms: { uHot: { value: lin('#ffc65a') }, uRed: { value: lin('#ff5a14') } },
      vertexShader: /* glsl */`
        attribute vec4 a, b; varying vec2 vAt; varying float vOn;
        void main() {
          vAt = position.xy * 2.0; vOn = b.w;
          vec4 p = viewMatrix * vec4(a.xyz, 1.0); vec2 way = (viewMatrix * vec4(b.xyz, 0.0)).xy; way = normalize(way + vec2(0.0, 0.0001));
          p.xy += (way * position.y * 1.9 + vec2(-way.y, way.x) * position.x) * a.w * 5.0;
          vOn *= smoothstep(0.8, 2.0, -p.z); gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `${SHADE} uniform vec3 uHot, uRed; varying vec2 vAt; varying float vOn; void main() { float r = length(vAt); float core = 1.0 - smoothstep(0.10, 0.24, r); float a = core + 0.32 * exp(-r * 4.2) * (1.0 - smoothstep(0.7, 1.0, r)); put(mix(uRed, uHot, core), clamp(a, 0.0, 1.0) * vOn * uMuch, 0.1 + 0.5 * core); }`,
    }));
    this.root.frustumCulled = false;
    this.root.renderOrder = 15;
  }

  update(t, much = 1) {
    this.root.visible = much > 0;
    this.root.material.uniforms.uMuch.value = much;
    const spot = (i, when) => {
      const r = (n) => hash(i + this.seed * 1000, n);
      const last = 2.6 + 2.6 * r(1);
      const beat = when / last + r(2);
      const [round, life] = [Math.floor(beat), beat - Math.floor(beat)];
      const k = (n) => hash(i * 131 + round, n + this.seed);
      const a = life * last;
      const rad = this.wide * Math.sqrt(0.06 + 0.94 * k(3)); const turn = k(4) * TAU;
      return { life, p: V(Math.cos(turn) * rad + 0.14 * Math.sin(a * 1.7 + k(5) * TAU) * (0.4 + life) + 0.12 * a, this.high * life ** 0.85 * (0.55 + 0.5 * k(6)), Math.sin(turn) * rad + 0.14 * Math.cos(a * 1.3 + k(7) * TAU) * (0.4 + life)).add(this.at), k };
    };
    for (let i = 0; i < this.count; i++) {
      const { life, p, k } = spot(i, t);
      const way = spot(i, t + 0.02);
      const v = way.life > life ? way.p.sub(p) : V(0, 1, 0);
      this.made.a.setXYZW(i, p.x, p.y, p.z, this.size * (0.45 + 0.9 * k(8) ** 2) * (1 - 0.45 * life));
      this.made.b.setXYZW(i, v.x, v.y, v.z, smooth(life, 0, 0.12) * (1 - smooth(life, 0.6, 1)) * (0.75 + 0.25 * Math.sin(t * 3 + k(9) * TAU)));
    }
    this.made.a.needsUpdate = true; this.made.b.needsUpdate = true;
    return this;
  }

  dispose() { free(this.root); }
}

// ---------------------------------------------------------------------------------------------------------------
// Gyllen kant rundt helten. Hver del tegnes på nytt: én gang som lys langs kanten av kroppen, og noen ganger litt større og bak, som et mykt skinn.
// root skal ligge rett i scenen, uten egen plassering. hero er figuren, også med knokler. skip sier hvilke deler som ikke skal ha kant.
export class Aura {
  constructor(hero, { wide = 0.045, shells = 10, sun = V(0.3, 0.9, -0.6), skip = (mesh) => /strek|øye/i.test(`${mesh.name} ${mesh.material?.name}`) } = {}) {
    this.root = new THREE.Group();
    this.sun = sun.clone().normalize();
    this.parts = [];
    this.uniforms = { uGold: { value: lin('#ffb93a') }, uSun: { value: V() }, uMuch: { value: 1 }, uTime: { value: 0 } };
    const body = (grow, side, fragment) => {
      const m = material({
        side,
        vertexShader: /* glsl */`
          #include <common>
          #include <morphtarget_pars_vertex>
          #include <skinning_pars_vertex>
          uniform float uGrow; varying vec3 vN, vTo;
          void main() {
            #include <beginnormal_vertex>
            #include <morphinstance_vertex>
            #include <morphnormal_vertex>
            #include <skinbase_vertex>
            #include <skinnormal_vertex>
            #include <defaultnormal_vertex>
            #include <begin_vertex>
            #include <morphtarget_vertex>
            #include <skinning_vertex>
            #include <project_vertex>
            vN = normalize(transformedNormal);
            #ifdef FLIP_SIDED
              vN = -vN;
            #endif
            mvPosition.xyz += vN * uGrow; vTo = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
            #ifdef FLIP_SIDED
              // Skinnet skyves bakover i dybden, så det bare synes utenfor omrisset og ikke rundt nesen og armene.
              vec4 far = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.4, 0.0));
              gl_Position.z = far.z / far.w * gl_Position.w;
            #endif
          }`,
        fragmentShader: `${SHADE} uniform vec3 uGold, uSun; varying vec3 vN, vTo; void main() { vec3 n = normalize(vN), to = normalize(vTo); ${fragment} }`,
      });
      m.uniforms = { ...m.uniforms, ...this.uniforms, uGrow: { value: grow } };
      return m;
    };
    this.rim = body(0.0015, THREE.FrontSide, 'float edge = pow(1.0 - max(0.0, dot(n, to)), 2.6); float day = 0.35 + 0.65 * smoothstep(-0.2, 0.8, dot(n, uSun)); put(mix(uGold, vec3(1.0, 0.96, 0.82), edge * day), clamp(edge * day * 0.85, 0.0, 1.0) * uMuch, 0.35);');
    this.halo = Array.from({ length: shells }, (_, i) => {
      const f = (i + 1) / shells;
      // Helt ytterst er flaten nesten på tvers av blikket. Der tones den ut, så kanten blir myk.
      return body(wide * f ** 1.3, THREE.BackSide, `float soft = smoothstep(0.0, 0.55, abs(dot(n, to))); put(uGold, ${(0.20 * (1 - f) ** 1.5 + 0.022).toFixed(3)} * soft * (0.55 + 0.45 * smoothstep(-0.6, 0.6, dot(n, uSun))) * uMuch, 0.4);`);
    });
    const found = [];
    hero.traverse((o) => { if (o.isMesh && !skip(o)) found.push(o); });
    for (const from of found) for (const m of [this.rim, ...this.halo]) {
      const copy = from.isSkinnedMesh ? new THREE.SkinnedMesh(from.geometry, m) : new THREE.Mesh(from.geometry, m);
      if (from.isSkinnedMesh) { copy.bindMode = from.bindMode; copy.bind(from.skeleton, from.bindMatrix); }
      if (from.morphTargetInfluences) copy.morphTargetInfluences = from.morphTargetInfluences;
      copy.matrixAutoUpdate = false; copy.matrixWorldAutoUpdate = false; copy.frustumCulled = false;
      copy.renderOrder = m === this.rim ? 9 : 8;
      this.root.add(copy);
      this.parts.push([copy, from]);
    }
  }

  // Kalles etter at helten har fått stillingen sin.
  update(t, camera, much = 1) {
    this.root.visible = much > 0.002;
    this.uniforms.uTime.value = t;
    this.uniforms.uMuch.value = much * (0.94 + 0.06 * Math.sin(t * 1.7));
    this.uniforms.uSun.value.copy(this.sun).transformDirection(camera.matrixWorldInverse);
    for (const [copy, from] of this.parts) {
      from.updateWorldMatrix(true, false);
      copy.matrixWorld.copy(from.matrixWorld);
      if (copy.isSkinnedMesh) copy.bindMatrixInverse.copy(from.bindMatrixInverse);
      copy.visible = from.visible;
    }
    return this;
  }

  // Formene tilhører helten, så bare malingen kastes.
  dispose() { this.root.removeFromParent(); this.rim.dispose(); this.halo.forEach((m) => m.dispose()); }
}

// ---------------------------------------------------------------------------------------------------------------
// Titlene, tegnet på en 2D-flate. t er sekunder siden den enkelte grafikken begynte. Alt holdes unna de nederste 20 og de ytterste 12 prosentene til høyre,
// der TikTok og Reels legger knappene sine. Gresk vasemaleri møter tegneserie: gull på blekk, brent leire som dybde, og riss i malingen.
const FACE = 'Reprise';
let font = null;
// Må være ferdig før den første tittelen tegnes.
export function loadFont() {
  font ??= new FontFace(FACE, `url(${new URL('./skrift/caprasimo.woff2', import.meta.url)})`).load().then((f) => { document.fonts.add(f); return f; });
  return font;
}
const face = (size) => `${size}px ${FACE}, Caprasimo, Georgia, serif`;
const sheets = new Map();
const sheet = (name, w, h) => {
  let c = sheets.get(name);
  if (!c) { c = document.createElement('canvas'); sheets.set(name, c); }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h);
  return x;
};
const unit = (w, h) => Math.min(w / 1080, h / 1400);
const middle = (w) => w * 0.47; // midt mellom venstre kant og knappene til høyre

// Bokstavene i en linje, hver for seg. bend løfter midten, og hver bokstav er litt skjev, som om den er malt for hånd.
function letters(ctx, text, size, x, y, bend, seed) {
  ctx.font = face(size);
  const wide = [...text].map((c) => ctx.measureText(c).width * (c === ' ' ? 0.8 : 1.015));
  const all = wide.reduce((a, b) => a + b, 0);
  let at = -all / 2;
  return { all, list: [...text].map((c, i) => {
    const m = at + wide[i] / 2; at += wide[i];
    const f = m / (all / 2);
    return { c, i, x: x + m, y: y + bend * f * f, turn: (2 * bend * f) / (all / 2) + (hash(i, seed) - 0.5) * 0.05, size: size * (1 + 0.05 * (hash(i, seed + 1) - 0.5)) };
  }).filter((l) => l.c !== ' ') };
}

// Gresk bord. Går fra x til x + long, og høyden er tall.
function meander(ctx, x, y, long, tall, colour) {
  const n = Math.max(1, Math.round(long / (tall * 1.25)));
  const s = long / n;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = (a, b) => ctx[i || a || b !== 1 ? 'lineTo' : 'moveTo'](x + (i + a) * s, y + b * tall);
    p(0, 1); p(0, 0); p(0.78, 0); p(0.78, 0.72); p(0.32, 0.72); p(0.32, 0.38); p(0.52, 0.38);
    ctx.moveTo(x + (i + 0.0) * s, y + tall); ctx.lineTo(x + (i + 1) * s, y + tall);
  }
  Object.assign(ctx, { strokeStyle: colour, lineWidth: tall * 0.15, lineJoin: 'miter', lineCap: 'square' });
  ctx.stroke();
}

function leafShape(ctx, long, wide) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(long * 0.25, -wide, long * 0.72, -wide * 0.8, long, 0);
  ctx.bezierCurveTo(long * 0.72, wide * 0.55, long * 0.25, wide * 0.75, 0, 0);
}
// En laurbærgren langs en bue. grow er hvor langt den har vokst, og bladene folder seg ut etter tur.
function branch(ctx, points, size, grow, sway) {
  const [a, b, c, d] = points;
  const at = (f) => { const g = 1 - f; return [0, 1].map((k) => g ** 3 * a[k] + 3 * g * g * f * b[k] + 3 * g * f * f * c[k] + f ** 3 * d[k]); };
  const MANY = 9;
  const leaves = [];
  for (let i = 0; i < MANY; i++) for (const side of [-1, 1]) {
    const f = 0.10 + 0.84 * ((i + (side > 0 ? 0.45 : 0)) / MANY);
    const open = back((grow * 1.35 - f) / 0.28, 1.6);
    if (grow * 1.35 <= f) continue;
    const [p, q] = [at(f), at(Math.min(1, f + 0.02))];
    leaves.push({ p, turn: Math.atan2(q[1] - p[1], q[0] - p[0]) + side * (0.72 - 0.28 * f) + sway * (0.3 + f) * 0.05, long: size * (1.08 - 0.38 * f) * open, side, berry: i % 3 === 1 && side < 0 });
  }
  leaves.push({ p: at(Math.min(1, grow)), turn: Math.atan2(d[1] - c[1], d[0] - c[0]), long: size * 0.75 * clamp(grow * 2, 0, 1), side: 1 });
  const stem = (width, colour) => {
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) ctx[i ? 'lineTo' : 'moveTo'](...at((i / 30) * Math.min(1, grow)));
    Object.assign(ctx, { strokeStyle: colour, lineWidth: width, lineCap: 'round', lineJoin: 'round' }); ctx.stroke();
  };
  // Først alt blekket, så gullet, så kantene mellom bladene ikke dekker hverandre.
  for (const pass of [0, 1]) {
    stem(pass ? size * 0.09 : size * 0.30, pass ? PAINT.amber : PAINT.ink);
    for (const l of leaves) {
      ctx.save(); ctx.translate(...l.p); ctx.rotate(l.turn); ctx.scale(1, l.side);
      leafShape(ctx, l.long, l.long * 0.33);
      if (!pass) { Object.assign(ctx, { strokeStyle: PAINT.ink, lineWidth: size * 0.24, lineJoin: 'round' }); ctx.stroke(); } else {
        const g = ctx.createLinearGradient(0, -l.long * 0.3, 0, l.long * 0.3);
        g.addColorStop(0, '#ffe58f'); g.addColorStop(0.48, PAINT.gold); g.addColorStop(0.5, '#dd8a1d'); g.addColorStop(1, '#c46a14');
        ctx.fillStyle = g; ctx.fill();
        ctx.beginPath(); ctx.moveTo(l.long * 0.08, 0); ctx.quadraticCurveTo(l.long * 0.5, -l.long * 0.035, l.long * 0.84, 0);
        Object.assign(ctx, { strokeStyle: PAINT.ink, lineWidth: size * 0.035, lineCap: 'round' }); ctx.stroke();
      }
      ctx.restore();
      if (l.berry && l.long > size * 0.5) {
        const away = [l.p[0] + Math.cos(l.turn - 0.9) * size * 0.5, l.p[1] + Math.sin(l.turn - 0.9) * size * 0.5];
        ctx.beginPath(); ctx.arc(...away, size * (pass ? 0.12 : 0.21), 0, TAU); ctx.fillStyle = pass ? PAINT.clay : PAINT.ink; ctx.fill();
        if (pass) { ctx.beginPath(); ctx.arc(away[0] - size * 0.035, away[1] - size * 0.04, size * 0.035, 0, TAU); ctx.fillStyle = PAINT.cream; ctx.fill(); }
      }
    }
  }
}

// Malte bokstaver: blekk ytterst, leire som tykkelse nedover, gullkant, og flater i krem, gull og leire med riss i.
function paintLetters(ctx, list, S, key, { flat = false } = {}) {
  const each = (c, draw) => { for (const l of list) { if (l.alpha <= 0) continue; c.save(); c.globalAlpha = l.alpha ?? 1; c.translate(l.x, l.y); c.rotate(l.turn); c.scale(l.sx ?? 1, l.sy ?? 1); c.font = face(l.size); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; draw(c, l); c.restore(); } };
  const deep = S * (flat ? 0.05 : 0.085);
  ctx.lineJoin = 'round';
  // En myk skygge, så gullet står fram også mot lys himmel.
  each(ctx, (c, l) => { c.shadowColor = 'rgba(20,8,4,0.55)'; c.shadowBlur = S * 0.22; c.shadowOffsetY = S * 0.07; Object.assign(c, { strokeStyle: PAINT.ink, lineWidth: S * 0.20 }); c.strokeText(l.c, 0, deep); });
  each(ctx, (c, l) => { Object.assign(c, { strokeStyle: PAINT.ink, lineWidth: S * 0.20 }); for (let i = 0; i <= 4; i++) c.strokeText(l.c, 0, (deep * i) / 4); });
  each(ctx, (c, l) => { Object.assign(c, { strokeStyle: PAINT.clay, lineWidth: S * 0.10 }); for (let i = 4; i >= 1; i--) c.strokeText(l.c, 0, (deep * i) / 4); });
  each(ctx, (c, l) => { Object.assign(c, { strokeStyle: PAINT.gold, lineWidth: S * 0.085 }); c.strokeText(l.c, 0, 0); });
  // Selve flaten males på et eget ark, så rissene bare havner inni bokstavene.
  const { width, height } = ctx.canvas;
  const x = sheet(key, width, height);
  x.setTransform(ctx.getTransform());
  each(x, (c, l) => {
    c.fillStyle = '#ffe7ad'; c.fillText(l.c, 0, 0);
  });
  x.globalCompositeOperation = 'source-atop';
  // Leiren er malt på nedenfra med tørr pensel: flate farger, og hårene synes i overgangen.
  each(x, (c, l) => {
    const s = l.size;
    for (const [rise, colour, k] of [[0.40, '#f7b23c', 0], [0.17, '#dd6a26', 50]]) {
      c.beginPath(); c.moveTo(-s, s * 0.3);
      const MANY = 44;
      for (let i = 0; i <= MANY; i++) {
        const px = -s * 0.75 + (i / MANY) * 1.5 * s;
        const wave = 0.03 * Math.sin(i * 0.21 + l.i * 1.9 + k);
        const tooth = 0.13 * hash(i, l.i + k) ** 2.2;
        c.lineTo(px, -s * (rise + wave)); c.lineTo(px + s * 0.012, -s * (rise + wave + tooth)); c.lineTo(px + s * 0.022, -s * (rise + wave));
      }
      c.lineTo(s, s * 0.3); c.fillStyle = colour; c.fill();
    }
    // Et par lange sprekker, som i gammel leire.
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      let [px, py] = [(hash(i, l.i + 7) - 0.5) * s * 0.7, -s * (0.05 + 0.6 * hash(i, l.i + 17))];
      c.beginPath(); c.moveTo(px, py);
      for (let j = 0; j < 4; j++) { px += s * 0.05 * (0.4 + hash(j + i * 9, l.i)); py += s * 0.055 * (hash(j + i * 9, l.i + 3) - 0.5); c.lineTo(px, py); }
      c.strokeStyle = 'rgba(92,34,12,0.55)'; c.lineWidth = s * 0.007; c.stroke();
    }
  });
  // Nålestrek innenfor kanten, slik de risset i svart maling. Bokstavene i skriften er satt sammen av deler som overlapper,
  // så en strek langs omrisset ville gått tvers over dem. Derfor krympes hele bokstaven i stedet: krem ytterst, så rissen, så det malte feltet.
  const zoom = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
  const shrunk = (name, by) => {
    const y = sheet(`${key}-${name}`, width, height);
    y.drawImage(x.canvas, 0, 0);
    y.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 10; i++) y.drawImage(x.canvas, Math.cos((i / 10) * TAU) * by * zoom, Math.sin((i / 10) * TAU) * by * zoom);
    return y;
  };
  const paint = (y, colour) => { y.globalCompositeOperation = 'source-atop'; y.fillStyle = colour; y.fillRect(0, 0, width, height); return y; };
  const line = shrunk('line', S * 0.024);
  const field = shrunk('field', S * 0.036);
  paint(line, '#7c2c12');
  x.setTransform(1, 0, 0, 1, 0, 0);
  paint(x, '#ffeec2');
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const y of [x, line, field]) ctx.drawImage(y.canvas, 0, 0);
  ctx.restore();
}

// Penselstrøk som slår ut fra ordet når det lander.
function burst(ctx, x, y, rx, ry, age, seed, S) {
  if (age <= 0 || age >= 1) return;
  ctx.save(); ctx.globalAlpha *= (1 - age) ** 1.3;
  for (let i = 0; i < 18; i++) {
    const turn = (i / 18) * TAU + (hash(i, seed) - 0.5) * 0.22;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const from = 1.02 + 0.30 * out3(age) + 0.08 * hash(i, seed + 1);
    const long = S * (0.35 + 0.5 * hash(i, seed + 2)) * (1 - age * 0.6);
    const [px, py] = [x + c * rx * from, y + s * ry * from];
    const way = Math.atan2(s * ry, c * rx);
    ctx.save(); ctx.translate(px, py); ctx.rotate(way);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(long * 0.3, -S * 0.055, long, 0); ctx.quadraticCurveTo(long * 0.3, S * 0.055, 0, 0);
    ctx.fillStyle = i % 5 === 0 ? PAINT.sea : i % 2 ? PAINT.gold : PAINT.cream; ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

// Hovedtittelen. Er det siste ordet kort, står det stort for seg selv mellom laurbærgrenene. top er øverste kant, som en del av høyden.
// Den lander i to slag, på 0,12 og 0,40 s. Gi leave for å la den tone ut da.
export function drawTitle(ctx, w, h, t, { text = 'DOWN THEY GO!', sub = '', top = 0.075, size = 1, leave = Infinity } = {}) {
  if (t < 0 || t > leave + 0.4) return null;
  const u = unit(w, h) * size;
  const x = middle(w);
  ctx.save();
  ctx.globalAlpha = 1 - smooth(t, leave, leave + 0.4);
  const words = text.trim().toUpperCase().split(/\s+/);
  const short = words.length > 1 && words.at(-1).length <= 5;
  const cut = short ? words.length - 1 : Math.ceil(words.length / 2);
  const rows = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
  const fit = (row, big, room) => { ctx.font = face(100); return Math.min(big, (room / ctx.measureText(row).width) * 98); };
  const small = fit(rows[0], 178 * u, 800 * u);
  const large = rows[1] ? fit(rows[1], (short ? 270 : 170) * u, (short ? 430 : 600) * u) : small;
  const bend = 0.16 * small;
  const y1 = h * top + small * 0.92;
  const y2 = rows[1] ? y1 + (short ? bend * 0.35 + large * 0.88 : bend + large * 1.02) : y1;
  const HIT = [0.12, 0.40];
  const second = t - HIT[1];
  const jolt = second > 0 ? Math.exp(-second * 9) * Math.sin(second * 34) : 0; // det første slaget rister når det andre lander
  const one = letters(ctx, rows[0], small, x, y1, bend, 3);
  const two = rows[1] ? letters(ctx, rows[1], large, x, y2, 0, 9) : null;

  const slam = (row, cx, cy, start, stagger, drop) => row.list.forEach((l) => {
    const k = (t - start + HIT[0] - l.i * stagger) / 0.30;
    const s = 1.9 - 0.9 * back(k, 2.6);
    const squash = Math.exp(-(((t - start - l.i * stagger - 0.05) / 0.07) ** 2)) * 0.09;
    l.alpha = clamp(k * 14, 0, 1);
    l.x = cx + (l.x - cx) * lerp(1, s, 0.5); l.y = cy + (l.y - cy) * s - (1 - clamp(k * 1.6, 0, 1)) * drop;
    l.sx = s * (1 + squash); l.sy = s * (1 - squash);
  });
  slam(one, x, y1, HIT[0], 0.016, 0.3 * small);
  one.list.forEach((l) => { l.y += jolt * small * 0.05; l.turn += jolt * 0.02 * (l.i % 2 ? 1 : -1); });
  if (two) {
    slam(two, x, y2 - large * 0.3, HIT[1], 0.03, -0.25 * large); // nedenfra, så det ikke dekker den første linjen
    // Grenene vokser fra under ordet og opp på hver side.
    const grow = out3((t - HIT[1] - 0.05) / 0.75);
    const half = two.all / 2;
    if (grow > 0) for (const s of [-1, 1]) {
      const low = y2 + large * 0.30;
      branch(ctx, [[x + s * large * 0.10, low], [x + s * (half * 0.75), low + large * 0.06], [x + s * (half + large * 0.62), y2 - large * 0.02], [x + s * (half + large * 0.40), y2 - large * 0.66]], large * 0.21, grow, Math.sin(t * 1.3 + s));
    }
    burst(ctx, x, y2 - large * 0.34, half * 1.15, large * 0.55, second / 0.5, 5, large * 0.6);
  }
  burst(ctx, x, y1 - small * 0.3, one.all * 0.52, small * 0.62, (t - HIT[0]) / 0.42, 2, small * 0.7);
  if (two) paintLetters(ctx, two.list, large * 0.86, 'two');
  paintLetters(ctx, one.list, small, 'one');

  let low = y2 + large * (two ? 0.42 : 0.2);
  if (sub) {
    const k = out3((t - 0.75) / 0.4);
    const s = 50 * u;
    ctx.font = face(s);
    const wide = ctx.measureText(sub).width + s * 1.6;
    const y = low + s * 0.25;
    if (k > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(x - (wide / 2 + s) * k, y - s, (wide + 2 * s) * k, s * 4); ctx.clip();
      plaque(ctx, x, y, wide, s * 1.95);
      Object.assign(ctx, { fillStyle: PAINT.cream, textAlign: 'center', textBaseline: 'middle' }); ctx.font = face(s);
      ctx.fillText(sub, x, y + s * 1.0); ctx.restore();
    }
    low = y + s * 1.95;
  }
  ctx.restore();
  return { x, top: h * top, bottom: low }; // så det som skal under, vet hvor det kan begynne
}

// Et blekkfelt med spisse ender som et bånd, og gresk bord oppe og nede.
function plaque(ctx, x, y, wide, tall) {
  const [l, r, e] = [x - wide / 2, x + wide / 2, tall * 0.28];
  ctx.beginPath(); ctx.moveTo(l - e, y); ctx.lineTo(r + e, y); ctx.lineTo(r, y + tall / 2); ctx.lineTo(r + e, y + tall); ctx.lineTo(l - e, y + tall); ctx.lineTo(l, y + tall / 2); ctx.closePath();
  ctx.fillStyle = PAINT.ink; ctx.fill();
  Object.assign(ctx, { strokeStyle: PAINT.gold, lineWidth: tall * 0.045, lineJoin: 'miter' }); ctx.stroke();
  meander(ctx, l + e * 0.6, y + tall * 0.09, wide - e * 1.2, tall * 0.11, PAINT.clay);
  meander(ctx, l + e * 0.6, y + tall * 0.80, wide - e * 1.2, tall * 0.11, PAINT.clay);
}

// Seertallet: et øye som på de greske drikkeskålene, og tall som teller opp og bremser. y er midten av linjen, som en del av høyden.
export function drawViewers(ctx, w, h, t, { from = 0, to = 25000, last = 1.8, label = 'watching', y = 0.36, x = middle(w), size = 1, leave = Infinity } = {}) {
  if (t < 0 || t > leave + 0.4) return;
  const S = 62 * unit(w, h) * size;
  const on = out3(t / 0.35);
  const now = Math.round(lerp(from, to, 1 - (1 - clamp(t / last, 0, 1)) ** 3));
  const text = now.toLocaleString('en-US');
  ctx.save();
  ctx.globalAlpha = on * (1 - smooth(t, leave, leave + 0.4));
  ctx.font = face(S);
  // Alle sifre får like mye plass, og feltet er bredt nok til det siste tallet fra start.
  const cell = Math.max(...[...'0123456789'].map((c) => ctx.measureText(c).width));
  const long = (s) => [...s].reduce((a, c) => a + (c === ',' ? cell * 0.45 : cell), 0);
  const room = long(to.toLocaleString('en-US'));
  ctx.font = face(S * 0.56);
  const [eye, gap, words] = [S * 1.5, S * 0.34, ctx.measureText(label).width];
  const all = eye + gap + room + gap + words;
  const done = t - last;
  const pop = 1 + (done > -0.15 && done < 0.6 ? 0.06 * Math.exp(-(((done - 0.02) / 0.13) ** 2)) : 0);
  ctx.translate(x, h * y + (1 - on) * S * 0.6); ctx.scale(pop, pop);
  // Et bredt penselstrøk i blekk bak, så tallet kan leses mot hva som helst.
  const [L, R, H] = [-all / 2 - S * 0.75, all / 2 + S * 0.85, S * 0.82];
  ctx.beginPath(); ctx.moveTo(L, -H * 0.1);
  ctx.bezierCurveTo(L + S * 0.5, -H * 1.05, 0, -H * 0.95, R - S * 0.7, -H * 1.02);
  ctx.lineTo(R - S * 0.35, -H * 0.62); ctx.lineTo(R, -H * 0.55); ctx.lineTo(R - S * 0.42, -H * 0.22); ctx.lineTo(R - S * 0.1, H * 0.12); ctx.lineTo(R - S * 0.5, H * 0.36); ctx.lineTo(R - S * 0.3, H * 0.74);
  ctx.bezierCurveTo(S, H * 1.08, -S * 2, H * 0.92, L + S * 0.4, H * 0.85); ctx.quadraticCurveTo(L + S * 0.1, H * 0.6, L, -H * 0.1);
  ctx.fillStyle = 'rgba(29,15,11,0.86)'; ctx.fill();
  let at = -all / 2;
  vaseEye(ctx, at + eye / 2, 0, eye, Math.sin(t * 1.1) * 0.5, t);
  at += eye + gap;
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: PAINT.gold }); ctx.font = face(S);
  at += room - long(text);
  for (const c of text) { const step = c === ',' ? cell * 0.45 : cell; ctx.fillText(c, at + step / 2, S * 0.04); at += step; }
  at += gap;
  ctx.font = face(S * 0.56); ctx.textAlign = 'left'; ctx.fillStyle = PAINT.sea; ctx.fillText(label, at, S * 0.10);
  ctx.restore();
}

function vaseEye(ctx, x, y, wide, look, t) {
  const [a, b] = [wide / 2, wide * 0.27];
  const shut = Math.exp(-(((t - 0.75) / 0.09) ** 2)); // blunker én gang
  ctx.save(); ctx.translate(x, y);
  const lids = () => { ctx.beginPath(); ctx.moveTo(-a, b * 0.35); ctx.quadraticCurveTo(-a * 0.1, -b * 2.0 * (1 - 0.95 * shut), a * 0.92, -b * 0.05); ctx.quadraticCurveTo(a * 0.05, b * 1.75, -a, b * 0.35); ctx.closePath(); };
  lids(); ctx.fillStyle = PAINT.cream; ctx.fill();
  ctx.save(); lids(); ctx.clip();
  for (const [r, c] of [[0.98, PAINT.ink], [0.80, PAINT.sea], [0.55, PAINT.cream], [0.44, PAINT.ink]]) { ctx.beginPath(); ctx.arc(look * a * 0.18, 0, b * r, 0, TAU); ctx.fillStyle = c; ctx.fill(); }
  ctx.beginPath(); ctx.arc(look * a * 0.18 - b * 0.14, -b * 0.16, b * 0.12, 0, TAU); ctx.fillStyle = PAINT.white; ctx.fill();
  ctx.restore();
  Object.assign(ctx, { strokeStyle: PAINT.gold, lineWidth: wide * 0.055, lineJoin: 'round', lineCap: 'round' }); lids(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-a * 0.75, -b * 1.05); ctx.quadraticCurveTo(0, -b * 2.05, a * 0.95, -b * 0.95); ctx.stroke();
  ctx.restore();
}

// Ett dommerskilt i tre. x og y er midten av skiltet i piksler, og size er høyden på plata. Det svinger opp nedenfra og faller til ro.
export function drawScore(ctx, x, y, size, t, { value = '10', seed = 1, tilt = (hash(seed, 3) - 0.5) * 0.16, stick = true } = {}) {
  if (t < 0) return;
  const k = back(t / 0.42, 1.7);
  const rock = Math.exp(-Math.max(0, t - 0.2) * 3.2) * Math.sin(Math.max(0, t - 0.2) * 11) * 0.12 + 0.012 * Math.sin(t * 1.6 + seed);
  const [W, H] = [size * 1.22, size];
  ctx.save();
  ctx.globalAlpha *= clamp(t / 0.12, 0, 1);
  // Dreier om hånda som holder pinnen.
  ctx.translate(x, y + H * 1.25); ctx.rotate(tilt + rock + (1 - k) * 0.7 * (seed % 2 ? 1 : -1)); ctx.translate(0, -H * 1.25 + (1 - k) * H * 0.9);
  const wood = (c, dark) => { const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, c); g.addColorStop(1, dark); return g; };
  if (stick) {
    ctx.beginPath(); ctx.roundRect(-size * 0.07, H * 0.3, size * 0.14, H * 0.95, size * 0.05);
    Object.assign(ctx, { strokeStyle: PAINT.ink, lineWidth: size * 0.07 }); ctx.stroke(); ctx.fillStyle = '#8a5524'; ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,0.35)'; ctx.fillRect(-size * 0.045, H * 0.5, size * 0.03, H * 0.7);
  }
  // Plata er skåret for hånd, så ingen kant er helt rett.
  const board = (grow) => {
    const [a, b] = [W / 2 + grow, H / 2 + grow];
    const j = (n) => (hash(seed, 20 + n) - 0.5) * size * 0.05;
    ctx.beginPath();
    ctx.moveTo(-a + size * 0.1, -b + j(0)); ctx.quadraticCurveTo(0, -b + j(1), a - size * 0.12, -b + j(2)); ctx.quadraticCurveTo(a, -b, a + j(3) * 0.4, -b + size * 0.13);
    ctx.quadraticCurveTo(a + j(4), 0, a + j(5) * 0.4, b - size * 0.12); ctx.quadraticCurveTo(a, b, a - size * 0.13, b + j(6)); ctx.quadraticCurveTo(0, b + j(7), -a + size * 0.12, b + j(8));
    ctx.quadraticCurveTo(-a, b, -a + j(9) * 0.4, b - size * 0.13); ctx.quadraticCurveTo(-a + j(10), 0, -a + j(11) * 0.4, -b + size * 0.12); ctx.quadraticCurveTo(-a, -b, -a + size * 0.1, -b + j(0));
    ctx.closePath();
  };
  ctx.save(); ctx.translate(0, size * 0.06); board(size * 0.035); ctx.fillStyle = PAINT.ink; ctx.fill(); ctx.restore();
  board(size * 0.035); ctx.fillStyle = PAINT.ink; ctx.fill();
  board(0); ctx.fillStyle = wood('#e9b368', '#b87431'); ctx.fill();
  ctx.save(); board(0); ctx.clip();
  // Årer som går rundt en kvist.
  const [kx, ky] = [W * (0.28 - 0.56 * hash(seed, 40)), H * (0.26 - 0.5 * hash(seed, 41))];
  ctx.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const y0 = -H / 2 + (i + 0.5) * (H / 15);
    ctx.beginPath();
    for (let j = 0; j <= 24; j++) {
      const px = -W / 2 + (j / 24) * W;
      const near = Math.exp(-(((px - kx) / (W * 0.13)) ** 2)) * Math.exp(-(((y0 - ky) / (H * 0.26)) ** 2));
      ctx[j ? 'lineTo' : 'moveTo'](px, y0 + Math.sign(y0 - ky || 1) * near * H * 0.075 + Math.sin(px / (W * 0.21) + i * 0.8) * H * 0.008);
    }
    ctx.strokeStyle = `rgba(112,58,18,${0.22 + 0.25 * hash(i, seed)})`; ctx.lineWidth = size * (0.008 + 0.012 * hash(i, seed + 1)); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(kx, ky, W * 0.035, H * 0.028, 0.2, 0, TAU); ctx.fillStyle = 'rgba(96,46,14,0.6)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,236,186,0.5)'; ctx.fillRect(-W / 2, -H / 2, W, size * 0.035);
  ctx.restore();
  meander(ctx, -W * 0.42, -H * 0.41, W * 0.84, H * 0.075, PAINT.clay);
  meander(ctx, -W * 0.42, H * 0.335, W * 0.84, H * 0.075, PAINT.clay);
  // Tallet er malt i blekk, med en lys kant under så det ser risset ut.
  const big = size * (value.length > 2 ? 0.5 : 0.76);
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'alphabetic', lineJoin: 'round' }); ctx.font = face(big);
  const base = big * 0.345;
  ctx.fillStyle = 'rgba(255,232,176,0.75)'; ctx.fillText(value, size * 0.012, base + size * 0.022);
  ctx.fillStyle = PAINT.ink; ctx.fillText(value, 0, base);
  ctx.restore();
}

// En liten signatur nede til venstre, over knappene i appene. Bruk helst navnet til spilleren som text.
export function drawSignature(ctx, w, h, t, { text = 'APEduction', x = 0.055, y = 0.782, strong = 0.62 } = {}) {
  const on = smooth(t, 0, 0.8) * strong;
  if (on <= 0) return;
  const S = 27 * unit(w, h);
  ctx.save(); ctx.globalAlpha = on; ctx.translate(w * x, h * y);
  Object.assign(ctx, { shadowColor: 'rgba(20,8,4,0.8)', shadowBlur: S * 0.35 });
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(S * 0.2, S * 0.18 * s); ctx.rotate(s * 0.45 - 0.35); leafShape(ctx, S * 0.95, S * 0.3); ctx.fillStyle = PAINT.gold; ctx.fill(); ctx.restore(); }
  Object.assign(ctx, { textAlign: 'left', textBaseline: 'middle', fillStyle: PAINT.cream }); ctx.font = face(S);
  ctx.fillText(text, S * 1.4, 0);
  ctx.restore();
}

// Et 2D-bilde som tekstur i scenen, for eksempel et dommerskilt som en i publikum holder. draw(ctx, w, h, t) tegner det.
export class Painted {
  constructor(w, h, draw) {
    this.canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.ctx = this.canvas.getContext('2d');
    this.draw = draw;
    this.texture = new THREE.CanvasTexture(this.canvas);
    Object.assign(this.texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
    this.root = new THREE.Mesh(new THREE.PlaneGeometry(w / h, 1), new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  }

  update(t) {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.draw(this.ctx, this.canvas.width, this.canvas.height, t);
    this.texture.needsUpdate = true;
    return this;
  }

  dispose() { free(this.root); this.texture.dispose(); }
}
