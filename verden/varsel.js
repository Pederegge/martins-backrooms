// Melding til oss når noe går galt hos andre, eller når de sier hva de synes om et sted. Hva den inneholder, står i feilord.js, og alt om det i tjeneste/LESMEG.md.
// Ingen navn, konto, stemme eller nummer som viser hvem det er, og ingenting spilleren skriver. En melding sendes når noen trykker på knappen.
// Har en voksen sagt ja på forsiden, sender spillet også feilene det merker selv.
// Peder sa ja 28.12.2026. verden/parents.html og personvernsiden sier hva som sendes. Endrer du hva det er, må de endres først. Med ON som false er alt av, og knappene er borte.
import { checked, clean, FAULT, machineOf, OPINIONS, REASONS, WISHES } from './feilord.js';
import { countingOpen, helps, refuses } from './samtykke.js';
import { TESTING } from './tester.js';
import { version } from './utgave.js';
import { grownUpSum } from './voksen.js';

const ON = globalThis.APE_REPORT ?? true; // globalThis er bare for prøvene
const SERVER = globalThis.APE_SERVER ?? 'https://ape-toppliste.apeduction.workers.dev';
const YES = 'chimps.varsel';   // «ja» når en voksen har sagt ja til at spillet melder fra selv
const MOST = 5;                // så mange feil meldes selv til siden lukkes
const PATIENCE = 8000;         // millisekunder før vi gir opp et svar
const PRACTICE = /\/(ny-spiller|prove|test|reserve|trygg)\//;

export const reportingOpen = () => ON && !TESTING && !PRACTICE.test(location.pathname);

// Den som har bedt nettleseren om å slippe, får aldri noe sendt av seg selv. Knappen virker likevel.
const byItself = () => { if (helps()) return true; try { return localStorage.getItem(YES) === 'ja'; } catch { return false; } };

let last = '';                 // den siste feilen spillet merket
const told = new Set();
let game = null;

// Kartet du er i. Rom noen har laget selv, har ikke noe navn som sendes.
const place = () => (!game?.running ? 'front-page' : (game.quest?.bane ?? game.bane)?.key || 'own-room');
const message = (what, text, where = place()) => checked({ version: version(), place: where, machine: machineOf(navigator.userAgent), vr: Boolean(game?.inVR), what, text });

async function post(m) {
  const answer = await fetch(`${SERVER}/feil`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(PATIENCE) });
  if (!answer.ok) throw new Error(answer.status);
}

// Svarer med om den kom fram. Spillet merker ingenting om den ikke gjør det.
export const report = (what, where) => post(message(what, last, where)).then(() => true, () => false);

// Etter en modus eller hele historien spør vi én gang om hva du syntes, se regnskap.js. Hvem som er spurt, huskes bare til siden lukkes.
const asked = new Set();
export function asks(where) {
  if (!reportingOpen() || asked.has(where)) return false;
  asked.add(where);
  return true;
}

function noticed(error) {
  const text = clean(`${error?.message ?? error} ${String(error?.stack ?? '').match(/[\w.-]+\.js(?:\?[^\s:)]*)?:\d+/)?.[0].replace(/\?[^:]*/, '') ?? ''}`);
  if (!text) return;
  last = text;
  if (!byItself() || refuses() || told.has(text) || told.size >= MOST) return;
  told.add(text);
  post(message(FAULT, text)).catch(() => {});
}

// Hører etter feil. Kalles én gang.
export function listen(theGame) {
  if (!reportingOpen()) return;
  game = theGame;
  addEventListener('error', (e) => noticed(e.error ?? e.message ?? 'a file did not load'));
  addEventListener('unhandledrejection', (e) => noticed(e.reason));
  const { error } = console;
  console.error = (...what) => { error.apply(console, what); noticed(what.find((w) => w instanceof Error) ?? what.join(' ')); };
}

// Knappene i pausemenyen.
export const reasonRows = (sent) => Object.entries(REASONS).map(([what, name]) => ({ name: name.toUpperCase(), about: '', stay: true, run: () => { sent('Sending …'); report(what).then((ok) => sent(ok ? 'Sent. Thank you!' : 'That did not send. Try again later.')); } }));

// Først hva du synes om stedet, så hva som burde vært annerledes. next kalles når det første er valgt.
export const opinionRows = (next) => Object.entries(OPINIONS).map(([what, name]) => ({ name: name.toUpperCase(), about: '', stay: true, run: () => { asked.add(place()); next(report(what)); } }));
export const wishRows = (sent) => Object.entries(WISHES).map(([what, name]) => ({ name: name.toUpperCase(), about: '', stay: true, run: () => sent(report(what)) }));

const make = (tag, words, more = {}) => Object.assign(document.createElement(tag), { textContent: words, ...more });

// Knappen på forsiden.
export function reportButton(button, panel) {
  if (!reportingOpen()) return;
  const close = () => { panel.hidden = true; button.ariaExpanded = 'false'; };
  const draw = (words = '') => {
    const status = make('p', words);
    status.setAttribute('role', 'status');
    const row = make('div', '');
    row.append(...Object.entries(REASONS).map(([what, name]) => make('button', name, { type: 'button', onclick: async () => { status.textContent = 'Sending …'; status.textContent = await report(what) ? 'Sent. Thank you!' : 'That did not send. Check the wifi and try again.'; } })));
    const m = message('annet', last);
    const self = make('button', `Send errors by itself: ${byItself() ? 'on' : 'off'}`, { type: 'button', onclick: () => (byItself() ? choose(false) : ask()) });
    panel.replaceChildren(make('h2', 'What happened?'), row, status,
      make('p', `We get your choice and this: version ${m.version || 'unknown'}, place ${m.place}, machine ${m.machine}${m.text ? `, last error: ${m.text}` : ''}. No name and nothing about who you are. We keep it for 90 days.`),
      ...(countingOpen() ? [] : [self]), make('button', 'Close', { type: 'button', onclick: close }));
    panel.hidden = false;
    button.ariaExpanded = 'true';
  };
  const choose = (yes) => {
    try { yes ? localStorage.setItem(YES, 'ja') : localStorage.removeItem(YES); } catch { /* da er den av */ }
    draw();
  };
  const ask = (words = '') => {
    const { a, b, right, answers } = grownUpSum();
    const status = make('p', words);
    status.setAttribute('role', 'status');
    const row = make('div', '');
    row.append(...answers.map((n) => make('button', String(n), { type: 'button', onclick: () => (n === right ? choose(true) : ask('Not quite. Ask a grown-up to help.')) })), make('button', 'No thanks', { type: 'button', onclick: () => draw() }));
    panel.replaceChildren(make('h2', 'Can the game tell us when it breaks?'), make('p', 'It sends the version, the place in the game, the kind of machine and the error. No name and nothing about who you are. You can turn it off here at any time.'), make('p', `Grown-ups: to say yes, choose the answer to ${a} × ${b}.`), row, status);
  };
  button.addEventListener('click', () => { if (panel.hidden) draw(); else close(); });
  button.hidden = false;
}
