// Buen: en rolig, klassisk alvebue i fire størrelser, med rene linjer i polert tre og litt sølv.
// Den brukes overalt der det er en bue. Den skyter mot minus z, hånden er i origo, og bakover er pluss z, som i bue.js.
import * as THREE from 'three';
import { BRIGHT, Craft, DULL, FEATHER, LEATHER, LIGHT, PALE, SILVER, SMOOTH, STEEL, coarse, leaf, paint, ring, sweep } from './smie.js';

const HIGH = 0.072;       // så høyt over hånden pila ligger
const REST = 0.135;       // så langt bak hånden er strengen i ro
const LONGEST = 0.5;      // og så langt kan den dras, som i bue.js
const ROOT = 0.13;        // der lemmene begynner å bøye seg
const V = (...n) => new THREE.Vector3(...n);
const up = V(0, 1, 0);
const [a, b] = [V(), V()];

// Hvert nivå er en egen bue: en kort bue, to mellomting og en stor langbue. Den blir lengre og slankere, og får litt mer sølv. Aldri krøller eller smykker.
// long er hvor langt fra hånden enden av lemmen er, wood er treet, og bow er hvor dypt den er spent.
export const BOWS = [
  { long: 0.44, wood: [0.33, 0.14, 0.05], back: [0.46, 0.22, 0.085], bow: 0.82 },
  { long: 0.54, wood: [0.5, 0.25, 0.075], back: [0.64, 0.37, 0.13], bow: 0.92 },
  { long: 0.66, wood: [0.19, 0.075, 0.035], back: [0.36, 0.17, 0.08], bow: 1.04 },
  { long: 0.82, wood: [0.78, 0.63, 0.43], back: [0.96, 0.86, 0.68], bow: 1.2 },
];
const GLOW = [0.3, 0.75, 0.8];
// Lemmen sett fra siden: hvor langt ut, hvor langt bak, og hvor bred og tykk den er. En eneste rolig S som smalner hele veien.
const CURVE = [[0, -0.004, 1, 1], [0.12, -0.02, 1.06, 0.82], [0.3, -0.046, 1, 0.66], [0.5, -0.044, 0.86, 0.56], [0.68, -0.008, 0.68, 0.48], [0.82, 0.042, 0.52, 0.42], [0.92, 0.07, 0.4, 0.38], [0.97, 0.073, 0.32, 0.34], [1, 0.066, 0.2, 0.24]];
const NOCK = 6; // strengen sitter ved dette punktet
const limbRows = ({ long, bow }) => CURVE.map(([t, z, w, d]) => [ROOT + t * (long - ROOT), z * bow, 0.0165 * w, 0.0155 * d]);

const along = (rows, m) => new THREE.CatmullRomCurve3(rows.map(([y, z]) => V(0, m * y, z)));

function limb(kit, m, level = 0) {
  const put = (...p) => kit.put(...p);
  const how = BOWS[level];
  const rows = limbRows(how);
  put(SMOOTH, sweep(rows, m, { sides: 12, ridge: 0.2 }), how.wood);
  // Ryggen er et tynt lag av lysere tre, limt på utsiden.
  put(SMOOTH, sweep(rows.map(([y, z, w, t]) => [y, z - t * 0.72, w * 0.8, t * 0.42]), m, { sides: 8 }), how.back);
  // Enden: horn på den korte, sølv på de andre, med et hakk til strengen.
  const tip = rows.slice(NOCK - 1);
  put(level ? BRIGHT : SMOOTH, sweep(tip.map(([y, z, w, t]) => [y, z, w * 1.16, t * 1.2]), m, { sides: 8 }), level ? SILVER : [0.7, 0.6, 0.45]);
  const [ny, nz, nw] = rows[NOCK];
  put(level ? BRIGHT : DULL, ring(nw * 1.15, 0.0016), level ? SILVER : LEATHER, { at: [0, m * ny, nz], turn: [m * 0.5, 0, 0] });
  // Et tynt bånd av sølv der lemmen møter grepet.
  put(BRIGHT, ring(0.0178, 0.0016), SILVER, { at: [0, m * (ROOT + 0.004), -0.004] });
  if (!level) return;
  // Nivå 1: én tynn strek av sølv langs ryggen, helt ut.
  put(BRIGHT, sweep(rows.slice(1, NOCK).map(([y, z, w, t]) => [y, z - t * 1.13, w * 0.1, t * 0.1]), m, { sides: 4, ridge: 0 }), SILVER);
  if (level < 2) return;
  // Nivå 2: ett slankt blad på hver side, felt ned i treet, og en strek på innsiden som våkner når du trekker.
  const line = along(rows, m);
  for (const s of [-1, 1]) put(BRIGHT, leaf(level > 2 ? 0.17 : 0.13, 0.0085, 0.0016, 0).rotateY(s * Math.PI / 2), SILVER, { at: [s * 0.0168, m * (ROOT + 0.008), -0.007], turn: [m > 0 ? -0.24 : Math.PI + 0.24, 0, 0] });
  put(LIGHT, sweep(rows.slice(1, NOCK).map(([y, z, w, t]) => [y, z + t * 1.0, w * 0.1, t * 0.12]), m, { sides: 4, ridge: 0 }), GLOW);
  if (level < 3) return;
  // Nivå 3: to hårtynne linjer på siden av lemmen, som møtes og skilles som en stilk i vind.
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const wave = Array.from({ length: 26 }, (_, i) => { const t = 0.2 + 0.58 * (i / 25); const p = line.getPoint(t); const wide = 0.0165 * (1.02 - 0.62 * t); return p.add(V(s * wide, 0, k * 0.0052 * (1 - 0.6 * t) * Math.sin(i * 0.5))); });
    put(BRIGHT, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wave), kit.light ? 20 : 50, 0.0007, 4), SILVER);
  }
}

