// Hvordan hvert slag angriper. Bevegelsene ligger i figurer/angrep.glb og angrep-sag.glb, laget i verktoy/lag_angrep.py.
// Alle varsler først. Så låser de retningen, og da kan du komme deg unna før slaget treffer.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { bendArm } from './kropp.js';
import { WARNS } from './stemme.js';
import { wrap } from '../verden/smaatt.js';

const FPS = 24;
export const LOCK = 0.5; // sekunder fra retningen er låst til slaget treffer
const SWING = 0.17;      // så lenge bruker hånden på å komme fra siden og forbi ansiktet ditt
const AFTER = 0.10;      // og så lenge ser du den etter at den traff, før det blir mørkt
const WHIRL = 12.6;       // så fort snurrer den som snurrer, i radianer i sekundet
const AGAIN = 0.95;       // sekunder fra den stopper til den stormer igjen
const STRETCH = 1.25;    // så mye lengre enn vanlig kan armen bli i slaget

// hits er bildene i bevegelsen der slaget treffer, og wind er sekundene fram til det første av dem.
// from er hvor nær det må være for å begynne, og reach hvor langt slaget når, i meter for en figur i vanlig størrelse.
// Treffer enten i en vifte (arc, radianer til hver side) eller i en rett stripe (wide, meter til hver side).
// dash er et kast framover, der hele kroppen treffer. ring er en bølge langs bakken.
// arms er hendene som slår, i tur og orden, og how de kommer: på skrå (klo), rett mot deg (stikk) eller ovenfra (ned).
// walks er hvor nær den går mens den løfter våpenet, og hvor fort.
// heavy er de tunge slagene, som kan gjøres ustoppelige med pace.steady.
// Bossene har flere, se bosser.js. near er hvor langt unna du må være for at det skal lønne seg.
// leap er et hopp som lander der du sto. whirl er å snurre rundt mens det slår. again er hvor mange ganger det stormer på nytt.
// rain er steiner som faller der det kommer et merke på bakken. volley er skudd: fan i bredden, og ett kast for hvert tall i hits.
// stop er hvor langt foran deg et kast stanser. flurry er flere hogg på rad som fortsetter selv om du blokker dem.
// burrow er å dykke ned i sanden og komme opp under deg. Er deep under null, går det opp i lufta og faller ned på deg i stedet. again i den er flere ganger på rad.
// line er en rekke smell bortover bakken fra det og mot deg: count i hver rekke, step mellom dem, og rays rekker med spread mellom.
// pool er hvor lenge det blir liggende lava der det smalt. crash er hvor lenge det er svimmelt når det løper i veggen.
export const ATTACKS = {
  vanlig: { clip: 'Grip', hits: [28], end: 48, wind: 1.25, from: 1.1, reach: 1.3, arc: 0.7, arms: ['LR'], way: 'klo', tell: 'sug' },
  liten: { clip: 'Sprang', arms: ['LR'], way: 'stikk', hits: [26], end: 54, wind: 1.2, from: 2.6, dash: { far: 2.7, time: 0.28 }, wide: 0.5, tell: 'knurr' },
  kryper: { clip: 'Pil', arms: ['LR'], way: 'stikk', hits: [28], end: 50, wind: 1.35, from: 2.7, dash: { far: 2.9, time: 0.26 }, wide: 0.5, weave: 0.45, tell: 'knurr' },
  stor: { clip: 'Klor', arms: ['R', 'L'], way: 'klo', hits: [31, 43], end: 64, wind: 1.35, from: 1.3, reach: 1.45, arc: 0.85, step: 0.35, heavy: true, tell: 'sug' },
  sag: { clip: 'Sveip', arms: ['L'], way: 'klo', hits: [36], end: 64, wind: 1.45, from: 1.45, reach: 1.7, arc: 1.3, heavy: true, tell: 'sag' },
  kriger: { clip: 'Stikk', arms: ['R'], way: 'spyd', hits: [30], end: 56, wind: 1.3, from: 1.4, reach: 2.0, wide: 0.38, heavy: true, tell: 'sug' },
  vakt: { clip: 'Angrep', hits: [16], end: 24, wind: 1.3, from: 2.1, walks: { near: 1.35, speed: 1 }, reach: 1.9, wide: 0.38, heavy: true, tell: 'sug' },
  vaktstorm: { clip: 'Løp', hits: [36], end: 40, wind: 1.35, near: 1.2, from: 3.2, charge: { far: 4.2, speed: 4.2 }, wide: 0.4, heavy: true, tell: 'negler' }, // stormer med spydet foran seg
  hornet: { clip: 'Stang', hits: [36], end: 40, wind: 1.6, from: 3.6, charge: { far: 5.5, speed: 5 }, wide: 0.55, heavy: true, tell: 'negler' },
  boddel: { clip: 'Angrep', hits: [22], end: 40, wind: 1.7, from: 1.1, reach: 1.25, arc: 0.8, heavy: true, tell: 'uhyre' },
  kjempe: { clip: 'Smell', arms: ['LR'], way: 'ned', hits: [40], end: 72, wind: 1.75, from: 1.0, ring: { ahead: 0.92, far: 1.2, speed: 4.2 }, heavy: true, tell: 'uhyre' },

  // Mesteren i arenaen
  mesterhugg: { clip: 'Angrep', hits: [22], end: 40, wind: 1.35, from: 1.15, reach: 1.42, arc: 0.55, heavy: true, tell: 'sug' },
  mesterkryss: { clip: 'Sveip', hits: [24, 40], end: 60, wind: 1.3, from: 1.2, reach: 1.4, arc: 1.1, step: 0.35, heavy: true, tell: 'knurr' }, // fram og tilbake på tvers
  mesterstikk: { clip: 'Stikk', hits: [24], end: 44, wind: 1.25, near: 1, from: 2.4, dash: { far: 1.9, time: 0.3 }, stop: 1.0, wide: 0.4, heavy: true, tell: 'knurr' },
  mestersprekk: { clip: 'Angrep', hits: [22], end: 62, wind: 1.5, near: 0.9, from: 4, line: { count: 6, first: 0.9, step: 0.75, wide: 0.42, time: 0.95, gap: 0.16 }, heavy: true, tell: 'uhyre' },

  // Steinkjempen
  steinslag: { clip: 'Angrep', hits: [26], end: 48, wind: 1.3, from: 1.0, reach: 1.2, arc: 0.95, heavy: true, tell: 'sug' },
  steinsmell: { clip: 'Smell', hits: [30], end: 86, wind: 1.55, from: 4, line: { count: 6, first: 0.9, step: 0.75, wide: 0.42, time: 0.95, gap: 0.16, pool: 3.5 }, heavy: true, tell: 'uhyre' }, // bakken sprekker i en rekke mot deg, og lavaen blir liggende
  steinhopp: { clip: 'Hopp', hits: [20], end: 20, wind: 1.1, near: 1.1, from: 4, leap: { far: 6, time: 0.8, high: 1.7 }, ring: { ahead: 0, far: 1.3, speed: 2.4 }, heavy: true, tell: 'uhyre' },
  steinras: { clip: 'Smell', hits: [30], end: 80, wind: 1.5, from: 4, rain: { count: 7, wide: 0.9, time: 1.25, gap: 0.24, pool: 4.5 }, heavy: true, tell: 'uhyre' }, // glødende steiner som blir til lava der de lander
  // Saga
  virvel: { clip: 'Sveip', hits: [36, 48, 60, 72], end: 92, wind: 1.5, from: 1.7, reach: 1.45, arc: Math.PI, step: 0.42, whirl: true, heavy: true, tell: 'sag' },
  // Bamsen
  bamseklem: { clip: 'Klem', hits: [24], end: 50, wind: 1.25, from: 1.7, dash: { far: 1.5, time: 0.32 }, wide: 0.34, heavy: true, tell: 'knurr' },
  bamseplask: { clip: 'Vink', hits: [12], end: 12, wind: 1.1, near: 0.6, from: 2.4, leap: { far: 5, time: 0.9, high: 2.2 }, ring: { ahead: 0, far: 0.95, speed: 1.7 }, heavy: true, tell: 'uhyre' },
  bamserull: { clip: 'Klem', hits: [24], end: 28, wind: 1.3, from: 3, charge: { far: 5, speed: 4.6 }, again: 1, wide: 0.32, heavy: true, tell: 'negler' },
  bamsefall: { clip: 'Vink', hits: [12], end: 12, wind: 1.1, from: 5, burrow: { deep: -4.5, time: 1.6, speed: 3.6, warn: 1.0, wide: 0.62 }, heavy: true, tell: 'uhyre' }, // spretter så høyt at du mister den av syne
  // Edderkoppen
  edderhugg: { clip: 'Angrep', hits: [26], end: 48, wind: 1.15, from: 1.1, reach: 1.3, arc: 0.6, heavy: true, tell: 'negler' },
  edderbyks: { clip: 'Hopp', hits: [18], end: 18, wind: 0.95, near: 0.9, from: 4, leap: { far: 6, time: 0.6, high: 1.0, wide: 0.6 }, heavy: true, tell: 'knurr' },
  edderfall: { clip: 'Hopp', hits: [18], end: 18, wind: 0.9, from: 6, burrow: { deep: -5, time: 2.4, speed: 3.4, warn: 1.0, wide: 0.75, silk: true, again: 1 }, heavy: true, tell: 'negler' }, // klatrer opp i en tråd, følger deg der oppe og slipper seg ned på deg
  edderspinn: { clip: 'Sprut', hits: [24], end: 46, wind: 1.1, near: 1.4, from: 6, volley: { fan: 1, speed: 5.5, size: 0.17 }, tell: 'sug' },
  eddernett: { clip: 'Sprut', hits: [24, 36, 48], end: 64, wind: 1.1, near: 1.2, from: 6, volley: { fan: 3, spread: 0.3, speed: 5, size: 0.11 }, tell: 'sug' },
  // Bukken
  bukkstang: { clip: 'Stang', hits: [36], end: 40, wind: 1.5, near: 0.9, from: 4.5, charge: { far: 9, speed: 6.4, crash: 3.2 }, wide: 0.38, heavy: true, tell: 'negler' },
  bukkstorm: { clip: 'Stang', hits: [36], end: 40, wind: 1.4, near: 0.7, from: 5, charge: { far: 8, speed: 7, crash: 3.2 }, again: 2, wide: 0.38, heavy: true, tell: 'uhyre' }, // lokk den inn i muren, så blir den stående svimmel
  bukkhorn: { clip: 'Angrep', hits: [24], end: 44, wind: 1.15, from: 1.1, reach: 1.25, arc: 1.0, heavy: true, tell: 'knurr' },
  bukktramp: { clip: 'Smell', hits: [30], end: 70, wind: 1.4, from: 3.5, line: { rays: 3, spread: 0.5, count: 4, first: 0.9, step: 0.85, wide: 0.42, time: 0.8, gap: 0.15 }, heavy: true, tell: 'uhyre' }, // tre sprekker i vifte. Stå mellom dem
  // Krigeren med skjoldet
  skjoldstoet: { clip: 'Sprang', hits: [26], end: 54, wind: 1.15, near: 0.9, from: 2.4, dash: { far: 2.4, time: 0.3 }, wide: 0.45, heavy: true, tell: 'knurr' },
  skjoldtrippel: { clip: 'Stikk', arms: ['R'], way: 'spyd', hits: [30, 44, 58], end: 84, wind: 1.25, from: 1.4, reach: 1.8, wide: 0.36, step: 0.4, flurry: true, heavy: true, tell: 'sug' }, // tre støt på rad
  // Sandormen
  ormbitt: { clip: 'Angrep', hits: [26], end: 48, wind: 1.25, from: 1.7, reach: 1.95, wide: 0.5, heavy: true, tell: 'sug' },
  ormspytt: { clip: 'Sprut', hits: [24], end: 46, wind: 1.2, near: 1.2, from: 6, volley: { fan: 3, spread: 0.32, speed: 4.6, size: 0.13 }, tell: 'sug' },
  ormslag: { clip: 'Smell', hits: [30], end: 56, wind: 1.55, from: 2.4, reach: 2.3, wide: 0.55, rain: { count: 5, wide: 0.8, time: 1.2, gap: 0.18 }, heavy: true, tell: 'uhyre' },
  ormgrav: { clip: 'Stå', hits: [24], end: 24, wind: 0.8, from: 7, burrow: { deep: 2.5, time: 2.2, speed: 4.2, warn: 0.85, wide: 0.8 }, heavy: true, tell: 'uhyre' },
  ormjakt: { clip: 'Stå', hits: [24], end: 24, wind: 0.8, from: 7, burrow: { deep: 2.5, time: 1.3, speed: 4.6, warn: 0.75, wide: 0.75, again: 2 }, heavy: true, tell: 'uhyre' }, // opp og ned tre ganger på rad
  // Romvesenet
  rombolger: { clip: 'Angrep', hits: [24, 50, 76], end: 100, wind: 1.4, from: 1.7, ring: { ahead: 0, far: 2.1, speed: 3.4 }, heavy: true, tell: 'uhyre' },
  romvifte: { clip: 'Angrep', hits: [24, 44], end: 60, wind: 1.2, near: 0.8, from: 6, volley: { fan: 5, spread: 0.34, speed: 4.4, size: 0.11, plasma: true }, tell: 'sug' },
  romregn: { clip: 'Angrep', hits: [24], end: 72, wind: 1.3, from: 6, rain: { count: 7, wide: 0.8, time: 1.3, gap: 0.2 }, heavy: true, tell: 'uhyre' },
  romstorm: { clip: 'Angrep', hits: [24, 36, 48, 60], end: 78, wind: 1.2, from: 6, volley: { fan: 3, spread: 0.5, speed: 5, size: 0.11, plasma: true }, tell: 'uhyre' },
  romstjerne: { clip: 'Angrep', hits: [24], end: 72, wind: 1.35, from: 5, line: { rays: 6, spread: 1.047, count: 3, first: 0.9, step: 0.95, wide: 0.42, time: 0.95, gap: 0.3 }, heavy: true, tell: 'uhyre' }, // stråler ut til alle kanter
  // Kjempen
  kjemperekke: { clip: 'Smell', arms: ['LR'], way: 'ned', hits: [40], end: 96, wind: 1.6, near: 0.8, from: 3.4, line: { count: 7, first: 0.8, step: 0.6, wide: 0.42, time: 0.75, gap: 0.14, rock: true }, heavy: true, tell: 'uhyre' }, // steinene faller i en rekke mot deg
  kjempehopp: { clip: 'Smell', hits: [24], end: 24, wind: 1.3, near: 0.9, from: 3.4, leap: { far: 6, time: 0.85, high: 2 }, ring: { ahead: 0, far: 1.15, speed: 2.6 }, heavy: true, tell: 'uhyre' },
  kjempestorm: { clip: 'Smell', arms: ['LR'], way: 'ned', hits: [40, 68, 96], end: 124, wind: 1.75, from: 1.1, ring: { ahead: 0.92, far: 1.25, speed: 2.8 }, heavy: true, tell: 'uhyre' },
  hornstorm: { clip: 'Stang', hits: [36], end: 40, wind: 1.5, near: 0.6, from: 3.6, charge: { far: 7, speed: 5.4 }, again: 2, wide: 0.5, heavy: true, tell: 'uhyre' },
  // Vanlige fiender kan mer enn ett slag når pace.tricks er på, se moves i KINDS i monster.js.
  vanligto: { clip: 'Klor', arms: ['R', 'L'], way: 'klo', hits: [31, 43], end: 62, wind: 1.3, from: 1.1, reach: 1.25, arc: 0.7, step: 0.3, tell: 'knurr' },
  vanligsprang: { clip: 'Sprang', arms: ['LR'], way: 'stikk', hits: [26], end: 54, wind: 1.3, from: 2.3, dash: { far: 2.3, time: 0.3 }, wide: 0.45, tell: 'hyl2' },
  litenhopp: { clip: 'Sprang', hits: [26], end: 26, wind: 0.9, from: 4.5, leap: { far: 3.4, time: 0.6, high: 1.3, wide: 0.75 }, tell: 'negler' },
  kryperpil: { clip: 'Pil', hits: [28], end: 32, wind: 1.1, from: 3.4, charge: { far: 2.8, speed: 5.2 }, again: 2, wide: 0.4, tell: 'negler' },
  storsmell: { clip: 'Smell', arms: ['LR'], way: 'ned', hits: [40], end: 68, wind: 1.6, from: 1.2, ring: { ahead: 0.8, far: 1.15, speed: 3.4 }, heavy: true, tell: 'uhyre' },
  sagspinn: { clip: 'Sveip', hits: [36, 48], end: 74, wind: 1.5, from: 1.7, reach: 1.45, arc: Math.PI, step: 0.5, whirl: true, heavy: true, tell: 'sag' },
  krigersprang: { clip: 'Stikk', arms: ['R'], way: 'spyd', hits: [30], end: 58, wind: 1.35, from: 2.8, dash: { far: 2.0, time: 0.3 }, stop: 1.0, wide: 0.4, heavy: true, tell: 'hyl2' },
  krigerto: { clip: 'Stikk', arms: ['R'], way: 'spyd', hits: [30, 45], end: 68, wind: 1.3, from: 1.4, reach: 1.9, wide: 0.36, step: 0.35, flurry: true, heavy: true, tell: 'sug' },
  hornklor: { clip: 'Klor', arms: ['R', 'L'], way: 'klo', hits: [31, 43], end: 64, wind: 1.35, from: 1.2, reach: 1.4, arc: 0.85, step: 0.35, heavy: true, tell: 'sug' },
  kjempesveip: { clip: 'Klor', arms: ['R', 'L'], way: 'klo', hits: [31, 46], end: 72, wind: 1.55, from: 1.1, reach: 1.3, arc: 1.1, step: 0.4, heavy: true, tell: 'knurr' },
  // Krabben løper sidelengs, og knipser, klapper og graver.
  krabbeklyp: { clip: 'Angrep', hits: [26], end: 48, wind: 1.2, from: 1.25, reach: 1.45, arc: 0.95, heavy: true, tell: 'negler' },
  krabbestorm: { clip: 'Stang', hits: [36], end: 40, wind: 1.35, near: 1.0, from: 5, charge: { far: 7, speed: 6, crash: 2.6 }, wide: 0.6, heavy: true, tell: 'negler' },
  krabbesmell: { clip: 'Smell', hits: [30], end: 72, wind: 1.5, from: 3.5, line: { rays: 2, spread: 0.42, count: 6, first: 1.0, step: 0.7, wide: 0.4, time: 0.85, gap: 0.14 }, heavy: true, tell: 'uhyre' }, // to sprekker, én fra hver klo. Stå mellom dem
  krabbebobler: { clip: 'Sprut', hits: [24, 34], end: 50, wind: 1.2, near: 1.1, from: 6, volley: { fan: 5, spread: 0.3, speed: 3.6, size: 0.19 }, tell: 'sug' },
  krabbegrav: { clip: 'Stå', hits: [24], end: 24, wind: 0.8, from: 7, burrow: { deep: 1.5, time: 1.7, speed: 4.2, warn: 0.85, wide: 0.75, again: 1 }, heavy: true, tell: 'uhyre' },
  krabbevirvel: { clip: 'Sprut', hits: [24, 36, 48], end: 74, wind: 1.35, from: 1.8, reach: 1.35, arc: Math.PI, step: 0.5, whirl: true, heavy: true, tell: 'negler' },
  // Flaggermusa stuper, klorer med føttene, skriker så lufta skjelver, og faller ned på deg fra mørket.
  flaggstup: { clip: 'Stang', hits: [36], end: 40, wind: 1.3, near: 1.2, from: 6, charge: { far: 9, speed: 7.2 }, again: 1, wide: 0.5, heavy: true, tell: 'hyl2' },
  flaggklo: { clip: 'Angrep', hits: [26], end: 48, wind: 1.15, from: 1.3, reach: 1.45, arc: 0.8, heavy: true, tell: 'negler' },
  flaggskrik: { clip: 'Sprut', hits: [24, 33, 42], end: 56, wind: 1.2, near: 1.0, from: 7, ring: { ahead: 0, far: 2.6, speed: 3.6 }, heavy: true, tell: 'hyl2' }, // tre bølger på rad
  flaggfall: { clip: 'Hopp', hits: [18], end: 18, wind: 1.0, from: 7, burrow: { deep: -6, time: 1.9, speed: 4.2, warn: 0.95, wide: 0.7, again: 1 }, heavy: true, tell: 'hyl2' },
  flaggstorm: { clip: 'Stang', hits: [36], end: 40, wind: 1.2, near: 0.9, from: 7, charge: { far: 9, speed: 8 }, again: 3, wide: 0.5, heavy: true, tell: 'uhyre' },
  flaggskrikstorm: { clip: 'Sprut', hits: [24, 34, 44], end: 58, wind: 1.2, near: 0.9, from: 7, volley: { fan: 5, spread: 0.32, speed: 5, size: 0.12, plasma: true }, tell: 'hyl2' },
  // De små utgavene av bossene, se yngel.js. De er små, så tallene er større enn hos de andre.
  smaahogg: { clip: 'Angrep', hits: [26], end: 48, wind: 1.15, from: 1.7, reach: 1.9, arc: 0.6, tell: 'knurr' },
  smaahopp: { clip: 'Hopp', hits: [18], end: 18, wind: 0.95, near: 1.2, from: 6, leap: { far: 3.4, time: 0.55, high: 1.1, wide: 1.5, short: 0.75 }, tell: 'negler' },
  smaaklem: { clip: 'Klem', hits: [24], end: 50, wind: 1.2, from: 1.8, dash: { far: 1.7, time: 0.3 }, wide: 0.45, tell: 'knurr' },
  smaasprett: { clip: 'Vink', hits: [12], end: 12, wind: 0.95, near: 0.8, from: 4, leap: { far: 3.4, time: 0.6, high: 1.5, wide: 0.85, short: 0.75 }, tell: 'negler' },
  smaaloep: { clip: 'Stang', hits: [36], end: 40, wind: 1.0, near: 1.6, from: 7, charge: { far: 3.4, speed: 4.4 }, wide: 0.9, tell: 'negler' },
  smaastup: { clip: 'Stang', hits: [36], end: 40, wind: 1.0, near: 1.6, from: 8, charge: { far: 5, speed: 5 }, again: 1, wide: 0.8, tell: 'hyl2' },
  smaagrav: { clip: 'Stå', hits: [24], end: 24, wind: 0.7, from: 8, burrow: { deep: 2.5, time: 1.4, speed: 3.6, warn: 0.9, wide: 1.1 }, tell: 'knurr' },
  // Den muterte apen klorer med den tynne armen, tramper så det går en bølge i bakken, og griper etter deg for å spise deg.
  mutant: { clip: 'Klor', arms: ['R'], way: 'klo', hits: [27], end: 56, wind: 1.3, from: 1.3, reach: 1.6, arc: 0.8, tell: 'knurr' },
  // Sword-Saw gir full gass, hogger fire ganger på rad og går mot deg imens. Hvert hogg kan du blokke uten at det stopper. Parerer du ett, er det slutt.
  // Eller det springer fram og hogger begge sagene ned.
  sagmann: { clip: 'Raseri', arms: ['R', 'L', 'R', 'LR'], way: 'blad', hits: [28, 40, 52, 66], end: 96, wind: 1.35, from: 1.55, reach: 1.7, arc: 0.95, step: 0.34, flurry: true, heavy: true, tell: 'hyl2' },
  saghugg: { clip: 'Hugg', arms: ['LR'], way: 'kløyv', hits: [26], end: 56, wind: 1.25, near: 1, from: 3, dash: { far: 2.2, time: 0.3 }, stop: 1.0, wide: 0.5, heavy: true, tell: 'knurr' },
  // Og som boss løper det etter deg flere ganger på rad, og snurrer med begge sagene ute.
  sagjag: { clip: 'Raseri', hits: [28], end: 32, wind: 1.3, near: 0.9, from: 5, charge: { far: 7, speed: 6, crash: 2.4 }, again: 2, wide: 0.42, heavy: true, tell: 'sag' },
  sagvirvel: { clip: 'Raseri', hits: [28, 40, 52, 64, 76], end: 100, wind: 1.4, from: 1.7, reach: 1.4, arc: Math.PI, step: 0.45, whirl: true, heavy: true, tell: 'sag' },
  // Har du slått en boss mange ganger på rad, rister den deg av seg: et brøl, og så blir alle rundt den dyttet unna. Det skader ikke. Se dytt.js.
  dytt: { clip: 'Angrep', hits: [24], end: 40, wind: 0.85, from: 2, heave: { reach: 1.75, far: 2.6 }, heavy: true, tell: 'uhyre' },
  tramp: { clip: 'Tramp', hits: [32], end: 60, wind: 1.6, from: 1.2, ring: { ahead: 0.36, far: 1.5, speed: 3.6 }, heavy: true, tell: 'uhyre' },
  spis: { clip: 'Spis', arms: ['L'], way: 'stikk', hits: [22], end: 36, wind: 1.5, from: 1.1, reach: 1.4, wide: 0.45, heavy: true, tell: 'sug' },
  // Og som boss løper den etter deg med armene ut, og tramper så det faller stein.
  mutantjag: { clip: 'Løp', hits: [36], end: 40, wind: 1.3, near: 1.2, from: 5, charge: { far: 7, speed: 5.4 }, again: 1, wide: 0.45, heavy: true, tell: 'negler' },
  mutantras: { clip: 'Tramp', hits: [32], end: 72, wind: 1.5, near: 1, from: 6, rain: { count: 6, wide: 0.8, time: 1.25, gap: 0.2 }, heavy: true, tell: 'uhyre' },
};
// Uten våpenet har det bare den andre kloa. Det slaget er kortere, og kan stoppes.
const BARE = { ...ATTACKS.vanlig, arms: ['L'], wind: 1.35 };
const STUMP = { ...ATTACKS.vanlig, clip: 'Angrep', arms: ['R'], wind: 1.35 };
export const attackOf = (m) => {
  if (m.trick === 'dytt') return ATTACKS.dytt;
  const name = m.kind.figure ?? m.name;
  // armed er false for alle som aldri har hatt et våpen også, og de har slagene sine i behold.
  const lost = m.armed === false ? { kriger: BARE, sag: STUMP }[name] : null;
  if (m.trick && !(m.kind.moves && lost)) return ATTACKS[m.trick];
  if (lost) return lost;
  return ATTACKS[name] ?? ATTACKS.vanlig;
};

