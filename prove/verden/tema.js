// Musikken til modusene. Hver har sin egen grunntone, tromming og melodi, og spillet setter sammen en ny runde hver gang (se draw i puls.js).
// calls er rop på to takter og answers er svarene: [navn, styrke]. De settes sammen fritt, så alle rop passer til alle svar.
// lines er flere basslinjer på fire takter, og hands er trommene, med den viktigste først. heat i mood() slipper til flere av dem.
// air er hvor ofte det bare kommer et rop eller et svar. root er halvtoner fra a, sinks er hvor mange halvtoner musikken synker når heat er 1.

// En basslinje: samme rytme i hver takt, og én tone for hver. rhythm er [sted, lengde, styrke].
const bass = (rhythm, ...tones) => tones.flatMap((tone, i) => rhythm.map(([step, length, force]) => [i * 16 + step, tone, length, force]));

const MARCH = [[0, 3, 1], [6, 1.6, 0.8], [8, 3, 0.95], [14, 1.4, 0.75]];
const CHARGE = [[0, 2.2, 1], [3, 1.6, 0.85], [6, 1.7, 0.9], [8, 2.2, 1], [11, 1.6, 0.85], [14, 1.7, 0.9]];
const GALLOP = [[0, 1.8, 1], [2, 0.9, 0.7], [3, 0.9, 0.8], [4, 1.8, 0.9], [6, 0.9, 0.7], [7, 0.9, 0.8], [8, 1.8, 1], [10, 0.9, 0.7], [11, 0.9, 0.8], [12, 1.8, 0.9], [14, 0.9, 0.8]];
const STOMP = [[0, 6, 1], [8, 3, 0.95], [13, 2.4, 0.8]];
const CRUSH = [[0, 1.8, 1], [2, 1.6, 0.8], [6, 1.6, 0.9], [8, 1.8, 1], [10, 1.6, 0.8], [14, 1.6, 0.9]];
const SNEAK = [[0, 1.3, 1], [3, 0.9, 0.8], [6, 1.6, 0.95], [11, 0.9, 0.7], [14, 1.2, 0.8]];
const PROWL = [[0, 1.6, 1], [3, 1.2, 0.85], [4, 1, 0.7], [7, 1, 0.8], [8, 1.6, 0.95], [11, 1.2, 0.85], [14, 1.4, 0.9]];
const HUSH = [[0, 7, 1]];
const THREES = [[0, 2, 1], [3, 2, 0.8], [6, 2, 0.9], [9, 2, 0.8], [12, 2.6, 0.95]];
const LONELY = [[0, 5, 1], [8, 3, 0.8], [14, 1.4, 0.7]];

