// Plantegningen av lobbyen. Alle som setter noe inn her, henter stedet sitt herfra.
//
// Målene er lobbyens egne, i meter: x er mot høyre når du ser i speilet, z er utover i rommet, og speilet henger der z er null.
// På kartet er det (10 + z, 13 - x). turn er som i wall() i lobby.js: 0 vender mot z, Math.PI / 2 mot x, -Math.PI / 2 mot minus x.
//
//   Stua:       x fra -3 til 5,  z fra 0 til 20.   Speilet, porten til historien, TV-kroken midt på gulvet, butikken, poengene og lekene
//   Åpningen:   x er 5,          z fra 2 til 8.    Seks meter bred, uten dør. Innerst er det en til, z fra 18 til 20
//   Hallen:     x fra 5 til 13,  z fra -4 til 20.  En portal for hver modus
//   Soldekket:  x fra 7 til 13,  z fra 20 til 34. Bak endeveggen i hallen, med glass mot verdensrommet. Døra er z 20, x fra 5 til 7. Se soldekk.js
//   Garderoben: x fra 5 til 13,  z fra -10 til -4. Så stor fordi man styrer monstrene der. Åpningen mot hallen går fra x 7 til 11
const quarter = Math.PI / 2;

export const LOUNGE = { x: [-3, 5], z: [0, 20] };
export const OPENING = { x: 5, z: [2, 8] };
export const BACKDOOR = { x: 5, z: [18, 20] };
export const HALL = { x: [5, 13], z: [-4, 20] };
// Ligger ruta på kartet i garderoben?
export const inWardrobe = (x, y) => x * 2 - 10 < WARDROBE.z[1] && 13 - y * 2 > WARDROBE.x[0];
// Soldekket er målt i verden, for det har glass mot minus z og baugen mot x. bay er plassen innenfor døra, og door er midten av den.
export const DECK = { x: [30, 44], z: [0, 6], bay: { x: [30, 34], z: [6, 8] }, door: { x: 30, z: 7 } };
export const onDeck = (x, z) => x > DECK.x[0] && x < DECK.x[1] + 0.5 && z < (x < DECK.bay.x[1] ? DECK.bay.z[1] : DECK.z[1]);
// Ligger ruta på kartet på soldekket? Der er det glass i stedet for vegger og tak.
export const deckCell = (x, y) => onDeck(x * 2 + 1, y * 2 + 1);
export const WARDROBE = { x: [5, 13], z: [-10, -4], door: { x: [7, 11], z: -4 }, back: { x: 9, z: -10, turn: 0 } };

// Lyspærene rundt speilet og tavlene i garderoben, og på stjerna ved scenen. at er stedet i verden: varmt ved speilet og de snille, og rødt ved de onde.
export const BULBS = [[9, 2.1, [1, 0.74, 0.44], 5], [6.45, 1.9, [1, 0.74, 0.44], 3.2], [11.55, 1.9, [1, 0.2, 0.12], 4.6]].map(([x, y, rgb, power]) => ({ at: [10 + WARDROBE.z[0] + 0.6, y, 13 - x], rgb, power }));
BULBS.push({ at: [26.8, 1.72, 7.4], rgb: [1, 0.72, 0.4], power: 2.6 });

// Porten til historien har langveggen for seg selv, rett imot åpningen. Den er en ekte åpning på kartet, så den kan ikke flyttes bare her, se verktoy/flyttdor.cjs.
export const STORY = { x: LOUNGE.x[0], z: 5 };
// Butikken og poengene står sammen på veggen innenfor åpningen, vendt bort fra porten, så de ikke konkurrerer med historien (Peder 28.12.2026).
// you og board er din egen tavle og topplista, målt langs veggen fra midten.
export const SHOP = { x: LOUNGE.x[1], z: 9.97, turn: -quarter };
export const SCORES = { x: LOUNGE.x[1], z: 14.1, turn: -quarter, you: 1.05, board: -0.52 };
// Stedet som er along bortover veggen fra midten av en stasjon og out ut fra den.
export const beside = ({ x, z, turn }, along, out = 0) => ({ x: x + along * Math.cos(turn) + out * Math.sin(turn), z: z - along * Math.sin(turn) + out * Math.cos(turn), turn });
// Gullsporene til historien, fra gulvet der du kommer inn og rett bort til porten. Punktene er [x, z].
export const TO_STORY = [[2.9, 6.3], [1.5, 5.4], [0.1, 5.05], [-1.3, 5], [-2.6, 5]];
// Bildet av gjengen etter historien, på langveggen innenfor porten.
export const PORTRAIT = { x: LOUNGE.x[0], z: 8.35, turn: quarter };
// Skapet med veien til den store jungelen, på endeveggen. Portalen inni står på kartet, se SECRETS i skjult.js, så de må flyttes sammen.
export const CABINET = { x: 2, z: LOUNGE.z[1], turn: Math.PI };

