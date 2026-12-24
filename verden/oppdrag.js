// Oppdraget: finn de fire bitene, sett sammen nøkkelen i basen, kom deg gjennom romskipet og bum-kartet, og flykt i nødpoden.
import * as THREE from 'three';
import { CELL, HEIGHT, LOBBY, SEA, cellIndex } from './bane.js';
import { panes } from './ute.js';
import * as look from './flater.js';
import { Finale } from './flukt.js';
import { loadJungle } from './jungel.js';
import { loadSpace } from './kosmos.js';
import { loadWindowAttack } from '../monstre/vindu.js';
import { Intro } from './intro.js';
import { Lobby, TOP } from './lobby.js';
import { loadCockpit } from './cockpit.js';
import { podModel } from './skip.js';
import { Dive } from './hav.js';
import { newSpots } from './steder.js';
import { Fight } from './kamp.js';
import { swordPartMesh } from '../monstre/sverd.js';
import { blasterMesh } from '../monstre/blaster.js';

const TIME = 300;        // sekunder kraftfeltet holder
const PIECES = 4;
const LIVES = 5;
const MOST_LIVES = 7;    // så mange kan du ha hvis du er heldig
const LUCK = 0.25;       // sjansen for at et ekstra liv ligger på plassen sin
const TOUCH = 0.95;      // så nær hodet må en ting være for at du tar den
const GRAB = 0.4;        // og så nær en hånd
const TABLE = 2.3;       // så nær bordet må du være for å sette på bitene
const FAR = 58;          // meter fra porten til nødpoden i romskipet
const GREEN = '#46ff8c';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Bitene passer sammen til én nøkkel. Alle tegnes rundt midten av den ferdige nøkkelen.
function keyPiece(i, material) {
  const g = new THREE.Group();
  const add = (geometry, x = 0, y = 0, z = 0, turn = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.z = turn;
    g.add(m);
  };
  if (i === 0) {        // halve ringen, med en krystall
    add(new THREE.TorusGeometry(0.115, 0.024, 8, 20, Math.PI), 0, 0.16, 0, Math.PI / 2);
    add(new THREE.OctahedronGeometry(0.045), -0.02, 0.16);
  } else if (i === 1) { // den andre halvdelen, med pigger
    add(new THREE.TorusGeometry(0.115, 0.024, 8, 20, Math.PI), 0, 0.16, 0, -Math.PI / 2);
    for (const a of [-0.9, 0, 0.9]) add(new THREE.ConeGeometry(0.018, 0.07, 6), Math.cos(a) * 0.16, 0.16 + Math.sin(a) * 0.16, 0, a - Math.PI / 2);
  } else if (i === 2) { // skaftet
    add(new THREE.CylinderGeometry(0.02, 0.028, 0.2, 7), 0, -0.05);
    add(new THREE.TorusGeometry(0.034, 0.01, 6, 14), 0, -0.02);
    g.children[1].rotation.x = Math.PI / 2;
  } else {              // tennene
    add(new THREE.CylinderGeometry(0.028, 0.02, 0.13, 7), 0, -0.215);
    add(new THREE.BoxGeometry(0.09, 0.022, 0.03), 0.045, -0.18);
    add(new THREE.BoxGeometry(0.06, 0.022, 0.03), 0.035, -0.225);
    add(new THREE.BoxGeometry(0.1, 0.022, 0.03), 0.05, -0.265);
  }
  return g;
}

// Et minnekort til armbåndet: et skrått hjørne, gullstriper og en lysende merkelapp.
const outline = (points, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);

function memoryCard(material) {
  const g = new THREE.Group();
  const light = [0.3, 0.36, 0.42];
  const add = (geometry, m, y, z) => { const mesh = new THREE.Mesh(geometry, m); mesh.position.set(0, y, z); g.add(mesh); };
  add(outline([[-0.07, -0.09], [0.07, -0.09], [0.07, 0.055], [0.035, 0.09], [-0.07, 0.09]], 0.014), look.prop('#26313a', { light, shine: 1 }), 0, 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.075, 0.002), material, -0.03, s * 0.0085);
  const gold = look.prop('#d9a441', { light, shine: 1, glow: 0.15 });
  for (let i = 0; i < 4; i++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.018), gold);
    pin.position.set(-0.05 + i * 0.024, 0.056, 0);
    g.add(pin);
  }
  return g;
}

