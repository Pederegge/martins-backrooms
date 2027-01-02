// Det spilleren i brillene ser i Gladiator, Boss rush og Build to survive, vist på mobilen eller datamaskinen til TV-sjefen. Se tvblikk.js, som gjør det samme i Endless halls.
// Det sendes ingen video. Siden spiller den samme runden som en venn i rommet ville gjort, og får høre det samme som vennen. Kroppen er borte, og hodet er der spilleren har sitt.
import * as THREE from 'three';
import { loadMap } from './bane.js';
import { shared } from './flater.js';
import { HuntGame } from '../monstre/jaktspill.js';
import { PALS, chooseApe } from '../monstre/valgt.js';
import { Drops } from './tvbananer.js';
import { Squad } from './medspillere.js';
import { Handful, unpack } from './ihaanden.js';

const place = new URLSearchParams(location.search).get('sted');
const looks = new URLSearchParams(location.search).get('ape'); // en av vennene, når apen spiller selv (tvalene.js)
if (PALS.includes(looks)) chooseApe(looks);
const say = (what) => parent.postMessage({ blikk: what }, location.origin);
const EVERY = [0.07, 0.3]; // sekunder mellom to meldinger, minst og mest. De kommer omtrent ti ganger i sekundet, og blikket glir jevnt fra den ene til den neste
const FAR = 4;      // meter. Lenger enn det er et hopp, og da er det bare å være der
const JUMPS = 2.5;  // og så langt for de andre apene
const STRIKE = 0.9; // sekunder et slag fra en av dem varer
const LOOKS = 1000;   // millisekunder mellom hver gang vi ser etter noe nytt som skal skjules på kartet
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
game.together.meet(HOST);
game.together.send = nothing;

let now = null;
let beat = 0;
let lost = 0;
let held = null;
let drops = null;
let [things, before] = [[], []]; // det spilleren holder i den siste meldingen, og der det var på vei da den kom
const [eye, turn] = [new THREE.Vector3(), new THREE.Quaternion()];
const glide = { eye: new THREE.Vector3(), turn: new THREE.Quaternion(), at: 1, long: 0.1, since: 0 };