// Hvor hånden begynner og slutter: ut til sin egen side, opp fra øynene dine, og hvor nær den ender.
const PATHS = {
  klo: [[0.52, 0.16, 0], [-0.24, -0.20, 0.34]],
  stikk: [[0.34, 0.02, 0], [0.10, -0.10, 0.26]],
  spyd: [[0.40, 0.02, 0], [0.30, -0.04, 0]], // her er det odden som skal fram til deg, ikke hånden
  ned: [[0.26, 0.42, 0], [0.12, -0.30, 0.42]],
  // Med ei lang sag på armen må hånden stoppe lenger unna, så det er bladet du ser foran deg.
  blad: [[0.66, 0.20, 0.10], [-0.34, -0.26, 0.74]],
  kløyv: [[0.24, 0.42, 0.12], [0.13, -0.42, 0.74]],
};
const TIP = 1.72;         // så langt foran neven er odden på spydet
const GRIP = 0.75;        // og så langt fram på skaftet tar krigeren når den støter
const [away, across, hand, shoulder, way, v, w] = Array.from({ length: 7 }, () => new THREE.Vector3());
const [q, turned] = [new THREE.Quaternion(), new THREE.Quaternion()];
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

// Ett angrep, fra varselet til det har hentet seg inn.
export class Attack {
  constructor(m, windup = 1) {
    this.m = m;
    this.how = attackOf(m);
    this.size = m.kind.size;
    this.time = 0;
    this.wind = this.how.wind * windup;
    this.done = 0;      // hvor mange av slagene som er slått
    this.locked = false;
    this.gone = 0;      // hvor langt det har kastet seg
    this.runs = 0;      // og hvor mange ganger det har stormet
    this.lift = 0;      // hvor høyt over bakken det er, eller hvor dypt nede
    this.phase = null;  // for det som graver
    const { clip, hits } = this.how;
    this.clip = m.figure.actions[clip] ? clip : 'Angrep';
    this.pace = this.clip === clip ? hits[0] / FPS / this.wind : 0.39;
  }

