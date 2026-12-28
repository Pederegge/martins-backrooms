// Hattene ved speilet i lobbyen. Ta på en, og du har den på deg til du henger den tilbake. Noen må låses opp med nuggets.
// Valget ligger bare i nettleseren.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { figureUniforms, litMaterial } from '../monstre/figur.js';
import { paint } from './formfarge.js';
import { Buttons } from './knapper.js';
import { foundAll } from './nuggets.js';
import * as look from './flater.js';
import { ICE, LEAF as ON, SOFT as DIM, backdrop, headline, write } from './tavlestil.js';

const STORE = 'chimps.hatt';

// needs er hvor mange nuggets du må ha funnet. Hattene er laget slik at 1 er halve bredden på hodet, og bunnen er i null.
export const HATS = [
  { kind: 'party', needs: 0 }, { kind: 'propeller', needs: 0 }, { kind: 'cowboy', needs: 0 }, { kind: 'coconut', needs: 0 },
  { kind: 'top', needs: 0 }, { kind: 'pirate', needs: 5 }, { kind: 'wizard', needs: 10 }, { kind: 'viking', needs: 20 },
];

let mine;
export function chosenHat() {
  if (mine === undefined) {
    try { mine = localStorage.getItem(STORE); } catch { /* da går du uten */ }
    if (mine === 'banana') chooseHat('coconut'); // den gamle hatten på samme krok
    if (!HATS.some((h) => h.kind === mine && open(h))) mine = null;
  }
  return mine;
}

export function chooseHat(kind) {
  mine = kind;
  try { if (kind) localStorage.setItem(STORE, kind); else localStorage.removeItem(STORE); } catch { /* da gjelder valget bare til du lukker spillet */ }
}

export const open = (hat) => foundAll() >= hat.needs;

// --- Formene ---

const lathe = (points, around = 36) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), around);
const ring = (r, thick, y, flat = 1) => new THREE.TorusGeometry(r, thick, 8, 36).rotateX(Math.PI / 2).scale(1, flat, 1).translate(0, y, 0);
const ball = (r, x, y, z) => new THREE.SphereGeometry(r, 14, 10).translate(x, y, z);

