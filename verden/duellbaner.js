// Banene man kan spille Gun Ape PvP på. De er klipt ut av banene i historien, uten dem med vann.
// Hver bane er en ring av rom og ganger med minst to veier ut av alle steder, et høyt sted man kan ta og miste, kasser i passe avstand, og våpen som alltid ligger på samme sted.
// Alle mål her er i ruter: [24, 4] er ruta, og [23.1, 7.3] er et punkt inne i ei rute.
import { Bane, CELL, SHIP, SIZE, cellIndex, edgeIndex } from './bane.js';
import { DUEL_NAME } from './lett.js';
import { Paths } from './duellvei.js';
import { halls } from './ganger.js';
import { Furniture } from './moebler.js';
import { sameJson } from './samme.js';
import { between, pick } from './smaatt.js';

const at = ([x, y]) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL });
// Kassene. De lave kan man se og skyte over, de høye skjuler alt.
const LOW = { high: 0.52, wide: 1 };
const TALL = { high: 1.15, wide: 1.1 };
const HUGE = { high: 2.3, wide: 1.96 };
const RAIL = 0.42;  // så høyt rekkverket er over det høye stedet. Man kan gjemme seg bak det og skyte over
const THICK = 0.16;
const CHOSEN = 'chimps.duellbane';

// name: det som står på skiltet. from: banen den er klipt ut av. keep: hvilke ruter som er med. rooms: nye rom [x, y, bredde, dybde].
// square: skrå hjørner som blir hele ruter.
// open og shut: vegger som tas bort og settes opp, [loddrett, x, y, hvor mange]. decks: høye steder { x, y, w, h, high, ramps: [[x, y, veien opp]] }.
// start og home er der du kommer inn og portalen hjem, sign er skiltet. lamps kommer i tillegg til dem som er der fra før.
const GROUNDS = {
  betong: {
    name: 'BUNKER', from: 'martins-kart', style: 3, keep: (x, y) => x >= 15 && y <= 14,
    // Rommet i midten har fire innganger, og hallen rundt er ringen.
    shut: [[0, 21, 6, 2], [0, 24, 6, 2], [0, 21, 9, 1], [0, 23, 9, 3], [1, 21, 6, 1], [1, 21, 8, 1], [1, 26, 6, 2]],
    open: [[1, 24, 13], [1, 26, 3], [0, 16, 5], [1, 28, 3], [1, 27, 12]],
    decks: [{ x: 15, y: 8, w: 2, h: 1, high: 1, ramps: [[17, 8, 'v'], [15, 9, 'n']] }, { x: 28, y: 12, w: 1, h: 2, high: 0.8, ramps: [[28, 11, 's'], [29, 13, 'v']] }],
    start: [24, 2, 2], home: [24, 0, 0], sign: [24, 4],
    boxes: [[22, 5, 0.06, TALL], [27, 6, 0.18, LOW], [19, 5, -0.12, LOW], [19, 7, 0.06, TALL], [20, 10, 0.24, LOW], [23, 7, 0.12, LOW], [25, 10, 0.09, TALL], [28, 9, -0.15, LOW], [29, 7, 0.06, TALL], [30, 9, 0.21, LOW], [21, 13, 0.06, TALL], [26, 12, -0.18, LOW]],
    pickups: { ammo: [[18, 4], [28, 3], [22, 7], [21, 13], [28, 9]], nuts: [[17, 10], [26, 13], [29, 6]], bananas: [[17, 3], [25, 14], [30, 9]], bazooka: [[31, 7]], sword: [[20, 4]], hammer: [[24, 8]], bow: [[15, 8]], spears: [[27, 4]], pines: [[20, 13], [24, 10]], shield: [[28, 13]] },
    doors: [[17, 4], [30, 8], [16, 10], [29, 14], [20, 13], [28, 4], [23, 13], [19, 5]],
    places: [[27, 12], [25, 4], [31, 6], [20, 9], [27, 9], [18, 6], [22, 10]], golden: [[23, 7], [18, 9], [27, 6], [22, 12]],
    lamps: [[21, 4, 'varm'], [23, 7, 'rod'], [25, 9, 'varm'], [18, 7, 'bla'], [16, 9, 'bla'], [17, 4, 'bla'], [30, 7, 'rod'], [28, 5, 'varm'], [28, 9, 'rod'], [28, 3, 'gronn'], [22, 13, 'lilla'], [29, 13, 'gronn'], [28, 11, 'varm'], [25, 13, 'varm']],
  },
  gule: {
    name: 'YELLOW HALLS', from: 'martins-kart', keep: (x, y, s) => (s === 1 && x <= 15 && y >= 8 && y <= 24) || (s === 3 && x <= 11 && y >= 17),
    // Gangen i vest knytter hallen sammen med betongrommet i sør.
    rooms: [[1, 19, 2, 4, 3]], square: [[2, 22], [1, 23], [9, 19], [10, 18]], open: [[1, 2, 22], [1, 4, 17], [1, 10, 21, 2], [0, 11, 12], [0, 3, 12]],
    shut: [[1, 7, 16, 1]],
    decks: [{ x: 7, y: 9, w: 2, h: 2, high: 1, ramps: [[6, 9, 'ø'], [9, 10, 'v']] }, { x: 5, y: 24, w: 2, h: 1, high: 0.8, ramps: [[4, 24, 'ø'], [7, 24, 'v']] }],
    start: [14, 14, 3], home: [15, 14, 1], sign: [11.5, 14],
    boxes: [[4, 11, 0.06, TALL], [11, 9, 0.24, LOW], [11, 11, -0.12, TALL], [3, 13, 0.12, LOW], [6, 14, 0.06, TALL], [10, 15, 0.18, LOW], [13, 13, -0.06, LOW], [2, 15, 0.12, LOW], [6, 17, 0.12, LOW], [10, 19, 0.3, TALL], [12, 21, 0.06, LOW], [3, 23, 0.12, TALL], [9, 23, -0.12, LOW], [3, 26, 0.06, LOW], [9, 26, 0.18, TALL]],
    pickups: { ammo: [[5, 8], [12, 9], [0, 14], [10, 18], [6, 27], [9, 23]], nuts: [[2, 9], [13, 15], [2, 24]], bananas: [[1, 17], [12, 22], [6, 13]], bazooka: [[9, 25]], sword: [[3, 15]], hammer: [[2, 21]], bow: [[8, 9]], spears: [[7, 12]], pines: [[11, 20], [8, 15]], shield: [[5, 24]] },
    doors: [[2, 9], [12, 9], [0, 12], [1, 18], [2, 25], [8, 24], [11, 23], [14, 12]],
    places: [[5, 11], [10, 11], [4, 13], [12, 12], [5, 16], [9, 17], [3, 27], [6, 22]], golden: [[8, 10], [6, 24], [1, 20], [10, 16]],
    lamps: [[3, 9, 'varm'], [8, 8, 'varm'], [12, 10, 'gronn'], [1, 14, 'varm'], [6, 13, 'varm'], [10, 13, 'varm'], [14, 13, 'varm'], [7, 16, 'varm'], [2, 17, 'rod'], [1, 20, 'rod'], [10, 19, 'gronn'], [11, 22, 'varm'], [3, 23, 'bla'], [8, 23, 'bla'], [5, 26, 'bla']],
  },
  romskip: {
    name: 'SPACESHIP', from: 'romskip', keep: (x, y) => x >= 11 && y <= 20 && !(x <= 12 && y >= 6),
    rooms: [[11, 6, 1, 11], [12, 15, 1, 2]], ship: true,
    decks: [{ x: 15, y: 14, w: 3, h: 2, high: 1, ramps: [[16, 13, 's'], [16, 16, 'n']] }, { x: 16, y: 1, w: 2, h: 1, high: 0.9, ramps: [[15, 1, 'ø'], [18, 1, 'v']] }],
    start: [16, 17, 2], home: [16, 20, 0], sign: [16, 19],
    boxes: [[12, 4, 0.06, TALL], [16, 4, 0.18, LOW], [19, 4, -0.12, TALL], [22, 5, 0.06, LOW], [17, 8, 0.06, LOW], [25, 4, 0.12, LOW], [29, 7, -0.06, LOW], [26, 13, 0.12, TALL], [27, 16, -0.18, LOW], [26, 18, 0.06, TALL], [16, 12, 0.06, LOW], [20, 17, 0.18, TALL], [14, 18, -0.12, LOW], [22, 16, 0.06, LOW]],
    pickups: { ammo: [[12, 2], [20, 4], [27, 6], [24, 12], [19, 13], [11, 10]], nuts: [[15, 5], [26, 18], [14, 16]], bananas: [[21, 2], [27, 11], [14, 19]], bazooka: [[28, 13]], sword: [[17, 7]], hammer: [[11, 13]], bow: [[17, 1]], spears: [[24, 4]], pines: [[22, 15], [13, 4]], shield: [[17, 15]] },
    doors: [[12, 2], [21, 2], [27, 4], [28, 12], [24, 18], [19, 19], [11, 14], [14, 12]],
    places: [[14, 4], [18, 5], [28, 8], [24, 14], [27, 17], [19, 12], [14, 18], [16, 7]], golden: [[16, 14], [26, 14], [18, 3], [11, 8]],
    lamps: [[12, 3, 'lilla'], [16, 4, 'hvit'], [21, 4, 'rod'], [25, 3, 'hvit'], [27, 6, 'bla'], [28, 9, 'hvit'], [24, 12, 'gronn'], [27, 13, 'hvit'], [25, 17, 'hvit'], [21, 15, 'bla'], [18, 12, 'hvit'], [14, 14, 'lilla'], [18, 18, 'hvit'], [14, 18, 'gronn'], [11, 8, 'rod'], [11, 13, 'hvit'], [16, 8, 'hvit']],
  },
  kopiene: {
    name: 'COPY LAB', from: 'kopiene', keep: () => false, ship: true,
    rooms: [[13, 18, 7, 7], [20, 20, 3, 2], [23, 17, 6, 7], [25, 14, 2, 3], [22, 7, 7, 7], [20, 11, 2, 2], [20, 8, 2, 1], [16, 13, 2, 5], [13, 7, 7, 6]],
    shut: [[0, 23, 20, 2], [1, 26, 18, 2], [0, 14, 10, 2], [0, 17, 10, 2], [1, 25, 9, 2], [0, 25, 11, 2]],
    decks: [{ x: 15, y: 20, w: 3, h: 2, high: 1, ramps: [[14, 21, 'ø'], [18, 20, 'v']] }, { x: 28, y: 10, w: 1, h: 2, high: 0.8, ramps: [[28, 9, 's'], [28, 12, 'n']] }],
    start: [16, 24, 0], home: [14, 24, 1], sign: [16, 22],
    boxes: [[19, 24, 0.18, LOW], [21, 21, 0.06, LOW], [24, 18, 0.12, TALL], [27, 21, -0.12, TALL], [25, 23, 0.12, LOW], [23, 9, 0.06, LOW], [27, 8, -0.12, TALL], [23, 12, 0.12, TALL], [18, 9, 0.12, LOW], [15, 8, -0.06, TALL], [16, 12, 0.18, LOW], [17, 15, 0.06, LOW]],
    pickups: { ammo: [[13, 21], [19, 19], [24, 23], [26, 15], [23, 8], [14, 12]], nuts: [[19, 24], [28, 18], [19, 12]], bananas: [[23, 18], [27, 13], [13, 7]], bazooka: [[24, 10]], sword: [[21, 11]], hammer: [[16, 8]], bow: [[28, 11]], spears: [[20, 21]], pines: [[17, 14], [28, 23]], shield: [[17, 21]] },
    doors: [[13, 18], [19, 23], [28, 17], [24, 22], [28, 8], [23, 13], [13, 11], [19, 7]],
    places: [[18, 18], [14, 23], [24, 20], [28, 20], [25, 13], [22, 9], [17, 12], [13, 9]], golden: [[16, 20], [27, 19], [25, 8], [16, 11]],
    lamps: [[14, 19, 'hvit'], [18, 19, 'hvit'], [14, 23, 'hvit'], [18, 22, 'lilla'], [21, 20, 'bla'], [24, 18, 'lilla'], [27, 18, 'hvit'], [24, 22, 'hvit'], [28, 22, 'gronn'], [26, 15, 'bla'], [23, 8, 'hvit'], [27, 8, 'lilla'], [24, 12, 'hvit'], [27, 12, 'gronn'], [20, 11, 'bla'], [18, 8, 'hvit'], [14, 8, 'hvit'], [14, 12, 'gronn'], [18, 11, 'hvit'], [16, 15, 'rod']],
    things: [['tank', 23, 23], ['tank', 13, 24], ['tank', 22, 13], ['tank', 13, 12]],
  },
  bum: {
    name: 'MEADOW', from: 'bum', keep: (x, y) => x >= 7 && x <= 28 && y >= 3 && y <= 17,
    // Det store huset på bakken har dør på to sider, og de andre også.
    open: [[0, 12, 10], [1, 14, 12], [1, 26, 13], [0, 20, 6]],
    start: [15, 15, 1], home: [14, 16, 2], sign: [17, 15],
    boxes: [[9, 7, 0.06, TALL], [12, 6, 0.18, LOW], [16, 5, -0.12, TALL], [18, 9, 0.06, LOW], [18, 12, 0.12, TALL], [22, 10, 0.24, LOW], [24, 12, 0.06, TALL], [22, 14, -0.18, LOW], [25, 5, 0.12, LOW], [27, 10, 0.06, TALL], [20, 16, 0.18, TALL], [12, 16, 0.06, LOW], [9, 12, -0.12, TALL], [24, 16, 0.12, LOW], [20, 4, 0.06, LOW], [16, 13, 0.18, LOW]],
    pickups: { ammo: [[9, 5], [18, 4], [27, 6], [21, 12], [10, 15], [27, 16], [16, 8], [20, 8], [17, 14]], nuts: [[14, 8], [24, 14], [8, 10]], bananas: [[12, 12], [20, 7], [17, 16]], bazooka: [[27, 13]], sword: [[23, 8]], hammer: [[11, 12]], bow: [[22, 4]], spears: [[15, 11]], pines: [[19, 9], [12, 4]], shield: [[25, 10]] },
    doors: [[8, 4], [8, 16], [14, 3], [27, 4], [28, 11], [25, 17], [20, 16], [8, 8]],
    places: [[15, 6], [18, 7], [22, 9], [23, 12], [18, 14], [10, 8], [14, 15], [26, 8]], golden: [[13, 11], [21, 7], [18, 10], [22, 16]],
    lamps: [],
  },
  arena: {
    name: 'COLOSSEUM', from: 'arena', keep: (x, y) => x >= 9 && x <= 23 && y >= 9 && y <= 23,
    // Fire hjørner av stein rundt midten: utenfor dem er ringen, innenfor er haugen alle vil ha.
    shut: [[0, 12, 12, 2], [1, 12, 12, 2], [0, 19, 12, 2], [1, 21, 12, 2], [0, 12, 21, 2], [1, 12, 19, 2], [0, 19, 21, 2], [1, 21, 19, 2]],
    decks: [{ x: 15, y: 15, w: 3, h: 3, high: 1.1, ramps: [[16, 14, 's'], [16, 18, 'n']] }],
    start: [16, 20, 2], home: [16, 23, 0], sign: [16, 22],
    boxes: [[13, 14, 0.06, LOW], [19, 13, -0.12, TALL], [13, 19, 0.12, TALL], [19, 20, 0.24, LOW], [17, 11, 0.06, TALL], [10, 15, 0.06, TALL], [22, 18, -0.06, TALL], [11, 18, 0.18, LOW], [22, 15, 0.12, LOW], [14, 11, 0.18, LOW], [20, 22, -0.12, LOW], [13, 22, 0.12, LOW], [13, 16, 0, LOW], [20, 16, 0, LOW]],
    pickups: { ammo: [[14, 9], [22, 16], [10, 17], [18, 12], [14, 20], [19, 23]], nuts: [[20, 11], [12, 21], [13, 12]], bananas: [[9, 14], [23, 18], [20, 20]], bazooka: [[16, 10]], sword: [[12, 15]], hammer: [[20, 17]], bow: [[16, 16]], spears: [[14, 13]], pines: [[18, 19], [10, 20]], shield: [[21, 22]] },
    doors: [[13, 9], [19, 9], [9, 16], [23, 16], [13, 23], [20, 22], [10, 13], [22, 19]],
    places: [[13, 14], [19, 18], [16, 12], [11, 16], [21, 15], [16, 20], [12, 11], [18, 10]], golden: [[16, 16], [13, 17], [19, 15], [16, 9]],
    lamps: [],
  },
  // De tre banene ute. land er hvordan de er laget, se duellute.js. plugs er store kasser som stenger der resten av banen begynte.
  jungelen: {
    name: 'JUNGLE', land: 'jungelen',
    decks: [{ x: 14, y: 10, w: 2, h: 2, high: 1.1, ramps: [[13, 11, 'ø'], [16, 10, 'v']] }],
    start: [16, 23, 0], home: [16, 25, 2], sign: [16, 21],
    boxes: [[13, 22, 0.12, LOW], [18, 21, -0.18, TALL], [11, 20, 0.06, TALL], [20, 17, 0.12, LOW], [12, 15, -0.12, TALL], [17, 16, 0.18, LOW], [19, 13, 0.06, TALL], [11, 11, 0.2, LOW], [18, 9, -0.12, LOW], [13, 8, 0.06, TALL], [20, 24, 0.12, LOW], [10, 25, -0.06, LOW]],
    pickups: { ammo: [[11, 24], [19, 22], [13, 17], [20, 14], [10, 9], [18, 8], [15, 19], [15, 14]], nuts: [[10, 21], [20, 20], [15, 9]], bananas: [[12, 26], [18, 18], [10, 13]], bazooka: [[20, 10]], sword: [[14, 20]], hammer: [[10, 17]], bow: [[15, 11]], spears: [[17, 24]], pines: [[16, 13], [20, 26]], shield: [[12, 7]] },
    doors: [[9, 8], [21, 8], [15, 7], [9, 16], [21, 15], [10, 23], [21, 23], [18, 27]],
    places: [[12, 12], [18, 12], [12, 18], [18, 17], [16, 16], [12, 23], [19, 25], [16, 8]], golden: [[15, 11], [15, 17], [10, 14], [20, 18]],
    lamps: [],
  },
  ruinbyen: {
    name: 'RUINED CITY', land: 'ruinbyen',
    start: [15, 29, 0], home: [15, 31, 0], sign: [14.8, 27], plugs: Array.from({ length: 32 }, (_, x) => [x, 32]),
    boxes: [[14, 25, 0.12, TALL], [18, 23, -0.12, LOW], [15, 20, 0.18, LOW], [4, 28, 0.12, TALL], [5, 22, -0.12, LOW], [3, 19, 0.2, TALL], [9, 20, 0.12, LOW], [12, 19, -0.18, TALL], [20, 20, 0.12, TALL], [24, 20, -0.12, LOW], [28, 20, 0.12, TALL], [24, 25, 0.06, LOW], [26, 23, -0.12, TALL], [29, 26, 0.18, LOW], [9, 26, 0.06, LOW], [10, 30, 0.12, TALL]],
    pickups: { ammo: [[3, 24], [11, 28], [17, 21], [23, 22], [29, 22], [9, 18], [6, 26], [19, 26], [26, 25], [14, 24]], nuts: [[14, 28], [27, 18], [6, 30]], bananas: [[2, 18], [22, 26], [13, 22]], bazooka: [[27, 31]], sword: [[21, 24]], hammer: [[8, 23]], bow: [[16, 18]], spears: [[4, 31]], pines: [[19, 18], [11, 24]], shield: [[25, 27]] },
    doors: [[2, 30], [2, 20], [9, 31], [13, 18], [21, 18], [29, 18], [29, 25], [18, 30]],
    places: [[5, 25], [8, 28], [11, 21], [16, 23], [20, 19], [24, 23], [28, 23], [6, 18]], golden: [[22, 24], [9, 25], [16, 20], [26, 20]],
    lamps: [],
  },
  oya: {
    name: 'ISLAND', land: 'oya',
    decks: [{ x: 16, y: 5, w: 2, h: 1, high: 1, ramps: [[15, 5, 'ø'], [18, 5, 'v']] }],
    start: [20, 3, 3], home: [21, 3, 1], sign: [17.7, 3], plugs: [[9, 21], [10, 21], [21, 21], [22, 21]],
    boxes: [[11, 16, 0.12, LOW], [22, 20, -0.12, TALL], [9, 19, 0.12, LOW], [24, 17, 0.12, LOW], [8, 13, -0.12, TALL], [16, 13, 0.12, LOW], [23, 13, 0.18, LOW], [13, 10.6, 0.12, LOW], [20, 9, -0.12, TALL], [13, 9, 0.12, TALL], [10, 7, 0.12, LOW], [22, 6, -0.18, LOW], [17, 8, 0.06, LOW]],
    pickups: { ammo: [[13, 17], [20, 17], [8, 16], [24, 11], [14, 13], [12, 5], [16, 9], [22, 14], [16, 15]], nuts: [[25, 18], [11, 12], [21, 8]], bananas: [[9, 20], [19, 12], [16, 3]], bazooka: [[16, 11]], sword: [[14, 18]], hammer: [[25, 13]], bow: [[17, 5]], spears: [[7, 11]], pines: [[18, 14], [10, 8]], shield: [[20, 5]] },
    doors: [[8, 18], [24, 19], [7, 13], [25, 14], [9, 6], [23, 6], [16, 4], [12, 14]],
    places: [[12, 18], [20, 18], [17, 16], [11, 13], [19, 13], [15, 11], [13, 7], [20, 7]], golden: [[16, 13], [16, 6], [9, 12], [23, 16]],
    lamps: [],
  },
  // Gangene fra Endless halls. De er nye hver gang du kommer dit.
  uendelig: { name: 'ENDLESS HALLS', make: maze },
};
const LOOKS = [[1, 'varm'], [3, 'hvit'], [4, 'rod'], [1, 'gronn']];

