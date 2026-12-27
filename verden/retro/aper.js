// De ekte apene i lobbyen som små pikselaper, og stillingene begge spillene bruker.
import { blend } from './piksler.js';

// Åtte farger hver: kant, pels, lys pels, skygge, hud, kinn, klær og kant på klærne. Navnene er de samme som i monstre/valgt.js.
export const LOOKS = {
  blaa: { colours: ['#0c1630', '#2f8fd8', '#6cc7f0', '#1c5a9c', '#f6d9b4', '#dba07c', '#e23b3b', '#8a1f3c'], hat: 'tuft' },
  r3: { colours: ['#0c1630', '#2a7cd0', '#58b0ee', '#174f96', '#f6d9b4', '#dba07c', '#ffcf3a', '#c98a1c'], hat: 'tuft' },
  r4: { colours: ['#0c1630', '#2673c4', '#4fa6e6', '#15478a', '#f6d9b4', '#dba07c', '#4fb04a', '#2b7a45'], hat: 'tuft' },
  anime: { colours: ['#0c1630', '#3498e4', '#7ad4f8', '#1a5cae', '#fbe0be', '#e8a68a', '#ff7ab0', '#b84078'], hat: 'tuft', big: 1.1 },
  baby: { colours: ['#120c0c', '#54423c', '#7c665c', '#382a28', '#d8a87c', '#a8745a', '#4fb04a', '#2b7a45'], hat: '', big: 1.12 },
  loeve: { colours: ['#2a1008', '#e87a1c', '#ffa53c', '#a84a10', '#f6dcb8', '#dba07c', '#ffc440', '#d8841c'], hat: 'mane' },
  natt: { colours: ['#080c20', '#24489c', '#4a74cc', '#142a68', '#e8ccb4', '#c08c78', '#ffcf3a', '#c98a1c'], hat: 'tuft' },
  stjerne: { colours: ['#140c30', '#6a4cd0', '#a48cf4', '#42289c', '#f6d9c4', '#d89c94', '#ff8ad0', '#b04c98'], hat: 'tuft' },
  gibbon: { colours: ['#1c2230', '#a4b2c4', '#e4ecf6', '#6c7a90', '#8a7478', '#5c4a54', '#ff7ab0', '#b84078'], hat: 'tuft' },
  orang: { colours: ['#2a1008', '#e0601c', '#ff9438', '#a03c0c', '#d8a084', '#9c6450', '#4fb04a', '#2b7a45'], hat: '', big: 1.08 },
  brole: { colours: ['#200808', '#8c2a20', '#e8a43c', '#581410', '#b08078', '#7c5450', '#b06bff', '#6c3cac'], hat: 'tuft' },
  tamarin: { colours: ['#1c1010', '#b07850', '#fff8ec', '#7c4c30', '#c4a8a8', '#7c6474', '#ff9a2e', '#c06c14'], hat: 'tuft', big: 1.12 },
  mandrill: { colours: ['#141a08', '#6c7434', '#d8c450', '#444c1c', '#5c8ce8', '#d83028', '#ff4a30', '#a82818'], hat: 'tuft' },
  saki: { colours: ['#0c0a18', '#3c3658', '#8474c0', '#221e38', '#fff0d0', '#c8a890', '#ffe14a', '#c0a020'], hat: 'mane' },
};
export const lookOf = (ape) => LOOKS[ape] ?? LOOKS.blaa;

// Alle stillingene er for en ape som ser mot høyre. Se drawApe i piksler.js for hva punktene er.
export const STAND = { hip: [0, 15], chest: [1.5, 27], head: [3.5, 39], handF: [10, 20], handB: [7, 17], footF: [5, 1], footB: [-6, 1] };
const JUMP = { hip: [0, 18], chest: [2, 29], head: [4, 41], handF: [11, 36], handB: [-4, 38], footF: [6, 9], footB: [-5, 5] };
const SIT = { hip: [0, 8], chest: [1, 20], head: [3, 32], handF: [9, 9], handB: [7, 9], footF: [10, 1], footB: [8, 1] };

const shift = (p, by) => { const out = { ...p }; for (const [k, [x, y]] of Object.entries(by)) out[k] = [p[k][0] + x, p[k][1] + y]; return out; };

// Puster og gynger litt i knærne.
export function idle(t, from = STAND) {
  const s = Math.sin(t * 5);
  return shift({ ...from, tail: s * 1.5 }, { hip: [0, s * 0.5], chest: [0, s], head: [0, s * 1.2], handF: [0, s], handB: [0, -s] });
}

// Løper. t er hvor langt den har løpt, og way er -1 når den går baklengs.
export function run(t, way = 1) {
  const a = t * way;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const lift = (v) => Math.max(0, v) * 6;
  return { hip: [0, 14.5 + Math.abs(c)], chest: [2.5 * way + 1, 26 + Math.abs(c)], head: [4.5 * way + 1, 38 + Math.abs(c)], handF: [7 - 8 * s, 19 + 2 * c], handB: [5 + 8 * s, 19 - 2 * c], footF: [1 + 9 * s, 1 + lift(c)], footB: [-1 - 9 * s, 1 + lift(-c)], tail: 2 * s };
}

export const leap = (up) => blend(JUMP, shift(JUMP, { footF: [-2, -5], footB: [1, -2], handF: [2, 4], handB: [-3, 3] }), up > 0 ? 0 : 1);

export function cheer(t) {
  const s = Math.abs(Math.sin(t * 9));
  return { ...shift(STAND, { hip: [0, s * 5], chest: [-1, s * 5], head: [-1, s * 5] }), handF: [9, 46 + s * 6], handB: [-6, 46 + s * 6], footF: [5, 1 + s * 4], footB: [-5, 1 + s * 4], face: 'glad', tail: s * 3 };
}

export const sulk = (t) => ({ ...SIT, head: [5, 29 + 0.5 * Math.sin(t * 3)], face: 'out', tail: -1 });