const SHAPES = {
  party() {
    const stripes = (x, y, z) => ['#e23d6d', '#ffd23f', '#2fb5c9'][Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5 + y * 0.35) * 9) % 3];
    const parts = [paint(new THREE.CylinderGeometry(0.03, 0.62, 1.5, 54, 24, true).translate(0, 0.75, 0), stripes, 0.05), paint(ring(0.62, 0.05, 0.02), '#fff3d6')];
    for (let i = 0; i < 16; i++) {
      const v = new THREE.Vector3().setFromSphericalCoords(0.13, Math.acos(1 - (2 * i + 1) / 16), i * 2.4);
      parts.push(paint(new THREE.SphereGeometry(0.085, 7, 5).translate(v.x, 1.54 + v.y, v.z), '#fff3d6'));
    }
    return parts;
  },
  propeller() {
    const wedge = (x, y, z) => ['#d5402f', '#f2c230', '#3478c7', '#3da35a'][Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5) * 8) % 4];
    const parts = [paint(new THREE.SphereGeometry(0.92, 48, 14, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.78, 1), wedge, 0.08)];
    parts.push(paint(new THREE.CylinderGeometry(0.62, 0.66, 0.05, 30, 1).scale(1, 1, 0.75).rotateX(0.16).translate(0, 0.02, 0.92), '#d5402f'));
    parts.push(paint(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 10).translate(0, 0.82, 0), '#d8dde0', 0));
    parts.push(paint(ball(0.07, 0, 0.98, 0), '#d5402f', 0));
    return parts;
  },
  // Den delen av hatten som snurrer.
  blades() {
    return [-1, 1].map((s) => paint(new THREE.SphereGeometry(0.3, 16, 8).scale(1.15, 0.09, 0.36).rotateX(s * 0.35).translate(s * 0.36, 0.95, 0), s < 0 ? '#f2c230' : '#3478c7', 0));
  },
  cowboy() {
    // Bremmen er bøyd opp på sidene, og pullen er klemt sammen på midten.
    const bend = (g) => {
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
        const out = Math.max(0, Math.hypot(x, z) - 0.8);
        const crown = THREE.MathUtils.smoothstep(y, 0.5, 0.95);
        at.setXYZ(i, x * (1 - 0.1 * crown), y + 0.75 * out * (x * x) / (x * x + z * z + 0.01) - 0.16 * out * (z * z) / (x * x + z * z + 0.01) - 0.2 * crown * Math.exp(-((x / 0.2) ** 2)), z);
      }
      g.computeVertexNormals();
      return g;
    };
    return [paint(bend(lathe([[1.5, 0.03], [1.52, 0.06], [1.2, 0.05], [0.84, 0.07], [0.8, 0.2], [0.74, 0.6], [0.66, 0.84], [0.5, 0.94], [0.25, 0.97], [0, 0.97]], 48)), '#8a5a2f'), paint(ring(0.8, 0.05, 0.2, 1.8), '#3d2413'), paint(ball(0.09, 0, 0.2, 0.82), '#ffc53d', 0)];
  },
  coconut() {
    // Et halvt kokosnøttskall med åpningen ned, tråder av bast og de tre merkene på toppen.
    const bark = (x, y, z) => ['#6b4424', '#7d5230', '#5a381d'][Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5 + 0.02 * Math.sin(y * 9)) * 33) % 3];
    const parts = [
      paint(new THREE.SphereGeometry(1, 66, 18, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.98, 1).translate(0, 0.02, 0), bark),
      paint(ring(0.955, 0.062, 0.02, 1.1), '#fbf5e6', 0.03), // kjøttet
      paint(ring(1.0, 0.035, 0.07, 1.2), '#4a2e17', 0),
    ];
    for (const [a, r] of [[0.5, 0.2], [2.6, 0.2], [4.7, 0.21]]) parts.push(paint(new THREE.SphereGeometry(0.085, 12, 8).scale(1, 0.4, 1).translate(r * Math.sin(a), 0.985, r * Math.cos(a)), '#2a180c', 0));
    for (let i = 0; i < 26; i++) {
      const [a, up] = [i * 2.4, 0.25 + 0.95 * ((i * 0.618) % 1)];
      const at = new THREE.Vector3().setFromSphericalCoords(0.99, up, a);
      parts.push(paint(new THREE.CylinderGeometry(0.004, 0.014, 0.2, 5).translate(0, 0.08, 0).rotateX(up * 0.6 + 0.7).rotateY(a).translate(at.x, at.y, at.z), i % 2 ? '#b08a58' : '#8d6438', 0));
    }
    return parts;
  },
  top() {
    return [paint(lathe([[1.22, 0.02], [1.25, 0.07], [0.84, 0.05], [0.76, 0.1], [0.72, 0.6], [0.78, 1.18], [0.8, 1.24], [0.7, 1.27], [0, 1.27]]), '#26242b'), paint(new THREE.CylinderGeometry(0.755, 0.78, 0.22, 36, 1, true).translate(0, 0.22, 0), '#b3202f', 0.05)];
  },
  pirate() {
    // To brettede sider som møtes i spisser.
    const side = new THREE.Shape();
    side.moveTo(-1.35, 0.12);
    side.bezierCurveTo(-1, 0.2, -0.8, 0.98, 0, 1.08);
    side.bezierCurveTo(0.8, 0.98, 1, 0.2, 1.35, 0.12);
    side.bezierCurveTo(0.8, -0.12, -0.8, -0.12, -1.35, 0.12);
    const curl = (g, s) => { // sidene bøyer seg rundt hodet
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) + s * (0.86 - 0.44 * at.getX(i) ** 2 - 0.12 * at.getY(i)));
      g.computeVertexNormals();
      return g;
    };
    const parts = [paint(new THREE.SphereGeometry(0.85, 30, 10, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.8, 0.92), '#1d1b22')];
    for (const s of [-1, 1]) {
      parts.push(paint(curl(new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false, curveSegments: 20 }), s), '#26242c'));
      const edge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side.getPoints(20).slice(0, 41).map((p) => new THREE.Vector3(p.x, p.y, 0.025))), 60, 0.035, 6);
      parts.push(paint(curl(edge, s), '#e0b040', 0));
    }
    const z = 0.9;
    const bone = '#f2ead2';
    parts.push(paint(ball(0.2, 0, 0.6, z - 0.03).scale(1, 1, 1), bone, 0), paint(new THREE.BoxGeometry(0.2, 0.14, 0.14).translate(0, 0.42, z + 0.03), bone, 0));
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.06, s * 0.075, 0.6, z + 0.13), '#17151a', 0));
      parts.push(paint(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 8).rotateZ(s * 1.1).translate(0, 0.34, z), bone, 0));
      for (const e of [-1, 1]) parts.push(paint(ball(0.06, e * 0.35, 0.34 - s * e * 0.18, z), bone, 0));
    }
    return parts;
  },
  wizard() {
    // Spissen knekker bakover. Gullstjernene sitter utenpå.
    const parts = [paint(lathe([[1.42, 0.0], [1.44, 0.04], [0.86, 0.08], [0.78, 0.16], [0.6, 0.7], [0.42, 1.15], [0.24, 1.6], [0.1, 1.95], [0, 2.05]], 40), '#3a2a86')];
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.055 : 0.13; star[i ? 'lineTo' : 'moveTo'](r * Math.sin((i * Math.PI) / 5), r * Math.cos((i * Math.PI) / 5)); }
    for (const [turn, y, r] of [[0.1, 0.48, 0.71], [1.3, 0.86, 0.56], [2.6, 0.5, 0.7], [3.9, 0.9, 0.55], [5.1, 0.5, 0.7], [5.75, 1.05, 0.49]]) parts.push(paint(new THREE.ExtrudeGeometry(star, { depth: 0.02, bevelEnabled: false }).rotateX(-0.36).translate(0, y, r).rotateY(turn), '#ffd34d', 0));
    parts.push(paint(ring(0.81, 0.05, 0.14, 1.8), '#ffc53d', 0));
    for (const g of parts) {
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) { const up = Math.max(0, at.getY(i) - 1); at.setZ(i, at.getZ(i) - 0.55 * up * up); at.setY(i, at.getY(i) - 0.18 * up * up); }
      g.computeVertexNormals();
    }
    return parts;
  },
  viking() {
    const steel = '#9aa4aa';
    const parts = [paint(new THREE.SphereGeometry(0.95, 36, 14, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.86, 1), steel), paint(ring(0.95, 0.07, 0.04, 1.6), '#c18a35')];
    for (const turn of [0, Math.PI / 2]) parts.push(paint(new THREE.TorusGeometry(0.955, 0.055, 6, 30, Math.PI).scale(1, 0.86, 1.2).rotateY(turn), '#c18a35'));
    for (let i = 0; i < 12; i++) parts.push(paint(ball(0.045, 1.02 * Math.sin(i * 0.5236), 0.05, 1.02 * Math.cos(i * 0.5236)), '#e8d9a8', 0));
    for (const s of [-1, 1]) {
      const line = new THREE.CatmullRomCurve3([[0.8, 0.36], [1.18, 0.46], [1.46, 0.78], [1.48, 1.24], [1.36, 1.5]].map(([x, y]) => new THREE.Vector3(s * x, y, 0)));
      const horn = new THREE.TubeGeometry(line, 24, 1, 12);
      const at = horn.attributes.position;
      for (let k = 0; k < at.count; k++) { // tykk ved hjelmen, spiss ytterst
        const t = Math.floor(k / 13) / 24;
        const p = line.getPointAt(t);
        const r = 0.2 * (1 - t) ** 0.7 + 0.008;
        at.setXYZ(k, p.x + (at.getX(k) - p.x) * r, p.y + (at.getY(k) - p.y) * r, p.z + (at.getZ(k) - p.z) * r);
      }
      horn.computeVertexNormals();
      parts.push(paint(horn, (x, y) => (y > 1.22 ? '#4a3a2a' : '#eadfc2')));
    }
    return parts;
  },
};

