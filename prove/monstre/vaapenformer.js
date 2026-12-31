// Formene til hammeren, sverdet, jernrøret, spydet, blasteren, bazookaen og raketten. Hver tar imot en Craft (smie.js) og legger delene sine i den.
// Du ser dem i hendene til vennene og botene og når de ligger og venter. Din egen hammer og bazooka er også laget her.
import * as THREE from 'three';
import { BRIGHT, Craft, DULL, FEATHER, GOLD, LEATHER, LIGHT, PAINT, PALE, SMOOTH, STEEL, WOOD, block, coarse, leaf, ring, turned } from './smie.js';

const [IRON, DARK, RED, OLIVE, BRASS, CREAM, STRAP] = [[0.42, 0.44, 0.48], [0.13, 0.135, 0.15], [0.5, 0.06, 0.03], [0.115, 0.15, 0.055], [0.85, 0.55, 0.2], [0.72, 0.62, 0.44], [0.22, 0.12, 0.065]];
const RUST = [0.36, 0.15, 0.065];
const PLASMA = [0.12, 0.7, 1.15];
const { PI } = Math;

// Neven er i origo, hodet er oppover y, og det slår langs x.
export function hammerCraft(k) {
  k.put(PAINT, block(0.36, 0.25, 0.25, 0.022), DARK, { at: [0, 0.79, 0] });
  for (const s of [-1, 1]) {
    // Slagflaten er åttekantet, med en krage av stål innerst og en slitt, blank kant ytterst.
    const face = (rows) => new THREE.LatheGeometry(rows.map(([r, x]) => new THREE.Vector2(r, x)), 8).rotateY(PI / 8).rotateZ(-s * PI / 2);
    k.put(BRIGHT, face([[0.128, 0.165], [0.15, 0.172], [0.15, 0.2], [0.128, 0.207]]).toNonIndexed(), BRASS, { at: [0, 0.79, 0] });
    k.put(PAINT, face([[0.126, 0.2], [0.158, 0.228], [0.166, 0.3]]).toNonIndexed(), RED, { at: [0, 0.79, 0] });
    k.put(BRIGHT, face([[0.166, 0.3], [0.169, 0.306], [0.169, 0.322], [0.15, 0.34], [0, 0.345]]).toNonIndexed(), IRON, { at: [0, 0.79, 0] });
    // Merket på siden: en ring med en strek over, som et forbudsskilt.
    const at = (z, y = 0.79) => [0, y, s * z];
    k.put(BRIGHT, new THREE.TorusGeometry(0.082, 0.0085, 6, 28), BRASS, { at: at(0.127) });
    k.put(BRIGHT, block(0.15, 0.015, 0.014, 0.003), BRASS, { at: at(0.127), turn: [0, 0, -s * PI / 4] });
    k.put(PAINT, new THREE.CylinderGeometry(0.076, 0.076, 0.006, 24).rotateX(PI / 2), RED, { at: at(0.125) });
    for (const x of [-1, 1]) for (const y of [-1, 1]) k.put(BRIGHT, new THREE.SphereGeometry(0.012, 8, 5), IRON, { at: [x * 0.145, 0.79 + y * 0.09, s * 0.125], size: [1, 1, 0.6] });
  }
  k.put(BRIGHT, turned([[0.03, 0.56], [0.055, 0.57], [0.06, 0.6], [0.05, 0.63], [0.066, 0.665], [0.066, 0.68]]), IRON);
  k.put(BRIGHT, turned([[0.05, 0.905], [0.05, 0.93], [0.036, 0.945], [0, 0.948]], 12), BRASS);
  k.put(SMOOTH, turned([[0.041, -0.13], [0.036, 0.13], [0.034, 0.35], [0.037, 0.58]], 14), WOOD);
  // Lærreima ligger i skrå vindinger rundt grepet.
  for (let i = 0; i < 9; i++) k.put(DULL, new THREE.TorusGeometry(0.0405 - 0.0004 * i, 0.0105, 6, 14).rotateX(PI / 2), i % 2 ? LEATHER : STRAP, { at: [0, -0.1 + i * 0.027, 0], turn: [0.2, 0, 0], size: [1, 1.35, 1] });
  for (const y of [-0.125, 0.145]) k.put(BRIGHT, ring(0.043, 0.0065), BRASS, { at: [0, y, 0] });
  k.put(BRIGHT, turned([[0.03, -0.13], [0.052, -0.145], [0.052, -0.165], [0.03, -0.185], [0, -0.19]], 14), IRON);
}

