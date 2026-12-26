// Vannet som spruter: kronen som reiser seg der noe treffer, dråpene og disen, og ringene og skummet som blir igjen på flaten.
// Skjermkortet regner ut hvor alt er, ut fra når det begynte. Alt vannet er tre tegnekall, og ingenting når det er stille.
import * as THREE from 'three';
import { shared } from './flater.js';

const DROPS = 720;
const CROWNS = 8;
const RINGS = 26;
const GRAVITY = 9.8;
const [DROP, MIST, BUBBLE] = [0, 1, 2];
const TAU = Math.PI * 2;

const roll = (a, b) => a + (b - a) * Math.random();
const { clamp } = THREE.MathUtils;

// uLit er lyset der du er. Vannet er lyst i kantene, der det speiler himmelen eller lampene, og blågrønt der du ser gjennom det.
const COMMON = /* glsl */`
  uniform float uLit, uFog; uniform vec3 uFogColour;
  const vec3 SKY = vec3(0.86, 0.97, 1.0), BODY = vec3(0.1, 0.4, 0.43);
  vec3 far(vec3 c, float d) { return mix(c, uFogColour, 1.0 - exp(-pow(d * uFog, 1.35))); }`;

const dropShader = {
  vertexShader: /* glsl */`
    attribute vec4 from, speed, more; // sted og når, fart og størrelse, og slag, levetid, vannflate og et tilfeldig tall
    uniform float uTime; varying vec2 vAt; varying float vKind, vFade, vSeed, vFar, vLong;
    void main() {
      float age = uTime - from.w, life = more.y;
      vAt = position.xy; vKind = more.x; vSeed = more.w;
      gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
      if (age < 0.0 || age > life) return;
      if ((cameraPosition.y < more.z) != (vKind > 1.5)) return; // spruten ses bare ovenfra, og boblene bare nedenfra
      float t = age / life;
      vec3 p = from.xyz, v = speed.xyz; float size = speed.w;
      if (vKind < 0.5) { p += v * age; p.y -= ${(GRAVITY / 2).toFixed(2)} * age * age; v.y -= ${GRAVITY.toFixed(2)} * age; if (p.y < more.z - 0.02) return; }
      else if (vKind < 1.5) { p += v * (1.0 - exp(-3.2 * age)) / 3.2; p.y -= 0.35 * age * age; size *= 0.6 + 1.8 * sqrt(t); v = vec3(0.0); }
      else { p += v * (1.0 - exp(-4.0 * age)) / 4.0; p.y += 0.55 * age; p.xz += 0.02 * vec2(sin(age * 9.0 + vSeed * 40.0), cos(age * 7.0 + vSeed * 70.0)); if (p.y > more.z) return; v = vec3(0.0); }
      vec4 eye = viewMatrix * vec4(p, 1.0);
      vFar = -eye.z;
      // En dråpe i fart er lang og smal.
      vec2 way = (viewMatrix * vec4(v, 0.0)).xy; float fast = length(way);
      way = fast > 0.05 ? way / fast : vec2(0.0, 1.0);
      vLong = vKind < 0.5 ? 1.0 + min(2.2, fast * 0.65) : 1.0;
      eye.xy += (way * position.y * vLong + vec2(way.y, -way.x) * position.x) * size;
      vFade = smoothstep(0.14, 0.4, vFar) * (vKind < 0.5 ? smoothstep(1.0, 0.8, t) : vKind < 1.5 ? smoothstep(0.0, 0.12, t) * (1.0 - t) * (1.0 - t) : smoothstep(1.0, 0.7, t));
      gl_Position = projectionMatrix * eye;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec2 vAt; varying float vKind, vFade, vSeed, vFar, vLong;
    ${COMMON}
    void main() {
      vec2 p = vAt; float r = length(p);
      if (r > 1.0) discard;
      vec3 c; float a;
      if (vKind > 0.5 && vKind < 1.5) {
        float n = texture2D(uNoise, p * 0.23 + vSeed * 7.0).r * 0.65 + texture2D(uNoise, p * 0.7 - vSeed * 3.0).g * 0.35;
        a = smoothstep(1.0, 0.15, r) * smoothstep(0.28, 0.72, n) * 0.5;
        c = SKY * 0.9;
      } else {
        if (vKind < 0.5) { p.x *= mix(1.0, 1.75, smoothstep(0.2, -1.0, p.y) * step(1.2, vLong)); r = length(p); if (r > 1.0) discard; }
        float up = sqrt(max(0.0, 1.0 - r * r)), rim = pow(1.0 - up, 1.6);
        float shine = smoothstep(0.32, 0.08, length(p - vec2(-0.3, 0.38))), low = smoothstep(0.75, 0.2, length(p - vec2(0.2, -0.5)));
        c = mix(BODY * 1.9, SKY, clamp(0.35 + rim * 0.9 + 0.5 * low, 0.0, 1.0)) + shine * 1.3;
        a = vKind < 0.5 ? clamp(0.42 + 0.5 * rim + 0.35 * low + shine, 0.0, 1.0) : clamp(0.08 + 0.75 * rim * rim + shine, 0.0, 1.0);
        a *= smoothstep(1.0, 0.86, r);
      }
      gl_FragColor = vec4(far(c * uLit, vFar), a * vFade);
      #include <colorspace_fragment>
    }`,
};

