// Klestemaet på TV: hva seerne snakker om i kveld. Det følger høytidene og årstiden, og ellers er det et nytt hver uke. Det regnes ut av datoen, så brillene og mobilen er enige.
// Treffer apen temaet, skriver avisene om det (tv/avis.js). Det gir aldri seere, stjerner eller penger. Fargen på pelsen, malingen og rollen er gratis, og de treffer like godt som noe du har kjøpt.
// name og says er det spilleren og Produsenten leser. fur er fargene, og style er maling, mønster, rolle eller ting fra butikken (id-ene i stil.js og varer.js).
export const THEMES = {
  nyttaar: { name: 'Glitter and gold', says: 'It is a new year. Shine!', fur: ['yellow', 'white', 'black'], style: ['star', 'king', 'queen', 'stjernebriller', 'gullhender', 'gull', 'stjerner'] },
  vinter: { name: 'Snow day', says: 'White, blue and very cold', fur: ['white', 'sky', 'grey'], style: ['frost', 'explorer', 'cat', 'is', 'votter'] },
  hjerter: { name: 'Pink hearts', says: 'Love is on TV tonight', fur: ['pink', 'red'], style: ['hearts', 'mom', 'dad', 'baby', 'votter'] },
  paaske: { name: 'Spring colours', says: 'Yellow, mint and happy', fur: ['yellow', 'mint'], style: ['socks', 'baby', 'explorer', 'and', 'frosk'] },
  sommer: { name: 'Beach day', says: 'Sun, sand and coconuts', fur: ['orange', 'sky', 'yellow'], style: ['pirate', 'hero', 'star', 'briller', 'bobler', 'stjernebriller'] },
  skummel: { name: 'Spooky night', says: 'Who is under the fur?', fur: ['black', 'orange', 'purple'], style: ['ghost', 'villain', 'clown', 'skjelett', 'lapp', 'nese'] },
  jul: { name: 'Red and cosy', says: 'Red fur and warm mittens', fur: ['red', 'green', 'white'], style: ['socks', 'dad', 'mom', 'king', 'votter', 'nese'] },
  rom: { name: 'Space night', says: 'Dress for the stars', fur: ['purple', 'black', 'sky'], style: ['robot', 'star', 'hero', 'romfarer', 'astronauthjelm', 'romling', 'galakse', 'galaksehender'] },
  jungel: { name: 'Wild jungle', says: 'Stripes, spots and leaves', fur: ['green', 'orange', 'brown'], style: ['stripes', 'spots', 'warrior', 'explorer', 'chief', 'junglekrone', 'redehatt', 'frosk'] },
  kongelig: { name: 'Royal evening', says: 'Kings and queens only', fur: ['purple', 'red', 'yellow'], style: ['king', 'queen', 'wizard', 'junglekrone', 'monokkel', 'gull'] },
  skurk: { name: 'Best villain', says: 'Look as bad as you can', fur: ['black', 'grey', 'red'], style: ['villain', 'bandit', 'pirate', 'lapp', 'ninja', 'lava'] },
  helt: { name: 'Super heroes', says: 'Bright colours, big hearts', fur: ['red', 'sky', 'yellow'], style: ['hero', 'doctor', 'sheriff', 'warrior', 'band', 'stjerner'] },
};
// Høytidene, fra og med og til og med, som måned og dag. Den første som passer, gjelder. Påsken flytter på seg.
const DAYS = [['nyttaar', 1229, 1231], ['nyttaar', 101, 106], ['hjerter', 210, 215], ['skummel', 1020, 1101], ['jul', 1201, 1228], ['sommer', 620, 731], ['vinter', 107, 120]];
const WEEKS = ['rom', 'jungel', 'kongelig', 'skurk', 'helt'];
function easter(y) { // første påskedag
  const [a, b, c] = [y % 19, Math.floor(y / 100), y % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
export function themeOf(now = new Date()) {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  const away = (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - easter(now.getFullYear())) / 864e5;
  const k = away > -8.5 && away < 1.5 ? 'paaske' : DAYS.find(([, from, to]) => day >= from && day <= to)?.[0] ?? WEEKS[Math.floor(now.getTime() / 6048e5) % WEEKS.length];
  return { k, ...THEMES[k] };
}
// Antrekket er { f: pelsfargen, s: [resten] }. 0 er at det ikke treffer, 1 er litt, og 2 er helt.
export const fits = (theme, outfit) => (theme.fur.includes(outfit?.f) ? 1 : 0) + (outfit?.s?.some((o) => theme.style.includes(o)) ? 1 : 0);
