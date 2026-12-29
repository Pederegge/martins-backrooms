// Butikken i lobbyen: en scene der apene står på rekke, hver med sin ting på. Du blar mellom dem, og den i midten står rett foran deg.
// Pulten foran sier hva det er og hva det koster. Tavla til høyre er hyllene, og viser hva mer som hører til det du ser på.
// Hva som selges, står i varer.js, og hva du har og eier, i oppgaver.js. Oppgavene som gir poeng, henger på poengtavla, se poengkort.js.
import { BUILDING } from './bygging.js';
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { paint } from './formfarge.js';
import { HandTrail } from './haandspor.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { LEVELS } from './nivaaer.js';
import { buy, owns, points, priceOf, putOn, stamp, worn } from './oppgaver.js';
import { live, wear } from './pynt-paa.js';
import { SIX } from '../monstre/figur.js';
import { ICE, METAL, SUN, bar, glass, halo, framed, lights, tinted } from './lysramme.js';
import { icons, tileOf } from './regnskap.js';
import { DIM, ON, write } from './teknikk.js';
import { WORLDS } from './skjult.js';
import { GOODS, PACKS, goodOf, partsIn } from './varer.js';

const GOLD = '#ffc94d';
const DOTS = 640;                       // punkter per meter
export const WIDTH = 3.9;               // så mye av veggen butikken tar
export const STAGE = { x: -0.55, wide: 2.75, deep: 1.05, high: 0.22 };
const DESK = { x: STAGE.x, y: 0.32, z: 1.22, wide: 1.5, high: 0.3, tilt: -0.72 }; // pulten. y og z er midten av plata
const BOARD = { x: 1.42, low: 0.23, wide: 1.0, high: 1.32, out: 0.13 };
// Plassene på scenen: hvor langt til siden, hvor langt ut fra veggen, og hvor stor apen er. Den første er den i midten.
const SPOTS = [{ side: 0, out: 0.62, size: 1.05 }, { side: 0.92, out: 0.42, size: 0.8 }, { side: 1.16, out: 0.24, size: 0.01 }];
const APES = 4;                         // tre på scenen, og en på vei ut
const DISC = { r: 0.33, high: 0.07 };   // platen den i midten står på
const LAMP = 1.62;                      // høyden på lampene
const ROWS = [['suit', 'COSTUMES'], ['hat', 'HATS'], ['face', 'FACES'], ['hands', 'HANDS'], ['buddy', 'BUDDIES'], ['trail', 'TRAILS'], ['blade', 'SWORDS'], ['medal', 'MEDALS']];
const ONE = { suit: 'COSTUME', hat: 'HAT', trail: 'TRAIL', blade: 'SWORD', build: 'BUILDING' };
const SETS = ['suit', 'hat', 'trail', 'blade', ...(BUILDING ? ['build'] : [])];
const NEAR = 1.9;                       // så nær må du stå for å trykke
const SEEN = 6;                         // og så nær for at noe tegnes på nytt eller rører seg

const V = (...a) => new THREE.Vector3(...a);
const list = (slot) => GOODS.filter((g) => g.slot === slot).sort((a, b) => (a.chest ? 1 : a.level ? 2 : 0) - (b.chest ? 1 : b.level ? 2 : 0)); // det som ikke kan kjøpes, står sist
const placeOf = (good) => WORLDS[good.chest];
// En liten skattekiste, i stedet for bildet av det som ligger i en av dem. Den er åpen når du har tatt skatten.
function chest(pen, x, y, r, open) {
  const part = (colour, ...box) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(...box); pen.fill(); };
  const lift = open ? r * 0.5 : 0;
  part('#8a2f1c', x - r, y, 2 * r, r * 0.9, 5);
  part('#a03a22', x - r, y - r * 0.75 - lift, 2 * r, r * 0.7, [r * 0.5, r * 0.5, 4, 4]);
  if (open) part('#ffd65c', x - r * 0.85, y - r * 0.42, 1.7 * r, r * 0.42, 6);
  for (const s of [-0.72, 0.52]) { part(GOLD, x + s * r, y, r * 0.2, r * 0.9, 2); part(GOLD, x + s * r, y - r * 0.75 - lift, r * 0.2, r * 0.7, 2); }
  part(GOLD, x - r * 0.17, y - r * 0.2 - lift, r * 0.34, r * 0.42, 4);
}
// Medaljen på hylla. Den du ikke har, er grå.
function medal(pen, tint, x, y, size, mine) {
  const r = size * 0.24;
  pen.save();
  if (!mine) pen.globalAlpha = 0.45;
  pen.strokeStyle = mine ? tint : '#6b7f8a';
  pen.lineWidth = size * 0.12;
  pen.beginPath(); pen.moveTo(x - size * 0.26, y - size * 0.42); pen.lineTo(x, y + size * 0.08); pen.lineTo(x + size * 0.26, y - size * 0.42); pen.stroke();
  pen.fillStyle = mine ? GOLD : '#8fa1ab';
  pen.beginPath(); pen.arc(x, y + size * 0.18, r, 0, 7); pen.fill();
  pen.fillStyle = mine ? '#fff0b8' : '#c3cdd3';
  pen.beginPath();
  for (let i = 0; i < 10; i++) { const [a, k] = [(i * Math.PI) / 5, (i % 2 ? 0.34 : 0.72) * r]; pen.lineTo(x + k * Math.sin(a), y + size * 0.18 - k * Math.cos(a)); }
  pen.fill();
  pen.restore();
}
const canvasOf = (wide, high) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(wide * DOTS), height: Math.round(high * DOTS) });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { pen: canvas.getContext('2d'), map };
};

