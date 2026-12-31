// Catwalken i den store butikken: en blank bro fra et forheng inne i jungelen og fram til scenen, med lysrigg, fotografer og romvesener på benkene.
// Tilskuerne er de samme som i arenaen. Hvem de er, avsløres i historien, så fram til du har kommet hjem ser du bare omrisset av dem bak blitsene.
// Alt er laget rundt null, der apen står, for en ape på en meter. Broen går mot minus z, og butikkrom.js flytter det hele på plass.
// Blitsene er myke, og det går alltid minst GAP sekunder mellom to, så det blir under tre i sekundet uansett hvor mange fotografer det er.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { SIX } from '../monstre/figur.js';
import { wasHome } from './lagret.js';
import { beams } from './lysramme.js';
import { Crowd, loadCrowd } from './publikum.js';
import { block } from './stoffer.js';
import { FONT } from './skilt.js';

export const LONG = 6;                  // så langt inne forhenget henger
const [HALF, DROP] = [0.6, 1];      // halve bredden på broen, og hvor langt ned det er til gulvet
const GAP = 0.5;                        // sekunder mellom to blitser, aldri mindre
const FADE = 0.42;                      // så lenge en blits dør ut
const RISE = 0.07;                      // og så lenge den vokser
const LAMPS = [0.1, -1.35, -2.8, -4.25, -5.5]; // der lyskasterne treffer broen
const [STEEL, FLOOR, DRAPE, GLOW, GLASS, SKIN] = [0, 1, 2, 3, 4, 5];
const V = (...a) => new THREE.Vector3(...a);
const luck = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const [at, to] = [V(), V()];

function part(g, colour, stuff) {
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count;
  const c = new THREE.Color(colour);
  const paint = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) paint.set([c.r, c.g, c.b, stuff], i * 4);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  out.setAttribute('paint', new THREE.BufferAttribute(paint, 4));
  return out;
}
const box = (w, h, d, x, y, z, colour, stuff = STEEL, r = 0.012) => part(block(w, h, d, r).translate(x, y, z), colour, stuff);
// Et rør mellom to punkter.
function tube(a, b, r, colour, stuff = STEEL, sides = 7) {
  const [p, q] = [V(...a), V(...b)];
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides, 1).rotateX(Math.PI / 2);
  return part(g.applyMatrix4(new THREE.Matrix4().lookAt(q, p, V(0.01, 1, 0.02)).setPosition(p.add(q).multiplyScalar(0.5))), colour, stuff);
}

// Et kamera på stativ. Det ser mot target, og svaret er formene og stedet blitsen sitter.
function camera([x, y, z], target, seed, television = false) {
  const parts = [];
  const big = television ? 1.7 : 1;
  const dark = television ? '#20262c' : '#15181c';
  parts.push(box(0.13 * big, 0.09 * big, 0.08 * big, 0, 0, 0, dark, STEEL, 0.012), box(0.05 * big, 0.03 * big, 0.06 * big, 0, 0.055 * big, 0, dark, STEEL, 0.008));
  const lens = (r0, r1, long, z0, colour, stuff = STEEL) => part(new THREE.CylinderGeometry(r1, r0, long, 14).rotateX(Math.PI / 2).translate(0, 0, z0), colour, stuff);
  parts.push(lens(0.032 * big, 0.034 * big, 0.07 * big, 0.07 * big, '#0c0e11'), lens(0.037 * big, 0.04 * big, 0.05 * big, 0.12 * big, '#1a1d21'), lens(0.041 * big, 0.041 * big, 0.008, 0.118 * big, '#c9a24a'), lens(0.033 * big, 0.033 * big, 0.004, 0.147 * big, '#3a6f9a', GLASS));
  if (television) parts.push(box(0.05, 0.12, 0.3, 0.13, 0.05, -0.06, dark), box(0.02, 0.02, 0.02, 0, 0.13, 0.05, '#ff3a22', GLOW, 0.004), box(0.17, 0.11, 0.015, -0.02, 0.06, -0.12, '#2f6675', GLOW, 0.004));
  else parts.push(box(0.075, 0.045, 0.045, 0, 0.115, 0.01, '#24282d', STEEL, 0.008), box(0.066, 0.034, 0.004, 0, 0.115, 0.035, '#b9c4c8', GLASS, 0.002));
  const way = new THREE.Matrix4().lookAt(V(...target), V(x, y, z), V(0, 1, 0)).setPosition(x, y, z);
  const all = parts.map((g) => g.applyMatrix4(way));
  // Stativet, med tre bein som spriker litt ulikt.
  const low = -DROP;
  all.push(tube([x, y - 0.05 * big, z], [x, y - 0.3, z], 0.014, '#2a2f34'));
  for (let i = 0; i < 3; i++) { const a = seed * 2 + (i / 3) * 2 * Math.PI; all.push(tube([x, y - 0.24, z], [x + 0.2 * big * Math.cos(a), low, z + 0.2 * big * Math.sin(a)], 0.01, '#1c2024')); }
  return { all, flash: television ? null : V(0, 0.115, 0.05).applyMatrix4(way) };
}

