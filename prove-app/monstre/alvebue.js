// Buen: lang og slank, skåret i lyst tre, med blader av sølv, ranker av gull og en stein i grepet som våkner når du trekker strengen.
// Den brukes overalt der det er en bue. Den skyter mot minus z, hånden er i origo, og bakover er pluss z, som i bue.js.
import * as THREE from 'three';
import { BRIGHT, Craft, DULL, FEATHER, GOLD, LEATHER, LIGHT, PALE, SILVER, SMOOTH, STEEL, WOOD, coarse, leaf, paint, ring, sweep } from './smie.js';

const HIGH = 0.072;       // så høyt over hånden pila ligger
const REST = 0.135;       // så langt bak hånden er strengen i ro
const LONGEST = 0.5;      // og så langt kan den dras, som i bue.js
const ROOT = 0.13;        // der lemmene begynner å bøye seg
const V = (...n) => new THREE.Vector3(...n);
const up = V(0, 1, 0);
const [a, b] = [V(), V()];

// En lem sett fra siden: hvor høyt, hvor langt bak, og hvor bred og tykk den er der.
const LIMB = [[0.0, 0.0, 0.017, 0.021], [0.07, 0.006, 0.0155, 0.02], [0.13, -0.012, 0.0165, 0.016], [0.22, -0.05, 0.019, 0.0115], [0.33, -0.062, 0.0175, 0.0095], [0.44, -0.03, 0.0145, 0.008], [0.53, 0.035, 0.011, 0.0068], [0.585, 0.075, 0.0085, 0.006], [0.625, 0.078, 0.006, 0.005], [0.648, 0.055, 0.004, 0.004], [0.645, 0.03, 0.0022, 0.0028]];
const TIP = [0.6, 0.082]; // der strengen sitter

const along = (rows, m) => new THREE.CatmullRomCurve3(rows.map(([y, z]) => V(0, m * y, z)));

// Hvor mye lengre lemmene er for hvert nivå, og treet de er skåret i: fra mørk eik til hvitt måneved.
const TALL = [1, 1.1, 1.2, 1.3];
const TREES = [WOOD, [0.46, 0.27, 0.12], [0.62, 0.52, 0.38], [0.8, 0.82, 0.8]];
const GLOW = [0.4, 0.85, 1];

function limb(kit, m, level = 0) {
  const put = (...p) => kit.put(...p);
  const rows = LIMB.slice(2);
  put(SMOOTH, sweep(rows, m), TREES[level]);
  // En lys list langs ryggen, og en tynn strek som lyser når du trekker.
  put(SMOOTH, sweep(rows.slice(0, 7).map(([y, z, w, t]) => [y, z - t * 0.62, w * 0.62, t * 0.55]), m, { sides: 6 }), PALE);
  put(LIGHT, sweep(rows.slice(1, 7).map(([y, z, w, t]) => [y, z - t * 1.12, w * 0.13, t * 0.16]), m, { sides: 4, ridge: 0 }), [0.4, 0.85, 1]);
  put(LIGHT, sweep(rows.slice(1, 6).map(([y, z, w, t]) => [y, z + t * 1.0, w * 0.12, t * 0.16]), m, { sides: 4, ridge: 0 }), [0.4, 0.85, 1]);
  // En tynn gren løsner fra lemmen, går i en bue foran og møter den igjen lenger ute.
  put(SMOOTH, sweep([[0.15, -0.018, 0.009, 0.008], [0.2, -0.066, 0.0085, 0.0062], [0.27, -0.102, 0.008, 0.0055], [0.35, -0.104, 0.007, 0.005], [0.42, -0.07, 0.006, 0.0045], [0.475, -0.012, 0.005, 0.004]], m, { sides: 7 }), PALE);
  // Krøllen ytterst er av sølv.
  put(BRIGHT, sweep(LIMB.slice(6).map(([y, z, w, t]) => [y, z, w * 1.13, t * 1.16]), m), SILVER);
  const line = along(rows, m);
  // Ranken av gull snor seg oppover, med blader som blir mindre.
  const vine = Array.from({ length: 60 }, (_, i) => { const t = 0.02 + 0.6 * (i / 59); const w = i * 0.42 * m; const p = line.getPoint(t); return p.add(V(Math.cos(w) * 0.0185, 0, Math.sin(w) * 0.0125)); });
  put(BRIGHT, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vine), kit.light ? 44 : 110, 0.0016, kit.light ? 3 : 5), GOLD);
  for (let i = 0; i < 5; i++) {
    const t = 0.06 + i * 0.13;
    const at = line.getPoint(t);
    const side = i % 2 ? 1 : -1;
    const size = 1 - i * 0.13;
    put(BRIGHT, leaf(0.085 * size, 0.0145 * size, 0.003).rotateY(side * 1.15).rotateZ(-side * 0.34), i % 2 ? GOLD : SILVER, { at: [at.x + side * 0.013, at.y, at.z], turn: [m > 0 ? 0 : Math.PI, 0, 0] });
  }
  put(BRIGHT, ring(0.0185, 0.0022), GOLD, { at: [0, m * ROOT, -0.012] });
  if (level) finer(kit, m, level);
}

