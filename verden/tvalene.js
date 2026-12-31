// APEduction TV uten noen i brillene: en datastyrt ape kjemper i den ekte arenaen, og nettsiden styrer den som ellers. Se tv/alene.js.
// Spillet er det samme og bestemmer alt, men tegner ingenting. Bildet lages av rammen med kartet og øynene (tvrunde.js), som får de samme meldingene som fra brillene.
import { loadMap } from './bane.js';
import { HuntGame } from '../monstre/jaktspill.js';

const asked = new URLSearchParams(location.search);
const place = asked.get('sted') ?? 'gladiator';
const [HOST, SIDE] = [0, 3]; // plassene i det rommet vi later som vi er i
const say = (m) => parent.postMessage({ alene: m }, location.origin);

// Apene. speed er meter i sekundet, reach hvor nær de går, rest sekunder mellom slagene, steps hvor ofte de viker unna et angrep, brave hvor mange monstre de tåler rundt seg.
const APES = {
  pip: { name: 'Pip', speed: 3, reach: 2, rest: 1.05, dodge: 0.75, brave: 1, starts: 'Do I really have to go in there?', hit: 'I did that? I DID THAT!', ouch: 'I knew it. I KNEW it!', learnt: (m) => `I am watching you, ${m}!`, flees: 'Nope. Nope. Nope!' },
  bo: { name: 'Bo', speed: 2.3, reach: 1.7, rest: 1.25, dodge: 0.3, brave: 4, starts: 'Bo hungry. Bo fight first.', hit: 'Bo wins. Snack time?', ouch: 'That tickled. A lot.', learnt: (m) => `Bo remember ${m}.`, flees: 'Bo go this way now.' },
  kiki: { name: 'Kiki', speed: 3.6, reach: 1.9, rest: 0.8, dodge: 0.55, brave: 2, starts: 'Cameras on me? Good!', hit: 'Did you film that?', ouch: 'Do NOT show that again!', learnt: (m) => `Same trick again, ${m}? Please.`, flees: 'This is called strategy!' },
};
const who = APES[asked.get('hvem')] ?? APES.kiki;
const NEAR = 2.5;     // så nær må et monster være for at slaget når
const DANGER = 3.2;   // og så nær når apen vurderer å vike
const TALKS = 6;      // sekunder mellom hver gang apen sier noe
const [EDGE, MIDDLE] = [13, [33, 34]]; // så langt fra midten går den

const game = new HuntGame(document.getElementById('view'));
for (const what of ['startTrip', 'whisk', 'lock', 'shudder', 'advise']) game[what] = () => {};
game.context = new AudioContext();
game.context.resume = async () => {};
game.context.suspend();
game.renderer.render = () => {};

const { room, tv } = game.together;
Object.defineProperties(room, { inside: { get: () => true }, alone: { get: () => true } });
for (const what of ['post', 'pose', 'back', 'dress', 'sayOwner', 'leave', 'leaveOpen']) room[what] = () => {};
Object.assign(room, { state: 'inne', seat: HOST, boss: HOST });
room.tell = (k, d, to) => { if (k === 'tv' && (to === undefined || to === SIDE)) say({ t: 'm', k, d, f: HOST }); };

let quiet = 0;
const talks = (words) => { if (!words || quiet > 0) return; quiet = TALKS; say({ t: 'sier', name: who.name, words }); };

// --- Apen ---

const known = {}; // hvor mange ganger hvert slag har tatt den. Den husker, og viker oftere neste gang
const brain = { rest: 1, roll: 0, side: 1, dodging: 0, lives: null, felled: 0, last: null };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function thinks(delta) {
  const { chapter } = game.quest;
  const { head, body, forward, sword } = game;
  quiet -= delta;
  const foes = game.monsters.filter((m) => m.away <= 0 && m.health > 0).map((m) => ({ m, at: m.hunter, far: flat(m.hunter, head) })).sort((a, b) => a.far - b.far);
  const [first] = foes;
  if (brain.lives !== null && game.quest.lives < brain.lives) {
    const kind = brain.last;
    if (kind) { known[kind] = (known[kind] ?? 0) + 1; quiet = 0; talks(known[kind] > 1 ? who.learnt(kind) : who.ouch); }
  }
  if ((chapter.felled ?? 0) > brain.felled && Math.random() < 0.5) talks(who.hit);
  Object.assign(brain, { lives: game.quest.lives, felled: chapter.felled ?? 0 });
  if (!first) { if (chapter.prize && !chapter.prize.taken && chapter.prize.position) walk(chapter.prize.position, 0.2, delta); return; }
  brain.last = first.m.name;
  const close = foes.filter((f) => f.far < DANGER).length;
  const turn = Math.atan2(-(first.at.x - head.x), -(first.at.z - head.z)) - Math.atan2(-forward.x, -forward.z);
  const off = Math.atan2(Math.sin(turn), Math.cos(turn));
  body.rotation.y += off * Math.min(1, delta * 6);
  // Viker den? Den bestemmer seg to ganger i sekundet.
  if ((brain.roll -= delta) < 0) {
    brain.roll = 0.5;
    const wary = Math.min(0.95, who.dodge + 0.15 * (known[first.m.name] ?? 0));
    if (first.far < DANGER && Math.random() < wary && brain.rest > 0.25) { brain.dodging = 0.45; brain.side = Math.random() < 0.5 ? -1 : 1; }
    if (close > who.brave) { brain.dodging = 0.9; if (Math.random() < 0.3) talks(who.flees); }
  }
  const [dx, dz] = [(first.at.x - head.x) / (first.far || 1), (first.at.z - head.z) / (first.far || 1)];
  if ((brain.dodging -= delta) > 0) go(-dx * 0.7 + dz * brain.side, -dz * 0.7 - dx * brain.side, who.speed * 1.15 * delta);
  else if (first.far > who.reach) go(dx, dz, Math.min(who.speed * delta, first.far - who.reach + 0.05));
  brain.rest -= delta;
  if (first.far < NEAR && Math.abs(off) < 0.45 && brain.rest < 0) { sword.slash(); brain.rest = who.rest * (0.8 + Math.random() * 0.5); }
}

function walk(to, near, delta) { const d = flat(to, game.head); if (d > near) go((to.x - game.head.x) / d, (to.z - game.head.z) / d, who.speed * delta); }

function go(x, z, far) {
  const { head, body } = game;
  const [mx, mz] = [head.x + x * far - MIDDLE[0], head.z + z * far - MIDDLE[1]];
  const out = Math.hypot(mx, mz);
  const k = out > EDGE ? EDGE / out : 1;
  body.position.x += MIDDLE[0] + mx * k - head.x;
  body.position.z += MIDDLE[1] + mz * k - head.z;
}

const step = game.step.bind(game);
game.step = (delta) => { if (!(delta > 0)) return; if (game.quest?.chapter && !game.scare) thinks(delta); step(delta); };

// --- Nettsiden ---

addEventListener('message', ({ data, origin, source }) => {
  const m = data?.side;
  if (origin !== location.origin || source !== parent || !m) return;
  if (m.t === 'jeg' && !tv.on) { room.tvs.add(SIDE); tv.came(SIDE, m.me); tv.letIn(); talks(who.starts); }
  if (m.t === 'm' && m.k === 'tv' && m.d && typeof m.d === 'object') tv.heard(m.d, SIDE);
});

try {
  await game.open(await loadMap(place));
  game.resetSword({ owned: true, power: 1 });
  say({ t: 'klar' });
} catch (error) { console.error(error); say({ t: 'feil' }); }
Object.assign(globalThis, asked.has('prove') && { game, known });
