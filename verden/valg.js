// Det du kan stille på når du går inn i en portal i lobbyen: tid, liv, runder og hvor mange dere er. Banen i Gun Ape PvP ligger i duellbaner.js,
// figuren i figurer.js og vanskelighetsgraden i nivaa.js.
//
// lett.js og modusene spør her med pick(). Det vanlige står som usual, og endres her. Fila henter ingenting fra resten av spillet.
const STORE = 'chimps.valg';

const minutes = (s) => (s < 60 ? `${s} SEC` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} MIN`);
const time = (usual, ...of) => ({ key: 'time', name: 'TIME', of, usual, say: minutes });
// idle svarer med hvorfor valget ikke betyr noe akkurat nå, eller ingenting.
// level er sant når vanskelighetsgraden også bestemmer hvor mange liv du begynner med.
const lives = (usual, ...of) => ({ key: 'lives', name: 'LIVES', of, usual, level: true });
const count = (key, name, usual, ...of) => ({ key, name, of, usual });

export const OPTIONS = {
  gladiator: [lives(3, 1, 3, 5, 9)],
  duell: [time(240, 120, 240, 480), { key: 'lives', name: 'LIVES', of: [0, 1, 3, 5, 9], usual: 0, say: (v) => (v ? String(v) : 'NO LIMIT') },
    { key: 'teams', name: 'TEAMS', of: [0, 2, 3, 4], usual: 0, say: (v) => (v ? `${v} VS ${v}` : 'OFF') },
    { key: 'play', name: 'TEAM GAME', of: ['bonks', 'bomb'], usual: 'bonks', say: (v) => ({ bonks: 'BONKS', bomb: 'BOMB' })[v], idle: () => (pick('duell', 'teams') ? '' : 'ONLY FOR TEAMS') },
    { ...count('apes', 'OTHER APES', 3, 1, 2, 3), idle: () => (pick('duell', 'teams') ? 'APES FILL THE TEAMS' : '') }],
  // Lista går etter hvor mange bølger du klarer, så flere bølger er bare en lengre vei. Derfor er de aside.
  overlev: [lives(5, 3, 5, 8), { key: 'waves', aside: true, name: 'WAVES', of: [5, 10, 15, 0], usual: 5, say: (v) => (v ? String(v) : 'NO END') }],
  kokos: [{ key: 'play', aside: true, name: 'PLAY', of: ['cup', 'throw', 'range'], usual: 'cup', say: (v) => ({ throw: 'COCONUTS', cup: 'CHAMPIONSHIP', range: 'GUN RANGE' })[v] }, time(60, 30, 60, 120), count('apes', 'OTHER APES', 3, 1, 2, 3)],
  ting: [lives(3, 1, 3, 5)],
  monsteret: [{ key: 'play', aside: true, name: 'PLAY', of: ['hide', 'escape'], usual: 'hide', say: (v) => ({ hide: 'HIDE', escape: 'ESCAPE' })[v] }, count('rounds', 'ROUNDS', 4, 2, 4, 6)],
  uendelig: [time(100, 60, 100, 180), lives(3, 1, 3, 5, 9)],
  // Den første runden er lik uansett, og det er den som teller på topplista. Derfor er dette aside.
  bossjakt: [lives(5, 1, 3, 5, 9), { key: 'rounds', aside: true, name: 'ROUNDS', of: ['one', 'two', 'three', 'endless'], usual: 'one', say: (v) => ({ one: '1', two: '2', three: '3', endless: 'TILL WE DIE' })[v] }],
  // Portalen til Boss rush og Gladiator: hvilken av dem du valgte sist, se plantegning.js. Den sier ingenting om reglene.
  arena: [{ key: 'game', aside: true, name: 'GAME', of: ['gladiator', 'bossjakt'], usual: 'gladiator' }],
  sandbox: [
    { key: 'rules', name: 'RULES', of: ['play', 'bonks'], usual: 'play', say: (v) => ({ play: 'JUST PLAY', bonks: 'BONKS' })[v] }, count('apes', 'OTHER APES', 2, 0, 1, 2, 3),
    { key: 'monsters', name: 'MONSTERS', of: ['friendly', 'hungry', 'deadly'], usual: 'friendly', say: (v) => v.toUpperCase() },
    { key: 'gravity', name: 'GRAVITY', of: ['earth', 'moon'], usual: 'earth', say: (v) => ({ earth: 'EARTH', moon: 'MOON' })[v] },
    { key: 'ammo', name: 'AMMO', of: ['normal', 'endless'], usual: 'normal', say: (v) => ({ normal: 'RUNS OUT', endless: 'UNLIMITED' })[v] },
  ],
};

const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til siden lukkes */ } };
let mine = read();
let shared = null; // det en venn har valgt for runden dere er i, se lagferd.js

const optionOf = (mode, key) => OPTIONS[mode]?.find((o) => o.key === key);

// Runden dere er i sammen. Da gjelder valgene til den som startet den, uten at de lagres hos de andre. Uten mode er det dine egne igjen.
export function share(mode, picks) { shared = mode ? { mode, picks } : null; }

// Alt du har valgt for en modus, slik det sendes til vennene.
export const picksOf = (mode) => Object.fromEntries((OPTIONS[mode] ?? []).map((o) => [o.key, own(mode, o.key)]).filter(([, v]) => v !== undefined));

// Det du har valgt selv, eller ingenting.
export function own(mode, key) {
  const got = (shared?.mode === mode ? shared.picks : mine[mode])?.[key];
  return optionOf(mode, key)?.of.includes(got) ? got : undefined;
}

// Tallet som gjelder.
export const pick = (mode, key) => own(mode, key) ?? optionOf(mode, key).usual;

// Livene du begynner med. Har du ikke valgt selv, er det livesOf i nivaa.js som gjør det vanlige tallet om til graden.
export const livesIn = (mode, livesOf) => own(mode, 'lives') ?? livesOf(optionOf(mode, 'lives').usual);

// Uten value er det som vanlig igjen.
export function put(mode, key, value) {
  const { [key]: gone, ...rest } = mine[mode] ?? {};
  mine = { ...mine, [mode]: value === undefined ? rest : { ...rest, [key]: value } };
  save();
}

// Teller runden på topplista? Ikke når du har endret noe selv, for da kan ikke poengene sammenlignes. bossjakt15 er rekorden i bossjakt.
// aside er et valg som ikke gjør runden lettere eller vanskeligere. Skytebanen har ingen poeng, så den spør aldri.
export function counts(mode) {
  const name = mode.replace(/\d+$/, '');
  return (OPTIONS[name] ?? []).every((o) => o.aside || own(name, o.key) === undefined);
}
