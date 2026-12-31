// Lekeboksen i Sandbox: panelet som kommer foran deg når du trykker X, eller G på skjerm. Her tar du fram leker og monstre, og bytter regler mens du spiller.
// Det pekes og trykkes slik som på panelet ved portalene, se portalpanel.js.
import * as THREE from 'three';
import { SKILLS } from '../monstre/evner.js';
import { onChange, paint } from './figurer.js';
import { MOODS, MOST, kinds } from './lekedyr.js';
import { GAMES } from './spillelek.js';
import { KINDS } from './lekeplass.js';
import { GatePanel } from './portalpanel.js';
import * as style from './tavlestil.js';

const DOTS = [1024, 952];
const SIZE = [1.3, 1.21];    // meter
const STEPS = { PadUp: [0, -1], PadDown: [0, 1], PadLeft: [-1, 0], PadRight: [1, 0] }; // styrekrysset, se handkontroll.js
const LOWEST = 0.9;          // meter fra gulvet til midten av panelet, minst
const OUT = 0.36;            // det samme som i portalpanel.js
const [WIDE, HIGH] = [240, 150];
const COLOUR = '#ff8fd0';
const TOYS = Object.keys(KINDS);
// Det som ikke er leker: det du setter ut og det du kaster. Navnet, fargen og tegningen.
const MORE = { tramp: ['TRAMPOLINE', '#ff6fb0'], cannon: ['CANNON', '#8d97a8'], mines: ['COCO MINES', '#d98a48'], gas: ['STINK FRUIT', '#a4e23c'] };
const PAGES = { toys: 'TOYS', games: 'GAMES', monsters: 'MONSTERS', rules: 'RULES' };
const POWERS = Object.keys(SKILLS);
const COLOURS = { ball: '#e2563f', beach: '#4aa3ea', huge: '#4aa3ea', bouncy: '#58cf7c', duck: '#ffd21f', hugeduck: '#ffd21f', banana: '#ffcf2a', hugebanana: '#ffcf2a', balloon: '#ff3f7f' };

export class ToyBox extends GatePanel {
  constructor(range) {
    super({ game: range.game, go() {} }, { size: SIZE, dots: DOTS, tone: COLOUR });
    this.range = range;
    this.kind = this.gift = 0;
    this.page = 'toys';
    range.group.add(this.mesh);
    this.offs = onChange(() => { if (this.gate) this.draw(); }); // bildene av monstrene kan komme litt senere
  }

  get open() { return Boolean(this.gate); }

  // Setter panelet opp rett foran deg, eller tar det bort.
  toggle() {
    const { game, mesh } = this;
    if (this.gate) { this.close(); return; }
    if (game.trip || game.light) return;
    const out = game.forward.clone().setY(0).normalize().negate();
    if (!out.lengthSq()) return;
    const far = Math.max(0.5, Math.min(game.inVR ? 0.85 : 1.5, game.roomAhead(out.clone().negate()) - 0.12));
    const at = game.head.clone().addScaledVector(out, -far);
    this.gate = { out, right: new THREE.Vector3(out.z, 0, -out.x), wall: at.clone().addScaledVector(out, -OUT) };
    this.age = 0;
    this.at = null;
    this.held.fire = true;
    this.near = {};
    this.shut = true; // knappen som åpnet det, er nede ennå
    game.noteLeft = 0; // beskjeden skal ikke stå foran
    this.lay();
    // Sitter eller huker du deg, ville knappene nederst vært nede i gulvet, der hånden ikke kommer til.
    const floor = this.range.floor(game.head.x, game.head.z, game.head.y);
    mesh.position.copy(at).setY(game.inVR ? Math.max(game.head.y - 0.04, floor + LOWEST) : game.head.y + 0.04);
    mesh.rotation.y = Math.atan2(out.x, out.z);
    mesh.visible = true;
    mesh.scale.setScalar(0.01);
    mesh.updateMatrixWorld(true);
    game.sound.once('ping');
    this.draw();
  }

  close() {
    this.gate = null;
    this.mesh.visible = false;
  }