function build() {
  const parts = [];
  // Broen: blankt dekk med en messinglist, lysstriper langs kanten og mørke sider.
  parts.push(part(new THREE.PlaneGeometry(2 * HALF - 0.09, LONG, 2, 24).rotateX(-Math.PI / 2).translate(0, -0.004, -LONG / 2 - 0.2), '#11161c', FLOOR));
  parts.push(box(2 * HALF + 0.05, 0.1, 0.05, 0, -0.055, -0.2, '#171d24'), ...[-1, 1].map((s) => box(0.13, 0.014, 0.022, s * (HALF - 0.078), 0.001, -0.19, '#ffd89a', GLOW, 0.003)), box(2 * HALF - 0.02, DROP - 0.1, 0.03, 0, -0.1 - (DROP - 0.1) / 2, -0.21, '#0f151b'));
  for (const s of [-1, 1]) {
    parts.push(box(0.03, 0.016, LONG, s * (HALF - 0.055), 0, -LONG / 2 - 0.2, '#b98d3c', STEEL, 0.005));
    parts.push(box(0.022, 0.014, LONG - 0.1, s * (HALF - 0.018), 0.001, -LONG / 2 - 0.22, '#ffd89a', GLOW, 0.003));
    parts.push(box(0.05, 0.1, LONG, s * HALF, -0.055, -LONG / 2 - 0.2, '#171d24', STEEL, 0.012));
    parts.push(box(0.03, DROP - 0.1, LONG, s * (HALF - 0.03), -0.1 - (DROP - 0.1) / 2, -LONG / 2 - 0.2, '#0f151b', STEEL, 0.004));
    for (let i = 0; i < 9; i++) parts.push(box(0.016, DROP - 0.14, 0.03, s * (HALF - 0.008), -0.1 - (DROP - 0.1) / 2, -0.75 - i * 0.65, '#2b333b', STEEL, 0.004));
    parts.push(box(0.012, 0.012, LONG, s * (HALF + 0.002), -DROP + 0.03, -LONG / 2 - 0.2, '#2fc4dd', GLOW, 0.003));
  }
  // Scenen forrest er en rund ende på broen, med ribber ned til gulvet.
  parts.push(part(new THREE.CylinderGeometry(0.45, 0.45, DROP - 0.07, 48, 1, true).translate(0, -0.07 - (DROP - 0.07) / 2, 0), '#0f151b', STEEL));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; parts.push(part(block(0.02, DROP - 0.12, 0.03, 0.005).rotateY(a).translate(0.455 * Math.sin(a), -0.07 - (DROP - 0.07) / 2, 0.455 * Math.cos(a)), '#2b333b', STEEL)); }
  parts.push(part(new THREE.TorusGeometry(0.46, 0.008, 5, 48).rotateX(Math.PI / 2).translate(0, -DROP + 0.03, 0), '#2fc4dd', GLOW));
  // Gulvet rundt, så ingen sitter i løse lufta.
  parts.push(part(new THREE.PlaneGeometry(9, LONG + 3.4, 1, 1).rotateX(-Math.PI / 2).translate(0, -DROP, -LONG / 2 + 0.7), '#0b1216', FLOOR));
  // Portalen innerst: to søyler, en bjelke og et tungt forheng som er delt på midten.
  const back = -LONG - 0.12;
  for (const s of [-1, 1]) {
    parts.push(box(0.26, 2.76 + DROP, 0.26, s * 0.98, 1.38 - DROP / 2, back, '#171d24', STEEL, 0.03), box(0.03, 2.5, 0.02, s * 0.84, 1.24, back + 0.13, '#ffd89a', GLOW, 0.005), box(0.05, 2.62, 0.03, s * 0.9, 1.24, back + 0.13, '#b98d3c', STEEL, 0.008));
    parts.push(box(1.5, 2.1 + DROP, 0.08, s * 1.86, 1.05 - DROP / 2, back - 0.05, '#0e1419', STEEL, 0.02));
    for (let i = 0; i < 5; i++) parts.push(box(0.05, 2.0 + DROP, 0.05, s * (1.25 + i * 0.3), 1.03 - DROP / 2, back + 0.01, '#1d252d', STEEL, 0.012));
    const cloth = new THREE.PlaneGeometry(0.84, 2.56, 60, 12);
    const { position: p } = cloth.attributes;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = [p.getX(i) / 0.84 + 0.5, p.getY(i) / 2.56 + 0.5]; // x er 0 på midten av åpningen
      const slack = 0.16 * (1 - Math.abs(y - 0.35)) * (1 - x);
      p.setX(i, s * (0.02 + x * 0.82 + slack * 0.35));
      p.setZ(i, 0.05 * Math.sin(x * 46 + 1.2 * Math.sin(y * 3)) * (0.5 + 0.5 * (1 - y)) - 0.02);
    }
    if (s < 0) for (let i = 0; i < cloth.index.count; i += 3) { const b = cloth.index.getX(i + 1); cloth.index.setX(i + 1, cloth.index.getX(i + 2)); cloth.index.setX(i + 2, b); }
    cloth.computeVertexNormals();
    parts.push(part(cloth.translate(0, 1.28, back), '#5a1226', DRAPE));
  }
  parts.push(box(1.8, 2.7, 0.03, 0, 1.3, back - 1.4, '#05070a'), box(0.04, 2.7, 1.4, -0.87, 1.3, back - 0.7, '#05070a'), box(0.04, 2.7, 1.4, 0.87, 1.3, back - 0.7, '#05070a'), box(1.8, 0.04, 1.4, 0, 2.5, back - 0.7, '#05070a'), box(1.8, 0.04, 1.4, 0, -0.03, back - 0.7, '#05070a'), box(1.72, DROP, 0.06, 0, -DROP / 2 - 0.01, back + 0.05, '#0f151b'));
  parts.push(box(2.3, 0.3, 0.3, 0, 2.62, back, '#171d24', STEEL, 0.03), box(1.72, 0.03, 0.02, 0, 2.46, back + 0.15, '#ffd89a', GLOW, 0.005));
  // Riggen: to fagverk langs broen, og lyskasterne som henger i dem.
  const high = 2.72;
  for (const s of [-1, 1]) {
    const x = s * 1.02;
    for (const [dx, dy] of [[-0.06, 0], [0.06, 0], [0, 0.1]]) parts.push(tube([x + dx, high + dy, 0.9], [x + dx, high + dy, back], 0.013, '#3a434b'));
    for (let i = 0; i < 22; i++) { const [a, b] = [0.9 - i * 0.32, 0.9 - (i + 0.5) * 0.32]; for (const e of [-0.06, 0.06]) parts.push(tube([x + e, high, a], [x, high + 0.1, b], 0.006, '#4a545c', STEEL, 4), tube([x, high + 0.1, b], [x + e, high, a - 0.32], 0.006, '#4a545c', STEEL, 4)); }
    LAMPS.forEach((z, i) => {
      const lamp = [new THREE.CylinderGeometry(0.075, 0.055, 0.2, 14)];
      const aim = new THREE.Matrix4().makeRotationZ(-s * 0.36).setPosition(x - s * 0.02, high - 0.16, z + 0.2);
      parts.push(...lamp.map((g) => part(g.rotateX(Math.PI).applyMatrix4(aim), '#1b2127', STEEL)));
      parts.push(part(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 14).translate(0, -0.102, 0).applyMatrix4(aim), i % 2 ? '#bfeaff' : '#ffe6b8', GLOW));
      for (const e of [-1, 1]) parts.push(part(block(0.012, 0.16, 0.13, 0.004).rotateZ(e * 0.5).translate(e * 0.1, -0.15, 0).applyMatrix4(aim), '#101418', STEEL));
      parts.push(tube([x, high, z + 0.2], [x - s * 0.02, high - 0.1, z + 0.2], 0.012, '#2a3036'));
    });
  }
  // Lampen over scenen forrest, i et rør på tvers.
  parts.push(tube([-1.08, high + 0.02, -0.02], [1.08, high + 0.02, -0.02], 0.016, '#3a434b'), tube([-1.08, high + 0.1, -0.02], [1.08, high + 0.1, -0.02], 0.012, '#3a434b'));
  parts.push(part(new THREE.CylinderGeometry(0.1, 0.17, 0.3, 24, 1, true).translate(0, 2.22, 0), '#1b2127', STEEL), part(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24).translate(0, 2.37, 0), '#1b2127', STEEL), part(new THREE.CircleGeometry(0.15, 24).rotateX(Math.PI / 2).translate(0, 2.12, 0), '#fff0cc', GLOW), tube([0, 2.36, 0], [0, high, -0.01], 0.02, '#2a3036'));
  // Pressen: på begge sider av scenen og et stykke innover.
  const flashes = [];
  const lens = (x, z, y = 0.3) => { const { all, flash } = camera([x, y, z], [0, 0.62, Math.min(0, z + 0.25) * 0.9], x * 7 + z * 3); parts.push(...all); flashes.push(flash); };
  for (const [x, z, y] of PRESS) lens(x, z, y);
  parts.push(...camera([-1.75, 0.42, -0.3], [0, 0.6, -0.2], 2, true).all);
  return { geometry: mergeGeometries(parts), flashes };
}