  // Svarer med 'treff' når det har tatt deg, 'ferdig' når det er over, og ellers ingenting.
  update(delta, player, crowd) {
    // Du rekker å se hånden før det blir mørkt.
    if (this.landed !== undefined) {
      this.time += delta;
      this.landed -= delta;
      return this.landed <= 0 ? 'treff' : null;
    }
    const what = this.run(delta, player, crowd);
    if (what !== 'treff') return what;
    // Bølgen i bakken går ikke an å ta imot. Den må du unna. Hornene i full fart stopper bare skjoldet.
    const { ring, charge, leap, burrow } = this.how;
    if (!ring && !charge && !leap && !burrow && !this.rocky && player.guard?.(this.m)) return this.goes && !(this.m.hunter.stun > 0) ? null : 'parert';
    // Den som stormer eller hopper på deg, kan stoppes med skjoldet, og blir ør av det.
    if ((charge || leap) && !ring && !burrow && !this.rocky && player.brace?.(this.m)) return 'parert';
    this.landed = AFTER;
    return null;
  }

  // Har det flere hogg på vei, som en blokk ikke stopper?
  get goes() { return Boolean(this.how.flurry) && this.how.hits[this.done] !== undefined; }

  // Bevegelsene fra Blender løfter armene over hodet på det, og der ser du dem ikke på nært hold.
  // Her føres hånden som slår, inn der du ser den: opp til siden for deg først, og så forbi ansiktet ditt.
  swing(eye) {
    const { m, how, size } = this;
    const { bones } = m.figure;
    if (!how.arms || this.spent) return;
    const nth = Math.min(how.hits.length - 1, this.done && this.time > this.hitAt(this.done - 1) + 0.16 ? this.done : Math.max(0, this.done - 1));
    let t = this.time - this.hitAt(nth);
    if (this.landed !== undefined) t = Math.max(t, AFTER - this.landed - 0.05); // et kast kan treffe før tiden
    // Etter at retningen er låst, slår det dit du var.
    if (t < -LOCK || !this.mark || this.nth !== nth) { this.nth = nth; this.mark = (this.mark ?? new THREE.Vector3()).copy(eye); }
    const much = smooth(t, -LOCK - 0.25, -LOCK + 0.15) * (1 - smooth(t, 0.12, 0.4));
    if (much <= 0) return;
    const go = smooth(t, -SWING, 0.07);
    away.set(m.root.position.x - this.mark.x, 0, m.root.position.z - this.mark.z);
    const gap = away.length();
    if (gap < 0.05) away.set(-Math.sin(m.hunter.turn), 0, -Math.cos(m.hunter.turn)); else away.divideScalar(gap);
    across.set(-away.z, 0, away.x); // mot venstre side av monsteret, som er høyre for deg
    const far = Math.min(0.95, Math.max(0.5, gap * 0.62));
    for (const used of (how.arms[nth] ?? how.arms[0])) {
      const side = m.lost?.[used] ? (used === 'L' ? 'R' : 'L') : used; // mangler armen, slår den med den andre
      if (m.lost?.[side]) continue;
      const palm = bones[`Hånd${side}`];
      const upper = bones[`Overarm${side}`];
      if (!palm || !upper) continue;
      const out = side === 'L' ? 1 : -1;
      const [from, to] = PATHS[how.way];
      hand.copy(this.mark).addScaledVector(across, out * mix(from[0], to[0], go)).addScaledVector(away, mix(far, to[2], go));
      const spear = how.way === 'spyd' ? m.figure.meshes.find((o) => o.name === 'Spyd') : null;
      const tip = (TIP - GRIP) * size;
      if (how.way === 'spyd') hand.addScaledVector(away, tip + mix(0.85, 0.24, go) - mix(far, 0, go));
      hand.y += mix(from[1], to[1], go) + 0.10 * Math.sin(Math.PI * go);
      // Armen kan ikke bli så lang den vil.
      upper.getWorldPosition(shoulder);
      const long = STRETCH * (shoulder.distanceTo(bones[`Underarm${side}`].getWorldPosition(v)) + v.distanceTo(palm.getWorldPosition(w)));
      way.copy(hand).sub(shoulder);
      if (way.length() > long) hand.copy(shoulder).addScaledVector(way, long / way.length());
      hand.lerp(w, 1 - much);
      // Fingrene peker mot deg, og kloa vris over når den slår.
      way.copy(away).multiplyScalar(-1).addScaledVector(across, -out * 0.9 * (how.way === 'klo' ? go : 0));
      way.y += how.way === 'ned' ? -0.6 * go : how.way === 'klo' ? 0.7 * (1 - go) - 0.35 * go : 0;
      if (how.way === 'blad') way.copy(away).multiplyScalar(-0.75 - 0.35 * Math.sin(Math.PI * go)).addScaledVector(across, out * mix(0.55, -0.7, go)).setY(mix(1.0, -0.3, go)); // fra høyt ute til siden og på skrå over deg
      if (how.way === 'kløyv') way.copy(away).multiplyScalar(mix(-0.15, -1, go)).addScaledVector(across, -out * 0.12 * go).setY(mix(1, -0.45, go));
      way.normalize();
      v.set(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(q)).lerp(way, much).normalize();
      bendArm(bones, side, { position: hand, direction: v.clone() }, m.hunter.turn, 1);
      m.stretched = true;
      if (!spear) continue;
      // Odden peker rett mot deg.
      spear.userData.home ??= spear.position.clone();
      v.set(0, 0, 1).applyQuaternion(spear.quaternion);
      spear.position.copy(spear.userData.home).addScaledVector(v, -GRIP * much);
      v.applyQuaternion(palm.getWorldQuaternion(q)).normalize();
      palm.getWorldPosition(w);
      way.copy(this.mark).sub(w);
      way.y -= 0.34; // mot brystet, så du ser hele spydet komme
      way.normalize().lerp(v, 1 - much).normalize();
      q.premultiply(turned.setFromUnitVectors(v, way));
      palm.quaternion.copy(palm.parent.getWorldQuaternion(turned).invert().multiply(q));
      palm.updateWorldMatrix(false, true);
    }
  }