const shapes = new Map();
function shape(kind) {
  if (!shapes.has(kind)) shapes.set(kind, mergeGeometries(SHAPES[kind]()));
  return shapes.get(kind);
}

// Et materiale med faste lamper, til det som henger og ligger i lobbyen. Alt deler det.
let still = null;
export function roomPaint() {
  if (still) return still;
  const uniforms = figureUniforms();
  uniforms.uSix.value.forEach((v, i) => v.set(1, 0.97, 0.9).multiplyScalar([0.62, 0.62, 0.95, 0.3, 0.72, 0.72][i]));
  still = litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), uniforms);
  return still;
}

// Hatten for seg selv, til bildet i samleboka.
export const hatMesh = (kind) => new THREE.Mesh(shape(kind), roomPaint());

// --- På hodet ---

// Hårtusten legges flat under hatten. Her er formen slik den var, så den spretter opp igjen når hatten er av.
const loose = new Map();
const seenAs = new THREE.Matrix4();

export function fluff(geometry) {
  const was = loose.get(geometry);
  if (!was) return;
  geometry.attributes.position.array.set(was);
  geometry.attributes.position.needsUpdate = true;
  loose.delete(geometry);
}

// Når du forlater lobbyen. Formene brukes også andre steder, og der er hatten ikke med.
export function letDown() { for (const geometry of [...loose.keys()]) fluff(geometry); }

