// De hemmelige verdenene. Bak veggene med feil bilde står det en gyllen portal, og hver av dem fører til sitt eget sted i høyden.
// Der er det gjemt fem nuggets. Faller du, begynner du igjen på det siste stedet du sto, og det koster ingenting.
// Her står det de har felles. Selve stedene er tretopp.js, klosser.js, lava.js, kjokken.js, takene.js og maane.js.
import * as THREE from 'three';
import { shared } from './flater.js';
import { CELL, LAMP_COLOURS } from './bane.js';
import { nugget as earned } from './oppgaver.js';
import { EVERY, TOTAL, foundAll, foundIn, hasNugget, keepNugget } from './nuggets.js';
import { standing } from './portaler.js';
import { place } from './ruinby.js';
import { Puffs, skyDome } from './ruinlys.js';
import { firstTime } from './forklart.js';
import { Chest } from './kiste.js';
import { NUGGETS, isBonus, isSecret } from './skjult.js';
import { Slings } from './slenge.js';
import { Terrain } from './terreng.js';
import { outside } from './vakter.js';
import { loadMaterials } from './verden.js';

const FAR = 260;
const EYE = 0.75;

// --- Kartet du kom fra, som skal være slik du forlot det ---

// from er stedet på kartet. Tingen kan ligge i en ny kiste hver gang, så home holder ikke.
const nameOf = (item) => `${item.kind} ${item.from.x.toFixed(1)} ${item.from.z.toFixed(1)}`;

export function pause(quest) {
  const { bane, items, left, tempo } = quest;
  if (isSecret(bane.key)) return; // fra et hemmelig sted til et annet. Det er fortsatt kartet før det du skal tilbake til
  quest.visit = {
    key: bane.key, left, loose: new Set(items.filter((i) => !i.taken).map(nameOf)),
    kept: quest.chapter?.keep?.() ?? null, // det kapittelet må huske selv. Det leser det igjen fra visit når det lages på nytt
    bane: bane.key === 'bum' ? bane : null, visited: quest.visited, clues: quest.clues, safe: quest.safe, stage: quest.stage,
    dropped: items.filter((i) => !i.taken && ['kjerne', 'kassett'].includes(i.kind)).map((i) => [i.kind, i.home.clone()]), // hvilke hus du har vært i, og hva lappene sa
    spare: items.filter((i) => !i.taken && i.kind === 'liv').map((i) => i.home.clone()),
    tempo: { key: tempo.key, usual: tempo.usual, used: tempo.used, spare: tempo.spare, guess: tempo.guess },
  };
}

// Kalles når et kart er åpnet. Svarer ja hvis du er tilbake der du var.
export function resume(quest) {
  const { visit } = quest;
  if (!visit || isSecret(quest.bane.key)) return false;
  quest.visit = null;
  if (visit.key !== quest.bane.key) return false;
  quest.left = visit.left;
  if (visit.bane && visit.clues) {
    Object.assign(quest, { visited: visit.visited, clues: visit.clues, safe: visit.safe });
    for (const [kind, at] of visit.dropped) if (!quest.items.some((i) => i.kind === kind)) quest.addItem(kind, at);
  }
  Object.assign(quest.tempo, visit.tempo);
  // Om det ligger ekstra liv der, trekkes på nytt hver gang, så de legges tilbake for seg.
  for (const item of quest.items) if (!item.taken && (item.kind === 'liv' || !visit.loose.has(nameOf(item)))) quest.hide(item);
  for (const at of visit.spare) quest.addItem('liv', at);
  quest.lightPod();
  return true;
}

// --- Et sted i høyden ---

export class Height extends Terrain {
  // kill er høyden der fallet er over. roof er så høyt du kan komme.
  constructor({ kill, roof, ...more }) {
    super({ ground: () => kill - 12, climb: true, ...more });
    Object.assign(this, { kill, roof, leaps: true, plates: [] });
  }

  headroomAt(x, z) { return Math.min(this.ceilingAt(x, z), this.roof); }

