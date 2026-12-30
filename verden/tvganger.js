// Det TV-sjefen kan gjøre i Endless halls: senke porter, sende monstre, slå av lyset, gi mer tid, slippe et liv og juble. Se tvsjef.js.
// Verten bruker plan() til å se om det går, og så gjør alle på laget det samme med does(). Det kommer aldri flere monstre enn banen er målt med.
import * as THREE from 'three';
import { CELL, HEIGHT, SIZE, cellIndex } from './bane.js';
import { number, short } from './fellesskap.js';
import * as look from './flater.js';
import { footing, stepsFrom } from './steder.js';

const GATE = { most: 2, falls: 1.6, stays: 11, rises: 0.9, near: 1.9, room: 0.75 }; // hvor mange, sekunder ned, nede og opp, og så nær kan ingen stå når den begynner, og mens den faller
const SEND = { near: 5, lasts: 14 };  // så nær deg kan de ikke sendes, i meter, og så lenge vises målet på nettsiden
const PEACE = 7;                      // sekunder du får i fred på en ny etasje
const MORE = 10;                      // sekunder ekstra
// Det første av tech-treet: to greiner med to trinn hver. Tallene ganges med det monstrene har fra før, se CHOICES i jeger.js.
const TREE = {
  fart: [{ cost: 45, more: { chase: 1.08, walk: 1.15 } }, { cost: 75, more: { chase: 1.16, walk: 1.3 } }],
  sans: [{ cost: 45, more: { sight: 1.2, hearing: 1.3, memory: 1.25 } }, { cost: 75, more: { sight: 1.4, hearing: 1.6, memory: 1.5 } }],
};
const LIVES = 5;                      // flere liv enn dette får du ikke
const [WIDE, HIGH, SLAT] = [CELL - 0.04, HEIGHT - 0.12, 0.16];
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // som i jeger.js

const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);

// Porten: lameller i slitt stål i en ramme, gule og svarte skrå striper nederst, og en rød lampe over. Formen er den samme for alle portene.
let shape = null;
function form() {
  if (shape) return shape;
  const slats = [];
  for (let y = SLAT / 2; y < HIGH - 0.2; y += SLAT) for (const s of [-1, 1]) slats.push(box(WIDE - 0.16, SLAT * 0.86, 0.02, 0, y - HIGH + 0.2, s * 0.035, s * -0.22));
  const dark = [box(WIDE - 0.16, HIGH - 0.2, 0.03, 0, 0.1 - HIGH / 2, 0)];
  const stripes = [];
  for (let i = -5; i <= 5; i++) {
    const g = new THREE.BoxGeometry(0.11, 0.2, 0.112);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) p.setX(v, p.getX(v) + p.getY(v) * 0.7 + i * 0.17);
    stripes.push(g.translate(0, 0.1 - HIGH, 0));
  }
  dark.push(box(WIDE - 0.12, 0.2, 0.1, 0, 0.1 - HIGH, 0));
  const frame = [box(WIDE + 0.06, 0.24, 0.3, 0, HEIGHT - 0.12, 0)];
  for (const s of [-1, 1]) frame.push(box(0.11, HEIGHT, 0.2, s * (WIDE / 2 - 0.04), HEIGHT / 2, 0));
  const lamps = [-1, 1].map((s) => box(0.34, 0.07, 0.02, 0, HEIGHT - 0.12, s * 0.16));
  shape = { slats: look.join(slats), dark: look.join(dark), stripes: look.join(stripes), frame: look.join(frame), lamps: look.join(lamps) };
  return shape;
}

class Gate {
  constructor(studio) {
    Object.assign(this, { studio, state: 'fri', time: 0, down: 0 });
    const f = form();
    this.skins = { slats: look.prop('#626a66', { shine: 0.65 }), dark: look.prop('#1b1f20', { shine: 0.5 }), stripes: look.prop('#b98a1c', { shine: 0.45 }), lamps: look.prop('#ff3a22', { glow: 0.9 }) };
    this.root = new THREE.Group();
    this.curtain = new THREE.Group();
    this.curtain.add(new THREE.Mesh(f.slats, this.skins.slats), new THREE.Mesh(f.dark, this.skins.dark), new THREE.Mesh(f.stripes, this.skins.stripes));
    this.root.add(this.curtain, new THREE.Mesh(f.frame, this.skins.dark), new THREE.Mesh(f.lamps, this.skins.lamps));
    this.root.position.y = -20; // tegnes én gang med en gang, så det ikke hakker når den første faller
    studio.group.add(this.root);
  }