  // Varselet rett før slaget: ett for stikk, ett for sveip og ett for det som går i bakken.
  warn(left, kind = this.how.ring || this.how.line || this.how.rain || this.how.leap || ['ned', 'kløyv'].includes(this.how.way) ? 'tungt' : this.how.arc ? 'sveip' : 'stikk') {
    if (this.done) {
      const next = this.how.flurry && this.how.hits[this.done] !== undefined ? this.hitAt(this.done) - this.time : 0;
      if (next > 0 && next < 0.25 && this.chimed !== this.done && !this.m.prey) { this.chimed = this.done; this.m.voice.again(kind); }
      return;
    }
    if (left > WARNS[kind]) { this.warned = false; return; }
    if (this.warned) return;
    this.warned = true;
    this.m.voice.warn(kind, !this.m.prey && this.m.voice.far < 9);
  }

  // Når slag nummer i treffer.
  hitAt(i) { return this.wind + (this.how.hits[i] - this.how.hits[0]) / FPS; }

  run(delta, player, crowd) {
    const { m, how, size } = this;
    const { hunter } = m;
    this.time += delta;
    const left = this.wind - this.time;
    const next = how.hits[this.done];
    if (m.voice.wild && !how.burrow) this.warn(left - (how.dash?.time ?? 0)); // den som kaster seg fram, er farlig fra den slipper bakken
    if (!this.locked) {
      // Følger etter deg med blikket, men ikke fortere enn at du rekker å løpe rundt det.
      const turn = wrap(Math.atan2(player.x - hunter.x, player.z - hunter.z) - hunter.turn);
      hunter.turn += Math.max(-3 * delta, Math.min(3 * delta, turn));
      if (how.walks) this.close(delta, player);
      if (how.weave) this.slide(Math.cos(hunter.turn) * how.weave * Math.cos(this.time * 9) * delta * 4, -Math.sin(hunter.turn) * how.weave * Math.cos(this.time * 9) * delta * 4);
      if (left <= LOCK) { this.locked = true; this.lockedAt = { x: hunter.x, z: hunter.z }; }
    }
    m.tell = this.done && how.flurry && next !== undefined ? 0.45 : this.done && !(how.whirl && next !== undefined) ? 0 : this.locked ? 1 : 0.35 * this.time / this.wind;
    while (this.rain?.length && this.time >= this.rain[0].at) this.stone(this.rain.shift(), player, crowd);
    this.rocky = Boolean(how.rain || how.line) && crowd.rocks.hits(player) && !this.shielded(player);
    if (this.rocky) return 'treff';
    if (this.spent) return this.time > this.over ? 'ferdig' : null;
    if (how.burrow) return this.dive(delta, player, crowd);
    if (how.leap && left <= 0 && !this.done) return this.jump(delta, player, crowd);
    if (how.whirl && left < 0.12 && next !== undefined) hunter.turn += delta * WHIRL;
    if (how.dash && this.done === 0 && left <= how.dash.time) return this.lunge((how.dash.far * size / how.dash.time) * delta, how.dash.far * size, player, left <= 0, crowd);
    if (how.charge && left <= 0) return this.lunge(how.charge.speed * delta, how.charge.far, player, this.gone >= how.charge.far, crowd);
    if (how.ring && this.wave !== undefined) {
      this.wave = Math.min(how.ring.far * size, this.wave + how.ring.speed * size * delta);
      const away = Math.hypot(player.x - this.at.x, player.z - this.at.z);
      if (!player.lifted && away < this.wave && away > this.wave - 0.9 && this.wave < how.ring.far * size && !this.shielded(player)) return 'treff';
    }
    if (next !== undefined && this.time >= this.wind + ((next - how.hits[0]) / FPS)) {
      this.done++;
      m.voice.once(how.ring || how.line ? 'nedslag' : 'sving', how.ring || how.line ? 1 : 0.8, undefined, how.ring || how.line ? 0.7 : 0.8);
      if (how.rain) this.shake(player);
      if (how.line) this.crack();
      if (how.heave) { crowd.heave(m, how.heave.reach * size, how.heave.far); return null; }
      if (how.volley) crowd.volley(m, how.volley);
      else if (how.ring) this.wash(this.ahead(how.ring.ahead * size), crowd);
      const got = !how.volley && !how.ring && (!(how.rain || how.line) || how.reach) && this.covers(player);
      if (got && !how.flurry) return 'treff';
      // Før neste klo snur det seg litt etter deg og tar et skritt.
      if (how.hits[this.done]) {
        const to = Math.atan2(player.x - hunter.x, player.z - hunter.z);
        if (!how.whirl) hunter.turn += Math.max(-0.5, Math.min(0.5, wrap(to - hunter.turn)));
        const way = how.whirl ? to : hunter.turn;
        if (how.step && !(got && how.flurry)) this.slide(Math.sin(way) * how.step, Math.cos(way) * how.step);
      }
      if (got) return 'treff';
    }
    return this.time > this.wind + (how.end - how.hits[0]) / FPS ? 'ferdig' : null;
  }

