// Portalhallen i lobbyen: én portal for hver modus, med navnet over og de tre beste rundene ved siden av.
// Hvor de står, er bestemt i plantegning.js. Går du bort til en, kommer panelet i portalpanel.js, og der velger du før du går inn.
//
// Alle portalene tegnes sammen: rammene er én form, virvlene én, skinnet på gulvet én, og alle skiltene ligger på ett bilde.
import * as THREE from 'three';
import { CELL, LOBBY, SIZE } from './bane.js';
import { onChange, paint } from './figurer.js';
import * as look from './flater.js';
import { firstVisit, hintOf, isGift, isOpen } from './laaser.js';
import { MODES } from './moduser.js';
import { playing } from './navn.js';
import { isYou, nameOf, stamp } from './samlet.js';
import { LEVELS } from './nivaa.js';
import { BENCHES, GATES, HALL } from './plantegning.js';
import { GatePanel } from './portalpanel.js';
import { opening, pool } from './portaler.js';
import { roomsOpen } from './rom.js';
import { roll } from './smaatt.js';
import { LISTS, latestRound, topOf } from './toppliste.js';
import { pick } from './valg.js';

const LIGHT = [0.42, 0.44, 0.42];
const [HOLE, TALL] = [0.83, 1.96];      // halve bredden av åpningen, og høyden
const ROUND = 0.42;                     // hjørnene øverst
const RIM = 0.14;                       // bredden på rammen
const DEEP = 0.2;
const SIGN = { wide: 1.96, high: 0.36, y: 2.33, out: 0.15 };
const BOARD = { wide: 1.36, high: 1.5, y: 1.1, out: 0.075, along: 1.86 }; // along er hvor langt til siden for portalen den henger
const [SHEET, ACROSS, TILE] = [2048, 3, 682];   // bildet med alle skiltene, og plassen hver modus har
const DOTS = [682, 126, 500, 552];              // skiltet og tavla i punkter
const ASLEEP = [0.16, 0.8];             // første gang: hvor sterkt de lyser, og hvor tomme de er
const OPENS = 2.2;                      // sekunder en portal bruker på å våkne
const GOLD = '#ffc94d';
const MEDALS = [GOLD, '#d5dde0', '#d58b52'];
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

const smooth = (t) => t * t * (3 - 2 * t);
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

// Rammen rundt en portal, med festene til skiltet og tavla. x er til høyre når du ser mot portalen, og z er ut fra veggen.
function frame(side) {
  const shape = arch(HOLE + RIM, TALL + RIM, ROUND + RIM);
  shape.holes.push(arch(HOLE, TALL, ROUND, new THREE.Path()));
  const rim = new THREE.ExtrudeGeometry(shape, { depth: DEEP - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 6 });
  rim.setIndex([...Array(rim.attributes.position.count).keys()]);
  const list = [rim, box(SIGN.wide + 0.06, SIGN.high + 0.06, SIGN.out - 0.01, 0, SIGN.y, (SIGN.out - 0.01) / 2), box(BOARD.wide + 0.08, BOARD.high + 0.08, BOARD.out - 0.01, side * BOARD.along, BOARD.y, (BOARD.out - 0.01) / 2)];
  for (const s of [-1, 1]) list.push(box(RIM + 0.12, 0.16, DEEP + 0.1, s * (HOLE + RIM / 2), 0.08, (DEEP + 0.1) / 2), box(RIM + 0.05, 0.1, DEEP + 0.04, s * (HOLE + RIM / 2), 1.05, (DEEP + 0.04) / 2));
  return list;
}

// En liten hengelås, midt på x og y.
export function padlock(pen, x, y, r, colour) {
  pen.fillStyle = pen.strokeStyle = colour;
  pen.lineWidth = r * 0.3;
  pen.beginPath();
  pen.arc(x, y - r * 0.35, r * 0.55, Math.PI, 0);
  pen.lineTo(x + r * 0.55, y);
  pen.moveTo(x - r * 0.55, y - r * 0.35);
  pen.lineTo(x - r * 0.55, y);
  pen.stroke();
  pen.beginPath();
  pen.roundRect(x - r * 0.85, y - r * 0.05, r * 1.7, r * 1.15, r * 0.2);
  pen.fill();
}

