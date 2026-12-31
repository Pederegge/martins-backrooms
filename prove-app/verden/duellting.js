// Tingene i modusen der alle er mot alle: kassene, det man plukker opp, skiltet, tallene som flyr opp, og viseren for liv og skudd.
// Reglene står i duellregler.js, og banen og runden i gullape.js.
import * as THREE from 'three';
import { bowShape } from '../monstre/alvebue.js';
import { hammerCraft, pile, pipeCraft, spearCraft, swordCraft } from '../monstre/vaapenformer.js';
import * as look from './flater.js';
import { named } from './handkontroll.js';
import { DUEL, DUEL_NAME } from './lett.js';
import { whole } from './maskingevaer.js';
import { Pile } from './ruinlys.js';
import { view } from './banebilde.js';
import * as style from './tavlestil.js';
import { SIDES } from './lagfarger.js';
import { blank, write } from './teknikk.js';
import { goldNut, nut } from './kokos.js';
import { mine, stinker } from './miner.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const M = () => new THREE.Matrix4();
export const GOLD = '#ffc94d';

// Et materiale for en Pile inne i rommene. Lyset ganges inn i fargene for det som står fast, og settes i uLit for det som flytter seg.
export function lit(map, { pale = 0.2, bright = 1.6, shine = 0.1, glow = 0 } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...look.shared, uMap: { value: map }, uLit: { value: V(1, 1, 1) }, uPale: { value: pale }, uBright: { value: bright }, uShiny: { value: shine }, uOwn: { value: glow } },
    vertexShader: /* glsl */`
      attribute vec3 tint; varying vec3 vN, vW, vTint; varying vec2 vUv;
      void main() { vUv = uv; vTint = tint; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uLit; uniform float uPale, uBright, uShiny, uOwn; varying vec3 vN, vW, vTint; varying vec2 vUv;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
        if (dot(n, view) < 0.0) n = -n;
        vec3 t = texture2D(uMap, vUv).rgb;
        vec3 c = mix(t, vec3(dot(t, vec3(0.35, 0.5, 0.15))), uPale) * vTint * uBright;
        c = c * uLit * (0.68 + 0.32 * n.y + 0.1 * n.x) + uLit * uShiny * pow(max(dot(reflect(-view, n), normalize(vec3(0.2, 1.0, 0.15))), 0.0), 14.0) + vTint * uOwn;
        c = mix(c, uFogColour * vTint * uLit * 0.4, fogAmount(distance(vW, cameraPosition)));
        gl_FragColor = vec4(finish(c, vW, vTint * uLit * 0.5), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Lyset i rommet her, som farge.
export function lightAt(light, x, y, z, n = [0, 0, 0]) {
  const l = light.at(x, y, z, ...n);
  return [0, 1, 2].map((c) => 0.1 + 2.2 * (l[c] + l[3 + c] + l[6 + c]));
}

// Lyset fra lampene legges inn i hvert hjørne av det som står fast.
export function bake({ position: p, normal: n, tint }, light) {
  for (let i = 0; i < p.length; i += 3) {
    const l = lightAt(light, p[i] + n[i] * 0.1, p[i + 1], p[i + 2] + n[i + 2] * 0.1, [n[i], n[i + 1], n[i + 2]]);
    const low = 0.5 + 0.5 * smooth(p[i + 1], 0, 0.4);
    for (let c = 0; c < 3; c++) tint[i + c] *= l[c] * low;
  }
}

// De høye stedene: et gulv av planker på bjelker, ramper opp til det og rekkverk rundt.
// Loftene står på stolper, og under dem er det litt mørkere. steel er for romskipet, og flat er sant der gulvet er flatt.
export function decking(decks, fences, light, map, slopes = [], lofts = null, { steel = false, flat = false } = {}) {
  const pile = new Pile();
  const grab = [2.3, 1.35, 0.12]; // gult er det man kan ta tak i og klatre på, og bare det
  const [wood, beam, edge] = steel ? [[0.62, 0.76, 0.86], [0.36, 0.44, 0.52], [0.3, 0.85, 1.05]] : [[1.05, 0.9, 0.66], [0.62, 0.5, 0.36], [0.45, 1.05, 0.8]];
  for (const l of lofts?.list ?? []) {
    for (const i of l.cells) {
      const [x, y] = [i % 32, Math.floor(i / 32)];
      for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) pile.box([(x + a) * 2, l.high - 0.1, (y + b) * 2], [0.985, 0.2, 0.985], { tint: (a === b) === ((x + y) % 2 > 0) ? wood : wood.map((c) => c * 0.88), scale: 0.5 });
      pile.box([(x + 0.5) * 2, l.high - 0.25, (y + 0.5) * 2], [2, 0.1, 0.14], { tint: beam, scale: 0.5 });
    }
    for (const { x, y, dx, dy, foot, high } of l.ramps) {
      const at = (u, v, up) => [(x + 0.5) * 2 + dx * (v - 1) + dy * u, up, (y + 0.5) * 2 + dy * (v - 1) - dx * u];
      const n = 14;
      for (let i = 0; i < n; i++) {
        const [a, b] = [4 * i / n, 4 * (i + 1) / n - 0.02];
        const up = (v) => foot + 0.012 + (high - foot - 0.012) * v / 4;
        pile.quad(at(1, a, up(a)), at(-1, a, up(a)), at(-1, b, up(b)), at(1, b, up(b)), i % 2 ? wood : wood.map((c) => c * 0.84), null, 0.5);
      }
    }
  }
  for (const { x, z, low, high } of lofts?.posts ?? []) pile.box([x, (low + high) / 2, z], [0.2, high - low, 0.2], { tint: beam, scale: 0.5, under: false });
  for (const { x, y, w, h, high, ramps, low = 0 } of decks) {
    const [mid, tall] = [(high + low) / 2, high - low];
    // I biter, så lyset fra lampene blir jevnt.
    for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) pile.box([(x + i / 2 + 0.25) * 2, mid, (y + j / 2 + 0.25) * 2], [0.985, tall, 0.985], { tint: (i + j) % 2 ? wood : wood.map((c) => c * 0.9), scale: 0.5, under: false });
    for (const [rx, ry, way] of ramps) {
      const turn = { s: 0, ø: Math.PI / 2, n: Math.PI, v: -Math.PI / 2 }[way];
      const at = (u, v, up) => { const [sin, cos] = [Math.sin(turn), Math.cos(turn)]; return [(rx + 0.5) * 2 + u * cos + v * sin, up, (ry + 0.5) * 2 - u * sin + v * cos]; };
      const n = 8;
      for (let i = 0; i < n; i++) {
        const [a, b] = [-1 + 2 * i / n, -1 + 2 * (i + 1) / n - 0.02];
        const up = (v) => low + 0.012 + (tall - 0.012) * (v + 1) / 2;
        pile.quad(at(1, a, up(a)), at(-1, a, up(a)), at(-1, b, up(b)), at(1, b, up(b)), i % 2 ? wood : wood.map((c) => c * 0.86), null, 0.5);
      }
    }
  }
  // Rekkverket: tett nederst, så man kan gjemme seg bak det, og en malt planke øverst.
  for (const { x, z, wide, deep, high, low = 0, hold } of fences) {
    pile.box([x, (high + low) / 2, z], [wide - 0.04, high - low - 0.06, deep - 0.04], { tint: beam, scale: 0.5, under: false });
    pile.box([x, high - 0.045, z], [wide + (hold ? 0.03 : 0), hold ? 0.14 : 0.09, deep + (hold ? 0.03 : 0)], { tint: hold ? grab : edge, scale: 0.5 });
  }
  // Plankebruer mellom to høyder, langs x.
  for (const { x0, x1, z0, z1, h0, h1 } of slopes) {
    const n = 10;
    const [at, up] = [(i) => x0 + (x1 - x0) * i / n, (i) => h0 + (h1 - h0) * i / n + 0.02];
    for (let i = 0; i < n; i++) pile.quad([at(i), up(i), z1], [at(i + 1) - 0.02, up(i + 1), z1], [at(i + 1) - 0.02, up(i + 1), z0], [at(i), up(i), z0], i % 2 ? wood : wood.map((c) => c * 0.86), null, 0.5);
    for (const [z, a, b] of [[z0, x1, x0], [z1, x0, x1]]) pile.quad([a, h0, z], [b, h0, z], [b, b === x1 ? h1 : h0, z], [a, a === x1 ? h1 : h0, z], beam, null, 0.5);
  }
  bake(pile, light);
  const mesh = pile.mesh(lit(map, { pale: steel ? 0.85 : 0.35, bright: 3 }));
  const shaded = flat ? lofts.list.flatMap((l) => l.rects) : [];
  if (!shaded.length) return mesh;
  const dark = new THREE.Mesh(look.join(shaded.map(([x, y, w, h]) => new THREE.PlaneGeometry(w * 2, h * 2).rotateX(-Math.PI / 2).translate((x + w / 2) * 2, 0.014, (y + h / 2) * 2))), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const group = new THREE.Group();
  group.add(dark, mesh);
  return group;
}

// --- Kassene ---

// spots er { x, z, turn, low, tall, wide }: low er gulvet, og tall er høyden på kassen. Lave kan du se over, høye skjuler deg helt.
export function crates(spots, light, map) {
  const pile = new Pile();
  for (const [i, { x, z, turn, wide, low, tall: high }] of spots.entries()) {
    const rot = M().makeRotationY(turn);
    const at = (a, b, c) => V(a, b, c).applyMatrix4(rot).add(V(x, low, z)).toArray();
    const wood = [[1.05, 0.9, 0.66], [0.95, 0.85, 0.7], [1.15, 0.92, 0.6]][i % 3];
    const edge = i % 2 ? [0.3, 0.62, 1.15] : [0.45, 1.05, 0.8]; // malte kanter, så de er lette å se
    const w = wide - 0.06;
    pile.box(at(0, high / 2, 0), [w, high - 0.04, w], { turn: rot, tint: wood, scale: 0.55, under: false });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      pile.box(at(a * (wide / 2 - 0.05), high / 2, b * (wide / 2 - 0.05)), [0.12, high, 0.12], { turn: rot, tint: edge, scale: 0.6, under: false });
      pile.box(at(0, a > 0 ? high - 0.05 : 0.06, b * (wide / 2 - 0.035)), [wide - 0.1, 0.12, 0.09], { turn: rot, tint: edge, scale: 0.6, under: false });
      pile.box(at(b * (wide / 2 - 0.035), a > 0 ? high - 0.05 : 0.06, 0), [0.09, 0.12, wide - 0.1], { turn: rot, tint: edge, scale: 0.6, under: false });
    }
    // En planke på skrå på hver side.
    for (let s = 0; s < 4; s++) {
      const side = M().makeRotationY(turn + s * Math.PI / 2);
      const lean = side.clone().multiply(M().makeRotationZ(Math.atan2(high, wide) * (s % 2 ? 1 : -1)));
      const mid = V(0, high / 2, wide / 2 - 0.02).applyMatrix4(side).add(V(x, low, z));
      pile.box(mid.toArray(), [Math.hypot(high, wide) - 0.34, 0.13, 0.05], { turn: lean, tint: edge.map((c) => c * 0.9), scale: 0.6 });
    }
  }
  bake(pile, light);
  const mesh = pile.mesh(lit(map, { pale: 0.35, bright: 3 }));
  // Myke skygger under dem.
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; void main() { vec2 e = smoothstep(vec2(1.0), vec2(0.45), abs(vUv)); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.6 * e.x * e.y); }',
  }), spots.length);
  spots.forEach((s, i) => shade.setMatrixAt(i, M().compose(V(s.x, s.low + 0.012, s.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s.turn), V(s.wide * 0.72, 1, s.wide * 0.72))));
  shade.frustumCulled = false;
  const group = new THREE.Group();
  group.add(shade, mesh);
  return group;
}

// --- Det man plukker opp ---

// En banan langs x. size er halve lengden.
export function banana(pile, matrix, tint = [2.1, 1.5, 0.22]) {
  const curve = new THREE.CatmullRomCurve3([V(-0.21, 0.1, 0), V(-0.12, -0.03, 0), V(0, -0.08, 0), V(0.12, -0.03, 0), V(0.21, 0.1, 0)]);
  const tube = new THREE.TubeGeometry(curve, 12, 0.06, 8);
  const at = tube.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const t = Math.floor(i / 9) / 12;
    const c = curve.getPointAt(t);
    const k = 0.3 + 0.75 * Math.sin(Math.PI * t) ** 0.55;
    at.setXYZ(i, c.x + (at.getX(i) - c.x) * k, c.y + (at.getY(i) - c.y) * k, (at.getZ(i) - c.z) * k);
  }
  pile.add(tube, matrix, tint, 0.3);
  for (const s of [-1, 1]) pile.add(new THREE.SphereGeometry(0.022, 6, 5), matrix.clone().multiply(M().makeTranslation(s * 0.212, 0.108, 0)), [0.3, 0.2, 0.1]);
}

// En kniv, et blad eller et skaft fra a til b, langs z.
const long = (p, at, a, b, r, tint, end) => p.add(new THREE.CylinderGeometry(end ?? r, r, a - b, 10).rotateX(-Math.PI / 2), at.clone().multiply(M().makeTranslation(0, 0, (a + b) / 2)), tint);

const cells = (p, tint) => {
  for (const [x, z] of [[-0.12, 0.03], [0.12, 0.03], [0, -0.09]]) {
    p.tube([x, -0.1, z], [x, 0.14, z], 0.062, tint, 14);
    for (const y of [-0.12, 0.16]) p.tube([x, y - 0.025, z], [x, y + 0.025, z], 0.072, [0.35, 0.37, 0.42], 14);
  }
};
export const SHAPES = {
  // En ammokasse med tre lysende patroner.
  ammo: (p) => {
    p.box([0, -0.03, 0], [0.34, 0.2, 0.22], { tint: [0.34, 0.62, 0.72], scale: 0.4 });
    p.box([0, 0.085, 0], [0.37, 0.04, 0.25], { tint: [0.24, 0.42, 0.5], scale: 0.4 });
    for (const x of [-0.1, 0, 0.1]) { p.tube([x, 0.09, 0], [x, 0.2, 0], 0.036, [0.5, 1.6, 2.6], 10); p.add(new THREE.SphereGeometry(0.036, 10, 6), M().makeTranslation(x, 0.2, 0), [0.9, 2.2, 3]); }
  },
  // Patronene med ild, strøm og syre, på skytebanen.
  ild: (p) => cells(p, [3.2, 0.9, 0.12]),
  strom: (p) => cells(p, [1.5, 0.8, 3.4]),
  syre: (p) => cells(p, [0.7, 2.8, 0.3]),
  nuts: (p) => { for (const [x, y, z] of [[-0.1, -0.06, 0.04], [0.11, -0.06, 0.02], [0, 0.11, 0]]) { p.add(nut(), M().makeTranslation(x, y, z), [0.85, 0.5, 0.27], 0.4); p.tube([x, y + 0.1, z], [x + 0.03, y + 0.18, z], 0.014, [2, 1.6, 1], 6); p.add(new THREE.SphereGeometry(0.026, 7, 5), M().makeTranslation(x + 0.03, y + 0.19, z), [3.4, 1.2, 0.25]); } },
  bananas: (p) => { for (const a of [-0.5, 0, 0.5]) banana(p, M().makeRotationY(a).multiply(M().makeRotationX(0.5 * a)).multiply(M().makeTranslation(0, 0.05 * Math.cos(a), 0.05 * a))); },
  bazooka: (p) => {
    p.tube([-0.42, 0, 0], [0.42, 0, 0], 0.075, [0.42, 0.55, 0.32], 16);
    p.tube([0.42, 0, 0], [0.52, 0, 0], 0.075, [0.9, 0.4, 0.2], 16, 0.12);
    p.tube([-0.42, 0, 0], [-0.52, 0, 0], 0.075, [0.9, 0.4, 0.2], 16, 0.1);
    p.box([0.05, -0.12, 0], [0.05, 0.16, 0.05], { tint: [0.4, 0.28, 0.2] });
    p.box([-0.14, 0.1, 0], [0.12, 0.05, 0.05], { tint: [0.3, 0.3, 0.3] });
  },
  // Ananasen: gul med ruter, en krone av blader og en glødende veke.
  pine: (p, at) => {
    const ball = new THREE.SphereGeometry(0.07, 24, 18);
    const { position } = ball.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const k = 1 + 0.16 * Math.abs(Math.cos(Math.atan2(z, x) * 4 + y * 42) * Math.cos(Math.atan2(z, x) * 4 - y * 42)) * (1 - Math.abs(y) / 0.08);
      position.setXYZ(i, x * k, y * 1.3, z * k);
    }
    ball.computeVertexNormals();
    p.add(ball, at, [2.6, 1.5, 0.22], 0.02);
    // Mørkere i sporene mellom rutene.
    for (let i = 0; i < position.count; i++) { const far = Math.hypot(position.getX(i), position.getY(i) / 1.3, position.getZ(i)); const k = 0.45 + 1.3 * smooth(far, 0.07, 0.078); for (let c = 0; c < 3; c++) p.tint[p.tint.length - 3 * (position.count - i) + c] *= k; }
    for (let i = 0; i < 9; i++) p.add(new THREE.ConeGeometry(0.018, i < 5 ? 0.09 : 0.12, 5).translate(0, 0.045, 0), at.clone().multiply(M().makeTranslation(0, 0.08, 0)).multiply(M().makeRotationY(i * 1.3)).multiply(M().makeRotationZ(i < 5 ? 0.75 : 0.3)), i % 2 ? [0.3, 0.95, 0.25] : [0.2, 0.7, 0.2]);
    p.add(new THREE.TorusGeometry(0.083, 0.009, 6, 16).rotateX(Math.PI / 2), at, [0.5, 0.5, 0.52]);
    p.add(new THREE.SphereGeometry(0.02, 8, 6), at.clone().multiply(M().makeTranslation(0, 0.18, 0)), [3.6, 1, 0.2]);
  },
  pines: (p) => { for (const [x, y, a] of [[-0.12, 0, 0.25], [0.12, 0.02, -0.25]]) SHAPES.pine(p, M().makeTranslation(x, y, 0).multiply(M().makeRotationZ(a)).multiply(M().makeScale(1.35, 1.35, 1.35))); },
  mine, stinker,
  mines: (p) => { for (const [x, y, z, a] of [[-0.13, -0.08, 0.03, 0.2], [0.13, -0.08, 0, -0.2], [0, 0.1, 0, 0.1]]) mine(p, M().makeTranslation(x, y, z).multiply(M().makeRotationX(0.5)).multiply(M().makeRotationZ(a))); },
  gas: (p) => stinker(p, M().makeRotationZ(0.2).multiply(M().makeScale(1.9, 1.9, 1.9))),
  // Spydet peker mot minus z.
  spear: (p, at) => pile(p, spearCraft, at),
  spears: (p) => { for (const a of [-0.35, 0.35]) SHAPES.spear(p, M().makeRotationZ(a).multiply(M().makeTranslation(0, 0.12, 0)).multiply(M().makeRotationX(Math.PI / 2)).multiply(M().makeScale(0.85, 0.85, 0.85))); },
  // Sverdet, stående med spissen opp.
  sword: (p) => pile(p, swordCraft, M().makeTranslation(0, -0.05, 0).multiply(M().makeScale(1.05, 0.92, 1.05))),
  // Hammeren, med neven i origo og hodet oppover y, slik hammer.js vil ha den.
  hammer: (p) => pile(p, hammerCraft, M()),
  // Rusten er mørk, så på bakken er røret lysere enn i hånden.
  pipe: (p) => { const n = p.tint.length; pile(p, pipeCraft, M().makeTranslation(0, -0.28, 0)); for (let i = n; i < p.tint.length; i++) p.tint[i] = Math.min(1.5, 2.6 * p.tint[i]); },
  // Buen står på høykant og ses fra siden, med strengen bort fra pilene.
  bow: (p) => bowShape((g, tint) => p.add(g, M().makeRotationY(-Math.PI / 2), tint.map((c) => c * 1.6))),
  // Skjoldet: spisst nede, av planker, med jernkant og en knott i midten.
  shield: (p) => {
    const edge = [[-0.2, 0.2], [0, 0.25], [0.2, 0.2], [0.19, -0.02], [0.11, -0.19], [0, -0.3], [-0.11, -0.19], [-0.19, -0.02]];
    const plate = (k, z, deep, tint) => p.add(new THREE.ExtrudeGeometry(new THREE.Shape(edge.map(([x, y]) => new THREE.Vector2(x * k, y * k))), { depth: deep, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }), M().makeTranslation(0, 0, z), tint);
    plate(1.1, -0.02, 0.03, [0.5, 0.54, 0.62]);
    plate(0.96, -0.005, 0.03, [1.05, 0.62, 0.3]);
    for (const x of [-0.07, 0.07]) p.box([x, -0.02, 0.036], [0.008, 0.4, 0.01], { tint: [0.4, 0.22, 0.1] });
    p.add(new THREE.SphereGeometry(0.06, 14, 8), M().makeTranslation(0, 0, 0.03), [1.2, 0.95, 0.35]);
  },
  gatling: (p) => { const g = new Pile(); whole(g); p.add(g.geometry().translate(0, -0.1, 0.35).rotateY(Math.PI / 2), M(), [1, 1, 1]); p.tint.splice(-g.tint.length, g.tint.length, ...g.tint); },
  gull: (p) => goldNut(p, M().makeScale(1.35, 1.35, 1.35), [1.35, 0.72, 0.07]),
};
const HALO = { pipe: [0.7, 0.26, 0.1], mines: [0.8, 0.12, 0.05], gas: [0.35, 0.7, 0.06], gatling: [0.8, 0.5, 0.1], ild: [0.8, 0.25, 0.05], strom: [0.4, 0.2, 0.9], syre: [0.2, 0.7, 0.1], ammo: [0.1, 0.5, 0.8], nuts: [0.7, 0.32, 0.08], bananas: [0.6, 0.5, 0.1], bazooka: [0.75, 0.16, 0.08], pines: [0.65, 0.42, 0.05], spears: [0.15, 0.55, 0.6], sword: [0.15, 0.5, 0.85], hammer: [0.8, 0.1, 0.08], bow: [0.75, 0.28, 0.05], shield: [0.3, 0.42, 0.65] };
// Høye ting må stå litt annerledes over gulvet enn de små.
const STANDS = { pipe: [0.45, 1.05], hammer: [0.2, 0.62], sword: [0.36, 1.05], bow: [0.55, 0.9], spears: [0.62, 0.8], shield: [0.55, 1.05] };

export class Pickups {
  constructor(group, spots, light, map) {
    Object.assign(this, { group, light, time: 0 });
    this.list = spots.map((spot) => {
      const base = spot.y;
      const mesh = this.shape(spot.kind, map);
      mesh.material.uniforms.uLit.value.set(...lightAt(light, spot.x, base + 0.6, spot.z)).addScalar(0.35);
      group.add(mesh);
      return { spot, mesh, base, size: 1 };
    });
    // Skinnet rundt alle sammen er ett kall.
    this.halos = look.billboards(spots.map(({ kind, x, y, z }) => ({ place: [x, y + 0.5, z, 0], size: [1.3, 1.3], tint: [...HALO[kind], 0] })), look.halo());
    group.add(this.halos);
    // Gullkokosnøtten, og skinnet som synes gjennom veggene.
    this.gold = this.shape('gull', map, { pale: 0.35, bright: 1.3, glow: 0.12, shine: 0.6 });
    this.gold.visible = false;
    const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
    const pen = canvas.getContext('2d');
    const round = pen.createRadialGradient(64, 64, 4, 64, 64, 62);
    for (const [at, a] of [[0, 1], [0.18, 0.55], [0.45, 0.16], [1, 0]]) round.addColorStop(at, `rgba(255, 196, 70, ${a})`);
    pen.fillStyle = round;
    pen.fillRect(0, 0, 128, 128);
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.beacon.renderOrder = 18;
    this.beacon.visible = false;
    group.add(this.gold, this.beacon);
  }

  shape(kind, map, more) {
    const pile = new Pile();
    SHAPES[kind](pile);
    return pile.mesh(lit(map, { pale: 0.9, bright: 1.7, shine: 0.35, ...more }));
  }

  // on er om runden er i gang. gold er { at, held }: hvor gullet er, og om noen bærer det.
  // me er deg: det du mangler, lyser sterkere.
  update(delta, on, gold, eye, me) {
    this.time += delta;
    const missing = { ammo: me.rounds < 6, bananas: me.health < 1.6 };
    const { size } = this.halos.geometry.attributes;
    for (const [i, p] of this.list.entries()) {
      const here = on && p.spot.away <= 0;
      p.size += ((here ? 1 : 0) - p.size) * Math.min(1, delta * (here ? 7 : 16));
      p.mesh.visible = p.size > 0.03;
      const wide = p.size * (missing[p.spot.kind] ? 2.3 + 0.5 * Math.sin(this.time * 6) : 1.3);
      size.setXY(i, wide, wide);
      if (!p.mesh.visible) continue;
      const [low, big] = STANDS[p.spot.kind] ?? [0.45, 1];
      p.mesh.scale.setScalar(p.size * big);
      p.mesh.position.set(p.spot.x, p.base + low + 0.05 * Math.sin(this.time * 2.2 + p.spot.id), p.spot.z);
      p.mesh.rotation.y = this.time * 1.3 + p.spot.id;
    }
    size.needsUpdate = true;
    this.beacon.visible = Boolean(gold);
    this.gold.visible = Boolean(gold) && !gold.held;
    if (!gold) return;
    const beat = 1 + 0.14 * Math.sin(this.time * 6);
    const far = gold.at.distanceTo(eye);
    this.beacon.position.copy(gold.at);
    this.beacon.scale.setScalar(beat * Math.max(gold.held ? 1.4 : 1.9, 0.2 * far));
    this.beacon.material.opacity = gold.held ? 0.6 : THREE.MathUtils.clamp(far / 6, 0.3, 1); // helt nær skal du se nøtta og ikke bare lyset
    this.gold.position.copy(gold.at).y += 0.06 * Math.sin(this.time * 3);
    this.gold.rotation.y = this.time * 2.4;
    this.gold.material.uniforms.uLit.value.setScalar(1.1);
  }

  dispose() { this.beacon.material.map.dispose(); this.beacon.material.dispose(); }
}

// Lyset fra taket der det store våpenet kommer. Det blinker når det er på vei, og står når våpenet ligger der.
export class Beam {
  constructor(group, { x, y, z }, high, tone = new THREE.Color(1, 0.42, 0.14)) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, high, 24, 1, true).translate(0, high / 2, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uTone: { value: tone } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uOn, uTime; uniform vec3 uTone; varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
          float bands = 0.75 + 0.25 * sin(vUv.y * 26.0 + uTime * 5.0);
          gl_FragColor = vec4(uTone * uOn * soft * bands * (0.75 - 0.4 * vUv.y), 1.0);
        }`,
    }));
    this.mesh.position.set(x, y, z);
    this.mesh.renderOrder = 17;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  update(delta, coming, lies) {
    const { uOn, uTime } = this.mesh.material.uniforms;
    uTime.value += delta;
    const want = lies ? 1 : coming ? 0.35 + 0.35 * Math.sin(uTime.value * 7) : 0;
    uOn.value += (want - uOn.value) * Math.min(1, delta * 9);
    this.mesh.visible = uOn.value > 0.02;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- Stjernene rundt hodet på den som er dunket ---

let ring = null;
export function stars() {
  if (!ring) {
    const five = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin(i * Math.PI / 5), Math.cos(i * Math.PI / 5)).multiplyScalar(i % 2 ? 0.032 : 0.075)));
    ring = look.join([0, 1, 2, 3].map((i) => new THREE.ShapeGeometry(five).translate(0, 0, 0.27).applyMatrix4(M().makeRotationY(i * Math.PI / 2))));
  }
  return new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#ffd84a', side: THREE.DoubleSide }));
}

