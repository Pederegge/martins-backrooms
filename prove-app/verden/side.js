// Siden man åpner i brillene. Henter rom fra Macen og starter spillet.
import { freshCode, isMixed, mayMend } from './hentnytt.js';
import { Bane, holdAll, example, fromCode, loadMap, martinsKart } from './bane.js';
import { anyLocked, hintOf, isOpen, letGuestIn, unreleased } from './laaser.js';
import { MODES, noteOf } from './moduser.js';
import { askFirst, careFirst } from './helsevarsel.js';
import { helpSwitch } from './samtykke-side.js';
import { startCounting } from './teller.js';
import { fetchStart } from './forut.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { PLACES, isNew, readTrip, wasHome } from './lagret.js';
import { receive } from './overfor.js';
import { STOPS, TESTING } from './tester.js';
import { keepNew } from './utgave.js';
import { ScreenAim } from './skjermsikte.js';
import { listen, reportButton } from './varsel.js';
import { ScreenKeys } from './skjermknapper.js';
import { SignWheel } from './gestehjul.js';
import { KeyBar } from './tastatur.js';
import { PurseCorner } from './pung.js';
import { voiceSwitch } from './tale-side.js';

isNew(); // spørres før spillet lagrer noe annet

// Rom fra Macen og måleren er bare for oss. Åpne siden med ?family én gang, så husker brillene det.
const FAMILY = 'chimps.familie';
const family = (() => {
  try {
    if (new URLSearchParams(location.search).has('family')) localStorage.setItem(FAMILY, '1');
    return Boolean(localStorage.getItem(FAMILY) ?? localStorage.getItem('chimps.maaler.paa') ?? localStorage.getItem('apeduction.sistekode'));
  } catch { return false; }
})();

const LAST_ROOM = 'apeduction.siste';
const LAST_CODE = 'apeduction.sistekode';
const LAST_MAP = 'apeduction.kartet'; // utgaven av Martins kart som sist ble vist her
const CHOSEN = 'apeduction.valgt'; // 'kart' eller 'eget', det som ble brukt sist
const METER = 'chimps.maaler.paa'; // finnes bare når måleren er på
const AWAY = 60_000;
const $ = (id) => document.getElementById(id);
const logo = $('name').firstElementChild; // står der navnet på rommet ellers står

// oppstart.js leser dette, så siden kan si hva den stoppet på.
const at = (step) => { document.body.dataset.at = step; };

$('mac').hidden = $('meter').hidden = !family && !TESTING;

at('graphics');
const game = new HuntGame($('view'));
listen(game);
startCounting(game);
at('headset');
const vr = await HuntGame.canVR();
at('map');
const phone = !vr && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; // uten tastatur kommer man ikke forbi introen
let bane = null;
let map = null; // Martins kart, slik det er nå
const modes = {}; // kartene til spillmodusene, som har hver sin knapp
let typed = '';

let saved = null; // der du slapp sist, og kartet som hører til

const HELP = vr ? [
  ['Move', 'Pull the floor with your hands'],
  ['Turn', 'Right stick'],
  ['Jump', 'B'],
  ['Hold on and climb', 'Squeeze with your pointer finger'],
  ['Pause', 'Y. Here you can start over and see all the buttons'],
  ['Use a power', 'A'],
  ['Next power', 'X'],
  ['Reload', 'Squeeze again when empty, or click the right stick'],
  ['Swap ammo', 'Click the left stick'],
  ['Get help', 'Look at Mango on your shoulder, then nod'],
] : [
  ['Move', 'W A S D. Tap W twice to run'],
  ['Look', 'Trackpad, mouse or arrow keys'],
  ['Jump', 'Space. Hold it at a tree to climb'],
  ['Shoot', 'Click. Hold for a big shot'],
  ['Hit', 'E. Hold it to use things'],
  ['Shield', 'Q'],
  ['Wave to friends', 'V, then pick one on the wheel'],
  ['Pause', 'P. Here you can start over and see all the keys'],
  ['Use a power', 'F'],
  ['Next power', 'G'],
  ['Reload', 'R'],
  ['Swap ammo', 'B'],
  ['Turn around', 'X'],
  ['Get help from Mango', 'N. Press it again to stop'],
  ['Full screen', 'U'],
  ['Game sound on or off', 'O'],
  ['Gamepad', 'Works too. Just press a button'],
];
$('help').replaceChildren(...HELP.map(([what, how]) => {
  const line = document.createElement('li');
  const name = document.createElement('b');
  name.textContent = what;
  line.append(name, how);
  return line;
}));