// Skriver med runde bokstaver, og gjør dem mindre når det ikke er plass.
export function words(pen, text, x, y, size, colour, { align = 'left', weight = 800, room = 9999 } = {}) {
  pen.font = `${weight} ${size}px ${FONT}`;
  const wide = pen.measureText(text).width;
  if (wide > room) pen.font = `${weight} ${Math.floor((size * room) / wide)}px ${FONT}`;
  pen.fillStyle = colour;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(text, x, y);
}

export class Gates {
  constructor(quest, bane) {
    Object.assign(this, { quest, game: quest.game, wait: 0, level: firstVisit() ? 0.2 : 1, group: new THREE.Group() });
    this.gates = GATES.map((g) => {
      const thing = bane.things.find((t) => t.gate && t.to === g.to);
      const [bx, bz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][g.turn]; // inn i veggen
      // Der det er et rom på den andre siden, er veggen tykkere. Portalen må stå utenpå den, ellers er den gjemt inne i veggen.
      const deep = bane.floorAt(g.x + bx, g.y + bz) ? 0.44 : 0.49;
      const wall = new THREE.Vector3((g.x + 0.5 + bx * deep) * CELL, 0, (g.y + 0.5 + bz * deep) * CELL);
      const [right, out] = [new THREE.Vector3(-bz, 0, bx), new THREE.Vector3(-bx, 0, -bz)];
      const place = new THREE.Matrix4().makeBasis(right, new THREE.Vector3(0, 1, 0), out).setPosition(wall);
      return { key: g.to, thing, side: g.side, mode: MODES.find((m) => m.key === g.to), rgb: g.rgb, css: `rgb(${g.rgb.map((v) => Math.round(255 * Math.min(1, 0.32 + 0.75 * v))).join()})`, wall, right, out, place, shut: isOpen(g.to) ? 0 : 1 };
    });
    this.build(bane);
    this.panel = new GatePanel(this);
    this.group.add(this.panel.mesh);
    this.off = onChange(() => { this.stale = true; }); // bildene av figurene kommer litt etter
    this.draw();
    this.colour();
  }

  get open() { return Boolean(this.panel.gate); }

  build(bane) {
    const { gates, group } = this;
    const cells = [];
    for (let y = 0; y < SIZE; y++) for (let x = Math.floor((10 + HALL.z[0]) / CELL); x < (10 + HALL.z[1]) / CELL; x++) if (y < (13 - HALL.x[0]) / CELL && bane.floorAt(x, y) === LOBBY) cells.push(y * SIZE + x);
    const add = (mesh) => { mesh.userData.cells = cells; group.add(mesh); return mesh; };
    const steel = look.join(gates.flatMap((g) => frame(g.side).map((part) => part.applyMatrix4(g.place))));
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
    const feet = add(look.contacts(places.map((p) => ({ at: [p.x, 0.012, p.z], wide: [1.35, 0.4] }))));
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
    const inside = opening({ flat: true, to: gates.map((g) => g.key) });
    swirl.setAttribute('seed', new THREE.Float32BufferAttribute(gates.flatMap((g, i) => Array(4).fill(inside.seed(g.key, roll(i * 3.7)))), 1));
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
    const signs = gates.flatMap((g, i) => {
      const [tx, ty] = this.tile(i);
      return [print(SIGN.wide, SIGN.high, [tx, ty, sw, sh]).translate(0, SIGN.y, SIGN.out), print(BOARD.wide, BOARD.high, [tx, ty + sh + 2, bw, bh]).translate(g.side * BOARD.along, BOARD.y, BOARD.out)].map((p) => p.applyMatrix4(g.place));
    });
    this.signs = add(new THREE.Mesh(look.join(signs), new THREE.MeshBasicMaterial({ map: this.map })));
  }

  tile(i) { return [(i % ACROSS) * TILE, Math.floor(i / ACROSS) * TILE]; }