// --- Ordene som flyr opp der noe skjer ---

export class Marks {
  constructor(group) {
    this.list = Array.from({ length: 5 }, () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 128 });
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
      mesh.visible = false;
      mesh.renderOrder = 22;
      group.add(mesh);
      return { mesh, map, pen: canvas.getContext('2d'), age: 9, long: 1 };
    });
    this.next = 0;
  }

  show(at, words, colour, eye, { big = 1, long = 1.1 } = {}) {
    const m = this.list[this.next++ % this.list.length];
    const { pen } = m;
    pen.clearRect(0, 0, 512, 128);
    pen.font = `900 ${Math.min(92, 860 / words.length)}px ui-rounded, system-ui, sans-serif`;
    Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineWidth: 16, lineJoin: 'round', strokeStyle: 'rgba(20, 10, 5, .9)', fillStyle: colour });
    pen.strokeText(words, 256, 66);
    pen.fillText(words, 256, 66);
    m.map.needsUpdate = true;
    Object.assign(m, { age: 0, long, at: V(at.x, at.y + 0.35, at.z), big: big * 0.26 * Math.max(2.5, at.distanceTo(eye)) });
  }

  update(delta) {
    for (const m of this.list) {
      m.age += delta;
      m.mesh.visible = m.age < m.long;
      if (!m.mesh.visible) continue;
      m.mesh.position.copy(m.at).y += 0.6 * Math.sqrt(m.age);
      const s = m.big * smooth(m.age, 0, 0.1) * (1.25 - 0.25 * smooth(m.age, 0.08, 0.22));
      m.mesh.scale.set(s, s * 0.25, 1);
      m.mesh.material.opacity = 1 - smooth(m.age, m.long - 0.35, m.long);
    }
  }

  dispose() { for (const m of this.list) { m.map.dispose(); m.mesh.material.dispose(); } }
}