  // Alt som kan trykkes på: { id, x, y, w, h }.
  lay() {
    const { range } = this;
    const list = [];
    const pages = Object.entries(PAGES);
    const tab = (960 - 12 * (pages.length - 1)) / pages.length;
    pages.forEach(([id, text], i) => list.push({ id: `page-${id}`, x: 32 + i * (tab + 12), y: 100, w: tab, h: 80, text, on: this.page === id }));
    const monsters = kinds();
    this.beast = monsters[this.kind % monsters.length];
    if (this.page === 'toys') {
      const cells = [...TOYS.map((id) => ({ id: `toy-${id}`, text: KINDS[id].name, dot: COLOURS[id], big: KINDS[id].big })), ...Object.entries(MORE).map(([id, [text, dot]]) => ({ id: `toy-${id}`, text, dot, big: 1 }))];
      cells.forEach((c, i) => list.push({ ...c, x: 32 + (i % 4) * WIDE, y: 198 + Math.floor(i / 4) * HIGH, w: WIDE - 12, h: HIGH - 12 }));
    }
    if (this.page === 'games') Object.entries(GAMES).forEach(([id, { name, about, tone }], i) => { const on = range.games.kind === id; list.push({ id: `game-${id}`, x: 32, y: 198 + i * 212, w: 960, h: 198, play: id, text: name, small: on ? 'Stop the game' : about, dot: tone, on }); });
    if (this.page === 'monsters') {
      list.push({ id: 'less', x: 32, y: 200, w: 120, h: 200, arrow: -1 }, { id: 'beast', x: 164, y: 200, w: 696, h: 200, face: this.beast.id }, { id: 'more', x: 872, y: 200, w: 120, h: 200, arrow: 1 });
      list.push({ id: 'mood', x: 32, y: 414, w: 960, h: 150, text: range.beasts.mood.toUpperCase(), small: 'MONSTERS ARE', on: range.beasts.hungry });
      const gift = POWERS[this.gift];
      list.push({ id: 'before', x: 32, y: 578, w: 120, h: 150, arrow: -1 }, { id: 'power', x: 164, y: 578, w: 696, h: 150, text: SKILLS[gift].name.toUpperCase(), small: 'USE A POWER', ring: SKILLS[gift].colour }, { id: 'after', x: 872, y: 578, w: 120, h: 150, arrow: 1 });
    }
    if (this.page === 'rules') {
      const rows = [['rules', range.bonks ? 'BONKS' : 'JUST PLAY', 'RULES', range.bonks], ['moon', range.moon ? 'MOON' : 'EARTH', 'JUMP LIKE ON', range.moon], ['apes', String(range.many), 'OTHER APES', range.many > 0]];
      rows.forEach(([id, text, small, on], i) => list.push({ id, x: 32 + (i % 2) * 486, y: 200 + Math.floor(i / 2) * 186, w: id === 'apes' ? 960 : 474, h: 174, text, small, on }));
      const { wilds } = range; // bare i jungelen er det dag og natt
      if (wilds) list.push({ id: 'sky', x: 518, y: 572, w: 474, h: 156, text: wilds.dark ? 'NIGHT' : 'DAY', small: 'THE SKY', on: wilds.dark });
      list.push({ id: 'party', x: 32, y: 572, w: wilds ? 474 : 960, h: 156, text: 'PARTY!' });
    }
    // Ammoen står nederst på alle sidene, for den ble ikke funnet da den lå under RULES.
    const ammo = this.game.together.room.open ? 'FRIENDS ONLY' : range.spam ? 'ON' : 'OFF';
    list.push({ id: 'clear', x: 32, y: 834, w: 270, h: 96, text: 'CLEAN UP' }, { id: 'spam', x: 314, y: 834, w: 396, h: 96, text: ammo, small: 'UNLIMITED AMMO', on: range.spam }, { id: 'back', x: 722, y: 834, w: 270, h: 96, text: 'CLOSE' });
    this.keys = list;
  }

