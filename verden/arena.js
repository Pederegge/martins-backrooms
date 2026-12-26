// Arenaen: tribuner i en åttekant rundt sanden, ildfat på søylene, og hundrevis av romvesener som ser på.
import * as THREE from 'three';
import { CELL, HEIGHT, SAND } from './bane.js';
import { FIRE, STEADY } from './lys.js';
import * as look from './flater.js';
import { BAYS, TORCH, gallery, glows } from './galleri.js';
import { Illusion, clearing, crumbling } from './illusjon.js';

const MIDDLE = 16.5 * CELL;
const FLAT = 15;                 // fra midten til de rette sidene, i meter
const SLANT = 20 / Math.SQRT2;   // og til de skrå
const [ROWS, DEEP, RISE] = [7, 1.15, 0.72];
const BACK = ROWS * DEEP;        // så langt ut går benkene
const TOP = HEIGHT + ROWS * RISE;
const WALL = TOP + 5;            // høyden på muren bak dem
const CROWD = 400;
const SEAT = 3;                  // benken konsollen står på

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Hjørnene i åttekanten, d meter utenfor kanten av sanden.
function ring(d) {
  const a = FLAT + d;
  const b = (SLANT + d) * Math.SQRT2 - a;
  return [[a, b], [b, a], [-b, a], [-a, b], [-a, -b], [-b, -a], [b, -a], [a, -b]].map(([x, z]) => [MIDDLE + x, MIDDLE + z]);
}

// Punkter langs åttekanten. Alle ringene får like mange, så de kan sys sammen.
const STEPS = 9;
function along(d) {
  const corners = ring(d);
  const out = [];
  for (let i = 0; i < 8; i++) {
    const [p, q] = [corners[i], corners[(i + 1) % 8]];
    const m = [p[0] + q[0] - 2 * MIDDLE, p[1] + q[1] - 2 * MIDDLE];
    const far = Math.hypot(...m);
    const inward = [-m[0] / far, -m[1] / far];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let j = 0; j <= STEPS; j++) out.push({ x: p[0] + ((q[0] - p[0]) * j) / STEPS, z: p[1] + ((q[1] - p[1]) * j) / STEPS, u: (length * j) / STEPS, side: i, inward });
  }
  return out;
}

