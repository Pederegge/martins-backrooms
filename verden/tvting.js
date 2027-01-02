// Det Produsenten kan eie i APEduction TV: feller, monstre, hjelp og show. Listen brukes av nettsiden (tv/), som selger det for stjerner man har spilt seg til,
// og av spillet (tvganger.js), som gjør det sterkere. Nettsiden sender bare hvor langt hver ting er kommet, og spillet slår opp tallene her.
// Ingenting her kan kjøpes for penger.

// port: hvor lenge den står, og hva den koster. Alle listene har ett tall for hvert trinn, og det første gjelder også når du bare får prøve den i kveld.
export const POWER = {
  port: { stays: [11, 15, 19], cost: [25, 22, 18] },
  lys: { lasts: [7, 9, 11], wait: [25, 21, 16] },
  alarm: { calls: [1, 2, 2], most: [1, 1, 2] },
  lyd: { sounds: [1, 3, 5], cost: [12, 10, 8] },
  monster: { wait: [9, 7, 7], many: [1, 1, 2] },
  mutant: { cost: [60, 50, 40] },
  fart: { from: [0, 1], cost: [1, 0.8] },     // fra trinn to er det andre trinnet åpent fra start, og alt er billigere
  sans: { from: [0, 1], cost: [1, 0.8] },
  tid: { more: [10, 14, 18] },
  liv: { cost: [55, 45, 45], floor: [1, 1, 2] },
  roer: { hits: [3, 5, 7] },
  venn: { cost: [40, 32, 24] },
  skall: { stun: [3, 4.5, 6], most: [1, 2, 3] },
  reklame: { pays: [25, 32, 40], lasts: [6, 7, 8] },
  jubel: { loud: [1, 1.6, 2.2] },
  raseri: { lasts: [8, 10, 12] },
  evne: { cost: [40, 33, 26] },
  en: { more: [2, 3, 4] },
  tips: { gives: [20, 28, 36] },
  nott: { cost: [45, 36, 36], floor: [1, 1, 2] },
  kasse: { first: [45, 60, 75, 90] },         // disse to har trinn 0, for alle har dem litt fra før
  fans: { first: [20, 24, 28, 32] },
};
export const power = (kit, k, what) => { const list = POWER[k][what]; const at = k === 'kasse' || k === 'fans' ? kit?.[k] ?? 0 : (kit?.[k] ?? 1) - 1; return list[Math.max(0, Math.min(list.length - 1, at))]; };

// Mutasjonene. tough er hvor mye mer de tåler i arenaen. size og more ganges med det monsteret har fra før. pay er hvor mye mer seerne liker en jakt med det.
export const STRAINS = {
  kjempe: { size: 1.32, most: 1.9, pitch: 0.7, more: { chase: 0.94, reach: 1.15 }, aura: null, pay: 1.15, tough: 1.5 },
  rask: { size: 0.68, most: 9, pitch: 1.45, more: { chase: 1.12, walk: 1.4 }, aura: [0.02, 0.1, 0.32], pay: 1.15, tough: 0.7 },
  lyser: { size: 1, most: 9, pitch: 1.1, more: { sight: 1.35, memory: 1.4 }, aura: [0.05, 0.42, 0.08], pay: 1.2, tough: 1 },
  gull: { size: 1.08, most: 9, pitch: 0.9, more: {}, aura: [0.5, 0.3, 0.03], pay: 1.6, tough: 1.25 },
};

