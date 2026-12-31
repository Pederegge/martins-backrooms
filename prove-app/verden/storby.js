// Storbyen under hustakene: skyskrapere, gater med biler langt der nede, en park og en elv. Vinduer, biler og gatelys regnes ut i shaderne,
// så hele byen er to tegnekall. Alt ligger under eller utenfor det du kan nå, så her er det ingenting som stopper deg.
import * as THREE from 'three';
import { DUSTY, Pile, air } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';

export const STREET = -132;       // gata. Takene er fra 12 til 26, så det er rundt 150 meter ned
const STEP = 22;                  // fra gate til gate
const [EAST, NORTH] = [-1, 35];   // midten av gate nummer null, bortover og nedover på kartet
const [RIVER, SHORE] = [-150, -262]; // elva går mellom disse to
const REACH = 15;                 // så mange kvartaler ut til hver side

const wideX = (k) => (((k % 3) + 3) % 3 === 0 ? 7 : 3);
const wideZ = (k) => (((k + 2) % 5 + 5) % 5 === 0 ? 7 : 3);
const STONES = [[0.8, 0.56, 0.42], [0.72, 0.62, 0.52], [0.6, 0.4, 0.34], [0.52, 0.55, 0.62], [0.78, 0.7, 0.6], [0.46, 0.42, 0.46], [0.66, 0.5, 0.42]];

// Et tårn som blir smalere oppover i trinn, med tak, og en vanntank, en mast eller et spir øverst.
function tower(pile, [x0, x1, z0, z1], top, seed, { low = STREET, steps = 1 + Math.floor(roll(seed * 3.1) * 3), crown = true } = {}) {
  const tint = STONES[Math.floor(roll(seed * 1.7) * STONES.length)].map((c) => c * (0.8 + 0.35 * roll(seed * 2.3)));
  let [a, b, c, d, from] = [x0, x1, z0, z1, low];
  for (let i = 0; i < steps; i++) {
    const to = i === steps - 1 ? top : low + (top - low) * (0.5 + 0.42 * ((i + 1) / steps) * (0.8 + 0.2 * roll(seed + i)));
    block(pile, [a, b, c, d], from, to, tint, seed);
    const s = Math.min(b - a, d - c) * (0.1 + 0.07 * roll(seed * 5 + i));
    if (i < steps - 1) [a, b, c, d, from] = [a + s, b - s, c + s, d - s, to];
  }
  const [mx, mz, w] = [(a + b) / 2, (c + d) / 2, Math.min(b - a, d - c)];
  const kind = roll(seed * 7.7);
  if (!crown) return;
  if (kind < 0.35) { block(pile, [mx - w * 0.22, mx + w * 0.2, mz - w * 0.25, mz + w * 0.18], top, top + 3.4, tint.map((v) => v * 0.8), -1); }
  else if (kind < 0.7) { // vanntank på bein
    const x = mx + w * 0.16;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pile.rod([x + s * 1.1, top, mz + t * 1.1], [x + s * 0.9, top + 3, mz + t * 0.9], 0.12, [0.12, 0.1, 0.1, -1], 3);
    round(pile, [x, top + 3, mz], [[1.7, 0], [1.7, 3], [0.1, 4.3]], [0.36, 0.22, 0.15]);
  } else if (top > -10) round(pile, [mx, top, mz], [[0.5, 0], [0.3, 7], [0.06, 15]], [0.3, 0.3, 0.34], 5);
}

// uv er meter langs veggen og høyden, og tint har med seg hvilket hus det er. Under null er det ingen vinduer.
function block(pile, [x0, x1, z0, z1], low, top, tint, seed) {
  const mark = seed < 0 ? -1 : 1 + Math.floor(roll(seed * 9.1) * 97);
  for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) {
    const long = Math.hypot(bx - ax, bz - az), many = Math.max(1, Math.round(long / 2.7));
    put(pile, [ax, low, az], [bx, low, bz], [bx, top, bz], [ax, top, az], tint, mark, [[0, (low - top) / 3.3], [many, (low - top) / 3.3], [many, 0], [0, 0]]);
  }
  put(pile, [x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0], tint, mark, [[0, 0], [x1 - x0, 0], [x1 - x0, z1 - z0], [0, z1 - z0]]);
}

function put(pile, a, b, c, d, tint, mark, uvs) {
  pile.quad(a, b, c, d, tint, uvs);
  for (let i = 0; i < 4; i++) pile.mark.push(mark);
}