// Sverdet står med spissen opp og neven i origo. Det ligner det i arenaen, uten skriften og delene.
export function swordCraft(k) {
  const position = [];
  const rows = [[0.034, 0.02], [0.036, 0.1], [0.032, 0.3], [0.031, 0.55], [0.029, 0.68], [0.019, 0.745], [0, 0.79]];
  // Tverrsnittet: eggen, slipet inn mot midten, og en renne.
  const cut = [[1, 0], [0.62, 0.0058], [0.26, 0.0068], [0.12, 0.004], [0, 0.0036]];
  for (const z of [-1, 1]) for (const x of [-1, 1]) for (let i = 1; i < rows.length; i++) for (let c = 1; c < cut.length; c++) {
    const at = ([w, y], [u, t]) => [x * u * w, y, z * t * Math.min(1, w / 0.024)];
    const [p, q, r, s] = [at(rows[i - 1], cut[c - 1]), at(rows[i - 1], cut[c]), at(rows[i], cut[c]), at(rows[i], cut[c - 1])];
    position.push(...(x * z > 0 ? [p, r, q, p, s, r] : [p, q, r, p, r, s]).flat());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  k.put(BRIGHT, g, [0.74, 0.77, 0.8]);
  for (const s of [-1, 1]) {
    k.put(BRIGHT, turned([[0.012, 0], [0.0105, 0.05], [0.014, 0.075], [0.0105, 0.082], [0.019, 0.1], [0.019, 0.112], [0, 0.118]], 10), GOLD, { turn: [0, 0, -s * PI / 2 - s * -0.14] });
    for (const z of [-1, 1]) k.put(BRIGHT, leaf(0.13, 0.014, 0.003, 0), GOLD, { at: [s * 0.017, 0.015, z * 0.008], turn: [0, 0, -s * 0.09] });
  }
  k.put(BRIGHT, new THREE.CylinderGeometry(0.026, 0.026, 0.034, 12).rotateX(PI / 2), GOLD);
  for (const z of [-1, 1]) k.put(LIGHT, new THREE.SphereGeometry(0.014, 10, 6), PLASMA, { at: [0, 0, z * 0.017], size: [1, 1, 0.5] });
  k.put(DULL, turned(Array.from({ length: 19 }, (_, i) => [0.0145 + 0.0024 * Math.abs(Math.sin(i * PI / 3)), -0.16 + i * 0.0082]), 10), LEATHER);
  k.put(BRIGHT, turned([[0.014, -0.158], [0.02, -0.164], [0.02, -0.17], [0.013, -0.176], [0.027, -0.192], [0.027, -0.206], [0.012, -0.222], [0, -0.224]], 12), GOLD);
}

// Jernrøret står med neven i origo og den tunge enden opp. Det er revet løs fra en vegg: et rustent rør med koblinger og et rødt kranhjul, og et knekk i enden.
export function pipeCraft(k) {
  k.put(PAINT, turned([[0.0185, -0.2], [0.0205, -0.195], [0.0205, 0.62]], 14), RUST);
  k.put(DULL, new THREE.CircleGeometry(0.017, 12).rotateX(PI / 2), [0.01, 0.008, 0.006], { at: [0, -0.1995, 0] });
  // Gjengene nederst, der det satt fast.
  for (let i = 0; i < 4; i++) k.put(BRIGHT, new THREE.TorusGeometry(0.0205, 0.0022, 5, 14).rotateX(PI / 2), IRON, { at: [0, -0.188 + i * 0.007, 0] });
  // En skitten fille er surret rundt grepet, og enden av den henger løs.
  for (let i = 0; i < 10; i++) k.put(DULL, new THREE.TorusGeometry(0.0225, 0.0078, 5, 13).rotateX(PI / 2), i % 3 ? CREAM.map((c) => c * 0.62) : CREAM.map((c) => c * 0.45), { at: [0, -0.12 + i * 0.0205, 0], turn: [0.24, 0, i % 2 ? 0.1 : -0.06] });
  k.put(DULL, block(0.022, 0.1, 0.004, 0.0015), CREAM.map((c) => c * 0.55), { at: [0.022, -0.155, 0.012], turn: [0.25, 0.3, 0.22] });
  // Koblingen på midten: en sekskantet mutter mellom to kraver.
  k.put(BRIGHT, turned([[0.0205, 0.272], [0.03, 0.278], [0.03, 0.29], [0.0205, 0.294]], 16), IRON);
  k.put(PAINT, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 6).toNonIndexed(), [0.3, 0.26, 0.22], { at: [0, 0.312, 0] });
  k.put(BRIGHT, turned([[0.0205, 0.33], [0.03, 0.334], [0.03, 0.346], [0.0205, 0.352]], 16), IRON);
  // Kranen, med et rødt hjul på en kort stilk.
  k.put(PAINT, new THREE.SphereGeometry(0.037, 14, 10), [0.32, 0.2, 0.12], { at: [0, 0.505, 0], size: [1, 1.15, 1] });
  k.rod(BRIGHT, [0, 0.505, 0.02], [0, 0.505, 0.076], 0.009, IRON, 8);
  k.put(PAINT, new THREE.TorusGeometry(0.044, 0.0085, 7, 22), RED, { at: [0, 0.505, 0.074] });
  for (const a of [0, PI / 3, 2 * PI / 3]) k.put(PAINT, block(0.084, 0.009, 0.007, 0.002), RED, { at: [0, 0.505, 0.074], turn: [0, 0, a] });
  k.put(BRIGHT, new THREE.CylinderGeometry(0.011, 0.011, 0.009, 6).rotateX(PI / 2), BRASS, { at: [0, 0.505, 0.081] });
  // Flensen med bolter, og det tunge kneet som er brukket av.
  for (const y of [0.612, 0.634]) k.put(PAINT, new THREE.CylinderGeometry(0.055, 0.055, 0.017, 20), [0.28, 0.19, 0.13], { at: [0, y, 0] });
  for (let i = 0; i < 6; i++) { const w = i * PI / 3; k.put(BRIGHT, new THREE.CylinderGeometry(0.0078, 0.0078, 0.056, 6), IRON, { at: [Math.sin(w) * 0.042, 0.623, Math.cos(w) * 0.042] }); }
  const knee = new THREE.CatmullRomCurve3([[0, 0.64, 0], [0, 0.7, 0], [0.022, 0.745, 0], [0.07, 0.765, 0], [0.115, 0.768, 0]].map((p) => new THREE.Vector3(...p)));
  k.put(PAINT, new THREE.TubeGeometry(knee, 14, 0.031, 14), RUST);
  k.put(DULL, new THREE.CircleGeometry(0.03, 14).rotateY(PI / 2), [0.008, 0.006, 0.005], { at: [0.1, 0.768, 0] });
  for (let i = 0; i < 9; i++) { // taggene der det røk
    const w = i * PI / 4.5;
    k.put(BRIGHT, new THREE.ConeGeometry(0.0125, 0.016 + 0.015 * ((i * 7) % 5) / 4, 4).rotateZ(-PI / 2), IRON, { at: [0.119, 0.768 + Math.cos(w) * 0.0275, Math.sin(w) * 0.0275], size: [1, 1, 0.45], turn: [w, 0, 0] });
  }
}

