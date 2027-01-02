// De store tingene du ser fra lang avstand: vulkanen bak øya, lavafossene i smelteverket, det strandede romskipet på månen,
// pariserhjulet og alt som gror i ruinbyen, og vindmøllene med blomsterjordene på gresset. Ingen av dem er til å gå på eller støte mot.
import * as THREE from 'three';
import * as look from './flater.js';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { leaf } from './tretopp.js';
import { rollB as roll } from './smaatt.js';

const FULL = Math.PI * 2;

// En stein med skarpe brudd og runde flater, så den ikke ser ut som en terning. seed gir formen. 180 trekanter.
export function crag(seed = 0, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail), { position: p, uv, normal: n } = g.attributes;
  const v = new THREE.Vector3(), cuts = Array.from({ length: 9 }, (_, i) => [new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * roll(seed + i * 2.3)), FULL * roll(seed * 1.7 + i * 5.1)), 0.56 + 0.24 * roll(seed + i * 7.9)]);
  const soft = new Map(), key = () => v.toArray().map((c) => Math.round(c * 400)).join();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let far = 1 + 0.09 * Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 3.7 + 1) * Math.sin(v.z * 4.6 + 2);
    for (const [way, off] of cuts) { const d = v.dot(way); if (d > off) far = Math.min(far, off / d + 0.03 * (d - off)); } // biten som er slått av
    v.multiplyScalar(far); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = key(); soft.set(k, (soft.get(k) ?? new THREE.Vector3()).add(new THREE.Vector3().fromBufferAttribute(n, i))); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const round = soft.get(key()).clone().normalize(), [ax, ay, az] = round.toArray().map(Math.abs);
    n.setXYZ(i, ...round.multiplyScalar(0.6).addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), 0.4).normalize());
    if (ay > ax && ay > az) uv.setXY(i, v.x * 1.4, v.z * 1.4); else uv.setXY(i, (ax > az ? v.z : v.x) * 1.4, v.y * 1.4);
  }
  return g;
}

