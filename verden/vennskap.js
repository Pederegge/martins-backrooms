// Det Pip, Bo og Kiki husker om deg: klemmer, slag i hånda, gaver, og hva dere har gjort sammen. Ligger bare i nettleseren.
// Jo mer dere har gjort, jo lengre blir håndhilsenen, og av og til sier de noe om det. Hva de gjør med det, står i vennedag.js.
import { TESTING } from './tester.js';

const STORE = TESTING ? 'chimps.vennskap.test' : 'chimps.vennskap';
const COUNTS = ['hugs', 'fives', 'gifts', 'games', 'wins', 'races', 'jams', 'sits'];
const MOST = 9999;
const LONGEST = 3;       // så mange slag blir håndhilsenen til slutt
const EACH = 4;          // og så mange ganger må du slå før det kommer ett til

let all = null;
function read() {
  if (all) return all;
  let t = null;
  try { t = JSON.parse(localStorage.getItem(STORE)); } catch { /* da blir dere kjent på nytt */ }
  all = [0, 1, 2].map((id) => {
    const b = t?.[id] ?? {};
    const out = { last: typeof b.last === 'string' ? b.last : null, said: Array.isArray(b.said) ? b.said.filter((s) => typeof s === 'string').slice(-40) : [] };
    for (const k of COUNTS) out[k] = Number.isInteger(b[k]) && b[k] > 0 ? Math.min(MOST, b[k]) : 0;
    return out;
  });
  return all;
}
const write = () => { try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { /* da huskes det bare til du lukker spillet */ } };

export const bond = (id) => read()[id];

// Noe dere gjorde sammen. what er et av ordene i COUNTS, og last er det siste som skjedde, så de kan snakke om det neste gang.
export function shared(id, what, last = null) {
  const b = bond(id);
  if (!b) return;
  if (COUNTS.includes(what)) b[what] = Math.min(MOST, b[what] + 1);
  if (last) b.last = last;
  write();
}

// Så mange slag er håndhilsenen deres nå.
export const slaps = (id) => Math.min(LONGEST, 1 + Math.floor(bond(id).fives / EACH));

// Minnene: ordene er korte, og hvert av dem sies bare én gang til alle er brukt opp.
const LINES = {
  0: [['Copies of me? As if.'], ['Was that the hard part?'], ['I could eat a guard.'], ['You drum OK.', (b) => b.jams > 1], ['We won. Then I ate.', (b) => b.wins > 0], ['You burn. I eat.', (b) => b.gifts > 1], ['Good spot. No talking.', (b) => b.sits > 3], ['My hand still hurts.', (b) => b.fives > 5]],
  1: [['Took you long enough!'], ['I had a plan, you know.'], ['Sitting? Boring!'], ['You run like Bo.', (b) => b.races > 0], ['Rematch? Scared?', (b) => b.jams + b.races > 3], ['We won! Mostly me.', (b) => b.wins > 0], ['OK. This is nice.', (b) => b.sits > 2], ['Do not tell Bo. Hug?', (b) => b.hugs > 3]],
  2: [['I was NOT scared.'], ['I hacked it. Twice!'], ['Watch Bo. Watch this.'], ['Secret mix. Do not ask.', (b) => b.gifts > 0], ['We won! My plan.', (b) => b.wins > 0], ['I think better up here.', (b) => b.sits > 2], ['You are my best plan.', (b) => b.hugs + b.fives > 8]],
};
export function memory(id) {
  const b = bond(id);
  const can = LINES[id].filter(([, when]) => !when || when(b)).map(([words]) => words);
  let left = can.filter((w) => !b.said.includes(w));
  if (!left.length) { b.said = []; left = can; }
  const words = left[Math.floor(Math.random() * left.length)];
  b.said.push(words);
  write();
  return words;
}

// Det siste dere gjorde sammen, og så er det brukt opp.
export function lately(id) { const b = bond(id); const { last } = b; if (last) { b.last = null; write(); } return last; }
