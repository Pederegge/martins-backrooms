// Butikken i lobbyen: tavla med oppgavene, hylla med tingene, og en ape som viser hvordan det ser ut på.
// Trykk på en ting, så tar apen den på. Har du poeng nok, kan du kjøpe den. Det du eier, tar du på og av ved å trykke på det.
// Den andre siden på hylla er pakkene. Der vises alt som er i pakken før du kjøper den.
// Hva som selges, står i varer.js, og oppgavene i oppgaver.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { KINDS, buy, owns, points, putOn, stamp, swap, task, worn } from './oppgaver.js';
import { PACKS, inside } from './pakker.js';
import { live, wear } from './pynt-paa.js';
import { DIM, ON, blank, write } from './teknikk.js';
import { SHELF as GOODS } from './varer.js';

const GOLD = '#ffc94d';
const DOTS = 640;                       // punkter per meter
const [LOW, HIGH] = [0.23, 1.27];       // bunnen og høyden på tavlene. Øynene er 75 cm over gulvet
const TASKS = { x: -0.9, wide: 0.84 };
const SHELF = { x: 0.2, wide: 1.3 };
const [COLUMNS, STEP_X, STEP_Y] = [5, 0.25, 0.232];
const FIRST = LOW + HIGH - 0.245;       // midten av den øverste raden
const STRIP = LOW + 0.1;                // midten av linja med navnet og knappen
const CARD = 0.335;                     // høyden på hver oppgave
const OUT = 0.13;                       // så langt ut fra veggen er tavlene
const PACK = { step: 0.415, y: LOW + HIGH - 0.31, high: 0.29 }; // de tre pakkene øverst på siden sin
const INSIDE = { step: 0.312, y: LOW + HIGH - 0.605, down: 0.275, columns: 4 }; // og det som er i dem
const PAGES = [['SHOP', 0.16], ['PACKS', 0.44]]; // navnet på siden, og hvor midten av det står, fra venstre kant
const TOP = LOW + HIGH - 0.075;
const DOLL = { x: 1.17, z: 0.42 };      // apen som viser fram
const NEAR = 1.7;                       // så nær må du stå for å trykke
const SEEN = 6;                         // og så nær for at noe tegnes på nytt eller rører seg
const NAMES = { move: 'MOVE', play: 'PLAY', find: 'FIND' };
const TINTS = { move: '#7fd0ff', play: '#ff9a7a', find: '#ffc94d' };

const V = (...a) => new THREE.Vector3(...a);
const canvasOf = (wide, high) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(wide * DOTS), height: Math.round(high * DOTS) });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { pen: canvas.getContext('2d'), map };
};

// Rammene, markisen og sokkelen er én form.
function furniture() {
  const box = (w, h, d, x, y, z, colour) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, 0.05);
  const parts = [TASKS, SHELF].map(({ x, wide }) => box(wide + 0.07, HIGH + 0.07, 0.05, x, LOW + HIGH / 2, OUT - 0.027, '#7a4a22'));
  const [from, to] = [TASKS.x - TASKS.wide / 2 - 0.06, SHELF.x + SHELF.wide / 2 + 0.06];
  const n = 13;
  const wide = (to - from) / n;
  const [back, front, deep] = [LOW + HIGH + 0.15, LOW + HIGH + 0.045, 0.36];
  for (let i = 0; i < n; i++) {
    const colour = i % 2 ? '#f6ead2' : '#d8352f';
    const x = from + (i + 0.5) * wide;
    const long = Math.hypot(deep - 0.06, back - front);
    parts.push(paint(new THREE.BoxGeometry(wide, 0.012, long).rotateX(Math.atan2(back - front, deep - 0.06)).translate(x, (back + front) / 2, (deep + 0.06) / 2), colour, 0.05));
    const flap = new THREE.Shape();
    flap.moveTo(-wide / 2, 0);
    flap.lineTo(-wide / 2, -0.03);
    flap.absarc(0, -0.03, wide / 2, Math.PI, 0, false);
    flap.lineTo(wide / 2, 0);
    parts.push(paint(new THREE.ExtrudeGeometry(flap, { depth: 0.008, bevelEnabled: false, curveSegments: 10 }).translate(x, front, deep - 0.004), colour, 0.05));
  }
  for (const x of [from + 0.02, to - 0.02]) parts.push(paint(new THREE.CylinderGeometry(0.014, 0.014, front, 10).translate(x, front / 2, deep - 0.03), '#c9b28a', 0.05));
  // Sokkelen apen sitter på, med en gullkant.
  parts.push(paint(new THREE.CylinderGeometry(0.29, 0.31, 0.1, 40).translate(DOLL.x, 0.05, DOLL.z), '#7a4a22', 0.05));
  parts.push(paint(new THREE.TorusGeometry(0.29, 0.012, 8, 48).rotateX(Math.PI / 2).translate(DOLL.x, 0.1, DOLL.z), '#ffc02e', 0));
  return new THREE.Mesh(mergeGeometries(parts), roomPaint());
}

