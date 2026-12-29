// Lobbyen der du våkner, etter tegningen til Martin. Bak speilet er det en hemmelig gang med fire fløyer.
//
// Alt måles fra speilet: x er mot høyre når du ser i det, z er utover i lobbyen, og bak speilet er z under null.
import { SEATS as SEATS_IN, placesIn } from './rom.js';
import * as THREE from 'three';
import { paint } from '../monstre/smie.js';
import { crafted, hammerCraft } from '../monstre/vaapenformer.js';
import { CELL, HEIGHT, LOBBY, LOFT, SIZE } from './bane.js';
import { OwnerComputer } from './eier.js';
import { ADMIN } from './familie.js';
import { BanHammer } from './hammer.js';
import { STAGE, Shop, WIDTH } from './butikk.js';
import { RankBoard } from './rangtavle.js';
import { roomsOpen } from './rom.js';
import { FRIENDS, LobbySigns } from './lobbyskilt.js';
import { RoomBoard } from './romtavle.js';
import { Wardrobe } from './garderobe.js';
import { WardrobeDoor } from './garderobeport.js';
import { HatWall, letDown, wearHat } from './hatter.js';
import { Buttons } from './knapper.js';
import { firstVisit, hintOf, isOpen } from './laaser.js';
import { BLOCKS as CORNERS, raised } from './kroker.js';
import { CD, CRATE, CW, FLOOR, Toys } from './leker.js';
import * as look from './flater.js';
import { fan, fit, loadFittings } from './ombord.js';
import { Followers } from './folger.js';
import { Pals } from './lobbyaper.js';
import { PetsAlong } from './dyrevenn.js';
import { Portrait } from './bildet.js';
import { isNew, wasHome } from './lagret.js';
import { MaxCorner } from './makskrok.js';
import { Book } from './samlebok.js';
import { crown } from './samling.js';
import { BLOCKS, SofaCorner } from './sofakrok.js';
import { ArcadeMachine } from './spillemaskin.js';
import { CLOCK, PILLARS, StoryPort } from './storport.js';
import { GuestSign, guestsWelcome } from './moduser.js';
import { ICE, ledges } from './lysramme.js';
import { CABINET, HALL, KENNEL, LOUNGE, OPENING, SCORES, SHOP, STORY, WARDROBE, beside } from './plantegning.js';
import { DeckDoor } from './dekkdor.js';
import { LobbyFolk, folkComes } from './lobbyfolk.js';
import { TopBoard, leads } from './toppliste.js';
import { YourBoard } from './poengkort.js';
import { Mirror } from './speil.js';
import * as worn from './slitt.js';
import { BAD, DIM, LAMP, ON, WARN, blank, piece, write } from './teknikk.js';
import { roll } from './smaatt.js';
import { Shutters } from './stengt.js';


export const TOP = 0.46;       // høyden på bordet. Øynene er 75 cm over gulvet
const FAR = 22;                // lenger unna er det alltid vegger imellom
const WIDE = [-3, 5];           // lobbyens to langvegger
const DEEP = LOUNGE.z[1];     // og veggen i den andre enden
const HALLWAY = -10;           // så langt går gangen bak speilet
const WING = 5;                // og så langt ut går fløyene
const LIGHT = [0.42, 0.44, 0.42];
const ROOM = [0.4, 0.42, 0.4];
const RED = [0.3, 0.09, 0.08];
const DECK = [0.5, 0.31, 0.28]; // rødt lys på maskinene bak speilet, litt lysere så man ser hva de er
const BLUE = [0.36, 0.42, 0.52];
const GREEN = [0.38, 0.46, 0.38];

const BUTTONS = [[LAMP, 'MAP'], [LAMP, 'THEM'], [LAMP, 'YOU'], [WARN, 'DO NOT PRESS']];

const UNITS = [0.16, 0.1, 0.23, 0.1, 0.16, 0.3]; // høyden på skuffene i skapene, de samme som i verktoy/teknikk.py

// Det som er satt inn langs veggene: navn, x, z, retning og størrelsen på gulvet.
const FITTINGS = [
  ['skap', WIDE[0] + 0.02, 1.7, Math.PI / 2, 0.75, 0.55],
];
const HUNG = 2.27 + LOFT - HEIGHT;              // så høyt henger bjelkene under taket

// Streken rundt en figur ses bare på nært hold, og den er like tung å tegne som figuren.
function outline(figure, on) {
  if (figure.lined === on) return;
  figure.lined = on;
  for (const m of figure.meshes) if (m.name.endsWith(' strek')) m.visible = on && figure.root.getObjectByName(m.name.slice(0, -6))?.visible !== false;
}

// Samler former etter farge, så hver farge tegnes i én omgang.
class Kit {
  constructor() {
    this.lists = new Map();
    this.spot = new THREE.Object3D();
  }

  add(material, geometry, place, turn = [0, 0, 0]) {
    this.spot.position.set(...place);
    this.spot.rotation.set(...turn);
    this.spot.updateMatrix();
    if (!this.lists.has(material)) this.lists.set(material, []);
    this.lists.get(material).push(geometry.applyMatrix4(this.spot.matrix));
  }

  box(material, size, place, turn) { this.add(material, new THREE.BoxGeometry(...size), place, turn); }

  meshes() { return [...this.lists].map(([material, list]) => new THREE.Mesh(look.join(list), material)); }
}

function drawing(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { pen: canvas.getContext('2d'), map };
}

