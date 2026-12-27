// Tek-armbåndet på høyre arm. Evnene er minnekort som settes inn i det.
import * as THREE from 'three';
import { SKILLS } from './evner.js';
import { Kit, lathe, metal } from './klinge.js';

const CLOSE = 0.24;       // så nær armbåndet må kortet være for å gå inn, i meter
const SLIDE = 0.45;       // sekunder det tar å gli inn
const IDS = Object.keys(SKILLS);
const up = new THREE.Vector3(0, 1, 0);
const [a, b, c, side] = Array.from({ length: 4 }, () => new THREE.Vector3());
const m = new THREE.Matrix4();

// Samme materialer som i cockpiten og på blasteren: mørk maling, bart stål i kantene og svart plast.
const PAINT = [0.085, 0.098, 0.105];
const PLATE = [0.21, 0.225, 0.225];
const EDGE = [0.50, 0.51, 0.52];
const BLACK = [0.022, 0.024, 0.028];
const GOLD = [0.78, 0.52, 0.17];
const TOUCH = [0.42, 0.13, 0.03]; // det du skal ta i, er oransje

// En kasse med skrå kanter, sett ovenfra i x og y, og med tykkelsen langs z.
function slab(w, h, deep, { bevel = 0.0015, cut = 0.003, corner = cut } = {}) {
  const [x, y] = [w / 2 - bevel, h / 2 - bevel];
  const s = new THREE.Shape();
  s.moveTo(-x + cut, -y); s.lineTo(x - cut, -y); s.lineTo(x, -y + cut);
  s.lineTo(x, y - corner); s.lineTo(x - corner, y); // hjørnet oppe til høyre kan være kuttet mer
  s.lineTo(-x + cut, y); s.lineTo(-x, y - cut); s.lineTo(-x, -y + cut); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: deep - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 }).translate(0, 0, bevel);
}
const screw = (kit, x, y, z, r = 0.0016) => {
  kit.add(new THREE.CylinderGeometry(r, r, 0.0010, 8), EDGE, { at: [x, y, z], turn: [Math.PI / 2, 0, 0] });
  kit.add(new THREE.BoxGeometry(r * 1.5, r * 0.32, 0.0003), BLACK, { at: [x, y, z + 0.0006], turn: [0, 0, x * 97 + y * 53] });
};

// Bildet på minnekortet: trykk, kretsbaner og et lite vindu som lyser i fargen til evnen.
function cardPicture(id) {
  const { colour, name } = SKILLS[id];
  const nr = String(IDS.indexOf(id) + 1).padStart(2, '0');
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 384];
  const pen = canvas.getContext('2d');
  const box = (style, ...r) => { pen.fillStyle = style; pen.fillRect(...r); };
  const text = (words, x, y, size, style, weight = 600) => { pen.fillStyle = style; pen.font = `${weight} ${size}px ui-monospace, "Roboto Mono", monospace`; pen.fillText(words, x, y); };
  box('#1b1e20', 0, 0, 256, 384);
  for (let i = 0; i < 900; i++) box(`rgba(255, 255, 255, ${0.02 + 0.03 * ((i * 0.618) % 1)})`, (i * 97.3) % 256, (i * 53.7) % 384, 1 + (i % 3), 1);
  // Gullkontaktene nederst går inn i armbåndet.
  box('#0c0e0f', 14, 326, 228, 58);
  for (let i = 0; i < 11; i++) { box('#b98a35', 20 + i * 20, 332, 14, 52); box('#e6c274', 22 + i * 20, 334, 4, 50); }
  // Vinduet: svart glass med kretser og en kjerne.
  box('#050707', 22, 92, 212, 168);
  pen.strokeStyle = colour;
  pen.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = 104 + i * 18;
    const near = i > 2 && i < 6;
    for (const way of [-1, 1]) {
      const from = 128 + way * (near ? 34 : 14 + 5 * i % 21);
      pen.globalAlpha = 0.25 + 0.45 * ((i * 0.37 + (way > 0 ? 0.4 : 0)) % 1);
      pen.beginPath();
      pen.moveTo(128 + way * 102, y);
      pen.lineTo(from + way * 30, y);
      pen.lineTo(from, y + (i < 4 ? 14 : i > 4 ? -14 : 0));
      pen.stroke();
      box(colour, 128 + way * 102 - 3, y - 3, 6, 6);
    }
  }
  pen.globalAlpha = 1;
  box('#121617', 96, 144, 64, 64);
  pen.strokeRect(96, 144, 64, 64);
  const light = pen.createRadialGradient(128, 176, 2, 128, 176, 30);
  light.addColorStop(0, '#ffffff'); light.addColorStop(0.35, colour); light.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = light;
  pen.fillRect(98, 146, 60, 60);
  // Trykket.
  text(`MEM-${nr}`, 24, 44, 30, '#d8d6c8', 700);
  text('NEURAL MODULE', 24, 70, 17, '#8b8d86');
  box(colour, 196, 26, 36, 10);
  text(name.toUpperCase(), 24, 292, name.length > 11 ? 22 : 26, '#d8d6c8', 700);
  text(`SN ${(IDS.indexOf(id) * 7919 + 40213).toString(16).toUpperCase()}`, 24, 314, 15, '#6f726c');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Et minnekort, 5 ganger 7,5 cm. Det brukes både i hånden og når det ligger ute på kartet.
