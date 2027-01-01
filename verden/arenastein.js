// Steinen i søylene med ildfat, kantsteinen rundt vannet og steinene langs muren: lagdelt sandstein med hull, sprekker og slitte kanter.
// Lyset kommer fra ildfatene, og lyskasterne når de går over. Fargen i punktene sier hvor åpent det er.
import * as THREE from 'three';
import * as look from './flater.js';

// Mørkere nede ved sanden og inne i krokene mellom steinene.
// Fra punkt nummer stones er det ildfatene av jern, som er med i det samme tegnekallet. De har minus foran.
export function sheltered(geometry, stones) {
  const { position: p, normal: n } = geometry.attributes;
  const open = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) open[i] = i >= stones ? -0.9 : (0.42 + 0.58 * THREE.MathUtils.smoothstep(p.getY(i), -0.05, 0.3)) * (0.75 + 0.25 * n.getY(i));
  geometry.setAttribute('open', new THREE.BufferAttribute(open, 1));
  return geometry;
}

export function sandstone() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared,
    vertexShader: /* glsl */`
      attribute float open; uniform vec3 uBowls[8]; uniform vec4 uSpots[2];
      varying vec3 vN, vWorld, vWay, vCold; varying float vOpen, vFire, vIron;
      void main() {
        vN = normal; vWorld = position; vOpen = abs(open); vIron = step(open, 0.0);
        // Ilden samlet til ett lys: veien mot den, og hvor sterk den er.
        vec3 way = vec3(0.0, 0.02, 0.0); float all = 0.0;
        for (int i = 0; i < 8; i++) {
          vec3 to = uBowls[i] + vec3(0.0, 0.3, 0.0) - position; float far = length(to);
          float w = 7.0 * pow(max(0.0, 1.0 - far / 22.0), 2.0) / (far * far * 0.6 + 3.0);
          way += to / far * w; all += w;
        }
        vWay = way; vFire = all;
        vCold = vec3(0.13, 0.125, 0.12);
        for (int i = 0; i < 2; i++) vCold += uSpots[i].w * 0.3 * smoothstep(1.15, 0.7, length(position.xz - uSpots[i].xy) / uSpots[i].z) * vec3(0.72, 0.9, 1.0) * smoothstep(3.0, 0.5, position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; uniform float uFine;
      varying vec3 vN, vWorld, vWay, vCold; varying float vOpen, vFire, vIron;
      ${look.FINISH}
      // Høyden i steinen: lag på lag, korn, og hull der regnet har gravd.
      float rise(vec2 at) {
        vec4 big = texture2D(uNoise, at * vec2(0.5, 0.9)), fine = texture2D(uNoise, at * vec2(1.9, 3.1) + 0.37);
        float pits = smoothstep(0.4, 0.26, fine.g);
        return 0.55 * big.r + 0.3 * fine.r + 0.1 * sin((at.y + 0.12 * big.g) * 42.0) * big.b - 0.5 * pits;
      }
      void main() {
        vec3 n = normalize(vN), side = abs(n), view = cameraPosition - vWorld; float d = length(view); view /= d;
        bool flat_ = side.y > 0.7;
        // Mønsteret følger flaten. Rundt en søyle går det etter vinkelen, så det ikke hopper.
        vec3 across = flat_ ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)), up = flat_ ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec2 at = flat_ ? vWorld.xz : vec2((vWorld.x + vWorld.z * 1.3) * 0.8, vWorld.y);
        float h = rise(at);
        float near = smoothstep(14.0, 3.0, d) * uFine;
        if (near > 0.0) {
          const float S = 0.006;
          vec2 slope = vec2(rise(at + vec2(S, 0.0)), rise(at + vec2(0.0, S))) - h;
          n = normalize(n - (across * slope.x + up * slope.y) * 3.2 * near);
        }
        float stain = texture2D(uNoise, vWorld.xz * 0.23 + vWorld.y * vec2(0.11, 0.17)).r;
        float crack = smoothstep(0.022, 0.004, abs(texture2D(uNoise, at * 0.37 + 0.61).g - 0.5)) * smoothstep(0.45, 0.6, stain);
        vec3 c = mix(vec3(0.3, 0.235, 0.165), vec3(0.52, 0.43, 0.31), smoothstep(0.1, 0.75, h));
        c = mix(c, vec3(0.2, 0.17, 0.14), 0.6 * smoothstep(0.55, 0.3, stain)); // sot og gammel skitt
        c *= 1.0 - 0.7 * crack;
        c = mix(c, vec3(0.34, 0.25, 0.15), 0.6 * smoothstep(0.16, 0.0, vWorld.y + 0.1 * (stain - 0.5)) * step(0.0, n.y)); // sand som har lagt seg
        if (vIron > 0.5) c = mix(vec3(0.05, 0.042, 0.038), vec3(0.16, 0.07, 0.03), smoothstep(0.5, 0.7, stain)); // jern med rust
        vec3 l = normalize(vWay); float level = vFire * uLevels.w;
        float facing = max((dot(n, l) + 0.22) / 1.22, 0.0);
        vec3 warm = vec3(1.0, 0.5, 0.2);
        vec3 light = warm * level * (0.35 + facing) * 1.7 + warm * 0.3 * (0.55 + 0.45 * n.y) * smoothstep(13.0, 9.0, length(vWorld.xz - 33.0)) + // kantsteinen ligger langt fra ilden, og må synes så du ikke går i vannet
          vCold * (0.6 + 0.4 * n.y);
        c *= light * vOpen;
        c += warm * level * vOpen * 0.06 * pow(max(dot(n, normalize(l + view)), 0.0), 18.0) * smoothstep(0.3, 0.7, h); // kornene glimter litt
        c = mix(c, uFogColour * 0.05, fogAmount(d));
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.2 * level)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