export const THEMES = {
  // Sanden og publikum. Et stort tema for lavt messing over brede akkorder, i to deler som følger etter hverandre, og et rørblad som sørger mellom bølgene.
  // Hver runde er skrevet til sin egen basslinje. then er runden som må komme etter, og second kan bare komme slik.
  // Det siste tallet i en frase er hvor langt du må ha kommet før den er med: -stor er med trompeter, og spilles over den andre.
  gladiator: { war: { shines: 0.62, under: 0.52, layers: [['arena-krig1', 1], ['arena-krig2', 0.95], ['arena-krig3', 0.9]], last: ['arena-siste', 0.9], floor: ['arena-bunn', 0.9], marks: { inn: ['arena-inn', 0.9, 2.36], bolge: ['arena-bolge', 0.7, 0.268], seier: ['arena-seier', 0.95, 0], tap: ['arena-tap', 0.9, 0] } }, root: -7, pauke: ['a', 5], metal: false, skins: ['stokk', 'gong'], calm: 0.8, plays: [70, 120], rests: [6, 12], parts: ((calm, battle) => [calm, calm, battle, battle])({
    tempo: 80, swing: 0, toms: [15], grows: true,
    line: [bass(STOMP, 'd', 'd', 'g', 'a'), bass(HUSH, 'd', 'd', 'g', 'a')],
    hands: [['kjempe', 0.36, 0, '8...............', '8.........5.....'], ['tumba', 0.26, 0, '....4.....4..3..', '....4..3..4..34.'], ['stokk', 0.26, 0, '......5.6...5...', '......5.6..45.5.']],
    rounds: [
      Object.assign([['arena-rolig1', 0, 0.75], ['arena-under5', 0, 0.4]], { line: 1 }),
      Object.assign([['arena-rolig2', 0, 0.75], ['arena-under5', 0, 0.4]], { line: 1 }),
      Object.assign([['arena-rolig3', 0, 0.7], ['arena-streng', 0, 0.45]], { line: 0 }),
      Object.assign([['arena-fjern', 0, 0.8], ['arena-under5', 0, 0.45]], { line: 0 }),
      Object.assign([['arena-streng', 0, 0.6], ['arena-under5', 0, 0.4]], { line: 0 }),
    ],
  }, {
    tempo: 112, swing: 0, toms: [4, 7, 12, 15], grows: true,
    line: [bass(MARCH, 'd', 'd', 'bb', 'f'), bass(MARCH, 'g', 'd', 'bb', 'a'), bass(CHARGE, 'd', 'c', 'bb', 'a'), bass(CHARGE, 'd', 'f', 'g', 'a'), bass(GALLOP, 'd', 'd', 'd', 'c'), bass(GALLOP, 'd', 'bb', 'g', 'a')],
    hands: [['kjempe', 0.66, 0, '9.....7.9...6...', '9.....7.9...6.78', '9..8..7.9.......'], ['tumba', 0.44, 0, '6..6..6.6..6.6..', '6..6..6.6.66.678'], ['stokk', 0.46, 0, '..75.75...75.75.', '..75.75...757575'], ['conga', 0.38, 0, '..6..67...6..67.', '..6..67...6.6767'], ['bongo-h', 0.34, 0, '7.547.547.547.54', '7.547.547.545678'], ['rist', 0.24, 0, '6464646464646464']],
    rounds: [
      Object.assign([['arena-tema1', 0, 0.9], ['arena-tema1-stor', 0, 0.55, 0.3], ['arena-under1', 0, 0.75]], { line: 0, then: 1 }),
      Object.assign([['arena-tema2', 0, 0.9], ['arena-tema2-stor', 0, 0.55, 0.3], ['arena-under2', 0, 0.75], ['arena-tegn', 48, 0.6]], { line: 1, second: true }),
      Object.assign([['arena-tema3', 0, 0.9], ['arena-tema3-stor', 0, 0.55, 0.2], ['arena-under3', 0, 0.75]], { line: 2, then: 3 }),
      Object.assign([['arena-tema4', 0, 0.9], ['arena-tema4-stor', 0, 0.55, 0.2], ['arena-under4', 0, 0.75], ['arena-tegn', 48, 0.6]], { line: 3, second: true }),
      Object.assign([['arena-driv1', 0, 0.8], ['arena-tegn', 48, 0.5]], { line: 4 }),
      Object.assign([['arena-driv2', 0, 0.8], ['arena-tegn', 48, 0.5]], { line: 5 }),
      Object.assign([['arena-klage1', 0, 0.75], ['arena-under3', 0, 0.55]], { line: 2 }),
      Object.assign([['arena-klage2', 0, 0.75], ['arena-under2', 0, 0.55]], { line: 1 }),
    ],
  }) },

  // Marimba, kalimba og fløyte i D-dur over bongoer. Den blir fortere og fyldigere jo mindre tid du har igjen.
  kokos: { root: -7, pauke: ['a', 5], metal: false, skins: ['stokk', 'kloss', 'kant'], calm: 0.85, parts: [0, 1].map((step) => ({ tempo: 96, swing: 0.12,
    lines: [bass(SNEAK, 'd', 'd', 'g', 'd'), bass(SNEAK, 'd', 'c', 'g', 'a'), bass(LONELY, 'd', 'g', 'c', 'a')],
    hands: [['conga', 0.34, 0, '6..4..5.6..4.45.', '6..4..5.6.44.45.'], ['stokk', 0.22, 0, '..5...4...5..4..', '..5...4...5.44..'], ['bongo-d', 0.26, 0, '5.3.4.3.5.3.4.34', '5.3.4.3.5.343.45']].slice(0, 2 + step),
    calls: [['kokos-rop1', 0.6], ['kokos-rop2', 0.6], ['kokos-rop3', 0.45]],
    answers: [['kokos-svar1', 0.5], ['kokos-svar2', 0.5], ['kokos-svar3', 0.45]], air: 0.18,
  })).concat([2, 3].map((step) => ({ tempo: 120, swing: 0.08, toms: [6, 14],
    lines: [bass(PROWL, 'd', 'd', 'g', 'a'), bass(PROWL, 'd', 'c', 'g', 'd'), bass(CHARGE, 'd', 'd', 'c', 'g'), bass(PROWL, 'g', 'a', 'd', 'd')],
    hands: [['conga', 0.46, 0, '7..5.67.7..5.67.', '7..5.67.7..56767'], ['bongo-h', 0.42, 0, '7.547.547.547.54', '7.547.547.545678'], ['stokk', 0.36, 0, '7..7..7...7.7...', '7..7..7...7.7.7.'], ['kant', 0.34, 0, '....8..3....8..3', '....8..3....8.56'], ['tumba', 0.42, 0, '8.....6.8..6....', '8.....6.8..6..78'], ['rist', 0.26, 0, '6464646464646464']],
    calls: step === 2 ? [['kokos-slag1', 0.6], ['kokos-slag2', 0.6], ['kokos-slag4', 0.45]] : [['kokos-slag1', 0.7], ['kokos-slag2', 0.7], ['kokos-slag3', 0.6]],
    answers: [['kokos-mot1', 0.6], ['kokos-mot2', 0.5], ['kokos-mot3', 0.6], ['kokos-slag3', 0.5]], air: step === 2 ? 0.2 : 0.1,
  }))) },

  // På tå gjennom et mørkt hus. Plukkede strenger, fagott og marimba som later som ingenting, til noen blir tatt på fersken.
  ting: { root: -7, pauke: ['a', 5], metal: false, skins: ['kloss', 'kant', 'kasse'], calm: 0.8, parts: [0, 1].map((step) => ({ tempo: 88, swing: 0.24,
    lines: [bass(SNEAK, 'd', 'd', 'g', 'd'), bass(SNEAK, 'd', 'f', 'g', 'a'), bass(HUSH, 'd', 'c', 'bb', 'a')],
    hands: [['kloss', 0.18, 0, '5.....4.5...4...', '5.....4.5..44...'], ['bongo-d', 0.24, 0, '4...3..34...3.4.', '4...3..34..33.45']].slice(0, 1 + step),
    calls: [['ting-rop1', 0.55], ['ting-rop2', 0.5], ['ting-rop3', 0.4]],
    answers: [['ting-svar1', 0.45], ['ting-svar2', 0.42], ['ting-svar3', 0.38]], air: 0.28,
  })).concat([2, 3].map((step) => ({ tempo: 116, swing: 0.14, toms: [6, 14],
    lines: [bass(PROWL, 'd', 'd', 'g', 'a'), bass(PROWL, 'd', 'f', 'g', 'd'), bass(CHARGE, 'd', 'd', 'bb', 'a')],
    hands: [['kasse', 0.42, 0, '8..5..6.7.5.....', '8..5..6.7.5..5.6'], ['kant', 0.34, 0, '....7..3....7...', '....7..3....7.56'], ['bongo-h', 0.36, 0, '7.547.547.547.54', '7.547.547.545678']].slice(0, step),
    calls: step === 2 ? [['ting-slag1', 0.55], ['ting-slag3', 0.4], ['ting-mot2', 0.45]] : [['ting-slag1', 0.7], ['ting-slag2', 0.65], ['ting-slag3', 0.5]],
    answers: [['ting-mot1', 0.55], ['ting-mot2', 0.5], ['ting-mot3', 0.5]], air: step === 2 ? 0.22 : 0.12,
  }))) },

  // Én stor ting som kommer mot deg. Tungt og lavt, med en halvtone som gnager.
  bossjakt: { root: -5, pauke: ['e', 0], skins: ['gong', 'stokk'], calm: 0.7, parts: [0, 1].map((step) => ({ tempo: 77, swing: 0,
    lines: [bass(STOMP, 'e', 'e', 'f', 'e'), bass(HUSH, 'e', 'f', 'e', 'e'), bass(STOMP, 'e', 'g', 'f', 'e')],
    hands: [['kjempe', 0.5, 0, '9...............', '9.......6.......'], ['gong', 0.3, 0, '7...............', '................', '................', '................'], ['tumba', 0.32, 0, '......4.....4...', '......4...4.4...']].slice(0, 2 + step),
    calls: [['boss-rop1', 0.8], ['boss-rop2', 0.8], ['boss-rop3', 0.65]],
    answers: [['boss-svar1', 0.5], ['boss-svar2', 0.45], ['boss-rop3', 0.5]], pads: [['boss-glass1', 0.3], ['boss-glass2', 0.3]], air: 0.22,
  })).concat([2, 3].map((step) => ({ tempo: 100, swing: 0, toms: [2, 6, 10, 14, 15],
    lines: [bass(CRUSH, 'e', 'e', 'f', 'e'), bass(CRUSH, 'e', 'g', 'f', 'e'), bass(CRUSH, 'e', 'bb', 'e', 'f'), bass(STOMP, 'e', 'e', 'e', 'f')],
    hands: [['kjempe', 0.72, 0, '9...7...9...7...', '9...7...9.7.789.', '9.......9.......'], ['stokk', 0.46, 0, '..6...6...6...66', '..6...6.6.6.6666'], ['gong', 0.34, 0, '8...............', '................', '................', '................'], ['tumba', 0.46, 0, '6.66..6.6.66..6.', '6.66..6.6.666678'], ['bongo-l', 0.42, 0, '...6..7....6..7.', '...6..7....6.678'], ['conga', 0.4, 0, '.6.6.6.6.6.6.6.6']],
    calls: step === 2 ? [['boss-mot2', 0.7], ['boss-slag4', 0.5], ['boss-mot1', 0.6]] : [['boss-slag1', 0.9], ['boss-slag2', 0.9], ['boss-slag3', 0.85], ['boss-slag4', 0.8]],
    answers: [['boss-mot1', 0.8], ['boss-mot2', 0.75], ['boss-mot3', 0.5]], pads: [['boss-glass2', 0.25]], air: step === 2 ? 0.25 : 0.12,
  }))) },

  // Her er det du som er faren, og den vet det. Fagott, klarinett og saksofon på tå, med sving.
  monsteret: { root: -2, pauke: ['a', -2], metal: false, skins: ['kasse', 'kant', 'kloss'], calm: 0.95, parts: [0, 1].map((step) => ({ tempo: 92, swing: 0.3,
    lines: [bass(SNEAK, 'g', 'g', 'c', 'g'), bass(SNEAK, 'g', 'bb', 'c', 'd'), bass(SNEAK, 'g', 'f', 'g', 'd')],
    hands: [['kasse', 0.42, 0, '7.....4.6.......', '7.....4.6..4....'], ['kant', 0.3, 0, '....6.......6...', '....6..3....6.3.'], ['kloss', 0.18, 0, '..5...5...5..55.', '..5..5....5...5.'], ['bongo-d', 0.3, 0, '5.3.4.3.5.3.4.34', '5.3.4.3.5.343.45']].slice(0, 3 + step),
    calls: [['mon-rop1', 0.7], ['mon-rop2', 0.7], ['mon-rop3', 0.55]],
    answers: [['mon-svar1', 0.5], ['mon-svar2', 0.4], ['mon-svar3', 0.55], ['mon-svar4', 0.5]], air: 0.2,
  })).concat([2, 3].map((step) => ({ tempo: 112, swing: step === 2 ? 0.2 : 0.12, toms: [6, 14],
    lines: [bass(PROWL, 'g', 'g', 'bb', 'c'), bass(PROWL, 'g', 'f', 'g', 'd'), bass(PROWL, 'g', 'g', 'g', 'f'), bass(PROWL, 'c', 'c', 'g', 'd')],
    hands: [['kasse', 0.56, 0, '9..5..6.8.5.....', '9..5..6.8.5..5.6'], ['kant', 0.46, 0, '....8..3....8...', '....8..3....8.56'], ['bongo-h', 0.4, 0, '7.547.547.547.54', '7.547.547.545678'], ['conga', 0.4, 0, '..6..67...6..67.', '6.6..67.6.6.6767'], ['kloss', 0.2, 0, '6..6..6...6.6...'], ['rist', 0.26, 0, '6464646464646464']],
    calls: step === 2 ? [['mon-mot1', 0.45], ['mon-slag1', 0.5], ['mon-mot3', 0.6]] : [['mon-slag1', 0.7], ['mon-slag2', 0.85], ['mon-slag3', 0.7]],
    answers: [['mon-mot1', 0.5], ['mon-mot2', 0.75], ['mon-mot3', 0.7]], air: step === 2 ? 0.25 : 0.12,
  }))) },

  // Du skal høre monsteret, så her er det nesten bare hjertet ditt. Lange pauser.
  gjemsel: { skins: ['kloss'], calm: 0.85, plays: [28, 45], rests: [14, 26], hush: true, parts: [0, 1, 2].map((step) => ({ tempo: 66, swing: 0,
    lines: [bass(HUSH, 'a', 'a', 'a', 'a'), bass(HUSH, 'a', 'a', 'f', 'e'), bass(HUSH, 'a', 'a', 'bb', 'a')],
    hands: step < 2 ? [] : [['kloss', 0.12, 0, '5.......5.......', '5.......5...4...'], ['tumba', 0.26, 0, '......4.........', '......4.......3.']],
    calls: [['gjem-rop1', 0.6], ['gjem-rop2', 0.6], ['gjem-rop3', 0.5], ['gjem-rop4', 0.55]],
    answers: [['gjem-svar1', 0.35], ['gjem-svar2', 0.35], ['gjem-svar3', 0.5], ['gjem-svar4', 0.4]], air: 0.3,
  })).concat([{ tempo: 108, swing: 0,
    lines: [bass(CHARGE, 'a', 'a', 'bb', 'a'), bass(CHARGE, 'a', 'a', 'f', 'e'), bass(GALLOP, 'a', 'a', 'a', 'bb')],
    hands: [['kjempe', 0.5, 0, '9.......6..6....', '9.......6..6..8.'], ['tumba', 0.46, 0, '..5..6....5..67.', '..5..6....5.6.78'], ['kloss', 0.2, 0, '6.6.6.6.6.6.6.66'], ['bongo-d', 0.4, 0, '7.547.547.547.54', '7.547.547.545678']],
    calls: [['gjem-slag1', 0.55], ['gjem-slag2', 0.6], ['gjem-slag3', 0.75]],
    answers: [['gjem-mot1', 0.75], ['gjem-mot2', 0.45], ['gjem-slag1', 0.55]],
  }]) },

  // Vibrafon i grupper på tre som aldri treffer takten likt, og alt blir dypere og saktere for hver etasje.
  uendelig: { sinks: 5, skins: ['kloss'], calm: 1, parts: [0, 1, 2].map((step) => ({ tempo: 84, swing: 0,
    lines: [bass(THREES, 'a', 'a', 'f', 'e'), bass(HUSH, 'a', 'c', 'f', 'e'), bass(THREES, 'a', 'g', 'f', 'g'), bass(HUSH, 'a', 'a', 'a', 'f')],
    hands: [['kloss', 0.13, 0, '5..5..5..5..5...', '5..5..5..5..5.4.'], ['tumba', 0.32, 0, '6.....4...4.....', '6.....4...4..3..'], ['conga', 0.26, 0, '...4..4.....4.5.', '...4..4..4..4...']].slice(0, 1 + step),
    calls: [['gang-rop1', 0.55], ['gang-rop2', 0.55], ['gang-rop3', 0.55], ['gang-rop4', 0.55]],
    answers: [['gang-svar1', 0.42], ['gang-svar2', 0.42], ['gang-svar3', 0.5], ['gang-rop3', 0.45], ['gang-rop4', 0.45]], pads: [['gang-svar4', 0.25]], air: 0.18,
  })).concat([{ tempo: 108, swing: 0, toms: [3, 9, 12],
    lines: [bass(THREES, 'a', 'a', 'f', 'g'), bass(CHARGE, 'a', 'a', 'f', 'e'), bass(THREES, 'a', 'c', 'f', 'e')],
    hands: [['kjempe', 0.5, 0, '9..7..8..7..8...', '9..7..8..7..8.78'], ['kloss', 0.2, 0, '6..6..6..6..6.6.'], ['conga', 0.42, 0, '.67.67.67.67.67.'], ['bongo-h', 0.4, 0, '7..7..7..7..7.67']],
    calls: [['gang-slag1', 0.6], ['gang-slag2', 0.6], ['gang-slag3', 0.8]],
    answers: [['gang-mot1', 0.75], ['gang-mot2', 0.6], ['gang-slag2', 0.55]],
  }]) },

  // Ett liv. Munnspillet er alene, og gitaren svarer et stykke unna. Faren, jakten og det siste minuttet er som i historien.
  ettliv: { calm: 0.95, plays: [50, 80], rests: [15, 30], parts: [0, 1].map((step) => ({ tempo: 77,
    lines: [bass(LONELY, 'a', 'a', 'f', 'g'), bass(LONELY, 'a', 'c', 'f', 'e'), bass(HUSH, 'a', 'g', 'f', 'e')],
    hands: step ? [['tumba', 0.3, 0, '5.....3...4.....', '5.....3...4..3..'], ['conga', 0.22, 0, '......4.....4.5.', '..3...4.....5...']] : [['tumba', 0.22, 0, '5.....3.........', '5.....3.....3...']],
    calls: [['ett-rop1', 0.5], ['ett-rop2', 0.5], ['ett-rop3', 0.45]],
    answers: [['ett-svar1', 0.5], ['ett-svar2', 0.5], ['ett-svar3', 0.45], ['ett-svar4', 0.5]], air: 0.22,
  })) },
};

