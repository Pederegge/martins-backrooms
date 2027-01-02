// En bane er kartet Martin tegner. Denne filen vet hvordan den lagres, leses og deles.
// Kartet består av ruter på 2 x 2 meter. Vegger står på strekene mellom rutene.
import { addGates } from './plantegning.js';
import { sameJson } from './samme.js';
import { addSecrets } from './skjult.js';
import { movePortal, sinkPearls } from './steder.js';

export const SIZE = 32;      // antall ruter i hver retning
export const CELL = 2;       // meter per rute
export const HEIGHT = 2.7;   // meter fra gulv til tak
export const LOFT = 3.7;     // og i lobbyen, der det er høyere
export const POOL = 0.38;    // hvor dypt vannet er, i meter
export const DEEP = 1.9;     // dypt vann, der man må svømme
export const SEA = 16;       // havet: her dykker man
export const LID = -0.1;     // undersiden av lokket over vannet
export const HOLE = 9;       // så langt ned ser man i et hull
export const SQUARE = 0;     // vanlig rute
// Skrå ruter mangler ett hjørne. Tallet sier hvilket: 1 oppe til venstre, 2 oppe til høyre, 3 nede til høyre, 4 nede til venstre.
const CLOSED = { west: [1, 4], east: [2, 3], north: [1, 2], south: [3, 4] };

export const STYLES = [
  null,
  { name: 'Gult', colour: '#c9b25c' },
  { name: 'Fliser', colour: '#a9c4c0' },
  { name: 'Betong', colour: '#8b8984' },
  { name: 'Rust', colour: '#8d5637' },
  { name: 'Romskip', colour: '#3f5a55' },
  { name: 'Gress', colour: '#3d5a2c', special: true }, // ute, uten tak
  { name: 'Hus', colour: '#7a5a48', special: true },   // inne i et hus som står ute
  { name: 'Arena', colour: '#b0935f', special: true }, // sand og stein, med tribuner rundt
  { name: 'Lobby', colour: '#7c8688', special: true }, // det trygge rommet der du våkner, med den hemmelige gangen bak speilet
];
export const SHIP = 5;
export const GRASS = 6;
export const HOUSE = 7;
export const SAND = 8;
export const LOBBY = 9;

export const LAMP_COLOURS = {
  varm: { name: 'Varm', rgb: [1, 0.86, 0.56], css: '#ffe0a0' },
  hvit: { name: 'Hvit', rgb: [0.86, 0.95, 1], css: '#e8f4ff' },
  rod: { name: 'Rød', rgb: [1, 0.1, 0.05], css: '#ff4a38' },
  gronn: { name: 'Grønn', rgb: [0.2, 1, 0.3], css: '#5dff7a' },
  bla: { name: 'Blå', rgb: [0.15, 0.35, 1], css: '#5a8cff' },
  lilla: { name: 'Lilla', rgb: [0.62, 0.2, 1], css: '#b56cff' },
  // Matte og svake, til steder som skal være skumle: gamle rør, skitne glass og pærer som holder på å dø.
  syk: { name: 'Matt grønn', rgb: [0.46, 0.6, 0.45], css: '#8fae8c' },
  kald: { name: 'Matt blå', rgb: [0.36, 0.46, 0.58], css: '#7e93ad' },
  rust: { name: 'Matt rust', rgb: [0.64, 0.28, 0.13], css: '#b8744c' },
  sot: { name: 'Matt gul', rgb: [0.5, 0.41, 0.27], css: '#a98a57' },
};
export const LAMP_MODES = { lyser: 'Lyser', flimrer: 'Flimrer', odelagt: 'Ødelagt' };

