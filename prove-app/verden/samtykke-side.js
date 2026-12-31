// Godkjenningene på forsiden: spørsmålet om å hjelpe oss, og rullgardinene med resten. Ordene står i samtykke.js.
import { ASK, countingOpen, helps, MORE, setHelp } from './samtykke.js';
import { grownUpSum } from './voksen.js';

export const make = (tag, words = '', more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), { textContent: words, ...more }); e.append(...inside); return e; };

// Logoen og apene ved siden av skiltet, se landsbyen.css.
const picture = (name, alt = '') => make('img', '', { src: new URL(`./bilder/side-${name}.webp`, import.meta.url).href, alt });
export function scene() {
  const logo = Object.assign(picture('logo', 'APEduction'), { className: 'logo', width: 720, height: 809 });
  return make('div', '', { className: 'scene' }, logo, make('div', '', { className: 'cast' }, ...['bo', 'kiki', 'pip', 'ace'].map((name) => picture(name))));
}

const SIGNS = [ // foran hver rullgardin, i samme rekkefølge som MORE
  '<path d="M16 27S5 20 5 12a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8-11 15-11 15z"/>',
  '<path d="M8 4h13l4 4v20H8zM12 12h9M12 17h9M12 22h6"/>',
  '<path d="M7 14h18v13H7zM11 14v-4a5 5 0 0 1 10 0v4M16 19v3"/>',
  '<path d="M6 27V17M13 27V8M20 27v-7M27 27V12"/>',
];
function heading(name, i) {
  const e = make('summary', name);
  e.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 32 32" aria-hidden="true">${SIGNS[i] ?? ''}</svg>`);
  return e;
}

// Rullgardinene man kan åpne for å lese mer.
export const reading = () => make('div', '', { className: 'read' }, ...MORE.map(({ name, words, link }, i) => make('details', '', {}, heading(name, i), make('ul', '', {}, ...words.map((w) => make('li', w)), ...(link ? [make('li', '', {}, make('a', 'Read all of it', { href: link, target: '_blank', rel: 'noopener' }))] : [])))));

export const question = () => make('div', '', { className: 'helpus' }, make('h3', ASK.title), make('p', ASK.text));

// Gangestykket før et ja. show legger det på siden, og done kjøres rett i trykket når svaret er riktig.
export function grownUp(show, done, told = '') {
  const { a, b, right, answers } = grownUpSum();
  show(make('p', `Grown-ups: to say yes, choose the answer to ${a} × ${b}.`),
    make('div', '', { className: 'sum' }, ...answers.map((n) => make('button', String(n), { type: 'button', className: 'quiet', onclick: () => (n === right ? done() : grownUp(show, done, ASK.wrong)) }))),
    make('p', told, { role: 'status' }));
}

// Knappen der man ombestemmer seg. Å slå av er ett trykk.
export function helpSwitch(button, panel, title) {
  if (!countingOpen()) return;
  const draw = () => { button.textContent = `Help the game: ${helps() ? 'on' : 'off'}`; button.ariaPressed = String(helps()); };
  const close = () => { panel.hidden = true; button.ariaExpanded = 'false'; };
  const choose = (yes) => { setHelp(yes); close(); draw(); };
  const later = () => make('button', 'Close', { type: 'button', className: 'quiet', onclick: close });
  const open = () => {
    const yes = make('button', 'Turn on', { type: 'button', className: 'quiet', onclick: () => grownUp((...parts) => panel.replaceChildren(question(), ...parts, later()), () => choose(true)) });
    const no = make('button', 'Turn off', { type: 'button', className: 'quiet', onclick: () => choose(false) });
    panel.replaceChildren(question(), helps() ? no : yes, later(), reading());
    panel.hidden = false;
    button.ariaExpanded = 'true';
  };
  button.addEventListener('click', () => { if (panel.hidden) open(); else close(); });
  button.hidden = title.hidden = false;
  addEventListener('focus', draw); // den kan være endret inne i spillet
  document.addEventListener('visibilitychange', draw);
  draw();
}