// Der fotografene sitter: bortover, innover og hvor høyt kameraet står.
const PRESS = [[1.0, -0.18, 0.02], [1.42, -0.5, 0.12], [-0.98, -0.26, 0], [-1.4, -0.62, 0.12], [0.84, -1.0, -0.02], [-0.84, -1.12, 0], [0.84, -2.4, 0.02], [-0.84, -2.55, 0], [0.84, -3.9, 0]];

function people() {
  const all = [];
  const seat = (x, z, turn, size, stand = 0) => all.push({ x, z, turn, size, stand, kind: Math.floor(luck(all.length + 3) * 4) % 4, roll: luck(all.length + 40) });
  for (const [x, z] of PRESS) { const s = Math.sign(x); seat(x + s * 0.3, z + 0.12, Math.atan2(-(x + s * 0.3), -(z + 0.12) + Math.min(0, z)), 0.72); }
  for (const s of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const [x, z] = [s * (1.02 + 0.55 * row + 0.1 * luck(i + row * 20)), -0.95 - i * 0.55 - 0.25 * row];
    if (!row && PRESS.some(([px, pz]) => Math.sign(px) === s && Math.abs(pz + 0.12 - z) < 0.4)) continue;
    seat(x, z, -s * (Math.PI / 2 - 0.35), 0.66 + 0.1 * luck(i * 3 + row));
  }
  return all;
}

