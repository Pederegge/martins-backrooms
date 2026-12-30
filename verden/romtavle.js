// Tavla i lobbyen der du åpner et rom eller taster koden til en venn. Den henger til høyre for speilet, og bare når rommene er åpne, se rom.js.
import * as THREE from 'three';
import { bornIn, friendsOpen, mayMeet, settled } from './alder.js';
import { isOpen } from './laaser.js';
import { Buttons } from './knapper.js';
import { NAMES, SEATS, lobbyOpen, meets, placesIn, strangersTalk } from './rom.js';
import { blocked, called, unblock } from './sperret.js';
import * as style from './tavlestil.js';
import { update } from './utgave.js';

const [WIDE, HIGH, MIDDLE] = [1.5, 1.2, 0.82];  // meter. Øynene er 75 cm over gulvet
const DOTS = 640;             // punkter per meter
const OUT = 0.162;            // så langt ut fra veggen er skjermen
const EDGE = 0.07;            // så langt inn fra kanten på en knapp begynner den å telle for hånden, så den ikke tar naboen
const NEAR = 1.7;             // så nær må du stå for å trykke
const LONG = 6;               // sifre i koden
const BLUE = '#56c8ff';        // som skiltet over
const [GOLD, ON, DIM, BAD] = [style.SUN, style.ICE, style.SOFT, style.RED];

// Knappene: hva de gjør, midten målt fra midten av tavla, og størrelsen. Alt i meter.
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'visk', '0'].map((key, i) => ({ key, x: 0.29 + (i % 3) * 0.175, y: 0.27 - Math.floor(i / 3) * 0.175, w: 0.155, h: 0.155 }));
const OPEN = { key: 'ny', x: -0.36, y: 0.13, w: 0.62, h: 0.2 };
// Inn til dem du ikke kjenner. Den er der bare når den åpne lobbyen er åpen, se rom.js.
const STREET = { key: 'apen', x: -0.36, y: 0.345, w: 0.62, h: 0.17 };
const STREET_IN = { key: 'apen', x: 0.5, y: 0.355, w: 0.42, h: 0.14 };
const LEAVE = { key: 'ut', x: 0.5, y: -0.48, w: 0.38, h: 0.15 };
const LOCK = { key: 'las', x: 0.06, y: -0.48, w: 0.38, h: 0.15 };
const PAGE = { ...LOCK, key: 'side' }; // på et åpent sted er det flere enn det er rader til
const MIC = { key: 'mikrofon', x: -0.42, y: -0.48, w: 0.46, h: 0.15 };
const rowAt = (i) => 0.13 - i * 0.145;
const REMOVE = Array.from({ length: SEATS }, (_, seat) => ({ key: 'sett ut', seat, x: 0.62, y: rowAt(seat), w: 0.13, h: 0.115 }));

// Hver spiller har sin egen side, der man blokkerer og melder fra.
const MORE = REMOVE.map((b) => ({ ...b, key: 'hvem', x: 0.32 }));
const BACK = { key: 'tilbake', x: 0.5, y: -0.48, w: 0.38, h: 0.15 };
const BLOCK = { key: 'sperr', x: 0, y: 0.1, w: 0.9, h: 0.17 };
const REPORT = { key: 'meld', x: 0, y: -0.12, w: 0.9, h: 0.17 };
// Grunnene. Nummeret lagres i meldingen, så rekkefølgen må ikke endres. REASONS i tjeneste/rom/rom.js er hvor mange det er.
export const WHY = ['MEAN OR BAD WORDS', 'BULLYING', 'ASKED PRIVATE THINGS', 'GROWN-UP TALK', 'SOMETHING ELSE'];
const REASON = WHY.map((words, why) => ({ key: 'grunn', why, x: 0, y: 0.285 - why * 0.14, w: 1.1, h: 0.12 }));
// De åpne stedene, og årstallet man blir spurt om første gang.
const PLACES = [['lobby', 'LOBBY'], ['sandbox', 'SANDBOX'], ['jungel', 'JUNGLE']].map(([to, words], i) => ({ key: 'sted', to, words, x: 0, y: 0.25 - i * 0.19, w: 0.9, h: 0.16 }));
const YEAR = KEYS.map((b) => ({ ...b, y: b.y + 0.03 }));
const LIST = { key: 'liste', x: -0.36, y: -0.48, w: 0.5, h: 0.13 };
const SHOWN = 5;              // så mange blokkerte vises om gangen, de siste først
const FREE = Array.from({ length: SHOWN }, (_, i) => ({ key: 'slipp', i, x: 0.52, y: 0.27 - i * 0.15, w: 0.36, h: 0.12 }));
const MUTE = REMOVE.map((b) => ({ ...b, key: 'demp', x: 0.47 }));