  // Kantene av det du kan stå på. Flatene kan flytte på seg, så de ligger ikke i noe rutenett.
  wallsAt(x, z, eyes) {
    const out = [];
    for (const p of this.pieces) {
      if (!p.solid || p.gone || x < p.x0 - 1 || x > p.x1 + 1 || z < p.z0 - 1 || z > p.z1 + 1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (h - (eyes - EYE) < 0.45 || eyes < h - (p.thick ?? 50)) continue;
      out.push([p.x0, p.z0, p.x1, p.z0], [p.x1, p.z0, p.x1, p.z1], [p.x1, p.z1, p.x0, p.z1], [p.x0, p.z1, p.x0, p.z0]);
    }
    for (const w of this.plates) if (eyes > w.low - 0.1 && eyes < w.high + 0.35 && x > Math.min(w[0], w[2]) - 1 && x < Math.max(w[0], w[2]) + 1 && z > Math.min(w[1], w[3]) - 1 && z < Math.max(w[1], w[3]) + 1) out.push(w);
    return out.length ? out.concat(super.wallsAt(x, z, eyes)) : super.wallsAt(x, z, eyes);
  }

  // Hendene stopper mot sidene.
  solidAt(x, y, z) {
    return this.pieces.some((p) => p.solid && !p.gone && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && y < Terrain.heightOf(p, x, z) - 0.02 && y > Terrain.heightOf(p, x, z) - (p.thick ?? 50));
  }

  edge(vertical, x, y) {
    const a = vertical ? this.floorAt(x - 1, y) : this.floorAt(x, y - 1);
    const b = this.floorAt(x, y);
    return Boolean(a) === Boolean(b) ? 0 : 3;
  }

  // Et stykke du kan stå på. Det som er høyere enn øynene dine, står du under eller ved siden av.
  floorFor(x, z, eyes) {
    let high = -Infinity;
    for (const p of this.pieces) {
      if (p.gone || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (eyes > h + (p.solid ? 0.1 : 0.3)) high = Math.max(high, h);
    }
    for (const k of this.trunks) if (k.stand && eyes - k.top > (k === this.on ? 0.25 : 0.5) && Math.hypot(x - k.x, z - k.z) < k.r + 0.1) high = Math.max(high, k.top);
    return high > -Infinity ? high : this.earth(x, z);
  }

  ceilingAt(x, z) {
    const eyes = this.eyes();
    let low = Infinity;
    for (const p of this.pieces) {
      if (p.gone || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z) - (p.thick ?? (p.solid ? 50 : 0.35));
      if (h > eyes - 0.3) low = Math.min(low, h);
    }
    return low;
  }

  holdAt(x, y, z, hung = false) {
    const reach = hung ? 0.36 : 0.17;
    for (const p of this.pieces) {
      if (p.gone || x < p.x0 - reach || x > p.x1 + reach || z < p.z0 - reach || z > p.z1 + reach) continue;
      if (Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z) > 0.3) continue;
      const h = Terrain.heightOf(p, x, z);
      if (y < h + reach && y > h - Math.min(p.thick ?? (p.solid ? 6 : 0.35), 6) - reach) return p;
    }
    return null;
  }

  // Stykket du står på, eller null.
  under(x, z, feet) { return this.pieces.find((p) => !p.gone && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && Math.abs(Terrain.heightOf(p, x, z) - feet) < 0.2) ?? null; }
}

// Tynne ting som stopper hodet uten at man kan stå på dem eller klatre i dem: et brett, eller en stolpe når a og b er nesten samme sted.
export const plate = ([ax, az], [bx, bz], low, high) => Object.assign([ax, az, bx, bz], { low, high });
export const pin = (x, z, low, high) => plate([x - 0.03, z], [x + 0.03, z], low, high);

// Et skrått rør, som korte loddrette stykker oppå hverandre.
export function slant([ax, ay, az], [bx, by, bz], r, parts = 5) {
  return Array.from({ length: parts }, (_, i) => {
    const [t, u] = [i / parts, (i + 1) / parts];
    return { x: ax + (bx - ax) * (t + u) / 2, z: az + (bz - az) * (t + u) / 2, r, low: ay + (by - ay) * t - 0.1, top: ay + (by - ay) * u - 0.4 };
  });
}

// Skiltene er like faste som det de henger på.
function boards(bane, group) {
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  group.updateMatrixWorld(true);
  group.traverse((m) => {
    if (!m.board) return;
    const { wide, high } = m.board;
    m.localToWorld(a.set(-wide / 2, 0, 0));
    m.localToWorld(b.set(wide / 2, 0, 0));
    bane.plates?.push(plate([a.x, a.z], [b.x, b.z], (a.y + b.y - high) / 2, (a.y + b.y + high) / 2));
  });
}

// Deler alle stedene har: portalene hjem, skyene av støv og lyset. fog er fargen på lufta rundt figurene.
export async function finish(bane, renderer, group, { mood, fog, sky = true, update = () => {}, ...more }) {
  await loadMaterials(renderer);
  boards(bane, group);
  for (const t of bane.things.filter((o) => o.type === 'portal')) {
    const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
    group.add(standing([x, bane.topAt(x, z), z], LAMP_COLOURS[t.colour].rgb.map((c, i) => c * [0.42, 0.34, 0.2][i]), t.to)); // mot en lys himmel blir den ellers bare hvit
  }
  if (sky) group.add(skyDome(shared.uNoise));
  const puffs = new Puffs(shared.uNoise, 40, [0.8, 0.78, 0.74]);
  group.add(puffs.mesh);
  const world = place(group, { ...more, puffs, mood, update });
  const { use } = world;
  world.use = () => { use.call(world); shared.uFogColour.value.setRGB(...fog, THREE.LinearSRGBColorSpace); };
  return world;
}

// Et skilt på en stolpe eller en vegg. lines er teksten, og board fargene på brettet og skriften.
export function sign(lines, { wide = 1.3, high = 0.7, board = '#7a5230', ink = '#f3e4bd', font = '900 {}px ui-rounded, system-ui, sans-serif', bright = 0.75, tilt = 0 } = {}) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: Math.round((512 * high) / wide) });
  const pen = canvas.getContext('2d');
  pen.fillStyle = board;
  pen.fillRect(0, 0, 512, canvas.height);
  for (let i = 0; i < 60; i++) { pen.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,235,200'},.05)`; pen.fillRect(0, (i * 53) % canvas.height, 512, 2 + (i % 5)); }
  pen.strokeStyle = 'rgba(0, 0, 0, .45)';
  pen.lineWidth = 14;
  pen.strokeRect(7, 7, 498, canvas.height - 14);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const size = Math.min(110, (canvas.height - 50) / lines.length / 1.05);
  lines.forEach((line, i) => {
    pen.font = font.replace('{}', size);
    pen.fillText(line, 256, canvas.height / 2 + (i - (lines.length - 1) / 2) * size * 1.08, 450);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // Sidene og baksiden henter fargen fra kanten av bildet, så hele skiltet tegnes i ett.
  const box = new THREE.BoxGeometry(wide, high, 0.06);
  for (let i = 0; i < 24; i++) if (i < 16 || i > 19) box.attributes.uv.setXY(i, 0.5, 0.01);
  const mesh = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(bright, bright, bright) }));
  mesh.rotation.z = tilt;
  mesh.board = { wide, high };
  return mesh;
}