// Gun Ape PvP: en agent på tå i et betongrom. Dempet bass, metall som kveles med en gang, og kjølige synther som kommer nærmere mens tiden går.
// kit betyr at trommesettet i hands tar over for hjertet. Rundene er skrevet i e, og hører til hver sin basslinje.
const sneak = (root, ...lead) => [[0, root, 1.1, 1], [3, root, 0.8, 0.85], [6, root, 1.1, 0.95], [10, root, 0.8, 0.88], [12, lead[0], 0.8, 0.8], [14, lead[1], 1, 0.9]];
const patrol = (root, lead) => [[0, root, 1.4, 1], [6, root, 0.8, 1], [14, lead, 0.9, 1]];
const four = (play, ...list) => list.flatMap((tones, i) => play(...tones).map(([step, ...rest]) => [i * 16 + step, ...rest]));
THEMES.duell = { root: -5, kit: true, skins: ['spark', 'smekk', 'hatt', 'brems', 'jern'], calm: 0.85, plays: [80, 130], rests: [5, 9], parts: ((calm, battle) => [calm, calm, battle, battle])({
  tempo: 92, swing: 0, grows: true,
  line: [four(patrol, ['e', 'd'], ['e', 'g'], ['g', 'fis'], ['fis', 'd']), four(patrol, ['e', 'd'], ['e', 'g'], ['c', 'c'], ['bb', 'd'])],
  hands: [['hatt', 0.2, 0, '5...3...5...3.3.', '5...3...5.3.3...'], ['jern', 0.16, 0, '..........6.....', '..........6...4.'], ['spark', 0.4, 0, '7.........5.....', '7.....4...5.....']],
  rounds: [
    Object.assign([['duell-ro3', 0, 0.78], ['duell-plukk1', 0, 0.72]], { line: 0 }),
    Object.assign([['duell-ro4', 0, 0.78], ['duell-plukk2', 0, 0.72]], { line: 1 }),
    Object.assign([['duell-ro3', 0, 0.78], ['duell-ro1', 0, 0.78]], { line: 0 }),
    Object.assign([['duell-ro2', 0, 0.72], ['duell-plukk1', 0, 0.59]], { line: 0 }),
  ],
}, {
  tempo: 116, swing: 0, grows: true,
  line: [
    four(sneak, ['e', 'g', 'd'], ['e', 'd', 'fis'], ['g', 'g', 'fis'], ['fis', 'a', 'd']),
    four(sneak, ['e', 'd', 'g'], ['e', 'g', 'd'], ['c', 'c', 'd'], ['bb', 'bb', 'd']),
    four(sneak, ['a', 'g', 'fis'], ['e', 'g', 'd'], ['c', 'd', 'c'], ['fis', 'a', 'd']),
  ],
  hands: [
    ['spark', 0.75, 0, '9.....6...8.....', '9.....6...8..5..', '9..5......8...6.'], ['smekk', 0.55, 0, '....8.......8...', '....8..3....8..4', '....8.......8.56'], ['hatt', 0.32, 0, '7.5.7.547.5.7.5.', '7.5.7.547.547.55'],
    ['jern', 0.3, 0, '..6....6..6.....', '..6....6..6..6.7'], ['brems', 0.34, 0, '...........7....', '......5....7..6.'], ['bongo-d', 0.3, 0, '..5.5..5..5.5..5', '..5.5..5..5.5567'],
  ],
  rounds: [
    Object.assign([['duell-sang1', 0, 1.04], ['duell-flate1', 0, 0.65], ['duell-rekke1', 0, 0.52, 0.5], ['duell-stot1', 0, 0.73, 0.7]], { line: 0 }),
    Object.assign([['duell-sang2', 0, 1.04], ['duell-flate2', 0, 0.65], ['duell-rekke2', 0, 0.52, 0.5], ['duell-stot2', 0, 0.73, 0.7]], { line: 1 }),
    Object.assign([['duell-sang3', 0, 0.98], ['duell-flate3', 0, 0.65], ['duell-rekke3', 0, 0.52, 0.5]], { line: 2 }),
    Object.assign([['duell-rekke1', 0, 0.85], ['duell-stot1', 0, 0.92], ['duell-sug', 48, 0.5]], { line: 0 }),
    Object.assign([['duell-rekke2', 0, 0.85], ['duell-stot2', 0, 0.92], ['duell-sug', 48, 0.5]], { line: 1 }),
    Object.assign([['duell-rekke3', 0, 0.85], ['duell-flate3', 0, 0.59], ['duell-sug', 48, 0.5]], { line: 2 }),
  ],
}) };

