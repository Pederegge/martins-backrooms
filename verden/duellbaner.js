// Banene man kan spille Gun Ape PvP på. De er klipt ut av banene i historien, uten dem med vann.
// Hver bane er en ring av rom og ganger med minst to veier ut av alle steder, et høyt sted man kan ta og miste, kasser i passe avstand, og våpen som alltid ligger på samme sted.
// Alle mål her er i ruter: [24, 4] er ruta, og [23.1, 7.3] er et punkt inne i ei rute.
import { HOMES, both, buildVillage, coverBoxes, village } from './duelleng.js';
import { Bane, CELL, SHIP, SIZE, cellIndex, edgeIndex } from './bane.js';
import { DUEL_BUBBLE, DUEL_NAME } from './lett.js';
import { Levels, lofts, raise } from './duellhoyder.js';
import { Paths } from './duellvei.js';
import { newSeed, same } from './froe.js';
import { legsOf, swings } from './duelltau.js';
import { halls } from './ganger.js';
import { Furniture } from './moebler.js';
import { sameJson } from './samme.js';
import { RICH } from './svake.js';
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
// lofts: dekk man kan gå både oppå og under { rects: [[x, y, w, h]], ramps: [[x, y, veien opp]] }. En rampe er to ruter lang, og stedet er der den begynner. Se duellhoyder.js.
// Et våpen eller en ammokasse med et tredje tall ligger oppe på loftet.
// start og home er der du kommer inn og portalen hjem, sign er skiltet. lamps kommer i tillegg til dem som er der fra før.
const TANKS = [[13, 18, 7, 7], [22, 7, 7, 7]]; // de to høye hallene i COPY LAB
const GROUNDS = {
  betong: {
    name: 'BUNKER', from: 'martins-kart', style: 3, keep: (x, y) => x >= 15 && y <= 14,
    // Rommet i midten har fire innganger, og hallen rundt er ringen.
    shut: [[0, 21, 6, 2], [0, 24, 6, 2], [0, 21, 9, 1], [0, 23, 9, 3], [1, 21, 6, 1], [1, 21, 8, 1], [1, 26, 6, 2]],
    open: [[1, 24, 13], [1, 26, 3], [0, 16, 5], [1, 28, 3], [1, 27, 12]],
    decks: [{ x: 15, y: 8, w: 2, h: 1, high: 1, ramps: [[17, 8, 'v'], [15, 9, 'n']] }, { x: 28, y: 12, w: 1, h: 2, high: 0.8, ramps: [[28, 11, 's'], [29, 13, 'v']] }],
    square: [[15, 9], [15, 10]], // her går rampen opp, og de skrå veggene sperret den
    rooms: [[20, 15, 11, 7, 3], [16, 11, 1, 8, 3], [17, 18, 3, 1, 3], [18, 13, 2, 1, 3], [18, 14, 1, 4, 3]],
    lofts: [{ rects: [[20, 15, 2, 7], [22, 18, 6, 1], [28, 17, 3, 3]], ramps: [[23, 21, 'v'], [28, 21, 'n']] }],
    start: [24, 2, 2], home: [24, 0, 0], sign: [24, 4],
    boxes: [[22, 5, 0.06, TALL], [27, 6, 0.18, LOW], [19, 5, -0.12, LOW], [19, 7, 0.06, TALL], [20, 10, 0.24, LOW], [23, 7, 0.12, LOW], [25, 10, 0.09, TALL], [28, 9, -0.15, LOW], [29, 7, 0.06, TALL], [30, 9, 0.21, LOW], [21, 13, 0.06, TALL], [26, 12, -0.18, LOW], [24, 17, 0.12, TALL], [27, 17, -0.06, LOW], [26, 20, 0.06, TALL], [24, 21, 0.12, LOW], [30, 16, 0.18, LOW], [23, 16, 0.1, LOW]],
    pickups: { ammo: [[18, 4], [28, 3], [22, 7], [21, 13], [24, 8], [15, 8], [25, 16], [26, 21], [16, 15]], nuts: [[17, 10], [20, 4], [29, 6], [20, 19]], bananas: [[17, 3], [25, 14], [30, 9], [29, 16]], bazooka: [[31, 7]], sword: [[26, 13]], hammer: [[28, 9]], bow: [[20, 16, 1]], spears: [[27, 4]], pines: [[20, 13], [24, 10], [29, 18, 1]], shield: [[28, 13]] },
    doors: [[17, 4], [30, 8], [16, 10], [29, 14], [20, 13], [28, 4], [23, 13], [19, 5], [30, 20], [16, 17], [22, 16], [27, 15]],
    places: [[27, 12], [25, 4], [31, 6], [20, 9], [27, 9], [18, 6], [22, 10], [27, 20], [25, 16], [30, 15]], golden: [[23, 7], [18, 9], [27, 6], [22, 12]],
    lamps: [[21, 4, 'varm'], [23, 7, 'rod'], [25, 9, 'varm'], [18, 7, 'bla'], [16, 9, 'bla'], [17, 4, 'bla'], [30, 7, 'rod'], [28, 5, 'varm'], [28, 9, 'rod'], [28, 3, 'gronn'], [22, 13, 'lilla'], [29, 13, 'gronn'], [28, 11, 'varm'], [25, 13, 'varm'], [24, 16, 'varm'], [27, 16, 'bla'], [24, 20, 'varm'], [27, 20, 'rod'], [30, 15, 'gronn'], [30, 21, 'varm'], [22, 16, 'varm'], [16, 12, 'rod'], [16, 15, 'rod'], [17, 18, 'varm'], [18, 15, 'bla']],
  },
  gule: {
    name: 'YELLOW HALLS', from: 'martins-kart', keep: (x, y, s) => (s === 1 && x <= 15 && y >= 8 && y <= 24) || (s === 3 && x <= 11 && y >= 17),
    // Gangen i vest knytter hallen sammen med betongrommet i sør.
    rooms: [[1, 19, 2, 4, 3], [16, 12, 7, 1, 1], [17, 13, 7, 8, 1], [14, 20, 3, 1, 1], [14, 22, 6, 1, 1], [19, 21, 1, 1, 1]], square: [[2, 22], [1, 23], [9, 19], [10, 18]], open: [[1, 2, 22], [1, 4, 17], [1, 10, 21, 2], [0, 11, 12], [0, 3, 12]],
    shut: [[1, 7, 16, 1], [0, 17, 13, 4]],
    decks: [{ x: 7, y: 9, w: 2, h: 2, high: 1, ramps: [[6, 9, 'ø'], [9, 10, 'v']] }, { x: 5, y: 24, w: 2, h: 1, high: 0.8, ramps: [[4, 24, 'ø'], [7, 24, 'v']] }],
    lofts: [{ rects: [[17, 19, 7, 2], [22, 15, 2, 4]], ramps: [[17, 17, 's'], [20, 15, 'ø']] }],
    start: [14, 14, 3], home: [15, 14, 1], sign: [11.5, 14],
    boxes: [[4, 11, 0.06, TALL], [11, 9, 0.24, LOW], [11, 11, -0.12, TALL], [3, 13, 0.12, LOW], [6, 14, 0.06, TALL], [10, 15, 0.18, LOW], [13, 13, -0.06, LOW], [2, 15, 0.12, LOW], [6, 17, 0.12, LOW], [10, 19, 0.3, TALL], [12, 21, 0.06, LOW], [3, 23, 0.12, TALL], [9, 23, -0.12, LOW], [3, 26, 0.06, LOW], [9, 26, 0.18, TALL], [19, 16, 0.12, TALL], [21, 18, -0.1, LOW], [20, 14, 0.06, LOW], [18, 15, 0.2, LOW], [21, 17, 0.06, TALL]],
    pickups: { ammo: [[5, 8], [12, 9], [0, 14], [9, 25], [6, 27], [9, 23], [8, 9], [19, 14], [16, 12], [16, 22]], nuts: [[2, 9], [13, 15], [2, 24], [22, 20]], bananas: [[1, 17], [12, 22], [3, 15], [20, 17]], bazooka: [[10, 18]], sword: [[6, 13]], hammer: [[8, 15]], bow: [[23, 16, 1]], spears: [[7, 12]], pines: [[11, 20], [2, 21], [18, 20, 1]], shield: [[5, 24]] },
    doors: [[2, 9], [12, 9], [0, 12], [1, 18], [2, 25], [8, 24], [11, 23], [14, 12], [22, 13], [15, 22], [18, 19]],
    places: [[5, 11], [10, 11], [4, 13], [12, 12], [5, 16], [9, 17], [3, 27], [6, 22], [18, 15], [20, 13], [20, 18]], golden: [[8, 10], [6, 24], [1, 20], [10, 16], [21, 19, 1]],
    lamps: [[3, 9, 'varm'], [8, 8, 'varm'], [12, 10, 'gronn'], [1, 14, 'varm'], [6, 13, 'varm'], [10, 13, 'varm'], [14, 13, 'varm'], [7, 16, 'varm'], [2, 17, 'rod'], [1, 20, 'rod'], [10, 19, 'gronn'], [11, 22, 'varm'], [3, 23, 'bla'], [8, 23, 'bla'], [5, 26, 'bla'], [18, 14, 'varm'], [21, 14, 'gronn'], [19, 17, 'varm'], [21, 17, 'varm'], [18, 12, 'varm'], [21, 12, 'rod'], [17, 22, 'varm'], [19, 21, 'rod'], [15, 20, 'gronn']],
  },
  romskip: {
    name: 'SPACESHIP', from: 'romskip', keep: (x, y) => x >= 11 && y <= 20 && !(x <= 12 && y >= 6),
    rooms: [[11, 6, 1, 11], [12, 15, 1, 2], [5, 3, 6, 1], [5, 4, 1, 2], [3, 6, 7, 8], [10, 9, 1, 1], [7, 14, 1, 3], [8, 16, 3, 1], [18, 8, 10, 1]], ship: true,
    decks: [{ x: 15, y: 14, w: 3, h: 2, high: 1, ramps: [[16, 13, 's'], [16, 16, 'n']] }, { x: 16, y: 1, w: 2, h: 1, high: 0.9, ramps: [[15, 1, 'ø'], [18, 1, 'v']] }],
    lofts: [{ rects: [[3, 6, 2, 8], [5, 9, 3, 1], [8, 8, 2, 4]], ramps: [[6, 13, 'v'], [9, 13, 'n']] }],
    start: [16, 17, 2], home: [16, 20, 0], sign: [16, 19],
    boxes: [[12, 4, 0.06, TALL], [16, 4, 0.18, LOW], [19, 4, -0.12, TALL], [22, 5, 0.06, LOW], [17, 8, 0.06, LOW], [25, 4, 0.12, LOW], [29, 7, -0.06, LOW], [26, 13, 0.12, TALL], [27, 16, -0.18, LOW], [26, 18, 0.06, TALL], [16, 12, 0.06, LOW], [20, 17, 0.18, TALL], [14, 18, -0.12, LOW], [22, 16, 0.06, LOW], [6, 8, 0.12, LOW], [8, 12, 0.06, TALL], [7, 11, -0.12, LOW], [7, 7, 0.2, TALL]],
    pickups: { ammo: [[12, 2], [20, 4], [27, 6], [24, 12], [28, 13], [11, 10], [17, 1], [6, 8], [22, 8], [8, 3], [9, 16]], nuts: [[15, 5], [26, 18], [14, 16], [5, 12]], bananas: [[21, 2], [27, 11], [14, 19], [7, 6]], bazooka: [[19, 13]], sword: [[24, 4]], hammer: [[17, 15]], bow: [[3, 7, 1]], spears: [[17, 7]], pines: [[22, 15], [13, 4], [9, 10, 1]], shield: [[11, 13]] },
    doors: [[12, 2], [21, 2], [27, 4], [28, 12], [24, 18], [19, 19], [11, 14], [14, 12], [9, 6], [5, 4], [7, 13]],
    places: [[14, 4], [18, 5], [28, 8], [24, 14], [27, 17], [19, 12], [14, 18], [16, 7], [6, 7], [6, 11]], golden: [[16, 14], [26, 14], [18, 3], [11, 8], [3, 12, 1]],
    lamps: [[12, 3, 'lilla'], [16, 4, 'hvit'], [21, 4, 'rod'], [25, 3, 'hvit'], [27, 6, 'bla'], [28, 9, 'hvit'], [24, 12, 'gronn'], [27, 13, 'hvit'], [25, 17, 'hvit'], [21, 15, 'bla'], [18, 12, 'hvit'], [14, 14, 'lilla'], [18, 18, 'hvit'], [14, 18, 'gronn'], [11, 8, 'rod'], [11, 13, 'hvit'], [16, 8, 'hvit'], [6, 7, 'rod'], [6, 11, 'hvit'], [8, 13, 'lilla'], [9, 7, 'bla'], [7, 15, 'rod'], [9, 16, 'hvit'], [6, 3, 'bla'], [9, 3, 'hvit'], [20, 8, 'rod'], [25, 8, 'bla']],
  },
  kopiene: {
    name: 'COPY LAB', from: 'kopiene', keep: () => false, ship: true,
    rooms: [[13, 18, 7, 7], [20, 20, 3, 2], [23, 17, 6, 7], [25, 14, 2, 3], [22, 7, 7, 7], [20, 11, 2, 2], [20, 8, 2, 1], [16, 13, 2, 5], [13, 7, 7, 6], [4, 12, 7, 9], [10, 9, 3, 1], [10, 10, 1, 2], [10, 21, 3, 1], [11, 16, 5, 1]],
    shut: [[0, 23, 20, 2], [1, 26, 18, 2], [0, 14, 10, 2], [0, 17, 10, 2], [1, 25, 9, 2], [0, 25, 11, 2]],
    decks: [{ x: 15, y: 20, w: 3, h: 2, high: 1, ramps: [[14, 21, 'ø'], [18, 20, 'v']] }, { x: 28, y: 10, w: 1, h: 2, high: 0.8, ramps: [[28, 9, 's'], [28, 12, 'n']] }],
    lofts: [{ rects: [[6, 15, 3, 3], [4, 13, 1, 7], [5, 16, 1, 1]], ramps: [[7, 19, 'n'], [8, 13, 's']] }],
    start: [16, 24, 0], home: [14, 24, 1], sign: [16, 22],
    boxes: [[19, 24, 0.18, LOW], [21, 21, 0.06, LOW], [24, 18, 0.12, TALL], [27, 21, -0.12, TALL], [25, 23, 0.12, LOW], [23, 9, 0.06, LOW], [27, 8, -0.12, TALL], [23, 12, 0.12, TALL], [18, 9, 0.12, LOW], [15, 8, -0.06, TALL], [16, 12, 0.18, LOW], [17, 15, 0.06, LOW], [6, 15, 0.12, LOW], [9, 19, 0.06, TALL], [10, 14, -0.12, TALL], [6, 20, 0.18, LOW], [10, 18, 0.06, LOW]],
    pickups: { ammo: [[13, 21], [21, 11], [24, 23], [26, 15], [23, 8], [14, 12], [28, 11], [9, 14], [10, 10], [13, 16], [5, 20]], nuts: [[19, 24], [28, 18], [19, 12], [10, 18]], bananas: [[23, 18], [27, 13], [16, 8], [6, 13]], bazooka: [[17, 14]], sword: [[19, 19]], hammer: [[13, 7]], bow: [[4, 14, 1]], spears: [[20, 21]], pines: [[24, 10], [28, 23], [7, 16, 1]], shield: [[17, 21]] },
    doors: [[13, 18], [19, 23], [28, 17], [24, 22], [28, 8], [23, 13], [13, 11], [19, 7], [4, 20], [10, 13], [5, 12]],
    places: [[18, 18], [14, 23], [24, 20], [28, 20], [25, 13], [22, 9], [17, 12], [13, 9], [9, 18], [6, 13], [9, 15]], golden: [[16, 20], [27, 19], [25, 8], [16, 11], [8, 16, 1]],
    lamps: [[14, 19, 'hvit'], [18, 19, 'hvit'], [14, 23, 'hvit'], [18, 22, 'lilla'], [21, 20, 'bla'], [24, 18, 'lilla'], [27, 18, 'hvit'], [24, 22, 'hvit'], [28, 22, 'gronn'], [26, 15, 'bla'], [23, 8, 'hvit'], [27, 8, 'lilla'], [24, 12, 'hvit'], [27, 12, 'gronn'], [20, 11, 'bla'], [18, 8, 'hvit'], [14, 8, 'hvit'], [14, 12, 'gronn'], [18, 11, 'hvit'], [16, 15, 'rod'], [6, 13, 'hvit'], [9, 13, 'gronn'], [9, 16, 'hvit'], [9, 19, 'hvit'], [6, 19, 'lilla'], [11, 9, 'rod'], [10, 11, 'hvit'], [13, 16, 'rod'], [11, 21, 'hvit']],
    things: [['tank', 23, 23], ['tank', 13, 24], ['tank', 22, 13], ['tank', 13, 12]],
  },
  bum: {
    // Ikke gressbanen fra historien, men en liten grend som er tegnet for å slåss i. Se duelleng.js.
    name: 'MEADOW', get all() { return village(); }, keep: () => true, dressed: true,
    // Møllebakken, og litt liv i gresset ellers: x, z, høyde, og hvor bred toppen og foten er.
    hills: [[32, 30, 2, 6.6, 10.6], [14, 17, 0.45, 1, 4.5], [50, 17, 0.45, 1, 4.5], [22, 45, 0.4, 1, 4], [42, 45, 0.4, 1, 4]],
    // Plattformen over gata med bru inn til bakken, og trappa ned i hagen.
    lofts: [{ rects: [[13, 8, 6, 2], [15, 10, 2, 2]], ramps: [[11, 8, 'ø'], [20, 8, 'v']], level: 2.33 }, { rects: [[15, 18, 2, 2]], ramps: [[15, 21, 'n'], [16, 21, 'n']], level: 2.33 }],
    // Postkassene og klesnorene står der yard() i eng.js setter dem, se bane.poles. x, z og bredde i meter, og høyden over bakken.
    posts: [...[[29.75, 22.9], [44.25, 35.1], [22.25, 35.1]].map((p) => [...p, 0.3, 1.3]), ...[[41.01, 38.96], [45.83, 38.1], [25.76, 23.16], [24.01, 18.59], [18.27, 42.4], [18.46, 37.5]].map((p) => [...p, 0.12, 2.2])],
    start: [7, 16, 2], home: [7, 21, 0], sign: [7, 18], boxes: [],
    pickups: { ammo: both([7, 10], [7, 19], [12, 10], [12, 17], [13, 22]), nuts: [...both([10, 14]), [15, 20]], bananas: [...both([12, 19]), [15, 12]], bazooka: [[16, 15]], sword: [[15, 22]], hammer: [[16, 9]], bow: [[16, 8, 1]], spears: [[16, 17]], pines: [...both([10, 11]), [15, 18, 1]], shield: [[15, 11, 1]] },
    doors: both([6, 12], [6, 17], [7, 8], [8, 21], [13, 22], [10, 8]),
    camps: both([6, 14]), calm: both(...[11, 11.5, 12, 12.5, 13].flatMap((x) => [12, 13, 14, 15, 16].map((y) => [x, y])), ...[6, 6.5, 7, 7.5, 8].flatMap((x) => [11, 12, 13, 14, 15, 16].map((y) => [x, y]))), // leirene, og der det ikke skal henge tau
    places: both([6, 14], [10, 9], [9, 19], [12, 13], [14, 19], [11, 21]), golden: [[15, 14], [15, 8, 1], [16, 20], ...both([12, 16])],
    lamps: [],
  },
  arena: {
    name: 'COLOSSEUM', from: 'arena', keep: (x, y) => x >= 9 && x <= 23 && y >= 9 && y <= 23,
    // Fire hjørner av stein rundt midten: utenfor dem er ringen, innenfor er haugen alle vil ha.
    shut: [[0, 12, 12, 2], [1, 12, 12, 2], [0, 19, 12, 2], [1, 21, 12, 2], [0, 12, 21, 2], [1, 12, 19, 2], [0, 19, 21, 2], [1, 21, 19, 2]],
    lofts: [{ rects: [[15, 15, 3, 3], [12, 16, 3, 1], [18, 16, 3, 1], [10, 15, 2, 3], [21, 15, 2, 3]], ramps: [[16, 13, 's'], [16, 19, 'n'], [11, 13, 's'], [21, 19, 'n']] }],
    start: [16, 20, 2], home: [16, 23, 0], sign: [16, 22],
    boxes: [[13, 14, 0.06, LOW], [19, 13, -0.12, TALL], [13, 19, 0.12, TALL], [19, 20, 0.24, LOW], [17, 11, 0.06, TALL], [10, 15, 0.06, TALL], [22, 18, -0.06, TALL], [11, 18, 0.18, LOW], [22, 15, 0.12, LOW], [14, 11, 0.18, LOW], [20, 22, -0.12, LOW], [13, 22, 0.12, LOW], [13, 16, 0, TALL], [19, 16, 0, TALL], [17, 21, 0.12, TALL], [12, 14, 0.1, TALL], [20, 18, -0.1, TALL], [15, 12, -0.1, TALL]],
    pickups: { ammo: [[14, 9], [22, 16], [10, 17], [18, 12], [14, 20], [19, 23]], nuts: [[20, 11], [12, 21], [13, 12]], bananas: [[9, 14], [23, 18], [20, 20]], bazooka: [[16, 10]], sword: [[16, 12]], hammer: [[16, 20]], bow: [[16, 16, 1]], spears: [[14, 13]], pines: [[10, 16, 1], [18, 19], [10, 20]], shield: [[22, 16, 1]] },
    doors: [[13, 9], [19, 9], [9, 16], [23, 16], [13, 23], [20, 22], [10, 13], [22, 19]],
    camps: [[9, 16], [23, 16]], places: [[13, 14], [19, 18], [16, 12], [12, 18], [20, 14], [16, 20], [12, 11], [18, 10]], golden: [[16, 16, 1], [13, 17], [19, 15], [16, 9]],
    lamps: [],
  },
  // De tre banene ute. land er hvordan de er laget, se duellute.js. plugs er store kasser som stenger der resten av banen begynte.
  jungelen: {
    name: 'JUNGLE', land: 'jungelen',
    decks: [{ x: 14, y: 10, w: 2, h: 2, high: 1.1, ramps: [[13, 11, 'ø'], [16, 10, 'v']] }],
    lofts: [{ rects: [[12, 16, 6, 1], [14, 15, 1, 1]], ramps: [[19, 16, 'v'], [14, 13, 's']] }],
    start: [16, 23, 0], home: [16, 25, 2], sign: [16, 21],
    boxes: [[13, 22, 0.12, LOW], [18, 21, -0.18, TALL], [11, 20, 0.06, TALL], [20, 17, 0.12, LOW], [12, 15, -0.12, TALL], [17, 16, 0.18, LOW], [19, 13, 0.06, TALL], [11, 11, 0.2, LOW], [18, 9, -0.12, LOW], [13, 8, 0.06, TALL], [20, 24, 0.12, LOW], [10, 25, -0.06, LOW]],
    pickups: { ammo: [[11, 24], [19, 22], [13, 17], [20, 10], [10, 9], [18, 8], [15, 19], [15, 14]], nuts: [[10, 17], [20, 20], [15, 9]], bananas: [[12, 26], [18, 18], [10, 13]], bazooka: [[20, 14]], sword: [[15, 17]], hammer: [[10, 21]], bow: [[15, 11]], spears: [[17, 24], [16, 16, 1]], pines: [[14, 15, 1], [16, 13], [20, 26]], shield: [[12, 7]] },
    doors: [[9, 8], [21, 8], [15, 7], [9, 16], [21, 15], [10, 23], [21, 23], [18, 27]],
    camps: [[9, 8], [18, 27]], places: [[12, 12], [18, 12], [12, 18], [18, 17], [16, 18], [12, 23], [19, 25], [16, 8]], golden: [[15, 11], [15, 17], [10, 14], [20, 18]],
    lamps: [],
  },
  ruinbyen: {
    name: 'RUINED CITY', land: 'ruinbyen',
    // Loftet går langs parkeringshuset, ikke under dekket. Der var det bare 90 cm til taket, og man slo hodet i toppen av rampen.
    lofts: [{ rects: [[5, 21, 4, 1]], ramps: [[3, 21, 'ø'], [10, 21, 'v'], [8, 19, 's']] }, { rects: [[24, 22, 4, 1]], ramps: [[22, 22, 'ø'], [27, 20, 's']] }],
    start: [15, 29, 0], home: [15, 31, 0], sign: [14.8, 27], plugs: Array.from({ length: 32 }, (_, x) => [x, 32]),
    boxes: [[9, 20, 0.12, LOW], [24, 25, 0.06, LOW], [29, 26, 0.18, LOW], [9, 26, 0.06, LOW], [10, 30, 0.12, TALL], [4, 28, 0.12, TALL]],
    pickups: { ammo: [[9, 18], [3, 24], [11, 28], [13, 22], [23, 22], [29, 22], [8, 23], [6, 26], [21, 24], [26, 25], [14, 24]], nuts: [[14, 28], [27, 18], [6, 30]], bananas: [[2, 18], [22, 26], [27, 31]], bazooka: [[17, 21]], sword: [[19, 26]], hammer: [[16, 18]], bow: [[16, 23]], spears: [[4, 31]], pines: [[26, 22, 1], [8, 21, 1], [19, 18], [11, 24]], shield: [[25, 27]] },
    doors: [[2, 30], [2, 20], [9, 31], [13, 18], [21, 18], [29, 18], [29, 25], [18, 30]],
    camps: [[3, 24], [28, 24]], places: [[5, 25], [8, 28], [11, 21], [15, 24], [20, 19], [24, 23], [28, 23], [6, 18]], golden: [[22, 24], [9, 25], [16, 20], [26, 20]],
    lamps: [],
  },
  oya: {
    name: 'ISLAND', land: 'oya',
    decks: [{ x: 16, y: 5, w: 2, h: 1, high: 1, ramps: [[15, 5, 'ø'], [18, 5, 'v']] }],
    lofts: [{ rects: [[13, 15, 5, 1]], ramps: [[11, 15, 'ø'], [19, 15, 'v']] }, { rects: [[10, 6, 4, 1]], ramps: [[8, 6, 'ø'], [15, 6, 'v']] }],
    start: [20, 3, 3], home: [21, 3, 1], sign: [17.7, 3], plugs: [[9, 21], [10, 21], [21, 21], [22, 21]],
    boxes: [[11, 16, 0.12, LOW], [22, 20, -0.12, TALL], [9, 19, 0.12, LOW], [24, 17, 0.12, LOW], [8, 13, -0.12, TALL], [16, 13, 0.12, LOW], [23, 13, 0.18, LOW], [13, 10.6, 0.12, LOW], [20, 9, -0.12, TALL], [13, 9, 0.12, TALL], [10, 7, 0.12, LOW], [22, 6, -0.18, LOW], [17, 8, 0.06, LOW]],
    pickups: { ammo: [[17, 5], [13, 17], [25, 13], [8, 16], [24, 11], [14, 13], [12, 5], [16, 9], [22, 14], [16, 15]], nuts: [[25, 18], [11, 12], [21, 8]], bananas: [[9, 20], [19, 12], [16, 3]], bazooka: [[16, 11]], sword: [[18, 14]], hammer: [[20, 17]], bow: [[16, 15, 1]], spears: [[7, 11]], pines: [[12, 6, 1], [14, 18], [10, 8]], shield: [[20, 5]] },
    doors: [[8, 18], [24, 19], [7, 13], [25, 14], [9, 8], [23, 6], [16, 4], [12, 14]],
    places: [[12, 18], [20, 18], [17, 16], [11, 13], [19, 13], [15, 11], [13, 7], [20, 7]], golden: [[16, 13], [16, 6], [9, 12], [23, 16]],
    lamps: [],
  },
  // Skytebanen i kokosnøttmodusen, se skytebane.js. Den er ikke med blant banene man velger. Våpnene ligger på stubbene.
  skyting: {
    name: 'GUN RANGE', land: 'jungelen', own: true,
    start: [16, 23, 0], home: [19, 25, 2], sign: [16, 21],
    range: { tables: Array.from({ length: 9 }, (_, i) => ({ x: 33 + (i - 4) * 1.55, z: 41.6 })), high: 0.5 }, boxes: [],
    pickups: {}, doors: [[16, 24]], places: [[16, 23]], golden: [[16, 25]], lamps: [],
  },
  // Den samme plassen i mesterskapet. Der får du våpenet i hånden, så det ligger bare en lav stokk der man skal stå bak.
  mesterskap: {
    name: 'CHAMPIONSHIP', land: 'jungelen', own: true,
    start: [16, 23, 0], home: [19, 25, 2], sign: [16, 21],
    range: { log: { x: 33, y: 0.1, z: 42.2, thick: 0.8, lean: 0 } }, boxes: [],
    pickups: {}, doors: [[16, 24]], places: [[16, 23]], golden: [[16, 25]], lamps: [],
  },
  // Øya i ESCAPE, se romningsoy.js. Tårnet i midten har tre veier opp, og broa går til ryggen i øst.
  romning: {
    name: 'ESCAPE', land: 'romning', own: true,
    lofts: [{ rects: [[15, 14, 2, 2], [17, 15, 6, 1]], ramps: [[13, 15, 'ø'], [15, 17, 'n'], [16, 12, 's']], level: 2.6 }],
    start: [15, 4, 2], home: [21, 4, 3], sign: [16, 7], boxes: [],
    pickups: {}, doors: [[16, 7]], places: [[16, 7]], golden: [[16, 7]], lamps: [],
  },
  // Bassengene i de hvite flisgangene. Bare i Sandbox, for i Gun Ape PvP skal ingen svømme.
  basseng: { name: 'POOLS', make: () => ({ ...maze(2), air: { fogColour: 'bla', darkness: 0.04, fog: 0.05 } }), wet: true },
  // Gangene fra Endless halls. De er nye hver gang du kommer dit.
  uendelig: { name: 'ENDLESS HALLS', make: maze, down: true },
  // Den store jungelen fra lobbyen. Den er mye større enn de andre og lages i sandjungel.js, så den er bare i Sandbox.
  villmark: { name: 'BIG JUNGLE', wet: true, wild: true },
};
const LOOKS = [[1, 'varm'], [3, 'hvit'], [4, 'rod'], [1, 'gronn']];
// I Sandbox går det an å gå videre ned, og der ser etasjene ut slik etter tur: stil, farge, tåke og mørke.
const DEEP = [[2, 'hvit', 'gra', 0.18], [3, 'bla', 'bla', 0.16], [4, 'rod', 'rod', 0.18], [5, 'bla', 'bla', 0.12], [1, 'varm', 'gul', 0.14]];
const WIDEST = 21; // så store blir etasjene
const TILES = 2;   // de hvite flisene. Der er det alltid bassenger
// Bassengene: bredde og dybde, og hvor mye av det i midten som er så dypt at man svømmer. Får ikke det ene plass, prøves det neste.
const POOLS = [[[7, 5, 1], [6, 5, 1], [5, 5, 1], [5, 4, 1], [4, 4, 1]], [[4, 3], [3, 3], [3, 2]], [[4, 3], [3, 3], [3, 2]], [[3, 3], [3, 2]]];

