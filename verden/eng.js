// Det levende på gressbanen: det tette gresset rundt deg, stiene folk har tråkket, blomstene, sommerfuglene om dagen og ildfluene om natta.
// Alt er fem tegnekall til sammen, og alt som beveger seg, regnes ut på skjermkortet.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, SIZE, cellIndex } from './bane.js';
import { dusk, FIRE } from './lys.js';
import { House } from './hus.js';
import * as look from './flater.js';
import { roll } from './smaatt.js';

const WIDE = SIZE * CELL;
const FINE = 256;          // punkter bortover i bildet av bakken
const LAWN = { many: 3000, reach: 7 }; // så mange tuer, og så langt ut fra deg i meter

// --- Stiene ---
// Ruta rett utenfor hver dør.
function doors(bane) {
  return bane.things.filter((t) => t.type === 'hus' && bane.floorAt(t.x, t.y) && !bane.outdoorsAt(t.x, t.y)).map((t) => {
    const out = [];
    for (let i = 0; i < t.w; i++) for (const [y, oy, line] of [[t.y, t.y - 1, t.y], [t.y + t.h - 1, t.y + t.h, t.y + t.h]]) if (bane.outdoorsAt(t.x + i, oy) && ![1, 2].includes(bane.edge(false, t.x + i, line)) && bane.floorAt(t.x + i, y)) out.push([t.x + i, oy]);
    for (let i = 0; i < t.h; i++) for (const [ox, line] of [[t.x - 1, t.x], [t.x + t.w, t.x + t.w]]) if (bane.outdoorsAt(ox, t.y + i) && ![1, 2].includes(bane.edge(true, line, t.y + i))) out.push([ox, t.y + i]);
    return out;
  }).filter((d) => d.length);
}

// Den korteste veien ute, rute for rute, fra et sted til det nærmeste av flere.
function route(bane, from, goals) {
  const key = (x, y) => y * SIZE + x;
  const wanted = new Set(goals.map(([x, y]) => key(x, y)));
  const came = new Map([[key(...from), -1]]);
  const queue = [from];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (wanted.has(key(x, y))) {
      const out = [];
      for (let k = key(x, y); k >= 0; k = came.get(k)) out.push([(k % SIZE + 0.5) * CELL, (Math.floor(k / SIZE) + 0.5) * CELL]);
      return out;
    }
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const [a, b] = [x + dx, y + dy];
      if (a < 0 || b < 0 || a >= SIZE || b >= SIZE || came.has(key(a, b)) || !bane.outdoorsAt(a, b)) continue;
      if (dx && dy && !(bane.outdoorsAt(x + dx, y) && bane.outdoorsAt(x, y + dy))) continue;
      came.set(key(a, b), key(x, y));
      queue.push([a, b]);
    }
  }
  return null;
}

const rounded = (line) => {
  for (let k = 0; k < 3; k++) line = [line[0], ...line.slice(1).flatMap((p, i) => [0.25, 0.75].map((t) => [line[i][0] + (p[0] - line[i][0]) * t, line[i][1] + (p[1] - line[i][1]) * t])), line.at(-1)];
  return line;
};

export function trails(bane) {
  const all = doors(bane);
  const start = bane.things.find((t) => t.type === 'start');
  if (!all.length || !start) return [];
  const lines = [];
  // Først fra der du våkner til det nærmeste huset, og så videre fra hus til hus til alle er med.
  let reached = [[start.x, start.y]];
  const left = [...all];
  while (left.length) {
    let best = null;
    left.forEach((d, i) => d.forEach((door) => { const line = route(bane, door, reached); if (line && (!best || line.length < best.line.length)) best = { line, i }; }));
    if (!best) break;
    lines.push(rounded(best.line));
    reached = [...reached, ...left.splice(best.i, 1)[0]];
  }
  // Bålene har også hatt besøk.
  for (const t of bane.things.filter((f) => f.type === 'ild' && bane.outdoorsAt(f.x, f.y))) { const line = route(bane, [t.x, t.y], reached); if (line) lines.push(rounded(line)); }
  return lines;
}

