// Belønningssklia i bonusverdenene: når alle fem nuggetene er funnet, vokser den fram fra toppen, tar en lang sving rundt hele stedet og setter deg av foran kisten.
// Den blir stående etterpå, så du kan ta den igjen. Hvordan man sklir, står i sklietur.js.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { sign } from './skilt.js';
import { Sliding, laid } from './sklietur.js';

const [HALF, THICK] = [0.66, 0.07]; // bredden på renna til hver side, og godset
const GROWS = 2.6;                  // sekunder den bruker på å vokse fram
const SIDES = 8;
const [LOW, HIGH] = [0.2 * Math.PI, 0.8 * Math.PI]; // hvor langt opp sidene går. Lave sider, så du ser ned mens du sklir
const WOOD = 0, BLOCKS = 1, STONE = 2, CHINA = 3, STEEL = 4, ICE = 5; // det renna er laget av

// Punktene midt i bunnen av renna. foot er hvor langt ned stolpene går. a og b er fargene på renna, og rim er kanten.
const ROUTES = {
  tretopp: { pace: 10.5, stuff: WOOD, foot: -14, a: [0.5, 0.31, 0.15], b: [0.4, 0.23, 0.1], rim: [0.3, 0.42, 0.12], lamp: [1.5, 0.95, 0.35], points: [
    [33.9, 20.55, 18.8], [36.5, 20.3, 20], [42, 19.4, 23.5], [50, 17.9, 27.5], [57.6, 16.4, 34], [60, 15, 43], [58.4, 13.8, 52], [56.5, 12.9, 60], [51.5, 12, 66.5], [45, 11.2, 67.6], [40.4, 10.5, 63.6], [36.6, 10.2, 59.8], [33.8, 10.14, 58.5]] },
  klosser: { pace: 10.5, stuff: BLOCKS, foot: -12, a: [0.85, 0.12, 0.08], b: [1, 0.62, 0.05], rim: [0.95, 0.95, 0.95], lamp: [1.5, 1.3, 0.7], points: [
    [25.3, 21.15, 7.6], [22, 20.8, 7.8], [14, 19.4, 10.5], [6.5, 17.8, 17], [2.4, 16.2, 27], [2.2, 14.4, 38], [4.6, 12.7, 48], [10.5, 11, 56.5], [18, 9.5, 61.3], [23.4, 8.55, 61.6], [26.4, 8.2, 60.4], [27.7, 8.14, 58.7]] },
  lava: { pace: 10, stuff: STONE, foot: -2, a: [0.17, 0.15, 0.16], b: [0.11, 0.1, 0.11], rim: [0.95, 0.55, 0.14], lamp: [1.6, 0.7, 0.2], points: [
    [11.2, 13.55, 24.7], [9, 13.2, 25.4], [5, 12, 29], [3.4, 10.7, 37], [3.6, 9.4, 46], [7, 8.1, 55.5], [13, 6.9, 63.5], [19.5, 5.9, 66.6], [23.6, 5.3, 65.6], [25.4, 5.14, 62.6]] },
  kjokken: { pace: 10.5, stuff: CHINA, foot: 0, a: [0.9, 0.89, 0.84], b: [0.12, 0.25, 0.55], rim: [0.12, 0.25, 0.55], lamp: [1.5, 1, 0.5], points: [
    [30, 21.65, 6.4], [30.3, 21.6, 8.2], [30.2, 21.3, 10.2], [28, 20.4, 15.4], [20, 19.2, 19.4], [12.4, 17.6, 25], [9.4, 15.9, 34], [10.4, 14.2, 44], [14.4, 12.8, 53.4], [22, 11.7, 58.6], [31, 11, 59], [37.6, 10.5, 56.4], [39.2, 10.24, 52.4], [37, 10.14, 48.8], [34.6, 10.12, 47.3]] },
  takene: { pace: 11, stuff: STEEL, foot: -132, a: [0.62, 0.64, 0.68], b: [0.5, 0.52, 0.57], rim: [0.8, 0.13, 0.08], lamp: [1.7, 0.95, 0.4], points: [
    [35.9, 26.15, 11.5], [38.6, 25.8, 11.5], [46, 24.4, 9.6], [54.5, 23, 12.5], [60.6, 21.6, 21], [62, 20.1, 33], [62, 18.7, 45], [61.4, 17.6, 56], [57, 16.6, 67], [49.5, 15.8, 75.6], [41, 15.1, 80], [33.6, 14.6, 79.8], [31.2, 14.3, 75.4], [31.2, 14.16, 70.6], [31.5, 14.14, 67.4]] },
  maane: { pace: 11, stuff: ICE, foot: -8, a: [0.42, 0.5, 0.6], b: [0.28, 0.36, 0.48], rim: [0.75, 0.8, 0.86], lamp: [0.7, 1.1, 1.5], points: [
    [20.6, 27.15, 31.4], [20.5, 27.05, 33.6], [20.2, 26.3, 36.4], [16.5, 24.7, 44], [12.6, 22.1, 54], [15.6, 19, 65], [26, 15.6, 73.4], [39, 12.4, 74.5], [50, 9.6, 67], [51.6, 7.2, 57], [44.5, 5, 50.4], [35.6, 3.3, 53.4], [32.4, 1.9, 61], [33.4, 0.8, 68.4], [36.4, 0.1, 72.2], [38.8, -0.25, 71.9]] },
};