// En perle i et åpent skjell.
function pearlShell(material) {
  const g = new THREE.Group();
  const shell = look.prop('#7a5a86', { light: [0.45, 0.55, 0.6], shine: 1, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const half = new THREE.SphereGeometry(0.26, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const { position } = half.attributes;
    for (let i = 0; i < position.count; i++) {
      const ribs = 1 + 0.07 * Math.cos(Math.atan2(position.getZ(i), position.getX(i)) * 11);
      position.setXYZ(i, position.getX(i) * ribs, position.getY(i) * 0.45, position.getZ(i) * ribs);
    }
    half.computeVertexNormals();
    const m = new THREE.Mesh(half, shell);
    m.rotation.x = s > 0 ? Math.PI : -0.85;
    m.position.set(0, s > 0 ? 0 : 0.08, s > 0 ? 0 : -0.16);
    g.add(m);
  }
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12), material);
  pearl.position.y = 0.03;
  g.add(pearl);
  return g;
}

const pearlsIn = (bane) => bane.things.some((t) => t.type === 'perle');

function heartShape(size) {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-0.5, -0.55, -1, -0.15, -1, 0.35);
  s.bezierCurveTo(-1, 0.95, -0.25, 1, 0, 0.45);
  s.bezierCurveTo(0.25, 1, 1, 0.95, 1, 0.35);
  s.bezierCurveTo(1, -0.15, 0.5, -0.55, 0, -1);
  return new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.12, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.22).scale(size, size, size);
}

export class Quest {
  // again er sant når alle livene er brukt opp. Da våkner du rett i lobbyen, uten introen.
  constructor(game, again = false) {
    this.game = game;
    this.carried = new Set();
    this.placed = new Set();
    this.key = false;     // nøkkelen er satt sammen
    this.core = false;    // strømkjernen til nødpoden
    this.lives = LIVES;
    this.over = 0;        // alle livene er brukt opp, og så mange sekunder er det til man er tilbake på start
    this.left = TIME;
    this.started = false;
    this.fresh = !again;  // spillet har nettopp begynt, og introen skal vises
    this.places = new Map(); // hvor tingene ligger på hvert kart
    this.makePanel();
  }

  // Kalles når kartet lukkes.
  leave() {
    this.chapter?.leave();
    this.chapter = null;
    this.lobby?.dispose();
    this.lobby = null;
  }