// Et bilde av bakken: høyden, hvor nedtråkket den er, hvor mye gress som kan vokse der, og hvor lyst det er.
export function groundMap(bane, light, lines) {
  const data = new Float32Array(FINE * FINE * 4);
  const step = WIDE / FINE;
  const worn = new Float32Array(FINE * FINE);
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const [x0, x1, z0, z1] = [Math.min(ax, bx) - 1.2, Math.max(ax, bx) + 1.2, Math.min(az, bz) - 1.2, Math.max(az, bz) + 1.2].map((v) => Math.max(0, Math.min(FINE - 1, Math.round(v / step))));
    for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
      const [px, pz] = [(k + 0.5) * step, (j + 0.5) * step];
      const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      const far = Math.hypot(px - ax - (bx - ax) * t, pz - az - (bz - az) * t);
      worn[j * FINE + k] = Math.max(worn[j * FINE + k], 1 - THREE.MathUtils.smoothstep(far, 0.2, 0.85));
    }
  }
  const n = new THREE.Vector3();
  for (let j = 0; j < FINE; j++) for (let k = 0; k < FINE; k++) {
    const [x, z] = [(k + 0.5) * step, (j + 0.5) * step];
    const i = j * FINE + k;
    const out = [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].every(([a, b]) => bane.outdoorsAt(Math.floor((x + a) / CELL), Math.floor((z + b) / CELL)));
    const h = bane.groundAt(x, z);
    // Under et lavt dekk og på en rampe gror det ikke, ellers stikker stråene opp gjennom plankene.
    if (bane.lofts?.at(x, z)?.high < h + 0.6 || bane.lofts?.ramped.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL)))) worn[i] = 1;
    n.set(bane.groundAt(x - 0.2, z) - bane.groundAt(x + 0.2, z), 0.4, bane.groundAt(x, z - 0.2) - bane.groundAt(x, z + 0.2)).normalize();
    data.set([h, worn[i], out ? 1 : 0, out ? dusk(n.x, n.y, n.z, light.open(x, h + 0.15, z))[1] : 0], i * 4);
  }
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const map = new THREE.DataTexture(half, FINE, FINE, THREE.RGBAFormat, THREE.HalfFloatType);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Tråkker ned gress og blomster rundt noe som settes på bakken etterpå.
export function trample(map, x, z, wide = 0.6) {
  const { data } = map.image;
  const step = WIDE / FINE, many = Math.ceil((wide + 0.4) / step);
  const [mx, mz] = [Math.floor(x / step), Math.floor(z / step)];
  for (let j = Math.max(0, mz - many); j <= Math.min(FINE - 1, mz + many); j++) for (let k = Math.max(0, mx - many); k <= Math.min(FINE - 1, mx + many); k++) {
    const i = (j * FINE + k) * 4 + 1;
    const worn = 1 - THREE.MathUtils.smoothstep(Math.hypot((k + 0.5) * step - x, (j + 0.5) * step - z), wide, wide + 0.4);
    data[i] = THREE.DataUtils.toHalfFloat(Math.max(THREE.DataUtils.fromHalfFloat(data[i]), worn));
  }
  map.needsUpdate = true;
}

const TINT = 'vec3(0.65, 1.0, 0.87)'; // skumringen i lys.js, målt mot det grønne

function instanced(g, many, attributes = {}) {
  const out = new THREE.InstancedBufferGeometry();
  out.index = g.index;
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  for (const [name, [data, size]] of Object.entries(attributes)) out.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
  out.instanceCount = many;
  return out;
}