// De små skjermene. Heltallet i uv.x sier hva de viser: 0 støy, 1 et øye, 2 en gang der noe kommer, 3 en puls, 4 lamper på et skap.
const monitors = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uPanic: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying float vKind, vSeed; void main() { vKind = floor(uv.x / 2.0); vUv = vec2(uv.x - vKind * 2.0, uv.y); vSeed = position.x * 0.37 + position.y + position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uPanic; varying vec2 vUv; varying float vKind, vSeed;
    float eye(vec2 p, float t) {
      p.x -= 0.22 * sin(t * 0.7) * sin(t * 0.31);
      return smoothstep(0.75, 0.6, length(p)) * smoothstep(0.02, 0.07, abs(p.x) + 0.12 * step(0.42, abs(p.y))) * (0.45 + 0.55 * smoothstep(0.1, 0.6, length(p)));
    }
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float t = uTime + vSeed * 7.0;
      vec3 c;
      if (vKind > 3.5) {
        vec2 g = vec2(vUv.x * 7.0, vUv.y * 72.0);   // små dioder på rad
        vec2 id = floor(g);
        float r = fract(sin(dot(id, vec2(12.9, 78.2)) + vSeed) * 437.5);
        float on = step(0.4, r) * (0.25 + 0.75 * smoothstep(0.2, 0.5, texture2D(uNoise, vec2(r, t * 0.06 + r)).r));
        vec2 q = abs(fract(g) - 0.5);
        float led = smoothstep(0.34, 0.26, q.x) * smoothstep(0.22, 0.14, q.y);
        c = mix(vec3(0.006), (r > 0.93 ? vec3(1.0, 0.28, 0.16) : r > 0.8 ? vec3(1.0, 0.62, 0.22) : vec3(0.3, 0.95, 0.6)) * on, led);
      } else {
        float n = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 2.0 + floor(t * 8.0) * 0.37)).r;
        float v = 0.0;
        if (vKind < 0.5) v = 0.12 + 0.5 * smoothstep(0.4, 0.7, n);
        else if (vKind < 1.5) v = eye(vec2(p.x, p.y * 0.8 / (0.08 + 0.92 * smoothstep(0.0, 0.05, abs(fract(t * 0.13) - 0.5)))), t);
        else if (vKind < 2.5) {                    // en gang sett ovenfra, og noe som går mot kameraet
          float far = max(abs(p.x), abs(p.y * 1.1));
          v = 0.35 * far + 0.18 * smoothstep(0.06, 0.0, abs(fract(0.6 / max(far, 0.05)) - 0.5) * far);
          float near = fract(t * 0.045);
          float s = 0.06 + 0.9 * near * near * near;
          vec2 q = (p - vec2(0.12 * sin(t * 1.3) * s, -0.25 * s)) / s;
          float body = min(min(length((q - vec2(0.0, 0.62)) / vec2(0.2, 0.26)), length(q / vec2(0.3, 0.55))), min(length((q - vec2(0.36, -0.1)) / vec2(0.09, 0.65)), length((q + vec2(0.36, 0.1)) / vec2(0.09, 0.65))));
          v *= smoothstep(0.85, 1.05, body);
          v += smoothstep(0.05, 0.02, length(vec2(abs(q.x) - 0.08, q.y - 0.66)) ) * step(0.12, s);
        } else {
          float beat = fract(vUv.x * 2.0 - t * 0.35);
          float w = 0.55 * exp(-pow((beat - 0.3) * 22.0, 2.0)) - 0.3 * exp(-pow((beat - 0.38) * 24.0, 2.0));
          v = smoothstep(0.06, 0.0, abs(p.y - w)) + 0.1 * step(0.94, fract(vUv.x * 10.0)) + 0.1 * step(0.94, fract(vUv.y * 6.0));
        }
        v = mix(v, eye(p * vec2(1.0, 0.8), t), uPanic);
        v *= 0.75 + 0.25 * step(0.4, fract(vUv.y * 45.0)) + 0.15 * (n - 0.5);
        c = mix(vKind > 0.5 && vKind < 1.5 ? vec3(1.0, 0.4, 0.12) : vec3(0.26, 1.0, 0.6), vec3(1.0, 0.1, 0.05), uPanic) * v * 0.5;
        c *= smoothstep(1.02, 0.9, max(abs(p.x), abs(p.y)));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

function monitor(w, h, kind) {
  const g = new THREE.PlaneGeometry(w, h);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + kind * 2);
  return g;
}

// Krokene i portalhallen, i verdens mål. Utenfor er gulvet flatt, og da regnes det ikke mer.
const SEATS = { x: [18, 26], z: [5, 8.1] };
const seat = new THREE.Vector3();