  find(x, y) { return this.keys.find((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h)?.id ?? null; }

  look(it) {
    if (it === this.at) return;
    this.at = it;
    this.draw();
  }

  update(delta) {
    // X lukker det også. Spillet gir oss ikke knappen mens panelet er åpent.
    if (this.gate && this.game.inVR) {
      const down = [...this.game.renderer.xr.getSession?.()?.inputSources ?? []].some((s) => s.handedness === 'left' && s.gamepad?.buttons[4]?.pressed);
      if (down && !this.shut) { this.close(); this.waits = true; return; }
      this.shut = down;
    }
    this.waits = false;
    super.update(delta);
  }

  key(code) {
    if (!this.gate) return false;
    if (['KeyG', 'Backspace', 'KeyC'].includes(code)) { this.close(); return true; }
    if (code === 'Enter') { this.press(this.at === 'play' ? null : this.at); return true; }
    if (code === 'Space') return true;
    if (STEPS[code]) { this.step(...STEPS[code]); return true; }
    if (code === 'KeyQ' || code === 'Tab') { const all = Object.keys(PAGES); this.press(`page-${all[(all.indexOf(this.page) + 1) % all.length]}`); return true; }
    const n = this.page === 'toys' && /^Digit([1-9])$/.exec(code)?.[1];
    if (n) { this.press(`toy-${TOYS[n - 1]}`); return true; }
    return false;
  }

  // Styrekrysset: blikket går til det neste i den retningen.
  step(dx, dy) {
    const { camera, head, body } = this.game;
    const mid = (k) => [k.x + k.w / 2, k.y + k.h / 2];
    // Ser du mellom to knapper, regnes det fra den som er nærmest blikket.
    const eye = this.mesh.worldToLocal(head.clone());
    const way = this.mesh.worldToLocal(head.clone().add(camera.getWorldDirection(new THREE.Vector3()))).sub(eye);
    const far = Math.abs(way.z) > 0.01 ? -eye.z / way.z : 0;
    const [gx, gy] = [((eye.x + way.x * far) / SIZE[0] + 0.5) * DOTS[0], (0.5 - (eye.y + way.y * far) / SIZE[1]) * DOTS[1]];
    const off = (k) => Math.hypot(mid(k)[0] - gx, mid(k)[1] - gy);
    const now = this.keys.find((k) => k.id === this.at) ?? this.keys.reduce((best, k) => (off(k) < off(best) ? k : best));
    const [x, y] = mid(now);
    let best = null;
    for (const k of this.keys) {
      const [kx, ky] = mid(k);
      const [along, aside] = [(kx - x) * dx + (ky - y) * dy, Math.abs((kx - x) * dy) + Math.abs((ky - y) * dx)];
      if (k !== now && along > 20 && (!best || along + 2 * aside < best.off)) best = { k, off: along + 2 * aside };
    }
    const [bx, by] = mid(best?.k ?? now);
    const to = this.mesh.localToWorld(new THREE.Vector3((bx / DOTS[0] - 0.5) * SIZE[0], (0.5 - by / DOTS[1]) * SIZE[1], 0)).sub(head).normalize();
    camera.rotation.set(Math.asin(to.y), Math.atan2(-to.x, -to.z) - body.rotation.y, 0, 'YXZ');
  }

  press(it) {
    const { game, range } = this;
    if (!this.gate || !it) return;
    game.sound.once('knapp');
    if (it === 'back') { this.close(); return; }
    if (it.startsWith('page-')) { this.page = it.slice(5); this.at = it; }
    if (it.startsWith('toy-')) range.gives(it.slice(4));
    if (it === 'less' || it === 'more') { const many = kinds().length; this.kind = (this.kind + (it === 'more' ? 1 : many - 1)) % many; }
    if (it === 'beast' && !range.beasts.add(this.beast.id)) game.say(`${MOST} monsters at a time.`, 2);
    if (it === 'before' || it === 'after') this.gift = (this.gift + (it === 'after' ? 1 : POWERS.length - 1)) % POWERS.length;
    if (it === 'power') range.power(POWERS[this.gift]);
    if (it.startsWith('game-')) { const id = it.slice(5); const on = range.games.kind === id; range.games.ask(on ? null : id); if (!on) { this.close(); return; } }
    if (it === 'clear') range.tidy(true);
    if (it === 'party') range.party(true);
    if (it === 'mood') range.set({ mood: MOODS[(MOODS.indexOf(range.beasts.mood) + 1) % (game.together.room.open ? 2 : 3)] });
    if (it === 'rules') range.set({ bonks: !range.bonks });
    if (it === 'sky') range.set({ dark: !range.wilds.dark });
    if (it === 'moon') range.set({ moon: !range.moon });
    if (it === 'spam') range.set({ spam: !range.spam });
    if (it === 'apes') range.set({ apes: (range.many + 1) % 4 });
    this.draw();
  }

  draw() {
    if (!this.gate) return;
    this.lay();
    const { pen, map, keys, at } = this;
    style.backdrop(pen, ...DOTS, COLOUR);
    style.headline(pen, 'TOY BOX', DOTS[0] / 2, 54, 72, COLOUR);
    for (const k of keys) {
      const lit = k.id === at;
      style.panel(pen, k.x, k.y, k.w, k.h, { tone: lit ? style.SUN : k.on ? COLOUR : style.ICE, lit: lit || k.on, round: 22 });
      const ink = lit ? style.SUN : style.PALE;
      const [x, y] = [k.x + k.w / 2, k.y + k.h / 2];
      if (k.arrow) this.arrow(x, y, k.arrow, ink);
      else if (k.face) { const big = k.h - 40; paint(pen, k.face, x - big / 2, k.y + 2, big); style.write(pen, this.beast.name, x, k.y + k.h - 22, 34, ink, { align: 'center', room: k.w - 16 }); }
      else if (k.play) {
        this[k.play](k.dot, k.x + 118, y);
        style.write(pen, k.text, k.x + 236, y - 22, 62, ink, { weight: 900, room: k.w - 262 });
        style.write(pen, k.small, k.x + 236, y + 46, 36, lit ? style.SUN : style.SOFT, { weight: 700, room: k.w - 262 });
      } else if (k.dot) {
        const r = k.big > 3 ? 42 : 24;
        const drawn = { BALLOON: 'balloon', TRAMPOLINE: 'tramp', CANNON: 'cannon', 'COCO MINES': 'mine', 'STINK FRUIT': 'stink' }[k.text];
        const toy = drawn ?? (/DUCK/.test(k.text) ? 'duck' : /BANANA/.test(k.text) ? 'banana' : /BEACH/.test(k.text) ? 'beach' : 'ball');
        this[toy](k.dot, x, k.y + 54, r);
        style.write(pen, k.text, x, k.y + 118, 27, ink, { align: 'center', room: k.w - 16 });
      } else {
        style.write(pen, k.text, x, k.small ? y + (k.h < 100 ? 18 : 14) : y, k.h < 100 ? (k.small ? 42 : 48) : 42, ink, { align: 'center', weight: 900, room: k.w - 20 });
        if (k.small) style.write(pen, k.small, x, y - (k.h < 100 ? 25 : 34), k.h < 100 ? 22 : 25, lit ? style.SUN : style.SOFT, { align: 'center', weight: 700, room: k.w - 16 });
      }
    }
    map.needsUpdate = true;
  }

  // En rund ting med lys fra siden og skygge under.
  ball(colour, x, y, r) {
    const { pen } = this;
    pen.fillStyle = 'rgba(0, 0, 0, .4)';
    pen.beginPath(); pen.ellipse(x, y + r * 0.98, r * 0.8, r * 0.16, 0, 0, 7); pen.fill();
    const lamp = pen.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    lamp.addColorStop(0, '#ffffff');
    lamp.addColorStop(0.35, colour);
    lamp.addColorStop(1, `#${new THREE.Color(colour).multiplyScalar(0.32).getHexString()}`);
    pen.fillStyle = lamp;
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
  }

  balloon(colour, x, y, r) {
    const { pen } = this;
    pen.strokeStyle = '#f4ead2'; pen.lineWidth = 3;
    pen.beginPath(); pen.moveTo(x, y + r * 0.7); pen.quadraticCurveTo(x + r * 0.3, y + r * 1.1, x, y + r * 1.5); pen.stroke();
    this.shape(colour, x, y - r * 0.2, r, () => { pen.ellipse(x, y - r * 0.3, r * 0.88, r * 1.02, 0, 0, 7); });
    this.shape(colour, x, y + r * 0.8, r * 0.3, () => { pen.moveTo(x, y + r * 0.66); pen.lineTo(x + r * 0.17, y + r * 0.92); pen.lineTo(x - r * 0.17, y + r * 0.92); });
  }

  tramp(colour, x, y, r) {
    const { pen } = this;
    pen.strokeStyle = '#c98a52'; pen.lineWidth = r * 0.16;
    for (const a of [-0.95, -0.35, 0.35, 0.95]) { pen.beginPath(); pen.moveTo(x + a * r * 1.2, y + r * 0.1); pen.lineTo(x + a * r * 1.3, y + r * 0.85); pen.stroke(); }
    this.shape(colour, x, y, r * 1.3, () => { pen.ellipse(x, y, r * 1.5, r * 0.55, 0, 0, 7); });
    this.shape('#46536e', x, y, r, () => { pen.ellipse(x, y, r * 1.2, r * 0.38, 0, 0, 7); });
  }

  cannon(colour, x, y, r) {
    const { pen } = this;
    const at = (a, b) => [x + a * r, y + b * r];
    this.shape(colour, x, y, r, () => { pen.moveTo(...at(-1.05, 0.05)); pen.lineTo(...at(0.75, -1)); pen.lineTo(...at(1.2, -0.3)); pen.lineTo(...at(-0.65, 0.75)); pen.quadraticCurveTo(...at(-1.4, 0.7), ...at(-1.05, 0.05)); });
    this.shape('#ffc24a', x, y, r, () => { pen.moveTo(...at(0.62, -1.05)); pen.lineTo(...at(0.86, -1.18)); pen.lineTo(...at(1.38, -0.32)); pen.lineTo(...at(1.12, -0.18)); });
    this.shape('#c98a52', ...at(-0.25, 0.55), r * 0.6, () => { pen.arc(...at(-0.25, 0.55), r * 0.5, 0, 7); });
    this.shape('#ffc24a', ...at(-0.25, 0.55), r * 0.2, () => { pen.arc(...at(-0.25, 0.55), r * 0.15, 0, 7); });
  }

  mine(colour, x, y, r) {
    const { pen } = this;
    this.shape('#7c8494', x, y, r, () => { pen.ellipse(x, y + r * 0.55, r * 1.25, r * 0.36, 0, 0, 7); });
    this.shape(colour, x, y, r, () => { pen.moveTo(x - r, y + r * 0.5); pen.bezierCurveTo(x - r, y - r * 0.8, x + r, y - r * 0.8, x + r, y + r * 0.5); pen.quadraticCurveTo(x, y + r * 0.85, x - r, y + r * 0.5); });
    this.shape('#ff4a2a', x, y - r * 0.55, r * 0.3, () => { pen.arc(x, y - r * 0.55, r * 0.22, 0, 7); });
  }

  stink(colour, x, y, r) {
    const { pen } = this;
    this.shape(colour, x, y, r, () => { for (let i = 0; i <= 28; i++) { const a = (i / 28) * 6.283; const d = r * (i % 2 ? 0.8 : 1.14); pen[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } });
    this.shape('#8a5a2c', x, y - r, r * 0.3, () => { pen.rect(x - r * 0.1, y - r * 1.4, r * 0.2, r * 0.45); });
  }

  // Bildene på spillene.
  football(colour, x, y) {
    const { pen } = this;
    Object.assign(pen, { strokeStyle: 'rgba(255, 244, 214, .45)', lineWidth: 3 });
    for (let i = 1; i < 6; i++) { pen.beginPath(); pen.moveTo(x - 80 + i * 26.6, y - 58); pen.lineTo(x - 80 + i * 26.6, y + 58); pen.moveTo(x - 80, y - 60 + i * 20); pen.lineTo(x + 80, y - 60 + i * 20); pen.stroke(); }
    for (const [w, tone] of [[17, '#2a1a04'], [11, colour]]) { Object.assign(pen, { strokeStyle: tone, lineWidth: w, lineJoin: 'round' }); pen.beginPath(); pen.moveTo(x - 80, y + 62); pen.lineTo(x - 80, y - 60); pen.lineTo(x + 80, y - 60); pen.lineTo(x + 80, y + 62); pen.stroke(); }
    this.beach('#e2563f', x + 14, y + 20, 42);
  }

  coconut(colour, x, y) {
    const { pen } = this;
    const glow = pen.createRadialGradient(x, y, 10, x, y, 92);
    glow.addColorStop(0, `${colour}cc`); glow.addColorStop(1, `${colour}00`);
    pen.fillStyle = glow; pen.beginPath(); pen.arc(x, y, 92, 0, 7); pen.fill();
    this.shape('#8a5530', x, y + 8, 50, () => { pen.arc(x, y + 8, 50, 0, 7); });
    pen.fillStyle = '#2a1608';
    for (const [dx, dy] of [[-15, -8], [15, -8], [0, 14]]) { pen.beginPath(); pen.arc(x + dx, y + dy, 7, 0, 7); pen.fill(); }
    Object.assign(pen, { strokeStyle: '#f4ead2', lineWidth: 6, lineCap: 'round' });
    pen.beginPath(); pen.moveTo(x + 8, y - 42); pen.quadraticCurveTo(x + 14, y - 66, x + 34, y - 66); pen.stroke();
    this.shape('#ffd21f', x + 40, y - 66, 14, () => { for (let i = 0; i < 16; i++) { const a = i * 0.3927; const d = i % 2 ? 8 : 20; pen[i ? 'lineTo' : 'moveTo'](x + 40 + Math.cos(a) * d, y - 66 + Math.sin(a) * d); } });
  }

  hunt(colour, x, y) { paint(this.pen, 'vanlig', x - 88, y - 94, 176); }

  // En badeball: ballen med hvite striper.
  beach(colour, x, y, r) {
    const { pen } = this;
    this.ball(colour, x, y, r);
    pen.save();
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.clip();
    pen.fillStyle = 'rgba(255, 255, 255, .88)';
    for (const a of [-0.5, 1.6, 3.7]) { pen.beginPath(); pen.moveTo(x - r * 0.2, y - r * 0.3); pen.arc(x, y, r * 1.4, a, a + 1.05); pen.fill(); }
    pen.restore();
  }

  // Alt som ikke er rundt, har samme lys som ballene og en mørk strek rundt.
  shape(colour, x, y, r, path) {
    const { pen } = this;
    const lamp = pen.createRadialGradient(x - r * 0.4, y - r * 0.6, r * 0.1, x, y, r * 1.5);
    lamp.addColorStop(0, '#fff6c8');
    lamp.addColorStop(0.3, colour);
    lamp.addColorStop(1, `#${new THREE.Color(colour).multiplyScalar(0.4).getHexString()}`);
    Object.assign(pen, { fillStyle: lamp, strokeStyle: '#2a1a04', lineWidth: r * 0.09, lineJoin: 'round' });
    pen.beginPath(); path(); pen.closePath(); pen.stroke(); pen.fill();
  }

  duck(colour, x, y, r) {
    const { pen } = this;
    const at = (a, b) => [x + a * r, y + b * r];
    this.shape('#ff8a1e', x, y, r, () => { pen.moveTo(...at(0.7, -0.62)); pen.quadraticCurveTo(...at(1.3, -0.6), ...at(1.25, -0.38)); pen.quadraticCurveTo(...at(1, -0.2), ...at(0.68, -0.3)); });
    this.shape(colour, x, y, r, () => { pen.moveTo(...at(-1.2, -0.3)); pen.quadraticCurveTo(...at(-0.7, 0.1), ...at(-0.1, -0.05)); pen.lineTo(...at(0.75, 0)); pen.bezierCurveTo(...at(1.15, 0.9), ...at(0.4, 0.95), ...at(-0.1, 0.92)); pen.bezierCurveTo(...at(-0.9, 0.95), ...at(-1.2, 0.5), ...at(-1.2, -0.3)); });
    this.shape(colour, ...at(0.32, -0.48), r * 0.55, () => { pen.arc(...at(0.32, -0.48), r * 0.52, 0, 7); });
    this.shape(colour, ...at(-0.25, 0.35), r * 0.5, () => { pen.moveTo(...at(-0.85, 0.15)); pen.quadraticCurveTo(...at(0.1, 0), ...at(0.2, 0.3)); pen.quadraticCurveTo(...at(-0.2, 0.75), ...at(-0.85, 0.15)); });
    pen.fillStyle = '#141006'; pen.beginPath(); pen.arc(...at(0.46, -0.6), r * 0.11, 0, 7); pen.fill();
    pen.fillStyle = '#ffffff'; pen.beginPath(); pen.arc(...at(0.49, -0.64), r * 0.045, 0, 7); pen.fill();
  }

  banana(colour, x, y, r) {
    const { pen } = this;
    const at = (a, b) => [x + a * r, y + b * r];
    this.shape(colour, x, y, r, () => { pen.moveTo(...at(-1.05, -0.45)); pen.bezierCurveTo(...at(-0.6, 0.25), ...at(0.35, 0.2), ...at(0.85, -0.7)); pen.lineTo(...at(1.08, -0.62)); pen.bezierCurveTo(...at(0.95, 0.75), ...at(-0.55, 1.15), ...at(-1.15, -0.25)); });
    this.shape('#6b4a1a', x, y, r * 0.6, () => { pen.moveTo(...at(0.8, -0.65)); pen.lineTo(...at(0.86, -0.98)); pen.lineTo(...at(1.06, -0.95)); pen.lineTo(...at(1.08, -0.6)); });
    Object.assign(pen, { strokeStyle: 'rgba(120, 74, 8, .55)', lineWidth: r * 0.07 });
    pen.beginPath(); pen.moveTo(...at(-0.95, -0.2)); pen.bezierCurveTo(...at(-0.45, 0.62), ...at(0.6, 0.5), ...at(0.95, -0.5)); pen.stroke();
  }

  dispose() {
    this.offs();
    super.dispose();
    this.mesh.removeFromParent();
  }
}
