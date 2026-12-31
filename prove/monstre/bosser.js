// Bossene: kroppene, hvor mye de tåler, og hvilke angrep hver av dem har. Selve angrepene står i ATTACKS i angrep.js.
// set er angrepene den går gjennom etter tur, og more er de den lærer når den blir rasende ved halv styrke.
import { KINDS } from './monster.js';

// Kroppene som bare er bosser. De er bygget av verktoy/lag_bosser.py, og har sine egne bevegelser.
export const BOSS_FIGURES = {
  golem: './figurer/boss-golem.glb', edderkopp: './figurer/boss-edderkopp.glb', bukk: './figurer/boss-bukk.glb', orm: './figurer/boss-orm.glb',
  krabbe: './figurer/boss-krabbe.glb', flaggermus: './figurer/boss-flaggermus.glb',
  bamse: './figurer/bamse-2.glb', romvesen: './figurer/romvesen-2.glb', boddel: './figurer/boddel.glb', mester: './figurer/mester.glb',
};

// dizzy er hvor lenge de blir satt ut av et slag, der 1 er som de andre.
const HARD = { dizzy: 0.35 };
// title står over hodet på dem sammen med livet, og tall er hvor høye de er. eats er om de prøver å spise vennene dine, med hånden eller rett i munnen, se sluk.js.
// kneels er de som faller på knærne og så framover, og beholder hodet: når de treffer bakken, og når de begynner å synke.
// molten er gløden når skallet sprekker ved halv styrke, og web betyr at det den spytter, gjør deg treg.
// tint gjør delene av figuren mørkere eller lysere, og glow får dem til å lyse. own: de har egne bevegelser, og faller som et tre i stedet for å sige sammen. stride er farten bevegelsene er laget for, i meter i sekundet.
const BODY = { ...HARD, own: true };