  // Hvor langt fram og til siden for det du er.
  seen(player) {
    const { x, z, turn } = this.m.hunter;
    const [dx, dz] = [player.x - x, player.z - z];
    return { ahead: dx * Math.sin(turn) + dz * Math.cos(turn), side: dx * Math.cos(turn) - dz * Math.sin(turn), away: Math.hypot(dx, dz) };
  }

  shielded(player) { return player.sheltered || this.m.hunter.bane.wallsBetween(this.m.hunter.x, this.m.hunter.z, player.x, player.z) > 0; }

  covers(player) {
    const { how, size } = this;
    const { ahead, side, away } = this.seen(player);
    if (this.shielded(player)) return false;
    if (how.arc) return away < how.reach * size && (away < 0.35 || Math.abs(Math.atan2(side, ahead)) < how.arc);
    return ahead > -0.2 && ahead < how.reach * size && Math.abs(side) < how.wide * size;
  }

  ahead(far) {
    const { x, z, turn } = this.m.hunter;
    return { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far };
  }

  // Går mot deg mens den løfter våpenet, til den er så nær som den pleide å være før den begynte.
  close(delta, player) {
    const { hunter } = this.m;
    const [dx, dz] = [player.x - hunter.x, player.z - hunter.z];
    const away = Math.hypot(dx, dz);
    const { near, speed } = this.how.walks;
    const go = Math.min(speed * this.size * delta, away - near * this.size);
    if (go > 0) this.slide((dx / away) * go, (dz / away) * go);
  }