// Den store jungelen: marimba, okarina, blokkfløyte og håndtrommer. Lunt, glad og litt tullete, med pauser der bare fuglene høres.
// Vennetemaet er to korte toner og ett langt svar. Om natten er det en vuggevise, og i savn er det alene.
// mild betyr at det ikke er noen mørk tone under, og ikke noe støt når tempoet skifter.
const stroll = (root, fifth, lead) => [[0, root, 2.6, 1], [6, fifth, 1.4, 0.9], [8, root, 1.6, 0.85], [12, fifth, 1.4, 0.9], [14, lead, 1.4, 0.8]];
const skip = (root, fifth, lead) => [[0, root, 1.6, 1], [3, root, 0.8, 0.8], [6, fifth, 1.4, 1], [8, root, 1.4, 0.9], [11, root, 0.8, 0.8], [12, fifth, 1.2, 0.95], [14, lead, 1.2, 0.9]];
const rock = (root, fifth) => [[0, root, 6, 1], [8, fifth, 5, 0.9]];
const WAYS = [[['c', 'g', 'e'], ['f', 'c', 'g'], ['a', 'e', 'g'], ['g', 'd', 'g']], [['f', 'c', 'f'], ['g', 'd', 'g'], ['c', 'g', 'e'], ['c', 'g', 'e']], [['a', 'e', 'g'], ['e', 'g', 'e'], ['f', 'c', 'f'], ['g', 'd', 'g']], [['d', 'a', 'd'], ['g', 'd', 'g'], ['c', 'g', 'c'], ['a', 'e', 'c']]];
const over = (line, phrases, more = {}) => Object.assign(phrases, { line, ...more });
THEMES.jungel = { mild: true, kit: true, skins: ['stokk'], calm: 1, plays: [75, 120], rests: [16, 28], parts: ((calm, game) => [calm, game, game])({
  tempo: 104, swing: 0.24, grows: true,
  line: WAYS.map((way) => four(stroll, ...way)),
  hands: [['tumba', 0.4, 0, '6.....4...5...4.', '6.....4...5..34.'], ['rist', 0.2, 0, '5.3.4.3.5.3.4.3.', '5.3.4.3.5.3.4.34'], ['conga', 0.36, 0, '....5..4....5.5.', '..3.5..4....5...'], ['stokk', 0.2, 0, '......5...4.....', '......5.....4..4'], ['bongo-l', 0.28, 0, '..4....4..4....4', '..4....4..4..345']],
  rounds: [
    over(0, [['jungel-2-komp-a1', 0, 0.87], ['jungel-2-venn1', 0, 1.12]], { then: 1 }),
    over(1, [['jungel-2-komp-b1', 0, 0.87], ['jungel-2-venn2', 0, 1.12]], { second: true }),
    over(0, [['jungel-2-komp-a2', 0, 0.77], ['jungel-2-slag1', 0, 1.05]], { then: 3 }),
    over(1, [['jungel-2-komp-b1', 0, 0.87], ['jungel-2-venn3', 0, 1.05]], { second: true }),
    over(2, [['jungel-2-komp-c1', 0, 0.84], ['jungel-2-vandre1', 0, 1.05]]),
    over(3, [['jungel-2-komp-d1', 0, 0.84], ['jungel-2-lek1', 0, 0.98]]),
    over(2, [['jungel-2-komp-c1', 0, 0.77], ['jungel-2-vandre2', 0, 1.05]]),
    over(0, [['jungel-2-komp-a2', 0, 0.98], ['jungel-2-klimp1', 0, 0.84]]),
    over(1, [['jungel-2-tull1', 0, 1.19]]), // fagotten tusler rundt alene
    over(3, [['jungel-2-tull2', 0, 1.19]]), // en trapp som ikke fører noe sted
  ],
}, { // når dere leker sisten
  tempo: 122, swing: 0.24, grows: true,
  line: [WAYS[0], WAYS[2]].map((way) => four(skip, ...way)),
  hands: [['tumba', 0.45, 0, '8..5..6...7..5..', '8..5..6...7..567'], ['conga', 0.42, 0, '..6.7..6..6.7.6.', '..6.7..6..6.7.67'], ['rist', 0.24, 0, '6343634363436343'], ['stokk', 0.26, 0, '6..6..6...6..6..', '6..6..6...6..6.6'], ['bongo-h', 0.36, 0, '7.547.547.547.54', '7.547.547.545678'], ['bongo-l', 0.36, 0, '...7..6....7..7.', '...7..6....76...']],
  rounds: [
    over(0, [['leik-2-komp-a', 0, 0.81], ['leik-2-venn1', 0, 1.04]]),
    over(1, [['leik-2-komp-c', 0, 0.81], ['leik-2-vandre', 0, 1.04]]),
    over(0, [['leik-2-komp-a', 0, 0.72], ['leik-2-lop1', 0, 0.98]]),
    over(1, [['leik-2-komp-c', 0, 0.72], ['leik-2-lop2', 0, 0.98]]),
    over(0, [['leik-2-tull', 0, 1.1]]),
  ],
}) };
THEMES.jungelnatt = { mild: true, kit: true, calm: 0.9, plays: [70, 110], rests: [22, 40], parts: [0, 1, 2].fill({
  tempo: 70, swing: 0.12, grows: true,
  line: [WAYS[0], WAYS[2], WAYS[1]].map((way) => four(rock, ...way.map(([root, fifth]) => [root, fifth]))),
  hands: [['tumba', 0.26, 0, '4.........3.....', '4.........3...2.'], ['rist', 0.1, 0, '3...2...3...2...']],
  rounds: [
    over(0, [['natt-2-komp-a', 0, 0.92], ['natt-2-venn1', 0, 0.92]]),
    over(1, [['natt-2-komp-c', 0, 0.92], ['natt-2-vandre1', 0, 0.92]]),
    over(0, [['natt-2-komp-a', 0, 1.03]]),
    over(2, [['natt-2-vibra1', 0, 1.03]]),
  ],
}) };
// Når vennene er borte. En scene ber om det med theme: 'savn' i mood.
THEMES.savn = { mild: true, kit: true, calm: 0.8, plays: [70, 110], rests: [14, 24], parts: [0, 1, 2].fill({
  tempo: 62, swing: 0.12, grows: true,
  line: [four(rock, ['a', 'e'], ['e', 'e'], ['f', 'c'], ['g', 'd']), four(rock, ['a', 'e'], ['e', 'e'], ['d', 'a'], ['a', 'e'])],
  hands: [],
  rounds: [
    over(0, [['savn-2-komp1', 0, 0.8], ['savn-2-venn1', 0, 0.85]], { then: 1 }),
    over(1, [['savn-2-komp2', 0, 0.8], ['savn-2-venn2', 0, 0.85]], { second: true }),
    over(0, [['savn-2-komp1', 0, 0.8], ['savn-2-vibra1', 0, 0.8]]),
  ],
}) };

