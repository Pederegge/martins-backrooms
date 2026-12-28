// Det du kan kjøpe for poeng i butikken i lobbyen. Priser og navn endres her, og ingen andre steder.
// slot er hvor den sitter. Du kan ha én av hver slot på samtidig. Bildene ligger i bilder/butikk-2.webp i samme rekkefølge, fem bortover.
// Ingenting her gjør deg sterkere eller raskere, og alt du har kjøpt, er ditt for alltid. Max er unntaket: han slåss sammen med deg, se max.js.
// Han står ikke på hylla, men har sin egen plass ved siden av, se makskrok.js.
export const GOODS = [
  { id: 'nese', slot: 'face', name: 'Clown nose', price: 20 },
  { id: 'briller', slot: 'face', name: 'Big glasses', price: 40 },
  { id: 'lapp', slot: 'face', name: 'Eye patch', price: 60 },
  { id: 'band', slot: 'face', name: 'Headband', price: 80 },
  { id: 'stjernebriller', slot: 'face', name: 'Star shades', price: 150 },

  { id: 'votter', slot: 'hands', name: 'Red mittens', price: 60 },
  { id: 'regnbue', slot: 'hands', name: 'Rainbow hands', price: 180 },
  { id: 'is', slot: 'hands', name: 'Ice hands', price: 300 },
  { id: 'lava', slot: 'hands', name: 'Lava hands', price: 500 },
  { id: 'gullhender', slot: 'hands', name: 'Gold hands', price: 1000 },

  { id: 'and', slot: 'buddy', name: 'Duckling', price: 100 },
  { id: 'bobler', slot: 'trail', name: 'Bubble trail', price: 150 },
  { id: 'salamander', slot: 'buddy', name: 'Salamander', price: 250 },
  { id: 'stjerner', slot: 'trail', name: 'Star trail', price: 450 },
  { id: 'drage', slot: 'buddy', name: 'Baby dragon', price: 1800 },

  { id: 'frosk', slot: 'suit', name: 'Frog suit', price: 250 },
  { id: 'skjelett', slot: 'suit', name: 'Skeleton suit', price: 500 },
  { id: 'ninja', slot: 'suit', name: 'Ninja suit', price: 800 },
  { id: 'romfarer', slot: 'suit', name: 'Space suit', price: 1200 },
  { id: 'gull', slot: 'suit', name: 'Gold suit', price: 3000 },

  // Disse kan ikke kjøpes. book er hvor mange funn du må ha i samleboka i lobbyen, se samlebok.js.
  { id: 'monokkel', slot: 'face', name: 'Gold monocle', book: 15 },
  { id: 'sommerfugler', slot: 'trail', name: 'Butterfly trail', book: 35 },
  { id: 'romling', slot: 'buddy', name: 'Baby alien', book: 60 },
  { id: 'galaksehender', slot: 'hands', name: 'Galaxy hands', book: 85 },
  { id: 'galakse', slot: 'suit', name: 'Galaxy ape', book: 115 },

  { id: 'max', slot: 'dog', name: 'Max', price: 150 },

  // Pakkene. Du kjøper hele pakken, og får alt som har pack med navnet på den, både her og blant byggedelene i pakkedeler.js.
  // Alt vises før du kjøper, og ingenting er tilfeldig. sku er navnet pakken får i butikken til Meta den dagen den kan kjøpes for penger.
  // Da skal den ha en pris i kroner i stedet for price, og aldri begge. Betalingen må sjekkes av en tjener, og så gir give() i oppgaver.js pakken. Ingenting er koblet på.
  { id: 'godteri', slot: 'pack', name: 'Candy pack', price: 900, sku: 'pack_candy', tint: '#ff8fb8' },
  { id: 'godteridrakt', slot: 'suit', name: 'Cupcake suit', pack: 'godteri' },
  { id: 'sukkerstav', slot: 'blade', name: 'Candy sword', pack: 'godteri' },
  { id: 'strossel', slot: 'trail', name: 'Sprinkle trail', pack: 'godteri' },

  { id: 'pirat', slot: 'pack', name: 'Pirate pack', price: 1300, sku: 'pack_pirate', tint: '#ffb84a' },
  { id: 'piratdrakt', slot: 'suit', name: 'Pirate suit', pack: 'pirat' },
  { id: 'sabel', slot: 'blade', name: 'Ruby cutlass', pack: 'pirat' },
  { id: 'mynter', slot: 'trail', name: 'Coin trail', pack: 'pirat' },

  { id: 'robot', slot: 'pack', name: 'Robot pack', price: 2000, sku: 'pack_robot', tint: '#58e6dc' },
  { id: 'robotdrakt', slot: 'suit', name: 'Robot suit', pack: 'robot' },
  { id: 'kretsblad', slot: 'blade', name: 'Circuit sword', pack: 'robot' },
  { id: 'piksler', slot: 'trail', name: 'Pixel trail', pack: 'robot' },
];
export const SHELF = GOODS.filter((g) => g.price && !['dog', 'pack'].includes(g.slot)); // det som ligger på hylla
export const PACKS = GOODS.filter((g) => g.slot === 'pack');
export const SLOTS = ['face', 'hands', 'buddy', 'trail', 'suit', 'blade', 'dog'];
export const goodOf = (id) => GOODS.find((g) => g.id === id) ?? null;
