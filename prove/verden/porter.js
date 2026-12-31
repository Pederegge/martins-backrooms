// De låste portene i leiren på øya, og nøkkelkortene til dem. Bare én av de to portene i hver mur har strøm. Leseren på den tar kortet, og den andre er død til alarmen går.
import * as THREE from 'three';
import * as look from './flater.js';
import { spike } from './leir.js';
import { Pile } from './ruinlys.js';

const NEAR = 1.9;               // så nær porten må du være før kortet virker
const [SLIDES, TURNS, SWINGS] = [0.55, 0.85, 1.1]; // sekunder kortet bruker ned gjennom leseren, til den har svart, og så lenge porten går opp
const WIDE_OPEN = 1.75;         // radianer
const [SEEN, CLOSE] = [26, 12]; // lenger unna tegnes de ikke, og leserne og pærene bare når du er nær
const [LOCKED, DARK, ALARM] = [[0.5, 0.13, 0.06], [0, 0, 0], [1.3, 0.1, 0.05]]; // lampa på stolpen. Den slukner når porten er åpen, og er mørk når det ikke er strøm
const READER = { up: 0.95, out: 0.15, wide: 0.26, high: 0.36 }; // leseren på porten, i meter
const SLOT = { side: 0.2, out: 0.07 };              // sporet på høyre side av den, der kortet skal ned
const SWIPE = { near: 0.17, long: 0.2, waits: 8 };  // så nær sporet må kortet være, så langt må du dra det, og så mange sekunder prøver du før den tar det likevel
export const COLOURS = ['#35d6ff', '#ffb02e', '#ff4fa0']; // fargen på kortet til hver mur, fra stranden og innover
export const [CARD, TALL] = [0.15, 0.23];                  // kortet, i meter

// Kortet er et ordentlig adgangskort: hvit plast med bilde av vakten, brikke og strekkode foran, og magnetstripe bak. Fargen på porten står øverst på begge sidene.
const [ACROSS, DOWN] = [300, 460]; // bildepunkter
function print(colour, back) {
  const canvas = Object.assign(document.createElement('canvas'), { width: ACROSS, height: DOWN });
  const pen = canvas.getContext('2d');
  const box = (tone, ...at) => { pen.fillStyle = tone; pen.fillRect(...at); };
  const [ink, dull] = ['#1b2226', '#7d868a'];
  const eye = (x, y, r, tone, hole) => {
    pen.fillStyle = tone;
    pen.beginPath(); pen.moveTo(x - r, y); pen.quadraticCurveTo(x, y - r * 1.15, x + r, y); pen.quadraticCurveTo(x, y + r * 1.15, x - r, y); pen.fill();
    pen.fillStyle = hole;
    pen.beginPath(); pen.ellipse(x, y, r * 0.17, r * 0.5, 0, 0, 7); pen.fill();
  };
  box('#d9d6cb', 0, 0, ACROSS, DOWN);
  // Skjelene og ripene etter et langt liv i et belte.
  for (let i = 0; i < 46; i++) { pen.strokeStyle = i % 3 ? 'rgba(70,64,50,0.10)' : 'rgba(255,255,255,0.3)'; pen.lineWidth = 1 + (i % 2); const [x, y] = [(i * 97) % ACROSS, (i * 151) % DOWN]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + ((i * 37) % 60) - 30, y + ((i * 53) % 46)); pen.stroke(); }
  box(colour, 0, 0, ACROSS, 104);
  box('rgba(0,0,0,0.22)', 0, 98, ACROSS, 6);
  pen.textAlign = 'left';
  pen.fillStyle = ink;
  if (back) {
    box('#15181a', 0, 132, ACROSS, 70);
    box('#f3f1e8', 24, 226, 252, 40);
    pen.strokeStyle = '#2c3b66'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(40, 252); for (let i = 0; i < 9; i++) pen.quadraticCurveTo(52 + i * 18, 224 + (i % 2) * 30, 62 + i * 18, 248); pen.stroke();
    eye(150, 338, 62, colour, '#d9d6cb');
    for (const [i, w] of [200, 236, 170].entries()) box(dull, 30, 396 + i * 16, w, 6);
  } else {
    pen.font = '800 40px sans-serif';
    pen.fillText('GUARD', 24, 90);
    eye(248, 74, 30, ink, colour);
    // Bildet av ham: hetta, skuldrene og to røde øyne.
    box('#8fa3ab', 24, 126, 118, 146);
    pen.fillStyle = '#17191c';
    pen.beginPath(); pen.moveTo(24, 272); pen.quadraticCurveTo(30, 222, 62, 216); pen.quadraticCurveTo(50, 156, 83, 144); pen.quadraticCurveTo(116, 156, 104, 216); pen.quadraticCurveTo(136, 222, 142, 272); pen.fill();
    pen.fillStyle = '#ff3b25';
    for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(83 + s * 11, 184, 6, 4, s * 0.35, 0, 7); pen.fill(); }
    pen.strokeStyle = ink; pen.lineWidth = 3; pen.strokeRect(24, 126, 118, 146);
    // Navnet hans i skrift bare de kan lese, og brikken av gull.
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) if ((row * 7 + i * 5) % 4) box(row ? dull : ink, 160 + i * 20, 134 + row * 24, 13, i % 2 ? 14 : 8);
    box('#c99a3c', 166, 212, 72, 58);
    for (const n of [0, 1]) { box('#7d5a1a', 166, 230 + n * 19, 72, 3); box('#7d5a1a', 189 + n * 23, 212, 3, 58); }
    let x = 24;
    for (let i = 0; x < 268; i++) { const w = 2 + ((i * 7) % 5); if (i % 2) box(ink, x, 306, w, 92); x += w + 1; }
    pen.font = '600 25px monospace';
    pen.fillStyle = ink;
    pen.fillText(`${LEVELS[COLOURS.indexOf(colour)] ?? 'A'}-4471-09`, 24, 432);
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}
const LEVELS = ['A', 'B', 'C'];