if (!vr) { new ScreenAim(game, $('aim')); new KeyBar(game, $('keybar')); new SignWheel(game, $('signs'), $('wave')); if (!phone) new ScreenKeys(game, $('corner')); new PurseCorner(game, $('purse')); }

function show(next, about) {
  bane = next;
  drawSwitch();
  if (bane !== map) $('name').replaceChildren(bane.name);
  else if (!logo.isConnected) $('name').replaceChildren(logo); // settes den inn på nytt, begynner filmen i den forfra
  $('about').textContent = about;
  $('play').disabled = false;
  game.readyIn ??= performance.now() / 1000; // så lenge måtte de vente
  drawPlay();
}

// Om du vil fortsette eller begynne på nytt, velger du i startmenyen inne i spillet, se startmeny.js.
function drawPlay() {
  const going = bane === map && saved;
  $('play').textContent = vr ? 'Enter VR' : 'Play';
  if (bane === map) $('about').textContent = going ? `You are at: ${PLACES[saved.trip.map]}` : wasHome() ? 'You got home! Play again?' : 'The aliens took you. Get home.';
  $('play').hidden = phone;
  if (phone) $('about').textContent = 'Open this page in the browser on a Meta Quest, or on a computer. It does not work on phones.';
}

// Kartet du slapp på, må være hentet før man trykker.
async function findSaved() {
  const trip = readTrip();
  saved = trip && Object.hasOwn(PLACES, trip.map) ? await loadMap(trip.map).then((bane) => ({ trip, bane }), (error) => { renew(error); return null; }) : null;
  if (bane) drawPlay();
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
  const room = readSaved();
  if (room && !changed && localStorage.getItem(CHOSEN) !== 'kart') openSaved();
  else if (map) openMap();
  else if (room) openSaved();
  else show(example(), 'This is an example. Get your own room with the code from the Mac.');
}

function openMap() {
  localStorage.setItem(LAST_MAP, JSON.stringify(map));
  localStorage.setItem(CHOSEN, 'kart');
  show(map, '');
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
  $('map').textContent = other === map ? 'Play APEduction' : `Switch to “${other.name}”`;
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
  if ($('menu').hidden || $('fetch').hidden || e.metaKey || e.ctrlKey) return;
  if (/^\d$/.test(e.key) || e.key === 'Backspace') {
    const label = e.key === 'Backspace' ? '⌫' : e.key;
    [...$('keys').children].find((b) => b.textContent === label)?.click();
  }
});

// --- Inn og ut av spillet ---

const resting = () => !game.running && !$('menu').hidden; // forsiden er framme

