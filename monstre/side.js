// Prøvesiden for monsteret. Hovedspillet i verden/ er ikke endret.
import { Bane, example } from '../verden/bane.js';
import { HuntGame } from './jaktspill.js';

const LAST_ROOM = 'martins-backrooms.siste'; // rommet som sist ble hentet til verden/
const $ = (id) => document.getElementById(id);

const game = new HuntGame($('view'));
globalThis.spill = game; // så spillet kan styres fra konsollen under testing
const vr = await HuntGame.canVR();

$('help').textContent = vr
  ? 'Venstre styrespak går, trykk den inn for å løpe. Høyre styrespak snur. Trykk B eller Y når som helst for å stoppe monsteret og få på lyset.'
  : 'Gå med W, A, S og D, løp med Shift og se deg rundt med musa. Trykk L når som helst for å stoppe monsteret og få på lyset. Trykk J for å se jumpscaren med en gang.';

let mine = null;
try {
  mine = Bane.from(JSON.parse(localStorage.getItem(LAST_ROOM)));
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

$('play').disabled = false;
$('play').textContent = vr ? 'Gå inn i VR' : 'Gå inn';
$('play').addEventListener('click', async () => {
  $('problem').textContent = '';
  $('play').disabled = true;
  const bane = mine && document.querySelector('[name=room]:checked').value === 'mine' ? mine : example();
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