export const SOUNDS = {
  drypp: 'Drypp', skritt: 'Skritt', metall: 'Metallslag', piping: 'Piping', banking: 'Banking på vegg',
  hvisking: 'Hvisking', knirk: 'Knirk', torden: 'Buldring', pust: 'Pust', summing: 'Summing', vind: 'Vind',
};
export const LOOPING = new Set(['pust', 'summing', 'vind']); // disse går hele tiden
export const MUSIC = { morke: 'Mørke', spilledase: 'Spilledåse', radio: 'Gammel radio', jakt: 'Jakt', romskip: 'Romskip', bum: 'Skjev barnesang', arena: 'Krigstrommer', kor: 'Kor' };
export const FOG_COLOURS = {
  gul: { name: 'Gul', rgb: [0.62, 0.52, 0.27], css: '#b9a35c' },
  gra: { name: 'Grå', rgb: [0.5, 0.53, 0.55], css: '#9aa0a3' },
  gronn: { name: 'Grønn', rgb: [0.25, 0.5, 0.27], css: '#5f9a63' },
  rod: { name: 'Rød', rgb: [0.55, 0.13, 0.1], css: '#a5392f' },
  bla: { name: 'Blå', rgb: [0.17, 0.29, 0.55], css: '#45659f' },
};
export const THINGS = [
  'start', 'lampe', 'ild', 'take', 'lyd', 'musikk', 'portal', 'monster',
  'oyne',   // enda et romvesen som kikker ned på deg
  'base',   // midten av den trygge basen, med kraftfelt rundt og bordet der nøkkelen settes sammen
  'bit',    // en av bitene til nøkkelen
  'evne',   // et minnekort med en evne
  'liv',    // et ekstra liv. På kartene i spillet er det bare av og til der
  'hus',    // taket og fasaden til et hus på bum-kartet
  'pod',    // romjageren
  'sverd',     // sverdet som står i vannet på arenaen
  'sverddel',  // en del som gjør sverdet sterkere
  'tank',      // en tank med noe levende i
  'hologram',
  'speil',     // speilet i lobbyen, på veggen du ser mot når turn er som for start: over ruta, eller til venstre med 3. Man kan gå gjennom det
  'celle',     // en drivstoffcelle til romjageren
  'perle',     // en av perlene på havbunnen
  'bobler',    // en strøm av bobler på havbunnen. Der kan man puste
  'romvesen',  // et sted der et kjempestort romvesen lener seg inn
];

// Kart en portal kan føre til, og hvor de ligger.
export const MAPS = { kjokken: './kjokken.js', takene: './takene.js', maane: './maane.js', duell: './gullape.js', 'martins-kart': './rom/martins-kart.json', romskip: './rom/romskip.json', havet: './rom/havet.json', ruinbyen: './ruinby.js', oya: './oya.js', bum: './rom/bum.json', arena: './rom/arena.json', kopiene: './kopiene.js', gladiator: './gladiator.js', monsteret: './bli-monster.js', uendelig: './uendelig.js', bossjakt: './bossjakt.js', ettliv: './ett-liv.js', sandbox: './sandkasse.js', kokos: './kokos.js', tretopp: './tretopp.js', klosser: './klosser.js', lava: './lava.js', jungel: './villmark.js', krone: './krone.js', overlev: './overlev.js', ting: './statuelek.js' };

export const cellIndex = (x, y) => y * SIZE + x;
const EDGES = SIZE + 1;
export const edgeIndex = (x, y) => y * EDGES + x;

export class Bane {
  constructor() {
    this.name = 'Nytt rom';
    this.floor = new Uint8Array(SIZE * SIZE);   // 0 er tomt, ellers et nummer fra STYLES
    this.water = new Uint8Array(SIZE * SIZE);   // 1 vann, 2 dypt vann, 3 hull
    this.corner = new Uint8Array(SIZE * SIZE);  // hvilket hjørne som er skåret bort
    this.wallV = new Uint8Array(EDGES * EDGES); // vegg på venstre side av ruta: 1 vanlig, 2 hemmelig
    this.wallH = new Uint8Array(EDGES * EDGES); // vegg på oversiden av ruta
    this.things = [];
    this.hills = [];    // bakker ute, i meter: { x, z, h, top, foot, ghost }
    this.fast = null;   // ferdige svar på hva som står hvor, mens man spiller
    this.shield = null; // rutene kraftfeltet beskytter, så lenge det er på
    this.settings = { darkness: 0.5, fog: 0.25, fogColour: 'gul', music: '', surprises: 1, danger: 0.4 };
  }

  floorAt(x, y) {
    return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? 0 : this.floor[cellIndex(x, y)];
  }

  waterAt(x, y) {
    const wet = this.floorAt(x, y) ? this.water[cellIndex(x, y)] : 0;
    return wet === 3 ? 0 : Math.min(wet, 4);
  }