Object.assign(KINDS, {
  // Bøddelen i arenaen, se verden/boddel.js. Han har mistet sverdet og slår med nevene, tungt og sakte.
  boddel: { title: 'The executioner', dry: true, tall: 1.9, ...BODY, dizzy: 0.8, figure: 'boddel', wet: 0.15, dried: 1.25, fit: 1 / 1.6, kneels: [2.1, 3.2], health: 22, size: 1.6, pitch: 0.5, stride: { Gå: 1.2, Løp: 1.4 }, choices: { walk: 1.0, chase: 1.3, sight: 30, memory: 30, reach: 1.4 } },
  // Den som kommer når Pip hacker, se verden/hacking.js: mesteren i arenaen, kledd som en romersk centurion. Han hogger ovenfra og på tvers, støter, og slår sverdet i sanden så den sprekker.
  mester: { title: 'The champion', dry: true, tall: 1.65, ...BODY, dizzy: 0.6, figure: 'mester', wet: 0.12, dried: 0, fit: 1 / 1.6, kneels: [2.1, 3.2], health: 20, size: 1.5, pitch: 0.6, set: ['mesterhugg', 'mesterstikk', 'mesterkryss'], more: ['mestersprekk'], stride: { Gå: 1.2, Løp: 1.9 }, choices: { walk: 1.1, chase: 1.6, sight: 30, memory: 30, reach: 1.4 } },
  golemboss: { hold: [0.46, 0.5, 0.6], title: 'The rock', tall: 1.75, eats: 'hånd', ...BODY, figure: 'golem', health: 18, size: 2.1, pitch: 0.38, glow: { Glød: [1, 0.42, 0.07] }, molten: [2.6, 0.95, 0.16], set: ['steinslag', 'steinsmell', 'steinhopp'], more: ['steinras'], stride: { Gå: 0.7, Løp: 1.8 }, choices: { walk: 1.0, chase: 1.5, sight: 30, memory: 30, reach: 2.1 } },
  sagboss: { girth: 1.5, title: 'The saw', tall: 1.5, ...KINDS.miniboss, ...HARD, calls: [], second: null, health: 24, size: 1.8, set: ['sag', 'virvel'], more: ['kjempe'] },
  bamseboss: { hold: [0.46, 0.5, 0.55], title: 'The teddy', tall: 1.0, eats: 'hånd', ...BODY, figure: 'bamse', tint: { Kropp: [1.25, 0.62, 0.22], Råtten: [1.35, 1.15, 0.95] }, glow: { RåttenØyne: [1.6, 0.12, 0.05] }, rots: { wait: 2.2, long: 4 }, health: 30, size: 2.8, pitch: 0.6, set: ['bamseklem', 'bamseplask'], more: ['bamsefall', 'bamserull'], stride: { Gå: 0.5, Løp: 0.6 }, choices: { walk: 1.0, chase: 1.7, sight: 30, memory: 30, reach: 1.5 } },
  edderkoppboss: { girth: 2.1, title: 'The spider', tall: 1.2, eats: 'munn', ...BODY, figure: 'edderkopp', health: 51, size: 2.0, pitch: 0.8, web: true, calls: ['smaaedderkopp', 'smaaedderkopp'], set: ['edderspinn', 'edderhugg', 'edderfall'], more: ['eddernett', 'edderbyks'], stride: { Gå: 0.9, Løp: 2.8 }, choices: { walk: 1.6, chase: 2.2, sight: 30, memory: 30, reach: 1.9 } },
  // Skallet må slås i stykker før du kommer til. Det vokser ut igjen én gang, når den blir rasende. regrows er hvor mange slag det tåler da.
  krabbeboss: { girth: 1.8, hold: [0.48, 0.48, 0.55], title: 'The crab', tall: 1.2, eats: 'hånd', ...BODY, figure: 'krabbe', health: 44, armour: 5, regrows: 4, size: 1.9, pitch: 0.55, tint: { Kropp: [0.5, 0.5, 0.5], Panser: [0.5, 0.5, 0.5] }, glow: { Glød: [0.35, 1.0, 0.85] }, set: ['krabbeklyp', 'krabbestorm', 'krabbesmell', 'krabbebobler'], more: ['krabbegrav', 'krabbevirvel'], stride: { Gå: 0.8, Løp: 2.2 }, choices: { walk: 1.2, chase: 1.9, sight: 30, memory: 30, reach: 2.0 } },
  // Er alltid i lufta.
  flaggermusboss: { girth: 1.6, wings: true, hold: [0.42, 0.34, 0.45], title: 'The bat', tall: 2.2, eats: 'munn', ...BODY, figure: 'flaggermus', health: 106, size: 1.55, pitch: 0.95, tint: { Kropp: [0.42, 0.22, 0.24] }, glow: { Glød: [0.95, 1.0, 0.25] }, set: ['flaggstup', 'flaggklo', 'flaggskrik', 'flaggfall'], more: ['flaggstorm', 'flaggskrikstorm'], stride: { Gå: 1.4, Løp: 2.6 }, choices: { walk: 1.6, chase: 2.4, sight: 30, memory: 30, reach: 1.7 } },
  bukkboss: { hold: [0.36, 0.36, 0.45], title: 'The ram', tall: 1.55, ...BODY, figure: 'bukk', health: 69, size: 2.0, pitch: 0.48, set: ['bukkstang', 'bukkhorn', 'bukktramp'], more: ['bukkstorm'], stride: { Gå: 0.65, Løp: 3.6 }, choices: { walk: 1.2, chase: 2.2, sight: 30, memory: 30, reach: 2.0 } },
  skjoldboss: { title: 'The warrior', tall: 1.4, ...KINDS.skjold, moves: null, ...HARD, health: 81, shield: 7, size: 1.9, pitch: 0.52, set: ['kriger', 'skjoldstoet', 'skjoldtrippel'], more: ['hornet', 'kjempe'], choices: { ...KINDS.skjold.choices, reach: 1.4 } },
  sagmannboss: { title: 'Sword-Saw', tall: 1.9, ...KINDS.sagmann, ...HARD, figure: 'sagmann', tricks: null, health: 93, size: 1.9, pitch: 0.6, set: ['sagmann', 'saghugg', 'sagvirvel'], more: ['sagjag'], choices: { ...KINDS.sagmann.choices, chase: 2.2, sight: 30, memory: 30, reach: 1.6 } },
  ormboss: { title: 'The worm', tall: 2.0, eats: 'munn', ...BODY, figure: 'orm', health: 99, size: 1.5, pitch: 0.36, digs: true, droop: 0.75, set: ['ormbitt', 'ormgrav', 'ormspytt'], more: ['ormslag', 'ormjakt'], stride: { Gå: 0.9, Løp: 1.7 }, choices: { walk: 1.2, chase: 1.7, sight: 30, memory: 30, reach: 1.7 } },
  mutantboss: { title: 'The mutant', tall: 1.9, eats: 'hånd', grabs: 'L', ...KINDS.mutant, ...HARD, figure: 'mutant', lures: false, tricks: null, health: 126, size: 2.0, pitch: 0.42, set: ['mutant', 'mutantjag', 'tramp', 'spis'], more: ['mutantras', 'mutantjag'], choices: { ...KINDS.mutant.choices, chase: 1.9, sight: 30, memory: 30, reach: 1.5 } },
  romboss: { eye: 1.07, title: 'The alien', tall: 1.7, eats: 'munn', ...BODY, figure: 'romvesen', health: 136, size: 1.9, pitch: 0.7, set: ['rombolger', 'romvifte', 'romregn'], more: ['romstjerne', 'romstorm'], choices: { walk: 1.1, chase: 1.5, sight: 30, memory: 30, reach: 1.6 } },
  kjempeboss: { title: 'The giant', tall: 1.6, eats: 'hånd', ...KINDS.kjempe, moves: null, figure: 'kjempe', ...HARD, health: 166, size: 2.6, pitch: 0.36, set: ['kjempe', 'kjemperekke', 'hornet', 'kjempehopp'], more: ['kjempestorm', 'hornstorm'], choices: { ...KINDS.kjempe.choices, reach: 1.9 } },
});

// De andre gir opp og går hjem når de har jaget en stund. En boss gjør aldri det.
for (const kind of Object.values(KINDS)) if (kind.title) kind.choices = { ...kind.choices, stamina: Infinity };
