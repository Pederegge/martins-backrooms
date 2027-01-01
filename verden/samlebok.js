// Samleboka i lobbyen: en gammel bok av bark ved speilet, med alt du kan samle. Det du mangler, er en skygge med et hint.
// Bladene langs sidene er fanene. Til venstre ser du én ting stort, og til høyre er det høyst seks om gangen.
// Hva som kan samles, står i samlebok-liste.js, og hva du har funnet, i funn.js. Formene er i samlebok-form.js og det som er malt, i samlebok-tegn.js.
import * as THREE from 'three';
import { look, stamp } from './funn.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { hintOf, isOpen, unreleased, waitsFor } from './laaser.js';
import { grant, owns, putOn, stamp as bought, worn } from './oppgaver.js';
import { CELL, COLUMNS, SHOWN } from './samlebok-bilder.js';
import { HIGH, LEAN, OUT, UP, WIDE, bark, halo, pages, tabSpot } from './samlebok-form.js';
import { CHAPTERS, PRIZES, TOTAL, countAll, countOf, sizeOf } from './samlebok-liste.js';
import { AMBER, CARVED, DARK, FAINT, GLOW, GREEN, H, INK, LEAVES, W, WHOLE, paper, sheet, sign, spark, stone, tab } from './samlebok-tegn.js';
import { done, fresh } from './samler.js';

const NEAR = 1.5;                           // så nær må du stå for å trykke
const SEEN = 6;                             // og så nær for at den tegnes på nytt
const REACH = 0.075;
const TURN = 0.45;                          // sekunder det tar å bla
const [LEFT, RIGHT] = [[64, 706], [830, 1472]]; // det som er skrevet på, fra kant til kant
const MANY = 6;                             // ting på en side
const [TOP, ROW] = [150, 316];              // der rutene begynner, og hvor høy en rad er
const BIG = { x: 140, y: 74, size: 490 };   // bildet til venstre
const NAV = 838;                            // knappene for å bla
const RINGS = 14;                           // årringene på første side
const FLIES = 14;
const TABS = [{ key: 'bok', name: 'MY BOOK', colour: '#8a6a2c' }, ...CHAPTERS];
const SECRET = new Set(['monstre', 'steder']); // her er navnet også hemmelig til du har funnet det
const PLAIN = 'ui-rounded, "Trebuchet MS", system-ui, sans-serif';
const FONT = 'Caesar Dressing';             // bare bokstavene, for åttetallet i skriften ligner en X

const V = (...a) => new THREE.Vector3(...a);
// Fra et punkt på tegningen til et sted på boka.
const spot = (x, y) => V((x / W - 0.5) * WIDE, (0.5 - y / H) * HIGH, 0.045);

// Deler tingene på så få sider som mulig, og like mange på hver. Hver part har sine egne.
const SPREADS = CHAPTERS.map(({ name, items }) => [...new Set(items.map((i) => i.part ?? name))].map((title) => [title, items.filter((i) => (i.part ?? name) === title)]).flatMap(([title, list]) => {
  const n = Math.ceil(list.length / MANY);
  return Array.from({ length: n }, (_, i) => ({ title, items: list.slice(Math.round((i * list.length) / n), Math.round(((i + 1) * list.length) / n)) }));
}));

