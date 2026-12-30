// Det som står og henger på romskipet og i lobbyen: taket, vinduene, konsollene og skapene fra verktoy/ombord.py.
// Alt som er nær hverandre, slås sammen til én form med lyset regnet ut på forhånd, så skjermkortet får lite å gjøre.
import * as THREE from 'three';
import * as look from './flater.js';
import { loadBaked } from './metall.js';
import { CELL, cellIndex } from './bane.js';
import { coarse } from './grovt.js';

const FILE = 'ombord2';
const SMALL = new Set(['konsoll', 'skap']); // de små lysene på dem ville blitt borte med færre flater
const CHUNK = 14;         // så store biter deles det i, i meter
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const LAYERS = [0.35, 1.2, 2.2, 3.4]; // høydene lyset måles i

let maps = null;
// Hentes før banen bygges, så alt er på plass fra første bilde.
export async function loadFittings(renderer) {
  const file = await loadBaked(FILE, renderer, true);
  maps ??= { ...file.maps, uSigns: { value: file.text } };
  return file.parts;
}

// Taket kan rives av, se arrest.js. Det er stedet på gulvet, hvor langt ut det går i meter, og sekundene siden det begynte.
export const torn = { value: new THREE.Vector4(0, 0, 0, 0) };

const LIGHT = /* glsl */`
  attribute vec3 lightS, lightA, lightB; attribute vec2 turned;
  uniform vec4 uLevels, uTorn; uniform float uGain; uniform vec3 uAmbient;
  varying vec2 vUv; varying vec3 vWorld, vLight, vN; varying mat3 vTurn;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    // Hver bit av taket har sitt eget tall i lengden på turned, så de rives løs hver for seg.
    float own = length(turned);
    vec2 way = turned / own;
    float far = distance(w.xz, uTorn.xy);
    if (uTorn.w > 0.0 && own > 1.001 && far < uTorn.z) {
      float t = max(0.0, uTorn.w - (own - 1.0) * 0.9);
      w.y += 1.5 * t + 9.0 * t * t;
      w.xz += (w.xz - uTorn.xy) * 0.9 * t * t + vec2(sin(own * 40.0), cos(own * 40.0)) * 2.0 * t * t;
    }
    vWorld = w.xyz;
    vTurn = mat3(modelMatrix) * mat3(way.x, 0.0, -way.y, 0.0, 1.0, 0.0, way.y, 0.0, way.x);
    vN = mat3(modelMatrix) * normal;
    vLight = (lightS * uLevels.x + lightA * uLevels.y + lightB * uLevels.z) * uGain + uAmbient;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

let solid, words;
function materials() {
  solid ??= new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...maps, uTorn: torn },
    vertexShader: LIGHT,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uForm, uData, uNoise; uniform vec4 uLevels;
      varying vec2 vUv; varying vec3 vWorld, vLight, vN; varying mat3 vTurn;
      ${look.FINISH}
      ${look.AROUND}
      void main() {
        vec3 paint = texture2D(uMap, vUv).rgb, data = texture2D(uData, vUv).rgb;
        vec3 n = normalize(vTurn * (texture2D(uForm, vUv).rgb * 2.0 - 1.0)), v = cameraPosition - vWorld;
        float far = length(v); v /= far;
        float bare = data.b, rough = clamp(data.g, 0.12, 1.0);
        // Lampene henger i taket, så det som vender opp, er lysest. Riller og skruer får sin egen skygge av det.
        float carve = clamp(1.0 + 1.1 * (n.y - normalize(vN).y) + 0.25 * (dot(n, v) - dot(normalize(vN), v)), 0.25, 1.9);
        vec3 f0 = mix(vec3(0.045), paint * 1.3, bare);
        vec3 c = paint * (1.0 - 0.75 * bare) * vLight * carve * 1.55;
        vec3 h = normalize(v + vec3(0.12, 1.0, 0.18));
        float a = max(rough * rough, 0.05), nh = max(dot(n, h), 0.0), d = nh * nh * (a * a - 1.0) + 1.0;
        c += f0 * vLight * min(a * a / (d * d) * 0.3, 5.0);
        float rim = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        c += around(reflect(-v, n), rough) * mix(f0, vec3(1.0), rim * (1.0 - rough)) * (1.0 - 0.5 * rough);
        // De små lampene. Noen av dem går sakte av og på.
        float own = texture2D(uNoise, floor(vWorld.xy * 24.0 + vWorld.z * 7.0) * 0.137 + floor(uTime * 0.7) * 0.0).r;
        float on = 0.55 + 0.45 * smoothstep(-0.2, 0.2, sin(uTime * (0.6 + 2.0 * own) + own * 90.0));
        c += paint * data.r * 2.1 * on * (0.25 + 0.75 * uLevels.x);
        c = mix(c, uFogColour * (0.25 + vLight) * 0.6, fogAmount(far));
        gl_FragColor = vec4(finish(c, vWorld, vLight), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  words ??= new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...maps, uTorn: torn }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: LIGHT,
    fragmentShader: /* glsl */`
      uniform sampler2D uSigns; varying vec2 vUv; varying vec3 vWorld, vLight;
      ${look.FINISH}
      void main() {
        vec4 c = texture2D(uSigns, vUv);
        gl_FragColor = vec4(finish(c.rgb * vLight * 1.5), c.a * 0.9 * (1.0 - fogAmount(distance(vWorld, cameraPosition))));
        #include <colorspace_fragment>
      }`,
  });
  return { solid, words };
}

// Formen med retningen på flatene, laget én gang.
const shapes = new Map();
function shape(parts, name) {
  if (!parts[name]) return null;
  if (!shapes.has(name)) {
    const g = parts[name].geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    shapes.set(name, g);
  }
  return shapes.get(name);
}

// Lyset rundt en ting fra seks kanter i fire høyder. Det måles foran den, ikke inne i veggen.
function lightAround(light, { x, y = 0, z, turn = 0, out = 0.55 }, tall) {
  const [ax, az] = [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
  return LAYERS.filter((h, i) => !i || LAYERS[i - 1] < tall + y).map((h) => ({ h, sides: SIDES.map((n) => light.at(ax, Math.min(h, 3.5), az, ...n)) }));
}

// places er { name, x, y, z, turn, out, dim, own }. own er over 1 for det som kan rives av. Svarer med ferdige former. live gir én form for seg selv som kan flyttes og snus.
// thin legger også inn to utgaver av hver ting med færre flater. skjerming.js velger mellom dem etter hvor langt unna du er, og fine og far i geometry.userData er hvor de begynner.
export function fit(parts, light, places, live = false, thin = false) {
  const { solid: metal, words: print } = materials();
  const bins = new Map();
  for (const p of places) for (const [kind, name] of [['solid', p.name], ['words', `${p.name}-skilt`]]) {
    const g = shape(parts, name);
    if (!g) continue;
    const key = live ? kind : `${kind}|${Math.floor(p.x / CHUNK)}|${Math.floor(p.z / CHUNK)}`;
    if (!bins.has(key)) bins.set(key, { kind, list: [], points: 0, corners: 0 });
    const bin = bins.get(key);
    bin.list.push([p, g]);
    bin.points += g.attributes.position.count;
    bin.corners += g.index.count;
  }
  return [...bins.values()].map(({ kind, list, points, corners }) => {
    // Alle de fine først, så de med færre flater.
    const lighter = (level) => list.map(([p, g]) => [p, SMALL.has(p.name) ? g : coarse(g, level)]);
    const every = thin && kind === 'solid' ? [...list, ...lighter(0), ...lighter(1)] : list;
    const fine = corners;
    let far = 0;
    every.slice(list.length).forEach(([, g], i) => {
      if (i === list.length) far = corners;
      points += g.attributes.position.count;
      corners += g.index.count;
    });
    const made = Object.fromEntries([['position', 3], ['normal', 3], ['uv', 2], ['lightS', 3], ['lightA', 3], ['lightB', 3], ['turned', 2]].map(([name, size]) => [name, new Float32Array(points * size)]));
    const index = new (points > 65535 ? Uint32Array : Uint16Array)(corners);
    let [first, at] = [0, 0];
    const owner = every === list ? null : new Uint16Array(corners / 3); // ruta tingen står i, for hver trekant, så hele tingen bytter på en gang
    for (const [p, g] of every) {
      const { turn = 0, y = 0, dim = 1, own = 1 } = p;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const { position, normal, uv } = g.attributes;
      g.boundingBox ?? g.computeBoundingBox();
      const layers = lightAround(light, p, g.boundingBox.max.y);
      for (let i = 0; i < position.count; i++) {
        const k = first + i;
        const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
        const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
        const n = [nx * cos + nz * sin, ny, nz * cos - nx * sin];
        const h = py + y;
        made.position.set(live ? [px, py, pz] : [p.x + px * cos + pz * sin, h, p.z + pz * cos - px * sin], k * 3);
        made.normal.set(live ? [nx, ny, nz] : n, k * 3);
        made.uv.set([uv.getX(i), uv.getY(i)], k * 2);
        made.turned.set(live ? [1, 0] : [cos * own, sin * own], k * 2);
        // Mellom de to nærmeste høydene, og de tre sidene flaten vender mot.
        let j = 0;
        while (j < layers.length - 2 && layers[j + 1].h < h) j++;
        const [low, high] = [layers[j], layers[Math.min(j + 1, layers.length - 1)]];
        const f = high === low ? 0 : Math.min(1, Math.max(0, (h - low.h) / (high.h - low.h)));
        for (let axis = 0; axis < 3; axis++) {
          const side = axis * 2 + (n[axis] < 0 ? 1 : 0);
          const much = n[axis] * n[axis] * dim;
          for (let c = 0; c < 9; c++) made[c < 3 ? 'lightS' : c < 6 ? 'lightA' : 'lightB'][k * 3 + (c % 3)] += much * (low.sides[side][c] * (1 - f) + high.sides[side][c] * f);
        }
      }
      owner?.fill(cellIndex(Math.floor(p.x / CELL), Math.floor(p.z / CELL)), at / 3, (at + g.index.count) / 3);
      for (let i = 0; i < g.index.count; i++) index[at++] = g.index.getX(i) + first;
      first += position.count;
    }
    const g = new THREE.BufferGeometry();
    for (const [name, data] of Object.entries(made)) g.setAttribute(name, new THREE.BufferAttribute(data, data.length / points));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    if (every !== list) { Object.assign(g.userData, { fine, far, owner }); g.setDrawRange(0, fine); }
    const mesh = new THREE.Mesh(g, kind === 'solid' ? metal : print);
    if (kind === 'words') mesh.renderOrder = 1;
    return mesh;
  });
}

// En ting som beveger seg: vifteblad og robotarmer.
export function mover(parts, light, place) {
  const g = new THREE.Group();
  g.add(...fit(parts, light, [place], true));
  g.position.set(place.x, place.y ?? 0, place.z);
  g.rotation.y = place.turn ?? 0;
  return g;
}

// --- Glasset i vinduene ---

// Verdensrommet utenfor, regnet ut fra veien du ser. Da ligger stjernene langt borte også i brillene.
const SPACE = /* glsl */`
  float star(vec3 d, float many) {
    vec3 p = d * many, id = floor(p); vec3 r = fract(sin(vec3(dot(id, vec3(12.9, 78.2, 37.7)), dot(id, vec3(39.3, 11.1, 83.2)), dot(id, vec3(73.1, 52.2, 9.1)))) * 43758.5);
    float far = length(fract(p) - 0.25 - 0.5 * r);
    return step(0.86, r.x) * smoothstep(0.16, 0.02, far) * (0.3 + 0.7 * r.z);
  }
  vec3 space(vec3 d, vec3 out_, float seed) {
    vec3 sky = d;
    float a = uTime * 0.004; sky.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * d.xz; // skipet dreier sakte
    vec2 at = vec2(atan(sky.z, sky.x) * 0.159, sky.y * 0.4);
    float band = 0.35 + 0.65 * exp(-pow((sky.y - 0.25 * sky.x + 0.1) * 2.6, 2.0));
    float cloud = texture2D(uNoise, at * 2.0).r * 0.6 + texture2D(uNoise, at * 5.0 + 0.3).g * 0.4;
    vec3 c = band * smoothstep(0.35, 0.8, cloud) * mix(vec3(0.14, 0.24, 0.46), vec3(0.5, 0.26, 0.3), smoothstep(0.4, 0.7, cloud));
    c += vec3(1.4, 1.5, 1.6) * (star(sky, 60.0) + 0.7 * star(sky.zxy, 110.0) * (0.4 + band));
    // En stor, stripete planet med ring, eller en liten og blå. Den ligger rett utenfor vinduet, litt til siden, så alle har noe å vise.
    {
      int i = seed < 0.6 ? 0 : 1;
      vec3 way = normalize(out_ + vec3(out_.z, 0.0, -out_.x) * (fract(seed * 7.1) - 0.5) * 0.9 + vec3(0.0, 0.16 + 0.22 * fract(seed * 3.3), 0.0));
      float big = i == 0 ? 0.34 : 0.17;
      vec3 side = normalize(cross(way, vec3(0.2, 1.0, 0.1))), up = cross(side, way);
      vec2 q = vec2(dot(d, side), dot(d, up)) / dot(d, way) / big;
      float r = length(q);
      vec3 sun = normalize(vec3(-0.75, 0.45, 0.5));
      if (r < 1.0) {
        vec3 n = vec3(q, sqrt(1.0 - r * r));
        float lat = n.y * 0.95 + n.x * 0.3;
        float w = texture2D(uNoise, vec2(n.x * 0.25 + uTime * 0.0008, lat * 1.1)).r;
        vec3 land = i == 0 ? mix(vec3(0.62, 0.38, 0.2), vec3(0.93, 0.8, 0.6), 0.5 + 0.5 * sin(lat * 19.0 + 5.0 * w)) : mix(vec3(0.14, 0.26, 0.34), vec3(0.6, 0.72, 0.74), smoothstep(0.4, 0.65, w));
        float lit = smoothstep(-0.12, 0.7, dot(n, sun));
        c = land * lit * 1.1 + vec3(0.5, 0.4, 0.3) * pow(1.0 - n.z, 3.0) * lit;
      } else c += (i == 0 ? vec3(0.8, 0.55, 0.32) : vec3(0.35, 0.6, 0.75)) * 0.22 * exp(-(r - 1.0) * 14.0) * smoothstep(-0.7, 0.8, dot(normalize(vec3(q, 0.0)), sun));
      if (i == 0) {
        vec2 e = mat2(0.94, 0.34, -0.34, 0.94) * q; e.y *= 4.5;
        float o = length(e);
        float ring = smoothstep(1.3, 1.36, o) * smoothstep(2.3, 2.2, o) * (0.35 + 0.65 * texture2D(uNoise, vec2(o * 1.7, 0.4)).r) * (1.0 - smoothstep(0.02, 0.0, abs(o - 1.86)));
        float front = step(e.y, 0.0);
        c = mix(c, vec3(0.75, 0.62, 0.48) * (0.25 + 0.6 * smoothstep(1.2, -0.6, q.x)), 0.75 * ring * max(front, step(1.0, r)));
      }
    }
    return c;
  }`;

// Et opplyst rom bak matt glass, der noen står og ser på deg.
const WATCHED = /* glsl */`
  uniform vec2 uPress; // hvilket vindu noen lener seg inn mot, og hvor mye
  float press;
  float blob(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
  float limb(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * h) - w * (1.0 - 0.45 * h); }
  float alien(vec2 p, float seed) {
    p.x -= 0.05 * sin(uTime * 0.6 + seed * 7.0) * (p.y + 1.0);
    vec2 q = p - vec2(0.02, 0.6); float a = 0.3 * sin(uTime * 0.37 + seed * 3.0); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float d = min(blob(q, vec2(0.2, 0.31)), blob(q + vec2(0.0, 0.2), vec2(0.11, 0.2)));
    d = min(d, min(limb(p, vec2(0.0, 0.45), vec2(0.0, -0.2), 0.09), min(blob(p + vec2(0.0, 0.12), vec2(0.27, 0.13)), limb(p, vec2(0.0, -0.1), vec2(0.0, -1.5), 0.21))));
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0, up = 0.5 + 0.5 * sin(uTime * 0.5 + seed * 5.0 + s);
      up = mix(up, 1.0, press);
      vec2 elbow = vec2(s * 0.46, -0.5 + 0.15 * up), hand = vec2(s * 0.4, -0.75 + mix(seed * s > 0.4 ? 1.0 : 0.15, 0.95, press) * up);
      d = min(d, min(limb(p, vec2(s * 0.22, -0.1), elbow, 0.07), limb(p, elbow, hand, 0.055)));
      for (int f = 0; f < 3; f++) d = min(d, limb(p, hand, hand + vec2((float(f) - 1.0) * 0.09, 0.16), 0.018));
    }
    return d;
  }
  vec3 watched(vec3 d, vec2 at, float seed) {
    float close = abs(seed - uPress.x) < 0.0001 ? uPress.y : 0.0;
    // Tre dyp bak glasset: noen helt inntil, noen lenger bak, og veggen med lampene.
    vec2 q = at + d.xy / max(-d.z, 0.2) * 1.6;
    vec3 tint = mix(vec3(0.5, 0.85, 0.8), vec3(0.85, 0.75, 0.5), step(0.6, fract(seed * 3.7)));
    float lamp = smoothstep(0.35, 0.1, abs(q.y - 0.75)) * smoothstep(0.42, 0.36, abs(fract(q.x * 0.6 + 0.5) - 0.5));
    vec3 c = tint * (0.16 + 0.2 * smoothstep(-1.2, 0.9, q.y) + 0.9 * lamp);
    c *= 0.75 + 0.25 * step(0.06, abs(fract(q.x * 0.9) - 0.5));
    for (int i = 0; i < 2; i++) {
      press = i == 0 ? 0.0 : close;
      float back = i == 0 ? 1.0 : mix(0.16, 0.02, close), own = seed + float(i) * 0.37;
      vec2 p = at + d.xy / max(-d.z, 0.2) * back;
      p.x -= (fract(own * 7.3) - 0.5) * 0.9 + 0.12 * sin(uTime * 0.11 + own * 20.0);
      float edge = i == 0 ? 0.09 : mix(0.03, 0.008, close);
      c = mix(c, tint * 0.02, (i == 0 ? 0.65 : 0.93) * smoothstep(edge, -edge, alien((p + vec2(0.0, 0.22)) * (i == 0 ? 1.25 : mix(1.05, 0.74, close)), own)));
      // Helt inntil glasset ser du øynene.
      if (i == 1 && close > 0.0) {
        vec2 e = (p + vec2(0.0, 0.22)) * mix(1.05, 0.74, close) - vec2(0.02, 0.56);
        e.x += 0.05 * sin(uTime * 0.6 + own * 7.0) * 1.6;
        e = mat2(0.95, -0.31, 0.31, 0.95) * vec2(abs(e.x) - 0.085, e.y);
        c += vec3(1.0, 0.42, 0.1) * smoothstep(1.0, 0.7, length(e / vec2(0.052, 0.026))) * smoothstep(0.003, 0.009, abs(e.x) * (1.0 + 8.0 * abs(e.y))) * close * 0.8;
      }
    }
    float dew = texture2D(uNoise, at * 0.8 + seed).r;
    return c * (0.6 + 0.6 * dew) * (0.35 + 0.65 * uLevels.x);
  }`;

const PANE = [1.5, 1.3];
// windows er { x, y, z, turn, seed, view }. view er 0 for verdensrommet og 1 for rommet med tilskuerne.
export function panes(windows) {
  const g = new THREE.InstancedBufferGeometry();
  const flat = new THREE.PlaneGeometry(...PANE);
  g.index = flat.index;
  g.setAttribute('position', flat.attributes.position);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(windows.flatMap((w) => [w.x, (w.y ?? 0) + 1.5, w.z, w.turn])), 4));
  g.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(windows.flatMap((w) => [w.seed ?? 0, w.view ?? 0])), 2));
  g.instanceCount = windows.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uPress: { value: new THREE.Vector2(-1, 0) } },
    vertexShader: /* glsl */`
      attribute vec4 place; attribute vec2 info; varying vec2 vAt, vInfo; varying vec3 vWorld; varying vec2 vTurn;
      void main() {
        float c = cos(place.w), s = sin(place.w);
        vAt = position.xy; vInfo = info; vTurn = vec2(c, s);
        vWorld = place.xyz + vec3(position.x * c + 0.03 * s, position.y, -position.x * s + 0.03 * c);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; varying vec2 vAt, vInfo, vTurn; varying vec3 vWorld;
      ${look.FINISH}
      ${look.AROUND}
      ${SPACE}
      ${WATCHED}
      void main() {
        vec3 d = vWorld - cameraPosition; float far = length(d); d /= far;
        vec3 own = vec3(d.x * vTurn.x - d.z * vTurn.y, d.y, d.x * vTurn.y + d.z * vTurn.x); // sett rett på vinduet
        if (own.z > 0.0) discard;
        vec3 c = vInfo.y < 0.5 ? space(d, -vec3(vTurn.y, 0.0, vTurn.x), vInfo.x) : watched(own, vAt, vInfo.x);
        // Tykt glass: rommet speiler seg svakt, og kanten er mørk.
        vec3 n = vec3(vTurn.y, 0.0, vTurn.x);
        float rim = pow(1.0 + own.z, 4.0);
        c += around(reflect(d, n), 0.08) * (0.05 + 0.6 * rim);
        c *= smoothstep(0.0, 0.07, min(${(PANE[0] / 2).toFixed(2)} - abs(vAt.x), ${(PANE[1] / 2).toFixed(2)} - abs(vAt.y))) * 0.7 + 0.3;
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Viftene ---

const SPEED = 1.1; // radianer i sekundet
// Lyset bak vifta faller inn i rommet, og bladene skygger for det etter tur.
const shafts = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uTint: { value: new THREE.Vector3(0.8, 0.95, 1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vUv; varying vec3 vWorld, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform vec4 uLevels; uniform vec3 uTint; varying vec2 vUv; varying vec3 vWorld, vN;
    ${look.FINISH}
    void main() {
      vec3 v = cameraPosition - vWorld; float far = length(v);
      float face = abs(dot(normalize(vN), v / far));
      float blade = smoothstep(0.25, 0.6, 0.5 + 0.5 * sin(vUv.x * 31.416 + uTime * ${(SPEED * 5).toFixed(2)}));
      float dust = 0.55 + 0.9 * texture2D(uNoise, vWorld.xz * 0.3 + vWorld.y * 0.2 + uTime * vec2(0.012, 0.02)).r;
      float a = pow(face, 1.5) * blade * dust * pow(1.0 - vUv.y, 1.3) * smoothstep(0.3, 1.5, far) * uLevels.x;
      gl_FragColor = vec4(uTint * a * 0.17 * (1.0 - 0.6 * fogAmount(far)), 1.0);
      #include <colorspace_fragment>
    }`,
});

let shaft;
// En vifte i veggen. place er stedet på gulvet under den. Bladene snurrer når spin() kalles.
export function fan(parts, light, place) {
  const g = new THREE.Group();
  const y = (place.y ?? 0) + 2.05;
  const blades = mover(parts, light, { ...place, name: 'blad', y });
  blades.translateZ(0.1);
  shaft ??= shafts();
  const back = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({ color: '#7f979c' }));
  // Kjeglen går ut fra veggen og skrått ned mot gulvet.
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.44, 3.2, 30, 1, true).translate(0, 1.6, 0).rotateX(Math.PI / 2 + 0.45), shaft);
  for (const [m, out] of [[back, 0.035], [cone, 0.1]]) {
    m.position.set(place.x, y, place.z);
    m.rotation.y = place.turn ?? 0;
    m.translateZ(out);
    g.add(m);
  }
  cone.renderOrder = 2;
  g.add(blades);
  g.userData.spin = (delta) => { blades.children.forEach((c) => { c.rotation.z -= delta * SPEED; }); };
  return g;
}
