// Måtene et monster kan ta deg på. Tallene er i sekunder og meter.
//
// Martin syntes det ikke var skummelt når man så at de kom. Derfor smeller det med en gang, uten lyd eller mørke først.
// Alt i rommet blir stille og svart i samme øyeblikk som det er over deg. Det som skiller dem, er hvor det kommer fra.
// strike er når det griper tak. path(t, u) sier hvor munnen er: gap foran øynene dine, up over dem, around rundt deg
// (1 er bak), roll opp ned (1 er helt). lit er hvor godt du ser det. Med black er alt annet enn monsteret helt svart.
// size er hvor stort det er, og dim er hvor mørkt rommet er. u er tiden etter strike, og er under null før det.
// before er lyder før strike: når, hvilken, hvor sterk og i hvilket øre (-1 er venstre). Uten navn blir alt stille.
// hold er den lengste pausen like før strike, og den er ulik fra gang til gang.
// Rommet blir mørkt og lyst igjen høyst to ganger i løpet av fem sekunder. Det skal aldri blinke mer enn tre ganger i sekundet.
import { MathUtils } from 'three';

const smooth = MathUtils.smoothstep;
const mix = MathUtils.lerp;

// Selve angrepet: på et øyeblikk er det helt oppi ansiktet. Så hugger det tre ganger, og den siste gangen blir det der.
export const BITES = [0.05, 0.62, 1.12];
const maul = (u, from) => {
  if (u < 0.34) return mix(from, 0.2, smooth(u, 0, 0.07));
  if (u < 0.66) return u < 0.55 ? mix(0.2, 0.55, smooth(u, 0.34, 0.52)) : mix(0.55, 0.15, smooth(u, 0.55, 0.62));
  return u < 1.03 ? mix(0.15, 0.42, smooth(u, 0.7, 0.95)) : mix(0.42, 0.13, smooth(u, 1.03, 1.12));
};
const NOW = 0.03;

