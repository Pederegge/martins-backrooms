// Hva som er i hver pakke: tingene fra varer.js først, og så byggedelene. Butikken og bildene bruker den samme rekkefølgen.
import { PARTS } from './byggedeler.js';
import { GOODS } from './varer.js';

export { PACKS } from './varer.js';
export const inside = (id) => [...GOODS.filter((g) => !['hat', 'build'].includes(g.slot)), ...PARTS].filter((i) => i.pack === id);
