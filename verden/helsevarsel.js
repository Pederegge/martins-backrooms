// Helsevarselet. Det står alene før logoen aller første gang spillet startes på en maskin, og kommer ikke igjen når du har trykket OK.
// Starter du rett i en modus fra forsiden, står det på siden i stedet.
// Det flyttes ikke med spillerkontoen, for det kan være en annen som tar på seg de nye brillene.
import { DOTS, HIGH, MenuBoard, TALL } from './menytavle.js';

const STORE = 'chimps.helse';
const [AWAY, SIZE] = [2.3, 1.65]; // meter fram, og hvor stor tavla er
const CALM = 0.8;                 // sekunder før det kan lukkes, så et dobbelttrykk på start ikke tar det bort
const LINES = ['Flashing lights can cause seizures.', 'Had one before? Ask a doctor first.', 'Stop if you feel sick or dizzy.', 'Some parts are scary. Ages 10 and up,', 'with a grown-up nearby.', 'Take a break every 30 minutes.', 'Clear the space around you.'];
const [FIRST, APART, PAUSE] = [158, 47, 15]; // punkter: øverste linje, mellom linjene, og ekstra luft mellom rådene
const NEXT = [2, 3, 5, 6];                      // linjene som begynner på et nytt råd

let told = false; // får vi ikke lagret, gjelder det til siden lukkes

export function warned() {
  try { return told || Boolean(localStorage.getItem(STORE)); } catch { return told; }
}

function heard() {
  told = true;
  try { localStorage.setItem(STORE, '1'); } catch { /* da kommer det igjen neste gang */ }
}

// Modusene og banene på forsiden hopper over introen, så der står varselet på siden før spillet starter. go kjøres rett i trykket på OK, for ellers slipper ikke brillene inn.
export function careFirst(go) {
  if (warned()) { go(); return; }
  const page = document.createElement('dialog');
  page.id = 'health';
  page.setAttribute('aria-label', 'Before you play');
  const title = document.createElement('h2');
  title.textContent = 'Before you play';
  const says = document.createElement('p');
  says.textContent = LINES.join(' ');
  const ok = document.createElement('button');
  ok.className = 'main';
  ok.textContent = 'OK';
  ok.addEventListener('click', () => { heard(); page.close(); go(); });
  page.addEventListener('close', () => page.remove());
  page.append(title, says, ok);
  document.body.append(page);
  page.showModal();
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

  titles() { return { root: 'BEFORE YOU PLAY' }; }

  root() { return [{ name: 'OK', big: true, box: [DOTS / 2 - 150, 545, 300, 90], run: () => this.close() }]; }

  paint(text) {
    let y = FIRST;
    for (const [i, line] of LINES.entries()) {
      if (NEXT.includes(i)) y += PAUSE;
      text(line, DOTS / 2, y, 40, '#ffffff');
      y += APART;
    }
  }

  close() { heard(); }

  choose(i) { if (this.up > CALM) super.choose(i); }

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
