// Pratingen slås på her, på forsiden. Mikrofonen må få lov før man går inn i VR.
// Med venner er det alltid en voksen som slår den på. Med fremmede kan de over 13 gjøre det selv, se alder.js.
import { bornIn, isTeen, mayMeet, parentSays, settled, switchOpen, talksOpen } from './alder.js';
import { FAMILY } from './familie.js';
import { playing } from './navn.js';
import { joined } from './nett.js';
import { letTalk, mayTalk, microphone, voiceOpen, voiceWorks } from './tale.js';
import { lobbyOpen, roomsOpen } from './rom.js';

const SIGN = 'A microphone sign shows when the microphone is on. Press the left stick to turn it off.';
const RULES = ['Only friends in the same room can hear each other. You choose who gets the code.', 'Voices are never recorded or saved.', SIGN, 'Anyone can mute a friend on the room board.'];
const OPEN_RULES = [
  'In open places, players you do not know can hear you when they are near you.',
  'The last minute of your voice is held in memory. It is saved only if someone reports you, and deleted after 30 days.',
  SIGN,
  'You can mute, block or report anyone from the pause menu.',
];

const NEEDS = 'Voice chat needs an account. Make one on the score board in the lobby first.';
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
    if (!saved) return saved === false ? NEEDS : 'No contact. Try again.';
    page.close();
    return '';
  };
  button.addEventListener('click', () => {
    if (page.mine) { page.close(); return; }
    // Uten konto er det ingen å lagre jaet på.
    if (!mayTalk()) { page.open(`Voice chat${playing() ? ` for ${playing()}` : ''}`, list(RULES), joined() ? grownUp('Allow voice chat', allow, page.close) : make('p', NEEDS)); return; }
    letTalk(false).then(draw);
    draw();
  });
  button.hidden = false;
  draw();
}

// Med dem du ikke kjenner. Er du yngre enn 13, må en voksen si ja. Den måten å spørre på er bare for familien. For andre må vi vite at det er en forelder.
export function meetSwitch(button, panel) {
  if (!lobbyOpen() || !voiceWorks()) return;
  const page = fold(button, panel);
  const TITLE = 'Talk to new people';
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
      page.open(TITLE, list(OPEN_RULES), make('button', 'Turn on', { type: 'button', onclick: async () => { told.textContent = await turnOn(); } }), told);
    } else if (FAMILY) page.open(TITLE, list(OPEN_RULES), grownUp('Allow', () => { parentSays(true); return turnOn(); }, page.close));
    else page.open(TITLE, make('p', 'Voice in open places is for players who are 13 or older. You can still play there without it.'));
  };
  button.addEventListener('click', () => {
    if (page.mine) { page.close(); return; }
    if (!settled() || !talksOpen()) { show(); return; }
    // Slår den voksne den av for en som er yngre, må en voksen si ja på nytt.
    if (isTeen()) switchOpen(false); else parentSays(false);
    page.close();
    draw();
  });
  button.hidden = false;
  draw();
}
