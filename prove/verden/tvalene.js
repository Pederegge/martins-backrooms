// APEduction TV uten noen i brillene: en datastyrt ape kjemper i den ekte arenaen, og nettsiden styrer den som ellers. Se tv/alene.js.
// Spillet er det samme og bestemmer alt, men tegner ingenting. Bildet lages av rammen med kartet og øynene (tvrunde.js), som får de samme meldingene som fra brillene.
import { loadMap } from './bane.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { Guard } from './tvaleneborg.js';

const asked = new URLSearchParams(location.search);
const place = asked.get('sted') === 'overlev' ? 'overlev' : 'gladiator';
const BUILD = place === 'overlev';
const [HOST, SIDE] = [0, 3]; // plassene i det rommet vi later som vi er i
const say = (m) => parent.postMessage({ alene: m }, location.origin);

// Apene. speed er meter i sekundet, reach hvor nær de går, rest sekunder mellom slagene, steps hvor ofte de viker unna et angrep, poses hvor lenge de jubler for seg selv etter en seier, og da er de lette å ta, brave hvor mange monstre de tåler rundt seg.
const APES = {
  pip: { name: 'Pip', speed: 3, reach: 1.8, rest: 1.7, dodge: 0.4, poses: 0.9, brave: 2, starts: 'Do I really have to go in there?', hit: ['I did that? I DID THAT!', 'My eyes were closed!', 'Sorry! Sorry. Sorry!', 'One less thing to run from.', 'Was that my sword?'], ouch: ['I knew it. I KNEW it!', 'Not the face!', 'Can we stop now?'], learnt: 'I know what you do now, {m}!', flees: 'Nope. Nope. Nope!', wins: 'I lived. Somebody write that down!', loses: 'Told you. I told ALL of you!' },
  bo: { name: 'Bo', speed: 2.3, reach: 1.4, rest: 2, dodge: 0.08, poses: 1.6, brave: 9, starts: 'Bo hungry. Bo fight first.', hit: ['Bo wins. Snack time?', 'Crunch.', 'Bo not even sweating.', 'That one was small.', 'Next!'], ouch: ['That tickled. A lot.', 'Hey! Bo was dancing!', 'Rude.'], learnt: 'Bo remember you, {m}.', flees: 'Bo go this way now.', wins: 'All gone. Now dinner.', loses: 'Bo lie down a little.' },
  kiki: { name: 'Kiki', speed: 3.6, reach: 1.6, rest: 1.3, dodge: 0.2, poses: 2.2, brave: 3, starts: 'Cameras on me? Good!', hit: ['Did you film that?', 'Again, but in slow motion!', 'That was my good side.', 'Next one, please!', 'Hello, front row!'], ouch: ['Do NOT show that again!', 'My hair!', 'That was a stunt. On purpose.'], learnt: 'Same trick again, {m}? Please.', flees: 'This is called strategy!', wins: 'And THAT is a finale!', loses: 'Cut! We go again!' },
};
// Det de sier når Produsenten gjør noe: et ekstra monster, en banan, et liv, et kraftkort, sinne, reklame, spaken helt opp, og når den knekker.
const ANSWERS = {
  pip: { en: ['Another one? ANOTHER one?', 'Who sent that? Send it back!'], skall: ['A banana? Is it a trap?', 'Do not slip, Pip. Do not slip.'], liv: ['A heart! For ME?', 'Oh thank you, thank you!'], evne: ['What does this button do?', 'Is it safe? Is it?'], raseri: ['Why are they ANGRY?!'], reklame: ['Yes! Ads! I love ads!'], spak: ['No no no, not the lever!', 'Put it down! PUT IT DOWN!'], brekk: ['I broke it? I broke the LEVER!', 'HA! No more lever!'], mistet: ['Ow! Are you happy now?'] },
  bo: { en: ['More food!', 'Bo has two hands.'], skall: ['Banana! Oh. Only the peel.', 'Who ate the inside?'], liv: ['Bo feels big again.', 'Heart taste good.'], evne: ['Shiny! Bo take it.', 'Bo push all buttons.'], raseri: ['They shout. Bo shout more.'], reklame: ['Snack break.'], spak: ['Bo like it loud!', 'More! MORE!'], brekk: ['Bo broke the lever. Oops.', 'Lever was weak.'], mistet: ['Bo not ready!'] },
  kiki: { en: ['One more? Get my good side!', 'Send two next time!'], skall: ['Slapstick? Fine. I can work with that.', 'Watch the shoes!'], liv: ['My fans love me!', 'Take two!'], evne: ['Now THAT is a prop!', 'Special effects? Yes!'], raseri: ['Drama! Finally!'], reklame: ['I was in the MIDDLE of something!'], spak: ['Is that all you have got?', 'Turn it UP!'], brekk: ['I broke your toy! Roll it again!', 'THAT is how you end a scene!'], mistet: ['Cut! CUT!'] },
};
let figure = 'kiki'; // utseendet, så hendene i bildet er de riktige. Siden sier hvem det er når den er valgt, for stedet begynner å komme før det
let who = APES[figure];
const NEAR = 2.5;     // så nær må et monster være for at slaget når
const DANGER = 3.2;   // og så nær når apen vurderer å vike
const LEARNS = 4;     // så mange ganger lærer den av det samme monsteret
const WAVES = (nr) => Math.min(5, nr + 2); // bølger i sendingen: tre i den første, og fra den tredje slutter den med en boss
const BOW = 1.4;      // sekunder fra sendingen er slutt til alt står stille og venter
const TALKS = 6;      // sekunder mellom hver gang apen sier noe
const [EDGE, MIDDLE] = [13, [33, 34]]; // så langt fra midten går den

