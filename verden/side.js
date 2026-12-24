// Siden man åpner i brillene. Henter rom fra Macen og starter spillet.
import { Bane, example, fromCode, martinsKart } from './bane.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { receive } from './overfor.js';

const LAST_ROOM = 'martins-backrooms.siste';
const LAST_CODE = 'martins-backrooms.sistekode';
const LAST_MAP = 'martins-backrooms.kartet'; // utgaven av Martins kart som sist ble vist her
const CHOSEN = 'martins-backrooms.valgt'; // 'kart' eller 'eget', det som ble brukt sist
const AWAY = 60_000;
const $ = (id) => document.getElementById(id);

const game = new HuntGame($('view'));
const vr = await HuntGame.canVR();
let bane = null;
let map = null; // Martins kart, slik det er nå
let typed = '';

$('help').textContent = vr
  ? 'Dra deg fram med armene: legg hendene på gulvet og dra dem mot deg. Du kan også dytte fra på vegger. Høyre styrespak snur deg, og venstre krabber sakte. B eller Y skrur på lyset. Da er det pause, men monstrene kommer én meter nærmere. A bruker en evne, og X bytter evne.'
  : 'Her er det ingen VR-briller, men du kan spille på skjermen. Dra deg fram med W, A, S og D, fortere med Shift, og se deg rundt med musa. L skrur på lyset. Da er det pause, men monstrene kommer én meter nærmere. F bruker en evne, og G bytter evne.';

function show(next, about) {
  bane = next;
  drawSwitch();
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

function keep(room) {
  localStorage.setItem(LAST_ROOM, JSON.stringify(room));
  localStorage.setItem(CHOSEN, 'eget');
  if (map) localStorage.setItem(LAST_MAP, JSON.stringify(map));
}

async function first() {
  map = await martinsKart().catch(() => null);
  const link = location.hash.slice(1);
  if (link) {
    try {
      const room = await fromCode(link);
      show(room, 'Rommet kom med lenken.');
      keep(room);
      // Bort med rommet fra adressen, så et bokmerke herfra ikke låser seg til det.
      history.replaceState(null, '', location.pathname);
      return;
    } catch {
      $('problem').textContent = 'Lenken er ødelagt. Be om en ny, eller bruk koden.';
    }
  }
  // Er Martins kart endret siden sist, vises det først. Det hentede rommet ligger fortsatt bak knappen.
  const changed = map && localStorage.getItem(LAST_MAP) !== JSON.stringify(map);
  const saved = readSaved();
  if (saved && !changed && localStorage.getItem(CHOSEN) !== 'kart') openSaved();
  else if (map) openMap();
  else if (saved) openSaved();
  else show(example(), 'Dette er et eksempel. Hent ditt eget rom med koden fra Macen.');
}

function openMap() {
  localStorage.setItem(LAST_MAP, JSON.stringify(map));
  localStorage.setItem(CHOSEN, 'kart');
  show(map, 'Kartet Martin tegnet.');
}

function openSaved() {
  localStorage.setItem(CHOSEN, 'eget');
  show(readSaved(), 'Dette er rommet du hentet sist.');
}

// Knappen bytter mellom Martins kart og rommet som sist ble hentet fra Macen.
function drawSwitch() {
  const other = bane === map ? readSaved() : map;
  $('map').hidden = !other;
  if (!other) return;
  $('map').textContent = other === map ? 'Bytt til Martins kart' : `Bytt til «${other.name}»`;
  $('map').onclick = other === map ? openMap : openSaved;
}

// --- Koden ---

function drawCode() {
  $('code').textContent = typed.padEnd(4, '·');
}

async function fetchRoom(code) {
  $('message').textContent = 'Henter rommet …';
  for (const b of $('keys').children) b.disabled = true;
  try {
    const room = await receive(code);
    keep(room);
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

// Ligger siden åpen i bakgrunnen, hentes siste utgave når man kommer tilbake til den.
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (left && Date.now() - left > AWAY && !game.running && !$('play').disabled) location.reload();
});

drawKeys();
await first();
