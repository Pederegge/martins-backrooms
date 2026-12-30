// Godkjenningene på forsiden: spørsmålet om å hjelpe oss, og rullgardinene med resten. Ordene står i samtykke.js.
import { ASK, countingOpen, helps, MORE, setHelp } from './samtykke.js';
import { grownUpSum } from './voksen.js';

export const make = (tag, words = '', more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), { textContent: words, ...more }); e.append(...inside); return e; };

// Rullgardinene man kan åpne for å lese mer.
export const reading = () => make('div', '', { className: 'read' }, ...MORE.map(({ name, words, link }) => make('details', '', {}, make('summary', name), make('ul', '', {}, ...words.map((w) => make('li', w)), ...(link ? [make('li', '', {}, make('a', 'Read all of it', { href: link, target: '_blank', rel: 'noopener' }))] : [])))));

export const question = () => make('div', '', { className: 'helpus' }, make('h3', ASK.title), make('p', ASK.text));

// Gangestykket før et ja. show legger det på siden, og done kjøres rett i trykket når svaret er riktig.
export function grownUp(show, done, told = '') {
  const { a, b, right, answers } = grownUpSum();
  show(make('p', `Grown-ups: to say yes, choose the answer to ${a} × ${b}.`),
    make('div', '', { className: 'sum' }, ...answers.map((n) => make('button', String(n), { type: 'button', onclick: () => (n === right ? done() : grownUp(show, done, ASK.wrong)) }))),
    make('p', told, { role: 'status' }));
}

// Knappen der man ombestemmer seg. Å slå av er ett trykk.
export function helpSwitch(button, panel, title) {
  if (!countingOpen()) return;
  const draw = () => { button.textContent = `Help the game: ${helps() ? 'on' : 'off'}`; button.ariaPressed = String(helps()); };
  const close = () => { panel.hidden = true; button.ariaExpanded = 'false'; };
  const choose = (yes) => { setHelp(yes); close(); draw(); };
  const later = () => make('button', 'Close', { type: 'button', onclick: close });
  const open = () => {
    const yes = make('button', 'Turn on', { type: 'button', onclick: () => grownUp((...parts) => panel.replaceChildren(question(), ...parts, later()), () => choose(true)) });
    const no = make('button', 'Turn off', { type: 'button', onclick: () => choose(false) });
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