// Blank plast. Det lyser svakt av fargen øverst, så du finner kortet i mørket, og resten tar imot lyset fra himmelen.
const plastic = (map, colour) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uOwn: { value: new THREE.Color(colour) } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN, vW; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D map; uniform vec3 uOwn; varying vec2 vUv; varying vec3 vN, vW;
    void main() {
      vec3 n = normalize(vN), eye = normalize(cameraPosition - vW), back = reflect(-eye, n);
      vec3 c = texture2D(map, vUv).rgb;
      float band = smoothstep(0.76, 0.78, vUv.y) * step(0.0, vUv.x);
      float shine = pow(max(dot(back, normalize(vec3(0.5, 0.62, -0.6))), 0.0), 26.0) * 0.55 + 0.16 * smoothstep(0.1, 0.8, back.y) * pow(1.0 - abs(dot(n, eye)), 1.5);
      vec3 tone = c * vec3(0.34, 0.38, 0.45) * (0.85 + 0.3 * n.y) + c * band * 0.5 + shine * vec3(0.8, 0.9, 1.0);
      gl_FragColor = vec4(tone, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Et nøkkelkort med runde hjørner og hull til klypa. Origo er i midten, og forsiden vender mot pluss z.
export function keyCard(colour) {
  const [x, y, r, thick] = [CARD / 2, TALL / 2, 0.014, 0.004];
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const [a, b, h] = [0.02, y - 0.018, 0.0045];
  s.holes.push(new THREE.Path().moveTo(-a, b - h).lineTo(-a, b + h).lineTo(a, b + h).lineTo(a, b - h).lineTo(-a, b - h));
  const side = (turned) => {
    const g = new THREE.ShapeGeometry(s, 5);
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD + 0.5, p.getY(i) / TALL + 0.5);
    return (turned ? g.rotateY(Math.PI) : g).translate(0, 0, turned ? -thick / 2 : thick / 2);
  };
  const rim = new THREE.ExtrudeGeometry(s, { depth: thick - 0.0006, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -thick / 2 + 0.0003);
  const m = new THREE.Mesh(side(false), plastic(print(colour, false), colour));
  m.add(new THREE.Mesh(side(true), plastic(print(colour, true), colour)), new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(0.3), fog: false })));
  return m;
}

