// Portalhallen i lobbyen: én portal for hver modus, med navnet over og de tre beste rundene ved siden av.
// Hvor de står, er bestemt i plantegning.js. Går du bort til en, kommer panelet i portalpanel.js, og der velger du før du går inn.
//
// Noen moduser deler portal. Da bytter bildet inne i den mellom dem, hver har sin egen tavle, og på panelet velger du hvilken du vil spille.
// g.key er den som er valgt, g.games er alle, og g.shown er den som vises i portalen akkurat nå.
//
// Alle portalene tegnes sammen: rammene er én form, virvlene én, skinnet på gulvet én, og alle skiltene ligger på ett bilde.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, LOBBY, SIZE } from './bane.js';
import { onChange } from './figurer.js';
import * as look from './flater.js';
import { firstVisit, hintOf, isGift, isOpen, unreleased } from './laaser.js';
import { MODES } from './moduser.js';
import { bar } from './lysramme.js';
import { playing } from './navn.js';
import { isYou, nameOf, stamp } from './samlet.js';
import { LEVELS } from './nivaa.js';
import { BENCHES, GATES, HALL } from './plantegning.js';
import { GatePanel, glassOf, playsWith } from './portalpanel.js';
import { opening, pool } from './portaler.js';
import { roomsOpen } from './rom.js';
import { CASES } from './scene.js';
import { roll } from './smaatt.js';
import * as style from './tavlestil.js';
import { LISTS, latestRound, topOf } from './toppliste.js';
import { pick, put } from './valg.js';

const LIGHT = [0.42, 0.44, 0.42];
const [HOLE, TALL] = [0.83, 1.96];      // halve bredden av åpningen, og høyden
const ROUND = 0.42;                     // hjørnene øverst
const RIM = 0.14;                       // bredden på rammen
const DEEP = 0.2;
const SIGN = { wide: 1.96, high: 0.36, y: 2.33, out: 0.15 };
const BOARD = { wide: 1.36, high: 1.5, y: 1.1, out: 0.075, along: 1.86 }; // along er hvor langt til siden for portalen den henger
const [SHEET, ACROSS, TILE] = [2048, 3, 682];   // bildet med alle skiltene, og plassen hver modus har
const DOTS = [682, 126, 500, 552];              // skiltet og tavla i punkter
const WHITE = [600, 400];                       // en hvit flekk der det ikke står noe
const ASLEEP = [0.16, 0.8];             // første gang: hvor sterkt de lyser, og hvor tomme de er
const OPENS = 2.2;                      // sekunder en portal bruker på å våkne
const ROUNDED = 1.06;                   // tavla rundt hjørnet: hvor langt ut fra veggen med portalen midten er
const TONES = { bossjakt: [1, 0.08, 0.42] }; // fargen til dem som ikke er først i sin portal
const [STAYS, TURNS] = [7, 1.3];        // sekunder hver av dem vises i en portal de deler, og hvor lenge byttet varer
const PALEST = '#dff8ff';                // hjørnene på lyslistene
const MEDALS = ['#ffc94d', '#d5dde0', '#d58b52'];

const smooth = (t) => t * t * (3 - 2 * t);
const modeOf = (key) => MODES.find((m) => m.key === key);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Et rektangel med runde hjørner øverst, åpent mot gulvet.
function arch(half, high, round, way = new THREE.Shape()) {
  way.moveTo(-half, 0);
  way.lineTo(-half, high - round);
  way.absarc(-half + round, high - round, round, Math.PI, Math.PI / 2, true);
  way.lineTo(half - round, high);
  way.absarc(half - round, high - round, round, Math.PI / 2, 0, true);
  way.lineTo(half, 0);
  way.closePath();
  return way;
}