// Nye ganger, åpnet så det er ringveier overalt og ingen blindveier, og med alt lagt ut så langt fra hverandre som det går.
function maze() {
  const [style, colour] = pick(LOOKS);
  const all = halls({ wide: 13, high: 11, style, colour, nooks: 0, solid: 4, open: 0.4, lamps: 1, flicker: 0.08, apart: 3 });
  const start = all.things.find((t) => t.type === 'start');
  const home = all.things.find((t) => t.type === 'portal');
  const inner = all.inside.filter((c) => c.y < start.y - 1);
  const ways = ({ x, y }) => [[true, x, y, x - 1, y], [true, x + 1, y, x + 1, y], [false, x, y, x, y - 1], [false, x, y + 1, x, y + 1]].filter(([, , , i, j]) => all.floorAt(i, j));
  for (const c of inner) {
    const shut = ways(c).filter(([v, x, y]) => all.edge(v, x, y));
    while (ways(c).length - shut.length < 2 && shut.length) { const [v, x, y] = shut.splice(Math.floor(Math.random() * shut.length), 1)[0]; (v ? all.wallV : all.wallH)[edgeIndex(x, y)] = 0; }
  }
  // Foran inngangen er det åpent, så skiltet og tavla får plass.
  for (const x of [start.x - 1, start.x, start.x + 1]) { all.floor[cellIndex(x, start.y - 2)] = style; all.wallH[edgeIndex(x, start.y - 1)] = 0; }
  for (const x of [start.x, start.x + 1]) all.wallV[edgeIndex(x, start.y - 2)] = 0;
  // Det neste stedet er alltid det som er lengst fra dem som er lagt ut.
  const used = [];
  const next = (from) => {
    const list = inner.filter((c) => !used.includes(c)).map((c) => [Math.min(9, ...from.map((o) => Math.hypot(o.x - c.x, o.y - c.y))) + Math.random(), c]).sort((a, b) => b[0] - a[0]);
    const [, c] = list[0];
    used.push(c);
    return c;
  };
  const lay = (many, first = []) => { const own = [...first]; for (let i = 0; i < many; i++) own.push(next(own.length ? own : [start])); return own.slice(first.length).map((c) => [c.x, c.y]); };
  // Et høyt sted midt i gangene, der det er åpent på to sider.
  const flat = inner.filter((c) => [-1, 0, 1].every((d) => all.floorAt(c.x + d, c.y)) && !all.edge(true, c.x, c.y) && !all.edge(true, c.x + 1, c.y) && Math.hypot(c.x - start.x, c.y - start.y) > 4);
  const top = flat.sort((a, b) => Math.hypot(a.x - 16, a.y - 14) - Math.hypot(b.x - 16, b.y - 14))[0];
  if (top) used.push(...inner.filter((c) => c.y === top.y && Math.abs(c.x - top.x) < 2));
  const [bazooka, hammer, sword, bow, shield] = lay(5);
  const pickups = { bazooka: [bazooka], hammer: [hammer], sword: [sword], bow: [bow], shield: [shield], ammo: lay(5), nuts: lay(3), bananas: lay(3), pines: lay(2), spears: lay(1) };
  const boxes = [];
  for (let tries = 0; tries < 300 && boxes.length < 11; tries++) {
    const { x, y } = pick(inner);
    if (![[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]].every((c) => all.floorAt(...c)) || y > start.y - 3 || boxes.some((b) => Math.hypot(b[0] - x, b[1] - y) < 2)) continue;
    if (top && Math.abs(y - top.y - 0.5) < 1 && Math.abs(x - top.x - 0.5) < 2) continue;
    if ([[true, x, y], [true, x, y - 1], [false, x, y], [false, x - 1, y]].some((e) => all.edge(...e))) continue;
    boxes.push([x, y, between(-0.2, 0.2), boxes.length % 2 ? TALL : LOW]);
  }
  return {
    all, keep: () => true, boxes, pickups, decks: top ? [{ x: top.x, y: top.y, w: 1, h: 1, high: 0.8, ramps: [[top.x - 1, top.y, 'ø'], [top.x + 1, top.y, 'v']] }] : [],
    start: [start.x, start.y, 0], home: [home.x, home.y, home.turn], sign: [start.x, start.y - 2],
    doors: lay(8), places: lay(7), golden: lay(3), lamps: [],
  };
}
export const KEYS = Object.keys(GROUNDS);
export const nameOf = (key) => GROUNDS[key].name;

