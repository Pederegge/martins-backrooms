// Det TV-sjefen kan gjøre i Endless halls: lage trøbbel med porter, monstre og mørke, utvikle monstrene, og hjelpe med tid, liv, utstyr og venner. Se tvsjef.js.
// Hva som er åpent, og hvor fort budsjettet fylles, kommer av seertallet. Se seertall.js.
// Verten bruker plan() til å se om det går, og så gjør alle på laget det samme med does(). Det kommer aldri flere monstre enn banen er målt med.
import * as THREE from 'three';
import { CELL, HEIGHT, SIZE, cellIndex } from './bane.js';
import { number, short } from './fellesskap.js';
import * as look from './flater.js';
import { NEXT, OPENS, Ratings } from './seertall.js';
import { STRAINS, power } from './studioting.js';
import { footing, stepsFrom } from './steder.js';

const GATE = { most: 2, falls: 1.6, rises: 0.9, near: 1.9, room: 0.75 }; // hvor mange, sekunder ned og opp, og så nær kan ingen stå når den begynner, og mens den faller
const SEND = { near: 5, lasts: 14 };  // så nær deg kan de ikke sendes, i meter, og så lenge vises målet på nettsiden
const PEACE = 7;                      // sekunder du får i fred på en ny etasje
// Det første av tech-treet: to greiner med to trinn hver. Tallene ganges med det monstrene har fra før, se CHOICES i jeger.js.
const TREE = {
  fart: [{ cost: 45, more: { chase: 1.08, walk: 1.15 } }, { cost: 75, more: { chase: 1.16, walk: 1.3 } }],
  sans: [{ cost: 45, more: { sight: 1.2, hearing: 1.3, memory: 1.25 } }, { cost: 75, more: { sight: 1.4, hearing: 1.6, memory: 1.5 } }],
};
const PLATE = { near: 3.5, hits: 0.75, arms: 1.5 }; // alarmplaten: så nær en ape kan den ikke legges, så nær må man gå, og sekunder før den virker
const PEEL = { hits: 0.7, most: 3 };   // bananskallet
const NOISES = ['banking', 'hvisking', 'knirk', 'metall'];
const CHANGE = 7;                     // så langt unna apene må et monster være for å bli til noe annet, i meter
const WORSE = { liten: 'kryper', vanlig: 'stor', kryper: 'sag', sag: 'hornet', stor: 'hornet', hornet: 'kjempe' }; // det de blir til. Bare slag som alt er på etasjene i lett.js
// Det som ikke må utvikles, og det TV-sjefen får prøve når seertallet er høyt nok.
const ACTS = {
  port: { cost: 25, wait: 3 }, lys: { cost: 30, wait: 25 }, alarm: { cost: 20, wait: 8 }, lyd: { cost: 12, wait: 9 }, monster: { cost: 30, wait: 9 }, mutant: { cost: 60, wait: 20 }, fart: null, sans: null,
  tid: { cost: 25, wait: 12 }, liv: { cost: 55, wait: 20 }, skall: { cost: 25, wait: 8 }, roer: { cost: 40, wait: 20 }, venn: { cost: 40, wait: 20 }, reklame: { cost: 0, wait: 45 }, jubel: { cost: 0, wait: 6 },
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

  drop([vertical, x, y], stays) {
    this.stays = stays;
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
    } else if (this.state === 'nede' && this.time > (this.stays ?? 11)) this.lift();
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

// Alarmplaten: en rund plate av stål med en rød lampe i midten. Den er lav, så ingen snubler i den.
let round = null;
function plate() {
  round ??= [look.join([new THREE.CylinderGeometry(0.5, 0.56, 0.05, 28).translate(0, 0.025, 0), new THREE.TorusGeometry(0.41, 0.028, 8, 28).rotateX(Math.PI / 2).translate(0, 0.055, 0)]), look.join([new THREE.CylinderGeometry(0.24, 0.27, 0.05, 24).translate(0, 0.055, 0), ...[0, 1, 2, 3].map((i) => box(0.05, 0.02, 0.13, 0, 0.055, 0.33).rotateY((i * Math.PI) / 2))])];
  const root = new THREE.Group();
  root.add(new THREE.Mesh(round[0], look.prop('#4a4f4d', { shine: 0.7 })), new THREE.Mesh(round[1], look.prop('#ff2d18', { glow: 0.6 })));
  return root;
}

// Bananskallet: fire fliker rundt en stump.
let skin = null;
function peel(light) {
  skin ??= [look.join([0, 1, 2, 3].map((i) => new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.34, 0.2, 1.15).translate(0, 0.012, 0.17).rotateY((i * Math.PI) / 2 + 0.3))), new THREE.CylinderGeometry(0.018, 0.035, 0.12, 8).translate(0, 0.08, 0)];
  const root = new THREE.Group();
  root.add(new THREE.Mesh(skin[0], look.prop('#f2c21a', { shine: 0.35, light })), new THREE.Mesh(skin[1], look.prop('#6d4a14', { shine: 0.2, light })));
  return root;
}

