// Panelet som kommer når du går bort til en portal i lobbyen. Her velger du figur, vanskelighetsgrad, bane, tid og liv før du går inn.
// I brillene peker du og trykker av, eller trykker på det med hånden. PLAY lyser fra starten, så A går rett inn.
// På skjerm ser du på det og klikker. Enter er PLAY, og tallene 1 til 5 bytter i hver sin linje.
import * as THREE from 'three';
import { keysOf, choose as chooseGround, chosen as chosenGround, goalOf, nameOf as groundName } from './duellbaner.js';
import { beasts, choicesFor, chosenBeast, choose, chosen, giftOf, onChange, paint, wishFor } from './figurer.js';
import { nameOf } from './slagene.js';
import { NAMES, askAll, crew } from './flokk.js';
import { canvasTexture } from './kosmos.js';
import { wasHome } from './lagret.js';
import { LEVELS, level, livesOf, onLevel, setLevel } from './nivaa.js';
import { words } from './portalhall.js';
import { OPTIONS, counts, own, pick, put } from './valg.js';

const DOTS = 1024;
const WIDE = 1.36;                      // meter
const [TOP, ROW, PLAY] = [176, 122, 132]; // punkter: overskriften, en linje og knappen nederst
const VALUE = [330, 984];               // der verdien og pilene står
const OUT = 0.36;                       // så langt fra veggen henger det
const [AWAY, ASIDE] = [2.7, 1.5];       // går du lenger unna enn dette, lukkes det
const TOUCH = 0.035;                    // så nær må fingeren være
const SHOWS = 0.16;                     // sekunder det bruker på å komme

// Det viktigste om hver modus, i noen få ord.
const ABOUT = {
  gladiator: 'How many waves can you beat?', duell: 'Bonk the other apes', overlev: 'Build walls and hold them', kokos: 'Hit as many targets as you can', ting: 'Hide as a thing. Then find them',
  monsteret: 'Catch the apes. Then hide', uendelig: 'Find the stairs in time', bossjakt: 'All the bosses, one by one', sandbox: 'Toys, monsters and no rules',
};

const [spot, ray, tip] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const side = new THREE.Quaternion();

let current = null; // graden kan byttes i menyen også
onLevel(() => { if (current?.gate) current.draw(); });