// Åpningen av historien. opens betyr at temaet alltid begynner med den første runden, swells at det synker når heat går mot null, og cuts at det forrige slippes fort.
// Toppen av jungelen: alt løfter seg, og så synger hornene vennetemaet over hele landskapet. Med lav heat er det bare fløyta og harpa.
const soft = (root, fifth) => [[0, root, 7, 1], [8, fifth, 3, 0.9], [14, root, 1.4, 0.8]];
const roots = (list) => list.map(([root, fifth]) => [root, fifth]);
THEMES.tretopp = { mild: true, kit: true, opens: true, swells: true, calm: 1, plays: [90, 140], rests: [12, 20], parts: [0, 1, 2].fill({
  tempo: 84, swing: 0.12, grows: true,
  line: [WAYS[0], WAYS[1], WAYS[2]].map((way) => four(soft, ...roots(way))),
  hands: [['kjempe', 0.34, 0, '8...............', '8.......5.......'], ['tumba', 0.34, 0, '5.....3...4...3.', '5.....3...4..34.'], ['rist', 0.14, 0, '4.3.4.3.4.3.4.3.']],
  rounds: [
    over(1, [['topp-apning', 0, 1.15]], { second: true, then: 1 }),
    over(0, [['topp-flate0', 0, 0.7], ['topp-harpe0', 0, 0.5], ['topp-venn1', 0, 0.6], ['topp-horn1', 0, 1, 0.5]], { second: true, then: 2 }),
    over(1, [['topp-flate1', 0, 0.7], ['topp-harpe1', 0, 0.5], ['topp-venn2', 0, 0.6], ['topp-horn2', 0, 1, 0.5]], { second: true }),
    over(2, [['topp-flate2', 0, 0.6], ['topp-harpe2', 0, 0.6], ['topp-vandre', 0, 0.8]]),
    over(0, [['topp-flate0', 0, 0.7, 0.3], ['topp-harpe0', 0, 0.7], ['topp-venn1', 0, 0.8]], { then: 2 }),
    over(1, [['topp-flate1', 0, 0.7], ['topp-harpe1', 0, 0.7]]),
  ],
}) };