// Det som kommer på lemmen når buen blir bedre. Hvert nivå har alt det forrige hadde.
function finer(kit, m, level) {
  const put = (...p) => kit.put(...p);
  const line = along(LIMB.slice(2), m);
  // Myke buer av sølv og gull, som smalner i begge ender. rows er som i LIMB.
  const arc = (rows, tint, thick = 1) => put(BRIGHT, sweep(rows.map(([y, z], i) => { const w = thick * (0.25 + Math.sin((Math.PI * (i + 0.35)) / (rows.length - 0.3))); return [y, z, 0.0042 * w, 0.0052 * w]; }), m, { sides: 7, fine: 5 }), tint);
  const stone = (y, z, size) => {
    put(LIGHT, new THREE.OctahedronGeometry(size, 2), GLOW, { at: [0, m * y, z], size: [0.8, 1.7, 1] });
    put(BRIGHT, new THREE.TorusGeometry(size * 1.3, 0.0017, 5, 18).rotateY(Math.PI / 2), GOLD, { at: [0, m * y, z], size: [1, 1.6, 1] });
  };
  // Lange, slanke blader som ligger inntil treet og følger det oppover.
  const spray = (y, z, all) => { for (const [lean, long, tint] of all) put(BRIGHT, leaf(long, 0.0135, 0.0028, 0.1).rotateY(Math.PI / 2), tint, { at: [0, m * y, z], turn: [m > 0 ? -lean : Math.PI + lean, 0, 0] }); };
  // Nivå 1: en kam av sølv langs ryggen, tre blader der lemmen begynner, og en stein i roten av dem.
  put(BRIGHT, sweep([[0.13, -0.022, 0.003, 0.004], [0.2, -0.06, 0.006, 0.013], [0.3, -0.077, 0.006, 0.015], [0.4, -0.06, 0.005, 0.011], [0.5, 0.0, 0.0035, 0.006], [0.56, 0.048, 0.002, 0.003]], m), SILVER);
  spray(0.14, -0.02, [[0.42, 0.16, SILVER], [0.66, 0.12, GOLD], [0.92, 0.085, SILVER]]);
  stone(0.142, -0.026, 0.0085);
  if (level < 2) return;
  // Nivå 2: en stor bue av sølv foran lemmen, med en tynn av gull innenfor og en stein mellom dem. Krøllen ytterst blir en spiral.
  arc([[0.15, -0.03], [0.19, -0.1], [0.27, -0.15], [0.36, -0.15], [0.44, -0.108], [0.5, -0.04], [0.535, 0.02]], SILVER, 1.35);
  arc([[0.19, -0.075], [0.25, -0.122], [0.32, -0.135], [0.39, -0.118], [0.45, -0.07]], GOLD, 0.6);
  stone(0.31, -0.108, 0.0115);
  const curl = Array.from({ length: 16 }, (_, i) => { const w = 0.6 + i * 0.52; const far = 0.036 * (1 - i / 17); return [0.612 + far * Math.sin(w), 0.028 + far * Math.cos(w)]; });
  arc(curl, SILVER, 0.8);
  if (level < 3) return;
  // Nivå 3: en bue til utenfor den første, som slipper lemmen og ender i en krøll, en stein i spiralen, og tegn som lyser langs treet.
  arc([[0.16, -0.05], [0.18, -0.125], [0.25, -0.188], [0.34, -0.2], [0.44, -0.172], [0.52, -0.12], [0.565, -0.125], [0.565, -0.158], [0.535, -0.158]], [0.92, 0.96, 1], 1.5);
  arc([[0.49, -0.045], [0.545, -0.045], [0.6, -0.03], [0.65, -0.045], [0.66, -0.075], [0.635, -0.082]], GOLD, 0.9);
  spray(0.43, -0.036, [[0.1, 0.13, SILVER], [0.36, 0.1, GOLD]]);
  stone(0.612, 0.028, 0.0095);
  stone(0.47, -0.092, 0.008);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const at = line.getPoint(0.1 + i * 0.075);
    put(LIGHT, new THREE.BoxGeometry(0.0012, 0.009 + 0.005 * (i % 3), 0.0024), GLOW, { at: [s * 0.0178 * (1 - 0.035 * i), at.y, at.z], turn: [i % 2 ? 0.5 : -0.4, 0, 0] });
  }
}

