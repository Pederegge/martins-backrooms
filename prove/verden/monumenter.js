// De store steinformene i arenaen: fire kolosser som holder vakt på tribunen med hvert sitt ildkar, masken rundt den store porten, restene av taket, og hellene i sanden.
// Formene er laget med verktoy/monumenter.py. Alt er sydd sammen til ett stykke, og lyset regnes ut én gang når banen bygges.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import * as look from './flater.js';
import { lightOn } from './arenastein.js';
import { LIGHT } from './svake.js';
import { roll } from './smaatt.js';

// Kolossene, ansiktet rundt porten og restene av taket. Sett false her, så er hele arenaen som før, og ingenting annet må endres. ?statues=0 i adressen gjør det samme for én gang.
export const STATUES = true && new URLSearchParams(location.search).get('statues') !== '0';

const LEANS = 0.75; // så langt fra rett inn buene er vridd, i radianer
const HIGH = 0.93; // kolossene er litt mindre enn formen, så de er sju meter til toppen av hjelmen
let file = null;
export function loadMonuments() {
  if (!STATUES) return null;
  return (file ??= new GLTFLoader().loadAsync(new URL('./modeller/monumenter-2.glb', import.meta.url).href)
    .then((gltf) => Object.fromEntries(gltf.scene.children.map((mesh) => [mesh.name, mesh.geometry])))
    .catch((error) => { file = null; throw error; }));
}

// Hvor alt står. corners er hjørnene i muren, fra ring() i arena.js, og sides er de fire skrå sidene.
export function plan({ sides, corners, top, wall, slant, back }) {
  const list = [];
  for (const [i, { x, z, inward }] of sides.entries()) list.push({ shape: i % 2 ? 'koloss-brukket' : 'koloss', x: x - inward[0] * (slant + back), y: top, z: z - inward[1] * (slant + back), inward, size: HIGH, who: 0 });
  const kinds = ['lang', 'stump', 'midt', 'lang', 'midt', 'lang', 'midt', 'stump'];
  for (const [i, { x, z, inward }] of corners.entries()) {
    // To og to buer lener seg mot hverandre over hver av de rette sidene, så du ser dem fra siden og ikke rett forfra.
    const [a, b] = inward, w = (Math.abs(a) > Math.abs(b) ? -Math.sign(a * b) : Math.sign(a * b)) * LEANS;
    const way = [a * Math.cos(w) - b * Math.sin(w), a * Math.sin(w) + b * Math.cos(w)];
    list.push({ shape: `bue-${kinds[i]}`, x, y: wall - 1, z, inward: way, size: 1, flip: i % 3 === 1, who: 2 });
  }
  return list;
}

// Takbuen i hjørnet: radien og hvor høyt den går, i meter, målt midt i steinen.
export const FALLEN = { round: 2.45, top: 1.7 };