  // Fargen på virvlene og skinnet foran dem.
  colour() {
    const [tint, floor] = [this.swirl.geometry.attributes.tint, this.floor.geometry.attributes.tint];
    const first = firstVisit();
    this.gates.forEach((g, i) => {
      const shut = first ? Math.max(g.shut, ASLEEP[1]) : g.shut;
      const much = first ? ASLEEP[0] : 1;
      for (let k = 0; k < 4; k++) tint.setXYZW(i * 4 + k, ...g.rgb.map((v) => v * much), shut);
      floor.setXYZW(i, ...g.rgb.map((v) => v * much * (1 - shut) * 0.8), 0);
    });
    tint.needsUpdate = floor.needsUpdate = true;
  }

  update(delta) {
    const { game, gates, panel } = this;
    this.wait -= delta;
    if (this.wait < 0) {
      this.wait = 0.5;
      const seen = this.stamp();
      if (this.seen !== seen || this.stale || this.play !== pick('kokos', 'play')) this.draw();
    }
    let turned = false;
    for (const g of gates) {
      const goal = isOpen(g.key) ? 0 : 1;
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
      else if (!isOpen(g.key)) { game.flat?.('klikk', 0.5); game.say(`${g.mode.name} is locked.\n${hintOf(g.key)}.`, 5); } else panel.show(g);
    }
    if (!here) this.shy = null;
  }

  // Inn i portalen.
  go(g) {
    const { game } = this;
    this.shy = g;
    game.startTrip('kart', game.together.convoy.start(g.key, g.thing));
  }

  stamp() {
    let lists = null;
    try { lists = localStorage.getItem('chimps.toppliste'); } catch { /* da er det bare låsene som kan endre seg */ }
    return `${playing()} ${stamp()} ${this.gates.filter((g) => isOpen(g.key)).length} ${lists?.length} ${lists?.slice(-60)} ${this.gates.map((g) => this.friends(g.key))}`;
  }

  // Vennene som er inne i modusen nå.
  friends(key) { return this.game.together?.convoy?.inside(key) ?? []; }

  // Nederst på tavla: hvem av vennene som er der inne, eller hvor mange dere kan være.
  drawTeam({ key, css }, w, h, fresh) {
    const { pen } = this;
    const names = this.friends(key);
    if (names.length) {
      pen.fillStyle = css;
      pen.fillRect(0, h - 62, w, 62);
      words(pen, `${names.join(' AND ').toUpperCase()} ${names.length > 1 ? 'ARE' : 'IS'} IN HERE`, w / 2, h - 30, 42, '#0b0e0f', { align: 'center', weight: 900, room: w - 30 });
    } else if (fresh) words(pen, 'NEW! TRY IT', w / 2, h - 28, 34, '#ffc46a', { align: 'center', room: w - 30 });
    else if (roomsOpen()) words(pen, 'PLAY WITH FRIENDS, UP TO 4', w / 2, h - 28, 32, '#9fb3b0', { align: 'center', weight: 700, room: w - 30 });
  }

  draw() {
    this.stale = false;
    this.play = pick('kokos', 'play');
    this.seen = this.stamp();
    this.gates.forEach((g, i) => this.drawGate(g, ...this.tile(i)));
    if (this.panel?.gate) this.panel.draw();
    this.map.needsUpdate = true;
  }

  drawGate(g, tx, ty) {
    const { pen } = this;
    const { key, mode, css } = g;
    const [sw, sh, bw, bh] = DOTS;
    const open = isOpen(key);
    pen.save();
    pen.translate(tx, ty);
    pen.fillStyle = '#0b0e0f';
    pen.fillRect(0, 0, TILE, TILE);
    // Navnet over portalen.
    pen.fillStyle = open ? css : '#3b4446';
    pen.fillRect(0, sh - 8, sw, 8);
    const title = mode.name.toUpperCase();
    words(pen, title, sw / 2 + (open ? 0 : 34), sh / 2 - 2, 78, open ? '#ffffff' : '#98a3a5', { align: 'center', weight: 900, room: sw - (open ? 50 : 130) });
    if (!open) padlock(pen, 48, sh / 2 - 2, 27, '#98a3a5');
    // Tavla ved siden av.
    pen.translate(0, sh + 2);
    pen.beginPath();
    pen.rect(0, 0, bw, bh);
    pen.clip();
    if (open) this.drawScores(g, bw, bh); else this.drawLocked(g, bw, bh);
    pen.restore();
  }

