// Tavla i lobbyen der du åpner et rom eller taster koden til en venn. Den henger ved portalen, og bare når rommene er åpne, se rom.js.
import * as THREE from 'three';
import { Buttons } from './knapper.js';
import * as look from './flater.js';
import { NAMES, SEATS } from './rom.js';
import { BAD, DIM, ON, blank, write } from './teknikk.js';

const [WIDE, HIGH, MIDDLE] = [1.5, 1.2, 0.82];  // meter. Øynene er 75 cm over gulvet
const DOTS = 640;             // punkter per meter
const OUT = 0.162;            // så langt ut fra veggen er skjermen
const NEAR = 1.7;             // så nær må du stå for å trykke
const LONG = 6;               // sifre i koden
const LIGHT = [0.42, 0.44, 0.42];
const GOLD = '#ffc94d';

// Knappene: hva de gjør, midten målt fra midten av tavla, og størrelsen. Alt i meter.
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'visk', '0'].map((key, i) => ({ key, x: 0.29 + (i % 3) * 0.175, y: 0.27 - Math.floor(i / 3) * 0.175, w: 0.155, h: 0.155 }));
const OPEN = { key: 'ny', x: -0.36, y: 0.13, w: 0.62, h: 0.2 };
const LEAVE = { key: 'ut', x: 0.5, y: -0.48, w: 0.38, h: 0.15 };
const LOCK = { key: 'las', x: 0.06, y: -0.48, w: 0.38, h: 0.15 };
const MIC = { key: 'mikrofon', x: -0.42, y: -0.48, w: 0.46, h: 0.15 };
const rowAt = (i) => 0.13 - i * 0.145;
const REMOVE = Array.from({ length: SEATS }, (_, seat) => ({ key: 'sett ut', seat, x: 0.62, y: rowAt(seat), w: 0.13, h: 0.115 }));

const MUTE = REMOVE.map((b) => ({ ...b, key: 'demp', x: 0.47 }));

