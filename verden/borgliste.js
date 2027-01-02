// Alt som kan bygges i Build to survive, og hvor det kan stå. Bare tall og ord, så både spillet og appen kan lese den samme lista.
// Det som skjer når det står der, er i forsvar.js, og formene er der og i borgverk.js. Skrapjernet man betaler med, heter fortsatt bananas i koden og i meldingene mellom spillere.

// Formen på plassen sier hva som passer der: firkant på stien, runding for tårn og telt for bygninger ved reiret.
export const SHAPES = {
  sti: { n: 1, name: 'TRAPS', note: 'On the paths' },
  tårn: { n: 0, name: 'TOWERS', note: 'Beside the paths' },
  leir: { n: 2, name: 'CAMP', note: 'By the nest' },
};

// power er hvor mye det gjør, og blir ganget opp for hvert nivå. every er sekunder mellom skuddene, og far hvor langt det rekker. ends er de to siste utgavene.
// good er det kortet er best mot, bad det det er dårlig mot, og from den første bølgen det kan bygges i.
export const GEAR = {
  spikes: { shape: 'sti', name: 'SPIKES', note: 'Hurts feet', price: 20, power: 0.6, far: 1.35, ends: [{ key: 'ild', name: 'FIRE PIT', note: 'Sets them on fire', art: 'fire' }, { key: 'mer', name: 'BIG SPIKES', note: 'Hurts double', art: 'spikes' }] },
  honey: { shape: 'sti', name: 'HONEY', note: 'Slows them', price: 15, power: 0.5, far: 1.9, ends: [{ key: 'bier', name: 'HONEY BEES', note: 'They sting!', art: 'bee' }, { key: 'mer', name: 'SUPER STICKY', note: 'Almost stuck', art: 'honey' }] },
  wall: { shape: 'sti', name: 'WALL', note: 'Stops them', price: 25, power: 12, ends: [{ key: 'torn', name: 'THORN WALL', note: 'Hits back', art: 'spikes' }, { key: 'mer', name: 'GIANT WALL', note: 'Twice as strong', art: 'wall' }] },
  darts: { shape: 'tårn', name: 'DARTS', note: 'Fast shots', good: 'Fast ones', bad: 'Big ones', price: 30, power: 0.45, every: 1.25, far: 11, ends: [{ key: 'tre', name: 'TRIPLE DARTS', note: 'Three at once', art: 'darts' }, { key: 'sov', name: 'SLEEPY DARTS', note: 'Slows them', art: 'sleep' }] },
  coconuts: { shape: 'tårn', name: 'COCONUTS', note: 'Hits many', good: 'Groups', bad: 'Fast ones', price: 35, power: 0.9, every: 3.1, far: 12, ends: [{ key: 'ild', name: 'FIRE NUTS', note: 'Lights honey too', art: 'fire' }, { key: 'mer', name: 'BIG BOOM', note: 'Hits even more', art: 'coconuts' }] },
  water: { shape: 'tårn', name: 'WATER', note: 'Wet and slow', good: 'Before a storm', bad: 'Alone', from: 2, price: 30, power: 0.12, every: 1.1, far: 9, ends: [{ key: 'is', name: 'ICE WATER', note: 'Much slower', art: 'ice' }, { key: 'mer', name: 'BIG SPLASH', note: 'Hits even more', art: 'water' }] },
  storm: { shape: 'tårn', name: 'STORM', note: 'Jumps to 3', good: 'Wet ones: x2', bad: 'One alone', from: 3, price: 45, power: 0.75, every: 3, far: 9.5, ends: [{ key: 'lang', name: 'CHAIN STORM', note: 'Jumps to 6', art: 'storm' }, { key: 'mer', name: 'THUNDER', note: 'Hurts and stuns', art: 'storm' }] },
  bigbow: { shape: 'tårn', name: 'BIG BOW', note: 'Far and hard', good: 'Big and horned', bad: 'Small ones', from: 4, price: 50, power: 2.8, every: 4.4, far: 19, ends: [{ key: 'rad', name: 'LONG SPEAR', note: 'Goes through all', art: 'bigbow' }, { key: 'mer', name: 'IRON SPEAR', note: 'Hurts double', art: 'bigbow' }] },
  mill: { shape: 'leir', name: 'SCRAP MILL', note: '+12 every wave', price: 40, power: 12, most: 1 },
  drum: { shape: 'leir', name: 'WAR DRUM', note: 'Hit it: fast towers', price: 35, most: 1 },
  camp: { shape: 'leir', name: 'CAMPFIRE', note: 'Hearts come back', from: 2, price: 30, most: 1 },
  forge: { shape: 'leir', name: 'FORGE', note: 'Best weapons', from: 2, price: 40, most: 1 },
};

export const LEVELS = 3;        // så sterkt kan noe bli, når det ikke har sitt eget most
const STEP = 10;                // så mye mer koster hvert nivå
const HIGH = 15;                // og så mye mer på en høyde
const BACK = 0.6;               // så mye av prisen får du igjen når du tar noe ned
const FARTHER = 1.45;           // så mye lenger rekker det fra en høyde

export const mostOf = (kind) => GEAR[kind].most ?? LEVELS;
export const priceOf = (kind, level = 0, high = false) => GEAR[kind].price + STEP * level + (high && !level ? HIGH : 0);
export const backOf = (kind, level, high = false) => { let sum = 0; for (let n = 0; n < level; n++) sum += priceOf(kind, n, high); return Math.floor(BACK * sum); };
export const farOf = (kind, high = false) => (GEAR[kind].far ?? 0) * (high && GEAR[kind].every ? FARTHER : 1);
export const opens = (kind, wave) => wave >= (GEAR[kind].from ?? 1);
export const kindsFor = (shape) => Object.keys(GEAR).filter((k) => GEAR[k].shape === shape);
