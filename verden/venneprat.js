// Latter og små utrop fra de fire apene, hver med sin egen stemme, og latteren til Mango. Lydene heter venn-<hvem>-<hva>.mp3.
// chatter(game, 'pip', 'latter', stedet) eller chatter(game, vennen, 'latter'). Fra deg selv kommer det fra din egen munn.
import * as THREE from 'three';

const NAMES = ['bo', 'kiki', 'pip']; // samme nummer som i FRIENDS i apeliv.js
const SAYS = ['latter', 'hei', 'jubel', 'kom', 'undring', 'redd', 'hjelp'];
const HAS = { pip: SAYS, bo: SAYS, kiki: SAYS, deg: ['latter', 'jubel', 'undring', 'redd', 'hjelp'], mango: ['latter'] };
const LEVEL = { pip: 1, bo: 1.15, kiki: 1, deg: 0.6, mango: 0.8 };
const [SAME, ANY] = [1.8, 0.7]; // så mange sekunder mellom hver gang den samme sier noe, og mellom to forskjellige. Rop om hjelp kommer alltid
const LAUGHS = 0.45;            // så ofte ler en glad venn med sin egen latter i stedet for å rope som en ape
const said = new Map();
let last = -99;

export const nameOf = (id) => NAMES[id];

// Henter lydene, så de kommer med en gang.
export function readyVoices(game, who = Object.keys(HAS)) {
  game.sound?.prepare(...who.flatMap((w) => HAS[w].flatMap((what) => (what === 'latter' ? [`venn-${w}-latter1`, `venn-${w}-latter2`] : [`venn-${w}-${what}`]))));
}

function speak(sound, who, what, at, rate = 1) {
  if (!sound || !HAS[who]?.includes(what)) return false;
  const now = sound.context.currentTime;
  if (now < last) { last = -99; said.clear(); } // en ny lydklokke
  if (what !== 'hjelp' && (now - last < ANY || now - (said.get(who) ?? -99) < SAME)) return false;
  last = now;
  said.set(who, now);
  sound.from(`venn-${who}-${what}${what === 'latter' ? 1 + Math.floor(Math.random() * 2) : ''}`, at, { level: LEVEL[who], rate: rate * (0.97 + 0.06 * Math.random()), reach: who === 'deg' || who === 'mango' ? 2 : 5 });
  return true;
}

const mouth = new THREE.Vector3();
export function chatter(game, who, what, at = null) {
  const { head, sound } = game;
  if (who === 'deg') { game.me?.alive?.say(0.6); return speak(sound, who, what, [head.x, head.y - 0.12, head.z]); }
  if (who === 'mango') { game.mate?.group.getWorldPosition(mouth); return speak(sound, who, what, mouth.toArray()); }
  if (typeof who === 'string') return speak(sound, who, what, at?.toArray?.() ?? at ?? [head.x, head.y, head.z - 2]);
  who.chimp.alive.say(0.9);
  return speak(sound, NAMES[who.who?.id], what, [who.x, who.chimp.ground + 0.7 * (who.who?.size ?? 1), who.z]);
}

// Når en venn er glad, ler den av og til. Brukes av cry() i apeliv.js.
export const chuckle = (mate, name) => name === 'sjimp-glad' && mate.who?.id !== undefined && Math.random() < LAUGHS && speak(mate.sound, NAMES[mate.who.id], 'latter', [mate.x, mate.chimp.ground + 0.7, mate.z]);
