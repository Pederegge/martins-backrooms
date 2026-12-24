// Lager romskipet og bum-kartet, og legger oppdraget inn i Martins kart. Kjør: node kart.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Bane, SHIP, GRASS, HOUSE, SAND, LOBBY, cellIndex, edgeIndex } from '../bane.js';

const file = (name) => new URL(`../rom/${name}.json`, import.meta.url);
const save = (name, bane) => {
  for (const t of bane.things) if (!bane.floorAt(t.x, t.y)) throw new Error(`${name}: ${t.type} i ${t.x},${t.y} har ikke gulv`);
  writeFileSync(file(name), `${JSON.stringify(bane)}\n`);
};
const tools = (bane) => ({
  room(x, y, w, h, style) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = style; },
  wet(x, y, w, h, kind) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.water[cellIndex(i, j)] = kind; },
  // Vegg langs en strek. Fra (x, y), n ruter bortover eller nedover.
  across(x, y, n, kind = 1) { for (let i = 0; i < n; i++) bane.wallH[edgeIndex(x + i, y)] = kind; },
  down(x, y, n, kind = 1) { for (let i = 0; i < n; i++) bane.wallV[edgeIndex(x, y + i)] = kind; },
  put(type, x, y, more = {}) { bane.things.push({ type, x, y, ...more }); },
});

// --- Nivå 1: Martins kart ---
{
  const bane = Bane.from(JSON.parse(readFileSync(file('martins-kart'))));
  const { room, across, down, put } = tools(bane);
  const added = ['base', 'bit', 'evne', 'oyne', 'liv'];
  if (!bane.things.some((t) => t.type === 'base')) {
    // Portalen lengst fra start blir den låste porten til romskipet. Den andre mister makkeren sin og tas bort.
    bane.things = bane.things.filter((t) => !added.includes(t.type) && !(t.type === 'portal' && t.x === 10));
    const gate = bane.things.find((t) => t.type === 'portal');
    Object.assign(gate, { locked: true, to: 'havet', colour: 'gronn' });
    bane.things.find((t) => t.type === 'start').turn = 2;
    put('base', 6, 6);
    // En bit i hver sin del av kartet, aldri rett ved plassen til et monster.
    put('bit', 1, 12);
    put('bit', 29, 11);
    put('bit', 15, 28);
    put('bit', 20, 22);
    // Hemmelige rom bak vegger med feil tekstur.
    room(11, 4, 3, 2, 1); room(11, 6, 1, 2, 1); across(11, 8, 1, 2); down(11, 4, 4);
    put('evne', 13, 4); put('lampe', 12, 4, { colour: 'gronn', mode: 'flimrer' }); put('oyne', 11, 5);
    room(24, 29, 3, 2, 4); across(25, 29, 1, 2);
    put('evne', 26, 30); put('lampe', 24, 30, { colour: 'gronn', mode: 'flimrer' });
    room(0, 17, 4, 2, 3); down(4, 17, 1, 2);
    put('evne', 0, 18); put('lampe', 1, 17, { colour: 'gronn', mode: 'flimrer' }); put('oyne', 2, 17);
    // En snarvei østover fra startområdet. Monstrene kan ikke følge etter, så den er også en fluktvei.
    down(16, 13, 1, 2);
    for (const [x, y] of [[28, 4], [20, 12], [6, 28], [28, 14]]) put('liv', x, y); // bare av og til
    // Øyne og skumring over hele kartet, mer røyk, og flere lamper som flimrer.
    for (const [x, y] of [[9, 14], [3, 13], [14, 13], [12, 19], [19, 12], [18, 5], [23, 7], [28, 6], [27, 10], [20, 19], [22, 17], [18, 25], [27, 21], [28, 24], [5, 23], [9, 23], [2, 25], [8, 30], [12, 25], [24, 13], [29, 14], [6, 10]]) if (bane.floorAt(x, y) && !bane.things.some((t) => t.x === x && t.y === y)) put('oyne', x, y);
    for (const [x, y] of [[4, 14], [10, 11], [13, 14], [20, 9], [26, 7], [27, 3], [11, 17], [13, 20], [19, 21], [24, 22], [7, 22], [3, 24], [11, 24], [6, 28], [16, 29], [25, 12]]) if (bane.floorAt(x, y)) put('take', x, y);
    bane.things.filter((t) => t.type === 'lampe' && t.mode === 'lyser').forEach((t, i) => { if (i % 2) t.mode = 'flimrer'; });
    Object.assign(bane.settings, { darkness: 0.6, fog: 0.33, music: 'morke', surprises: 2 });
  }
  if (!bane.things.some((t) => t.type === 'speil')) {
    // Lobbyen etter tegningen til Martin, lagt på siden så den får plass. Det som er opp på arket, er mot vest her.
    // Døra ut er til venstre for speilet. Bak speilet er en gang med to fløyer på hver side.
    room(5, 4, 6, 4, LOBBY); room(0, 6, 5, 1, LOBBY);
    for (const x of [1, 3]) { room(x, 4, 1, 2, LOBBY); room(x, 7, 1, 2, LOBBY); }
    across(3, 9, 1); down(5, 4, 4); down(5, 6, 1, 2); across(5, 8, 6); across(5, 8, 1, 0);
    Object.assign(bane.things.find((t) => t.type === 'base'), { x: 7, y: 6 });
    Object.assign(bane.things.find((t) => t.type === 'start'), { x: 9, y: 6, turn: 3 });
    put('speil', 5, 6, { turn: 3 });
    for (const [x, y, colour] of [[6, 5, 'hvit'], [7, 6, 'varm'], [9, 5, 'varm'], [10, 7, 'hvit'], [0, 6, 'rod'], [2, 6, 'rod'], [3, 8, 'rod'], [1, 8, 'gronn'], [1, 4, 'bla'], [3, 4, 'rod']]) put('lampe', x, y, { colour, mode: 'lyser' });
  }
  save('martins-kart', bane);
}

