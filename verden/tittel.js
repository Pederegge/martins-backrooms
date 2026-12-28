// Tittelen: logoen som liten film. UFO-en kommer inn, strålen tar apen, og P-en løsner. Så flytter logoen seg til siden og gir plass til startmenyen.
// Når du har valgt, glir bladene til side og du er i jungelen.
// Alt er flate tegninger i litt ulik avstand, så det blir dybde i brillene. Forsiden har den samme filmen, se tittel.css.
import * as THREE from 'three';
import { DROP, FRAME, HINGE, LAYERS, NECK, SHEET } from './tittel-lag.js';

const FILE = new URL('./bilder/tittel-2.webp', import.meta.url).href;
const PATIENCE = 2.5;   // er ikke bildet hentet etter så mange sekunder, kommer menyen uten logoen
const AWAY = 2.6;       // meter fram til logoen
const TALL = 2.3;       // så høy er den
const RISE = 0.04;
// Når det skjer, i sekunder.
const [BEAM, PULL, LOOSE, MENU] = [1.35, 1.45, 1.75, 2.7];
const PARTS = 0.9;      // så lenge bruker bladene på å gli til side
const HURRY = 8;        // så mye fortere går det når man vil videre
const [ASIDE, SMALL] = [-1.05, 0.8]; // meter til venstre, og så stor er logoen ved siden av menyen
const DARK = 0x0f2f28;
// Lagene bakfra. Lenger unna er de større, så de dekker like mye av synet som i logoen.
const ORDER = [['lys', 2.9], ['bladV', 2.85], ['bladH', 2.85], ['ufo', 2.55], ['kropp', 2.75], ['hode', 2.68], ['blunk', 2.68], ['fart', 2.6], ['ape', 2.6], ['p', 2.5], ['duction', 2.45]];
const LEAVES = [[17, 0x1d5445, 5, 0.6], [17, 0x174a3c, 4.4, 0.7], [16, 0x11392e, 3.8, 0.79], [15, 0x0b2a22, 3.3, 0.88]]; // antall, farge, avstand og hvor langt ut fra midten de slutter, i radianer

const { clamp, degToRad, smoothstep } = THREE.MathUtils;
const part = (t, from, long) => clamp((t - from) / long, 0, 1);
const out = (t) => 1 - (1 - t) ** 3;
const spring = (t, much = 1.9) => 1 + (much + 1) * (t - 1) ** 3 + much * (t - 1) ** 2; // går litt for langt, og så tilbake
const meters = TALL / FRAME[1];

// Et rektangel med laget på. pivot er punktet det svinger rundt, i bildepunkter i logoen.
function plane(name, [px, py]) {
  const [x, y, w, h, left, top] = LAYERS[name];
  const g = new THREE.PlaneGeometry(w * meters, h * meters);
  g.translate((left + w / 2 - px) * meters, -(top + h / 2 - py) * meters, 0);
  const { uv } = g.attributes;
  for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k) * w) / SHEET[0], 1 - (y + (1 - uv.getY(k)) * h) / SHEET[1]);
  return g;
}

