// Bossene: kroppene, hvor mye de tåler, og hvilke angrep hver av dem har. Selve angrepene står i ATTACKS i angrep.js.
// set er angrepene den går gjennom etter tur, og more er de den lærer når den blir rasende ved halv styrke.
import { KINDS } from './monster.js';

// Kroppene som bare er bosser. De er bygget av verktoy/lag_bosser.py, og har sine egne bevegelser.
export const BOSS_FIGURES = {
  golem: './figurer/boss-golem.glb', edderkopp: './figurer/boss-edderkopp.glb', bukk: './figurer/boss-bukk.glb', orm: './figurer/boss-orm.glb',
  bamse: './figurer/bamse.glb', romvesen: './figurer/romvesen-2.glb',
};

// dizzy er hvor lenge de blir satt ut av et slag, der 1 er som de andre.
const HARD = { dizzy: 0.35 };
// title står over hodet på dem sammen med livet, og tall er hvor høye de er. eats er om de prøver å spise vennene dine, med hånden eller rett i munnen, se sluk.js.
// tint gjør delene av figuren mørkere eller lysere, og glow får dem til å lyse. own: de har egne bevegelser, og faller som et tre i stedet for å sige sammen. stride er farten bevegelsene er laget for, i meter i sekundet.
const BODY = { ...HARD, own: true };

Object.assign(KINDS, {
  golemboss: { title: 'The rock', tall: 1.75, eats: 'hånd', ...BODY, figure: 'golem', health: 18, size: 1.4, pitch: 0.42, set: ['steinslag', 'steinsmell'], more: ['steinhopp', 'steinras'], stride: { Gå: 0.7, Løp: 1.8 }, choices: { walk: 1.0, chase: 1.5, sight: 30, memory: 30, reach: 1.6 } },
  sagboss: { title: 'The saw', tall: 1.5, ...KINDS.miniboss, ...HARD, calls: [], second: null, health: 21, set: ['sag', 'virvel'], more: ['kjempe'] },
  bamseboss: { title: 'The teddy', tall: 1.0, eats: 'hånd', ...BODY, figure: 'bamse', tint: { Kropp: [0.13, 0.075, 0.08] }, glow: { Øyne: [1.6, 0.12, 0.05] }, health: 24, size: 2.5, pitch: 0.6, set: ['bamseklem', 'bamseplask'], more: ['bamserull'], stride: { Gå: 0.5, Løp: 0.6 }, choices: { walk: 1.0, chase: 1.7, sight: 30, memory: 30, reach: 1.5 } },
  edderkoppboss: { title: 'The spider', tall: 1.2, eats: 'munn', ...BODY, figure: 'edderkopp', health: 28, size: 1.3, pitch: 1.0, calls: ['kryper'], set: ['edderhugg', 'edderspinn', 'edderbyks'], more: ['eddernett', 'edderbyks'], stride: { Gå: 0.9, Løp: 2.8 }, choices: { walk: 1.6, chase: 2.0, sight: 30, memory: 30, reach: 1.5 } },
  bukkboss: { title: 'The ram', tall: 1.55, ...BODY, figure: 'bukk', health: 32, size: 1.35, pitch: 0.55, set: ['bukkstang', 'bukkhorn', 'bukktramp'], more: ['bukkstorm'], stride: { Gå: 0.65, Løp: 3.6 }, choices: { walk: 1.2, chase: 1.9, sight: 30, memory: 30, reach: 1.6 } },
  skjoldboss: { title: 'The warrior', tall: 1.4, ...KINDS.skjold, ...HARD, health: 32, shield: 7, size: 1.65, pitch: 0.55, set: ['kriger', 'skjoldstoet', 'stor'], more: ['hornet', 'kjempe'], choices: { ...KINDS.skjold.choices, reach: 1.4 } },
  ormboss: { title: 'The worm', tall: 2.0, eats: 'munn', ...BODY, figure: 'orm', health: 42, size: 1.15, pitch: 0.4, digs: true, droop: 0.75, set: ['ormbitt', 'ormgrav', 'ormspytt'], more: ['ormslag', 'ormgrav'], stride: { Gå: 0.9, Løp: 1.7 }, choices: { walk: 1.2, chase: 1.7, sight: 30, memory: 30, reach: 1.7 } },
  mutantboss: { title: 'The mutant', tall: 1.9, eats: 'hånd', grabs: 'L', ...KINDS.mutant, ...HARD, figure: 'mutant', lures: false, tricks: null, health: 44, size: 1.7, pitch: 0.45, set: ['mutant', 'mutantjag', 'tramp', 'spis'], more: ['mutantras', 'mutantjag'], choices: { ...KINDS.mutant.choices, chase: 1.9, sight: 30, memory: 30, reach: 1.5 } },
  romboss: { title: 'The alien', tall: 1.7, eats: 'munn', ...BODY, figure: 'romvesen', health: 46, size: 1.6, pitch: 0.75, set: ['rombolger', 'romvifte', 'romregn'], more: ['romstorm', 'rombolger'], choices: { walk: 1.1, chase: 1.5, sight: 30, memory: 30, reach: 1.6 } },
  kjempeboss: { title: 'The giant', tall: 1.6, eats: 'hånd', ...KINDS.kjempe, figure: 'kjempe', ...HARD, health: 64, size: 2.3, pitch: 0.38, set: ['kjempe', 'hornet', 'kjempehopp'], more: ['steinras', 'kjempestorm', 'hornstorm'], choices: { ...KINDS.kjempe.choices, reach: 1.9 } },
});

// De andre gir opp og går hjem når de har jaget en stund. En boss gjør aldri det.
for (const kind of Object.values(KINDS)) if (kind.title) kind.choices = { ...kind.choices, stamina: Infinity };