// Spydet ligger langs z med spissen mot minus z.
export function spearCraft(k) {
  k.put(SMOOTH, turned([[0.012, -0.62], [0.0155, -0.2], [0.0155, 0.2], [0.013, 0.5]], 9).rotateX(-PI / 2), WOOD);
  k.put(BRIGHT, leaf(0.27, 0.046, 0.009, 0).rotateX(-PI / 2).rotateZ(PI / 2), STEEL, { at: [0, 0, -0.5] });
  k.put(BRIGHT, turned([[0.0165, 0.37], [0.021, 0.385], [0.019, 0.41], [0.012, 0.53]], 10).rotateX(-PI / 2), GOLD);
  for (let i = 0; i < 6; i++) k.put(DULL, new THREE.TorusGeometry(0.0165, 0.0042, 5, 9), i % 2 ? STRAP : [0.42, 0.05, 0.03], { at: [0, 0, -0.35 + i * 0.0095] });
  for (const s of [-1, 1]) k.put(DULL, leaf(0.15, 0.019, 0.0014, 0.3).rotateX(PI / 2), s > 0 ? [0.5, 0.09, 0.04] : FEATHER, { at: [s * 0.012, -0.012, -0.33], turn: [0.35, s * 0.25, 0] });
  for (let i = 0; i < 7; i++) k.put(DULL, new THREE.TorusGeometry(0.0165, 0.0046, 5, 9), LEATHER, { at: [0, 0, -0.03 + i * 0.011] });
  k.put(BRIGHT, turned([[0.0145, -0.55], [0.0185, -0.57], [0.0185, -0.6], [0, -0.66]], 9).rotateX(-PI / 2), STEEL);
}

