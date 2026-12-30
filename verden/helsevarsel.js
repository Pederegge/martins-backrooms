// Helsevarselet. Det står alene før logoen aller første gang spillet startes på en maskin, og kommer ikke igjen når du har trykket OK.
// Starter du rett i en modus fra forsiden, står det på siden i stedet.
// Teller vi (samtykke.js), er dette stedet for alle godkjenningene: helsa, reglene, personvernet, og spørsmålet om å hjelpe oss. Da står det på forsiden før Play, og den som ikke har svart, får det én gang.
// Det flyttes ikke med spillerkontoen, for det kan være en annen som tar på seg de nye brillene.
import { DOTS, HIGH, MenuBoard, TALL } from './menytavle.js';
import { answered, ASK, countingOpen, setHelp } from './samtykke.js';
import { grownUp, make, question, reading, scene } from './samtykke-side.js';
import { words } from './samtykke-tavle.js';
import { SOFT, SUN, write } from './tavlestil.js';

const STORE = 'chimps.helse';
const [AWAY, SIZE] = [2.3, 1.65]; // meter fram, og hvor stor tavla er
const CALM = 0.8;                 // sekunder før det kan lukkes, så et dobbelttrykk på start ikke tar det bort
const LINES = ['Flashing lights can cause seizures.', 'Had one before? Ask a doctor first.', 'Stop if you feel sick or dizzy.', 'Some parts are scary. Ages 10 and up,', 'with a grown-up nearby.', 'Take a break every 30 minutes.', 'Clear the space around you.'];
const [FIRST, APART, PAUSE] = [158, 47, 15]; // punkter: øverste linje, mellom linjene, og ekstra luft mellom rådene
const SHORT = 'Flashing lights can cause seizures. If you have had one, ask a doctor first. Stop if you feel sick or dizzy. Some parts are scary: ages 10 and up, with a grown-up nearby.'; // når resten av tavla er full
const NEXT = [2, 3, 5, 6];                      // linjene som begynner på et nytt råd

let told = false; // får vi ikke lagret, gjelder det til siden lukkes

export function warned() {
  try { return told || Boolean(localStorage.getItem(STORE)); } catch { return told; }
}

// Er det noe som må sies eller spørres om før spillet begynner?
export const cleared = () => warned() && (!countingOpen() || answered());

function heard() {
  told = true;
  try { localStorage.setItem(STORE, '1'); } catch { /* da kommer det igjen neste gang */ }
}

// Modusene og banene på forsiden hopper over introen, så der står varselet på siden før spillet starter. go kjøres rett i trykket på OK, for ellers slipper ikke brillene inn.
export function careFirst(go) {
  if (cleared()) { go(); return; }
  if (countingOpen()) { asksAll(go); return; }
  const page = document.createElement('dialog');
  page.id = 'health';
  page.setAttribute('aria-label', 'Before you play');
  const title = document.createElement('h2');
  title.textContent = 'Before you play';
  const says = document.createElement('p');
  says.textContent = LINES.join(' ');
  const ok = document.createElement('button');
  ok.className = 'key';
  ok.textContent = 'OK';
  ok.addEventListener('click', () => { heard(); page.close(); go(); });
  page.addEventListener('close', () => page.remove());
  page.append(scene(), make('div', '', { className: 'board' }, title, says, ok));
  document.body.append(page);
  page.showModal();
}

// Foran Play. Teller vi ikke, sier introen det som må sies.
export const askFirst = (go) => { if (countingOpen()) careFirst(go); else go(); };