  drop([vertical, x, y]) {
    const { game } = this.studio;
    Object.assign(this, { edge: [Boolean(vertical), x, y], state: 'faller', time: 0, down: 0, mid: middle([vertical, x, y]) });
    this.root.position.set(this.mid.x, 0, this.mid.z);
    this.root.rotation.y = vertical ? Math.PI / 2 : 0;
    this.root.visible = true;
    // Lyset i rommet der den står.
    const l = game.world.light.at(this.mid.x, 1.3, this.mid.z, 0, 0, 0);
    for (const m of [this.skins.slats, this.skins.dark, this.skins.stripes]) m.uniforms.uLight.value.set(...[0, 1, 2].map((c) => 0.08 + 0.75 * (l[c] + l[3 + c] + l[6 + c])));
    this.hang();
    game.sound?.from('metall', [this.mid.x, 2, this.mid.z], { level: 0.7, rate: 0.55, reach: 5 });
  }

  // Den ruller ned fra kassa øverst.
  hang() { this.curtain.scale.y = Math.max(0.03, this.down); this.curtain.position.y = HEIGHT - 0.12; }

  update(delta) {
    if (this.state === 'fri') return;
    const { studio, mid } = this;
    this.time += delta;
    this.skins.lamps.uniforms.uGlow.value = this.state === 'nede' ? 0.8 : 0.45 + 0.45 * Math.sin(this.time * 7); // rolig puls, litt over én gang i sekundet
    if (this.state === 'faller') {
      // Går noen under, venter den. Den skal aldri klemme noen.
      if (studio.crowded(this.edge, GATE.room)) this.down = Math.max(0.1, this.down - delta * 0.8); else this.down = Math.min(1, this.down + delta / GATE.falls);
      if (this.down >= 1) {
        if (!studio.leavesWay(this.edge)) { this.lift(); return; }
        this.state = 'nede';
        this.time = 0;
        studio.seal(this, true);
        const { game } = studio;
        game.sound?.from('port', [mid.x, 0.5, mid.z], { level: 0.9, rate: 0.8, reach: 6 });
        if (Math.hypot(game.head.x - mid.x, game.head.z - mid.z) < 7) game.shudder?.(0.5, 120);
      } else if (this.time > 6) this.lift();
    } else if (this.state === 'nede' && this.time > GATE.stays) this.lift();
    else if (this.state === 'opp') {
      this.down = Math.max(0, this.down - delta / GATE.rises);
      if (!this.down) { this.state = 'fri'; this.root.visible = false; }
    }
    this.hang();
  }

  lift() {
    if (this.state === 'nede') { this.studio.seal(this, false); this.studio.game.sound?.from('metall', [this.mid.x, 2, this.mid.z], { level: 0.5, rate: 0.7, reach: 5 }); }
    this.state = 'opp';
  }

  dispose() { if (this.state === 'nede') this.studio.seal(this, false); this.state = 'fri'; for (const m of Object.values(this.skins)) m.dispose(); }
}

const middle = ([vertical, x, y]) => (vertical ? { x: x * CELL, z: (y + 0.5) * CELL } : { x: (x + 0.5) * CELL, z: y * CELL });

export class Studio {
  constructor(show, chapter) {
    const { game } = show;
    Object.assign(this, { show, chapter, game, bane: chapter.bane, age: 0, gifted: false, sends: [], floor: chapter.floor });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.gates = Array.from({ length: GATE.most }, () => new Gate(this));
    game.cold = true;
    if (show.was !== undefined && this.floor > show.was) show.reward(25); // en etasje til gir gode seertall
    show.was = this.floor;
    // Monstrene husker det de har lært, også på neste etasje.
    this.raised = game.monsters.map(({ hunter }) => ({ hunter, was: {}, now: {} }));
    this.grow();
  }

  // Det som går an, og hva det koster. Er TV-sjefen med deg, kan den hjelpe. Er den mot deg, kan den plage deg og utvikle monstrene.
  get acts() {
    const both = { port: { cost: 25, wait: 3 }, monster: { cost: 30, wait: 9 } };
    if (this.show.side === 'med') return { ...both, tid: { cost: 25, wait: 12 }, liv: { cost: 80, wait: 20 }, jubel: { cost: 0, wait: 6 } };
    const tree = Object.fromEntries(Object.keys(TREE).filter((k) => this.show.tech[k] < TREE[k].length).map((k) => [k, { cost: TREE[k][this.show.tech[k]].cost, wait: 2 }]));
    return { ...both, lys: { cost: 30, wait: 25 }, ...tree, jubel: { cost: 0, wait: 6 } };
  }