// UFO-en: først en stemme som ikke hører hjemme her, så messing som ligger for tett, og til slutt det som går etter deg. tension flytter det fra det ene til det neste.
const deep = (root) => [[0, root, 9, 1]];
const chased = (root) => [0, 3, 6, 8, 11, 14].map((step) => [step, root, step % 8 ? 1.6 : 2.2, step % 8 ? 0.88 : 1]);
THEMES.ufo = { opens: true, cuts: true, calm: 1, plays: [900, 901], rests: [1, 2], parts: [
  { tempo: 60, swing: 0, line: [four(deep, ['a'], ['a'], ['bb'], ['bb'])], hands: [], rounds: [over(0, [['ufo-glass', 0, 0.55], ['ufo-stemme1', 0, 0.55]]), over(0, [['ufo-glass', 0, 0.55], ['ufo-stemme2', 0, 0.55]])] },
  { tempo: 60, swing: 0, line: [four(deep, ['a'], ['a'], ['e'], ['bb'])], hands: [['kjempe', 0.6, 0, '9...............', '9.........4.6...']], rounds: [over(0, [['ufo-messing1', 0, 1.25], ['ufo-stemme2', 0, 0.75]]), over(0, [['ufo-messing2', 0, 1.25], ['ufo-stemme1', 0, 0.75]])] },
  { tempo: 92, swing: 0, line: [four(chased, ['a'], ['bb'], ['a'], ['e']), four(chased, ['a'], ['c'], ['bb'], ['e'])], hands: [['kjempe', 0.75, 0, '9.....6.8.....6.', '9.....6.8..6.789'], ['tumba', 0.4, 0, '..5..6....5..67.', '..5..6....5.6.78']],
    rounds: [over(0, [['ufo-jag1', 0, 1.1], ['ufo-stot1', 0, 1.15], ['ufo-stemme3', 0, 0.45]]), over(1, [['ufo-jag2', 0, 1.2], ['ufo-stemme3', 0, 0.6]])] },
] };

