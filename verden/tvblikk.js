// Det spilleren i brillene ser, vist på mobilen eller datamaskinen til TV-sjefen. Ligger i en ramme på nettsiden tv/.
// Det sendes ingen video. Siden bygger den samme etasjen av det samme tallet, og får vite hvor hodet, hendene og monstrene er, se sight i tvsjef.js.
// Spillet går som vanlig her, men alt som kan skje med spilleren, er slått av.
import * as THREE from 'three';
import { loadMap } from './bane.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { Studio } from './tvganger.js';

const asked = new URLSearchParams(location.search);
const [floor, seed] = [Number(asked.get('etasje')) || 1, Number(asked.get('tall')) || 1];
const say = (what, more) => parent.postMessage({ blikk: what, ...more }, location.origin);
const FOLLOWS = 14; // hvor fort blikket går dit hodet er. Meldingene kommer ti ganger i sekundet
const FAR = 4;      // meter. Lenger enn det er et hopp, og da er det bare å være der
const vector = (a, i) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]);

const game = new HuntGame(document.getElementById('view'));
const nothing = () => {};
// Ingenting av dette skal skje her: å bli tatt, å reise videre, beskjeder på skjermen og lyd.
for (const what of ['startScare', 'startTrip', 'whisk', 'say', 'sayPlain', 'lock', 'shudder', 'advise']) game[what] = nothing;
game.context = new AudioContext();
game.context.resume = async () => {};
game.context.suspend();

let now = null;   // den siste meldingen
let studio = null;
const [eye, turn, goal] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];

// Setter hodet dit det er i brillene.
function look() {
  if (!now) return;
  game.body.rotation.set(0, 0, 0);
  game.camera.quaternion.copy(turn);
  game.body.position.copy(eye).sub(game.camera.position);
  game.body.updateMatrixWorld(true);
  game.head.copy(eye);
  game.forward.set(0, 0, -1).applyQuaternion(turn);
}

const step = game.step.bind(game);
game.step = (delta) => {
  const { chapter } = game.quest ?? {};
  if (now) {
    const to = vector(now.h, 0);
    goal.fromArray(now.h, 3).normalize();
    const k = to.distanceTo(eye) > FAR ? 1 : 1 - Math.exp(-delta * FOLLOWS);
    eye.lerp(to, k);
    turn.slerp(goal, k);
  }
  if (chapter && now) {
    crew(chapter.pals);
    chapter.run.left = now.t;
    [chapter.run.time, chapter.run.cleared, chapter.run.fruit] = now.n;
    Object.assign(chapter, { dark: now.d === 1, back: Infinity });
    chapter.bane.blackout = Infinity;
    game.quest.lives = now.i;
  }
  look();
  step(delta);
  look();
  if (chapter) { studio ??= new Studio({ game, tech: { fart: 0, sans: 0 }, reward: nothing, learn: nothing }, chapter); if (now?.o) studio.copies(now.o, now.s ?? []); studio.update(delta); }
};

// De datastyrte vennene er de samme som hos spilleren, og går dit de går der.
function crew(pals) {
  pals.follow(now.b.map(([name]) => name));
  for (const bot of [...pals.bots]) {
    if (pals.bots.find((b) => b.name === bot.name) !== bot) { bot.dispose(); continue; } // den samme kan være på vei inn to ganger
    const there = now.b.find(([name]) => name === bot.name);
    if (!there) continue;
    const [, x, z] = there;
    if (Math.hypot(x - bot.x, z - bot.z) > 2.5) { bot.chimp.root.position.x = x; bot.chimp.root.position.z = z; }
    Object.assign(bot, { goes: { x, z, speed: 3, close: 0.25 }, state: 'leter' });
    bot.update = (delta, eye) => Object.getPrototypeOf(bot).update.call(bot, delta, eye, bot.goes);
  }
}

// Hendene, slik brillene har dem. Uten briller viser spillet dem som det pleier.
const hands = game.readHands.bind(game);
game.readHands = () => {
  if (!now?.l && !now?.r) return hands();
  return Object.fromEntries([['L', now.l], ['R', now.r]].filter(([, h]) => h).map(([side, h]) => [side, { position: vector(h, 0), direction: vector(h, 3), up: vector(h, 6) }]));
};

// Monstrene går dit de går hos spilleren, på samme måte som når en venn styrer dem over nett, se Twin i kampnett.js.
function beasts(rows) {
  const { net } = game.quest?.chapter ?? {};
  if (!net) return;
  if (net.twins.length !== game.monsters.length) return; // de lages i det første bildet
  net.update = nothing;
  for (const t of net.twins) {
    const row = rows.find((r) => r[0] === t.i);
    if (!row) continue;
    t.owner = -1;
    t.dress();
    t.show(row);
  }
}

addEventListener('message', ({ data, origin, source }) => {
  if (origin !== location.origin || source !== parent || !data) return;
  if (data.syn && data.syn.g === game.bane?.shared) { const first = !now; now = data.syn; if (first) { eye.copy(vector(now.h, 0)); turn.fromArray(now.h, 3).normalize(); } beasts(now.m); if (first) say('klar'); }
  if (data.gjor === 'port') studio?.does('port', { r: data.r, l: data.l });
  // Et rom med flere: de andre apene kommer med meldingene deres. Den som ses gjennom, er ikke med.
  if (data.rom) game.together.room.take(JSON.stringify(data.rom));
});

try {
  await game.open(await loadMap('uendelig', { floor, seed }));
  say('bygget');
} catch (error) {
  console.error(error);
  say('feil');
}