// middle er der hatten sitter, målt i knokkelen, og r er størrelsen på den.
function flatten(mesh, bone, middle, r) {
  const { geometry, skeleton, bindMatrix } = mesh;
  const i = skeleton?.bones.indexOf(bone) ?? -1;
  if (i < 0 || loose.has(geometry) || geometry.attributes.position.isInterleavedBufferAttribute) return;
  const { position } = geometry.attributes;
  loose.set(geometry, position.array.slice());
  seenAs.multiplyMatrices(skeleton.boneInverses[i], bindMatrix);
  const back = seenAs.clone().invert();
  const top = middle.y + 0.2 * r;
  for (let k = 0; k < position.count; k++) {
    spot.fromBufferAttribute(position, k).applyMatrix4(seenAs);
    if (spot.y < top || Math.hypot(spot.x - middle.x, spot.z - middle.z) > 1.1 * r) continue;
    spot.y = top + 0.1 * (spot.y - top);
    const out = Math.max(1, Math.hypot(spot.x - middle.x, spot.z - middle.z) / (0.5 * r));
    spot.x = middle.x + (spot.x - middle.x) / out;
    spot.z = middle.z + (spot.z - middle.z) / out;
    spot.applyMatrix4(back);
    position.setXYZ(k, spot.x, spot.y, spot.z);
  }
  position.needsUpdate = true;
}

const spot = new THREE.Vector3();

// Setter hatten du har valgt, på hodet ditt. Kalles i hvert bilde i lobbyen og gjør bare noe når valget er et annet enn sist.
export function wearHat(me, delta = 0) {
  if (!me) return;
  const kind = chosenHat();
  if (me.blades) me.blades.rotation.y += delta * 9;
  const crown = me.figure.meshes.find((m) => m.name === 'Hodet krone');
  if (me.hatted === kind && (!kind || !crown)) return;
  const { figure } = me;
  if (me.hat) {
    figure.meshes.splice(0, figure.meshes.length, ...figure.meshes.filter((m) => m !== me.hat && m !== me.blades));
    for (const m of [me.hat, me.blades]) { m?.removeFromParent(); m?.material.dispose(); }
    me.hat = me.blades = null;
  }
  // Kronen og hatten kan ikke være på samtidig. crowned settes tilbake, så kronen kommer igjen når hatten henges opp.
  if (crown) {
    if (kind) { crown.removeFromParent(); figure.meshes.splice(figure.meshes.indexOf(crown), 1); }
  }
  me.crowned = kind ? true : Boolean(crown);
  me.hatted = kind;
  for (const m of figure.meshes) if (m.name.startsWith('Hodet')) fluff(m.geometry);
  if (!kind) return;
  figure.bones.Hode?.scale.setScalar(1 / (me.small ?? 1)); // måles på et hode av vanlig størrelse, se headed i kropp.js
  const fit = fitHat(figure, me.root, figure.meshes.filter((m) => m.name.startsWith('Hodet') && !m.userData.pynt));
  if (!fit) return;
  const put = (name) => {
    const mesh = hang(name, figure, fit);
    mesh.name = 'Hodet hatt';
    mesh.visible = false;
    figure.meshes.push(mesh);
    return mesh;
  };
  me.hat = put(kind);
  if (kind === 'propeller') me.blades = put('blades');
}