// --- Liv og skudd ---

// En liten plate over pistolen: hjertene, og under dem alt du bærer, med det du holder i lys. Skuddene står på pistolen selv. På skjermen står den nede i bildet.
export class Gauge {
  constructor(game, group, law = DUEL) {
    Object.assign(this, { game, law });
    const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 144 });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.pen = canvas.getContext('2d');
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.168, 0.063), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false }));
    this.mesh.renderOrder = 901;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  // list er det du bærer, og held det du har i høyre hånd.
  // ready er om du kan kaste det nå.
  update(on, p, gold, list, held, ready = true) {
    const { game, mesh, law } = this;
    const big = game.quest?.chapter?.arms?.gat;
    const gun = game.bow.owned ? game.bow.root : big?.owned ? big.root : game.blaster.root;
    mesh.visible = on && !game.trip && (!game.inVR || gun.visible);
    if (!mesh.visible) return;
    if (game.inVR) mesh.position.set(gun === big?.root ? 0.2 : 0, gun === big?.root ? 0.13 : 0.2, 0.02).applyMatrix4(gun.matrixWorld);
    else mesh.position.set(0, -0.235, -0.5).applyMatrix4(game.camera.matrixWorld);
    mesh.quaternion.setFromRotationMatrix(M().lookAt(game.head, mesh.position, V(0, 1, 0)));
    const state = [Math.ceil(p.health * 2 - 0.01), Math.ceil(p.bubble * 4), gold, held, ready, p.endless, ...list.map((k) => p[k])].join();
    if (state === this.seen) return;
    this.seen = state;
    const { pen } = this;
    pen.clearRect(0, 0, 384, 144);
    pen.fillStyle = gold ? 'rgba(74, 48, 4, .82)' : 'rgba(6, 10, 10, .72)';
    pen.beginPath();
    pen.roundRect(2, 2, 380, 140, 26);
    pen.fill();
    // Boblen er streken over hjertene.
    const [y, r] = law.bubble ? [50, 21] : [38, 25];
    for (let i = 0; i < (law.bubble?.holds ?? 0); i++) {
      const wide = 356 / law.bubble.holds;
      const part = (much, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(16 + i * wide, 11, Math.max(0, (wide - 6) * much), 12, 5); pen.fill(); };
      part(1, p.bubble > 0 ? 'rgba(255, 255, 255, .16)' : 'rgba(255, 90, 60, .5)');
      if (p.bubble > i) part(Math.min(1, p.bubble - i), '#7fe4ff');
    }
    for (let i = 0; i < law.health; i++) {
      const full = p.health - i > 0.75 ? 1 : p.health - i > 0.2 ? 0.5 : 0;
      heart(pen, 38 + i * 60, y, r, 'rgba(255, 255, 255, .16)', 1);
      if (full) heart(pen, 38 + i * 60, y, r, gold ? GOLD : '#ff5a4a', full);
    }
    // Hvor mange du har igjen av det du holder. Sverdet og hammeren tar aldri slutt.
    const counts = held && list.includes(held) && (law.carry[held].most > 1 || held === 'pines');
    if (p.endless) forever(pen, 338, y + 2);
    else if (counts) write(pen, `x${p[held]}`, 366, y + 4, 46, !p[held] ? '#ff5a4a' : ready ? '#ffb35c' : '#8a7f6c', { align: 'right', weight: 800 });
    const step = Math.min(52, 356 / Math.max(1, list.length));
    list.forEach((kind, i) => {
      const x = 192 + (i - (list.length - 1) / 2) * step;
      if (kind === held) { pen.fillStyle = 'rgba(255, 201, 77, .95)'; pen.beginPath(); pen.roundRect(x - 24, 82, 48, 50, 12); pen.fill(); }
      icon(pen, kind, x, 107, kind === held ? '#1c1204' : '#c9bfa8');
    });
    this.map.needsUpdate = true;
  }

  dispose() { this.map.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// Ammoen tar aldri slutt.
function forever(pen, x, y) {
  Object.assign(pen, { strokeStyle: '#ffb35c', lineWidth: 8, lineCap: 'round', lineJoin: 'round' });
  pen.beginPath();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, k = 1 + Math.sin(a) ** 2; pen.lineTo(x + (28 * Math.cos(a)) / k, y + (38 * Math.sin(a) * Math.cos(a)) / k); }
  pen.stroke();
}