  // Har kartet et hav å dykke i?
  get sea() { return this.water.includes(4) || this.water.includes(5); }

  // Er det luft over vannet her? Under et lokk (5) er det ikke det, og da må man svømme videre.
  airAt(x, y) { return !this.floorAt(x, y) || this.water[cellIndex(x, y)] !== 5; }

  holeAt(x, y) {
    return this.floorAt(x, y) > 0 && this.water[cellIndex(x, y)] === 3;
  }

  // Hvor langt under gulvet er bunnen her?
  depthAt(x, y) {
    return this.holeAt(x, y) ? HOLE : [0, POOL, DEEP, 0, SEA][this.waterAt(x, y)];
  }

  // Det samme på et sted i meter. I det store havet er noen steder mye dypere enn andre, se grop.js.
  deepAt(x, z) {
    const deep = this.depthAt(Math.floor(x / CELL), Math.floor(z / CELL));
    return this.abyss && deep === SEA ? deep + this.abyss.extra(x, z) : deep;
  }

  // Høyden taklampa henger i, målt fra gulvet. Der det er lokk over vannet, henger den under lokket.
  lampAt(x, y) { return this.airAt(x, y) ? HEIGHT : LID; }

  // Hvor høyt ligger bakken her, i meter? Alltid 0 innendørs. Vann og hull regnes ikke med, se depthAt.
  // En spøkelsesbakke ser ut som en bakke, men man går rett gjennom den.
  groundAt(x, z) {
    if (!this.hills.length) return 0;
    let high = 0;
    for (const b of this.hills) {
      if (b.ghost) continue;
      const t = Math.min(1, Math.max(0, (b.foot - Math.hypot(x - b.x, z - b.z)) / (b.foot - b.top)));
      high = Math.max(high, b.h * t * t * (3 - 2 * t));
    }
    return high;
  }

  outdoorsAt(x, y) { return this.floorAt(x, y) === GRASS; }

  // Bare husene og lobbyen har tak. Ellers er det mørkt oppover, og romvesenene ser ned.
  roofAt(x, y) { return [HOUSE, LOBBY].includes(this.floorAt(x, y)); }

  // Høyden på rommet i en rute. Lampene henger like lavt overalt.
  tallAt(x, y) { return this.floorAt(x, y) === LOBBY ? LOFT : HEIGHT; }

  // Hvor høyt er det til taket her?
  ceilingAt(x, z) {
    return this.roofAt(Math.floor(x / CELL), Math.floor(z / CELL)) ? this.groundAt(x, z) + this.tallAt(Math.floor(x / CELL), Math.floor(z / CELL)) : Infinity;
  }