export function memoryCard(id) {
  const root = new THREE.Group();
  const kit = new Kit();
  const [w, h, deep] = [0.050, 0.075, 0.0060];
  kit.add(slab(w, h, deep, { bevel: 0.0008, corner: 0.010 }), PAINT, { at: [0, 0, -deep / 2] });
  for (const x of [-1, 1]) kit.add(slab(0.0030, h * 0.72, deep + 0.0014, { bevel: 0.0005, cut: 0.0006 }), EDGE, { at: [x * w * 0.487, -0.002, -deep / 2 - 0.0007] });
  for (let i = 0; i < 4; i++) for (const x of [-1, 1]) kit.add(new THREE.BoxGeometry(0.0012, 0.0022, deep + 0.0022), BLACK, { at: [x * w * 0.505, 0.006 + i * 0.0045, 0] }); // riller til fingrene
  root.add(kit.mesh(metal({ uHeat: { value: 0 } })));
  const face = new THREE.Shape([[-1, -1], [1, -1], [1, 0.72], [0.58, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * w * 0.455, y * h * 0.480)));
  const g = new THREE.ShapeGeometry(face);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / (w * 0.91), 0.5 + position.getY(i) / (h * 0.96));
  const picture = new THREE.MeshBasicMaterial({ map: cardPicture(id) });
  for (const z of [1, -1]) {
    const mesh = new THREE.Mesh(g, picture);
    mesh.position.z = z * (deep / 2 + 0.0002);
    if (z < 0) mesh.rotation.y = Math.PI;
    root.add(mesh);
  }
  return root;
}