// --- Nivå 2: romskipet ---
{
  const bane = new Bane();
  bane.name = 'The spaceship';
  const { room, wet, across, down, put } = tools(bane);
  room(2, 13, 6, 6, SHIP);        // der man kommer inn
  room(8, 15, 5, 2, SHIP);        // gang østover
  room(13, 11, 8, 10, SHIP);      // hallen i midten
  room(16, 6, 2, 5, SHIP);        // gang nordover
  room(11, 1, 12, 5, SHIP);       // laboratoriet
  room(21, 15, 4, 2, SHIP);       // gang østover til porten
  room(25, 11, 6, 9, SHIP);       // porten til bum-kartet
  room(16, 21, 2, 4, SHIP);       // gang sørover
  room(11, 25, 14, 5, SHIP);      // cellene
  room(4, 26, 7, 2, SHIP);        // gang til poden
  room(1, 21, 4, 9, SHIP);        // poden
  room(28, 3, 2, 8, SHIP); room(23, 3, 5, 2, SHIP); // omvei fra laboratoriet til porten
  // Hallen: fire søyler av vegg, og et basseng med noe i.
  wet(15, 14, 4, 4, 2);
  for (const [x, y] of [[14, 12], [19, 12], [14, 19], [19, 19]]) { across(x, y, 1); down(x, y, 1); }
  // Skillevegger i laboratoriet og cellene.
  down(14, 1, 3); down(20, 1, 3); down(14, 26, 4); down(18, 26, 4); down(21, 26, 4);
  // Hemmelige rom.
  room(4, 9, 3, 3, SHIP); room(5, 12, 1, 1, SHIP); across(5, 13, 1, 2); put('evne', 5, 9); put('oyne', 5, 10);
  room(25, 26, 3, 3, SHIP); down(25, 27, 1, 2); put('evne', 27, 27); put('oyne', 26, 27);
  put('start', 28, 15, { turn: 3 }); // man kommer fra arenaen, og nødpoden er i den andre enden
  put('sverddel', 17, 3);
  put('pod', 2, 23);
  for (const [x, y] of [[13, 3], [22, 27], [16, 19]]) put('monster', x, y);
  for (const [x, y, colour, mode] of [[4, 14, 'bla', 'lyser'], [6, 17, 'hvit', 'flimrer'], [10, 15, 'gronn', 'flimrer'], [14, 13, 'hvit', 'flimrer'], [19, 18, 'gronn', 'lyser'], [17, 9, 'rod', 'flimrer'],
    [12, 4, 'hvit', 'flimrer'], [17, 3, 'gronn', 'lyser'], [21, 2, 'rod', 'flimrer'], [23, 16, 'gronn', 'flimrer'], [27, 13, 'gronn', 'lyser'], [29, 18, 'hvit', 'flimrer'], [17, 23, 'rod', 'flimrer'],
    [13, 25, 'hvit', 'flimrer'], [16, 28, 'rod', 'flimrer'], [19, 25, 'gronn', 'lyser'], [23, 28, 'rod', 'flimrer'], [7, 26, 'gronn', 'flimrer'], [2, 26, 'bla', 'lyser'], [3, 22, 'hvit', 'flimrer'], [28, 6, 'rod', 'flimrer'],
    [4, 10, 'gronn', 'flimrer'], [26, 28, 'gronn', 'flimrer'], [15, 20, 'hvit', 'odelagt']]) put('lampe', x, y, { colour, mode });
  for (const [x, y] of [[3, 17], [7, 14], [11, 16], [16, 12], [18, 15], [15, 17], [17, 19], [16, 7], [13, 2], [18, 2], [22, 4], [22, 15], [26, 12], [28, 16], [26, 18], [16, 22], [12, 28], [15, 26], [20, 28], [24, 26], [5, 26], [3, 24], [2, 28], [29, 8], [25, 3]]) if (!bane.things.some((t) => t.x === x && t.y === y)) put('oyne', x, y);
  for (const [x, y] of [[5, 16], [9, 16], [14, 15], [19, 14], [17, 8], [12, 2], [19, 4], [24, 15], [27, 17], [17, 22], [14, 28], [19, 27], [23, 26], [8, 27], [2, 25]]) put('take', x, y);
  for (const [x, y, sound] of [[17, 4, 'hvisking'], [12, 27, 'banking'], [22, 29, 'piping'], [20, 11, 'metall'], [28, 12, 'summing'], [4, 28, 'summing'], [25, 4, 'knirk'], [16, 17, 'drypp']]) put('lyd', x, y, { sound });
  for (const [x, y] of [[29, 3], [2, 29], [15, 29], [25, 28]]) put('liv', x, y);
  for (const t of bane.things) if (t.type === 'lampe' && t.colour === 'hvit') t.colour = 'lilla';
  for (const [x, y] of [[13, 1], [15, 1], [18, 1], [22, 2], [13, 13], [20, 14], [13, 18], [20, 17], [11, 29], [15, 29], [20, 29], [24, 25], [30, 12], [30, 19], [7, 13], [2, 18], [27, 28], [4, 9]]) put('tank', x, y);
  for (const [x, y] of [[21, 4], [12, 26], [26, 18], [17, 13], [5, 17]]) put('hologram', x, y);
  for (const [x, y] of [[16, 15], [17, 3], [18, 27], [27, 14]]) put('romvesen', x, y);
  put('lampe', 16, 15, { colour: 'bla', mode: 'lyser' });
  bane.settings = { darkness: 0.12, fog: 0.2, fogColour: 'bla', music: 'romskip', surprises: 2, danger: 0.35 };
  save('romskip', bane);
}