export class Lobby {
  // position er midten av bordet på gulvet.
  constructor(quest, position, bane) {
    this.quest = quest;
    this.game = quest.game;
    this.bane = bane;
    this.group = new THREE.Group();
    this.position = position;
    this.time = 0;
    this.panic = 0;
    this.told = {};
    this.boards = [];
    const { x, y, turn = 0 } = bane.things.find((t) => t.type === 'speil');
    this.group.rotation.y = -turn * (Math.PI / 2);
    if (!ADMIN) bane.seal(turn % 2 === 1, turn === 1 ? x + 1 : x, turn === 2 ? y + 1 : y); // bare admin går gjennom speilet
    this.group.position.set((x + 0.5) * CELL, 0, (y + 0.5) * CELL);
    this.group.translateZ(-CELL / 2);
    this.group.updateMatrixWorld(true);
    this.metal = look.prop('#6f7a7d', { light: LIGHT, shine: 0.7 });
    this.dark = look.prop('#2b3134', { light: LIGHT, shine: 0.5 });
    this.redMetal = look.prop('#5a5f62', { light: RED, shine: 0.7 });
    this.redDark = look.prop('#23272a', { light: RED, shine: 0.6 });
    this.screens = monitors();
    this.mirror = new Mirror(this.group, { haunted: true, within: [WIDE[0] - 0.3, OPENING.x + 0.3, -0.3, DEEP + 0.3] });
    this.group.add(this.mirror.mesh);
    const kit = new Kit();
    this.frame();
    this.makeTable();
    this.makePipes(kit);
    // Lyslister under taket i stua. Den første gangen er lobbyen mørk.
    if (!firstVisit()) this.group.add(ledges([[WIDE[0], DEEP / 2, DEEP - 0.3, Math.PI / 2], [(WIDE[0] + WIDE[1]) / 2, 0, WIDE[1] - WIDE[0] - 0.3, 0], [(WIDE[0] + WIDE[1]) / 2, DEEP, WIDE[1] - WIDE[0] - 0.3, Math.PI], [WIDE[1], 13, 9.7, -Math.PI / 2]], 3.2, 0.1, ICE));
    this.group.add(...kit.meshes());
    this.makeDoor();
    this.makeFarWall();
    const closed = firstVisit();
    this.port = new WardrobeDoor(this, this.wall(this.group, WARDROBE.back.x, WARDROBE.z[1], 0), (now) => this.openWardrobe(now));
    this.toys = new Toys(this, this.group.worldToLocal(this.position.clone()).z);
    this.pals = new Pals(this);
    // Dyret ditt og dyrene til de andre. Gulvet er flatt overalt her.
    this.pets = new PetsAlong(this.game, this.game.world.group, { floor: () => 0, open: (x, z) => this.petRoom(x, z), clear: (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25); for (let i = 1; i < n; i++) if (!this.petRoom(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; } });
    this.pets.busy = () => Boolean(this.toys.held.L || this.toys.held.R || this.toys.aim); // da har du en annen leke i hendene
    if (wasHome()) this.followers = new Followers(this);
    if (folkComes()) this.folk = new LobbyFolk(this);
    this.sofa = new SofaCorner(this);
    if (!closed) this.arcade = new ArcadeMachine(this);
    if (!closed) this.shop = new Shop(this.game, this.wall(this.group, SHOP.x, SHOP.z, SHOP.turn));
    const station = (along) => { const { x, z, turn } = beside(SCORES, along); return this.wall(this.group, x, z, turn); };
    if (!closed) this.yours = new YourBoard(this.game, station(SCORES.you));
    this.rank = new RankBoard(this.game, station(SCORES.board));
    // Vennetavla henger ved siden av speilet, så du ser den der du våkner.
    if (roomsOpen()) this.rooms = new RoomBoard(this.game, this.wall(this.group, FRIENDS.x, FRIENDS.z, 0));
    this.signs = new LobbySigns(this.group);
    // Inne i portalhallen, på veggen mellom den og stua, og innerst.
    if (guestsWelcome()) this.guests = new GuestSign(this.quest, this.wall(this.group, HALL.x[0], 1, Math.PI / 2));
    this.hatch = new DeckDoor(this); // soldekket
    this.best = new TopBoard(this.wall(this.group, HALL.x[1] - 1.3, HALL.z[1], Math.PI));
    if (closed) {
      const shut = new Shutters();
      shut.add(this.wall(this.group, SHOP.x, SHOP.z, SHOP.turn), { wide: WIDTH });
      shut.add(this.wall(this.group, -2, 0, 0), { wide: 1.5 });
      this.toys.close();
      shut.lid(this.group);
    } else {
      const [shelf, corner] = [this.wall(this.group, -2, 0, 0), this.wall(this.group, KENNEL.x, KENNEL.z, KENNEL.turn)];
      this.book = new Book(this.game, shelf);
      this.max = new MaxCorner(this, corner);
      this.far = [shelf, corner, this.max.group];
    }
    if (wasHome()) {
      const spot = this.wall(this.group, KENNEL.x, KENNEL.z, KENNEL.turn);
      spot.position.y = 1.72;
      spot.translateZ(0.14);
      this.portrait = new Portrait(spot);
    }
    // Det bak speilet tegnes bare når du er der, for fra lobbyen er speilet tett.
    this.hidden = new THREE.Group();
    this.group.add(this.hidden);
    this.makeDesk();
    this.makeWatch();
    this.makeHammer();
    this.makePlayers();
    this.makeComputer();
    this.fittings().catch((error) => { console.error(error); });
  }

  // Rørene i taket, skapene, konsollen og vifta. De kommer på plass når fila er lastet.
  async fittings() {
    const { bane, game, group } = this;
    const parts = await loadFittings(game.renderer);
    if (this.gone) return;
    const { light } = game.world;
    const turned = group.rotation.y;
    const at = (x, z) => { const p = group.localToWorld(new THREE.Vector3(x, 0, z)); return { x: p.x, z: p.z }; };
    const places = FITTINGS.map(([name, x, z, turn]) => ({ name, ...at(x, z), turn: turn + turned }));
    // Taket: kanalen går på langs av rommet, men ikke der lampene er.
    // Mot hallen er taket fritt, så skiltene i åpningen synes.
    for (let x = WIDE[0] + 1; x < 1; x += 2) for (let z = 4; z < DEEP; z += 2) {
      const p = at(x, z);
      const lit = bane.things.some((t) => t.type === 'lampe' && [-0.9, 0.9].some((d) => { const q = at(x, z + d); return t.x === Math.floor(q.x / CELL) && t.y === Math.floor(q.z / CELL); }));
      if (!lit && !(x < -1 && Math.abs(z - STORY.z) < 2)) places.push({ name: x > 0 && x < 2 ? 'tak-a' : 'tak-b', ...p, y: HUNG, turn: turned, out: 0 });
    }
    places.push({ name: 'vifte', ...at(-2.3, DEEP - 0.1), turn: Math.PI + turned });
    this.fan = fan(parts, light, { ...at(-2.3, DEEP - 0.1), turn: Math.PI + turned });
    this.loose = new THREE.Group();
    this.loose.add(...fit(parts, light, places), this.fan);
    const side = (turn) => Math.abs(Math.sin(turn + turned)) > 0.5;
    this.loose.add(look.contacts(FITTINGS.map(([, x, z, turn, wide, deep]) => { const p = at(x + Math.sin(turn) * deep / 2, z); return { at: [p.x, 0.012, p.z], wide: side(turn) ? [deep * 0.8, wide * 0.65] : [wide * 0.65, deep * 0.8] }; })));
    game.world.group.add(this.loose);
    const { furniture } = bane;
    if (furniture && !furniture.lobby) {
      furniture.lobby = true;
      furniture.add(FITTINGS.map(([, x, z, turn, wide, deep]) => ({ ...at(x + Math.sin(turn) * deep / 2, z), turn: turn + turned, wide, deep, high: 1.4 })));
      furniture.add(PILLARS.map((p) => ({ ...at(STORY.x + p.deep / 2, STORY.z + p.along), turn: turned, wide: p.deep, deep: p.wide, high: p.high })));
      const stage = beside(SHOP, STAGE.x, 0.5);
      if (this.shop) furniture.add([{ ...at(stage.x, stage.z), turn: turned, wide: 1, deep: STAGE.wide, high: 1.4 }]); // scenen i butikken
      furniture.add([{ ...at(CRATE.x, CRATE.z), turn: turned, wide: CW * 2, deep: CD * 2, high: FLOOR }, ...[...BLOCKS, ...CORNERS].map((b) => ({ ...b, ...at(b.x, b.z), turn: turned }))]);
      // Skapet innerst, se makeFarWall: sidene på det, og dørene som er slått opp.
      for (const s of [-1, 1]) furniture.add([{ ...at(CABINET.x - s * 0.95, DEEP - 0.32), turn: turned, wide: 0.06, deep: 0.6, high: 2.15 }, { ...at(CABINET.x - s * 1.115, DEEP - 1.046), turn: turned + Math.PI + s * 1.9, wide: 0.9, deep: 0.06, high: 2.1 }]);
    }
    game.cold = true;
  }

  // Et sted ved en vegg. Der er x bortover veggen og z ut fra den.
  wall(parent, x, z, turn) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    parent.add(g);
    return g;
  }