// En ny melding: vi går videre derfra vi er nå, så et slag med sverdet blir en bue og ikke tre stillbilder.
function onward() {
  const s = Math.min(1, glide.at);
  before = things.map((t, i) => { const old = before[i]?.code === t.code && before[i].at === t.at ? before[i] : t; return { ...t, position: old.position.clone().lerp(t.position, s), turn: old.turn.clone().slerp(t.turn, s) }; });
  things = unpack(now.b);
  glide.long += (THREE.MathUtils.clamp(glide.since, ...EVERY) - glide.long) * 0.3;
  Object.assign(glide, { at: 0, since: 0 });
  glide.eye.copy(eye);
  glide.turn.copy(turn);
}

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
  held.place(before, things, Math.min(1, glide.at));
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
game.step = (real) => {
  const delta = film ? film.step(real) : real;
  const { chapter } = game.quest ?? {};
  if (now) {
    const to = vector(now.h);
    glide.since += delta;
    glide.at += delta / (1.1 * glide.long); // litt senere enn den neste ventes, så det ikke stopper opp imellom
    if (to.distanceTo(eye) > FAR) glide.at = 1;
    const s = Math.min(1, glide.at);
    eye.lerpVectors(glide.eye, to, s);
    turn.slerpQuaternions(glide.turn, new THREE.Quaternion().fromArray(now.h, 3).normalize(), s);
    if ((beat -= delta) < 0) { beat = HER; hears('her', { g: chapter?.net.ground, c: true, z: 0, n: 1e5, o: 1e5, b: true, r: true }); }
    lost = chapter?.over && now.e.some(([a]) => a === 'stand') ? lost + 0.5 : chapter?.over ? lost : 0;
    if (lost > LOST) location.reload(); // spilleren er i gang med en ny runde
  }
  lead(chapter?.team);
  if (now?.q) { drops ??= new Drops(game.scene, (x, z) => game.bane.groundAt?.(x, z) ?? game.bane.earth?.(x, z) ?? 0); drops.show(now.q); drops.update(delta); }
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

// Går mobilen tom for grafikkminne, sies det fra, så siden kan prøve på nytt med den lette utgaven.
addEventListener('webglcontextlost', () => say('feil'), true);

// Det spillet i brillene forteller, ti ganger i sekundet.
function sees(syn) {
  if (!game.quest?.chapter?.net) return;
  const first = !now;
  now = syn;
  if (first) { eye.copy(vector(syn.h)); turn.fromArray(syn.h, 3).normalize(); }
  onward();
  if (first) { hears('her', { g: game.quest.chapter.net.ground, c: true, z: 0, n: 1e5, o: 1e5, b: true, r: true }); say('klar'); setTimeout(() => globalThis.tvlett?.free(), 3000); }
  for (const [a, more] of syn.e ?? []) hears(a, more);
  if (syn.o) room.take(JSON.stringify({ t: 'jeg', f: HOST, me: syn.o }));
  room.take(JSON.stringify({ t: 'p', f: HOST, h: syn.h, l: syn.l, r: syn.r, v: syn.l || syn.r ? 1 : 0, g: syn.f, k: game.bane.key, n: Math.round(performance.now()) })); // apen din, sett ovenfra
}

// Reprisen som film. Se tvfilm.js.
let film = null;
async function films(clip) {
  const answers = (what) => parent.postMessage({ film: what }, location.origin);
  try {
    film ??= new (await import('./tvfilm.js')).Film({ game, draw, host: HOST, sees, says: answers });
    answers({ blob: await film.make(clip) });
  } catch (error) { console.error(error); answers({ failed: true }); }
}

addEventListener('message', ({ data, origin, source }) => {
  if (origin !== location.origin || source !== parent || !data) return;
  const { syn, rom } = data;
  if (data.film) { films(data.film); return; }
  if ('utsnitt' in data) frames(data.utsnitt);
  if (rom) friends(rom);
  if (syn?.g === place && !film?.on) sees(syn);
});


// --- Kartet ovenfra ---

// Rammen tegner begge bildene selv når siden ber om det: { utsnitt: { stor: 'kart' | 'oyne', kart: [x, y, bredde, høyde i det hele bildet av stedet], liten: [x, y, bredde, høyde i piksler i rammen] } }.
// Stedet ses skrått ovenfra. full er hvor stort det hele bildet er, og det må være likt i tv/kartet.js, for merkene og fingeren regner med det samme.
const ARENA = { pos: [33, 82, 90], at: [33, 0, 34], fov: 26.5, full: [1700, 1700] };
const VIEWS = { gladiator: ARENA, bossjakt: ARENA, overlev: { pos: [22, 130, 108], at: [79, 1, 108], fov: 33.8, full: [1900, 1800] } };
const CROWNS = [4.4, 9.2]; // meter over bakken i Build to survive: alt høyere er skåret bort, så trekronene ikke skjuler stiene. Ved redet får det være høyere
const sky = new THREE.PerspectiveCamera(30, 1, 5, 400);
sky.layers.enableAll(); // det som hviler fordi spilleren ikke ser det, skal være med her
let cut = null;
const { renderer } = game;
const draw = renderer.render.bind(renderer);
const flying = { value: 0 }; // 1 mens kartet tegnes

// Det som ikke skal være med ovenfra: lysstråler, tekst i lufta, og det som ellers ligger foran alt.
function veils() {
  const out = [];
  game.scene.traverse((o) => {
    if (!o.visible) return;
    const m = [].concat(o.material ?? [])[0];
    if (!m) return;
    if (o.isSprite || m.depthTest === false || m.blending === THREE.AdditiveBlending || (m.transparent && m.uniforms?.uStand)) out.push(o);
    if (m.uniforms?.uFog) hazes.add(m.uniforms.uFog);
    if (place === 'overlev') prune(m);
  });
  return out;
}

// Skjærer bort trekronene, men bare i kartet.
function prune(m) {
  if (m.userData.pruned || !m.fragmentShader?.includes('vec3 throughAir(')) return;
  m.userData.pruned = true;
  m.uniforms.uFlying = flying;
  m.fragmentShader = m.fragmentShader.replace(/vec3 throughAir\(vec3 (\w+), vec3 (\w+)\)\s*\{/, (all, c, p) => `uniform float uFlying;\n${all} if (uFlying > 0.5) { if (${p}.y > ((${p}.x > 58.4 || abs(${p}.z - 114.0) > 6.0) ? ${CROWNS[0].toFixed(1)} : ${CROWNS[1].toFixed(1)})) discard; return ${c}; }`);
  m.needsUpdate = true;
}

let [veiled, looked] = [[], -Infinity];
const hazes = new Set([shared.uFog]); // tåka i hvert stoff
// Plantene bak spilleren er med på kartet.
function whole() {
  for (const p of [game.bane.scenery?.meadow, game.bane.scenery?.thicket]) { const a = p?.around; if (a && !a.whole) { a.whole = true; a.update = (head) => Object.getPrototypeOf(a).update.call(a, head, null); } }
  const { defence } = game.quest?.chapter ?? {}; // tårnene bak spilleren også
  if (defence && defence.game === game) defence.game = Object.assign(Object.create(game), { head: new THREE.Vector3(-100, 2, 114), forward: new THREE.Vector3(1, 0, 0) });
}

// På en mobil er alt lite ovenfra. Derfor er alle på banen, og det som er bygd, tegnet større i kartet, og bare der. De står på det samme stedet.
const LARGER = place === 'overlev' ? 2.2 : 1.75;
const LIT = 0.3;           // lyset ovenfra de får i tillegg, så man ser hvem det er
const BACK = new THREE.Color(place === 'overlev' ? 0x2c3a14 : 0x070a12); // utenfor kanten av stedet
const BUILT = [2.1, 1.4]; // tårnene, og det som ligger på stien
const RINGS = { ape: 0x55e0f2, pal: 0xf2d27a, monster: 0xff5a2e };
const rings = new THREE.Group();
rings.visible = false;
game.scene.add(rings);
const round = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const halo = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const p = c.getContext('2d');
  const g = p.createRadialGradient(64, 64, 0, 64, 64, 63);
  for (const [at, a] of [[0, 0.5], [0.55, 0.28], [0.8, 0.2], [0.86, 0.95], [0.94, 0.95], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`);
  p.fillStyle = g;
  p.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const inks = Object.fromEntries(Object.entries(RINGS).map(([k, color]) => [k, new THREE.MeshBasicMaterial({ map: halo, color, transparent: true, depthWrite: false, fog: false, toneMapped: false })]));

// Gir tilbake det som må til for at alt blir som før.
function enlarge() {
  const { chapter } = game.quest ?? {};
  const undo = [];
  let n = 0;
  const grow = (root, figure, kind, size = 1, wide = 0.75) => {
    const s = 1 + (LARGER - 1) / Math.max(1, size * size);
    const was = root.scale.clone();
    root.scale.multiplyScalar(s);
    undo.push(() => root.scale.copy(was));
    const six = figure?.uniforms?.uSix?.value;
    if (six) { const dark = six.map((v) => v.clone()); six.forEach((v, i) => v.multiplyScalar(1.5).addScalar(i === 2 ? LIT * 1.6 : LIT)); undo.push(() => six.forEach((v, i) => v.copy(dark[i]))); }
    const ring = rings.children[n] ?? new THREE.Mesh(round, inks[kind]);
    if (!ring.parent) rings.add(ring);
    n++;
    ring.material = inks[kind];
    ring.visible = true;
    ring.position.set(root.position.x, root.position.y + 0.08, root.position.z);
    ring.scale.setScalar(wide * size * s);
  };
  const show = (o) => { if (!o.visible) { o.visible = true; undo.push(() => { o.visible = false; }); } };
  const foes = chapter?.horde ? chapter.horde.foes.filter((f) => f.up && f.life > 0).map((f) => f.m) : (game.monsters ?? []).filter((m) => m.away <= 0);
  for (const m of foes) {
    if (!m.root.visible || m.sunk >= 1) continue;
    for (const o of m.figure.meshes) if (o.name === 'Kropp' || !chapter.horde) show(o); // de er skjult når spilleren ikke ser dem
    grow(m.root, m.figure, 'monster', Math.max(1, m.root.scale.x));
  }
  for (const b of chapter?.team?.bots ?? []) if (b.chimp?.root.visible) grow(b.chimp.root, b.chimp.figure, 'pal');
  for (const [seat, g] of game.together.guests) {
    const { root } = g.body ?? {};
    if (!root) continue;
    if (seat === HOST) { g.body.ghost?.(false); show(root); }
    if (root.visible) grow(root, g.body.figure, seat === HOST ? 'ape' : 'pal');
  }
  for (let i = n; i < rings.children.length; i++) rings.children[i].visible = false;
  rings.visible = true;
  undo.push(() => { rings.visible = false; });
  const slots = (chapter?.defence?.slots ?? []).filter((s) => s.kind && !s.bench);
  if (slots.length) for (const { geometry } of Object.values(chapter.defence.meshes)) {
    const { place: at } = geometry.attributes;
    if (!at || !geometry.instanceCount) continue;
    const was = at.array.slice(0, geometry.instanceCount * 4);
    let any = false;
    for (let i = 0; i < was.length; i += 4) {
      const s = slots.find((o) => Math.hypot(o.x - was[i], o.z - was[i + 2]) < 1.6);
      if (!s) continue;
      const k = BUILT[s.path ? 1 : 0];
      any = true;
      at.array.set([s.x + (was[i] - s.x) * k, s.y + (was[i + 1] - s.y) * k, s.z + (was[i + 2] - s.z) * k, was[i + 3] * k], i);
    }
    if (!any) continue;
    const { tone } = geometry.attributes;
    const shade = tone?.array.slice(0, geometry.instanceCount);
    if (tone) { for (let i = 0; i < shade.length; i++) tone.array[i] *= 1.5; tone.needsUpdate = true; }
    at.needsUpdate = true;
    undo.push(() => { at.array.set(was); at.needsUpdate = true; if (tone) { tone.array.set(shade); tone.needsUpdate = true; } });
  }
  return undo;
}

function above() {
  const { pos, at, fov, full } = VIEWS[place];
  const [x, y, wide, high] = cut.kart;
  Object.assign(sky, { fov, aspect: full[0] / full[1] });
  sky.position.set(...pos);
  sky.lookAt(...at);
  sky.setViewOffset(...full, x, y, wide, high);
  if (performance.now() - looked > LOOKS) { looked = performance.now(); veiled = veils(); whole(); }
  const hidden = [game.me?.root, game.bracelet?.root, ...game.camera.children, ...veiled].filter((o) => o?.visible);
  for (const o of hidden) o.visible = false;
  const undo = enlarge();
  const { fog, background } = game.scene;
  Object.assign(game.scene, { fog: null, background: BACK });
  const haze = [...hazes].map((u) => [u, u.value]);
  for (const u of hazes) u.value = 0;
  game.screening?.showBehind(true);
  flying.value = 1;
  try { draw(game.scene, sky); } finally {
    for (const o of hidden) o.visible = true;
    for (const [u, v] of haze) u.value = v;
    game.screening?.showBehind(false);
    for (const back of undo) back();
    Object.assign(game.scene, { fog, background });
    flying.value = 0;
  }
}

function through(w, h) {
  const { camera } = game;
  const { aspect } = camera;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  try { draw(game.scene, camera); } finally { camera.aspect = aspect; camera.updateProjectionMatrix(); }
}

renderer.render = (scene, camera) => {
  if (film?.on && now && scene === game.scene && camera === game.camera && !renderer.getRenderTarget()) { film.render(); return; }
  if (!cut || !now || scene !== game.scene || camera !== game.camera || renderer.getRenderTarget()) { draw(scene, camera); return; }
  const size = renderer.getSize(new THREE.Vector2());
  const views = [[cut.stor === 'kart' ? above : through, [0, 0, size.x, size.y]]];
  if (cut.liten) views.push([cut.stor === 'kart' ? through : above, cut.liten]);
  renderer.setScissorTest(true);
  for (const [view, [x, y, w, h]] of views) {
    renderer.setViewport(x, size.y - y - h, w, h);
    renderer.setScissor(x, size.y - y - h, w, h);
    view(w, h);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size.x, size.y);
};

const numbers = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
function frames(u) {
  cut = u && numbers(u.kart, 4) && u.kart[2] > 0 && u.kart[3] > 0 ? { stor: u.stor === 'oyne' ? 'oyne' : 'kart', kart: u.kart, liten: numbers(u.liten, 4) && u.liten[2] > 1 && u.liten[3] > 1 ? u.liten : null } : null;
  if (cut) say('kart');
}

try {
  if (!['gladiator', 'overlev', 'bossjakt'].includes(place)) throw new Error(`ukjent sted ${place}`);
  await game.open(await loadMap(place));
  globalThis.tvlett?.hold();
  say('bygget');
} catch (error) {
  console.error(error);
  say('feil');
}