// Den du valgte sist.
export function chosen() {
  let key = null;
  try { key = localStorage.getItem(CHOSEN); } catch { /* da er det den første */ }
  return GROUNDS[key] ? key : KEYS[0];
}
export function choose(key) { try { localStorage.setItem(CHOSEN, key); } catch { /* da huskes den ikke */ } }

// Hvor en rampe begynner og slutter: n er oppover mot mindre y, ø mot større x, s mot større y og v mot mindre x.
const WAYS = { n: [0, -1], ø: [1, 0], s: [0, 1], v: [-1, 0] };
function rise(deck, x, z) {
  const foot = deck.low ?? 0; // ute står de ikke på et flatt gulv
  const [cx, cy] = [x / CELL, z / CELL];
  if (cx >= deck.x && cx <= deck.x + deck.w && cy >= deck.y && cy <= deck.y + deck.h) return deck.high;
  for (const [rx, ry, way] of deck.ramps) {
    if (cx < rx || cx > rx + 1 || cy < ry || cy > ry + 1) continue;
    const [dx, dy] = WAYS[way];
    return foot + (deck.high - foot) * (dx ? (dx > 0 ? cx - rx : rx + 1 - cx) : dy > 0 ? cy - ry : ry + 1 - cy);
  }
  return -Infinity;
}