// Rammen rundt en portal, med festet til skiltet. x er til høyre når du ser mot portalen, og z er ut fra veggen.
function frame() {
  const shape = arch(HOLE + RIM, TALL + RIM, ROUND + RIM);
  shape.holes.push(arch(HOLE, TALL, ROUND, new THREE.Path()));
  const rim = new THREE.ExtrudeGeometry(shape, { depth: DEEP - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 6 });
  rim.setIndex([...Array(rim.attributes.position.count).keys()]);
  const list = [rim, box(SIGN.wide + 0.06, SIGN.high + 0.06, SIGN.out - 0.01, 0, SIGN.y, (SIGN.out - 0.01) / 2)];
  for (const s of [-1, 1]) list.push(box(RIM + 0.12, 0.16, DEEP + 0.1, s * (HOLE + RIM / 2), 0.08, (DEEP + 0.1) / 2), box(RIM + 0.05, 0.1, DEEP + 0.04, s * (HOLE + RIM / 2), 1.05, (DEEP + 0.04) / 2));
  return list;
}
const mount = ({ along, lift }) => box(BOARD.wide + 0.08, BOARD.high + 0.08, BOARD.out - 0.01, along, BOARD.y, (BOARD.out - 0.01) / 2 + lift);

// Det som er valgt der én portal har flere spill. Hvert av dem har sin egen liste.
const choicesNow = () => `${pick('kokos', 'play')} ${pick('monsteret', 'play')}`;