// Finner stedet på hodet der en hatt skal sitte, og legger hårtusten flatt. meshes er delene hodet er en del av.
export function fitHat(figure, root, meshes) {
  const bone = figure.bones.Hode ?? figure.bones.Hodet;
  const heads = meshes.filter((m) => !m.name.includes('pels'));
  if (!bone || !heads.length) return null;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const points = [];
  const inBone = bone.matrixWorld.clone().invert();
  for (const head of heads) {
    const way = inBone.clone().multiply(head.matrixWorld); // én gang per del, for dette er tusenvis av punkter
    const at = head.name.startsWith('Hodet') ? -1 : head.skeleton?.bones.indexOf(bone) ?? -1;
    for (let i = 0; i < head.geometry.attributes.position.count; i += 3) {
      if (!onHead(head, at, i)) continue;
      points.push(head.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(way));
      box.expandByPoint(points.at(-1));
    }
  }
  if (!points.length) return null;
  const r = 0.4 * Math.min(box.max.x - box.min.x, box.max.z - box.min.z);
  box.getCenter(spot);
  // Hatten hviler på selve hodet, ikke på hårtusten. Derfor måles høyden et stykke ut fra midten.
  const around = points.filter((p) => p.y > spot.y && Math.abs(Math.hypot(p.x - spot.x, p.z - spot.z) / r - 0.72) < 0.14).map((p) => p.y).sort((x, y) => x - y);
  spot.y = (around[Math.floor(around.length * 0.6)] ?? box.max.y - r * 0.6) - 0.08 * r;
  const middle = spot.clone();
  for (const m of meshes) flatten(m, bone, middle, r);
  return { bone, middle, r };
}

// Er hele kroppen sydd sammen til én form, er det bare det som følger hodet som skal måles.
function onHead(mesh, at, i) {
  if (at < 0) return true;
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === at && skinWeight.getComponent(i, k) > 0.6) return true;
  return false;
}

export function hang(name, figure, { bone, middle, r }) {
  const mesh = new THREE.Mesh(shape(name), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), figure.uniforms));
  mesh.position.copy(middle);
  mesh.scale.setScalar(r);
  mesh.rotation.x = -0.1;
  mesh.frustumCulled = false;
  bone.add(mesh);
  return mesh;
}

// Hatten på en annen ape enn deg. Hårtusten legges flatt bare på denne, ikke på de andre som er av samme slag, så den får sin egen form.
// Svarer med { own, hats, blades }: formene og hattene som må ryddes bort igjen med hatOff, og propellen.
export function putHat(figure, root, hat) {
  if (!hat) return { own: null, hats: null, blades: null };
  const own = new Map();
  for (const m of figure.meshes) {
    if (!own.has(m.geometry)) {
      const g = new THREE.BufferGeometry().setIndex(m.geometry.index);
      for (const [name, attribute] of Object.entries(m.geometry.attributes)) g.setAttribute(name, name === 'position' ? attribute.clone() : attribute);
      own.set(m.geometry, g);
    }
    m.geometry = own.get(m.geometry);
  }
  const fit = fitHat(figure, root, figure.meshes.filter((m) => m.isSkinnedMesh));
  const hats = fit && (hat === 'propeller' ? ['propeller', 'blades'] : [hat]).map((kind) => hang(kind, figure, fit));
  return { own: [...own.values()], hats, blades: hats?.[1] ?? null };
}

export function hatOff({ own, hats }) {
  for (const m of hats ?? []) { m.removeFromParent(); m.material.dispose(); }
  for (const g of own ?? []) { fluff(g); g.dispose(); }
}

// --- Veggen ---

const COLUMNS = 4;
const [GAP_X, GAP_Y] = [0.36, 0.44];
const LOW = 0.54;              // høyden på den nederste raden. Øynene er 75 cm over gulvet
const [WIDE, HIGH] = [1.56, 1.2];
const MIDDLE = 0.86;
const DOTS = 400;
const NEAR = 1.6;
const SIZE = 0.105;            // halve bredden på hodet hattene henger som
const OUT = 0.3;               // og så langt fra veggen
const LIGHT = [0.42, 0.44, 0.42];