const middle = ([vertical, x, y]) => (vertical ? { x: x * CELL, z: (y + 0.5) * CELL } : { x: (x + 0.5) * CELL, z: y * CELL });

export class Studio {
  constructor(show, chapter) {
    const { game } = show;
    Object.assign(this, { show, chapter, game, bane: chapter.bane, age: 0, gifts: 0, sends: [], plates: [], peels: [], later: [], floor: chapter.floor });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.gates = Array.from({ length: GATE.most }, () => new Gate(this));
    game.cold = true;
    const kit = this.kit;
    show.ratings ??= new Ratings({ first: power(kit, 'fans', 'first'), owns: Object.keys(OPENS).filter((k) => kit[k] > 0) });
    // Monstrene husker det de har lært, også på neste etasje. Det de er blitt til, er borte da.
    this.raised = game.monsters.map(({ hunter }) => ({ hunter, was: {}, now: {} }));
    this.grow();
  }

  get kit() { return this.show.kit ?? {}; }

  // Hvor mange som må se på før dette er åpent. 0 er at det alt er det.
  locked(k) {
    const { ratings, tech } = this.show;
    if (!ratings.has(k)) return OPENS[k];
    return Object.hasOwn(TREE, k) && tech[k] > 0 && !power(this.kit, k, 'from') && ratings.best < NEXT ? NEXT : 0;
  }

  // Det som går an nå, og hva det koster.
  get acts() {
    const { tech } = this.show;
    const { kit } = this;
    const own = { port: ['cost'], lys: ['wait'], lyd: ['cost'], monster: ['wait'], mutant: ['cost'], liv: ['cost'], venn: ['cost'] }; // det som blir billigere eller fortere klart
    const price = (k) => (ACTS[k] ? { ...ACTS[k], ...Object.fromEntries((own[k] ?? []).map((what) => [what, power(kit, k, what)])) } : TREE[k][tech[k]] && { cost: Math.round(TREE[k][tech[k]].cost * power(kit, k, 'cost')), wait: 2 });
    return Object.fromEntries(Object.keys(ACTS).map((k) => [k, price(k)]).filter(([k, act]) => act && !this.locked(k)));
  }

