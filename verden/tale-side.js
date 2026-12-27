// Pratingen slås på her, på forsiden. Mikrofonen må få lov før man går inn i VR.
// Med venner er det alltid en voksen som slår den på. Med fremmede kan de over 13 gjøre det selv, se alder.js.
import { bornIn, byPost, isTeen, mayMeet, parentSays, settled, switchOpen, talksOpen } from './alder.js';
import { askParent, byMail, parentState, takeBack } from './forelder.js';
import { joined } from './nett.js';
import { letTalk, mayTalk, microphone, voiceOpen, voiceWorks } from './tale.js';
import { lobbyOpen, roomsOpen } from './rom.js';

const SIGN = 'A microphone sign shows when the microphone is on. Press the left stick to turn it off.';
const RULES = ['Only friends in the same room can hear each other. You choose who gets the code.', 'Voices are never recorded or saved.', SIGN, 'Anyone can mute a friend on the room board.'];
const OPEN_RULES = [
  'Your squad can hear you everywhere. In open places, players you do not know can hear you when they are near you.',
  'In open places, the last minute of your voice is held in memory. It is saved only if someone reports you, and deleted after 30 days.',
  SIGN,
  'You can mute, block or report anyone from the pause menu.',
];

const NEEDS = 'Voice chat needs an account. Make one on the score board in the lobby first.';
const LOST = 'No contact. Try again.';
const BLOCKED = 'The browser did not allow the microphone.';

const make = (tag, words, more = {}) => Object.assign(document.createElement(tag), { textContent: words, ...more });

// Ber om mikrofonen, så den er klar når man er inne i VR.
const tryMicrophone = async () => (await microphone()).getTracks().forEach((t) => t.stop());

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

// Med venner.
export function voiceSwitch(button, panel) {
  if (!voiceOpen() || !roomsOpen() || !voiceWorks()) return;
  const page = fold(button, panel);
  const draw = () => {
    button.textContent = `Voice chat: ${mayTalk() ? 'on' : 'off'}`;
    button.ariaPressed = String(mayTalk());
  };
  const allow = async () => {
    let saved;
    try { await tryMicrophone(); saved = await letTalk(true); } catch { return BLOCKED; }
    draw();
    if (!saved) return saved === false ? NEEDS : LOST;
    page.close();
    return '';
  };
  button.addEventListener('click', () => {
    if (page.mine) { page.close(); return; }
    // Uten konto er det ingen å lagre jaet på.
    if (!mayTalk()) { page.open(`Voice chat`, list(RULES), joined() ? grownUp('Allow voice chat', allow, page.close) : make('p', NEEDS)); return; }
    letTalk(false).then(draw);
    draw();
  });
  button.hidden = false;
  draw();
}

// Med laget ditt, og med dem du ikke kjenner. Er du yngre enn 13, må en voksen si ja. Familien svarer på et gangestykke. Hos andre må vi vite at det er en forelder, se forelder.js.
export function meetSwitch(button, panel) {
  if (!lobbyOpen() || !voiceWorks()) return;
  const page = fold(button, panel);
  const TITLE = 'Voice chat';
  const draw = () => {
    const on = settled() && talksOpen();
    button.textContent = `${TITLE}: ${on ? 'on' : 'off'}`;
    button.ariaPressed = String(on);
  };
  const turnOn = async () => {
    try { await tryMicrophone(); } catch { return BLOCKED; }
    switchOpen(true);
    draw();
    page.close();
    return '';
  };
  const show = () => {
    if (!settled()) page.open(TITLE, question('What year were you born? We do not save the year.', 'What year were you born?', 'Next', (year) => { if (!bornIn(year)) return 'Try again.'; draw(); show(); return ''; }, page.close));
    else if (mayMeet()) {
      const told = make('p', '');
      told.setAttribute('role', 'status');
      const back = make('button', 'Take back permission', { type: 'button', onclick: async () => { if (await takeBack()) { draw(); page.close(); } else told.textContent = LOST; } });
      page.open(TITLE, list(OPEN_RULES), make('button', 'Turn on', { type: 'button', onclick: async () => { told.textContent = await turnOn(); } }), ...(byPost() ? [back] : []), told);
    } else if (byMail) parent();
    else page.open(TITLE, list(OPEN_RULES), grownUp('Allow', () => { parentSays(true); return turnOn(); }, page.close));
  };
  // Forelderen får en e-post, bekrefter at den er voksen, og svarer på vår egen side.
  const parent = async (told = '') => {
    page.open(TITLE, make('p', 'One moment.'));
    const state = await parentState();
    if (!page.mine) return;
    if (state === 'ja') { show(); return; }
    const words = make('p', told, { role: 'status' });
    const cancel = make('button', 'Close', { type: 'button', onclick: page.close });
    if (state === 'borte') page.open(TITLE, make('p', LOST), cancel);
    else if (state === 'stengt') page.open(TITLE, make('p', 'Voice in open places is for players who are 13 or older. You can still play there without it.'));
    else if (state === 'nei') page.open(TITLE, mailTo(), words);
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
    if (!settled() || !talksOpen()) { show(); return; }
    // Slår den voksne den av for en som er yngre, må en voksen si ja på nytt. Har tjenesten jaet, tas det tilbake med en egen knapp.
    if (isTeen() || byPost()) switchOpen(false); else parentSays(false);
    page.close();
    draw();
  });
  button.hidden = false;
  draw();
}
