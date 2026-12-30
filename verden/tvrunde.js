// Det spilleren i brillene ser i Gladiator, Boss rush og Build to survive, vist på mobilen eller datamaskinen til TV-sjefen. Se tvblikk.js, som gjør det samme i Endless halls.
// Det sendes ingen video. Siden spiller den samme runden som en venn i rommet ville gjort, og får høre det samme som vennen. Kroppen er borte, og hodet er der spilleren har sitt.
import * as THREE from 'three';
import { loadMap } from './bane.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { Squad } from './medspillere.js';
import { Handful, unpack } from './ihaanden.js';

const place = new URLSearchParams(location.search).get('sted');
const say = (what) => parent.postMessage({ blikk: what }, location.origin);
const FOLLOWS = 14; // hvor fort blikket går dit hodet er. Meldingene kommer ti ganger i sekundet
const FAR = 4;      // meter. Lenger enn det er et hopp, og da er det bare å være der
const JUMPS = 2.5;  // og så langt for de andre apene
const STRIKE = 0.9; // sekunder et slag fra en av dem varer
const HER = 1;      // sekunder mellom hver gang spilleren «sier» at den er her og leder runden
const LOST = 2;     // sekunder etter at runden er tapt her, før vi begynner på nytt hvis spilleren er i gang igjen
const [HOST, SELF] = [0, 3]; // plassene i det rommet vi later som vi er i
const vector = (a, i = 0) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]);

const game = new HuntGame(document.getElementById('view'));
const nothing = () => {};
for (const what of ['startScare', 'startTrip', 'whisk', 'say', 'sayPlain', 'lock', 'shudder', 'advise', 'pressLight', 'hurt']) game[what] = nothing;
game.context = new AudioContext();
game.context.resume = async () => {};
game.context.suspend();

// Rommet: spilleren og deg. Ingenting du gjør, sendes noe sted.
const { room } = game.together;
Object.defineProperties(room, { inside: { get: () => true }, alone: { get: () => false } });
for (const what of ['tell', 'post', 'pose', 'back', 'dress', 'sayOwner', 'leave', 'leaveOpen']) room[what] = nothing;
Object.assign(room, { state: 'inne', seat: SELF, boss: HOST });
room.people.set(HOST, { seat: HOST, me: null });
game.together.send = nothing;

let now = null;
let beat = 0;
let lost = 0;
let held = null;
const [eye, turn, goal] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];

function look() {
  if (!now) return;
  game.body.rotation.set(0, 0, 0);
  game.camera.quaternion.copy(turn);
  game.body.position.copy(eye).sub(game.camera.position);
  game.body.updateMatrixWorld(true);
  game.head.copy(eye);
  game.forward.set(0, 0, -1).applyQuaternion(turn);
}

const hand = (h) => h && { position: vector(h), direction: vector(h, 3), up: vector(h, 6) };
const palms = () => Object.fromEntries([['L', now?.l], ['R', now?.r]].filter(([, h]) => h).map(([side, h]) => [side, hand(h)]));
const hands = game.readHands.bind(game);
game.readHands = () => (now?.l || now?.r ? palms() : hands());

// Våpnene, slik vennene ser dem.
function carries() {
  const { me } = game;
  if (!me?.figure || !now) return;
  if (held?.guest.body !== me) { held?.update(false); held = new Handful({ seat: HOST, body: me }, game.scene); }
  Object.assign(held.guest, { hands: palms(), head: eye, facing: turn, forward: game.forward, upward: new THREE.Vector3(0, 1, 0).applyQuaternion(turn) });
  const things = unpack(now.b);
  held.place(things, things, 1);
  held.update(true);
}