const crownShader = {
  vertexShader: /* glsl */`
    attribute vec4 from, shape, lean; // sted og når, bredde, høyde, levetid og et tilfeldig tall, og veien den heller
    uniform float uTime; varying vec2 vAt; varying float vAge, vSeed, vEdge, vFar;
    void main() {
      float age = uTime - from.w, t = age / shape.z, a = uv.x * ${TAU.toFixed(5)}, h = uv.y;
      vAt = uv; vAge = t; vSeed = shape.w;
      gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
      if (t < 0.0 || t > 1.0 || cameraPosition.y < from.y) return;
      // Tungene i kanten er ulike, så den ligner aldri på en krone på papir.
      float s = shape.w * 60.0;
      float tongue = 0.5 * sin(a * 5.0 + s) + 0.3 * sin(a * 9.0 + s * 1.7) + 0.2 * sin(a * 16.0 - s);
      float tall = shape.y * sin(3.14159 * pow(t, 0.62)) * (1.0 + 0.32 * tongue * h);
      vec2 way = vec2(cos(a), sin(a));
      tall *= max(0.35, 1.0 + 0.4 * dot(way, lean.xz)); // høyest den veien hånden gikk
      float wide = shape.x * (0.45 + 0.95 * sqrt(t)) * (1.0 + 0.08 * tongue) + tall * h * h * 0.42;
      vec3 p = from.xyz + vec3(way.x * wide, tall * h - 0.015, way.y * wide);
      p.xz += lean.xz * shape.y * (h * 0.8 + 0.3) * t;
      vec3 n = normalize(vec3(way.x, -0.45 * h, way.y));
      vEdge = 1.0 - abs(dot(n, normalize(cameraPosition - p)));
      vec4 eye = viewMatrix * vec4(p, 1.0); vFar = -eye.z;
      gl_Position = projectionMatrix * eye;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec2 vAt; varying float vAge, vSeed, vEdge, vFar;
    ${COMMON}
    void main() {
      // Hinna rives opp ovenfra. Støyen går rundt uten skjøt.
      float a = vAt.x * ${TAU.toFixed(5)}; vec2 round_ = vec2(cos(a), sin(a));
      float n = texture2D(uNoise, round_ * 0.34 + vec2(vSeed * 5.0, vAt.y * 0.2 - vAge * 0.12)).r * 0.6 + texture2D(uNoise, round_ * 1.3 + vec2(vSeed * 9.0, vAt.y * 0.62 - vAge * 0.3)).g * 0.4;
      float torn = 0.22 + 0.34 * vAt.y + 0.36 * vAge;
      float left = n - torn;
      if (left < 0.0) discard;
      float lace = smoothstep(0.12, 0.0, left);
      float streak = smoothstep(0.45, 0.7, texture2D(uNoise, vec2(vAt.x * 2.0 + vSeed, vAt.y * 0.1)).b);
      float bright = clamp(0.25 + pow(vEdge, 2.0) * 0.7 + lace * 0.75 + streak * 0.25 + 0.25 * vAt.y, 0.0, 1.15);
      vec3 c = mix(BODY * 1.4, SKY, min(1.0, bright));
      float alpha = clamp(0.16 + 0.62 * bright, 0.0, 0.92) * smoothstep(1.0, 0.72, vAge) * smoothstep(0.0, 0.02, left) * smoothstep(0.12, 0.35, vFar);
      gl_FragColor = vec4(far(c * uLit, vFar), alpha);
      #include <colorspace_fragment>
    }`,
};