// Vennene blir tatt: to klapp, og svaret faller. Hele orkesteret er med fra første tone. Med bare fløyta hørtes det ut som om musikken stoppet da jakttrommene ga seg.
THEMES.tatt = { kit: true, opens: true, calm: 1.1, plays: [900, 901], rests: [1, 2], parts: [0, 1, 2].fill({
  tempo: 72, swing: 0.12,
  line: [four(soft, ['a', 'e'], ['e', 'e'], ['f', 'c'], ['g', 'd']), four(soft, ['a', 'e'], ['e', 'e'], ['d', 'a'], ['a', 'e'])],
  hands: [['kjempe', 0.45, 0, '8.5.............', '8.5.........4.6.']],
  rounds: [
    over(0, [['tatt-harpe1', 0, 0.6], ['tatt-flate1', 0, 0.9], ['tatt-stor1', 0, 1.05]], { then: 1 }),
    over(1, [['tatt-harpe2', 0, 0.5], ['tatt-flate2', 0, 0.8], ['tatt-stor2', 0, 0.95]], { second: true, then: 2 }),
    over(0, [['tatt-harpe1', 0, 0.5], ['tatt-flate1', 0, 0.8], ['tatt-stor1', 0, 1]], { second: true, then: 3 }),
    over(1, [['tatt-harpe2', 0, 0.6], ['tatt-flate2', 0, 0.8], ['tatt-venn2', 0, 0.9]], { second: true }),
  ],
}) };

// Labyrinten: aldri helt stille. En spilledåse som husker vennene, men svarer feil. Noen går i takt med deg når noe er nær, og rett ved deg er det messing og korte strøk.
// Jakten og det siste minuttet er som i resten av historien, se puls.js.
const creep = (root) => [[0, root, 7, 1], [10, root, 2, 0.8]];
THEMES.labyrint = { story: true, calm: 1, plays: [80, 130], rests: [4, 8], parts: [
  { tempo: 66, swing: 0, line: [four(creep, ['a'], ['a'], ['f'], ['e']), four(creep, ['a'], ['bb'], ['a'], ['e'])], hands: [['tumba', 0.24, 0, '4.........3.....', '4.............3.'], ['kloss', 0.09, 0, '......4.........', '...3.........4..']],
    rounds: [
      over(0, [['lab-dase1', 0, 0.8], ['lab-horn1', 0, 0.75]]),
      over(0, [['lab-dyp1', 0, 0.85], ['lab-bue1', 0, 0.55]]),
      over(1, [['lab-bue2', 0, 0.7], ['lab-horn1', 0, 0.6]]),
      over(1, [['lab-dyp2', 0, 0.85], ['lab-dase2', 0, 0.75]]),
      over(0, [['lab-dyp1', 0, 0.8], ['lab-dase2', 0, 0.7]]),
    ] },
  { tempo: 84, swing: 0, line: [four(creep, ['a'], ['a'], ['bb'], ['a']), four(creep, ['a'], ['a'], ['g'], ['bb'])], hands: [['tumba', 0.36, 0, '7.....4.6.....4.', '7.....4.6...4.5.'], ['kloss', 0.12, 0, '..4...4.....4...', '..4...4...4...45']],
    rounds: [
      over(0, [['lab-gang1', 0, 0.75], ['lab-dase3', 0, 0.7]]),
      over(1, [['lab-gang2', 0, 0.8], ['lab-klar1', 0, 0.7]]),
      over(0, [['lab-gang1', 0, 0.75], ['lab-horn2', 0, 0.85]]),
      over(1, [['lab-gang2', 0, 0.8], ['lab-bue1', 0, 0.6]]),
    ] },
  { tempo: 96, swing: 0, line: [four(chased, ['a'], ['a'], ['bb'], ['a']), four(chased, ['a'], ['bb'], ['g'], ['c'])], hands: [['kjempe', 0.6, 0, '9.......6..6....', '9.......6..6..8.'], ['tumba', 0.44, 0, '7.....4.6.....4.', '7.....4.6...4.5.'], ['conga', 0.36, 0, '...4....5..4..5.', '...4..5....4.565']],
    rounds: [
      over(0, [['lab-jag1', 0, 1.04], ['lab-messing2', 0, 1.04]]),
      over(1, [['lab-jag2', 0, 1.1], ['lab-skrik1', 0, 0.78]]),
      over(0, [['lab-jag1', 0, 1.04], ['lab-skrik1', 0, 0.78]]),
      over(1, [['lab-jag2', 0, 1.04], ['lab-messing1', 0, 1.04]]),
    ] },
] };
THEMES.labyrint.skins = ['kloss'];

// Kopiene: rolig tenkemusikk. To korte toner spør og noen svarer, som når du klapper, og bare Bo svarer med okarinaen. Kommer noen løse nær deg, eller er du på vei til Kiki, er det samme spørsmål uten smil.
const ponder = (root, fifth) => [[0, root, 2.6, 1], [6, fifth, 1.4, 0.9], [8, root, 2, 1], [14, fifth, 1.4, 0.88]];
THEMES.tenke = { story: true, mild: true, kit: true, opens: true, skins: ['kloss', 'stokk'], calm: 0.95, plays: [80, 120], rests: [8, 14], parts: ((calm, near) => [calm, calm, near])({
  tempo: 88, swing: 0.2,
  line: [four(ponder, ['a', 'e'], ['d', 'a'], ['f', 'c'], ['e', 'e']), four(ponder, ['a', 'e'], ['d', 'a'], ['g', 'd'], ['a', 'e']), four(ponder, ['f', 'c'], ['g', 'd'], ['e', 'e'], ['a', 'e']), four(ponder, ['d', 'a'], ['a', 'e'], ['bb', 'f'], ['e', 'e'])],
  hands: [['kloss', 0.1, 0, '5.......4.......', '5.......4.....3.'], ['conga', 0.2, 0, '....4.....3.4...', '....4..3....4.3.'], ['rist', 0.1, 0, '..4...4...4...4.', '..4...4...4..34.']],
  rounds: [
    over(0, [['tenk-komp-a', 0, 0.6], ['tenk-tema1', 0, 0.85]], { then: 1 }),
    over(1, [['tenk-komp-b', 0, 0.6], ['tenk-tema2', 0, 0.85]], { second: true }),
    over(0, [['tenk-svar1', 0, 0.9]], { then: 3 }),
    over(1, [['tenk-svar2', 0, 0.9]], { second: true }),
    over(2, [['tenk-komp-c', 0, 0.6], ['tenk-tema3', 0, 0.85]], { then: 5 }),
    over(3, [['tenk-komp-d', 0, 0.6], ['tenk-tema4', 0, 0.85]], { second: true }),
    over(0, [['tenk-komp-a', 0, 0.55], ['tenk-tema1k', 0, 0.8]], { then: 7 }),
    over(1, [['tenk-komp-b', 0, 0.55], ['tenk-tema2k', 0, 0.8]], { second: true }),
    over(2, [['tenk-komp-c', 0, 0.55], ['tenk-tema3k', 0, 0.8]]),
    over(1, [['tenk-komp-b', 0, 0.75]]),
  ],
}, {
  tempo: 96, swing: 0.1, line: [four(creep, ['a'], ['a'], ['bb'], ['a']), four(creep, ['a'], ['f'], ['d'], ['e'])],
  hands: [['tumba', 0.34, 0, '7.....4.6.....4.', '7.....4.6...4.5.'], ['kloss', 0.12, 0, '..4...4.....4...', '..4...4...4...45'], ['conga', 0.26, 0, '...4....5..4..5.', '...4..5....4.565']],
  rounds: [
    over(0, [['tenk-lur1', 0, 0.8], ['tenk-mork1', 0, 0.9]], { then: 1 }),
    over(1, [['tenk-lur2', 0, 0.8], ['tenk-mork2', 0, 0.9]], { second: true }),
    over(0, [['tenk-lur1', 0, 0.8], ['tenk-skjelv', 0, 0.6]]),
    over(1, [['tenk-lur2', 0, 0.85]]),
  ],
}) };