  // Flytter seg dit hvis det er plass. Svarer nei når det står en vegg der.
  slide(dx, dz) {
    const { hunter } = this.m;
    if (!hunter.clear(hunter.x + dx, hunter.z + dz)) return false;
    hunter.x += dx;
    hunter.z += dz;
    return true;
  }

  // En bølge i bakken fra dette stedet.
  wash(at, crowd) {
    const { ring } = this.how;
    const { size } = this;
    this.at = at;
    this.wave = 0;
    crowd.slam(at, ring.far * size, ring.speed * size);
  }

  // Taket av himmelen løsner: den første steinen kommer der du er, og resten rundt deg.
  shake() {
    const { count, gap } = this.how.rain;
    this.rain = Array.from({ length: count }, (_, i) => ({ at: this.time + i * gap, near: i % 3 === 0 }));
  }

  // Bakken sprekker i rekker ut fra det. De går dit du sto da retningen ble låst.
  crack() {
    const { size } = this;
    const { rays = 1, spread = 0, count, first, step, gap } = this.how.line;
    this.rain = [];
    for (let i = 0; i < count; i++) {
      for (let r = 0; r < rays; r++) {
        const way = this.m.hunter.turn + (r - (rays - 1) / 2) * spread;
        const far = (first + i * step) * size;
        this.rain.push({ at: this.time + i * gap, x: this.m.hunter.x + Math.sin(way) * far, z: this.m.hunter.z + Math.cos(way) * far });
      }
    }
  }

