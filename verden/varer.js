// Det du kan kjøpe for poeng i butikken i lobbyen. Priser og navn endres her, og ingen andre steder.
// slot er hvor den sitter. Du kan ha én av hver slot på samtidig. Bildene ligger i bilder/butikk-2.webp i samme rekkefølge, fem bortover.
// Ingenting her gjør deg sterkere eller raskere, og alt du har kjøpt, er ditt for alltid. Dyrene er noe for seg: de velges på toppen av jungelen, og Max og katten kan slåss sammen med deg, se velgdyr.js og kampdyr.js.
import { BUILDING } from './bygging.js';
import { PETWEAR } from './dyrevarer.js';
import { tierOf } from './pokaler.js';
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

  // Gaven på det øverste nivået, se nivaaer.js.
  { id: 'junglekrone', slot: 'hat', name: 'Jungle crown', level: 8 },

  // Hattene fra skattekistene. chest er bonusverdenen de ligger i, se kiste.js.
  { id: 'redehatt', slot: 'hat', name: 'Parrot nest', chest: 'tretopp' },
  { id: 'klosshatt', slot: 'hat', name: 'Block stack', chest: 'klosser' },
  { id: 'smeltehjelm', slot: 'hat', name: 'Lava helmet', chest: 'lava' },
  { id: 'kokkehatt', slot: 'hat', name: 'Chef hat', chest: 'kjokken' },
  { id: 'pipehatt', slot: 'hat', name: 'Chimney hat', chest: 'takene' },
  { id: 'astronauthjelm', slot: 'hat', name: 'Astronaut helmet', chest: 'maane' },

  // Tingene fra historien. story er banen de hører til: den første gangen du kommer deg videre derfra, er tingen din, se place() i oppgaver.js. Formene er i historieting.js.
  { id: 'exithatt', slot: 'hat', name: 'Exit hat', story: 'martins-kart', hidden: true },
  { id: 'blekksprut', slot: 'buddy', name: 'Baby octopus', story: 'havet', hidden: true },
  { id: 'lappebamse', slot: 'buddy', name: 'Patched teddy', story: 'bum', hidden: true },
  { id: 'kjegle', slot: 'hat', name: 'Lost cone', story: 'ruinbyen', hidden: true },
  { id: 'tordensky', slot: 'buddy', name: 'Storm cloud', story: 'storm' },
  { id: 'banankasse', slot: 'hat', name: 'Banana box', story: 'oya', hidden: true },
  { id: 'ekstraoyne', slot: 'face', name: 'Extra eyes', story: 'kopiene', hidden: true },
  { id: 'gladiatorhjelm', slot: 'hat', name: 'Champion helmet', story: 'arena' },
  { id: 'pels-alien', slot: 'mark', mark: 'alien', name: 'Alien fur', story: 'romskip', hidden: true },

  // Tingene fra kurvene du fyller sammen med vennene, eller med apene når du er alene. crew er hvor mange fulle kurver det tar, se felleskurv.js. Formene er i lagting.js.
  { id: 'fruktkurv', slot: 'hat', name: 'Fruit basket', crew: 1 },
  { id: 'toFugler', slot: 'buddy', name: 'Two birds', crew: 3 },
  { id: 'bladbriller', slot: 'face', name: 'Leaf glasses', crew: 6 },
  { id: 'trehoder', slot: 'hat', name: 'Three apes', crew: 10 },

  // Medaljene. Du får den når du tar en av pokalene i cups, se pokalene i samlebok-liste.js. win er stedet du vinner den, og tint er båndet.
  { id: 'medalje-gladiator', slot: 'medal', name: 'Gladiator medal', cups: ['gladiator'], win: 'Gladiator', tint: '#d3202c' },
  { id: 'medalje-duell', slot: 'medal', name: 'PvP medal', cups: ['duell'], win: 'Gun Ape PvP', tint: '#f2701c' },
  { id: 'medalje-overlev', slot: 'medal', name: 'Builder medal', cups: ['overlev'], win: 'Build to survive', tint: '#3f9a45' },
  { id: 'medalje-kokos', slot: 'medal', name: 'Coconut medal', cups: ['kokos', 'mester'], win: 'Coconut throw', tint: '#8a5a30' },
  { id: 'medalje-ting', slot: 'medal', name: 'Statue medal', cups: ['ting'], win: 'Be a statue', tint: '#35b6c4' },
  { id: 'medalje-monsteret', slot: 'medal', name: 'Monster medal', cups: ['monsteret', 'romning', 'gjemsel'], win: 'Be the monster', tint: '#7a3fc0' },
  { id: 'medalje-uendelig', slot: 'medal', name: 'Halls medal', cups: ['uendelig'], win: 'Endless halls', tint: '#e8c21f' },
  { id: 'medalje-bossjakt', slot: 'medal', name: 'Boss medal', cups: ['bossjakt'], win: 'Boss rush', tint: '#2a2f3c' },
  { id: 'medalje-tv', slot: 'medal', name: 'Arcade medal', cups: ['tennis', 'brawl', 'frukt', 'klatre'], win: 'the TV', tint: '#ff3f9a' },
  { id: 'medalje-loype', slot: 'medal', name: 'Race medal', cups: ['loype', 'loype2'], win: 'a jungle race', tint: '#2f6bff' },

  // Dyrene du får velge blant når historien er ferdig, se dyret.js og velgdyr.js. pet er slaget i monstre/smaadyr.js. De kan ikke kjøpes.
  // Max kostet 150 poeng i lobbyen før han ble ett av dyrene, og de som kjøpte ham, har ham fortsatt. was er det de ga.
  { id: 'max', slot: 'dog', pet: 'max', name: 'Max', was: 150 },
  { id: 'dyr-katt', slot: 'dog', pet: 'katt', name: 'Fluffy Fluffs' },
  { id: 'dyr-klone', slot: 'dog', pet: 'klone', name: 'Mini you' },
  { id: 'dyr-panda', slot: 'dog', pet: 'panda', name: 'Red panda' },
  { id: 'dyr-jaguar', slot: 'dog', pet: 'jaguar', name: 'Jaguar cub' },
  { id: 'dyr-tapir', slot: 'dog', pet: 'tapir', name: 'Tapir calf' },
  { id: 'dyr-oegle', slot: 'dog', pet: 'oegle', name: 'Flying lizard' },
  { id: 'dyr-frosk', slot: 'dog', pet: 'frosk', name: 'Tree frog' },
  { id: 'dyr-blekk', slot: 'dog', pet: 'blekk', name: 'Baby octopus' },

  // Pynten til dyret ditt. Den vises først når du har et dyr, i raden PET i den store butikken. Det som ikke har pris, er en gave, se gift() i oppgaver.js.
  ...PETWEAR,

  // Spesialpelsene. mark er mønsteret i stil.js, og det er der det står hvilket du har på. De finnes bare i den store butikken.
  { id: 'pels-zebra', slot: 'mark', mark: 'zebra', name: 'Zebra fur', price: 200 },
  { id: 'pels-rainbow', slot: 'mark', mark: 'rainbow', name: 'Rainbow fur', price: 400 },
  { id: 'pels-frost', slot: 'mark', mark: 'frost', name: 'Frost fur', price: 600 },
  { id: 'pels-glow', slot: 'mark', mark: 'glow', name: 'Glow dots', price: 800 },
  { id: 'pels-lava', slot: 'mark', mark: 'lava', name: 'Lava fur', price: 1500 },

  // Pakkene. Alt som har pack med navnet på pakken, kan kjøpes for seg. Kjøper du hele pakken, betaler du bare for det du mangler, se priceOf() i oppgaver.js.
  // Det med slot build er de fire byggedelene i pakkedeler.js, samlet.
  // Alt vises før du kjøper, og ingenting er tilfeldig. sku er navnet pakken får i butikken til Meta den dagen den kan kjøpes for penger.
  // Da skal den ha en pris i kroner i stedet for price, og aldri begge. Betalingen må sjekkes av en tjener, og så gir give() i oppgaver.js pakken. Ingenting er koblet på.
  { id: 'godteri', slot: 'pack', name: 'Candy pack', price: 900, sku: 'pack_candy', tint: '#ff8fb8' },
  { id: 'godteridrakt', slot: 'suit', name: 'Cupcake suit', price: 350, pack: 'godteri' },
  { id: 'sukkerstav', slot: 'blade', name: 'Candy sword', price: 200, pack: 'godteri' },
  { id: 'strossel', slot: 'trail', name: 'Sprinkle trail', price: 200, pack: 'godteri' },
  { id: 'kremtopp', slot: 'hat', name: 'Cream top', price: 100, pack: 'godteri' },
  { id: 'godterideler', slot: 'build', name: 'Candy building', price: 200, pack: 'godteri' },

  { id: 'pirat', slot: 'pack', name: 'Pirate pack', price: 1300, sku: 'pack_pirate', tint: '#ffb84a' },
  { id: 'piratdrakt', slot: 'suit', name: 'Pirate suit', price: 500, pack: 'pirat' },
  { id: 'sabel', slot: 'blade', name: 'Ruby cutlass', price: 300, pack: 'pirat' },
  { id: 'mynter', slot: 'trail', name: 'Coin trail', price: 250, pack: 'pirat' },
  { id: 'pirathatt', slot: 'hat', name: 'Pirate hat', price: 150, pack: 'pirat' },
  { id: 'piratdeler', slot: 'build', name: 'Pirate building', price: 300, pack: 'pirat' },

  { id: 'robot', slot: 'pack', name: 'Robot pack', price: 2000, sku: 'pack_robot', tint: '#58e6dc' },
  { id: 'robotdrakt', slot: 'suit', name: 'Robot suit', price: 750, pack: 'robot' },
  { id: 'kretsblad', slot: 'blade', name: 'Circuit sword', price: 500, pack: 'robot' },
  { id: 'piksler', slot: 'trail', name: 'Pixel trail', price: 350, pack: 'robot' },
  { id: 'robothode', slot: 'hat', name: 'Robot head', price: 250, pack: 'robot' },
  { id: 'robotdeler', slot: 'build', name: 'Robot building', price: 450, pack: 'robot' },
];
export const SHELF = GOODS.filter((g) => g.price && !g.pack && !['dog', 'petneck', 'pethat', 'pack', 'mark'].includes(g.slot)); // det som ikke hører til en pakke
export const TROPHIES = GOODS.filter((g) => g.book || g.level); // bildene deres ligger i bilder/trofeer-1.webp i samme rekkefølge. Kister og medaljer tegnes i butikk.js
export const STORY = GOODS.filter((g) => g.story);
export const CREW = GOODS.filter((g) => g.crew);
export const PACKS = GOODS.filter((g) => g.slot === 'pack');
export const SLOTS = ['face', 'hands', 'buddy', 'trail', 'suit', 'hat', 'blade', 'medal', 'dog', 'petneck', 'pethat'];
export const MEDALS = GOODS.filter((g) => g.slot === 'medal');
export const PETSTUFF = GOODS.filter((g) => ['petneck', 'pethat'].includes(g.slot));
export const furOf = (mark) => GOODS.find((g) => g.slot === 'mark' && g.mark === mark) ?? null; // varen til et mønster, eller null når det er gratis
// Metallet i en medalje: 1 er bronse, 2 sølv og 3 gull. Den følger den beste pokalen som hører til.
export const metalOf = (id) => Math.max(1, ...(MEDALS.find((m) => m.id === id)?.cups ?? []).map(tierOf));
export const goodOf = (id) => GOODS.find((g) => g.id === id) ?? null;
export const partsIn = (pack) => GOODS.filter((g) => g.pack === pack && (BUILDING || g.slot !== 'build')); // det en pakke er delt i, når man kjøper det for seg