// Alt man kan få. start er hvor langt det er kommet når man begynner. price er hva hvert trinn koster i stjerner.
// says er hva hvert trinn gir, det første først.
export const THINGS = [
  { k: 'port', part: 'traps', name: 'Gate', start: 1, price: [0, 3, 6], says: ['Drops a gate in a doorway for 11 seconds', 'Stays down for 15 seconds', 'Stays down for 19 seconds and costs less'] },
  { k: 'lys', part: 'traps', name: 'Lights out', start: 1, price: [0, 3, 6], says: ['Turns off the lights for 7 seconds', '9 seconds of darkness', '11 seconds, and ready again sooner'] },
  { k: 'alarm', part: 'traps', name: 'Alarm plate', start: 0, price: [4, 4, 7], says: ['A red plate on the floor. Step on it, and a monster comes looking', 'Two monsters come looking', 'You can have two plates out'] },
  { k: 'lyd', part: 'traps', name: 'Spooky noise', start: 0, price: [2, 3, 4], says: ['Knocking and whispers from a spot you choose', 'Footsteps walk up to them', 'Longer, and it costs less'] },
  { k: 'monster', part: 'monsters', name: 'Send a monster', start: 1, price: [0, 3, 7], says: ['The closest monster goes where you point', 'Ready again sooner', 'Two monsters go together'] },
  { k: 'mutant', part: 'monsters', name: 'Mutate', start: 0, price: [5, 4, 6], says: ['Your mutation cards work in the halls too', 'They cost less there', 'They cost even less'] },
  { k: 'fart', part: 'monsters', name: 'Faster', start: 0, price: [4, 5], says: ['Makes all the monsters faster', 'Step two is open from the start'] },
  { k: 'sans', part: 'monsters', name: 'Sharper', start: 0, price: [4, 5], says: ['Makes all the monsters see and hear better', 'Step two is open from the start'] },
  { k: 'm_rask', part: 'mutations', name: 'Zippy', start: 1, price: [0], says: ['Small, blue and very quick'] },
  { k: 'm_lyser', part: 'mutations', name: 'Glower', start: 0, price: [6], says: ['Glows green. Easy to see, and it sees you too'] },
  { k: 'm_kjempe', part: 'mutations', name: 'Biggie', start: 0, price: [8], says: ['Huge and a bit slow. The viewers love it'] },
  { k: 'm_gull', part: 'mutations', name: 'Superstar', start: 0, price: [12], says: ['Made of gold. A chase with this one gives the most viewers'] },
  // Arenaen: hvem man kan sende inn. De fire første har alle.
  { k: 'a_sag', part: 'fighters', name: 'The saw', start: 0, price: [3], says: ['Swings wide. Comes from wave 1'] },
  { k: 'a_spytter', part: 'fighters', name: 'The spitter', start: 0, price: [3], says: ['Spits from far away. Comes from wave 1'] },
  { k: 'a_kriger', part: 'fighters', name: 'The warrior', start: 0, price: [4], says: ['Fights with a sword. Comes from wave 2'] },
  { k: 'a_hornet', part: 'fighters', name: 'The horned one', start: 0, price: [5], says: ['Has armour. Comes from wave 2'] },
  { k: 'a_mutant', part: 'fighters', name: 'The mutant', start: 0, price: [5], says: ['Pretends to be a friend. Comes from wave 2'] },
  { k: 'a_sagmann', part: 'fighters', name: 'Sword-Saw', start: 0, price: [6], says: ['Chains and saws. Comes from wave 4'] },
  { k: 'a_skjold', part: 'fighters', name: 'The shield', start: 0, price: [6], says: ['Hides behind a shield. Comes from wave 4'] },
  { k: 'a_kjempe', part: 'fighters', name: 'The giant', start: 0, price: [8], says: ['Huge and slow. Comes from wave 5'] },
  { k: 'a_vakt', part: 'fighters', name: 'The guard', start: 0, price: [4], says: ['As strong as the warrior, with a helmet'] },
  { k: 'a_bueskytter', part: 'fighters', name: 'The bone archer', start: 1, price: [0], says: ['Fast arrows from far away. Breaks easily. Comes from wave 2'] },
  { k: 'a_pistolvakt', part: 'fighters', name: 'The plasma guard', start: 0, price: [5], says: ['Three shots in a row that wear down the shield. Comes from wave 5'] },
  { k: 'a_lavakaster', part: 'fighters', name: 'The lava thrower', start: 0, price: [6], says: ['Throws over pillars and shields. Comes from wave 6'] },
  { k: 'a_rakettbamse', part: 'fighters', name: 'The rocket teddy', start: 0, price: [7], says: ['One slow rocket with a big bang. It hits your monsters too. Comes from wave 7'] },
  { k: 'a_ildmaker', part: 'fighters', name: 'The Fire Maker', start: 0, price: [7], says: ['Short range, long flames. Burns your monsters too. Comes from wave 5'] },
  { k: 'en', part: 'fighters', name: 'Bigger gate', start: 1, price: [0, 3, 5], says: ['Send more monsters in while they fight', 'One more in each fight', 'Two more in each fight'] },
  { k: 'raseri', part: 'fighters', name: 'Rage', start: 1, price: [0, 4, 5], says: ['Everyone in the arena gets angry for 8 seconds', '10 seconds', '12 seconds'] },
  // Bossene. Én av dem kan stå klar ved siden av kortstokken. De to siste er så store at de bare kommer når spilleren er alene.
  { k: 'b_golemboss', part: 'bosses', name: 'The rock', start: 0, price: [6], says: ['Throws stones and stamps'] },
  { k: 'b_krabbeboss', part: 'bosses', name: 'The crab', start: 0, price: [6], says: ['Hard shell, and claws that grab'] },
  { k: 'b_edderkoppboss', part: 'bosses', name: 'The spider', start: 0, price: [7], says: ['Eight legs, and very close'] },
  { k: 'b_bukkboss', part: 'bosses', name: 'The ram', start: 0, price: [7], says: ['Runs straight at them'] },
  { k: 'b_bamseboss', part: 'bosses', name: 'The teddy', start: 0, price: [8], says: ['Wants a hug. A hard one'] },
  { k: 'b_ormboss', part: 'bosses', name: 'The worm', start: 0, price: [8], says: ['Digs, and comes up where you stand'] },
  { k: 'b_flaggermusboss', part: 'bosses', name: 'The bat', start: 0, price: [9], says: ['Attacks from the air'] },
  { k: 'b_romboss', part: 'bosses', name: 'The alien', start: 0, price: [10], says: ['Nobody knows what it wants'] },
  { k: 'b_kjempeboss', part: 'bosses', name: 'The great giant', start: 0, price: [11], says: ['As tall as the gate'] },
  { k: 'b_kraken', part: 'bosses', name: 'The deep one', start: 0, price: [14], says: ['Bigger than the arena. From wave 10'] },
  { k: 'b_titan', part: 'bosses', name: 'The colossus', start: 0, price: [15], says: ['The biggest one there is. From wave 10'] },
  { k: 'evne', part: 'help', name: 'Power card', start: 1, price: [0, 4, 5], says: ['Drops a power card in the arena', 'Costs less', 'Costs even less'] },
  { k: 'tid', part: 'help', name: 'More time', start: 1, price: [0, 3, 5], says: ['+10 seconds on the clock', '+14 seconds', '+18 seconds'] },
  { k: 'liv', part: 'help', name: 'Extra life', start: 1, price: [0, 4, 7], says: ['Drops an extra life, once on each floor', 'Costs less', 'Twice on each floor'] },
  { k: 'skall', part: 'help', name: 'Banana peel', start: 1, price: [0, 4, 5], says: ['A monster that walks over it falls for 3 seconds', 'Falls over for longer, and you can have two', 'Even longer, and you can have three'] },
  { k: 'roer', part: 'help', name: 'Iron pipe', start: 0, price: [4, 4, 5], says: ['Drops a pipe that lasts for 3 hits', 'Lasts for 5 hits', 'Lasts for 7 hits'] },
  { k: 'venn', part: 'help', name: 'Friend', start: 0, price: [4, 4, 5], says: ['Brings a lost friend back', 'Costs less', 'Costs even less'] },
  { k: 'tips', part: 'help', name: 'Scrap tip', start: 1, price: [0, 3, 5], says: ['20 scrap to build with, in Build to survive', '28 scrap', '36 scrap'] },
  { k: 'nott', part: 'help', name: 'Spare coconut', start: 1, price: [0, 4, 6], says: ['Puts a golden coconut back in the nest, in Build to survive', 'Costs less', 'You can do it more often'] },
  { k: 'kasse', part: 'show', name: 'Bigger budget', start: 0, price: [3, 5, 8], says: ['Every show starts with 60', 'Starts with 75', 'Starts with 90'] },
  { k: 'fans', part: 'show', name: 'Loyal fans', start: 0, price: [3, 5, 8], says: ['More people watch from the start', 'Even more from the start', 'A packed house from the start'] },
  { k: 'reklame', part: 'show', name: 'Ad break', start: 1, price: [0, 3, 5], says: ['The monsters wait for 6 seconds, and you get 25', '7 seconds, and you get 32', '8 seconds, and you get 40'] },
  { k: 'jubel', part: 'show', name: 'Cheer', start: 1, price: [0, 2, 3], says: ['Lets them hear the crowd', 'A bigger crowd', 'The whole stadium'] },
];
export const PARTS = [['traps', 'Traps'], ['monsters', 'Monsters'], ['mutations', 'Mutations'], ['fighters', 'Arena'], ['bosses', 'Bosses'], ['help', 'Help'], ['show', 'Show']];
export const thing = (k) => THINGS.find((t) => t.k === k);
export const startKit = () => Object.fromEntries(THINGS.map((t) => [t.k, t.start]));
// Hvem Produsenten er for spilleren. Man velger fra listen, så ingen skriver noe selv. 0 er at det ikke er valgt, og da brukes navnet på studioet.
export const SENDERS = ['', 'Dad', 'Mum', 'Grandpa', 'Grandma', 'My brother', 'My sister', 'My friend'];
// Bare tall som finnes, slipper inn.
export const cleanKit = (kit) => Object.fromEntries(THINGS.map((t) => { const n = Math.floor(Number(kit?.[t.k])); return [t.k, Math.max(t.start, Math.min(t.price.length, Number.isFinite(n) ? n : 0))]; }));