// Det som er hugget i muren: masken rundt den store porten, og takbuen som har falt ned i hjørnet ved siden av. Steinen er den samme som i muren, og de tegnes i ett med den, se carved i arenastein.js.
// gate er siden med porten, og next den til venstre for den. fires er ildkarene oppe på tribunen.
export function carve(mason, shapes, gate, next, fires) {
  const shape = (name) => shapes[LIGHT ? `${name}-lett` : name];
  const lit = (side) => (at, way, open) => {
    const l = lightOn(mason.light, side, at, way), [x, y, z] = side.place(...at), n = side.way(way);
    for (const f of fires) {
      const d = [f.x - x, f.y - y, f.z - z], far = Math.hypot(...d);
      l[9] += 0.35 * f.power * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / far + 0.1) * Math.max(0, 1 - far / f.reach) ** 1.5 / (far * far * 0.22 + 1.4);
    }
    const up = THREE.MathUtils.smoothstep(at[1], 2.4, 4), tooth = at[1] < 2.42 && Math.abs(at[0]) < 1.52 ? 3 : 1; // tennene er lysere enn resten
    l[9] = (l[9] + 0.02) * (1.6 + 0.9 * up);
    return [l, tooth * (0.12 + open * (0.2 + 0.85 * open))]; // brynet, nesa og tennene fanger lyset, og resten faller av
  };
  mason.carved(gate, shape('maske'), lit(gate));
  // Takbuen: et ribbein av store, kileformede steiner som spente over hjørnet. Den ligger inntil muren, halvt nede i sanden, og er brukket i fire.
  // Bitene stikker ut mindre enn de 28 centimeterne du uansett ikke kommer nærmere muren. Hver er siden, retningen, fra, til, hvor vridd den er og hvor mye den har flyttet seg, med lengder langs buen i meter.
  const { round: R, top } = FALLEN;
  for (const [side, way, from, to, tip, dx, dy] of [[gate, 1, 0.3, 1.65, -0.07, 0, 0.05], [gate, 1, 1.82, 3.5, 0.05, 0.1, -0.1], [next, -1, 0.3, 1.5, 0.06, 0, -0.04], [next, -1, 1.7, 3.4, -0.1, 0.08, -0.22]]) {
    const many = Math.round((to - from) / 0.72), mid = (from + to) / 2 / R;
    const spot = (t, r) => { // t er langs buen, og r er hvor langt ut fra midten av den
      const w = t / R, [x, y] = [Math.sin(w) * r - Math.sin(mid) * R, Math.cos(w) * r - Math.cos(mid) * R];
      return [way * (Math.sin(mid) * R + dx + x * Math.cos(tip) - y * Math.sin(tip) - side.half), top + dy + (Math.cos(mid) - 1) * R + x * Math.sin(tip) + y * Math.cos(tip)];
    };
    for (let i = 0; i < many; i++) {
      const [a, b] = [i, i + 1].map((k) => from + (to - from) * k / many), n = from * 31 + i * 3 + way;
      const torn = (end) => (end ? 0.16 * (roll(n + 4) - 0.3) : 0); // i endene er steinen brukket på skrå
      for (const [low, high, out] of [[R - 0.5, R + 0.36, 0.19 + 0.04 * roll(n)], [R + 0.37, R + 0.54, 0.265]]) {
        const [p, q] = [torn(i === 0), torn(i === many - 1)];
        const corners = [spot(a + p, low), spot(b + q, low), spot(b - q, high), spot(a - p, high)];
        if (corners.every(([, y]) => y < 0)) continue;
        mason.block(side, way > 0 ? corners : corners.reverse(), out, { foot: -0.05, bevel: 0.05, tone: 1.25 + 0.25 * roll(n + 7), chip: roll(n + 2) < 0.5 ? Math.floor(roll(n + 3) * 4) : -1 });
      }
    }
  }
}

// Steinhellene som stikker opp av sanden: der de er, hvor store de er, og hvor de er vridd. Målt fra midten av arenaen, utenom vannet, de brukne søylene og veien til sverdet.
const SLABS = [[-7.9, 1.3, 4, 3, 0.3], [-0.9, 8.1, 3.9, 2.8, -0.15], [6.4, 5.9, 3, 2.4, 0.5], [-6.3, -5.6, 3.2, 2.5, 0.75], [7.6, -2.6, 2.9, 3.4, -0.3], [-4.6, 11.2, 2.8, 2.2, 0.2], [3.2, -8.9, 3.6, 2.4, 0.12], [11.3, 1.6, 2.5, 3, 0.1]];
const LIFT = 0.021; // så høyt ligger de. Merkene for det som er farlig, ligger høyere, og ingen ser at føttene er litt nede i steinen

