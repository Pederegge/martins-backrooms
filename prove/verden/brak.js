// Eksplosjonene på land: de samme ildkulene som i smell.js, og i tillegg biter som slynges ut og spretter, røyk som blir hengende,
// et svidd merke med glør på gulvet, og lys på veggene og gulvet rundt. Alt regnes ut i skjermkortet fra tiden det smalt.
import * as THREE from 'three';
import { shared } from './flater.js';
import { air } from './ruinlys.js';
import { Blasts, HEAD, SEA, pool } from './smell.js';

const BITS = 20;     // biter i hvert smell
const SMOKE = 6;     // skyer som blir hengende
const RESTS = 3.4;   // sekunder til bitene er borte
const BURNT = 11;    // og til merket på gulvet er borte

// En bit av noe som gikk i stykker: en kantete stein som ikke er lik på noen kant.
function chunk() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const k = 0.75 + 0.45 * Math.abs(Math.sin(x * 7.1 + y * 3.3 + z * 5.7));
    position.setXYZ(i, x * k * 1.25, y * k * 0.65, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export class Booms extends Blasts {
  constructor(group, noise) {
    super(group, noise, { smoke: SMOKE, long: BURNT });
    const g = chunk();
    this.bits = pool(g, BITS);
    this.bits.g.setAttribute('normal', g.attributes.normal);
    this.burnt = pool(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), 1);
    const make = (p, order, more) => {
      const m = new THREE.Mesh(p.g, new THREE.ShaderMaterial({ uniforms: { ...air, uNoise: noise }, ...more }));
      Object.assign(m, { frustumCulled: false, visible: false, renderOrder: order });
      group.add(m);
      return m;
    };
    this.chunks = make(this.bits, 0, {
      // To buer og så ligger den. Når den treffer gulvet, regnes ut fra farten.
      vertexShader: /* glsl */`${HEAD}
        varying vec3 vN; varying float vHot, vTone;
        void main() {
          float t = uTime - born.w, n = kind.y;
          vec3 way = anyWay(n + 40.0); way.y = 0.35 + 0.65 * abs(way.y);
          vec3 v = way * (2.6 + 2.0 * kind.x * (0.5 + roll(n + 41.0)));
          float over = max(born.y - kind.w, 0.02), size = kind.x * (0.018 + 0.034 * roll(n + 42.0) * roll(n + 43.0)) + 0.008;
          float first = (v.y + sqrt(v.y * v.y + 2.0 * 9.8 * over)) / 9.8, up2 = 0.32 * (9.8 * first - v.y), second = 2.0 * up2 / 9.8;
          float a = min(t, first), b = clamp(t - first, 0.0, second);
          vec3 c = born.xyz + vec3(v.x, 0.0, v.z) * (a + 0.4 * b);
          c.y = kind.w + size * 0.5 + (t < first ? over + v.y * a - 4.9 * a * a : up2 * b - 4.9 * b * b);
          float s = size * smoothstep(${RESTS.toFixed(1)}, ${(RESTS - 0.6).toFixed(1)}, t);
          float turn = (a + 0.5 * b) * (6.0 + 14.0 * roll(n + 44.0)) + n;
          vec3 k = anyWay(n + 50.0); float co = cos(turn), si = sin(turn);
          vec3 p = position * co + cross(k, position) * si + k * dot(k, position) * (1.0 - co);
          vN = normal * co + cross(k, normal) * si + k * dot(k, normal) * (1.0 - co);
          vHot = exp(-t * (2.2 + 3.5 * roll(n + 45.0))) * step(0.35, roll(n + 46.0)); vTone = roll(n + 47.0);
          gl_Position = t > 0.0 && t < ${RESTS.toFixed(1)} && kind.w > -50.0 ? projectionMatrix * viewMatrix * vec4(c + p * s, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uDim; varying vec3 vN; varying float vHot, vTone;
        void main() {
          vec3 n = normalize(vN);
          vec3 c = mix(vec3(0.05, 0.036, 0.026), vec3(0.17, 0.1, 0.05), vTone) * (0.6 + 0.4 * n.y) + vec3(1.0, 0.33, 0.05) * vHot * (0.75 + 0.35 * n.x);
          gl_FragColor = vec4(c * uDim, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.scars = make(this.burnt, 1, {
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`${HEAD}
        void main() {
          float t = uTime - born.w; vAge = t; vSeed = fract(born.x * 1.7 + born.z * 2.3) * 7.0; vAt = position.xz;
          float s = kind.x * 0.62 * (1.0 - exp(-t * 18.0));
          bool here = t > 0.0 && t < ${BURNT.toFixed(1)} && kind.w > -50.0 && born.y - kind.w < kind.x * 0.6;
          gl_Position = here ? projectionMatrix * viewMatrix * vec4(born.x + position.x * s, kind.w + 0.02, born.z + position.z * s, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uDim; varying vec2 vAt; varying float vAge, vSeed;
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x);
          float n = texture2D(uNoise, vAt * 0.35 + vSeed).r, rays = texture2D(uNoise, vec2(a * 0.95 + vSeed, 0.5)).r;
          float dark = smoothstep(0.95, 0.2, r + 0.55 * (0.5 - n) + 0.5 * (0.5 - rays)) * smoothstep(1.0, 0.85, r);
          float cracks = smoothstep(0.07, 0.0, abs(texture2D(uNoise, vAt * 0.6 - vSeed).g - 0.5));
          vec3 glow = vec3(1.0, 0.28, 0.04) * (cracks * smoothstep(0.75, 0.1, r) + 0.5 * smoothstep(0.5, 0.0, r) * n) * exp(-vAge * 1.1);
          float fade = smoothstep(${BURNT.toFixed(1)}, ${(BURNT - 3).toFixed(1)}, vAge);
          gl_FragColor = vec4(glow * dark * uDim, dark * 0.86 * fade);
          #include <colorspace_fragment>
        }`,
    });
  }

  burst(at, size, goo = false, floor = SEA) {
    super.burst(at, size, goo, floor);
    const now = air.uTime.value;
    const nth = (this.next - 1) % (this.burnt.born.count);
    for (const { born, kind, each } of [this.bits, this.burnt]) {
      for (let i = 0; i < each; i++) { born.setXYZW(nth * each + i, at.x, at.y, at.z, now); kind.setXYZW(nth * each + i, size, i, 0, floor); }
      born.needsUpdate = kind.needsUpdate = true;
    }
  }

  update(eye) {
    super.update(eye);
    const now = air.uTime.value, age = now - this.last;
    this.chunks.visible = age >= 0 && age < RESTS;
    this.scars.visible = age >= 0 && age < BURNT;
    for (const m of [this.balls, this.sparks, this.rings]) m.visible = age >= 0 && age < 4.4;
    // Lyset følger bare de smellene som fikk et glimt, så det ikke blinker når mye smeller tett.
    const since = now - (this.lit ?? -99);
    const much = since >= 0 && since < 1.6 ? Math.min(1, since * 25) * Math.exp(-since * 3.6) * Math.min(1.6, this.size / 2) : 0;
    if (much > 0.01) { shared.uBlast.value.set(this.at.x, this.at.y + 0.5, this.at.z, much); this.shone = true; }
    else if (this.shone) { shared.uBlast.value.w = 0; this.shone = false; }
  }

  get all() { return [...super.all, this.chunks, this.scars]; }

  clear() { super.clear(); this.lit = -99; if (this.shone) shared.uBlast.value.w = 0; this.shone = false; for (const m of this.all) m.visible = false; }
}