// Rekkverket rundt et høyt sted og langs rampene. Man kommer opp bare der rampene er.
function rails({ x, y, w, h, high, ramps, low }) {
  const list = [];
  const put = (ax, ay, bx, by, top) => list.push({ x: (ax + bx) * CELL / 2, z: (ay + by) * CELL / 2, turn: 0, wide: Math.abs(bx - ax) * CELL + THICK, deep: Math.abs(by - ay) * CELL + THICK, high: top, low, rail: true });
  const free = (cx, cy) => ramps.some(([rx, ry]) => rx === cx && ry === cy);
  for (let i = x; i < x + w; i++) { if (!free(i, y - 1)) put(i, y, i + 1, y, high + RAIL); if (!free(i, y + h)) put(i, y + h, i + 1, y + h, high + RAIL); }
  for (let j = y; j < y + h; j++) { if (!free(x - 1, j)) put(x, j, x, j + 1, high + RAIL); if (!free(x + w, j)) put(x + w, j, x + w, j + 1, high + RAIL); }
  for (const [rx, ry, way] of ramps) {
    if (WAYS[way][0]) { put(rx, ry, rx + 1, ry, high + 0.1); put(rx, ry + 1, rx + 1, ry + 1, high + 0.1); }
    else { put(rx, ry, rx, ry + 1, high + 0.1); put(rx + 1, ry, rx + 1, ry + 1, high + 0.1); }
  }
  return list;
}

