// Samleboka i lobbyen: en stor, åpen bok ved speilet med alt du kan samle. Det du mangler, er en skygge med et hint.
// Fanene øverst er sidene. Den første viser hvor langt du er kommet, og premiene som bare finnes her.
// Hva som kan samles, står i samlebok-liste.js, og hva du har funnet, i funn.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { paint } from './formfarge.js';
import { look, stamp } from './funn.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { hintOf, isOpen } from './laaser.js';
import { grant, owns, putOn, stamp as bought, worn } from './oppgaver.js';
import { CELL, COLUMNS, SHOWN } from './samlebok-bilder.js';
import { CHAPTERS, PRIZES, TOTAL, countAll, countOf, sizeOf } from './samlebok-liste.js';
import { done, fresh } from './samler.js';

const [WIDE, HIGH] = [1.36, 0.85];          // sidene, i meter
const [W, H] = [1536, 960];                 // og i punkter
const UP = 0.75;                            // midten av boka over gulvet, omtrent der øynene er
const OUT = 0.36;                           // og ut fra veggen
const LEAN = -0.3;                          // så mye den heller bakover
const NEAR = 1.5;                           // så nær må du stå for å trykke
const SEEN = 6;                             // og så nær for at den tegnes på nytt
const REACH = 0.075;
const TURN = 0.4;                           // sekunder det tar å bla
const TAB = { y: 18, high: 82 };
const PAGES = [[46, 736], [800, 1490]];     // venstre og høyre side, fra kant til kant
const [TOP, BOTTOM] = [206, 836];           // der rutene står
const STRIP = 892;                          // linja nederst, med hintet
const [PAPER, INK, FAINT, GOLD, RED] = ['#ead9b2', '#3b2716', '#9a8059', '#e0a11b', '#c8402f'];
const TABS = [{ key: 'bok', name: 'MY BOOK', colour: '#8a5a24' }, ...CHAPTERS];
const SECRET = new Set(['monstre', 'steder']); // her er navnet også hemmelig til du har funnet det
const MOST = Math.max(...CHAPTERS.map((c) => c.items.length));

const V = (...a) => new THREE.Vector3(...a);
// Fra et punkt på tegningen til et sted på boka.
const spot = (x, y) => V((x / W - 0.5) * WIDE, (0.5 - y / H) * HIGH, 0.045);
// Sidene bukter seg opp fra ryggen og ned mot kanten.
const bulge = (x) => 0.02 + 0.045 * Math.sin(Math.PI * Math.min(1, Math.abs(x) / (WIDE / 2)) ** 0.55);

function sheet() {
  const g = new THREE.PlaneGeometry(WIDE, HIGH, 48, 1);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, bulge(at.getX(i)));
  return g;
}