// --- Nivå 3: bum-kartet ---
{
  const bane = new Bane();
  bane.name = 'The suburb';
  const { room, put } = tools(bane);
  room(1, 1, 29, 29, GRASS);
  const hill = (x, z, h, top, foot, more = {}) => bane.hills.push({ x, z, h, top, foot, ...more });
  // Et hus med gulv inni. door er [side, plass]: hvor i veggen det er åpent.
  const house = (x, y, w, h, floors, door, more = {}) => {
    const t = tools(bane);
    t.room(x, y, w, h, HOUSE);
    t.across(x, y, w); t.across(x, y + h, w); t.down(x, y, h); t.down(x + w, y, h);
    const [side, at] = door;
    const [walls, ex, ey] = { n: [bane.wallH, x + at, y], s: [bane.wallH, x + at, y + h], v: [bane.wallV, x, y + at], o: [bane.wallV, x + w, y + at] }[side];
    walls[edgeIndex(ex, ey)] = 0;
    put('hus', x, y, { w, h, floors, lean: 0, ...more });
  };
  // Plassene følger tegningen: huset som sender deg tilbake øverst til venstre, det store huset på den store bakken i midten.
  hill(8, 13, 0.9, 4, 7.5);            house(3, 5, 2, 2, 1, ['s', 1]);
  hill(24, 25, 4.2, 7, 15);            house(10, 10, 4, 4, 3, ['s', 1]);
  hill(43, 15, 1.8, 6, 10);            house(19, 6, 3, 2, 2, ['s', 0]); house(22, 7, 2, 2, 1, ['s', 1], { lean: 0.55 });
  hill(54, 27, 2.6, 5, 9);             house(26, 12, 2, 3, 3, ['v', 2]);
  hill(45, 47, 1.6, 5, 9);             house(21, 22, 3, 3, 2, ['v', 1]);
  hill(9, 55, 0.7, 3, 6);              house(4, 27, 1, 1, 1, ['o', 0]);
  hill(30, 53, 1.8, 3, 7.5);           put('hus', 14, 25, { w: 2, h: 2, floors: 2, lean: 0.8 }); // sunket ned i bakken
  hill(18, 48, 1, 1, 5);
  hill(11, 34, 2.6, 3, 5, { ghost: true });
  hill(38, 34, 2.4, 3, 4.5, { ghost: true });
  put('start', 15, 2, { turn: 2 });
  put('portal', 3, 5, { colour: 'gronn', turn: 2, to: 'arena', locked: true });
  put('evne', 5, 17); put('evne', 18, 17);
  for (const [x, y] of [[28, 27], [7, 22]]) put('monster', x, y);
  for (const [x, y, colour, mode] of [[4, 6, 'gronn', 'flimrer'], [11, 11, 'varm', 'flimrer'], [12, 12, 'varm', 'lyser'], [20, 7, 'varm', 'flimrer'], [23, 8, 'rod', 'flimrer'], [27, 13, 'varm', 'flimrer'], [22, 23, 'varm', 'lyser'], [4, 27, 'varm', 'flimrer']]) put('lampe', x, y, { colour, mode });
  for (const [x, y] of [[16, 9], [25, 18], [8, 24], [19, 27]]) put('ild', x, y);
  for (const [x, y] of [[13, 5], [7, 9], [17, 13], [23, 17], [14, 20], [10, 26], [26, 25], [28, 8], [6, 22], [18, 23], [21, 12], [3, 13]]) put('take', x, y);
  for (const [x, y, sound] of [[8, 4, 'vind'], [24, 20, 'vind'], [12, 11, 'knirk'], [27, 14, 'hvisking'], [22, 24, 'banking'], [6, 26, 'pust']]) put('lyd', x, y, { sound });
  for (const [x, y] of [[29, 29], [1, 29], [29, 1], [10, 13]]) put('liv', x, y);
  bane.settings = { darkness: 0.6, fog: 0.3, fogColour: 'gronn', music: 'bum', surprises: 1 };
  save('bum', bane);
}

