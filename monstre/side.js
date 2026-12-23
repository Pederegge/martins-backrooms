// Prøvesiden for monsteret. Her kommer det også i rom uten monsterplass.
import * as rom from '../verden/bane.js';
import { HuntGame } from './jaktspill.js';

const LAST_ROOM = 'martins-backrooms.siste'; // rommet som sist ble hentet til verden/
const $ = (id) => document.getElementById(id);

const game = new HuntGame($('view'), { unmarked: true });
globalThis.spill = game; // så spillet kan styres fra konsollen under testing
const vr = await HuntGame.canVR();

$('help').textContent = vr
  ? 'Venstre styrespak går, trykk den inn for å løpe. Høyre styrespak snur. B eller Y skrur på lyset, men da kommer monsteret én meter nærmere. A eller X stopper alt når som helst.'
  : 'Gå med W, A, S og D, løp med Shift og se deg rundt med musa. L skrur på lyset, men da kommer monsteret én meter nærmere. X stopper alt når som helst. Trykk J for å se jumpscaren med en gang.';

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
addEventListener('keydown', (e) => {
  if (e.code === 'KeyJ' && game.running && !e.repeat) game.startScare();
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
