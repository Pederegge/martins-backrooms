// Pratingen slås på her, på forsiden. Mikrofonen må få lov før man går inn i VR.
// De over 13 gjør det selv. For yngre må en voksen si ja, se alder.js. Den samme bryteren er i menyene i spillet, se talevalg.js.
import { bornIn, byPost, friendsOpen, isTeen, mayMeet, mayTalk, parentSays, settled, switchOpen } from './alder.js';
import { askParent, byMail, parentState, takeBack } from './forelder.js';
import { strangersTalk, roomsOpen } from './rom.js';
import { askMicrophone, voiceWorks } from './tale.js';

const SIGN = 'A microphone sign shows when the microphone is on. Hold the left stick in to turn it off.';
const RULES = ['Only friends in the same room can hear you. You choose who gets the code.', 'Voices are never recorded or saved.', SIGN, 'You can mute anyone from the pause menu.'];
const OPEN_RULES = [
  'Some people lie about their age. Never tell your name, age, school or other accounts, and leave if someone asks.',
  'Your squad can hear you everywhere. In open places, players you do not know can hear you when they are near you.',
  'In open places, the last minute of your voice is held in memory. It is saved only if someone reports you, and deleted after 30 days.',
  SIGN,
  'You can mute, block or report anyone from the pause menu.',
];

const LOST = 'No contact. Try again.';
const ALLOW = 'allow the microphone';

const make = (tag, words, more = {}) => Object.assign(document.createElement(tag), { textContent: words, ...more });

// Knappen og panelet under den.
function fold(button, panel) {
  return {
    close() { panel.hidden = true; button.ariaExpanded = 'false'; },
    open(title, ...parts) {
      panel.replaceChildren(make('h2', title), ...parts);
      panel.dataset.of = button.id;
      panel.hidden = false;
      button.ariaExpanded = 'true';
      panel.querySelector('input')?.focus();
    },
    get mine() { return !panel.hidden && panel.dataset.of === button.id; },
  };
}

const list = (rules) => { const all = make('ul', ''); all.append(...rules.map((r) => make('li', r))); return all; };

// Et felt med et tall. done får tallet, og svarer med det som skal stå under, eller ingenting når det er i orden.
function question(words, name, action, done, close) {
  const answer = make('input', '', { type: 'text', inputMode: 'numeric', autocomplete: 'off', ariaLabel: name });
  const told = make('p', '');
  told.setAttribute('role', 'status');
  const yes = make('button', action, { type: 'submit' });
  const form = make('form', '');
  form.append(make('p', words), answer, yes, make('button', 'Cancel', { type: 'button', onclick: close }), told);
  form.onsubmit = async (e) => {
    e.preventDefault();
    yes.disabled = true;
    told.textContent = (await done(Number(answer.value))) ?? '';
    yes.disabled = false;
  };
  return form;
}

// Et gangestykke, så det er en voksen som svarer.
function grownUp(action, done, close) {
  const [a, b] = [6 + Math.floor(Math.random() * 4), 12 + Math.floor(Math.random() * 7)];
  return question(`For grown-ups: what is ${a} × ${b}?`, `What is ${a} times ${b}?`, action, (n) => (n === a * b ? done() : 'Not quite. Ask a grown-up to help.'), close);
}