// --- Arenaen: en åttekant av sand, med vann i midten og en gang i hver ende ---
{
  const bane = new Bane();
  bane.name = 'The arena';
  const { room, put } = tools(bane);
  const middle = 16;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const [a, b] = [Math.abs(x - middle), Math.abs(y - middle)];
      if (a > 7 || b > 7 || a + b > 10) continue;
      bane.floor[cellIndex(x, y)] = SAND;
      if (a + b === 10) bane.corner[cellIndex(x, y)] = y < middle ? (x < middle ? 1 : 2) : x < middle ? 4 : 3;
      if (a <= 2 && b <= 2 && a + b <= 3) bane.water[cellIndex(x, y)] = 1;
    }
  }
  room(16, 24, 1, 4, SAND); room(15, 28, 3, 3, SAND);   // der man kommer inn
  room(16, 4, 1, 5, SAND); room(15, 1, 3, 3, SAND);     // porten til romskipet
  put('start', 16, 29, { turn: 0 });
  put('portal', 16, 2, { colour: 'gronn', turn: 2, to: 'romskip', locked: true });
  put('sverd', 16, 16);
  for (const [x, y] of [[11, 16], [21, 16], [12, 12], [20, 12], [12, 20], [20, 20], [16, 10], [18, 22]]) put('monster', x, y);
  for (const [x, y] of [[10, 13], [22, 13], [10, 19], [22, 19]]) put('ild', x, y);
  put('lampe', 16, 29, { colour: 'rod', mode: 'flimrer' }); put('lampe', 16, 2, { colour: 'gronn', mode: 'lyser' });
  for (const [x, y] of [[16, 26], [13, 10], [19, 21], [16, 6]]) put('take', x, y);
  for (const [x, y] of [[15, 30], [23, 16], [9, 16], [14, 22]]) put('liv', x, y);
  bane.settings = { darkness: 0.2, fog: 0.16, fogColour: 'gra', music: 'arena', surprises: 0, danger: 0.7 };
  save('arena', bane);
}

