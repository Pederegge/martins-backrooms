// Slår på nyeste.js før resten av spillet lastes, så gamle og nye filer aldri blandes.
// Stopper lastingen, prøver siden på nytt av seg selv én gang, uten nyeste.js. Går det heller ikke, sier den hvorfor.
import { freshCode } from './hentnytt.js';

const STILL = 15_000; // så lenge kan det stå helt stille før vi prøver på nytt
const TRIED = 'apeduction.forsok';
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const HEADSET = /OculusBrowser|Quest/.test(navigator.userAgent);

const STEPS = {
  files: 'The game files did not load. Check the wifi.',
  graphics: HEADSET ? 'The graphics did not start. Restart the headset.' : 'Turn on graphics acceleration in your browser, or try Chrome.',
  headset: 'The headset did not answer. Restart the headset.',
  map: 'The first place did not load. Check the wifi.',
};

function tried(set) {
  try {
    if (set === false) sessionStorage.removeItem(TRIED);
    else if (set) sessionStorage.setItem(TRIED, '1');
    return sessionStorage.getItem(TRIED) === '1';
  } catch {
    return true; // uten minne kan vi ikke telle forsøk, og da skal siden ikke laste om og om igjen
  }
}

const second = tried();
const worker = navigator.serviceWorker;
worker?.addEventListener('message', ({ data }) => { if (data === 'old') $('problem').textContent = 'No wifi. This can be an older version.'; });

async function freshFiles() {
  if (!worker || worker.controller || second) return;
  const inControl = new Promise((done) => worker.addEventListener('controllerchange', done, { once: true }));
  await worker.register(new URL('./nyeste.js', import.meta.url));
  await inControl;
}

async function dropWorker() {
  const all = await worker?.getRegistrations() ?? [];
  const ours = new URL('./', import.meta.url).href;
  await Promise.all(all.filter((one) => one.scope === ours).map((one) => one.unregister()));
}

// Side.js skriver hvor langt den er kommet, i data-at på body.
const step = () => document.body.dataset.at ?? 'files';
const ready = () => !$('play').disabled;

let over = false;
let files = 0;
let moved = Date.now();
let last = step();
try {
  new PerformanceObserver((list) => {
    files += list.getEntries().length;
    moved = Date.now();
    if (step() === 'files' && !over) $('about').textContent = `Loading ${files}`;
  }).observe({ type: 'resource', buffered: true });
} catch { /* uten teller går det bare på tid */ }

async function failed(error) {
  if (over || ready()) return;
  over = true;
  clearInterval(watch);
  // Grafikk som ikke starter, blir ikke bedre av å laste siden på nytt.
  if (!second && step() !== 'graphics' && tried(true)) {
    await Promise.race([dropWorker().catch(() => {}), wait(2000)]);
    if (step() === 'files') await freshCode(); // gamle og nye filer kan være blandet
    await wait(1500); // er tjeneren opptatt, trenger den en liten pause
    location.reload();
    return;
  }
  tried(false);
  $('play').textContent = 'Try again';
  $('play').disabled = false;
  // Våkner spillet likevel etterpå, har side.js satt sin egen tekst på knappen.
  $('play').addEventListener('click', () => { if ($('play').textContent === 'Try again') location.reload(); });
  $('about').textContent = STEPS[step()];
  $('older').hidden = false;
  window.trouble?.(`Stopped at ${step()}, ${files} files. ${error?.message ?? 'No answer'}`);
}

const watch = setInterval(() => {
  if (ready()) {
    clearInterval(watch);
    tried(false);
    return;
  }
  if (step() !== last) {
    last = step();
    moved = Date.now();
  }
  if (Date.now() - moved > STILL && !document.hidden) failed();
}, 250);
// Mens siden er skjult, står alt stille. Det skal ikke telle.
document.addEventListener('visibilitychange', () => { moved = Date.now(); });

// Virker det ikke, starter spillet likevel.
await Promise.race([freshFiles().catch(() => {}), wait(3000)]);
await import('./side.js').catch(failed);