  // En tegning som henger et sted. draw får pennen.
  board(parent, [w, h], [px, py], place, draw) {
    const d = drawing(px, py);
    draw(d.pen, px, py);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: d.map, transparent: true }));
    mesh.position.set(...place);
    parent.add(mesh);
    this.boards.push(d.map);
    return { ...d, mesh };
  }

  // --- Lobbyen ---

  frame() {
    this.group.add(piece('lobby', 'speil', { light: ROOM }));
    // Fra baksiden er speilet et vindu inn til lobbyen.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2, HEIGHT), new THREE.MeshBasicMaterial({ color: '#0c2a26', transparent: true, opacity: 0.45, depthWrite: false }));
    glass.rotation.y = Math.PI;
    glass.position.set(0, HEIGHT / 2, 0.05);
    this.group.add(glass);
  }

  // Fra enden med TV-en ser man hele stua på en gang. Bordet, kassa og alt det andre smått ved speilet er da for langt unna til å ses,
  // og bakvegg.js styrer visible, så dette går på laget. Tavlene blir stående.
  hideSmall(on) {
    if (on === Boolean(this.small)) return;
    if (!on) { for (const [m, mask] of this.small) m.layers.mask = mask; this.small = null; return; }
    this.small = [];
    const at = new THREE.Vector3();
    this.group.traverse((m) => {
      if (!m.isMesh || m.userData.loose || m.geometry.type === 'PlaneGeometry') return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const { center, radius } = m.geometry.boundingSphere;
      this.group.worldToLocal(at.copy(center).applyMatrix4(m.matrixWorld));
      if (!(radius < 1.15) || at.z < -1 || at.z > 4.2 || at.x > OPENING.x) return;
      this.small.push([m, m.layers.mask]);
      m.layers.mask = 0;
    });
  }

  // Bordet står på langs, med en krakk på hver side.
  makeTable() {
    const { z } = this.group.worldToLocal(this.position.clone());
    this.group.add(piece('lobby', 'bord', { light: ROOM }).translateZ(z));
    const turned = Math.abs(Math.sin(this.group.rotation.y)) > 0.5;
    this.group.add(look.contacts([[0, z, 0.75, 1.5], [-0.78, z, 0.32, 1.1], [0.78, z, 0.32, 1.1], [CABINET.x, DEEP - 0.3, 1.1, 0.45]].map(([x, along, a, b]) => ({ at: this.group.localToWorld(new THREE.Vector3(x, 0.012, along)).toArray(), wide: turned ? [b, a] : [a, b] }))));
    for (const s of [-1, 1]) {
      const stool = piece('lobby', 'krakk', { light: ROOM });
      stool.position.set(s * 0.78, 0, z);
      this.group.add(stool);
    }
  }

  makePipes(kit) {
    for (const [x, r] of [[WIDE[1] - 0.18, 0.09], [WIDE[1] - 0.4, 0.05], [WIDE[0] + 0.12, 0.07]]) kit.add(this.metal, new THREE.CylinderGeometry(r, r, DEEP, 10), [x, LOFT - 0.1, DEEP / 2], [Math.PI / 2, 0, 0]);
  }

  // Garderoben lages ikke før den er åpen. now er når den var det fra før.
  openWardrobe(now) {
    this.wardrobe = new Wardrobe(this.game, this.wall(this.group, WARDROBE.back.x, WARDROBE.back.z, WARDROBE.back.turn));
    this.hats = firstVisit() ? null : new HatWall(this.game, this.wardrobe.hatPlace);
    if (now) return;
    this.signs.dispose();
    this.signs.mesh.removeFromParent();
    this.signs = new LobbySigns(this.group); // nå er skiltet til garderoben med
    this.game.cold = true;
  }

  // Den første gangen viser et merke på skjermen hvor historien begynner. Se skjermsikte.js.
  get beacon() {
    const { game } = this;
    if (game.inVR || !firstVisit() || !this.gate || game.mate?.caged || this.gate.worldToLocal(game.head.clone()).z < 0.3) return null; // Mango skal ut av buret først, og ute i gangen trengs det ikke
    const at = this.gate.getWorldPosition(new THREE.Vector3());
    return Math.hypot(at.x - game.head.x, at.z - game.head.z) > 1.5 ? { x: at.x, y: at.y + 1.5, z: at.z, name: 'START STORY' } : null;
  }

  // Porten til usafe sone, midt på langveggen. Kraftfeltet står i åpningen, og klokka over viser hvor lenge det holder.
  makeDoor() {
    const g = this.gate = this.wall(this.group, STORY.x, STORY.z, Math.PI / 2);
    this.story = new StoryPort(g, firstVisit()); // den første gangen lyser den svakt og uten navn, se startvei.js
    this.clock = this.board(g, CLOCK.size, [512, 128], CLOCK.at, () => {});
    this.tick();
  }

  // Benken og skapet står i den andre enden. Skapet står åpent, og inni er veien til den store jungelen, se skjult.js.
  makeFarWall() {
    const { dark } = this;
    const cabinet = this.wall(this.group, CABINET.x, CABINET.z, CABINET.turn); // her er x motsatt vei
    const frame = worn.metal('#3c4444', LIGHT, { rust: 0.6 });
    const steel = worn.metal('#5f685e', LIGHT, { rust: 0.6, size: 1.7, shift: [0.55, 0.42] });
    const vine = look.prop('#3f7a2c', { light: [0.5, 0.75, 0.4], glow: 0.05 });
    const parts = new Kit();
    parts.box(frame, [1.9, 2.15, 0.05], [0, 1.075, 0.05]);
    for (const s of [-1, 1]) parts.box(frame, [0.06, 2.15, 0.6], [s * 0.95, 1.075, 0.32]);
    for (const h of [0.03, 2.13]) parts.box(frame, [1.9, 0.06, 0.6], [0, h, 0.32]);
    // Dørene er slått helt opp, så det er god plass inn.
    for (const s of [-1, 1]) {
      const door = new Kit();
      door.box(steel, [0.9, 2.02, 0.04], [-s * 0.45, 1.08, 0]);
      for (const h of [0.1, 2.06]) door.box(steel, [0.9, 0.05, 0.06], [-s * 0.45, h, 0]);
      for (const x of [0.03, 0.87]) door.box(steel, [0.05, 1.92, 0.06], [-s * x, 1.08, 0]);
      for (const h of [0.35, 1.8]) door.box(frame, [0.05, 0.16, 0.08], [0, h, 0]);
      for (let i = 0; i < 4; i++) door.box(dark, [0.34, 0.018, 0.05], [-s * 0.45, 1.72 + i * 0.06, 0]);
      for (const [material, list] of door.lists) for (const part of list) parts.add(material, part, [s * 0.97, 0, 0.62], [0, s * 1.9, 0]);
    }
    // Lianer har vokst ut av skapet.
    for (let i = 0; i < 9; i++) {
      const x = -0.86 + i * 0.215;
      const long = 0.25 + 0.5 * roll(i + 3) + (i % 8 ? 0 : 0.9);
      parts.add(vine, new THREE.CylinderGeometry(0.012, 0.008, long, 6), [x, 2.1 - long / 2, 0.64 + 0.03 * roll(i)]);
      for (let k = 0; k < long * 9; k++) parts.add(vine, new THREE.SphereGeometry(0.05, 8, 5).scale(0.62, 1.25, 0.2), [x + 0.04 * (k % 2 ? 1 : -1), 2.05 - k * 0.11, 0.66 + 0.02 * roll(k + i)], [0.4, roll(k * 3 + i) * 2, k % 2 ? 0.8 : -0.8]);
    }
    // Skiltet henger ned fra taket, foran lyset.
    for (const s of [-1, 1]) parts.box(frame, [0.012, 0.6, 0.012], [s * 0.55, 2.8, 1.19]);
    parts.box(frame, [1.36, 0.32, 0.02], [0, 2.42, 1.185]);
    cabinet.add(...parts.meshes());
    this.jungle = this.board(cabinet, [1.3, 0.26], [640, 128], [0, 2.42, 1.2], () => {});
    this.jungleSign();
  }

  // Skiltet over skapet. Er jungelen stengt, står det hva som skal til.
  jungleSign() {
    const { pen, map } = this.jungle;
    pen.fillStyle = '#233018';
    pen.fillRect(0, 0, 640, 128);
    pen.fillStyle = '#c9f08a';
    pen.font = '900 92px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    if (isOpen('jungel')) { pen.fillText('THE JUNGLE', 320, 68, 600); map.needsUpdate = true; return; }
    pen.font = '900 70px ui-rounded, system-ui, sans-serif';
    pen.fillText('THE JUNGLE', 320, 46, 600);
    pen.fillStyle = '#ffd257';
    pen.font = '800 38px ui-rounded, system-ui, sans-serif';
    pen.fillText(hintOf('jungel').toUpperCase(), 320, 100, 600);
    map.needsUpdate = true;
  }

  // --- Bak speilet ---

  // Den nærmeste fløyen til høyre: pulten med de fire knappene og den store skjermen.
  makeDesk() {
    const g = this.wall(this.hidden, WING, -3, -Math.PI / 2);
    g.add(piece('kontroll', 'pult', { light: DECK }));
    this.main = this.board(g, [1.86, 0.93], [1024, 512], [0, 1.55, 0.105], () => {});
    const kit = new Kit();
    for (const s of [-1, 1]) for (const [i, z] of [1.5, 2.75].entries()) for (const y of [0.95, 1.65]) {
      kit.add(this.screens, monitor(0.98, 0.58, [2, 0, 1, 3, 0, 1, 3, 2][(s > 0) * 4 + i * 2 + (y > 1)]), [s * 0.912, y, z], [0, -s * Math.PI / 2, 0]);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box(this.redDark, [0.04, 0.08, 0.05], [s * 0.96, 0.61, 1.5 + i * 0.4]); // pluggene til kablene
    g.add(...kit.meshes());
    const lean = 0.35;
    const onDesk = (x, along, up) => [x, 0.52 - Math.sin(lean) * along + Math.cos(lean) * up, 0.52 + Math.cos(lean) * along + Math.sin(lean) * up];
    this.buttons = new Buttons(this.game, BUTTONS.map(([colour], i) => {
      const button = this.button(g, colour, new THREE.Vector3(...onDesk((i - 1.5) * 0.4, 0.02, i === 3 ? 0.044 : 0.054)), i === 3 ? 'sopp' : 'knapp');
      button.mesh.rotation.x = lean;
      return button;
    }));
    this.show = 'MAP';
    this.wait = 0;
    this.drawMain();
  }

  button(parent, colour, place, shape = 'knapp') {
    const mesh = piece('kontroll', shape, { colour, glow: 0.5, lit: 0, light: DECK });
    const { material } = mesh;
    mesh.position.copy(place);
    parent.add(mesh);
    return { mesh, material, place, down: 0 };
  }

  // Den nærmeste fløyen til venstre: skap fulle av lamper, øyne på skjermene, og en stol som er tom. Den snur seg etter deg.
  makeWatch() {
    const g = this.wall(this.hidden, -WING, -3, Math.PI / 2);
    const dark = this.redDark;
    const kit = new Kit();
    for (const s of [-1, 1]) {
      const rack = piece('kontroll', 'skap', { light: DECK });
      rack.position.x = s * 0.48;
      g.add(rack);
      // Diodene sitter i en glipe til høyre på hver skuff.
      let y = 0.1;
      for (let i = 0; y < 2.05; i++) {
        const tall = UNITS[i % UNITS.length];
        const lamps = monitor(0.166, tall * 0.6, 4);
        for (let k = 0; k < 4; k++) lamps.attributes.uv.setY(k, (y + tall * (0.2 + 0.6 * lamps.attributes.uv.getY(k))) / 2.2);
        kit.add(this.screens, lamps, [s * 0.48 + 0.23, y + tall / 2, 0.4935]);
        y += tall;
      }
      kit.box(dark, [0.05, 0.66, 1.06], [s * 0.97, 1.4, 2]);
      kit.add(this.screens, monitor(0.98, 0.58, 1), [s * 0.94, 1.4, 2], [0, -s * Math.PI / 2, 0]);
    }
    g.add(...kit.meshes());
    this.chair = new THREE.Group();
    this.chair.add(piece('kontroll', 'stol', { light: DECK }));
    this.chair.position.set(0, 0, 1.4);
    this.chair.rotation.y = Math.PI;
    this.chairTurn = this.group.rotation.y + g.rotation.y;
    g.add(this.chair);
  }

  // Innerst i gangen henger bann-hammeren, med en lapp i en snor. Den kan tas med (hammer.js).
  makeHammer() {
    const g = this.wall(this.hidden, 0, HALLWAY, 0);
    const kit = new Kit();
    const wood = worn.wood('#d8b89a', [0.6, 0.4, 0.34], { board: 0.3, low: -0.15, upright: true });
    kit.box(worn.metal('#1f2224', [0.6, 0.3, 0.27], { rust: 0.3 }), [1.3, 1.75, 0.06], [0, 1.2, 0.03]);
    for (const s of [-1, 1]) kit.box(this.redMetal, [0.05, 0.05, 0.3], [s * 0.1, 1.47, 0.18]);
    g.add(...kit.meshes());
    // Selve hammeren er for seg, med neven i origo, så den kan tas ned.
    const home = new THREE.Group();
    home.position.set(0, 0.86, 0.24);
    g.add(home);
    const model = new THREE.Group();
    const loose = new Kit();
    model.add(crafted(hammerCraft).mesh(paint()));
    const cord = new THREE.CatmullRomCurve3([[0, -0.12, 0], [0.07, -0.18, 0.01], [-0.03, -0.26, 0.01], [0.08, -0.34, 0.01]].map((p) => new THREE.Vector3(...p)));
    loose.add(wood, new THREE.TubeGeometry(cord, 16, 0.007, 5), [0, 0, 0]);
    model.add(...loose.meshes());
    this.board(model, [0.36, 0.18], [256, 128], [0.08, -0.42, 0.02], (pen) => {
      pen.fillStyle = '#d9cfae';
      pen.beginPath();
      pen.roundRect(2, 2, 252, 124, 22);
      pen.fill();
      pen.fillStyle = '#a3140a';
      pen.font = '900 84px system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('BAN', 128, 68);
    });
    this.hammer = new BanHammer(this.game, this.bane, model, home);
    // Kom du tilbake med den, er det den samme som henger her, og du har den fortsatt.
    const { banner } = this.game;
    this.game.loseBanner?.();
    if (banner?.side) this.hammer.take(banner.side);
  }

  // Den innerste fløyen til høyre: lista over spillerne. Er du i et rom med venner, står de her også.
  makePlayers() {
    const g = this.wall(this.hidden, WING, -7, -Math.PI / 2);
    g.add(piece('kontroll', 'ramme', { light: BLUE }).translateY(1.2));
    this.players = this.board(g, [1.5, 1.9], [768, 973], [0, 1.2, 0.04], () => {});
    this.drawPlayers();
  }

  drawPlayers() {
    const { pen, map } = this.players;
    const { width: w, height: h } = map.image;
    const { room } = this.game.together;
    this.counted = room.stamp;
    const seats = room.inside ? [room.seat, ...room.people.keys()] : [null];
    blank(pen, w, h);
    write(pen, 'PLAYERS', 50, 84, 60, ON, { weight: 700 });
    write(pen, `${seats.length}/${room.open ? placesIn(room.place) : SEATS_IN}`, w - 50, 84, 60, DIM, { align: 'right' });
    pen.fillStyle = DIM;
    pen.fillRect(50, 140, w - 100, 3);
    for (let i = 0; i < 4; i++) {
      const here = i < seats.length;
      const y = 236 + i * 158;
      pen.strokeStyle = here ? ON : '#1d3f2e';
      pen.lineWidth = 3;
      pen.strokeRect(50, y - 58, w - 100, 116);
      write(pen, `0${i + 1}`, 80, y + 3, 40, DIM);
      write(pen, !here ? 'EMPTY' : i ? room.nameOf(seats[i]).toUpperCase() : 'YOU', 170, y + 3, 56, here ? ON : DIM, { weight: 700, room: w - 380 });
      if (here) write(pen, 'ALIVE', w - 80, y + 3, 34, ON, { align: 'right' });
    }
    if (seats.length < SEATS_IN) write(pen, 'WAITING FOR OTHERS', 50, 890, 34, DIM);
    map.needsUpdate = true;
  }

  // Datamaskinen står ved siden av lista, langs veggen i samme fløy.
  makeComputer() {
    const g = this.wall(this.hidden, 2.7, -7.94, 0);
    this.computer = new OwnerComputer(this.game, g);
    this.computerAt = new THREE.Vector2(2.7, -7.3);
  }

  // Den innerste fløyen til venstre: den samme garderoben som i hallen, men her er alle åpne.
  makeFigures() {
    this.figures = new Wardrobe(this.game, this.wall(this.hidden, -WING, -7, Math.PI / 2), { side: 1, along: 2.1, free: true });
  }

  // Alle speilene her. De henger i hvert sitt rom, og spillet tegner det du ser i.
  get mirrors() { return [this.mirror, this.figures?.mirror, this.wardrobe?.mirror].filter(Boolean); }

  press(i) {
    const { game } = this;
    this.buttons.list[i].down = 1;
    game.sound.once('knapp');
    this.show = BUTTONS[i][1];
    this.wait = 0;
    if (i === 3) { // du ble advart
      this.panic = 5;
      game.sound.once('alarm');
      game.sound.once('hvisking');
      game.say('They know where you are.', 4);
    }
  }

  // Den store skjermen.
  drawMain() {
    const { pen, map } = this.main;
    const { game, bane } = this;
    const text = (words, x, y, size = 34, colour = ON, align = 'left') => write(pen, words, x, y, size, colour, { align, weight: 700 });
    blank(pen, 1024, 512);
    const beasts = (game.hunters ?? []).map((m) => ({ x: m.x, z: m.z, far: Math.hypot(m.x - game.head.x, m.z - game.head.z), state: m.state })).sort((a, b) => a.far - b.far);
    if (this.show === 'MAP') {
      const s = 15;
      const [ox, oy] = [16, 16];
      const mark = (px, pz, r, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(ox + (px / CELL) * s, oy + (pz / CELL) * s, r, 0, 7); pen.fill(); };
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.floorAt(x, y)) {
        pen.fillStyle = bane.waterAt(x, y) ? '#0b2c36' : bane.holeAt(x, y) ? '#000' : '#0c2419';
        pen.fillRect(ox + x * s, oy + y * s, s, s);
      }
      pen.strokeStyle = '#58b486';
      pen.lineWidth = 2;
      pen.beginPath();
      for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) for (const v of [true, false]) if (bane.edge(v, x, y) % 2) {
        pen.moveTo(ox + x * s, oy + y * s);
        pen.lineTo(ox + (x + !v) * s, oy + (y + v) * s);
      }
      pen.stroke();
      pen.lineWidth = 1;
      for (const i of this.quest.items) if (i.kind === 'bit' && !i.taken) mark(i.home.x, i.home.z, 7, '#ffc46a');
      for (const m of beasts) mark(m.x, m.z, 9, BAD);
      mark(game.head.x, game.head.z, 6, '#fff');
      text('SURVEILLANCE', 540, 54, 40);
      text('SECTOR 03 / LIVE', 540, 96, 24, DIM);
      for (const [i, [colour, words]] of [['#fff', 'YOU'], ['#ffc46a', 'KEY PIECES'], [BAD, 'THE HUNTERS']].entries()) {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.arc(556, 148 + i * 60, 10, 0, 7);
        pen.fill();
        text(words, 584, 150 + i * 60, 30);
      }
    } else if (this.show === 'THEM') {
      text('THE HUNTERS', 60, 66, 46);
      beasts.forEach((m, i) => {
        const colour = m.state === 'jager' ? BAD : ON;
        text(`NO. ${i + 1}`, 60, 166 + i * 80, 40, colour);
        text(`${Math.round(m.far)} METRES`, 280, 166 + i * 80, 40, colour);
        text(m.state === 'jager' ? 'HAS SEEN YOU' : 'SEARCHING', 620, 166 + i * 80, 40, colour);
      });
      if (!beasts.length) text('NONE ARE AWAKE', 60, 180, 44);
    } else if (this.show === 'YOU') {
      text('SUBJECT NO. 4,771', 60, 66, 46);
      ['SPECIES: APE', 'TAKEN FROM: THE JUNGLE', `LIVES LEFT: ${this.quest.lives}`, 'STATUS: AWAKE', 'THE OTHER 4,770: GONE'].forEach((l, i) => text(l, 60, 156 + i * 66, 38));
    } else {
      text('WE SEE YOU', 512, 256, 120, BAD, 'center');
    }
    map.needsUpdate = true;
  }

  // Klokka over døra viser hvor lenge kraftfeltet holder.
  tick() {
    const { left } = this.quest;
    const s = Math.ceil(left);
    if (s === this.shown) return;
    this.shown = s;
    const { pen, map } = this.clock;
    const colour = s > 60 ? ON : BAD;
    blank(pen, 512, 128);
    write(pen, 'FORCE', 22, 44, 34, colour, { weight: 700 });
    write(pen, 'FIELD', 22, 86, 34, colour, { weight: 700 });
    write(pen, s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'GONE', 494, 68, 100, colour, { align: 'right', weight: 700 });
    map.needsUpdate = true;
  }

  // Sier noe når du er nær en ting, men ikke om og om igjen.
  tell(name, near, words, sound) {
    if (!near || this.time < (this.told[name] ?? 0)) return;
    this.told[name] = this.time + 45;
    this.game.say(words, 4);
    if (sound) this.game.sound.once(sound);
  }

  // Er spilleren i lobbyen, bak speilet eller ute? Brukes av musikken.
  // Kan dyret ditt stå her? Stedet er i verden.
  petRoom(x, z) {
    const { bane } = this;
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (!bane.isInside(x, z) || bane.floorAt(i, j) !== LOBBY || bane.furniture?.touches(x, 0.1, z, 0.14)) return false;
    for (const [dx, dz] of [[0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]]) if (bane.wallsBetween(x, z, x + dx, z + dz)) return false;
    return !this.pals.blocks(x, z);
  }

  where() {
    const { head } = this.game;
    if (this.bane.floorAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL)) !== LOBBY) return 'ute';
    const { x, z } = this.group.worldToLocal(head.clone());
    return z < 0 && x < HALL.x[0] ? 'bak' : 'lobby'; // garderoben ligger like langt bak speilet som gangen
  }

  // Hvor høyt du sitter eller står når du er på en krakk i kjøkkenkroken eller på scenen. Stedet er i verden.
  seatAt(x, z) {
    if (x < SEATS.x[0] || x > SEATS.x[1] || z < SEATS.z[0] || z > SEATS.z[1]) return 0;
    const p = this.group.worldToLocal(seat.set(x, 0, z));
    return raised(p.x, p.z);
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.tick();
    this.group.visible = game.head.distanceTo(this.position) < FAR || this.hatch.inside;
    this.pals.update(delta);
    this.followers?.update(delta);
    this.pets.update(delta, this.where() !== 'ute' && !game.trip);
    this.folk?.update(delta);
    if (!this.group.visible) return;
    if (!this.figures && ADMIN) this.makeFigures(); // bare admin kommer hit
    this.hatch.update(delta);
    this.sofa.update(delta);
    this.arcade?.update(delta);
    this.shop?.update(delta);
    this.max?.update(delta);
    this.yours?.update(delta);
    this.story.update(delta);
    this.rank.update(delta);
    this.rooms?.update(delta);
    this.guests?.update(delta);
    this.best.update(delta);
    this.fan?.userData.spin(delta);
    wearHat(game.me, delta);
    crown(game.me, leads());
    this.mirror.watch(delta, game);
    const { x, z } = this.group.worldToLocal(game.head.clone());
    // Boka, Max og vifta er for små til å ses langt inne i hallen, og de er tunge å tegne.
    const deep = x > HALL.x[0] + 2;
    for (const g of this.far ?? []) g.visible = !deep; // max.update har akkurat satt sin
    if (this.hats) this.hats.root.visible = x > OPENING.x - 0.3; // de henger rundt hjørnet, og ses ikke fra stua
    if (this.far && z > 13) this.far[0].visible = false; // boka, fra enden med TV-en
    this.hideSmall(z > 13);
    for (const { figure, root } of [...this.pals.mates.map((m) => m.chimp), this.max?.max].filter(Boolean)) outline(figure, root.getWorldPosition(this.spot ??= new THREE.Vector3()).distanceTo(game.head) < 5);
    if (this.fan) this.fan.visible = !deep;
    this.hidden.visible = z < 0.1 && x < HALL.x[0];
    this.panic = Math.max(0, this.panic - delta);
    this.screens.uniforms.uPanic.value = Math.min(1, this.panic, (5 - this.panic) * 2);
    this.port.update(delta, this.group.worldToLocal(game.head.clone()));
    this.wardrobe?.update(delta);
    if (this.wardrobe?.group.visible) this.hats?.update(delta);
    if (z > 0) this.book?.update(delta);
    if (z > 0 || this.where() !== 'bak') return;
    const wing = Math.abs(x) < 0.7 ? '' : `${z > -5 ? 'nær' : 'langt'} ${x > 0 ? 'høyre' : 'venstre'}`;
    const { buttons } = this;
    const i = wing === 'nær høyre' ? buttons.read() : -1;
    if (wing !== 'nær høyre') buttons.clicked = false;
    if (i >= 0) this.press(i);
    buttons.spring(delta);
    for (const b of buttons.list) b.material.uniforms.uGlow.value = 0.5 + b.down;
    this.figures?.update(delta);
    this.computer.update(delta, Math.hypot(x - this.computerAt.x, z - this.computerAt.y) < 1.1);
    this.tell('hammer', !this.hammer.side && z < HALLWAY + 1.9 && Math.abs(x) < 1, 'The ban hammer.\nTake it.');
    this.tell('players', wing === 'langt høyre' && x > 3.6 && game.together.room.alone, 'Nobody is here.\nYou think.');
    const seat = this.chair.getWorldPosition(new THREE.Vector3());
    const want = Math.atan2(game.head.x - seat.x, game.head.z - seat.z) - this.chairTurn;
    const off = Math.atan2(Math.sin(want - this.chair.rotation.y), Math.cos(want - this.chair.rotation.y));
    this.chair.rotation.y += off * Math.min(1, delta * 0.6);
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = 0.5;
    if (this.counted !== game.together.room.stamp) this.drawPlayers();
    this.drawMain();
  }

  dispose() {
    this.gone = true;
    this.loose?.removeFromParent();
    this.loose?.traverse((o) => o.geometry?.dispose());
    this.mirror.dispose();
    this.rooms?.dispose();
    this.signs.dispose();
    this.guests?.dispose();
    this.best.dispose();
    // Har du banhammeren i hånden når du går gjennom en portal, blir den med.
    if (this.hammer.side && this.game.travelling && this.game.thump) {
      this.game.loseBanner();
      this.game.banner = this.hammer;
      this.hammer.travel();
    } else this.hammer.dispose();
    this.buttons.dispose();
    this.port.dispose();
    this.wardrobe?.dispose();
    this.hats?.dispose();
    letDown(this.game.me);
    this.sofa.dispose();
    this.arcade?.dispose();
    this.shop?.dispose();
    this.max?.dispose();
    this.portrait?.dispose();
    this.yours?.dispose();
    this.rank.dispose();
    this.pals.dispose();
    this.followers?.dispose();
    this.pets.dispose();
    this.folk?.dispose();
    this.hatch.dispose();
    this.toys.dispose();
    this.book?.dispose();
    this.computer.dispose();
    this.figures?.dispose();
    for (const map of this.boards) map.dispose();
  }
}