// --- Øya: vulkanen på den andre siden av sundet ---
// Den ligger lenger ute enn brillene tegner, så dybden settes helt bakerst. Røyken er en flate i samme form.
const PEAK = { x: 98, z: -205, high: 66, foot: 128, rim: 13 };
export function volcano() {
  const position = [], kind = [], index = [];
  const [around, up] = [84, 22];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const [t, a] = [j / up, (i / around) * FULL];
    const ridge = Math.sin(a * 9 + 1.3 * Math.sin(a * 3)) * 0.5 + Math.sin(a * 17 + 2) * 0.3 + (roll((i % around) * 3 + j * 91) - 0.5) * 0.5;
    const r = PEAK.rim + (PEAK.foot - PEAK.rim) * (1 - t) ** 1.75 + ridge * 5.5 * Math.sin(Math.PI * Math.min(1, t + 0.12)) ** 0.7;
    const lip = t > 0.95 ? 3.5 * Math.sin(a * 2 + 0.6) + 1.6 * Math.sin(a * 5) : 0; // kanten på krateret er brutt ned på den ene siden
    position.push(PEAK.x + Math.sin(a) * r, PEAK.high * t + lip - 3, PEAK.z + Math.cos(a) * r);
    kind.push(0, a, t);
    if (j < up && i < around) { const k = j * (around + 1) + i; index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); }
  }
  // Røyken stiger, blir bredere og driver mot øst.
  const first = position.length / 3;
  const [wide, tall] = [8, 16];
  for (let j = 0; j <= tall; j++) for (let i = 0; i <= wide; i++) {
    const [t, s] = [j / tall, i / wide - 0.5];
    position.push(PEAK.x + 62 * t ** 1.6 + s * (PEAK.rim * 2.2 + 96 * t ** 0.9), PEAK.high - 7 + 104 * t, PEAK.z + 4);
    kind.push(1, s * 2, t);
    if (j < tall && i < wide) { const k = first + j * (wide + 1) + i; index.push(k, k + 1, k + wide + 1, k + 1, k + wide + 2, k + wide + 1); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)).setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 kind; varying vec3 vP, vN, vKind;
      void main() { vP = position; vN = normal; vKind = kind; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP, vN, vKind;
      ${DUSTY}
      void main() {
        if (vKind.x < 0.5 && !gl_FrontFacing) discard; // baksiden av fjellet
        vec3 way = normalize(vP - cameraPosition), sky_ = clearAir(way);
        float beat = 0.85 + 0.15 * sin(uTime * 0.7);
        if (vKind.x > 0.5) {
          float t = vKind.z, s = vKind.y;
          float a = texture2D(uNoise, vec2(s * 0.3 + 0.1, t * 0.75 - uTime * 0.012)).r, b = texture2D(uNoise, vec2(s * 0.8 + 0.5 - uTime * 0.004, t * 1.9 - uTime * 0.021)).g;
          float body = smoothstep(1.0, 0.25, abs(s) + 0.9 * (0.5 - a)) * smoothstep(0.16, 0.5, a * 0.6 + b * 0.4 + 0.25 * (1.0 - t));
          vec3 smoke = mix(sky_ * 0.55 + vec3(0.03, 0.026, 0.03), sky_ * 1.5 + vec3(0.05, 0.045, 0.045), b);
          smoke += vec3(0.42, 0.075, 0.015) * exp(-t * 7.0) * (0.35 + 0.9 * b) * beat; // lyset nede fra krateret
          gl_FragColor = vec4(tone(smoke), body * smoothstep(1.0, 0.55, t) * 0.92);
        } else {
          float t = vKind.z, turn = vKind.y;
          vec3 n = normalize(vN);
          float grain = texture2D(uNoise, vec2(turn * 1.7, t * 2.1)).r * 0.6 + texture2D(uNoise, vec2(turn * 5.1, t * 6.0)).g * 0.4;
          vec3 c = vec3(0.3, 0.27, 0.29) * (0.35 + 1.1 * grain) * (uSoft * 0.8 + uSunny * max(dot(n, uWay), 0.0));
          // Lavaen renner i bekker fra kanten. De deler seg, og er lysest øverst.
          float heat = 0.0;
          for (int i = 0; i < 4; i++) {
            float k = float(i), a_ = -1.28 + k * 0.47 + 0.09 * sin(t * 13.0 + k * 2.4) + 0.05 * sin(t * 29.0 + k) ;
            float to_ = abs(mod(turn - a_ + 3.14159, 6.28318) - 3.14159) * (0.25 + 2.4 * (1.0 - t)), end_ = 0.18 + 0.42 * fract(k * 0.618 + 0.2);
            heat += (smoothstep(0.05, 0.012, to_) + 0.3 * exp(-to_ * 13.0)) * smoothstep(end_, end_ + 0.3, t);
          }
          float run = texture2D(uNoise, vec2(turn * 4.0, t * 3.0 + uTime * 0.012)).r;
          heat = min(heat, 1.4) * (0.55 + 0.9 * run) + smoothstep(0.94, 1.0, t) * 1.2;
          c = mix(c, sky_, 0.34 + 0.3 * smoothstep(0.35, 0.0, t)); // det er langt dit, og nederst ligger disen
          c += (vec3(0.5, 0.06, 0.008) * heat + vec3(0.3, 0.12, 0.02) * heat * heat * 0.5) * beat;
          gl_FragColor = vec4(tone(c), 1.0);
        }
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // før sjøen
  return mesh;
}

// --- Smelteverket: lavafossene ---
// Hver er [x, y, z, retning, bredde, hvor langt ut den kaster seg, fallhøyde].
export function lavafalls(list) {
  const position = [], flow = [], index = [];
  const [rows, cols] = [16, 6];
  for (const [n, [x, y, z, turn, wide, out, fall]] of list.entries()) for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const [s, t] = [i / cols - 0.5, j / rows];
    const [a, o] = [s * wide * (1 + 0.3 * t), out * Math.sqrt(t) * (1.15 - s * s * 1.6)];
    position.push(x + Math.cos(turn) * a + Math.sin(turn) * o, y - t * t * fall, z - Math.sin(turn) * a + Math.cos(turn) * o);
    flow.push(s * wide, t * fall, (s + 0.5), n * 0.37);
    if (j < rows && i < cols) { const k = position.length / 3 - 1; index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('flow', new THREE.Float32BufferAttribute(flow, 4)).setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 flow; varying vec4 vFlow; varying vec3 vP; void main() { vP = position; vFlow = flow; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec4 vFlow; varying vec3 vP;
      ${DUSTY}
      void main() {
        float a = texture2D(uNoise, vec2(vFlow.x * 0.16 + vFlow.w, vFlow.y * 0.045 - uTime * 0.17)).r, b = texture2D(uNoise, vec2(vFlow.x * 0.47 + vFlow.w, vFlow.y * 0.1 - uTime * 0.29)).g;
        float edge = smoothstep(0.0, 0.2, vFlow.z) * smoothstep(1.0, 0.8, vFlow.z);
        if (edge < 0.85 * b - 0.12) discard;
        float heat = smoothstep(0.2, 0.78, a * 0.5 + b * 0.5 + 0.1 * exp(-vP.y * 0.5)) * (0.55 + 0.45 * edge);
        vec3 c = mix(vec3(0.16, 0.018, 0.006), vec3(1.0, 0.17, 0.015), smoothstep(0.0, 0.42, heat)); c = mix(c, vec3(1.35, 0.36, 0.04), smoothstep(0.42, 0.82, heat)); c = mix(c, vec3(2.0, 0.95, 0.2), smoothstep(0.84, 1.0, heat));
        gl_FragColor = vec4(tone(mix(airAt(normalize(vP - cameraPosition)), c, exp(-distance(vP, cameraPosition) * uThick * 0.5))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Støpeøsa som henger fra kranen og heller. at er midten på kanten, og r hvor stor den er. Svarer med der strålen begynner.
export function ladle(iron, [x, y, z], r, roof) {
  const lean = new THREE.Matrix4().makeRotationZ(-0.42).setPosition(x, y, z);
  const put = (points, tint, sides = 22) => iron.add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a * r, b * r)), sides), lean, tint, 0.35);
  put([[0, -1.7], [0.72, -1.66], [0.82, -1.5], [1, 0], [1.08, 0], [1.08, 0.1], [0.94, 0.1], [0.86, -0.4]], [0.62, 0.5, 0.44]);
  for (const h of [-0.25, -0.95]) put([[1.0 + h * 0.1, h - 0.09], [1.12 + h * 0.1, h - 0.06], [1.12 + h * 0.1, h + 0.06], [1.0 + h * 0.1, h + 0.09]], [0.85, 0.72, 0.62]);
  const steel = [0.7, 0.66, 0.66];
  for (const s of [-1, 1]) {
    iron.rod([x, y - 0.5 * r, z + s * r * 0.9], [x, y - 0.5 * r, z + s * r * 1.5], 0.2 * r, steel, 12);
    iron.box([x, y + 0.45 * r, z + s * r * 1.35], [0.34 * r, 2.2 * r, 0.12 * r], { tint: steel, scale: 0.4 });
    iron.rod([x, y + 1.5 * r, z + s * r * 1.2], [x, roof, z + s * r * 0.5], 0.05 * r, steel, 5);
  }
  iron.box([x, y + 1.55 * r, z], [0.45 * r, 0.32 * r, 3 * r], { tint: [0.95, 0.72, 0.28], scale: 0.4 });
  return [x + r * 1.02, y - r * 0.36, z];
}

// --- Månen: romskipet som styrtet, og krystallene ---
// hull er blankt metall, glow det som lyser av seg selv, og rocks stein.
export function saucer({ hull, glow, rocks, ground }, [x, y, z], r, { turn = 0, tilt = 0.5, roll: side = 0 } = {}) {
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, side, 'YXZ')).setPosition(x, y, z);
  const lathe = (points, from = 0, to = FULL, sides = 60) => new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a * r, b * r)), sides, from, to);
  const plates = 20;
  // Skroget i plater. Noen er revet av på siden som traff bakken, og der ser du spantene.
  hull.add(lathe([[0, -0.2], [0.5, -0.19], [0.93, -0.03], [0.97, 0.02], [0.93, 0.05], [0.4, 0.2], [0, 0.21]]), lean, [0.1, 0.1, 0.13]);
  for (let i = 0; i < plates; i++) for (const [k, points] of [[[1.0, 0.035], [0.72, 0.125]], [[0.71, 0.135], [0.38, 0.235]], [[1.0, -0.01], [0.6, -0.17]], [[0.59, -0.18], [0.2, -0.24]]].entries()) {
    if (roll(i * 3.7 + k * 11) > 0.84) continue;
    const shade = 0.62 + 0.3 * roll(i * 5 + k * 3);
    const [a, b] = k > 1 ? points : [...points].reverse();
    hull.add(lathe(k > 1 ? [b, a] : [b, a], (i / plates) * FULL + 0.012, FULL / plates - 0.024, 3), lean, [shade * 0.9, shade * 0.93, shade * 1.1]);
  }
  hull.add(new THREE.TorusGeometry(r * 0.985, r * 0.03, 8, 72).rotateX(Math.PI / 2), lean, [1.0, 0.82, 0.45]);
  // Kuppelen, med ribber, og lyset inni som fortsatt er på.
  glow.add(new THREE.SphereGeometry(r * 0.3, 28, 12, 0, FULL, 0, Math.PI / 2).translate(0, r * 0.2, 0), lean, [0.03, 0.17, 0.1]);
  for (let i = 0; i < 8; i++) hull.add(new THREE.TorusGeometry(r * 0.305, r * 0.014, 5, 14, Math.PI / 2).rotateY((i / 8) * FULL).translate(0, r * 0.2, 0), lean, [0.7, 0.72, 0.8]);
  hull.add(new THREE.TorusGeometry(r * 0.32, r * 0.03, 6, 36).rotateX(Math.PI / 2).translate(0, r * 0.205, 0), lean, [0.7, 0.72, 0.8]);
  for (let i = 0; i < 24; i++) { // lysene rundt kanten. De fleste er knust
    if (roll(i * 1.9) > 0.3) continue;
    const a = (i / 24) * FULL;
    glow.add(new THREE.SphereGeometry(r * 0.034, 10, 8), new THREE.Matrix4().multiplyMatrices(lean, new THREE.Matrix4().makeTranslation(Math.sin(a) * r * 0.84, r * 0.105, Math.cos(a) * r * 0.84)), [0.2, 1.0, 0.5]);
  }
  // Steinen som ble skjøvet opp der kanten gikk ned i bakken.
  const edge = new THREE.Vector3();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * FULL, big = r * (0.07 + 0.1 * roll(i * 3.1));
    edge.set(Math.sin(a) * r * 1.02, 0, Math.cos(a) * r * 1.02).applyMatrix4(lean);
    const low = ground(edge.x, edge.z);
    if (edge.y > low + 1.2) continue;
    const g = crag(i);
    rocks.add(g, new THREE.Matrix4().makeRotationY(i * 1.3).scale(new THREE.Vector3(big * 1.4, big, big * 1.2)).setPosition(edge.x, low + big * 0.25, edge.z), new Array(3).fill(0.7 + 0.25 * roll(i)), 0.24);
  }
}

