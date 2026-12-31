// Bilderøret som spillene vises på, brukt av TV-en og spillemaskinen i lobbyen. Punktene er tall i paletten, så et bilde er under 60 kB.
import * as THREE from 'three';
import { COLOURS } from './piksler.js';

// w og h er hele bildet i punkter, og rows er hvor mye av det som er selve skjermen. Er det mer under, er det et skilt, og det får ikke mørke hjørner.
export function screenMaterial(data, w, h, rows = h) {
  const map = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  const colours = new THREE.DataTexture(new Uint8Array(COLOURS * 4).fill(255), COLOURS, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  for (const t of [map, colours]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uColours: { value: colours }, uLight: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vEye; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vEye = normalize(normalMatrix * normal) * dot(normalize(-at.xyz), normalize(normalMatrix * normal)); gl_Position = projectionMatrix * at; }',
    fragmentShader: `uniform sampler2D uMap, uColours; uniform vec3 uLight; varying vec2 vUv; varying vec3 vEye;
      const vec2 SIZE = vec2(${w}.0, ${h}.0);
      vec3 dotAt(vec2 at) {
        float n = texture2D(uMap, (clamp(at, vec2(0.0), SIZE - 1.0) + 0.5) / SIZE).r * 255.0;
        return pow(texture2D(uColours, vec2((n + 0.5) / ${COLOURS}.0, 0.5)).rgb, vec3(2.2));
      }
      void main() {
        vec2 p = vec2(vUv.x * 2.0 - 1.0, 1.0 - 2.0 * (1.0 - vUv.y) * SIZE.y / ${rows}.0);
        if (p.y < -1.0) p = vec2(0.0);
        vec2 at = vec2(vUv.x, 1.0 - vUv.y) * SIZE - 0.5;
        vec2 wide = clamp(fwidth(at), 0.0, 1.0);
        vec2 f = fract(at);
        f = smoothstep(0.5 - 0.5 * wide - 0.08, 0.5 + 0.5 * wide + 0.08, f); // skarpe punkter uten taggete kanter
        vec2 i = floor(at);
        vec3 c = mix(mix(dotAt(i), dotAt(i + vec2(1.0, 0.0)), f.x), mix(dotAt(i + vec2(0.0, 1.0)), dotAt(i + vec2(1.0)), f.x), f.y);
        float lines = 0.5 + 0.5 * cos((at.y + 0.5) * 6.2832);
        c *= mix(1.0, 1.08 - 0.2 * lines, 1.0 - smoothstep(0.25, 0.6, wide.y));  // linjene i bildet, bare når du er nær
        c *= 1.0 - 0.35 * pow(max(abs(p.x), abs(p.y)), 6.0);
        c += 0.02 + 0.03 * smoothstep(0.35, 0.0, length(p - vec2(-0.55, 0.62)));  // glasset
        gl_FragColor = vec4(c * uLight, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return { material, map, colours };
}

// Sender bildet til skjermkortet, og fargene når de er byttet.
export function sendColours({ map, colours }, screen) {
  map.needsUpdate = true;
  if (!screen.changed) return;
  screen.changed = false;
  for (let i = 0; i < COLOURS; i++) for (let k = 0; k < 3; k++) colours.image.data[i * 4 + k] = screen.palette[i * 3 + k];
  colours.needsUpdate = true;
}