// Permene, sidene under og stativet er én form. Er alt samlet, er permen av gull.
function body(gold) {
  const box = (w, h, d, x, y, z, colour) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, 0.06);
  const [leather, metal] = gold ? ['#ffbe2e', '#fff0b0'] : ['#7c2b22', '#d9a441'];
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(box(WIDE / 2 + 0.02, HIGH + 0.06, 0.018, s * (WIDE / 4 + 0.012), 0, -0.02, leather));
    // Bunken av sider, i trapp ut mot kanten.
    for (const [k, z] of [[0.012, -0.004], [0.006, 0.006], [0, 0.015]]) parts.push(box(WIDE / 2 - 0.01, HIGH + 0.004, 0.009, s * (WIDE / 4 + k), 0, z, k ? '#cdb98c' : '#e2d0a4'));
    for (const t of [-1, 1]) {
      const corner = new THREE.Shape([[0, 0], [0.11, 0], [0, 0.11]].map(([x, y]) => new THREE.Vector2(-s * x, -t * y)));
      parts.push(paint(new THREE.ExtrudeGeometry(corner, { depth: 0.03, bevelEnabled: false }).translate(s * (WIDE / 2 + 0.028), t * (HIGH / 2 + 0.036), -0.034), metal, 0.04));
    }
  }
  parts.push(paint(new THREE.CylinderGeometry(0.026, 0.026, HIGH + 0.06, 18).translate(0, 0, -0.024), leather, 0.05));
  // Lista boka hviler på, og plata bak.
  parts.push(box(WIDE * 0.9, 0.035, 0.12, 0, -HIGH / 2 - 0.05, 0.005, '#6b4120'), box(WIDE * 0.72, HIGH * 0.8, 0.03, 0, -0.04, -0.05, '#5a3519'));
  const tilted = parts.map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationX(LEAN).setPosition(0, UP, OUT)));
  tilted.push(paint(new THREE.CylinderGeometry(0.05, 0.065, UP - 0.12, 16).translate(0, (UP - 0.12) / 2, OUT - 0.1), '#6b4120', 0.08));
  for (const [r, h, y] of [[0.27, 0.05, 0.025], [0.17, 0.05, 0.07]]) tilted.push(paint(new THREE.CylinderGeometry(r * 0.94, r, h, 32).translate(0, y, OUT - 0.1), '#5a3519', 0.06));
  tilted.push(paint(new THREE.TorusGeometry(0.062, 0.012, 8, 24).rotateX(Math.PI / 2).translate(0, UP - 0.32, OUT - 0.1), metal, 0));
  return mergeGeometries(tilted);
}

