// Helsevarselet. Det står alene før logoen aller første gang spillet startes på en maskin, og kommer ikke igjen når du har trykket OK.
// Det flyttes ikke med spillerkontoen, for det kan være en annen som tar på seg de nye brillene.
import { DOTS, HIGH, MenuBoard, TALL } from './menytavle.js';

const STORE = 'chimps.helse';
const [AWAY, SIZE] = [2.3, 1.65]; // meter fram, og hvor stor tavla er
const CALM = 0.8;                 // sekunder før det kan lukkes, så et dobbelttrykk på start ikke tar det bort
const LINES = ['This game has flashing lights.', 'If you or your family have had', 'seizures, ask a doctor first.', 'Take breaks.', 'Clear the space around you.'];
const [FIRST, APART, PAUSE] = [170, 52, 26]; // punkter: øverste linje, mellom linjene, og ekstra luft mellom rådene
const NEXT = [1, 3, 4];                      // linjene som begynner på et nytt råd

let told = false; // får vi ikke lagret, gjelder det til siden lukkes

export function warned() {
  try { return told || Boolean(localStorage.getItem(STORE)); } catch { return told; }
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
      text(line, DOTS / 2, y, 42, '#ffffff');
      y += APART;
    }
  }

  close() {
    told = true;
    try { localStorage.setItem(STORE, '1'); } catch { /* da kommer det igjen neste gang */ }
  }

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