function handle(kit, level = 0) {
  const put = (...p) => kit.put(...p);
  const { wood } = BOWS[level];
  for (const m of [1, -1]) put(SMOOTH, sweep([[0, 0, 0.0165, 0.02], [0.06, 0.003, 0.0158, 0.0195], [0.1, 0.0, 0.0162, 0.0175], [ROOT, -0.004, 0.0165, 0.0155]], m, { sides: 12, ridge: 0.2 }), wood);
  // Grepet er lær i tette, flate vindinger.
  put(DULL, new THREE.CylinderGeometry(0.0195, 0.0195, 0.112, 16, 10), LEATHER, { at: [0, -0.012, 0.002], size: [0.95, 1, 1.18] });
  for (let i = 0; i < 9; i++) put(DULL, ring(0.0198, 0.0014), [0.2, 0.105, 0.06], { at: [0, -0.06 + i * 0.012, 0.002], turn: [0.2, 0, 0], size: [0.95, 1, 1.18] });
  for (const y of [-0.07, 0.046]) put(BRIGHT, ring(0.0198, 0.002), SILVER, { at: [0, y, 0.002], size: [0.96, 1, 1.16] });
  // Hylla pila ligger på.
  put(level ? BRIGHT : SMOOTH, leaf(0.04, 0.008, 0.0018), level ? SILVER : [0.7, 0.6, 0.45], { at: [0.012, HIGH - 0.0095, 0.01], turn: [-1.45, 0, 0] });
  // Den store har én liten månestein over grepet.
  if (level > 2) for (const s of [-1, 1]) {
    put(LIGHT, new THREE.OctahedronGeometry(0.0058, 2), GLOW, { at: [s * 0.0152, 0.094, 0], size: [0.45, 1.5, 1] });
    put(BRIGHT, new THREE.TorusGeometry(0.0068, 0.0009, 5, 20).rotateY(Math.PI / 2), SILVER, { at: [s * 0.0158, 0.094, 0], size: [1, 1.45, 1] });
  }
}

// Pila peker mot minus z, og spissen er 0,46 foran midten. fire gir den en gnist i spissen, for da smeller den.
function arrowKit(kit, fire, move = null) {
  const start = kit.position.length;
  const put = (...p) => kit.put(...p);
  put(SMOOTH, new THREE.CylinderGeometry(0.0042, 0.0042, 0.76, 7).rotateX(Math.PI / 2), PALE, { at: [0, 0, -0.04] });
  put(BRIGHT, leaf(0.095, 0.013, 0.0036, 0).rotateX(-Math.PI / 2), STEEL, { at: [0, 0, -0.4] });
  put(BRIGHT, new THREE.CylinderGeometry(0.006, 0.0048, 0.03, 8).rotateX(Math.PI / 2), SILVER, { at: [0, 0, -0.4] });
  if (fire) put(LIGHT, new THREE.CylinderGeometry(0.0068, 0.0068, 0.034, 10).rotateX(Math.PI / 2), [1.7, 0.5, 0.08], { at: [0, 0, -0.366] });
  for (let i = 0; i < 3; i++) put(DULL, leaf(0.12, 0.02, 0.0012).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), i ? FEATHER : [0.35, 0.42, 0.36], { at: [0.008 * Math.cos(i * 2.094 + 1.57), 0.008 * Math.sin(i * 2.094 + 1.57), 0.33], turn: [0, 0, i * 2.094] });
  put(BRIGHT, new THREE.CylinderGeometry(0.0052, 0.0052, 0.016, 7).rotateX(Math.PI / 2), SILVER, { at: [0, 0, 0.342] });
  if (move) for (let i = start; i < kit.position.length; i += 3) {
    a.fromArray(kit.position, i).applyMatrix4(move).toArray(kit.position, i);
    a.fromArray(kit.normal, i).transformDirection(move).toArray(kit.normal, i);
  }
  return kit;
}

