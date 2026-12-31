// Det du kan kjøpe til dyret ditt for poeng, bare til pynt. Formene står i dyrepynt.js, og hvilket dyr du har, i dyret.js.
// Alt som finnes, med plass, navn og foreslått pris. Rekkefølgen er fast, for de andre i rommet får bare vite nummeret. Nye ting legges sist.
export const PETWEAR = [
  { id: 'pet-bell', slot: 'petneck', name: 'Bell collar', price: 40 },
  { id: 'pet-bandana', slot: 'petneck', name: 'Blue bandana', price: 60 },
  { id: 'pet-bow', slot: 'petneck', name: 'Bow tie', price: 100 },
  { id: 'pet-flowers', slot: 'petneck', name: 'Flower necklace', price: 160 },
  { id: 'pet-acorn', slot: 'pethat', name: 'Acorn cap', price: 60 },
  { id: 'pet-straw', slot: 'pethat', name: 'Straw hat', price: 100 },
  { id: 'pet-propeller', slot: 'pethat', name: 'Tiny propeller', price: 160 },
  { id: 'pet-crown', slot: 'pethat', name: 'Tiny crown', price: 300 },
  { id: 'pet-detective', slot: 'pethat', name: 'Detective cap' }, // ikke til salgs, den ligger i gaven dyret snuser seg fram til i jungelen
  // Rustning er bare til pynt, dyret slåss like godt uten.
  { id: 'pet-armor', slot: 'petneck', name: 'Pet armor', price: 240 },
  { id: 'pet-helmet', slot: 'pethat', name: 'Pet helmet', price: 240 },
  // Det dyret har med hjem når det har vært på tur og lett etter frukt, én ting fra hvert sted. Ikke til salgs, se dyretur.js.
  { id: 'pet-shells', slot: 'petneck', name: 'Shell necklace' },
  { id: 'pet-mushroom', slot: 'pethat', name: 'Mushroom cap' },
  { id: 'pet-leaves', slot: 'pethat', name: 'Golden leaves' },
  { id: 'pet-coconut', slot: 'pethat', name: 'Coconut hat' },
];
