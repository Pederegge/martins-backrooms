// Alle monstrene du kan være på tavla i lobbyen og i «Be the monster», i den rekkefølgen de står på tavla.
// Navnet er det som står på tavla. kind er slaget i KINDS i monstre/monster.js eller monstre/bosser.js. Bossene er større utgaver, og står etter de andre.
// Figuren hentes først når du velger den, og slippes igjen når du velger noe annet, se dress() i monstre/jaktspill.js.
export const MONSTERS = [
  ['sagmann', 'SWORD-SAW'], ['mutant', 'THE MUTANT'], ['vanlig', 'THE THIN ONE'], ['liten', 'THE CREEP'], ['stor', 'THE BIG ONE'],
  ['sag', 'THE SAW'], ['kriger', 'THE WARRIOR'], ['skjold', 'THE SHIELD'], ['kryper', 'THE CRAWLER'], ['hornet', 'THE HORNED'],
  ['spytter', 'THE SPITTER'], ['kjempe', 'THE GIANT'], ['vakt', 'THE GUARD'], ['golemboss', 'THE ROCK'], ['bamseboss', 'THE TEDDY'],
  ['edderkoppboss', 'THE SPIDER'], ['krabbeboss', 'THE CRAB'], ['bukkboss', 'THE RAM'], ['ormboss', 'THE WORM'], ['flaggermusboss', 'THE BAT'], ['romboss', 'THE ALIEN'], ['titan', 'THE TITAN'],
  ['sagboss', 'SAW BOSS'], ['skjoldboss', 'WARRIOR BOSS'], ['mutantboss', 'MUTANT BOSS'], ['kjempeboss', 'GIANT BOSS'],
  ['bamsejeger', 'ROTTEN TEDDY'],
];

export const nameOf = (kind) => MONSTERS.find(([k]) => k === kind)?.[1] ?? '';