  // Så høyt kan hodet komme. Ellers kunne man klatret opp langs veggene og ut av rommet.
  headroomAt(x, z) { return this.groundAt(x, z) + (this.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL)) ? 6 : this.tallAt(Math.floor(x / CELL), Math.floor(z / CELL))); }

  // Regner ut kantene og portalene én gang. Kalles når man går inn i rommet, og må slippes før kartet tegnes på igjen.
  freeze() {
    this.fast = null;
    const fast = { edges: [new Uint8Array(EDGES * EDGES), new Uint8Array(EDGES * EDGES)], portals: new Uint8Array(SIZE * SIZE) };
    for (let y = 0; y < EDGES; y++) for (let x = 0; x < EDGES; x++) for (const v of [0, 1]) fast.edges[v][edgeIndex(x, y)] = this.edge(Boolean(v), x, y);
    for (const t of this.things) if (t.type === 'portal') fast.portals[cellIndex(t.x, t.y)] = 1;
    this.fast = fast;
    for (const [vertical, x, y] of this.sealed?.values() ?? []) this.seal(vertical, x, y);
  }

  // Gjør en strek til vegg mens du spiller, uten å endre kartet. Uten on er den slik kartet sier igjen.
  seal(vertical, x, y, on = true) {
    const key = `${vertical} ${x} ${y}`;
    if (on) (this.sealed ??= new Map()).set(key, [vertical, x, y]);
    else if (!this.sealed?.delete(key)) return;
    const { fast } = this;
    if (!fast) return;
    this.fast = null; // ellers svarer edge() med det som står der nå
    fast.edges[vertical ? 1 : 0][edgeIndex(x, y)] = on ? 1 : this.edge(vertical, x, y);
    this.fast = fast;
  }

  thaw() { this.fast = null; }

  // Rutene i den trygge basen: hele lobbyen, eller tre ganger tre rundt bordet der det ikke er noen lobby.
  baseCells() {
    const base = this.things.find((t) => t.type === 'base');
    const cells = new Set();
    if (base && this.floorAt(base.x, base.y) === LOBBY) this.floor.forEach((style, i) => { if (style === LOBBY) cells.add(i); });
    else if (base) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) if (this.floorAt(base.x + dx, base.y + dy)) cells.add(cellIndex(base.x + dx, base.y + dy));
    return cells;
  }

  // Er du trygg i denne ruta?
  sheltered(x, y) { return Boolean(this.shield?.has(cellIndex(x, y))); }

  // Ruter monstrene holder seg unna: hull, portaler og basen mens kraftfeltet er på. I dypt vann svømmer de.
  blocked(x, y) {
    if (this.holeAt(x, y) || this.sheltered(x, y)) return true;
    if (this.fast) return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.fast.portals[cellIndex(x, y)] === 1;
    return this.things.some((t) => t.type === 'portal' && t.x === x && t.y === y);
  }

  cornerAt(x, y) {
    return this.floorAt(x, y) ? this.corner[cellIndex(x, y)] : SQUARE;
  }

  // Er det gulv helt inntil denne siden av ruta?
  openAt(x, y, side) {
    return this.floorAt(x, y) > 0 && !CLOSED[side].includes(this.corner[cellIndex(x, y)]);
  }

  // Avstanden fra skråveggen, målt i ei rute med hjørnet corner. Over null er inne i rommet.
  static fromCorner(corner, u, v) {
    if (!corner) return Infinity;
    return [u + v - CELL, v - u, CELL - u - v, u - v][corner - 1] / Math.SQRT2;
  }

  // Står punktet (i meter) inne i et rom?
  isInside(x, z) {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(z / CELL);
    return this.floorAt(cx, cy) > 0 && Bane.fromCorner(this.cornerAt(cx, cy), x - cx * CELL, z - cy * CELL) > 0;
  }

  // Hva står på streken? 0 er åpent, 1 vegg, 2 hemmelig vegg, 3 enden av rommet.
  edge(vertical, x, y) {
    if (this.fast) return x >= 0 && y >= 0 && x < EDGES && y < EDGES ? this.fast.edges[vertical ? 1 : 0][edgeIndex(x, y)] : 0;
    const a = this.openAt(x, y, vertical ? 'west' : 'north');
    const b = vertical ? this.openAt(x - 1, y, 'east') : this.openAt(x, y - 1, 'south');
    // Lukket på begge sider er også en vegg, for eksempel to skrå hjørner rygg mot rygg.
    if (!a && !b) return this.floorAt(x, y) || (vertical ? this.floorAt(x - 1, y) : this.floorAt(x, y - 1)) ? 3 : 0;
    if (!a || !b) return 3;
    return (vertical ? this.wallV : this.wallH)[edgeIndex(x, y)];
  }

  start() {
    // Kom man hit gjennom en portal fra et annet kart, begynner man der.
    if (this.arrival) return this.arrival;
    const thing = this.things.find((t) => t.type === 'start' && this.floorAt(t.x, t.y));
    if (thing) return thing;
    // Ingen start er satt ut. Velg den mest åpne ruta, og se den veien det er lengst fri sikt.
    let best = null;
    for (let i = 0; i < this.floor.length; i++) {
      if (!this.floor[i] || this.corner[i] || this.water[i]) continue;
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      const views = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => this.steps(x, y, dx, dy));
      const open = views.reduce((sum, n) => sum + Math.min(n, 3), 0);
      if (!best || open > best.open) best = { x, y, open, turn: views.indexOf(Math.max(...views)) };
    }
    return best;
  }

  // Portaler med samme farge henger sammen. Er det flere enn to, går man videre til neste.
  portalFrom(portal) {
    const ring = this.things.filter((t) => t.type === 'portal' && !t.to && t.colour === portal.colour && this.floorAt(t.x, t.y));
    return ring.length > 1 ? ring[(ring.indexOf(portal) + 1) % ring.length] : null;
  }

  // Hvor mange ruter kan man gå rett fram før det kommer en vegg?
  steps(x, y, dx, dy) {
    let n = 0;
    while (n < SIZE && !(dx ? this.edge(true, x + (dx > 0), y) : this.edge(false, x, y + (dy > 0)))) {
      x += dx;
      y += dy;
      n++;
    }
    return n;
  }

  // Er det fri sikt mellom to punkter (i meter)? Brukes til både lys og lyd. Teller også veggene.
  wallsBetween(ax, az, bx, bz, stopAt = 1) {
    let x = Math.floor(ax / CELL);
    let y = Math.floor(az / CELL);
    const endX = Math.floor(bx / CELL);
    const endY = Math.floor(bz / CELL);
    const dx = bx - ax;
    const dz = bz - az;
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dz > 0 ? 1 : -1;
    const deltaX = dx ? CELL / Math.abs(dx) : Infinity;
    const deltaY = dz ? CELL / Math.abs(dz) : Infinity;
    let nextX = dx ? ((x + (dx > 0 ? 1 : 0)) * CELL - ax) / dx : Infinity;
    let nextY = dz ? ((y + (dz > 0 ? 1 : 0)) * CELL - az) / dz : Infinity;
    let walls = 0;
    for (let guard = 0; guard < SIZE * 3 && (x !== endX || y !== endY); guard++) {
      if (nextX < nextY) {
        if (this.edge(true, stepX > 0 ? x + 1 : x, y)) walls++;
        x += stepX;
        nextX += deltaX;
      } else {
        if (this.edge(false, x, stepY > 0 ? y + 1 : y)) walls++;
        y += stepY;
        nextY += deltaY;
      }
      if (walls >= stopAt) break;
    }
    return walls;
  }

  toJSON() {
    const text = (array) => Array.from(array).join('').replace(/0+$/, '');
    return {
      v: 1, name: this.name, floor: text(this.floor), water: text(this.water), corner: text(this.corner),
      wallV: text(this.wallV), wallH: text(this.wallH), things: this.things, settings: this.settings,
      ...(this.hills.length && { hills: this.hills }),
    };
  }

  // Leser en bane og hopper over alt som ikke hører hjemme der. Filen kan komme fra hvem som helst.
  static from(data) {
    if (!data || typeof data !== 'object' || data.v !== 1) throw new Error('Dette er ikke et rom fra rombyggeren.');
    const bane = new Bane();
    const fill = (array, text, highest) => {
      if (typeof text !== 'string') return;
      for (let i = 0; i < Math.min(array.length, text.length); i++) {
        const value = text.charCodeAt(i) - 48;
        if (value >= 0 && value <= highest) array[i] = value;
      }
    };
    bane.name = String(data.name || 'Rom').slice(0, 40);
    fill(bane.floor, data.floor, STYLES.length - 1);
    fill(bane.water, data.water, 5);
    fill(bane.corner, data.corner, 4);
    fill(bane.wallV, data.wallV, 2);
    fill(bane.wallH, data.wallH, 2);
    const part = (n, fallback) => (typeof n === 'number' && n >= 0 && n <= 1 ? n : fallback);
    const whole = (n, low, high) => Math.min(high, Math.max(low, Math.round(n) || low));
    const pick = (value, options, fallback) => (Object.hasOwn(options, value) ? value : fallback);
    for (const t of Array.isArray(data.things) ? data.things.slice(0, 600) : []) {
      if (!t || !THINGS.includes(t.type)) continue;
      const inside = (n) => Number.isInteger(n) && n >= 0 && n < SIZE;
      if (!inside(t.x) || !inside(t.y)) continue;
      const thing = { type: t.type, x: t.x, y: t.y };
      if (t.type === 'lampe') {
        thing.colour = pick(t.colour, LAMP_COLOURS, 'varm');
        thing.mode = pick(t.mode, LAMP_MODES, 'lyser');
      }
      if (t.type === 'lyd') thing.sound = pick(t.sound, SOUNDS, 'drypp');
      if (t.type === 'musikk') thing.music = pick(t.music, MUSIC, 'radio');
      if (t.type === 'portal') thing.colour = pick(t.colour, LAMP_COLOURS, 'lilla');
      if (t.type === 'portal' && t.locked === true) thing.locked = true;       // stengt til gåten er løst
      if (t.type === 'portal' && Object.hasOwn(MAPS, t.to)) thing.to = t.to; // fører til et annet kart
      if (t.type === 'monster' && ['vanlig', 'liten', 'stor'].includes(t.kind)) thing.kind = t.kind;
      if (['start', 'portal', 'speil'].includes(t.type)) thing.turn = [0, 1, 2, 3].includes(t.turn) ? t.turn : 0;
      if (t.type === 'monster' && typeof t.kind === 'string') thing.kind = t.kind.slice(0, 20);
      if (t.type === 'evne' && typeof t.skill === 'string') thing.skill = t.skill.slice(0, 20);
      if (t.type === 'hus') Object.assign(thing, { w: whole(t.w, 1, 8), h: whole(t.h, 1, 8), floors: whole(t.floors, 1, 3), lean: part(t.lean, 0) });
      bane.things.push(thing);
    }
    for (const b of Array.isArray(data.hills) ? data.hills.slice(0, 40) : []) {
      if (![b?.x, b?.z, b?.h, b?.top, b?.foot].every((n) => typeof n === 'number' && n >= 0 && n <= SIZE * CELL) || b.foot <= b.top) continue;
      bane.hills.push({ x: b.x, z: b.z, h: Math.min(b.h, 12), top: b.top, foot: b.foot, ...(b.ghost === true && { ghost: true }) });
    }
    const s = data.settings || {};
    bane.settings = {
      darkness: part(s.darkness, 0.5),
      fog: part(s.fog, 0.25),
      fogColour: pick(s.fogColour, FOG_COLOURS, 'gul'),
      music: pick(s.music, MUSIC, ''),
      surprises: [0, 1, 2].includes(s.surprises) ? s.surprises : 1,
      danger: part(s.danger, 0.4), // hvor sinte og sultne monstrene er
    };
    return bane;
  }
}

