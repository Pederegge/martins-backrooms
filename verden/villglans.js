// Det som gjør den store jungelen magisk: lysflekker mellom trærne, mørke kroker, grønt gjenskinn fra bakken, mose som kryper opp,
// speilet i lagunen, og fossen med skum, dis og regnbue.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { SHADE, shading } from './dagslys.js';
import { shared } from './flater.js';
import { RICH } from './svake.js';
import { CAMP, CLIFFS, FALLS, FIRE, FORT, GIANTS, HOMES, HUTS, GLADE, LAGOON, LOGS, LONG, MUSHROOMS, PALMS, PIECES, RUIN, TEMPLE, TREES, WIDE, crafts, ground, lagoonAt, roll, smooth, toPath } from './villmark.js';

// Kartet over bakken, sett ovenfra: høyden, hvor åpent det er (1) eller hvor nær noe som skygger (0), og hvor tett skogen er.
const FINE = 256;
export const land = { uLand: { value: null }, uRich: shared.uRich };
export const field = { grows: () => 0, slabs: [], mow: () => {} }; // hva som vokser et sted, se grows() under, og hellene i landsbyen, der ingenting skal vokse

// Hva som vokser på bakken: over 0 er det gress, og under 0 ligger det løv der det er tråkket. Bare til gresset i jungelgress.js.
function grows(x, z) {
  const shore = lagoonAt(x, z);
  if (shore < 1.2 || crafts(x, z) || PIECES.some((p) => p.solid && x > p.x0 - 0.2 && x < p.x1 + 0.2 && z > p.z0 - 0.2 && z < p.z1 + 0.2) || HUTS.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.3)) return 0;
  const [path, camp, fire] = [toPath(x, z), Math.hypot(x - CAMP.x, z - CAMP.z + 1), Math.hypot(x - FIRE.x, z - FIRE.z)];
  if (fire < 1.6) return 0;
  const trod = Math.max(smooth(2.3, 0.8, path), smooth(6.4, 3.6, camp), smooth(FORT.room + 1, FORT.room - 1, Math.hypot(x - FORT.x - 1, z - FORT.z - 0.7)), smooth(18, 15, Math.hypot(x - RUIN.x, z - RUIN.z)));
  const lawn = 1 - 0.2 * smooth(15, 9, Math.hypot(x - 32, z - 72)); // kort og glissent der folk holder til i landsbyen
  return trod > 0.72 ? -0.5 * smooth(1.6, 3, fire) : (1 - trod / 0.72) * smooth(1.2, 1.5, shore) * lawn;
}