// Små tegn for det du bærer, omtrent 40 punkter høye.
function icon(pen, kind, x, y, colour) {
  pen.save();
  pen.translate(x, y);
  Object.assign(pen, { fillStyle: colour, strokeStyle: colour, lineWidth: 5, lineCap: 'round', lineJoin: 'round' });
  const line = (...p) => { pen.beginPath(); p.forEach(([a, b], i) => (i ? pen.lineTo(a, b) : pen.moveTo(a, b))); pen.stroke(); };
  const ball = (a, b, rx, ry = rx) => { pen.beginPath(); pen.ellipse(a, b, rx, ry, 0, 0, 7); pen.fill(); };
  if (kind === 'nuts') { ball(0, 3, 14); pen.globalCompositeOperation = 'destination-out'; for (const [a, b] of [[-5, 0], [5, 0], [0, 8]]) ball(a, b, 2.5); }
  if (kind === 'pines') { ball(0, 6, 11, 14); for (const a of [-9, 0, 9]) line([0, -7], [a, -18]); }
  if (kind === 'mines') { pen.beginPath(); pen.arc(0, 8, 15, Math.PI, 0); pen.fill(); pen.fillRect(-19, 9, 38, 6); ball(0, -12, 4); }
  if (kind === 'gas') { ball(0, 4, 10, 12); for (let i = 0; i < 9; i++) { const a = i * 0.698; line([9 * Math.sin(a), 4 + 11 * Math.cos(a)], [15 * Math.sin(a), 4 + 17 * Math.cos(a)]); } }
  if (kind === 'spears') { line([-13, 15], [8, -9]); pen.beginPath(); pen.moveTo(16, -18); pen.lineTo(12, -3); pen.lineTo(2, -12); pen.fill(); }
  if (kind === 'sword') { line([-5, 5], [15, -16]); line([-12, -3], [2, 12]); line([-8, 8], [-15, 16]); }
  if (kind === 'hammer') { pen.fillRect(-16, -17, 32, 15); line([0, 0], [0, 17]); }
  if (kind === 'pipe') { pen.lineWidth = 7; line([-6, 17], [-6, -11], [12, -11]); pen.lineWidth = 4; line([-13, 3], [1, 3]); line([12, -17], [12, -5]); }
  if (kind === 'arrows') { pen.beginPath(); pen.arc(-8, 0, 19, -1.15, 1.15); pen.stroke(); line([0, -17], [-6, 0], [0, 17]); line([-12, 0], [16, 0]); }
  if (kind === 'rockets') { pen.fillRect(-18, -6, 28, 12); pen.beginPath(); pen.moveTo(10, -10); pen.lineTo(19, 0); pen.lineTo(10, 10); pen.fill(); line([-4, 6], [-4, 15]); }
  if (kind === 'gatling') { for (const b of [-9, -2, 5]) line([-8, b], [18, b]); ball(-10, -2, 7, 11); line([-10, -2], [-16, 14]); }
  pen.restore();
}

