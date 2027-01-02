// Veggen av skyer i stormen, bare på Quest 3: tårn av bølgende sky hele veien rundt havet, lavest mot det lyse stedet du kjører mot. Lyn lyser dem opp innenfra.
// Formen er regnet ut på forhånd (verktoy/skyvegg.py) og ligger i ett bilde: hvilken vei skyen vender, hvor dypt det er i krokene, og hvor den slutter. Derfor er det to oppslag i bildet og ett kall.
// Den følger uRainy, så alt er borte når det klarner før tsunamien. Selve bølgen er ikke rørt.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { streaks } from './striper.js';

const smooth = THREE.MathUtils.smoothstep;

const sheet = { value: null };
export async function loadWall() {
  sheet.value ??= await new THREE.TextureLoader().loadAsync(new URL('./bilder/skyvegg.webp', import.meta.url).href)
    .then((map) => Object.assign(map, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, colorSpace: THREE.NoColorSpace, anisotropy: 2, premultiplyAlpha: false }));
}

const LEAST = 2.6; // sekunder mellom hver gang det lyser inne i skyene. Det stiger og synker rolig, det er aldri et blink

// Gløden rundt lykta på baugen og øynene til blekkspruten, i ett kall. Den er lagt i rommet der lyset er, ikke over hele bildet.
export function halos() {
  const eye = [0.95, 0.5, 0.1], mesh = streaks([{ at: [0, -99, 0], size: [0.6, 0.6], tint: [0.2, 0.1, 0.028], round: true }, { at: [0, -99, 0], size: [0.24, 0.24], tint: [0.42, 0.28, 0.12], round: true },
    ...[0, 1].flatMap(() => [{ at: [0, -99, 0], size: [17, 17], tint: eye.map((c) => c * 0.34), round: true, pull: 14 }, { at: [0, -99, 0], size: [0.15, 0.0045], tint: eye.map((c) => c * 0.8), pull: 14 }])]);
  const { place } = mesh.geometry.attributes, p = new THREE.Vector3();
  mesh.name = 'glød';
  // lamp er stedet til lykta, og kraken er null når den er under.
  mesh.userData.follow = (lamp, kraken, time) => {
    for (const i of [0, 1]) place.setXYZ(i, ...lamp);
    for (const i of [0, 1]) { if (kraken) kraken.root.localToWorld(p.copy(kraken.eyes[i])); else p.set(0, -999, 0); place.setXYZ(2 + i * 2, ...p); place.setXYZ(3 + i * 2, ...p); }
    place.needsUpdate = true; mesh.material.uniforms.uDim.value = 0.88 + 0.12 * Math.sin(time * 7.1) * Math.sin(time * 3.3);
  };
  return mesh;
}