// Marsjen inn i arenaen. Med heat 0 er det bare tunge steg og horn langt nede. Med heat 1 slår hele temaet inn på neste slag, det er det leaps betyr.
const step = (root, last) => [[0, root, 2.6, 1], [4, root, 2, 0.88], [8, root, 2.6, 1], [12, last, 2, 0.9]];
THEMES.innmarsj = { root: -7, kit: true, opens: true, cuts: true, leaps: true, skins: ['stokk', 'gong'], calm: 1.1, plays: [900, 901], rests: [1, 2], parts: ((outside, inside) => [outside, outside, inside])({
  tempo: 84, swing: 0, line: [four(step, ['d', 'd'], ['d', 'd'], ['d', 'd'], ['d', 'a'])],
  hands: [['kjempe', 0.8, 0, '9...6...8...6...', '9...6...8...6.7.'], ['stokk', 0.3, 0, '....7.......7...', '....7.......7.56']],
  rounds: [over(0, [['marsj-steg0', 0, 0.85], ['marsj-apning', 0, 0.95]])],
}, {
  tempo: 84, swing: 0, line: [four(step, ['d', 'd'], ['g', 'd'], ['bb', 'bb'], ['a', 'a']), four(step, ['d', 'd'], ['f', 'f'], ['g', 'g'], ['a', 'a'])],
  hands: [['kjempe', 0.95, 0, '9...7...9...7...', '9...7...9...7.78'], ['tumba', 0.5, 0, '6.....6.6.....67', '6.....6.6...6.78'], ['stokk', 0.42, 0, '....8..5....8...', '....8..5....8.67']],
  rounds: [
    over(0, [['marsj-slag', 0, 0.7], ['marsj-steg1', 0, 0.8], ['marsj-tema1', 0, 0.9], ['marsj-tema1-stor', 0, 0.6]], { then: 1 }),
    over(1, [['marsj-slag', 0, 0.5], ['marsj-steg2', 0, 0.8], ['marsj-tema2', 0, 0.9], ['marsj-tema2-stor', 0, 0.6]], { second: true, then: 0 }),
  ],
}) };

// Natten på toppen av jungelen: småplukking rundt bålet med heat 0. Med heat 1 åpner det samme seg med horn, harpe og strykere, til nordlyset.
THEMES.baal = { mild: true, kit: true, opens: true, calm: 0.95, plays: [90, 140], rests: [14, 24], parts: [0, 1, 2].fill({
  tempo: 76, swing: 0.18, grows: true,
  line: [four(soft, ['f', 'c'], ['bb', 'f'], ['d', 'a'], ['c', 'g']), four(soft, ['bb', 'f'], ['c', 'g'], ['f', 'c'], ['f', 'c']), four(soft, ['f', 'c'], ['a', 'e'], ['bb', 'f'], ['c', 'g']), four(soft, ['d', 'a'], ['bb', 'f'], ['c', 'g'], ['f', 'c'])],
  hands: [['conga', 0.22, 0, '5.....3...4.....', '5.....3...4..3..'], ['rist', 0.1, 0, '..4...3...4...3.', '..4...3...4..33.'], ['tumba', 0.26, 0, '6.......5...3...', '6.......5....34.']],
  rounds: [
    over(0, [['baal-plukk-a', 0, 0.75], ['baal-venn1', 0, 0.75], ['baal-flate-a', 0, 0.6, 0.5], ['baal-himmel1', 0, 0.85, 0.5]], { then: 1 }),
    over(1, [['baal-plukk-b', 0, 0.75], ['baal-venn2', 0, 0.75], ['baal-flate-b', 0, 0.6, 0.5], ['baal-himmel2', 0, 0.85, 0.5]], { second: true }),
    over(2, [['baal-plukk-c', 0, 0.7], ['baal-nynn1', 0, 0.85], ['baal-harpe-c', 0, 0.5, 0.5], ['baal-himmel3', 0, 0.75, 0.5]], { then: 3 }),
    over(3, [['baal-plukk-d', 0, 0.7], ['baal-nynn2', 0, 0.85], ['baal-harpe-d', 0, 0.5, 0.5], ['baal-himmel4', 0, 0.75, 0.5]], { second: true }),
    over(2, [['baal-plukk-c', 0, 0.7], ['baal-okarina1', 0, 0.7], ['baal-flate-c', 0, 0.75, 0.5]], { then: 5 }),
    over(3, [['baal-plukk-d', 0, 0.7], ['baal-okarina2', 0, 0.7], ['baal-flate-d', 0, 0.75, 0.5]], { second: true }),
    over(0, [['baal-plukk-a', 0, 0.8], ['baal-stjerner', 0, 0.75], ['baal-harpe-a', 0, 0.55, 0.5]], { then: 7 }),
    over(1, [['baal-plukk-b', 0, 0.8], ['baal-harpe-b', 0, 0.55, 0.5]], { second: true }),
  ],
}) };