export const SCARES = {
  // Rett på. Munnen er oppi ansiktet ditt før du rekker å tenke.
  bitt: { strike: NOW, scream: 'skrik', path: (t, u) => ({ gap: maul(u, 0.9) }) },

  // Et ansikt som er altfor stort.
  svaer: { strike: NOW, scream: 'skrik2', path: (t, u) => ({ gap: maul(u, 1.2) + 0.14, size: 1.7 }) },

  // Det faller over deg ovenfra, opp ned, og snur seg mens det holder deg fast.
  taket: { strike: NOW, scream: 'skrik3', path: (t, u) => ({ gap: maul(u, 0.4), up: 1.6 * (1 - smooth(u, 0, 0.07)), roll: 1 - smooth(u, 0.36, 0.52) }) },

  // Det skyter opp av gulvet rett foran deg.
  gulvet: { strike: NOW, scream: 'skrik', path: (t, u) => ({ gap: maul(u, 0.35), up: -1.9 * (1 - smooth(u, 0, 0.08)), roll: 0.12 * smooth(u, 0, 0.3) }) },

  // Fra siden, inn i synsfeltet, med hodet på skakke.
  venstre: { strike: NOW, scream: 'skrik2', path: (t, u) => ({ gap: maul(u, 0.4), around: 0.45 * (1 - smooth(u, 0, 0.08)), roll: 0.35 * (1 - smooth(u, 0.36, 0.5)) }) },
  hoyre: { strike: NOW, scream: 'skrik3', path: (t, u) => ({ gap: maul(u, 0.4), around: -0.45 * (1 - smooth(u, 0, 0.08)), roll: -0.35 * (1 - smooth(u, 0.36, 0.5)) }) },

  // To ganger. Det smeller, og så er alt svart og stille. Du tror det er over. Det er det ikke.
  dobbel: {
    strike: 1.15, hold: 1.5, scream: 'skrik2', before: [[0, 'smell', 1], [0, 'skrik3', 1], [0.42, null]],
    path: (t, u) => (u < 0 ? { gap: mix(0.9, 0.22, smooth(t, 0, 0.06)), hidden: t > 0.42, black: true, lit: 2.6, move: 'Angrep' }
      : { gap: maul(u, 0.3) + 0.06, up: 1.2 * (1 - smooth(u, 0, 0.06)), size: 1.4, roll: 0.5 * (1 - smooth(u, 0.36, 0.5)) }),
  },

  // Prank-husene: det er så stort at det svelger deg hel.
  slukt: {
    strike: NOW, scream: 'skrik2', swallow: true,
    path: (t, u) => ({ gap: mix(mix(1.6, 0.6, smooth(u, 0, 0.08)), -0.35, smooth(u, 0.8, 1.15)), size: mix(1.5, 2.4, smooth(u, 0, 0.9)), black: true }),
  },

  // Hånden til det kjempestore romvesenet har deg. Ansiktet er der med en gang, og så eter det deg.
  fanget: {
    strike: 0.12, scream: 'skrik2', before: [[0, 'slag', 1], [0, 'uhyre', 0.9]], swallow: true, calm: true,
    path: (t, u) => ({ gap: u < 0 ? 5 : mix(5, 0.95, smooth(u, 0, 0.12)) - 0.75 * smooth(u, 0.75, 1.1), up: u < 0 ? -1.5 : mix(-1.5, 0, smooth(u, 0, 0.12)) }),
  },

  // Den muterte apen har grepet deg med den tykke hånden. Den løfter deg opp til ansiktet, ser på deg, gaper og spiser deg.
  // Det er apen som flyttes nedover i mørket. Bildet ditt flyttes aldri.
  spist: {
    own: true, strike: 2.2, scream: 'skrik2', before: [[0, 'smell', 1], [0, 'uhyre', 0.8], [1.45, 'sug', 1], [2.9, 'knas', 1], [3.3, 'knas', 0.7]], swallow: true, calm: true, held: true, clip: 'Svelg',
    path: (t, u) => ({ gap: mix(mix(0.95, 0.4, smooth(t, 0.1, 1.2)), 0.03, smooth(u, 0.3, 0.72)), up: 0.95 * (1 - smooth(t, 0.1, 1.2)), size: 1 + 0.9 * smooth(u, 0.2, 0.72), black: true, hidden: u > 0.7, lit: u < 0 ? 2.4 : 1, move: 'Hold' }),
  },

  // Ålen har deg i kjeften. Så blir det svart, for du er inni den.
  svelget: {
    strike: NOW, scream: 'skrik2', before: [[0, 'dyp', 1]], swallow: true,
    path: (t, u) => ({ gap: mix(2.6, 0.42, smooth(u, 0, 0.08)) - 0.95 * smooth(u, 1.02, 1.25), up: -0.04, roll: 0.05 * Math.sin(Math.max(0, u) * 9), front: true }),
  },

  // Bare monster 2: hodet kommer ned ovenfra på den lange tentakelen, på skakke, med saga på full fart.
  sag: {
    strike: NOW, scream: 'skrik3', before: [[0, 'sag', 1, 0.4]], only: 'sag',
    path: (t, u) => ({ gap: maul(u, 0.6), up: 0.9 * (1 - smooth(u, 0, 0.08)), roll: 0.3 * (1 - smooth(u, 0.34, 0.5)) + 0.05 * Math.sin(t * 5) }),
  },

  // Bare Saw monster: ansiktet er rett foran deg, og de to sagene kommer opp på hver sin side av det og lukker seg. Så blir det svart før noe treffer.
  sagene: {
    strike: NOW, scream: 'skrik3', before: [[0, 'kjederus', 1, -0.7, 0.97], [0, 'kjederus', 0.9, 0.7, 1.06]], only: 'sagmann', own: true, calm: true,
    path: (t, u) => ({ gap: mix(mix(0.9, 0.34, smooth(u, 0, 0.07)), 0.16, smooth(u, 0.7, 1.3)), black: true, hidden: u > 1.38, roll: 0.05 * Math.sin(t * 7) }),
  },

  // Bare et glimt. Ansiktet er der og borte igjen, og du mister ikke noe liv.
  glimt: { strike: NOW, scream: 'skrik3', harmless: 0.42, path: (t, u) => ({ gap: mix(0.8, 0.3, smooth(u, 0, 0.05)), roll: 0.2 * Math.sin(t * 40) * 0.2 }) },
};

// Aldri den samme to ganger på rad. Noen hører til ett bestemt slag, og det bruker sin egen annenhver gang.
export function pick(last, kind) {
  const own = Object.keys(SCARES).find((n) => SCARES[n].only && SCARES[n].only === kind);
  if (own && own !== last && Math.random() < 0.6) return own;
  const names = Object.keys(SCARES).filter((n) => n !== last && !SCARES[n].swallow && !SCARES[n].only && !SCARES[n].harmless);
  return names[Math.floor(Math.random() * names.length)];
}