const game = new HuntGame(document.getElementById('view'));
for (const what of ['startTrip', 'whisk', 'lock', 'shudder', 'advise']) game[what] = () => {};
game.context = new AudioContext();
game.context.resume = async () => {};
game.context.suspend();
game.renderer.render = () => {};

const { room, tv } = game.together;
tv.always = true;
Object.defineProperties(room, { inside: { get: () => true }, alone: { get: () => true } });
for (const what of ['post', 'pose', 'back', 'dress', 'sayOwner', 'leave', 'leaveOpen']) room[what] = () => {};
Object.assign(room, { state: 'inne', seat: HOST, boss: HOST });
// «ute» er når arenaen settes opp på nytt. Siden skal ikke tro at apen gikk hjem.
room.tell = (k, d, to) => { if (k === 'tv' && d?.a === 'gjor') answers(d.k, d); if (d?.k !== 'ute' && k === 'tv' && (to === undefined || to === SIDE)) say({ t: 'm', k, d: d.a === 'er' ? { ...d, kurv: 0 } : d.a === 'syn' ? { ...d, y: figure } : d, f: HOST }); }; // kurven er for dem som spiller sammen

let quiet = 0;
const talks = (words, kind) => { if (!words || quiet > 0) return; quiet = TALKS; say({ t: 'sier', name: who.name, words, kind }); }; // {m} i ordene er navnet på monsteret, som siden kjenner
let had = '';
const one = (list) => { const free = list.filter((o) => o !== had); had = free[Math.floor(Math.random() * free.length)]; return had; };

// --- Apen ---

