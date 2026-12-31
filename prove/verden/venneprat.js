// Vennene snakker apespråk: hver har tre eller fire korte lyder, stemt til samme tone, som går i en liten melodi mens ordene skrives ut i en boble over hodet. De ler også, hver med sin egen latter.
// Bare ekte opptak, aldri datastemmer, og disse lydene er valgt av Peder 27.12.2026. Lydene er apesprak3.mp3, laget av apesprak2.py og lydrydd.py, og venn-<hvem>-latter<nr>.mp3.
// chatter(game, vennen, 'hei'), eller chatter(game, 'pip', 'hei', stedet). Med 'deg' kommer det fra din egen munn, uten boble.
import * as THREE from 'three';
import { load } from './lyd.js';
import { pick } from './smaatt.js';

const NAMES = ['bo', 'kiki', 'pip']; // samme nummer som i FRIENDS i apeliv.js
const LINES = {
  pip: { hei: ['Shh. I have a plan.', 'Hey! Over here!'], jubel: ['I am a genius!', 'Ha! It worked!'], kom: ['This way! Trust me.', 'Come on, come on!'], undring: ['Whoa. I want one.'], redd: ['What was that?', 'That was NOT me!'], hjelp: ['Help!'] },
  bo: { hei: ['Hey, Ace.'], jubel: ['Too easy!', 'Is that all?'], kom: ['This way.', 'Try to keep up.'], undring: ['Huh. Big.'], redd: ['Get behind me!'], hjelp: ['Let go of me!'] },
  kiki: { hei: ['Did you miss me?', 'Aww. You missed me!'], jubel: ['Beat that!', 'Nice try, Ace!'], kom: ['Catch me, slowpoke!', 'Got you! Hihi!'], undring: ['Okay. That is pretty.'], redd: ['I do not like this.'], hjelp: ['Do not let go!'] },
  deg: { jubel: ['Woo hoo!'], undring: ['Wow!'], redd: ['No, no, no!'], hjelp: ['Kiki!'] },
};
// Melodien i halvtoner, og hvor lang tid hver stavelse får.
const MOODS = { hei: [[0, 2, 0, 4, 2, 5], 1], jubel: [[0, 4, 7, 4, 9, 7, 12], 0.92], kom: [[0, 0, 5, 0, 7, 5], 0.95], undring: [[0, 2, 4, 7, 9], 1.3], redd: [[5, 6, 5, 8, 6, 9], 0.78], hjelp: [[7, 9, 7, 12], 0.8] };
// I lydfila har hver ape fire plasser til stavelser og så ett rop til slutt. beat er sekunder mellom stavelsene, end er hvor lenge ropet varer.
const FILE = 'apesprak3';
const [CUTS, CUT, CALL] = [4, 0.25, 0.65];
const VOICES = { pip: { place: 0, beat: 0.1, end: 0.22 }, bo: { place: 1, beat: 0.17, end: 0.49 }, kiki: { place: 2, beat: 0.13, end: 0.2 }, deg: { place: 3, beat: 0.14, end: 0.13 } };
export const COLOUR = { pip: '#d9a066', bo: '#e2603c', kiki: '#ff86ad', mango: '#e9a92c', fremmed: '#8b98a0' };
const LEVEL = { pip: 1, bo: 1.15, kiki: 1, deg: 0.6, mango: 0.8 };
const [SAME, ANY] = [1.8, 0.7]; // så mange sekunder mellom hver gang den samme sier noe, og mellom to forskjellige. Rop om hjelp kommer alltid
const LAUGHS = 0.45;            // så ofte ler en glad venn med sin egen latter i stedet for å rope som en ape
const [MIRTH, DEEP] = [1.3, 2.3]; // så lenge rister kroppen av latter. Bo ler tungt og lenge
// Når en venn forteller noe, og når de bare småprater: så langt unna høres den på sitt høyeste, i meter, og så mye er igjen av lydene i rommet og av musikken.
const [STORY, CHAT] = [[16, 0.45, 0.12], [8, 0.6, 0.2]];
const STAYS = 1.3;              // så lenge står ordene etter at den er ferdig
const SCREAM = 'sjimp-skrik';
const said = new Map();
let last = -99;

export const nameOf = (id) => NAMES[id];

// Henter lydene, så de kommer med en gang.
// Lydfila med latteren til en venn, nummer 1 eller 2. Den til Bo er vårt eget opptak, valgt av Peder 28.12. Filene 1 til 4 var eldre forsøk som ikke dugde.
export const laughFile = (who, n = 1) => `venn-${who}-latter${who === 'bo' ? n + 4 : n}`;
export function readyVoices(game) { game.sound?.prepare(FILE, SCREAM, ...['pip', 'bo', 'kiki', 'deg', 'mango'].flatMap((w) => [laughFile(w), laughFile(w, 2)])); }

// Er det plass til at den sier noe nå?
function turn(sound, who, always) {
  if (!sound) return false;
  const now = sound.context.currentTime;
  if (now < last) { last = -99; said.clear(); } // en ny lydklokke
  if (!always && (now - last < ANY || now - (said.get(who) ?? -99) < SAME)) return false;
  last = now;
  said.set(who, now);
  return true;
}