// En myk, rund flekk av lys.
function glowMap() {
  const [canvas, pen] = sheet(64, 64);
  const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.25, 0.5], [0.6, 0.12], [1, 0]]) g.addColorStop(at, `rgba(255, 255, 255, ${a})`);
  pen.fillStyle = g;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class Book {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, page: 0, leafAt: 0, pick: null, drawn: '', news: new Set(), turning: 0, gold: false, spark: 0, clock: 0 });
    const [canvas, pen] = sheet(WHOLE, H);
    this.pen = pen;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.top = new THREE.Group();
    this.top.position.set(0, UP, OUT);
    this.top.rotation.x = LEAN;
    this.top.add(new THREE.Mesh(pages(), new THREE.MeshBasicMaterial({ map: this.map, alphaTest: 0.5, side: THREE.DoubleSide })));
    // Bladet som snus. Det er bare framme mens du blar.
    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(WIDE / 2, HIGH).translate(WIDE / 4, 0, 0), new THREE.MeshBasicMaterial({ color: '#3d3826', side: THREE.DoubleSide }));
    this.leaf.position.z = 0.03;
    this.leaf.visible = false;
    this.glow = glowMap();
    const shine = { map: this.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.halo = new THREE.Mesh(halo(), new THREE.MeshBasicMaterial({ ...shine, color: '#2fae74' }));
    // Ildfluer som svever rundt boka.
    this.flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLIES * 3), 3)), new THREE.PointsMaterial({ ...shine, size: 0.05, color: '#d8ff8a' }));
    this.flies.frustumCulled = false;
    this.top.add(this.leaf, this.halo, this.flies);
    this.body = new THREE.Mesh(bark(false), roomPaint());
    parent.add(this.body, this.top);
    // Usynlige knapper foran det som er tegnet. Plassene brukes om igjen på hver side.
    this.keys = Array.from({ length: TABS.length + MANY + 2 }, () => { const mesh = new THREE.Object3D(); this.top.add(mesh); return { mesh, place: V(), down: 0, wall: true }; });
    this.buttons = new Buttons(game, [], REACH, false);
    [this.shade, this.shadePen] = sheet(CELL, CELL);
    this.lay();
    this.back = paper(null);
    this.draw();
    this.load();
  }

  // Bildene, bladene og skriften kommer litt etter. Boka virker så lenge.
  async load() {
    const picture = async (name) => { const image = new Image(); image.src = new URL(`./bilder/${name}.webp`, import.meta.url).href; await image.decode(); return image; };
    const font = async () => { document.fonts.add(await new FontFace(FONT, `url(${new URL('./skrift/caesar-dressing.woff2', import.meta.url).href})`, { unicodeRange: 'U+20-2E, U+3A-FF' }).load()); };
    const [icons, leaves] = await Promise.all([picture('bokbilder-24'), picture('bok-blader'), font()].map((p) => p.catch((error) => { console.warn('Boka mangler noe', error); return null; })));
    if (this.gone) return;
    Object.assign(this, { icons, leaves, ready: Boolean(icons), drawn: '' });
    if (leaves) this.back = paper(leaves);
  }

  get chapter() { return this.page ? CHAPTERS[this.page - 1] : null; }
  get spreads() { return this.page ? SPREADS[this.page - 1] : []; }

  // Hvor alt står på siden som er oppe: det man kan trykke på etter fanene.
  lay() {
    this.cells = [];
    // Knappene for å bla har alltid samme nummer. Ellers ville en hånd som blir liggende, bla en gang til.
    if (this.spreads.length > 1) this.cells.push({ step: -1, x: RIGHT[0], y: NAV - 34, w: 170, h: 68 }, { step: 1, x: RIGHT[1] - 170, y: NAV - 34, w: 170, h: 68 });
    const across = (RIGHT[1] - RIGHT[0]) / 3;
    const items = this.page ? this.spreads[this.leafAt].items.map((item) => ({ item })) : PRIZES.map((prize) => ({ prize }));
    // To rader. Er det få, står de på midten av raden.
    const first = items.length <= 4 ? Math.ceil(items.length / 2) : 3;
    items.forEach((cell, i) => {
      const [row, col, n] = i < first ? [0, i, first] : [1, i - first, items.length - first];
      this.cells.push({ ...cell, x: RIGHT[0] + ((3 - n) * across) / 2 + col * across + 6, y: TOP + row * ROW, w: across - 12, h: ROW - 14 });
    });
    const spots = [...TABS.map((_, i) => tabSpot(i)), ...this.cells.map((c) => spot(c.x + c.w / 2, c.y + c.h / 2))];
    this.buttons.list = spots.map((place, i) => { const key = this.keys[i]; const cell = this.cells[i - TABS.length]; key.half = cell ? [(cell.w / 2 / W) * WIDE, (cell.h / 2 / H) * HIGH] : [0.075, 0.065]; key.place.copy(place); key.mesh.position.copy(place); key.down = 0; return key; });
  }

  // Åpner fanen der noe er nytt, ellers fra begynnelsen.
  turnTo(page) {
    if (page === this.page) return;
    const way = page > this.page ? 1 : -1;
    this.page = page;
    this.news = new Set();
    this.open(Math.max(0, this.spreads.findIndex((s) => s.items.some(fresh))), way);
  }

  open(at, way) {
    Object.assign(this, { leafAt: at, way, pick: null, turning: TURN, drawn: '' });
    this.lay();
    this.leaf.visible = true;
    const got = this.spreads[at]?.items.filter(fresh).map((i) => i.id) ?? [];
    for (const id of got) this.news.add(id);
    look(got); // merket NEW står til du går til en annen fane
  }

  update(delta) {
    const { game, buttons } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(eye.x, eye.z);
    this.flies.visible = this.halo.visible = far < SEEN;
    if (far > SEEN) { buttons.clicked = false; return; }
    this.breathe(delta);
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
    const now = `${stamp()} ${bought()} ${this.page} ${this.leafAt} ${this.pick?.id} ${this.ready} ${countAll()} ${Object.values(worn())}`;
    if (now === this.drawn) return;
    this.drawn = now;
    if (this.gold !== done()) {
      this.gold = done();
      this.body.geometry.dispose();
      this.body.geometry = bark(this.gold);
      this.halo.material.color.set(this.gold ? '#c98a1e' : '#2fae74');
    }
    this.draw();
  }

  // Lyset puster, og ildfluene driver.
  breathe(delta) {
    this.clock += delta;
    const t = this.clock;
    this.halo.material.opacity = 0.62 + 0.2 * Math.sin(t * 1.3);
    const at = this.flies.geometry.attributes.position;
    for (let i = 0; i < FLIES; i++) {
      const a = i * 2.4;
      // De holder seg langs kanten, så de ikke er i veien når du leser.
      const angle = a + t * (0.05 + (i % 3) * 0.03);
      at.setXYZ(i, Math.cos(angle) * (0.8 + 0.07 * Math.sin(t * 0.7 + a)), Math.sin(angle) * (0.53 + 0.06 * Math.sin(t * 0.9 + a * 2)), 0.05 + 0.07 * Math.sin(t * 0.5 + a * 3));
    }
    at.needsUpdate = true;
    this.flies.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.1);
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
    const { step, item, prize } = this.cells[i - TABS.length];
    const n = this.spreads.length;
    if (step) this.open((this.leafAt + step + n) % n, step);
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

  ink(text, x, y, size, colour = INK, { align = 'center', most, plain = false, glow = 0 } = {}) {
    const { pen } = this;
    const words = plain ? text : text.toUpperCase(); // den rissede skriften er finest i store bokstaver
    const font = (px) => (plain ? `700 ${px}px ${PLAIN}` : `400 ${px}px ${CARVED}`);
    Object.assign(pen, { font: font(size), textAlign: align, textBaseline: 'middle', fillStyle: colour });
    // Er ordene for lange, blir de mindre i stedet for sammenklemte.
    const long = pen.measureText(words).width;
    if (most && long > most) pen.font = font(Math.floor((size * most) / long));
    Object.assign(pen, { shadowColor: glow ? colour : 'rgba(0, 0, 0, .8)', shadowBlur: glow || 5 });
    pen.fillText(words, x, y);
    pen.shadowBlur = 0;
  }

  // Skriver over flere linjer, med midten av dem i y.
  lines(words, x, y, size, colour, most) {
    const { pen } = this;
    pen.font = `700 ${size}px ${PLAIN}`;
    const rows = [''];
    for (const word of words.split(' ')) {
      const longer = `${rows.at(-1)} ${word}`.trim();
      if (rows.at(-1) && pen.measureText(longer).width > most) rows.push(word); else rows[rows.length - 1] = longer;
    }
    rows.forEach((row, i) => this.ink(row, x, y + (i - (rows.length - 1) / 2) * size * 1.25, size, colour, { plain: true, most }));
  }

  // Steinen bildet ligger i. Er tingen funnet, lyser det varmt i den. Mangler den, er det mørkt.
  frame(x, y, w, h, seed, known, picked) {
    const { pen } = this;
    stone(pen, x, y, w, h, seed);
    pen.save();
    Object.assign(pen, { shadowColor: 'rgba(0, 0, 0, .8)', shadowBlur: 16, shadowOffsetY: 6 });
    const fill = pen.createRadialGradient(x + w / 2, y + h * 0.45, w * 0.08, x + w / 2, y + h / 2, Math.max(w, h) * 0.66);
    for (const [at, c] of known ? [[0, '#d6b06a'], [0.55, '#97702f'], [1, '#4e3617']] : [[0, '#25382c'], [0.6, '#16221a'], [1, '#0b110c']]) fill.addColorStop(at, c);
    pen.fillStyle = fill;
    pen.fill();
    pen.restore();
    pen.save();
    pen.lineWidth = picked ? 8 : 5;
    pen.strokeStyle = picked ? AMBER : known ? '#d9a94e' : '#3d6450';
    if (picked) Object.assign(pen, { shadowColor: AMBER, shadowBlur: 18 });
    pen.stroke();
    pen.restore();
  }

  // Bildet av tingen, eller bare skyggen av den med et grønt skinn rundt.
  // pale er for klærne: der er skyggene like, så de er svake og grønne i stedet.
  icon(id, x, y, size, known, pale = false) {
    const { pen, shade, shadePen: p } = this;
    const i = SHOWN.indexOf(id);
    if (!this.ready || i < 0) { if (this.ready) this.unknown(x + size / 2, y + size / 2, size * 0.6); return; }
    const from = [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL, CELL, CELL];
    if (known) { pen.drawImage(this.icons, ...from, x, y, size, size); return; }
    p.globalCompositeOperation = 'source-over';
    p.clearRect(0, 0, CELL, CELL);
    p.drawImage(this.icons, ...from, 0, 0, CELL, CELL);
    p.globalCompositeOperation = 'source-atop';
    p.fillStyle = pale ? 'rgba(28, 84, 60, .72)' : '#050906';
    p.fillRect(0, 0, CELL, CELL);
    pen.save();
    Object.assign(pen, { shadowColor: GREEN, shadowBlur: size * 0.06 });
    pen.drawImage(shade, x, y, size, size);
    pen.restore();
  }

  unknown(x, y, size) { this.ink('?', x, y, size, '#5fd6a2', { glow: size * 0.12 }); }

  // Tingen inni steinen sin. Bildene av stedene fyller hele.
  thing(item, x, y, w, h, seed, picked) {
    const { pen, chapter } = this;
    const known = item.have() > 0;
    this.frame(x, y, w, h, seed, known, picked);
    pen.save();
    stone(pen, x + 4, y + 4, w - 8, h - 8, seed);
    pen.clip();
    if (item.wide ?? chapter.wide) {
      const size = Math.max(w, h);
      if (known) this.icon(item.id, x + (w - size) / 2, y + (h - size) / 2, size, true); else this.unknown(x + w / 2, y + h / 2 + h * 0.03, h * 0.6);
    } else {
      const size = Math.min(w, h) * 0.92;
      if (known && item.tier < 3) pen.filter = item.tier === 1 ? 'sepia(.7) hue-rotate(-18deg) saturate(1.5) brightness(.72)' : 'grayscale(1) brightness(1.2)'; // bronse og sølv
      this.icon(item.icon ?? item.id, x + (w - size) / 2, y + (h - size) / 2, size, known, chapter.pale);
    }
    pen.restore();
  }

  draw() {
    const { pen, map, chapter } = this;
    pen.clearRect(0, 0, WHOLE, H);
    pen.drawImage(this.back, 0, 0);
    if (this.leaves) for (const [from, to] of Object.values(LEAVES)) pen.drawImage(this.leaves, ...from, ...to);
    for (const [[x, y], colour] of [[GLOW.green, GREEN], [GLOW.amber, AMBER]]) { pen.fillStyle = colour; pen.fillRect(x - 16, y - 16, 32, 32); }
    this.drawTabs();
    if (chapter) { this.drawThings(chapter); this.drawBig(chapter); } else this.drawFront();
    map.needsUpdate = true;
  }

  drawTabs() {
    const many = countAll();
    TABS.forEach((t, i) => {
      const [n, all] = i ? [countOf(t), sizeOf(t)] : [many, TOTAL];
      const on = i === this.page;
      tab(this.pen, i, { ...t, count: `${n}/${all}`, full: n >= all, on, fresh: !on && (i ? t.items.some(fresh) : PRIZES.some((p) => !owns(p.id) && many >= p.book)) });
    });
  }

  drawFront() {
    const { pen } = this;
    const many = countAll();
    const mid = (LEFT[0] + LEFT[1]) / 2;
    this.ink('MY COLLECTION', mid, 96, 62, INK, { most: 620 });
    this.drawRings(mid, 452, 292, many / TOTAL);
    this.ink(`${many}`, mid, 436, 128, AMBER, { glow: 22 });
    this.ink(`of ${TOTAL}`, mid, 524, 46, INK);
    const next = PRIZES.find((p) => many < p.book);
    this.ink(next ? `${next.book - many} more for the next prize` : 'All prizes unlocked', mid, 806, 36, GREEN, { most: 600 });
    this.ink('PRIZES', (RIGHT[0] + RIGHT[1]) / 2, 96, 62, INK);
    this.cells.forEach(({ prize, x, y, w, h }, i) => {
      const [mine, ready] = [owns(prize.id), many >= prize.book];
      const on = mine && worn()[prize.slot] === prize.id;
      const high = h - 98;
      this.frame(x, y, w, high, i + 3, mine || ready, ready && !mine);
      const size = Math.min(w, high) * 0.9;
      pen.save(); stone(pen, x + 4, y + 4, w - 8, high - 8, i + 3); pen.clip();
      this.icon(`ting-${prize.id}`, x + (w - size) / 2, y + (high - size) / 2, size, mine || ready);
      pen.restore();
      this.ink(prize.name, x + w / 2, y + high + 26, 31, INK, { most: w - 4 });
      if (mine || ready) this.plate(mine ? (on ? 'ON' : 'WEAR') : 'TAKE IT!', x + 18, y + high + 46, w - 36, 46, mine ? (on ? '#3f8f4f' : '#6b5a35') : '#c9591f');
      else this.ink(`${many}/${prize.book}`, x + w / 2, y + high + 68, 31, FAINT);
    });
    const [words, colour] = done() ? ['YOU FOUND EVERYTHING!', AMBER] : ['Find everything to turn this book to gold.', FAINT];
    this.ink(words, (RIGHT[0] + RIGHT[1]) / 2, 806, done() ? 46 : 32, colour, { most: 620, glow: done() ? 16 : 0 });
  }

  // Årringer i en stamme. De lyser opp innenfra etter hvert som du finner ting.
  drawRings(x, y, r, much) {
    const { pen } = this;
    const ring = (size, part = 1) => {
      pen.beginPath();
      for (let i = 0; i <= 72 * part; i++) {
        const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
        const k = size * (1 + 0.022 * Math.sin(a * 3 + 1) + 0.013 * Math.sin(a * 5 + size * 0.05));
        pen[i ? 'lineTo' : 'moveTo'](x + k * Math.cos(a), y + k * Math.sin(a));
      }
    };
    ring(r + 16);
    pen.fillStyle = '#2c2013'; pen.fill();
    pen.lineWidth = 12; pen.strokeStyle = '#5d4229'; pen.stroke();
    ring(r);
    const wood = pen.createRadialGradient(x, y, 20, x, y, r);
    for (const [at, c] of [[0, '#2a1f10'], [0.4, '#4a3519'], [1, '#6d4f28']]) wood.addColorStop(at, c);
    pen.fillStyle = wood; pen.fill();
    pen.save();
    for (let i = 0; i < RINGS; i++) {
      const size = r * (0.44 + (0.54 * i) / (RINGS - 1));
      pen.lineWidth = 6; pen.strokeStyle = 'rgba(20, 12, 4, .55)'; pen.shadowBlur = 0;
      ring(size); pen.stroke();
      const lit = Math.min(1, much * RINGS - i);
      if (lit <= 0) continue;
      Object.assign(pen, { strokeStyle: AMBER, shadowColor: '#ff9a2e', shadowBlur: 14 });
      ring(size, lit); pen.stroke();
    }
    pen.restore();
    ring(r * 0.4);
    pen.fillStyle = DARK; pen.fill();
  }

  plate(words, x, y, w, h, colour) {
    const { pen } = this;
    stone(pen, x, y, w, h, Math.round(w), 0.05);
    pen.fillStyle = colour;
    pen.fill();
    pen.lineWidth = 3;
    pen.strokeStyle = 'rgba(255, 240, 190, .45)';
    pen.stroke();
    this.ink(words, x + w / 2, y + h / 2 + 2, 32, '#fff4d6', { most: w - 20 });
  }

  drawThings(chapter) {
    const { pen, spreads, leafAt } = this;
    const [from, to] = RIGHT;
    const { title, items } = spreads[leafAt];
    const list = spreads.filter((s) => s.title === title).flatMap((s) => s.items);
    const [n, all] = [list.reduce((k, i) => k + Math.min(i.of, i.have()), 0), list.reduce((k, i) => k + i.of, 0)];
    sign(pen, chapter.key, from + 32, 92, 58, AMBER, 12);
    this.ink(title, from + 78, 96, 60, INK, { align: 'left', most: 380 });
    this.ink(n >= all ? 'ALL!' : `${n}/${all}`, to, 96, 54, n >= all ? AMBER : FAINT, { align: 'right', glow: n >= all ? 14 : 0 });
    this.shown = this.pick ?? items.find((i) => i.have() < i.of) ?? items[0];
    this.cells.forEach(({ item, step, x, y, w, h }, i) => {
      if (step) { this.plate(step > 0 ? 'NEXT' : 'BACK', x, y, w, h, '#3f5a34'); return; }
      const have = Math.min(item.of, item.have());
      const high = h - 56;
      this.thing(item, x, y, w, high, i + leafAt * 6, item === this.shown);
      this.ink(!have && SECRET.has(chapter.key) ? '???' : item.name, x + w / 2, y + high + 30, 32, have ? INK : FAINT, { most: w });
      if (item.of > 1) this.ink(`${have}/${item.of}`, x + w / 2, y + high - 30, 36, INK);
      if (this.news.has(item.id)) spark(pen, x + w - 20, y + 20, 15);
    });
    if (spreads.length > 1) spreads.forEach((s, i) => { const x = (from + to) / 2 + (i - (spreads.length - 1) / 2) * 36; if (i === leafAt) spark(pen, x, NAV, 11); else { pen.beginPath(); pen.arc(x, NAV, 8, 0, 7); pen.fillStyle = s.items.some(fresh) ? AMBER : '#7d7550'; pen.fill(); } });
  }

  // Den ene tingen til venstre, stort: det du har trykket på, ellers den første du mangler.
  drawBig(chapter) {
    const { shown: item } = this;
    const { x, y, size } = BIG;
    const mid = (LEFT[0] + LEFT[1]) / 2;
    const have = Math.min(item.of, item.have());
    const [hidden, full] = [!have && SECRET.has(chapter.key), have >= item.of];
    this.thing(item, x, y, size, size, item.id.length + 20, false);
    this.ink(hidden ? '???' : item.name, mid, 634, 76, have ? AMBER : INK, { most: 620 });
    const words = full ? 'You have it!' : item.lock && !isOpen(item.lock) ? `${unreleased(item.lock) ? '' : 'Locked. '}${hintOf(item.lock)}.` : waitsFor(item.hint) ? `${waitsFor(item.hint)}.` : item.hint;
    this.lines(words, mid, 728, 38, full ? GREEN : '#efe3bd', 560);
    if (item.of > 1) this.ink(`${have}/${item.of}`, mid, 806, 48, full ? AMBER : INK);
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    this.map.dispose();
    this.glow.dispose();
    this.body.geometry.dispose();
  }
}
