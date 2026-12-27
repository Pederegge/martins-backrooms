// Det du kan stille på når du går inn i en portal i lobbyen: tid, liv, runder og hvor mange dere er. Banen i Gun Ape PvP ligger i duellbaner.js,
// figuren i figurer.js og vanskelighetsgraden i nivaa.js.
//
// lett.js og modusene spør her med pick(). Det vanlige står som usual, og endres her. Fila henter ingenting fra resten av spillet.
const STORE = 'chimps.valg';

const minutes = (s) => (s < 60 ? `${s} SEC` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} MIN`);
const time = (usual, ...of) => ({ key: 'time', name: 'TIME', of, usual, say: minutes });
// level er sant når vanskelighetsgraden også bestemmer hvor mange liv du begynner med.
const lives = (usual, ...of) => ({ key: 'lives', name: 'LIVES', of, usual, level: true });
const count = (key, name, usual, ...of) => ({ key, name, of, usual });

export const OPTIONS = {
  gladiator: [lives(3, 1, 3, 5, 9)],
  duell: [time(240, 120, 240, 480), count('apes', 'OTHER APES', 3, 1, 2, 3)],
  overlev: [lives(5, 3, 5, 8)],
  kokos: [{ key: 'play', name: 'PLAY', of: ['throw', 'range'], usual: 'throw', say: (v) => ({ throw: 'COCONUTS', range: 'GUN RANGE' })[v] }, time(60, 30, 60, 120), count('apes', 'OTHER APES', 3, 1, 2, 3)],
  ting: [lives(3, 1, 3, 5)],
  monsteret: [count('rounds', 'ROUNDS', 4, 2, 4, 6)],
  uendelig: [time(100, 60, 100, 180), lives(3, 1, 3, 5, 9)],
  bossjakt: [lives(5, 1, 3, 5, 9)],
  sandbox: [
    { key: 'rules', name: 'RULES', of: ['play', 'bonks'], usual: 'play', say: (v) => ({ play: 'JUST PLAY', bonks: 'BONKS' })[v] }, count('apes', 'OTHER APES', 2, 0, 1, 2, 3),
    { key: 'gravity', name: 'GRAVITY', of: ['earth', 'moon'], usual: 'earth', say: (v) => ({ earth: 'EARTH', moon: 'MOON' })[v] },
  ],
};

const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til siden lukkes */ } };
let mine = read();
let company = false;

const optionOf = (mode, key) => OPTIONS[mode]?.find((o) => o.key === key);

// Er dere flere i rommet, gjelder de vanlige reglene. Ellers ville dere spilt med hver deres tid og liv.
export function together(on) { company = on; }
export const inCompany = () => company;

// Det du har valgt selv, eller ingenting.
export function own(mode, key) {
  const got = mine[mode]?.[key];
  return !company && optionOf(mode, key)?.of.includes(got) ? got : undefined;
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
export function counts(mode) {
  const name = mode.replace(/\d+$/, '');
  return (OPTIONS[name] ?? []).every((o) => own(name, o.key) === undefined);
}