// Det av skipet du kan støte mot der du kan gå, sør for from: skroget i ruter, og steinene langs kanten.
export function wreckage(ground, [x, y, z], r, { turn = 0, tilt = 0.5, roll: side = 0 } = {}, from = 0) {
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, side, 'YXZ')).setPosition(x, y, z);
  const back = lean.clone().invert(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).transformDirection(lean).y;
  const [hull, stones, wide] = [[], [], 0.6];
  for (let a = x - r; a < x + r; a += wide) for (let b = from; b < z + r; b += wide) {
    const [cx, cz] = [a + wide / 2, b + wide / 2], low = ground(cx, cz);
    // Skiva gjennom ruta: hvor den er, og hvor tykk den er så langt fra midten.
    const flat = p.set(0, 1, 0).applyMatrix4(back).y - p.set(0, 0, 0).applyMatrix4(back).y;
    p.set(cx, 0, cz).applyMatrix4(back);
    const at = -p.y / flat, far = p.set(cx, at, cz).applyMatrix4(back).length() / r;
    if (far > 1.01) continue;
    const top = at + (0.03 + 0.22 * Math.max(0, 1 - far)) * r / up, under = at - (0.03 + 0.2 * Math.max(0, 1 - far)) * r / up;
    if (under > low + 3.5 || top < low + 0.1) continue;
    hull.push({ x0: a, x1: a + wide, z0: b, z1: b + wide, h0: top, h1: top, along: 'x', solid: true, thick: top - under });
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * FULL, big = r * (0.07 + 0.1 * roll(i * 3.1));
    p.set(Math.sin(a) * r * 1.02, 0, Math.cos(a) * r * 1.02).applyMatrix4(lean);
    const low = ground(p.x, p.z);
    if (p.y <= low + 1.2 && p.z > from - 3) stones.push({ x: p.x, z: p.z, r: big * 1.2, top: low + big * 1.1, stand: true });
  }
  return { hull, stones };
}