function handle(kit, level = 0) {
  const put = (...p) => kit.put(...p);
  for (const m of [1, -1]) put(SMOOTH, sweep(LIMB.slice(0, 3), m), TREES[level]);
  // Fra nivå 2 har buen et vern av to lange blader foran neven, og fra nivå 3 en stein mellom dem.
  if (level > 1) for (const m of [1, -1]) {
    put(BRIGHT, sweep([[0.11, -0.022, 0.007, 0.004], [0.085, -0.058, 0.008, 0.0036], [0.045, -0.078, 0.007, 0.003], [0.008, -0.083, 0.003, 0.002]], m), SILVER);
    put(BRIGHT, leaf(0.07, 0.009, 0.0024, 0.2), GOLD, { at: [0, m * 0.095, -0.04], turn: [m > 0 ? -1.1 : Math.PI + 1.1, 0, 0] });
  }
  if (level > 2) put(LIGHT, new THREE.OctahedronGeometry(0.012, 2), GLOW, { at: [0, 0, -0.083], size: [0.7, 1.6, 0.8] });
  put(DULL, new THREE.CylinderGeometry(0.0205, 0.0205, 0.115, 14, 10), LEATHER, { at: [0, -0.012, 0.002], size: [0.95, 1, 1.22] });
  for (let i = 0; i < 6; i++) put(DULL, ring(0.0212, 0.0021), [0.24, 0.13, 0.07], { at: [0, -0.058 + i * 0.0185, 0.002], turn: [0.16, 0, 0], size: [0.95, 1, 1.22] });
  for (const y of [-0.072, 0.047]) { put(BRIGHT, ring(0.0205, 0.003), SILVER, { at: [0, y, 0.002], size: [1, 1, 1.12] }); put(BRIGHT, ring(0.0205, 0.0013), GOLD, { at: [0, y + 0.0055, 0.002], size: [1, 1, 1.12] }); }
  // Steinen over grepet, med blader rundt. Pila ligger på det ene.
  for (const s of [-1, 1]) {
    put(LIGHT, new THREE.OctahedronGeometry(0.0095, 2), [0.4, 0.85, 1], { at: [s * 0.0165, 0.082, -0.004], size: [0.55, 1.35, 1] });
    for (const [turn, long] of [[0.55, 0.05], [-0.55, 0.05], [2.6, 0.042], [-2.6, 0.042]]) put(BRIGHT, leaf(long, 0.0085, 0.002).rotateY(Math.PI / 2 * s), GOLD, { at: [s * 0.0165, 0.082 + 0.009 * Math.sign(Math.cos(turn)), -0.004], turn: [turn, 0, 0] });
  }
  put(BRIGHT, leaf(0.05, 0.011, 0.002), SILVER, { at: [0.012, HIGH - 0.011, 0.012], turn: [-1.45, 0, 0] });
}