const ringShader = {
  vertexShader: /* glsl */`
    attribute vec4 from, shape; // sted og når, og bredde, levetid, hvor mye skum og et tilfeldig tall
    uniform float uTime; varying vec2 vAt; varying float vAge, vLife, vWide, vFoam, vSeed; varying vec3 vP;
    void main() {
      vAge = uTime - from.w; vLife = shape.y; vWide = shape.x; vFoam = shape.z; vSeed = shape.w;
      gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
      if (vAge < 0.0 || vAge > vLife) return;
      vAt = position.xz * shape.x;
      vP = from.xyz + vec3(vAt.x, 0.0, vAt.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec2 vAt; varying float vAge, vLife, vWide, vFoam, vSeed; varying vec3 vP;
    ${COMMON}
    void main() {
      float r = length(vAt), t = vAge / vLife, fade = (1.0 - t) * (1.0 - t);
      if (r > vWide) discard;
      vec3 to = vP - cameraPosition; float away = length(to);
      // Bølgene går utover, tettest og høyest i fronten. Den siden som vender bort fra deg, speiler det lyse.
      float bent = r * (1.0 + 0.09 * (texture2D(uNoise, vP.xz * 0.35).r - 0.5));
      float front = vWide * (1.0 - exp(-2.1 * t)) * 0.98;
      float pack = smoothstep(front + 0.05, front - 0.02, bent) * smoothstep(front - 0.62 * vWide, front, bent);
      float slope = cos((bent - front) * mix(34.0, 17.0, t) / max(0.5, vWide)) * pack * fade * smoothstep(0.0, 0.06, vAge);
      slope *= 0.4 + 0.6 * abs(dot(vAt / max(r, 0.01), normalize(to.xz + 0.0001))) ;
      float light = max(0.0, slope), dark = max(0.0, -slope);
      // Skummet flyter ut i en flekk og går i oppløsning som blonder.
      float net = texture2D(uNoise, vP.xz * 0.5 + vSeed * 3.0 + vAge * 0.012).r * 0.55 + texture2D(uNoise, vP.xz * 1.7 - vSeed + vAge * 0.02).g * 0.45;
      float patch_ = vWide * (0.2 + 0.32 * sqrt(t));
      float foam = vFoam * smoothstep(patch_, patch_ * 0.35, bent) ;
      foam = foam > 0.0 ? smoothstep(0.0, 0.1, net - (1.0 - 0.5 * foam) + 0.12 * (1.0 - t)) * smoothstep(1.0, 0.6, t) : 0.0;
      float a = max(light * 0.75, dark * 0.4);
      vec3 c = mix(BODY * 0.45, SKY, light / max(0.001, light + dark));
      c = mix(c, vec3(0.93, 1.0, 1.0), foam); a = max(a, foam * 0.85) * smoothstep(vWide, vWide * 0.85, r);
      if (a < 0.004) discard;
      gl_FragColor = vec4(far(c * uLit, away), a);
      #include <colorspace_fragment>
    }`,
};

// Mange av den samme formen i ett tegnekall. names er det hver av dem har for seg selv, fire tall per navn.
class Many {
  constructor(scene, base, count, names, shader, uniforms, order) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    this.sets = names.map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(name === 'from' ? -99 : 0), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    g.instanceCount = count;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...shader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
    Object.assign(this, { count, next: 0, until: 0 });
  }

  add(end, ...values) {
    const i = this.next++ % this.count;
    this.sets.forEach((a, k) => { a.setXYZW(i, ...values[k]); a.needsUpdate = true; });
    this.until = Math.max(this.until, end);
  }

  clear() { this.sets[0].array.fill(-99); this.sets[0].needsUpdate = true; this.until = 0; }
}