function round(pile, [x, y, z], rings, tint, sides = 9) {
  const at = ([r, h], i) => [x + Math.cos((i / sides) * 6.2832) * r, y + h, z - Math.sin((i / sides) * 6.2832) * r];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) put(pile, at(rings[k], i), at(rings[k], i + 1), at(rings[k + 1], i + 1), at(rings[k + 1], i), tint, -1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

// Spir som kjennes igjen på lang avstand: ett med runde buer i trinn, og ett med en lang nål.
function landmarks(pile) {
  for (const [x, z, high, kind] of [[-56, -86, 96, 0], [98, -64, 74, 1], [142, 24, 58, 0], [32, 178, 66, 1]]) {
    const tint = kind ? [0.6, 0.62, 0.7] : [0.78, 0.6, 0.46];
    let [r, from] = [9.5, STREET];
    for (const [h, s] of [[high * 0.25 - 60, 7.6], [high * 0.5 - 20, 6.2], [high * 0.8, 4.6], [high, 3]]) { block(pile, [x - r, x + r, z - r, z + r], from, h, tint, 300 + x); [r, from] = [s, h]; }
    if (kind) for (let k = 0; k < 5; k++) round(pile, [x, high + k * 4, z], [[4.4 - k * 0.8, 0], [3.4 - k * 0.75, 4]], [0.78, 0.76, 0.78], 8);
    round(pile, [x, high + (kind ? 18 : 0), z], [[1.5, 0], [0.8, 12], [0.08, 34]], [0.5, 0.45, 0.45], 6);
  }
}

function towers(places) {
  const pile = new Pile();
  pile.mark = [];
  pile.rod = function rod(...a) { const n = this.position.length / 3; Pile.prototype.rod.call(this, a[0], a[1], a[2], a[3].slice(0, 3), a[4]); while (this.mark.length < this.position.length / 3) this.mark.push(-1); return n; };
  // Under husene du står på: samme vegg videre helt ned.
  places.forEach(([x0, x1, z0, z1, h], i) => tower(pile, [x0 - 0.35, x1 + 0.35, z0 - 0.35, z1 + 0.35], h - 16, 700 + i, { steps: 1, crown: false }));
  // De lave naboene inne mellom husene. Takene deres er halvveis ned, så man ser hvor høyt man står.
  for (const [i, [x0, x1, z0, z1, top]] of [[46, 58, 7, 32, -44], [46, 58, 61, 77, -30], [6, 18, 61, 77, -58], [6, 18, 7, 16, -26]].entries()) tower(pile, [x0, x1, z0, z1], top, 760 + i, { steps: 1 });
  for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) {
    const [x0, x1] = [EAST + i * STEP + wideX(i) + 1.6, EAST + (i + 1) * STEP - wideX(i + 1) - 1.6];
    const [z0, z1] = [NORTH + j * STEP + (j === -1 ? 0 : wideZ(j)) + 1.6, NORTH + (j + 1) * STEP - (j === -2 ? 0 : wideZ(j + 1)) - 1.6];
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (x > 0 && x < 64 && z > 2 && z < 80) continue;                // der du er
    if (x1 > SHORE && x0 < RIVER) continue;                         // elva
    if (x > 87 && x < 152 && z > 58 && z < 166) continue;           // parken
    const [out, seed] = [Math.hypot(x - 32, z - 42), 100 + i * 37 + j * 5.3];
    if (out > 330) continue;
    const sunny = Math.max(0, (-(x - 32) * 0.85 - (z - 42) * 0.53) / out); // ingen høye tårn foran sola
    const near = THREE.MathUtils.smoothstep(out, 50, 150);
    let top = -84 + 58 * roll(seed * 1.3) + near * (22 + 84 * roll(seed * 4.7) ** 2.2);
    if (x < SHORE) top = STREET + 26 + 60 * roll(seed) ** 2;
    top = Math.min(top, sunny > 0.86 ? -34 + 20 * roll(seed) : 60);
    tower(pile, [x0, x1, z0, z1], top, seed);
  }
  landmarks(pile);
  const mesh = pile.mesh(facade());
  mesh.geometry.setAttribute('mark', new THREE.Float32BufferAttribute(pile.mark, 1));
  mesh.frustumCulled = false;
  return mesh;
}