const NOISE = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }';

function material(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 paint; varying vec3 vP, vN, vEye; varying vec4 vPaint; uniform vec3 uEye; uniform float uOpen;
      void main() { vec3 p = position; if (paint.a > 1.5 && paint.a < 2.5) p.x = sign(p.x) * (0.85 - (0.85 - abs(p.x)) * (1.0 - 0.68 * uOpen * (0.55 + 0.45 * smoothstep(2.4, 0.4, p.y)))); vP = position; vN = normal; vPaint = paint; vEye = uEye - p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec3 vP, vN, vEye; varying vec4 vPaint;
      uniform float uPower, uShow, uTime; uniform vec4 uPop; uniform vec3 uFeet[3]; uniform vec3 uHue[3];
      ${NOISE}
      float pool(float z, float at, float wide) { float d = (z - at) / wide; return exp(-d * d); }
      void main() {
        float stuff = vPaint.a;
        vec3 base = vPaint.rgb, n = normalize(vN), e = normalize(vEye);
        if (!gl_FrontFacing) n = -n;
        if (stuff > 2.5 && stuff < 3.5) { gl_FragColor = vec4(base * (0.55 + 0.6 * uPower), 1.0); 
          #include <colorspace_fragment>
          return; }
        // Lyset fra riggen treffer broen i pøler, og det forreste er sterkest.
        float along = 1.2 * pool(vP.z, 0.1, 0.75) + (0.45 + 0.4 * uShow) * (pool(vP.z, -1.35, 0.55) + pool(vP.z, -2.8, 0.55) + pool(vP.z, -4.25, 0.55) + pool(vP.z, -5.5, 0.6));
        float wide = exp(-pow(abs(vP.x) / 0.85, 2.0) * 1.4);
        float up = n.y * 0.5 + 0.5;
        vec3 warm = vec3(1.0, 0.84, 0.6) * along * wide * uPower;
        vec3 light = warm * (0.25 + 0.75 * max(n.y, 0.0)) + vec3(0.05, 0.10, 0.12) * (0.35 + 0.65 * up);
        // Lysstripene langs kanten skinner oppover og utover.
        float strip = exp(-abs(abs(vP.x) - ${HALF.toFixed(2)}) * 7.0) * exp(-abs(vP.y) * 5.0) * step(vP.z, 0.1);
        light += vec3(1.0, 0.72, 0.4) * strip * 0.35;
        vec3 flash = uPop.xyz - vP; float far2 = dot(flash, flash);
        light += vec3(0.75, 0.88, 1.0) * uPop.w * 0.5 * (0.3 + 0.7 * max(dot(n, normalize(flash)), 0.0)) / (1.0 + 2.5 * far2);
        vec3 c = base * light;
        vec3 r = reflect(-e, n);
        if (stuff < 0.5) { // lakkert stål med riper og en lys kant
          float worn = noise(vP.zy * 24.0 + vP.x * 9.0);
          c *= 0.75 + 0.5 * worn;
          vec3 l = normalize(vec3(-0.35 * sign(vP.x + 0.001), 1.0, 0.25));
          float shine = pow(max(dot(r, l), 0.0), 22.0);
          c += (base * 2.0 + 0.05) * warm * shine * 1.3 + (base + 0.02) * vec3(0.25, 0.6, 0.75) * pow(1.0 - max(dot(n, e), 0.0), 4.0) * 0.8;
        } else if (stuff < 1.5) { // blank lakk: striper, portal og lamper speiler seg, uskarpere jo lenger bort
          float deck = step(-0.1, vP.y);
          if (deck < 0.5 && length((vP.xz + vec2(0.0, 2.6)) / vec2(1.0, 1.25)) > 2.7 + 1.1 * noise(vP.xz * 2.6) + 0.3 * noise(vP.xz * 11.0)) discard; // gulvet slutter ujevnt inn i jungelen
          float grain = noise(vP.xz * vec2(7.0, 3.0)) * 0.6 + noise(vP.xz * vec2(60.0, 9.0)) * 0.4;
          float gloss = mix(0.25, 1.0, deck) * (0.75 + 0.5 * grain);
          // Der strålen fra øyet treffer portalen etter å ha sprettet i dekket.
          float t = (${(-LONG).toFixed(1)} - vP.z) / min(r.z, -0.02);
          vec2 hit = vP.xy + r.xy * t;
          float soft = 0.03 + 0.035 * t;
          float frame = exp(-pow((abs(hit.x) - 0.84) / soft, 2.0)) * smoothstep(2.6, 2.4, hit.y) + exp(-pow((hit.y - 2.46) / soft, 2.0)) * smoothstep(0.92, 0.8, abs(hit.x));
          vec3 mirror = vec3(1.0, 0.8, 0.5) * frame * 0.42 / (1.0 + 0.12 * t) + vec3(0.30, 0.05, 0.09) * smoothstep(0.86, 0.7, abs(hit.x)) * smoothstep(2.5, 1.2, hit.y) * 0.22;
          // Lampene over broen gir lange, varme gjenskinn.
          float t2 = 2.55 / max(r.y, 0.05);
          vec3 roof = vP + r * t2;
          float lamps = 0.0;
          ${LAMPS.map((z) => `lamps += exp(-pow((roof.z - ${(z + 0.2).toFixed(2)}) / 0.34, 2.0));`).join(' ')}
          lamps *= exp(-pow((abs(roof.x) - 1.0) / 0.3, 2.0));
          mirror += vec3(1.0, 0.86, 0.62) * lamps * 0.5 * uPower;
          float fres = 0.12 + 0.88 * pow(1.0 - max(dot(n, e), 0.0), 3.0);
          c = c * (0.8 + 0.4 * grain) + mirror * gloss * fres;
          c += vec3(0.5, 0.62, 0.75) * uPop.w * gloss * pow(max(dot(r, normalize(flash)), 0.0), 40.0) * 0.4;
          if (deck > 0.5) {
            // Skyggen og det svake speilbildet av dem som går der.
            for (int i = 0; i < 3; i++) if (uFeet[i].z > 0.0) {
              vec2 d = (vP.xz - uFeet[i].xy) / vec2(0.3, 0.26);
              float shade = exp(-dot(d, d));
              vec2 m = (vP.xz - uFeet[i].xy - vec2(0.0, 0.42)) / vec2(0.2, 0.34);
              c = c * (1.0 - 0.75 * shade * uFeet[i].z) + uHue[i] * exp(-dot(m, m)) * 0.11 * uFeet[i].z * gloss * uPower;
            }
            float seam = smoothstep(0.006, 0.0, abs(fract(vP.z / 0.9 + 0.5) - 0.5) * 0.9);
            c *= 1.0 - 0.6 * seam;
          }
          else c *= smoothstep(3.6, 1.2, abs(vP.x)) * smoothstep(2.4, 0.8, vP.z);
        } else if (stuff < 2.5) { // fløyel: mørk der den vender mot deg, lys i kanten av hver fold
          float rim = pow(1.0 - abs(dot(n, e)), 2.0);
          float nap = noise(vP.xy * vec2(70.0, 26.0));
          float side = smoothstep(0.1, 0.84, abs(vP.x));
          vec3 lamp = vec3(1.0, 0.7, 0.42) * (0.25 + 0.75 * side) * 0.55 + vec3(1.0, 0.86, 0.62) * smoothstep(1.2, 2.5, vP.y) * 0.45;
          c = base * (0.12 + 0.55 * max(n.z, 0.0) * 0.5 + 0.9 * rim) * lamp * (0.7 + 0.5 * nap) * (0.55 + 0.65 * uPower) * 1.6;
          c *= 1.0 - 0.75 * exp(-abs(vP.x) * 26.0);
          c *= 0.35 + 0.65 * smoothstep(-0.05, 0.5, vP.y);
        } else { // glass i linser og blitser
          c = base * 0.06 + base * pow(max(dot(r, normalize(vec3(-vP.x, 1.6, 0.1 - vP.z))), 0.0), 9.0) * 1.2 * uPower;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Skiltet over forhenget, og ON AIR ved siden av.
function signs() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 128 });
  const pen = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const draw = () => {
    pen.clearRect(0, 0, 1024, 128);
    Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', font: FONT.replace('{}', 92), lineJoin: 'round' });
    pen.save();
    Object.assign(pen, { shadowColor: '#ffb84a', shadowBlur: 26, fillStyle: '#fff0c8' });
    pen.letterSpacing = '14px';
    pen.fillText('CATWALK', 400, 68);
    pen.restore();
    pen.save();
    Object.assign(pen, { shadowColor: '#ff4a2c', shadowBlur: 18, strokeStyle: '#ff7a5c', lineWidth: 5, fillStyle: '#ffd2c4', font: FONT.replace('{}', 50) });
    pen.beginPath(); pen.roundRect(800, 30, 204, 72, 14); pen.stroke();
    pen.fillText('ON AIR', 902, 68);
    pen.restore();
    map.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.215), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  mesh.position.set(0.02, 2.625, -LONG + 0.045);
  return mesh;
}

export class Catwalk {
  constructor(root, scene) {
    this.known = wasHome();
    this.group = new THREE.Group();
    root.add(this.group);
    this.uniforms = { uPower: { value: 0 }, uShow: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 }, uEye: { value: V() }, uPop: { value: new THREE.Vector4() }, uFeet: { value: [V(), V(), V()] }, uHue: { value: [V(), V(), V()] } };
    const { geometry, flashes } = build();
    this.flashes = flashes;
    this.set = new THREE.Mesh(geometry, material(this.uniforms));
    this.set.frustumCulled = false;
    const cones = LAMPS.flatMap((z, i) => (i ? [1, -1] : []).map((s) => {
      const g = new THREE.CylinderGeometry(0.06, 0.4, 2.62, 24, 1, true);
      const tint = i % 2 ? [0.1, 0.17, 0.2] : [0.24, 0.19, 0.11];
      g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tint).flat(), 3));
      return g.translate(0, -1.31, 0).rotateZ(-s * 0.36).translate(s * 0.96, 2.5, z + 0.2);
    }));
    this.cones = beams(cones);
    this.sign = signs();
    this.pop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { uPop: this.uniforms.uPop }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * 0.95; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec4 uPop; varying vec2 vAt; void main() { float d = length(vAt); float k = exp(-d * d * 22.0) + 0.3 * exp(-d * d * 5.0) + 0.35 * exp(-abs(vAt.y) * 40.0) * exp(-abs(vAt.x) * 4.0); gl_FragColor = vec4(vec3(0.8, 0.92, 1.0) * k * uPop.w * smoothstep(1.0, 0.7, d), 1.0); }',
    }));
    Object.assign(this.pop, { visible: false, renderOrder: 4, frustumCulled: false });
    this.group.add(this.set, this.cones, this.sign, this.pop);
    this.since = 9;                   // sekunder siden sist blits
    this.queue = 0;                   // blitser som venter
    this.next = 2;
    this.age = 9;
    this.guests = people();
    this.scene = scene;
    loadCrowd().then((shapes) => {
      if (this.gone) return;
      this.crowd = new Crowd(shapes, this.guests.map(({ turn, stand, size, kind, roll }) => ({ place: [0, 0, 0, roll], turn, stand, size, kind, fire: [0, 1, 0, 1] })), { most: 8 });
      this.crowd.material.uniforms.uHide.value = this.known ? 0 : 1;
      this.crowd.material.uniforms.uSeated.value = 1; // ellers står de fremste i veien for apen
      scene.add(this.crowd.group);
      this.seat();
    }).catch((error) => console.error(error)); // da er benkene tomme
  }

  // Setter tilskuerne der rommet står nå.
  seat() {
    if (!this.crowd) return;
    const { group } = this;
    group.updateWorldMatrix(true, false);
    const size = group.matrixWorld.getMaxScaleOnAxis();
    const turn = Math.atan2(group.matrixWorld.elements[8], group.matrixWorld.elements[10]);
    const all = this.crowd.flocks.flatMap((f) => f.members);
    const inOrder = [0, 1, 2, 3].flatMap((k) => this.guests.filter((g) => g.kind === k));
    all.forEach((p, i) => {
      const g = inOrder[i];
      at.set(g.x, -DROP + 0.66 * g.size, g.z).applyMatrix4(group.matrixWorld);
      p.place = [at.x, at.y, at.z, g.roll];
      p.turn = g.turn + turn;
      p.size = g.size * size;
      to.set(-g.x, 1.1, -0.2).normalize().transformDirection(group.matrixWorld);
      p.fire = [to.x, to.y, to.z, 0.26 * Math.exp(-Math.abs(g.x) * 0.5) + 0.05];
    });
    this.crowd.at.set(Infinity, 0, 0);
  }

  // many blitser, én om gangen.
  shoot(many = 1) { this.queue = Math.min(3, this.queue + many); }

  // feet er dem som går på broen: [{ x, z, much, hue }]. eye er øyet, i verden.
  update(delta, eye, { power = 1, show = 0, feet = [], open = 0, cheer = false, busy = false, quiet = false } = {}) {
    const { uniforms, group } = this;
    uniforms.uTime.value += delta;
    uniforms.uPower.value = power;
    uniforms.uShow.value += (show - uniforms.uShow.value) * Math.min(1, delta * 3);
    uniforms.uOpen.value = open;
    group.worldToLocal(uniforms.uEye.value.copy(eye));
    for (let i = 0; i < 3; i++) { const f = feet[i]; uniforms.uFeet.value[i].set(f?.x ?? 0, f?.z ?? 0, f?.much ?? 0); if (f?.hue) uniforms.uHue.value[i].copy(f.hue); }
    this.cones.material.uniforms.uPower.value = power * (0.35 + 0.65 * uniforms.uShow.value);
    this.cones.material.uniforms.uTime.value = uniforms.uTime.value;
    this.since += delta;
    this.age += delta;
    if (quiet) this.queue = 0; else if ((this.next -= delta) <= 0) { this.queue = Math.max(this.queue, 1); this.next = busy ? 0.8 + 1.4 * Math.random() : 4 + 5 * Math.random(); }
    if (this.queue && this.since >= GAP) {
      this.queue--;
      [this.since, this.age] = [0, 0];
      const near = this.flashes.length;
      this.last = ((this.last ?? 0) + 1 + Math.floor(Math.random() * (near - 1))) % near; // aldri den samme to ganger
      const p = this.flashes[this.last];
      uniforms.uPop.value.set(p.x, p.y, p.z, 0);
      this.pop.position.copy(p);
    }
    const { age } = this;
    uniforms.uPop.value.w = age < RISE ? age / RISE : Math.max(0, 1 - (age - RISE) / FADE) ** 2;
    this.pop.visible = uniforms.uPop.value.w > 0.01;
    this.crowd?.update(delta, cheer, false, eye);
  }

  // Et lite skjær fra blitsen på en figur, etter at limelight() har satt lyset.
  lit(figure) {
    const { w } = this.uniforms.uPop.value;
    if (w < 0.01) return;
    at.copy(this.pop.position).applyMatrix4(this.group.matrixWorld).sub(figure.root.getWorldPosition(to)).normalize();
    SIX.forEach((n, i) => { const k = 0.42 * w * Math.max(0, n[0] * at.x + n[1] * at.y + n[2] * at.z); figure.uniforms.uSix.value[i].add(to.set(0.85 * k, 0.95 * k, k)); });
  }

  dispose() {
    this.gone = true;
    this.group.removeFromParent();
    this.sign.material.map.dispose();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    if (!this.crowd) return;
    this.crowd.group.removeFromParent();
    for (const { near, far } of this.crowd.flocks) { near.geometry.dispose(); far.geometry.dispose(); }
    this.crowd.material.dispose();
  }
}
