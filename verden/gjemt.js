// Kister, tønner og kasser. Noen av tingene du trenger, og noen av dem du bare har lyst på, ligger i dem.
// Kista åpner seg når du tar på den. Tønna og kassa går i stykker. Så stiger tingen opp, og du tar den som vanlig.
import * as THREE from 'three';
import { trample } from './eng.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { between, clamp, pick, roll, smooth } from './smaatt.js';
import { freeCells } from './steder.js';

// kinds er det som finnes på banen, share hvor mye av hvert slag ting som ligger gjemt, fra 0 til 1, og empty hvor mange som er tomme.
// Det lyser svakt av dem det er noe i. De tomme er mørke.
const PLACES = {
  'martins-kart': { kinds: ['kasse', 'tonne'], share: { bit: 0.5, evne: 0.7, liv: 0.7 }, empty: 2 },
  havet: { kinds: ['kiste'], share: { evne: 1, liv: 1 }, empty: 1 },
  bum: { kinds: ['tonne', 'kasse', 'kiste'], share: { evne: 0.7, liv: 0.7 }, empty: 2 },
  romskip: { kinds: ['skrin'], share: { celle: 0.5, evne: 0.7, liv: 0.7 }, empty: 0 }, // på flukten har man ikke tid til å åpne tomme (Peder 31.12.2026)
};
const HIGH = { kasse: 0.62, tonne: 0.86, kiste: 0.5, skrin: 0.5 };
const WALL = 0.5;      // så langt fra veggen står midten av dem, i meter
const [HAND, BODY] = [0.52, 0.95]; // så nær en hånd eller hodet ditt må være
const RISES = 0.75;    // sekunder tingen bruker på å komme opp
const FLIES = 1.5;     // og sekunder bitene bruker på å bli borte

const WOOD = [[0.36, 0.24, 0.14], [0.3, 0.2, 0.12], [0.41, 0.28, 0.17], [0.33, 0.21, 0.12]];
const IRON = [0.13, 0.13, 0.14];
const STEEL = [0.19, 0.2, 0.2];

// Samler plater og bånd til én form. bone er midten av biten og et tall som bestemmer hvordan den flyr. lid er 1 på lokket.
class Shape {
  constructor() { Object.assign(this, { parts: [], colour: [], bone: [], lid: [], n: 0 }); }

  // size er målene, at midten, spin en matrise som dreier biten først, og iron er 1 på metall og -1 på bord som står på høykant.
  board(size, at, colour, { iron = 0, lid = 0, spin = null, bend = null } = {}) {
    const g = new THREE.BoxGeometry(...size, 1, bend ? 6 : 1, 1);
    if (bend) bend(g.attributes.position);
    if (spin) g.applyMatrix4(spin);
    g.translate(...at);
    return this.add(g, at, colour, iron, lid);
  }

  add(g, at, colour, iron, lid) {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const seed = roll(++this.n * 1.7);
    for (let i = 0; i < g.attributes.position.count; i++) {
      this.colour.push(...colour.map((c) => c * (0.82 + 0.36 * seed)), iron);
      this.bone.push(...at, seed);
      this.lid.push(lid);
    }
    this.parts.push(g);
    return this;
  }

  done() {
    const g = mergeGeometries(this.parts);
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.colour, 4));
    g.setAttribute('bone', new THREE.Float32BufferAttribute(this.bone, 4));
    g.setAttribute('lid', new THREE.Float32BufferAttribute(this.lid, 1));
    return g;
  }
}

const wood = (i) => WOOD[((i % WOOD.length) + WOOD.length) % WOOD.length];

function crate() {
  const s = new Shape();
  const [w, h, t] = [0.62, HIGH.kasse, 0.028];
  for (const [side, turn] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) {
    const spin = turn ? new THREE.Matrix4().makeRotationY(Math.PI / 2) : null;
    const at = (along, y, out) => (turn ? [side * out, y, along] : [along, y, side * out]);
    for (let i = 0; i < 4; i++) s.board([w - 0.02, h / 4 - 0.012, t], at(0, (i + 0.5) * h / 4, w / 2 - t), wood(i + turn + side), { spin });
    for (const a of [-1, 1]) s.board([0.075, h, t], at(a * (w / 2 - 0.04), h / 2, w / 2), wood(i4(a, side)), { spin });
    const cross = new THREE.Matrix4().makeRotationZ(side * 0.74);
    s.board([0.7, 0.07, t * 0.9], at(0, h / 2, w / 2), wood(2), { spin: spin ? spin.clone().multiply(cross) : cross });
  }
  for (let i = 0; i < 4; i++) s.board([w + 0.02, t, w / 4 - 0.008], [0, h, (i - 1.5) * w / 4], wood(i), {});
  return s.done();
}
const i4 = (a, b) => (a + 1) + (b + 1) / 2;