// En klynge med krystaller. Hver side har sin egen styrke, og spissen er lysest.
export function crystals(glow, ground, [x, z], size, tint, seed) {
  for (let i = 0; i < 9; i++) {
    const a = roll(seed + i * 1.7) * FULL, out = i ? 0.25 + 0.5 * roll(seed + i * 3.1) : 0.06;
    const tall = size * (i ? 0.35 + 0.5 * roll(seed + i * 5.3) : 1), wide = tall * 0.13;
    const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * out, roll(i + seed) * 3, -Math.sin(a) * out)).setPosition(x + Math.sin(a) * size * 0.2, Math.min(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => ground(x + Math.sin(a) * size * 0.2 + i * wide, z + Math.cos(a) * size * 0.2 + k * wide)))) - tall * 0.28, z + Math.cos(a) * size * 0.2);
    const g = new THREE.LatheGeometry([[0.75, 0], [1, 0.72], [0, 1]].map(([r, h]) => new THREE.Vector2(Math.max(r * wide, 0.001), h * tall)), 6).toNonIndexed();
    const p = g.attributes.position, colours = [];
    for (let v = 0; v < p.count; v++) {
      const face = 0.25 + 0.8 * roll(Math.floor(v / 6) * 3.3 + i * 7 + seed), h = p.getY(v) / tall;
      const k = face * (0.07 + 0.95 * h ** 1.5);
      for (const c of tint) colours.push(c * k + 0.35 * Math.max(0, h - 0.7) * face);
    }
    glow.add(g, lean, colours);
  }
}