// Scenen, søylene, taket og pulten er mørkt metall i én form. Det er apene og lyslistene som lyser.
function furniture() {
  const parts = [];
  const add = (g, colour = METAL, soft = 0.05) => parts.push(paint(g, colour, soft));
  const box = (w, h, d, x, y, z, colour) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
  const { x, wide, high } = STAGE;
  const lay = (h, size = 1) => new THREE.ExtrudeGeometry(stageShape(), { depth: h, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).scale(size, 1, size);
  add(lay(high - 0.09, 0.985).translate(x, 0, 0));
  add(lay(0.045, 1.015).translate(x, high - 0.045, 0), '#26313b');
  add(new THREE.CylinderGeometry(DISC.r, DISC.r + 0.02, DISC.high - 0.004, 48).translate(x, high + DISC.high / 2, SPOTS[0].out), '#26313b');
  for (const s of [-1, 1]) box(0.12, 1.86, 0.2, x + s * (wide / 2 + 0.05), 0.93, 0.12);
  // Taket, med stangen lampene henger i.
  box(wide + 0.3, 0.09, 0.66, x, 1.9, 0.35);
  box(wide, 0.03, 0.03, x, LAMP + 0.12, 0.56, '#26313b');
  for (const { at, lean, top } of LAMPS) add(new THREE.CylinderGeometry(top * 0.8, top + 0.012, 0.15, 24).rotateZ(lean).translate(x + at, LAMP + 0.06, 0.56), '#0c1014');
  // Pulten står på ett bein, så scenen synes under den.
  const lean = (g) => g.rotateX(DESK.tilt).translate(DESK.x, DESK.y, DESK.z);
  add(lean(new THREE.BoxGeometry(DESK.wide + 0.08, DESK.high + 0.08, 0.04).translate(0, 0, -0.024)));
  add(new THREE.CylinderGeometry(0.035, 0.05, DESK.y - 0.03, 18).translate(DESK.x, (DESK.y - 0.03) / 2, DESK.z - 0.03));
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.025, 32).translate(DESK.x, 0.013, DESK.z - 0.03));
  return new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), roomPaint());
}

// Scenen sett ovenfra, rund foran.
function stageShape() {
  const { wide, deep } = STAGE;
  const floor = new THREE.Shape();
  floor.moveTo(-wide / 2, 0);
  floor.lineTo(wide / 2, 0);
  floor.lineTo(wide / 2, -deep * 0.55);
  floor.quadraticCurveTo(wide / 2, -deep, 0, -deep);
  floor.quadraticCurveTo(-wide / 2, -deep, -wide / 2, -deep * 0.55);
  return floor;
}

// Lampene: hvor de henger, hvor mye de heller, og fargen og bredden på kjeglen. Den varme i midten er den sterke.
const LAMPS = [
  { at: 0, lean: 0, top: 0.13, wide: 0.66, tint: [1.0, 0.78, 0.44] },
  { at: -1.02, lean: 0.07, top: 0.05, wide: 0.3, tint: [0.16, 0.3, 0.5] },
  { at: 1.02, lean: -0.07, top: 0.05, wide: 0.3, tint: [0.16, 0.3, 0.5] },
];