// En helle er fem eller seks biter med sprekker mellom. Hver bit er en flate, en mørk kant rundt den og en skygge ut på sanden. put får punktet og hvor åpent det er.
function slab([x, z, wide, deep, turn], n, put) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)], outline = [];
  for (let i = 0; i < 20; i++) { // en rektangel med brukne hjørner og kanter
    const w = (i + 0.5) / 20 * Math.PI * 2, k = 1 / Math.max(Math.abs(Math.cos(w)), Math.abs(Math.sin(w)));
    const r = Math.min(k, 1.28) * (0.84 + 0.2 * roll(n * 13 + i));
    outline.push([Math.cos(w) * r * wide / 2, Math.sin(w) * r * deep / 2]);
  }
  const hub = [(roll(n + 0.2) - 0.5) * wide * 0.35, (roll(n + 0.7) - 0.5) * deep * 0.35], cuts = [0, 5, 8, 13, 16].map((i) => i + (roll(n + i) > 0.6 ? 1 : 0));
  cuts.forEach((from, k) => {
    const to = cuts[k + 1] ?? cuts[0] + 20, ring = [hub];
    const split = (i) => { const p = outline[i % 20], t = 0.5; return [hub[0] + (p[0] - hub[0]) * t + 0.22 * (roll(n * 3 + i % 20) - 0.5), hub[1] + (p[1] - hub[1]) * t + 0.22 * (roll(n * 5 + i % 20) - 0.5)]; };
    ring.push(split(from)); for (let i = from; i <= to; i++) ring.push(outline[i % 20]); ring.push(split(to));
    const mid = [0, 1].map((a) => ring.reduce((t, p) => t + p[a], 0) / ring.length), tip = [roll(n + k * 3) - 0.5, roll(n + k * 5) - 0.5].map((t) => t * 0.008), sunk = 0.007 * roll(n + k * 7);
    const level = (by, y, open) => ring.map((p) => {
      const d = [mid[0] - p[0], mid[1] - p[1]], far = Math.hypot(...d), q = [p[0] + d[0] / far * by, p[1] + d[1] / far * by];
      return put([x + q[0] * c + q[1] * s, y < 0 ? 0.005 : LIFT - sunk + tip[0] * q[0] + tip[1] * q[1] - y, z - q[0] * s + q[1] * c], open, k + n * 7);
    });
    const [low, edge, top] = [level(-0.07, -1, 0), level(0.015, 0.003, 0.3), level(0.075, 0, 1)], centre = put([x + mid[0] * c + mid[1] * s, LIFT - sunk, z - mid[0] * s + mid[1] * c], 1, k + n * 7);
    const m = ring.length;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; for (const [a, b] of [[low, edge], [edge, top]]) put.tri(a[i], b[j], b[i]), put.tri(a[i], a[j], b[j]); put.tri(top[i], top[j], centre); }
  });
}

// Et ildkar av jern, med tykk kant og en fot.
const PAN = [[0.5, -1.0], [0.42, -0.85], [0.24, -0.7], [0.24, -0.5], [0.62, -0.38], [0.88, -0.12], [0.95, 0], [1, 0.02], [1, 0.12], [0.9, 0.12], [0.8, -0.05], [0, -0.12]];
const pan = () => new THREE.LatheGeometry(PAN.map((q) => new THREE.Vector2(...q)), 16);

// Et spyd og en standard til gruppene på tribunen, se banners i arena.js. Første form er stanga, og den andre duken.
const pole = (high, r) => new THREE.CylinderGeometry(r * 0.8, r, high, 5, 1, true).translate(0, high / 2, 0);
const blade = () => { const g = new THREE.OctahedronGeometry(1); return g.setIndex([...Array(g.attributes.position.count).keys()]); };
export function spear(high, seed) {
  const lean = 0.07 * Math.sin(seed * 7.3), tip = blade().scale(0.12, 0.36, 0.05).translate(0, high, 0);
  return [look.join([pole(high, 0.05), tip]).rotateZ(lean)];
}
export function standard(high, seed) {
  const lean = 0.05 * Math.sin(seed * 5.1), [W, H] = [1.15, 1.7], bar = high - 0.55;
  const cloth = new THREE.PlaneGeometry(W, H, 6, 5), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)], down = 0.5 - y / H, k = Math.round((x / W + 0.5) * 6);
    // Folder nedover, og en revet kant nederst.
    p.setXYZ(i, x * (1 - 0.1 * down), bar - 0.04 - down * (H - (k % 2 ? 0.3 : 0) - 0.16 * Math.abs(Math.sin(k * 2.7 + seed))), 0.07 + 0.07 * down * Math.sin(k * 1.9 + seed));
  }
  cloth.computeVertexNormals();
  const top = seed % 2
    ? [new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10).rotateX(Math.PI / 2).translate(0, high - 0.15, 0.02)]
    : [-1, 1].map((s) => blade().scale(0.3, 0.09, 0.04).rotateZ(s * 0.6).translate(s * 0.24, high - 0.12, 0)); // vinger
  const iron = [pole(high, 0.06), new THREE.BoxGeometry(W + 0.2, 0.07, 0.07).translate(0, bar, 0.03), blade().scale(0.06, 0.2, 0.04).translate(0, high + 0.14, 0), ...top];
  return [look.join(iron).rotateZ(lean), cloth.rotateZ(lean)];
}

