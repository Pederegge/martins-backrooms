// Overflatene på kjøkkenet: glasert keramikk, blankt stål og bakst. Blanke ting speiler selve rommet, med vinduet på riktig sted, så de ser ekte ut fra alle kanter.
// Alt annet i kjøkkenet bruker rich() i dagslys.js.
import * as THREE from 'three';
import { SHADE, shading } from './dagslys.js';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';

// Rommet slik det ser ut i en blank ting: strålen treffer en vegg, og vinduet er lyst.
const room = ([x0, x1, z0, z1, top], [wz0, wz1, wy0, wy1], table) => /* glsl */`
  vec3 roomAt(vec3 p, vec3 r) {
    vec3 far = mix(vec3(${x0.toFixed(1)}, 0.0, ${z0.toFixed(1)}), vec3(${x1.toFixed(1)}, ${top.toFixed(1)}, ${z1.toFixed(1)}), step(0.0, r));
    vec3 t = (far - p) / (r + sign(r) * 1e-4 + 1e-6);
    float d = min(t.x, min(t.y, t.z));
    vec3 hit = p + r * d;
    vec3 wall = vec3(0.5, 0.36, 0.2) * (0.5 + 0.5 * smoothstep(0.0, 26.0, hit.y));
    vec3 c = d == t.y ? (r.y > 0.0 ? vec3(0.62, 0.54, 0.42) : vec3(0.2, 0.14, 0.1)) : wall;
    if (r.y < 0.0 && p.y > ${table.toFixed(1)}) c = mix(c, vec3(0.34, 0.18, 0.08), 0.8); // bordet under
    if (d == t.x && r.x < 0.0) {
      vec2 w = smoothstep(vec2(${wz0.toFixed(1)}, ${wy0.toFixed(1)}) - 0.5, vec2(${wz0.toFixed(1)}, ${wy0.toFixed(1)}) + 0.5, hit.zy) * smoothstep(vec2(${wz1.toFixed(1)}, ${wy1.toFixed(1)}) + 0.5, vec2(${wz1.toFixed(1)}, ${wy1.toFixed(1)}) - 0.5, hit.zy);
      float bars = smoothstep(0.25, 0.75, abs(hit.z - ${((wz0 + wz1) / 2).toFixed(1)})) * smoothstep(0.25, 0.75, abs(hit.y - ${((wy0 + wy1) / 2).toFixed(1)}));
      c = mix(c, mix(vec3(1.5, 1.4, 1.1), vec3(1.7, 2.1, 2.5), smoothstep(${wy0.toFixed(1)}, ${wy1.toFixed(1)}, hit.y)), w.x * w.y * bars);
    }
    return c;
  }`;

const HEAD = /* glsl */`
  uniform sampler2D uNoise; uniform float uFine; varying vec3 vN, vP, vTint; varying vec2 vUv;
  ${DUSTY}
  ${SHADE}`;
const START = /* glsl */`
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (!gl_FrontFacing) n = -n;
  float open = mix(0.1, 1.0, reaches(vP, n)), far = distance(vP, cameraPosition);
  vec3 c = vTint;`;
const DONE = /* glsl */`
  gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
  #include <colorspace_fragment>`;
const LIGHT = '(uSoft * (0.72 + 0.4 * n.y) + uSunny * max(dot(n, uWay), 0.0) * open + gazeOn(vP, n))';

const make = (head, main) => new THREE.ShaderMaterial({
  uniforms: { ...air, ...shading, uNoise: shared.uNoise, uFine: shared.uFine }, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    attribute vec3 tint; varying vec3 vN, vP, vTint; varying vec2 vUv;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vTint = tint; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${HEAD}\n${head}\nvoid main() { ${START}\n${main}\n${DONE} }`,
});

// walls er [x0, x1, z0, z1, taket], og pane er vinduet i vestveggen: [z0, z1, y0, y1].
export function glazes(walls, pane, table) {
  const see = room(walls, pane, table);
  return {
    // Glasur og blank maling: farge i dybden, og rommet svakt oppå. Sterkest langs kanten.
    glaze: make(see, /* glsl */`
      float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0);
      vec4 k = texture2D(uNoise, vP.xz * 0.21 + vP.y * 0.17);
      c *= 0.93 + 0.14 * k.r;
      c *= ${LIGHT} * 1.15;
      vec3 r = reflect(-v, normalize(n + (k.gbr - 0.5) * 0.02));
      c += roomAt(vP, r) * (0.055 + 0.6 * edge);
      c += uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 220.0) * 1.6;`),
    // Stål: nesten bare speiling, med fine riper.
    steel: make(see, /* glsl */`
      float line = texture2D(uNoise, vec2(vP.y * 2.1, (vP.x + vP.z) * 0.05)).r - 0.5;
      float spot = texture2D(uNoise, vP.xz * 0.13 + vP.y * 0.09).g;
      vec3 r = reflect(-v, normalize(n + vec3(line, line * 0.6, -line) * 0.09));
      vec3 seen = (roomAt(vP, r) * 2.0 + roomAt(vP, normalize(r + vec3(0.0, 0.14, 0.06))) + roomAt(vP, normalize(r - vec3(0.05, 0.12, 0.0)))) * 0.25;
      seen = mix(seen, vec3(dot(seen, vec3(0.3, 0.55, 0.15))) * vec3(1.0, 1.06, 1.14), 0.55); // stål er kaldere enn rommet
      c = c * (seen * 0.95 + ${LIGHT} * 0.2) * (0.82 + 0.3 * spot);
      c += uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 60.0) * 0.7;`),
    // Kjeks, brød og kake: porøst, mørkere der ovnen har tatt, og med smuler som fanger lyset.
    baked: make('float dough(vec3 p) { return texture2D(uNoise, p.xz * 0.4 + p.y * vec2(0.37, -0.31)).r * 0.55 + texture2D(uNoise, p.xz * 1.3 + p.y * vec2(1.1, -0.9)).g * 0.3 + texture2D(uNoise, p.zx * 3.9 + p.y * vec2(3.3, -2.9)).b * 0.15; }', /* glsl */`
      float h = dough(vP);
      if (uFine > 0.5 && far < 14.0) { // små groper og topper
        const float E = 0.05;
        vec3 slope = vec3(dough(vP + vec3(E, 0.0, 0.0)) - h, dough(vP + vec3(0.0, E, 0.0)) - h, dough(vP + vec3(0.0, 0.0, E)) - h) / E;
        n = normalize(n - (slope - n * dot(slope, n)) * 0.34 * smoothstep(14.0, 6.0, far));
      }
      float side = 1.0 - smoothstep(0.35, 0.9, abs(normalize(vN).y));
      c = mix(c, c * vec3(0.62, 0.42, 0.3), clamp(side * 0.6 + smoothstep(0.55, 0.3, h) * 0.75, 0.0, 1.0));
      c = mix(c, c * 1.25 + 0.05, smoothstep(0.56, 0.7, h));
      c *= ${LIGHT} * 1.12 + uSunny * open * 0.12 * pow(1.0 - max(dot(n, v), 0.0), 2.0);`),
  };
}
