// Ekte gress rundt deg i den store jungelen, og løv som ligger strødd der det er tråkket. Bare med det ekstra til Quest 3, se svake.js.
// Alt er i ett kall. Tustene bor i et rutenett som følger med deg, og bare de foran deg tegnes. Skjermkortet finner selv ut hvor høyt bakken er og hva som vokser der: kartet land i villglans.js har det i siste kanal.
import * as THREE from 'three';
import { SHADE, shading } from './dagslys.js';
import { PUSH, shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { LAND, field, land } from './villglans.js';
import { Ahead } from './naert.js';
import { LONG, WIDE as ALL, roll } from './villmark.js';

const WIDE = 19;       // så stort er rutenettet, i meter. Gresset vokser ned til ingenting før kanten
const MANY = 5600;     // tuster
const BLADES = 4;      // strå i hver

// Et strå er et smalt blad med ett ledd og en spiss. x er til siden, y oppover fra 0 til 1, og z er hvilket strå det er.
function tuft() {
  const g = new THREE.InstancedBufferGeometry();
  const [position, index] = [[], []];
  for (let b = 0; b < BLADES; b++) {
    const k = position.length / 3;
    position.push(-1, 0, b, 1, 0, b, -0.72, 0.5, b, 0.72, 0.5, b, 0, 1, b);
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index);
  g.instanceCount = 0;
  return g;
}

export function jungleGrass(map) {
  const mesh = new THREE.Mesh(tuft(), new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, ...land, uPush: shared.uPush, uNoise: shared.uNoise, uGrass: { value: map } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime; uniform vec3 uWay, uSunny, uSoft; uniform sampler2D uNoise, uGrass; varying vec3 vP, vTint, vN; varying float vSun, vUp;
      ${PUSH}
      ${SHADE}
      ${LAND}
      void main() {
        const float W = ${WIDE.toFixed(1)};
        vec2 root = seed.xy;
        float away = distance(root, cameraPosition.xz), pick = fract(seed.z * 7.31 + position.z * 0.377), b = position.z;
        float near = smoothstep(0.5 * W - 1.0, 0.28 * W, away) * uRich;
        float turn = seed.w * 6.2832 + b * 2.513, wave = texture2D(uNoise, root * 0.045).r;
        vec2 out_ = vec2(sin(turn), cos(turn)), side = vec2(out_.y, -out_.x);
        vec4 here = landAt(vec3(root.x, 0.0, root.y));
        float lush = smoothstep(seed.z * 0.75, seed.z * 0.75 + 0.22, here.a), fallen = step(seed.z * 1.15 + 0.03, -here.a);
        if (near < 0.01 || (lush < 0.02 && fallen < 0.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 w; float up = position.y;
        if (fallen > 0.5) { // et vissent blad som ligger på bakken, litt krøllet
          vec2 at = root + out_ * (0.06 + 0.3 * pick);
          float long_ = (0.026 + 0.038 * pick) * near, lie = up - 0.5;
          w = vec3(at.x, landAt(vec3(at.x, 0.0, at.y)).r + 0.012 + 0.05 * long_ * 4.0 * lie * lie + 0.018 * pick * position.x, at.y);
          w.xz += out_ * lie * long_ * 2.0 + side * position.x * long_ * 0.5 * (up > 0.1 && up < 0.9 ? 1.05 : 0.22);
          vN = normalize(vec3(out_.x * lie * 1.4 + side.x * position.x * 0.4, 1.0, out_.y * lie * 1.4 + side.y * position.x * 0.4));
          vTint = mix(vec3(0.3, 0.13, 0.035), vec3(0.42, 0.28, 0.06), fract(pick * 5.0)) * (0.55 + 0.6 * fract(pick * 11.0));
          vUp = 0.8;
        } else {
          float tall = (0.17 + 0.24 * pick * pick + 0.3 * smoothstep(0.42, 0.62, wave)) * (0.55 + 0.45 * lush) * near;
          float lean = (0.25 + 0.5 * fract(pick * 3.7)) * tall;
          root += out_ * 0.05 * (0.4 + b * 0.35);
          w = vec3(root.x, here.r - 0.015 + tall * up * (1.0 - 0.18 * up), root.y);
          float gust = 0.6 + 0.6 * sin(uTime * 0.31 + w.x * 0.05 + w.z * 0.07);
          vec2 blown = gust * vec2(sin(uTime * 1.9 + w.x * 0.9 + w.z * 0.5), cos(uTime * 1.5 + w.z * 0.8)) * 0.16 * tall;
          w.xz += side * position.x * (0.006 + 0.0045 * pick + 0.0009 * away) + (out_ * lean + blown) * up * up;
          w += pushed(vec3(w.x, w.y - 0.3, w.z), up) * tall * 2.2;
          vN = normalize(vec3(out_.x * 0.5 * up, 1.0, out_.y * 0.5 * up));
          // Samme farge som bakken det vokser på, se soil() i villstoff.js, men lysere mot spissen.
          float patch_ = texture2D(uNoise, root * 0.06).r;
          vTint = textureLod(uGrass, root * 0.27, 5.0).rgb * mix(vec3(0.92, 1.02, 0.6), vec3(0.42, 0.78, 0.4), clamp(here.b * 0.8 + (patch_ - 0.5) * 1.6, 0.0, 1.0)) * (0.75 + 0.9 * patch_);
          vTint *= mix(0.62, 1.5, up) * (0.8 + 0.45 * fract(pick * 9.0)) * mix(vec3(1.0), vec3(1.25, 1.05, 0.7), step(0.86, fract(pick * 13.0)));
          vUp = up;
        }
        vSun = mix(0.1, 1.0, reaches(w + vec3(0.0, 0.05, 0.0), vec3(0.0))) * fleck(uNoise, w, here.b) ;
        vTint *= mix(0.5, 1.0, here.g);
        vP = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vTint, vN; varying float vSun, vUp;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), to = normalize(vP - cameraPosition);
        float through = pow(max(dot(to, uWay), 0.0), 3.0);
        vec3 c = vTint * (uSoft * (0.72 + 0.4 * n.y) + uSunny * vSun * (max(dot(n, uWay), 0.0) + 0.35 * vUp) + firesOn(vP, vec3(0.0, 1.0, 0.0)) * 0.8);
        c += vTint * vec3(1.2, 1.25, 0.4) * uSunny * vSun * through * vUp * 1.3;
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'gress';
  return new Blades(mesh);
}

// Løvet samler seg i hauger og drag, og mellom dem er det nesten bart.
const heaped = (x, z) => Math.max(0, Math.sin(x * 0.9 + 1.7 * Math.sin(z * 0.53)) * Math.sin(z * 1.05 + 1.4 * Math.sin(x * 0.61 + 2)));

// Hvem av tustene som er foran deg der du står, og har noe å vokse i.
class Blades {
  constructor(mesh) {
    this.mesh = mesh;
    this.list = Array.from({ length: MANY }, (_, i) => [roll(i * 1.71 + 3) * WIDE, roll(i * 2.93 + 7) * WIDE, roll(i * 4.37 + 1), roll(i * 6.11 + 5)]);
    this.ahead = new Ahead();
  }

  update(head, eye) {
    if (!this.ahead.turned(head, eye)) return;
    const { geometry } = this.mesh;
    const { seed } = geometry.attributes;
    const wrap = (a, by) => by + ((((a - by) % WIDE) + WIDE) % WIDE) - WIDE / 2;
    const at = { x: 0, z: 0 };
    const slabs = field.slabs.filter(([x, z]) => Math.hypot(x - head.x, z - head.z) < WIDE / 2 + 1);
    let n = 0;
    for (const [a, b, luck, turn] of this.list) {
      at.x = wrap(a, head.x);
      at.z = wrap(b, head.z);
      if (Math.hypot(at.x - head.x, at.z - head.z) > WIDE / 2 || at.x < 0 || at.z < 0 || at.x > ALL || at.z > LONG || !this.ahead.sees(at)) continue;
      const grows = field.grows(at.x, at.z);
      if (grows > 0 ? slabs.some(([x, z]) => Math.hypot(x - at.x, z - at.z) < 0.5) || grows < luck * 0.75 - 0.15 : -grows < luck * 1.15 - 0.1 || luck > 0.22 + 2.4 * heaped(at.x, at.z)) continue;
      seed.setXYZW(n++, at.x, at.z, luck, turn);
    }
    geometry.instanceCount = n;
    seed.needsUpdate = true;
  }

  // Alt rundt deg, når det tas bilde fra et annet sted enn der du er.
  all(head) { this.ahead.forget(); this.update(head, null); this.ahead.forget(); }
}