// Graver bassengene og tar bort veggene over dem. Svarer med rutene de har tatt.
function dig(all, inner, used, start) {
  const cell = new Map(inner.map((c) => [cellIndex(c.x, c.y), c]));
  const taken = [];
  for (const sizes of POOLS) {
    for (const [a, b, rim] of sizes) {
      const spots = [];
      for (const { x, y } of inner) for (const [w, h] of a === b ? [[a, b]] : [[a, b], [b, a]]) {
        const cells = Array.from({ length: w * h }, (_, i) => cell.get(cellIndex(x + i % w, y + Math.floor(i / w))));
        if (y + h > start.y - 3 || cells.some((c) => !c || used.includes(c)) || taken.some((c) => c.x >= x - 1 && c.x <= x + w && c.y >= y - 1 && c.y <= y + h)) continue;
        spots.push({ x, y, w, h, cells });
      }
      if (!spots.length) continue;
      const { x, y, w, h, cells } = pick(spots);
      for (const c of cells) {
        const deep = rim && c.x >= x + rim && c.x < x + w - rim && c.y >= y + rim && c.y < y + h - rim;
        all.water[cellIndex(c.x, c.y)] = deep ? 2 : 1;
        if (c.x > x) all.wallV[edgeIndex(c.x, c.y)] = 0;
        if (c.y > y) all.wallH[edgeIndex(c.x, c.y)] = 0;
      }
      taken.push(...cells);
      break;
    }
  }
  return taken;
}