// Alt på én side, med to like knapper. Ingen av dem er valgt på forhånd, og spillet er det samme.
function asksAll(go) {
  const page = make('dialog', '', { id: 'health', className: 'asks', ariaLabel: 'Before you play' });
  const done = (yes) => { heard(); setHelp(yes); page.close(); go(); };
  const play = () => make('button', ASK.no, { type: 'button', className: 'key', onclick: () => done(false) });
  const choice = make('div', '', { className: 'asked' });
  const both = make('div', '', { className: 'both' }, make('button', ASK.yes, { type: 'button', className: 'key', onclick: () => grownUp((...parts) => { choice.replaceChildren(...parts, make('div', '', { className: 'both' }, play())); choice.scrollIntoView({ block: 'center' }); }, () => done(true)) }), play());
  choice.append(both);
  page.addEventListener('close', () => page.remove());
  page.append(scene(), make('div', '', { className: 'board' }, make('h2', 'Before you play'), make('p', SHORT), question(), choice, make('p', 'When you play, you accept the rules below.', { className: 'small' }), reading()));
  document.body.append(page);
  page.showModal();
  page.scrollTop = 0;
}

export class HealthNote extends MenuBoard {
  // group er det tittelen står i.
  constructor(game, group) {
    super(game);
    this.up = 0;
    game.freeMouse();
    this.mesh.scale.setScalar(SIZE);
    this.raise();
    this.mesh.position.set(0, -(0.5 - this.end / 2 / TALL) * HIGH * SIZE, -AWAY); // det som er fylt, skal stå midt i synet
    group.add(this.mesh);
  }

  titles() { return { ...super.titles(), root: 'BEFORE YOU PLAY' }; }

  get home() { return 'root'; }

  answered(yes) { setHelp(yes); this.lower(); heard(); }

  root() {
    if (countingOpen()) return [
      { name: ASK.yes.toUpperCase(), big: true, size: 35, box: [40, 622, 339, 96], page: 'sum' },
      { name: ASK.no.toUpperCase(), big: true, size: 35, box: [389, 622, 339, 96], stay: true, run: () => this.answered(false) },
      ...[['HEALTH', 'health'], ['THE RULES', 'terms'], ['PRIVACY', 'privacy'], ['WHAT WE COUNT', 'counts']].map(([name, page], i) => ({ name, big: true, size: 32, box: [40 + (i % 2) * 349, 784 + Math.floor(i / 2) * 74, 339, 66], page })),
    ];
    return [{ name: 'OK', big: true, box: [DOTS / 2 - 150, 545, 300, 90], run: () => this.close() }];
  }

  // Ingen av knappene lyser før du peker på en av dem, for svaret skal være ditt eget.
  turn(page, from = null) {
    super.turn(page, from);
    if (page === 'root' && countingOpen() && this.seen < 0) { this.at = -1; this.draw(); }
  }

  paint(text) {
    if (countingOpen()) {
      const { pen } = this;
      const y = words(pen, SHORT, 148, 30, { colour: '#ffffff' });
      write(pen, ASK.title, DOTS / 2, y + 26, 42, SUN, { align: 'center', weight: 900, room: DOTS - 90 });
      words(pen, ASK.text, y + 74, 29);
      write(pen, 'Read more. When you play, you accept the rules.', DOTS / 2, 752, 26, SOFT, { align: 'center', room: DOTS - 90 });
      return;
    }
    let y = FIRST;
    for (const [i, line] of LINES.entries()) {
      if (NEXT.includes(i)) y += PAUSE;
      text(line, DOTS / 2, y, 40, '#ffffff');
      y += APART;
    }
  }

  close() { heard(); }

  choose(i = this.at) { if (this.up > CALM && i >= 0) super.choose(i); }

  update(delta) {
    this.up += delta;
    if (this.open && this.game.inVR) this.point();
  }

  hover(e) { this.sees(this.under(e)); }

  key(code) {
    super.key(code);
    return true;
  }
}

// Bildene og bokstavene på siden hentes mens forsiden står åpen, så ingenting flytter seg når den kommer opp.
if (countingOpen() && !cleared() && document.querySelector('link[href$="landsbyen.css"]')) {
  for (const { src } of scene().querySelectorAll('img')) new Image().src = src;
  new Image().src = new URL('./bilder/side-scene.webp', import.meta.url).href;
  for (const font of ['400 20px Caprasimo', '650 17px Nunito']) document.fonts.load(font).catch(() => {});
}
