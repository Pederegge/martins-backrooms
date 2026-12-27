// Plantegningen av lobbyen. Alle som setter noe inn her, henter stedet sitt herfra.
//
// Målene er lobbyens egne, i meter: x er mot høyre når du ser i speilet, z er utover i rommet, og speilet henger der z er null.
// På kartet er det (10 + z, 13 - x). turn er som i wall() i lobby.js: 0 vender mot z, Math.PI / 2 mot x, -Math.PI / 2 mot minus x.
//
//   Stua:       x fra -3 til 5,  z fra 0 til 12.   Speilet, døra til historien, sofaen, butikken og lekene
//   Åpningen:   x er 5,          z fra 2 til 8.    Seks meter bred, uten dør
//   Hallen:     x fra 5 til 13,  z fra -4 til 20.  En portal for hver modus
//   Garderoben: x fra 5 til 13,  z fra -10 til -4. Inngangen er to meter bred, midt på x lik 10
const quarter = Math.PI / 2;

export const LOUNGE = { x: [-3, 5], z: [0, 12] };
export const OPENING = { x: 5, z: [2, 8] };
export const HALL = { x: [5, 13], z: [-4, 20] };
export const WARDROBE = { x: [5, 13], z: [-10, -4], door: { x: 10, z: -4, wide: 2 } };

// Buret til Mango står i hjørnet til høyre for speilet. Døra til historien er like langt til venstre, så du ser begge når du ser i speilet.
export const CAGE = { x: 4.45, z: 1, turn: -quarter };

// Omvisningen går i én bue: buret, garderoben, portalene, sofaen og døra. se er det Mango peker på.
export const TOUR = [
  { name: 'garderobe', x: 9.2, z: -1.2, se: [10, 1.4, -4] },
  { name: 'portaler', x: 9, z: 5, se: [12.6, 1.6, 6] },
  { name: 'stue', x: 2, z: 7.6, se: [-1.2, 0.9, 11.6] },
];