// --- Havet: druknede flishaller, sju meter dype. Det er lokk over nesten alt, og man må fra lufthull til lufthull ---
{
  const bane = new Bane();
  bane.name = 'The drowned halls';
  const { room, wet, down, across, put } = tools(bane);
  const [OPEN, SHUT, TILES] = [4, 5, 2];
  room(14, 28, 4, 3, TILES);                             // den tørre kanten der man begynner
  room(5, 8, 22, 16, TILES); wet(5, 8, 22, 16, SHUT);    // den store hallen
  room(13, 24, 6, 4, TILES); wet(13, 24, 6, 4, OPEN);    // bassenget man går ut i
  room(1, 12, 4, 6, TILES); wet(1, 12, 4, 6, SHUT); down(5, 12, 2); down(5, 16, 2);
  room(27, 10, 4, 7, TILES); wet(27, 10, 4, 7, SHUT); down(27, 10, 3); down(27, 15, 2);
  room(14, 5, 4, 3, TILES); wet(14, 5, 4, 3, SHUT);      // gangen til porten
  room(11, 1, 10, 4, TILES); wet(11, 1, 10, 4, SHUT);
  across(14, 8, 1); across(17, 8, 1);
  for (const [x, y] of [[8, 11], [15, 11], [22, 11], [8, 18], [15, 17], [22, 18]]) { room(x, y, 2, 2, 0); wet(x, y, 2, 2, 0); }
  // Lufthullene. Det er aldri mer enn rundt femten meter til det neste.
  for (const [x, y] of [[11, 14], [19, 14], [5, 21], [25, 21], [5, 8], [25, 8], [2, 14], [12, 2]]) { wet(x, y, 2, 2, OPEN); put('lampe', x, y, { colour: 'hvit', mode: 'lyser' }); }
  for (const [x, y] of [[14, 25], [17, 26]]) put('lampe', x, y, { colour: 'hvit', mode: 'lyser' });
  put('lampe', 16, 29, { colour: 'hvit', mode: 'flimrer' });
  for (const [x, y, colour, mode] of [[16, 9, 'bla', 'lyser'], [16, 15, 'bla', 'flimrer'], [12, 20, 'gronn', 'lyser'], [21, 21, 'bla', 'lyser'], [29, 12, 'rod', 'flimrer'], [18, 3, 'gronn', 'lyser'], [15, 6, 'rod', 'flimrer'], [10, 9, 'gronn', 'flimrer'], [24, 15, 'lilla', 'lyser'], [6, 15, 'bla', 'lyser']]) put('lampe', x, y, { colour, mode });
  for (const [x, y] of [[29, 14], [16, 14], [16, 21], [16, 7]]) put('bobler', x, y);
  // Et hemmelig rom bak en vegg med feil fliser.
  room(27, 20, 3, 3, TILES); wet(27, 20, 3, 3, SHUT); down(27, 20, 1); down(27, 21, 1, 2); down(27, 22, 1);
  put('evne', 29, 21); put('lampe', 28, 20, { colour: 'gronn', mode: 'flimrer' });
  put('start', 15, 29, { turn: 0 });
  put('portal', 19, 2, { colour: 'gronn', turn: 3, to: 'bum', locked: true });
  for (const [x, y] of [[6, 10], [24, 20], [29, 11]]) put('perle', x, y);
  put('liv', 2, 16);
  put('monster', 6, 9, { kind: 'aal' });
  for (const [x, y, sound] of [[10, 16, 'metall'], [28, 16, 'hvisking'], [20, 9, 'torden'], [3, 12, 'knirk']]) put('lyd', x, y, { sound });
  bane.settings = { darkness: 0.25, fog: 0.12, fogColour: 'bla', music: 'morke', surprises: 1, danger: 0.4 };
  save('havet', bane);
}