// Plassen til en spillemaskin for én, på langveggen mellom bildet og TV-kroken: 0,8 m bred og dyp, og 1,2 m fritt gulv foran.
export const ARCADE = { x: LOUNGE.x[0], z: 11.4, turn: quarter };
// TV-kroken står fritt på gulvet, så alle som kommer inn, ser hvem som spiller (Peder 28.12.2026). x er midten, og sofa og tv er hvor langt ut de står.
export const TELLY = { x: -0.2, sofa: 14.3, tv: 15.92 };

// Buret til Mango står midt i veien fra der du våkner til åpningen, og vender mot deg. WAKE er der du våkner så lenge Mango er i buret.
// Derfra ser du vennetavla rett til venstre for buret og skiltet til garderoben rett til høyre.
export const WAKE = { x: 1.6, z: 5 };
export const CAGE = { x: 3.3, z: 2.9 };
CAGE.turn = Math.atan2(WAKE.x - CAGE.x, WAKE.z - CAGE.z);

// Omvisningen går i én bue: buret, garderoben, portalene, sofaen og døra. se er det Mango peker på.
export const TOUR = [
  { name: 'garderobe', x: 9, z: -1.2, se: [9, 1.4, -5] },
  { name: 'portaler', x: 7.2, z: 5, se: [12.6, 1.6, 6] },
  { name: 'stue', x: 1.6, z: 11, se: [TELLY.x, 1.6, TELLY.tv] },
];

// Portalene i hallen, i den rekkefølgen man ser dem fra åpningen og bortover. x og y er ruta på kartet, og turn er veien ut av portalen, som for de andre portalene.
// rgb er fargen på virvelen og lyset fra den, og colour er den nærmeste av lampefargene, til tunnelen du reiser gjennom.
// side er hvilken vei tavla med rekordene henger: 1 er til høyre når du ser mot portalen, og -1 til venstre.
// also er flere moduser bak den samme portalen. Da heter den name, du velger mellom dem på panelet, og den andre rekordtavla henger på veggen rundt hjørnet til venstre.
// Boss rush og Gladiator deler, for det er nesten samme spill (Peder 29.12.2026). Hver har sine egne regler, poeng og lister.
export const GATES = [
  { to: 'gladiator', also: ['bossjakt'], name: 'The Colosseum', x: 3, y: 0, turn: 2, colour: 'rod', rgb: [1, 0.14, 0.06], side: 1 },
  { to: 'duell', x: 5, y: 0, turn: 2, colour: 'varm', rgb: [1, 0.4, 0.04], side: 1 },
  { to: 'monsteret', x: 7, y: 0, turn: 2, colour: 'gronn', rgb: [0.12, 0.9, 0.22], side: 1 },
  { to: 'kokos', x: 9, y: 0, turn: 2, colour: 'varm', rgb: [1, 0.72, 0.08], side: 1 },
  { to: 'ting', x: 11, y: 0, turn: 2, colour: 'lilla', rgb: [0.6, 0.16, 1], side: 1 },
  { to: 'uendelig', x: 13, y: 0, turn: 2, colour: 'bla', rgb: [0.05, 0.6, 1], side: 1 },
  { to: 'overlev', x: 14, y: 2, turn: 3, colour: 'gronn', rgb: [0.5, 0.85, 0.05], side: -1 },
  { to: 'sandbox', x: 4, y: 3, turn: 0, colour: 'hvit', rgb: [0.62, 0.78, 1], side: 1 },
];

// Bordtennisbordet står midt i hallen, rett innenfor åpningen, med god plass til den som spiller i hver ende (Peder 28.12.2026). Det står på langs, se bordtennis.js.
export const PINGPONG = { x: 9.3, z: 5 };

// Benkene med en plante i midten, ute på gulvet i hallen. Midt foran åpningen er det fritt. Den andre er for publikum og står foran scenen, se scene.js.
export const BENCHES = [{ x: 8.2, z: -0.4 }, { x: 9.5, z: 13.7 }];

// Fører portalen til denne modusen?
export const leadsTo = (portal, key) => portal.to === key || Boolean(portal.also?.includes(key));

// Setter portalene inn på kartet. Den første tar plassen til den gamle portalen ved tavla, for lagrede turer husker tingene etter nummer.
export function addGates(bane) {
  const old = bane.things.find((t) => t.type === 'portal' && t.to === 'gladiator');
  for (const { side, name, ...gate } of GATES) {
    const thing = { type: 'portal', ...gate, gate: true };
    if (old && gate.to === old.to) Object.assign(old, thing);
    else bane.things.push(thing);
  }
}