// Nye ganger, åpnet så det er ringveier overalt og ingen blindveier, og med alt lagt ut så langt fra hverandre som det går.
function maze(floor = 1) {
  const [style, colour, fogColour, darkness] = floor > 1 ? DEEP[(floor - 2) % DEEP.length] : pick(LOOKS);
  const wide = Math.min(WIDEST, 16 + floor);
  const all = halls({ wide, high: Math.min(17, wide - 3), style, colour, nooks: 0, solid: 4, open: 0.4, lamps: 1, flicker: 0.08, apart: 3 });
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
  // Et loft midt i gangene, der en rad er lang nok: to ruter rampe opp, noen ruter loft og to ruter ned.
  let top = null;
  for (const n of [9, 8, 7, 6, 5]) {
    const rows = inner.filter((c) => Array.from({ length: n + 2 }, (_, i) => c.x - 1 + i).every((x) => all.floorAt(x, c.y)) && Math.abs(c.y - start.y) > 3);
    if (!rows.length) continue;
    const { x, y } = rows.sort((a, b) => Math.hypot(a.x + n / 2 - 16, a.y - 14) - Math.hypot(b.x + n / 2 - 16, b.y - 14))[0];
    top = { x, y, n };
    for (let i = 0; i <= n; i++) all.wallV[edgeIndex(x + i, y)] = 0; // også foran begge rampene
    used.push(...inner.filter((c) => c.y === y && c.x >= x && c.x < x + n));
    break;
  }
  // Ingenting legges i vannet, og ingen kommer inn der.
  if (style === TILES) used.push(...dig(all, inner, used, start));
  const [bazooka, hammer, sword, bow, shield] = lay(5);
  if (top) bow.splice(0, 3, top.x + Math.floor(top.n / 2), top.y, 1);
  const pickups = { bazooka: [bazooka], hammer: [hammer], sword: [sword], bow: [bow], shield: [shield], ammo: lay(8), nuts: lay(4), bananas: lay(4), pines: lay(3), spears: lay(1) };
  const boxes = [];
  for (let tries = 0; tries < 300 && boxes.length < 16; tries++) {
    const { x, y } = pick(inner);
    if (![[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]].every((c) => all.floorAt(...c)) || [[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]].some((c) => all.waterAt(...c)) || y > start.y - 3 || boxes.some((b) => Math.hypot(b[0] - x, b[1] - y) < 2)) continue;
    if ([[true, x, y], [true, x, y - 1], [false, x, y], [false, x - 1, y]].some((e) => all.edge(...e))) continue;
    boxes.push([x, y, between(-0.2, 0.2), boxes.length % 2 ? TALL : LOW]);
  }
  return {
    all, wet: style === TILES, keep: () => true, boxes, pickups, decks: [], air: fogColour && { fogColour, darkness, fog: 0.12 },
    lofts: top ? [{ rects: [[top.x + 2, top.y, top.n - 4, 1]], ramps: [[top.x, top.y, 'ø'], [top.x + top.n - 1, top.y, 'v']] }] : [],
    start: [start.x, start.y, 0], home: [home.x, home.y, home.turn], sign: [start.x, start.y - 2],
    doors: lay(10), places: lay(9), golden: lay(4), lamps: [],
  };
}
// Det samme stedet med reglene med boble, se DUEL_BUBBLE i lett.js. Den gamle står ved siden av, så man kan prøve begge.
// Det er færre ting her, og det store våpenet kommer i rommet i midten.
GROUNDS.bunker = {
  ...GROUNDS.betong, name: 'NEW BUNKER', bubble: true, like: 'betong',
  pickups: { ammo: [[18, 4], [24, 8], [21, 13], [26, 21], [16, 15]], nuts: [[17, 10], [29, 6], [20, 19]], bananas: [[17, 3], [30, 9], [25, 16]], bazooka: [[28, 9]], bow: [[20, 16, 1]], spears: [[27, 4], [24, 19]], pines: [[20, 7], [29, 18, 1]], gatling: [[16, 17]] },
};
export const ALL = ['bunker', ...Object.keys(GROUNDS).filter((key) => !GROUNDS[key].own && key !== 'bunker')];
export const KEYS = ALL.filter((key) => !GROUNDS[key].wet);
// Banene i en modus. I Sandbox er reglene andre, så der er den vanlige nok.
export const keysOf = (mode) => (mode === 'duell' ? KEYS : ALL.filter((key) => !GROUNDS[key].like));
export const nameOf = (key) => GROUNDS[key].name;
export const goalOf = (key) => (GROUNDS[key].bubble ? DUEL_BUBBLE.goal : null); // så mange poeng er det til man har vunnet

