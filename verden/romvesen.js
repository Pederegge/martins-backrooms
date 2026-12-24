// Taket er borte. Høyt oppe står kjempestore romvesener og kikker ned på deg, som på en mus i et laboratorium.
import * as THREE from 'three';
import { billboards, shared, BILLBOARD, FINISH } from './flater.js';

// Hvor langt til siden og hvor høyt hvert av dem står, og hvor bredt hodet er, i meter.
const PLACES = [[9, 31, 17], [18, 28, 19], [14, 35, 18], [23, 30, 21], [17, 39, 20], [26, 36, 22]];
const COLOURS = [[1, 0.42, 0.12], [1, 0.62, 0.2], [1, 0.24, 0.08]];
const FOLLOW = 0.45;    // så fort bøyer de seg etter deg
const LAG = 5;          // så mange meter kan de henge etter

function material() {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uShow: { value: 1 }, uThere: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uThere;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 at = facing(place.xyz, position.xy * size, false);
        gl_Position = uThere > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uShow, uThere;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float t = uTime + vSeed * 97.0;
        // Hodet ligger litt på skakke, og vipper sakte.
        float roll = 0.16 * sin(t * 0.21) + 0.14 * (vSeed - 0.5);
        p = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * p;
        // Stor skalle øverst, smal hake nederst.
        float wide = mix(0.3, 0.86, smoothstep(-0.95, 0.25, p.y));
        float r = length(vec2(p.x / wide, (p.y - 0.02) / 0.93));
        if (r > 1.0) discard;
        float skin = texture2D(uNoise, p * vec2(0.33, 0.27) + vSeed * 5.0).r * 0.6 + texture2D(uNoise, p * 1.1 + vSeed * 9.0).g * 0.4;
        float ridge = texture2D(uNoise, vec2(abs(p.x) * 1.5, p.y * 0.35) + vSeed).b;

        // Øyet: skrått, mandelformet og lysende. q er stedet i øyet.
        vec2 q = vec2(abs(p.x) - 0.36, p.y + 0.06);
        float side = sign(p.x);
        q = mat2(0.88, -0.475, 0.475, 0.88) * q / vec2(0.28, 0.2);
        float blink = smoothstep(0.0, 0.035, abs(fract(t * (0.045 + 0.03 * vSeed)) - 0.5));
        float open = (0.6 + 0.12 * sin(t * 0.17)) * blink;
        float lid = open * (1.0 - q.x * q.x) * (1.0 + 0.25 * q.x);
        // Brynet presser det øvre lokket ned mot nesen, så blikket blir sint.
        float upper = min(lid, open * (0.34 + 0.62 * q.x));
        float ball = smoothstep(upper, upper - 0.09, q.y) * smoothstep(lid, lid - 0.09, -q.y) * step(0.02, open);

        // Hodet er nesten svart mot svart. Bare skjæret fra øynene og litt lys nedenfra viser at det er noe der.
        float glow = exp(-1.5 * dot(q, q));
        float brow = smoothstep(0.0, 0.5, q.y - upper) * smoothstep(1.5, 0.5, q.y);
        float cheek = smoothstep(0.0, 0.5, -q.y - lid) * smoothstep(2.2, 0.6, -q.y);
        float below = smoothstep(0.1, -0.85, p.y) * smoothstep(0.55, 0.93, r);
        float wrinkle = smoothstep(0.38, 0.62, ridge) * (0.35 + skin);
        vec3 c = vTint.rgb * glow * wrinkle * (0.035 * brow + 0.11 * cheek) * (0.4 + open);
        c += vec3(0.022, 0.028, 0.022) * below * wrinkle + vec3(0.004, 0.005, 0.005) * skin;
        // Dype groper rundt øynene og ved nesen.
        c *= 1.0 - 0.9 * smoothstep(0.3, 0.0, abs(abs(q.y) - max(lid, 0.0))) * smoothstep(1.35, 0.7, abs(q.x));
        c *= 1.0 - 0.8 * smoothstep(0.05, 0.0, length(vec2(abs(p.x) - 0.045, (p.y + 0.43) * 0.5)));

        // Blikket sitter på deg, men rykker litt.
        float beat = floor(t * 1.3);
        vec2 dart = 0.06 * (fract(sin(vec2(beat, beat + 7.0) * 43.7) * 1731.3) - 0.5);
        vec2 g = q * vec2(1.32, 1.0) - dart * vec2(side, 1.0);
        float far = length(g);
        float a = atan(g.y, g.x);
        float fibre = textureLod(uNoise, vec2(a * 1.59, far * 0.22 + vSeed * 3.0), 0.0).r;
        float fine = textureLod(uNoise, vec2(a * 4.775, far * 0.5 + vSeed), 0.0).g;
        // Regnbuehinnen gløder innerst og dør ut mot kanten. Rundt den er øyet mørkt og vått.
        float ring = smoothstep(0.86, 0.3, far);
        vec3 iris = mix(vTint.rgb * vec3(0.5, 0.28, 0.2), vTint.rgb * 1.5 + 0.12, ring * ring) * (0.25 + 1.35 * smoothstep(0.3, 0.75, fibre * 0.6 + fine * 0.4)) * smoothstep(0.95, 0.6, far);
        vec3 wet = vTint.rgb * 0.03 + vec3(0.05, 0.012, 0.008) * smoothstep(0.45, 0.7, fine);
        vec3 eye = wet + iris;
        float slit = smoothstep(0.11, 0.03, abs(g.x) + 0.24 * g.y * g.y) * smoothstep(0.78, 0.45, abs(g.y));
        eye *= 1.0 - slit;
        eye *= 0.12 + 0.88 * smoothstep(0.0, 0.42, upper - q.y);   // skygge fra det tunge lokket
        eye *= 0.3 + 0.7 * smoothstep(0.0, 0.2, lid + q.y);
        eye += 0.28 * smoothstep(0.1, 0.02, length((g - vec2(-0.2, 0.3)) * vec2(1.0, 1.7)));
        c = mix(c, eye, ball);
        // Lyset fra øyet legger seg som dis rundt det.
        c += vTint.rgb * exp(-2.6 * dot(q, q)) * 0.055 * open;

        // Et mørkt slør driver forbi. Man ser dem aldri helt, bare biter av gangen.
        vec2 drift = vUv * vec2(0.5, 0.38) + vSeed * 3.0 + uTime * vec2(0.011, 0.006);
        float veil = texture2D(uNoise, drift).r * 0.65 + texture2D(uNoise, drift * 2.3 - uTime * 0.009).g * 0.35;
        c *= 0.05 + 0.62 * smoothstep(0.62, 0.36, veil);

        float edge = smoothstep(1.0, 0.72, r);
        gl_FragColor = vec4(finish(c * uShow), edge * uThere);
        #include <colorspace_fragment>
      }`,
  });
}

export class Watchers {
  // many er hvor mange som kikker ned. high er 1 inne, og mer der det er åpent.
  constructor(many, high = 1) {
    this.high = high;
    this.all = PLACES.slice(0, many).map(([out, up, wide], i) => ({ out: out * high, up: up * high, wide: wide * high, turn: i * 2.4 + 0.5, x: 0, z: 0, seed: (i * 0.618 + 0.13) % 1 }));
    this.mesh = billboards(this.all.map((w, i) => ({ place: [0, 0, 0, w.seed], size: [w.wide, w.wide * 1.12], tint: [...COLOURS[i % 3], 1] })), material());
    this.mesh.renderOrder = -5; // bak røyk og lys
    this.time = 0;
    this.placed = false;
  }

  // De flytter seg etter deg, litt tregt, så du ser at de følger med. there er 0 om dagen. Da er de borte.
  update(delta, head, show, there = 1) {
    const { place } = this.mesh.geometry.attributes;
    this.time += delta;
    this.mesh.material.uniforms.uShow.value = show;
    this.mesh.material.uniforms.uThere.value = there;
    this.all.forEach((w, i) => {
      const angle = w.turn + 0.25 * Math.sin(this.time * 0.07 + i * 2);
      // Av og til bøyer ett av dem seg langt ned mot deg.
      const lean = Math.max(0, Math.sin(this.time * 0.11 + i * 1.7) - 0.55) * 0.55;
      const goal = [head.x + Math.cos(angle) * w.out, head.z + Math.sin(angle) * w.out];
      if (!this.placed || Math.hypot(goal[0] - w.x, goal[1] - w.z) > 30) [w.x, w.z] = goal;
      const soft = Math.min(1, delta * FOLLOW);
      w.x += (goal[0] - w.x) * soft;
      w.z += (goal[1] - w.z) * soft;
      const behind = Math.hypot(goal[0] - w.x, goal[1] - w.z);
      if (behind > LAG) {
        w.x += ((goal[0] - w.x) * (behind - LAG)) / behind;
        w.z += ((goal[1] - w.z) * (behind - LAG)) / behind;
      }
      place.setXYZ(i, w.x, w.up * (1 - lean) + 0.4 * Math.sin(this.time * 0.3 + i), w.z);
    });
    this.placed = true;
    place.needsUpdate = true;
  }
}