export class Book {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, page: 0, pick: null, drawn: '', news: new Set(), turning: 0, gold: false, spark: 0 });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.top = new THREE.Group();
    this.top.position.set(0, UP, OUT);
    this.top.rotation.x = LEAN;
    this.top.add(new THREE.Mesh(sheet(), new THREE.MeshBasicMaterial({ map: this.map, color: '#e6e1d8' })));
    // Bladet som snus. Det er bare framme mens du blar.
    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(WIDE / 2, HIGH).translate(WIDE / 4, 0, 0), new THREE.MeshBasicMaterial({ color: '#cbb98f', side: THREE.DoubleSide }));
    this.leaf.position.z = 0.03;
    this.leaf.visible = false;
    this.top.add(this.leaf);
    this.body = new THREE.Mesh(body(false), roomPaint());
    parent.add(this.body, this.top);
    // Usynlige knapper foran det som er tegnet. Plassene brukes om igjen på hver side.
    this.keys = Array.from({ length: TABS.length + MOST }, () => { const mesh = new THREE.Object3D(); this.top.add(mesh); return { mesh, place: V(), down: 0, wall: true }; });
    this.buttons = new Buttons(game, [], REACH, false);
    this.shade = Object.assign(document.createElement('canvas'), { width: CELL, height: CELL });
    this.lay();
    this.draw();
    this.icons = new Image();
    this.icons.onload = () => { this.ready = true; this.drawn = ''; };
    this.icons.src = new URL('./bilder/samlebok.webp', import.meta.url).href;
  }

  get chapter() { return this.page ? CHAPTERS[this.page - 1] : null; }

  // Hvor alt står på siden som er oppe: det man kan trykke på etter fanene.
  lay() {
    const { chapter } = this;
    this.cells = [];
    if (!chapter) {
      CHAPTERS.forEach((c, i) => this.cells.push({ go: i + 1, x: PAGES[0][0], y: 316 + i * 74, w: PAGES[0][1] - PAGES[0][0], h: 66 }));
      PRIZES.forEach((prize, i) => {
        const three = i < 3;
        const w = 218;
        const x = PAGES[1][0] + (three ? i * 236 : 118 + (i - 3) * 236);
        this.cells.push({ prize, x, y: three ? 226 : 532, w, h: 290 });
      });
    } else {
      const bosses = chapter.items.findIndex((i) => i.boss);
      const half = bosses > 0 ? bosses : Math.ceil(chapter.items.length / 2);
      [chapter.items.slice(0, half), chapter.items.slice(half)].forEach((items, p) => {
        const n = Math.max(half, chapter.items.length - half);
        const across = chapter.wide || n <= 4 ? 2 : n <= 9 ? 3 : n <= 12 ? 4 : 5;
        const rows = Math.ceil(n / across);
        const [w, h] = [(PAGES[p][1] - PAGES[p][0]) / across, (BOTTOM - TOP) / rows];
        items.forEach((item, i) => {
          const left = items.length - Math.floor(i / across) * across; // siste rad står på midten
          const push = left < across ? ((across - left) * w) / 2 : 0;
          this.cells.push({ item, x: PAGES[p][0] + push + (i % across) * w + 5, y: TOP + Math.floor(i / across) * h + 4, w: w - 10, h: h - 8 });
        });
      });
    }
    const wide = W / TABS.length;
    const spots = [...TABS.map((_, i) => spot((i + 0.5) * wide, TAB.y + TAB.high / 2)), ...this.cells.map((c) => spot(c.go ? c.x + c.w - 60 : c.x + c.w / 2, c.y + c.h / 2))];
    this.buttons.list = spots.map((place, i) => { const key = this.keys[i]; key.place.copy(place); key.mesh.position.copy(place); key.down = 0; return key; });
  }

  turnTo(page) {
    if (page === this.page) return;
    this.way = page > this.page ? 1 : -1;
    Object.assign(this, { page, pick: null, turning: TURN, drawn: '' });
    this.lay();
    this.leaf.visible = true;
    const got = this.chapter?.items.filter(fresh).map((i) => i.id) ?? [];
    this.news = new Set(got);
    look(got); // merket NEW står til du blar videre
  }

  update(delta) {
    const { game, buttons } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(eye.x, eye.z);
    if (far > SEEN) { buttons.clicked = false; return; }
    if (this.turning > 0) {
      this.turning = Math.max(0, this.turning - delta);
      const t = this.turning / TURN;
      this.leaf.rotation.y = -Math.PI * (this.way > 0 ? 1 - t : t);
      this.leaf.visible = this.turning > 0;
    }
    if (eye.z > 0 && far < NEAR && Math.abs(eye.x) < 1.05) {
      const i = buttons.read();
      if (i >= 0) this.press(i);
    } else buttons.clicked = false;
    if (this.gold) {
      this.spark -= delta;
      if (this.spark < 0 && far < 3.5) { this.spark = 1.4; this.shine(3); }
    }
    const now = `${stamp()} ${bought()} ${this.page} ${this.pick?.id} ${this.ready} ${countAll()} ${Object.values(worn())}`;
    if (now === this.drawn) return;
    this.drawn = now;
    if (this.gold !== done()) {
      this.gold = done();
      this.body.geometry.dispose();
      this.body.geometry = body(this.gold);
    }
    this.draw();
  }

  shine(many) {
    const { game } = this;
    if (!game.sparks || !game.spark) return;
    for (const x of many > 3 ? [-0.4, 0, 0.4] : [(Math.random() - 0.5) * WIDE]) game.spark(this.top.localToWorld(V(x, (Math.random() - 0.3) * 0.5, 0.12)), many);
  }

  press(i) {
    const { game } = this;
    game.sound.once('knapp');
    if (i < TABS.length) { this.turnTo(i); return; }
    const { go, item, prize } = this.cells[i - TABS.length];
    if (go) this.turnTo(go);
    else if (item) this.pick = item;
    else this.take(prize);
  }

  // En premie: få den, eller ta den på og av.
  take(prize) {
    const { game } = this;
    this.pick = prize;
    if (owns(prize.id)) { putOn(prize.id, worn()[prize.slot] !== prize.id); return; }
    if (countAll() < prize.book) { game.flat?.('klikk', 0.5); return; }
    if (!grant(prize.id)) return;
    game.sound.once('jubel');
    game.sound.once('sjimp-glad');
    game.shudder?.(0.7, 220);
    game.say(`${prize.name}!\nLook in the mirror.`, 4);
    this.shine(16);
  }

  // --- Tegningene ---

  ink(words, x, y, size, colour = INK, { align = 'center', weight = 800, most } = {}) {
    const { pen } = this;
    pen.font = `${weight} ${size}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
    pen.textAlign = align;
    pen.textBaseline = 'middle';
    pen.fillStyle = colour;
    // Er ordene for lange, blir de mindre i stedet for sammenklemte.
    const long = pen.measureText(words).width;
    if (most && long > most) pen.font = pen.font.replace(/[\d.]+px/, `${Math.floor((size * most) / long)}px`);
    pen.fillText(words, x, y);
  }

  card(x, y, w, h, colour, line = null, r = 14) {
    const { pen } = this;
    pen.beginPath();
    pen.roundRect(x, y, w, h, r);
    pen.fillStyle = colour;
    pen.fill();
    if (!line) return;
    pen.lineWidth = 4;
    pen.strokeStyle = line;
    pen.stroke();
  }

  // Bildet av tingen, eller bare skyggen av den.
  // pale er for klærne: der er skyggene like, så de vises svakt i stedet.
  icon(id, x, y, w, h, known, pale = false) {
    const { pen, shade } = this;
    const i = SHOWN.indexOf(id);
    if (!this.ready || i < 0) { if (this.ready) this.ink('?', x + w / 2, y + h / 2, h * 0.6, FAINT); return; }
    const from = [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL, CELL, CELL];
    if (known || pale) { pen.globalAlpha = known ? 1 : 0.3; pen.drawImage(this.icons, ...from, x, y, w, h); pen.globalAlpha = 1; return; }
    const p = shade.getContext('2d');
    p.globalCompositeOperation = 'source-over';
    p.clearRect(0, 0, CELL, CELL);
    p.drawImage(this.icons, ...from, 0, 0, CELL, CELL);
    p.globalCompositeOperation = 'source-in';
    p.fillStyle = '#5d4a35';
    p.fillRect(0, 0, CELL, CELL);
    pen.drawImage(shade, x, y, w, h);
  }

  bar(x, y, w, h, much, colour) {
    this.card(x, y, w, h, '#cbb588', null, h / 2);
    if (much > 0) this.card(x, y, Math.max(h, w * much), h, colour, null, h / 2);
  }

  draw() {
    const { pen, map, chapter } = this;
    pen.fillStyle = PAPER;
    pen.fillRect(0, 0, W, H);
    // Skyggen ved ryggen, og papiret som er mørkere i kantene.
    const dark = pen.createLinearGradient(0, 0, W, 0);
    for (const [at, a] of [[0, 0.22], [0.05, 0.03], [0.42, 0], [0.485, 0.2], [0.5, 0.5], [0.515, 0.2], [0.58, 0], [0.95, 0.03], [1, 0.22]]) dark.addColorStop(at, `rgba(70, 40, 15, ${a})`);
    pen.fillStyle = dark;
    pen.fillRect(0, 0, W, H);
    this.drawTabs();
    if (chapter) this.drawChapter(chapter); else this.drawFront();
    map.needsUpdate = true;
  }

  drawTabs() {
    const { pen } = this;
    const wide = W / TABS.length;
    const waiting = PRIZES.some((p) => !owns(p.id) && countAll() >= p.book);
    TABS.forEach((tab, i) => {
      const on = i === this.page;
      pen.globalAlpha = on ? 1 : 0.62;
      this.card(i * wide + 8, TAB.y, wide - 16, TAB.high, tab.colour, on ? INK : null, 18);
      pen.globalAlpha = 1;
      this.ink(tab.name, (i + 0.5) * wide, TAB.y + TAB.high / 2 + 2, 28, '#fff6e0', { most: wide - 36 });
      if (i ? !on && tab.items.some(fresh) : waiting && !on) { pen.beginPath(); pen.arc((i + 1) * wide - 20, TAB.y + 12, 15, 0, 7); pen.fillStyle = RED; pen.fill(); pen.lineWidth = 4; pen.strokeStyle = PAPER; pen.stroke(); }
    });
  }

  drawFront() {
    const { pen } = this;
    const many = countAll();
    const [[left, right], [from, to]] = PAGES;
    this.ink('MY COLLECTION', left + 4, 158, 50, INK, { align: 'left' });
    this.ink(`${many}/${TOTAL}`, right - 4, 158, 58, many >= TOTAL ? GOLD : RED, { align: 'right' });
    this.bar(left, 214, right - left, 34, many / TOTAL, GOLD);
    // Merkene på streken er der premiene venter.
    for (const p of PRIZES) { const x = left + (right - left) * (p.book / TOTAL); pen.fillStyle = many >= p.book ? '#fff3c4' : INK; pen.beginPath(); pen.arc(x, 231, 9, 0, 7); pen.fill(); }
    CHAPTERS.forEach((c, i) => {
      const { x, y, w, h } = this.cells[i];
      const [n, all] = [countOf(c), sizeOf(c)];
      this.card(x, y, w, h, 'rgba(255, 250, 230, .5)');
      this.card(x, y, 16, h, c.colour, null, 8);
      this.ink(c.name, x + 34, y + h / 2 + 1, 30, INK, { align: 'left' });
      this.bar(x + 236, y + h / 2 - 11, 280, 22, n / all, n >= all ? GOLD : c.colour);
      this.ink(`${n}/${all}`, x + w - 48, y + h / 2 + 1, 30, n >= all ? '#a86f06' : INK, { align: 'right' });
      this.ink('›', x + w - 20, y + h / 2 - 3, 46, c.colour);
    });
    this.ink('PRIZES', from + 4, 158, 50, INK, { align: 'left' });
    this.ink('ONLY IN THIS BOOK', to - 4, 160, 26, FAINT, { align: 'right' });
    for (const { prize, x, y, w, h } of this.cells.filter((c) => c.prize)) {
      const [mine, ready] = [owns(prize.id), many >= prize.book];
      const on = mine && worn()[prize.slot] === prize.id;
      this.card(x, y, w, h, ready && !mine ? '#ffe08a' : '#fbf3da', ready ? GOLD : '#cbb588');
      pen.save();
      pen.beginPath(); pen.roundRect(x + 4, y + 4, w - 8, h - 8, 12); pen.clip();
      this.icon(`ting-${prize.id}`, x + 20, y + 14, 178, 178, mine || ready);
      pen.restore();
      this.ink(prize.name, x + w / 2, y + 212, 25, INK, { most: w - 24 });
      if (mine) { this.card(x + 34, y + 232, w - 68, 44, on ? '#3f8f4f' : '#8a7350', null, 22); this.ink(on ? 'ON' : 'WEAR', x + w / 2, y + 255, 27, '#fff'); }
      else if (ready) { this.card(x + 24, y + 232, w - 48, 44, RED, null, 22); this.ink('TAKE IT!', x + w / 2, y + 255, 27, '#fff'); }
      else { this.bar(x + 24, y + 234, w - 48, 40, many / prize.book, GOLD); this.ink(`${many}/${prize.book}`, x + w / 2, y + 255, 27, INK); }
    }
    this.ink(done() ? 'YOU FOUND EVERYTHING!' : 'Find everything to turn this book to gold.', (from + to) / 2, STRIP - 4, done() ? 44 : 27, done() ? '#a86f06' : FAINT, { most: to - from });
    const next = PRIZES.find((p) => many < p.book);
    this.ink(next ? `${next.book - many} more for the next prize` : 'All prizes unlocked', (left + right) / 2, STRIP - 4, 30, '#7a3a1c');
  }

  drawChapter(chapter) {
    const { pen } = this;
    const [[left, right], [from, to]] = PAGES;
    const [n, all] = [countOf(chapter), sizeOf(chapter)];
    this.ink(chapter.name, left + 4, 156, 54, chapter.colour, { align: 'left' });
    this.ink(chapter.items.some((i) => i.boss) ? 'BOSSES' : chapter.does, chapter.items.some((i) => i.boss) ? from + 4 : right - 4, 160, chapter.items.some((i) => i.boss) ? 46 : 26, chapter.items.some((i) => i.boss) ? chapter.colour : FAINT, { align: chapter.items.some((i) => i.boss) ? 'left' : 'right' });
    this.ink(n >= all ? 'FULL!' : `${n}/${all}`, to - 4, 156, 54, n >= all ? GOLD : INK, { align: 'right' });
    const pick = this.pick ?? chapter.items.find((i) => i.have() < i.of) ?? null;
    for (const { item, x, y, w, h } of this.cells) {
      const have = Math.min(item.of, item.have());
      const [known, full] = [have > 0, have >= item.of];
      const line = item === pick ? chapter.colour : full && item.of > 1 ? GOLD : known ? '#d8c395' : '#c3ab7c';
      this.card(x, y, w, h, known ? '#fdf6e0' : '#d8c497', line);
      const room = h - 36;
      pen.save();
      pen.beginPath(); pen.roundRect(x + 3, y + 3, w - 6, chapter.wide ? room - 4 : h - 6, 11); pen.clip();
      if (chapter.wide) {
        if (known) this.icon(item.id, x + 2, y + 2, w - 4, room, true);
        else { pen.fillStyle = '#5d4a35'; pen.fillRect(x, y, w, room); this.ink('?', x + w / 2, y + room / 2 + 4, room * 0.6, '#a58d66'); }
      } else {
        const size = Math.min(w - 8, room - 2);
        this.icon(item.icon ?? item.id, x + (w - size) / 2, y + 5 + (room - 2 - size) / 2, size, size, known, chapter.pale);
      }
      pen.restore();
      const hidden = !known && SECRET.has(chapter.key);
      this.ink(hidden ? '???' : item.name, x + w / 2, y + h - 17, 22, known ? INK : '#7d6644', { most: w - 12 });
      if (item.of > 1) { this.card(x + w - 74, y + 8, 66, 34, full ? GOLD : '#fffaf0', INK, 17); this.ink(`${have}/${item.of}`, x + w - 41, y + 26, 23); }
      if (this.news.has(item.id)) { this.card(x + 5, y + 5, 62, 30, RED, null, 15); this.ink('NEW', x + 36, y + 21, 20, '#fff'); }
    }
    this.drawStrip(chapter, pick);
  }

  // Linja nederst: hintet til den du har trykket på, ellers til den første du mangler.
  drawStrip(chapter, pick) {
    const [left, right] = [PAGES[0][0], PAGES[1][1]];
    this.card(left, STRIP - 38, right - left, 76, chapter.colour, null, 20);
    if (!pick) { this.ink('THIS PAGE IS FULL!', W / 2, STRIP + 2, 42, '#fff6e0'); return; }
    const have = pick.have();
    const hidden = !have && SECRET.has(chapter.key);
    const words = have >= pick.of ? 'You have it!' : pick.lock && !isOpen(pick.lock) ? `Locked. ${hintOf(pick.lock)}.` : pick.hint;
    this.ink(hidden ? '???' : pick.name, left + 30, STRIP + 2, 36, '#fff6e0', { align: 'left', most: 600 });
    this.ink(words, right - 30, STRIP + 2, 36, '#fff6e0', { align: 'right', weight: 700, most: 720 });
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    this.map.dispose();
    this.body.geometry.dispose();
  }
}
