// Pokalene for modusene, i bronse, sølv og gull, og hva som skal til for hver. Tallene endres her, og ingen andre steder.
// Runden dømmes når den er slutt, se round() i oppgaver.js. Det du har tatt, skrives ned i funn.js: pokal-gladiator er bronse, pokal-gladiator-2 sølv og pokal-gladiator-3 gull.
import { note, noted } from './funn.js';

export const METALS = [{ name: 'Bronze', tint: '#d58b52', dark: '#a35c2a', light: '#ffd9b0' }, { name: 'Silver', tint: '#d5dde0', dark: '#93a3ab', light: '#ffffff' }, { name: 'Gold', tint: '#ffb91f', dark: '#e89a0c', light: '#fff0b8' }];
const tough = (r) => r.level === 'hard' || r.level === 'legend';

// Hint og prøve for hvert trinn, det letteste først.
export const CUPS = {
  gladiator: [['Reach wave 5', (r) => r.wave >= 5], ['Reach wave 8', (r) => r.wave >= 8], ['Reach wave 12', (r) => r.wave >= 12]],
  duell: [['Get 5 points in one round', (r) => r.score >= 5], ['Get 8 points in one round', (r) => r.score >= 8], ['Get 8 points on hard', (r) => r.score >= 8 && tough(r)]],
  overlev: [['Beat the giant', (r) => r.night >= 5], ['Beat 10 waves', (r) => r.night >= 10], ['Beat 15 waves', (r) => r.night >= 15]],
  kokos: [['Hit 20 targets in one round', (r) => r.hits >= 20], ['Hit 32 targets in one round', (r) => r.hits >= 32], ['Hit 45 targets in one round', (r) => r.hits >= 45]],
  mester: [['Championship: get 500 points', (r) => r.score >= 500], ['Championship: get 1000 points', (r) => r.score >= 1000], ['Championship: get 1800 points', (r) => r.score >= 1800]],
  ting: [['Get 200 points', (r) => r.score >= 200], ['Get 350 points', (r) => r.score >= 350], ['Get 500 points', (r) => r.score >= 500]],
  monsteret: [['Catch 5 apes in one game', (r) => r.caught >= 5 || r.night >= 3], ['Catch 8 apes in one game', (r) => r.caught >= 8], ['Catch 8 apes on hard', (r) => r.caught >= 8 && tough(r)]],
  romning: [['Escape: get to the boat twice in one game', (r) => r.out >= 2], ['Escape: get out twice and free a friend', (r) => r.out >= 2 && r.freed >= 1], ['Escape: get 150 points', (r) => r.score >= 150]],
  uendelig: [['Reach floor 4', (r) => r.floor >= 4], ['Reach floor 7', (r) => r.floor >= 7], ['Reach floor 10', (r) => r.floor >= 10]],
  bossjakt: [['Beat 5 bosses in one run', (r) => r.beaten >= 5], ['Beat 10 bosses in one run', (r) => r.beaten >= 10], ['Beat all 15 bosses', (r) => r.beaten >= 15]],
  ettliv: [['Get home with one life', (r) => r.time > 0]],
  tennis: [['Win a match on the TV', (r) => r.wins >= 1], ['Win 3 matches in one go', (r) => r.wins >= 3], ['Win 6 matches in one go', (r) => r.wins >= 6]],
  brawl: [['Win a fight on the TV', (r) => r.wins >= 1], ['Win 3 fights in one go', (r) => r.wins >= 3], ['Win 6 fights in one go', (r) => r.wins >= 6]],
  frukt: [['Arcade machine: reach level 6', (r) => r.stage >= 6], ['Arcade machine: reach level 10', (r) => r.stage >= 10], ['Arcade machine: reach level 15', (r) => r.stage >= 15]],
  klatre: [['Arcade machine: get 500 points', (r) => r.score >= 500], ['Arcade machine: get 1000 points', (r) => r.score >= 1000], ['Arcade machine: get 2000 points', (r) => r.score >= 2000]],
  loype: [['Swing through the trees in under 0:45', (r) => r.time < 45], ['Swing through the trees in under 0:38', (r) => r.time < 38], ['Swing through the trees in under 0:32', (r) => r.time < 32]],
  loype2: [['Take the high path in under 1:30', (r) => r.time < 90], ['Take the high path in under 1:18', (r) => r.time < 78], ['Take the high path in under 1:08', (r) => r.time < 68]],
};

const idOf = (key, n) => (n ? `pokal-${key}-${n + 1}` : `pokal-${key}`);
export const idsOf = (key) => CUPS[key].map((_, n) => idOf(key, n));

// Hvor langt du er kommet: 0 er ingen pokal, og 3 er gull. Har du gull, har du de andre også.
export const tierOf = (key) => { for (let n = CUPS[key]?.length ?? 0; n > 0; n--) if (noted(idOf(key, n - 1))) return n; return 0; };

// Metallet du ser. En pokal med bare ett trinn er av gull.
const shine = (key, n) => (n && CUPS[key].length === 1 ? 3 : n);
export const shineOf = (key) => shine(key, tierOf(key));

// Runden er slutt. Skriver ned det den er god nok til, og svarer med metallet hvis det var nytt, ellers 0.
export function judge(key, row) {
  const steps = CUPS[key];
  if (!steps) return 0;
  const had = tierOf(key);
  let won = steps.length;
  while (won > had && !steps[won - 1][1](row)) won--;
  if (won <= had) return 0;
  note(...steps.slice(had, won).map((_, i) => idOf(key, had + i)));
  return shine(key, won);
}

// Den neste pokalen du kan ta, eller null når du har gull.
export function nextCup(key) {
  const n = tierOf(key);
  const step = CUPS[key]?.[n];
  return step ? { ...METALS[shine(key, n + 1) - 1], tier: n + 1, hint: step[0] } : null;
}
