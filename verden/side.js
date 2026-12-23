// Siden man åpner i brillene. Henter rom fra Macen og starter spillet.
import { Bane, example, fromCode, martinsKart } from './bane.js';
import { Game } from './spill.js';
import { receive } from './overfor.js';

const LAST_ROOM = 'martins-backrooms.siste';
const LAST_CODE = 'martins-backrooms.sistekode';
const $ = (id) => document.getElementById(id);

const game = new Game($('view'));
const vr = await Game.canVR();
let bane = null;
let typed = '';

$('help').textContent = vr
  ? 'Venstre styrespak går, trykk den inn for å løpe. Høyre styrespak snur. Blir det for skummelt, trykker du B eller Y. Da kommer lyset på.'
  : 'Her er det ingen VR-briller, men du kan gå rundt på skjermen. Gå med W, A, S og D, løp med Shift og se deg rundt med musa. Trykk L for å få på lyset.';

function show(next, about) {
  bane = next;
  $('map').hidden = false;
  $('name').textContent = bane.name;
  $('about').textContent = about;
  $('play').disabled = false;
  $('play').textContent = vr ? 'Gå inn i VR' : 'Gå inn';
}

function readSaved() {
  try {
    return Bane.from(JSON.parse(localStorage.getItem(LAST_ROOM)));
  } catch {
    return null;
  }
}

async function first() {
  const link = location.hash.slice(1);
  if (link) {
    try {
      const room = await fromCode(link);
      show(room, 'Rommet kom med lenken.');
      localStorage.setItem(LAST_ROOM, JSON.stringify(room));
      return;
    } catch {
      $('problem').textContent = 'Lenken er ødelagt. Be om en ny, eller bruk koden.';
    }
  }
  const saved = readSaved();
  if (saved) show(saved, 'Dette er rommet du hentet sist.');
  else await openMap();
}

const openMap = () => martinsKart()
  .then((room) => {
    show(room, 'Kartet Martin tegnet.');
    $('map').hidden = true;
  })
  .catch(() => show(example(), 'Dette er et eksempel. Hent ditt eget rom med koden fra Macen.'));
$('map').addEventListener('click', openMap);

// --- Koden ---

function drawCode() {
  $('code').textContent = typed.padEnd(4, '·');
}

async function fetchRoom(code) {
  $('message').textContent = 'Henter rommet …';
  for (const b of $('keys').children) b.disabled = true;
  try {
    const room = await receive(code);
    localStorage.setItem(LAST_ROOM, JSON.stringify(room));
    localStorage.setItem(LAST_CODE, code);
    show(room, 'Nettopp hentet fra Macen.');
    $('message').textContent = 'Rommet er her!';
  } catch (error) {
    $('message').textContent = error.message;
  }
  typed = '';
  for (const b of $('keys').children) b.disabled = false;
  drawKeys();
}

function drawKeys() {
  $('keys').replaceChildren(...['1', '2', '3', '4', '5', '6', '7', '8', '9', 'visk', '0', 'igjen'].map((key) => {
    const button = document.createElement('button');
    const last = localStorage.getItem(LAST_CODE);
    button.textContent = key === 'visk' ? '⌫' : key === 'igjen' ? '↻' : key;
    if (key === 'visk') button.ariaLabel = 'Visk ut';
    if (key === 'igjen') {
      button.ariaLabel = button.title = last ? `Hent på nytt med koden ${last}` : 'Hent på nytt';
      button.disabled = !last;
    }
    button.addEventListener('click', () => {
      if (key === 'igjen') { typed = last; drawCode(); fetchRoom(last); return; }
      typed = key === 'visk' ? typed.slice(0, -1) : (typed + key).slice(0, 4);
      drawCode();
      if (typed.length === 4) fetchRoom(typed);
    });
    return button;
  }));
}
addEventListener('keydown', (e) => {
  if ($('menu').hidden || e.metaKey || e.ctrlKey) return;
  if (/^\d$/.test(e.key) || e.key === 'Backspace') {
    const label = e.key === 'Backspace' ? '⌫' : e.key;
    [...$('keys').children].find((b) => b.textContent === label)?.click();
  }
});

// --- Inn og ut av spillet ---

function leave() {
  game.close();
  $('view').hidden = true;
  $('menu').hidden = false;
  $('out').hidden = true;
}
game.onEnd = leave;
$('out').addEventListener('click', leave);

$('play').addEventListener('click', async () => {
  $('problem').textContent = '';
  $('play').disabled = true;
  try {
    if (vr) {
      await game.enterVR(bane);
    } else {
      $('view').hidden = false;
      $('menu').hidden = true;
      $('out').hidden = false;
      await game.open(bane);
      game.lock();
    }
  } catch (error) {
    leave();
    $('problem').textContent = `Det virket ikke: ${error.message}`;
  }
  $('play').disabled = false;
});

drawKeys();
await first();