export function survey() {
  if (land.uLand.value) return;
  const data = new Uint16Array(FINE * FINE * 4);
  const [open, dense] = [new Float32Array(FINE * FINE).fill(1), new Float32Array(FINE * FINE)];
  const cell = WIDE / FINE;
  const round = (x, z, far, put) => {
    for (let j = Math.max(0, Math.floor((z - far) / cell)); j <= Math.min(FINE - 1, (z + far) / cell); j++) for (let i = Math.max(0, Math.floor((x - far) / cell)); i <= Math.min(FINE - 1, (x + far) / cell); i++) {
      const d = Math.hypot((i + 0.5) * cell - x, (j + 0.5) * cell - z);
      if (d < far) put(j * FINE + i, d);
    }
  };
  const stem = (x, z, r, wide) => {
    round(x, z, r + 2.6, (k, d) => { open[k] *= 1 - 0.62 * smooth(r + 2.6, r, d); });
    round(x, z, wide, (k, d) => { dense[k] = 1 - (1 - dense[k]) * (1 - 0.75 * smooth(wide, wide * 0.3, d)); });
  };
  for (const t of TREES) stem(t.x, t.z, t.r, 7);
  for (const [x, z, , r] of GIANTS) stem(x, z, r * 1.6, 10);
  for (const [i, j, r] of HOMES) stem(GLADE.x + i * GLADE.tile, GLADE.z + j * GLADE.tile, r, 5);
  for (const p of PALMS) stem(p.x, p.z, 0.2, 2.5);
  for (const [x, z, r] of MUSHROOMS) round(x, z, r + 0.8, (k, d) => { open[k] *= 1 - 0.45 * smooth(r + 0.8, r * 0.3, d); });
  for (const p of [...CLIFFS, ...TEMPLE.filter((q) => !q.step), ...LOGS]) for (let j = Math.max(0, Math.floor((p.z0 - 3) / cell)); j <= Math.min(FINE - 1, (p.z1 + 3) / cell); j++) for (let i = Math.max(0, Math.floor((p.x0 - 3) / cell)); i <= Math.min(FINE - 1, (p.x1 + 3) / cell); i++) {
    const [x, z] = [(i + 0.5) * cell, (j + 0.5) * cell];
    const d = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1));
    open[j * FINE + i] *= 1 - 0.6 * smooth(2.8, 0, d);
  }
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
    const [k, x, z] = [j * FINE + i, (i + 0.5) * cell, (j + 0.5) * cell];
    data.set([half(ground.at(x, z)), half(open[k]), half(dense[k] * smooth(1.0, 1.35, lagoonAt(x, z))), half(RICH ? grows(x, z) : 1)], k * 4);
  }
  field.grows = (x, z) => THREE.DataUtils.fromHalfFloat(data[(Math.min(FINE - 1, Math.floor(z / cell)) * FINE + Math.min(FINE - 1, Math.floor(x / cell))) * 4 + 3]);
  const map = new THREE.DataTexture(data, FINE, FINE, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(map, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  land.uLand.value = map;
  // Nye stier, som i Build to survive: trod sier hvor tråkket det er, fra 0 til 1. Uten den er alt som det var.
  const first = Float32Array.from({ length: FINE * FINE }, (_, k) => THREE.DataUtils.fromHalfFloat(data[k * 4 + 3]));
  field.mow = (trod) => {
    if (!RICH) return;
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
      const k = j * FINE + i;
      const worn = trod ? trod((i + 0.5) * cell, (j + 0.5) * cell) : 0;
      data[k * 4 + 3] = half(worn > 0.72 ? Math.min(first[k], -0.5) : Math.max(0, first[k]) * (1 - worn / 0.72) + Math.min(0, first[k]));
    }
    map.needsUpdate = true;
  };
}

// Lys som slipper gjennom løvet i flekker, og flytter seg når det blåser. thick er hvor tett skogen er.
export const LAND = /* glsl */`
  uniform sampler2D uLand; uniform float uRich;
  vec4 landAt(vec3 p) { return texture2D(uLand, p.xz / vec2(${WIDE.toFixed(1)}, ${LONG.toFixed(1)})); }
  float fleck(sampler2D noise, vec3 p, float thick) {
    vec2 q = p.xz - uWay.xz * (p.y / max(uWay.y, 0.3));
    q += 0.16 * vec2(sin(uTime * 0.6 + q.y * 0.4), cos(uTime * 0.47 + q.x * 0.5));
    float a = texture2D(noise, q * 0.105).r * 0.62 + texture2D(noise, q * 0.31 + 0.4).g * 0.38;
    float soft_ = mix(1.0, 0.22 + 1.45 * smoothstep(0.46, 0.6, a), thick);
    if (uRich <= 0.0) return soft_;
    // Det ekstra: store flekker av sol mellom mørk skygge, også der det er åpent, så lyset er noe du går inn i.
    float wide_ = texture2D(noise, q * 0.05 + 0.13).g * 0.66 + a * 0.34;
    return mix(soft_, 0.1 + 1.75 * smoothstep(0.47, 0.56, wide_), uRich * max(thick, 0.85));
  }
  // Sola som treffer gresset, lyser opp undersiden av alt som er like over.
  vec3 bounced(vec3 n, float foot) { return (uSunny * vec3(0.052, 0.082, 0.02) + uSoft * vec3(0.02, 0.05, 0.0)) * (0.65 - 0.5 * n.y) * exp(-max(foot, 0.0) * 0.16); }`;