// Pila peker mot minus z, og spissen er 0,46 foran midten. fire gir den en gnist i spissen, for da smeller den.
function arrowKit(kit, fire, move = null) {
  const start = kit.position.length;
  const put = (...p) => kit.put(...p);
  put(SMOOTH, new THREE.CylinderGeometry(0.0042, 0.0042, 0.76, 7).rotateX(Math.PI / 2), PALE, { at: [0, 0, -0.04] });
  put(BRIGHT, leaf(0.095, 0.013, 0.0036, 0).rotateX(-Math.PI / 2), STEEL, { at: [0, 0, -0.4] });
  put(BRIGHT, new THREE.CylinderGeometry(0.006, 0.0048, 0.03, 8).rotateX(Math.PI / 2), GOLD, { at: [0, 0, -0.4] });
  if (fire) put(LIGHT, new THREE.CylinderGeometry(0.0068, 0.0068, 0.034, 10).rotateX(Math.PI / 2), [1.7, 0.5, 0.08], { at: [0, 0, -0.366] });
  for (let i = 0; i < 3; i++) put(DULL, leaf(0.12, 0.02, 0.0012).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), i ? FEATHER : [0.2, 0.62, 0.5], { at: [0.008 * Math.cos(i * 2.094 + 1.57), 0.008 * Math.sin(i * 2.094 + 1.57), 0.33], turn: [0, 0, i * 2.094] });
  put(BRIGHT, new THREE.CylinderGeometry(0.0052, 0.0052, 0.016, 7).rotateX(Math.PI / 2), SILVER, { at: [0, 0, 0.342] });
  if (move) for (let i = start; i < kit.position.length; i += 3) {
    a.fromArray(kit.position, i).applyMatrix4(move).toArray(kit.position, i);
    a.fromArray(kit.normal, i).transformDirection(move).toArray(kit.normal, i);
  }
  return kit;
}

// Hele buen. spare er hvor mange piler du ser på siden av den, og de vises etter hvor mange du har igjen.
// level er 0 til 3: større lemmer, lysere tre og mer sølv, gull og stein for hvert nivå. Bare Build to survive bruker det.
// endless er når pilene aldri tar slutt, og da er de en del av buen. fire er sprengpiler.
export function elvenBow({ spare = 3, endless = false, fire = false, level = 0 } = {}) {
  const root = new THREE.Group();
  const material = paint({ wake: 0 });
  const one = new Craft();
  handle(one, level);
  const tall = TALL[level];
  const beside = (i) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.046, -0.13, -0.012 + 0.024 * i);
  if (endless) for (let i = 0; i < spare; i++) arrowKit(one, fire, beside(i));
  root.add(one.mesh(material));
  const limbs = [1, -1].map((m) => {
    const kit = new Craft();
    limb(kit, m, level);
    for (let i = 1; i < kit.position.length; i += 3) kit.position[i] -= m * ROOT; // lemmen svinger om stedet den er festet
    const mesh = kit.mesh(material);
    mesh.position.y = m * ROOT;
    mesh.scale.set(1 + 0.1 * level, tall, tall);
    root.add(mesh);
    return { mesh, m, tip: V() };
  });
  const thread = new THREE.MeshBasicMaterial({ color: 0xd8ecf2 });
  const strings = [0, 1].map(() => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 5), thread); s.frustumCulled = false; root.add(s); return s; });
  const first = arrowKit(new Craft(), fire).mesh(material);
  const model = { root, material, drawn: 0, ready: Promise.resolve(), quiver: [] };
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
      const [y, z] = [tall * (TIP[0] - ROOT), tall * TIP[1]];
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
  coarse(() => { handle(kit); limb(kit, 1); limb(kit, -1); });
  for (const m of [1, -1]) kit.rod(DULL, [0, m * TIP[0], TIP[1]], [0, HIGH, REST], 0.0019, [0.8, 0.88, 0.92], 5);
  return kit;
}

// Den samme, for den som ligger på bakken. add(form, farge) tar imot den.
export function bowShape(add) { const kit = elvenShape(); add(kit.geometry(), kit.tint); }