// --- Gresset ---
// Tuene ligger i et rutenett som følger deg. Går du ut av det på den ene siden, dukker de samme tuene opp på den andre, og der er de null høye.
function lawn() {
  const position = [], index = [];
  for (let b = 0; b < 6; b++) {
    const [turn, away, lean, tall] = [roll(b + 0.1) * 6.3, 0.03 + 0.1 * roll(b + 0.4), 0.25 + 0.5 * roll(b + 0.7), 0.6 + 0.5 * roll(b + 0.9)];
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const first = position.length / 3;
    for (const [up, wide] of [[0, 0.0065], [0.5, 0.0055], [1, 0]]) for (const s of wide ? [-1, 1] : [0]) {
      const out = away + lean * up * up * 0.12;
      position.push(dx * out - dz * s * wide, up * tall, dz * out + dx * s * wide);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3, first + 2, first + 3, first + 4);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setIndex(index);
  const spots = [];
  for (let i = 0; i < LAWN.many; i++) spots.push(roll(i * 2.17 + 0.3), roll(i * 3.31 + 0.8), roll(i + 0.55), roll(i + 0.21));
  const mesh = new THREE.Mesh(instanced(g, LAWN.many, { spot: [spots, 4] }), new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 spot;
      uniform float uTime, uDay, uLow, uFine; uniform sampler2D uNoise, uGround; uniform vec3 uDaylight, uHead;
      varying vec3 vColour; varying float vDist;
      ${look.PUSH}
      ${look.CLOUDS}
      ${look.SUN}
      void main() {
        const float L = ${(LAWN.reach * 2).toFixed(1)};
        vec2 at = spot.xy * L; at += L * floor((uHead.xz - at) / L + 0.5);
        vec4 ground = textureLod(uGround, at / ${WIDE.toFixed(1)}, 0.0);
        float far = distance(at, uHead.xz);
        float patchy = smoothstep(0.25, 0.6, textureLod(uNoise, at * 0.06, 0.0).g);
        float tall = (0.1 + 0.13 * spot.z) * (0.55 + 0.75 * patchy) * smoothstep(${LAWN.reach.toFixed(1)}, ${(LAWN.reach - 2).toFixed(1)}, far) * step(0.98, ground.b) * (1.0 - smoothstep(0.12, 0.6, ground.g + 0.3 * (spot.w - 0.5))) * step(0.5, uFine);
        if (tall < 0.012 || max(at.x, at.y) > ${WIDE.toFixed(1)} || min(at.x, at.y) < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float turn = spot.w * 6.28, up = position.y;
        vec3 p = vec3(cos(turn) * position.x - sin(turn) * position.z, up * tall, sin(turn) * position.x + cos(turn) * position.z);
        vec3 root = vec3(at.x, ground.r - 0.01, at.y);
        float gust = smoothstep(0.45, 0.75, textureLod(uNoise, at * 0.018 - uTime * vec2(0.03, 0.017), 0.0).a);
        p.xz += up * up * tall * (0.22 * vec2(sin(uTime * 1.3 + at.x * 2.0), cos(uTime * 1.1 + at.y * 2.0)) + gust * (0.7 + 0.15 * sin(uTime * 6.0 + at.x * 3.0)) * vec2(0.87, 0.5));
        p += pushed(root, min(up, 1.0)) * tall * 1.7;
        vec4 w = vec4(root + p, 1.0);
        vDist = distance(w.xyz, cameraPosition);
        float sunny = sunlit(root + vec3(0.0, 0.12, 0.0), vec3(0.0));
        vec3 light = ground.a * ${TINT} * uDaylight * mix(vec3(1.0), mix(vec3(0.42, 0.52, 0.66), vec3(1.15, 1.1, 0.95), sunny), uDay) * mix(1.0, cloudShade(textureLod(uNoise, CLOUDS(at), 0.0).b), uDay);
        vec3 tip = mix(vec3(0.16, 0.28, 0.07), vec3(0.34, 0.33, 0.13), smoothstep(0.75, 1.0, spot.z) * 0.8);
        vColour = mix(vec3(0.03, 0.06, 0.016), tip, pow(up, 0.9)) * (0.8 + 0.4 * spot.w) * light * mix(vec3(3.0), mix(vec3(2.3, 2.7, 1.2), vec3(1.5), smoothstep(0.2, 0.6, uLow)), uDay);
        // Mot sola skinner den gjennom stråene.
        vColour += uDay * sunny * pow(max(dot(normalize(w.xyz - cameraPosition), uSunWay), 0.0), 4.0) * vec3(0.4, 0.42, 0.07) * light * up;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColour; varying float vDist;
      ${look.FINISH}
      void main() { gl_FragColor = vec4(finish(mix(vColour, uFogColour * 0.05, fogAmount(vDist))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Blomstene ---
const KINDS = [[1, 0.93, 0.86], [0.95, 0.16, 0.32], [1, 0.74, 0.06], [0.42, 0.26, 0.95], [1, 0.36, 0.08]];

function flower() {
  const position = [], part = [], index = []; // part: 0 stilk, 1 kronblad, 2 midten, og hvor langt ut på bladet
  const quad = (a, b, c, d) => index.push(a, b, c, c, b, d);
  const put = (x, y, z, kind, far) => { position.push(x, y, z); part.push(kind, far); return position.length / 3 - 1; };
  // Stilken, og to blad på den.
  const ring = [0, 0.5, 1].map((h) => [0, 1, 2].map((k) => put(0.02 * Math.cos(k * 2.09), h, 0.02 * Math.sin(k * 2.09), 0, h)));
  for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) quad(ring[j][k], ring[j][(k + 1) % 3], ring[j + 1][k], ring[j + 1][(k + 1) % 3]);
  for (const s of [-1, 1]) {
    const a = put(0, 0.12, 0, 0, 0.2), b = put(s * 0.16, 0.38, 0.05, 0, 0.6), c = put(s * 0.13, 0.3, -0.06, 0, 0.5), d = put(s * 0.3, 0.5, 0, 0, 0.9);
    quad(a, b, c, d);
  }
  // Bladene i krona ligger flatt her. I skyggelegggingen bøyes de opp når blomsten er lukket.
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const at = (r, w, kind = 1) => put(Math.cos(a) * r - Math.sin(a) * w, 1, Math.sin(a) * r + Math.cos(a) * w, kind, r / 0.36);
    const [p, q, s, t, u] = [at(0.03, 0), at(0.2, -0.085), at(0.2, 0.085), at(0.31, -0.06), at(0.31, 0.06)];
    index.push(p, q, s); quad(q, s, t, u); index.push(t, u, at(0.36, 0));
  }
  const top = put(0, 1.06, 0, 2, 0);
  const edge = Array.from({ length: 7 }, (_, i) => put(0.075 * Math.cos(i * 0.898), 1.01, 0.075 * Math.sin(i * 0.898), 2, 1));
  edge.forEach((e, i) => index.push(top, e, edge[(i + 1) % 7]));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('part', new THREE.Float32BufferAttribute(part, 2)).setIndex(index);
}

// En enkel, høy blomst til de store engene: stilk og en skål med fem blad. Den koster bare tolv trekanter.
function simple() {
  const position = [], part = [], index = [];
  const put = (x, y, z, kind, far) => { position.push(x, y, z); part.push(kind, far); return position.length / 3 - 1; };
  index.push(put(-0.03, 0, 0, 0, 0.1), put(0.03, 0, 0, 0, 0.1), put(0, 1, 0, 0, 1));
  const a = put(0, 0.2, 0, 0, 0.3), b = put(0.05, 0.4, 0.05, 0, 0.6), c = put(0.34, 0.62, 0.05, 0, 1);
  index.push(a, b, c);
  const mid = put(0, 0.99, 0, 2, 0);
  for (let i = 0; i < 5; i++) {
    const at = (t, r) => put(Math.cos(t) * r, 1, Math.sin(t) * r, 1, r / 0.36), t = i * 1.2566;
    const [p, q, u] = [at(t - 0.62, 0.27), at(t, 0.38), at(t + 0.62, 0.27)];
    index.push(mid, p, q, mid, q, u);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('part', new THREE.Float32BufferAttribute(part, 2)).setIndex(index);
}

// Hvor tett det blomstrer i engene, fra 0 til 1, og fargen. Samme regnestykke som i flater.js.
const lush = (x, z) => THREE.MathUtils.smoothstep(Math.sin(x * 0.31 + 1.3) * Math.sin(z * 0.27 + 0.4) + 0.45 * Math.sin(x * 0.63 - z * 0.52), -0.1, 0.2);
const LUSH = [[0.85, 0.07, 0.06], [0.9, 0.66, 0.1], [0.92, 0.9, 0.86], [0.92, 0.9, 0.86], [0.9, 0.66, 0.1]]; // valmuer, smørblomster og prestekrager
const shadeOf = (x, z) => LUSH[Math.floor((x + 0.5 * z + 40) / 9) % 5];

function meadow(bane, light, ground, lines) {
  const place = [], tint = [], flocks = [];
  const worn = (x, z) => THREE.DataUtils.fromHalfFloat(ground.image.data[(Math.floor(z / WIDE * FINE) * FINE + Math.floor(x / WIDE * FINE)) * 4 + 1]);
  for (let i = 0; i < 1300; i++) {
    const flock = Math.floor(i / 11);
    // Annenhver flokk står ved en sti, der man går forbi.
    const line = flock % 2 && lines.length ? lines[Math.floor(roll(flock + 0.7) * lines.length)] : null;
    const [px, pz] = line ? line[Math.floor(roll(flock * 1.7 + 0.2) * line.length)] : [roll(flock * 3 + 0.21) * WIDE, roll(flock * 3 + 1.13) * WIDE];
    const [mx, mz] = line ? [px + (roll(flock + 0.11) < 0.5 ? -1.3 : 1.3), pz + (roll(flock + 0.93) < 0.5 ? -1.1 : 1.1)] : [px, pz];
    const [x, z] = [mx + (roll(i * 5 + 0.4) - 0.5) * 2.6, mz + (roll(i * 5 + 2.6) - 0.5) * 2.6];
    if (![[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].every(([a, b]) => bane.outdoorsAt(Math.floor((x + a) / CELL), Math.floor((z + b) / CELL))) || worn(x, z) > 0.25) continue;
    const h = bane.groundAt(x, z);
    place.push(x, h - 0.02, z, roll(i + 0.31));
    const l = dusk(0, 1, 0, light.open(x, h + 0.2, z))[1];
    tint.push(...KINDS[flock % KINDS.length], l);
    if (flocks.at(-1)?.flock !== flock) flocks.push({ flock, x, y: h, z });
  }
  const [wide, hue] = [[], []];
  for (let i = 0; i < 9000 && wide.length < 1500 * 4; i++) {
    const [x, z] = [roll(i * 1.93 + 0.37) * WIDE, roll(i * 2.71 + 1.9) * WIDE];
    if (lush(x, z) < 0.25 + 0.6 * roll(i + 0.13) || ![[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].every(([a, b]) => bane.outdoorsAt(Math.floor((x + a) / CELL), Math.floor((z + b) / CELL))) || worn(x, z) > 0.2) continue;
    const h = bane.groundAt(x, z);
    wide.push(x, h - 0.02, z, roll(i + 0.77));
    hue.push(...shadeOf(x, z), dusk(0, 1, 0, light.open(x, h + 0.2, z))[1]);
  }
  const mesh = new THREE.Mesh(instanced(flower(), place.length / 4, { place: [place, 4], tint: [tint, 4] }), new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 place, tint; attribute vec2 part;
      uniform sampler2D uGround; uniform float uTime, uDay, uLow; uniform vec3 uDaylight;
      varying vec3 vColour; varying float vDist;
      ${look.PUSH}
      ${look.SUN}
      void main() {
        vDist = distance(place.xyz, cameraPosition);
        float s = place.w, tall = (0.2 + 0.2 * fract(s * 7.0)) * smoothstep(24.0, 18.0, vDist) * step(textureLod(uGround, place.xz / ${WIDE.toFixed(1)}, 0.0).g, 0.6);
        if (tall < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 p = position;
        float r = length(p.xz);
        if (part.x > 0.5) {
          // Åpen om dagen, lukket om natta. Noen er alltid litt som klokker.
          float shut = mix(1.35, 0.12 + 0.6 * fract(s * 13.0), uDay), bend = shut * (0.6 + 0.5 * part.y);
          vec2 way = p.xz / max(r, 1e-3);
          p = vec3(way.x * r * cos(bend), p.y + r * sin(bend), way.y * r * cos(bend)) * vec3(0.62, 1.0, 0.62);
          p.y = 1.0 + (p.y - 1.0) * 0.62;
        }
        float a = s * 40.0;
        p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
        // Hodet henger litt til siden, mot sola.
        float up = p.y;
        p.xz += up * up * (vec2(0.1, 0.22) * uDay + 0.12 * vec2(sin(uTime * 1.3 + place.x), cos(uTime * 1.1 + place.z)));
        p *= vec3(0.24 + 0.1 * s, tall, 0.24 + 0.1 * s);
        if (part.x > 0.5) p.y = tall + (up - 1.0) * (0.24 + 0.1 * s);
        p += pushed(place.xyz, min(up, 1.0)) * tall * 1.5;
        vec4 w = vec4(place.xyz + p, 1.0);
        vec3 green = mix(vec3(0.05, 0.13, 0.03), vec3(0.16, 0.34, 0.07), part.y);
        vec3 petal = tint.rgb * mix(vec3(0.5, 0.42, 0.5), vec3(1.0), smoothstep(0.1, 0.9, part.y)) * (0.85 + 0.3 * fract(s * 91.0));
        vec3 c = part.x < 0.5 ? green : part.x < 1.5 ? petal : mix(vec3(1.0, 0.62, 0.08), vec3(0.45, 0.2, 0.03), part.y);
        float sunny = sunlit(place.xyz + vec3(0.0, 0.2, 0.0), vec3(0.0));
        vec3 light = tint.w * ${TINT} * uDaylight * mix(vec3(1.0), mix(vec3(0.5, 0.58, 0.72), vec3(1.25, 1.15, 1.0), sunny), uDay) * 1.25;
        vColour = c * light;
        vColour += c * uDay * sunny * pow(max(dot(normalize(w.xyz - cameraPosition), uSunWay), 0.0), 3.0) * 0.5 * step(0.5, part.x) * light; // sola gjennom bladene
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColour; varying float vDist;
      ${look.FINISH}
      void main() { gl_FragColor = vec4(finish(mix(vColour, uFogColour * 0.05, fogAmount(vDist))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  const fields = new THREE.Mesh(instanced(simple(), wide.length / 4, { place: [wide, 4], tint: [hue, 4] }), new THREE.ShaderMaterial({ uniforms: look.shared, side: THREE.DoubleSide, vertexShader: mesh.material.vertexShader, fragmentShader: mesh.material.fragmentShader })); // ikke clone(), den prøver å kopiere bildene i uniforms
  fields.material.vertexShader = fields.material.vertexShader.replace('smoothstep(24.0, 18.0, vDist)', '1.35 * smoothstep(34.0, 26.0, vDist)').replaceAll('0.24 + 0.1 * s', '0.4 + 0.16 * s');
  fields.frustumCulled = false;
  mesh.add(fields);
  return { mesh, flocks };
}

// --- Sommerfuglene ---
// Hver har en flokk blomster den hører til. Kommer du eller hånda di nær, stiger den og flakser unna.
function butterflies(flocks) {
  const position = [], wing = [], index = [];
  for (const s of [-1, 1]) {
    const first = position.length / 3;
    for (const [x, z] of [[0, -0.55], [0.35, -0.95], [0.95, -0.8], [0.9, -0.2], [0.5, 0.05], [0.75, 0.45], [0.45, 0.85], [0.08, 0.5]]) { position.push(x * s, 0, z); wing.push(s, Math.hypot(x, z)); }
    for (let i = 2; i < 8; i++) index.push(first, first + i - 1, first + i);
  }
  const first = position.length / 3;
  for (const [x, z] of [[-0.05, -0.7], [0.05, -0.7], [-0.05, 0.6], [0.05, 0.6]]) { position.push(x, 0.02, z); wing.push(0, 0); }
  index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('wing', new THREE.Float32BufferAttribute(wing, 2)).setIndex(index);
  const many = 34;
  const home = [];
  for (let i = 0; i < many; i++) { const f = flocks[Math.floor(i * flocks.length / many)]; home.push(f.x, f.y, f.z, roll(i + 0.63)); }
  const mesh = new THREE.Mesh(instanced(g, many, { home: [home, 4] }), new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 home; attribute vec2 wing;
      uniform float uTime, uDay; uniform vec3 uDaylight; uniform vec4 uPush[6];
      varying vec3 vColour; varying float vDist;
      vec3 path(float t, float s) {
        return home.xyz + vec3(1.3 * sin(t * 0.31 + s * 40.0) + 0.5 * sin(t * 0.83 + s * 17.0), 0.42 + 0.28 * sin(t * 0.47 + s * 9.0) + 0.05 * sin(t * 7.0 + s * 60.0), 1.3 * cos(t * 0.27 + s * 23.0) + 0.5 * sin(t * 0.71 + s * 31.0));
      }
      void main() {
        float s = home.w, t = uTime * (0.8 + 0.5 * s);
        vec3 at = path(t, s), next = path(t + 0.15, s);
        float scared = 0.0;
        for (int i = 0; i < 6; i++) if (uPush[i].w > 0.0) {
          vec3 d = at - uPush[i].xyz; float much = smoothstep(1.7, 0.3, length(d));
          at += (normalize(vec3(d.x, 0.0, d.z) + 1e-4) * 0.9 + vec3(0.0, 0.75, 0.0)) * much; scared = max(scared, much);
        }
        float flap = sin(uTime * (17.0 + 9.0 * s) + s * 50.0) * 0.95 + 0.25;
        float size = 0.045 * (0.8 + 0.6 * fract(s * 5.0)) * smoothstep(0.3, 0.7, uDay);
        vec3 p = vec3(position.x * cos(flap), abs(position.x) * sin(flap) + position.y, position.z) * size;
        vec2 way = normalize(next.xz - at.xz * 0.0 - path(t, s).xz + 1e-4);
        p = vec3(-way.y * p.x - way.x * p.z, p.y, way.x * p.x - way.y * p.z);
        vec4 w = vec4(at + p, 1.0);
        vDist = distance(w.xyz, cameraPosition);
        vec3 tone = s < 0.34 ? vec3(1.0, 0.42, 0.06) : s < 0.67 ? vec3(0.16, 0.42, 1.0) : vec3(1.0, 0.9, 0.55);
        float rim = step(0.92, wing.y);
        vColour = (wing.x == 0.0 ? vec3(0.05) : tone * mix(1.0, 0.12, rim) * (0.6 + 0.6 * wing.y)) * uDaylight * vec3(0.16, 0.2, 0.18) * (0.8 + 0.3 * flap);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColour; varying float vDist;
      ${look.FINISH}
      void main() { gl_FragColor = vec4(finish(mix(vColour, uFogColour * 0.1, fogAmount(vDist))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Ildfluene ---
// De puster lyset sakte inn og ut, hver i sin takt, og langt under grensen for blink.
function fireflies(bane) {
  const home = [];
  for (let i = 0; home.length < 170 * 4 && i < 900; i++) {
    const [x, z] = [roll(i * 2 + 0.17) * WIDE, roll(i * 2 + 1.91) * WIDE];
    if (bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL))) home.push(x, bane.groundAt(x, z), z, roll(i + 0.37));
  }
  const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), home.length / 4, { home: [home, 4] }), new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 home; uniform float uTime, uDay; uniform vec4 uPush[6];
      varying vec2 vUv; varying float vMuch;
      void main() {
        float s = home.w, t = uTime * (0.5 + 0.4 * s);
        vec3 at = home.xyz + vec3(1.6 * sin(t * 0.37 + s * 40.0), 0.5 + 0.42 * sin(t * 0.53 + s * 11.0), 1.6 * cos(t * 0.31 + s * 27.0));
        vec3 d = at - uPush[0].xyz; at += normalize(d + 1e-4) * smoothstep(1.1, 0.2, length(d)) * 0.6;
        vMuch = pow(0.5 + 0.5 * sin(uTime * (0.9 + 0.7 * s) + s * 70.0), 3.0) * smoothstep(0.35, 0.0, uDay);
        vUv = uv * 2.0 - 1.0;
        vec4 v = viewMatrix * vec4(at, 1.0);
        v.xy += position.xy * 0.2;
        gl_Position = vMuch > 0.01 && -v.z < 26.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vMuch;
      void main() { float r = length(vUv); if (r > 1.0) discard;
        gl_FragColor = vec4((vec3(0.75, 1.0, 0.25) * 0.5 * pow(1.0 - r, 3.0) + vec3(1.0, 1.0, 0.7) * smoothstep(0.13, 0.05, r)) * vMuch, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Tunet: lykter ved dørene, postkasser og klesvask ---
const [WHITE, WOOD, , DARK] = [0, 1, 2, 3]; // stripene i hus-list.webp, som i hus.js
const WARM = [1, 0.62, 0.26];

// Noe laget av bord, som står for seg selv på bakken.
function carpentry(parts, bane, x, z, turn, y = bane.groundAt(x, z)) {
  const lean = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
  return Object.assign(Object.create(House.prototype), { parts, bane, t: { x: Math.floor(x / CELL), y: Math.floor(z / CELL) }, number: x, lean, turn: new THREE.Matrix3().setFromMatrix4(lean) });
}

// Der lyktene henger: til siden for den første døra på hvert hus. Kalles før lyset regnes ut.
export function lanterns(bane, light) {
  const out = [];
  for (const [[x, y]] of doors(bane)) {
    const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => bane.floorAt(x + a, y + b) && !bane.outdoorsAt(x + a, y + b)) ?? [0, 1];
    const [wx, wz] = [cx + dx * (CELL / 2 - 0.1) - dz * 1.12, cz + dz * (CELL / 2 - 0.1) + dx * 1.12];
    const floor = bane.groundAt(cx + dx * CELL, cz + dz * CELL);
    const lamp = { x: wx - dx * 0.24, y: floor + 1.78, z: wz - dz * 0.24, wall: [wx, wz], turn: Math.atan2(-dx, -dz), door: [cx, cz], out: [-dx, -dz] };
    out.push(lamp);
    light.sources.push({ x: lamp.x, y: lamp.y, z: lamp.z, rgb: [1, 1, 1], group: FIRE, power: 1.1, down: null, reach: 6, corners: [[0, 0]] });
  }
  return out;
}

function yard(parts, bane, set, lamps, ground) {
  const glow = [], halos = [], poles = [];
  const worn = (x, z) => THREE.DataUtils.fromHalfFloat(ground.image.data[(Math.floor(z / WIDE * FINE) * FINE + Math.floor(x / WIDE * FINE)) * 4 + 1]);
  const free = (x, z) => !bane.lofts?.at(x, z) && !bane.lofts?.ramped.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL))) && bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL)) && x > 1.5 && z > 1.5 && x < WIDE - 1.5 && z < WIDE - 1.5 && !bane.things.some((t) => !['hus', 'lyd', 'take'].includes(t.type) && Math.hypot((t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z) < 2);
  for (const [i, l] of lamps.entries()) {
    const at = carpentry(parts, bane, l.wall[0], l.wall[1], l.turn, l.y);
    at.board(-0.05, -0.16, 0, 0.05, 0.3, 0.03, DARK, { skip: 'n' });
    at.board(-0.018, 0.2, 0.02, 0.018, 0.235, 0.26, DARK);
    at.board(-0.095, 0.12, 0.145, 0.095, 0.15, 0.335, DARK);
    at.board(-0.085, -0.15, 0.155, 0.085, -0.12, 0.325, DARK);
    for (const [a, b] of [[-0.08, 0.16], [0.065, 0.16], [-0.08, 0.305], [0.065, 0.305]]) at.board(a, -0.12, b, a + 0.015, 0.12, b + 0.015, DARK, { skip: 'tb' });
    glow.push(new THREE.BoxGeometry(0.1, 0.19, 0.1).translate(l.x, l.y, l.z));
    halos.push({ place: [l.x, l.y, l.z, 0], size: [1.7, 1.7], tint: [...WARM, FIRE] });
    // Postkassa står ved stien, litt ut fra huset.
    const [ox, oz] = l.out;
    const [x, z] = [l.door[0] + ox * 2.1 + oz * 1.25, l.door[1] + oz * 2.1 - ox * 1.25];
    if (!free(x, z)) continue;
    poles.push([x, z]);
    const box = carpentry(parts, bane, x, z, l.turn + (roll(i + 0.3) - 0.5) * 0.5);
    box.board(-0.045, -0.3, -0.045, 0.045, 0.92, 0.045, WOOD, { skip: 'b' });
    box.board(-0.13, 0.92, -0.22, 0.13, 1.15, 0.2, i % 2 ? WHITE : DARK);
    box.board(-0.15, 1.15, -0.24, 0.15, 1.18, 0.23, DARK);
    box.board(0.13, 0.98, 0.06, 0.15, 1.3, 0.09, WHITE);
  }
  // Klesvasken: to stolper, et snor som siger, og tøy som blåser.
  const cloth = [];
  for (let i = 0; i < 900 && cloth.length < 3; i++) {
    const [x, z, turn] = [roll(i * 1.7 + 0.2) * WIDE, roll(i * 2.3 + 0.9) * WIDE, roll(i + 0.44) * 3.14];
    const [dx, dz] = [Math.cos(turn), -Math.sin(turn)];
    const near = Math.min(...parts.light.houses.map((h) => Math.hypot(Math.max(h.x0 - x, 0, x - h.x1), Math.max(h.z0 - z, 0, z - h.z1))));
    if (near < 3.4 || near > 6 || cloth.some((c) => Math.hypot(c.x - x, c.z - z) < 14)) continue;
    const spots = [-2.6, -1.7, -0.8, 0, 0.8, 1.7, 2.6].map((a) => [x + dx * a, z + dz * a]);
    if (!spots.every(([a, b]) => free(a, b) && worn(a, b) < 0.1)) continue;
    const heights = spots.map(([a, b]) => bane.groundAt(a, b));
    if (Math.max(...heights) - Math.min(...heights) > 0.7) continue;
    cloth.push({ x, z, turn, top: heights[3] + 2.12 });
  }
  const sheets = [];
  for (const [i, c] of cloth.entries()) {
    const [dx, dz] = [Math.cos(c.turn), -Math.sin(c.turn)];
    for (const s of [-1, 1]) {
      const [x, z] = [c.x + dx * 2.45 * s, c.z + dz * 2.45 * s];
      const low = bane.groundAt(x, z) - c.top;
      const post = carpentry(parts, bane, x, z, c.turn, c.top);
      post.board(-0.05, low - 0.3, -0.05, 0.05, 0.1, 0.05, WOOD, { skip: 'b' });
      post.board(-0.04, -0.03, -0.42, 0.04, 0.05, 0.42, WOOD);
    }
    const sag = (a) => -0.16 * (1 - (a / 2.45) ** 2);
    const rope = carpentry(parts, bane, c.x, c.z, c.turn, c.top);
    for (const side of [-0.34, 0.34]) for (let k = 0; k < 20; k++) { const [a, b] = [-2.45 + k * 0.245, -2.205 + k * 0.245]; const h = (sag(a) + sag(b)) / 2; rope.board(a, h - 0.008, side - 0.006, b, h + 0.008, side + 0.006, DARK, { skip: 'ew' }); }
    let along = -2.1;
    for (let k = 0; along < 1.5; k++) {
      const r = roll(i * 7 + k * 3 + 0.6);
      const [wide, tall] = [[1.1, 1.25], [0.55, 0.7], [0.8, 1.0], [0.4, 0.5]][Math.floor(r * 4)];
      const g = new THREE.PlaneGeometry(wide, tall, 7, 9).translate(0, -tall / 2, 0);
      const way = new Float32Array(g.attributes.position.count * 4);
      for (let v = 0; v < g.attributes.position.count; v++) way.set([Math.sin(c.turn), Math.cos(c.turn), -g.attributes.position.getY(v) / 1.25, Math.floor(roll(i * 3 + k + 0.2) * 5)], v * 4);
      g.translate(along + wide / 2, sag(along + wide / 2) + 0.01, k % 2 ? 0.34 : -0.34).rotateY(c.turn).translate(c.x, c.top, c.z);
      g.setAttribute('hang', new THREE.BufferAttribute(way, 4));
      sheets.push(g);
      along += wide + 0.12 + 0.3 * roll(k + i + 0.8);
    }
  }
  bane.poles = [...poles, ...cloth.flatMap((c) => [-1, 1].map((s) => [c.x + Math.cos(c.turn) * 2.45 * s, c.z - Math.sin(c.turn) * 2.45 * s]))]; // så den som tegner en bane, ser hvor de står
  // Stolpene er tynne og vanskelige å se om natten, så i historien går man rett forbi dem. På banene i duellen står de faste i duellbaner.js.
  const out = [];
  if (glow.length) out.push(new THREE.Mesh(mergeGeometries(glow), look.prop(0xffa040, { glow: 1.6 })), look.billboards(halos, set.halo));
  if (sheets.length) out.push(Object.assign(new THREE.Mesh(mergeGeometries(sheets), laundry()), { frustumCulled: false }));
  return out;
}

function laundry() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 hang; // hvilken vei tøyet vender, hvor langt ned på det vi er, og hva slags det er
      varying vec3 vWorld, vNormal2; varying vec2 vUv; varying float vKind, vSun;
      uniform vec4 uPush[6];
      ${look.WIND}
      ${look.SUN}
      void main() {
        vUv = uv; vKind = hang.w;
        vec3 p = position, out_ = vec3(hang.x, 0.0, hang.y);
        vec3 blown = wind(p, hang.z);
        p += out_ * (blown.x * 0.32 + 0.12 * hang.z * sin(uTime * 0.8 + p.x * 0.4)); p.y += 0.12 * hang.z * abs(blown.x) * 0.3;
        for (int i = 0; i < 6; i++) if (uPush[i].w > 0.0) { vec3 d = p - uPush[i].xyz; float far = dot(d, out_); p += out_ * (far < 0.0 ? -1.0 : 1.0) * smoothstep(0.75, 0.0, length(d)) * 0.45 * min(hang.z * 2.0, 1.0); }
        vNormal2 = normalize(out_ - (vec3(out_.z, 0.0, -out_.x) * blown.y + vec3(0.0, blown.z, 0.0)) * 0.4);
        vWorld = p; vSun = sunlit(p, vec3(0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uDay; uniform vec3 uDaylight, uSunWay;
      varying vec3 vWorld, vNormal2; varying vec2 vUv; varying float vKind, vSun;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vNormal2), view = normalize(cameraPosition - vWorld);
        if (dot(n, view) < 0.0) n = -n;
        vec2 q = vUv * 12.0;
        vec3 c = vKind < 0.5 ? vec3(0.85, 0.84, 0.78) : vKind < 1.5 ? mix(vec3(0.85, 0.82, 0.76), vec3(0.7, 0.1, 0.09), 0.5 * step(0.5, fract(q.x * 0.5)) + 0.5 * step(0.5, fract(q.y * 0.5))) : vKind < 2.5 ? mix(vec3(0.82, 0.84, 0.86), vec3(0.16, 0.3, 0.62), step(0.6, fract(q.y * 0.5))) : vKind < 3.5 ? vec3(0.85, 0.6, 0.2) : vec3(0.4, 0.55, 0.42);
        c *= 0.9 + 0.1 * step(0.03, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        // Sola skinner på den ene siden og gjennom på den andre.
        float front = max(dot(n, uSunWay), 0.0), through = max(dot(-n, uSunWay), 0.0);
        vec3 light = uDaylight * vec3(0.1, 0.115, 0.105) * (0.75 + 0.35 * n.y) * mix(vec3(1.0), vec3(0.8, 0.85, 1.0) + vec3(1.5, 1.15, 0.8) * vSun * (front + 0.75 * through), uDay);
        float d = distance(cameraPosition, vWorld);
        c = mix(c * light * 1.3, uFogColour * light * 0.6, fogAmount(d));
        gl_FragColor = vec4(finish(c, vWorld, uDaylight * 0.12), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildMeadow(parts, bane, set, lamps) {
  const { light } = parts;
  const lines = trails(bane);
  const ground = groundMap(bane, light, lines);
  const grass = lawn();
  const { mesh, flocks } = meadow(bane, light, ground, lines);
  const meshes = [grass, mesh, fireflies(bane), ...(flocks.length ? [butterflies(flocks)] : []), ...yard(parts, bane, set, lamps, ground)];
  return { meshes, ground, lines };
}