// Hele buen. spare er hvor mange piler du ser på siden av den, og de vises etter hvor mange du har igjen.
// level er 0 til 3, se BOWS. Build to survive går gjennom alle fire, og ellers brukes nummer 2.
// endless er når pilene aldri tar slutt, og da vises ingen ekstra. fire er sprengpiler.
export function elvenBow({ spare = 3, endless = false, fire = false, level = 2 } = {}) {
  const root = new THREE.Group();
  const material = paint({ wake: 0 });
  const one = new Craft();
  handle(one, level);
  const [ty, tz] = limbRows(BOWS[level])[NOCK];
  const beside = (i) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.046, -0.13, -0.012 + 0.024 * i);
  root.add(one.mesh(material));
  const limbs = [1, -1].map((m) => {
    const kit = new Craft();
    limb(kit, m, level);
    for (let i = 1; i < kit.position.length; i += 3) kit.position[i] -= m * ROOT; // lemmen svinger om stedet den er festet
    const mesh = kit.mesh(material);
    mesh.position.y = m * ROOT;
    root.add(mesh);
    return { mesh, m, tip: V() };
  });
  const thread = new THREE.MeshBasicMaterial({ color: 0xcfd3cf });
  const strings = [0, 1].map(() => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 5), thread); s.frustumCulled = false; root.add(s); return s; });
  const first = arrowKit(new Craft(), fire).mesh(material);
  const model = { root, material, level, drawn: 0, ready: Promise.resolve(), quiver: [] };
  // Bue.js legger pila 0,6 m bak spissen, så her flyttes den fram.
  model.arrow = () => { const g = new THREE.Group(); const m = first.clone(); m.position.z = -0.12; g.add(m); return g; };
  model.nocked = first.clone();
  root.add(model.nocked);
  for (let i = 0; i < spare && !endless; i++) {
    const s = arrowKit(new Craft(), fire, beside(i)).mesh(material);
    root.add(s);
    model.quiver.push(s);
  }
  model.pose = (drawn, on, left = Infinity, shiver = 0) => {
    model.drawn = drawn;
    material.uniforms.uWake.value = drawn;
    const bent = 0.4 * drawn;
    for (const { mesh, m, tip } of limbs) {
      mesh.rotation.x = m * bent;
      const [y, z] = [ty - ROOT, tz];
      tip.set(0, m * (ROOT + y * Math.cos(bent) - z * Math.sin(bent)), y * Math.sin(bent) + z * Math.cos(bent));
    }
    const at = b.set(shiver, HIGH, REST + LONGEST * drawn);
    limbs.forEach(({ tip }, i) => {
      const s = strings[i];
      s.position.copy(tip).add(at).multiplyScalar(0.5);
      a.subVectors(at, tip);
      s.scale.y = a.length();
      s.quaternion.setFromUnitVectors(up, a.normalize());
    });
    model.nocked.visible = on;
    model.nocked.position.copy(at).setX(0).z -= 0.345;
    model.quiver.forEach((s, i) => { s.visible = i < left - (on ? 1 : 0); });
  };
  model.pose(0, true);
  return model;
}

// Buen i ro, som én lettere form for den vennene holder.
export function elvenShape() {
  const kit = new Craft();
  kit.light = true;
  coarse(() => { handle(kit, 2); limb(kit, 1, 2); limb(kit, -1, 2); });
  const [ty, tz] = limbRows(BOWS[2])[NOCK];
  for (const m of [1, -1]) kit.rod(DULL, [0, m * ty, tz], [0, HIGH, REST], 0.0019, [0.8, 0.88, 0.92], 5);
  return kit;
}

// Den samme, for den som ligger på bakken. add(form, farge) tar imot den.
export function bowShape(add) { const kit = elvenShape(); add(kit.geometry(), kit.tint); }