// Tillegg til rich() i dagslys.js. creep er hvor langt opp mosen kryper, cap er hvor mye som legger seg på det som vender opp, sparse er hvor sjelden mosen er, og boards er sant for treverk med slitte kanter.
export const jungly = ({ creep = 0, cap = 0, sparse = 0, wet = false, boards = false } = {}) => ({
  uniforms: land,
  head: LAND,
  skin: /* glsl */`
    vec4 land = landAt(vP);
    float foot = vP.y - land.r;
    vec3 face = flat_ * flat_; // mosen legges fra tre sider, så den ikke blir til striper
    vec2 blot = texture2D(uNoise, vP.zy * 0.33).rg * face.x + texture2D(uNoise, vP.xz * 0.33).rg * face.y + texture2D(uNoise, vP.xy * 0.33).rg * face.z;
    vec2 tuft = texture2D(uNoise, vP.zy * 1.9).rg * face.x + texture2D(uNoise, vP.xz * 1.9).rg * face.y + texture2D(uNoise, vP.xy * 1.9).rg * face.z;
    ${creep || cap ? `float moss = smoothstep(0.48, 0.68, blot.r * 0.56 + tuft.g * 0.2 + texture2D(uNoise, vUv * 6.3).r * 0.24 - ${sparse.toFixed(3)} + ${(cap * 0.3).toFixed(3)} * smoothstep(0.1, 0.8, flat_.y) + ${creep.toFixed(3)} * exp(-max(foot, 0.0) * 0.55) - 0.35 * (h - 0.3) - 0.07);
    ${RICH ? `float fine = texture2D(uNoise, vP.zy * 7.3).g * face.x + texture2D(uNoise, vP.xz * 7.3).g * face.y + texture2D(uNoise, vP.xy * 7.3).g * face.z;
    float ragged = smoothstep(0.16, 0.62, moss + (fine - 0.5) * 0.9 * smoothstep(16.0, 5.0, far) * smoothstep(0.0, 0.25, moss)); // tuster i kanten i stedet for en klippet flekk
    c *= 1.0 - 0.45 * uRich * smoothstep(0.02, 0.3, moss) * (1.0 - ragged); // mørkt der mosen ligger mot barken
    moss = mix(moss, ragged, uRich);` : ''}
    moss *= smoothstep(1.4, 3.2, distance(vP.xz, vec2(${FIRE.x.toFixed(1)}, ${FIRE.z.toFixed(1)}))); // ikke på steinene rundt bålet
    vec3 fur = mix(vec3(0.045, 0.1, 0.018), vec3(0.26, 0.36, 0.05), smoothstep(0.3, 0.75, tuft.r)) * (0.75 + 0.7 * blot.g)${RICH ? ' * mix(1.0, (0.5 + 0.9 * fine) * (0.72 + 0.34 * smoothstep(0.3, 1.0, moss)), uRich)' : ''};
    c = mix(c, fur, moss * 0.93); grown = moss * 0.93;` : ''}
    ${boards ? `float rim = abs(fract(vUv.x * 8.0) - 0.5) * 2.0 + (tuft.r - 0.5) * 0.35;
    c = mix(c, c * 1.55 + 0.035, smoothstep(0.66, 0.86, rim) * smoothstep(9.0, 3.0, far) * 0.75); // kantene er slitt lyse` : ''}
    ${wet ? `float soak = max(smoothstep(5.5, 2.0, length(vec2(vP.x - ${FALLS.x.toFixed(1)}, (vP.z - 15.6) * 0.8))), smoothstep(0.75, 0.05, vP.y + (blot.r - 0.5) * 0.7));
    c *= 1.0 - 0.45 * soak;` : ''}`,
  sun: 'open *= fleck(uNoise, vP, land.b);',
  light: /* glsl */`
    light *= mix(mix(0.38, 1.0, land.g), 1.0, smoothstep(0.0, 1.5, foot));
    light += bounced(n, foot);
    ${wet ? 'c += soak * (open * pow(max(dot(reflect(-uWay, n), v), 0.0), 22.0) * 0.45 + 0.05 * pow(1.0 - max(dot(n, v), 0.0), 3.0));' : ''}`,
});

// Det samme til løvet i leafy(). Hver del av skogen får sin egen grønnfarge, og det blir mørkere inne mellom stammene.
export const leafier = {
  uniforms: { ...land, uNoise: shared.uNoise },
  head: `uniform vec3 uWay, uSunny, uSoft; uniform sampler2D uNoise; ${LAND}`,
  sun: /* glsl */`
    vec4 land = landAt(w);
    float foot = w.y - land.r, mood = texture2D(uNoise, w.xz * 0.013 + w.y * 0.004).r;
    vSun *= fleck(uNoise, w, land.b * smoothstep(14.0, 4.0, foot) * 0.7);
    vec3 hue = mix(mix(vec3(0.5, 0.78, 0.62), vec3(0.95, 0.98, 0.72), smoothstep(0.36, 0.5, mood)), vec3(1.22, 1.06, 0.55), smoothstep(0.55, 0.68, mood));
    hue *= mix(mix(0.5, 0.82, land.g), 1.0, smoothstep(0.3, 9.0, foot));`,
};

// --- Speilet i lagunen ---

// Ett bilde av alt rundt lagunen, sett fra midten. Det tas en side om gangen, så ingen bilder i spillet blir tunge, og bare når lyset har skiftet.
const SEEN = 256;
export const mirror = { uMirror: { value: null }, uMirrorOn: { value: 0 }, uMirrorTint: { value: new THREE.Vector3(1, 1, 1) } };
const AT = new THREE.Vector3(LAGOON.x, 0.5, LAGOON.z);
const lit = () => { const { uSunny, uSoft, uLow } = air; return ['x', 'y', 'z'].map((k) => uSunny.value[k] * 0.3 + uSoft.value[k] + uLow.value[k] * 0.6 + 0.001); };

export const MIRROR = /* glsl */`
  uniform samplerCube uMirror; uniform float uMirrorOn; uniform vec3 uMirrorTint;
  // Bildet er tatt fra midten. Strålen følges ut til strandkanten, så trærne speiler seg der de står.
  vec3 mirrored(vec3 p, vec3 way) {
    const vec2 R = vec2(${(LAGOON.rx * 1.28).toFixed(2)}, ${(LAGOON.rz * 1.32).toFixed(2)});
    vec3 from = p - vec3(${AT.x.toFixed(2)}, ${AT.y.toFixed(2)}, ${AT.z.toFixed(2)});
    vec2 o = from.xz / R, d = way.xz / R;
    float a = max(dot(d, d), 1e-5), b = dot(o, d), t = (-b + sqrt(max(b * b - a * (dot(o, o) - 1.0), 0.0))) / a;
    return pow(textureCube(uMirror, from + way * min(t, 160.0)).rgb, vec3(2.2)) * uMirrorTint;
  }`;

export class Reflection {
  constructor(renderer, group, hidden) {
    Object.assign(this, { renderer, group, hidden, face: 0 });
    this.target = new THREE.WebGLCubeRenderTarget(SEEN, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
    this.camera = new THREE.CubeCamera(0.2, 200, this.target);
    this.camera.position.copy(AT);
    this.camera.coordinateSystem = renderer.coordinateSystem;
    this.camera.updateCoordinateSystem();
    this.camera.updateMatrixWorld(true);
    mirror.uMirror.value = this.target.texture;
    mirror.uMirrorOn.value = 0;
    this.was = lit();
  }

  // Lyset har skiftet, så bildet må tas på nytt.
  again() { this.face = 0; }

  update(delta) {
    const now = lit();
    if (this.face < 6) this.shoot(this.face++, now);
    else mirror.uMirrorOn.value = Math.min(1, mirror.uMirrorOn.value + delta * 1.5);
    mirror.uMirrorTint.value.set(...now.map((c, i) => Math.min(4, c / this.was[i])));
  }

  shoot(face, now) {
    const { renderer, group, hidden, target, camera } = this;
    if (face === 0) this.was = now;
    const seen = hidden.map((m) => m.visible);
    for (const m of hidden) m.visible = false;
    const [before, { enabled }] = [renderer.getRenderTarget(), renderer.xr];
    renderer.xr.enabled = false;
    target.texture.generateMipmaps = face === 5;
    renderer.setRenderTarget(target, face);
    renderer.clear();
    renderer.render(group, camera.children[face]);
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
    hidden.forEach((m, i) => { m.visible = seen[i]; });
  }

  dispose() { this.target.dispose(); if (mirror.uMirror.value === this.target.texture) { mirror.uMirror.value = null; mirror.uMirrorOn.value = 0; } }
}

// --- Fossen ---

// foot er der vannet lander. Lagunen bruker det til ringer og skum.
export const POOL = { x: FALLS.x, z: 18.4 };

// Vannet: tre lag i hverandre, trukket ut i tråder og dratt med av virvler. Det sprekker opp på vei ned og blir hvitt nederst.
export function cascade({ wide = 4.8, out = 3.1 } = {}) {
  const fall = FALLS.top + 0.2;
  const [position, uv, layer, normal, index] = [[], [], [], [], []];
  const [rows, cols] = [22, 10];
  for (let l = 0; l < 3; l++) {
    const base = position.length / 3;
    const across = [1, 0.8, 0.52][l];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const [s, t] = [(i / cols - 0.5) * 2, j / rows];
      const bulge = 0.35 * Math.sin(s * 5 + l * 2) * t + 0.16 * Math.sin(s * 11 + l) * t;
      position.push(FALLS.x + s * wide * 0.5 * across * (1 + 0.16 * t) + (l - 1) * 0.35 * t, FALLS.top + 0.08 - fall * t * t, 15.15 + (out + l * 0.22) * Math.sqrt(t) * (1.02 - s * s * 0.28) + bulge * 0.6);
      uv.push(i / cols, t);
      layer.push(l);
      const n = new THREE.Vector3(s * 0.45, 0.25 * (1 - t), 1).normalize();
      normal.push(n.x, n.y, n.z);
      if (i && j) { const k = base + j * (cols + 1) + i; index.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('layer', new THREE.Float32BufferAttribute(layer, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uNoise: shared.uNoise }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'attribute float layer; varying vec2 vUv; varying vec3 vP, vN; varying float vLayer; void main() { vUv = uv; vP = position; vN = normal; vLayer = layer; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vP, vN; varying float vLayer;
      ${DUSTY}
      ${SHADE}
      void main() {
        float t = vUv.y, x = (vUv.x - 0.5) * (1.0 - 0.24 * vLayer), run = sqrt(t + 0.02) * 1.9, go = uTime * (0.62 + 0.09 * vLayer);
        // Virvlene drar trådene til siden, mer og mer nedover.
        vec2 pull = (texture2D(uNoise, vec2(x * 0.7 + vLayer * 0.3, run * 0.4 - go * 0.5)).rg - 0.5) * (0.05 + 0.24 * t);
        float broad = texture2D(uNoise, vec2(x * 0.95 + pull.x + vLayer * 0.37, run * 0.22 - go * 0.55)).r;
        float thread = texture2D(uNoise, vec2(x * 3.6 + pull.x * 2.0 + vLayer * 0.71, run * 0.34 + pull.y - go * 0.8)).g;
        float spray = texture2D(uNoise, vec2(x * 6.0 + pull.x * 3.0, run * 2.6 + pull.y - go * 2.3)).r;
        float body = broad * 0.5 + thread * 0.5;
        float edge = smoothstep(0.5, 0.36, abs(vUv.x - 0.5) + (thread - 0.5) * 0.26);
        float white = smoothstep(0.4, 0.62, body + 0.2 * t * t + 0.24 * (spray - 0.5));
        float hole = smoothstep(0.3 + 0.16 * t, 0.46 + 0.16 * t, body + 0.22 * (spray - 0.4) * t + 0.1 * smoothstep(0.1, 0.0, t));
        float open = mix(0.3, 1.0, reaches(vP + vec3(0.0, 0.4, 0.7), vec3(0.0)));
        vec3 to = normalize(vP - cameraPosition);
        vec3 light = uSoft * 1.75 + uSunny * open * (0.34 + 0.25 * max(dot(vN, uWay), 0.0) + 0.5 * pow(max(dot(to, uWay), 0.0), 4.0));
        vec3 c = mix(vec3(0.1, 0.3, 0.3), vec3(0.86, 0.94, 0.95), white) * light;
        c += uSunny * open * smoothstep(0.7, 0.85, spray * 0.6 + thread * 0.5) * 0.25;
        float a = edge * hole * (0.42 + 0.55 * white) * smoothstep(0.0, 0.02, t) * mix(1.0, 0.55, smoothstep(0.86, 1.0, t));
        gl_FragColor = vec4(tone(throughAir(c, vP)), a);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 5;
  return mesh;
}

// Disen der fossen lander: skyer som velter ut og løser seg opp, dråper som spretter, og en regnbue når sola står i ryggen din.
export function spray(clouds = 16, drops = 46) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const seeds = [];
  for (let i = 0; i < clouds + drops; i++) seeds.push(roll(i * 3.1 + 1), roll(i * 5.7 + 2), roll(i * 7.3 + 3), i < clouds ? 0 : 1);
  seeds.push(0, 0, 0, 2);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  g.instanceCount = clouds + drops + 1;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(POOL.x, 2.5, POOL.z + 1), 8);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uNoise: shared.uNoise }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime; uniform vec3 uWay; varying vec2 vAt; varying float vLife, vKind, vSeed; varying vec3 vP;
      void main() {
        vec3 foot = vec3(${POOL.x.toFixed(2)}, 0.0, ${POOL.z.toFixed(2)});
        vKind = seed.w; vSeed = seed.x; vAt = position.xy * 2.0;
        float size; vec3 at;
        if (seed.w < 0.5) {
          vLife = fract(uTime * (0.1 + 0.06 * seed.y) + seed.x);
          float a = seed.z * 6.2832;
          at = foot + vec3(cos(a) * 1.7 + (seed.x - 0.5) * 2.4, 0.35 + 1.5 * seed.y * vLife + 0.5 * vLife, sin(a) * 0.5 + 0.2 + 2.6 * vLife * (0.4 + seed.y));
          size = 1.1 + 2.5 * vLife;
        } else if (seed.w < 1.5) {
          vLife = fract(uTime * (0.75 + 0.5 * seed.y) + seed.x * 7.0);
          vec3 go = vec3((seed.x - 0.5) * 3.4, 2.1 + 2.3 * seed.z, 0.5 + 2.2 * seed.y);
          at = foot + vec3((fract(seed.z * 13.0) - 0.5) * 3.4, 0.05, 0.0) + go * vLife * 0.85 - vec3(0.0, 3.6 * vLife * vLife, 0.0);
          size = 0.05 + 0.05 * seed.y;
        } else { vLife = 0.5; at = foot + vec3(0.0, 0.2, 0.9); size = 1.0; }
        vec3 view = normalize(at - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
        vP = at + (right * position.x + up * position.y) * size;
        if (seed.w > 1.5) vP = foot + vec3(position.x * 9.0, position.y * 6.5 + 3.1, 1.4);
        float d = distance(at, cameraPosition);
        vLife = d > 46.0 ? -1.0 : vLife;
        gl_Position = vLife < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec2 vAt; varying float vLife, vKind, vSeed; varying vec3 vP;
      ${DUSTY}
      void main() {
        float r = length(vAt), a; vec3 c, to = normalize(vP - cameraPosition);
        if (vKind < 0.5) {
          vec2 q = vAt * 0.17 + vSeed * 9.0;
          float puff = texture2D(uNoise, q + vec2(0.0, uTime * 0.012)).r * 0.65 + texture2D(uNoise, q * 2.3 - uTime * 0.01).g * 0.35;
          a = smoothstep(1.0, 0.1, r) * smoothstep(0.3, 0.68, puff + 0.12 * (1.0 - r)) * smoothstep(0.0, 0.14, vLife) * smoothstep(1.0, 0.35, vLife) * 0.42 * smoothstep(0.6, 2.2, distance(vP, cameraPosition));
          c = vec3(0.86, 0.93, 0.94) * (uSoft * 1.7 + uSunny * (0.26 + 0.45 * pow(max(dot(to, uWay), 0.0), 3.0)));
        } else if (vKind < 1.5) {
          a = smoothstep(1.0, 0.2, r) * smoothstep(1.0, 0.6, vLife) * 0.8;
          c = vec3(0.95) * (uSoft * 2.0 + uSunny * 0.5);
        } else {
          // Regnbuen ligger 42 grader fra skyggen av hodet ditt, slik den gjør i virkeligheten, men lyser litt også når sola står feil.
          float turn = length(vAt * vec2(1.0, 0.92) + vec2(0.0, 0.75)), at = (turn - 1.02) / 0.2;
          c = clamp(vec3(1.5 - abs(at - 0.95) * 4.2, 1.35 - abs(at - 0.55) * 4.0, 1.5 - abs(at - 0.15) * 4.2), 0.0, 1.0);
          a = smoothstep(-0.05, 0.2, at) * smoothstep(1.15, 0.85, at) * smoothstep(-0.95, -0.4, vAt.y) * smoothstep(1.0, 0.7, abs(vAt.x)) * (0.5 + 0.5 * texture2D(uNoise, vAt * 0.2 + uTime * 0.02).r);
          a *= 0.27 * smoothstep(0.5, 1.8, uSunny.r) * smoothstep(2.0, 6.0, distance(vP, cameraPosition));
          c *= uSunny * 0.75;
        }
        if (a < 0.004) discard;
        gl_FragColor = vec4(tone(throughAir(c, vP)), a);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 7;
  return mesh;
}