// --- Banen som en lenke ---

async function squeeze(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function toCode(bane) {
  const bytes = await squeeze(new TextEncoder().encode(JSON.stringify(bane)), new CompressionStream('deflate-raw'));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function fromCode(code) {
  const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  return Bane.from(JSON.parse(new TextDecoder().decode(await squeeze(bytes, new DecompressionStream('deflate-raw')))));
}

// Kartet Martin tegnet på ark, gjort om til ruter.
export const martinsKart = () => loadMap('martins-kart');

// Deler av banene som ellers først hentes når man kommer dit. Alt som hentes med import() underveis, må stå her eller i MAPS, ellers blir det nye filer mot gamle når en ny utgave kommer mens siden er åpen.
// sperre/navn.cjs stopper hvis noe mangler.
const LATER = ['studio', 'jaktvei', 'tvfilm', 'tvganger', 'tvarena', 'tvborg', 'tvboss', 'villbygg', 'villdag', 'gulerom', 'stueting', 'mesterskap', 'oykapittel', 'ruinkapittel', 'innredning', 'soldekk', 'hytte', 'skytebane', 'romning', 'sandjungel', 'duellute', 'duellby', 'duelltak', 'romvindu', 'jungel', 'romningsoy', 'hus', 'arena', 'maaler', 'banemerker', 'tivoli', 'maaner', 'skyvegg', 'monsterhull'];

// Henter koden og kartene til alle banene mens forsiden står åpen, så hele turen blir med samme utgave.
export const holdAll = () => Promise.allSettled([
  ...Object.values(MAPS).map((path) => (path.endsWith('.js') ? import(path) : sameJson(new URL(path, import.meta.url)))),
  ...['gulerom', 'kjeller', 'sikt', 'lobbysikt'].map((name) => sameJson(new URL(`./rom/${name}.json`, import.meta.url))),
  ...LATER.map((name) => import(`./${name}.js`)),
]);

// portal er den du kom gjennom. Den kan si hvilken etasje det neste kartet er.
export async function loadMap(key, portal = null) {
  // Ruinbyen, øya og spillmodusene er laget i kode, se terreng.js og moduser.js.
  if (MAPS[key].endsWith('.js')) return (await import(MAPS[key])).map(portal);
  const bane = Bane.from(await sameJson(new URL(MAPS[key], import.meta.url)));
  bane.key = key;
  if (key === 'bum') { movePortal(bane); (await import('./stueting.js')).moveIn(bane); }
  if (key === 'havet') sinkPearls(bane);
  const studio = key === 'romskip' ? await import('./studio.js') : null; // kontrollrommet er hugget ut i kode
  studio?.carve(bane);
  const chase = studio ? await import('./jaktvei.js') : null; // ruta dere jages langs
  chase?.seal(bane);
  addSecrets(bane);
  if (key === 'martins-kart') addGates(bane);
  if (key === 'martins-kart') await (await import('./gulerom.js')).furnish(bane);
  const view = studio && await import('./romvindu.js'); // det store vinduet med planeten
  if (studio) { bane.tallRoom = (x, y) => view.RICH && view.inHall(x, y); bane.above = view.spaceWindow; bane.glazed = (x, y) => view.RICH && view.onGlass(x, y); }
  if (key === 'romskip') { (await import('./innredning.js')).dressShip(bane, { keep: [...[3, 4].flatMap((x) => [18, 19, 20, 21].map((y) => [x, y])), ...studio.KEEP, ...chase.keep, ...(view.RICH ? view.FRONT : [])], open: (x, y) => chase.open(x, y) || (view.RICH && view.inHall(x, y)) }); studio.furnish(bane); chase.build(bane); }
  if (key === 'arena') (await import('./arena.js')).furnishArena(bane);
  return bane;
}

// --- Eksempelet som ligger der første gang ---

export function example() {
  const bane = new Bane();
  bane.name = 'Eksempel';
  const room = (x, y, w, h, style) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = style;
  };
  room(4, 12, 7, 6, 1);
  room(11, 14, 6, 1, 1);
  room(17, 11, 7, 7, 2);
  room(20, 18, 1, 5, 3);
  room(16, 23, 9, 5, 3);
  room(6, 18, 1, 5, 1);
  room(3, 23, 8, 5, 4);
  for (let y = 13; y < 16; y++) for (let x = 19; x < 23; x++) bane.water[cellIndex(x, y)] = 1;
  for (const [x, y] of [[7, 12], [7, 13], [9, 16], [9, 17]]) bane.wallV[edgeIndex(x, y)] = 1;
  for (const [x, y] of [[4, 15], [5, 15], [8, 14]]) bane.wallH[edgeIndex(x, y)] = 1;
  bane.wallH[edgeIndex(6, 18)] = 2; // den hemmelige veggen
  bane.things = [
    { type: 'start', x: 9, y: 14, turn: 1 },
    { type: 'lampe', x: 5, y: 13, colour: 'varm', mode: 'lyser' },
    { type: 'lampe', x: 9, y: 13, colour: 'varm', mode: 'lyser' },
    { type: 'lampe', x: 6, y: 16, colour: 'varm', mode: 'flimrer' },
    { type: 'lampe', x: 13, y: 14, colour: 'varm', mode: 'flimrer' },
    { type: 'lampe', x: 18, y: 12, colour: 'hvit', mode: 'lyser' },
    { type: 'lampe', x: 21, y: 14, colour: 'bla', mode: 'lyser' },
    { type: 'lampe', x: 22, y: 17, colour: 'hvit', mode: 'odelagt' },
    { type: 'lampe', x: 20, y: 20, colour: 'rod', mode: 'flimrer' },
    { type: 'ild', x: 18, y: 25 },
    { type: 'ild', x: 23, y: 26 },
    { type: 'take', x: 21, y: 25 },
    { type: 'take', x: 7, y: 25 },
    { type: 'lampe', x: 6, y: 25, colour: 'gronn', mode: 'lyser' },
    { type: 'lyd', x: 22, y: 12, sound: 'drypp' },
    { type: 'lyd', x: 4, y: 24, sound: 'pust' },
    { type: 'musikk', x: 9, y: 26, music: 'spilledase' },
  ];
  bane.settings.music = 'morke';
  return bane;
}