  // Setter tallene til monstrene etter hvor langt de er utviklet. Spillet regner dem ut på nytt når det blir farligere (harden i monster.js), og da må det gjøres igjen.
  grow() {
    const { tech } = this.show;
    for (const { hunter, was, now } of this.raised) for (const k of Object.keys(TREE)) {
      for (const [name, much] of Object.entries(TREE[k][tech[k] - 1]?.more ?? {})) {
        const { choices } = hunter;
        if (choices[name] !== now[name]) was[name] = choices[name];
        choices[name] = now[name] = was[name] * much;
      }
    }
  }

  // Går TV-sjefen, blir de som før.
  shrink() { for (const { hunter, was, now } of this.raised) for (const name of Object.keys(now)) if (hunter.choices[name] === now[name]) hunter.choices[name] = was[name]; }

  get ground() { return this.bane.shared; }

  // Går runden nå?
  get live() { const { game, chapter } = this; return !game.trip && !game.travelling && !game.scare && !chapter.over && !game.quest.dead; }

  // Alle apene som er her: deg, og vennene over nett.
  get apes() { return [this.game.head, ...this.chapter.net.pals.map((p) => p.guest?.head).filter(Boolean)]; }

  // --- Det nettsiden får ---

  get map() {
    const { bane } = this;
    const used = [...bane.floor.keys()].filter((i) => bane.floor[i]);
    const [xs, ys] = [used.map((i) => i % SIZE), used.map((i) => Math.floor(i / SIZE))];
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const rows = (wide, high, f) => Array.from({ length: wide * high }, (_, i) => f(x0 + (i % wide), y0 + Math.floor(i / wide))).join('');
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const kept = bane.sealed; // portene som er nede akkurat nå, står i meldingen om hvordan det er
    const shut = new Set([...kept?.values() ?? []].map((e) => e.join()));
    const edge = (v) => (x, y) => (shut.has([v, x, y].join()) ? 0 : bane.edge(v, x, y));
    return {
      g: this.ground, e: this.floor, x0, y0, w, h, u: [bane.exit.x, bane.exit.y],
      f: rows(w, h, (x, y) => (bane.floorAt(x, y) ? 1 + bane.cornerAt(x, y) : 0)), // 0 er tomt, 1 er gulv, og 2 til 5 mangler et hjørne
      v: rows(w + 1, h, edge(true)), o: rows(w, h + 1, edge(false)),
    };
  }

  get state() {
    const { chapter, game, gates } = this;
    const at = ({ x, z }) => [short(x), short(z)];
    const turn = Math.atan2(game.forward.x, game.forward.z);
    return {
      g: this.ground, l: this.live ? 1 : 0, q: chapter.late ? 1 : 0, d: chapter.dark ? 1 : 0, e: this.floor, t: Math.ceil(chapter.run.left), n: chapter.score, h: game.quest.lives, i: this.gifted ? 1 : 0, u: this.show.tech, b: Object.fromEntries(Object.entries(this.acts).map(([k, a]) => [k, a.cost])),
      p: this.apes.map((a, i) => (i ? at(a) : [...at(a), short(turn)])),
      m: game.monsters.filter((m) => m.root.visible && !(m.sunk > 0.6) && m.away <= 0).map((m) => [...at(m.hunter), m.hunter.state === 'jager' ? 1 : 0]),
      r: gates.filter((g) => ['faller', 'nede'].includes(g.state)).map((g) => [g.edge[0] ? 1 : 0, g.edge[1], g.edge[2], g.state === 'nede' ? 1 : 0, g.state === 'nede' ? Math.ceil(GATE.stays - g.time) : 0]),
      s: this.sends.map((s) => at(s)),
    };
  }

  // --- Går det an? Svarer med det som skal gjøres, eller hvorfor ikke ---

