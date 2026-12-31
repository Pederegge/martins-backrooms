// Det spilleren kan stille på selv, i startmenyen og i pausemenyen. Hvert valg har noen få trinn, og det første i bruk er det vanlige.
// Fila henter ingenting fra resten av spillet. De som bruker et valg, spør med setting('navn') når de trenger det.
const STORE = 'chimps.innstillinger';

// steps er navnet på trinnet og tallet det gir. usual er trinnet man begynner på.
const LOUD = [['Off', 0], ['Low', 0.4], ['Normal', 1], ['Loud', 1.5]];
export const SETTINGS = [
  { id: 'help', name: 'HELP FROM MANGO', steps: [['Off', 0], ['Asks first', 1], ['Always', 2]], usual: 1 },
  { id: 'music', name: 'MUSIC', steps: LOUD, usual: 2 },
  { id: 'sound', name: 'SOUNDS', steps: LOUD, usual: 2 },
  { id: 'look', name: 'LOOK SPEED', steps: [['Slow', 0.6], ['Normal', 1], ['Fast', 1.6], ['Very fast', 2.4], ['Very slow', 0.35]], usual: 1, screen: true },
  { id: 'view', name: 'VIEW', steps: [['Narrow', 62], ['Normal', 72], ['Wide', 84]], usual: 1, screen: true },
  { id: 'invert', name: 'UP AND DOWN', steps: [['Normal', 1], ['Swapped', -1]], usual: 0, screen: true },
  { id: 'motion', name: 'CAMERA MOTION', steps: [['Off', 0], ['On', 1]], usual: 1, screen: true },
  { id: 'turn', name: 'TURNING', steps: [['Small steps', 30], ['Big steps', 45], ['Smooth', 0]], usual: 0, vr: true },
  { id: 'comfort', name: 'COMFORT', steps: [['Off', 0], ['On', 1], ['Extra, if you get dizzy', 2]], usual: 1, vr: true },
  { id: 'rumble', name: 'RUMBLE', steps: [['Off', 0], ['Soft', 0.5], ['Normal', 1]], usual: 2, vr: true },
];

const listeners = [];
let mine = null;

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da er alt som vanlig */ }
  mine = Object.fromEntries(SETTINGS.map(({ id, steps, usual }) => [id, Number.isInteger(s?.[id]) && steps[s[id]] ? s[id] : usual]));
  return mine;
}

const of = (id) => SETTINGS.find((s) => s.id === id);

// Tallet som gjelder.
export const setting = (id) => of(id).steps[read()[id]][1];

// Hvor mye du snur deg per dytt med stikka, i grader, eller 0 når det går jevnt. Med mest komfort går det alltid i steg.
export const turning = () => setting('turn') || (setting('comfort') > 1 ? 30 : 0);

// Navnet på trinnet, til menyen.
export const settingName = (id) => of(id).steps[read()[id]][0];

// Går til neste trinn, og til det første etter det siste.
export function stepSetting(id) {
  read()[id] = (mine[id] + 1) % of(id).steps.length;
  try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til siden lukkes */ }
  for (const f of listeners) f(id);
}

export function onSetting(f) { listeners.push(f); }