  // Kalles hver gang et kart åpnes.
  enter(bane) {
    this.wasDay = false;
    this.arrived = null;
    const { game } = this;
    this.bane = bane;
    this.time = 0;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.items = [];
    this.houses = [];
    this.field = this.table = this.pod = this.fight = this.lobby = this.dive = null;
    this.nearExit = 0; // hvor nær nødpoden du er, fra 0 til 1. Monstrene blir sintere av det
    this.humming = null;
    const at = (t, h = 0) => {
      const x = (t.x + 0.5) * CELL;
      const z = (t.y + 0.5) * CELL;
      return new THREE.Vector3(x, bane.groundAt(x, z) + h - (bane.waterAt(t.x, t.y) === 4 ? SEA : 0), z);
    };
    // På kartene i spillet ligger tingene på nye steder hver gang, men de flytter seg ikke mens du holder på.
    if (bane.key && !this.places.has(bane.key)) this.places.set(bane.key, [...newSpots(bane)].map(([t, at]) => [bane.things.indexOf(t), at]));
    for (const [i, at] of this.places.get(bane.key) ?? []) Object.assign(bane.things[i], at);
    let n = 0;
    let pearls = 0;
    if (pearlsIn(bane)) this.dive = new Dive(this);
    for (const t of bane.things) {
      if (t.type === 'bit' && n < PIECES) this.addItem('bit', at(t, 0.55), n++);
      if (t.type === 'evne') this.addItem('evne', at(t, 0.55), t.skill);
      if (t.type === 'liv' && (!bane.key || Math.random() < LUCK)) this.addItem('liv', at(t, 0.55));
      if (t.type === 'perle') this.addItem('perle', at(t, 0.7), pearls++);
      if (t.type === 'sverddel') this.addItem('sverddel', at(t, 0.6));
      if (t.type === 'sverd' && game.wave) this.fight = new Fight(this, at(t, 0.6).add(new THREE.Vector3(0, 0, 3.4)));
      if (t.type === 'base') this.makeTable(at(t));
      if (t.type === 'pod') this.makePod(at(t));
      if (t.type === 'hus' && bane.floorAt(t.x, t.y) && !bane.outdoorsAt(t.x, t.y)) this.houses.push(t);
    }
    this.count = n;
    // Huset med portalen er aldri et prankhus.
    this.houses = this.houses.filter((h) => !bane.things.some((t) => t.type === 'portal' && inHouse(h, t.x, t.y)));
    this.shuffle();
    if (this.table && this.left > 0) this.raiseField();
    this.group.add(this.panel);
    // Kapittelet er det som skjer på kartene som er laget i kode: hva du skal gjøre, og hva som er etter deg.
    this.chapter = bane.chapter?.(this) ?? null;
    this.refresh();
    this.opening = bane.key === 'martins-kart' && this.fresh;
    this.fresh = false;
    if (this.opening) {
      loadSpace(game.renderer);
      // Introen venter på bildene til jungelen, men aldri mer enn ti sekunder.
      this.ready = false;
      Promise.race([loadJungle(game.renderer), new Promise((done) => { setTimeout(done, 10000); })]).then(() => { this.ready = true; });
      // Det er mørkt til brillene vet hvor du er, og så begynner introen.
      game.veil.visible = true;
      game.veil.material.opacity = 1;
    } else this.greet();
  }

  // Det du hadde med deg da du kom til banen. Mister du et liv, begynner banen på nytt med akkurat dette.
  remember() {
    const { game } = this;
    this.arrived = {
      carried: new Set(this.carried), placed: new Set(this.placed), key: this.key, core: this.core, left: this.left, started: this.started,
      opened: new Set(game.opened), skills: game.skills ? [...game.skills.owned.keys()] : [], waiting: [...(game.bracelet?.waiting ?? [])],
      sword: game.sword && { owned: game.sword.owned, power: game.sword.power, blaster: Boolean(game.blaster?.owned) },
    };
  }

  reset() {
    const { game, arrived: a } = this;
    if (!a) return;
    this.carried = new Set(a.carried);
    this.placed = new Set(a.placed);
    Object.assign(this, { key: a.key, core: a.core, left: a.left, started: a.started, nearExit: 0, wasDay: false });
    game.relock(a.opened);
    game.keepSkills?.(a.skills, a.waiting);
    if (a.sword) game.resetSword?.(a.sword);
    // Ekstra liv kommer ikke tilbake, ellers kunne man hente det samme om og om igjen.
    for (const item of this.items) if (item.kind !== 'liv') this.show(item);
    for (const item of this.items) if (item.kind === 'bit' && (this.key || this.carried.has(item.id) || this.placed.has(item.id))) this.hide(item);
    this.fillSlots();
    this.lightPod();
    this.hideCore();
    this.dive?.reset();
    this.chapter?.reset();
    if (this.table && this.left > 0) this.raiseField();
    if (this.fight) {
      for (const item of this.items.filter((i) => ['sverddel', 'blaster'].includes(i.kind))) this.group.remove(item.mesh, item.halo);
      this.items = this.items.filter((i) => !['sverddel', 'blaster'].includes(i.kind));
      game.clearFoes?.();
      if (game.targets) game.targets.length = 0;
      this.fight = new Fight(this, this.fight.spot);
    }
    game.world.morning();
  }