const cross = (i, path) => {
  const way = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
  const side = new THREE.Vector3(-way.z, 0, way.x).normalize();
  const up = side.clone().cross(way).normalize();
  if (up.y < 0) up.negate();
  return { way, side, up };
};

// Hele sklia i ett stykke, lagt i rekkefølge fra toppen, så den kan vokse fram. part er hva det er: 0 renna, 1 kanten, 2 bæringen, 3 lampene.
function shape({ path, long, count, foot }, free) {
  const [position, normal, where, index] = [[], [], [], []];
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const each = long / count;
  const push = (far, across, part) => { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); where.push(far, across, part); return position.length / 3 - 1; };
  const strip = (a, b) => { for (let k = 0; k < a.length - 1; k++) index.push(a[k], b[k], a[k + 1], a[k + 1], b[k], b[k + 1]); };
  // Et rør: en ring rundt hvert punkt.
  const tube = (dots, r, part, far, sides = 6) => {
    let before = null;
    dots.forEach((dot, i) => {
      const way = dots[Math.min(dots.length - 1, i + 1)].clone().sub(dots[Math.max(0, i - 1)]).normalize();
      const a = new THREE.Vector3(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize(), b = way.clone().cross(a);
      const ring = Array.from({ length: sides + 1 }, (_, k) => { const t = (k / sides) * 6.28319; n.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); p.copy(dot).addScaledVector(n, r); return push(far[i] ?? far[0], k / sides, part); });
      if (before) strip(before, ring);
      before = ring;
    });
  };
  const frames = path.map((_, i) => cross(i, path));
  const on = (i, a, r) => { const { side, up } = frames[i]; return path[i].clone().addScaledVector(side, -Math.cos(a) * r).addScaledVector(up, HALF - Math.sin(a) * r); };
  let before = null;
  // Innsiden er glatt, for den har du rett under deg. Utsiden og rørene har halvparten så mange ledd.
  const wall = (r, out, sides, step) => {
    let before = null;
    for (let i = 0; i < path.length; i = i + step < path.length || i === path.length - 1 ? i + step : path.length - 1) {
      const { side, up } = frames[i];
      const row = Array.from({ length: sides + 1 }, (_, k) => {
        const a = LOW + (k / sides) * (HIGH - LOW);
        p.copy(on(i, a, r)); n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); if (out) n.negate();
        return push(i * each, (k / sides) * 2 - 1, out ? 0.4 : 0);
      });
      if (before) strip(before, row);
      before = row;
    }
  };
  wall(HALF, 0, SIDES, 1);
  wall(HALF + THICK, 1, 5, 2);
  const every = Array.from({ length: path.length }, (_, i) => i).filter((i) => i % 2 === 0 || i === path.length - 1);
  const far = every.map((i) => i * each);
  for (const a of [LOW, HIGH]) tube(every.map((i) => on(i, a, HALF + THICK / 2)), 0.075, 1, far, 5);
  tube(every.map((i) => on(i, Math.PI / 2, HALF + 0.24)), 0.1, 2, far, 5); // ryggen under
  for (let i = 3; i < path.length - 2; i += 6) for (const a of [1, Math.PI - 1]) tube([on(i, Math.PI / 2, HALF + 0.24), on(i, a, HALF + 0.07)], 0.04, 2, [i * each], 4);
  // Lamper langs kantene, og buer over deg innimellom.
  for (let i = 4; i < path.length - 8; i += 6) for (const a of [LOW, HIGH]) lamp(on(i, a, HALF + 0.17), i * each, 0.07);
  for (let i = 16; i < path.length - 22; i += 22) {
    const { side, up } = frames[i];
    const arc = Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI; return path[i].clone().addScaledVector(side, -Math.cos(a) * (HALF + 0.75)).addScaledVector(up, HALF + Math.sin(a) * 1.75); });
    for (const s of [0, 10]) tube([on(i, s ? HIGH : LOW, HALF), arc[s]], 0.05, 1, [i * each], 5);
    tube(arc, 0.06, 1, [i * each], 5);
    for (let k = 1; k < 10; k += 2) lamp(arc[k].clone().addScaledVector(up, 0.1), i * each, 0.09);
  }
  // To stolper opp fra kantene holder skiltet øverst, se show().
  {
    const i = 1 + Math.round(1.2 / each), { side } = frames[i];
    const flat = side.clone().setY(0).normalize();
    const tops = [LOW, HIGH].map((a) => { const from = on(i, a, HALF + THICK / 2), s = Math.sign(from.clone().sub(path[i]).dot(flat)); const to = path[i].clone().addScaledVector(flat, s * 0.86).setY(path[1].y + 3.25); tube([from, to.clone().setY(from.y + 0.7), to], 0.055, 1, [i * each], 6); return to; });
    tube([tops[0].clone().setY(path[1].y + 3.12), tops[1].clone().setY(path[1].y + 3.12)], 0.045, 1, [i * each], 6);
    tops.forEach((at) => lamp(at.clone().setY(at.y + 0.09), i * each, 0.1));
  }
  function lamp(at, d, r) {
    const [rows, sides] = r > 0.08 ? [4, 6] : [2, 5]; // de på buene har du tett på
    let last = null;
    for (let j = 0; j <= rows; j++) {
      const b = (j / rows) * Math.PI;
      const ring = Array.from({ length: sides + 1 }, (_, k) => { const t = (k / sides) * 6.28319; n.set(Math.sin(b) * Math.cos(t), Math.cos(b), Math.sin(b) * Math.sin(t)); p.copy(at).addScaledVector(n, r); return push(d, 0, 3); });
      if (last) strip(last, ring);
      last = ring;
    }
  }
  // Stolpene ned, der det er fritt under.
  for (let i = 14; i < path.length - 14; i += 26) {
    for (let k = i; k < i + 14; k += 2) {
      const top = on(k, Math.PI / 2, HALF + 0.2);
      if (!free(top.x, top.y, top.z)) continue;
      const mid = top.clone().setY(Math.max(foot, top.y - 1.4));
      tube([mid, top], 0.13, 2, [k * each], 8);
      tube([mid.clone().setY(foot), mid], 0.19, 2, [k * each], 8);
      break;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('where', new THREE.Float32BufferAttribute(where, 3));
  g.setIndex(index);
  return g;
}

const stuff = ({ stuff: kind, a, b, rim, lamp }) => new THREE.ShaderMaterial({
  defines: { KIND: kind }, side: THREE.DoubleSide,
  uniforms: { ...air, uNoise: shared.uNoise, uGrown: { value: 0 }, uRider: { value: -99 }, uA: { value: new THREE.Vector3(...a) }, uB: { value: new THREE.Vector3(...b) }, uRim: { value: new THREE.Vector3(...rim) }, uLamp: { value: new THREE.Vector3(...lamp) } },
  vertexShader: 'attribute vec3 where; varying vec3 vP, vN, vWhere; void main() { vP = position; vN = normal; vWhere = where; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uGrown, uRider; uniform vec3 uA, uB, uRim, uLamp; varying vec3 vP, vN, vWhere;
    ${DUSTY}
    void main() {
      float s = vWhere.x, part = vWhere.z, across = vWhere.y;
      if (s > uGrown) discard;
      vec3 n = normalize(vN), v = normalize(vP - cameraPosition); if (dot(n, v) > 0.0) n = -n;
      vec4 grain = texture2D(uNoise, vec2(s * 0.12, across * 0.45)), fine = texture2D(uNoise, vec2(s * 0.45, across * 1.7) + 0.3);
      vec3 c = uA; float gloss = 0.35; vec3 own = vec3(0.0);
      if (part > 2.5) { // lampene løper nedover, rolig, og lyser opp når du suser forbi
        float run = 0.5 + 0.5 * cos(s * 0.45 - uTime * 4.5), by = exp(-abs(s - uRider - 2.0) * 0.35);
        gl_FragColor = vec4(tone(throughAir(uLamp * (0.35 + 0.65 * run * run + 1.2 * by) * (0.75 + 0.35 * n.y), vP)), 1.0);
        #include <colorspace_fragment>
        return;
      }
      if (part > 1.5) { c = mix(uB, uRim, 0.25) * 0.6; gloss = 0.25; }
      else if (part > 0.5) { c = uRim; gloss = 0.6; }
      else {
        float bent = asin(clamp(across, -1.0, 1.0));
        #if KIND == 0 // en uthulet stokk: årer på langs, glattslitt i midten
          float vein = texture2D(uNoise, vec2(s * 0.05, across * 2.6)).r * 0.6 + texture2D(uNoise, vec2(s * 0.16, across * 8.0)).g * 0.4;
          c = mix(uB, uA, smoothstep(0.3, 0.7, vein)) * (0.65 + 0.7 * vein);
          c = mix(c * vec3(0.75, 0.9, 0.55), c * 1.35, smoothstep(0.85, 0.2, abs(across))); gloss = 0.35 * smoothstep(0.7, 0.1, abs(across));
          if (part > 0.2) { c = uB * (0.35 + 0.9 * grain.r); gloss = 0.0; }
        #elif KIND == 1 // klosser i alle farger, med sprekk mellom og en knott i hver
          float piece = floor(s / 1.5), q = fract(s / 1.5);
          c = 0.5 + 0.5 * cos(6.2832 * (piece * 0.143 + vec3(0.0, 0.33, 0.67))); c = mix(vec3(dot(c, vec3(0.33))), c, 0.9); c = c * c * 0.85 + 0.03;
          float seam = smoothstep(0.0, 0.03, min(q, 1.0 - q)); c *= 0.35 + 0.65 * seam; gloss = 0.55 * seam;
        #elif KIND == 2 // hogd basalt med glødende sprekker mellom steinene
          float piece = floor(s / 1.9), q = fract(s / 1.9) * 1.9; float seam = min(min(q, 1.9 - q), 0.3 + abs(across)) + 0.05 * (grain.r - 0.5);
          c = mix(uB, uA, grain.g) * (0.7 + 0.6 * fine.r) * (0.85 + 0.3 * fract(piece * 0.37)); c = mix(c, c * 1.5, smoothstep(0.6, 0.0, abs(across))); gloss = 0.45 * smoothstep(0.8, 0.1, abs(across));
          own = vec3(1.7, 0.42, 0.06) * smoothstep(0.045, 0.01, seam) * (0.7 + 0.3 * sin(uTime * 1.6 - s * 0.4)); c *= smoothstep(0.02, 0.09, seam);
        #elif KIND == 3 // hvitt porselen med blå ranker malt langs kantene
          float wave = 0.72 + 0.1 * sin(s * 1.9), vine = smoothstep(0.035, 0.015, abs(abs(across) - wave)), leaf = 0.0;
          for (int i = 0; i < 2; i++) { float t = s * 0.6048 + float(i) * 0.5, k = floor(t); vec2 d = vec2((fract(t) - 0.5) * 1.65, (abs(across) - (0.72 + (mod(k, 2.0) < 0.5 ? 0.13 : -0.13))) * 1.05); leaf = max(leaf, smoothstep(0.02, 0.0, length(d * vec2(1.0, 2.4)) - 0.16)); }
          float band = smoothstep(0.02, 0.0, abs(abs(across) - 0.95) - 0.025);
          c = mix(uA, uB, max(max(vine, leaf), band) * step(part, 0.2) * (0.75 + 0.5 * grain.r)); gloss = 0.8;
        #elif KIND == 4 // børstet stål i plater, med nagler, og blankt der man sklir
          float q = fract(s / 3.0) * 3.0, seam = min(q, 3.0 - q);
          c = mix(uB, uA, texture2D(uNoise, vec2(s * 0.03, across * 5.0)).r) * (0.9 + 0.25 * fine.g); c *= 0.4 + 0.6 * smoothstep(0.0, 0.03, seam);
          vec2 nail = vec2(seam - 0.12, (fract(across * 4.0 + 0.5) - 0.5) * 0.26); c *= 1.0 - 0.45 * smoothstep(0.035, 0.02, length(nail)) + 0.7 * smoothstep(0.02, 0.0, length(nail - vec2(-0.008, 0.008))); gloss = 1.0;
        #else // blek is fra månen, med luftbobler og et svakt lys inni
          c = mix(uB, uA, smoothstep(0.3, 0.7, grain.r)) * (0.8 + 0.4 * fine.g); float crack = smoothstep(0.035, 0.0, abs(grain.b - 0.5)) * 0.5;
          c += crack * 0.35; own = uLamp * 0.05 * (0.6 + 0.4 * sin(s * 0.3 - uTime * 1.2)) * smoothstep(0.9, 0.2, abs(across)); gloss = 0.8;
        #endif
        // Piler som viser veien.
        #if KIND != 2 && KIND != 3
          float arrow = mod(s, 7.0) - 3.5 - abs(across) * 1.1; float mark = smoothstep(0.03, 0.0, abs(arrow) - 0.13) * step(abs(across), 0.42) * step(part, 0.2);
          c = mix(c, uRim * 1.05, mark * 0.8);
        #endif
        if (part < 0.2) c *= 0.62 + 0.38 * smoothstep(1.0, 0.55, abs(across)) + 0.12 * (1.0 - abs(across)); // mørkere inn mot kanten
      }
      vec3 light = lightOn(n) + firesOn(vP, n) + uLamp * 0.22 * smoothstep(0.35, 1.0, abs(across)) * step(part, 0.5);
      vec3 r = reflect(v, n + (fine.rgb - 0.5) * 0.06);
      float edge = 0.12 + 0.88 * pow(1.0 - max(dot(n, -v), 0.0), 4.0);
      vec3 seen = airAt(r) * smoothstep(-0.35, 0.3, r.y) * 1.2 + uSunny * pow(max(dot(r, uWay), 0.0), 50.0);
      c = c * light + seen * gloss * (KIND == 4 ? 0.14 + 0.6 * edge : edge) + own;
      c += uLamp * 1.6 * exp(-(uGrown - s) * 2.2); // enden gløder mens den vokser
      gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Reward extends Sliding {
  constructor(secret) {
    const route = ROUTES[secret.key];
    route.path ?? laid(route);
    super(secret.game, [route], { brake: 3.4, out: [0.7, 0.8] });
    Object.assign(this, { secret, route, grown: -1, armed: 0 });
    this.entry = new THREE.Vector3(...route.points[0]).setY(route.points[0][1] + 0.9);
  }

  get open() { return this.grown >= this.route.long; }

  // now: den står der fra før. Ellers vokser den fram mens du ser på.
  show(now = false) {
    if (this.grown >= 0) return;
    const { secret, route, game } = this;
    const { bane } = secret;
    this.grown = now ? route.long : 0;
    const free = (x, y, z) => !bane.pieces.some((p) => !(p.moves && p.gone) && p.x0 - 0.6 < x && p.x1 + 0.6 > x && p.z0 - 0.6 < z && p.z1 + 0.6 > z && Math.max(p.h0, p.h1) - (p.thick || 60) < y)
      && !route.path.some((q) => q.y < y - 1 && Math.hypot(q.x - x, q.z - z) < 1.5) && !(bane.tight?.(x, y, z));
    this.mesh = new THREE.Mesh(shape(route, free), stuff(route));
    this.mesh.frustumCulled = false;
    secret.group.add(this.mesh);
    // Porten øverst, med skilt mot deg som kommer.
    const { way } = cross(0, route.path);
    const p = route.path[1];
    this.gate = sign(['SLIDE', 'TO THE CHEST'], { kind: [STEEL, CHINA, ICE].includes(route.stuff) ? 'metall' : 'tre', wide: 1.9, high: 0.8, board: route.stuff === STONE ? '#3a2620' : '#7a3a1c', ink: '#ffe2a0', bright: 0.95 });
    this.gate.position.set(p.x + way.x * 1.1, p.y + 2.72, p.z + way.z * 1.1);
    this.gate.rotation.y = Math.atan2(-way.x, -way.z);
    secret.group.add(this.gate);
    if (now) return;
    game.sound?.from('port', this.entry.toArray(), { level: 1, rate: 1.4, reach: 30 });
    game.shudder?.(0.5, 200);
  }

  // Er det lettere å ta sklia enn å gå rett til kisten?
  get handy() {
    if (this.grown < 0 || this.on) return false;
    const { head } = this.game;
    return head.y > this.entry.y - 3.2 && head.distanceTo(this.secret.chest.mid) > 9;
  }

  update(delta) {
    if (this.grown < 0) return;
    const { game, route } = this;
    if (!this.open) {
      this.grown = Math.min(route.long, this.grown + (delta * route.long) / GROWS);
      const at = route.path[Math.min(route.count, Math.floor((this.grown / route.long) * route.count))];
      if (Math.random() < delta * 30) game.world.puffs?.puff(at.x, at.y + 0.4, at.z, 0.5, 0.9, 0, 0.6, 0);
    }
    const { uniforms } = this.mesh.material;
    uniforms.uGrown.value = this.open ? 9999 : this.grown;
    uniforms.uRider.value = this.on ? this.on.at : -99;
    if (game.trip) { this.stop(); return; }
    // Står du der den dukker opp, blir du ikke dratt med før du har fått sett den.
    if (this.open && this.armed < 1) this.armed += this.find() ? delta / 3 : 1;
    if (this.armed >= 1) this.slide(delta);
  }

  arrived() { this.game.world.puffs?.ring(this.game.head.x, this.route.path.at(-1).y, this.game.head.z, 0.8, { many: 8, size: 0.5, seconds: 1, up: 0.3 }); }
}

export const hasSlide = (key) => Boolean(ROUTES[key]);