// --- Det som skjer der ---

export class Secret {
  // slings er tauene og hvordan de ser ut, nuggets er stedene de ligger, og tick kalles hvert bilde med { game, bane, secret, delta }.
  // En nugget med shut kommer ikke fram før reveal(nummeret). hint er det Mango sier når den viser vei dit, og via er stedet du må innom først, som [x, y, z] eller en funksjon.
  // chest er hvor skattekisten står, se kiste.js.
  constructor(quest, { hello, nuggets, chest = null, slings = null, tick = null, setup = null }) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, tick, time: 0, spots: nuggets, falls: 0 });
    this.key = bane.key;
    this.then = hello;
    this.far = game.camera.far;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    bane.game = game;
    // Huker du deg ned på noe du står på, er det fortsatt under deg.
    bane.eyes = () => this.lift ?? Math.max(game.aloft, (this.stood ?? -Infinity) + 0.45);
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    if (slings) game.slings = this.slings = new Slings(game, this.group, slings.list, slings);
    nuggets.forEach((n, i) => { if (!n.shut) this.reveal(i); });
    setup?.(this);
    if (chest) this.chest = new Chest(this, { ...chest, at: [chest.at[0], bane.topAt(...chest.at), chest.at[1]] });
    this.hello = this.greeting();
    this.points = nuggets.map((n) => new THREE.Vector3(...n.at));
    const start = bane.start();
    this.lift = Infinity; // du skal stå øverst når du kommer
    this.safe = { x: (start.x + 0.5) * CELL, z: (start.y + 0.5) * CELL, h: bane.topAt((start.x + 0.5) * CELL, (start.y + 0.5) * CELL) };
  }

  // Musikken stiger med hvor langt du har kommet, og med høyden under deg.
  get mood() {
    const { game, bane } = this;
    const { x, z, y } = game.head;
    const drop = Math.max(0, y - 1.6 - bane.topAt(x, z));
    return { tension: Math.min(0.58, 0.16 + 0.3 * (foundIn(this.key) / NUGGETS[this.key]) + 0.03 * Math.min(8, drop) + (this.key === 'lava' ? 0.12 : 0)), hunted: false };
  }

  get lines() { return ['Nuggets', `${foundIn(this.key)} of ${NUGGETS[this.key]}`]; }

  get done() { return null; }

  // Det første som blir sagt.
  greeting() {
    const [n, of] = [foundIn(this.key), NUGGETS[this.key]];
    if (!this.chest) return `${this.then}\n${of} hidden nuggets.`;
    if (this.chest.done) return 'We opened this chest!\nNow we can just play.';
    return n === of ? 'The chest is full.\nOpen it!' : n ? `${n} of ${of} in the chest.\nFind the last ${of - n === 1 ? 'one' : of - n}!` : `Open the big chest!\nFind ${of} gold nuggets.`;
  }

  // Dit Mango viser vei: nuggetene du mangler, så kisten, og så portalen hjem.
  get wanted() {
    const { chest, key, bane } = this;
    if (!chest) return [];
    if (chest.done) return chest.stand ? [] : [this.exit ??= this.wayOut()];
    if (chest.ready) return chest.flying.length ? [] : [chest.mid];
    return this.spots.map((s, i) => {
      if (hasNugget(`${key}-${i}`)) return null;
      const via = typeof s.via === 'function' ? s.via(bane, this.game) : s.via;
      const item = this.quest.items.find((o) => o.kind === 'nugget' && o.id === `${key}-${i}`);
      const p = this.points[i];
      if (via) p.set(...via); else if (item) p.copy(item.home); else p.set(...s.at); // en av dem flytter på seg
      return p;
    }).filter(Boolean);
  }

  wayOut() {
    const { x, y } = this.bane.things.find((t) => t.type === 'portal');
    const [a, b] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    return new THREE.Vector3(a, this.bane.topAt(a, b) + 1, b);
  }

  adviceFor(goal) {
    if (!this.chest) return '';
    if (goal === this.exit) return 'The portal takes us\nback to the story.';
    if (goal === this.chest.mid) return 'Open the chest!';
    return this.spots[this.points.indexOf(goal)]?.hint ?? '';
  }

  // Alle hullene er fulle.
  filled() {
    const { game, chest, bane } = this;
    const near = game.head.distanceTo(chest.mid) < 6;
    game.say(near ? 'The chest is full.\nOpen it!' : bane.kill < 0 ? 'The chest is full!\nGo back and open it.' : 'The chest is full! Jump\ndown and we land by it.', 5);
    this.quest.help?.show();
  }

  // Hatten er ute av kisten.
  won(prize) { this.game.say(`${prize.name}! It is yours.\nNo shop has this hat.`, 5); }

  reveal(i) {
    const { at } = this.spots[i];
    this.out ??= new Set();
    if (this.out.has(i)) return null;
    this.out.add(i);
    return this.quest.addItem('nugget', new THREE.Vector3(...at), `${this.key}-${i}`);
  }

  // Bakken forsvant. Du kommer tilbake til det siste stedet du sto støtt.
  fall(words = '') {
    const { game } = this;
    if (game.trip) return;
    if (this.chest?.ready) this.safe = this.chest.front; // skatten venter
    const { safe } = this;
    this.falls++;
    this.lift = safe.h + EYE + 0.4;
    game.slings?.drop(false);
    game.fallSpeed = 0;
    const turn = -Math.atan2(-game.forward.x, -game.forward.z) / (Math.PI / 2); // du ser samme vei som før
    game.trip = { kind: 'portal', target: { x: safe.x / CELL - 0.5, y: safe.z / CELL - 0.5, turn }, time: 0, moved: false, speed: 0, plain: true };
    game.sound?.once('fall');
    if (words) game.say(words, 2);
  }

  update(delta) {
    const { game, bane } = this;
    this.time += delta;
    if (!game.trip && this.lift !== null && this.time > 0.3) { this.lift = null; }
    const { head } = game;
    const base = bane.groundAt(head.x, head.z);
    bane.on = bane.trunks.find((t) => t.stand && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && Math.abs(base - t.top) < 0.01) ?? null;
    const under = !game.slings?.hanging && Math.abs(game.low - game.baseAt(head.x, head.z)) < 0.06 ? bane.under(head.x, head.z, base) : null;
    // Et stykke inn på noe som ligger i ro, er et trygt sted å begynne igjen.
    if (under && !under.moves && Math.min(head.x - under.x0, under.x1 - head.x, head.z - under.z0, under.z1 - head.z) > 0.35) this.safe = { x: head.x, z: head.z, h: base };
    this.on = under;
    this.stood = under ? base : null;
    this.touchdown(delta, under, base);
    this.tick?.({ game, bane, secret: this, delta, under });
    this.chest?.update(delta);
    if (this.chest && !this.chest.done && !this.spoke && this.time > 8 && !game.note.visible && !game.trip) { this.spoke = true; if (!foundIn(this.key)) game.say(this.then, 3.5); } // så det som er spesielt her
    if (head.y < bane.kill) this.fall();
  }

  // Du lander: støv ut fra føttene, løse biter, og et dunk som er hardere jo lenger du har vært i lufta.
  touchdown(delta, under, base) {
    const { game, bane } = this;
    const { head } = game;
    if (game.trip) { this.aloft = 0; return; }
    if (!under) { this.aloft = game.slings?.hanging ? 0.5 : (this.aloft ?? 0) + delta; return; }
    const { aloft = 0 } = this;
    this.aloft = 0;
    if (aloft < 0.32) return;
    const hard = THREE.MathUtils.clamp((aloft - 0.3) / 0.9, 0.15, 1);
    game.world.puffs?.ring(head.x, base, head.z, 0.5 + 0.7 * hard, { many: 5 + Math.round(4 * hard), size: 0.35 + 0.5 * hard, seconds: 0.9, up: 0.25 });
    bane.shed?.({ x: head.x, y: base + 0.1, z: head.z }, 4 + Math.round(8 * hard), 0.5);
    game.sound?.from('steg', [head.x, base, head.z], { level: 0.5 + 0.6 * hard, rate: 0.8, reach: 2 });
    game.shudder?.(0.2 + 0.4 * hard, 60 + 60 * hard);
  }

  // Det som skjer mens du er på vei tilbake, og når noe tar deg.
  lose() {}

  reset() {}

  leave() {
    const { game } = this;
    this.slings?.dispose();
    this.chest?.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}