function leave() {
  game.meter?.save();
  game.counter?.end();
  newest();
  fetchModes();
  fetchStops();
  $('play').disabled = true; // turen din leses på nytt, ellers kunne et raskt trykk gi banen du var på før
  findSaved().finally(() => { $('play').disabled = false; });
  game.journey = null;
  game.close();
  drawMeter();
  $('view').hidden = true;
  $('menu').hidden = false;
  $('out').hidden = true;
  game.onScreen.listen(resting);
  warn();
}
game.onEnd = leave;
const RENEWED = 'apeduction.fornyet'; // siden ble lastet på nytt fordi det kom en ny utgave
// Det som går galt inne i brillene, står her når man kommer ut.
// En ny utgave er lagt ut mens siden var åpen, og de nye filene passer ikke med dem du har. Turen er lagret, så siden hentes på nytt. Svarer med om det skjer.
function renew(error) {
  if (!isMixed(error) || !mayMend()) return false;
  try { sessionStorage.setItem(RENEWED, '1'); } catch { /* da kommer det ingen beskjed */ }
  $('problem').textContent = 'Getting the new version …';
  freshCode().then(() => { document.body.dataset.fresh = '1'; location.reload(); });
  return true;
}
game.onTrouble = (error) => {
  if (renew(error)) return;
  $('problem').textContent = `A place did not load. Check the wifi and press ${$('play').textContent}.`;
};
if (sessionStorage.getItem(RENEWED)) { sessionStorage.removeItem(RENEWED); $('problem').textContent = 'The game was updated. Press Play to go on.'; }
game.onBroken = (error) => { fell(`feil: ${String(error?.message ?? error).slice(0, 200)}`); $('problem').textContent = `Something broke. Press ${$('play').textContent} to go on from where you were.`; };
game.renderer.domElement.addEventListener('webglcontextlost', () => {
  game.counter?.broke();
  fell('bildet stoppet');
  leave();
  $('problem').textContent = vr ? 'The headset ran out of memory. Reload the page and try again.' : 'The picture stopped. Close other tabs, reload this page and try again.';
});
// På en Mac er et sveip med to fingre det samme som tilbakeknappen, og da var man plutselig ute av spillet. Mens du spiller på skjerm, gjør det ingenting,
// og lukkes siden på en annen måte, spør nettleseren først.
const playing = () => game.running && !vr && !game.inVR;
addEventListener('wheel', (e) => { if (playing() && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('beforeunload', (e) => { if (playing() && !document.body.dataset.fresh) e.preventDefault(); });
// Hvorfor man sist kom ut uten å be om det, så vi kan se det etterpå.
const LOST = 'apeduction.falt';
const fell = (why) => { try { localStorage.setItem(LOST, JSON.stringify([[new Date().toISOString(), why, game.bane?.key], ...JSON.parse(localStorage.getItem(LOST) ?? '[]')].slice(0, 6))); } catch { /* da huskes det ikke */ } };
addEventListener('pagehide', () => { if (playing()) fell('siden ble lukket'); });
// Ett klikk spør først, så et bomtrykk i pausen ikke kaster deg ut.
let sure = 0;
const calm = () => { clearTimeout(sure); sure = 0; $('out').textContent = 'Quit'; };
$('out').addEventListener('click', () => { if (sure) { calm(); leave(); return; } $('out').textContent = 'Sure? Quit'; sure = setTimeout(calm, 3000); });
$('out').tabIndex = -1; // i spillet er tastene til å spille med
// Knappen ut er bare framme når musa er fri. Ellers er det pausen som er veien ut.
document.addEventListener('pointerlockchange', () => { if (!vr && game.running) { $('out').hidden = Boolean(document.pointerLockElement); calm(); } });

function setBusy(busy) {
  for (const b of [$('play'), ...$('modes').children, ...$('stops').children]) b.disabled = busy;
}

// Kan ikke nettleseren lagre, må spilleren få vite det før de har spilt i to timer.
function warn() {
  if (window.forgetful && !$('problem').textContent) $('problem').textContent = 'This browser is not saving. Your game is lost when you close the page.';
}

async function enter(bane, resume = null, then = null) {
  game.resume = resume;
  game.meter?.start();
  $('problem').textContent = '';
  setBusy(true);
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
    then?.(game.quest);
    $('problem').textContent = '';
  } catch (error) {
    leave();
    if (renew(error)) return;
    $('problem').textContent = navigator.onLine === false || /fetch/i.test(error.message) ? 'No internet. Check the wifi and try again.' : /webgl|context/i.test(error.message) ? 'The graphics stopped. Reload the page and try again.' : vr ? `The headset did not start the game. Press Enter VR again. (${error.message})` : `The game did not start. Press Play again. (${error.message})`;
  }
  setBusy(false);
}
$('play').addEventListener('click', () => { if (window.appStart?.session) enter(bane); else askFirst(() => enter(bane)); }); // i appen spør tavla inne i spillet
$('mac').addEventListener('click', () => {
  $('fetch').hidden = !$('fetch').hidden;
  $('mac').ariaExpanded = String(!$('fetch').hidden);
});

// --- Måleren. Den er av til noen slår den på her, og da er ikke koden lastet heller. ---

let measuring = null; // maaler.js

function drawMeter() {
  const on = Boolean(game.meter);
  $('meter').textContent = on ? 'Meter: on' : 'Meter: off';
  $('meter').ariaPressed = String(on);
  $('measured').hidden = !on;
  $('measured').replaceChildren(...(on ? [measuring.report(), wipe()] : []));
}

// Sletter tallene. Den må trykkes to ganger, så ingen gjør det uten å mene det.
function wipe() {
  const button = document.createElement('button');
  button.textContent = 'Clear the numbers';
  let sure = false;
  button.addEventListener('click', () => {
    if (!sure) { sure = true; button.textContent = 'Tap again to clear'; return; }
    game.meter.wipe();
    drawMeter();
  });
  return button;
}

async function startMeter() {
  measuring ??= await import('./maaler.js');
  game.meter ??= new measuring.Meter(game, () => $('version').textContent, TESTING); // på testdager er den alltid på, uten tall foran øynene
  drawMeter();
}

$('meter').addEventListener('click', async () => {
  const on = !game.meter;
  try { on ? localStorage.setItem(METER, '1') : localStorage.removeItem(METER); } catch { /* da gjelder valget bare til siden lukkes */ }
  if (on) {
    await startMeter().catch(() => { $('problem').textContent = 'The meter did not load. Check the wifi.'; });
  } else {
    game.meter.dispose();
    game.meter = null;
    drawMeter();
  }
});

// Kartene må være hentet før man trykker, for brillene slipper bare inn rett etter et trykk.
// Noen av dem er nye hver gang, så de hentes igjen når du kommer ut.
async function fetchModes() {
  await Promise.all(MODES.map(async ({ key }) => { modes[key] = await loadMap(key).catch(() => null); }));
  $('modes').replaceChildren(...MODES.filter(({ key }) => modes[key]).map((mode) => {
    const button = document.createElement('button');
    const open = isOpen(mode.key);
    const note = open ? noteOf(mode) : unreleased(mode.key) ? hintOf(mode.key) : `Locked. ${hintOf(mode.key)}.`;
    button.textContent = mode.name;
    button.classList.toggle('locked', !open);
    if (note) {
      const small = document.createElement('small');
      small.textContent = note;
      button.append(small);
    }
    if (open) button.addEventListener('click', () => careFirst(() => enter(modes[mode.key])));
    else button.setAttribute('aria-disabled', 'true');
    return button;
  }));
  $('guest').hidden = !anyLocked();
  $('modes').hidden = $('modesname').hidden = !$('modes').children.length;
}

voiceSwitch($('voice'), $('voicepanel'));
helpSwitch($('helps'), $('helpspanel'), $('choices'));
reportButton($('wrong'), $('wrongpanel'));

$('guest').addEventListener('click', () => { letGuestIn(); fetchModes(); });

// På testdager har hver bane sin knapp.
async function fetchStops() {
  if (!TESTING) return;
  const banes = await Promise.all(STOPS.map(({ map: key }) => loadMap(key).catch(() => null)));
  $('stops').replaceChildren(...STOPS.map(({ name, trip = null, then }, i) => {
    const button = document.createElement('button');
    button.textContent = `${i + 1}. ${name}`;
    button.disabled = !banes[i];
    button.addEventListener('click', () => careFirst(() => enter(banes[i], trip, then)));
    return button;
  }));
  $('stopsname').before($('modesname'), $('modes')); // modusene skal prøves først
  $('stops').hidden = $('stopsname').hidden = false;
}

// Ligger siden åpen i bakgrunnen, hentes siste utgave når man kommer tilbake til den.
let left = 0;
const idle = () => !game.running && !$('play').disabled && $('fetch').hidden;
const newest = keepNew($('version'), idle);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (left && Date.now() - left > AWAY && idle()) location.reload();
});

drawKeys();
try { if (TESTING || localStorage.getItem(METER)) startMeter().catch(() => {}); } catch { /* da er den av */ }
holdAll();
game.onScreen.listen(resting);
await findSaved();
await first();
if (!phone) fetchStart(() => game.running || $('play').disabled).catch(() => {});
if (await window.appStart?.ready && window.appStart.session) $('play').click(); // appen går rett inn
await fetchModes();
HuntGame.prepare('gladiator').catch(() => {}); // så det er klart når man trykker
fetchStops();
warn();
if (vr) navigator.storage?.persist?.().catch(() => {}); // så brillene ikke sletter turen når det blir trangt