// Blasteren, med hånden i origo og løpet mot minus z. colour er fargen til den som har den.
export function pistolCraft(k, colour) {
  const { r, g, b } = new THREE.Color(colour);
  const mine = [r, g, b];
  k.put(PAINT, block(0.056, 0.066, 0.25, 0.01), DARK, { at: [0, 0.052, -0.06] });
  k.put(BRIGHT, block(0.048, 0.034, 0.29, 0.009), [0.3, 0.32, 0.36], { at: [0, 0.099, -0.05] });
  k.put(PAINT, block(0.05, 0.075, 0.1, 0.018), DARK, { at: [0, 0.066, 0.1] });
  k.put(PAINT, block(0.06, 0.018, 0.1, 0.004), mine, { at: [0, 0.03, -0.09] });
  k.put(PAINT, block(0.053, 0.014, 0.05, 0.004), mine, { at: [0, 0.108, 0.045] });
  // Kammeret med plasma, bak ribber av stål.
  k.put(LIGHT, new THREE.CylinderGeometry(0.0205, 0.0205, 0.1, 12).rotateX(PI / 2), PLASMA, { at: [0, 0.066, -0.235] });
  for (let i = 0; i < 5; i++) k.put(BRIGHT, new THREE.TorusGeometry(0.0235, 0.0052, 6, 14), IRON, { at: [0, 0.066, -0.195 - i * 0.021] });
  for (const s of [-1, 1]) {
    k.put(BRIGHT, block(0.007, 0.01, 0.13, 0.002), IRON, { at: [s * 0.0265, 0.066, -0.235] });
    for (let i = 0; i < 3; i++) k.put(LIGHT, block(0.003, 0.026, 0.008, 0.001), PLASMA, { at: [s * 0.0285, 0.056, -0.05 - i * 0.022], turn: [0.35, 0, 0] });
    k.put(BRIGHT, new THREE.CylinderGeometry(0.0125, 0.0125, 0.006, 8).rotateZ(PI / 2), IRON, { at: [s * 0.029, 0.052, 0.03] });
  }
  k.put(BRIGHT, turned([[0.0225, 0.28], [0.0225, 0.3], [0.016, 0.306], [0.016, 0.335], [0.0245, 0.342], [0.0245, 0.378], [0.017, 0.384], [0.011, 0.38], [0.011, 0.35], [0, 0.35]], 14).rotateX(-PI / 2), [0.3, 0.32, 0.36], { at: [0, 0.066, 0] });
  // Skjermen og siktet på toppen.
  k.put(PAINT, block(0.044, 0.03, 0.02, 0.004), DARK, { at: [0, 0.13, 0.05], turn: [-0.35, 0, 0] });
  k.put(LIGHT, new THREE.PlaneGeometry(0.03, 0.017), PLASMA, { at: [0, 0.134, 0.0605], turn: [-0.35, 0, 0] });
  k.put(BRIGHT, block(0.007, 0.018, 0.022, 0.002), IRON, { at: [0, 0.122, -0.17] });
  // Grepet, med magasinet nedenfor, og avtrekkeren.
  k.put(DULL, block(0.04, 0.115, 0.05, 0.012), LEATHER, { at: [0, -0.024, 0.015], turn: [-0.3, 0, 0] });
  for (let i = 0; i < 4; i++) k.put(DULL, block(0.043, 0.007, 0.052, 0.002), STRAP, { at: [0, 0.008 - i * 0.02, 0.006 + i * 0.0062], turn: [-0.3, 0, 0] });
  k.put(PAINT, block(0.034, 0.07, 0.036, 0.006), DARK, { at: [0, -0.01, -0.105], turn: [0.12, 0, 0] });
  for (const s of [-1, 1]) k.put(LIGHT, block(0.003, 0.048, 0.012, 0.001), PLASMA, { at: [s * 0.0175, -0.012, -0.105], turn: [0.12, 0, 0] });
  k.put(BRIGHT, new THREE.TorusGeometry(0.02, 0.0032, 5, 12, PI).rotateY(PI / 2).rotateX(PI), IRON, { at: [0, 0.02, -0.045] });
}

