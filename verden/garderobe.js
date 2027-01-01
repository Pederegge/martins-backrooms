// Garderoben: en liten krok i lobbyen der du velger hvem du er. De snille henger på veggen til venstre, de onde til høyre, og innerst er et speil.
// En figur er låst til du har møtt den, se figurer.js. De låste har navnet sitt og et spørsmålstegn, og trykker du på en, får du vite hvor den er.
// Apene og klærne følger med deg ut. Vennene og monstrene prøver du her inne, og hvor de ellers kan spilles, står i figurer.js.
// De samme veggene henger bak speilet i lobbyen. Der er det også en bryter som åpner alle og lar dem følge med overalt.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { Spring } from '../monstre/fjaer.js';
import { powerOf } from '../monstre/monsterevner.js';
import { setStaff, staff } from './familie.js';
import { FIGURES, changed, choose, chosen, faced, giftOf, hintOf, onChange } from './figurer.js';
import * as look from './flater.js';
import { paint as colour } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { OPENING, WARDROBE } from './plantegning.js';
import { Mirror } from './speil.js';
import { CHROME, CLOTH, VELVET, WOOD, block, madeOf } from './stoffer.js';
import * as board from './tavlestil.js';
import { homeApe } from '../monstre/valgt.js';

const DOTS = 500;              // punkter per meter
const [HEAD, FOOT, EDGE] = [0.15, 0.11, 0.05]; // plassen over, under og ved siden av bildene, i meter
const TOUCH = 0.11;            // så nær må hånden være for å trykke
const NEAR = 2;                // så nær må du stå for å velge
// size er avstanden mellom bildene, og low er underkanten av tavla. Øynene dine er 75 cm over gulvet.
const SIDES = {
  good: { title: 'GOOD GUYS', columns: 4, size: 0.32, low: 0.3, on: board.LEAF, dim: '#4f9c78', wood: '#d9975a', lamp: '#ffd9a0' },
  // I garderoben er det bare vennene. Din egen ape bytter du i butikken, se butikkrom.js.
  pals: { title: 'FRIENDS', columns: 3, size: 0.42, low: 0.42, on: board.LEAF, dim: '#4f9c78', wood: '#d9975a', lamp: '#ffd9a0', foot: 'YOUR OWN APE IS IN THE SHOP' },
  bad: { title: 'BAD GUYS', columns: 7, size: 0.265, low: 0.24, on: board.RED, dim: '#b05a45', wood: '#8f4a40', lamp: '#ff6a4a' },
};

const SWITCH = { id: 'bryter', name: 'ALL OPEN', side: 'switch' }; // bryteren bak speilet, på den ledige plassen på tavla

const box = (w, h, d, x, y, z, c) => colour(block(w, h, d, 0.01).translate(x, y, z), c, 0.06, madeOf(c));

// Rammen rundt en tavle eller et speil, og lyspærene på den. low er underkanten.
function bulbs(wide, high, low, wood, lamp, z = 0.12) {
  const [w, h, thick] = [wide + 0.16, high + 0.16, 0.08];
  const mid = low + high / 2;
  const frame = [
    box(w, thick, 0.1, 0, mid + (high + thick) / 2, z, wood), box(w, thick, 0.1, 0, mid - (high + thick) / 2, z, wood),
    box(thick, h, 0.1, -(wide + thick) / 2, mid, z, wood), box(thick, h, 0.1, (wide + thick) / 2, mid, z, wood),
  ];
  const lamps = [];
  const put = (x, y) => {
    lamps.push(colour(new THREE.SphereGeometry(0.026, 10, 7).translate(x, y, z + 0.068), lamp, 0));
    frame.push(colour(new THREE.CylinderGeometry(0.02, 0.024, 0.02, 10).rotateX(Math.PI / 2).translate(x, y, z + 0.052), '#e8bf66', 0.05, CHROME));
  };
  const along = Math.round(wide / 0.26);
  for (let i = 0; i <= along; i++) put(-(wide + thick) / 2 + i * (wide + thick) / along, mid + (high + thick) / 2);
  const up = Math.round(high / 0.3);
  for (let i = 0; i < up; i++) for (const m of [-1, 1]) put(m * (wide + thick) / 2, mid - (high + thick) / 2 + i * (high + thick) / up);
  return { frame, lamps };
}