export class HatWall {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    this.game = game;
    this.root = parent;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.08, HIGH + 0.08, 0.05), look.prop('#2b3134', { light: LIGHT, shine: 0.6 }));
    frame.position.set(0, MIDDLE, 0.135);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * DOTS), height: Math.round(HIGH * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, MIDDLE, 0.162);
    parent.add(frame, screen);
    this.buttons = new Buttons(game, HATS.map((_, i) => {
      const mesh = new THREE.Object3D();
      const place = new THREE.Vector3(...this.placeOf(i), OUT);
      mesh.position.copy(place);
      parent.add(mesh);
      return { mesh, place, half: [GAP_X / 2 - 0.03, GAP_Y / 2 - 0.05], down: 0, wall: true };
    }), 0.13, false);
    this.at = new THREE.Vector3();
    this.many = -1;
    for (const kind of [...HATS.map((h) => h.kind), 'blades']) shape(kind); // nå, mens det er mørkt, for det tar tid første gang
    this.lent = new Map(); // hatter en av apene har på seg, og hvem
  }

  placeOf(i) { return [((i % COLUMNS) - (COLUMNS - 1) / 2) * GAP_X, LOW + (i < COLUMNS ? GAP_Y : 0)]; }

  update(delta) {
    const { game, buttons } = this;
    if (this.many !== foundAll()) this.draw();
    this.root.getWorldPosition(this.at);
    const near = Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < NEAR;
    const i = near ? buttons.read() : -1;
    if (!near) buttons.far();
    if (i >= 0) this.choose(i);
  }

  choose(i) {
    const { game } = this;
    const hat = HATS[i];
    if (!open(hat)) {
      game.flat?.('klikk', 0.5);
      game.say(`${hat.needs} nuggets for this one.\nYou have ${foundAll()}.`, 4);
      return;
    }
    const off = chosenHat() === hat.kind;
    this.onTake?.(hat.kind, this.lent.get(hat.kind)); // har en ape den på seg, tar du den fra den
    chooseHat(off ? null : hat.kind);
    game.sound.once('knapp');
    if (!off) { game.sound.once('sjimp-glad'); game.say('Look in the mirror!', 3); }
    this.draw();
  }

  // Alle hattene er én form, så de tegnes i én omgang. Den du har på deg, henger ikke her.
  draw() {
    this.many = foundAll();
    const { pen, map } = this;
    const { width: w, height: h } = map.image;
    backdrop(pen, w, h, ICE);
    headline(pen, 'HATS', w / 2, 38, 44, ICE);
    const parts = [];
    HATS.forEach((hat, i) => {
      const [x, y] = this.placeOf(i);
      const [px, py] = [w / 2 + x * DOTS, h / 2 - (y - MIDDLE) * DOTS];
      const worn = hat.kind === chosenHat();
      pen.fillStyle = worn ? ON : '#24445a';
      pen.fillRect(px - 62, py + 44, 124, 5);
      if (worn) write(pen, 'ON', px, py, 40, DIM, { align: 'center', weight: 700 });
      if (!open(hat)) write(pen, `${hat.needs} NUGGETS`, px, py + 78, 20, '#ffc53d', { align: 'center', weight: 700 });
      if (worn || this.lent.has(hat.kind)) return;
      for (const name of hat.kind === 'propeller' ? ['propeller', 'blades'] : [hat.kind]) {
        const g = shape(name).clone();
        if (!open(hat)) { const c = g.attributes.color; for (let k = 0; k < c.array.length; k++) c.array[k] = 0.03 + 0.07 * c.array[k]; }
        parts.push(g.applyMatrix4(new THREE.Matrix4().makeRotationX(0.12).scale(new THREE.Vector3(SIZE, SIZE, SIZE)).setPosition(x, y - 0.045, OUT)));
      }
    });
    map.needsUpdate = true;
    if (this.hung) { this.hung.geometry.dispose(); this.hung.removeFromParent(); }
    this.hung = new THREE.Mesh(mergeGeometries(parts), roomPaint());
    this.root.add(this.hung);
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
    this.hung?.geometry.dispose();
  }
}