// Noe slenger deg opp i lufta: en trampolin, en brødrister eller et kast av damp. way er farten som [x, opp, z].
export function fling(game, [ax, up, az]) {
  game.arms.velocity.set(ax, up, az);
  game.arms.flung = Math.hypot(ax, az);
  if (game.inVR) game.low += 0.06; else { game.fallSpeed = -up; game.gliding = { x: ax, z: az }; }
}

// Du fant en nugget. Svarer med det som skal stå.
export function takeNugget(quest, id, at = null) {
  const { game } = quest;
  const place = id.slice(0, id.lastIndexOf('-'));
  if (!keepNugget(id)) return '';
  earned(at);
  const many = foundAll();
  if (quest.bane?.game) quest.bane.wake = 2.4; // apekongen merker det
  game.sound?.once(foundIn(place) === NUGGETS[place] && !isBonus(place) ? 'jubel' : 'nokkel'); // i bonusverdenene jubler det når kisten åpner seg
  game.shudder?.(0.8, 160);
  const extra = many % EVERY ? '' : '\nExtra life!';
  if (extra) quest.lives++;
  if (many === TOTAL) return `Every nugget!\nA crown for you!${extra}`;
  if (isBonus(place)) return `${foundIn(place)} of ${NUGGETS[place]}!${extra}`;
  if (foundIn(place) === NUGGETS[place]) return `All ${NUGGETS[place]} here!${extra}`;
  if (firstTime('nugget')) return `A gold nugget! ${EVERY} of them\ngive us an extra life.${extra}`;
  return extra ? `${many} nuggets!${extra}` : `Bonus!\nNugget ${foundIn(place)} of ${NUGGETS[place]}`;
}