export class CloudWall {
  constructor(group) {
    this.wait = 1.5;
    this.uniforms = { ...air, uNoise: shared.uNoise, uSheet: sheet, uMuch: { value: 0 }, uInside: { value: new THREE.Vector4(0, 0.2, 0, 0) }, uBlown: { value: 0 } };
    const g = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = vec3(position.x, position.y * 1.75 - 0.03, position.z); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vWay, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise, uSheet; uniform float uMuch, uBlown; uniform vec4 uInside; varying vec3 vWay;
        ${DUSTY}
        void main() {
          vec3 w = normalize(vWay); float turn = atan(w.x, -w.z), y = vWay.y / max(length(vWay.xz), 0.001), gap = atan(uWay.x, -uWay.z);
          float off = abs(mod(turn - gap + 3.14159, 6.28318) - 3.14159); // hvor langt du ser fra det lyse stedet
          float sunk = mix(0.5, 0.0, smoothstep(0.1, 1.9, off));      // der du kjører, er de lave, og bak deg står de over deg
          // Skyene velter: bildet dras litt fram og tilbake av en støy som stiger.
          vec2 q = vec2(turn / 6.28318 * 2.0, (y + sunk) / 1.5);
          vec2 roll_ = vec2(texture2D(uNoise, vec2(q.x * 2.1, q.y * 0.5 - uTime * 0.011)).r, texture2D(uNoise, vec2(q.x * 2.1 + 0.4, q.y * 0.5 - uTime * 0.014)).g) - 0.5;
          vec2 at = q + vec2(-uBlown * 0.00011, 0.0) + roll_ * vec2(0.012, 0.022);
          vec4 far = texture2D(uSheet, at, 0.4), near = texture2D(uSheet, vec2(at.x * 2.0 + 0.31 - uBlown * 0.00016, (y + sunk * 0.42) / 0.75 + roll_.y * 0.03 + 0.1), 0.9);
          // To rekker: høye tårn bak og lavere, mørkere skyer foran.
          float front = near.a; vec4 s = mix(far, near, front); float a = max(far.a, front);
          if (a < 0.004) discard;
          vec3 n = vec3((s.xy * 2.0 - 1.0) * 0.85, 0.0); n.z = sqrt(max(1.0 - dot(n.xy, n.xy), 0.02)); // z peker mot deg
          vec2 out_ = w.xz / max(length(w.xz), 0.001); vec3 right = vec3(-out_.y, 0.0, out_.x), N = normalize(right * n.x + vec3(0.0, 1.0, 0.0) * n.y - vec3(out_.x, 0.0, out_.y) * n.z);
          float deep = s.z, sun = max(dot(N, uWay) * 0.6 + 0.4, 0.0), open = exp(-off * off * 1.1);
          vec3 c = mix(vec3(0.005, 0.008, 0.012), vec3(0.07, 0.092, 0.108), (0.3 + 0.7 * deep) * clamp(0.55 + 0.6 * n.y, 0.0, 1.2)) * (1.0 - 0.35 * front);
          c += vec3(0.62, 0.58, 0.6) * (0.03 + open) * pow(sun, 2.2) * (0.25 + 0.75 * deep) * 0.5;                    // lyset fra åpningen treffer sidene som vender dit
          c += vec3(0.95, 0.88, 0.86) * open * (1.0 - a) * a * 1.1 * smoothstep(0.45, 0.7, q.y);                                                  // og gjør de tynne kantene hvite
          c += vec3(0.02, 0.05, 0.052) * smoothstep(0.35, -0.02, y) * (0.5 - 0.5 * n.y);                              // grønt skjær opp fra sjøen
          // Lynet inne i skyen: sterkest der det er dypt, så tårnene foran blir stående mørke mot det.
          float d = mod(turn - uInside.x + 3.14159, 6.28318) - 3.14159; vec2 to = vec2(d * 0.8, y - uInside.y);
          float core = exp(-dot(to, to) * uInside.w), lump = 0.35 + 1.15 * (1.0 - deep) + 0.5 * max(dot(n.xy, normalize(-to + 1e-3)), 0.0);
          c += vec3(0.42, 0.6, 1.0) * uInside.z * core * lump * 0.62 * (1.0 - 0.6 * front);
          c += vec3(0.72, 0.84, 1.0) * uInside.z * core * core * core * 0.3 * (1.0 - front);
          c += uBolt * vec3(0.3, 0.4, 0.52) * (0.25 + 0.75 * deep);
          c = mix(c, uGlowing * 0.42 + uSoft * 0.14, 0.62 * smoothstep(0.16, -0.01, y));                              // dis nederst, så de står bak sjøen
          gl_FragColor = vec4(tone(c), a * uMuch * smoothstep(-0.03, 0.03, y));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.name = 'skyvegg'; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.mesh.renderOrder = -1; // etter himmelen, før skypumpene og sjøen
    group.add(this.mesh);
  }

  // much er hvor mye av uværet som er her, og blown hvor langt vinden har dratt.
  update(delta, much, blown) {
    const { uMuch, uInside, uBlown } = this.uniforms, { value: spark } = uInside;
    uMuch.value = smooth(much, 0.02, 0.6); uBlown.value = blown; this.mesh.visible = Boolean(sheet.value) && uMuch.value > 0.01;
    if (!this.mesh.visible) return;
    this.wait -= delta;
    if (this.wait < 0) { this.wait = LEAST + 3 * Math.random(); this.age = 0; spark.set(Math.atan2(air.uWay.value.x, -air.uWay.value.z) + (Math.random() - 0.5) * 2.6, 0.12 + 0.34 * Math.random(), 0, 9 + 12 * Math.random()); this.power = 0.7 + 0.6 * Math.random(); }
    this.age = (this.age ?? 9) + delta;
    spark.z = this.power ? this.power * smooth(this.age, 0, 0.16) * (1 - smooth(this.age, 0.3, 1.5)) : 0;
  }
}