function laugh(sound, who, at) {
  if (!turn(sound, who)) return false;
  sound.from(laughFile(who, 1 + Math.floor(Math.random() * 2)), at, { level: LEVEL[who], rate: 0.97 + 0.06 * Math.random(), reach: who === 'deg' || who === 'mango' ? 2 : 5 });
  return true;
}

// Lydene for en replikk: når de kommer, hvor i fila de er, og hvor lyse de er. words er når hvert ord begynner, så teksten kan følge med.
export function phrase(who, text, what) {
  const { place, beat, end } = VOICES[who];
  const [tune, slow] = MOODS[what];
  const from = place * (CUTS * CUT + CALL);
  const key = 0.97 + 0.06 * Math.random();
  const step = beat * slow;
  const [calls, words] = [[], []];
  let [at, n, last] = [0, 0, -1];
  for (const word of text.split(' ')) {
    words.push(at);
    const beats = Math.max(1, (word.replace(/e\b/i, '').match(/[aeiouy]+/gi) ?? []).length);
    for (let i = 0; i < beats; i++, n++) {
      last = (last + 1 + Math.floor(Math.random() * (CUTS - 1))) % CUTS; // aldri den samme to ganger på rad
      const rate = key * 2 ** (tune[n % tune.length] / 12);
      calls.push({ at, from: from + last * CUT, long: CUT, rate, bend: i === beats - 1 ? 1.12 : 0.95, level: i ? 0.8 : 1 });
      at += step;
    }
    at += step * (/[.!?,]$/.test(word) ? 1.3 : 0.35);
  }
  const talk = at;
  if (/[!?]$/.test(text)) { calls.push({ at, from: from + CUTS * CUT, long: end, rate: key, bend: 1, level: 1 }); at += end; }
  return { calls, words, talk, long: at + 0.1 };
}

function speak(sound, who, { calls, long }, at, [reach, ...aside] = CHAT) {
  const { context } = sound;
  const asked = context.currentTime;
  load(context, FILE).then((buffer) => {
    if (sound.stopped || context.currentTime - asked > 1) return;
    const start = context.currentTime + 0.03;
    const way = who === 'deg' ? sound.way(at, 2) : sound.way(at, reach, sound.talk);
    const gain = new GainNode(context, { gain: LEVEL[who] });
    gain.connect(way);
    sound.give(long, ...aside);
    calls.forEach((c, i) => {
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: c.rate });
      source.playbackRate.setValueAtTime(c.rate, start + c.at);
      source.playbackRate.linearRampToValueAtTime(c.rate * c.bend, start + c.at + c.long / c.rate);
      source.connect(new GainNode(context, { gain: c.level })).connect(gain);
      source.start(start + c.at, c.from, c.long);
      if (i === calls.length - 1) source.onended = () => { gain.disconnect(); way.disconnect(); };
    });
  }).catch(() => {});
}