// Bazookaen, med høyre hånd i origo, løpet langs z i høyden 0,13 og munningen mot minus z.
export function launcherCraft(k) {
  const lie = (rows, parts = 28) => turned(rows, parts).rotateX(-PI / 2).translate(0, 0.13, 0); // rows er [radius, hvor langt fram]
  k.put(PAINT, lie([[0.066, -0.6], [0.066, 0.58]]), OLIVE);
  // Munningen, med en krage av messing og kjøleribber innenfor.
  k.put(PAINT, lie([[0.066, 0.545], [0.078, 0.56], [0.078, 0.6], [0.092, 0.67], [0.097, 0.675], [0.097, 0.69], [0.088, 0.695], [0.07, 0.62]]), DARK);
  k.put(DULL, new THREE.CircleGeometry(0.075, 20).rotateY(PI), [0.004, 0.004, 0.005], { at: [0, 0.13, -0.63] }); // mørkt inni røret
  k.put(BRIGHT, lie([[0.0665, 0.52], [0.082, 0.526], [0.082, 0.548], [0.0665, 0.554]]), BRASS);
  for (let i = 0; i < 5; i++) k.put(BRIGHT, lie([[0.0665, 0.405 + i * 0.021], [0.077, 0.409 + i * 0.021], [0.077, 0.415 + i * 0.021], [0.0665, 0.419 + i * 0.021]]), IRON);
  // Trakten bakpå.
  k.put(PAINT, lie([[0.09, -0.62], [0.112, -0.77], [0.119, -0.775], [0.119, -0.79], [0.11, -0.795], [0.084, -0.66], [0.066, -0.56]]), DARK);
  k.put(BRIGHT, lie([[0.0665, -0.63], [0.092, -0.622], [0.092, -0.6], [0.074, -0.58], [0.0665, -0.555]]), BRASS);
  for (let i = 0; i < 8; i++) { const w = i * PI / 4; k.put(BRIGHT, block(0.007, 0.022, 0.12, 0.002), IRON, { at: [Math.sin(w) * 0.108, 0.13 + Math.cos(w) * 0.108, 0.705], turn: [0.19 * Math.cos(w), -0.19 * Math.sin(w), -w] }); }
  for (const z of [0.3, -0.125, -0.4]) k.put(BRIGHT, lie([[0.0665, z - 0.013], [0.0745, z - 0.01], [0.0745, z + 0.01], [0.0665, z + 0.013]]), IRON);
  // Et rødt bånd rundt løpet, og to smale lyse ved siden av.
  k.put(PAINT, lie([[0.0675, 0.335], [0.0675, 0.385]]), RED);
  for (const z of [0.326, 0.39]) k.put(PAINT, lie([[0.0675, z], [0.0675, z + 0.005]]), CREAM);
  // Varmeskjoldet mot kinnet, surret med lær.
  for (let i = 0; i < 12; i++) k.put(DULL, new THREE.TorusGeometry(0.0715, 0.0125, 5, 22), i % 2 ? LEATHER : STRAP, { at: [0, 0.13, 0.145 + i * 0.0205], turn: [0.06, 0, 0] });
  // Grepet, avtrekkeren og håndtaket foran.
  const grip = (z, lean, long) => {
    k.put(BRIGHT, block(0.034, 0.02, 0.06, 0.005), IRON, { at: [0, 0.062, z] });
    k.put(SMOOTH, block(0.036, long, 0.044, 0.012), WOOD, { at: [0, 0.06 - long / 2, z + lean * long / 2], turn: [-lean, 0, 0] });
    k.put(BRIGHT, block(0.039, 0.012, 0.048, 0.004), BRASS, { at: [0, 0.056 - long, z + lean * long], turn: [-lean, 0, 0] });
  };
  grip(-0.004, 0.26, 0.13);
  grip(-0.24, -0.05, 0.115);
  k.put(PAINT, block(0.026, 0.028, 0.24, 0.006), DARK, { at: [0, 0.063, -0.12] });
  k.rod(BRIGHT, [0, 0.05, -0.05], [0, 0.018, -0.056], 0.005, BRASS, 8);
  k.rod(BRIGHT, [0, 0.012, -0.018], [0, 0.012, -0.09], 0.004, IRON, 8);
  k.rod(BRIGHT, [0, 0.012, -0.09], [0, 0.05, -0.1], 0.004, IRON, 8);
  // Skulderstøtten.
  k.put(DULL, block(0.056, 0.036, 0.19, 0.012), LEATHER, { at: [0, 0.034, 0.27] });
  k.put(PAINT, block(0.026, 0.04, 0.11, 0.006), DARK, { at: [0, 0.056, 0.26] });
  // Slangen langs høyre side, fra tanken og fram til munningen.
  const hose = new THREE.CatmullRomCurve3([[0.07, 0.1, 0.42], [0.1, 0.085, 0.3], [0.098, 0.08, 0], [0.094, 0.095, -0.3], [0.07, 0.12, -0.43]].map((p) => new THREE.Vector3(...p)));
  k.put(DULL, new THREE.TubeGeometry(hose, 24, 0.009, 7), [0.05, 0.05, 0.055]);
  for (const t of [0.02, 0.35, 0.65, 0.98]) k.put(BRIGHT, new THREE.SphereGeometry(0.0145, 8, 6), BRASS, { at: hose.getPoint(t).toArray() });
  // Kikkerten, med glass som lyser svakt.
  const eye = (rows, parts = 18) => turned(rows, parts).rotateX(-PI / 2).translate(-0.07, 0.222, 0);
  k.put(PAINT, eye([[0.021, 0.055], [0.026, 0.06], [0.026, 0.09], [0.019, 0.1], [0.019, 0.17], [0.03, 0.2], [0.03, 0.25]]), DARK);
  k.put(BRIGHT, eye([[0.03, 0.238], [0.0335, 0.241], [0.0335, 0.254], [0.027, 0.256]]), BRASS);
  k.put(BRIGHT, eye([[0.0265, 0.062], [0.0285, 0.064], [0.0285, 0.076], [0.0265, 0.078]]), BRASS);
  // Glasset du ser rett på: mørkt langs kanten, dypt blått innover og et gjenskinn øverst.
  for (const [r, tint, z, x, y] of [[0.0215, [0.002, 0.006, 0.01], 0, 0, 0], [0.0178, [0.003, 0.018, 0.03], 0.0004, 0, 0], [0.0135, [0.006, 0.045, 0.07], 0.0008, 0, -0.0015], [0.0075, [0.02, 0.11, 0.15], 0.0012, 0.001, -0.004]]) k.put(LIGHT, new THREE.CircleGeometry(r, 20), tint, { at: [-0.07 + x, 0.222 + y, -0.054 + z] });
  k.put(LIGHT, new THREE.RingGeometry(0.0135, 0.0165, 14, 1, 0.9, 1.3), [0.35, 0.5, 0.55], { at: [-0.07, 0.222, -0.0524] });
  k.put(LIGHT, new THREE.CircleGeometry(0.028, 16).rotateY(PI), [0.008, 0.06, 0.085], { at: [-0.07, 0.222, -0.252] });
  for (const z of [-0.12, -0.18]) k.put(BRIGHT, block(0.052, 0.018, 0.018, 0.004), IRON, { at: [-0.05, 0.196, z], turn: [0, 0, -0.5] });
  // Siktet foran: en ring med en prikk.
  k.put(BRIGHT, new THREE.TorusGeometry(0.02, 0.003, 5, 16), IRON, { at: [0, 0.232, -0.52] });
  k.put(BRIGHT, block(0.006, 0.02, 0.008, 0.002), IRON, { at: [0, 0.205, -0.52] });
  // Reima som henger under løpet.
  const strap = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return new THREE.Vector3(0.03 + 0.03 * Math.sin(t * PI), 0.07 - 0.17 * Math.sin(t * PI), -0.46 + 0.96 * t); });
  const tape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strap), 26, 0.004, 5);
  const p = tape.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, 0.03 + (p.getX(i) - 0.03) + Math.sign(Math.cos((i % 6) / 5 * PI * 2)) * 0.011); // flat som et belte
  tape.computeVertexNormals();
  k.put(DULL, tape, STRAP);
}