// Den du valgte sist.
const OPENS = 'jungelen'; // banen man får første gang i Sandbox. I bunkeren er det første man ser, en grå vegg
export function chosen(mode = 'duell') {
  let key = null;
  try { key = localStorage.getItem(CHOSEN); } catch { /* da er det den første */ }
  if (mode === 'duell') return KEYS.includes(key) ? key : KEYS[0];
  const now = ALL.includes(key) ? key : OPENS;
  return GROUNDS[now].like ?? now;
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

// En bane som lages på nytt hver gang, har et tall med seg. Se froe.js.
export const fresh = (key) => (GROUNDS[key].make ? `${key}:${newSeed()}` : key);
export const isGround = (id) => typeof id === 'string' && /^[a-z]+(:\d{1,6}(:\d{1,3})?)?$/.test(id) && Boolean(GROUNDS[id.split(':')[0]]);
// Etasjen i gangene. Alle de andre banene har bare én.
export const floorOf = (id) => Number(id.split(':')[2] ?? 1);
// Dit den grønne portalen i Sandbox fører: den neste banen på lista, og fra gangene til etasjen under.
export function after(id) {
  const [key, seed] = id.split(':');
  return GROUNDS[key].down ? `${key}:${seed}:${Math.min(999, floorOf(id) + 1)}` : fresh(ALL[(ALL.indexOf(key) + 1) % ALL.length]);
}

// Ruta til den grønne portalen: så langt fra start som mulig, uten loft over og med plass rundt.
function farthest(g, taken) {
  const [sx, sy] = g.start;
  const room = ([x, y, high]) => !high && !taken.has(cellIndex(x, y)) && !g.boxes.some((b) => Math.hypot(b[0] - x - 0.5, b[1] - y - 0.5) < 1.1);
  const all = [...g.golden, ...g.doors, ...g.places];
  const list = all.filter(room);
  return (list.length ? list : all).map((c) => [Math.hypot(c[0] - sx, c[1] - sy), c]).sort((a, b) => b[0] - a[0])[0][1];
}

// onward: med en grønn portal videre til den neste banen, som i Sandbox.
export async function build(which, { onward = false } = {}) {
  const id = which.includes(':') ? which : fresh(which);
  const [key, seed] = id.split(':');
  const it = GROUNDS[key];
  if (it.wild) return (await import('./sandjungel.js')).build(id, it.name, onward ? after(id) : null);
  const g = it.make ? { name: it.name, ...same(Number(seed) + 7919 * (floorOf(id) - 1), () => it.make(floorOf(id))) } : it;
  const land = g.land && await (await import('./duellute.js')).LANDS[g.land](g);
  const all = land?.all ?? g.all ?? (g.from === 'kopiene' ? new Bane() : Bane.from(await sameJson(new URL(`./rom/${g.from}.json`, import.meta.url))));
  const bane = new Bane();
  Object.assign(bane, { name: DUEL_NAME, key: 'duell', looks: g.ship ? 'kopiene' : null });
  const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && all.floorAt(x, y) > 0 && (!g.style || all.floorAt(x, y) === g.style) && (land || g.keep(x, y, all.floorAt(x, y)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside(x, y)) { bane.floor[cellIndex(x, y)] = all.floorAt(x, y); bane.corner[cellIndex(x, y)] = all.corner[cellIndex(x, y)]; if (g.wet) bane.water[cellIndex(x, y)] = all.waterAt(x, y); }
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
  bane.settings = { darkness: 0.1, fog: 0.08, fogColour: 'gra', music: '', surprises: 0, danger: 0, ...g.air };
  bane.friendly = true; // ingen monstre og ingen skremmer her

  // Høydene: bakkene som var der, og de nye stedene med ramper.
  bane.hills = g.hills?.map(([x, z, h, top, foot]) => ({ x, z, h, top, foot })) ?? all.hills.filter((b) => !b.ghost);
  if (land) outdoors(bane, land);
  const decks = (g.decks ?? []).map((d) => {
    if (!land) return d;
    const spots = [[d.x, d.y], [d.x + d.w, d.y], [d.x, d.y + d.h], [d.x + d.w, d.y + d.h], ...d.ramps.map(([x, y]) => [x + 0.5, y + 0.5])].map(([x, y]) => bane.groundAt(x * CELL, y * CELL));
    return { ...d, low: Math.min(...spots), high: Math.max(...spots) + d.high };
  });
  const hills = bane.groundAt.bind(bane);
  // Gulvet i banen tegnes flatt, og plankene legges oppå. Derfor er de høye stedene av mens banen bygges, se Duel.
  const stage = (x, z) => decks.reduce((high, d) => Math.max(high, rise(d, x, z)), hills(x, z));
  const walled = (x, y, dx, dy) => bane.edge(dx !== 0, Math.max(x, x + dx), Math.max(y, y + dy)) > 0;
  const up = lofts(g.lofts ?? [], stage, walled);
  raise(bane, up, { land, solid: hills, ship: g.ship });
  bane.raised = true;
  // Ingen lamper der hodet er når du er oppe.
  bane.things = bane.things.filter((t) => t.type !== 'lampe' || !up.list.some((l) => l.cells.has(cellIndex(t.x, t.y))));
  if (onward) {
    const [x, y] = farthest(g, new Set([...up.ramped, ...up.list.flatMap((l) => [...l.cells]), ...Object.values(g.pickups).flat().map((c) => cellIndex(c[0], c[1])), ...decks.flatMap((d) => [...d.ramps.map((r) => cellIndex(r[0], r[1])), ...Array.from({ length: d.w * d.h }, (_, i) => cellIndex(d.x + i % d.w, d.y + Math.floor(i / d.w)))])]));
    bane.things.push({ type: 'portal', x, y, turn: 2, colour: 'gronn', to: 'sandbox', ground: after(id), onward: true });
  }
  // Minene og stinkfrukten ligger der noe av ammoen ellers kunne ligget, eller på plassene til gullnøtten der det er lite ammo.
  const found = { ...g.pickups };
  if (!found.mines && !g.own) {
    const spare = found.ammo.length > 6 ? found.ammo.slice(-2) : g.golden.slice(0, 2);
    Object.assign(found, { ammo: found.ammo.filter((c) => !spare.includes(c)), mines: spare.slice(0, 1), gas: spare.slice(1) });
  }
  // Jernrøret ligger der den siste av kokosnøttene ellers kunne ligget.
  if (!found.pipe && !g.own && found.nuts?.length > 2) Object.assign(found, { nuts: found.nuts.slice(0, -1), pipe: found.nuts.slice(-1) });
  const pickups = Object.entries(found).flatMap(([kind, list]) => list.map((c) => ({ kind, up: Boolean(c[2]), ...at(c) })));
  const lists = Object.fromEntries(['doors', 'golden', 'places'].map((name) => [name, g[name].map(at)]));
  const busy = [g.start, g.home, ...Object.values(g.pickups).flat(), ...g.doors, ...g.places, ...g.golden, ...decks.flatMap((d) => d.ramps), ...[...up.ramped, ...up.list.flatMap((l) => [...l.cells])].map((i) => [i % SIZE, Math.floor(i / SIZE)])];
  if (g.ship) {
    const { dressShip } = await import('./innredning.js');
    if (RICH) bane.tallRoom = key === 'romskip' ? (await import('./banemerker.js')).underGlass : (x, y) => TANKS.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
    dressShip(bane, { open: bane.tallRoom, keep: [...busy, ...decks.flatMap((d) => Array.from({ length: d.w * d.h }, (_, i) => [d.x + i % d.w, d.y + Math.floor(i / d.w)]))], watched: 0 });
    for (const w of bane.fittings.windows) w.view = 0; // ingen som banker på ruta mens du spiller
  }
  if (g.dressed) {
    bane.homes = HOMES;
    (await import('./stueting.js')).moveIn(bane);
    bane.filled = true; // gresset fortsetter helt bort til åsene
    bane.extra = () => buildVillage(bane);
  }
  if (RICH && key === 'gule') { const { crown } = await import('./banemerker.js'); bane.above = () => [crown()]; bane.tallRoom = () => true; }
  if (RICH && key === 'romskip') { const { glassRoof } = await import('./banemerker.js'); bane.above = () => [glassRoof()]; }
  if (RICH && key === 'kopiene') { const { cloneHall } = await import('./kopihall.js'); bane.above = () => TANKS.flatMap(([x, y, w, h]) => cloneHall({ x0: x * CELL, x1: (x + w) * CELL, z0: y * CELL, z1: (y + h) * CELL })); }
  if (RICH && ['betong', 'bunker'].includes(key)) { const { vault } = await import('./duelltak.js'); bane.above = vault; bane.tallRoom = (x) => x > 14; }
  const covers = g.dressed ? coverBoxes((x, z) => stage(x, z)) : [];
  if (g.from === 'arena') (await import('./arena.js')).furnishArena(bane);
  const clear = ([x, y]) => ![[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => up.ramped.has(cellIndex(Math.floor(x + 0.01) + a, Math.floor(y + 0.01) + b))) && !up.posts.some((p) => Math.hypot(p.x - x * CELL, p.z - y * CELL) < 0.85);
  const crates = [...g.boxes.filter(clear), ...(g.plugs ?? []).map(([x, y]) => [x + 0.5, y + 0.5, 0, HUGE])].map(([x, y, side, size]) => { const p = { x: x * CELL, z: y * CELL }; const low = stage(p.x, p.z); return { ...p, turn: side, deep: size.wide, wide: size.wide, tall: size.high, low, high: low + size.high }; });
  const fences = [...decks.flatMap(rails), ...(land?.fences ?? []), ...up.fences];
  // Det som sto der fra før, er målt fra gulvet. Her trengs høyden slik den er på banen.
  const old = (bane.furniture?.boxes ?? []).map((b) => ({ ...b, high: b.high + stage(b.x, b.z) }));
  const posts = (g.posts ?? []).map(([x, z, wide, tall]) => ({ x, z, turn: 0, wide, deep: wide, high: stage(x, z) + tall }));
  // Husene som heller, er bare vegger og ikke noe inni.
  const leaning = bane.things.filter((t) => t.type === 'hus' && bane.outdoorsAt(t.x, t.y));
  if (leaning.length) { const { standing } = await import('./hus.js'); posts.push(...leaning.map((t) => standing(bane, t))); }
  bane.furniture = new Levels([...old, ...covers, ...crates, ...posts, ...fences, ...up.posts, ...(land ? [...land.walls, ...land.posts] : [])], bane);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  // Tau å svinge i. De får ikke stå der noen kommer inn, eller oppå noe man skal ta.
  const ropes = it.own ? [] : swings(bane, {
    ship: g.ship, land, sky: g.from === 'arena', vines: key === 'jungelen', near: lists.places, start: [g.start, g.sign, g.home].map(at),
    avoid: [...(g.calm ?? []).map(at), ...pickups, ...lists.doors, ...lists.golden, ...bane.things.filter((t) => t.type === 'portal').map((t) => at([t.x, t.y])), ...up.list.flatMap((l) => l.ramps.map((r) => at([r.x - r.dx, r.y - r.dy]))), ...decks.flatMap((d) => d.ramps.map((r) => at(r)))],
  });
  bane.furniture.add(legsOf(ropes));
  // Alt som ligger eller kommer inn et sted, må ha plass. Står det noe der, flyttes det til den nærmeste ledige ruta.
  const guide = new Paths(bane);
  const spare = guide.reached(...Object.values(at(g.start))).filter((p) => !bane.waterAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
  const taken = new Set();
  const settle = (p, alone) => {
    if (p.up && !spare.some((s) => s.up)) p.up = false;
    const far = (o) => Math.hypot(o.x - p.x, o.z - p.z);
    const best = spare.reduce((a, b) => (b.up !== Boolean(p.up) || (alone && taken.has(b)) || (a && far(a) <= far(b)) ? a : b), null);
    if (alone) taken.add(best);
    return Object.assign(p, { x: best.x, y: best.y, z: best.z });
  };
  for (const p of pickups) settle(p, true);
  for (const p of Object.values(lists).flat()) settle(p, false);
  const camps = g.camps?.map((c) => settle(at(c), false));
  const spots = [...lists.places, ...lists.doors];
  bane.duel = {
    key, id, name: g.name, camps, wet: Boolean(g.wet), bubble: g.bubble === true, guide, crates, fences, decks, lofts: up, ropes,
    lookouts: up.list.flatMap((l) => [...l.cells].map((i) => settle({ x: (i % SIZE + 0.5) * CELL, z: (Math.floor(i / SIZE) + 0.5) * CELL, up: true }, false))), slopes: land?.slopes ?? [], walls: land?.walls ?? [], plugs: land?.plugs ?? [], mood: land?.mood ?? 'by', pickups, ...lists, places: spots, sign: at(g.sign), start: at(g.start),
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
    return { name: bane.duel.name, cells, lines, decks: [...bane.duel.decks, ...bane.duel.lofts.list.flatMap((l) => l.rects.map(([x, y, w, h]) => ({ x, y, w, h })))] };
  }).catch((error) => { plans.delete(key); throw error; }));
  return plans.get(key);
}