export class Shop {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, pick: null, seen: -1, drawn: '', turn: 0, spin: 0, party: 0, page: 0, pack: PACKS.find((p) => !owns(p.id)) ?? PACKS[0] });
    this.root.updateWorldMatrix(true, false);
    parent.add(furniture());
    this.tasks = this.board(TASKS);
    this.shelf = this.board(SHELF);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.034, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: ON }));
    const place = V(SHELF.x + SHELF.wide / 2 - 0.105, STRIP, OUT + 0.017);
    knob.position.copy(place);
    parent.add(knob);
    this.act = { kind: 'act', mesh: knob, material: knob.material, place, half: [0.15, 0.07], mid: [-0.1, 0], down: 0, wall: true }; // BUY er med
    // Alt er i én liste, så den nærmeste får trykket. Resten av knappene er usynlige og ligger foran det som er tegnet.
    this.buttons = new Buttons(game, [this.act,
      ...this.spots('page', PAGES.map(([, x]) => [SHELF.x - SHELF.wide / 2 + x, TOP]), [0.13, 0.053]),
      ...this.spots('good', GOODS.map((_, i) => this.placeOf(i)), [STEP_X / 2 - 0.008, STEP_Y / 2 - 0.006]),
      ...this.spots('pack', PACKS.map((_, i) => [this.packAt(i), PACK.y]), [PACK.step / 2 - 0.01, PACK.high / 2]),
      ...this.spots('thing', Array.from({ length: 7 }, (_, i) => this.thingAt(i)), [INSIDE.step / 2 - 0.008, INSIDE.down / 2 - 0.007]),
      ...this.spots('swap', KINDS.map((_, i) => [TASKS.x + TASKS.wide / 2 - 0.085, this.cardOf(i) - 0.075]), [0.045, 0.045]),
    ], 0.1, false);
    this.draw();
    this.icons = new Image();
    this.icons.onload = () => { this.ready = true; this.drawn = ''; };
    this.icons.src = new URL('./bilder/butikk.webp', import.meta.url).href;
    this.packed = new Image();
    this.packed.onload = () => { this.drawn = ''; };
    this.packed.src = new URL('./bilder/pakker.webp', import.meta.url).href;
    this.people = new THREE.Group();
    game.world.group.add(this.people);
    this.dress().catch((error) => console.error(error));
  }

  board({ x, wide }) {
    const d = canvasOf(wide, HIGH);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, HIGH), new THREE.MeshBasicMaterial({ map: d.map }));
    mesh.position.set(x, LOW + HIGH / 2, OUT);
    this.root.add(mesh);
    return d;
  }

  // half er halve bredden og høyden på det som er tegnet.
  spots(kind, places, half) {
    return places.map(([x, y], i) => {
      const mesh = new THREE.Object3D();
      mesh.position.set(x, y, OUT + 0.02);
      this.root.add(mesh);
      return { kind, i, mesh, place: mesh.position.clone(), half, down: 0, wall: true };
    });
  }

  // Er det noe der å trykke på nå? Du trykker bare på den tavla du står foran, og kjøpsknappen virker fra begge.
  works(kind, left) {
    if (kind === 'act') return true;
    if (kind === 'swap' || left) return kind === 'swap' && left;
    return kind === 'page' || (kind === 'good') === !this.page;
  }

  placeOf(i) { return [SHELF.x + ((i % COLUMNS) - (COLUMNS - 1) / 2) * STEP_X, FIRST - Math.floor(i / COLUMNS) * STEP_Y]; }
  packAt(i) { return SHELF.x + (i - (PACKS.length - 1) / 2) * PACK.step; }
  // Fire i den øverste raden og tre i den nederste, som står midt under.
  thingAt(i) {
    const row = Math.floor(i / INSIDE.columns);
    const many = row ? 7 - INSIDE.columns : INSIDE.columns;
    return [SHELF.x + ((i % INSIDE.columns) - (many - 1) / 2) * INSIDE.step, INSIDE.y - row * INSIDE.down];
  }

  cardOf(i) { return LOW + HIGH - 0.24 - (i + 0.5) * CARD; }

  // Apen på sokkelen er den samme som du har valgt å være.
  async dress() {
    const ape = this.ape = chosenApe();
    const file = await loadApes(ape);
    if (this.gone || this.ape !== ape) return;
    this.doll?.dispose();
    const at = this.root.localToWorld(V(DOLL.x, 0, DOLL.z));
    this.facing = Math.atan2(...((d) => [d.x, d.z])(V(0, 0, 1).transformDirection(this.root.matrixWorld)));
    this.doll = new Chimp(file, this.game.world.light, this.people, { x: at.x, z: at.z, heading: this.facing, legs: true, whole: true });
    this.doll.ground = 0.1;
    this.doll.root.scale.setScalar(0.92);
    this.wore = null;
    this.game.cold = true;
  }

  // Det apen har på seg: det du selv har på, og det du ser på nå.
  get look() {
    const mine = { ...worn() };
    if (this.pick?.slot === 'pack') for (const i of inside(this.pick.id)) if (i.slot) mine[i.slot] = i.id;
    if (this.pick?.slot) mine[this.pick.slot] = this.pick.id;
    return mine;
  }

  update(delta) {
    const { game } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(eye.x - THREE.MathUtils.clamp(eye.x, -1.3, 1.4), eye.z);
    this.people.visible = far < 9;
    if (far > SEEN) return;
    if (this.ape !== chosenApe()) this.dress().catch((error) => console.error(error));
    this.party = Math.max(0, this.party - delta);
    this.show(delta, far);
    const near = eye.z > 0 && far < NEAR;
    const { buttons, act } = this;
    const left = eye.x < (TASKS.x + SHELF.x) / 2 + 0.05;
    for (const b of buttons.list) b.off = !this.works(b.kind, left);
    if (near) this.touch(buttons.list[buttons.read()]); else buttons.clicked = false;
    buttons.spring(delta);
    const afford = this.pick?.price && !owns(this.pick.id) && points() >= this.pick.price;
    this.beat = (this.beat ?? 0) + delta;
    const glow = afford ? 0.85 + 0.15 * Math.sin(this.beat * 4) : this.pick?.slot && this.pick.slot !== 'pack' && owns(this.pick.id) ? 0.6 : 0.16;
    act.material.color.set(afford ? GOLD : ON).multiplyScalar(Math.min(1, glow + act.down));
    const now = `${stamp()} ${this.page} ${this.pack.id} ${this.pick?.id ?? this.pick?.kind} ${this.ready} ${Object.values(worn())}`;
    if (now !== this.drawn) { this.drawn = now; this.draw(); }
  }

  // Apen snur seg rolig, og ser mot deg når du står der.
  show(delta, far) {
    const { doll, game } = this;
    if (!doll) return;
    const key = Object.values(this.look).join();
    if (key !== this.wore) {
      if (this.wore !== null) this.spin = 1;
      this.wore = key;
      wear(doll, this.look, { head: true, armed: true });
      game.cold = true;
    }
    this.spin = Math.max(0, this.spin - delta * 1.1);
    this.turn += delta * 0.45;
    const s = 1 - this.spin;
    doll.heading = this.facing + (far < 2.4 ? -0.35 : 0) + 0.42 * Math.sin(this.turn) + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0);
    const cheer = this.party > 0;
    const hop = cheer ? 0.09 * Math.abs(Math.sin(this.party * 9)) : 0;
    doll.ground = 0.1 + hop;
    const hands = cheer ? { L: doll.spot(0.3, 0.95 + hop, 0.12), R: doll.spot(-0.3, 0.95 + hop, 0.12) } : null;
    doll.update(delta, game.head, { look: this.spin ? null : game.head, hands, mood: cheer ? 'laugh' : 'happy' });
    live(doll, delta);
  }

  touch({ kind, i } = {}) {
    const { game } = this;
    if (kind === 'act') this.press();
    else if (kind === 'good') this.choose(GOODS[i]);
    else if (kind === 'thing') this.choose(inside(this.pack.id)[i]);
    else if (kind && !(kind === 'page' && i === this.page)) {
      if (kind === 'page') { this.page = i; this.pick = i ? this.pack : null; } else if (kind === 'pack') this.pack = this.pick = PACKS[i]; else swap(KINDS[i]);
      game.sound.once('knapp');
    }
  }

  choose(good) {
    const { game } = this;
    game.sound.once('knapp');
    if (good.slot && owns(good.id)) {
      const off = worn()[good.slot] === good.id;
      putOn(good.id, !off);
      this.pick = off ? null : good;
    } else this.pick = this.pick === good ? null : good;
  }

  // Den runde knappen: kjøp, eller ta på og av.
  press() {
    const { game, pick } = this;
    this.act.down = 1;
    // En byggedel kan ikke tas på. Er tingen i en pakke du ikke har, kommer du tilbake til pakken.
    if (!pick?.slot || (pick.pack && !owns(pick.id)) || (pick.slot === 'pack' && owns(pick.id))) { if (pick?.pack) this.pick = this.pack; game.sound.once('knapp'); return; }
    if (owns(pick.id)) { putOn(pick.id, worn()[pick.slot] !== pick.id); game.sound.once('knapp'); return; }
    if (!buy(pick.id)) {
      game.sound.once('knapp');
      game.flat?.('klikk', 0.5);
      game.say(`You need ${pick.price - points()} more points.\nTry a challenge!`, 4);
      return;
    }
    this.party = 2.6;
    game.sound.once('jubel');
    game.sound.once('sjimp-glad');
    game.shudder?.(0.7, 220);
    game.say(`${pick.name}!\nIt is yours forever.`, 4);
    if (game.sparks && game.spark) for (const y of [0.5, 0.9, 1.2]) game.spark(this.root.localToWorld(V(DOLL.x, y, DOLL.z + 0.15)), 16);
  }

  // --- Tegningene ---

  draw() {
    this.drawTasks();
    this.drawShelf();
  }

  // Sidene, poengene og linja nederst er like på begge sidene.
  drawTop() {
    const { pen, map } = this.shelf;
    const { width: w, height: h } = map.image;
    blank(pen, w, h, '255, 201, 77');
    PAGES.forEach(([name, x], i) => {
      const on = i === this.page;
      pen.fillStyle = on ? GOLD : '#10201a';
      pen.beginPath(); pen.roundRect((x - 0.13) * DOTS, 12, 0.26 * DOTS, 68, 16); pen.fill();
      write(pen, name, x * DOTS, 48, 42, on ? '#1c1206' : ON, { align: 'center', weight: 800 });
    });
    write(pen, `${points()} POINTS`, w - 24, 48, 44, ON, { align: 'right', weight: 800 });
  }

  drawLine(name, line, act, colour = '#58b486', dim = false) {
    const { pen, map } = this.shelf;
    const w = map.image.width;
    const y = (LOW + HIGH - STRIP) * DOTS;
    pen.fillStyle = '#10201a';
    pen.beginPath(); pen.roundRect(14, y - 56, w - 28, 112, 16); pen.fill();
    write(pen, name, 34, y - 20, 40, this.pick ? GOLD : ON, { weight: 800 });
    write(pen, line, 34, y + 26, 25, colour, { weight: 700 });
    if (act) write(pen, act, w - 0.185 * DOTS, y, 44, dim ? DIM : ON, { align: 'right', weight: 800 });
    map.needsUpdate = true;
  }

  // Siden med pakkene: de tre øverst, og alt som er i den du ser på, under.
  drawPacks() {
    const { pen, map } = this.shelf;
    const { pick, pack, packed } = this;
    const have = points();
    const at = (x, y) => [(x - SHELF.x + SHELF.wide / 2) * DOTS, (LOW + HIGH - y) * DOTS];
    const card = (x, y, cw, ch, on, edge) => { pen.fillStyle = on ? '#1f5a3d' : '#10201a'; pen.beginPath(); pen.roundRect(x - cw / 2, y - ch / 2, cw, ch, 14); pen.fill(); if (edge) { pen.lineWidth = 5; pen.strokeStyle = edge; pen.stroke(); } };
    this.drawTop();
    PACKS.forEach((p, i) => {
      const [x, y] = at(this.packAt(i), PACK.y);
      const [cw, ch, mine] = [PACK.step * DOTS - 12, PACK.high * DOTS, owns(p.id)];
      card(x, y, cw, ch, false, p === pack ? p.tint : null);
      if (packed.width) pen.drawImage(packed, 0, i * 192, 192, 192, x - cw / 2 + 2, y - 84, 142, 142);
      const mid = x + 62;
      write(pen, p.name.split(' ')[0].toUpperCase(), mid, y - 28, 30, p.tint, { align: 'center', weight: 800 });
      write(pen, mine ? 'YOURS' : String(p.price), mid, y + 14, mine ? 26 : 36, mine ? ON : have >= p.price ? GOLD : '#a07c46', { align: 'center', weight: 800 });
      write(pen, `${inside(p.id).length} THINGS`, x, y + ch / 2 - 18, 21, DIM, { align: 'center', weight: 700 });
    });
    const row = PACKS.indexOf(pack);
    inside(pack.id).forEach((t, i) => {
      const [x, y] = at(...this.thingAt(i));
      const [cw, ch] = [INSIDE.step * DOTS - 10, INSIDE.down * DOTS - 9];
      const on = t.slot && worn()[t.slot] === t.id;
      card(x, y, cw, ch, on, t === pick ? GOLD : on ? ON : null);
      if (packed.width) pen.drawImage(packed, (i + 1) * 192, row * 192, 192, 192, x - 62, y - ch / 2 + 3, 124, 124);
      write(pen, t.name.toUpperCase(), x, y + ch / 2 - 16, t.name.length > 13 ? 21 : 24, ON, { align: 'center', weight: 700 });
    });
    const mine = owns(pack.id);
    if (!pick) this.drawLine('TOUCH A PACK', 'SEE EVERYTHING THAT IS IN IT', '');
    else if (pick.slot === 'pack') this.drawLine(pick.name.toUpperCase(), mine ? 'YOU HAVE ALL OF IT' : have < pick.price ? `YOU NEED ${pick.price - have} MORE` : `ALL 7 THINGS FOR ${pick.price} POINTS`, mine ? '' : 'BUY', !mine && have < pick.price ? '#ff9a7a' : undefined, have < pick.price);
    else if (!mine) this.drawLine(pick.name.toUpperCase(), `IN THE ${pack.name.toUpperCase()}`, 'BACK');
    else if (pick.kind) this.drawLine(pick.name.toUpperCase(), 'BUILD IT IN THE BIG JUNGLE', '');
    else { const on = worn()[pick.slot] === pick.id; this.drawLine(pick.name.toUpperCase(), on ? 'YOU HAVE IT ON' : 'IT IS YOURS', on ? 'OFF' : 'WEAR'); }
  }

  drawTasks() {
    const { pen, map } = this.tasks;
    const { width: w, height: h } = map.image;
    const y = (metres) => (LOW + HIGH - metres) * DOTS;
    blank(pen, w, h, '255, 201, 77');
    write(pen, 'CHALLENGES', w / 2, 46, 52, GOLD, { align: 'center', weight: 800 });
    write(pen, 'DO THEM TO EARN POINTS', w / 2, 98, 25, DIM, { align: 'center', weight: 700 });
    KINDS.forEach((kind, i) => {
      const t = task(kind);
      const top = y(this.cardOf(i) + CARD / 2) + 6;
      const tall = CARD * DOTS - 14;
      pen.fillStyle = '#10201a';
      pen.beginPath();
      pen.roundRect(16, top, w - 32, tall, 16);
      pen.fill();
      write(pen, NAMES[kind], 36, top + 30, 26, TINTS[kind], { weight: 800 });
      write(pen, `+${t.points}`, w - 34, top + 34, 46, GOLD, { align: 'right', weight: 800 });
      const colon = t.text.indexOf(': ');
      const lines = colon > 0 ? [t.text.slice(0, colon), t.text.slice(colon + 2)] : wrapped(t.text);
      lines.forEach((line, n) => write(pen, line.toUpperCase(), 36, top + 72 + n * 38, line.length > 18 ? 28 : 33, ON, { weight: 700 }));
      // Hvor langt du er kommet.
      const bar = w - 180;
      const by = top + tall - 38;
      pen.fillStyle = '#050a08';
      pen.beginPath(); pen.roundRect(36, by, bar, 22, 11); pen.fill();
      const done = Math.min(1, t.count / t.goal);
      if (done > 0) { pen.fillStyle = TINTS[kind]; pen.beginPath(); pen.roundRect(36, by, Math.max(22, bar * done), 22, 11); pen.fill(); }
      write(pen, `${t.count}/${t.goal}`, 36 + bar / 2, by + 12, 20, done > 0.45 ? '#07110c' : ON, { align: 'center', weight: 800 });
      // Byttepilen.
      const [cx, cy] = [w - 0.085 * DOTS, y(this.cardOf(i) - 0.075)];
      pen.fillStyle = '#1d3f2e';
      pen.beginPath(); pen.arc(cx, cy, 34, 0, 7); pen.fill();
      pen.strokeStyle = ON;
      pen.lineWidth = 5;
      for (const a of [0.25, Math.PI + 0.25]) {
        pen.beginPath(); pen.arc(cx, cy - 7, 13, a, a + 2.2); pen.stroke();
        const e = a + 2.3;
        const [px, py] = [cx + 13 * Math.cos(e), cy - 7 + 13 * Math.sin(e)];
        pen.fillStyle = ON;
        pen.beginPath();
        pen.moveTo(px - 11 * Math.sin(e), py + 11 * Math.cos(e));
        pen.lineTo(px + 9 * Math.cos(e), py + 9 * Math.sin(e));
        pen.lineTo(px - 9 * Math.cos(e), py - 9 * Math.sin(e));
        pen.fill();
      }
      write(pen, 'SWAP', cx, cy + 20, 14, ON, { align: 'center', weight: 800 });
    });
    map.needsUpdate = true;
  }

  drawShelf() {
    if (this.page) { this.drawPacks(); return; }
    const { pen, map } = this.shelf;
    const { width: w } = map.image;
    const at = (i) => { const [x, y] = this.placeOf(i); return [w / 2 + (x - SHELF.x) * DOTS, (LOW + HIGH - y) * DOTS]; };
    const have = points();
    this.drawTop();
    GOODS.forEach((good, i) => {
      const [x, y] = at(i);
      const [mine, on, picked] = [owns(good.id), worn()[good.slot] === good.id, this.pick === good];
      const [cw, ch] = [STEP_X * DOTS - 10, STEP_Y * DOTS - 8];
      pen.fillStyle = on ? '#1f5a3d' : picked ? '#4a3a10' : '#10201a';
      pen.beginPath(); pen.roundRect(x - cw / 2, y - ch / 2, cw, ch, 14); pen.fill();
      if (on || picked) { pen.lineWidth = 5; pen.strokeStyle = on ? ON : GOLD; pen.stroke(); }
      if (this.ready) pen.drawImage(this.icons, (i % COLUMNS) * 192, Math.floor(i / COLUMNS) * 192, 192, 192, x - 55, y - ch / 2 + 3, 110, 110);
      const line = y + ch / 2 - 16;
      if (mine) write(pen, on ? 'ON' : 'YOURS', x, line, 23, ON, { align: 'center', weight: 800 });
      else write(pen, String(good.price), x, line, 28, have >= good.price ? GOLD : '#a07c46', { align: 'center', weight: 800 });
    });
    const { pick } = this;
    const mine = pick && owns(pick.id);
    const on = mine && worn()[pick.slot] === pick.id;
    const less = pick && !mine && have < pick.price;
    if (!pick) this.drawLine('TOUCH A THING', 'THE APE TRIES IT ON FOR YOU', '');
    else this.drawLine(pick.name.toUpperCase(), mine ? (on ? 'YOU HAVE IT ON' : 'IT IS YOURS') : less ? `YOU NEED ${pick.price - have} MORE` : `COSTS ${pick.price} POINTS`, mine ? (on ? 'OFF' : 'WEAR') : 'BUY', less ? '#ff9a7a' : undefined, less);
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    for (const d of [this.tasks, this.shelf]) d.map.dispose();
    this.doll?.dispose();
    this.people.removeFromParent();
  }
}

// Deler en lang tekst på to linjer.
function wrapped(text) {
  if (text.length < 19) return [text];
  const list = text.split(' ');
  let best = 1;
  for (let i = 1; i < list.length; i++) if (Math.abs(list.slice(0, i).join(' ').length - text.length / 2) < Math.abs(list.slice(0, best).join(' ').length - text.length / 2)) best = i;
  return [list.slice(0, best).join(' '), list.slice(best).join(' ')];
}