export class RoomBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, room: game.together.room, voice: game.together.voice, typed: '', sure: null, page: '', about: null, told: '', seen: '', first: 0, at: new THREE.Vector3() });
    const { root: screen, map, pen } = style.mounted([WIDE, HIGH], [Math.round(WIDE * DOTS), Math.round(HIGH * DOTS)], BLUE);
    Object.assign(this, { map, pen });
    screen.position.set(0, MIDDLE, OUT);
    // På skjermen har du ingen hånd å peke med. Da viser en prikk hva du trykker på.
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20), new THREE.MeshBasicMaterial({ color: GOLD }));
    this.dot.visible = false;
    parent.add(screen, this.dot);
    this.sets = { ute: this.make([...KEYS, OPEN, STREET, LIST]), inne: this.make([STREET_IN, LEAVE, LOCK, PAGE, MIC, ...REMOVE, ...MUTE, ...MORE]), hvem: this.make([BLOCK, REPORT, BACK]), grunn: this.make([...REASON, BACK]), liste: this.make([...FREE, BACK]), apne: this.make([...PLACES, BACK]), alder: this.make([...YEAR, { ...BACK, x: -0.36 }]) };
    this.deaf = [this.room.on('meldt', ({ ok }) => { this.told = ok ? 'SENT. TELL A GROWN-UP TOO' : 'NO CONTACT. TRY AGAIN'; }), this.room.on('sperr', () => { this.told = this.told.startsWith('SENT') ? 'SENT. YOU NEVER MEET AGAIN' : 'BLOCKED. YOU CAN LEAVE NOW'; })];
    this.type = (e) => this.typeKey(e);
    addEventListener('keydown', this.type);
    this.draw();
  }

  make(keys) {
    const list = keys.map((k) => {
      const mesh = new THREE.Object3D();
      const place = new THREE.Vector3(k.x, MIDDLE + k.y, OUT);
      mesh.position.copy(place);
      this.root.add(mesh);
      return { ...k, mesh, place, half: [Math.max(0, k.w / 2 - EDGE), Math.max(0, k.h / 2 - EDGE)], down: 0, wall: true };
    });
    return new Buttons(this.game, list, 0.085, false, () => this.aimed(list));
  }

  point() {
    const { game, dot, root } = this;
    dot.visible = false;
    if (!this.near || game.inVR) return;
    const from = root.worldToLocal(game.head.clone());
    const way = root.worldToLocal(game.head.clone().add(game.forward)).sub(from);
    if (way.z > -0.05) return;
    from.addScaledVector(way, (OUT - from.z) / way.z);
    dot.position.set(from.x, from.y, OUT + 0.004);
    dot.visible = Math.abs(from.x) < WIDE / 2 && Math.abs(from.y - MIDDLE) < HIGH / 2;
  }

  // Knappen prikken er på.
  aimed(list) {
    const { x, y } = this.dot.position;
    return this.dot.visible ? list.findIndex((b) => !b.off && Math.abs(x - b.x) <= b.w / 2 + 0.01 && Math.abs(y - MIDDLE - b.y) <= b.h / 2 + 0.01) : -1;
  }

  // På skjermen kan koden skrives på tastaturet når du står ved tavla.
  typeKey(e) {
    const { game } = this;
    const key = e.key === 'Backspace' ? 'visk' : /^\d$/.test(e.key) ? e.key : '';
    if (e.repeat || !this.near || !['ute', 'alder'].includes(this.now) || !game.running || game.inVR || game.seated) return;
    const b = this.sets[this.now].list.find((k) => k.key === key);
    if (b) this.press(b);
  }

  // Raden på tavla og plassen i rommet er ikke det samme når det er flere enn fire. På et åpent sted står du øverst, så laget ditt, og så resten.
  get seats() {
    const { room } = this;
    return room.open ? [room.seat, ...[...room.people.keys()].sort((a, b) => room.mate(b) - room.mate(a) || a - b)] : [0, 1, 2, 3];
  }

  seatOf(b) { return this.seats[b.seat + this.first] ?? null; }

  get pages() { return Math.ceil(this.seats.length / SEATS); }

  get outside() { return this.room.state === 'ute'; }

  // Siden som er framme.
  get now() { return this.page || (this.outside ? 'ute' : 'inne'); }

  turn(page = '', about = this.about) { Object.assign(this, { page, about: page ? about : null, told: '', sure: null }); }

  update(delta) {
    const { game, room, sets } = this;
    this.root.getWorldPosition(this.at);
    if (this.first >= this.pages * SEATS) this.first = 0;
    const near = Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < NEAR;
    this.near = near;
    this.point();
    if (this.page === 'apne' || this.page === 'alder') { if (room.open || !(this.outside || room.inside)) this.turn(); } else if (this.page === 'liste' ? !this.outside : this.page && !this.canMute(this.about)) this.turn();
    // Lås og neste side deler plass, og bare den som vises, tar trykket.
    for (const b of sets.inne.list) if (b.key === 'las' || b.key === 'side') b.off = b.key === (room.open ? 'las' : 'side');
    const now = sets[this.now];
    for (const s of Object.values(sets)) if (s !== now || !near) s.clicked = false;
    if (!near) { this.sure = null; if (this.page) this.turn(); }
    const i = near ? now.read() : -1;
    if (i >= 0) this.press(now.list[i]);
    let lit = '';
    for (const b of now.list) { if (b.down > 0) lit += b.key; b.down = Math.max(0, b.down - delta * 4); }
    const key = `${room.state} ${room.stamp} ${this.typed} ${this.sure} ${this.first} ${this.page} ${this.about} ${this.told} ${lit} ${room.problem} ${this.voice.stamp} ${this.voice.state} ${[...room.people.keys()].filter((s) => this.voice.isLoud(s))}`;
    if (key === this.seen) return;
    this.seen = key;
    this.draw();
  }

  press(b) {
    const { room, game } = this;
    if (b.key === (room.open ? 'las' : 'side') || (b.key === 'side' && this.pages < 2)) return;
    const seat = this.seatOf(b);
    if (b.key === 'sett ut' && !this.canRemove(seat)) return;
    if (b.key === 'las' && !room.leads) return;
    if (b.key === 'apen' && (!lobbyOpen() || room.open || (room.state !== 'ute' && !room.inside))) return;
    if (b.key === 'sted' && !this.unlocked(b)) return;
    if (b.key === 'demp' && !this.canMute(seat)) return;
    if (b.key === 'mikrofon' && !this.voice.able) return;
    if (b.key === 'hvem' && !this.canMute(seat)) return;
    if ((b.key === 'sperr' || b.key === 'meld') && !this.known) return;
    if (b.key === 'liste' && !blocked().length) return;
    if (b.key === 'slipp' && !this.listed[b.i]) return;
    b.down = 1;
    game.sound?.once('knapp');
    if (b.key !== 'sett ut' && b.key !== 'sperr') this.sure = null;
    switch (b.key) {
      case 'ny':
        if (room.old) { update(); break; }
        this.typed = ''; room.make(); break;
      case 'apen': this.typed = ''; this.turn(settled() || !strangersTalk() ? 'apne' : 'alder'); break;
      case 'sted': this.turn(); game.together.convoy.openLobby(b.to); break;
      case 'ut': room.leave(); break;
      case 'mikrofon': this.voice.toggle(); break;
      case 'demp': this.voice.mute(seat); break;
      case 'las': room.lock(!room.locked); break;
      case 'visk': this.typed = this.typed.slice(0, -1); room.problem = ''; break;
      case 'hvem': this.turn('hvem', seat); break;
      case 'side': this.first = (this.first + SEATS) % (this.pages * SEATS); break;
      case 'liste': this.turn('liste'); break;
      case 'tilbake': this.typed = ''; this.turn(this.page === 'grunn' ? 'hvem' : ''); break;
      case 'meld': this.turn('grunn'); break;
      case 'grunn': this.turn('hvem'); this.told = 'SENDING'; if (!this.voice.muted.has(this.about)) this.voice.mute(this.about); room.report(this.about, b.why); break;
      case 'slipp': unblock(this.listed[b.i].key); this.told = `${blocked().length}`; if (!blocked().length) this.turn(); break;
      // Ett trykk til for å være sikker.
      case 'sperr': if (this.sure === 'sperr') { room.block(this.about); this.sure = null; } else this.sure = 'sperr'; break;
      case 'sett ut': if (this.sure === seat) { room.remove(seat); this.sure = null; } else this.sure = seat; break;
      default:
        room.problem = '';
        this.typed += b.key;
        if (this.page === 'alder') {
          if (this.typed.length < 4) return;
          if (bornIn(Number(this.typed))) this.turn('apne'); else this.told = 'TRY AGAIN';
          this.typed = '';
          return;
        }
        if (this.typed.length < LONG) return;
        room.join(this.typed);
        this.typed = '';
    }
  }

  unlocked({ to }) { return to === 'lobby' || isOpen(to); }

  canRemove(seat) { return !this.room.open && this.room.leads && this.room.people.has(seat); }

  canMute(seat) { return this.room.people.has(seat); }

  // Har den det gjelder en konto? Uten er det ingen å blokkere til neste gang.
  get known() { return Boolean(this.room.people.get(this.about)?.name); }

  get listed() { return blocked().reverse().slice(0, SHOWN); }

  draw() {
    const { pen, map, room, voice } = this;
    const { width: w, height: h } = map.image;
    const px = (x, y) => [w / 2 + x * DOTS, h / 2 - y * DOTS];
    const text = (words, x, y, size, colour = ON, align = 'left') => style.write(pen, words, ...px(x, y), size, colour, { align, room: align === 'center' ? 2 * (WIDE / 2 - 0.05 - Math.abs(x)) * DOTS : Infinity });
    const plate = ({ x, y, w: a, h: b }, words, size, colour = ON, on = false) => {
      const [cx, cy] = px(x, y);
      const at = [cx - (a * DOTS) / 2, cy - (b * DOTS) / 2, a * DOTS, b * DOTS];
      const main = colour === GOLD || words === 'OPEN A ROOM' || words === 'UPDATE GAME'; // det viktigste på siden er en lys knapp
      if (on || (main && words.length > 1)) style.cap(pen, ...at, on ? style.PALE : colour);
      else style.panel(pen, ...at, { tone: colour, lit: colour !== ON, edge: 3 });
      style.write(pen, words, cx, cy + 3, size, on || (main && words.length > 1) ? style.INK : colour === ON ? style.PALE : colour, { align: 'center', weight: 900, room: a * DOTS - 24 });
    };
    style.backdrop(pen, w, h, BLUE);
    style.headline(pen, room.open ? 'OPEN LOBBY' : ['apne', 'alder'].includes(this.page) ? 'MEET OTHER APES' : 'PLAY WITH FRIENDS', ...px(0, 0.51), 66, BLUE);
    const down = (key) => this.sets[this.now].list.some((b) => b.key === key && b.down > 0);
    if (this.page) this.drawPage({ text, plate, down });
    else if (this.outside) {
      if (blocked().length) plate(LIST, `BLOCKED: ${blocked().length}`, 30, DIM, down('liste'));
      if (lobbyOpen()) plate(STREET, 'MEET OTHER APES', 38, GOLD, down('apen'));
      plate(OPEN, room.old ? 'UPDATE GAME' : 'OPEN A ROOM', 46, ON, down('ny'));
      text('OR TYPE THEIR CODE', -0.36, -0.06, 32, ON, 'center');
      text(this.typed.padEnd(LONG, '-').split('').join(' '), -0.36, -0.2, 58, this.typed ? '#ffffff' : DIM, 'center');
      if (room.problem) text(room.problem.toUpperCase(), -0.36, -0.36, 26, BAD, 'center');
      for (const k of KEYS) plate(k, k.key === 'visk' ? '<' : k.key, 62, ON, down(k.key));
    } else {
      const wait = !room.inside;
      const both = lobbyOpen() && !room.open && !wait;
      text(room.waiting ? 'FULL RIGHT NOW' : wait ? 'CONNECTING' : room.open ? voice.able ? meets() ? 'TALK TO APES NEAR YOU' : 'ONLY YOUR FRIENDS HEAR YOU' : 'VOICE IS OFF' : room.code.split('').join(' '), both ? -0.24 : 0, 0.36, wait ? 60 : room.open ? 46 : both ? 76 : 96, '#ffffff', 'center');
      if (both) plate(STREET_IN, 'MEET OTHERS', 32, GOLD, down('apen'));
      text(wait ? '' : room.open ? `${room.people.size + 1} OF ${placesIn(room.place)} APES HERE. PRESS ! TO BLOCK OR REPORT` : room.locked ? 'LOCKED. NOBODY NEW CAN COME IN' : !friendsOpen() ? 'VOICE CHAT IS OFF. TURN IT ON IN THE PAUSE MENU' : 'GIVE THE CODE ONLY TO YOUR FRIENDS', 0, 0.245, 30, room.locked ? BAD : ON, 'center');
      if (!wait) for (let row = 0; row < SEATS; row++) {
        const seat = this.seatOf({ seat: row });
        const [mine, there] = [seat === room.seat, room.people.has(seat)];
        const y = rowAt(row);
        pen.fillStyle = mine || there ? NAMES[seat].colour : '#24445a';
        pen.beginPath();
        pen.arc(...px(-0.62, y), 20, 0, 7);
        pen.fill();
        text(mine || there ? room.nameOf(seat).toUpperCase() : 'EMPTY', -0.55, y - 0.004, (mine || there) && room.nameOf(seat).length > 9 ? 31 : 44, mine || there ? NAMES[seat].colour : DIM);
        if (mine) text(seat === room.boss ? 'YOU, HOST' : 'YOU', 0.045, y - 0.004, 26, ON);
        else if (this.sure === seat && there) text('SURE?', 0.06, y - 0.004, 34, BAD);
        else if (there && voice.muted.has(seat)) text('MUTED', 0.045, y - 0.004, 26, BAD);
        else if (there && voice.isLoud(seat)) text('TALKING', 0.045, y - 0.004, 26, GOLD);
        else if (there && voice.able && !room.people.get(seat).talk && (!room.open || meets())) text('NO VOICE', 0.045, y - 0.004, 26, DIM);
        else if (there && seat === room.boss) text('HOST', 0.045, y - 0.004, 26, ON);
        if (this.canMute(seat)) plate(MORE[row], '!', 44, GOLD);
        if (this.canMute(seat)) this.speaker(px(MUTE[row].x, y), voice.muted.has(seat));
        if (this.canRemove(seat)) plate(REMOVE[row], 'X', 40, BAD, this.sure === seat);
      }
      if (!wait && voice.able) plate(MIC, voice.problem || (voice.silent ? 'NO SOUND FROM MIC' : voice.on ? 'MIC IS ON' : 'MIC IS OFF'), voice.problem || voice.silent ? 26 : 38, voice.silent ? GOLD : voice.on && !voice.problem ? ON : BAD, down('mikrofon'));
      if (room.leads && !room.open) plate(LOCK, room.locked ? 'UNLOCK' : 'LOCK', 38, room.locked ? BAD : ON, down('las'));
      if (room.open && !wait && this.pages > 1) plate(PAGE, `${this.first / SEATS + 1} OF ${this.pages}`, 38, ON, down('side'));
      plate(LEAVE, wait ? 'STOP' : 'LEAVE', 38, ON, down('ut'));
    }
    map.needsUpdate = true;
  }

  // Siden til en spiller, grunnene til å melde fra, og lista over dem man har blokkert.
  drawPage({ text, plate, down }) {
    const { room, about, page, told } = this;
    plate(BACK, 'BACK', 38, ON, down('tilbake'));
    if (page === 'liste') {
      text('YOU HAVE BLOCKED', 0, 0.39, 34, ON, 'center');
      this.listed.forEach((b, i) => { text(called(b).toUpperCase(), -0.68, FREE[i].y - 0.004, 38, '#ffffff'); plate(FREE[i], 'UNBLOCK', 30); });
      return;
    }
    if (page === 'apne') {
      text('WHERE DO YOU WANT TO GO?', 0, 0.39, 34, ON, 'center');
      for (const b of PLACES) plate(b, this.unlocked(b) ? b.words : `${b.words}: LOCKED`, 50, this.unlocked(b) ? GOLD : DIM);
      text(!strangersTalk() ? 'WAVE, JUMP AND PLAY TOGETHER' : mayMeet() ? 'REPORTS SEND US THE LAST MINUTE OF VOICE' : 'VOICE IS FOR 13 AND UP', 0, -0.29, 28, ON, 'center');
      text(!strangersTalk() ? 'ONLY FRIENDS CAN HEAR EACH OTHER' : mayMeet() ? 'NO OTHER VOICE IS KEPT' : 'YOU CAN PLAY WITHOUT IT', 0, -0.35, 28, ON, 'center');
      return;
    }
    if (page === 'alder') {
      text('WHAT YEAR', -0.36, 0.27, 48, '#ffffff', 'center');
      text('WERE YOU BORN?', -0.36, 0.18, 48, '#ffffff', 'center');
      text(this.typed.padEnd(4, '-').split('').join(' '), -0.36, 0.01, 72, this.typed ? '#ffffff' : DIM, 'center');
      text(told || 'WE DO NOT SAVE THE YEAR', -0.36, -0.16, 28, told ? BAD : ON, 'center');
      for (const k of YEAR) plate(k, k.key === 'visk' ? '<' : k.key, 62, ON, down(k.key));
      return;
    }
    text(room.nameOf(about).toUpperCase(), 0, page === 'grunn' ? 0.39 : 0.33, 56, NAMES[about]?.colour, 'center');
    if (page === 'grunn') { for (const b of REASON) plate(b, WHY[b.why], 40, ON); return; }
    if (!this.known) { text('NO ACCOUNT. MUTE THEM,', 0, 0.08, 40, ON, 'center'); text('OR LEAVE THE ROOM', 0, -0.02, 40, ON, 'center'); return; }
    plate(BLOCK, this.sure === 'sperr' ? 'PRESS AGAIN TO BLOCK' : 'BLOCK', 44, BAD, this.sure === 'sperr');
    plate(REPORT, 'REPORT', 44, GOLD, down('meld'));
    if (told) text(told, 0, -0.3, 34, '#ffffff', 'center');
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
    removeEventListener('keydown', this.type);
    for (const f of this.deaf) f();
    for (const s of Object.values(this.sets)) s.dispose();
    this.map.dispose();
    this.dot.geometry.dispose();
    this.dot.material.dispose();
  }
}