export class Gates {
  constructor(quest, bane) {
    Object.assign(this, { quest, game: quest.game, wait: 0, todo: [], level: firstVisit() ? 0.2 : 1, group: new THREE.Group() });
    this.gates = GATES.map((g) => {
      const thing = bane.things.find((t) => t.gate && t.to === g.to);
      const [bx, bz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][g.turn]; // inn i veggen
      // Der det er et rom på den andre siden, er veggen tykkere. Portalen må stå utenpå den, ellers er den gjemt inne i veggen.
      const deep = bane.floorAt(g.x + bx, g.y + bz) ? 0.44 : 0.49;
      const wall = new THREE.Vector3((g.x + 0.5 + bx * deep) * CELL, 0, (g.y + 0.5 + bz * deep) * CELL);
      const [right, out] = [new THREE.Vector3(-bz, 0, bx), new THREE.Vector3(-bx, 0, -bz)];
      const place = new THREE.Matrix4().makeBasis(right, new THREE.Vector3(0, 1, 0), out).setPosition(wall);
      // Tavla henger en rute bortenfor. Er veggen tykkere der enn ved portalen, må den lenger ut.
      const step = Math.sign(g.side);
      const lift = deep > 0.45 && bane.floorAt(g.x + bx - bz * step, g.y + bz + bx * step) ? 0.05 * CELL : 0;
      const games = [g.to, ...(g.also ?? [])];
      const boards = [{ key: g.to, place, along: g.side * BOARD.along, lift }];
      if (g.also) {
        const behind = bane.floorAt(g.x + bz, g.y - bx) ? 0.44 : 0.49;
        boards.push({ key: g.also[0], along: 0, lift: 0, place: place.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-behind * CELL, 0, ROUNDED)) });
      }
      const rgbs = Object.fromEntries(games.map((key) => [key, TONES[key] ?? g.rgb]));
      const gate = { games, rgbs, boards, thing, name: g.name, wall, right, out, place, dip: 0, since: 0, shut: games.some(isOpen) ? 0 : 1 };
      this.choose(gate, this.wanted(gate));
      gate.shown = gate.key;
      return gate;
    });
    // Skiltene og tavlene på bildet: én plass for hver tavle, og navnet på portalen ligger over den første.
    this.tiles = this.gates.flatMap((g) => g.boards.map((b, i) => ({ g, b, sign: !i })));
    this.build(bane);
    this.panel = new GatePanel(this);
    this.group.add(this.panel.mesh);
    this.off = onChange(() => { this.stale = true; }); // bildene av figurene kommer litt etter
    this.draw();
    this.colour();
  }

  get open() { return Boolean(this.panel.gate); }

  // Den du mest sannsynlig vil spille: der vennene dine er, ellers den du valgte sist, av dem som er åpne.
  wanted({ games }) {
    if (games.length < 2) return games[0];
    return games.find((key) => this.friends(key).length) ?? [pick('arena', 'game'), ...games].find((key) => games.includes(key) && isOpen(key)) ?? games[0];
  }

  choose(g, key) { Object.assign(g, { key, mode: modeOf(key), css: glassOf(g.rgbs[key]) }); }

  // Du valgte en av dem på panelet. Det huskes til neste gang.
  prefer(g, key) {
    this.choose(g, key);
    put('arena', 'game', key);
  }

  build(bane) {
    const { gates, group } = this;
    const cells = [];
    for (let y = 0; y < SIZE; y++) for (let x = Math.floor((10 + HALL.z[0]) / CELL); x < (10 + HALL.z[1]) / CELL; x++) if (y < (13 - HALL.x[0]) / CELL && bane.floorAt(x, y) === LOBBY) cells.push(y * SIZE + x);
    const add = (mesh) => { mesh.userData.cells = cells; group.add(mesh); return mesh; };
    const steel = look.join(gates.flatMap((g) => [...frame().map((part) => part.applyMatrix4(g.place)), ...g.boards.map((b) => mount(b).applyMatrix4(b.place))]));
    add(new THREE.Mesh(steel, look.prop('#4a5356', { light: LIGHT, shine: 0.65 })));

    // Benkene. De står på langs av hallen, med en plante i midten. Den er lav, så du ser garderoben over den.
    const [wood, leaves] = [[], []];
    const places = BENCHES.map(({ x, z }) => ({ x: 10 + z, z: 13 - x }));
    for (const [n, p] of places.entries()) {
      const put = (list, g) => list.push(g.translate(p.x, 0, p.z));
      for (const s of [-1, 1]) {
        for (const d of [-0.17, 0, 0.17]) put(wood, box(0.86, 0.045, 0.14, s * 0.76, 0.36, d));
        put(wood, box(0.06, 0.34, 0.44, s * 1.08, 0.17, 0));
      }
      put(wood, new THREE.CylinderGeometry(0.33, 0.26, 0.46, 14).translate(0, 0.23, 0));
      for (let i = 0; i < 16; i++) {
        const [turn, lean, long] = [i * 2.4, 0.25 + 0.75 * roll(i + n * 9), 0.15 + 0.1 * roll(i * 3 + n)];
        put(leaves, new THREE.SphereGeometry(1, 7, 6).scale(0.075, long, 0.022).translate(0, long, 0).rotateX(lean).rotateY(turn).translate(0, 0.44, 0));
      }
    }
    add(new THREE.Mesh(look.join(wood), look.prop('#7a5634', { light: LIGHT, shine: 0.15 })));
    add(new THREE.Mesh(look.join(leaves), look.prop('#3f8a35', { light: [0.5, 0.7, 0.42], shine: 0.2 })));
    const feet = add(look.contacts([...places.map((p) => ({ at: [p.x, 0.012, p.z], wide: [1.35, 0.4] })), { at: [10 + CASES[0].z, 0.012, 13 - CASES[0].x], wide: [0.7, 0.42] }]));
    feet.renderOrder = -2;
    if (bane.furniture && !bane.furniture.hall) {
      bane.furniture.hall = true; // kartet brukes igjen neste gang du er her
      bane.furniture.add(places.map((p) => ({ ...p, turn: 0, wide: 2.3, deep: 0.55, high: 0.5 })));
      // Du stopper et skritt foran portalene, så panelet er foran deg og ikke rundt hodet ditt.
      bane.furniture.add(gates.map((g) => ({ x: g.wall.x + g.out.x * 0.3, z: g.wall.z + g.out.z * 0.3, turn: Math.atan2(g.out.x, g.out.z), wide: HOLE * 2, deep: 0.6, high: 2.2, open: true })));
    }

    // Virvlene. Fargen og hvor stengt hver av dem er, ligger i tint.
    const swirl = look.join(gates.map((g) => new THREE.PlaneGeometry(HOLE * 2 + 0.02, TALL + 0.02).translate(0, TALL / 2, 0.07).applyMatrix4(g.place)));
    swirl.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(gates.length * 16), 4));
    const inside = this.inside = opening({ flat: true, to: gates.flatMap((g) => g.games) });
    swirl.setAttribute('seed', new THREE.Float32BufferAttribute(gates.flatMap((g, i) => Array(4).fill(inside.seed(g.shown, roll(i * 3.7)))), 1));
    swirl.setAttribute('foot', new THREE.Float32BufferAttribute(gates.flatMap((g) => Array(4).fill(g.wall.toArray()).flat()), 3));
    this.swirl = add(new THREE.Mesh(swirl, inside));
    this.floor = add(look.billboards(gates.map((g) => ({ place: [...g.wall.clone().addScaledVector(g.out, 0.95).toArray(), 0], size: [3, 3], tint: [0, 0, 0, 0] })), pool()));
    this.floor.renderOrder = -1;

    // Skiltene.
    const canvas = Object.assign(document.createElement('canvas'), { width: SHEET, height: SHEET });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const [sw, sh, bw, bh] = DOTS;
    const print = (w, h, [px, py, pw, ph]) => {
      const plane = new THREE.PlaneGeometry(w, h);
      const { uv } = plane.attributes;
      for (let k = 0; k < 4; k++) uv.setXY(k, (px + uv.getX(k) * pw) / SHEET, 1 - (py + (1 - uv.getY(k)) * ph) / SHEET);
      return plane;
    };
    const signs = this.tiles.flatMap(({ g, b, sign }, i) => {
      const [tx, ty] = this.tile(i);
      const board = print(BOARD.wide, BOARD.high, [tx, ty + sh + 2, bw, bh]).translate(b.along, BOARD.y, BOARD.out + b.lift).applyMatrix4(b.place);
      return sign ? [print(SIGN.wide, SIGN.high, [tx, ty, sw, sh]).translate(0, SIGN.y, SIGN.out).applyMatrix4(g.place), board] : [board];
    });
    // Lyslistene rundt skiltene og tavlene, i fargen til portalen.
    const strips = this.tiles.flatMap(({ g, b, sign }) => {
      const css = glassOf(g.rgbs[b.key]);
      const edge = (w, h, x, y, z) => [-1, 1].flatMap((s) => [
        bar(w + 0.035, 0.013, 0.012, x, y + s * (h / 2 + 0.012), z, css), bar(0.013, h + 0.035, 0.012, x + s * (w / 2 + 0.012), y, z, css),
        ...[-1, 1].flatMap((t) => [bar(0.14, 0.026, 0.018, x + s * (w / 2 - 0.05), y + t * (h / 2 + 0.014), z + 0.003, PALEST), bar(0.026, 0.12, 0.018, x + s * (w / 2 + 0.014), y + t * (h / 2 - 0.04), z + 0.003, PALEST)])]);
      const board = edge(BOARD.wide, BOARD.high, b.along, BOARD.y, BOARD.out + b.lift).map((part) => part.applyMatrix4(b.place));
      return sign ? [...edge(SIGN.wide, SIGN.high, 0, SIGN.y, SIGN.out).map((part) => part.applyMatrix4(g.place)), ...board] : board;
    });
    // De ligger i samme form som skiltene og henter hvitt fra en flekk på bildet, så de koster ingenting ekstra.
    for (const g of strips) g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [WHITE[0] / SHEET, 1 - WHITE[1] / SHEET]).flat(), 2));
    const all = [...signs.map((g) => { const flat = g.toNonIndexed(); flat.deleteAttribute('normal'); return flat.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 3).fill(1), 3)); }), ...strips];
    this.signs = add(new THREE.Mesh(mergeGeometries(all), new THREE.MeshBasicMaterial({ map: this.map, vertexColors: true })));
  }

  tile(i) { return [(i % ACROSS) * TILE, Math.floor(i / ACROSS) * TILE]; }

  // Fargen på virvlene og skinnet foran dem.
  colour() {
    const [tint, floor] = [this.swirl.geometry.attributes.tint, this.floor.geometry.attributes.tint];
    const first = firstVisit();
    this.gates.forEach((g, i) => {
      const shut = Math.max(first ? Math.max(g.shut, ASLEEP[1]) : g.shut, 0.92 * g.dip);
      const much = first ? ASLEEP[0] : 1;
      const rgb = g.rgbs[g.shown];
      for (let k = 0; k < 4; k++) tint.setXYZW(i * 4 + k, ...rgb.map((v) => v * much), shut);
      floor.setXYZW(i, ...rgb.map((v) => v * much * (1 - shut) * 0.8), 0);
    });
    tint.needsUpdate = floor.needsUpdate = true;
  }

  update(delta) {
    const { game, gates, panel } = this;
    this.wait -= delta;
    if (this.wait < 0) {
      this.wait = 0.5;
      const seen = this.stamp();
      if (this.seen !== seen || this.stale || this.play !== choicesNow()) this.draw();
    }
    if (this.todo.length) this.drawNext();
    let turned = false;
    for (const g of gates) {
      if (g.games.length > 1 && this.alternate(g, delta)) turned = true;
      const goal = g.games.some(isOpen) ? 0 : 1;
      if (goal === g.shut) continue;
      if (!goal && g.shut === 1) game.sound?.once('gjennom');
      g.time = goal ? 0 : Math.min(1, (g.time ?? 0) + delta / OPENS);
      g.shut = goal ? 1 : 1 - smooth(g.time);
      turned = true;
    }
    if (this.first !== firstVisit()) { this.first = firstVisit(); turned = true; }
    if (turned) this.colour();
    // Den første gangen er skiltene dempet til du kommer inn i hallen.
    const inside = game.head.z < 13 - HALL.x[0] && this.quest.lobby?.where() !== 'ute';
    const lit = !this.first ? 1 : inside ? 0.75 : 0.2;
    this.level += (lit - this.level) * Math.min(1, delta * 3);
    this.signs.material.color.setScalar(this.level);
    if (!game.trip && !game.light) this.approach();
    // Fra stua ser du dem ikke når du ser den andre veien.
    const { head, forward } = game;
    this.group.visible = head.z < 13 - HALL.x[0] + 0.3 || forward.z < 0.85 * Math.hypot(forward.x, forward.z);
    panel.update(delta);
  }

  // En portal som flere deler, viser stedene etter tur. Den lukker seg, bytter bilde og farge, og åpner seg igjen. Mens panelet er oppe, vises den du har valgt.
  alternate(g, delta) {
    const { games } = g;
    g.since += delta;
    if (!g.next) {
      const picked = this.panel?.gate === g;
      const next = picked ? g.key : g.since > STAYS ? games[(games.indexOf(g.shown) + 1) % games.length] : g.shown;
      if (next === g.shown) return false;
      Object.assign(g, { next, since: 0 });
    }
    const t = Math.min(1, g.since / TURNS);
    if (t >= 0.5 && g.shown !== g.next) {
      g.shown = g.next;
      const { seed } = this.swirl.geometry.attributes;
      const i = this.gates.indexOf(g);
      for (let k = 0; k < 4; k++) seed.setX(i * 4 + k, this.inside.seed(g.shown, roll(i * 3.7)));
      seed.needsUpdate = true;
    }
    g.dip = smooth(1 - Math.abs(2 * t - 1));
    if (t === 1) Object.assign(g, { next: null, since: 0, dip: 0 });
    return true;
  }

  // Hvor du står foran en portal: out er meter fra veggen, og along er til siden.
  static from(g, head) {
    const [x, z] = [head.x - g.wall.x, head.z - g.wall.z];
    return { out: x * g.out.x + z * g.out.z, along: x * g.right.x + z * g.right.z };
  }

  approach() {
    const { game, panel } = this;
    const { head, forward } = game;
    if (panel.gate) return;
    let here = null;
    for (const g of this.gates) {
      const { out, along } = Gates.from(g, head);
      if (out < 0 || out > 2.5 || Math.abs(along) > 1.3) continue;
      here = g;
      // Du må komme helt bort og se mot den, så det ikke åpner seg noe når du bare går forbi.
      const facing = -(forward.x * g.out.x + forward.z * g.out.z);
      if (this.shy === g || out > 1.95 || Math.abs(along) > 0.85 || facing < 0.6) continue;
      this.shy = g; // panelet kommer ikke igjen før du har gått litt bort
      if (firstVisit()) game.say(game.inVR ? 'Find Kiki first!' : 'Find Kiki first!\nFollow START STORY.', 3);
      else if (!g.games.some(isOpen)) { game.flat?.('klikk', 0.5); game.say(unreleased(g.key) ? `${g.name ?? g.mode.name}\n${hintOf(g.key)}!` : `${g.name ?? g.mode.name} is locked.\n${hintOf(g.key)}.`, 5); } else { this.choose(g, this.wanted(g)); panel.show(g); }
    }
    if (!here) this.shy = null;
  }

  // Inn i portalen.
  go(g) {
    const { game } = this;
    this.shy = g;
    const way = game.together.convoy.start(g.key, g.thing, playsWith() === 'alle');
    if (way) game.startTrip('kart', way);
  }

  stamp() {
    let lists = null;
    try { lists = localStorage.getItem('chimps.toppliste'); } catch { /* da er det bare låsene som kan endre seg */ }
    return `${playing()} ${stamp()} ${this.tiles.filter(({ b }) => isOpen(b.key)).length} ${lists?.length} ${lists?.slice(-60)} ${this.tiles.map(({ b }) => this.friends(b.key))}`;
  }

  // Vennene som er inne i modusen nå.
  friends(key) { return this.game.together?.convoy?.inside(key) ?? []; }

  // Nederst på tavla: hvem av vennene som er der inne, eller hvor mange dere kan være.
  drawTeam(key, css, w, h, fresh) {
    const { pen } = this;
    const names = this.friends(key);
    const said = names.length ? `${names.join(' AND ').toUpperCase()} ${names.length > 1 ? 'ARE' : 'IS'} IN HERE` : fresh ? 'NEW! TRY IT' : roomsOpen() ? 'PLAY WITH FRIENDS' : null;
    if (names.length) style.button(pen, said, 14, h - 66, w - 28, 52, { tone: css, mark: false });
    else if (said) style.chip(pen, said, w / 2, h - 36, 27, fresh ? style.SUN : style.ICE, { room: w - 40 });
  }

  // Er bildet i skjermkortet, tas ett skilt om gangen, se drawNext. Alle på én gang stopper bildet, og det skjer hver gang du bytter figur.
  draw() {
    this.stale = false;
    this.play = choicesNow();
    this.seen = this.stamp();
    this.todo = this.tiles.map((t, i) => i);
    if (this.panel?.gate) this.panel.draw();
    if (this.game.renderer.properties.get(this.map).__version === this.map.version) return;
    this.todo.splice(0).forEach((i) => this.drawTile(i));
    this.map.needsUpdate = true;
  }

  drawTile(i) {
    this.drawBoards(this.tiles[i], ...this.tile(i));
    if (i) return;
    this.pen.fillStyle = '#ffffff';
    this.pen.fillRect(WHITE[0] - 16, WHITE[1] - 16, 32, 32);
  }

  // Tegner det neste skiltet, og sender bare den biten til skjermkortet. De små utgavene av bildet lages når alle er ferdige.
  drawNext() {
    const { map, game: { renderer } } = this;
    const i = this.todo.shift();
    const [x, y] = this.tile(i);
    this.drawTile(i);
    if (renderer.properties.get(map).__version !== map.version) { map.needsUpdate = true; return; } // skjermkortet har mistet det
    this.piece ??= new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: TILE, height: TILE }));
    this.piece.image.getContext('2d').drawImage(map.image, -x, -y);
    map.generateMipmaps = !this.todo.length;
    renderer.copyTextureToTexture(this.piece, map, null, new THREE.Vector2(x, SHEET - y - TILE));
    map.generateMipmaps = true;
  }

  drawBoards({ g, b: { key }, sign }, tx, ty) {
    const { pen } = this;
    const [sw, sh, bw, bh] = DOTS;
    pen.save();
    pen.translate(tx, ty);
    pen.fillStyle = '#04080c';
    pen.fillRect(0, 0, TILE, TILE);
    // Navnet over portalen.
    if (sign) style.backdrop(pen, sw, sh, style.ICE);
    const title = (g.name ?? modeOf(key).name).toUpperCase();
    if (sign && g.games.some(isOpen)) style.headline(pen, title, sw / 2, sh / 2 + 3, 80, glassOf(g.rgbs[key]), { room: sw - 70 });
    else if (sign) {
      style.write(pen, title, sw / 2 + 34, sh / 2 + 3, 76, style.SOFT, { align: 'center', weight: 900, room: sw - 150 });
      style.lock(pen, 58, sh / 2 - 4, 62);
    }
    // Tavla ved siden av.
    pen.translate(0, sh + 2);
    pen.beginPath();
    pen.rect(0, 0, bw, bh);
    pen.clip();
    style.backdrop(pen, bw, bh, style.ICE);
    if (isOpen(key)) this.drawScores(g, key, bw, bh); else this.drawLocked(g, key, bw, bh);
    pen.restore();
  }

  drawLocked({ name }, key, w, h) {
    const { pen } = this;
    style.panel(pen, w / 2 - 95, 44, 190, 190, { round: 40 });
    style.lock(pen, w / 2, 130, 130, style.PALE);
    style.write(pen, name ? modeOf(key).name.toUpperCase() : unreleased(key) ? 'NOT YET' : 'LOCKED', w / 2, 290, 60, style.PALE, { align: 'center', weight: 900, room: w - 40 });
    // Hintet får to linjer når det er langt.
    const lines = [''];
    for (const word of hintOf(key).toUpperCase().split(' ')) { if (lines.at(-1).length + word.length > 17 && lines.at(-1)) lines.push(''); lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim(); }
    style.panel(pen, 20, 344, w - 40, 34 + lines.length * 48, { tone: style.SUN });
    lines.forEach((line, i) => style.write(pen, line, w / 2, 386 + i * 48, 40, style.SUN, { align: 'center', room: w - 80 }));
  }

  drawScores({ name: shared, rgbs }, key, w, h) {
    const { pen } = this;
    const css = glassOf(rgbs[key]);
    if (key === 'sandbox') { this.drawIdeas(css, w, h); return; }
    const name = (key === 'kokos' && pick('kokos', 'play') === 'cup' && 'mester') || (key === 'monsteret' && pick('monsteret', 'play') === 'escape' && 'romning') || key; // mesterskapet og rømningen har hver sin liste
    const list = LISTS[name];
    const rows = topOf(name);
    const latest = latestRound(name);
    style.headline(pen, shared ? `${modeOf(key).name.toUpperCase()} HIGH SCORE` : 'HIGH SCORE', w / 2, 40, 48, css, { room: w - 40 });
    let top = 76;
    for (let i = 0; i < 3; i++) {
      const tall = i ? 122 : 158;
      const mid = top + tall / 2;
      const row = rows[i];
      const fresh = row?.at && row.at === latest;
      const mine = row && isYou(row.who);
      style.panel(pen, 14, top + 4, w - 28, tall - 8, { tone: mine ? style.LEAF : i ? style.ICE : style.SUN, lit: Boolean(fresh || mine), edge: fresh || mine ? 4 : 2 });
      if (row) {
        const face = tall - 34;
        const r = i ? 24 : 29;
        pen.fillStyle = MEDALS[i];
        pen.beginPath(); pen.arc(48, mid, r, 0, Math.PI * 2); pen.fill();
        style.write(pen, String(i + 1), 48, mid + 2, r * 1.45, '#141006', { align: 'center', weight: 900 });
        style.portrait(pen, row.ape, 86, mid - face / 2, face, i ? style.ICE : style.SUN);
        const [big, small] = list.text(row);
        const left = 102 + face;
        const level = LEVELS.find((l) => l.id === row.level && l.id !== 'medium');
        const extra = level?.name ?? small.toUpperCase();
        const room = w - left - 30;
        style.write(pen, big.toUpperCase(), left, mid - (i ? 18 : 24), i ? 46 : 58, i ? style.PALE : style.SUN, { weight: 900, room: room - (extra ? 86 : 0) });
        if (extra) style.write(pen, extra, w - 30, mid - (i ? 18 : 24), 27, style.SOFT, { align: 'right', weight: 700, room: 78 });
        style.write(pen, nameOf(row.who).toUpperCase(), left, mid + (i ? 27 : 34), i ? 34 : 38, mine ? style.LEAF : style.PALE, { room });
      } else if (i || rows.length) style.write(pen, String(i + 1), 48, mid + 2, 36, style.SOFT, { align: 'center', weight: 900 });
      else style.write(pen, 'BE THE FIRST!', w / 2, mid + 2, 50, style.SUN, { align: 'center', weight: 900, room: w - 60 });
      top += tall;
    }
    this.drawTeam(key, css, w, h, isGift(key) && !rows.length);
  }

  // I Sandbox er det ingen poeng. Der står det hva du kan gjøre.
  drawIdeas(css, w, h) {
    const { pen } = this;
    style.headline(pen, 'JUST PLAY', w / 2, 40, 48, css, { room: w - 40 });
    ['GIANT TOYS', 'TAME MONSTERS', 'ALL THE WEAPONS', 'MOON JUMPS'].forEach((idea, i) => {
      const top = 76 + i * 100;
      const tone = [style.SUN, style.LEAF, '#ff9a4a', '#9ec8ff'][i];
      style.panel(pen, 14, top + 4, w - 28, 92, { tone, lit: true, edge: 3 });
      style.write(pen, idea, w / 2, top + 52, 48, tone, { align: 'center', weight: 900, room: w - 70 });
    });
    this.drawTeam('sandbox', css, w, h, isGift('sandbox'));
  }

  dispose() {
    this.off();
    this.panel.dispose();
    this.map.dispose();
    this.swirl.material.pictures.dispose();
  }
}
