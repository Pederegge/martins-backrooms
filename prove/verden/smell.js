// Eksplosjonene i stormen: et glimt, en ildkule som ruller opp og blir til røyk, glør som flyr i bue og en trykkbølge på vannet.
// Alt regnes ut i skjermkortet fra tiden det smalt, så hver del er én tegning og koster ingenting når det ikke smeller.
import * as THREE from 'three';
import { air } from './ruinlys.js';

const [BALLS, SPARKS, KEEP] = [13, 34, 9]; // KEEP er hvor mange som kan vare samtidig
const LONG = 2.6;                          // sekunder til den siste røyken er borte
const CALM = 0.4;                          // så lenge må det gå mellom to glimt, så det aldri blinker tett når mye smeller samtidig
export const SEA = -99;                    // gulvet når det smeller over vann

export const pool = (geometry, each) => {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  g.setAttribute('position', geometry.attributes.position);
  const born = new THREE.InstancedBufferAttribute(new Float32Array(each * KEEP * 4).fill(-99), 4); // sted og tidspunkt
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(each * KEEP * 4), 4);           // størrelse, nummer, slim og hvor gulvet er
  g.setAttribute('born', born);
  g.setAttribute('kind', kind);
  g.instanceCount = each * KEEP;
  return { g, born, kind, each };
};

export const HEAD = /* glsl */`
  attribute vec4 born, kind; uniform float uTime; varying vec2 vAt; varying float vAge, vSeed, vGoo, vFlash, vNear, vUp;
  float roll(float k) { return fract(sin(k * 12.9898 + born.w * 3.1) * 43758.5453); }
  vec3 anyWay(float k) { float a = roll(k) * 6.2832, h = roll(k + 7.0) * 2.0 - 1.0; return vec3(cos(a) * sqrt(1.0 - h * h), h, sin(a) * sqrt(1.0 - h * h)); }`;