// Rutene man kan gå til fra starten, der det også er plass til å stå midt i.
function around(bane, [sx, sy]) {
  const full = bane.furniture.crowded(0.36);
  const seen = new Set([cellIndex(sx, sy)]);
  for (const i of seen) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    for (const [dx, dy] of Object.values(WAYS)) {
      const j = cellIndex(x + dx, y + dy);
      if (!bane.floorAt(x + dx, y + dy) || seen.has(j) || full.has(j) || bane.cornerAt(x + dx, y + dy) || bane.things.some((t) => ['ild', 'portal'].includes(t.type) && t.x === x + dx && t.y === y + dy)) continue;
      if (dx ? bane.edge(true, Math.max(x, x + dx), y) : bane.edge(false, x, Math.max(y, y + dy))) continue;
      const [from, to] = [at([x, y]), at([x + dx, y + dy])];
      if (bane.furniture.clear(from.x, from.z, to.x, to.z, 0.34)) seen.add(j);
    }
  }
  seen.delete(cellIndex(sx, sy));
  return seen;
}

// Ute er bakken aldri flat, og murene følger ikke rutene.
function outdoors(bane, land) {
  bane.groundAt = land.earth;
  bane.air = land.air;
  bane.headroomAt = (x, z) => Math.min(land.roof?.(x, z) ?? Infinity, bane.groundAt(x, z) + 7);
  const cells = bane.wallsBetween.bind(bane);
  const { walls } = land;
  // Er kanten av banen åpen, som mot havet, flyr kulene videre ut.
  bane.wallsBetween = (ax, az, bx, bz, stop) => (land.open ? 0 : cells(ax, az, bx, bz, stop)) + (walls.some((w) => Furniture.crosses(w, ax, az, bx, bz)) ? 1 : 0);
  bane.build = (renderer) => land.build(renderer, bane);
}

