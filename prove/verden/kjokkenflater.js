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
      float wet = 1.0; // hvor blank den er
      if (vUv.x > 50.0) { // keramikk som er dreid for hånd, se clay() i kjokkenbygg.js
        float kind = floor(vUv.x / 100.0 + 0.1), a = vUv.x - kind * 100.0, h = vUv.y;
        vec2 q = vec2(a * (kind < 1.5 ? 4.0 : 1.0), h * 0.26);
        vec4 big = texture2D(uNoise, q), small = texture2D(uNoise, q * vec2(3.0, 4.0) + 0.3);
        // Sporene etter fingrene på dreieskiva. Glasuren er tynn og lys på toppen av dem, og samler seg mørk imellom.
        float turn = h * 15.0 + 2.6 * big.g, thick = 0.5 + 0.5 * sin(turn);
        n = normalize(n + vec3(0.0, 0.075 * cos(turn), 0.0));
        float pool = clamp(0.62 * thick + 1.5 * (big.r - 0.42) + 0.5 * (small.g - 0.45), 0.0, 1.0);
        c *= mix(vec3(1.32, 1.24, 1.12), vec3(0.5, 0.62, 0.78), pool);
        // Striper malt på med pensel.
        float wave = 0.05 * (big.b - 0.5) + 0.035 * (small.r - 0.5);
        float band = 0.0;
        if (kind < 1.5) band = max(smoothstep(0.17, 0.13, abs(h - 0.98 + wave * 2.0)), smoothstep(0.15, 0.11, abs(h - 3.5 + wave * 2.0)));
        else if (kind > 2.5) band = max(smoothstep(0.07, 0.05, abs(h - 1.92 + wave)), smoothstep(0.03, 0.015, abs(h - 1.74 + wave)));
        vec3 brush = kind < 1.5 ? vec3(0.98, 0.93, 0.8) : vTint.r > 0.5 ? vec3(0.1, 0.27, 0.6) : vec3(0.85, 0.66, 0.36);
        c = mix(c, brush * (0.72 + 0.5 * texture2D(uNoise, vec2(a * 2.0, h * 1.9)).g), band * 0.94);
        // Små prikker av jern i leira.
        vec2 net = vec2(a * (kind < 1.5 ? 96.0 : 30.0), h * 6.2), cell = floor(net), luck = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5);
        float speck = length(fract(net) - 0.2 - 0.6 * luck.yx), wide = 0.03 + 0.14 * luck.x * luck.y;
        c = mix(c, vec3(0.13, 0.07, 0.04), smoothstep(wide + 0.05, wide, speck) * step(0.62, luck.x) * 0.8 * smoothstep(13.0, 4.0, far));
        // Nederst er leira bar, og øverst er glasuren slitt tynn.
        float bare = kind > 1.5 && kind < 2.5 ? 0.0 : smoothstep(0.03, -0.03, h - 0.27 - 0.3 * (big.r - 0.45) - 0.1 * (small.g - 0.5));
        c *= 1.0 - 0.4 * smoothstep(0.22, 0.0, h - 0.3) * (1.0 - bare);
        c = mix(c, vec3(0.62, 0.38, 0.22) * (0.7 + 0.6 * small.b), bare);
        if (kind < 2.5) c = mix(c, vec3(0.4, 0.2, 0.09), smoothstep(4.02, 4.2, h + 0.12 * (small.r - 0.5)) * 0.85);
        wet = 1.0 - bare;
        c += roomAt(vP, reflect(-v, normalize(n + (small.gbr - 0.5) * 0.03))) * 0.06 * wet;
      }
      c *= ${LIGHT} * 1.15;
      vec3 r = reflect(-v, normalize(n + (k.gbr - 0.5) * 0.02));
      c += roomAt(vP, r) * (0.055 + 0.6 * edge) * wet;
      c += uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 220.0) * 1.6 * wet;`),
    // Stål: nesten bare speiling, med fine riper.
    steel: make(`${see}
      // Rommet slik det ser ut i stål som er litt matt: myke overganger fra bordet til veggen og taket, og et stort skinn fra vinduet.
      vec3 blurred(vec3 p, vec3 r) {
        vec3 c = mix(vec3(0.2, 0.11, 0.06), vec3(0.5, 0.38, 0.23), smoothstep(-0.3, 0.12, r.y));
        c = mix(c, vec3(0.13, 0.1, 0.08), 0.75 * smoothstep(0.16, 0.0, abs(r.y - 0.05)));
        c = mix(c, vec3(0.4, 0.37, 0.33), smoothstep(0.25, 0.8, r.y) * (0.72 + 0.28 * sin(r.x * 5.0 + r.z * 3.0)));
        vec3 pane = normalize(vec3(${walls[0].toFixed(1)}, ${((pane[2] + pane[3]) / 2).toFixed(1)}, ${((pane[0] + pane[1]) / 2).toFixed(1)}) - p);
        return c + vec3(1.1, 1.25, 1.35) * smoothstep(0.8, 0.96, dot(r, pane));
      }`, /* glsl */`
      float line = texture2D(uNoise, vec2(vP.y * 2.1, (vP.x + vP.z) * 0.05)).r - 0.5;
      float spot = texture2D(uNoise, vP.xz * 0.13 + vP.y * 0.09).g;
      vec3 r = reflect(-v, normalize(n + vec3(line, line * 0.6, -line) * 0.045));
      vec3 seen = mix(blurred(vP, r), roomAt(vP, r), 0.2);
      seen = mix(seen, vec3(dot(seen, vec3(0.3, 0.55, 0.15))) * vec3(1.0, 1.06, 1.14), 0.55); // stål er kaldere enn rommet
      // Blankt stål har mørke og lyse felt side om side, og er mørkest der veggen møter bordet.
      float bright = dot(seen, vec3(0.3, 0.55, 0.15));
      seen *= mix(0.42, 1.3, smoothstep(0.12, 0.62, bright)) * (0.5 + 0.5 * smoothstep(0.0, 0.22, abs(r.y + 0.04)));
      c = c * (seen * 0.86 + ${LIGHT} * 0.07) * (0.8 + 0.34 * spot);
      c += uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 60.0) * 0.7;`),
    // Kjeks, brød og kake: porøst, mørkere der ovnen har tatt, og med smuler som fanger lyset. vUv er meter langs flaten, så ingenting dras ut i striper.
    // Over 50 er det sukker: hvite korn som glitrer.
    baked: make(`
      float dough(vec2 p) { return texture2D(uNoise, p * 0.4).r * 0.5 + texture2D(uNoise, p.yx * 1.1 + 0.3).g * 0.32 + texture2D(uNoise, p * 3.1 + 0.6).b * 0.18; }
      float lot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // Flaten vippes etter hvor høyden h er på vei. hx og hy er høyden en prikk til siden og en opp.
      vec3 bumpy(vec3 n, float h, float hx, float hy, float much) {
        vec3 px = dFdx(vP), py = dFdy(vP), a = cross(py, n), b = cross(n, px);
        float area = dot(px, a);
        return normalize(abs(area) * n - sign(area) * ((hx - h) * a + (hy - h) * b) * much);
      }`, /* glsl */`
      vec2 q = vUv, qx = dFdx(q), qy = dFdy(q);
      bool fine = uFine > 0.5 && far < 14.0;
      if (q.x > 50.0) {
        // Hvert korn er en liten terning som vender sin egen vei. På avstand går de i ett.
        vec4 big = texture2D(uNoise, q * 0.42);
        vec2 net = mat2(0.8, 0.6, -0.6, 0.8) * q * 34.0 + (texture2D(uNoise, q * 3.1).gb - 0.5) * 9.0, cell = floor(net);
        float seen = smoothstep(0.55, 0.15, max(fwidth(net.x), fwidth(net.y)));
        float one = lot(cell), two = lot(cell + 17.3);
        n = normalize(n + (vec3(one, two, lot(cell + 5.1)) - 0.5) * 0.5 * seen);
        c *= mix(1.0, 0.86 + 0.24 * one, seen);
        c *= 0.9 + 0.22 * smoothstep(0.3, 0.6, big.r);
        c *= ${LIGHT} * 1.18;
        c += vec3(0.1, 0.07, 0.04) * pow(1.0 - max(dot(n, v), 0.0), 2.0); // litt lys slipper gjennom kanten
        float glint = pow(max(dot(reflect(-v, normalize(n + (vec3(two, one, lot(cell + 9.7)) - 0.5) * 1.3)), normalize(vec3(-0.6, 0.6, 0.1))), 0.0), 18.0);
        c += vec3(1.0, 0.97, 0.9) * glint * step(0.6, two) * (0.35 + 0.8 * open) * seen;
      } else {
        float h = dough(q);
        if (fine) n = bumpy(n, h, dough(q + qx), dough(q + qy), 0.42 * smoothstep(14.0, 6.0, far)); // små groper og topper
        float side = 1.0 - smoothstep(0.35, 0.9, abs(normalize(vN).y));
        c = mix(c, c * vec3(0.62, 0.42, 0.3), clamp(side * 0.6 + smoothstep(0.5, 0.32, h) * 0.8, 0.0, 1.0));
        c = mix(c, c * 1.3 + 0.05, smoothstep(0.52, 0.64, h));
        c *= ${LIGHT} * 1.12;
        c += uSunny * open * 0.12 * pow(1.0 - max(dot(n, v), 0.0), 2.0);
      }`),
  };
}