// Lysveggen bak, gulvet, lyslistene, lyskjeglene og skyggene. Lyset er malt på, så det koster ikke noe å regne ut.
class Scene {
  constructor(parent) {
    const { x, wide, deep, high } = STAGE;
    const root = this.root = new THREE.Group();
    root.position.set(x, 0, 0);
    parent.add(root);
    const tall = LAMP + 0.24 - high;
    this.back = this.painted(wide, tall, 320, (pen, w, h) => {
      pen.fillStyle = '#070912';
      pen.fillRect(0, 0, w, h);
      const [cx, cy] = [w / 2, h * 0.62];
      const glow = pen.createRadialGradient(cx, cy, 0, cx, cy, h * 0.78);
      for (const [t, c] of [[0, '#4f86a8'], [0.3, '#2c5679'], [0.62, '#142a47'], [1, 'rgba(7, 9, 18, 0)']]) glow.addColorStop(t, c);
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, h);
      // Sekskantene er som i kraftfeltet, og lyser mest bak den i midten.
      const r = 30;
      for (let row = 0; row * r * 1.5 < h + r; row++) for (let i = -1; i * r * Math.sqrt(3) < w + r; i++) {
        const [px, py] = [(i + (row % 2) / 2) * r * Math.sqrt(3), row * r * 1.5];
        const near = Math.max(0, 1 - Math.hypot(px - cx, (py - cy) * 1.15) / (h * 0.95));
        const flick = 0.5 + 0.5 * Math.sin(i * 12.9 + row * 78.2);
        pen.beginPath();
        for (let k = 0; k < 6; k++) pen.lineTo(px + (r - 2.5) * Math.sin((k * Math.PI) / 3), py + (r - 2.5) * Math.cos((k * Math.PI) / 3));
        pen.closePath();
        pen.fillStyle = `rgba(90, 210, 255, ${0.16 * near * near * flick})`;
        pen.fill();
        pen.strokeStyle = `rgba(120, 230, 255, ${0.05 + 0.3 * near * near})`;
        pen.lineWidth = 1.6;
        pen.stroke();
      }
    });
    this.back.mesh.position.set(0, high + tall / 2, 0.12);
    // Gulvet: mørke plater, en varm sirkel under lampen i midten, og en blå på hver side.
    this.floor = this.painted(wide, deep, 320, (pen, w, h) => {
      pen.fillStyle = '#1d2a35';
      pen.fillRect(0, 0, w, h);
      const n = 14;
      for (let i = 0; i < n; i++) for (let j = 0; j * w < n * h; j++) {
        pen.fillStyle = (i + j) % 2 ? '#0c1218' : '#0f171e';
        pen.fillRect((i * w) / n + 1, (j * w) / n + 1, w / n - 2, w / n - 2);
      }
      pen.globalCompositeOperation = 'lighter';
      for (const [side, out, r, c] of [[0, SPOTS[0].out, 0.62, '255, 190, 96'], [-SPOTS[1].side, SPOTS[1].out, 0.4, '60, 110, 190'], [SPOTS[1].side, SPOTS[1].out, 0.4, '60, 110, 190']]) {
        const [px, py] = [w / 2 + (side / wide) * w, (out / deep) * h];
        const pool = pen.createRadialGradient(px, py, 0, px, py, (r / wide) * w);
        for (const [t, a] of [[0, 0.62], [0.62, 0.5], [0.76, 0.16], [1, 0]]) pool.addColorStop(t, `rgba(${c}, ${side ? a * 0.55 : a})`);
        pen.fillStyle = pool;
        pen.fillRect(0, 0, w, h);
      }
    }, new THREE.ShapeGeometry(stageShape(), 28));
    this.floor.mesh.rotation.x = -Math.PI / 2;
    this.floor.mesh.position.y = high + 0.003;
    root.add(this.back.mesh, this.floor.mesh, this.strips(), halo(wide + 0.3, 1.94, ICE, 0.6, 0.7).translateY(0.97));
    this.beams = this.cones();
    root.add(this.beams);
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vAt; void main() { float a = max(1.0 - length(vAt), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.9 * smoothstep(0.0, 0.75, a)); }',
    }), 2 * APES);
    this.shadows.frustumCulled = false;
    root.add(this.shadows);
  }

  painted(wide, high, dots, picture, g = new THREE.PlaneGeometry(wide, high)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(wide * dots), height: Math.round(high * dots) });
    picture(canvas.getContext('2d'), canvas.width, canvas.height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const { position: at, uv } = g.attributes;
    if (g.type === 'ShapeGeometry') for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / wide + 0.5, 1 + at.getY(i) / high);
    return { map, mesh: new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map })) };
  }

  // Lyslistene: rundt scenekanten, opp langs søylene, under taket, rundt pulten og platen i midten, og glasset i lampene.
  strips() {
    const { wide, high } = STAGE;
    const parts = [tinted(new THREE.ExtrudeGeometry(stageShape(), { depth: 0.022, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(0, high - 0.075, 0), ICE)];
    for (const s of [-1, 1]) {
      const x = s * (wide / 2 + 0.05);
      parts.push(bar(0.016, 1.5, 0.012, x, high + 0.78, 0.223, ICE), bar(0.012, 1.5, 0.012, x - s * 0.063, high + 0.78, 0.16, '#2a7f96'));
    }
    parts.push(bar(wide + 0.3, 0.018, 0.012, 0, 1.9, 0.683, ICE), bar(wide + 0.1, 0.01, 0.05, 0, 1.853, 0.6, '#dff8ff'));
    const lean = (g) => g.rotateX(DESK.tilt).translate(DESK.x - STAGE.x, DESK.y, DESK.z);
    for (const s of [-1, 1]) {
      parts.push(lean(bar(DESK.wide + 0.05, 0.009, 0.01, 0, s * (DESK.high / 2 + 0.02), 0, SUN)), lean(bar(0.009, DESK.high + 0.05, 0.01, s * (DESK.wide / 2 + 0.02), 0, 0, SUN)));
    }
    for (const { at, lean: turn, top, tint } of LAMPS) {
      const most = Math.max(...tint);
      parts.push(tinted(new THREE.CircleGeometry(top, 24).rotateX(Math.PI / 2).translate(0, -0.076, 0).rotateZ(turn).translate(at, LAMP + 0.06, 0.56), new THREE.Color().setRGB(...tint.map((c) => 0.35 + (0.65 * c) / most))));
    }
    const disc = (g, y, colour) => parts.push(tinted(g.rotateX(-Math.PI / 2).translate(0, high + DISC.high + y, SPOTS[0].out), colour));
    disc(new THREE.RingGeometry(DISC.r - 0.026, DISC.r - 0.008, 64), 0.002, '#ffe2a0');
    disc(new THREE.CircleGeometry(DISC.r - 0.026, 48), 0.001, '#6b5233');
    return lights(parts);
  }

  // Bare den bakerste halvdelen av lyskjeglene tegnes, ellers ville apene skjært gjennom lyset. De er er sterkest midt på og borte i kantene, med støv som driver sakte.
  cones() {
    const parts = LAMPS.map(({ at, lean, top, wide, tint }) => {
      const long = LAMP - STAGE.high - 0.02;
      const g = new THREE.CylinderGeometry(top, wide, long, 40, 1, true).translate(0, -long / 2, 0).rotateX(0.1).rotateZ(-lean).translate(at, LAMP - 0.01, 0.56);
      g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tint).flat(), 3));
      return g;
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 1 }, uTime: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 tint; varying vec3 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vAt; varying float vDown;
        void main() { vTint = tint; vAt = position; vDown = 1.0 - uv.y; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vView = at.xyz; gl_Position = projectionMatrix * at; }`,
      fragmentShader: `uniform float uPower; uniform float uTime; varying vec3 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vAt; varying float vDown;
        void main() {
          float round_ = abs(dot(normalize(vN), normalize(vView)));
          float dust = 0.88 + 0.12 * sin(vAt.x * 19.0 + uTime * 0.5) * sin(vAt.y * 11.0 - uTime * 0.7);
          float down = mix(1.0, 0.16, smoothstep(0.0, 0.95, vDown)) * smoothstep(1.0, 0.8, vDown);
          gl_FragColor = vec4(vTint * (round_ * round_ * down * dust * uPower), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  light(power, time) {
    this.beams.material.uniforms.uPower.value = power;
    this.beams.material.uniforms.uTime.value = time;
    this.back.mesh.material.color.setScalar(0.35 + 0.65 * power);
    this.floor.mesh.material.color.setScalar(0.35 + 0.65 * power);
  }

  // En tett skygge under føttene og en lang bakover, bort fra lampen.
  shade(apes) {
    let n = 0;
    const m = new THREE.Matrix4();
    for (const { x, y, z, size, lit, away } of apes) {
      const lean = THREE.MathUtils.clamp(away, -1, 1) * 0.16;
      m.makeScale(0.27 * size, 1, 0.21 * size).setPosition(x, y + 0.004, z + 0.02);
      this.shadows.setMatrixAt(n++, m);
      if (lit > 0.9) continue;
      m.makeScale(0.42 * size, 1, 0.24 * size).setPosition(x + lean, STAGE.high + 0.005, z - 0.06);
      this.shadows.setMatrixAt(n++, m);
    }
    this.shadows.count = n;
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.back.map.dispose();
    this.floor.map.dispose();
    this.shadows.dispose();
  }
}

export class Shop {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, row: 'suit', at: {}, drawn: '', party: 0, spin: 0, turn: 0, beat: 0, power: 0, extra: null, dolls: [] });
    for (const [slot] of ROWS) this.at[slot] = this.start(slot);
    parent.updateWorldMatrix(true, false);
    parent.add(furniture());
    this.scene = new Scene(parent);
    this.desk = new THREE.Group();
    this.desk.position.set(DESK.x, DESK.y, DESK.z);
    this.desk.rotation.x = DESK.tilt;
    parent.add(this.desk);
    this.plate = this.face(this.desk, DESK.wide, DESK.high, V(0, 0, 0));
    const frame = framed(BOARD.wide, BOARD.high, BOARD.out, ICE);
    frame.position.set(BOARD.x, BOARD.low + BOARD.high / 2, 0);
    parent.add(frame);
    this.board = this.face(parent, BOARD.wide, BOARD.high, V(BOARD.x, BOARD.low + BOARD.high / 2, BOARD.out));
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.034, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: ON }));
    const place = V(0.42, 0, 0.017);
    knob.position.copy(place);
    this.desk.add(knob);
    this.act = { kind: 'act', mesh: knob, material: knob.material, place, half: [0.13, 0.1], mid: [-0.07, 0], down: 0, wall: true };
    // Alt er i én liste, så den nærmeste får trykket. Resten av knappene er usynlige og ligger foran det som er tegnet.
    this.buttons = new Buttons(game, [this.act,
      ...[-1, 1].map((step) => this.spot(this.desk, 'step', step, [step * 0.645, 0, 0.02], [0.085, 0.13])),
      ...ROWS.map((_, i) => this.spot(parent, 'row', i, [...this.rowAt(i), BOARD.out + 0.02], [0.232, 0.052])),
      ...[...SETS, 'pack'].map((_, i) => this.spot(parent, 'set', i, [...this.setAt(i), BOARD.out + 0.02], [0.15, 0.135])),
      ...Array.from({ length: 10 }, (_, i) => this.spot(parent, 'tile', i, [...this.tileAt(i), BOARD.out + 0.02], [0.092, 0.13])),
    ], 0.1, false);
    // Byggedelene kan ikke tas på. De vises på et skilt der den midterste apen ellers står.
    this.card = this.face(parent, 0.92, 0.92, V(STAGE.x, STAGE.high + DISC.high + 0.49, 0.62));
    this.card.mesh.visible = false;
    this.pictures = icons();
    for (const sheet of [this.pictures.shelf, this.pictures.packs]) sheet.onload = () => { this.drawn = ''; };
    this.draw();
    this.people = new THREE.Group();
    game.world.group.add(this.people);
    this.trail = new HandTrail(this.people);
    this.dress().catch((error) => console.error(error));
  }

  // Det du har på, eller det dyreste du har råd til. Ellers den første.
  start(slot) {
    const goods = list(slot);
    const on = goods.findIndex((g) => worn()[slot] === g.id);
    if (on >= 0) return on;
    const can = goods.map((g, i) => [g.price && !owns(g.id) && g.price <= points() ? g.price : 0, i]).sort((a, b) => b[0] - a[0])[0];
    return can?.[0] ? can[1] : Math.min(2, goods.length - 1);
  }

  face(parent, wide, high, place) {
    const d = canvasOf(wide, high);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map: d.map }));
    mesh.position.copy(place);
    parent.add(mesh);
    return { ...d, mesh };
  }

  // half er halve bredden og høyden på det som er tegnet.
  spot(parent, kind, i, place, half) {
    const mesh = new THREE.Object3D();
    mesh.position.set(...place);
    parent.add(mesh);
    return { kind, i, mesh, place: mesh.position.clone(), half, down: 0, wall: true };
  }

  // Hyllene i to rader øverst på tavla. Under dem er det som hører sammen, eller alt på hylla.
  rowAt(i) { return [BOARD.x + (i % 2 ? 0.242 : -0.242), BOARD.low + BOARD.high - 0.23 - Math.floor(i / 2) * 0.115]; }
  setAt(i) { return [BOARD.x + (i % 3 - 1) * 0.317, BOARD.low + 0.43 - Math.floor(i / 3) * 0.287]; }
  tileAt(i) { return [BOARD.x + (i % 5 - 2) * 0.191, BOARD.low + 0.43 - Math.floor(i / 5) * 0.287]; }

  // Pulten, når du står ved den. Teksten i spillet stiller seg et annet sted, se plass.js.
  get sight() { return this.close ? [this.desk.getWorldPosition(new THREE.Vector3()), DESK.wide / 2, 0.16] : null; }

  get goods() { return list(this.row); }
  // Det du ser på: apen i midten, eller noe som ikke kan tas på, som byggedelene og hele pakken.
  get pick() { return this.extra ?? this.goods[this.at[this.row]]; }
  // Pakken det hører til, om noen.
  get pack() { const { pick } = this; return pick.slot === 'pack' ? pick : pick.pack ? goodOf(pick.pack) : null; }

  // Apene på scenen er den samme som du har valgt å være.
  async dress() {
    const ape = this.ape = chosenApe();
    const file = await loadApes(ape);
    if (this.gone || this.ape !== ape) return;
    for (const d of this.dolls) d.ape.dispose();
    const out = V(0, 0, 1).transformDirection(this.root.matrixWorld);
    this.facing = Math.atan2(out.x, out.z);
    this.dolls = Array.from({ length: APES }, () => {
      const doll = new Chimp(file, this.game.world.light, this.people, { x: 0, z: 0, heading: this.facing, legs: true, whole: true });
      return { ape: doll, i: null, along: 0, wore: null };
    });
    this.lined = null;
    this.fill(true);
    this.game.cold = true;
  }

  // Deler ut tingene på apene. De som er synlige fra før, beholder sin og glir til den nye plassen eller ut av lyset.
  fill(jump = false) {
    const { goods, dolls } = this;
    const mid = this.at[this.row];
    if (jump) for (const d of dolls) d.i = null;
    for (const i of [mid, mid - 1, mid + 1]) {
      if (!goods[i] || dolls.some((d) => d.i === i)) continue;
      const d = dolls.find((o) => o.i === null) ?? dolls.reduce((a, b) => (Math.abs(b.i - mid) > Math.abs(a.i - mid) ? b : a));
      d.i = i;
      d.along = jump ? i - mid : Math.sign(i - mid) * 2;
    }
    for (const d of dolls) {
      d.ape.root.visible = d.i !== null;
      const good = goods[d.i];
      if (!good || d.wore === good.id) continue;
      d.wore = good.id;
      wear(d.ape, { [good.slot]: good.id }, { head: true, armed: true });
      this.game.cold = true;
    }
  }

  update(delta) {
    const { game } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(eye.x - THREE.MathUtils.clamp(eye.x, -WIDTH / 2, WIDTH / 2), eye.z);
    // Apene er det tyngste her, så de tegnes bare når du ser mot dem, og streken rundt dem bare når du er nær nok til å se den.
    const to = this.root.localToWorld(V(STAGE.x, 0.8, 0.4)).sub(game.head);
    const away = to.length();
    this.people.visible = far < 9 && (away < 2.2 || to.dot(game.camera.getWorldDirection(this.ahead ??= V())) > 0.3 * away);
    const near = far < 2.6;
    if (near !== this.lined) for (const d of this.dolls) for (const m of d.ape.figure.meshes) if (m.name.endsWith(' strek')) m.visible = near && d.ape.figure.root.getObjectByName(m.name.slice(0, -6))?.visible !== false;
    this.lined = this.dolls.length ? near : null;
    this.close = eye.z > 0 && far < NEAR;
    if (far > SEEN) return;
    if (this.ape !== chosenApe()) this.dress().catch((error) => console.error(error));
    this.party = Math.max(0, this.party - delta);
    this.beat += delta;
    this.dressUp();
    this.show(delta, far);
    const { buttons, act, pick } = this;
    for (const b of buttons.list) b.off = !this.works(b);
    if (this.close) this.touch(buttons.list[buttons.read()]); else buttons.far();
    buttons.spring(delta);
    const mine = owns(pick.id);
    const afford = !mine && pick.price && points() >= priceOf(pick.id);
    act.material.color.set(afford ? GOLD : ON).multiplyScalar(Math.min(1, (afford ? 0.85 + 0.15 * Math.sin(this.beat * 4) : mine && this.canWear ? 0.6 : 0.16) + act.down));
    const now = `${stamp()} ${this.row} ${pick.id} ${Object.values(worn())}`;
    if (now !== this.drawn) { this.drawn = now; this.draw(); }
  }

  get canWear() { return !['build', 'pack'].includes(this.pick.slot); }

  // Er det noe der å trykke på nå?
  works({ kind, i }) {
    if (kind === 'step') return Boolean(this.goods[this.at[this.row] + i]);
    if (kind === 'tile') return !this.pack && Boolean(this.goods[i]);
    return kind !== 'set' || Boolean(this.pack);
  }

  // Det apen i midten har på: tingen, eller alt som er i pakken.
  dressUp() {
    const { pick } = this;
    const front = this.dolls.find((d) => d.i === this.at[this.row]);
    if (!front || pick.slot === 'build' || front.wore === pick.id) return;
    front.wore = pick.id;
    const what = pick.slot === 'pack' ? Object.fromEntries(partsIn(pick.id).filter((g) => !['hat', 'build'].includes(g.slot)).map((g) => [g.slot, g.id])) : { [pick.slot]: pick.id };
    wear(front.ape, what, { head: true, armed: true });
    this.game.cold = true;
  }

  // Apene glir på plass. Den i midten ser på deg, og snur seg rundt når den har fått noe nytt.
  show(delta, far) {
    const { game, dolls } = this;
    const mid = this.at[this.row];
    this.turn += delta * 0.6;
    this.spin = Math.max(0, this.spin - delta * 1.1);
    const s = 1 - this.spin;
    this.power += (1 - this.power) * Math.min(1, delta * 3.5);
    this.scene.light(this.power * (0.97 + 0.03 * Math.sin(this.beat * 0.9)), this.beat);
    const dark = [];
    let front = null;
    for (const d of dolls) {
      if (d.i === null) continue;
      const to = d.i - mid;
      d.along += (to - d.along) * Math.min(1, delta * 7);
      if (Math.abs(to) > 1 && Math.abs(d.along) > 1.9) { d.i = null; d.ape.root.visible = false; continue; }
      const k = Math.min(Math.abs(d.along), 1.999);
      const [a, b] = [SPOTS[Math.floor(k)], SPOTS[Math.floor(k) + 1]];
      const mix = (key) => a[key] + (b[key] - a[key]) * (k % 1);
      const place = this.root.localToWorld(V(STAGE.x + Math.sign(d.along) * mix('side'), 0, mix('out')));
      const { ape } = d;
      const main = d.i === mid;
      const lit = THREE.MathUtils.smoothstep(1 - Math.abs(d.along), 0, 0.85);
      ape.root.visible = !(main && this.pick.slot === 'build');
      const cheer = main && this.party > 0;
      const hop = cheer ? 0.09 * Math.abs(Math.sin(this.party * 9)) : 0;
      ape.x = place.x;
      ape.z = place.z;
      ape.root.scale.setScalar(mix('size'));
      const foot = STAGE.high + DISC.high * THREE.MathUtils.smoothstep(lit, 0.25, 0.8);
      ape.ground = foot + hop;
      ape.heading = this.facing - 0.3 * d.along + (main ? 0.42 * Math.sin(this.turn) + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0) : 0);
      let hands = null;
      if (cheer) hands = { L: ape.spot(0.3, 0.95 + hop, 0.12), R: ape.spot(-0.3, 0.95 + hop, 0.12) };
      else if (main && this.row === 'trail') { const w = this.beat * 4.2; hands = { L: ape.spot(0.36 + 0.13 * Math.cos(w), 0.62 + 0.2 * Math.sin(w), 0.2), R: ape.spot(-0.36 - 0.13 * Math.cos(w), 0.62 - 0.2 * Math.sin(w), 0.2) }; }
      // Hendene og sverdet løftes, så de synes over pulten.
      else if (this.row === 'hands') hands = { L: ape.spot(0.3, 0.6, 0.24), R: ape.spot(-0.3, 0.6, 0.24) };
      else if (this.row === 'blade') hands = { R: Object.assign(ape.spot(-0.42, 0.42, 0.3), { way: ape.spot(0, -1, 0.4).sub(ape.spot(0, 0, 0)).normalize() }) }; // slik peker bladet opp
      ape.update(delta, game.head, { look: far < 4 && !(main && this.spin) ? game.head : null, hands, mood: cheer ? 'laugh' : 'happy' });
      this.stageLight(ape, place, lit);
      if (ape.root.visible) dark.push({ x: Math.sign(d.along) * mix('side'), y: foot, z: mix('out'), size: mix('size'), lit, away: d.along });
      live(ape, delta);
      if (main) front = d;
    }
    this.scene.shade(dark);
    this.trail.update(delta, this.row === 'trail' && front ? front.wore : null, front?.ape.figure.bones);
  }

  // Lyset på en ape på scenen: varmt ovenfra på den i midten, blått og svakt på de andre, og en lys kant bakfra på alle.
  stageLight(ape, place, lit) {
    const { uSix, uKey, uKeyAt } = ape.figure.uniforms;
    const out = this.out ??= V(0, 0, 1).transformDirection(this.root.matrixWorld);
    const much = lit * this.power;
    SIX.forEach((n, i) => {
      const front = n[0] * out.x + n[2] * out.z;
      const warm = much * (n[1] > 0 ? 1.15 : n[1] < 0 ? 0.3 : 0.52 + 0.34 * front);
      const cold = (1 - 0.75 * lit) * (n[1] > 0 ? 0.6 : n[1] < 0 ? 0.18 : 0.36 + 0.14 * front);
      uSix.value[i].set(warm + 0.78 * cold, 0.93 * warm + 0.92 * cold, 0.8 * warm + 1.2 * cold);
    });
    uKeyAt.value[0].copy(place).addScaledVector(out, 0.75).setY(LAMP + 0.2);
    uKey.value[0].set(0.34, 0.29, 0.2).multiplyScalar(much);
    uKeyAt.value[1].copy(place).addScaledVector(out, -0.6).setY(1.35);
    uKey.value[1].set(0.75, 1.05, 1.5).multiplyScalar(0.5 + 0.7 * much);
  }

  touch({ kind, i } = {}) {
    if (!kind) return;
    if (kind === 'act') { this.press(); return; }
    this.game.sound.once('knapp');
    if (kind === 'step') this.go(this.row, this.at[this.row] + i);
    else if (kind === 'row') this.go(ROWS[i][0]);
    else if (kind === 'tile') this.go(this.row, i);
    else if (i === SETS.length) this.extra = this.pack;
    else {
      const good = partsIn(this.pack.id).find((g) => g.slot === SETS[i]);
      if (good.slot === 'build') this.extra = good; else this.go(good.slot, list(good.slot).indexOf(good));
    }
  }

  // Til en annen hylle, eller en annen ting på den.
  go(row, i = this.at[row]) {
    const same = row === this.row;
    this.extra = null;
    this.row = row;
    this.at[row] = THREE.MathUtils.clamp(i, 0, this.goods.length - 1);
    this.fill(!same);
    if (!same) [this.spin, this.power] = [1, 0.12]; // lyset går opp på nytt når rekken byttes
  }

  // Den runde knappen: kjøp, eller ta på og av.
  press() {
    const { game, pick } = this;
    this.act.down = 1;
    if (owns(pick.id)) { if (this.canWear) putOn(pick.id, worn()[pick.slot] !== pick.id); game.sound.once('knapp'); return; }
    if (!pick.price) { game.sound.once('knapp'); game.say(pick.cups ? `Win a trophy in ${pick.win}.` : pick.chest ? `Open the treasure chest\nin ${placeOf(pick)}.` : pick.level ? `Reach level ${pick.level} to get it.` : `Find ${pick.book} things for the book.`, 4); return; }
    const short = priceOf(pick.id) - points();
    if (!buy(pick.id)) {
      game.sound.once('knapp');
      game.flat?.('klikk', 0.5);
      game.say(`You need ${short} more points.\nTry a challenge!`, 4);
      return;
    }
    this.party = 2.6;
    this.spin = 1;
    game.sound.once('jubel');
    game.sound.once('sjimp-glad');
    game.shudder?.(0.7, 220);
    game.say(`${pick.name}!\nIt is yours forever.`, 4);
    if (game.sparks && game.spark) for (const y of [0.5, 0.9, 1.2]) game.spark(this.root.localToWorld(V(STAGE.x, y, SPOTS[0].out + 0.15)), 16);
  }

  // --- Tegningene ---

  draw() {
    this.drawPlate();
    this.drawBoard();
    this.card.mesh.visible = this.pick.slot === 'build';
    if (this.card.mesh.visible) this.drawCard();
  }

  // De fire byggedelene i en pakke.
  drawCard() {
    const { pen, map } = this.card;
    const { width: w } = map.image;
    glass(pen, w, w);
    write(pen, 'FOUR PARTS TO BUILD WITH', w / 2, 40, 34, GOLD, { align: 'center', weight: 800 });
    const row = PACKS.indexOf(this.pack);
    if (this.pictures.packs.naturalWidth) for (let i = 0; i < 4; i++) pen.drawImage(this.pictures.packs, (4 + i) * 192, row * 192, 192, 192, 34 + (i % 2) * 264, 68 + Math.floor(i / 2) * 256, 250, 250);
    map.needsUpdate = true;
  }

  // Pulten: pil til hver side, navnet og prisen, og knappen.
  drawPlate() {
    const { pen, map } = this.plate;
    const { width: w, height: h } = map.image;
    const { pick } = this;
    glass(pen, w, h);
    for (const step of [-1, 1]) {
      const [x, y, on] = [w / 2 + step * 0.645 * DOTS, h / 2, this.works({ kind: 'step', i: step })];
      pen.fillStyle = on ? GOLD : '#132a35';
      pen.beginPath(); pen.roundRect(x - 50, y - 78, 100, 156, 22); pen.fill();
      pen.fillStyle = on ? '#1c1206' : '#35505c';
      pen.beginPath(); pen.moveTo(x + step * 28, y); pen.lineTo(x - step * 20, y - 42); pen.lineTo(x - step * 20, y + 42); pen.fill();
    }
    const [mine, price] = [owns(pick.id), priceOf(pick.id)];
    const on = mine && worn()[pick.slot] === pick.id;
    const left = 128;
    write(pen, pick.name.toUpperCase(), left, 54, 54, GOLD, { weight: 800, room: 440 });
    if (mine) write(pen, on ? 'YOU HAVE IT ON' : 'IT IS YOURS', left, 118, 40, ON, { weight: 800, room: 410 });
    else if (!pick.price) write(pen, pick.cups ? `WIN IT: ${pick.win.toUpperCase()}` : pick.chest ? `TREASURE: ${placeOf(pick).toUpperCase()}` : pick.level ? `TROPHY: ${LEVELS[pick.level - 1].name.toUpperCase()}` : `TROPHY: FIND ${pick.book}`, left, 118, 40, '#e8e2cf', { weight: 800, room: 410 });
    else write(pen, `${price} POINTS`, left, 118, 52, points() >= price ? ON : '#ff9a7a', { weight: 800, room: 410 });
    if (!mine && pick.price && points() < price) write(pen, `${price - points()} TO GO`, left, 160, 26, '#e8e2cf', { weight: 700 });
    const label = mine ? (!this.canWear ? '' : on ? 'OFF' : 'WEAR') : pick.price ? 'BUY' : '';
    write(pen, label, w / 2 + 0.33 * DOTS, h / 2, 44, ON, { align: 'right', weight: 800 });
    map.needsUpdate = true;
  }

  // Tavla: poengene dine, hyllene, og det som hører sammen med det du ser på.
  drawBoard() {
    const { pen, map } = this.board;
    const { width: w, height: h } = map.image;
    const at = ([x, y]) => [(x - BOARD.x + BOARD.wide / 2) * DOTS, (BOARD.low + BOARD.high - y) * DOTS];
    glass(pen, w, h);
    write(pen, 'YOU HAVE', 26, 54, 34, DIM, { weight: 800 });
    write(pen, points().toLocaleString('en'), w - 28, 52, 74, GOLD, { align: 'right', weight: 800 });
    const chip = (place, text, on, colour = ON, side = '') => {
      const [x, y] = at(place);
      pen.fillStyle = on ? GOLD : '#12303d';
      pen.beginPath(); pen.roundRect(x - 0.232 * DOTS, y - 32, 0.464 * DOTS, 64, 16); pen.fill();
      if (side) {
        write(pen, text, x - 0.215 * DOTS, y + 2, 29, on ? '#1c1206' : colour, { weight: 800, room: 170 });
        write(pen, side, x + 0.215 * DOTS, y + 2, 29, on ? '#1c1206' : GOLD, { align: 'right', weight: 800 });
      } else write(pen, text, x, y + 2, 36, on ? '#1c1206' : colour, { align: 'center', weight: 800, room: 280 });
    };
    ROWS.forEach(([slot, name], i) => chip(this.rowAt(i), name, slot === this.row));
    const { pack, pick, goods } = this;
    const top = h - 0.66 * DOTS;
    write(pen, pack ? pack.name.toUpperCase() : ROWS.find(([slot]) => slot === this.row)[1], 26, top + 26, 36, pack?.tint ?? GOLD, { weight: 800, room: 390 });
    const all = pack ? partsIn(pack.id) : goods;
    write(pen, `${all.filter((g) => owns(g.id)).length} OF ${all.length}`, w - 28, top + 26, 30, DIM, { align: 'right', weight: 800 });
    // En rute med bilde og pris.
    const tile = (place, [wide, high], good, name = '') => {
      const [x, y] = at(place);
      const [a, b] = [wide * DOTS, high * DOTS];
      const on = good === pick;
      pen.fillStyle = on ? GOLD : '#12303d';
      pen.beginPath(); pen.roundRect(x - a, y - b, 2 * a, 2 * b, 16); pen.fill();
      if (on) { pen.fillStyle = '#2c2410'; pen.beginPath(); pen.roundRect(x - a + 6, y - b + 6, 2 * a - 12, 2 * b - 48, 11); pen.fill(); }
      const size = Math.min(2 * a - 12, 2 * b - (name ? 88 : 50));
      const image = tileOf(this.pictures, good);
      if (image) pen.drawImage(...image, x - size / 2, y - b + 8, size, size);
      else if (good.cups) medal(pen, good.tint, x, y - b + 8 + size / 2, size, owns(good.id));
      else if (good.level) write(pen, `LV ${good.level}`, x, y - b + 8 + size / 2, 34, GOLD, { align: 'center', weight: 800 });
      else if (good.chest) chest(pen, x, y - b + 10 + size / 2, size * 0.36, owns(good.id));
      if (name) write(pen, name, x, y + b - 56, 26, '#e8e2cf', { align: 'center', weight: 800, room: 2 * a - 14 });
      const price = priceOf(good.id);
      write(pen, owns(good.id) ? 'YOURS' : price ? String(price) : good.chest ? 'TREASURE' : 'TROPHY', x, y + b - 21, name ? 30 : 26, on ? '#1c1206' : owns(good.id) ? ON : GOLD, { align: 'center', weight: 800, room: 2 * a - 10 });
    };
    if (pack) [...SETS.map((slot) => partsIn(pack.id).find((g) => g.slot === slot)), pack].forEach((good, i) => tile(this.setAt(i), [0.15, 0.135], good, ONE[good.slot] ?? 'ALL OF IT'));
    else goods.forEach((good, i) => tile(this.tileAt(i), [0.092, 0.13], good));
    map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    for (const d of [this.plate, this.board, this.card]) d.map.dispose();
    for (const d of this.dolls) d.ape.dispose();
    this.scene.dispose();
    this.trail.dispose();
    this.people.removeFromParent();
  }
}