// pans er ildkarene, og bowls ildfatene på søylene: { x, y, z, power }. lamps er lyskasterne. uBreak er illusjonen som ryker, se illusjon.js.
export function monuments(shapes, list, { pans, bowls, lamps, stone, uBreak, light, middle }) {
  const [position, normal, lit, index] = [[], [], [], []];
  const [p, n, m, q, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  for (const { shape, x, y, z, inward, size, flip, who, lit: near, form } of [...list.flatMap((o) => (o.parts ? o.parts.map((form, i) => ({ ...o, form, who: 4 + i })) : o)), ...pans.map((b) => ({ x: b.x, y: b.y - 1.1, z: b.z, inward: [1, 0], size: 1, who: 3 }))]) {
    const g = form ?? (who === 3 ? pan() : shapes[LIGHT ? `${shape}-lett` : shape]);
    const { position: at, normal: way, color } = g.attributes;
    const first = position.length / 3;
    q.setFromAxisAngle(up, Math.atan2(inward[0], inward[1]));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(size, size, size));
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i); n.fromBufferAttribute(way, i);
      if (flip) { p.x *= -1; n.x *= -1; }
      p.applyMatrix4(m); n.applyQuaternion(q).normalize();
      const open = color ? color.getX(i) : form ? 1 : 0.4;
      let warm = 0, cold = 0;
      for (const l of [...pans, ...bowls]) {
        d.set(l.x, l.y, l.z).sub(p);
        const far = d.length();
        // Ilden er stor, så lyset går litt rundt kantene.
        warm += l.power * Math.max(0, (d.dot(n) / far + 0.18) / 1.18) * Math.max(0, 1 - far / l.reach) ** 1.5 / (far * far * 0.22 + 1.4);
      }
      for (const l of lamps) {
        d.set(l.x, l.y + 2, l.z).sub(p);
        const far = d.length();
        cold += Math.max(0, d.dot(n) / far) ** 1.5 * Math.max(0, 1 - far / 46);
      }
      if (who === 0) warm *= p.y < y + 4 ? 1.7 : 1.15; // karet står lavt, så kappen får mest
      if (who === 2) { warm *= 1.7; cold *= 1.7; }
      if (who === 3) warm = p.y > y - 0.1 ? 1.6 : 0.5; // glør i kanten, mørkere under
      if (who > 3) { warm = warm * (0.08 + 1.8 * near) + (who === 5 ? 0.16 : 0.05); cold *= 0.15; } // i mørket er de bare omriss
      position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z);
      lit.push(Math.min(warm, 2.6) * open, cold * (0.25 + 0.75 * open), open, who);
    }
    const ids = g.index.array;
    for (let i = 0; i < ids.length; i += 3) index.push(first + ids[i], first + ids[i + (flip ? 2 : 1)], first + ids[i + (flip ? 1 : 2)]);
  }
  // Hellene får lyset sanden rundt dem har. lit er ilden, det kalde lyset, hvor åpent det er, og 10 pluss et tilfeldig tall for biten.
  const put = ([x, y, z], open, n) => {
    const l = light.at(middle + x, 0.1, middle + z, 0, 1, 0);
    position.push(middle + x, y, middle + z); normal.push(0, 1, 0);
    lit.push(l[9], l[0], open, 10 + roll(n));
    return position.length / 3 - 1;
  };
  put.tri = (a, b, c) => index.push(a, c, b);
  SLABS.forEach((one, n) => slab(one, n + 1, put));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 4));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uStone: { value: stone }, uBreak },
    vertexShader: /* glsl */`
      attribute vec4 lit; varying vec3 vN, vWorld; varying vec4 vLit;
      void main() { vN = normal; vWorld = position; vLit = lit; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStone, uNoise; uniform vec4 uLevels; uniform float uBreak;
      uniform sampler2D uCast, uHearth; uniform vec3 uTracksAt, uAmbient; uniform vec4 uSpots[2]; uniform float uRich, uGain;
      ${look.HEARTH}
      varying vec3 vN, vWorld; varying vec4 vLit;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), side = abs(n);
        // Formene står på skrå i verden. Mønsteret regnes langs dem, ellers hopper det fram og tilbake mellom to retninger på samme flate.
        const mat2 SLANT = mat2(0.7071, 0.7071, -0.7071, 0.7071);
        vec2 flat2 = SLANT * vWorld.xz, facing = abs(SLANT * n.xz);
        vec2 along = vec2(facing.x > facing.y ? flat2.y : flat2.x, vWorld.y);
        vec2 uv = side.y > 0.75 ? vWorld.xz : along;
        vec3 c = mix(texture2D(uStone, uv / 2.7, 3.0).rgb, texture2D(uStone, uv / 1.3).rgb, 0.35) * 1.15;
        float stain = texture2D(uNoise, vec2(uv.x, uv.y * 0.28) * 0.23).r;
        c *= 0.62 + 0.72 * smoothstep(0.2, 0.75, stain);
        // Skjøtene mellom blokkene de er bygget av. Buene har sine i formen.
        if (vLit.w < 1.5) {
          float row = vWorld.y / 1.18 + 0.03 * stain, seam = abs(fract(row) - 0.5);
          c *= 1.0 - 0.5 * smoothstep(0.478, 0.492, seam) * step(side.y, 0.8);
          c *= 0.9 + 0.2 * fract(sin(floor(row) * 17.3) * 43.7);
        }
        if (vLit.w > 2.5) c = vec3(0.16, 0.14, 0.13); // jern
        if (vLit.w > 4.5 && vLit.w < 9.0) c = vec3(0.2, 0.016, 0.012) * (0.6 + 0.7 * stain); // duken på standardene
        if (vLit.w > 9.0) {
          // Steinhellene. Sanden har lagt seg i flekker på dem og langs kanten, og de tar imot de samme skyggene og det samme lyset som den.
          vec3 heap = texture2D(uNoise, vWorld.xz * 0.31 + 0.2).rgb; float drift = heap.r + 0.35 * (texture2D(uNoise, vWorld.xz * 1.9).g - 0.5);
          if (drift > 0.38 + 0.34 * smoothstep(0.0, 1.0, vLit.z)) discard; // her har sanden blåst over
          c = texture2D(uStone, vWorld.xz / 2.7 * mat2(0.8, 0.6, -0.6, 0.8)).rgb;
          c = mix(vec3(dot(c, vec3(0.36))), c, 0.75) * (3.4 + 1.8 * fract(vLit.w)) * mix(0.3, 1.0, smoothstep(0.1, 0.8, vLit.z));
          c *= 1.0 - 0.8 * smoothstep(0.018, 0.004, abs(heap.g - 0.5)) * smoothstep(0.4, 0.5, heap.b);
          c = mix(c, vec3(0.2, 0.135, 0.078) * 1.9, 0.9 * max(smoothstep(0.56, 0.7, drift) * smoothstep(0.5, 1.0, vLit.z), smoothstep(0.75, 0.2, vLit.z + 0.5 * (heap.b - 0.5))));
          vec4 cast_ = uRich > 0.0 ? texture2D(uCast, (vWorld.xz - uTracksAt.xy) * uTracksAt.z) * uRich : vec4(0.0);
          vec3 on = (vec3(1.0, 0.42, 0.1) * vLit.x * uLevels.w + vLit.y) * uGain + uAmbient;
          vec3 ember_ = vec3(0.0);
          if (uRich > 0.0) { vec4 h = texture2D(uHearth, (vWorld.xz - uTracksAt.xy) * uTracksAt.z); ember_ = hearthlight(h) * 0.42 * (1.0 - 0.9 * max(cast_.r, cast_.a)); on *= mix(1.0, mix(0.22, 0.8, h.g), uRich); }
          on *= (1.0 - 0.82 * cast_.r) * (1.0 - 0.88 * cast_.a);
          for (int i = 0; i < 2; i++) {
            float in_ = length(vWorld.xz - uSpots[i].xy) / uSpots[i].z;
            on += uSpots[i].w * (0.16 * smoothstep(1.05, 0.78, in_) + 0.03 * exp(-in_ * in_ * 0.6)) * vec3(0.72, 0.9, 1.0) * (1.0 - (i == 0 ? cast_.g : cast_.b)) * (1.0 - 0.6 * cast_.a);
          }
          c *= on + ember_;
        } else {
        vec3 cold = vec3(0.05, 0.07, 0.085) * (0.55 + 0.45 * n.y) * vLit.z * 1.3 + vec3(0.2, 0.3, 0.42) * vLit.y * 1.2;
        c *= cold + vec3(1.0, 0.43, 0.12) * vLit.x * uLevels.w;
        }
        if (uBreak > 0.0) { // den går i oppløsning sammen med muren
          vec3 cell = floor(vWorld / vec3(0.55, 0.42, 0.55) + 0.01);
          float gone = uBreak * 1.25 - 0.55 * fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.45 * (1.0 - clamp(vWorld.y / 11.0, 0.0, 1.0));
          if (gone > 0.1) discard;
          c = mix(c, vec3(0.08, 0.9, 0.75) * (0.12 + 0.9 * step(0.9, fract((vWorld.y + vWorld.x * 0.4) * 14.0))), smoothstep(-0.12, 0.08, gone));
        }
        c = mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.3 * vLit.x)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