// --- Ruinbyen: pariserhjulet på muren, og alt som gror ---
// Hjulet henger på en akse oppå muren. Midten er null, så det kan svaie.
export function wheel(iron, r) {
  const [rust, pale] = [[0.72, 0.42, 0.3], [0.85, 0.72, 0.6]];
  const many = 20, at = (i, k, z) => [Math.sin((i / many) * FULL) * k, Math.cos((i / many) * FULL) * k, z];
  for (let i = 0; i < many; i++) {
    const gone = i === 6 || i === 7; // et stykke av kanten er falt av
    for (const z of [-1.3, 1.3]) {
      if (!gone) { iron.rod(at(i, r, z), at(i + 1, r, z), 0.2, rust, 4); iron.rod(at(i, r * 0.86, z), at(i + 1, r * 0.86, z), 0.13, rust, 4); iron.rod(at(i, r * 0.86, z), at(i + 1, r, z), 0.08, rust, 3); }
      if (i % 2 === 0 || !gone) iron.rod([0, 0, z * 0.7], at(i, r * (gone ? 0.55 : 1), z), 0.1, pale, 4);
    }
    if (!gone) iron.rod(at(i, r, -1.3), at(i, r, 1.3), 0.12, rust, 4);
    // Gondolene. Noen mangler.
    if (gone || roll(i * 2.3) > 0.86) continue;
    const [x, y] = at(i, r, 0), tint = [[0.95, 0.3, 0.2], [0.95, 0.72, 0.25], [0.3, 0.6, 0.72]][i % 3].map((c) => c * (0.7 + 0.4 * roll(i)));
    iron.box([x, y - 1.9, 0], [2.2, 1.0, 1.9], { tint, skew: 0.05, seed: i });
    iron.box([x, y - 0.35, 0], [2.5, 0.22, 2.2], { tint, skew: 0.05, seed: i + 3 });
    for (const s of [-1, 1]) iron.box([x + s * 0.95, y - 0.9, 0], [0.12, 1.1, 1.6], { tint: pale });
  }
  iron.rod([0, 0, -2.6], [0, 0, 2.6], 0.8, pale, 10);
}
// Beina den står på, fra (x, y, z) og ned til muren.
export function legs(iron, [x, y, z], down, wide) {
  for (const s of [-1, 1]) for (const k of [-1, 1]) iron.rod([x, y, z + k * 2.3], [x + s * wide, y - down, z + k * 2.6], 0.42, [0.62, 0.4, 0.3], 6);
  for (const k of [-1, 1]) iron.rod([x - wide * 0.55, y - down * 0.55, z + k * 2.45], [x + wide * 0.55, y - down * 0.55, z + k * 2.45], 0.2, [0.62, 0.4, 0.3], 4);
}

// Slyngplanter ned husveggene, og kratt oppe på dem og ved foten. top gir hvor høyt det står noe ved et sted, og free om det er plass på bakken.
export function overgrown(pile, houses, top, low, free) {
  const green = (k, warm = 0) => [(0.5 + 0.3 * warm) * k, 0.5 * k, 0.32 * k];
  const tuft = (x, y, z, wide, seed, many) => { for (let i = 0; i < many; i++) { const a = (i / many) * FULL + roll(seed + i); leaf(pile, 'branch', [x, y, z], [Math.cos(a), 0.55 + 0.9 * roll(seed + i * 3), Math.sin(a)], wide * (0.7 + 0.5 * roll(seed + i * 5)), green(0.65 + 0.5 * roll(seed + i * 7), roll(seed + i)), roll(seed + i * 2) * 2 - 1); } };
  let n = 0;
  for (const [x0, z0, x1, z1] of houses) for (const [ax, az, bx, bz, ox, oz] of [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x1, z1, x0, z1, 0, 1], [x0, z1, x0, z0, -1, 0]]) {
    const long = Math.hypot(bx - ax, bz - az);
    for (let u = 0.7; u < long - 0.4; u += 1.2) {
      n++;
      const [x, z] = [ax + ((bx - ax) * u) / long, az + ((bz - az) * u) / long];
      if (x < 2 || x > 62) continue; // det står inntil muren og ses ikke
      const grown = Math.sin(u * 0.55 + n * 0.02 + ax) + Math.sin(u * 0.23 + az); // det gror i flekker, ikke jevnt
      if (grown < -0.35) continue;
      const high = top(x - ox * 0.6, z - oz * 0.6);
      if (high < 2.6) continue;
      const starts = [high - 0.15, ...(high > 9 && roll(n * 3.1) > 0.45 ? [3.3 + 3.3 * Math.floor(roll(n * 1.3) * Math.min(4, high / 3.3 - 1))] : [])];
      for (const [k, start] of starts.entries()) {
        let y = start;
        const end = Math.max(low(x + ox, z + oz) + 0.6, start - (3 + 7 * roll(n * 7 + k)));
        const px = x + ox * 0.42 + (roll(n * 5) - 0.5) * 0.6 * Math.abs(oz), pz = z + oz * 0.42 + (roll(n * 5) - 0.5) * 0.6 * Math.abs(ox);
        for (let j = 0; y > end && j < 6; j++) {
          const size = 1.9 + 0.6 * roll(n + j * 3);
          // Teksten på arket henger med roten øverst, så den legges fra bunnen og opp.
          leaf(pile, 'vine', [px, y - size, pz], [ox * -0.03, 1, oz * -0.03], size, green((0.62 + 0.5 * roll(n + j)) * (1 - 0.08 * j), roll(n * 2)), Math.abs(ox) ? Math.PI / 2 : 0);
          y -= size * 0.9;
        }
        if (grown > 0.4 && k === 0) tuft(x + ox * 0.2, start - 0.1, z + oz * 0.2, 1.5, n * 11, 5);
      }
      if (grown > 0.7 && n % 2 && free(x + ox * 0.9, z + oz * 0.9)) tuft(x + ox * 0.7, low(x + ox * 0.7, z + oz * 0.7) - 0.05, z + oz * 0.7, 1.15, n * 13, 5);
    }
  }
}