// Pynt på monstrene. Den gjør dem ikke sterkere, svakere, vanskeligere å se eller mer sett på, og skal aldri gjøre det. Skal noe selges en gang, er det dette.
// tint ganges med fargene i figuren. aura er et svakt skjær, og en mutasjon går foran det.
export const COATS = [
  { k: 'is', name: 'Frostbite', price: 6, tint: [0.75, 1.2, 1.9], aura: [0.01, 0.05, 0.12] },
  { k: 'godteri', name: 'Candy', price: 6, tint: [1.9, 0.8, 1.35], aura: [0.1, 0.02, 0.06] },
  { k: 'lava', name: 'Hot lava', price: 8, tint: [2, 0.75, 0.4], aura: [0.13, 0.035, 0] },
  { k: 'gress', name: 'Jungle moss', price: 6, tint: [0.75, 1.7, 0.6], aura: [0.02, 0.07, 0.01] },
  { k: 'gresskar', name: 'Pumpkin', price: 7, tint: [2, 1.05, 0.3], aura: [0.1, 0.045, 0] },
];
// Det som skjer rundt et monster når det kommer inn.
export const ENTRANCES = [
  { k: 'konfetti', name: 'Confetti', price: 5, tint: [1, 0.35, 0.75], up: 3.4 },
  { k: 'bananer', name: 'Banana rain', price: 5, tint: [1, 0.75, 0.08], up: 4.2 },
  { k: 'sno', name: 'Snow puff', price: 5, tint: [0.8, 0.92, 1], up: 2 },
  { k: 'gnister', name: 'Sparks', price: 7, tint: [1, 0.45, 0.06], up: 4.8 },
];
export const SKINS = [...COATS.map((c) => ({ ...c, slot: 'coat' })), ...ENTRANCES.map((c) => ({ ...c, slot: 'entrance' }))];