export class Spray {
  constructor(scene, lit) {
    this.time = { value: 0 };
    const uniforms = { uTime: this.time, uLit: lit, uNoise: shared.uNoise, uFog: shared.uFog, uFogColour: shared.uFogColour };
    this.rings = new Many(scene, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), RINGS, ['from', 'shape'], ringShader, uniforms, 5);
    this.crowns = new Many(scene, new THREE.PlaneGeometry(1, 1, 40, 6), CROWNS, ['from', 'shape', 'lean'], crownShader, uniforms, 6);
    this.drops = new Many(scene, new THREE.PlaneGeometry(2, 2), DROPS, ['from', 'speed', 'more'], dropShader, uniforms, 7);
    this.all = [this.rings, this.crowns, this.drops];
  }

  // En ring på flaten. foam er hvor mye skum den legger igjen, fra 0 til 1, og late hvor lenge det er til den begynner.
  ring(x, y, z, wide, { foam = 0, seconds = 1.6, late = 0 } = {}) {
    const from = this.time.value + late;
    this.rings.add(from + seconds, [x, y + 0.012 + 0.004 * Math.random(), z, from], [wide, seconds, foam, Math.random()]);
  }

  // Noe treffer vannet. hard går fra 0 til 1, og push er farten det tar med seg bortover, i meter i sekundet.
  burst(x, y, z, hard, push = null) {
    const now = this.time.value;
    const [px, pz] = [clamp(push?.x ?? 0, -4, 4), clamp(push?.z ?? 0, -4, 4)];
    const along = Math.hypot(px, pz);
    const size = 0.35 + 0.65 * hard;
    this.ring(x, y, z, 0.35 + 1.5 * hard, { foam: 0.35 + 0.65 * hard, seconds: 1.3 + 1.5 * hard });
    if (hard > 0.09) {
      const wide = 0.05 + 0.19 * hard;
      const life = 0.34 + 0.34 * hard;
      this.crowns.add(now + life, [x, y, z, now], [wide, 0.07 + 0.46 * hard, life, Math.random()], [px * 0.22, 0, pz * 0.22, 0]);
    }
    const drop = (vx, vy, vz, r, off = 0) => {
      const life = (vy + Math.sqrt(vy * vy + 0.2)) / GRAVITY + 0.05;
      const way = Math.atan2(vz, vx);
      this.drops.add(now + life, [x + Math.cos(way) * off, y + 0.01, z + Math.sin(way) * off, now], [vx, vy, vz, r], [DROP, life, y, Math.random()]);
      return life;
    };
    // Strålene: noen få retninger der dråpene følger etter hverandre, de største bakerst.
    const jets = Math.round(4 + 7 * hard);
    const turn = Math.random() * TAU;
    for (let j = 0; j < jets; j++) {
      const a = turn + ((j + roll(-0.3, 0.3)) / jets) * TAU;
      const out = roll(0.35, 1) * (0.5 + 1.1 * hard);
      const up = roll(0.75, 1.25) * (0.9 + 2.5 * hard);
      const many = Math.round(3 + 6 * hard);
      for (let i = 0; i < many; i++) {
        const k = 1 - 0.55 * (i / many);
        const life = drop(Math.cos(a) * out * k + px * k * 0.8 + roll(-0.08, 0.08), up * k + 0.12 * along, Math.sin(a) * out * k + pz * k * 0.8 + roll(-0.08, 0.08), roll(0.004, 0.0095) * (0.6 + size) * (1.5 - 0.6 * k), 0.05 + 0.2 * hard);
        // Der den største lander, blir det en liten ring til.
        if (i === 1 && j % 2 === 0) this.ring(x + (Math.cos(a) * out * k + px * k * 0.8) * life, y, z + (Math.sin(a) * out * k + pz * k * 0.8) * life, roll(0.1, 0.2), { seconds: 0.8, late: life - 0.05 });
      }
    }
    // Fint yr mellom strålene, og dis over de store.
    for (let i = 0; i < 14 + 84 * hard; i++) {
      const a = Math.random() * TAU;
      const out = roll(0.1, 1.1) * (0.5 + hard);
      drop(Math.cos(a) * out + px * roll(0.3, 0.9), roll(0.5, 1.5) * (0.8 + 2.1 * hard), Math.sin(a) * out + pz * roll(0.3, 0.9), roll(0.0022, 0.005), 0.12 * hard);
    }
    if (hard > 0.15) {
      for (let i = 0; i < 2 + 7 * hard; i++) {
        const life = roll(0.45, 0.8) * (0.7 + 0.6 * hard);
        this.drops.add(now + life, [x + roll(-0.15, 0.15) * hard, y + 0.06, z + roll(-0.15, 0.15) * hard, now + 0.03], [roll(-0.6, 0.6) + px * 0.5, roll(0.5, 2.6) * (0.3 + hard), roll(-0.6, 0.6) + pz * 0.5, roll(0.09, 0.2) * size], [MIST, life, y, Math.random()]);
      }
    }
  }

  // Bobler under vann. De stiger og blir borte i flaten.
  bubbles(x, y, z, surface, many, push = { x: 0, y: 0, z: 0 }) {
    const now = this.time.value;
    for (let i = 0; i < many; i++) {
      const life = roll(0.7, 1.7);
      this.drops.add(now + life, [x + roll(-0.05, 0.05), y + roll(-0.05, 0.05), z + roll(-0.05, 0.05), now + roll(0, 0.08)], [push.x * roll(0.2, 0.6) + roll(-0.2, 0.2), push.y * 0.3 + roll(-0.1, 0.2), push.z * roll(0.2, 0.6) + roll(-0.2, 0.2), roll(0.004, 0.015)], [BUBBLE, life, surface, Math.random()]);
    }
  }

  update(delta) {
    this.time.value += delta;
    for (const m of this.all) m.mesh.visible = this.time.value < m.until;
  }

  clear() { for (const m of this.all) m.clear(); this.time.value = 0; }
}