export class GatePanel {
  constructor(hall) {
    Object.assign(this, { hall, game: hall.game, gate: null, rows: [], at: null, held: {}, near: {}, age: 0 });
    const { pen, map } = canvasTexture(DOTS, DOTS);
    Object.assign(this, { pen, map });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, WIDE), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.mesh.userData.waits = true; // den slås av og på her, ikke av bakvegg.js
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.dot.position.z = 0.006;
    this.dot.renderOrder = 6;
    this.dot.userData.waits = true;
    this.mesh.add(this.dot);
    this.off = onChange(() => { if (this.gate) this.draw(); });
    current = this;
  }

  show(gate) {
    const { game, mesh } = this;
    this.gate = gate;
    this.age = 0;
    this.at = 'play';
    this.seen = undefined;
    this.held.fire = true; // det som er nede fra før, teller ikke
    this.near = {};
    this.who = null;
    this.rows = this.lines(gate.key);
    this.row = Math.min(ROW, Math.floor((DOTS - TOP - 44 - PLAY - 8) / this.rows.length)); // med mange linjer blir de litt lavere, så alt får plass
    this.high = TOP + this.rows.length * this.row + 44 + PLAY;
    mesh.position.copy(gate.wall).addScaledVector(gate.out, OUT);
    // Midt på det som er i bruk, litt over øynene.
    mesh.position.y = THREE.MathUtils.clamp(game.head.y + 0.12, 0.86, 1.3) - (WIDE * (DOTS - this.high)) / DOTS / 2;
    mesh.rotation.y = Math.atan2(gate.out.x, gate.out.z);
    mesh.visible = true;
    mesh.scale.setScalar(0.01);
    mesh.updateMatrixWorld(true);
    game.sound?.once('ping');
    this.draw();
  }

  close() {
    this.keepFigure();
    this.gate = null;
    this.mesh.visible = false;
  }

  // Figuren byttes først når du går inn eller bort, så ikke alle du blar forbi, må lastes ned.
  keepFigure() {
    if (this.who && this.who !== chosen()) choose(this.game, this.who);
    this.who = null;
  }

  // Hvem som er med deg inn, og hvor mange det er plass til.
  team() {
    const { room } = this.game.together ?? {};
    if (!room || room.alone) return '';
    const inside = this.game.together.convoy.inside(this.gate.key);
    if (inside.length) return `${inside.join(' AND ').toUpperCase()} ${inside.length > 1 ? 'ARE' : 'IS'} IN HERE. YOU PLAY TOGETHER`;
    const names = [...room.people.keys()].map((seat) => room.nameOf(seat).toUpperCase());
    return `YOU AND ${names.join(', ')}. ${names.length + 1} OF ${this.gate.mode.seats ?? 4} PLAYERS`;
  }

  // Det du har valgt å gjøre i kokosnøttmodusen: kastingen, mesterskapet eller skytebanen.
  get play() { return this.gate?.key === 'kokos' ? pick('kokos', 'play') : null; }

  get practice() { return this.play === 'range'; }

  // Linjene for en modus. step går til den neste eller den forrige.
  lines(key) {
    const { mode } = this.gate;
    const rows = [];
    const cycle = (list, now, by) => list[(Math.max(0, list.indexOf(now)) + by + list.length) % list.length];
    const figures = key === 'duell' ? [] : choicesFor(key).filter((f) => f.open); // i Gun Ape PvP velger du i galleriet inne på banen
    if (figures.length > 1) {
      const now = () => figures.find((f) => f.id === (this.who ?? chosen())) ?? figures[0];
      rows.push({ name: 'PLAY AS', face: () => now().id, value: () => now().name, about: () => now().gift, step: (by) => { this.who = cycle(figures, now(), by).id; } });
    }
    if (key === 'monsteret') {
      const list = beasts().map((f) => f.id);
      const now = () => (list.includes(chosenBeast()) ? chosenBeast() : list[0]);
      rows.push({ name: 'MONSTER', face: now, value: () => nameOf(now()).toUpperCase(), about: () => giftOf(now()), step: (by) => wishFor(cycle(list, now(), by)) });
    }
    // Vennene dine fra historien. Uten dem er det de tilfeldige apene som er med.
    if (wasHome() && key !== 'overlev') { // der er det ingen andre aper å bytte ut
      const teams = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
      const now = () => teams.find((t) => String(t) === String(crew())) ?? teams[0];
      rows.push({ name: 'TEAM UP', value: () => now().map((id) => NAMES[id]).join(' + ').toUpperCase() || 'ANYONE', about: () => '', step: (by) => askAll(cycle(teams, now(), by)) });
    }
    const grade = () => LEVELS.find((l) => l.id === level());
    if (mode?.level !== false) rows.push({ name: 'LEVEL', value: () => grade().name, about: () => grade().about.toUpperCase(), step: (by) => setLevel(cycle(LEVELS, grade(), by).id) });
    if (['duell', 'sandbox'].includes(key)) rows.push({ name: 'MAP', value: () => groundName(chosenGround(key)), about: () => { const goal = key === 'duell' && goalOf(chosenGround(key)); return goal ? `FIRST TO ${goal} WINS` : ''; }, step: (by) => chooseGround(cycle(keysOf(key), chosenGround(key), by)) });
    for (const o of OPTIONS[key]) {
      const usual = () => (o.level ? livesOf(o.usual) : o.usual);
      const list = () => (typeof o.usual === 'number' ? [...new Set([...o.of, usual()])].sort((a, b) => a - b) : o.of); // ord står i den rekkefølgen de er skrevet
      const now = () => own(key, o.key) ?? usual();
      const off = () => this.play && this.play !== 'throw' && !o.aside; // skytebanen har ingen klokke, og mesterskapet har sin egen
      rows.push({
        name: o.name, value: () => (o.say ? o.say(now()) : String(now())), about: () => (off() ? 'ONLY FOR COCONUTS' : now() === usual() ? 'THE USUAL' : ''),
        step: (by) => { const next = cycle(list(), now(), by); put(key, o.key, next === usual() ? undefined : next); },
      });
    }
    return rows;
  }

  // Hva som er på et punkt på bildet: 'play', 'back', eller [linje, -1 eller 1].
  find(x, y) {
    const i = Math.floor((y - TOP) / this.row);
    if (y >= TOP && i < this.rows.length) return x > VALUE[0] - 20 ? [i, x < (VALUE[0] + VALUE[1]) / 2 ? -1 : 1] : null;
    if (y > this.high - PLAY && y < this.high) return x < 300 ? 'back' : 'play';
    return null;
  }

  // Det en stråle treffer. Prikken viser hvor.
  aim(from, way) {
    const { mesh, dot } = this;
    side.copy(mesh.quaternion).invert();
    const p = spot.copy(from).sub(mesh.position).applyQuaternion(side);
    const d = ray.copy(way).applyQuaternion(side);
    if (d.z > -0.05 || p.z < 0) return null;
    p.addScaledVector(d, -p.z / d.z);
    if (Math.abs(p.x) > WIDE / 2 || Math.abs(p.y) > WIDE / 2) return null;
    dot.visible = true;
    dot.position.x = p.x;
    dot.position.y = p.y;
    return this.find((0.5 + p.x / WIDE) * DOTS, (0.5 - p.y / WIDE) * DOTS);
  }

  // Det en finger trykker på.
  touch(h, name) {
    side.copy(this.mesh.quaternion).invert();
    tip.copy(h.position).addScaledVector(h.direction, 0.09);
    for (const p of [tip, h.position]) {
      const l = spot.copy(p).sub(this.mesh.position).applyQuaternion(side);
      if (Math.abs(l.x) > WIDE / 2 || Math.abs(l.y) > WIDE / 2 || Math.abs(l.z) > TOUCH) continue;
      if (this.near[name]) return null;
      this.near[name] = true;
      return this.find((0.5 + l.x / WIDE) * DOTS, (0.5 - l.y / WIDE) * DOTS);
    }
    const back = spot.copy(tip).sub(this.mesh.position).applyQuaternion(side).z;
    if (back > TOUCH * 2) this.near[name] = false;
    return null;
  }

  update(delta) {
    const { game, gate, mesh, held } = this;
    if (!gate) return;
    this.age += delta;
    const grown = Math.min(1, this.age / SHOWS);
    mesh.scale.setScalar(Math.max(0.01, 1 - (1 - grown) ** 3));
    if (game.light || game.trip) { if (game.trip) this.close(); return; }
    const [x, z] = [game.head.x - gate.wall.x, game.head.z - gate.wall.z];
    if (x * gate.out.x + z * gate.out.z > AWAY || Math.abs(x * gate.right.x + z * gate.right.z) > ASIDE) { this.close(); return; }
    this.dot.visible = false;
    if (!game.inVR) {
      this.look(this.aim(game.head, game.forward));
      return;
    }
    const hands = game.hands();
    let [fire, seen] = [false, null];
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const h = hands[s.handedness === 'left' ? 'L' : 'R'];
      const down = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[4]?.pressed);
      if (h) {
        const pressed = this.touch(h, s.handedness);
        if (pressed) { game.shudder?.(0.5, 40, s.handedness === 'left' ? 'L' : 'R'); this.press(pressed); return; }
        const it = this.aim(h.position, h.direction);
        if (it && (!seen || down)) seen = it;
      }
      fire ||= down;
    }
    this.look(seen);
    if (fire && !held.fire) { held.fire = true; this.press(this.at); return; }
    held.fire = fire;
  }

  // Det du peker på, lyser. Peker du på ingenting, er det PLAY.
  look(it) {
    const at = it ?? 'play';
    if (String(at) === String(this.at)) return;
    this.at = at;
    this.draw();
  }

  press(it) {
    const { game, gate } = this;
    if (!gate || !it) return;
    game.sound?.once('knapp');
    if (it === 'back') { this.close(); return; }
    if (it === 'play') { this.close(); this.hall.go(gate); return; }
    this.rows[it[0]].step(it[1]);
    this.draw();
  }

  // Et klikk på skjerm. Er musa fri, gjelder stedet du klikket.
  click(e) {
    if (!this.gate) return false;
    if (e) {
      const { left, top, width, height } = this.game.renderer.domElement.getBoundingClientRect();
      const way = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(this.game.camera).sub(this.game.head).normalize();
      this.press(this.aim(this.game.head, way));
    } else this.press(this.dot.visible ? this.aim(this.game.head, this.game.forward) : null);
    return true;
  }

  // Tastene på skjerm. Svarer ja når panelet tok den.
  key(code) {
    if (!this.gate) return false;
    if (code === 'Enter' || code === 'Space') { this.press('play'); return true; }
    if (code === 'Backspace') { this.press('back'); return true; }
    if (/^Digit[1-9]$/.test(code) && this.rows[+code.at(-1) - 1]) { this.press([+code.at(-1) - 1, 1]); return true; }
    return false;
  }

  draw() {
    const { pen, map, gate, rows, at, high } = this;
    const { css, mode, key } = gate;
    // Bytter du grad, kan det vanlige bli det samme som du hadde valgt. Da er det ikke noe eget valg lenger.
    for (const o of OPTIONS[key]) if (o.level && own(key, o.key) === livesOf(o.usual)) put(key, o.key, undefined);
    pen.clearRect(0, 0, DOTS, DOTS);
    const plate = (x, y, w, h, r, fill) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fill(); };
    plate(4, 4, DOTS - 8, high + 12, 48, css);
    plate(12, 12, DOTS - 24, high - 4, 42, '#11181a');
    words(pen, mode.name.toUpperCase(), DOTS / 2, 70, 82, '#ffffff', { align: 'center', weight: 900, room: DOTS - 100 });
    words(pen, ABOUT[key], DOTS / 2, 134, 38, css, { align: 'center', weight: 700, room: DOTS - 100 });
    rows.forEach((row, i) => {
      const y = TOP + i * this.row;
      const mid = y + (this.row - 10) / 2;
      words(pen, row.name, 50, mid, 44, '#a9b8b6', { weight: 800, room: VALUE[0] - 76 });
      plate(VALUE[0], y, VALUE[1] - VALUE[0], this.row - 12, 26, '#223033');
      for (const [way, x] of [[-1, VALUE[0]], [1, VALUE[1] - 92]]) {
        const on = at[0] === i && at[1] === way;
        plate(x, y, 92, this.row - 12, 26, on ? '#ffd257' : '#33464a');
        this.arrow(x + 46, mid - 1, way, on ? '#11181a' : '#ffffff');
      }
      const face = row.face?.();
      const middle = (VALUE[0] + VALUE[1]) / 2 + (face ? 52 : 0);
      if (face) paint(pen, face, VALUE[0] + 100, y + 4, this.row - 20);
      const about = row.about();
      words(pen, row.value(), middle, about ? mid - 16 : mid, 52, '#ffffff', { align: 'center', weight: 900, room: face ? 330 : 440 });
      if (about) words(pen, about, middle, mid + 29, 27, '#ffc46a', { align: 'center', weight: 700, room: face ? 330 : 440 });
    });
    const note = this.team() || (key === 'sandbox' ? 'PRESS X INSIDE FOR THE TOY BOX' : this.practice ? 'JUST PRACTICE. NO SCORE' : this.play === 'cup' || counts(key) ? 'COUNTS FOR THE HIGH SCORE' : 'JUST FOR FUN. NO POINTS OR HIGH SCORE');
    words(pen, note, DOTS / 2, TOP + rows.length * this.row + 16, 29, (this.play === 'cup' || counts(key)) && !this.practice ? '#8fa19e' : '#ffc46a', { align: 'center', weight: 700, room: DOTS - 90 });
    const low = high - PLAY + 6;
    plate(40, low, 250, PLAY - 26, 34, at === 'back' ? '#ffd257' : '#33464a');
    words(pen, 'BACK', 165, low + (PLAY - 26) / 2, 50, at === 'back' ? '#11181a' : '#ffffff', { align: 'center' });
    plate(314, low, VALUE[1] - 314, PLAY - 26, 34, at === 'play' ? '#ffd257' : '#7c6a34');
    words(pen, this.game.together?.convoy?.inside(key).length ? 'JOIN' : 'PLAY', (314 + VALUE[1]) / 2, low + (PLAY - 26) / 2, 72, at === 'play' ? '#11181a' : '#ffffff', { align: 'center', weight: 900 });
    map.needsUpdate = true;
  }

  arrow(x, y, way, colour) {
    const { pen } = this;
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(x + way * 18, y);
    pen.lineTo(x - way * 14, y - 24);
    pen.lineTo(x - way * 14, y + 24);
    pen.fill();
  }

  dispose() {
    this.off();
    this.gate = null;
    this.map.dispose();
  }
}