// Stjernene for en sending. Hver av dem har en grunn man kan se på nettsiden mens man sender.
const COMMON = [
  { k: 'tid', words: 'On air for 2 minutes', much: (b) => b.t / 120, says: (b) => `${Math.floor(b.t / 60)}:${String(Math.floor(b.t % 60)).padStart(2, '0')}` },
  { k: 'folk', words: '500K watching at once', much: (b) => b.b / 5e5, says: (b) => crowdText(b.b) },
  { k: 'flere', words: '2 million watching at once', much: (b) => b.b / 2e6, says: (b) => crowdText(b.b) },
];
export const STARS = [
  ...COMMON,
  { k: 'unna', words: '3 close escapes', much: (b) => escapes(b) / 3, says: (b) => `${escapes(b)} of 3` },
  { k: 'etasje', words: 'The ape reaches floor 3', much: (b) => b.e / 3, says: (b) => `Floor ${b.e}` },
];
// Og i arenaen, der det gjelder å gjøre kampene jevne.
export const ARENA_STARS = [
  { k: 'bra', words: 'One minute of great TV', much: (b) => (b.g ?? 0) / 60, says: (b) => `${Math.floor(b.g ?? 0)} s` },
  { k: 'alle', words: 'Four different monsters on stage', much: (b) => (b.k?.length ?? 0) / 4, says: (b) => `${Math.min(4, b.k?.length ?? 0)} of 4` },
  { k: 'mot', words: 'The ape beats a WILD wave unhurt', much: (b) => (b.h ?? 0) / 3, says: (b) => (b.h > 2 ? 'Yes!' : 'Not yet') },
  { k: 'folk', words: '1 million watching at once', much: (b) => b.b / 1e6, says: (b) => crowdText(b.b) },
  { k: 'bolge', words: 'The ape reaches wave 5', much: (b) => b.e / 5, says: (b) => `Wave ${b.e}` },
];
const FIGHTS = [...COMMON, { k: 'jevn', words: '3 fair fights', much: (b) => fair(b) / 3, says: (b) => `${fair(b)} of 3` }];
// I Build to survive og Boss rush gjelder det samme, med hver sin siste stjerne.
export const BUILD_STARS = [...FIGHTS, { k: 'natt', words: 'The ape reaches wave 4', much: (b) => b.e / 4, says: (b) => `Wave ${b.e}` }];
export const BOSS_STARS = [...FIGHTS, { k: 'bosser', words: 'The ape reaches boss 5', much: (b) => b.e / 5, says: (b) => `Boss ${b.e}` }];
export const listOf = (b) => ({ arena: ARENA_STARS, build: BUILD_STARS, boss: BOSS_STARS })[b?.w] ?? STARS;
export const crowdText = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `${Math.round(n / 1000)}K`);
const escapes = (b) => ['hair', 'away', 'fight'].reduce((n, k) => n + (b.l[k]?.[0] ?? 0), 0);
const fair = (b) => ['even', 'brink', 'lastnut'].reduce((n, k) => n + (b.l[k]?.[0] ?? 0), 0);
export const starsOf = (b) => (b ? listOf(b).filter((s) => s.much(b) >= 1).length : 0);

