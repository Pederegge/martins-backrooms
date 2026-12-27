// Vennene snakker apespråk: ett rop fra en ekte ape for hver stavelse, i takt med replikken, og ordene i en liten boble over hodet. De ler også, hver med sin egen latter.
// Bare ekte opptak, aldri datastemmer (Peder 27.12.2026). Lydene er apesprak.mp3, laget av apesprak_spill.py, og venn-<hvem>-latter<nr>.mp3.
// chatter(game, vennen, 'hei'), eller chatter(game, 'pip', 'hei', stedet). Med 'deg' kommer det fra din egen munn, uten boble.
import * as THREE from 'three';
import { load } from './lyd.js';
import { pick } from './smaatt.js';

const NAMES = ['bo', 'kiki', 'pip']; // samme nummer som i FRIENDS i apeliv.js
const LINES = {
  pip: { hei: ['Hey! Over here!', 'Wait for me!'], jubel: ['We did it!', 'Ha! It worked!'], kom: ['Come on, come on!', 'This way!'], undring: ['Whoa. Look at that.'], redd: ['What was that?', 'Oh no, oh no!'], hjelp: ['Help!'] },
  bo: { hei: ['Hey, little buddy.'], jubel: ['Too easy!', 'Good job!'], kom: ['This way.', 'Up you go!'], undring: ['Wow. That is big.'], redd: ['Get behind me!'], hjelp: ['Let go of me!'] },
  kiki: { hei: ['There you are!'], jubel: ['Again! Again!', 'Did you see that?'], kom: ['Catch me!', 'Come on, jump!'], undring: ['So pretty.'], redd: ['I do not like this.'], hjelp: ['Do not let go!'] },
  deg: { jubel: ['Woo hoo!'], undring: ['Wow!'], redd: ['No, no, no!'], hjelp: ['Kiki!'] },
};
const MOODS = { hei: [1, 1], jubel: [1.1, 0.9], kom: [1.05, 0.95], undring: [0.92, 1.25], redd: [1.15, 0.85], hjelp: [1.2, 0.85] }; // hvor lyst, og hvor lang tid
// Hvor i lydfila de er, sekunder mellom stavelsene, og hvor lenge et rop og det lange ropet til slutt varer.
const FILE = 'apesprak';
const [CUTS, CUT, CALL] = [6, 0.4, 1.2];
const VOICES = { pip: { from: 0, beat: 0.12, long: 0.1, end: 0.35 }, bo: { from: 3.6, beat: 0.18, long: 0.2, end: 0.92 }, kiki: { from: 7.2, beat: 0.2, long: 0.31, end: 0.78 }, deg: { from: 10.8, beat: 0.14, long: 0.14, end: 0.53 } };
const TUNES = [[0.88, 1.12, 1, 1.25], [1, 0.9, 1.2, 1.1], [1.2, 1, 1.12, 0.88], [1, 1.25, 0.94, 1.12]];
const COLOUR = { pip: '#d9a066', bo: '#e2603c', kiki: '#ff86ad' };
const LEVEL = { pip: 1, bo: 1.15, kiki: 1, deg: 0.6, mango: 0.8 };
const [SAME, ANY] = [1.8, 0.7]; // så mange sekunder mellom hver gang den samme sier noe, og mellom to forskjellige. Rop om hjelp kommer alltid
const LAUGHS = 0.45;            // så ofte ler en glad venn med sin egen latter i stedet for å rope som en ape
const STAYS = 1.3;              // så lenge står ordene etter at den er ferdig
const SPEAKS = new URLSearchParams(location.search).has('apesprak'); // av til Peder har sagt ja til lydene. Boblene og latteren er på uansett
const SCREAM = 'sjimp-skrik';
const said = new Map();
let last = -99;

export const nameOf = (id) => NAMES[id];

// Henter lydene, så de kommer med en gang.
export function readyVoices(game) { game.sound?.prepare(FILE, SCREAM, ...['pip', 'bo', 'kiki', 'deg', 'mango'].flatMap((w) => [`venn-${w}-latter1`, `venn-${w}-latter2`])); }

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
  sound.from(`venn-${who}-latter${1 + Math.floor(Math.random() * 2)}`, at, { level: LEVEL[who], rate: 0.97 + 0.06 * Math.random(), reach: who === 'deg' || who === 'mango' ? 2 : 5 });
  return true;
}

// Ropene for en replikk: når de kommer, hvor i fila de er, og hvor lyse de er.
export function phrase(who, text, what) {
  const { from, beat, long, end } = VOICES[who];
  const [tone, slow] = MOODS[what];
  const tune = pick(TUNES);
  const calls = [];
  let at = 0;
  let n = 0;
  for (const word of text.split(/\s+/)) {
    const beats = Math.max(1, (word.replace(/e\b/i, '').match(/[aeiouy]+/gi) ?? []).length);
    for (let i = 0; i < beats; i++, n++) {
      const rate = tone * tune[n % tune.length] * (0.98 + 0.04 * Math.random());
      calls.push({ at, from: from + CUT * Math.floor(Math.random() * CUTS), long, rate });
      at += beat * slow;
    }
    at += (/[.!?,]$/.test(word) ? 0.16 : 0.05) * slow;
  }
  if (/[!?]$/.test(text)) { calls.push({ at, from: from + CUTS * CUT, long: end, rate: tone }); at += end / tone; }
  return { calls, long: at + 0.1 };
}