  // Det som er låst, og seertallet som åpner det. Er det ferdig utviklet, står det 0.
  get shut() { const { acts } = this; return Object.fromEntries(Object.keys(ACTS).filter((k) => !acts[k]).map((k) => [k, this.locked(k)])); }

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
      g: this.ground, l: this.live ? 1 : 0, q: chapter.late ? 1 : 0, d: chapter.dark ? 1 : 0, e: this.floor, t: Math.ceil(chapter.run.left), n: chapter.score, h: game.quest.lives, i: this.gifts, j: [...this.plates.map((o) => [short(o.x), short(o.z), 0]), ...this.peels.map((o) => [short(o.x), short(o.z), 1])], u: this.show.tech, b: Object.fromEntries(Object.entries(this.acts).map(([k, a]) => [k, a.cost])), o: this.shut, ...this.show.ratings.news,
      p: this.apes.map((a, i) => (i ? at(a) : [...at(a), short(turn)])),
      m: game.monsters.filter((m) => m.root.visible && !(m.sunk > 0.6) && m.away <= 0).map((m) => [...at(m.hunter), m.hunter.state === 'jager' ? 1 : 0, m.strain ?? 0]),
      r: gates.filter((g) => ['faller', 'nede'].includes(g.state)).map((g) => [g.edge[0] ? 1 : 0, g.edge[1], g.edge[2], g.state === 'nede' ? 1 : 0, g.state === 'nede' ? Math.ceil(g.stays - g.time) : 0]),
      s: this.sends.map((s) => at(s)),
    };
  }

  // --- Går det an? Svarer med det som skal gjøres, eller hvorfor ikke ---

  plan(k, x, z, strain = null) {
    const { chapter, game } = this;
    if (!this.live) return 'Not right now';
    if (k === 'jubel') return {};
    if (k === 'reklame') return chapter.late ? 'Not in the finale' : this.awake.length ? { l: power(this.kit, k, 'lasts') } : 'The monsters are resting already';
    if (Object.hasOwn(TREE, k)) return { u: { ...this.show.tech, [k]: this.show.tech[k] + 1 } };
    if (chapter.late && k !== 'tid') return 'Time is up. Let them run';
    if (['port', 'monster', 'lys', 'mutant', 'alarm'].includes(k) && this.age < PEACE) return 'Give them a head start';
    if (k === 'tid') return chapter.late ? 'Too late' : { l: power(this.kit, k, 'more') };
    if (k === 'lys') return chapter.dark ? 'It is dark already' : game.monsters.some((m) => m.hunter.state === 'jager') ? 'Not while they are being chased' : { l: power(this.kit, k, 'lasts') };
    if (k === 'mutant') {
      const far = (m) => Math.min(...this.apes.map((a) => Math.hypot(a.x - m.hunter.x, a.z - m.hunter.z)));
      const able = game.monsters.filter((m) => !m.prey?.mate && m.root.visible && !m.sunk && m.away <= 0 && m.hunter.state === 'lusker' && (strain ? m.strain !== strain && m.kind.health < 9 : WORSE[m.name]));
      if (!able.length) return 'They cannot get any worse right now';
      const [m] = able.filter((o) => far(o) > CHANGE).sort((a, b) => far(a) - far(b));
      return m ? { i: game.monsters.indexOf(m), ...(strain ? { s: strain } : { m: WORSE[m.name] }), x: short(m.hunter.x), z: short(m.hunter.z) } : 'Too close to the ape';
    }
    if (k === 'venn') {
      if (chapter.net.company) return 'Their friends are here already';
      if (!chapter.pals.bots.some((b) => b.state === 'ute')) return 'Nobody is out yet';
      return this.nearby() ?? 'No room right now';
    }
    if (k === 'roer') {
      if (chapter.pipe.owned || chapter.pipe.lying.some((r) => r.visible)) return 'There is a pipe here already';
      const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
      return this.reached(...c) ? { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL, h: power(this.kit, k, 'hits') } : 'They cannot get there';
    }
    if (k === 'alarm' || k === 'skall') return this.lays(k, x, z);
    if (k === 'lyd') return this.bane.isInside(x, z) ? { x: short(x), z: short(z), i: Math.floor(Math.random() * NOISES.length), l: power(this.kit, k, 'sounds') } : 'Tap on the floor';
    if (k === 'liv') {
      const most = power(this.kit, k, 'floor');
      if (this.gifts >= most) return most > 1 ? 'Two extra lives on each floor' : 'One extra life on each floor';
      if (game.quest.items.some((i) => i.kind === 'liv' && !i.taken && i.gift)) return 'They have not found the last one yet';
      if (game.quest.lives >= LIVES) return 'They have enough lives';
      const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
      return this.reached(...c) ? { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL } : 'They cannot get there';
    }
    if (k === 'monster') {
      if (!this.bane.isInside(x, z)) return 'Tap on the floor';
      if (!this.reached(Math.floor(x / CELL), Math.floor(z / CELL))) return 'They cannot get in there';
      if (this.apes.some((a) => Math.hypot(a.x - x, a.z - z) < SEND.near)) return 'Too close to the ape';
      return this.idle(x, z).length ? { x: short(x), z: short(z), l: power(this.kit, k, 'many') } : 'They are all busy';
    }
    if (k === 'port') {
      if (this.gates.every((g) => g.state !== 'fri')) return 'Two gates at a time';
      const edge = this.doorway(x, z);
      if (!edge) return 'Tap an opening between two walls';
      if (this.crowded(edge, GATE.near)) return 'Too close to someone';
      return this.leavesWay(edge) ? { r: [edge[0] ? 1 : 0, edge[1], edge[2]], l: power(this.kit, k, 'stays') } : 'That would trap them';
    }
    return 'Not here';
  }

  // En alarmplate eller et bananskall midt i en rute de kan komme til.
  lays(k, x, z) {
    const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const at = { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL };
    const [list, near] = k === 'alarm' ? [this.plates, PLATE.near] : [this.peels, 1.2];
    const most = power(this.kit, k, 'most');
    if (list.length >= most) return most > 1 ? `Only ${most} at a time` : 'One at a time';
    if (!this.reached(...c) || this.bane.waterAt?.(...c)) return 'They cannot get there';
    if ([...this.plates, ...this.peels].some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 0.5)) return 'There is something there already';
    if (this.apes.some((a) => Math.hypot(a.x - at.x, a.z - at.z) < near)) return 'Too close to the ape';
    return { ...at, l: k === 'alarm' ? power(this.kit, k, 'calls') : power(this.kit, k, 'stun') };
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

  // Monstrene som er oppe.
  get awake() { return this.game.monsters.filter((m) => m.root.visible && !m.sunk && m.away <= 0); }

  // Et sted en venn kan komme inn: nær apen, men ikke rett foran nesa.
  nearby() {
    const { bane, game: { head } } = this;
    const steps = stepsFrom(bane, { x: Math.floor(head.x / CELL), y: Math.floor(head.z / CELL) });
    const [c] = bane.inside.filter(({ x, y }) => steps[cellIndex(x, y)] > 1 && steps[cellIndex(x, y)] < 6).map(({ x, y }) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL }))
      .filter((o) => this.awake.every((m) => Math.hypot(m.hunter.x - o.x, m.hunter.z - o.z) > 3)).sort((a, b) => Math.hypot(a.x - head.x, a.z - head.z) - Math.hypot(b.x - head.x, b.z - head.z));
    return c ?? null;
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
      this.gates.find((g) => g.state === 'fri')?.drop([v === 1, x, y], number(d.l, 5, 30, 11));
      return;
    }
    if (k === 'monster') {
      const [x, z] = [number(d.x, 0, SIZE * CELL), number(d.z, 0, SIZE * CELL)];
      this.sends.push({ x, z, left: SEND.lasts });
      this.call(x, z, Math.round(number(d.l, 1, 2, 1)));
      return;
    }
    if (k === 'mutant') {
      const m = game.monsters[Math.round(number(d.i, 0, 99))];
      // Med venner er det den som har monsteret, som gjør det, og så følger de andre etter. Se kampnett.js.
      if (m && Object.hasOwn(STRAINS, d.s ?? '')) { this.breed(m, d.s); return; }
      if (!m || !Object.values(WORSE).includes(d.m)) return;
      chapter.learnNow(d.m).then(() => {
        if (this.gone || !m.figures[d.m] || (chapter.net.company && !chapter.net.twins[d.i]?.mine)) return;
        m.become(d.m);
        this.grow();
        m.voice?.once?.('uhyre', 0.9, undefined, 0.6);
      });
      return;
    }
    if (k === 'roer') {
      chapter.pipe.tough = Math.round(number(d.h, 1, 9, 3));
      chapter.pipe.lay(new THREE.Vector3(number(d.x, 0, SIZE * CELL), 0, number(d.z, 0, SIZE * CELL)));
      game.sound?.from('metall', [d.x, 0.4, d.z], { level: 0.7, reach: 8 });
      game.say('The TV boss dropped\nan iron pipe!', 3);
      return;
    }
    if (k === 'venn') { chapter.pals.rally({ x: number(d.x, 0, SIZE * CELL), z: number(d.z, 0, SIZE * CELL) }); return; }
    if (k === 'reklame') {
      const lasts = number(d.l, 3, 10, 6);
      this.adverts = lasts;
      for (const m of this.awake) if (!m.twin) m.hunter.stun = Math.max(m.hunter.stun, lasts);
      game.sound?.once('ping');
      game.say('AD BREAK!\nThe monsters have to wait.', 3);
      return;
    }
    if (k === 'lys') { chapter.gloomy = number(d.l, 3, 15, 7); bane.blackout = chapter.here; return; } // resten gjør outage() i uendelig.js, og det venter til ingen er jaget
    if (k === 'tid') {
      const more = Math.round(number(d.l, 5, 30, 10));
      if (!chapter.net.follows && chapter.run.left > 0) chapter.run.left += more;
      chapter.net.stated = 0;
      game.sound?.once('bit');
      game.say(`+${more} seconds from the TV boss!`, 2.5);
      return;
    }
    if (k === 'liv') {
      this.gifts++;
      game.quest.addItem('liv', new THREE.Vector3(number(d.x, 0, SIZE * CELL), 0.55, number(d.z, 0, SIZE * CELL)));
      game.quest.items.at(-1).gift = true;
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
    if (k === 'jubel') { this.cheer(this.kit.jubel); return; }
    if (k === 'alarm' || k === 'skall') { this.put(k, number(d.x, 0, SIZE * CELL), number(d.z, 0, SIZE * CELL), number(d.l, 1, 9, 1)); return; }
    if (k === 'lyd') { this.haunt(number(d.x, 0, SIZE * CELL), number(d.z, 0, SIZE * CELL), NOISES[Math.round(number(d.i, 0, NOISES.length - 1))], Math.round(number(d.l, 1, 5, 1))); return; }
    if (k === 'utlost') this.sprung(d);
  }

  // De nærmeste monstrene går dit. Med venner er det den som har monsteret, som sender det.
  call(x, z, many) {
    const { chapter, game } = this;
    for (const m of this.idle(x, z).slice(0, many)) {
      if (chapter.net.company && !chapter.net.twins[game.monsters.indexOf(m)]?.mine) continue;
      const goal = m.hunter.near({ x, z }, 0, 1);
      if (!goal) continue;
      Object.assign(m.hunter, { goal, wait: 0, tired: 0, bored: 0 });
      m.voice?.once?.('uhyre', 0.5, undefined, 0.9);
    }
  }

  // --- Mutasjonene ---

  breed(m, strain) {
    Object.assign(m, { strain, bred: null });
    this.shapes(m);
    this.game.spark?.(new THREE.Vector3(m.hunter.x, 1.1, m.hunter.z), 16);
    m.voice?.once?.('uhyre', 0.9, undefined, STRAINS[strain].pitch);
  }

  // Legger mutasjonen oppå det monsteret er nå. Blir det noe annet, må det gjøres igjen.
  shapes(m) {
    const how = STRAINS[m.strain];
    if (!how || m.bred === m.kind) return;
    const { size, pitch } = m.kind;
    m.bred = m.kind = { ...m.kind, size: Math.max(size, Math.min(how.most, size * how.size)), choices: { ...m.kind.choices, reach: (m.kind.choices.reach ?? 0.9) * (how.more.reach ?? 1) } };
    if (how.size < 1) m.kind.size = size * how.size;
    m.kind.pitch = m.voice.pitch = pitch * how.pitch;
    m.aura = how.aura;
    m.harden(m.danger);
    m.shape();
  }

  // --- Alarmplaten, bananskallet og lydene ---

  put(k, x, z, much) {
    const { game } = this;
    const l = game.world.light.at(x, 0.3, z, 0, 0, 0);
    const root = k === 'alarm' ? plate() : peel([0, 1, 2].map((c) => 0.25 + 0.9 * (l[c] + l[3 + c] + l[6 + c])));
    root.position.set(x, this.bane.groundAt?.(x, z) ?? 0, z);
    this.group.add(root);
    (k === 'alarm' ? this.plates : this.peels).push({ x, z, much, root, age: 0 });
    game.sound?.from(k === 'alarm' ? 'metall' : 'bit', [x, 0.2, z], { level: 0.4, reach: 5 });
  }

  // Nettsiden viser også det spilleren ser. Der settes alt slik det er i brillene.
  get laid() { return [...this.plates.map((o) => [0, short(o.x), short(o.z)]), ...this.peels.map((o) => [1, short(o.x), short(o.z)])]; }
  copies(laid, strains) {
    for (const [t, list, k] of [[0, this.plates, 'alarm'], [1, this.peels, 'skall']]) {
      const there = laid.filter((o) => o[0] === t);
      for (const o of [...list]) if (!there.some(([, x, z]) => Math.hypot(o.x - x, o.z - z) < 0.3)) this.take(list, o);
      for (const [, x, z] of there) if (!list.some((o) => Math.hypot(o.x - x, o.z - z) < 0.3)) this.put(k, x, z, 1);
    }
    this.game.monsters.forEach((m, i) => { if (strains[i] && m.strain !== strains[i]) this.breed(m, strains[i]); });
  }

  take(list, o) { o.root.removeFromParent(); for (const m of o.root.children) m.material.dispose(); list.splice(list.indexOf(o), 1); }

  // Bare hos verten: har noen gått på noe?
  trod() {
    const plate = this.plates.find((o) => o.age > PLATE.arms && this.apes.some((a) => Math.hypot(a.x - o.x, a.z - o.z) < PLATE.hits));
    if (plate) return { t: 0, x: plate.x, z: plate.z };
    for (const o of this.peels) {
      const m = this.awake.find((b) => b.hunter.stun <= 0 && b.hunter.speed > 0.2 && Math.hypot(b.hunter.x - o.x, b.hunter.z - o.z) < PEEL.hits * Math.max(1, b.kind.size));
      if (m) return { t: 1, x: o.x, z: o.z, i: this.game.monsters.indexOf(m) };
    }
    return null;
  }

  sprung(d) {
    const { game } = this;
    const list = d.t === 1 ? this.peels : this.plates;
    const o = list.find((p) => Math.hypot(p.x - d.x, p.z - d.z) < 0.3);
    if (!o) return;
    this.take(list, o);
    if (d.t === 1) {
      const m = game.monsters[Math.round(number(d.i, 0, 99))];
      if (m) { m.hunter.stun = Math.max(m.hunter.stun, o.much); m.shaking = true; }
      game.sound?.from('kroppsfall', [o.x, 0.4, o.z], { level: 1.1, rate: 0.9, reach: 7 });
      game.spark?.(new THREE.Vector3(o.x, 0.5, o.z), 14);
      return;
    }
    game.sound?.from('alarm', [o.x, 1, o.z], { level: 0.6, reach: 8 });
    if (Math.hypot(game.head.x - o.x, game.head.z - o.z) < 2) { game.shudder?.(0.5, 160); game.say('An alarm!\nSomething heard that.', 2.5); }
    this.call(o.x, o.z, Math.round(o.much));
  }

  // Lyder fra et sted. Er det flere, kommer de nærmere apen, ett og ett skritt, men aldri helt bort.
  haunt(x, z, name, many) {
    const { head } = this.game;
    const far = Math.hypot(head.x - x, head.z - z);
    for (let i = 0; i < many; i++) {
      const k = many > 1 ? Math.min(i / (many - 1), Math.max(0, 1 - 2.5 / Math.max(2.5, far))) : 0;
      this.later.push({ left: i * 0.8, x: x + (head.x - x) * k, z: z + (head.z - z) * k, name: many > 1 && i ? 'skritt' : name });
    }
  }


  // Svakt, og et stykke unna, som om det kommer fra bak veggene.
  cheer(size = 1) { const { head } = this.game; this.game.sound?.from('jubel', [head.x + 3, 2.6, head.z + 3], { level: 0.3 + 0.12 * Math.min(3, size), reach: 6 }); }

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

  // Det seertallet regnes ut av.
  get sight() {
    const { game, chapter } = this;
    const { run } = chapter;
    return {
      live: this.live, ads: this.adverts > 0, lives: game.quest.lives, left: run.left, late: chapter.late, dark: chapter.dark, fruit: run.fruit, time: run.time, floor: this.floor, over: chapter.over, apes: this.apes,
      foes: this.awake.map((m) => ({ id: game.monsters.indexOf(m), x: m.hunter.x, z: m.hunter.z, hunts: m.hunter.state === 'jager' && !m.prey?.mate && m.hunter.stun <= 0, hurt: m.hunter.stun > 0 && !(this.adverts > 0), pay: STRAINS[m.strain]?.pay ?? 1 })),
    };
  }

  // Bare hos verten. TV-sjefen gjorde noe, og seerne mener noe om det.
  judged(k) {
    const { game, chapter, show } = this;
    show.ratings.did(k, { lives: game.quest.lives, left: chapter.run.left, chased: this.sight.foes.some((f) => f.hunts), loud: power(this.kit, 'jubel', 'loud') });
    if (k === 'reklame') show.reward(power(this.kit, k, 'pays'));
  }

  update(delta) {
    this.adverts = Math.max(0, (this.adverts ?? 0) - delta);
    if (this.live) this.age += delta;
    if (!this.chapter.late) this.grow(); // når tiden er ute, løper de så fort de kan uansett
    for (const g of this.gates) g.update(delta);
    for (const m of this.game.monsters) if (m.strain) this.shapes(m);
    for (const o of [...this.plates, ...this.peels]) o.age += delta;
    for (const { root, age } of this.plates) root.children[1].material.uniforms.uGlow.value = 0.35 + 0.35 * Math.sin(age * 5);
    for (const o of this.later) if ((o.left -= delta) <= 0) this.game.sound?.from(o.name, [o.x, 1, o.z], { level: 0.8, reach: 7 });
    this.later = this.later.filter((o) => o.left > 0);
    for (const s of this.sends) s.left -= delta;
    this.sends = this.sends.filter((s) => s.left > 0);
  }

  dispose() {
    this.gone = true;
    this.shrink();
    for (const g of this.gates) g.dispose();
    for (const list of [this.plates, this.peels]) for (const o of [...list]) this.take(list, o);
    for (const m of this.game.monsters) if (m.strain) { m.strain = m.aura = m.bred = null; m.become(m.name); }
    this.group.removeFromParent();
  }
}