  plan(k, x, z) {
    const { chapter, game } = this;
    if (!this.live) return 'Not right now';
    if (k === 'jubel') return {};
    if (Object.hasOwn(TREE, k)) return { u: { ...this.show.tech, [k]: this.show.tech[k] + 1 } };
    if (chapter.late && k !== 'tid') return 'Time is up. Let them run';
    if (['port', 'monster', 'lys'].includes(k) && this.age < PEACE) return 'Give them a head start';
    if (k === 'tid') return chapter.late ? 'Too late' : {};
    if (k === 'lys') return chapter.dark ? 'It is dark already' : game.monsters.some((m) => m.hunter.state === 'jager') ? 'Not while they are being chased' : {};
    if (k === 'liv') {
      if (this.gifted) return 'One extra life on each floor';
      if (game.quest.lives >= LIVES) return 'They have enough lives';
      const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
      return this.reached(...c) ? { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL } : 'They cannot get there';
    }
    if (k === 'monster') {
      if (!this.bane.isInside(x, z)) return 'Tap on the floor';
      if (!this.reached(Math.floor(x / CELL), Math.floor(z / CELL))) return 'They cannot get in there';
      if (this.apes.some((a) => Math.hypot(a.x - x, a.z - z) < SEND.near)) return 'Too close to the ape';
      return this.idle(x, z).length ? { x: short(x), z: short(z) } : 'They are all busy';
    }
    if (k === 'port') {
      if (this.gates.every((g) => g.state !== 'fri')) return 'Two gates at a time';
      const edge = this.doorway(x, z);
      if (!edge) return 'Tap an opening between two walls';
      if (this.crowded(edge, GATE.near)) return 'Too close to someone';
      return this.leavesWay(edge) ? { r: [edge[0] ? 1 : 0, edge[1], edge[2]] } : 'That would trap them';
    }
    return 'Not here';
  }

  // Åpningen nærmest der det ble trykket. Den må ha vegg i begge ender, ellers går man bare rundt.
  doorway(x, z) {
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const near = [];
    for (let y = j - 1; y <= j + 2; y++) for (let a = i - 1; a <= i + 2; a++) for (const v of [true, false]) {
      const m = middle([v, a, y]);
      const far = Math.hypot(m.x - x, m.z - z);
      if (far < 1.7 && this.opening(v, a, y)) near.push({ edge: [v, a, y], far });
    }
    return near.sort((a, b) => a.far - b.far)[0]?.edge ?? null;
  }

  opening(v, x, y) {
    const { bane } = this;
    const [dx, dy] = v ? [1, 0] : [0, 1];
    if (bane.edge(v, x, y) || !bane.floorAt(x, y) || !bane.floorAt(x - dx, y - dy) || bane.cornerAt(x, y) || bane.cornerAt(x - dx, y - dy)) return false;
    // En strek møter seks andre, tre i hver ende.
    const end = (s) => (v ? [[true, x, y + (s ? 1 : -1)], [false, x, y + s], [false, x - 1, y + s]] : [[false, x + (s ? 1 : -1), y], [true, x + s, y], [true, x + s, y - 1]]).some((e) => bane.edge(...e) > 0);
    return end(0) && end(1) && !(bane.furniture?.touches(middle([v, x, y]).x, 0.6, middle([v, x, y]).z, 0.25));
  }

  // Står noen for nær? Gjelder både apene og monstrene.
  crowded(edge, room) {
    const [v] = edge;
    const at = middle(edge);
    // Porten er to meter bred, så det er avstanden til hele streken som teller.
    const far = ({ x, z }) => { const [along, off] = v ? [z - at.z, x - at.x] : [x - at.x, z - at.z]; return Math.hypot(Math.max(0, Math.abs(along) - CELL / 2), off); };
    return [...this.apes, ...this.game.monsters.filter((m) => m.root.visible && m.away <= 0).map((m) => m.hunter)].some((a) => far(a) < room);
  }

  steps() { return stepsFrom(this.bane, this.bane.exit); }

  reached(x, y) { return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.steps()[cellIndex(x, y)] >= 0; }

  // Kommer alle apene seg fortsatt til portalen når denne også er nede? Andre porter som er på vei ned, regnes med.
  leavesWay(edge) {
    const { bane } = this;
    const more = [edge, ...this.gates.filter((g) => g.state === 'faller').map((g) => g.edge)].filter((e) => !bane.edge(...e));
    for (const e of more) bane.seal(...e, true);
    const steps = this.steps();
    const free = this.apes.every((a) => footing(bane, steps, a));
    for (const e of more) bane.seal(...e, false);
    return free;
  }

