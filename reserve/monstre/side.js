// Prøvesiden for monsteret. Her kommer det også i rom uten monsterplass.
import * as rom from '../verden/bane.js';
import { HuntGame } from './jaktspill.js';
import { SCARES } from './skremsel.js';
import { KINDS } from './monster.js';

const LAST_ROOM = 'martins-backrooms.siste'; // rommet som sist ble hentet til verden/
const $ = (id) => document.getElementById(id);

const game = new HuntGame($('view'), { unmarked: true });
globalThis.spill = game; // så spillet kan styres fra konsollen under testing
const vr = await HuntGame.canVR();

$('help').textContent = vr
  ? 'Gå med armene: hold hendene litt foran deg og dra dem mot kroppen, én om gangen eller begge samtidig. Du trenger ikke bøye deg. Dytter du begge fort ned, hopper du. Høyre styrespak snur deg, og med venstre kan du også gå. B eller Y skrur på lyset. Da er det pause, men monstrene kommer én meter nærmere. Evnene er minnekort. Før kortet i venstre hånd bort til armbåndet på høyre arm. A bruker en evne, og X bytter evne.'
  : 'Dra deg fram med W, A, S og D, fortere med Shift, og se deg rundt med musa. L skrur på lyset. Da er det pause, men monstrene kommer én meter nærmere. F bruker en evne, og G bytter evne. På denne siden viser J jumpscarene, én etter én, og K gir deg en evne.';

let mine = null;
try {
  mine = rom.Bane.from(JSON.parse(localStorage.getItem(LAST_ROOM)));
  $('mine').hidden = false;
  $('mine').querySelector('span').textContent = mine.name;
} catch { /* ingen har hentet et rom her ennå */ }

function leave() {
  game.close();
  $('view').hidden = $('out').hidden = true;
  $('menu').hidden = false;
}
game.onEnd = leave;
$('out').addEventListener('click', leave);
let shown = 0;
addEventListener('keydown', (e) => {
  if (!game.running || e.repeat) return;
  if (e.code === 'KeyJ' && !game.scare) {
    const name = Object.keys(SCARES)[shown++ % Object.keys(SCARES).length];
    // Noen jumpscarer hører til én figur.
    const own = name === 'fanget' ? game.giants : game.monsters.find((m) => m.kind === KINDS[SCARES[name].only]);
    game.startScare(own ?? undefined, name);
  }
  if (e.code === 'KeyK') game.gainSkill();
  if (e.code === 'KeyB') game.gainBow();
});

// Kartet fra tegningen er med når det er lagt inn i verden/.
const map = await rom.martinsKart?.().catch(() => null);
if (map) {
  $('map').hidden = false;
  $('map').querySelector('input').checked = true;
}
const choice = () => {
  const value = document.querySelector('[name=room]:checked').value;
  return { mine, map }[value] ?? rom.example();
};

$('play').disabled = false;
$('play').textContent = vr ? 'Gå inn i VR' : 'Gå inn';
$('play').addEventListener('click', async () => {
  $('problem').textContent = '';
  $('play').disabled = true;
  const bane = choice();
  try {
    if (vr) await game.enterVR(bane);
    else {
      $('view').hidden = $('out').hidden = false;
      $('menu').hidden = true;
      await game.open(bane);
      game.lock();
    }
  } catch (error) {
    leave();
    $('problem').textContent = `Det virket ikke: ${error.message}`;
  }
  $('play').disabled = false;
});