function heart(pen, x, y, r, colour, part) {
  pen.save();
  pen.beginPath();
  pen.rect(x - r, y - r, 2 * r * part, 2 * r + 4);
  pen.clip();
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(x, y + r * 0.85);
  pen.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  pen.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.85);
  pen.fill();
  pen.restore();
}

// --- Hvor skuddet kom fra ---

// En bue i kanten av synet som peker mot den som traff deg. Den varer kort, og bildet rister aldri.
export class Sting {
  constructor(game, group) {
    this.game = game;
    this.left = 0;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uWay: { value: 0 }, uOn: { value: 0 }, uSoft: { value: 0 } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uWay, uOn, uSoft; varying vec2 vAt;
        void main() {
          float r = length(vAt), a = atan(vAt.x, vAt.y) - uWay; a = atan(sin(a), cos(a));
          float arc = smoothstep(0.62, 0.2, abs(a)) * smoothstep(0.7, 0.78, r) * smoothstep(0.98, 0.84, r);
          gl_FragColor = vec4(1.0, 0.32, 0.12, arc * uOn * 0.85);
          if (uSoft > 0.5) gl_FragColor.rgb = vec3(1.0, 0.8, 0.25);
        }`,
    }));
    this.mesh.renderOrder = 899;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  hit(from) { this.show(from, 0.9, 0); }

  // Noen sikter på deg fra et sted du ikke ser. Den er gul, og et treff er rødt.
  warn(from) { if (!(this.left > 0 && !this.mesh.material.uniforms.uSoft.value)) this.show(from, 1.3, 1); }

  show(from, left, soft) {
    this.from = { x: from.x, z: from.z };
    this.left = left;
    this.mesh.material.uniforms.uSoft.value = soft;
  }

  update(delta) {
    const { game, mesh } = this;
    this.left = Math.max(0, this.left - delta);
    mesh.visible = this.left > 0;
    if (!mesh.visible) return;
    mesh.position.set(0, 0, -0.7).applyMatrix4(game.camera.matrixWorld);
    game.camera.getWorldQuaternion(mesh.quaternion);
    mesh.scale.setScalar(game.inVR ? 0.62 : 0.66);
    const { head, forward } = game;
    // Rett fram er opp i buen, og bak deg er ned.
    mesh.material.uniforms.uWay.value = Math.atan2(forward.x, -forward.z) * -1 + Math.atan2(this.from.x - head.x, -(this.from.z - head.z));
    mesh.material.uniforms.uOn.value = Math.min(1, this.left * 2);
  }
}

// --- Skiltet ---

// Skiltet du skyter på for å begynne. Etter runden viser det tabellen og prisene. Utseendet kommer fra tavlestil.js.
export class Sign {
  constructor(group, { size = [2.3, 1.29], dots = [1024, 576], tone = style.SUN } = {}) {
    Object.assign(this, style.mounted(size, dots, tone), { dots, tone, wait: 0 });
    group.add(this.root);
    Object.assign(this, { shown: 1, want: 1, hit: 0, time: 0, position: V(0, 1.25, 0), radius: 0.75 });
  }

  // at er stedet, og eye den som skal kunne lese det.
  put(at, eye) {
    this.position.copy(at);
    this.root.rotation.set(0, Math.atan2(eye.x - at.x, eye.z - at.z), 0);
  }

  get open() { return this.want === 1 && this.shown > 0.9; }

  update(delta) {
    this.time += delta;
    this.hit = Math.max(0, this.hit - delta * 2);
    this.shown += THREE.MathUtils.clamp(this.want - this.shown, -delta * 3, delta * 2.4);
    this.root.visible = this.shown > 0.02;
    const k = smooth(this.shown, 0, 1);
    this.root.position.copy(this.position).y += 0.03 * Math.sin(this.time * 1.6) + 1.6 * (1 - k);
    this.root.scale.setScalar(Math.max(0.01, k));
    this.root.rotation.x = -0.3 * this.hit * Math.cos(this.time * 24);
    // Bildene av figurene var ikke kommet, så det males på nytt til de er det.
    if (this.late && (this.wait -= delta) < 0) this.late();
  }

  // Maler med draw, som svarer nei så lenge et bilde mangler.
  paint(draw) {
    const go = () => {
      style.backdrop(this.pen, ...this.dots, this.tone);
      this.late = draw(this.pen) ? null : go;
      this.wait = 0.4;
      this.map.needsUpdate = true;
    };
    go();
  }

  // Før den første runden. crew er alle som er med: { figure, tone, name, you }.
  welcome(best, leader, vr, goal, crew = [], lives = 0) {
    this.paint((pen) => {
      style.headline(pen, DUEL_NAME.toUpperCase(), 512, 84, 118, style.SUN, { room: 940 });
      const wide = style.write(pen, 'EVERY APE FOR ITSELF', 512, 166, 34, style.SOFT, { align: 'center' });
      pen.fillStyle = style.SOFT;
      for (const s of [-1, 1]) pen.fillRect(512 + s * (wide / 2 + 85) - 60, 164, 120, 3);
      const step = Math.min(164, 940 / Math.max(1, crew.length));
      const size = step - 42;
      const all = crew.map((c, i) => {
        const x = 512 + (i - (crew.length - 1) / 2) * step;
        style.write(pen, c.you ? 'YOU' : c.name.toUpperCase(), x, 208 + size + 20, 26, c.you ? style.LEAF : style.PALE, { align: 'center', room: step - 10 });
        return style.portrait(pen, c.figure, x - size / 2, 204, size, c.tone, { lit: c.you });
      });
      style.button(pen, vr ? 'SHOOT ME TO START' : `${named('CLICK')} TO START`, 152, 370, 720, 98);
      const right = lives ? `${lives} ${lives === 1 ? 'LIFE' : 'LIVES'}. LAST APE WINS` : goal ? `FIRST TO ${goal} WINS` : leader ? `LEADER ${leader.who.toUpperCase()} ${leader.text}` : best ? `BEST ${best}` : 'MOST POINTS WINS';
      style.chip(pen, vr ? 'HOLD THE TRIGGER: BIG SHOT' : `HOLD ${named('CLICK')}: BIG SHOT`, 36, 526, 30, style.ICE, { align: 'left', room: 520 });
      style.chip(pen, right, 988, 526, 30, style.SUN, { align: 'right', room: 420 });
      return all.every(Boolean);
    });
  }

  // Før en runde med lag: laget til venstre er blått, og det til høyre oransje. Under det andre laget er knappen for å bytte. crew har side i tillegg.
  sides(crew, vr, { goal, lives, bombs }) {
    const mine = crew.find((c) => c.you)?.side;
    this.other = 3 - mine;
    this.paint((pen) => {
      style.headline(pen, 'VS', 512, 66, 62, style.SOFT);
      const all = [1, 2].flatMap((s) => {
        const [x, wide] = [s === 1 ? 24 : 532, 468];
        const { name, tone } = SIDES[s];
        style.headline(pen, name, x + wide / 2, 62, 88, tone, { room: wide - 60 });
        style.panel(pen, x, 112, wide, 244, { tone, lit: s === mine, edge: s === mine ? 5 : 2, round: 20 });
        const team = crew.filter((c) => c.side === s);
        const step = Math.min(112, (wide - 24) / Math.max(1, team.length));
        const size = step - 14;
        const seen = team.map((c, i) => {
          const at = x + wide / 2 + (i - (team.length - 1) / 2) * step;
          style.write(pen, c.you ? 'YOU' : c.name.toUpperCase(), at, 126 + size + 20, 23, c.you ? style.LEAF : style.PALE, { align: 'center', room: step - 8 });
          return style.portrait(pen, c.figure, at - size / 2, 126, size, tone, { lit: c.you });
        });
        if (s === mine) style.write(pen, 'YOUR TEAM', x + wide / 2, 322, 36, tone, { align: 'center', weight: 900 });
        else style.button(pen, 'SWITCH TEAM', x + 60, 292, wide - 120, 56, { tone });
        return seen;
      });
      style.button(pen, vr ? 'SHOOT ME TO START' : `${named('CLICK')} TO START`, 152, 378, 720, 98);
      const right = lives ? `${lives} ${lives === 1 ? 'LIFE' : 'LIVES'} EACH. LAST TEAM WINS` : bombs ? `FIRST TO ${goal} BOOMS` : goal ? `FIRST TO ${goal} WINS` : 'MOST BONKS WINS';
      style.chip(pen, bombs ? 'CARRY THE BOMB TO THEIR CAMP' : 'BONK THE OTHER TEAM', 24, 530, 29, style.ICE, { align: 'left', room: 550 });
      style.chip(pen, right, 1000, 530, 29, style.SUN, { align: 'right', room: 410 });
      return all.every(Boolean);
    });
  }

  // Hvilket lag du bytter til når du sikter dit, eller null når det ikke er på knappen.
  sideAt(from, way) {
    const { root } = this;
    root.updateMatrixWorld();
    const [a, b] = [root.worldToLocal(from.clone()), root.worldToLocal(from.clone().add(way))];
    const k = a.z / (a.z - b.z);
    if (!(k > 0)) return null;
    const [x, y] = [(0.5 + (a.x + k * (b.x - a.x)) / 2.3) * 1024, (0.5 - (a.y + k * (b.y - a.y)) / 1.29) * 576];
    const left = this.other === 1 ? 24 : 532;
    return x > left + 40 && x < left + 428 && y > 284 && y < 356 ? this.other : null;
  }

  // Dere er flere, og en av dere er klar. me er om du er det, names de som er klare når du ikke er det, og ellers dem vi venter på.
  gather({ left, me, names }, vr) {
    this.paint((pen) => {
      const who = names.join(' AND ').toUpperCase();
      style.headline(pen, me ? 'YOU ARE READY' : `${who || 'YOUR FRIEND'} ${names.length > 1 ? 'ARE' : 'IS'} READY`, 512, 78, 70, me ? style.LEAF : style.SUN, { room: 960 });
      // Ringen tømmes mens dere venter.
      Object.assign(pen, { lineWidth: 18, lineCap: 'round', strokeStyle: 'rgba(147, 180, 196, .22)' });
      pen.beginPath(); pen.arc(512, 238, 106, 0, Math.PI * 2); pen.stroke();
      pen.strokeStyle = style.SUN;
      pen.beginPath(); pen.arc(512, 238, 106, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / 10)); pen.stroke();
      style.headline(pen, String(left), 512, 246, 138);
      if (me) style.write(pen, who ? `WAITING FOR ${who}` : 'HERE WE GO', 512, 424, 54, style.ICE, { align: 'center', weight: 900, room: 940 });
      else style.button(pen, vr ? 'SHOOT ME: READY' : `${named('CLICK')}: READY`, 172, 372, 680, 98);
      style.chip(pen, 'PICK WHO YOU ARE', 512, 530, 30);
      return true;
    });
  }

  // Du har valgt en annen bane på tavla.
  travel(name, vr) {
    this.paint((pen) => {
      style.write(pen, 'NEXT STOP', 512, 100, 46, style.SOFT, { align: 'center' });
      style.headline(pen, name, 512, 214, 132, style.SUN, { room: 940 });
      // Piler som peker mot banen.
      Object.assign(pen, { strokeStyle: style.ICE, lineWidth: 10, lineCap: 'round', lineJoin: 'round' });
      for (let i = 0; i < 5; i++) { pen.globalAlpha = 0.25 + 0.17 * i; pen.beginPath(); pen.moveTo(434 + i * 36, 298); pen.lineTo(452 + i * 36, 318); pen.lineTo(434 + i * 36, 338); pen.stroke(); }
      pen.globalAlpha = 1;
      style.button(pen, vr ? 'SHOOT ME TO GO' : `${named('CLICK')} TO GO`, 172, 392, 680, 104);
      return true;
    });
  }

  // Etter runden: alle, hva de fikk, og prisen deres. crew er som i welcome, med id.
  // match er for lag: { ahead, tally, teams }, der teams er alle med laget sitt og den beste først.
  result(table, awards, you, record, again, vr, crew = [], match = null) {
    if (match) { this.teamed(match, awards, you, again, vr, crew); return; }
    this.paint((pen) => {
      const won = table[0] === you;
      style.headline(pen, won ? 'YOU WIN!' : `${table[0].name.toUpperCase()} WINS!`, 36, 64, 84, won ? style.LEAF : style.SUN, { align: 'left', room: 660 });
      if (record) style.chip(pen, 'NEW RECORD', 988, 64, 36, style.SUN, { align: 'right' }); else style.write(pen, 'POINTS', 972, 72, 34, style.SOFT, { align: 'right' });
      const all = table.slice(0, 5).map((p, i) => {
        const y = 122 + i * 70;
        const c = crew.find((o) => o.id === p.id);
        const mine = p === you;
        style.panel(pen, 28, y, 968, 63, { tone: mine ? style.LEAF : i ? style.ICE : style.SUN, lit: mine, edge: mine ? 4 : 2, round: 14 });
        // De tre beste får medalje.
        if (i < 3) { pen.fillStyle = ['#ffc94d', '#c9d6de', '#d98f5a'][i]; pen.beginPath(); pen.arc(68, y + 32, 24, 0, Math.PI * 2); pen.fill(); }
        style.write(pen, String(i + 1), 68, y + 34, 34, i < 3 ? '#141006' : style.SOFT, { align: 'center', weight: 900 });
        const here = style.portrait(pen, c?.figure, 106, y + 5, 53, c?.tone);
        style.write(pen, p.name.toUpperCase(), 176, y + 34, 40, mine ? style.LEAF : style.PALE, { room: 280 });
        if (awards.get(p.id)) style.chip(pen, awards.get(p.id).toUpperCase(), 860, y + 32, 27, style.SUN, { align: 'right', room: 390 });
        style.write(pen, String(p.score), 972, y + 34, 50, i && !mine ? style.PALE : style.SUN, { align: 'right', weight: 900 });
        return here;
      });
      if (again) style.button(pen, vr ? 'SHOOT ME TO PLAY AGAIN' : `${named('CLICK')} TO PLAY AGAIN`, 202, 484, 620, 72);
      return all.every(Boolean);
    });
  }

  // Etter en runde med lag: hvem som vant, poengene, og alle på hvert lag med det de gjorde.
  teamed({ ahead, tally, teams }, awards, you, again, vr, crew) {
    this.paint((pen) => {
      const mine = teams.find((p) => p.id === you.id)?.side;
      const words = !ahead ? 'A DRAW!' : ahead === mine ? 'YOUR TEAM WINS!' : `${SIDES[ahead].name} WINS!`;
      style.headline(pen, words, 512, 58, 84, ahead ? SIDES[ahead].tone : style.SUN, { room: 940 });
      const all = [1, 2].flatMap((s) => {
        const [x, wide] = [s === 1 ? 24 : 532, 468];
        const { name, tone } = SIDES[s];
        style.panel(pen, x, 112, wide, 362, { tone, lit: s === ahead, edge: s === ahead ? 5 : 2, round: 20 });
        style.write(pen, name, x + 22, 150, 46, tone, { weight: 900, room: wide - 150 });
        style.write(pen, String(tally[s]), x + wide - 24, 150, 66, style.PALE, { align: 'right', weight: 900 });
        const team = teams.filter((p) => p.side === s).slice(0, 5);
        const step = Math.min(70, 282 / Math.max(1, team.length));
        return team.map((p, i) => {
          const y = 188 + i * step;
          const h = step - 8;
          const c = crew.find((o) => o.id === p.id);
          const me = p.id === you.id;
          const here = style.portrait(pen, c?.figure, x + 18, y, h, tone, { lit: me });
          const award = awards.get(p.id);
          style.write(pen, me ? 'YOU' : p.name.toUpperCase(), x + h + 34, y + (award ? h * 0.3 : h / 2), 32, me ? style.LEAF : style.PALE, { weight: 900, room: wide - h - 120 });
          if (award) style.write(pen, award.toUpperCase(), x + h + 34, y + h * 0.78, 21, style.SUN, { room: wide - h - 120 });
          style.write(pen, String(p.score), x + wide - 24, y + h / 2, 42, style.PALE, { align: 'right', weight: 900 });
          return here;
        });
      });
      if (again) style.button(pen, vr ? 'SHOOT ME TO PLAY AGAIN' : `${named('CLICK')} TO PLAY AGAIN`, 202, 492, 620, 70);
      return all.every(Boolean);
    });
  }

  dispose() { this.map.dispose(); }
}

// Tavla ved siden av skiltet: banen sett ovenfra. Du skyter på den for å bla til den neste.
export class Board extends Sign {
  constructor(group) { super(group, { size: [1.3, 1.3], dots: [640, 640], tone: style.ICE }); }

  // Bildet av banen, med kartet oppå i hjørnet. key er banen, og at er hvilken det er av many.
  show({ name, cells, lines, decks }, key, here, vr, at = 0, many = 1) {
    this.paint((pen) => {
      const [x, y, w, h] = [30, 100, 580, 402];
      style.headline(pen, name, 320, 54, 62, here ? style.SUN : style.ICE, { room: 580 });
      const seen = view(pen, key, x, y, w, h);
      Object.assign(pen, { strokeStyle: here ? style.SUN : style.ICE, lineWidth: 4 });
      pen.beginPath(); pen.roundRect(x, y, w, h, 22); pen.stroke();
      const [size, edge] = [176, 14];
      const [px, py] = [x + w - size - 14, y + h - size - 14];
      pen.fillStyle = 'rgba(4, 14, 20, .82)';
      pen.beginPath(); pen.roundRect(px, py, size, size, 16); pen.fill();
      const [xs, ys] = [cells.map((c) => c[0]), cells.map((c) => c[1])];
      const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1];
      const k = (size - 2 * edge) / Math.max(x1 - x0, y1 - y0);
      pen.save();
      pen.translate(px + size / 2 - k * (x0 + x1) / 2, py + size / 2 - k * (y0 + y1) / 2);
      pen.fillStyle = '#2f6f86';
      for (const [cx, cy] of cells) pen.fillRect(cx * k - 0.5, cy * k - 0.5, k + 1, k + 1);
      pen.fillStyle = '#ffc94d';
      for (const d of decks) pen.fillRect(d.x * k, d.y * k, d.w * k, d.h * k);
      Object.assign(pen, { strokeStyle: '#dff8ff', lineWidth: 2, lineCap: 'round' });
      pen.beginPath();
      for (const [ax, ay, bx, by] of lines) { pen.moveTo(ax * k, ay * k); pen.lineTo(bx * k, by * k); }
      pen.stroke();
      pen.restore();
      style.button(pen, vr ? 'SHOOT: NEXT MAP' : `${named('CLICK')}: NEXT MAP`, 80, 520, 480, 66, { tone: style.ICE });
      style.pages(pen, at, many, 320, 617);
      return seen;
    });
  }
}