// Med vennene dine i rom med kode, og med dem du ikke kjenner når de åpne stedene er åpne for deg. Da må jaet gjelde begge deler. Er du yngre enn 13, må en voksen si ja. Familien svarer på et gangestykke. Hos andre må vi vite at det er en forelder, se forelder.js.
export function voiceSwitch(button, panel) {
  if (!roomsOpen() || !voiceWorks()) return;
  const page = fold(button, panel);
  const TITLE = 'Voice chat';
  const both = () => strangersTalk() && (isTeen() || byMail); // gjelder det fremmede også?
  const rules = () => list(both() ? OPEN_RULES : RULES);
  const allowed = () => (both() ? mayMeet() : mayTalk());
  // Valget kan være med fra en annen adresse, og da har nettleseren ikke fått lov til å bruke mikrofonen her.
  let asks = false;
  const draw = () => {
    const on = settled() && friendsOpen();
    button.textContent = `${TITLE}: ${on ? asks ? ALLOW : 'on' : 'off'}`;
    button.ariaPressed = String(on && !asks);
  };
  const look = async () => {
    try { asks = (await navigator.permissions.query({ name: 'microphone' })).state !== 'granted'; } catch { asks = false; }
    draw();
  };
  const turnOn = async () => {
    const wrong = await askMicrophone();
    if (wrong) return wrong;
    asks = false;
    switchOpen(true);
    draw();
    page.close();
    return '';
  };
  const show = () => {
    if (!settled()) page.open(TITLE, question('What year were you born? We do not save the year.', 'What year were you born?', 'Next', (year) => { if (!bornIn(year)) return 'Try again.'; switchOpen(false); draw(); show(); return ''; }, page.close));
    else if (allowed()) {
      const told = make('p', '');
      told.setAttribute('role', 'status');
      const back = make('button', 'Take back permission', { type: 'button', onclick: async () => { if (await takeBack()) { draw(); page.close(); } else told.textContent = LOST; } });
      page.open(TITLE, rules(), make('button', 'Turn on', { type: 'button', onclick: async () => { told.textContent = await turnOn(); } }), ...(byPost() ? [back] : []), told);
    } else if (byMail) parent();
    else page.open(TITLE, rules(), grownUp('Allow', () => { parentSays('venner'); return turnOn(); }, page.close));
  };
  // Forelderen får en e-post, bekrefter at den er voksen, og svarer på vår egen side.
  const parent = async (told = '') => {
    page.open(TITLE, make('p', 'One moment.'));
    const state = await parentState();
    if (!page.mine) return;
    if (state === 'ja' || (state === 'venner' && !strangersTalk())) { show(); return; }
    const words = make('p', told, { role: 'status' });
    const cancel = make('button', 'Close', { type: 'button', onclick: page.close });
    if (state === 'borte') page.open(TITLE, make('p', LOST), cancel);
    else if (state === 'stengt') page.open(TITLE, make('p', 'Voice chat is for players who are 13 or older. You can still play with friends without it.'));
    else if (state === 'nei' || state === 'venner') page.open(TITLE, mailTo(), words);
    else page.open(TITLE, make('p', state === 'voksen' ? 'Your grown-up is confirmed, but has not said yes yet. The question comes right after the check.' : 'We sent an email. Your grown-up opens it, shows that they are an adult, and answers. It can take some time.'), make('button', 'Check again', { type: 'button', onclick: () => parent('No answer yet.') }), make('button', 'Send a new email', { type: 'button', onclick: () => page.open(TITLE, mailTo()) }), cancel, words);
  };
  const mailTo = () => {
    const mail = make('input', '', { type: 'email', required: true, autocomplete: 'off', ariaLabel: 'Email address of a parent or guardian' });
    const told = make('p', '', { role: 'status' });
    const send = make('button', 'Send', { type: 'submit' });
    const form = make('form', '');
    form.append(make('p', 'You are under 13, so a parent or guardian must say yes first. Type their email address. Kids Web Services sends the email and checks that they are an adult. We do not save the address.'), mail, send, make('button', 'Cancel', { type: 'button', onclick: page.close }), told);
    form.onsubmit = async (e) => {
      e.preventDefault();
      send.disabled = true;
      const { feil, stand } = await askParent(mail.value.trim());
      send.disabled = false;
      if (stand === 'venter') parent();
      else told.textContent = { adresse: 'Check the address.', mange: 'Too many tries. Wait until tomorrow.', sendt: 'The email was not sent. Try again later.' }[feil] ?? LOST;
    };
    return form;
  };
  button.addEventListener('click', () => {
    if (page.mine) { page.close(); return; }
    if (settled() && friendsOpen() && asks) { turnOn().then((wrong) => { if (wrong) page.open(TITLE, make('p', wrong)); }); return; }
    if (!settled() || !friendsOpen()) { show(); return; }
    // Slår den voksne den av for en som er yngre, må en voksen si ja på nytt. Har tjenesten jaet, tas det tilbake med en egen knapp.
    if (isTeen() || byPost()) switchOpen(false); else parentSays(false);
    page.close();
    draw();
  });
  button.hidden = false;
  look();
}