function barrel() {
  const s = new Shape();
  const [r, h, many] = [0.29, HIGH.tonne, 14];
  const out = (y) => 0.055 * (1 - (2 * y / h) ** 2); // magen på tønna
  for (let i = 0; i < many; i++) {
    const a = (i / many) * 2 * Math.PI;
    s.board([2 * Math.PI * r / many * 1.06, h, 0.026], [Math.sin(a) * r, h / 2, Math.cos(a) * r], wood(i * 3), {
      iron: -1,
      spin: new THREE.Matrix4().makeRotationY(a),
      bend: (p) => { for (let k = 0; k < p.count; k++) { const o = out(p.getY(k)); p.setX(k, p.getX(k) * (1 + o / r)); p.setZ(k, p.getZ(k) + o); } },
    });
  }
  for (const y of [0.09, 0.27, h - 0.27, h - 0.09]) {
    const wide = r + 0.034 + out(y - h / 2);
    s.add(new THREE.CylinderGeometry(wide, wide, 0.045, 20, 1, true).translate(0, y, 0), [0, y, 0], IRON, 1, 0);
  }
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.135; s.board([0.13, 0.024, 2 * Math.sqrt(r * r - (Math.abs(x) - 0.03) ** 2) - 0.05], [x, h - 0.035, 0], wood(i + 1)); }
  return s.done();
}

// Kista på havbunnen og i huset, og skrinet av stål på romskipet. Lokket er en halv sylinder og går rundt hengslene bak.
function chest(steel = false) {
  const s = new Shape();
  const [w, d, h, t] = [0.8, 0.5, 0.3, 0.035];
  const main = (i) => (steel ? STEEL : wood(i));
  const metal = steel ? 1 : 0;
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) s.board([w, h / 3 - (steel ? 0 : 0.006), t], [0, (i + 0.5) * h / 3, z * (d / 2 - t / 2)], main(i + z + 1), { iron: metal });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) s.board([t, h / 3 - (steel ? 0 : 0.006), d - 2 * t], [x * (w / 2 - t / 2), (i + 0.5) * h / 3, 0], main(i + x + 2), { iron: metal });
  s.board([w - 0.02, t, d - 0.02], [0, t / 2, 0], main(1), { iron: metal });
  // Lokket: bord i en bue, med tette gavler.
  const arc = steel ? 3 : 7;
  const r = d / 2;
  const tall = steel ? 0.5 : 0.8;
  for (let i = 0; i < arc; i++) {
    const a = ((i + 0.5) / arc) * Math.PI;
    s.board([w, t * 0.9, (Math.PI * r) / arc * (steel ? 0.98 : 0.94)], [0, h + Math.sin(a) * r * tall, -Math.cos(a) * r * 0.97], main(i), { iron: metal, lid: 1, spin: new THREE.Matrix4().makeRotationX(Math.atan2(-Math.cos(a) * tall, Math.sin(a))) });
  }
  for (const x of [-1, 1]) s.add(new THREE.CircleGeometry(r * 0.96, 14, 0, Math.PI).scale(1, tall, 1).rotateY(x * Math.PI / 2).translate(x * (w / 2 - 0.012), h, 0), [x * w / 2, h + 0.1, 0], main(2), metal, 1);
  for (const x of steel ? [-0.36, 0.36] : [-0.3, 0, 0.3]) {
    for (const z of [-1, 1]) s.board([0.05, h, 0.012], [x, h / 2, z * (d / 2 + 0.004)], IRON, { iron: 1 });
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI;
      s.board([0.05, 0.012, (Math.PI * r) / 9 * 1.12], [x, h + Math.sin(a) * r * tall + 0.018, -Math.cos(a) * r * 1.03], IRON, { iron: 1, lid: 1, spin: new THREE.Matrix4().makeRotationX(Math.atan2(-Math.cos(a) * tall, Math.sin(a))) });
    }
  }
  s.board([0.1, 0.12, 0.03], [0, h - 0.02, d / 2 + 0.012], IRON, { iron: 1, lid: 1 }); // låsen
  return s.done();
}