export class Bracelet {
  constructor() {
    this.root = new THREE.Group();
    const PITCH = 0.0112;
    // Y går langs armen mot hånden, og Z peker ut fra oversiden av armen.
    const kit = new Kit();
    // Mansjetten: to skall av malt metall med en svart fuge imellom og bare stålkanter.
    const ring = (rows, tint) => kit.add(lathe(rows, 28), tint);
    ring([[0.0535, -0.080], [0.0600, -0.078], [0.0610, -0.074], [0.0600, -0.026], [0.0585, -0.024]], PAINT);
    ring([[0.0575, -0.024], [0.0565, 0.022]], BLACK);
    ring([[0.0580, 0.022], [0.0590, 0.024], [0.0570, 0.074], [0.0560, 0.078], [0.0505, 0.080]], PAINT);
    for (const [r, y] of [[0.0608, -0.0755], [0.0603, -0.0265], [0.0592, 0.0245], [0.0568, 0.0765]]) ring([[r - 0.001, y - 0.0012], [r + 0.0006, y - 0.0006], [r + 0.0006, y + 0.0006], [r - 0.001, y + 0.0012]], EDGE);
    for (let i = 0; i < 10; i++) { // stempler i fugen
      const w = Math.PI * (0.75 + i * 0.167);
      kit.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.046, 6), i % 3 ? EDGE : GOLD, { at: [0.0585 * Math.cos(w), -0.001, 0.0585 * Math.sin(w)] });
    }
    // Lås på hver side.
    for (const x of [-1, 1]) {
      kit.add(slab(0.030, 0.034, 0.008), PLATE, { at: [x * 0.056, -0.050, 0], turn: [0, x * Math.PI / 2, 0] });
      kit.add(slab(0.016, 0.010, 0.004), TOUCH, { at: [x * 0.063, -0.050, 0], turn: [0, x * Math.PI / 2, 0] });
    }
    // Huset oppå, med et spor til hvert kort og en skjerm nærmest hånden.
    kit.add(slab(0.102, 0.142, 0.020, { bevel: 0.0035, cut: 0.010 }), PAINT, { at: [0, 0, 0.046] });
    kit.add(slab(0.094, 0.060, 0.0050, { bevel: 0.0012, cut: 0.004 }), PLATE, { at: [0, -0.030, 0.0640] });
    kit.add(slab(0.094, 0.046, 0.0050, { bevel: 0.0012, cut: 0.004 }), PLATE, { at: [0, 0.040, 0.0640] });
    kit.add(slab(0.082, 0.033, 0.0012, { bevel: 0.0004, cut: 0.002 }), BLACK, { at: [0, 0.040, 0.0686] });
    for (const x of [-1, 1]) for (const y of [-0.055, -0.005, 0.0215, 0.0585]) screw(kit, x * 0.0432, y, 0.0693);
    for (let i = 0; i < 5; i++) kit.add(new THREE.BoxGeometry(0.0025, 0.012, 0.0012), BLACK, { at: [-0.010 + i * 0.005, 0.0055, 0.0662] }); // luftespalter
    this.slots = new Map();
    IDS.forEach((id, i) => {
      const x = (i - 3) * PITCH;
      kit.add(new THREE.BoxGeometry(0.0078, 0.040, 0.0006), BLACK, { at: [x, -0.031, 0.0692] });
      kit.add(new THREE.BoxGeometry(0.0010, 0.044, 0.0016), EDGE, { at: [x - PITCH / 2, -0.031, 0.0695] });
      this.slots.set(id, x);
    });
    kit.add(new THREE.BoxGeometry(0.0010, 0.044, 0.0016), EDGE, { at: [3.5 * PITCH, -0.031, 0.0695] });
    this.root.add(kit.mesh(metal({ uHeat: { value: 0 } })));

    // Kortene som er satt inn, står på høykant i sporene. Den lyse stripa viser om evnen er klar.
    const plug = new Kit();
    plug.add(slab(0.0064, 0.038, 0.016, { bevel: 0.0007, cut: 0.0010 }), PLATE);
    for (const y of [-0.0155, 0.0155]) plug.add(new THREE.BoxGeometry(0.0066, 0.0030, 0.0168), EDGE, { at: [0, y, 0.0082] });
    const plugMetal = metal({ uHeat: { value: 0 } });
    const first = plug.mesh(plugMetal);
    this.plugs = new Map(IDS.map((id) => {
      const mesh = new THREE.Mesh(first.geometry, plugMetal);
      mesh.position.set(this.slots.get(id), -0.031, 0.0600);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.0030, 0.0240, 0.0008), new THREE.MeshBasicMaterial({ color: SKILLS[id].colour }));
      lamp.position.z = 0.0163;
      mesh.add(lamp);
      mesh.userData.lamp = lamp;
      this.root.add(mesh);
      return [id, mesh];
    }));

    // Skjermen: svart glass med den valgte evnen og hvor lenge den har igjen.
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [320, 128];
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.0305), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, 0.040, 0.0700);
    this.root.add(screen);
    // Ringen som lyser når du skal holde et kort hit, se evnehjelp.js.
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.0042, 8, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb01f', depthTest: false, transparent: true }));
    this.ring.renderOrder = 984;
    this.ring.visible = false;
    this.root.add(this.ring);
    this.shown = '';
    this.purse = null; // poengene du har å handle for, settes i antrekk.js

    this.cards = new Map(IDS.map((id) => {
      const card = memoryCard(id);
      card.visible = false;
      return [id, card];
    }));
    this.loose = new THREE.Group(); // kortene som ikke er satt inn ennå, ute i rommet
    this.loose.add(...this.cards.values());
    this.waiting = []; // navn på evnene du har funnet, men ikke satt inn
    this.slide = 0;
    this.time = 0;
  }

  give(id) { this.waiting.push(id); }

  clear() {
    this.waiting.length = 0;
    this.slide = 0;
  }

  // Kortene i sporene og skjermen.
  show(delta, skills) {
    for (const [id, mesh] of this.plugs) {
      mesh.visible = skills.owned.has(id);
      if (!mesh.visible) continue;
      // Den valgte evnen skyves ut. Den som hviler, fylles opp igjen nedenfra.
      const high = id === skills.chosen ? 0.0665 : 0.0600;
      mesh.position.z += (high - mesh.position.z) * Math.min(1, delta * 10);
      const { lamp } = mesh.userData;
      const s = skills.owned.get(id);
      const full = s.left <= 0 && s.rest > 0 ? 1 - s.rest / SKILLS[id].rest : 1;
      lamp.scale.y = Math.max(0.06, full);
      lamp.position.y = -0.012 * (1 - lamp.scale.y);
      lamp.material.color.set(SKILLS[id].colour).multiplyScalar(skills.ready(id) ? 1 : skills.active(id) ? 0.75 + 0.25 * Math.sin(this.time * 9) : 0.3);
    }
    const id = skills.chosen;
    const s = id && skills.owned.get(id);
    this.how = skills.how;
    const state = !s ? ['NO MODULE', ''] : s.left > 0 ? ['ACTIVE', `${Math.ceil(s.left)}s`] : s.rest > 0 ? ['CHARGING', `${Math.ceil(s.rest)}s`] : [this.how ? `PRESS ${this.how}` : 'READY', ''];
    const share = !s ? 0 : s.left > 0 ? s.left / SKILLS[id].time : s.rest > 0 ? 1 - s.rest / SKILLS[id].rest : 1;
    this.more = [...skills.owned.keys()].filter((k) => !SKILLS[k].passive).length > 1;
    const text = `${id} ${state} ${skills.owned.size} ${this.waiting.length} ${this.more} ${this.purse}`;
    if (text === this.shown) return;
    this.shown = text;
    const { pen } = this;
    const [on, dim] = s && s.left <= 0 && s.rest > 0 ? ['#ff7a5a', '#6d3428'] : ['#7dffb8', '#2f6b4c'];
    pen.fillStyle = '#030605';
    pen.fillRect(0, 0, 320, 128);
    pen.fillStyle = 'rgba(125, 255, 184, 0.035)';
    for (let y = 0; y < 128; y += 4) pen.fillRect(0, y, 320, 1);
    const write = (words, x, y, size, colour) => { pen.fillStyle = colour; pen.font = `700 ${size}px ui-monospace, "Roboto Mono", monospace`; pen.fillText(words, x, y); };
    const name = id ? SKILLS[id].name.toUpperCase() : 'SLOT EMPTY';
    write(name, 14, 46, name.length > 11 ? 33 : 38, on);
    write(state.join(' '), 14, 80, 24, on);
    if (this.more) write('X: NEXT', 196, 80, 24, dim); else write(`${skills.owned.size}/${IDS.length}`, 262, 80, 24, dim);
    // Poengene står nederst til høyre, og streken for evnen til venstre for dem.
    const purse = this.purse === null ? '' : `\u2605${this.purse}`;
    pen.font = '700 34px ui-monospace, "Roboto Mono", monospace';
    const wide = purse ? pen.measureText(purse).width : 0;
    if (purse) write(purse, 306 - wide, 117, 34, '#ffd35c');
    const bars = Math.floor((292 - wide - (purse ? 14 : 0)) / 12.2);
    for (let i = 0; i < bars; i++) { pen.fillStyle = i < Math.round(share * bars) ? on : dim; pen.fillRect(14 + i * 12.2, 96, 9, 18); }
    this.map.needsUpdate = true;
  }

  // arm er { from, to, size }: albuen og håndleddet. Svarer med navnet på evnen når et kort er satt inn.
  // Uten hender, som på skjermen, går kortet inn av seg selv.
  update(delta, { arm, hand, camera, skills, visible }) {
    this.time += delta;
    this.root.visible = visible && Boolean(arm);
    for (const card of this.cards.values()) card.visible = false;
    if (arm) {
      a.subVectors(arm.to, arm.from).normalize();
      // Oversiden vender mot øynene, så langt armen tillater det.
      c.copy(camera.position).applyMatrix4(camera.parent?.matrixWorld ?? m.identity()).sub(arm.to);
      c.addScaledVector(a, -c.dot(a)).normalize();
      if (c.lengthSq() < 0.5) c.copy(up);
      side.crossVectors(a, c);
      this.root.quaternion.setFromRotationMatrix(m.makeBasis(side, a, c));
      this.root.position.lerpVectors(arm.from, arm.to, 0.74);
      this.root.scale.setScalar(arm.size);
    }
    this.ring.visible = Boolean(this.calls) && this.root.visible;
    this.ring.scale.setScalar(1 + 0.22 * (0.5 + 0.5 * Math.sin(this.time * 6)));
    if (this.root.visible) this.show(delta, skills);
    const id = this.waiting[0];
    if (!id || !visible) return null;
    const card = this.cards.get(id);
    card.visible = true;
    const goal = b.copy(this.root.position);
    if (hand) {
      if (this.slide === 0) {
        card.position.copy(hand.position).addScaledVector(hand.direction, 0.16);
        card.position.y += 0.16; // over klokka på håndleddet
        card.scale.setScalar(1.7);
        if (!arm || card.position.distanceTo(goal) > CLOSE) {
          card.quaternion.copy(camera.quaternion).premultiply(camera.parent.quaternion);
          return null;
        }
      }
    } else if (this.slide === 0) {
      card.position.set(0, -0.05, -0.6).applyMatrix4(camera.matrixWorld);
      card.scale.setScalar(1.7);
    }
    if (!arm) goal.set(0.35, -0.4, -0.7).applyMatrix4(camera.matrixWorld);
    this.slide += delta;
    const t = Math.min(1, this.slide / (hand ? SLIDE : SLIDE * 2.5));
    card.position.lerp(goal, t * t);
    card.scale.setScalar(1.7 - 1.3 * t);
    card.quaternion.setFromRotationMatrix(camera.matrixWorld);
    if (t < 1) return null;
    this.slide = 0;
    this.waiting.shift();
    card.visible = false;
    return id;
  }
}