  // Monstrene som ikke gjør noe spesielt, de nærmeste først.
  idle(x, z) {
    const far = (h) => Math.hypot(h.x - x, h.z - z);
    return this.game.monsters.filter((m) => !m.prey && m.root.visible && !m.sunk && m.away <= 0 && m.hunter.state === 'lusker' && m.hunter.stun <= 0).sort((a, b) => far(a.hunter) - far(b.hunter));
  }

  // --- Det som skjer, likt hos alle på laget ---

  does(k, d) {
    const { chapter, game, bane } = this;
    if (k === 'port' && Array.isArray(d.r)) {
      const [v, x, y] = d.r.map((n) => number(n, 0, SIZE));
      this.gates.find((g) => g.state === 'fri')?.drop([v === 1, x, y]);
      return;
    }
    if (k === 'monster') {
      const [x, z] = [number(d.x, 0, SIZE * CELL), number(d.z, 0, SIZE * CELL)];
      this.sends.push({ x, z, left: SEND.lasts });
      // Det nærmeste monsteret går dit. Med venner er det den som har monsteret, som sender det.
      const [m] = this.idle(x, z);
      if (!m || (chapter.net.company && !chapter.net.twins[game.monsters.indexOf(m)]?.mine)) return;
      const goal = m.hunter.near({ x, z }, 0, 1);
      if (!goal) return;
      Object.assign(m.hunter, { goal, wait: 0, tired: 0, bored: 0 });
      m.voice?.once?.('uhyre', 0.5, undefined, 0.9);
      return;
    }
    if (k === 'lys') { bane.blackout = chapter.here; return; } // resten gjør outage() i uendelig.js, og det venter til ingen er jaget
    if (k === 'tid') {
      if (!chapter.net.follows && chapter.run.left > 0) chapter.run.left += MORE;
      chapter.net.stated = 0;
      game.sound?.once('bit');
      game.say(`+${MORE} seconds from the TV boss!`, 2.5);
      return;
    }
    if (k === 'liv') {
      this.gifted = true;
      game.quest.addItem('liv', new THREE.Vector3(number(d.x, 0, SIZE * CELL), 0.55, number(d.z, 0, SIZE * CELL)));
      game.sound?.once('ping');
      game.say('The TV boss dropped\nan extra life!', 3);
      return;
    }
    if (Object.hasOwn(TREE, k)) {
      this.show.learn(d.u);
      this.grow();
      const [m] = this.idle(game.head.x, game.head.z);
      m?.voice?.once?.('uhyre', 0.6, undefined, 0.75);
      game.say(k === 'fart' ? 'The monsters got faster!' : 'The monsters can hear\nand see you better!', 3);
      return;
    }
    if (k === 'jubel') this.cheer();
  }

  // Svakt, og et stykke unna, som om det kommer fra bak veggene.
  cheer() { const { head } = this.game; this.game.sound?.from('jubel', [head.x + 3, 2.6, head.z + 3], { level: 0.4, reach: 6 }); }

  // Stenger streken for alle, og sier fra til monstrene, som har regnet ut veiene på forhånd.
  seal(gate, on) {
    const [v, x, y] = gate.edge;
    this.bane.seal(v, x, y, on);
    const [dx, dy] = v ? [1, 0] : [0, 1];
    const pair = [[cellIndex(x, y), SIDES.findIndex(([a, b]) => a === -dx && b === -dy)], [cellIndex(x - dx, y - dy), SIDES.findIndex(([a, b]) => a === dx && b === dy)]];
    if (on) gate.kept = new Map();
    for (const { hunter } of this.game.monsters) {
      if (on) gate.kept.set(hunter, pair.map(([i, s]) => hunter.ways[i] & (1 << s)));
      pair.forEach(([i, s], n) => { if (on) hunter.ways[i] &= ~(1 << s); else hunter.ways[i] |= gate.kept.get(hunter)?.[n] ?? 0; });
      hunter.map = null;
    }
    this.chapter.steps = null; // så avstanden til portalen regnes på nytt
  }

  update(delta) {
    if (this.live) this.age += delta;
    if (!this.chapter.late) this.grow(); // når tiden er ute, løper de så fort de kan uansett
    for (const g of this.gates) g.update(delta);
    for (const s of this.sends) s.left -= delta;
    this.sends = this.sends.filter((s) => s.left > 0);
  }

  dispose() {
    this.shrink();
    for (const g of this.gates) g.dispose();
    this.group.removeFromParent();
  }
}
