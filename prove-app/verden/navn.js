// Hvem som spiller på disse brillene. Alle har et spillernavn fra første stund, og resultatene føres på det av seg selv. Ingen skriver noe.
// Hver spiller har en nøkkel på tre tegn, som lå her fra før navnene kom, og som står ved rundene i toppliste.js. Den vises aldri.
// Selve navnet står i samlet.js. Er dere flere som deler brillene, bytter dere på tavla i lobbyen, se rangtavle.js.
const STORE = 'chimps.navn';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const LATEST = 3;        // sekunder beskjeden om plassen venter på at det blir stille

const fine = (w) => typeof w === 'string' && /^[A-Z0-9]{3}$/.test(w);
const list = (words) => (Array.isArray(words) ? words.filter(fine) : []);
let guest = null;        // når nettleseren ikke lagrer noe

function read() {
  try {
    const { now, recent } = JSON.parse(localStorage.getItem(STORE)) ?? {};
    return { now: fine(now) ? now : null, recent: list(recent) };
  } catch { return { now: null, recent: [] }; }
}

// Bytter til en spiller, eller lager en ny når who mangler.
export function play(who = null) {
  const { recent } = read();
  while (!who || (recent.includes(who) && !arguments[0])) who = Array.from({ length: 3 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  guest = who;
  try { localStorage.setItem(STORE, JSON.stringify({ now: who, recent: [who, ...recent.filter((n) => n !== who)] })); } catch { /* da huskes det bare til siden lukkes */ }
  return who;
}

// Den som spiller nå.
export const playing = () => read().now ?? guest ?? play();

const listeners = [];
// f kalles når en runde er ført på noen, og svarer med spillernavnet.
export function onNamed(f) { listeners.push(f); }

let news = null;         // plassen du nettopp fikk

// Kalles av toppliste.js når en runde kommer på lista. then får nøkkelen til den som spilte.
export function ask(place, then) {
  const who = playing();
  then(who);
  news = { place, name: listeners.map((f) => f(who)).find(Boolean), late: 0 };
}

// Plassen du nettopp fikk, når den står på kortet i rundetavle.js i stedet for å bli sagt.
export function newPlace() { const place = news?.place ?? 0; news = null; return place; }

// Kalles i hvert bilde når du kan bevege deg. Sier hvilken plass du fikk, når den forrige beskjeden er borte.
export function placed(game, delta) {
  if (!news || (game.note?.visible && (news.late += delta) < LATEST)) return;
  const { place, name } = news;
  news = null;
  game.say(place === 1 ? `High score list:\n${name}\ntakes the lead!` : `High score list:\n${name}\nis number ${place}.`, 4);
}