  drawLocked({ key }, w, h) {
    const { pen } = this;
    padlock(pen, w / 2, 170, 74, '#98a3a5');
    words(pen, 'LOCKED', w / 2, 296, 58, '#c9d2d3', { align: 'center' });
    // Hintet får to linjer når det er langt.
    const lines = [''];
    for (const word of hintOf(key).toUpperCase().split(' ')) { if (lines.at(-1).length + word.length > 17 && lines.at(-1)) lines.push(''); lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim(); }
    lines.forEach((line, i) => words(pen, line, w / 2, 376 + i * 48, 40, '#ffc46a', { align: 'center', weight: 700, room: w - 40 }));
    pen.fillStyle = '#3b4446';
    pen.fillRect(0, h - 6, w, 6);
  }

  drawScores({ key, css }, w, h) {
    const { pen } = this;
    if (key === 'sandbox') { this.drawIdeas(css, w, h); return; }
    const name = key === 'kokos' && this.play === 'cup' ? 'mester' : key; // mesterskapet har sin egen liste
    const list = LISTS[name];
    const rows = topOf(name);
    const latest = latestRound(name);
    words(pen, 'HIGH SCORE', w / 2, 38, 46, css, { align: 'center' });
    let top = 72;
    for (let i = 0; i < 3; i++) {
      const tall = i ? 126 : 162;
      const mid = top + tall / 2;
      const row = rows[i];
      pen.fillStyle = row?.at && row.at === latest ? '#4a3a10' : row && isYou(row.who) ? '#17452f' : i % 2 ? '#101516' : '#161c1e';
      pen.fillRect(12, top + 3, w - 24, tall - 6);
      if (row) {
        const face = tall - 30;
        words(pen, String(i + 1), 40, mid, i ? 46 : 58, MEDALS[i], { align: 'center' });
        paint(pen, row.ape, 68, mid - face / 2, face, { open: true });
        const [big, small] = list.text(row);
        const left = 82 + face;
        const level = LEVELS.find((l) => l.id === row.level && l.id !== 'medium');
        const extra = level?.name ?? small.toUpperCase();
        const room = w - left - 22;
        words(pen, big.toUpperCase(), left, mid - (i ? 20 : 26), i ? 48 : 62, i ? '#ffffff' : GOLD, { room: room - (extra ? 92 : 0) });
        if (extra) words(pen, extra, w - 22, mid - (i ? 20 : 26), 28, '#9fb3b0', { align: 'right', weight: 700, room: 82 });
        words(pen, nameOf(row.who).toUpperCase(), left, mid + (i ? 28 : 36), i ? 36 : 40, '#cfe3df', { weight: 800, room });
      } else words(pen, i || rows.length ? String(i + 1) : 'BE THE FIRST!', i || rows.length ? 40 : w / 2, mid, i ? 46 : 50, i || rows.length ? '#4a5658' : GOLD, { align: 'center' });
      top += tall;
    }
    this.drawTeam({ key, css }, w, h, isGift(key) && !rows.length);
  }

  // I Sandbox er det ingen poeng. Der står det hva du kan gjøre.
  drawIdeas(css, w, h) {
    const { pen } = this;
    words(pen, 'JUST PLAY', w / 2, 38, 46, css, { align: 'center' });
    ['GIANT TOYS', 'TAME MONSTERS', 'ALL THE WEAPONS', 'MOON JUMPS'].forEach((idea, i) => {
      const top = 72 + i * 103;
      pen.fillStyle = i % 2 ? '#101516' : '#161c1e';
      pen.fillRect(12, top + 3, w - 24, 97);
      words(pen, idea, w / 2, top + 51, 50, ['#ffd21f', '#8fe08a', '#ff9a4a', '#9ec8ff'][i], { align: 'center', room: w - 60 });
    });
    this.drawTeam({ key: 'sandbox', css }, w, h, isGift('sandbox'));
  }

  dispose() {
    this.off();
    this.panel.dispose();
    this.map.dispose();
    this.swirl.material.pictures.dispose();
  }
}