// Romvesenene på benkene. De har kledd seg ut som romere: senatorer i toga, soldater med hjelmbusk og noen i hette.
export function crowd() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uCheer: { value: 0 }, uBreak: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime, uCheer;
      ${look.BILLBOARD}
      varying float vHop;
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vHop = abs(sin(uTime * (2.2 + 1.6 * place.w) + place.w * 40.0));
        vec3 at = place.xyz + vec3(0.05 * sin(uTime * 0.7 + place.w * 60.0), size.y * 0.42 + uCheer * (0.12 + 0.25 * vHop), 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(at, position.xy * size, true), 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist, vHop;
      uniform float uCheer, uBreak;
      ${look.FINISH}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float s = fract(vSeed * 7.3);
        float kind = s < 0.42 ? 0.0 : s < 0.8 ? 1.0 : 2.0; // senator, soldat, hette
        float tilt = 0.14 * sin(uTime * 0.5 + vSeed * 50.0);
        // Hodet: høy panne, innhulte kinn og spiss hake.
        vec2 q = p - vec2(0.0, 0.32);
        q = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * q;
        vec2 h = q / vec2(0.25, 0.35);
        h.x /= 0.62 + 0.38 * smoothstep(-0.9, 0.25, h.y);
        float r = length(h);
        float up = atan(h.y, h.x);
        bool head = r < 1.0;
        float crest = kind == 1.0 && h.y > 0.0 ? smoothstep(1.72, 1.6, r + 0.07 * sin(up * 34.0)) : 0.0;
        float hood = kind == 2.0 ? smoothstep(1.42, 1.36, length(h * vec2(1.0, 0.92))) * step(-1.1, h.y) : 0.0;
        float neck = step(abs(p.x), 0.085) * step(p.y, 0.1);
        float wide = 0.13 + 0.62 * smoothstep(0.12, -0.42, p.y);
        bool body = abs(p.x) < wide && p.y < 0.1;
        // Noen løfter en tynn arm når de roper.
        float arm = step(0.55, fract(vSeed * 31.0)) * uCheer * step(abs(p.x - 0.62 - 0.07 * sin(p.y * 4.0)), 0.05) * step(p.y, 0.35 + 0.5 * vHop) * step(-0.5, p.y);
        if (!head && !body && neck + arm + crest + hood < 0.5) discard;
        vec3 fire = vTint.rgb;
        vec3 c;
        if (head && !(kind == 1.0 && (h.y > 0.36 || abs(h.x) > 0.8))) {
          // Bleik hud som strammer over skallen.
          c = vec3(1.25, 1.3, 1.1) * (0.42 + 0.35 * h.y + 0.3 * (1.0 - r)) * (0.8 + 0.4 * h.x);
          float cheek = smoothstep(0.35, 0.0, length((vec2(abs(h.x), h.y) - vec2(0.62, -0.3)) / vec2(1.0, 1.6)));
          c *= 1.0 - 0.75 * cheek;
          vec2 e = vec2(abs(h.x) - 0.40, h.y - 0.02 - 0.28 * abs(h.x));
          float socket = smoothstep(1.0, 0.55, length(e / vec2(0.36, 0.25)));
          c = mix(c, vec3(0.0), socket);
          // Kjeven henger lenger ned enn den skal når de roper.
          float open = 0.05 + 0.32 * uCheer * (0.35 + 0.65 * vHop) + 0.06 * step(0.8, fract(vSeed * 13.0));
          vec2 m = vec2(h.x / 0.34, (h.y + 0.55) / open);
          float mouth = smoothstep(1.0, 0.8, length(m));
          float teeth = step(0.42, abs(m.y)) * step(0.3, fract(h.x * 9.0));
          c = mix(c, vec3(0.02, 0.0, 0.0) + vec3(0.7, 0.66, 0.5) * teeth, mouth);
          c *= fire;
          if (kind == 0.0 && abs(h.y - 0.52 - 0.12 * h.x * h.x) < 0.09) c = vec3(1.6, 1.05, 0.25) * fire * (0.6 + 0.8 * step(0.5, fract(h.x * 5.0 + h.y * 2.0))); // laurbærkrans i gull
          float blink = step(0.05, fract(uTime * (0.1 + 0.1 * s) + vSeed * 9.0));
          float pupil = smoothstep(1.0, 0.2, length(e / vec2(0.12, 0.09))) * blink;
          c += mix(vec3(1.0, 0.42, 0.08), vec3(0.55, 1.0, 0.35), step(0.7, fract(vSeed * 3.1))) * pupil * (0.6 + 0.7 * uCheer);
        } else if (head) {
          c = vec3(1.5, 0.95, 0.4) * fire * (0.35 + 0.65 * smoothstep(0.7, -0.2, abs(h.x + 0.3))) * (0.75 + 0.4 * step(0.05, abs(h.y - 0.44))); // hjelmen
        } else if (crest > 0.5) {
          c = vec3(1.7, 0.12, 0.06) * fire * (0.45 + 0.55 * abs(sin(up * 26.0)));
        } else if (hood > 0.5) {
          c = vec3(0.5, 0.06, 0.09) * fire * (0.3 + 0.9 * smoothstep(1.0, 1.4, r));
        } else if (body) {
          float fold = 0.6 + 0.4 * sin(p.x * 22.0 + p.y * 9.0 + 5.0 * p.x * p.y);
          if (kind == 0.0) {
            c = vec3(1.35, 1.25, 1.05) * fold * fire;
            if (abs(p.x * 0.75 - p.y - 0.38) < 0.1) c = vec3(0.75, 0.05, 0.16) * (0.5 + 0.7 * fold) * fire;
          } else if (kind == 1.0) {
            c = vec3(1.1, 0.72, 0.32) * (0.45 + 0.55 * step(0.2, fract(p.y * 5.5))) * (1.0 - 0.7 * abs(p.x)) * fire;
            if (abs(p.x) > 0.42) c = vec3(1.1, 0.07, 0.05) * fold * fire;
          } else c = vec3(0.45, 0.05, 0.08) * fold * fire;
          c *= 0.45 + 0.55 * smoothstep(0.1, -0.35, p.y) + 0.1;
        } else c = vec3(1.0, 1.05, 0.9) * 0.55 * fire;
        // Når illusjonen ryker, er de bare lys, og så er de borte.
        if (uBreak > 0.0) {
          float line = fract(p.y * 9.0 + vSeed * 7.0);
          if (line < uBreak * 2.2 - vSeed * 0.6) discard;
          c = mix(c, vec3(0.1, 0.9, 0.7) * dot(c, vec3(1.6)), min(1.0, uBreak * 4.0));
        }
        c = mix(c, uFogColour * vTint.rgb, 0.6 * fogAmount(vDist));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export class Arena {
  constructor(bane, light) {
    // Et ildfat på hver søyle. De lyser opp både sanden og benkene.
    this.bowls = ring(-0.55).map(([x, z]) => ({ x, z, y: 3.5 }));
    for (const b of this.bowls) light.sources.push({ x: b.x, y: b.y + 0.3, z: b.z, rgb: [1, 1, 1], group: FIRE, power: 11, key: 3.4, down: null, corners: [[0, 0]] }); // key: figurene får mer av det enn sanden, så de synes mot mørket
    // Kaldt skjær fra vannet i midten.
    light.sources.push({ x: MIDDLE, y: 1.6, z: MIDDLE, rgb: [0.35, 0.75, 1], group: STEADY, power: 5, down: null, corners: [[0, 0]] });
  }

  // Lyset på benkene. Veggen foran skygger ikke, for ildfatene henger over den.
  glow(x, y, z, nx, ny, nz) {
    const out = new Float32Array(10);
    out.set([0.05, 0.07, 0.085].map((c) => c * (0.7 + 0.5 * ny)));
    for (const b of this.bowls) {
      const d = [b.x - x, b.y + 0.6 - y, b.z - z];
      const far = Math.hypot(...d);
      const facing = 0.25 + 0.75 * Math.max(0, (d[0] * nx + d[1] * ny + d[2] * nz) / far);
      out[9] += (7 * facing * Math.max(0, 1 - far / 22) ** 2) / (far * far * 0.6 + 3);
    }
    return out;
  }

  build(parts, set, flames) {
    parts.base = 0;
    const sheet = (material, a, b, ya, yb, normal, v0, v1, shadeA = 1, shadeB = 1) => {
      const [p, q] = [along(a), along(b)];
      for (let i = 0; i < p.length - 1; i++) {
        if (p[i].side !== p[i + 1].side) continue;
        const { x, z } = p[i];
        const part = parts.get(material, Math.min(31, Math.max(0, x / CELL)), Math.min(31, Math.max(0, z / CELL)));
        const [ix, iz] = p[i].inward;
        const n = [ix * normal[0], normal[1], iz * normal[0]];
        const ids = [[p[i], ya, v0, shadeA], [p[i + 1], ya, v0, shadeA], [q[i + 1], yb, v1, shadeB], [q[i], yb, v1, shadeB]].map(([at, y, v, shade]) => parts.point(part, [at.x, y, at.z], [at.u / 2.7, v / 2.7], this.glow(at.x + ix * 0.05, y, at.z + iz * 0.05, ...n), shade));
        if (normal[1] >= 0 && normal[0] >= 0) part.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
        else part.index.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
      }
    };
    const stone = `wall${SAND}`;
    // Brystningen nederst, benkene, og undersiden som er taket i gangene.
    sheet(stone, 0, 0, HEIGHT, HEIGHT + 0.55, [1, 0], 0, 0.55);
    sheet(stone, 0, 0.3, HEIGHT + 0.55, HEIGHT + 0.55, [0, 1], 0, 0.3);
    sheet(stone, 0, BACK, HEIGHT, HEIGHT, [0, -1], 0, BACK, 0.4, 0.15);
    for (let k = 0; k < ROWS; k++) {
      const y = HEIGHT + k * RISE;
      if (k) sheet(stone, k * DEEP, k * DEEP, y - RISE, y, [1, 0], 0, RISE, 0.45, 1);
      sheet(stone, k * DEEP + (k ? 0 : 0.3), (k + 1) * DEEP, y, y, [0, 1], 0, DEEP, 1, 0.5);
    }
    sheet(stone, BACK, BACK, TOP - RISE, WALL, [1, 0], 0, WALL - TOP + RISE, 0.6, 0.55);
    sheet(stone, BACK, BACK + 1.2, WALL, WALL, [0, 1], 0, 1.2);
    sheet(stone, BACK + 0.05, BACK + 0.05, HEIGHT - 0.1, WALL, [-1, 0], 0, WALL - HEIGHT, 0.25, 0.5); // og utsiden, som du ser fra rommet du kommer fra

    const meshes = [];
    const push = (list, geometry, matrix) => { geometry.applyMatrix4(matrix); list.push(geometry); };
    const place = new THREE.Object3D();
    const at = (x, y, z, inward, tilt = 0) => {
      place.position.set(x, y, z);
      place.rotation.set(0, Math.atan2(inward[0], inward[1]), 0);
      place.rotateX(tilt);
      place.updateMatrix();
      return place.matrix;
    };
    // Buegangen i muren bakerst, se galleri.js. Det brenner en fakkel på annenhver pilar, og noen har stilt seg i åpningene.
    const corners = ring(BACK);
    const bays = [];
    const fires = [];
    const marks = [];
    const guests = [];
    const cloth = [];
    for (let i = 0; i < 8; i++) {
      const [p, q] = [corners[i], corners[(i + 1) % 8]];
      const m = [MIDDLE - (p[0] + q[0]) / 2, MIDDLE - (p[1] + q[1]) / 2];
      const inward = m.map((c) => c / Math.hypot(...m));
      const half = Math.hypot(q[0] - p[0], q[1] - p[1]) / BAYS / 2;
      const way = (q[0] - p[0]) * inward[1] - (q[1] - p[1]) * inward[0] > 0 ? 1 : -1; // høyre er mot q når du ser utover
      const lit = (k) => k === 1 || k === BAYS - 1;
      for (let k = 0; k < BAYS; k++) {
        const t = (k + 0.5) / BAYS;
        const seed = roll(i * BAYS + k + 0.3);
        const [x, z] = [0, 1].map((c) => p[c] + (q[c] - p[c]) * t);
        const next = [lit(k), lit(k + 1)];
        bays.push({ x, y: TOP, z, inward, half, seed, torches: way > 0 ? next : next.reverse() });
        const warm = next.some(Boolean) ? 1 : 0.55;
        if (seed > 0.4) guests.push({ place: [x + inward[0] * 0.24, TOP + 0.4, z + inward[1] * 0.24, roll(seed * 90)], size: [1.35, 1.75], tint: [0.05 + 0.14 * warm, 0.05 + 0.07 * warm, 0.055 + 0.035 * warm, 0] });
        if (!lit(k + 1)) continue;
        const [fx, fz] = [0, 1].map((c) => p[c] + (q[c] - p[c]) * ((k + 1) / BAYS));
        fires.push({ place: [fx + inward[0] * TORCH.out, TOP + TORCH.up + 0.22, fz + inward[1] * TORCH.out, roll(fx)], size: [0.55, 0.85] });
        marks.push({ x: fx + inward[0] * 0.03, y: TOP + TORCH.up + 0.1, z: fz + inward[1] * 0.03, inward });
      }
      // Lange faner ned langs veggen rundt sanden.
      const [f, g] = [ring(-0.12)[i], ring(-0.12)[(i + 1) % 8]];
      for (const t of [0.27, 0.73]) push(cloth, new THREE.PlaneGeometry(1, 2.3, 6, 14), at(f[0] + (g[0] - f[0]) * t, 1.95, f[1] + (g[1] - f[1]) * t, inward));
    }
    const cloths = look.join(cloth);
    this.torches = look.billboards(fires, set.flame);
    this.glows = glows(marks);
    meshes.push(this.torches, this.glows, new THREE.Mesh(cloths, banner()));

    // Søylene med ildfat.
    const pillars = [];
    const irons = [];
    for (const b of this.bowls) {
      const inward = [MIDDLE - b.x, MIDDLE - b.z];
      push(pillars, new THREE.CylinderGeometry(0.27, 0.33, b.y - 0.35, 10), at(b.x, (b.y - 0.35) / 2, b.z, inward));
      push(pillars, new THREE.CylinderGeometry(0.42, 0.42, 0.2, 8), at(b.x, 0.1, b.z, inward));
      push(irons, new THREE.CylinderGeometry(0.5, 0.2, 0.35, 10), at(b.x, b.y - 0.18, b.z, inward));
      flames.push({ place: [b.x, b.y + 0.55, b.z, roll(b.x)], size: [1.35, 1.7] });
    }
    meshes.push(new THREE.Mesh(look.join(pillars), look.prop('#8d7a5c', { light: [0.42, 0.3, 0.2], shine: 0.1 })), new THREE.Mesh(look.join(irons), look.prop('#2a2522', { light: [0.8, 0.45, 0.2], shine: 0.6 })));

    // Steinen sverdet står i, midt i vannet.
    const rock = new THREE.DodecahedronGeometry(0.62, 1);
    const spots = rock.attributes.position;
    for (let i = 0; i < spots.count; i++) {
      const k = 0.78 + 0.4 * roll(Math.round(spots.getX(i) * 50) + Math.round(spots.getY(i) * 50) * 3 + Math.round(spots.getZ(i) * 50) * 7);
      spots.setXYZ(i, spots.getX(i) * k, spots.getY(i) * k * 0.62, spots.getZ(i) * k);
    }
    look.soften(rock);
    this.rock = new THREE.Mesh(rock, look.prop('#4d4a46', { light: [0.3, 0.33, 0.36], shine: 0.12 }));
    this.rock.position.set(MIDDLE, -0.2, MIDDLE);
    meshes.push(this.rock);

    // Tilskuerne.
    const people = [];
    for (let i = 0; i < CROWD; i++) {
      const k = Math.floor(roll(i + 0.1) * ROWS);
      const d = (k + 0.5) * DEEP;
      const side = ring(d);
      const s = Math.floor(roll(i + 0.7) * 8);
      const t = 0.04 + 0.92 * roll(i + 0.35);
      const [p, q] = [side[s], side[(s + 1) % 8]];
      const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const l = this.glow(x, HEIGHT + k * RISE + 0.5, z, 0, 0.3, 0);
      if (Math.abs(x - MIDDLE) < 2.6 && z < MIDDLE && k <= SEAT + 1) continue; // her står konsollen
      const size = 1.15 + 0.5 * roll(i + 0.9);
      people.push({ place: [x, HEIGHT + k * RISE, z, roll(i + 0.23)], size: [size, size * 1.3], tint: [0.05 + 0.17 * l[9], 0.05 + 0.105 * l[9], 0.055 + 0.065 * l[9], 0] });
    }
    this.people = look.billboards([...people, ...guests], set.crowd);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), look.sky());
    sky.frustumCulled = false;
    sky.renderOrder = 10;
    meshes.push(this.people, sky);
    const spot = new THREE.Vector3(MIDDLE, HEIGHT + SEAT * RISE, MIDDLE - FLAT - (SEAT + 0.5) * DEEP);
    this.illusion = new Illusion(spot, MIDDLE, along(0.3).map(({ x, z }) => [x, z]), [this.people, sky, ...meshes.filter((m) => m.geometry === cloths)]);
    const arcade = gallery(bays, set[stone].uniforms.uMap.value, this.illusion.uBreak);
    this.illusion.fallers.push(arcade);
    meshes.push(arcade);
    this.people.material.uniforms.uBreak = this.illusion.uBreak;
    meshes.push(this.illusion.group);
    return meshes;
  }

  // walls er flatene av stein. De byttes med noen som kan løse seg opp.
  // floors er sanden, og tiles er bildet av gulvet som egentlig er der.
  prepare(walls, material, floors, sand, tiles) {
    const falling = crumbling(material, this.illusion.uBreak);
    const clean = clearing(sand, tiles, this.illusion.uBreak, this.illusion.machine.position);
    this.illusion.swap = (on) => {
      for (const m of walls) m.material = on ? falling : material;
      for (const m of floors) m.material = on ? clean : sand;
    };
    // Den må være klar i skjermkortet før den trengs, så det ikke hakker akkurat da.
    const ready = new THREE.Mesh(walls[0].geometry, falling);
    const floor = new THREE.Mesh(floors[0].geometry, clean);
    ready.visible = floor.visible = false;
    this.illusion.group.add(ready, floor);
  }

  // Tilskuerne reiser seg og jubler en stund.
  cheer(seconds = 4) { this.loud = seconds; }

  update(delta) {
    this.illusion.update(delta);
    this.torches.visible = this.glows.visible = this.illusion.uBreak.value < 0.12; // de slukner først
    this.loud = Math.max(0, (this.loud ?? 0) - delta);
    const u = this.people.material.uniforms.uCheer;
    u.value += ((this.loud > 0 ? 1 : 0) - u.value) * Math.min(1, delta * 2.5);
  }
}