// En bane som lages på nytt hver gang, har et tall med seg, som «uendelig:4711». Samme tall gir samme bane, så venner kan stå på den samme.
export const fresh = (key) => (GROUNDS[key].make ? `${key}:${1 + Math.floor(Math.random() * 999999)}` : key);
export const isGround = (id) => typeof id === 'string' && /^[a-z]+(:\d{1,6})?$/.test(id) && Boolean(GROUNDS[id.split(':')[0]]);

function same(seed, make) {
  const { random } = Math;
  let n = seed;
  Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return make(); } finally { Math.random = random; }
}

export async function build(which) {
  const id = which.includes(':') ? which : fresh(which);
  const [key, seed] = id.split(':');
  const it = GROUNDS[key];
  const g = it.make ? { name: it.name, ...same(Number(seed), it.make) } : it;
  const land = g.land && await (await import('./duellute.js')).LANDS[g.land]();
  const all = land?.all ?? g.all ?? (g.from === 'kopiene' ? new Bane() : Bane.from(await sameJson(new URL(`./rom/${g.from}.json`, import.meta.url))));
  const bane = new Bane();
  Object.assign(bane, { name: DUEL_NAME, key: 'duell', looks: g.ship ? 'kopiene' : null });
  const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && all.floorAt(x, y) > 0 && (!g.style || all.floorAt(x, y) === g.style) && (land || g.keep(x, y, all.floorAt(x, y)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside(x, y)) { bane.floor[cellIndex(x, y)] = all.floorAt(x, y); bane.corner[cellIndex(x, y)] = all.corner[cellIndex(x, y)]; }
  for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) {
    const here = inside(x, y);
    // Der resten av banen begynte, er det vegg nå.
    for (const [walls, vertical, other] of [[bane.wallV, true, inside(x - 1, y)], [bane.wallH, false, inside(x, y - 1)]]) if (here && other && [1, 2].includes(all.edge(vertical, x, y))) walls[edgeIndex(x, y)] = 1;
  }
  for (const [x, y, w, h, style = SHIP] of g.rooms ?? []) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = style;
  const edges = (list, value) => { for (const [vertical, x, y, many = 1] of list ?? []) for (let i = 0; i < many; i++) (vertical ? bane.wallV : bane.wallH)[vertical ? edgeIndex(x, y + i) : edgeIndex(x + i, y)] = value; };
  for (const [x, y] of g.square ?? []) bane.corner[cellIndex(x, y)] = 0;
  edges(g.shut, 1);
  edges(g.open, 0);

  const [[sx, sy, turn], [hx, hy, out]] = [g.start, g.home];
  bane.things = [
    { type: 'start', x: sx, y: sy, turn }, { type: 'portal', x: hx, y: hy, turn: out, colour: 'varm', to: 'martins-kart' },
    ...all.things.filter((t) => ['lampe', 'hus', 'ild'].includes(t.type) && inside(t.x, t.y)).map((t) => (t.mode ? { ...t, mode: t.mode === 'odelagt' ? 'flimrer' : t.mode } : t)),
    ...(g.things ?? []).map(([type, x, y]) => ({ type, x, y })),
  ];
  // Litt mer farge enn i historien, så du kjenner igjen hvor du er.
  for (const [x, y, colour] of g.lamps) {
    bane.things = bane.things.filter((t) => t.type !== 'lampe' || Math.abs(t.x - x) + Math.abs(t.y - y) > 1);
    bane.things.push({ type: 'lampe', x, y, colour, mode: 'lyser' });
  }
  bane.settings = { darkness: 0.1, fog: 0.08, fogColour: 'gra', music: '', surprises: 0, danger: 0 };
  bane.friendly = true; // ingen monstre og ingen skremmer her

  // Høydene: bakkene som var der, og de nye stedene med ramper.
  bane.hills = all.hills.filter((b) => !b.ghost);
  if (land) outdoors(bane, land);
  const decks = (g.decks ?? []).map((d) => {
    if (!land) return d;
    const spots = [[d.x, d.y], [d.x + d.w, d.y], [d.x, d.y + d.h], [d.x + d.w, d.y + d.h], ...d.ramps.map(([x, y]) => [x + 0.5, y + 0.5])].map(([x, y]) => bane.groundAt(x * CELL, y * CELL));
    return { ...d, low: Math.min(...spots), high: Math.max(...spots) + d.high };
  });
  if (decks.length) {
    const hills = bane.groundAt.bind(bane);
    // Gulvet i banen tegnes flatt, og plankene legges oppå. Derfor er de høye stedene av mens banen bygges, se Duel.
    bane.groundAt = (x, z) => (bane.raised ? decks.reduce((high, d) => Math.max(high, rise(d, x, z)), hills(x, z)) : hills(x, z));
    bane.raised = true;
  }
  const pickups = Object.entries(g.pickups).flatMap(([kind, list]) => list.map((c) => ({ kind, ...at(c) })));
  const lists = Object.fromEntries(['doors', 'golden', 'places'].map((name) => [name, g[name].map(at)]));
  const busy = [g.start, g.home, ...Object.values(g.pickups).flat(), ...g.doors, ...g.places, ...g.golden, ...decks.flatMap((d) => d.ramps)];
  if (g.ship) {
    const { dressShip } = await import('./innredning.js');
    dressShip(bane, { keep: [...busy, ...decks.flatMap((d) => Array.from({ length: d.w * d.h }, (_, i) => [d.x + i % d.w, d.y + Math.floor(i / d.w)]))], watched: 0 });
    for (const w of bane.fittings.windows) w.view = 0; // ingen som banker på ruta mens du spiller
  }
  if (key === 'bum') (await import('./stueting.js')).moveIn(bane);
  const crates = [...g.boxes, ...(g.plugs ?? []).map(([x, y]) => [x + 0.5, y + 0.5, 0, HUGE])].map(([x, y, side, size]) => { const p = { x: x * CELL, z: y * CELL }; const low = bane.groundAt(p.x, p.z); return { ...p, turn: side, deep: size.wide, wide: size.wide, tall: size.high, low, high: low + size.high }; });
  const fences = [...decks.flatMap(rails), ...(land?.fences ?? [])];
  // Det som sto der fra før, er målt fra gulvet. Her trengs høyden slik den er på banen.
  const old = (bane.furniture?.boxes ?? []).map((b) => ({ ...b, high: b.high + bane.groundAt(b.x, b.z) }));
  bane.furniture = new Furniture([...old, ...crates, ...fences, ...(land ? [...land.walls, ...land.posts] : [])]);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  // Alt som ligger eller kommer inn et sted, må ha plass. Står det noe der, flyttes det til den nærmeste ledige ruta.
  const guide = land && new Paths(bane);
  const spare = guide ? guide.reached(...Object.values(at(g.start))) : [...around(bane, g.start)].map((i) => at([i % SIZE, Math.floor(i / SIZE)]));
  const taken = new Set();
  const settle = (p, alone) => {
    const far = (o) => Math.hypot(o.x - p.x, o.z - p.z);
    const best = spare.reduce((a, b) => ((alone && taken.has(b)) || (a && far(a) <= far(b)) ? a : b), null);
    if (alone) taken.add(best);
    return Object.assign(p, { x: best.x, z: best.z });
  };
  for (const p of pickups) settle(p, true);
  for (const p of Object.values(lists).flat()) settle(p, false);
  const spots = [...lists.places, ...lists.doors];
  bane.duel = {
    key, id, name: g.name, guide, crates, fences, decks, slopes: land?.slopes ?? [], walls: land?.walls ?? [], mood: land?.mood ?? 'by', pickups, ...lists, places: spots, sign: at(g.sign), start: at(g.start),
    middle: { x: spots.reduce((s, p) => s + p.x, 0) / spots.length, z: spots.reduce((s, p) => s + p.z, 0) / spots.length },
  };
  bane.raised = false;
  return bane;
}

// Kartet av en bane, sett ovenfra, til tavla der du velger.
const plans = new Map();
export function plan(key) {
  if (!plans.has(key)) plans.set(key, build(key).then((bane) => {
    const lines = [];
    const cells = [];
    for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) {
      if (bane.floorAt(x, y)) cells.push([x, y, bane.floorAt(x, y)]);
      if (bane.edge(true, x, y)) lines.push([x, y, x, y + 1]);
      if (bane.edge(false, x, y)) lines.push([x, y, x + 1, y]);
    }
    for (const w of bane.duel.walls) { const [a, b] = [Math.cos(w.turn) * w.wide / 2, -Math.sin(w.turn) * w.wide / 2]; lines.push([w.x - a, w.z - b, w.x + a, w.z + b].map((v) => v / CELL)); }
    return { name: bane.duel.name, cells, lines, decks: bane.duel.decks };
  }).catch((error) => { plans.delete(key); throw error; }));
  return plans.get(key);
}