export class RoomBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, room: game.together.room, voice: game.together.voice, typed: '', sure: null, seen: '', at: new THREE.Vector3() });
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * DOTS), height: Math.round(HIGH * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.08, HIGH + 0.08, 0.05), look.prop('#2b3134', { light: LIGHT, shine: 0.6 }));
    frame.position.set(0, MIDDLE, 0.135);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, MIDDLE, OUT);
    parent.add(frame, screen);
    this.sets = { ute: this.make([...KEYS, OPEN]), inne: this.make([LEAVE, LOCK, MIC, ...REMOVE, ...MUTE]) };
    this.draw();
  }

  make(keys) {
    const list = keys.map((k) => {
      const mesh = new THREE.Object3D();
      const place = new THREE.Vector3(k.x, MIDDLE + k.y, OUT);
      mesh.position.copy(place);
      this.root.add(mesh);
      return { ...k, mesh, place, down: 0, wall: true };
    });
    return new Buttons(this.game, list, 0.085, false);
  }

  get outside() { return this.room.state === 'ute'; }

  update(delta) {
    const { game, room, sets } = this;
    this.root.getWorldPosition(this.at);
    const near = Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < NEAR;
    const [now, other] = this.outside ? [sets.ute, sets.inne] : [sets.inne, sets.ute];
    other.clicked = false;
    if (!near) { now.clicked = false; this.sure = null; }
    const i = near ? now.read() : -1;
    if (i >= 0) this.press(now.list[i]);
    let lit = '';
    for (const b of now.list) { if (b.down > 0) lit += b.key; b.down = Math.max(0, b.down - delta * 4); }
    const key = `${room.state} ${room.stamp} ${this.typed} ${this.sure} ${lit} ${room.problem} ${this.voice.stamp} ${this.voice.state} ${[...room.people.keys()].filter((s) => this.voice.isLoud(s))}`;
    if (key === this.seen) return;
    this.seen = key;
    this.draw();
  }

  press(b) {
    const { room, game } = this;
    if (b.key === 'sett ut' && !this.canRemove(b.seat)) return;
    if (b.key === 'las' && !room.leads) return;
    if (b.key === 'demp' && !this.canMute(b.seat)) return;
    if (b.key === 'mikrofon' && !this.voice.able) return;
    b.down = 1;
    game.sound?.once('knapp');
    if (b.key !== 'sett ut') this.sure = null;
    switch (b.key) {
      case 'ny': this.typed = ''; room.make(); break;
      case 'ut': room.leave(); break;
      case 'mikrofon': this.voice.toggle(); break;
      case 'demp': this.voice.mute(b.seat); break;
      case 'las': room.lock(!room.locked); break;
      case 'visk': this.typed = this.typed.slice(0, -1); room.problem = ''; break;
      // Ett trykk til for å være sikker.
      case 'sett ut': if (this.sure === b.seat) { room.remove(b.seat); this.sure = null; } else this.sure = b.seat; break;
      default:
        room.problem = '';
        this.typed += b.key;
        if (this.typed.length < LONG) return;
        room.join(this.typed);
        this.typed = '';
    }
  }

  canRemove(seat) { return this.room.leads && this.room.people.has(seat); }

  canMute(seat) { return this.room.people.has(seat); }

  draw() {
    const { pen, map, room, voice } = this;
    const { width: w, height: h } = map.image;
    const px = (x, y) => [w / 2 + x * DOTS, h / 2 - y * DOTS];
    const text = (words, x, y, size, colour = ON, align = 'left') => write(pen, words, ...px(x, y), size, colour, { align, weight: 800 });
    const plate = ({ x, y, w: a, h: b }, words, size, colour = ON, on = false) => {
      const [cx, cy] = px(x, y);
      pen.fillStyle = on ? colour : '#10241a';
      pen.strokeStyle = colour;
      pen.lineWidth = 4;
      pen.beginPath();
      pen.roundRect(cx - (a * DOTS) / 2, cy - (b * DOTS) / 2, a * DOTS, b * DOTS, 14);
      pen.fill();
      pen.stroke();
      write(pen, words, cx, cy + 3, size, on ? '#07100b' : colour, { align: 'center', weight: 800 });
    };
    blank(pen, w, h);
    text('PLAY WITH FRIENDS', 0, 0.51, 60, GOLD, 'center');
    const down = (key) => (this.outside ? this.sets.ute : this.sets.inne).list.some((b) => b.key === key && b.down > 0);
    if (this.outside) {
      plate(OPEN, 'OPEN A ROOM', 46, ON, down('ny'));
      text('OR TYPE THEIR CODE', -0.36, -0.06, 32, ON, 'center');
      text(this.typed.padEnd(LONG, '-').split('').join(' '), -0.36, -0.2, 58, this.typed ? '#ffffff' : DIM, 'center');
      if (room.problem) text(room.problem.toUpperCase(), -0.36, -0.36, 26, BAD, 'center');
      for (const k of KEYS) plate(k, k.key === 'visk' ? '<' : k.key, 62, ON, down(k.key));
    } else {
      const wait = !room.inside;
      text(wait ? 'CONNECTING' : room.code.split('').join(' '), 0, 0.36, wait ? 60 : 96, '#ffffff', 'center');
      text(wait ? '' : room.locked ? 'LOCKED. NOBODY NEW CAN COME IN' : 'GIVE THE CODE ONLY TO YOUR FRIENDS', 0, 0.245, 30, room.locked ? BAD : ON, 'center');
      if (!wait) for (let seat = 0; seat < SEATS; seat++) {
        const [mine, there] = [seat === room.seat, room.people.has(seat)];
        const y = rowAt(seat);
        pen.fillStyle = mine || there ? NAMES[seat].colour : '#1d3f2e';
        pen.beginPath();
        pen.arc(...px(-0.62, y), 20, 0, 7);
        pen.fill();
        text(mine || there ? room.nameOf(seat).toUpperCase() : 'EMPTY', -0.55, y - 0.004, room.nameOf(seat).length > 9 ? 31 : 44, mine || there ? NAMES[seat].colour : DIM);
        if (mine) text('YOU', 0.06, y - 0.004, 36, ON);
        else if (this.sure === seat && there) text('TAKE OUT?', 0.06, y - 0.004, 36, BAD);
        else if (there && voice.muted.has(seat)) text('MUTED', 0.06, y - 0.004, 30, BAD);
        else if (there && voice.isLoud(seat)) text('TALKING', 0.06, y - 0.004, 30, GOLD);
        if (seat === room.boss) text('HOST', 0.27, y - 0.004, 30, ON);
        if (this.canMute(seat)) this.speaker(px(MUTE[seat].x, y), voice.muted.has(seat));
        if (this.canRemove(seat)) plate(REMOVE[seat], 'X', 40, BAD, this.sure === seat);
      }
      if (!wait && voice.able) plate(MIC, voice.problem || (voice.on ? 'MIC IS ON' : 'MIC IS OFF'), voice.problem ? 26 : 38, voice.on && !voice.problem ? ON : BAD, down('mikrofon'));
      if (room.leads) plate(LOCK, room.locked ? 'UNLOCK' : 'LOCK', 38, room.locked ? BAD : ON, down('las'));
      plate(LEAVE, wait ? 'STOP' : 'LEAVE', 38, ON, down('ut'));
    }
    map.needsUpdate = true;
  }

  // En høyttaler, med strek over når den er dempet.
  speaker([x, y], off) {
    const { pen } = this;
    Object.assign(pen, { strokeStyle: off ? BAD : ON, fillStyle: off ? BAD : ON, lineWidth: 5, lineCap: 'round' });
    pen.beginPath(); pen.roundRect(x - 40, y - 36, 80, 72, 14); pen.stroke();
    pen.beginPath(); pen.moveTo(x - 22, y - 8); pen.lineTo(x - 11, y - 8); pen.lineTo(x + 3, y - 20); pen.lineTo(x + 3, y + 20); pen.lineTo(x - 11, y + 8); pen.lineTo(x - 22, y + 8); pen.fill();
    pen.beginPath();
    if (off) { pen.moveTo(x - 24, y + 24); pen.lineTo(x + 24, y - 24); } else { pen.arc(x + 4, y, 12, -0.9, 0.9); pen.moveTo(x + 17, y - 15); pen.arc(x + 4, y, 21, -0.85, 0.85); }
    pen.stroke();
  }

  dispose() {
    for (const s of Object.values(this.sets)) s.dispose();
    this.map.dispose();
  }
}
