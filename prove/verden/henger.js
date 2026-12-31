// Ledninger, røtter, lenker og filler som henger ned og svaier litt. Alle på en bane tegnes i ett.
import * as THREE from 'three';
import { FINISH, shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';

const STEPS = 10; // biter langs hver

// Hver: { from: [x, y, z], to: [x, y, z] eller null når den henger fritt, sag: hvor langt ned den henger, i meter, wide: tykkelsen, tint, light: [r, g, b], sway, rag: 1 er en fille }.
// outside er banene med luft fra ruinlys.js.
export function hanging(list, outside = false) {
  const g = new THREE.InstancedBufferGeometry();
  const [position, index] = [[], []];
  for (let i = 0; i <= STEPS; i++) position.push(-1, i / STEPS, 0, 1, i / STEPS, 0);
  for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const data = { from: [], to: [], how: [], tint: [], light: [] };
  list.forEach(({ from, to = null, sag, wide = 0.012, tint = [0.03, 0.03, 0.03], light = [1, 1, 1], sway = 1, rag = 0 }, i) => {
    data.from.push(...from, wide);
    data.to.push(...(to ?? [from[0], from[1] - sag, from[2]]), to ? sag : 0);
    data.how.push((i * 0.618) % 1, to ? 0 : 1, sway, rag);
    data.tint.push(...tint); data.light.push(...light);
  });
  for (const [name, values] of Object.entries(data)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), values.length / list.length));
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: outside ? air : shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 from, to, how; attribute vec3 tint, light; uniform float uTime;
      varying vec3 vWorld, vTint, vLit; varying vec2 vAt; varying float vRag;
      vec3 along(float t) {
        vec3 p = mix(from.xyz, to.xyz, t);
        p.y -= to.w * 4.0 * t * (1.0 - t);
        float loose = how.y > 0.5 ? t * t : 0.35 * t * (1.0 - t);
        float s = how.x * 6.2832, tall = how.y > 0.5 ? from.y - to.y : 1.0;
        return p + vec3(sin(uTime * 0.9 + s + t * 1.5), 0.0, cos(uTime * 0.7 + s * 2.0 + t)) * loose * tall * 0.09 * how.z + vec3(sin(s * 3.0), 0.0, cos(s * 5.0)) * tall * how.y * 0.12 * sin(t * 3.0 + s);
      }
      void main() {
        float t = position.y;
        vec3 p = along(t), way = normalize(along(t + 0.02) - along(t - 0.02));
        vec3 side = how.w > 0.5 ? vec3(cos(how.x * 6.2832), 0.0, sin(how.x * 6.2832)) : normalize(cross(way, cameraPosition - p) + vec3(1e-5, 0.0, 0.0));
        float d = distance(p, cameraPosition);
        // Aldri tynnere enn omtrent ett punkt i brillene, ellers blinker den. Da blir den svakere i stedet.
        float wide = max(from.w, d * 0.0009) * (how.y > 0.5 && how.w < 0.5 ? 1.0 - 0.55 * t : 1.0);
        vWorld = p + side * position.x * wide; vAt = vec2(position.x, t); vTint = tint; vLit = light; vRag = how.w * (1.0 + how.x);
        gl_Position = d < 30.0 ? projectionMatrix * viewMatrix * vec4(vWorld, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vWorld, vTint, vLit; varying vec2 vAt; varying float vRag;
      ${outside ? DUSTY : FINISH}
      void main() {
        if (vRag > 0.5) { // en fille er frynsete nederst og i kanten
          float torn = 0.1 * sin(vAt.y * 31.0 + vRag * 9.0) + 0.06 * sin(vAt.y * 83.0);
          if (abs(vAt.x) > 0.9 - abs(torn) || vAt.y > 0.86 + 0.13 * sin(vAt.x * 9.0 + vRag * 20.0) * sin(vAt.x * 23.0)) discard;
        }
        float bent = vRag > 0.5 ? 0.7 + 0.3 * sin(vAt.x * 5.0 + vRag * 8.0 + vAt.y * 2.0) : 0.35 + 0.65 * sqrt(max(1.0 - vAt.x * vAt.x, 0.0));
        vec3 c = vTint * vLit * bent;
        ${outside ? `c *= uSoft * 1.1 + uSunny * 0.35 + uBolt * 0.4;
        gl_FragColor = vec4(tone(throughAir(c, vWorld)), 1.0);` : `c = mix(c, uFogColour * vLit * 0.5, fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c, vWorld, vLit), 1.0);`}
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'henger';
  return mesh;
}
