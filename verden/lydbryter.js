// Lyden av og på med ett trykk, for alt i spillet på én gang. Praten med vennene går utenom, så den styres bare av Voice chat.
import { onSetting } from './innstillinger.js';

const STORE = 'chimps.stille';
const ways = new WeakMap(); // én vei ut for hver lydmaskin
const gates = new Set();
const listeners = [];
let quiet = false;
try { quiet = Boolean(localStorage.getItem(STORE)); } catch { /* da er lyden på */ }

export const muted = () => quiet;
export const onMuted = (f) => listeners.push(f);

export function setMuted(on) {
  if (quiet === on) return;
  quiet = on;
  try { on ? localStorage.setItem(STORE, '1') : localStorage.removeItem(STORE); } catch { /* da gjelder det til siden lukkes */ }
  for (const gate of gates) gate.gain.setTargetAtTime(on ? 0 : 1, gate.context.currentTime, 0.03);
  for (const f of listeners) f(on);
}

// Hit skal alt som lages av lyd i spillet, i stedet for rett til høyttalerne.
export function speakers(context) {
  let gate = ways.get(context);
  if (!gate) {
    gate = new GainNode(context, { gain: quiet ? 0 : 1 });
    gate.connect(context.destination);
    ways.set(context, gate);
    gates.add(gate);
  }
  return gate;
}

// Stiller du på musikken eller lydene i menyen, vil du høre dem.
onSetting((id) => { if (id === 'music' || id === 'sound') setMuted(false); });