// Pærene lyser selv, og blekner i tåka som alt annet.
let glowing = null;
const glow = () => glowing ??= new THREE.ShaderMaterial({
  uniforms: look.shared,
  vertexShader: 'attribute vec3 color; varying vec3 vColour, vWorld; void main() { vColour = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 vColour, vWorld;
    ${look.FINISH}
    void main() {
      vec3 c = mix(vColour * 1.7, uFogColour, 0.8 * fogAmount(distance(vWorld, cameraPosition)));
      gl_FragColor = vec4(finish(c), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Alt som står stille, i to tegnekall. parts er { frame, lamps }.
function still(parent, parts) {
  const meshes = [[parts.flatMap((p) => p.frame), roomPaint()], [parts.flatMap((p) => p.lamps ?? []), glow()]]
    .filter(([list]) => list.length).map(([list, material]) => new THREE.Mesh(mergeGeometries(list), material));
  parent.add(...meshes);
  return meshes;
}

// --- En vegg med figurer ---

export class FigureWall {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet. free er rommet bak speilet, der bryteren er.
  // framed er om rammen skal lages her. Garderoben lager alle rammene sine i ett.
  constructor(game, parent, side, { free = false, framed = true } = {}) {
    const style = SIDES[side];
    Object.assign(this, { game, side, free, style, root: parent, list: [...FIGURES.filter((f) => (side === 'pals' ? f.pal : f.side === side)), ...(free && side === 'good' ? [SWITCH] : [])], at: new THREE.Vector3(), stale: true });
    const { columns, size, low, wood, lamp } = style;
    this.rows = Math.ceil(this.list.length / columns);
    this.wide = columns * size + 2 * EDGE;
    this.high = this.rows * size + HEAD + FOOT;
    this.border = bulbs(this.wide, this.high, low, wood, lamp);
    this.made = framed ? still(parent, [this.border]) : [];
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(this.wide * DOTS), height: Math.round(this.high * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(this.wide, this.high), new THREE.MeshBasicMaterial({ map: this.map }));
    this.screen.position.set(0, low + this.high / 2, 0.13);
    parent.add(this.screen);
    // Bildene er tegnet på tavla, så knappene er bare steder.
    this.buttons = new Buttons(game, this.list.map((_, i) => {
      const mesh = new THREE.Object3D();
      const [x, y] = this.placeOf(i);
      mesh.position.set(x - this.wide / 2, low + this.high - y, 0.15);
      parent.add(mesh);
      return { mesh, place: mesh.position.clone(), half: [this.style.size / 2 - 0.01, this.style.size / 2 - 0.01], down: 0, wall: true };
    }), TOUCH, false);
    this.off = onChange(() => { this.stale = true; });
  }

  // Midten av bildet, i meter fra hjørnet oppe til venstre.
  placeOf(i) {
    const { columns, size } = this.style;
    return [EDGE + (i % columns + 0.5) * size, HEAD + (Math.floor(i / columns) + 0.5) * size];
  }

  open(id) { return staff() || faced(id) || chosen() === id; }

  update() {
    const { game, buttons } = this;
    this.root.getWorldPosition(this.at);
    const near = Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < NEAR;
    const i = near ? buttons.read() : -1;
    if (!near) buttons.far();
    if (i >= 0) this.press(this.list[i]);
    if (this.stale) this.draw();
  }

  press({ id, name, side, pal }) {
    const { game } = this;
    if (side === 'switch') {
      setStaff(!staff());
      game.sound.once('knapp');
      game.say(staff() ? 'Everything is open.\nBe anyone, anywhere!' : 'You play like\neveryone else now.', 4);
      game.cast?.refresh(true);
      changed();
      return;
    }
    if (!this.open(id)) {
      game.flat?.('klikk', 0.5);
      game.say(`${name} is locked.\n${hintOf(id)}${side === 'bad' ? '\nor Be the monster' : ''}`, 3);
      return;
    }
    game.sound.once('knapp');
    // Trykker du på monsteret eller vennen du er, blir du deg selv igjen.
    const off = (side === 'bad' || pal) && chosen() === id;
    choose(game, off ? homeApe() : id);
    if (off || side === 'good') game.sound.once('sjimp-glad');
    const power = side === 'bad' && !off && giftOf(id);
    game.say(off ? 'Just you again.' : `You are ${name}!${power ? `\n${game.inVR ? 'A' : 'F'}: ${power}\n${game.inVR ? 'Right stick' : 'Z'}: ${powerOf(id, 1)?.name}` : ''}`, 5);
  }

  draw() {
    this.stale = false;
    const { pen, map, style: { title, size, on, dim, foot } } = this;
    const { width: w, height: h } = map.image;
    const me = chosen();
    board.backdrop(pen, w, h, on);
    board.headline(pen, title, EDGE * DOTS, HEAD * DOTS * 0.52, 48, on, { align: 'left' });
    board.write(pen, `${this.list.filter((f) => f !== SWITCH && this.open(f.id)).length}/${this.list.filter((f) => f !== SWITCH).length}`, w - EDGE * DOTS, HEAD * DOTS * 0.52, 36, board.PALE, { align: 'right' });
    const tile = (size - 0.02) * DOTS;
    const strip = Math.max(30, 94 * size); // navnet under bildet
    this.list.forEach(({ id, name, side }, i) => {
      const [x, y] = this.placeOf(i).map((v) => v * DOTS);
      const [left, top] = [x - tile / 2, y - tile / 2];
      if (side === 'switch') {
        if (staff()) board.cap(pen, left, top, tile, tile - 8, on); else board.panel(pen, left, top, tile, tile, { tone: on });
        const ink = staff() ? board.INK : board.PALE;
        board.write(pen, name, x, y - 24, 24, ink, { align: 'center' });
        board.write(pen, staff() ? 'ON' : 'OFF', x, y + 18, 46, ink, { align: 'center', weight: 900 });
        return;
      }
      const open = this.open(id);
      const mine = id === me;
      board.panel(pen, left, top, tile, tile, { tone: on, lit: mine, edge: mine ? 5 : 2, round: 14 });
      const face = tile - strip;
      board.portrait(pen, id, x - face / 2, top + 6, face, open ? on : dim, { lit: mine, secret: !open });
      board.write(pen, name, x, top + tile - strip * 0.4, strip * 0.6, open ? board.PALE : board.SOFT, { align: 'center', room: tile - 12 });
    });
    const here = this.list.find((f) => f.id === me);
    if (here) board.write(pen, [here.name, giftOf(me)].filter(Boolean).join('  '), w / 2, h - FOOT * DOTS * 0.48, 30, on, { align: 'center', weight: 900 });
    else if (foot) board.write(pen, foot, w / 2, h - FOOT * DOTS * 0.48, 26, board.PALE, { align: 'center' });
    map.needsUpdate = true;
  }

  dispose() {
    this.off();
    this.buttons.dispose();
    this.map.dispose();
    for (const mesh of [this.screen, ...this.made]) mesh.geometry.dispose();
    this.screen.material.dispose();
  }
}

// --- Rommet ---

// De største monstrene er over to meter høye og brede, så her er det rom til å gå rundt og slå med armene.
const [SIDE, DOOR] = [(WARDROBE.x[1] - WARDROBE.x[0]) / 2, (WARDROBE.door.x[1] - WARDROBE.door.x[0]) / 2]; // fra midten til veggen og til kanten av åpningen
const DEEP = WARDROBE.z[1] - WARDROBE.z[0]; // fra bakveggen til åpningen
const GLASS = { wide: 2.4, high: 2.4, low: 0.08 }; // speilet. De høyeste ser ut av øyne som er 2,2 meter oppe, så det går nesten til taket
const SMALL = { wide: 1.4, high: 2.4, low: 0.08 }; // og det i det trange rommet bak speilet i lobbyen
const ASIDE = 2.55;            // så langt fra midten av bakveggen henger tavlene, på hver sin side av speilet
const ALONG = 2.7;             // og så langt fra den er hattene og kostymene, på hver sin sidevegg
const DOLLS = [[-3, 5.1], [3, 5.1], [3.1, 1.5]]; // dukkene du kan prøve evnene på

// Et tungt forheng som er trukket til side. Foldene er mørke innerst.
function drape(x, z, wide, high, tone) {
  const g = new THREE.PlaneGeometry(wide, high, 40, 10);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [at.getX(i) / wide + 0.5, at.getY(i) / high + 0.5];
    const tied = 1 - 0.42 * Math.exp(-(((v - 0.42) / 0.16) ** 2)); // snoren holder det sammen
    const edge = Math.sign(x); // siden mot veggen står fast
    at.setXYZ(i, x + edge * wide * (0.5 - (edge > 0 ? 1 - u : u) * tied), v * high, z + 0.055 * tied * Math.sin(u * 34 + 0.7 * Math.sin(v * 4)));
  }
  g.computeVertexNormals();
  const dark = new THREE.Color(tone).multiplyScalar(0.45);
  const lit = new THREE.Color(tone);
  return colour(g, (px, py, pz) => dark.clone().lerp(lit, THREE.MathUtils.clamp(0.5 + (pz - z) * 9, 0, 1)), 0.05, VELVET);
}

// Stativet med kostymer, langs veggen. Hvert plagg er en myk form på en henger.
function rail(x, z) {
  const brass = '#e3bd6a';
  const parts = [box(0.03, 1.36, 0.03, x, 0.68, z - 0.72, brass), box(0.03, 1.36, 0.03, x, 0.68, z + 0.72, brass), box(0.03, 0.03, 1.5, x, 1.36, z, brass)];
  for (const m of [-0.72, 0.72]) parts.push(box(0.44, 0.03, 0.05, x, 0.015, z + m, brass));
  ['#5aa2ec', '#f0c65a', '#b46ac4', '#7d848c', '#e0594f', '#6cb87c'].forEach((tone, i) => {
    const [along, long] = [z - 0.55 + i * 0.22, 0.62 + 0.13 * ((i * 7) % 3)];
    // Skuldre, liv og et skjørt som faller i folder, og to ermer ned langs siden.
    const outline = [[0.035, 0.05], [0.1, 0.02], [0.155, -0.02], [0.165, -0.08], [0.14, -0.2], [0.132, -0.275], [0.14, -0.28], [0.14, -0.31], [0.134, -0.315], [0.165, -0.3 - (long - 0.3) * 0.5], [0.2, -long]].map(([w, y]) => new THREE.Vector2(w, y));
    const g = new THREE.LatheGeometry(outline, 48);
    const at = g.attributes.position;
    for (let k = 0; k < at.count; k++) { const [px, py, pz] = [at.getX(k), at.getY(k), at.getZ(k)]; const f = 1 + 0.13 * Math.max(0, (-0.22 - py) / (long - 0.22)) * Math.sin(Math.atan2(pz, px) * 6 + i * 2); at.setXYZ(k, px * f, py, pz * f); }
    g.computeVertexNormals();
    parts.push(colour(g.scale(1, 1, 0.42).translate(x, 1.26, along), (_, py) => (Math.abs(py - 0.965) < 0.018 ? '#2a1d18' : tone), 0.08, CLOTH));
    for (const m of [-1, 1]) parts.push(colour(new THREE.CapsuleGeometry(0.036, 0.26, 4, 12).scale(1, 1, 0.8).rotateZ(m * 0.34).translate(x + m * 0.205, 1.08, along), tone, 0.08, CLOTH));
    parts.push(box(0.012, 0.09, 0.012, x, 1.33, along, '#b9bec0'));
  });
  return parts;
}

// En prøvedukke på stativ. Slår du den eller treffer den med en evne, velter den, og så reiser den seg igjen.
const FALLEN = 1.45;           // så mye heller den når den ligger, i radianer
const LIES = 1.6;              // sekunder
const SWIPE = 1.6;             // så fort må hånden komme, i meter i sekundet
let doll = null;
const dollShape = () => doll ??= mergeGeometries([
  colour(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 20).translate(0, 0.025, 0), '#8a5a30', 0.06, WOOD), box(0.05, 0.5, 0.05, 0, 0.28, 0, '#8a5a30'),
  colour(new THREE.LatheGeometry([[0.02, 0.5], [0.15, 0.52], [0.13, 0.68], [0.19, 0.9], [0.17, 1.0], [0.05, 1.05], [0.05, 1.12]].map(([w, y]) => new THREE.Vector2(w, y)), 28).scale(1, 1, 0.72), (x, y) => (y > 0.76 && y < 0.8 ? '#a3262a' : '#e6cfa3'), 0.08, CLOTH),
  colour(new THREE.SphereGeometry(0.12, 28, 20).scale(0.9, 1.1, 0.9).translate(0, 1.22, 0), '#e6cfa3', 0.08, CLOTH),
  ...[0.1, 0.065, 0.03].map((r, i) => colour(new THREE.CylinderGeometry(r, r, 0.006, 20).rotateX(Math.PI / 2).translate(0, 0.9, 0.137 + i * 0.004), i % 2 ? '#f4ead2' : '#d8413a', 0.05, CLOTH)), // blinken på brystet
  // Sømmen midt foran, og knappene på hodet.
  ...Array.from({ length: 9 }, (_, i) => colour(new THREE.BoxGeometry(0.022, 0.005, 0.004).rotateZ(0.3).translate(0, 1.11 + i * 0.026, 0.1 - 0.006 * Math.abs(i - 4) ** 1.35 + 0.004), '#6b4a34', 0, CLOTH)),
]);

class Doll {
  constructor(game, group, [x, z]) {
    Object.assign(this, { game, lean: new Spring(30, 3.2), down: 0, last: {}, prods: true, radius: 0.3, position: new THREE.Vector3(), axis: new THREE.Vector3(1, 0, 0) });
    this.mesh = new THREE.Mesh(dollShape(), roomPaint());
    this.mesh.position.set(x, 0, z);
    this.mesh.rotation.y = Math.atan2(-x, 3 - z);
    this.home = this.mesh.quaternion.clone();
    group.add(this.mesh);
  }

  // force er hvor hardt den ble truffet, og away veien den skal falle. Uten er det bort fra deg.
  hit(force = 1, away = null) {
    const { game, mesh } = this;
    const push = (away ?? this.position.clone().sub(game.head)).clone().setY(0).normalize().applyQuaternion(mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    this.axis.set(push.z, 0, -push.x);
    this.lean.speed += 2.2 + force * 1.6;
    if (force > 1.5 && this.down <= 0) this.down = LIES;
    game.sound?.from('kroppsfall', this.position.toArray(), { level: 0.8, reach: 5 });
  }

  update(delta) {
    const { game, mesh, lean } = this;
    this.down -= delta;
    mesh.quaternion.setFromAxisAngle(this.axis, Math.min(FALLEN, Math.max(-0.5, lean.step(delta, this.down > 0 ? FALLEN : 0)))).multiply(this.home);
    if (lean.at > FALLEN) Object.assign(lean, { at: FALLEN, speed: -0.25 * lean.speed });
    mesh.getWorldPosition(this.position).y += 0.9;
    for (const [side, h] of Object.entries(game.inVR ? game.hands() : {})) {
      const was = this.last[side];
      this.last[side] = h.position.clone();
      if (!was || delta <= 0 || this.down > 0 || h.position.distanceTo(this.position) > 0.36) continue;
      const speed = was.distanceTo(h.position) / delta;
      if (speed > SWIPE && lean.speed < 2) { this.hit(speed > 3 ? 2 : 0.6); game.shudder?.(0.7, 70, side); }
    }
  }
}

export class Wardrobe {
  // group er bakveggen: x er bortover den, og z er ut mot åpningen. Gulv, vegger, tak og lampe er laget fra før.
  // side er hvor langt det er fra midten til veggene. I det trange rommet henger tavlene på sideveggene, along fra bakveggen.
  // free er rommet bak speilet. Der er det bare tavlene med bryteren, og speilet.
  constructor(game, group, { side = SIDE, along = 2, free = false } = {}) {
    Object.assign(this, { game, group, free, eye: new THREE.Vector3() });
    const glass = free ? SMALL : GLASS;
    this.mirror = new Mirror(group, { ...glass, out: 0.1, whole: DEEP + 2, aside: side + 0.4 });
    group.add(this.mirror.mesh);
    const spot = (x, z, turn) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = turn;
      group.add(g);
      return g;
    };
    const [left, right] = free ? [spot(-side, along, Math.PI / 2), spot(side, along, -Math.PI / 2)] : [spot(-ASIDE, 0, 0), spot(ASIDE, 0, 0)];
    this.walls = [new FigureWall(game, left, free ? 'good' : 'pals', { free, framed: false }), new FigureWall(game, right, 'bad', { free, framed: false })];
    const parts = this.walls.map(({ border, root }) => {
      root.updateMatrix();
      for (const g of [...border.frame, ...border.lamps]) g.applyMatrix4(root.matrix);
      return border;
    });
    parts.push(bulbs(glass.wide, glass.high, glass.low, '#d9975a', '#ffd9a0', 0.08));
    if (!free) {
      this.hatPlace = spot(-side, ALONG, Math.PI / 2); // hattene, se HatWall
      parts.push({ frame: [
        ...rail(SIDE - 0.42, ALONG),
        drape(-DOOR + 0.31, DEEP - 0.08, 0.62, 2.5, '#e0474a'), drape(DOOR - 0.31, DEEP - 0.08, 0.62, 2.5, '#e0474a'),
        box(2 * DOOR, 0.05, 0.05, 0, 2.52, DEEP - 0.08, '#e8bf66'),
        ...[-1, 1].map((m) => box(0.38, 0.05, 0.14, m * (DOOR - 0.19), 1.05, DEEP - 0.08, '#ffd070')), // snorene rundt forhenget
      ] });
    }
    this.made = still(group, parts);
    this.dolls = free ? [] : DOLLS.map((at) => new Doll(game, group, at));
    if (!free) this.makeSign();
  }

  // Skiltet over åpningen, med pærer rundt.
  makeSign() {
    const [w, h] = [1.5, 0.3];
    const canvas = Object.assign(document.createElement('canvas'), { width: 750, height: 150 });
    const pen = canvas.getContext('2d');
    board.backdrop(pen, 750, 150, '#ff7ab8');
    board.headline(pen, 'WARDROBE', 375, 80, 116, '#ff7ab8');
    this.name = new THREE.CanvasTexture(canvas);
    this.name.colorSpace = THREE.SRGBColorSpace;
    this.name.anisotropy = 4;
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.name }));
    this.sign.position.set(0, 2.3, DEEP + 0.08);
    const back = box(w + 0.1, h + 0.1, 0.05, 0, 2.3, DEEP + 0.045, '#d9975a');
    this.made.push(...still(this.group, [{ frame: [back] }]), this.sign);
    this.group.add(this.sign);
  }

  // Kan du se inn hit der du står? Fra stua ser du bare gjennom åpningen til hallen.
  get seen() {
    const { x, z } = this.group.worldToLocal(this.eye.copy(this.game.head));
    const { back, door: { x: [, far], z: front } } = WARDROBE;
    const [ex, ez] = [x + back.x, z + back.z];
    if (ex >= OPENING.x) return true;
    if (ez > 12) return false; // fra den andre enden av stua er den bare en mørk stripe
    return ez + (front - ez) * (OPENING.x - ex) / (far - ex) > OPENING.z[0];
  }

  // Er du inne i garderoben? Der kan du prøve alle du har møtt, se figurer.js.
  get inside() {
    const { x, z } = this.group.worldToLocal(this.eye.copy(this.game.head));
    return Math.abs(x) < SIDE && z > 0 && z < DEEP;
  }

  update(delta) {
    if (!this.free) this.group.visible = this.seen; // rommet bak speilet skjules av lobbyen
    if (!this.group.visible) return;
    for (const wall of this.walls) wall.update();
    for (const d of this.dolls) {
      d.update(delta);
      if (!this.game.targets.includes(d)) this.game.targets.push(d); // lista tømmes når spillet begynner på nytt
    }
  }

  dispose() {
    for (const wall of this.walls) wall.dispose();
    this.game.targets = this.game.targets.filter((t) => !this.dolls.includes(t));
    this.mirror.dispose();
    this.name?.dispose();
    for (const mesh of this.made) mesh.geometry.dispose();
  }
}