export class Blasts {
  // smoke er hvor mange store røykskyer som blir hengende etterpå. De er bare med inne og på land, se brak.js.
  constructor(group, noise, { smoke = 0, long = LONG } = {}) {
    this.long = long;
    this.flashed = -99;
    this.next = 0;
    this.light = 0;
    this.last = -99;
    const quad = new THREE.PlaneGeometry(2, 2);
    this.fire = pool(quad, BALLS + smoke);
    this.glow = pool(quad, SPARKS);
    this.wave = pool(new THREE.RingGeometry(0.05, 1, 40, 1).rotateX(-Math.PI / 2), 1);
    const uniforms = { ...air, uNoise: noise };
    const make = (p, vertexShader, fragmentShader, more) => {
      const m = new THREE.Mesh(p.g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, ...more, vertexShader: HEAD + vertexShader, fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uDim; uniform vec3 uSoft; varying vec2 vAt; varying float vAge, vSeed, vGoo, vFlash, vNear, vUp;\n${fragmentShader}` }));
      m.frustumCulled = false;
      m.visible = false;
      group.add(m);
      return m;
    };
    // Ildkulene. Den første er glimtet, og resten ruller ut og stiger. Fargen er ferdig ganget med dekningen, så ilden lyser og røyken dekker.
    this.balls = make(this.fire, /* glsl */`
      void main() {
        float t = uTime - born.w, n = kind.y;
        vFlash = step(n, 0.5); vSeed = roll(n) * 9.0; float lazy = step(${BALLS - 0.5}, n); vGoo = lazy;
        float long_ = vFlash > 0.5 ? 0.2 : lazy > 0.5 ? 2.6 + 1.3 * roll(n + 3.0) : 1.1 + 1.4 * roll(n + 3.0);
        vAge = (t - (vFlash > 0.5 ? 0.0 : lazy > 0.5 ? 0.12 + 0.25 * roll(n + 5.0) : 0.05 * roll(n + 5.0))) / long_;
        vec3 way = anyWay(n); way.y = abs(way.y) * 0.9 + 0.1;
        float out_ = 1.0 - exp(-t * 5.0);
        vec3 c = born.xyz + way * kind.x * (0.95 * out_) * (1.0 - vFlash) + vec3(0.0, kind.x * (lazy > 0.5 ? 0.62 * (1.0 - exp(-t * 0.9)) : 0.42 * t) * (1.0 - vFlash), 0.0);
        float s = vFlash > 0.5 ? min(kind.x * 2.6, 13.0) : kind.x * ((0.34 + 0.4 * roll(n + 9.0)) * (0.45 + 1.1 * sqrt(clamp(vAge, 0.0, 1.0))) * (1.0 + 0.45 * lazy));
        vec3 view = normalize(c - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
        float a = vSeed + t * (roll(n + 11.0) - 0.5) * 1.6; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        vAt = position.xy;
        vNear = kind.w > -50.0 && vFlash < 0.5 ? smoothstep(0.7, 4.0, distance(c, cameraPosition)) : smoothstep(2.5, 11.0, distance(c, cameraPosition)); // det skal aldri dekke hele synet ditt
        vec3 w = c + (right * q.x + up * q.y) * s;
        vUp = kind.w < -50.0 ? 9.0 : (w.y - kind.w) / (0.35 * kind.x);
        gl_Position = vAge > 0.0 && vAge < 1.0 && kind.x > 0.0 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        // På land måles dybden litt nærmere deg, så skyene ikke kuttes rett av der de møter en vegg.
        if (kind.w > -50.0 && vFlash < 0.5) gl_Position.z += projectionMatrix[3][2] * 0.7 * s / max(gl_Position.w, 1.0);
      }`, /* glsl */`
      void main() {
        float r = length(vAt);
        if (vFlash > 0.5) { float f = pow(max(1.0 - r, 0.0), 2.4) * (1.0 - vAge); gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * f * uDim * vNear, 0.0); }
        else {
          float n = texture2D(uNoise, vAt * 0.16 + vSeed - vec2(0.0, vAge * 0.09)).r * 0.65 + texture2D(uNoise, vAt * 0.43 - vSeed + vAge * 0.05).g * 0.35;
          float shape = smoothstep(1.0, 0.35, r + (0.5 - n) * mix(1.1, 1.9, vGoo)) * smoothstep(1.0, 0.7, r); // borte før kanten av flaten, ellers synes den som en rett strek
          float hot = vGoo > 0.5 ? 0.3 * smoothstep(0.16, 0.0, vAge) : clamp(1.25 - vAge * 2.6 + (n - 0.5) * 2.2 - r * 0.45, 0.0, 1.0);
          vec3 flame = mix(vec3(0.5, 0.05, 0.01), mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.86, 0.52), smoothstep(0.55, 1.0, hot)), smoothstep(0.05, 0.55, hot));
          vec3 smoke = (vec3(0.10, 0.09, 0.09) + uSoft * 0.22 * n) * mix(1.0, 0.35 + 0.7 * n, vGoo);
          float a = shape * (1.0 - smoothstep(0.35, 1.0, vAge)) * mix(0.92, 0.6 * smoothstep(0.0, 0.12, vAge), vGoo) * vNear * smoothstep(0.0, 1.0, vUp);
          float lit = smoothstep(0.02, 0.35, hot);
          gl_FragColor = vec4((mix(smoke, flame, lit) * a) * uDim, a * mix(1.0, 0.55, lit));
        }
        #include <colorspace_fragment>
      }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    // Glør i bue, strukket langs farten. Treffer raketten blekkspruten, er noen av dem slim.
    this.sparks = make(this.glow, /* glsl */`
      void main() {
        float t = uTime - born.w, n = kind.y;
        vSeed = roll(n); vGoo = step(roll(n + 2.0), kind.z * 0.55); vFlash = 0.0;
        vAge = t / (0.7 + 1.1 * roll(n + 3.0));
        vec3 way = anyWay(n); way.y = abs(way.y) + 0.25;
        vec3 v = way * kind.x * (2.4 + 3.6 * roll(n + 4.0));
        float drag = (1.0 - exp(-t * 1.3)) / 1.3;
        vec3 c = born.xyz + v * drag - vec3(0.0, 5.5 * t * t, 0.0);
        vec3 fast = v * exp(-t * 1.3) - vec3(0.0, 11.0 * t, 0.0);
        vec3 view = normalize(c - cameraPosition), along = normalize(fast), across = normalize(cross(view, along) + 1e-5);
        float s = kind.x * mix(0.018, 0.06, vGoo) * (1.0 - 0.6 * vAge);
        vAt = position.xy;
        gl_Position = vAge > 0.0 && vAge < 1.0 ? projectionMatrix * viewMatrix * vec4(c + across * position.x * s + along * position.y * (s + length(fast) * mix(0.028, 0.012, vGoo)), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`, /* glsl */`
      void main() {
        float a = smoothstep(1.0, 0.2, length(vAt)) * (1.0 - vAge * vAge);
        vec3 c = vGoo > 0.5 ? vec3(0.34, 0.5, 0.16) * (0.35 + uSoft) : mix(vec3(1.0, 0.75, 0.4), vec3(0.9, 0.2, 0.03), vAge) * 1.3;
        gl_FragColor = vec4(c * a * uDim, vGoo > 0.5 ? a : 0.0);
        #include <colorspace_fragment>
      }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    // Trykkbølgen: skum som løper utover vannet under smellet.
    this.rings = make(this.wave, /* glsl */`
      uniform float uSea;
      void main() {
        float t = uTime - born.w; vAge = t / 1.3; vSeed = born.x; vGoo = 0.0; vFlash = 0.0;
        vAt = position.xz;
        float s = kind.x * 4.2 * (1.0 - exp(-t * 2.6));
        gl_Position = vAge > 0.0 && vAge < 1.0 && born.y < 40.0 ? projectionMatrix * viewMatrix * vec4(born.x + position.x * s, kind.w < -50.0 ? 0.7 : kind.w + 0.06, born.z + position.z * s, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`, /* glsl */`
      void main() {
        float r = length(vAt), n = texture2D(uNoise, vAt * 0.9 + vSeed).r;
        float a = smoothstep(0.62, 0.95, r) * smoothstep(1.0, 0.96, r) * (0.35 + 0.9 * n) * (1.0 - vAge) * (1.0 - vAge);
        gl_FragColor = vec4(mix(vec3(0.75, 0.85, 0.9) * (0.4 + uSoft), vec3(1.0, 0.6, 0.3), 0.5 * (1.0 - vAge)) * uDim, a * 0.8);
        #include <colorspace_fragment>
      }`, { depthTest: true });
    this.balls.renderOrder = 6;
    this.sparks.renderOrder = 7;
    this.rings.renderOrder = 4;
  }

  // Det smeller. size er omtrent hvor mange meter ildkulen er, og goo er sant når det traff noe levende.
  // floor er hvor høyt gulvet er. Uten det er det vann der.
  burst(at, size, goo = false, floor = SEA) {
    const k = this.next++ % KEEP;
    const now = air.uTime.value;
    const dim = now >= this.flashed && now - this.flashed < CALM;
    if (!dim) this.flashed = now;
    for (const { born, kind, each } of [this.fire, this.glow, this.wave]) {
      for (let i = 0; i < each; i++) {
        born.setXYZW(k * each + i, at.x, at.y, at.z, now);
        kind.setXYZW(k * each + i, dim && !i && each > 1 && born === this.fire.born ? 0 : size, i, goo ? 1 : 0, floor);
      }
      born.needsUpdate = kind.needsUpdate = true;
    }
    this.last = now;
    if (!dim) this.lit = now;
    this.at = at.clone();
    this.size = size;
  }

  // Smellet lyser opp det som er rundt. Kjempens blikk er ikke i bruk på havet, så lyset låner plassen dets.
  update(eye) {
    const age = air.uTime.value - this.last;
    const on = age >= 0 && age < this.long;
    this.balls.visible = this.sparks.visible = this.rings.visible = on;
    const much = on ? Math.min(1, age * 30) * Math.exp(-age * 5) * Math.min(1.3, this.size / 4.5) * Math.min(1, this.at.distanceTo(eye) / 16) : 0;
    if (much < 0.004 && !this.light) return;
    this.light = much < 0.004 ? 0 : much;
    air.uGaze.value.set(1.5, 0.72, 0.26).multiplyScalar(this.light * 1.6);
    if (!this.light) return;
    // Lyset kommer fra litt foran det som ble truffet, sett fra deg.
    const { uGazeFrom, uGazeWay, uGazeTight } = air;
    uGazeWay.value.subVectors(this.at, eye).normalize();
    uGazeFrom.value.copy(this.at).addScaledVector(uGazeWay.value, -this.size * 2.2);
    uGazeTight.value = 0.25;
  }

  get all() { return [this.balls, this.sparks, this.rings]; }

  clear() { this.last = -99; if (this.light) air.uGaze.value.set(0, 0, 0); this.light = 0; }
}
