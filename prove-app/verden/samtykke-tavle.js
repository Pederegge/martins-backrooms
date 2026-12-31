// Godkjenningene inne i spillet, som sider på en tavle (menytavle.js): spørsmålet om å hjelpe oss, gangestykket, og sidene man kan lese mer på.
// Før logoen er de en del av «Before you play» (helsevarsel.js), og siden ligger de under SETTINGS. Ordene står i samtykke.js.
import { ASK, countingOpen, helps, MORE, setHelp } from './samtykke.js';
import { PALE, SOFT, SUN, write } from './tavlestil.js';
import { grownUpSum } from './voksen.js';

const [LEFT, WIDE] = [48, 672];     // punkter
const LOW = 850;                    // her står knappen tilbake når siden er full av tekst
const reads = (page) => MORE.find((m) => m.id === page);

// Skriver et avsnitt over så mange linjer det trenger, og svarer med hvor det sluttet.
export function words(pen, text, y, size, { x = LEFT, room = WIDE, colour = PALE, apart = 1.24 } = {}) {
  write(pen, '', 0, 0, size); // så målene er med den riktige skriften
  let line = '';
  const put = () => { write(pen, line, x, y, size, colour); y += size * apart; };
  for (const word of text.split(' ')) {
    if (line && pen.measureText(`${line} ${word}`).width > room) { put(); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) put();
  return y;
}

const half = (i, y, high = 96) => [40 + (i % 2) * 349, y, 339, high];

// Sidene på tavla. Hver av dem svarer med knappene sine. board.home er siden spørsmålet står på, og board.answered(yes) kalles når det er svart.
const PAGES = {
  // Under SETTINGS
  help: (board) => [
    helps() ? { name: 'TURN IT OFF', big: true, box: half(0, 590), stay: true, run: () => board.answered(false) } : { name: 'TURN IT ON', big: true, box: half(0, 590), stay: true, run: () => board.turn('sum') },
    { name: 'BACK', big: true, box: half(1, 590), stay: true, run: () => board.turn('settings', 'help') },
    { name: 'WHAT DO WE COUNT?', big: true, size: 28, box: half(0, 700), page: 'counts' },
    { name: 'PRIVACY', big: true, size: 28, box: half(1, 700), page: 'privacy' },
  ],
  sum: (board) => {
    board.asked ??= grownUpSum();
    const { right, answers } = board.asked;
    const next = (told) => { board.asked = grownUpSum(); board.told = told; };
    return [
      ...answers.map((n, i) => ({ name: String(n), big: true, box: [40 + i * 233, 380, 222, 120], stay: true, run: () => { if (n !== right) { next(ASK.wrong); return; } next(''); board.answered(true); } })),
      { name: 'BACK', big: true, box: [234, 540, 300, 96], stay: true, run: () => { next(''); board.turn(board.home); } },
    ];
  },
  ...Object.fromEntries(MORE.map(({ id }) => [id, (board) => [{ name: 'BACK', big: true, box: [234, LOW, 300, 80], stay: true, run: () => board.turn(board.home, id) }]])),
};
export const PAPERS = Object.keys(PAGES);
export const rowsOf = (board, page) => PAGES[page](board);
export const titles = () => ({ help: 'HELP THE GAME', sum: 'GROWN-UPS', ...Object.fromEntries(MORE.map(({ id, name }) => [id, name.toUpperCase()])) });

// Teksten på siden.
export function paper(board) {
  const { pen, page } = board;
  if (page === 'help') { words(pen, ASK.text, 160, 34); write(pen, `It is ${helps() ? 'on' : 'off'} now.`, LEFT, 550, 34, SUN); }
  if (page === 'sum') {
    const { a, b } = board.asked;
    words(pen, 'To say yes, choose the answer to', 180, 38);
    write(pen, `${a} \u00d7 ${b}`, 384, 285, 92, SUN, { align: 'center', weight: 900 });
    if (board.told) write(pen, board.told, 384, 348, 32, SOFT, { align: 'center' });
  }
  const more = reads(page);
  if (!more) return;
  let y = 158;
  for (const w of more.words) { write(pen, '\u2022', LEFT, y, 32, SUN); y = words(pen, w, y, 31, { x: LEFT + 28, room: WIDE - 28 }) + 12; }
  if (more.link) write(pen, `Read all of it: ${more.link.replace('https://', '')}`, LEFT, y + 6, 29, SOFT, { room: WIDE });
}

// Raden i innstillingene.
export const helpRow = () => (countingOpen() ? [{ name: 'HELP THE GAME', about: helps() ? 'On. Thank you!' : 'Off', page: 'help' }] : []);