function speak(sound, who, { calls, long }, at) {
  const { context } = sound;
  const asked = context.currentTime;
  load(context, FILE).then((buffer) => {
    if (sound.stopped || context.currentTime - asked > 1) return;
    const start = context.currentTime + 0.03;
    const way = sound.way(at, who === 'deg' ? 2 : 5);
    const gain = new GainNode(context, { gain: LEVEL[who] });
    gain.connect(way);
    sound.listen(long);
    calls.forEach((c, i) => {
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: c.rate });
      source.connect(gain);
      source.start(start + c.at, c.from, c.long);
      if (i === calls.length - 1) source.onended = () => { gain.disconnect(); way.disconnect(); };
    });
  }).catch(() => {});
}

// Bobla med ordene. Det er bare én, og den hører til den som snakket sist.
const [WIDE, TALL] = [512, 128];
class Bubble {
  constructor() {
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.sprite.renderOrder = 970;
    this.sprite.center.set(0.5, 0);
    this.left = 0;
  }

  show(who, text, mate, seconds) {
    const { pen } = this;
    pen.clearRect(0, 0, WIDE, TALL);
    pen.font = '700 50px ui-rounded, system-ui, sans-serif';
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
    pen.fillText(text, WIDE / 2, 52, WIDE - 56);
    this.map.needsUpdate = true;
    Object.assign(this, { mate, left: seconds, time: 0 });
    mate.chimp.root.parent?.add(this.sprite);
  }

  update(delta, head) {
    if (this.left <= 0) return;
    this.left -= delta;
    this.time += delta;
    const { chimp } = this.mate;
    if (this.left <= 0 || !chimp.root.parent || !chimp.root.visible) { this.left = 0; this.sprite.removeFromParent(); return; }
    const { root } = chimp;
    const { sprite } = this;
    const pop = THREE.MathUtils.smoothstep(this.time, 0, 0.16);
    const far = Math.hypot(root.position.x - head.x, root.position.z - head.z);
    const size = THREE.MathUtils.clamp(far * 0.3, 0.6, 2.2) * (0.7 + 0.3 * pop); // like lett å lese når den er et stykke unna
    sprite.scale.set(size, size * TALL / WIDE, 1);
    sprite.position.set(root.position.x, root.position.y + 1.28 * root.scale.y, root.position.z);
    sprite.material.opacity = pop * THREE.MathUtils.smoothstep(this.left, 0, 0.2);
  }
}
let bubble = null;
export const updateTalk = (delta, head) => bubble?.update(delta, head);

const mouth = new THREE.Vector3();
export function chatter(game, who, what, at = null) {
  const { head, sound } = game;
  const mate = typeof who === 'string' ? null : who;
  const name = mate ? NAMES[mate.who?.id] : who;
  if (name === 'mango') { game.mate?.group.getWorldPosition(mouth); return what === 'latter' && laugh(sound, name, mouth.toArray()); }
  if (!VOICES[name]) return false;
  const place = mate ? [mate.x, mate.chimp.ground + 0.8 * mate.size, mate.z] : name === 'deg' ? [head.x, head.y - 0.12, head.z] : at?.toArray?.() ?? at ?? [head.x, head.y, head.z - 2];
  if (what === 'latter') { if (!laugh(sound, name, place)) return false; }
  else {
    const lines = LINES[name][what];
    if (!lines || !turn(sound, name, what === 'hjelp')) return false;
    const text = pick(lines);
    const said = phrase(name, text, what);
    if (SPEAKS) speak(sound, name, said, place);
    else if (what === 'redd') sound.from('sjimp-klynk2', place, { level: 0.8, rate: { pip: 1.2, bo: 0.88, kiki: 1.08, deg: 1 }[name], reach: 5 });
    if (what === 'hjelp') sound.from(SCREAM, place, { level: 0.8, rate: { pip: 1.2, bo: 0.88, kiki: 1.08, deg: 1 }[name], reach: 5 });
    if (mate) (bubble ??= new Bubble()).show(name, text, mate, said.long + STAYS);
  }
  (mate?.chimp ?? game.me)?.alive?.say(0.9);
  return true;
}

// Når en venn er glad, ler den av og til. Brukes av cry() i apeliv.js.
export const chuckle = (mate, name) => name === 'sjimp-glad' && NAMES[mate.who?.id] && Math.random() < LAUGHS && laugh(mate.sound, NAMES[mate.who.id], [mate.x, mate.chimp.ground + 0.7, mate.z]);