// De datastyrte apene i arenaen: de samme som hos spilleren, og de går og slår når de gjør det der.
function lead(team) {
  if (!team || team.led) return;
  Object.assign(team, { led: true, apart: nothing, land: nothing, zap: nothing });
  team.update = (delta) => {
    Squad.prototype.update.call(team, delta);
    const rows = now?.m ?? [];
    team.follow(rows.map(([name]) => name));
    for (const bot of [...team.bots]) {
      if (team.bots.find((b) => b.name === bot.name) !== bot) { bot.dispose(); continue; } // den samme kan være på vei inn to ganger
      const row = rows.find(([name]) => name === bot.name);
      if (!row) continue;
      const [, x, z, down, foe] = row;
      if (Math.hypot(x - bot.x, z - bot.z) > JUMPS) Object.assign(bot.chimp.root.position, { x, z });
      Object.assign(bot, { armed: game.quest.chapter.state !== 'sverd', floored: down === 1 });
      const m = game.monsters[foe];
      if (m?.away <= 0 && bot.act?.name !== 'strike' && bot.struck !== foe) bot.stop('strike', STRIKE, { foe: m });
      bot.struck = foe;
      bot.update(delta, game.head, bot.floored ? team.lie(bot, delta) : { x, z, speed: 3, close: 0.25 });
    }
  };
}

const step = game.step.bind(game);
game.step = (delta) => {
  const { chapter } = game.quest ?? {};
  if (now) {
    const to = vector(now.h);
    goal.fromArray(now.h, 3).normalize();
    const k = to.distanceTo(eye) > FAR ? 1 : 1 - Math.exp(-delta * FOLLOWS);
    eye.lerp(to, k);
    turn.slerp(goal, k);
    if ((beat -= delta) < 0) { beat = HER; hears('her', { g: chapter?.net.ground, c: true, z: 0, n: 1e5, o: 1e5, b: true, r: true }); }
    lost = chapter?.over && now.e.some(([a]) => a === 'stand') ? lost + 0.5 : chapter?.over ? lost : 0;
    if (lost > LOST) location.reload(); // spilleren er i gang med en ny runde
  }
  lead(chapter?.team);
  look();
  step(delta);
  look();
  carries();
};

const hears = (a, more) => game.quest?.chapter?.net?.take({ ...more, a }, HOST);

// De andre spillerne i rommet. De får plass 1 og 2 her, samme hvilken de har i det ekte rommet.
const others = new Map();
function friends(m) {
  const seat = m.f ?? m.seat;
  if (m.t === 'hei') { for (const p of m.who ?? []) friends({ ...p, t: 'inn' }); return; }
  if (m.t === 'borte') { if (others.has(seat)) { room.take(JSON.stringify({ t: 'borte', seat: others.get(seat), boss: HOST })); others.delete(seat); } return; }
  if (!others.has(seat)) {
    const free = [1, 2].find((s) => ![...others.values()].includes(s));
    if (!free) return;
    others.set(seat, free);
    room.take(JSON.stringify({ t: 'inn', seat: free, name: m.name }));
  }
  const at = others.get(seat);
  if (m.me) room.take(JSON.stringify({ t: 'jeg', f: at, me: m.me }));
  if (m.t === 'p') room.take(JSON.stringify({ ...m, f: at }));
}

addEventListener('message', ({ data, origin, source }) => {
  if (origin !== location.origin || source !== parent || !data) return;
  const { syn, rom } = data;
  if (rom) friends(rom);
  if (syn?.g === place && game.quest?.chapter?.net) {
    const first = !now;
    now = syn;
    if (first) { eye.copy(vector(syn.h)); turn.fromArray(syn.h, 3).normalize(); hears('her', { g: game.quest.chapter.net.ground, c: true, z: 0, n: 1e5, o: 1e5, b: true, r: true }); say('klar'); }
    for (const [a, more] of syn.e ?? []) hears(a, more);
  }
});

try {
  if (!['gladiator', 'overlev', 'bossjakt'].includes(place)) throw new Error(`ukjent sted ${place}`);
  await game.open(await loadMap(place));
  say('bygget');
} catch (error) {
  console.error(error);
  say('feil');
}