// Raketten peker mot minus z.
export function rocketCraft(k) {
  const lie = (rows, parts = 18) => turned(rows, parts).rotateX(-PI / 2);
  k.put(PAINT, lie([[0.03, -0.17], [0.042, -0.15], [0.045, -0.1], [0.045, 0.1]]), RED);
  k.put(PAINT, lie([[0.0455, -0.03], [0.0455, -0.008]]), CREAM);
  k.put(BRIGHT, lie([[0.045, 0.092], [0.051, 0.098], [0.051, 0.122], [0.046, 0.128]]), BRASS);
  k.put(PAINT, lie([[0.046, 0.128], [0.0445, 0.17], [0.034, 0.225], [0.017, 0.26]]), CREAM);
  k.put(BRIGHT, lie([[0.018, 0.255], [0.018, 0.27], [0.009, 0.285], [0, 0.288]], 10), BRASS);
  k.put(BRIGHT, lie([[0.02, -0.15], [0.034, -0.2], [0.03, -0.2], [0.016, -0.16]], 14), IRON);
  // Finnene er skrå, så den ser ut til å fly også når den står.
  const fin = new THREE.Shape([[0.04, -0.03], [0.04, 0.12], [0.088, 0.185], [0.088, 0.12]].map(([x, z]) => new THREE.Vector2(x, z)));
  const plate = new THREE.ExtrudeGeometry(fin, { depth: 0.004, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1 }).translate(0, 0, -0.002).rotateX(PI / 2);
  for (let i = 0; i < 4; i++) k.put(PAINT, plate, DARK, { turn: [0, 0, PI / 4 + i * PI / 2] });
}

// En ferdig form. far gir færre flater, for den du bare ser på avstand.
export function crafted(build, { far = false } = {}, ...how) {
  const k = new Craft();
  if (far) coarse(() => build(k, ...how)); else build(k, ...how);
  return k;
}

// Legger formen i en Pile (ruinlys.js), for det som har samme materiale som resten av banen. Der er fargene mørkere enn her, så de løftes.
export function pile(p, build, matrix, ...how) {
  const k = crafted(build, { far: true }, ...how);
  p.add(k.geometry(), matrix, k.tint.map((c) => Math.min(2.4, c * 1.6)));
}
