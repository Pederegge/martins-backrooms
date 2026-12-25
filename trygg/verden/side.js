// Siden man åpner i brillene. Henter rom fra Macen og starter spillet.
import { Bane, example, fromCode, loadMap, martinsKart } from './bane.js';
import { clock, readRecord } from './gladiator.js';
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
let arena = null; // Gladiator, som har sin egen knapp
let typed = '';

$('help').textContent = vr
  ? 'Pull yourself along with your arms: put your hands on the floor and drag them towards you. You can push off walls too. The right stick turns you, and the left one crawls slowly. B or Y turns on the light. That pauses the game, but the monsters come one metre closer. A uses a power, and X switches power.'
  : 'No VR headset here, but you can play on the screen. Move with W, A, S and D, faster with Shift, and look around with the mouse. L turns on the light. That pauses the game, but the monsters come one metre closer. F uses a power, and G switches power.';

function show(next, about) {
  bane = next;
  drawSwitch();
  $('name').textContent = bane === map ? 'Chimps' : bane.name;
  $('about').textContent = about;
  $('play').disabled = false;
  $('play').textContent = vr ? 'Enter VR' : 'Play';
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
      show(room, 'The room came with the link.');
      keep(room);
      // Bort med rommet fra adressen, så et bokmerke herfra ikke låser seg til det.
      history.replaceState(null, '', location.pathname);
      return;
    } catch {
      $('problem').textContent = 'The link is broken. Ask for a new one, or use the code.';
    }
  }
  // Er Martins kart endret siden sist, vises det først. Det hentede rommet ligger fortsatt bak knappen.
  const changed = map && localStorage.getItem(LAST_MAP) !== JSON.stringify(map);
  const saved = readSaved();
  if (saved && !changed && localStorage.getItem(CHOSEN) !== 'kart') openSaved();
  else if (map) openMap();
  else if (saved) openSaved();
  else show(example(), 'This is an example. Get your own room with the code from the Mac.');
}

function openMap() {
  localStorage.setItem(LAST_MAP, JSON.stringify(map));
  localStorage.setItem(CHOSEN, 'kart');
  show(map, 'The aliens took you. Get home.');
}

function openSaved() {
  localStorage.setItem(CHOSEN, 'eget');
  show(readSaved(), 'This is the last room you fetched.');
}

// Knappen bytter mellom Martins kart og rommet som sist ble hentet fra Macen.
function drawSwitch() {
  const other = bane === map ? readSaved() : map;
  $('map').hidden = !other;
  if (!other) return;
  $('map').textContent = other === map ? 'Play Chimps' : `Switch to “${other.name}”`;
  $('map').onclick = other === map ? openMap : openSaved;
}

// --- Koden ---

function drawCode() {
  $('code').textContent = typed.padEnd(4, '·');
}

async function fetchRoom(code) {
  $('message').textContent = 'Fetching the room …';
  for (const b of $('keys').children) b.disabled = true;
  try {
    const room = await receive(code);
    keep(room);
    localStorage.setItem(LAST_CODE, code);
    show(room, 'Just fetched from the Mac.');
    $('message').textContent = 'The room is here!';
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
    if (key === 'visk') button.ariaLabel = 'Delete';
    if (key === 'igjen') {
      button.ariaLabel = button.title = last ? `Fetch again with code ${last}` : 'Fetch again';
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
  drawGladiator();
  game.journey = null;
  game.close();
  $('view').hidden = true;
  $('menu').hidden = false;
  $('out').hidden = true;
}
game.onEnd = leave;
// Det som går galt inne i brillene, står her når man kommer ut.
game.onTrouble = (error) => { $('problem').textContent = `A place did not load: ${error.message}`; };
game.renderer.domElement.addEventListener('webglcontextlost', () => {
  leave();
  $('problem').textContent = 'The headset ran out of memory. Reload the page and try again.';
});
$('out').addEventListener('click', leave);

async function enter(bane) {
  $('problem').textContent = '';
  $('play').disabled = $('gladiator').disabled = true;
  $('problem').textContent = 'Loading …';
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
    $('problem').textContent = '';
  } catch (error) {
    leave();
    $('problem').textContent = `That did not work: ${error.message}`;
  }
  $('play').disabled = $('gladiator').disabled = false;
}
$('play').addEventListener('click', () => enter(bane));
$('gladiator').addEventListener('click', () => enter(arena));

// Kartet må være hentet før man trykker, for brillene slipper bare inn rett etter et trykk.
function drawGladiator() {
  const { wave, time } = readRecord();
  $('gladiator').hidden = !arena;
  $('gladiator').textContent = wave ? `Gladiator (record: wave ${wave}, ${clock(time)})` : 'Gladiator';
}

// Ligger siden åpen i bakgrunnen, hentes siste utgave når man kommer tilbake til den.
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (left && Date.now() - left > AWAY && !game.running && !$('play').disabled) location.reload();
});

drawKeys();
await first();
arena = await loadMap('gladiator').catch(() => null);
drawGladiator();
HuntGame.prepare('gladiator').catch(() => {}); // så det er klart når man trykker