// --- Gresset: vindmøllene, høyballene og sauene utenfor kraftfeltet ---
// Alt er én form og ett tegnekall. Vingene dreier i skyggeleggeren: hub er navet, og fart i den siste.
class Heap {
  constructor() { Object.assign(this, { position: [], normal: [], tint: [], hub: [], axis: [] }); }
  add(g, matrix, tint, hub = [0, 0, 0, 0], axis = 0) {
    const flat = (g.index ? g.toNonIndexed() : g).applyMatrix4(matrix);
    const many = flat.attributes.position.count;
    this.position.push(...flat.attributes.position.array); this.normal.push(...flat.attributes.normal.array);
    for (let i = 0; i < many; i++) { this.tint.push(...tint); this.hub.push(...hub); this.axis.push(axis); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['tint', 3], ['hub', 4], ['axis', 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    return g;
  }
}
// x, z, størrelse, hvilken vei vingene vender og fargen på hetta.
const MILLS = [[96, -8, 1.25, -1.1, [0.75, 0.13, 0.08]], [-24, 74, 1.05, 2.2, [0.1, 0.3, 0.62]], [72, 100, 1.1, -2.7, [0.8, 0.42, 0.06]], [36, -34, 0.95, 0.1, [0.16, 0.42, 0.24]]];
const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

export function farmland(heightAt) {
  const heap = new Heap();
  const [WHITE, WOOD, DARK, SAIL] = [[0.86, 0.82, 0.72], [0.36, 0.2, 0.1], [0.07, 0.055, 0.05], [0.95, 0.9, 0.76]];
  for (const [n, [x, z, s, turn, cap]] of MILLS.entries()) {
    const y = heightAt(x, z) - 0.4;
    const base = move(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeScale(s, s, s));
    const put = (g, m, tint) => heap.add(g, base.clone().multiply(m), tint);
    put(new THREE.CylinderGeometry(3.3, 3.9, 2.6, 8), move(0, 1.3, 0), [0.45, 0.36, 0.32]);
    put(new THREE.CylinderGeometry(2.0, 3.1, 10, 8), move(0, 7.6, 0), WHITE);
    for (const h of [2.7, 6.2, 9.4, 12.5]) { const r = 3.18 - (h - 2.6) * 0.11; put(new THREE.CylinderGeometry(r + 0.1, r + 0.14, 0.26, 8), move(0, h, 0), WOOD); }
    put(new THREE.CylinderGeometry(4.6, 4.6, 0.2, 16), move(0, 3.4, 0), WOOD); // gangen rundt
    for (let i = 0; i < 16; i++) { const a = (i / 16) * FULL; put(new THREE.BoxGeometry(0.12, 1, 0.12), move(Math.sin(a) * 4.45, 3.95, Math.cos(a) * 4.45), WOOD); }
    put(new THREE.TorusGeometry(4.45, 0.08, 4, 16).rotateX(Math.PI / 2), move(0, 4.45, 0), WOOD);
    put(new THREE.SphereGeometry(2.35, 14, 7, 0, FULL, 0, Math.PI / 2), move(0, 12.5, 0).scale(new THREE.Vector3(1, 1.25, 1.15)), cap);
    put(new THREE.BoxGeometry(1.3, 2.3, 0.2), move(0, 1.2, 3.75), cap);
    for (const [h, a] of [[5.6, 0], [8.6, 0], [7.1, 1.57], [7.1, -1.57]]) { const r = 2.93 - (h - 2.6) * 0.105; const m = new THREE.Matrix4().makeRotationY(a).multiply(move(0, h, r)); put(new THREE.BoxGeometry(1.1, 1.4, 0.14), m, WOOD); put(new THREE.BoxGeometry(0.8, 1.1, 0.2), m, DARK); }
    // Vingene: fire armer med sprosser og seil.
    const hub = new THREE.Vector3(0, 13.2, 3.4).applyMatrix4(base), spin = [...hub.toArray(), 0.42 + 0.1 * n];
    const blade = (g, m, tint) => heap.add(g, base.clone().multiply(move(0, 13.2, 3.4)).multiply(m), tint, spin, turn);
    blade(new THREE.CylinderGeometry(0.42, 0.42, 1.6, 10).rotateX(Math.PI / 2), move(0, 0, -0.4), WOOD);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Matrix4().makeRotationZ((k / 4) * FULL + 0.4);
      blade(new THREE.BoxGeometry(0.26, 9.4, 0.22), arm.clone().multiply(move(0, 4.7, 0)), WOOD);
      blade(new THREE.BoxGeometry(1.7, 7.2, 0.06), arm.clone().multiply(move(0.95, 5.5, 0.02)), SAIL);
      for (let i = 0; i <= 6; i++) blade(new THREE.BoxGeometry(1.95, 0.1, 0.16), arm.clone().multiply(move(0.95, 1.95 + i * 1.18, 0)), WOOD);
      blade(new THREE.BoxGeometry(0.1, 7.2, 0.16), arm.clone().multiply(move(1.85, 5.5, 0)), WOOD);
    }
  }
  // Luftballonger med striper i to farger.
  for (const [n, [x, y, z, r, one, two]] of [[30, 42, 118, 6, [0.16, 0.27, 0.44], [0.8, 0.72, 0.56]], [112, 56, 40, 5.5, [0.6, 0.13, 0.1], [0.85, 0.77, 0.6]]].entries()) {
    const skin = new THREE.LatheGeometry([[0.14, -1.42], [0.34, -1.15], [0.68, -0.72], [0.93, -0.2], [1, 0.2], [0.9, 0.62], [0.58, 0.92], [0, 1.04]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 1, 0, FULL / 16);
    for (let k = 0; k < 16; k++) heap.add(skin.clone(), move(x, y, z).multiply(new THREE.Matrix4().makeRotationY((k / 16) * FULL)), (k + n) % 2 ? one : two);
    heap.add(new THREE.BoxGeometry(r * 0.32, r * 0.26, r * 0.32), move(x, y - r * 1.85, z), WOOD);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) heap.add(new THREE.BoxGeometry(0.06, r * 0.45, 0.06), move(x + a * r * 0.14, y - r * 1.55, z + b * r * 0.14), DARK);
  }
  // Runde høyballer, og sauer som står og gresser.
  const spread = (i, seed) => { const a = roll(i * 1.7 + seed) * FULL, r = 40 + 13 * roll(i * 3.1 + seed); return [31 + Math.sin(a) * r, 31 + Math.cos(a) * r]; };
  for (let i = 0; i < 14; i++) { const [x, z] = spread(i, 4); heap.add(new THREE.CylinderGeometry(1.05, 1.05, 1.6, 14).rotateZ(Math.PI / 2), new THREE.Matrix4().makeRotationY(roll(i) * 3).setPosition(x, heightAt(x, z) + 0.95, z), [0.55, 0.38, 0.12]); }
  for (let i = 0; i < 18; i++) {
    const [cx, cz] = spread(Math.floor(i / 5) + 30, 9), [x, z] = [cx + 7 * (roll(i * 2.1) - 0.5), cz + 7 * (roll(i * 4.7) - 0.5)];
    const m = new THREE.Matrix4().makeRotationY(roll(i * 9) * FULL).setPosition(x, heightAt(x, z), z);
    heap.add(new THREE.IcosahedronGeometry(0.62, 1), m.clone().multiply(move(0, 0.95, 0)).scale(new THREE.Vector3(0.95, 0.9, 1.35)), [0.95, 0.93, 0.86]);
    heap.add(new THREE.IcosahedronGeometry(0.27, 1), m.clone().multiply(move(0, 0.95, 0.98)).scale(new THREE.Vector3(0.8, 1, 1.25)), DARK);
    for (const [a, b] of [[-0.3, -0.45], [0.3, -0.45], [-0.3, 0.45], [0.3, 0.45]]) heap.add(new THREE.BoxGeometry(0.13, 0.7, 0.13), m.clone().multiply(move(a, 0.3, b)), DARK);
  }
  const mesh = new THREE.Mesh(heap.geometry(), new THREE.ShaderMaterial({
    uniforms: look.shared,
    vertexShader: /* glsl */`
      attribute vec3 tint; attribute vec4 hub; attribute float axis; uniform float uTime; varying vec3 vN, vWorld, vTint;
      vec3 about(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
      void main() {
        vec3 p = position, n = normal;
        if (hub.w > 0.0) { vec3 k = vec3(sin(axis), 0.0, cos(axis)); float a = uTime * hub.w; p = hub.xyz + about(p - hub.xyz, k, a); n = about(n, k, a); }
        vN = n; vWorld = p; vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uDay, uLow; uniform vec3 uDaylight; varying vec3 vN, vWorld, vTint;
      ${look.SUN}
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN); float away = distance(vWorld, cameraPosition), front = max(dot(n, uSunWay), 0.0);
        vec3 c = vTint * (0.82 + 0.36 * texture2D(uNoise, vec2(vWorld.x + vWorld.z, vWorld.y) * 0.21).r) * 0.34;
        vec3 light = uDaylight * (0.42 + 0.2 * n.y + mix(0.0, 0.9, uDay) * front * sunlit(vWorld, n));
        vec3 haze = mix(uFogColour * 0.05, vec3(0.075, 0.1, 0.092), uDay);
        gl_FragColor = vec4(finish(mix(c * light, haze, fogAmount(away) * 0.75)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Himmelen: månen over øya, og stjernetåke med en planet over månen ---
// Lagt oppå himmelen som er der fra før, så den bare legger til lys.
function dome(uniforms, code, order) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, ...uniforms }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec3 vWay;
      void main() { vec3 w = normalize(vWay), c = vec3(0.0); float cover = 0.0; ${code}
        gl_FragColor = vec4(c, cover);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}
const way = (...v) => `normalize(vec3(${v.map((k) => k.toFixed(3)).join(', ')}))`;

// Månen over øya: blek og kald, med skyer som driver foran. Ingen farger, for her skal det være natt.
export const moonrise = (moon) => dome({}, /* glsl */`
  vec3 m = ${way(...moon)}; float ahead = dot(w, m);
  if (ahead < 0.8) discard;
  vec3 a = normalize(cross(m, vec3(0.0, 1.0, 0.0))); vec2 p = vec2(dot(w, a), dot(w, cross(a, m))) / 0.075; float r = length(p);
  float seas = smoothstep(0.3, 0.6, texture2D(uNoise, p * 0.11 + 0.62).r) * 0.75 + 0.25 * smoothstep(0.3, 0.65, texture2D(uNoise, p * 0.34).g);
  // Skyene er lyse i kanten nær månen og mørke der de er tykke.
  float puff = 0.65 * texture2D(uNoise, p * vec2(0.035, 0.075) + vec2(uTime * 0.0025, 0.2)).r + 0.35 * texture2D(uNoise, p * vec2(0.1, 0.2) + vec2(uTime * 0.004, 0.6)).g;
  float veil = smoothstep(0.42, 0.62, puff), ball = smoothstep(1.0, 0.96, r);
  cover = ball * (1.0 - 0.75 * veil);
  c = vec3(0.62, 0.66, 0.7) * (0.35 + 0.65 * seas) * cover;
  c += vec3(0.06, 0.075, 0.095) * exp(-max(r - 1.0, 0.0) * 0.9) * (0.35 + 0.9 * veil * (1.6 - veil)) * smoothstep(0.8, 0.86, ahead);`, 11);

export const nebula = (planet, sun) => dome({}, /* glsl */`
  // Støyen ligger på tre sider av en terning, så det ikke blir en skjøt noe sted.
  vec3 b = pow(abs(w), vec3(4.0)); b /= b.x + b.y + b.z;
  #define SPREAD(s, o) (texture2D(uNoise, w.yz * s + o) * b.x + texture2D(uNoise, w.xz * s + o) * b.y + texture2D(uNoise, w.xy * s + o) * b.z)
  vec4 big = SPREAD(0.23, 0.1), mid = SPREAD(0.6, 0.4), fine = SPREAD(1.7, 0.7);
  float band = exp(-pow(dot(w, ${way(0.35, 0.72, -0.6)}) + 0.35 * (big.r - 0.5), 2.0) * 7.0);
  float gas = band * smoothstep(0.32, 0.75, big.g * 0.45 + mid.r * 0.35 + fine.g * 0.2);
  float dark = smoothstep(0.62, 0.4, mid.g * 0.6 + fine.r * 0.4);
  vec3 hue = mix(vec3(0.065, 0.055, 0.075), vec3(0.035, 0.06, 0.1), smoothstep(0.38, 0.62, big.b + 0.25 * (mid.r - 0.5)));
  c = hue * gas * (0.3 + 0.8 * dark) + vec3(0.12, 0.11, 0.1) * pow(gas, 3.0) * dark;
  // Planeten med ringer. Ringen går foran nederst og bak øverst, og planeten kaster skygge på den.
  vec3 m = ${way(...planet)}, s = ${way(...sun)}; float ahead = dot(w, m);
  if (ahead > 0.72) {
    vec3 a = normalize(cross(m, vec3(0.0, 1.0, 0.0))), o = cross(a, m); vec2 p = vec2(dot(w, a), dot(w, o)) / ahead / 0.2;
    p = mat2(0.92, 0.39, -0.39, 0.92) * p; float r = length(p), ball = smoothstep(1.0, 0.985, r);
    vec3 n = vec3(p, sqrt(max(1.0 - r * r, 0.0))), l = normalize(vec3(-0.75, 0.42, 0.5));
    float lit = smoothstep(-0.12, 0.8, dot(n, l)), stripe = 0.5 + 0.28 * sin((p.y + 0.14 * n.z) * 13.0 + 1.6 * big.r) + 0.18 * sin((p.y + 0.14 * n.z) * 31.0 + 5.0 * (texture2D(uNoise, p * vec2(0.12, 0.4)).r - 0.5));
    vec3 skin = mix(vec3(0.42, 0.33, 0.25), vec3(0.2, 0.15, 0.14), smoothstep(0.2, 0.85, stripe)) * lit + vec3(0.08, 0.11, 0.17) * pow(1.0 - n.z, 3.0) * lit;
    c = mix(c, skin, ball);
    vec2 e = vec2(p.x, p.y * 3.6); float d = length(e);
    float ring = smoothstep(1.35, 1.42, d) * smoothstep(2.35, 2.25, d) * (0.35 + 0.65 * texture2D(uNoise, vec2(d * 0.9, 0.2)).r) * (1.0 - 0.8 * smoothstep(0.05, 0.02, abs(d - 1.92)));
    ring *= (p.y > 0.0 ? 1.0 - ball : 1.0) * (1.0 - 0.85 * smoothstep(0.75, 0.55, abs(p.y * 3.6 - p.x * 0.5)) * step(0.0, p.x) * step(0.0, p.y));
    c = mix(c, vec3(0.38, 0.33, 0.28), ring * 0.8);
  }`, -2);