const SHAPES = { kasse: crate, tonne: barrel, kiste: chest, skrin: () => chest(true) };
const made = new Map();
const shapeOf = (kind) => { if (!made.has(kind)) made.set(kind, SHAPES[kind]()); return made.get(kind); };

// uOpen: 0 er stengt og 1 er åpen. uBurst: sekunder siden den gikk i stykker. uHint er lyset som siver ut mellom bordene.
function material(light, colour, sunk) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: sunk ? { SUNK: '' } : {},
    uniforms: { ...look.shared, uOpen: { value: 0 }, uBurst: { value: 0 }, uHint: { value: 1 }, uColour: { value: new THREE.Vector3(...colour) }, uLight: { value: new THREE.Vector3(...light) } },
    vertexShader: /* glsl */`
      attribute vec4 tint, bone; attribute float lid;
      uniform float uOpen, uBurst; varying vec3 vN, vW, vAt; varying vec4 vTint; varying float vGone;
      mat3 about(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1.0 - c; return mat3(c + a.x*a.x*k, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s, a.x*a.y*k - a.z*s, c + a.y*a.y*k, a.z*a.y*k + a.x*s, a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, c + a.z*a.z*k); }
      void main() {
        vec3 p = position, n = normal;
        vAt = position + bone.w * 7.0; vTint = tint;
        if (lid > 0.5) { // rundt hengslene bak
          mat3 m = about(vec3(1.0, 0.0, 0.0), -1.85 * uOpen);
          vec3 hinge = vec3(0.0, 0.3, -0.25);
          p = m * (p - hinge) + hinge; n = m * n;
        }
        vGone = 0.0;
        if (uBurst > 0.0) { // hver bit flyr sin egen vei og blir liggende litt før den er borte
          float t = uBurst, s = bone.w;
          vec3 out_ = normalize(vec3(bone.x, 0.0, bone.z) + 0.02 * vec3(sin(s * 40.0), 0.0, cos(s * 40.0)));
          mat3 m = about(normalize(vec3(sin(s * 91.0), 0.4, cos(s * 57.0))), min(t, 0.62) * (4.0 + 7.0 * s));
          p = m * (p - bone.xyz); n = m * n;
          float y = max(0.03, bone.y + (1.4 + 1.6 * s) * t - 4.9 * t * t);
          p += vec3(bone.x, y, bone.z) + out_ * (0.5 + 1.3 * fract(s * 13.0)) * min(t, 0.62);
          vGone = smoothstep(${(FLIES * 0.55).toFixed(2)}, ${FLIES.toFixed(2)}, t);
        }
        vN = mat3(modelMatrix) * n;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uLight, uColour; uniform float uHint, uBurst, uOpen;
      varying vec3 vN, vW, vAt; varying vec4 vTint; varying float vGone;
      ${look.FINISH}
      void main() {
        if (texture2D(uNoise, gl_FragCoord.xy / 64.0).r * 0.8 + 0.1 < vGone) discard;
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
        if (dot(n, view) < 0.0) n = -n;
        vec3 side = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
        vec2 at = side.y > 0.6 ? vAt.xz : side.x > side.z ? vAt.zy : vAt.xy;
        // Årene går langs bordet, og alt er litt ujevnt og skittent.
        float iron = max(vTint.a, 0.0);
        if (vTint.a < -0.5) at = at.yx;
        float vein = texture2D(uNoise, vec2(at.x * 0.35, at.y * 4.2)).r, spot = texture2D(uNoise, at * 0.9).g;
        vec3 c = vTint.rgb * mix(0.45 + 0.95 * smoothstep(0.25, 0.75, vein), 0.65 + 0.6 * spot, iron);
        c = mix(c, vec3(0.24, 0.12, 0.06) * (0.6 + spot), iron * 0.45 * smoothstep(0.52, 0.72, spot)); // rust
        #ifdef SUNK
          c = mix(c, vec3(0.1, 0.15, 0.1), 0.65 * smoothstep(0.35, 0.65, spot) * smoothstep(-0.4, 0.6, n.y)); // alger
        #endif
        float up = 0.66 + 0.34 * n.y, low = 0.8 + 0.2 * n.x - 0.08 * n.z;
        vec3 lit = uLight * up * low;
        c = c * lit * 1.55 + iron * 0.5 * uLight * pow(max(dot(reflect(-view, n), normalize(vec3(0.2, 1.0, 0.3))), 0.0), 14.0);
        c += uColour * uHint * 0.16 * pow(max(0.0, sin(uTime * 1.6)), 2.0) * pow(1.0 - max(dot(n, view), 0.0), 2.0); // noe lyser der inne
        c = mix(c, uFogColour * uLight * 0.4, fogAmount(distance(vW, cameraPosition)));
        gl_FragColor = vec4(finish(inSea(c, vW)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const GLOW = { bit: [0.2, 1, 0.4], perle: [0.6, 0.75, 0.9], celle: [1, 0.55, 0.15], evne: [0.25, 0.6, 1], liv: [1, 0.12, 0.15] };

// Et sted inntil en vegg i samme rute, så den ikke står midt i gangen. Svarer med plassen og hvilken vei den ser.
function nook(bane, x, z) {
  const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dz]) => !bane.sea && !bane.outdoorsAt(i, j) && (!bane.floorAt(i + dx, j + dz) || bane.edge(dx !== 0, Math.max(i, i + dx), Math.max(j, j + dz)) === 1));
  for (const [dx, dz] of sides.sort(() => Math.random() - 0.5)) {
    const at = { x: x + dx * (CELL / 2 - WALL), z: z + dz * (CELL / 2 - WALL), turn: Math.atan2(-dx, -dz) };
    if (!bane.furniture?.touches(at.x, 0.2, at.z, 0.4)) return at;
  }
  // På havbunnen ligger det steiner. Kista står ved siden av dem, men aldri utenfor kanten, for dit kommer man ikke.
  const turn = between(0, 2 * Math.PI);
  for (let k = 0; bane.massive && k < 24; k++) {
    const [a, far] = [turn + k * 2.4, 0.22 * k];
    const at = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, turn };
    if (bane.isInside(at.x, at.z) && ![0.2, 0.6, 1.1].some((up) => bane.massive.touches(at.x, up - bane.deepAt(at.x, at.z), at.z, 0.6))) return at;
  }
  return { x, z, turn };
}

export class Hidden {
  constructor(quest) {
    Object.assign(this, { quest, list: [] });
    const { bane, items } = quest;
    const plan = PLACES[bane.key];
    if (!plan) return;
    for (const [kind, share] of Object.entries(plan.share)) {
      const some = items.filter((i) => i.kind === kind && !i.taken).sort(() => Math.random() - 0.5);
      // Alltid minst én av hvert slag, så ingen tur er uten.
      for (const item of some.slice(0, Math.max(1, Math.round(some.length * share)))) this.put(pick(plan.kinds), item.home, item);
    }
    const cells = freeCells(bane).sort(() => Math.random() - 0.5);
    const near = (c) => items.some((i) => Math.hypot(i.home.x - (c.x + 0.5) * CELL, i.home.z - (c.y + 0.5) * CELL) < 5) || this.list.some((b) => Math.hypot(b.mesh.position.x - (c.x + 0.5) * CELL, b.mesh.position.z - (c.y + 0.5) * CELL) < 9);
    for (const c of cells) {
      if (this.list.filter((b) => !b.item).length >= plan.empty) break;
      if (!near(c)) this.put(pick(plan.kinds), { x: (c.x + 0.5) * CELL, z: (c.y + 0.5) * CELL });
    }
  }

  // spot er stedet, og item det som ligger i den, eller ingenting.
  put(kind, spot, item = null) {
    const { bane, group } = this.quest;
    const at = nook(bane, spot.x, spot.z);
    const floor = bane.groundAt(at.x, at.z) - (bane.sea ? bane.deepAt(at.x, at.z) : 0);
    if (bane.ground && bane.outdoorsAt(Math.floor(at.x / CELL), Math.floor(at.z / CELL))) trample(bane.ground, at.x, at.z); // ellers vokser gresset opp gjennom kista
    const mesh = new THREE.Mesh(shapeOf(kind), material([0.3, 0.32, 0.32], GLOW[item?.kind] ?? [1, 1, 1], bane.sea));
    mesh.position.set(at.x, floor, at.z);
    mesh.rotation.y = at.turn;
    group.add(mesh);
    if (item) this.quest.move(item, at.x, Math.max(item.home.y, floor + HIGH[kind] + 0.3), at.z);
    this.list.push({ kind, item, mesh, floor, time: -1 });
    this.shut(this.list.at(-1));
  }

  shut(box) {
    const { uOpen, uBurst, uHint } = box.mesh.material.uniforms;
    if (box.item?.taken) return;
    box.time = -1;
    uOpen.value = uBurst.value = 0;
    uHint.value = box.item ? 1 : 0;
    box.mesh.visible = true;
    if (!box.item) return;
    box.item.stowed = true;
    box.item.mesh.visible = box.item.halo.visible = false;
  }

  // Tingene får nye steder, og det de lå i, også.
  dispose() {
    for (const { item, mesh } of this.list) {
      mesh.removeFromParent();
      mesh.material.dispose();
      if (item) item.stowed = false;
    }
    this.list = [];
  }

  // Banen begynner på nytt.
  reset() { for (const box of this.list) this.shut(box); }

  open(box) {
    const { game } = this.quest;
    const { kind, mesh } = box;
    box.time = 0;
    const at = [mesh.position.x, box.floor + 0.4, mesh.position.z];
    if (this.quest.bane.sea) game.sound.once('bobler');
    if (kind === 'kiste' || kind === 'skrin') game.sound.from('knirk', at, { level: 1.5, rate: kind === 'skrin' ? 1.5 : 1.15, reach: 3 });
    else { game.sound.from('skrogslag', at, { level: 0.9, rate: 1.7, reach: 3 }); game.sound.from('kokos', at, { level: 1, rate: 0.8, reach: 3 }); }
    game.shudder?.(0.6, 90);
  }

  lit(box) {
    const light = this.quest.game.figureLight;
    if (box.lit || !light) return;
    box.lit = true;
    const { x, z } = box.mesh.position;
    const l = light.at(x, box.floor + 0.7, z, 0, 0, 0);
    const { sea } = this.quest.bane;
    const lit = [0, 1, 2].map((c) => clamp((sea ? 0.05 : 0.1) + 2.3 * (l[c] + l[3 + c] + l[6 + c]) + l[9] * [1, 0.45, 0.12][c], 0, sea ? 0.45 : 1));
    const grey = (lit[0] + lit[1] + lit[2]) / 3; // øynene venner seg til fargen på lampene
    box.mesh.material.uniforms.uLight.value.set(...lit.map((v) => (sea ? v : grey + 0.4 * (v - grey))));
  }

  update(delta) {
    const { game } = this.quest;
    const { head } = game;
    let hands = null;
    for (const box of this.list) {
      const { item, mesh, kind } = box;
      if (!mesh.visible) continue;
      const far = Math.hypot(mesh.position.x - head.x, mesh.position.z - head.z);
      if (far < 24) this.lit(box);
      if (box.time < 0) {
        if (far > 3) continue;
        hands ??= Object.values(game.hands());
        const middle = box.floor + HIGH[kind] / 2;
        const near = (p, reach) => Math.hypot(p.x - mesh.position.x, Math.max(0, Math.abs(p.y - middle) - HIGH[kind] / 2), p.z - mesh.position.z) < reach;
        if ((far < BODY && Math.abs(head.y - middle) < 2) || hands.some((h) => near(h.position, HAND))) this.open(box);
        continue;
      }
      box.time += delta;
      const { uOpen, uBurst, uHint } = mesh.material.uniforms;
      const t = box.time;
      uHint.value = Math.min(uHint.value, Math.max(0, 1 - t * 3));
      if (kind === 'kiste' || kind === 'skrin') uOpen.value = smooth(0, 0.6, t) + 0.06 * Math.sin(Math.min(1, t) * Math.PI * 2) * (1 - Math.min(1, t));
      else { uBurst.value = t; if (t > FLIES) mesh.visible = false; }
      if (!item?.stowed) continue;
      const up = smooth(0.1, RISES, t);
      if (up > 0) item.mesh.visible = item.halo.visible = true;
      item.mesh.position.y = box.floor + 0.2 + (item.home.y - box.floor - 0.2) * up;
      item.mesh.rotation.y += delta * (1.1 + 7 * (1 - up));
      if (up >= 1) item.stowed = false;
    }
  }
}