  stone({ near, x, z }, player, crowd) {
    if (x !== undefined) {
      const { wide, time, rock = false, pool } = this.how.line;
      if (this.m.hunter.clear(x, z)) crowd.mark(x, z, wide * this.size, time, rock, pool);
      return;
    }
    const { wide, time, pool } = this.how.rain;
    const [way, far] = [Math.random() * 2 * Math.PI, near ? 0 : 1.2 + 1.8 * Math.random()];
    crowd.mark(player.x + Math.sin(way) * far, player.z + Math.cos(way) * far, wide, time, true, near ? 0 : pool);
  }

  // Spretter opp og lander der du sto da retningen ble låst.
  jump(delta, player, crowd) {
    const { m, how, size } = this;
    const { hunter } = m;
    const { far, time, high, wide = 0.7 } = how.leap;
    if (!this.goal) {
      const away = Math.hypot(player.x - hunter.x, player.z - hunter.z);
      const go = Math.min(far, Math.max(0, away - (how.leap.short ?? 0.45 * size)));
      this.goal = { x: hunter.x + Math.sin(hunter.turn) * go, z: hunter.z + Math.cos(hunter.turn) * go };
      this.start = { x: hunter.x, z: hunter.z };
      crowd.mark(this.goal.x, this.goal.z, wide * size, time);
      m.voice.once('hyl2', 0.7, undefined, 0.8);
      this.pace = 1;
    }
    const t = Math.min(1, (this.time - this.wind) / time);
    this.lift = high * 4 * t * (1 - t);
    this.slide(this.start.x + (this.goal.x - this.start.x) * t - hunter.x, this.start.z + (this.goal.z - this.start.z) * t - hunter.z);
    if (t < 1) return null;
    this.done = 1;
    this.lift = 0;
    m.voice.once('nedslag', 1, undefined, 0.75);
    if (how.ring) this.wash({ x: hunter.x, z: hunter.z }, crowd);
    else crowd.slam({ x: hunter.x, z: hunter.z }, wide * size, 4);
    this.clip = 'Stå';
    this.wind = this.time - 0.001;
    this.how = { ...how, end: how.hits[0] + 26 };
    return Math.hypot(player.x - hunter.x, player.z - hunter.z) < wide * size && !this.shielded(player) ? 'treff' : null;
  }