// Bobla med ordene. Det er bare én, og den hører til den som snakket sist.
const [WIDE, TALL] = [640, 128];
class Bubble {
  constructor() {
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); // teksten vises også om en vegg er litt i veien
    this.sprite.renderOrder = 970;
    this.sprite.center.set(0.5, 0);
    this.left = 0;
  }

  show(who, text, mate, seconds, words) {
    Object.assign(this, { who, words, text: text.split(' '), shown: 0, mate, left: seconds, time: 0 });
    this.draw(1);
    mate.chimp.root.parent?.add(this.sprite);
  }

  // Tegner de første ordene. Bobla er like stor hele tiden.
  draw(count) {
    const { pen, who } = this;
    const text = this.text.join(' ');
    this.shown = count;
    pen.clearRect(0, 0, WIDE, TALL);
    pen.font = '700 50px ui-rounded, system-ui, sans-serif';
    const fits = Math.min(1, (WIDE - 70) / pen.measureText(text).width); // en lang setning får mindre bokstaver
    if (fits < 1) pen.font = `700 ${Math.floor(50 * fits)}px ui-rounded, system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const wide = Math.min(WIDE - 12, pen.measureText(text).width + 52);
    const x = (WIDE - wide) / 2;
    pen.beginPath();
    pen.roundRect(x, 8, wide, 84, 34);
    pen.moveTo(WIDE / 2 - 14, 90);
    pen.lineTo(WIDE / 2, 116);
    pen.lineTo(WIDE / 2 + 14, 90);
    pen.lineWidth = 6;
    pen.strokeStyle = COLOUR[who];
    pen.stroke();
    pen.fillStyle = '#fdf8ea';
    pen.fill();
    pen.fillStyle = '#2a2018';
    pen.textAlign = 'left';
    pen.fillText(this.text.slice(0, count).join(' '), x + 26, 52);
    this.map.needsUpdate = true;
  }

  update(delta, head) {
    if (this.left <= 0) return;
    this.left -= delta;
    this.time += delta;
    const { chimp } = this.mate;
    if (this.left <= 0 || !chimp.root.parent || !chimp.root.visible) { this.left = 0; this.sprite.removeFromParent(); return; }
    const count = this.words.filter((at) => at <= this.time).length;
    if (count > this.shown) this.draw(count);
    const { root } = chimp;
    const { sprite } = this;
    const pop = THREE.MathUtils.smoothstep(this.time, 0, 0.16);
    const far = Math.hypot(root.position.x - head.x, root.position.z - head.z);
    const size = THREE.MathUtils.clamp(far * 0.375, 0.75, 2.75) * (0.7 + 0.3 * pop); // like lett å lese når den er et stykke unna
    sprite.scale.set(size, size * TALL / WIDE, 1);
    sprite.position.set(root.position.x, root.position.y + 1.28 * root.scale.y, root.position.z);
    sprite.material.opacity = pop * THREE.MathUtils.smoothstep(this.left, 0, 0.2);
  }
}
let bubble = null;
let aside = null; // apene i lobbyen har sin egen, så ropene til Mango ikke tar plassen
export const updateTalk = (delta, head) => { bubble?.update(delta, head); aside?.update(delta, head); };

// Vennen sier akkurat dette, med melodien what. Hold det under rundt 22 tegn, så det får plass i bobla.
export function talk(game, mate, text, what = 'hei') {
  const name = NAMES[mate?.who?.id];
  if (!name) return;
  turn(game.sound, name, true);
  const said = phrase(name, text, what);
  speak(game.sound, name, said, [mate.x, mate.chimp.ground + 0.8 * mate.size, mate.z]);
  (bubble ??= new Bubble()).show(name, text, mate, said.long + STAYS, said.words);
  mate.chimp.alive?.say(0.9);
}

// Vennen sier det som står i teksten midt i bildet, uten egen boble. Svarer hvor lenge det varer, og null når den nettopp har sagt noe annet.
export function voice(game, who, text, what, mates = []) {
  const mate = mates.find((m) => NAMES[m.who?.id ?? m.id] === who);
  const { head, forward, sound } = game;
  if (!turn(sound, who, what === 'redd')) return 0;
  const said = phrase(who, text.replace('\n', ' '), what);
  speak(sound, who, said, mate ? [mate.x, mate.chimp.ground + 0.8 * mate.size, mate.z] : [head.x + 1.5 * forward.x, head.y, head.z + 1.5 * forward.z], STORY);
  mate?.chimp.alive?.say(0.9);
  return said.long;
}

// Mango roper fra buret, i en boble over det. root er stedet, og words er når hvert ord kommer.
export function bubbleAt(root, text, seconds, words) { (bubble ??= new Bubble()).show('mango', text, { chimp: { root } }, seconds, words); }
// En fremmed mumler noe. root er der den står.
export function mutterAt(root, text, seconds) { (aside ??= new Bubble()).show('fremmed', text, { chimp: { root } }, seconds, text.split(' ').map((_, i) => 0.12 * i)); }

const mouth = new THREE.Vector3();
export function chatter(game, who, what, at = null) {
  const { head, sound } = game;
  const mate = typeof who === 'string' ? null : who;
  const name = mate ? NAMES[mate.who?.id] : who;
  if (name === 'mango') { game.mate?.group.getWorldPosition(mouth); return what === 'latter' && laugh(sound, name, mouth.toArray()); }
  if (!VOICES[name]) return false;
  const place = mate ? [mate.x, mate.chimp.ground + 0.8 * mate.size, mate.z] : name === 'deg' ? [head.x, head.y - 0.12, head.z] : at?.toArray?.() ?? at ?? [head.x, head.y, head.z - 2];
  if (what === 'latter') {
    if (!laugh(sound, name, place)) return false;
    if (mate) mate.mirth = name === 'bo' ? DEEP : MIRTH;
  }
  else {
    const lines = LINES[name][what];
    if (!lines || !turn(sound, name, what === 'hjelp')) return false;
    const text = pick(lines);
    const said = phrase(name, text, what);
    speak(sound, name, said, place);
    if (what === 'hjelp') sound.from(SCREAM, place, { level: 0.8, rate: { pip: 1.2, bo: 0.88, kiki: 1.08, deg: 1 }[name], reach: 5 });
    if (mate) (bubble ??= new Bubble()).show(name, text, mate, said.long + STAYS, said.words);
  }
  (mate?.chimp ?? game.me)?.alive?.say(0.9);
  return true;
}

// Når en venn er glad, ler den av og til. Brukes av cry() i apeliv.js.
export const chuckle = (mate, name) => {
  if (name !== 'sjimp-glad' || !NAMES[mate.who?.id] || Math.random() >= LAUGHS || !laugh(mate.sound, NAMES[mate.who.id], [mate.x, mate.chimp.ground + 0.7, mate.z])) return false;
  mate.mirth = NAMES[mate.who.id] === 'bo' ? DEEP : MIRTH;
  return true;
};