const VERTEX = (more, set) => `${more} varying vec3 vP, vN; varying vec2 vUv; void main() { vP = position; vN = normal; vUv = uv; ${set} gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
// Lufta er klar her oppe. Nedover blir den blå skumring, og bortover den samme varme disen som himmelen.
const CLEAR = `vec3 cityAir(vec3 c, vec3 p) {
  vec3 to = p - cameraPosition; float d = length(to); to /= d;
  float thick = max(0.0, d - 25.0) * uThick * mix(0.95, 0.5, smoothstep(0.0, -0.6, to.y));
  vec3 a = mix(airAt(normalize(vec3(to.x, max(to.y, 0.0) + 0.02, to.z))) * 0.8, vec3(0.1, 0.075, 0.14), smoothstep(-0.12, -0.7, to.y));
  return settle(mix(a, c, exp(-pow(thick, 1.35))), p, vec3(1.0));
}`;
const HASH = 'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';

const facade = () => new THREE.ShaderMaterial({
  uniforms: { ...air },
  vertexShader: VERTEX('attribute vec3 tint; attribute float mark; varying vec3 vTint; varying float vMark;', 'vTint = tint; vMark = mark;'),
  fragmentShader: /* glsl */`
    varying vec3 vP, vN, vTint; varying vec2 vUv; varying float vMark;
    ${DUSTY}
    ${CLEAR}
    ${HASH}
    void main() {
      vec3 n = normalize(vN), v = normalize(vP - cameraPosition), c = vTint * 0.62;
      float mark = floor(vMark + 0.5), up = step(0.5, n.y);
      // Sola når bare de øverste etasjene. Lenger ned ligger gata i skyggen fra huset over.
      float line = -34.0 + 26.0 * sin(vP.x * 0.045 + 1.0) * sin(vP.z * 0.037) + 10.0 * sin(vP.x * 0.13 - vP.z * 0.11);
      float lit = smoothstep(line - 5.0, line + 5.0, vP.y);
      vec3 light = uSoft * (0.5 + 0.3 * n.y) * mix(0.4, 1.0, smoothstep(-130.0, 0.0, vP.y)) + uSunny * max(dot(n, uWay), 0.0) * lit * 0.8;
      light += vec3(0.34, 0.17, 0.07) * smoothstep(-96.0, -131.0, vP.y) * (1.0 - up); // skinnet fra gata
      vec3 glow = vec3(0.0);
      if (up > 0.5) {
        c = mix(vec3(0.2, 0.17, 0.17), vTint * 0.5, 0.4) * (0.8 + 0.35 * hash(floor(vUv * 0.6) + mark));
        vec2 e = fract(vUv * 0.25); c *= 0.85 + 0.15 * step(0.04, min(e.x, e.y));
      } else if (mark > 0.0) {
        float kind = hash(vec2(mark, 3.0));
        vec2 cell = floor(vUv), q = fract(vUv), w = fwidth(vUv);
        // Vinduene: enkle hull, høye striper mellom pilarer, eller nesten bare glass.
        vec2 half_ = kind < 0.5 ? vec2(0.27, 0.3) : kind < 0.8 ? vec2(0.3, 0.46) : vec2(0.45, 0.4);
        vec2 d = half_ - abs(q - 0.5);
        vec2 in2 = smoothstep(-w, w, d);
        float fine = 1.0 - smoothstep(0.35, 1.0, max(w.x, w.y)), pane = mix(half_.x * half_.y * 4.0, in2.x * in2.y, fine);
        vec3 r = reflect(v, n);
        vec3 seen = mix(uLow * 0.9 + uGlowing * 0.12, uHigh * 1.4, smoothstep(-0.1, 0.6, r.y)) * (0.35 + 0.65 * lit) * (0.7 + 0.5 * hash(cell + mark));
        seen += uGlowing * 1.5 * pow(max(dot(normalize(vec3(r.x, abs(r.y) * 0.4, r.z)), normalize(vec3(uWay.x, 0.12, uWay.z))), 0.0), 9.0) * lit;
        float on = step(mix(0.62, 0.86, lit), hash(cell * 1.7 + mark * 3.1)), few = mix(0.38, 0.14, lit);
        vec3 lamp = mix(vec3(1.25, 0.62, 0.2), vec3(1.1, 0.86, 0.52), hash(cell + mark * 7.0));
        glow = lamp * mix(few, on * (0.75 + 0.25 * q.y), fine) * pane * 0.85;
        c = mix(c * (0.9 + 0.2 * hash(vec2(cell.x, mark))), vec3(0.03, 0.035, 0.05), pane);
        glow += seen * pane * (1.0 - 0.7 * on * fine);
        // Et bånd hver tiende etasje, og butikker nederst.
        float band = smoothstep(0.42, 0.5, abs(fract(vUv.y * 0.1) - 0.5)) * fine; c = mix(c, vTint * 0.8, band * 0.8); glow *= 1.0 - band;
        float shop = smoothstep(-126.5, -127.5, vP.y); glow = mix(glow, mix(vec3(1.5, 0.6, 0.2), mix(vec3(0.2, 0.9, 1.1), vec3(1.4, 0.25, 0.4), hash(vec2(floor(vUv.x * 0.25), mark))), 0.4) * 0.8, shop);
      }
      gl_FragColor = vec4(tone(cityAir(c * light * 1.5 + glow, vP)), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Gatene, fortauene, bilene, parken og elva på én flate.
function streets() {
  const g = new THREE.PlaneGeometry(760, 760).rotateX(-Math.PI / 2).translate(32, STREET, 42);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air },
    vertexShader: VERTEX('', ''),
    fragmentShader: /* glsl */`
      varying vec3 vP, vN; varying vec2 vUv;
      ${DUSTY}
    ${CLEAR}
      ${HASH}
      float wide3(float k) { return mod(k, 3.0) < 0.5 ? 7.0 : 3.0; }
      float wide5(float k) { return mod(k + 2.0, 5.0) < 0.5 ? 7.0 : k == -1.0 ? 0.0 : 3.0; }
      // Biler i en gate. s er meter bortover, t er meter fra midten. Svarer med farge, og hvor mye bil det er i a.
      vec4 cars(float s, float t, float half_, float id, out vec3 beam) {
        beam = vec3(0.0);
        float lanes = half_ > 4.0 ? 2.0 : 1.0, side = t > 0.0 ? 1.0 : -1.0, lane = min(floor(abs(t) / 2.7), lanes - 1.0);
        float across = abs(t) - (lane + 0.5) * 2.7, key = id * 13.0 + lane * 3.0 + side;
        float moved = s * side + uTime * (5.0 + 3.0 * hash(vec2(key, 1.0))), slot = floor(moved / 11.0), at = fract(moved / 11.0) * 11.0 - 5.5;
        float luck = hash(vec2(slot, key)); at += (luck - 0.5) * 4.0;
        if (fract(luck * 7.0) > 0.62) return vec4(0.0);
        float body = smoothstep(0.1, -0.1, max(abs(at) - 2.2, abs(across) - 0.95));
        vec3 c = luck < 0.3 ? vec3(1.0, 0.6, 0.06) : luck < 0.42 ? vec3(0.6, 0.06, 0.04) : luck < 0.5 ? vec3(0.75) : vec3(0.12, 0.13, 0.17);
        c *= 1.0 - 0.6 * smoothstep(0.15, 0.0, abs(abs(at + 0.1) - 1.05) - 0.22) * step(abs(across), 0.78);
        // De kjører mot minus, så lyktene er på den siden. Fra høyt oppe er det lyset man ser først.
        float lamp = abs(abs(across) - 0.62);
        beam = vec3(1.5, 1.25, 0.8) * exp(-lamp * 2.4) * smoothstep(-9.0, -2.4, at) * smoothstep(-1.9, -2.6, at) + vec3(1.6, 0.1, 0.05) * exp(-lamp * 3.0 - abs(at - 2.4) * 2.2);
        return vec4(c, body);
      }
      void main() {
        vec2 p = vP.xz, k = floor((p - vec2(${EAST.toFixed(1)}, ${NORTH.toFixed(1)})) / ${STEP.toFixed(1)} + 0.5), at = p - vec2(${EAST.toFixed(1)}, ${NORTH.toFixed(1)}) - k * ${STEP.toFixed(1)};
        float w = max(fwidth(p.x), fwidth(p.y));
        vec3 c, glow = vec3(0.0), n = vec3(0.0, 1.0, 0.0);
        float hx = wide3(k.x), hz = wide5(k.y), inX = smoothstep(w, -w, abs(at.x) - hx + 0.7), inZ = hz < 1.0 ? 0.0 : smoothstep(w, -w, abs(at.y) - hz + 0.7);
        float park = step(87.0, p.x) * step(p.x, 152.0) * step(58.0, p.y) * step(p.y, 166.0);
        if (p.x < ${RIVER.toFixed(1)} && p.x > ${SHORE.toFixed(1)}) {
          // Elva: kaldt vann med en bred stripe fra sola.
          vec3 v = normalize(vP - cameraPosition);
          vec2 q = p * 0.09; float wave = sin(q.x * 3.1 + uTime * 0.6 + sin(q.y * 2.3)) * sin(q.y * 4.7 - uTime * 0.5 + sin(q.x * 1.7)) + 0.5 * sin(q.x * 9.0 - q.y * 7.0 + uTime);
          vec3 r = normalize(vec3(v.x + wave * 0.05, abs(v.y) + 0.02, v.z + wave * 0.04));
          float sun = max(dot(normalize(r.xz), normalize(uWay.xz)), 0.0);
          c = mix(uLow * 0.5, uHigh * 0.9, 0.5 + 0.2 * wave);
          gl_FragColor = vec4(tone(cityAir(c + uGlowing * (0.25 * pow(sun, 6.0) + (0.6 + 0.6 * wave) * pow(sun, 60.0)), vP)), 1.0);
        } else {
          float road = max(inX, inZ), both = inX * inZ;
          c = mix(vec3(0.24, 0.21, 0.2) * (0.9 + 0.2 * hash(floor(p / 1.5))), vec3(0.075, 0.073, 0.085), road);
          if (park > 0.5) { // trekroner, stier og et lite vann
            float tree = 0.0; vec2 q = p / 4.2, b = floor(q);
            for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 o = b + vec2(i, j) - 0.5 + 0.5 * step(0.5, fract(q)); o = floor(o); float h_ = hash(o); tree = max(tree, step(0.2, h_) * sqrt(max(0.0, 1.0 - 2.6 * dot(q - o - 0.5, q - o - 0.5) / (0.4 + 0.6 * h_)))); }
            float pond = smoothstep(1.0, 0.94, length((p - vec2(118.0, 118.0)) / vec2(17.0, 11.0) + 0.1 * sin(p.yx * 0.4)));
            c = mix(vec3(0.05, 0.075, 0.035), vec3(0.1, 0.14, 0.05) * (0.6 + 0.8 * tree), step(0.05, tree));
            c = mix(c, uLow * 0.9, pond); road = both = 0.0;
          } else if (both < 0.5 && road > 0.5) {
            bool goesX = inZ > inX; float s = goesX ? p.x : p.y, t = goesX ? at.y : at.x, h = goesX ? hz : hx, id = goesX ? k.y + 50.0 : k.x, cross_ = goesX ? abs(at.x) - hx : abs(at.y) - hz;
            float mid = smoothstep(0.12 + w, 0.12, abs(t)) * (h > 4.0 ? 1.0 : step(0.5, fract(s * 0.25))); c = mix(c, vec3(0.5, 0.36, 0.1), mid * 0.7);
            c = mix(c, vec3(0.42), step(abs(cross_ - 0.9), 0.9) * step(0.5, fract(t * 0.8)) * step(w, 0.8)); // fotgjengerfelt
            vec3 beam; vec4 car = cars(s, t, h - 0.7, id, beam); c = mix(c, car.rgb * 1.3, car.a); glow += beam * 0.75;
          }
          // Gatelys langs fortauet: varme flekker.
          vec2 post = vec2(abs(at.x) - hx + 0.3, mod(p.y, 11.0) - 5.5), post2 = vec2(abs(at.y) - hz + 0.3, mod(p.x, 11.0) - 5.5);
          float pool = (exp(-dot(post, post) * 0.12) + (hz < 1.0 ? 0.0 : exp(-dot(post2, post2) * 0.12))) * (1.0 - park * 0.8);
          float bulb = exp(-dot(post, post) * 6.0) + (hz < 1.0 ? 0.0 : exp(-dot(post2, post2) * 6.0));
          vec3 light = uSoft * 0.55 + vec3(1.5, 0.78, 0.3) * pool * 1.1 + park * (uSoft * 0.8 + uSunny * 0.12);
          gl_FragColor = vec4(tone(cityAir(c * light + glow + vec3(1.6, 1.0, 0.5) * bulb * 0.6 * (1.0 - park), vP)), 1.0);
        }
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2; // etter husene, for det meste av gata er skjult
  return mesh;
}

// places er husene du kan stå på: x0, x1, z0, z1 og høyden på taket.
export const bigCity = (places) => [towers(places), streets()];