// Komboer: to kort som passer sammen, spilt rett etter hverandre. m_ er en hvilken som helst mutasjon. Hver av dem gir seere én gang i hver sending,
// og én stjerne første gang du finner den. Listen skal bare bli lengre, for studioene husker dem etter nummeret.
export const COMBOS = [
  { k: 'spok', name: 'Ghost story', cards: ['lys', 'lyd'] },
  { k: 'blindvei', name: 'Dead end', cards: ['port', 'monster'] },
  { k: 'morke', name: 'Mind your feet', cards: ['alarm', 'lys'] },
  { k: 'banan', name: 'Banana split', cards: ['skall', 'monster'] },
  { k: 'kamp', name: 'Fight night', cards: ['roer', 'monster'] },
  { k: 'pause', name: 'Doctor on set', cards: ['reklame', 'liv'] },
  { k: 'tilbake', name: 'The comeback', cards: ['liv', 'jubel'] },
  { k: 'gjensyn', name: 'The reunion', cards: ['venn', 'jubel'] },
  { k: 'stjerne', name: 'Star entrance', cards: ['m_', 'jubel'] },
  { k: 'labben', name: 'Mad science', cards: ['m_', 'lys'] },
  { k: 'storliten', name: 'Little and large', cards: ['a_liten', 'a_kjempe'] },
  { k: 'riddere', name: 'Old rivals', cards: ['a_kriger', 'a_skjold'] },
  { k: 'tommer', name: 'Timber!', cards: ['a_sag', 'a_sagmann'] },
  { k: 'falsk', name: 'Double trouble', cards: ['a_mutant', 'm_'] },
  { k: 'kjempestjerne', name: 'Big star', cards: ['a_kjempe', 'm_gull'] },
  { k: 'sint', name: 'Banana drama', cards: ['raseri', 'skall'] },
  { k: 'rettferdig', name: 'Fair is fair', cards: ['raseri', 'evne'] },
  { k: 'ekstra', name: 'Encore!', cards: ['raseri', 'jubel'] },
  { k: 'lonning', name: 'Payday', cards: ['tips', 'jubel'] },
  { k: 'nattmat', name: 'Midnight snack', cards: ['nott', 'reklame'] },
];
const COMBO = 20; // sekunder mellom de to kortene, høyst
const suits = (want, card) => (want === 'm_' ? card.startsWith('m_') : want === card);
// Holder styr på hva som er spilt. add(kortene som nettopp ble spilt, sekunder på klokka) svarer med komboene det ga.
export class Combos {
  constructor() { this.late = []; this.had = new Set(); }
  add(cards, now) {
    this.late = this.late.filter((o) => now - o.at <= COMBO);
    const old = this.late.map((o) => o.c);
    this.late.push(...cards.map((c) => ({ c, at: now })));
    const all = [...old, ...cards];
    const won = COMBOS.filter(({ k, cards: [a, b] }) => !this.had.has(k) && cards.some((c) => suits(a, c) || suits(b, c)) && all.some((c) => suits(a, c)) && all.some((c) => suits(b, c)));
    for (const o of won) this.had.add(o.k);
    return won;
  }
}

// Navnet på studioet trekkes av disse ordene, og sendes som to tall. Ingen skriver noe selv.
export const FIRST = ['Golden', 'Wild', 'Midnight', 'Jungle', 'Turbo', 'Royal', 'Lucky', 'Electric', 'Thunder', 'Secret', 'Cosmic', 'Hairy', 'Jumbo', 'Sunny', 'Crazy', 'Velvet'];
export const SECOND = ['Banana', 'Coconut', 'Parrot', 'Vine', 'Mango', 'Tiger', 'Volcano', 'Drum', 'Lagoon', 'Toucan', 'Comet', 'Popcorn', 'Moon', 'Papaya', 'Bongo', 'Waterfall'];
export const studioName = (name) => { const [a, b] = String(name).split('-').map(Number); return FIRST[a] && SECOND[b] ? `${FIRST[a]} ${SECOND[b]} TV` : null; };
