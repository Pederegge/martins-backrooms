// Pratingen slås på her, på forsiden, og bare av en voksen. Mikrofonen må få lov før man går inn i VR.
import { playing } from './navn.js';
import { letTalk, mayTalk, microphone, voiceOpen, voiceWorks } from './tale.js';
import { roomsOpen } from './rom.js';

const RULES = ['Only friends in the same room can hear each other. You choose who gets the code.', 'Voices are never recorded or saved.', 'A microphone sign shows when the microphone is on. Press the left stick to turn it off.', 'Anyone can mute a friend on the room board.'];

const make = (tag, words, more = {}) => Object.assign(document.createElement(tag), { textContent: words, ...more });

export function voiceSwitch(button, panel) {
  if (!voiceOpen() || !roomsOpen() || !voiceWorks()) return;
  const draw = () => {
    button.textContent = `Voice chat: ${mayTalk() ? 'on' : 'off'}`;
    button.ariaPressed = String(mayTalk());
  };
  const close = () => { panel.hidden = true; button.ariaExpanded = 'false'; };
  const ask = () => {
    const [a, b] = [6 + Math.floor(Math.random() * 4), 12 + Math.floor(Math.random() * 7)];
    const answer = make('input', '', { type: 'text', inputMode: 'numeric', autocomplete: 'off', ariaLabel: `What is ${a} times ${b}?` });
    const told = make('p', '');
    told.setAttribute('role', 'status');
    const yes = make('button', 'Allow voice chat', { type: 'submit' });
    const form = make('form', '');
    form.append(make('p', `For grown-ups: what is ${a} × ${b}?`), answer, yes, make('button', 'Cancel', { type: 'button', onclick: close }), told);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (Number(answer.value) !== a * b) { told.textContent = 'Not quite. Ask a grown-up to help.'; return; }
      yes.disabled = true;
      try {
        (await microphone()).getTracks().forEach((t) => t.stop());
        await letTalk(true);
        close();
      } catch { told.textContent = 'The browser did not allow the microphone.'; }
      yes.disabled = false;
      draw();
    };
    const list = make('ul', '');
    list.append(...RULES.map((r) => make('li', r)));
    panel.replaceChildren(make('h2', `Voice chat${playing() ? ` for ${playing()}` : ''}`), list, form);
    panel.hidden = false;
    button.ariaExpanded = 'true';
    answer.focus();
  };
  button.addEventListener('click', async () => {
    if (!panel.hidden) { close(); return; }
    if (!mayTalk()) { ask(); return; }
    await letTalk(false).catch(() => {});
    draw();
  });
  button.hidden = false;
  draw();
}