let nr = 1; // hvilken sending dette er for den apen
let over = false, still = 0, calm = true; // calm: første bølge venter til Produsenten har rørt noe, for på nettet kan kartet bruke lang tid på å komme
const OPENS = 40; // så lenge har man til resten når man først er i gang
const BUILDS = 60; // og så lenge til å bygge før den første bølgen i Build to survive
const known = {}; // hvor mange ganger hvert slag har tatt den. Den husker, og viker oftere neste gang
const brain = { rest: 1, roll: 0, side: 1, dodging: 0, poses: 0, lives: null, felled: 0, last: null, ended: null, circle: 1, round: 1, spot: null, hitter: null, press: 0 };
// Apen hører hva Produsenten gjør, og svarer.
function answers(k, d) {
  const [what] = [k === 'spak' ? (d.v > 2 ? 'spak' : null) : k];
  const list = ANSWERS[figure][what];
  if (!list || (what === 'spak' && brain.dared === tv.studio?.floor)) return; // spaken svarer den på én gang i hver bølge
  if (what === 'spak') brain.dared = tv.studio?.floor;
  if (['spak', 'brekk', 'mistet', 'liv', 'evne'].includes(what)) quiet = Math.min(quiet, 0);
  talks(one(list));
}
let guard = null; // apen i Build to survive
// Det Produsenten har sendt inn til den, går den og henter når det er trygt nok, og et liv også når det ikke er det.
function gift(first) {
  const { items } = game.quest;
  const all = (items ?? []).filter((i) => i.gift && !i.taken && (i.mesh ?? i.root)?.position);
  return all.find((i) => i.kind === 'liv' && game.quest.lives < 3) ?? (!first || first.far > 4.5 ? all[0] : null) ?? null;
}
// Siden har valgt hvem som skal spille, hvilken sending den er på, og hva den husker.
function casts(m) {
  figure = Object.hasOwn(APES, m.hvem) ? m.hvem : 'kiki';
  who = APES[figure];
  nr = Math.max(1, Math.min(99, Math.floor(Number(m.nr)) || 1));
  for (const [k, n] of Object.entries(m.husker ?? {})) if (n > 0) known[k] = Math.min(LEARNS, n);
  if (BUILD) guard = new Guard(game, figure, (words, kind) => talks(words, kind));
}
const keeps = () => say({ t: 'husk', nr, known });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function thinks(delta) {
  const { chapter } = game.quest;
  const { head, body, forward, sword } = game;
  quiet -= delta;
  const foes = game.monsters.filter((m) => m.away <= 0 && m.health > 0).map((m) => ({ m, at: m.hunter, far: flat(m.hunter, head) })).sort((a, b) => a.far - b.far);
  const [first] = foes;
  if (brain.lives !== null && game.quest.lives < brain.lives) {
    const kind = brain.hitter ?? brain.last;
    if (kind) { brain.poses = 0; known[kind] = Math.min(LEARNS, (known[kind] ?? 0) + 1); keeps(); quiet = 0; talks(known[kind] > 1 ? who.learnt : one(who.ouch), kind); }
  }
  if ((chapter.felled ?? 0) > brain.felled) { brain.poses = who.poses; if (Math.random() < 0.5) talks(one(who.hit)); }
  Object.assign(brain, { lives: game.quest.lives, felled: chapter.felled ?? 0 });
  // Feirer den, står den og snurrer til publikum. Et slag i ryggen vekker den.
  if ((brain.poses -= delta) > 0) { body.rotation.y += delta * 4; return; }
  if (!first) { if (chapter.prize && !chapter.prize.taken && chapter.prize.mesh) walk(chapter.prize.mesh.position, 0.15, delta); else { const present = gift(null); if (present) walk((present.mesh ?? present.root).position, 0.15, delta); else roams(delta); } return; }
  brain.last = first.m.name;
  brain.hitter = foes.find((f) => f.m.attack)?.m.name ?? brain.hitter; // den som slo, ikke bare den som står nærmest
  // Har den fått en evne, bruker den den når de kommer nær.
  if ((brain.press -= delta) < 0 && first.far < 6 && game.skills.owned.size) { brain.press = 2.5; game.pressUse(); }
  const present = gift(first);
  if (present) { const to = (present.mesh ?? present.root).position; walk(to, 0.2, delta); brain.rest -= delta; if (first.far < NEAR && brain.rest < 0) { sword.slash(); brain.rest = who.rest; } return; }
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
  else if (brain.rest > 0.2) { // mellom slagene går den rundt monsteret, i stedet for å stå og vente
    if ((brain.circle -= delta) < 0) { brain.circle = 0.8 + Math.random() * 1.6; brain.round = -brain.round; }
    go(dz * brain.round, -dx * brain.round, who.speed * 0.45 * delta);
  }
  brain.rest -= delta;
  if (first.far < NEAR && Math.abs(off) < 0.45 && brain.rest < 0) { sword.slash(); brain.rest = who.rest * (0.8 + Math.random() * 0.5) * (tv.studio?.lever > 1 ? 0.7 : 1); } // når spaken er oppe, tar den i mer
}

// Venter den, går den rundt på sanden, stopper og ser opp på publikum, og går videre.
function roams(delta) {
  const { head, body, forward } = game;
  const spot = brain.spot ??= { x: MIDDLE[0], z: MIDDLE[1], stays: 0 };
  const far = flat(spot, head);
  const turns = (x, z, how) => { const a = Math.atan2(-x, -z) - Math.atan2(-forward.x, -forward.z); body.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, delta * how); };
  if (far > 0.6) { turns(spot.x - head.x, spot.z - head.z, 3); walk(spot, 0.5, delta * 0.55); return; }
  turns(head.x - MIDDLE[0], head.z - MIDDLE[1], 2.5);
  if ((spot.stays -= delta) < 0) { const [a, r] = [Math.random() * Math.PI * 2, 4 + Math.random() * (EDGE - 5)]; brain.spot = { x: MIDDLE[0] + Math.cos(a) * r, z: MIDDLE[1] + Math.sin(a) * r, stays: 0.8 + Math.random() * 1.8 }; }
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