export class Title {
  // group står i hodet til spilleren og ser mot -z. Tittelen dekker alt til bladene glir til side, og det gjør de først når du har valgt noe, se go().
  constructor(game, group) {
    this.game = game;
    this.time = 0;
    this.waited = 0;
    this.over = false;
    this.ready = false; // bildet er hentet
    this.parts = Infinity; // når bladene glir til side
    this.done = new Set();
    this.root = new THREE.Group();
    group.add(this.root);
    this.map = new THREE.TextureLoader().load(FILE, () => { this.ready = true; }, undefined, () => { this.waited = PATIENCE; });
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    let layer = 970;
    const paint = (geometry, more, Mesh = THREE.Mesh, ...rest) => {
      const mesh = new Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, ...more }), ...rest);
      mesh.renderOrder = layer++;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      return mesh;
    };
    this.dark = paint(new THREE.SphereGeometry(7, 24, 16), { color: DARK, side: THREE.BackSide });
    this.glow = [[4.1, 0x17493d], [3, 0x1f5f4c], [2, 0x2a7a60]].map(([r, color]) => { const m = paint(new THREE.CircleGeometry(r, 48), { color }); m.position.set(0, 0.2, -5.5); return m; });
    this.leaves = this.frame(paint);
    this.layers = {};
    this.logo = new THREE.Group();
    this.root.add(this.logo);
    for (const [name, z] of ORDER) {
      const pivot = { ufo: [HINGE[0], 80], lys: [HINGE[0] - 3, 120], bladV: [250, 850], bladH: [735, 850], ape: [488, 960], duction: [488, 1000], fart: [HINGE[0], 800], kropp: [HINGE[0], NECK] }[name] ?? HINGE;
      const mesh = paint(plane(name, pivot), { map: this.map });
      this.logo.add(mesh);
      this.layers[name] = { mesh, pivot, z };
    }
    game.sound?.prepare('straale', 'loft', 'sjimp-klynk2');
    this.pose(0);
  }

  // Store, mørke blader i en ring rundt logoen. De tegnes i én omgang.
  frame(paint) {
    const mesh = paint(plane('jungel', [LAYERS.jungel[4], LAYERS.jungel[5] + LAYERS.jungel[3] / 2]), { map: this.map }, THREE.InstancedMesh, LEAVES.reduce((n, [much]) => n + much, 0));
    this.spots = [];
    let seed = 7;
    const luck = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const colour = new THREE.Color();
    for (const [much, c, z, edge] of LEAVES) for (let i = 0; i < much; i++) {
      this.spots.push({ round: ((i + luck() * 0.6) / much) * Math.PI * 2, tilt: luck() * 0.9, size: z * (1.45 + luck() * 0.35), z, edge: edge + luck() * 0.08, late: luck() * 0.12 });
      mesh.setColorAt(this.spots.length - 1, colour.setHex(c));
    }
    return mesh;
  }

  // Brukeren vil rett til menyen.
  skip() { this.hurry = true; }

  // Er det plass til menyen?
  get asks() { return this.time >= MENU && this.parts === Infinity; }

  // Valget er gjort, og bladene glir bort.
  go() { this.parts = this.time; }

  once(name, when) {
    if (this.time < when || this.done.has(name)) return;
    this.done.add(name);
    if (!this.hurry && this.ready) this.game.sound?.once(name);
  }

  update(delta) {
    if (this.over) return;
    this.logo.visible = this.leaves.visible = this.ready; // uten bildet er det bare mørkt bak menyen
    if (!this.ready && this.time < MENU) { if ((this.waited += delta) > PATIENCE || this.hurry) this.time = MENU; return; }
    this.time += Math.min(delta, 0.05) * (this.hurry && this.time < MENU ? HURRY : 1); // hakker det mens noe hentes, skal vi ikke gå glipp av noe
    this.once('straale', BEAM - 0.05);
    this.once('sjimp-klynk2', PULL + 0.1);
    this.once('loft', LOOSE);
    this.pose(this.time);
    if (this.time > this.parts + PARTS) { this.over = true; this.root.visible = false; }
  }

  pose(t) {
    const gone = part(t, this.parts, PARTS);
    const small = smoothstep(t, MENU, MENU + 0.6);
    this.logo.position.x = ASIDE * small;
    this.logo.scale.x = this.logo.scale.y = 1 + (SMALL - 1) * small;
    const seen = 1 - smoothstep(gone, 0, 0.35);
    // x og y er i bildepunkter i logoen, og turn i grader mot klokka.
    const put = (name, { x = 0, y = 0, turn = 0, wide = 1, tall = wide, show = 1 } = {}) => {
      const { mesh, pivot, z } = this.layers[name];
      const far = z / AWAY;
      mesh.position.set((pivot[0] + x - FRAME[0] / 2) * meters * far, (RISE - (pivot[1] + y - FRAME[1] / 2) * meters) * far, -z);
      mesh.rotation.z = degToRad(turn);
      mesh.scale.set(Math.max(wide, 1e-4) * far, Math.max(tall, 1e-4) * far, 1);
      mesh.material.opacity = show * seen;
      mesh.visible = mesh.material.opacity > 0.01 && tall > 0.001;
    };
    const pop = (from) => { const k = part(t, from, 0.45); return { wide: k ? spring(k) : 0 }; };
    put('ape', pop(0.1));
    put('duction', pop(0.22));
    const leaf = part(t, 0.35, 0.5);
    for (const [name, s] of [['bladV', 1], ['bladH', -1]]) put(name, { wide: leaf ? spring(leaf, 1.4) : 0, turn: s * (Math.sin(t * 1.3) * 1.5 - 50 * (1 - out(leaf))) });
    const came = out(part(t, 0.45, 0.9));
    put('ufo', { x: 900 * (1 - came), y: -380 * (1 - came) - 10 * Math.sin(t * 1.9), turn: -28 * (1 - came) + 1.5 * Math.sin(t * 1.4), show: part(t, 0.45, 0.15) });
    const beam = part(t, BEAM, 0.2);
    put('lys', { wide: 0.15 + 0.85 * out(beam), tall: out(beam), show: 0.93 + 0.07 * Math.sin(t * 7) });
    // P-en og apen henger sammen. Før den løsner, rister den litt.
    const loose = spring(part(t, LOOSE, 0.65), 1.6);
    const shake = part(t, PULL, 0.1) * (1 - part(t, LOOSE, 0.1)) * Math.sin(t * 60) * 1.4;
    const hang = part(t, LOOSE + 0.5, 0.5) * Math.sin((t - LOOSE) * 2.2);
    const swing = { y: DROP * (1 - loose) - 8 * Math.abs(hang), turn: 9 * (1 - loose) + shake - 2 * hang, ...pop(0.1) };
    put('p', swing);
    put('hode', swing);
    put('blunk', { ...swing, show: (t % 1.9) > 1.77 && t > LOOSE + 0.5 ? 1 : 0 });
    const pull = part(t, PULL, 0.45);
    // Kroppen svinger rundt det samme punktet, men strekkes fra halsen.
    const [a, down] = [degToRad(swing.turn), NECK - HINGE[1]];
    put('kropp', { x: down * Math.sin(a), y: swing.y + down * (Math.cos(a) - 1), turn: swing.turn, wide: 0.8 + 0.2 * out(pull), tall: pull ? spring(pull, 1.7) : 0 });
    const rush = part(t, LOOSE + 0.05, 0.4);
    put('fart', { y: 140 * (1 - out(rush)), show: rush });
    // Bladene kommer inn, står og svaier, og glir ut til sidene.
    const [m, q, p, s, z] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];
    const inn = out(part(t, 0, 0.6));
    for (const [i, l] of this.spots.entries()) {
      const open = smoothstep(gone, 0.12 + l.late, 1 + l.late);
      const from = Math.tan(l.edge) * l.z + (1 - inn) * 0.7 + open * l.z; // spissen er innerst
      const wave = Math.sin(t * 1.1 + i * 2.1) * 0.025;
      const root = from + LAYERS.jungel[2] * meters * l.size;
      p.set(Math.cos(l.round) * root, Math.sin(l.round) * root * 0.86, -l.z);
      q.setFromAxisAngle(z, l.round + Math.PI + l.tilt * 0.5 + wave);
      this.leaves.setMatrixAt(i, m.compose(p, q, s.setScalar(l.size)));
    }
    this.leaves.instanceMatrix.needsUpdate = true;
    const cover = 1 - smoothstep(gone, 0.1, 0.5);
    this.dark.material.opacity = cover;
    for (const g of this.glow) { g.material.opacity = cover ** 2; g.scale.setScalar(0.85 + 0.15 * inn); }
    this.leaves.material.opacity = 1 - smoothstep(gone, 0.75, 1);
  }

  dispose() {
    this.over = true;
    this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.leaves.dispose();
    this.map.dispose();
    this.root.removeFromParent();
  }
}