// Røde faner med et øye på.
function banner() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld, vN;
      ${look.WIND}
      void main() {
        vUv = uv;
        // Faste folder øverst, og vind som løfter duken nederst. Den går aldri inn i veggen.
        vec3 blown = wind(position, 1.0 - uv.y);
        float fold = 0.02 * sin(uv.x * 19.0 + uv.y * 2.0);
        vec3 p = position + normal * (0.05 + fold + max(0.24 * blown.x, -0.02 - fold));
        vN = normalize(normal - vec3(normal.z, 0.0, -normal.x) * (0.24 * blown.y + 0.38 * cos(uv.x * 19.0 + uv.y * 2.0)) - vec3(0.0, 0.24 * blown.z, 0.0));
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld, vN; uniform sampler2D uNoise; uniform vec4 uLevels;
      ${look.FINISH}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        if (vUv.y < 0.14 * abs(p.x) + 0.05 * texture2D(uNoise, vUv * vec2(2.0, 0.1)).r) discard;
        vec2 e = vec2(p.x, (vUv.y - 0.62) * 4.6);
        float shape = abs(e.y) - 0.42 * (1.0 - e.x * e.x * 1.7);
        float eye = smoothstep(0.05, 0.0, abs(shape)) + smoothstep(0.2, 0.15, abs(length(e) - 0.1)) * step(shape, 0.0);
        float edge = smoothstep(0.86, 0.9, abs(p.x)) * smoothstep(0.98, 0.94, abs(p.x));
        // Ildfatene lyser ovenfra og fra siden, og silken har en glans som vandrer når den beveger seg.
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), fire = normalize(vec3(view.x, 1.1, view.z));
        float fold = 0.3 + 0.85 * max(dot(n, fire), 0.0);
        float silk = pow(max(dot(n, normalize(fire + view)), 0.0), 14.0);
        float weave = 0.85 + 0.3 * texture2D(uNoise, vUv * vec2(6.0, 14.0)).g;
        vec3 c = mix(vec3(0.2, 0.014, 0.01), vec3(0.5, 0.33, 0.09), min(1.0, eye + edge)) * fold * weave * (0.35 + 0.75 * vUv.y);
        c += vec3(0.5, 0.2, 0.08) * silk * 0.22 * uLevels.w * (1.0 + 2.0 * min(1.0, eye + edge));
        gl_FragColor = vec4(finish(mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