// Sendingen er over når bølgene er tatt, eller når apen er slått ut. Så venter alt til Produsenten vil ha en til.
function shows() {
  const { studio, ratings } = tv;
  const { chapter } = game.quest;
  if (studio && !studio.solo) {
    studio.solo = true;
    Object.defineProperty(studio, 'sight', { get: () => { const sight = Reflect.get(Object.getPrototypeOf(studio), 'sight', studio); return BUILD ? { ...sight, full: sight.over && sight.won } : { ...sight, over, full: over }; } });
  }
  if (BUILD) {
    if (!still && chapter.over && ratings?.book.x) { still = BOW; over = true; quiet = 0; talks(chapter.nuts > 0 ? who.wins : one(['Every coconut. GONE!', who.loses])); }
    return;
  }
  if (!over && chapter.state === 'premie' && chapter.wave >= WAVES(nr)) { over = true; ratings.book.n = 1; nr++; keeps(); quiet = 0; talks(who.wins); }
  if (!still && ratings?.book.x && brain.ended !== ratings.book.r) { brain.ended = ratings.book.r; still = BOW; if (!over) { quiet = 0; talks(who.loses); } }
}

const tonight = () => { if (BUILD) { say({ t: 'sier', name: 'Tonight', words: `Five waves. ${who.name} guards ten golden coconuts. You build the traps!`, long: true }); quiet = 5; return; } const n = WAVES(nr); say({ t: 'sier', name: `Show ${nr}`, words: `${n} waves${n === 5 ? ', and a boss at the end' : ''}. Keep ${who.name} alive!`, long: true }); quiet = 5; };

const step = game.step.bind(game);
game.step = (delta) => {
  if (!(delta > 0) || (still && (still = Math.max(0.001, still - delta)) <= 0.001)) return;
  const show = game.quest?.chapter;
  if (calm && show?.state === 'pause') { if (BUILD) { if (!show.waves) show.left = 100; } else if (!show.wave) show.wait = 100; }
  if (game.quest?.chapter) { if (!game.scare && !over) { if (!BUILD) thinks(delta); else if (guard) { quiet -= delta; guard.update(delta); } } shows(); }
  step(delta);
};

async function begins() {
  await game.open(await loadMap(place));
  if (BUILD) guard?.begins(100); else game.resetSword({ owned: true, power: 1 });
  Object.assign(brain, { rest: 1, roll: 0, dodging: 0, poses: 0, lives: null, felled: 0, last: null });
  over = false;
  calm = true;
  still = 0;
}

// --- Nettsiden ---

let chosen = null;
const picked = new Promise((ok) => { chosen = ok; });
addEventListener('message', ({ data, origin, source }) => {
  const m = data?.side;
  if (origin !== location.origin || source !== parent || !m) return;
  if (m.t === 'hvem') { casts(m); chosen(); return; }
  if (m.t === 'bilde') { globalThis.tvlett?.free(); return; } // det levende bildet er framme, så nå kan resten hentes
  if (m.t === 'mer') { if (still && still <= 0.001) begins().then(tonight).catch((error) => { console.error(error); say({ t: 'feil' }); }); return; }
  if (m.t === 'jeg' && !tv.on) { room.tvs.add(SIDE); tv.came(SIDE, m.me); tv.letIn(); tonight(); setTimeout(() => talks(guard?.words.start ?? who.starts), 6000); }
  if (m.t === 'm' && m.k === 'tv' && m.d && typeof m.d === 'object') {
    if (calm && m.d.a === 'gjor' && m.d.k !== 'niva') { calm = false; const { chapter } = game.quest; if (BUILD) { if (!chapter.waves) chapter.left = BUILDS; } else if (chapter.state === 'pause' && !chapter.wave) chapter.wait = OPENS; }
    if (guard && m.d.a === 'gjor' && m.d.k === 'bygg' && Math.random() < 0.4) guard.built();
    tv.heard(m.d, SIDE);
  }
});

try {
  await begins();
  globalThis.tvlett?.hold();
  say({ t: 'bygd' });
  await picked;
  guard?.begins(100);
  say({ t: 'klar' });
} catch (error) { console.error(error); say({ t: 'feil' }); }
Object.assign(globalThis, asked.has('prove') && { game, known });
