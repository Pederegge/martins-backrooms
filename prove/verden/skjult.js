// De hemmelige verdenene bak veggene med feil bilde: hvor portalene står, og hvor mange nuggets det er på hvert sted.
// Rutene er innerst i rommene bak de hemmelige veggene. Selve stedene er tretopp.js, klosser.js, lava.js, kjokken.js, takene.js og maane.js, se hemmelig.js.
import { wasHome } from './lagret.js';

export const SECRETS = {
  tretopp: { from: 'martins-kart', x: 0, y: 17, turn: 1 },
  klosser: { from: 'martins-kart', x: 25, y: 30, turn: 0 },
  lava: { from: 'romskip', x: 4, y: 9, turn: 2 },
  jungel: { from: 'martins-kart', x: 14, y: 5, turn: 3, colour: 'gronn' }, // skapet i lobbyen, se makeFarWall i lobby.js. Der er det ingen nuggets
  kjokken: { from: 'bum', x: 4, y: 27, turn: 2 },        // det minste huset, der nissen står
  takene: { from: 'ruinbyen', x: 6, y: 37, turn: 0 },    // øverst på parkeringshuset
  maane: { from: 'kopiene', x: 4, y: 28, turn: 0 },      // det skjulte rommet i sør
  krone: { from: '' }, // over tretoppene, se krone.js. Bare til prøving. I spillet går du opp selv i den store jungelen, se topp.js
};
// Nuggetene på de vanlige kartene: x og z i meter, og hvor høyt over det som er øverst der. Noen av dem når du bare når du slenger deg.
export const HIDDEN = {
  'martins-kart': [[13.6, 50, 2], [52.2, 34, 1.9], [25, 49, 0.6]],
  havet: [[7, 55, 0.6], [55, 7, 0.6]],
  romskip: [[33, 31, 2], [29.4, 39.4, 0.6], [9, 59, 0.6]],
  oya: [[51, 36, 0.7], [12.4, 35, 0.7]],
  ruinbyen: [[24, 76, 0.6], [44, 72, 0.6], [14, 64, 0.6]],
  bum: [[9, 55, 0.6], [51, 17, 0.6]],
};
export const NUGGETS = { tretopp: 5, klosser: 5, lava: 5, kjokken: 5, takene: 5, maane: 5, ...Object.fromEntries(Object.entries(HIDDEN).map(([key, list]) => [key, list.length])) };

// Kjettingene på de vanlige kartene, se slenge.js. De henger ned fra mørket over veggene.
// low er hvor langt ned de når der de snur. I vann står du lavere, og da må de lenger ned.
const chain = (x, z, way, phase = 0, { wide = 2.2, low = 0.95 } = {}) => ({ x, y: 7, z, long: Math.hypot(7 - low, wide), wide, way, phase, thick: 0.035 });
const wet = { low: 0.5 };
export const CHAINS = {
  'martins-kart': [chain(10, 50, [1, 0], 0, { wide: 2.6 }), chain(49, 34, [1, 0], 1, wet), chain(38, 15.4, [1, 0]), chain(43.6, 15.4, [1, 0], 2), chain(49.2, 15.4, [1, 0], 4)],
  // De to siste på romskipet og begge hos kopiene henger over laserne på gulvet, se gulvlaser.js.
  romskip: [chain(33, 27.4, [0, 1], 0, wet), chain(33, 34.6, [0, 1], 3, wet), chain(34, 46, [0, 1], 1), chain(16, 54, [1, 0], 2), chain(8, 40, [0, 1], 3)],
  kopiene: [chain(52, 31, [0, 1], 0), chain(33, 31, [0, 1], 2)],
};

// Første gang du spiller historien, finnes ikke bonusverdenene. De kommer når du har kommet deg hjem én gang (Peder 27.12.2026), også om du begynner på nytt etterpå.
// Testutgaven kan ha dem med fra start, se historien/ ved siden av. Knappen der setter merket.
const EARLY = (() => { try { return localStorage.getItem('chimps.bonus') === 'true'; } catch { return false; } })();
export const bonusOpen = () => EARLY || wasHome();
// Og hva de heter der det skal stå hvor noe er.
export const WORLDS = { tretopp: 'The treetops', klosser: 'The blocks', lava: 'The smelter', kjokken: 'The giant kitchen', takene: 'The rooftops', maane: 'The moon' };
const BONUS = Object.keys(WORLDS);
// Nuggetene man kan finne akkurat nå.
export const reachable = (place) => bonusOpen() || !BONUS.includes(place);

// Er det en bonusverden, som Mango skal forklare? Portalen til jungelen i lobbyen er ikke det.
export const isBonus = (key) => BONUS.includes(key);
// Står det en portal til en bonusverden i denne ruta nå?
export const takenBy = (from, x, y) => Object.entries(SECRETS).some(([to, s]) => s.from === from && s.x === x && s.y === y && reachable(to));

export const isSecret = (key) => Object.hasOwn(SECRETS, key ?? '');

// Setter portalene inn på et vanlig kart. Det gylne lyset viser vei når du først er gjennom veggen.
export function addSecrets(bane) {
  for (const [to, s] of Object.entries(SECRETS)) {
    if (s.from !== bane.key || !reachable(to) || !bane.floorAt(s.x, s.y)) continue;
    bane.things = bane.things.filter((t) => t.x !== s.x || t.y !== s.y);
    bane.things.push({ type: 'portal', x: s.x, y: s.y, colour: s.colour ?? 'varm', turn: s.turn, to });
  }
}