// Remmen kortet henger i: en løkke av lær rundt beltet, en klype av stål og et bånd ned til hullet. Origo er der løkka sitter på beltet.
export const STRAP = 0.062; // fra beltet og ned til toppen av kortet, i meter
export function strap() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(look.join([box(0.042, 0.082, 0.01, 0, 0, 0.004), box(0.05, 0.012, 0.014, 0, 0.022, 0.006), box(0.05, 0.012, 0.014, 0, -0.026, 0.006)]), look.prop('#5b3a22', { light: [0.6, 0.64, 0.7] })),
    new THREE.Mesh(look.join([
      new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12).rotateX(Math.PI / 2).translate(0, 0, 0.013), new THREE.TorusGeometry(0.012, 0.0028, 6, 16).translate(0, -0.046, 0.008),
      box(0.016, 0.03, 0.009, 0, -0.068, 0.006), box(0.022, 0.007, 0.012, 0, -0.056, 0.006),
    ]), look.prop('#9aa3a8', { light: [0.7, 0.75, 0.82], shine: 0.8 })),
  );
  return g;
}

// Én port. live er sant når leseren har strøm.
class Gate {
  constructor(game, group, iron, ground, { z, high }, [a, b], { live, colour }) {
    Object.assign(this, { game, z, live, colour, open: false, time: 0, free: false, pulse: 0, leaves: [], moving: new THREE.Group() });
    this.group = new THREE.Group();
    group.add(this.group);
    const middle = (a + b) / 2;
    const y = Math.min(ground(a, z), ground(b, z), ground(middle, z));
    for (const s of [1, -1]) this.leaves.push(this.leaf(iron, s, s > 0 ? a : b, y, (b - a) / 2, high));
    this.wall = Object.assign([a, z, b, z, y + high], { gate: this, sealed: true });
    // Leseren sitter midt på, på den siden du kommer fra.
    this.reader = new THREE.Group();
    this.reader.position.set(middle, y + READER.up, z + READER.out);
    const { wide, high: tall } = READER;
    const box = (w, h, d, x, up, out) => new THREE.BoxGeometry(w, h, d).translate(x, up, out);
    const steel = look.prop('#59646a', { light: [0.62, 0.66, 0.7], shine: 0.7 });
    this.reader.add(new THREE.Mesh(look.join([
      box(wide, tall, 0.09, -0.02, 0, 0), box(0.045, tall + 0.04, 0.12, SLOT.side - 0.075, 0, 0.02), box(0.045, tall + 0.04, 0.12, SLOT.side + 0.03, 0, 0.02), box(0.15, tall + 0.04, 0.03, SLOT.side - 0.02, 0, -0.03),
      new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8).translate(-0.1, -0.4, -0.02),
    ]), steel));
    this.lines = new THREE.MeshBasicMaterial({ fog: false });
    this.reader.add(new THREE.Mesh(look.join([
      box(0.15, 0.11, 0.004, -0.045, 0.08, 0.047), ...[0, 1, 2].map((i) => box(0.03, 0.03, 0.004, -0.095 + i * 0.05, -0.06, 0.047)), box(0.12, 0.012, 0.004, -0.045, -0.12, 0.047),
      box(0.012, tall, 0.004, SLOT.side - 0.075, 0, 0.082), box(0.012, tall, 0.004, SLOT.side + 0.03, 0, 0.082),
    ]), this.lines));
    this.group.add(this.reader);
    this.card = keyCard(colour);
    this.card.visible = false;
    this.group.add(this.card);
    this.slot = this.reader.position.clone().add(new THREE.Vector3(SLOT.side - 0.02, 0, SLOT.out));
    const bulb = [a - 0.1, y + high + 0.32, z];
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8).translate(...bulb), new THREE.MeshBasicMaterial({ fog: false }));
    this.group.add(this.bulb);
    // Porten er i ett når den står stille, stengt eller åpen. Hver del for seg tegnes bare mens den går opp.
    this.still = [0, 1].map((t) => { this.swing(t); const all = new Pile(); all.swallow(this.moving); const mesh = all.mesh(iron); this.group.add(mesh); return mesh; });
    this.group.add(this.moving);
    this.swing(0);
    this.show(0);
    this.glow = look.billboards([{ place: [...bulb, 0], size: [1.9, 1.9], tint: [...LOCKED, 0] }], look.halo());
    this.glow.renderOrder = 5;
    this.group.add(this.glow);
    this.goal = new THREE.Vector3(middle, ground(middle, z) + 0.95, z + 1);
    this.paint(live ? LOCKED : DARK);
  }

  // En halv port av bølgeblikk på en ramme av rør. s er veien den strekker seg fra hengslene.
  leaf(iron, s, x, y, wide, high) {
    const pile = new Pile();
    const [rust, dull] = [[1.5, 1.0, 0.7], [1.75, 1.7, 1.6]];
    const w = wide - 0.03;
    const many = Math.round(w / 0.16);
    for (let i = 0; i < many; i++) pile.box([s * (i + 0.5) * (w / many), high / 2, i % 2 ? 0.012 : -0.012], [w / many + 0.004, high - 0.12, 0.03], { tint: dull.map((c) => c * (i % 2 ? 1 : 0.78)), scale: 0.5 });
    for (const h of [0.1, high * 0.52, high - 0.06]) for (const d of [-0.05, 0.05]) pile.rod([0, h, d], [s * w, h, d], 0.028, rust, 6);
    for (let i = 0; i < many; i += 2) { const x = s * (i + 0.5) * (w / many); spike(pile, [x, high - 0.08, 0], [x, high + 0.3, 0], 0.034, rust); } // pigger på toppen
    for (const d of [-0.05, 0.05]) { pile.rod([s * 0.04, 0.02, d], [s * 0.04, high, d], 0.034, rust, 6); pile.rod([s * (w - 0.03), 0.02, d], [s * (w - 0.03), high, d], 0.03, rust, 6); pile.rod([s * 0.06, 0.14, d], [s * (w - 0.05), high * 0.5, d], 0.02, rust, 5); }
    const hinge = new THREE.Group();
    hinge.position.set(x, y, this.z);
    hinge.add(pile.mesh(iron));
    this.moving.add(hinge);
    return { hinge, s };
  }

  // t er 0 når porten er stengt og 1 når den er åpen.
  swing(t) { for (const { hinge, s } of this.leaves) hinge.rotation.y = s * WIDE_OPEN * t; this.moving.updateMatrixWorld(true); }

  show(t) { this.still[0].visible = t <= 0; this.still[1].visible = t >= 1; this.moving.visible = t > 0 && t < 1; }

  paint(rgb) {
    const { tint } = this.glow.geometry.attributes;
    tint.setXYZW(0, ...rgb, 0);
    tint.needsUpdate = true;
    this.glow.visible = rgb !== DARK;
    this.bulb.material.color.setRGB(...rgb.map((c) => Math.min(1, c * 1.6 + 0.05)));
  }

  near(head) { return Math.abs(head.x - this.goal.x) < NEAR && Math.abs(head.z - this.z) < NEAR; }

  // I brillene holder du kortet selv og drar det gjennom sporet. Svarer ja når leseren har lest det. Uten hånd går det av seg selv, se unlock.
  swipe(delta, hand) {
    const { card, slot, game } = this;
    card.visible = true;
    card.position.copy(hand.position).addScaledVector(hand.direction, 0.1);
    card.up.set(0, 1, 0);
    card.lookAt(game.head);
    this.tries = (this.tries ?? 0) + delta;
    const { x, y } = card.position;
    const inside = Math.hypot(x - slot.x, card.position.z - slot.z) < SWIPE.near && Math.abs(y - slot.y) < READER.high * 0.8;
    if (!inside) this.from = null;
    else {
      card.rotation.set(0, Math.PI / 2, 0); // det legger seg inn i sporet
      card.position.x = slot.x;
      card.position.z = slot.z;
      this.from ??= y;
      const far = Math.abs(y - this.from);
      if (Math.floor(far / 0.03) !== this.felt) { this.felt = Math.floor(far / 0.03); game.shudder(0.25, 20); }
      if (far > SWIPE.long) return true;
    }
    return this.tries > SWIPE.waits;
  }

  hides() { if (!this.open) { this.card.visible = false; this.tries = 0; } }

  // card er sant når det er du som låser opp, og swiped når du alt har dratt kortet. Når alarmen går, slår alle opp av seg selv.
  unlock(card = true, swiped = false) {
    if (this.open) return;
    this.open = true;
    this.time = card ? (swiped ? SLIDES : 0) : TURNS;
    this.card.visible = card && !swiped;
    if (card) this.card.rotation.set(0, Math.PI / 2, 0);
  }

  // Svarer ja akkurat når det går an å gå gjennom. alarm er sant når alle lampene skal blinke rødt.
  update(delta, alarm) {
    const { game } = this;
    const far = Math.abs(game.head.z - this.z);
    this.group.visible = far < SEEN;
    const close = this.bulb.visible = Math.hypot(game.head.x - this.goal.x, far) < CLOSE;
    this.reader.visible = close && !(this.open && this.time >= TURNS);
    // Litt over ett blink i sekundet.
    this.pulse = alarm ? this.pulse + delta : 0;
    const read = this.open && this.time >= SLIDES;
    const state = alarm ? 1 + Math.floor(this.pulse * 2.4) % 2 : this.open || !this.live ? 3 : 0;
    if (state !== this.shown) { this.shown = state; this.paint([LOCKED, ALARM, ALARM.map((c) => c * 0.12), DARK][state]); }
    this.lines.color.set(read ? '#5cff8a' : this.live ? this.colour : '#14191b');
    if (!this.open || this.time > TURNS + SWINGS) return false;
    const before = this.time;
    this.time += delta;
    if (this.time < TURNS) this.card.position.copy(this.slot).setY(this.slot.y + 0.17 - 0.34 * THREE.MathUtils.smoothstep(this.time, 0.08, SLIDES));
    else this.card.visible = false;
    if (before < SLIDES && this.time >= SLIDES || before === SLIDES) { game.sound.from('ping', this.slot.toArray(), { level: 0.9, rate: 1.5, reach: 5 }); game.shudder(0.7, 120); }
    if (before <= TURNS && this.time > TURNS) game.sound.from('porttung', [this.goal.x, this.goal.y, this.z], { level: 0.9, rate: 1.5, reach: 5 });
    const t = THREE.MathUtils.smoothstep(this.time, TURNS, TURNS + SWINGS);
    this.swing(t);
    this.show(t);
    if (this.free || t < 0.35) return false;
    this.free = true;
    return true;
  }
}

// Én mur med to porter. line er { z, gaps, high }, live er hvilken av dem som har strøm, og n er nummeret på muren.
export class Gates {
  constructor(game, group, iron, ground, line, { live, n }) {
    this.z = line.z;
    this.doors = line.gaps.map((gap, i) => new Gate(game, group, iron, ground, line, gap, { live: i === live, colour: COLOURS[n] }));
    this.live = this.doors[live];
    this.goals = [this.live.goal];
  }

  get walls() { return this.doors.map((d) => d.wall); }

  get open() { return this.live.open; }

  // Den døde porten, hvis det er den du står ved.
  dead(head) { return this.doors.find((d) => !d.live && !d.open && d.near(head)); }

  // Med kort går bare porten med strøm opp. Uten går begge.
  unlock(card = true, swiped = false) { if (card) this.live.unlock(true, swiped); else for (const d of this.doors) d.unlock(false); }

  // Svarer med murene som nettopp ble åpne.
  update(delta, alarm) { return this.doors.filter((d) => d.update(delta, alarm)).map((d) => d.wall); }
}
