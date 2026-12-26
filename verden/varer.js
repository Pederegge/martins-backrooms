// Det du kan kjøpe for poeng i butikken i lobbyen. Priser og navn endres her, og ingen andre steder.
// slot er hvor den sitter. Du kan ha én av hver slot på samtidig. Bildene ligger i bilder/butikk.webp i samme rekkefølge, fem bortover.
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
  { id: 'gull', slot: 'suit', name: 'Golden ape', price: 3000 },

  // Disse kan ikke kjøpes. book er hvor mange funn du må ha i samleboka i lobbyen, se samlebok.js.
  { id: 'monokkel', slot: 'face', name: 'Gold monocle', book: 15 },
  { id: 'sommerfugler', slot: 'trail', name: 'Butterfly trail', book: 35 },
  { id: 'romling', slot: 'buddy', name: 'Baby alien', book: 60 },
  { id: 'galaksehender', slot: 'hands', name: 'Galaxy hands', book: 85 },
  { id: 'galakse', slot: 'suit', name: 'Galaxy ape', book: 115 },

  { id: 'max', slot: 'dog', name: 'Max', price: 150 },
];
export const SHELF = GOODS.filter((g) => g.price && g.slot !== 'dog'); // det som ligger på hylla
export const SLOTS = ['face', 'hands', 'buddy', 'trail', 'suit', 'dog'];
export const goodOf = (id) => GOODS.find((g) => g.id === id) ?? null;