  greet() {
    this.game.say(this.chapter?.hello ?? {
      'martins-kart': 'Find the 4 pieces of the key.\nPut it together at the base.',
      romskip: 'They know you are here!\nFollow the green lights to the pod.',
      arena: 'Everyone is watching you.\nPull the sword out of the water.',
      havet: 'Everything is under water.\nFind the 3 pearls. Come up for air!',
      bum: 'The power core for the escape pod\nis in one of the houses.',
    }[this.bane.key] ?? '', 6);
  }

  addItem(kind, position, id) {
    const colour = { evne: '#58b8ff', sverddel: '#7fd8ff', blaster: '#ff9a3a', liv: '#ff2438', perle: '#e6f2ff' }[kind] ?? GREEN;
    const material = look.prop(colour, { glow: 0.55 });
    const mesh = new THREE.Group();
    if (kind === 'bit') {
      const piece = keyPiece(id, material);
      piece.position.y = [-0.16, -0.16, 0.05, 0.22][id];
      mesh.add(piece);
      mesh.scale.setScalar(1.5);
    } else if (kind === 'evne') {
      mesh.add(memoryCard(material));
    } else if (kind === 'sverddel' || kind === 'blaster') {
      const part = kind === 'blaster' ? blasterMesh().root : swordPartMesh(this.game.swordPower ?? 0);
      mesh.add(part.root ?? part);
    } else if (kind === 'perle') {
      mesh.add(pearlShell(material));
    } else if (kind === 'liv') {
      mesh.add(new THREE.Mesh(heartShape(0.11), material));
    } else {
      mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.15), material));
      for (const a of [0, 1, 2]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 6, 28), material);
        ring.rotation.set(a, a * 2, 0);
        mesh.add(ring);
      }
    }
    mesh.position.copy(position);
    const rgb = { evne: [0.25, 0.6, 1], sverddel: [0.3, 0.75, 1], blaster: [1, 0.5, 0.15], liv: [1, 0.12, 0.15], perle: [0.75, 0.9, 1] }[kind] ?? [0.2, 1, 0.4];
    const halo = look.billboards([{ place: [position.x, position.y, position.z, 0], size: [2.6, 2.6], tint: [...rgb.map((c) => c * 2), 0] }], look.halo());
    this.group.add(mesh, halo);
    const item = { kind, id, mesh, halo, home: position.clone(), taken: false };
    this.items.push(item);
    if (kind === 'bit' && (this.key || this.carried.has(id) || this.placed.has(id))) this.hide(item);
    return item;
  }

  hide(item) { item.taken = true; item.mesh.visible = item.halo.visible = false; }

  show(item) { item.taken = false; item.mesh.visible = item.halo.visible = true; }

  // Hvilke hus er vanlige, hvilke er prankhus, og hvor ligger kjernen? Det trekkes når du kommer til kartet.
  // Dør du, er husene de samme, så du kan huske hvor du ble spist.
  shuffle() {
    if (!this.houses.length) return;
    const order = [...this.houses].sort(() => Math.random() - 0.5);
    this.secrets = new Map(order.map((h, i) => [h, i === 0 ? 'kjerne' : i < 3 ? 'prank' : 'tomt']));
    this.hideCore();
  }

  hideCore() {
    if (!this.houses.length) return;
    for (const item of this.items.filter((i) => i.kind === 'kjerne')) this.group.remove(item.mesh, item.halo);
    this.items = this.items.filter((i) => i.kind !== 'kjerne');
    this.visited = new Set();
    if (this.core) return;
    const [h] = [...this.secrets].find(([, what]) => what === 'kjerne');
    const x = (h.x + h.w / 2) * CELL;
    const z = (h.y + h.h / 2) * CELL;
    this.addItem('kjerne', new THREE.Vector3(x, this.bane.groundAt(x, z) + 0.6, z));
  }

  // --- Basen ---

  makeTable(position) {
    const cell = [Math.floor(position.x / CELL), Math.floor(position.z / CELL)];
    if (this.bane.floorAt(...cell) === LOBBY && this.bane.things.some((t) => t.type === 'speil')) {
      this.lobby = new Lobby(this, position, this.bane);
      this.group.add(this.lobby.group);
    }
    const metal = look.prop('#8fa39d', { light: [0.4, 0.5, 0.45] });
    const dark = look.prop('#3c4a46', { light: [0.4, 0.5, 0.45] });
    const table = new THREE.Group();
    const add = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; table.add(m); };
    if (!this.lobby) {
      add(new THREE.CylinderGeometry(0.34, 0.42, 0.08, 6), dark, 0.04);
      add(new THREE.CylinderGeometry(0.1, 0.2, 0.36, 6), metal, 0.26);
    }
    add(new THREE.CylinderGeometry(0.36, 0.22, 0.07, 6), metal, 0.46);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 6), look.prop(GREEN, { glow: 1 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.505;
    table.add(rim);
    this.slots = [];
    const key = new THREE.Group();
    for (let i = 0; i < PIECES; i++) {
      const piece = keyPiece(i, look.prop(GREEN, { glow: 0.06, light: [0.03, 0.05, 0.04] }));
      key.add(piece);
      this.slots.push(piece);
    }
    key.position.y = 0.98;
    key.scale.setScalar(1.25);
    table.add(key);
    // I lobbyen står nøkkelen på det store bordet, ved siden av øksene.
    table.position.copy(position).add(this.lobby ? new THREE.Vector3(-0.45, TOP - 0.425, 0) : new THREE.Vector3(0, 0, -0.45));
    this.table = table;
    this.keyModel = key;
    this.group.add(table);
    this.fillSlots();
  }

  fillSlots() {
    this.slots?.forEach((piece, i) => {
      const on = this.key || this.placed.has(i);
      piece.traverse((m) => { if (m.material) m.material.uniforms.uGlow.value = on ? 0.9 : 0.06; });
    });
  }

  raiseField() {
    const { bane, game } = this;
    const cells = bane.baseCells();
    bane.shield = cells;
    if (this.field) this.field.visible = true;
    else {
      const inside = (x, y) => cells.has(cellIndex(x, y));
      const open = (x, y, ox, oy) => !inside(x, y) && bane.floorAt(x, y) && bane.edge(x !== ox, Math.max(x, ox), Math.max(y, oy)) === 0;
      const geometry = panes(bane, inside, open, HEIGHT, 0);
      if (!geometry) return;
      this.field = new THREE.Mesh(geometry, look.field([0.2, 1, 0.45], 0.55));
      this.group.add(this.field);
    }
    this.field.material.uniforms.uPower.value = 1;
    this.falling = false;
    this.humming ??= game.sound.add('felt', [(this.table.position.x), 1.2, this.table.position.z]);
  }

  dropField() {
    this.bane.shield = null;
    this.falling = true;
    this.game.sound.once('feltav');
    this.game.sound.once('alarm');
    if (this.humming) this.game.sound.remove(this.humming);
    this.humming = null;
    this.game.say('The force field is gone!\nThe base is not safe any more.', 5);
  }

  // --- Nødpoden ---

  makePod(position) {
    loadSpace(this.game.renderer); // så det er klart når du setter deg i den
    loadCockpit(this.game.renderer);
    loadWindowAttack().catch(() => {});
    this.podLight = look.prop('#ff3a2a', { glow: 1.2 });
    const pod = podModel(this.podLight, this.game.renderer);
    pod.position.copy(position);
    this.pod = pod;
    this.group.add(pod);
    this.lightPod();
  }

  lightPod() { this.podLight?.uniforms.uColour.value.set(this.core ? GREEN : '#ff3a2a'); }

  // --- Skjermen på håndleddet, eller nede til venstre når man spiller uten briller ---

  makePanel() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 176;
    this.pen = canvas.getContext('2d');
    this.screen = new THREE.CanvasTexture(canvas);
    this.screen.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: this.screen, transparent: true, depthTest: false, depthWrite: false });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.0894), material);
    this.panel.renderOrder = 900;
  }

  refresh() {
    const { pen } = this;
    const map = this.bane?.key;
    const text = !this.table ? '' : this.left > 0 ? clock(Math.ceil(this.left)) : '0:00';
    const state = `${text}|${[...this.carried]}|${[...this.placed]}|${this.key}|${this.core}|${map}|${this.lives}|${this.fight?.lines}|${this.dive && [Math.round(this.dive.air * 2), this.dive.found.size]}|${this.chapter?.lines}`;
    if (state === this.shown) return;
    this.shown = state;
    pen.clearRect(0, 0, 256, 176);
    pen.fillStyle = 'rgba(4, 18, 12, .82)';
    pen.beginPath();
    pen.roundRect(2, 2, 252, 172, 18);
    pen.fill();
    pen.strokeStyle = '#2f8f5a';
    pen.lineWidth = 3;
    pen.stroke();
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '700 54px ui-rounded, system-ui, sans-serif';
    pen.fillStyle = this.left > 60 || this.key ? '#7dffb0' : '#ff7a5c';
    if (this.dive) this.dive.draw(pen);
    else if (this.table && !this.key) {
      pen.fillText(text, 128, 40);
      for (let i = 0; i < PIECES; i++) {
        pen.beginPath();
        pen.moveTo(56 + i * 48, 74);
        pen.lineTo(74 + i * 48, 93);
        pen.lineTo(56 + i * 48, 112);
        pen.lineTo(38 + i * 48, 93);
        pen.closePath();
        pen.strokeStyle = '#7dffb0';
        pen.fillStyle = this.placed.has(i) ? '#7dffb0' : 'rgba(125, 255, 176, .45)';
        if (this.placed.has(i) || this.carried.has(i)) pen.fill();
        pen.stroke();
      }
    } else {
      pen.fillStyle = '#7dffb0';
      pen.font = '700 38px ui-rounded, system-ui, sans-serif';
      const lines = this.chapter ? this.chapter.lines : this.fight ? this.fight.lines : !this.table && !map ? ['Lives', 'left'] : this.table ? ['The gate', 'is open'] : this.core ? ['Find', 'the pod'] : map === 'bum' ? ['Find', 'the core'] : ['Find', 'the gate'];
      lines.forEach((l, i) => pen.fillText(l, 128, 42 + i * 44));
    }
    // Ett hjerte for hvert liv. De du har mistet, er tomme.
    const many = Math.max(LIVES, this.lives);
    const wide = Math.min(44, 236 / many);
    for (let i = 0; i < many; i++) {
      const x = 128 + (i - (many - 1) / 2) * wide;
      const r = wide * 0.4;
      pen.beginPath();
      pen.moveTo(x, 146 + r);
      pen.bezierCurveTo(x - r * 1.7, 146 - r * 0.1, x - r * 0.8, 146 - r * 1.4, x, 146 - r * 0.45);
      pen.bezierCurveTo(x + r * 0.8, 146 - r * 1.4, x + r * 1.7, 146 - r * 0.1, x, 146 + r);
      pen.strokeStyle = pen.fillStyle = '#ff4a5a';
      pen.globalAlpha = i < this.lives ? 1 : 0.35;
      if (i < this.lives) pen.fill();
      pen.stroke();
      pen.globalAlpha = 1;
    }
    this.screen.needsUpdate = true;
  }

  placePanel() {
    const { game, panel } = this;
    panel.visible = !game.trip && !game.scare;
    if (!panel.visible) return;
    const grip = game.inVR ? game.hands?.().L : null;
    if (game.inVR) {
      panel.visible = Boolean(grip);
      if (!grip) return;
      panel.position.copy(grip.position);
      panel.position.y += 0.09;
      panel.lookAt(game.head);
    } else {
      panel.position.set(-0.29 * Math.min(1.3, game.camera.aspect / 1.6), -0.2, -0.5).applyMatrix4(game.camera.matrixWorld);
      panel.quaternion.setFromRotationMatrix(game.camera.matrixWorld);
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game } = this;
    if (this.opening && this.ready && !game.entering && (!game.inVR || game.placed)) {
      this.opening = false;
      game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
      this.finale = new Intro(game);
      game.cold = true; // skogen og UFO-en gjøres klare før de skal vises
    }
    if (this.opening) return;
    if (!this.arrived) this.remember();
    if (game.trip?.kind === 'slutt') { this.finale?.update(delta); return; }
    if (!game.running || !this.group) return;
    this.placePanel();
    if (game.light) return; // lyset er pause for alt
    this.time += delta;
    for (const item of this.items) {
      if (item.taken) continue;
      item.mesh.rotation.y += delta * 1.1;
      item.mesh.position.y = item.home.y + 0.05 * Math.sin(this.time * 1.7 + item.home.x);
    }
    if (this.keyModel) this.keyModel.rotation.y += delta * (this.key ? 1.6 : 0.5);
    if (this.falling && this.field) {
      const power = this.field.material.uniforms.uPower;
      power.value = Math.max(0, power.value - delta / 2.2);
      if (!power.value) { this.field.visible = false; this.falling = false; }
    }
    if (game.trip || game.scare) return;
    const { night } = game.world;
    if (this.wasDay && night > 0.02) game.say('The sun is going down.', 4);
    this.wasDay = night < 0.02;
    if (this.over) {
      this.over -= delta;
      if (this.over <= 0) game.startOver();
      return;
    }
    const cx = Math.floor(game.head.x / CELL);
    const cy = Math.floor(game.head.z / CELL);
    this.tick(delta, cx, cy);
    this.fight?.update(delta);
    this.dive?.update(delta);
    this.chapter?.update(delta);
    this.lobby?.update(delta);
    if (this.pod) this.nearExit = Math.max(0, 1 - this.pod.position.distanceTo(game.head) / FAR);
    this.reach();
    this.lookAround(cx, cy);
    this.refresh();
  }

  // Klokka går bare når du er utenfor det trygge området.
  tick(delta, cx, cy) {
    if (!this.table || this.left <= 0 || this.bane.sheltered(cx, cy)) return;
    if (!this.started) {
      this.started = true;
      this.game.say('5 minutes out here before\nthe force field runs out.', 4);
    }
    const before = this.left;
    this.left = Math.max(0, this.left - delta);
    if (before > 60 && this.left <= 60) {
      this.game.say('1 minute left!', 3);
      this.game.sound.once('alarm');
    }
    if (!this.left) this.dropField();
  }

  // Er du nær nok til å ta noe?
  reach() {
    const { game } = this;
    const hands = [...(game.grips?.() ?? [])].map((h) => h.position ?? h);
    const near = (p, body = TOUCH, hand = GRAB) => (Math.hypot(p.x - game.head.x, p.z - game.head.z) < body && Math.abs(p.y - game.head.y) < 1.6) || hands.some((h) => h.distanceTo(p) < hand);
    for (const item of this.items) {
      if (item.taken || !near(item.mesh.position) || (item.kind === 'liv' && this.lives >= MOST_LIVES)) continue;
      this.hide(item);
      game.sound.once(item.kind === 'liv' ? 'liv' : 'bit');
      if (item.kind === 'bit') {
        this.carried.add(item.id);
        const left = this.count - this.carried.size - this.placed.size;
        game.say(left ? `You found a piece!\n${left} left.` : 'You have all the pieces.\nPut them together at the base!', 3.5);
      } else if (item.kind === 'liv') {
        this.lives++;
        game.say(`An extra life!\nYou have ${this.lives} lives.`, 4);
      } else if (item.kind === 'perle') this.dive.take(item.id);
      else if (item.kind === 'evne') game.gainSkill?.(item.id);
      else if (item.kind === 'sverddel') game.gainSwordPart?.();
      else if (item.kind === 'blaster') game.gainBlaster();
      else {
        this.core = true;
        game.unlock();
        game.say('You have the power core!\nThe portal in the small house is open.', 5);
      }
    }
    if (this.table && this.carried.size && near(this.table.position.clone().setY(game.head.y), TABLE, 0.6)) this.assemble();
    if (this.pod && near(this.pod.position.clone().setY(game.head.y), 2.2, 1.1)) this.board();
  }

  assemble() {
    for (const i of this.carried) this.placed.add(i);
    this.carried.clear();
    if (this.placed.size >= this.count) {
      this.key = true;
      this.game.sound.once('nokkel');
      this.game.unlock();
      this.game.say('The key is whole!\nThe green gate is open.', 5);
    } else {
      this.game.sound.once('bit');
      this.game.say(`It fits. ${this.count - this.placed.size} left.`, 3);
    }
    this.fillSlots();
  }

  board() {
    const { game } = this;
    if (!this.core) {
      if (this.time - (this.told ?? -99) > 8) game.say('The escape pod has no power.\nIt needs a core.', 4);
      this.told = this.time;
      return;
    }
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    this.finale = new Finale(game);
  }

  // Går du inn i et prankhus, blir du spist.
  lookAround(cx, cy) {
    const house = this.houses.find((h) => inHouse(h, cx, cy));
    if (!house || this.visited.has(house)) return;
    this.visited.add(house);
    const what = this.secrets.get(house);
    if (what === 'prank') {
      // Om dagen er det ingen der ennå, og da er huset like farlig neste gang.
      if (this.game.ambush) { if (this.game.ambush(this.game.head.x, this.game.head.z) === false) this.visited.delete(house); }
      else this.lose();
    } else if (what === 'tomt') this.game.say('Nothing in here.\nLuckily.', 3);
  }

  // Spilleren døde og mister et liv, og banen begynner på nytt. Er alle livene brukt opp, er alt tapt.
  // Svarer ja når det var det siste.
  lose() {
    const { game } = this;
    if (this.over) return true;
    this.lives--;
    if (this.lives > 0) {
      this.reset();
      game.say(`You lost a life. ${this.lives} left.\n${this.chapter?.again ?? 'This map starts over.'}`, 6);
      this.refresh();
      return false;
    }
    this.over = 2.5;
    this.refresh();
    game.loseSkills?.();
    game.loseSword?.();
    game.say('No lives left.\nBack to the start.', 7);
    return true;
  }

  // Hvor spent er det nå? Brukes av musikken.
  mood() {
    const { game } = this;
    if (game.trip?.kind === 'slutt') return this.finale?.mood ?? { only: this.finale?.music ?? 'hjem' };
    if (this.chapter) return game.light ? { tension: 0, hunted: false } : this.chapter.mood;
    let tension = this.table && this.started && !this.key ? 0.25 * (1 - this.left / TIME) + (this.left < 60 ? 0.35 : 0) : 0.15;
    if (this.core && this.pod) tension = 0.6;
    if (this.fight) tension = this.fight.state === 'slag' ? 0.6 : 0.2;
    let hunted = false;
    for (const m of game.hunters ?? (game.hunter ? [game.hunter] : [])) {
      if (m.state === 'borte') continue;
      if (m.state === 'jager') hunted = true;
      tension = Math.max(tension, 1 - Math.hypot(m.x - game.head.x, m.z - game.head.z) / 16);
    }
    if (game.light || this.bane.sea) return { tension: 0, hunted: false }; // i havet er det stille til ålen kommer
    // Lobbyen har sin egen musikk så lenge kraftfeltet holder. Bak speilet er den uhyggelig.
    const where = this.left > 0 ? this.lobby?.where() : null;
    if (where === 'lobby' || where === 'bak') return { only: where === 'bak' ? 'uro' : 'lobby' };
    return { tension: Math.min(1, tension), hunted };
  }
}

const inHouse = (h, x, y) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h;