  // Dykker ned i sanden, følger etter deg der nede og kommer opp under deg. Merket viser hvor.
  dive(delta, player, crowd) {
    const { m, how, size } = this;
    const { hunter } = m;
    const { deep, time, speed, warn, wide, again = 0, silk } = how.burrow;
    const above = deep < 0;
    this.clock = (this.clock ?? 0) + delta;
    const down = -deep * size;
    if (!this.phase) {
      const [from, to] = this.runs ? [this.risen, this.risen + 0.45] : [this.wind * (above ? 0.8 : 0.45), this.wind + 0.35];
      this.lift = down * smooth(this.time, from, to);
      if (silk) crowd.silk(hunter, m.root.position.y + this.lift);
      if (this.time < to) return null;
      this.phase = 'under';
      this.clock = 0;
    } else if (this.phase === 'under') {
      const [dx, dz] = [player.x - hunter.x, player.z - hunter.z];
      const away = Math.hypot(dx, dz) || 1;
      const go = Math.min(away, speed * delta);
      hunter.turn = Math.atan2(dx, dz);
      const free = this.slide(dx / away * go, dz / away * go);
      this.puff = (this.puff ?? 0) - delta;
      if (silk) crowd.silk(hunter, m.root.position.y);
      if (this.puff < 0 && !above) { this.puff = 0.16; crowd.onDust({ x: hunter.x, z: hunter.z }, 0.5); }
      if (away > 0.35 && free && this.clock < time) return null;
      this.phase = 'varsel';
      this.clock = 0;
      crowd.mark(hunter.x, hunter.z, wide * size, warn);
      if (!m.voice.wild) m.voice.once('knurr', 1, m.voice.output, 0.5);
    } else if (this.phase === 'varsel') {
      m.tell = 1;
      if (m.voice.wild) this.warn(warn - this.clock, 'tungt');
      if (above) this.lift = down * (1 - smooth(this.clock, warn - 0.45, warn) ** 2);
      if (this.clock < warn) return null;
      this.phase = 'opp';
      this.clock = 0;
      this.done = 1;
      crowd.slam({ x: hunter.x, z: hunter.z }, wide * size, 5);
      m.voice.once('uhyre', 1);
      if (Math.hypot(player.x - hunter.x, player.z - hunter.z) < wide * size && !this.shielded(player)) { this.lift = above ? 0.01 : down * 0.3; return 'treff'; }
    } else {
      this.lift = (above ? 0 : down * (1 - smooth(this.clock, 0, 0.22))) + (above ? -0.12 : 0.3) * Math.sin(Math.PI * smooth(this.clock, 0.1, 0.7));
      if (this.clock > 0.75 && this.runs < again) { this.runs++; this.phase = null; this.risen = this.time; return null; }
      return this.clock > 1.1 ? 'ferdig' : null;
    }
    return null;
  }

  // Etter å ha løpt blir det stående og ta seg inn igjen, og da får du tid til å slå.
  breathe(seconds) {
    this.spent = true;
    this.done = 1;
    this.clip = 'Stå';
    this.pace = 0.4;
    this.over = this.time + seconds;
    this.m.expose(seconds + 0.5); // da er brystet åpent
  }

  // Kaster seg rett fram. Hele kroppen treffer, til det er framme.
  lunge(step, far, player, last, crowd) {
    const { m, how, size } = this;
    const { hunter } = m;
    if (!this.gone) m.voice.once(how.charge ? 'hyl2' : 'sving', 0.8);
    // Det stanser rett foran ansiktet ditt i stedet for å fly tvers gjennom deg.
    const before = this.seen(player);
    const room = Math.abs(before.side) < how.wide * size && before.ahead > 0 ? Math.max(0, before.ahead - (how.stop ?? 0.5)) : Infinity;
    const go = Math.min(step, Math.max(0, far - this.gone), room);
    this.gone += step;
    if (how.charge) { this.clip = 'Løp'; this.pace = 1.7; }
    const free = go <= 0 || this.slide(Math.sin(hunter.turn) * go, Math.cos(hunter.turn) * go);
    const { ahead, side } = this.seen(player);
    if (ahead > -0.3 && ahead < Math.max(0.55 * size, (how.stop ?? 0.5) + 0.12) && Math.abs(side) < how.wide * size && !this.shielded(player)) return 'treff';
    if (how.charge && (last || (!free && !how.charge.crash)) && this.runs < (how.again ?? 0)) {
      // Den snur og stormer en gang til.
      this.runs++;
      this.gone = 0;
      this.locked = false;
      this.wind = this.time + AGAIN;
      this.clip = m.figure.actions[how.clip] ? how.clip : 'Angrep';
      this.pace = how.hits[0] / FPS / AGAIN;
      m.voice.tells(how.tell, 0.8);
      return null;
    }
    if (!free && how.charge) {
      m.voice.once('dunk', 1, undefined, 0.7);
      crowd.onDust({ x: hunter.x, z: hunter.z }, 1.2);
      this.breathe(how.charge.crash ?? 1.5); // rett i veggen
    } else if (last && how.charge) this.breathe(1.2);
    else if (last || !free) this.done = 1;
    return null;
  }
}

// Bølgen som går langs bakken når den største slår nevene ned.
export class Shock {
  constructor(scene) {
    this.scene = scene;
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uFar: { value: 0 }, uFade: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec3 vWorld; varying vec2 vAt; uniform float uFar;
        void main() {
          vAt = position.xz;
          float r = length(vAt);
          vec3 p = position + vec3(0.0, (0.03 + 0.22 * smoothstep(0.7, 0.93, r) * smoothstep(1.0, 0.95, r)) / max(uFar, 0.05), 0.0);
          vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uFade, uFar; varying vec3 vWorld; varying vec2 vAt;
        ${look.FINISH}
        void main() {
          float r = length(vAt);
          float rough = texture2D(uNoise, vWorld.xz * 0.55).r * 0.7 + texture2D(uNoise, vWorld.xz * 1.9).g * 0.5;
          float crest = smoothstep(0.62, 0.94, r) * smoothstep(1.0, 0.96, r);
          float crack = smoothstep(0.05, 0.0, abs(sin(atan(vAt.y, vAt.x) * 5.5 + rough * 4.0)) * 0.35) * smoothstep(1.0, 0.7, r) * 0.6;
          vec3 c = mix(vec3(0.34, 0.28, 0.2), vec3(0.9, 0.5, 0.2), crest * rough);
          gl_FragColor = vec4(finish(c), (crest * (0.45 + rough) + crack) * uFade);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  start(at, floor, far, speed) {
    Object.assign(this, { far, speed, now: 0.05 });
    this.mesh.position.set(at.x, floor, at.z);
    this.mesh.visible = true;
  }

  update(delta) {
    if (!this.mesh.visible) return;
    this.now += delta * this.speed;
    const { uFar, uFade } = this.mesh.material.uniforms;
    const wide = Math.min(this.far, this.now);
    uFar.value = wide;
    uFade.value = 1 - Math.max(0, (this.now - this.far) / (this.speed * 0.35));
    this.mesh.scale.setScalar(wide);
    if (uFade.value <= 0) this.mesh.visible = false;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
