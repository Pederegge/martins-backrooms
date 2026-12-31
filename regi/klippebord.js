// Klippebordet: velg et klipp, flytt kameraet i bildet, sett punkter det skal gå mellom, og klipp på linja nederst.
// Filmen spilles av i det ekte spillet. Selve kameraet er ../verden/regi.js, som spillet også bruker, så det blir likt.
import * as THREE from 'three';
import { HuntGame } from '../monstre/jaktspill.js';
import { loadMap } from '../verden/bane.js';
import { Director, LIMITS, along, fastest, near } from '../verden/regi.js';
import { setting } from '../verden/innstillinger.js';
import { fovOf, mmOf } from './felles.js';
import { Lens, STOPS, focusAt, spread } from './fokus.js';
import { SCENES } from './scener.js';

const LENSES = [14, 18, 24, 35, 50, 85, 135];
const [SHORTEST, OVER] = [0.3, 3];      // et klipp er minst så langt, og kan vare så mye lenger enn handlingen, i sekunder
const SAME = 0.05;                      // så nær et punkt regnes du for å stå på det
const FAR = 8;                          // så langt fra apene er det trygt å fly i brillene, i meter
const WORN = 92;                        // utsnittet når du ser som brillene, i grader
const COLOURS = { Ace: '#5aa9ff', Kiki: '#ff8ac0', Bo: '#b58cff', Pip: '#d09a62' };
const DEG = 180 / Math.PI;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const make = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e; };
const num = (v, d = 1) => v.toFixed(d).replace('.', ',');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const key = new URLSearchParams(location.search).get('film') ?? 'utsikt';
const scene = SCENES[key] ?? SCENES.utsikt;
const STORE = `apeduction.klippebord.${key}`;

let game, film, director, edit, takes;
let worn = false;          // ser du som brillene?
let chosen = 0;            // klippet du jobber med
const pictures = new Map(); // et lite bilde av hvert klipp
const undone = { back: [], next: [] };

// --- Klippene ---

const whole = (i) => scene.clip?.(takes[i].long) ?? { take: i, in: 0, out: takes[i].long, join: 'dark', cam: null };
const fresh = () => ({ v: 1, film: scene.film, clips: takes.map((s, i) => whole(i)) });
const longOf = (c) => c.out - c.in;
const startOf = (i) => edit.clips.slice(0, i).reduce((sum, c) => sum + longOf(c), 0);
const total = () => startOf(edit.clips.length);
const clip = () => edit.clips[chosen];
const now = () => clamp(film.time, 0, total());
const inTake = () => clip().in + now() - startOf(chosen);     // der du er, i tiden til handlingen
const under = (t) => { let i = 0; while (i < edit.clips.length - 1 && startOf(i + 1) <= t + 1e-4) i++; return i; };

// Er filen til denne filmen, og har den bare klipp som finnes?
function valid(e) {
  const n = Number.isFinite;
  return e?.v === 1 && e.film === scene.film && Array.isArray(e.clips) && e.clips.length > 0 && e.clips.every((c) => takes[c.take] && n(c.in) && n(c.out) && c.in >= 0 && c.out > c.in && ['cut', 'dark'].includes(c.join)
    && (c.cam === null || (Array.isArray(c.cam?.keys) && c.cam.keys.length > 0 && c.cam.keys.every((k) => ['t', 'x', 'y', 'z', 'yaw', 'pitch', 'roll', 'fov'].every((p) => n(k[p])))))
    && (!c.focus || (n(c.focus.stop) && Array.isArray(c.focus.keys) && c.focus.keys.length > 0 && c.focus.keys.every((k) => n(k.t) && n(k.over) && k.at?.length === 3 && k.at.every(n)))));
}

function store() {
  try { KEPT.setItem(STORE, JSON.stringify(edit)); $('saved').textContent = 'Lagret i nettleseren'; } catch { $('saved').textContent = 'Kunne ikke lagre. Bruk Lagre fil.'; }
}

// Alt som endrer noe, går gjennom her, så det kan angres. Kommer flere like etter hverandre, er de én endring.
let lately = { what: '', at: 0 };
function change(what, how) {
  const at = performance.now();
  if (what !== lately.what || at - lately.at > 700) { undone.back.push(JSON.stringify({ edit, chosen, t: now() })); if (undone.back.length > 200) undone.back.shift(); }
  lately = { what, at };
  undone.next.length = 0;
  how();
  store();
}
function step(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify({ edit, chosen, t: now() }));
  const was = JSON.parse(from.pop());
  ({ edit, chosen } = was);
  lately.what = '';
  store();
  rebuild(was.t);
}

// Klippene er endret, så filmen settes sammen på nytt.
function rebuild(t = now()) {
  stop();
  director.load(edit);
  film.shot?.end?.(film);
  film.shot = null;
  film.cast.splice(0).forEach((c) => c.dispose());
  film.level();
  go(t);
}

function go(t, follow = true) {
  t = clamp(t, 0, total() - 0.001);
  director.seek(t);
  if (follow) chosen = under(t);
  draw();
}

// --- Spille av ---

const playing = () => !director.held;
function play() {
  if (now() > total() - 0.1) go(0);
  if (!scene.quiet) { game.context?.resume?.(); game.sound?.context?.resume?.(); }
  director.held = false;
  hear();
  draw();
}
function stop() {
  if (!playing()) return;
  director.held = true;
  track?.pause();
  director.thaw();
  game.sound?.context?.suspend?.();
  game.hush?.();
  film.hush();
  if (film.shot) chosen = under(now());
  draw();
}

// Lyden til scenen er ett opptak som følger handlingen.
const track = scene.sound ? Object.assign(new Audio(scene.sound), { preload: 'auto' }) : null;
function hear() {
  if (!track) return;
  const [i, t] = [under(now()), now()];
  const at = edit.clips[i].in + t - startOf(i);
  if (at >= (track.duration || Infinity)) { track.pause(); return; }
  if (Math.abs(track.currentTime - at) > 0.12 && !track.seeking) track.currentTime = at;
  if (track.paused) track.play().catch(() => {});
}

// --- Fokus ---

let lens = null;      // tegner dybdeskarpheten, for scener som har den
let choosing = false; // det neste trykket i bildet velger hva som skal være skarpt
let peaks = 0;        // så lenge vises de skarpe kantene, i millisekunder fra start
const eye = new THREE.Vector3();
const depthOf = ([x, y, z]) => Math.max(0.12, eye.set(x, y, z).sub(game.head).dot(game.forward));
const shownClip = () => director.clip ?? clip();
const shownAt = () => (film.shot?.clips ? film.shot.clips[0].in + film.time - film.from : 0);
const sharpAt = (c = shownClip(), t = shownAt()) => focusAt(c.focus, t, depthOf);
const shift_ = (c, t) => c.focus.keys.findLast((k) => k.t <= t + SAME) ?? c.focus.keys[0]; // skiftet som gjelder nå

function focusing(what, how) {
  if (playing()) stop();
  change(`fokus ${what}`, () => how(clip().focus, shift_(clip(), inTake())));
  peaks = performance.now() + 1500;
  picture(chosen);
  draw();
}
const nameOf = (at) => Object.entries(scene.marks ?? {}).find(([, p]) => p.every((v, i) => Math.abs(v - at[i]) < 0.001))?.[0] ?? 'Valgt i bildet';

// Et sted i bildet blir et sted i rommet, så det holder seg skarpt når kameraet flytter seg.
function pickAt(e) {
  const box = touch.getBoundingClientRect();
  const [x, y] = [(e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height];
  const away = lens.away(x, y);
  choosing = false;
  if (!away || away > 150) { tip('Der er det ingenting å stille skarpt på.'); draw(); return; }
  const ray = new THREE.Vector3(x * 2 - 1, y * 2 - 1, 0.5).unproject(game.camera).sub(game.head).normalize();
  const at = ray.multiplyScalar(away / ray.dot(game.forward)).add(game.head).toArray().map((v) => Number(v.toFixed(3)));
  focusing('sted', (_, k) => { k.at = at; });
}

function focusPanel() {
  const c = clip();
  const t = inTake();
  const { focus } = c;
  const k = shift_(c, t);
  const i = focus.keys.indexOf(k);
  const box = make('section', {}, make('h2', {}, 'Fokus', make('small', { textContent: `skarpt på ${num(sharpAt(c, t), 2)} m` })));
  box.append(make('p', { className: 'quiet', textContent: choosing ? 'Klikk på det som skal være skarpt.' : i ? `Skifte ${i} begynner på ${num(startOf(chosen) + k.t - c.in)} s. Dra den blå prikken på tidslinja for å flytte det.` : focus.keys.length > 1 ? 'Fokus fra starten av klippet.' : 'Samme fokus hele klippet. Gå til et annet sekund og trykk Skift fokus her.' }),
    make('div', { className: 'row' }, pressed(button('Velg i bildet', () => { stop(); choosing = !choosing; draw(); }), choosing),
      ...Object.entries(scene.marks ?? {}).map(([name, at]) => pressed(button(name, () => focusing('sted', (_, k) => { k.at = [...at]; })), nameOf(k.at) === name))),
    make('div', { className: 'row' },
      button('Skift fokus her', () => { focusing('skifte', (f, k) => { f.keys.push({ t: inTake(), at: [...k.at], over: 1.5 }); f.keys.sort((a, b) => a.t - b.t); }); choosing = true; draw(); }, { title: 'F', disabled: focus.keys.some((o) => Math.abs(o.t - t) < SAME) }),
      button('Slett skiftet', () => focusing('slett', (f, k) => { f.keys.splice(f.keys.indexOf(k), 1); }), { disabled: !i })));
  if (i) box.append(range('Varighet', 0, 6, 0.1, k.over, (v) => `${num(v)} s`, (v) => focusing('fart', () => { k.over = v; })));
  const near_ = STOPS.reduce((a, b, n) => (Math.abs(Math.log(b / focus.stop)) < Math.abs(Math.log(STOPS[a] / focus.stop)) ? n : a), 0);
  box.append(range('Blender', 0, STOPS.length - 1, 1, near_, (v) => `f/${num(STOPS[v], STOPS[v] % 1 ? 1 : 0)}`, (v) => focusing('blender', (f) => { f.stop = STOPS[v]; })));
  if (worn) for (const e of box.querySelectorAll('input, button')) e.disabled = true;
  return box;
}

// --- Kameraet ---

// I flyturene er det kroppen som svinger, ikke kameraet, så vi spør hvor det ser til slutt.
const gaze = new THREE.Euler(0, 0, 0, 'YXZ');
function pose() {
  const { head, camera } = game;
  gaze.setFromRotationMatrix(camera.matrixWorld);
  return { x: head.x, y: head.y, z: head.z, yaw: gaze.y, pitch: gaze.x, roll: gaze.z, fov: camera.fov };
}
const keyHere = () => { const c = clip().cam; if (!c) return null; return c.keys.length === 1 ? c.keys[0] : c.keys.find((k) => Math.abs(k.t - inTake()) < SAME) ?? (inTake() > c.keys.at(-1).t ? c.keys.at(-1) : inTake() < c.keys[0].t ? c.keys[0] : null); }; // utenfor punktene står kameraet på det nærmeste

// Kameraet er ditt fra nå. Uten bevegelse står det der du ser fra nå.
function own() {
  const c = clip();
  if (!c.cam) c.cam = { keys: [{ t: clamp(inTake(), c.in, c.out), ...pose() }], follow: null, soft: false, vr: 'still' };
  return c.cam;
}

function addKey() {
  const cam = own();
  const t = inTake();
  const was = cam.keys.find((k) => Math.abs(k.t - t) < SAME);
  if (was) return was;
  const k = { ...along(cam.keys, t, cam.soft), t };
  // Farten i en myk bevegelse er en annen enn tiden, så punktet settes der kameraet er.
  cam.keys.push(k);
  cam.keys.sort((a, b) => a.t - b.t);
  return k;
}

// Endrer der kameraet er nå. Har det bare ett punkt, står det stille, og hele klippet endres. Ellers endres punktet du er på, eller det blir et nytt.
function steer(what, how) {
  if (playing()) stop();
  if (worn) { tip('Bytt til Skjerm for å flytte kameraet.'); return; }
  change(`kamera ${what}`, () => {
    own();
    how(keyHere() ?? addKey());
    judge(clip());
  });
  director.redraw();
  picture(chosen);
  draw();
}

// Linsa er den samme i hele klippet, med mindre du har valgt å zoome.
const zooms = (cam) => cam.zoom ?? cam.keys.some((k) => Math.abs(k.fov - cam.keys[0].fov) > 0.01);
function lensTo(how) { steer('linse', (k) => { const { cam } = clip(); const fov = fovOf(how(mmOf(k.fov))); for (const o of zooms(cam) ? [k] : cam.keys) o.fov = fov; }); }

// Tar med seg bevegelsen filmen har fra før, som punkter du kan flytte.
function takeOver() {
  stop();
  const c = clip();
  const from = startOf(chosen);
  const n = Math.max(2, Math.round(longOf(c) / 0.8) + 1);
  const keys = [];
  for (let i = 0; i < n; i++) {
    const t = Math.min((longOf(c) * i) / (n - 1), longOf(c) - 0.002);
    director.seek(from + t);
    const p = pose();
    if (i) p.yaw = keys.at(-1).yaw + near(p.yaw - keys.at(-1).yaw);
    keys.push({ t: c.in + t, ...p });
  }
  // Så få punkter som mulig, så lenge veien blir den samme. Da er den lett å forandre.
  const all = structuredClone(keys);
  const path = all.slice(1).reduce((sum, k, i) => sum + Math.hypot(k.x - all[i].x, k.y - all[i].y, k.z - all[i].z), 0);
  const [loose, bent] = [Math.max(0.01, path * 0.01), 0.02];
  for (let i = keys.length - 2; i > 0; i--) {
    const less = keys.toSpliced(i, 1);
    if (all.every((k) => { const p = along(less, k.t); return Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) < loose && Math.abs(p.yaw - k.yaw) < bent && Math.abs(p.pitch - k.pitch) < bent && Math.abs(p.roll - k.roll) < bent; })) keys.splice(i, 1);
  }
  change('ta over', () => { c.cam = { keys, follow: null, soft: false, vr: 'still' }; judge(c); });
  rebuild(from);
}

function follows(name) {
  const c = clip();
  const at = name && director.named[name]?.at(0, 0.7, 0.05);
  const old = c.cam?.follow && director.named[c.cam.follow]?.at(0, 0.7, 0.05);
  if (name && !at) return;
  change('følg', () => {
    const cam = own();
    for (const k of cam.keys) {
      if (at) [k.yaw, k.pitch] = [0, 0]; // midt i bildet. Dra i bildet for å flytte den ut til siden
      else if (old) { const [x, y, z] = [old.x - k.x, old.y - k.y, old.z - k.z]; k.yaw += Math.atan2(-x, -z); k.pitch += Math.atan2(y, Math.hypot(x, z)); }
    }
    for (let i = 1; i < cam.keys.length; i++) cam.keys[i].yaw = cam.keys[i - 1].yaw + near(cam.keys[i].yaw - cam.keys[i - 1].yaw);
    cam.follow = name || null;
    judge(c);
  });
  rebuild();
}

// Hva brillene kan vise av dette. Velger selv det roligste som passer, til du har valgt noe annet.
function judge(c) {
  const { cam } = c;
  if (!cam) return { fine: true, why: [] };
  const f = fastest(c);
  let close = Infinity;
  for (const h of Object.values(director.named)) {
    const at = h.at(0, 0.7, 0);
    for (let t = c.in; t <= c.out; t += 0.25) { const p = along(cam.keys, t, cam.soft); close = Math.min(close, Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z)); }
  }
  const high = close > FAR;
  if (!cam.mine) cam.vr = f.move < 0.01 && f.turn < 0.01 ? 'still' : high && (f.move > LIMITS.glide || f.turn > 0.01) ? 'fly' : f.move <= LIMITS.glide * 1.02 ? 'glide' : 'still';
  const why = [];
  if (cam.vr === 'still' && f.move > 0.01) why.push(f.move > LIMITS.glide ? `Farten er ${num(f.move)} m/s. Så nær noe tåler man ${num(LIMITS.glide)}.` : 'Bevegelsen er slått av i brillene.');
  if (cam.vr === 'fly' && f.move > LIMITS.fly) why.push(`Farten er ${num(f.move)} m/s. I brillene flyr det i ${LIMITS.fly}.`);
  if (f.turn > (cam.vr === 'fly' ? LIMITS.turn * 1.05 : 0.01)) why.push(`Dreiingen er ${num(f.turn * DEG, 0)} grader i sekundet. ${cam.vr === 'fly' ? 'I brillene stopper den på 10.' : 'I brillene snur man seg selv.'}`);
  if (f.tilt > 0.01) why.push('Vippingen opp og ned vises bare på skjerm.');
  if (f.zoom > 0.1) why.push('Zoomen vises bare på skjerm.');
  if (cam.soft && f.move > 0.01 && cam.vr !== 'still') why.push(cam.vr === 'glide' ? 'Farten er jevn i brillene.' : 'Myk start og stopp kan kjennes i magen. Jevn fart er tryggere.');
  if (cam.keys.some((k) => Math.abs(k.roll) > 0.01)) why.push('Bildet er skjevt bare på skjerm.');
  if (cam.keys.some((k) => mmOf(k.fov) > 28) ) why.push(cam.follow ? `Brillene har ingen linse. Der flyttes du nærmere ${cam.follow} i stedet.` : 'Brillene har ingen linse, så alt ser lenger unna ut der. Følg en ape, så flyttes du nærmere.');
  if (c.focus?.keys.length > 1) why.push('Brillene kan ikke skifte fokus i rommet. Der blir bare det som er på skjermene, uskarpt.');
  return { fine: !why.length, why };
}

// --- Siden til høyre ---

const button = (text, on, more = {}) => make('button', { textContent: text, onclick: on, ...more });
const pressed = (b, yes) => { b.setAttribute('aria-pressed', yes); return b; };
function range(name, min, max, stepping, value, shows, put) {
  const out = make('output', { textContent: shows(value) });
  const input = make('input', { type: 'range', min, max, step: stepping, value, ariaLabel: name });
  input.addEventListener('input', () => { out.textContent = shows(Number(input.value)); put(Number(input.value)); });
  return make('label', { className: 'field' }, name, input, out);
}

let sliding = false; // siden bygges ikke på nytt mens du drar i en glider
function panel() {
  if (sliding) return;
  const c = clip();
  const { cam } = c;
  const p = cam ? keyHere() ?? along(cam.keys, inTake(), cam.soft) : { ...pose(), roll: 0, fov: takes[c.take].lens ?? setting('view') };
  const parts = [];
  const camera = make('section', {}, make('h2', {}, scene.takes[c.take], make('small', { textContent: `${num(longOf(c))} s` })));
  if (!cam) {
    camera.append(make('p', { className: 'quiet', textContent: 'Kameraet er det filmen har fra før. Dra i bildet for å stille ditt eget, eller ta med bevegelsen som finnes.' }),
      make('div', { className: 'row' }, button('Eget kamera herfra', () => steer('eget', () => {})), button('Ta med bevegelsen', takeOver)));
  } else {
    const i = cam.keys.indexOf(keyHere());
    camera.append(make('p', { className: 'quiet', textContent: cam.keys.length === 1 ? 'Kameraet står stille. For å bevege det: gå til et annet sekund, trykk Nytt punkt, og flytt kameraet.' : i < 0 ? 'Mellom to punkter. Flytter du kameraet her, blir det et nytt punkt.' : `Du er på punkt ${i + 1} av ${cam.keys.length}.` }),
      make('div', { className: 'row' },
        button('Nytt punkt', () => { stop(); if (worn) return; change('punkt', () => { addKey(); judge(c); }); draw(); }, { title: 'K', disabled: worn || cam.keys.some((k) => Math.abs(k.t - inTake()) < SAME) }),
        button('Slett punkt', dropKey, { disabled: cam.keys.length < 2 || i < 0 }),
        button('Filmens eget kamera', () => { change('tilbake', () => { c.cam = null; }); rebuild(); picture(chosen); })));
    if (cam.keys.length > 1) camera.append(make('div', { className: 'row' }, pressed(button('Jevn fart', () => eases(false)), !cam.soft), pressed(button('Myk start og stopp', () => eases(true)), cam.soft)));
  }
  parts.push(camera);

  if (c.focus) parts.push(focusPanel());

  const lens = make('section', {}, make('h2', {}, 'Linse', make('small', { textContent: 'fullformat' })));
  const mm = mmOf(p.fov);
  const put = (v) => lensTo(() => v);
  lens.append(range('Linse', 0, 1, 0.002, Math.log(mm / 12) / Math.log(150 / 12), (v) => `${Math.round(12 * (150 / 12) ** v)} mm`, (v) => put(12 * (150 / 12) ** v)),
    make('div', { className: 'row lenses' }, ...LENSES.map((v) => pressed(button(String(v), () => put(v)), Math.abs(v - mm) < 0.5))),
    ...(cam?.keys.length > 1 ? [make('div', { className: 'row' }, ...[[false, 'Samme linse hele klippet'], [true, 'Zoom']].map(([z, text]) => pressed(button(text, () => { change('zoom', () => { cam.zoom = z; if (!z) for (const k of cam.keys) k.fov = p.fov; judge(c); }); rebuild(); }), zooms(cam) === z)))] : []),
    range('Skjevt', -20, 20, 0.5, p.roll * DEG, (v) => `${num(v)}°`, (v) => steer('skjevt', (k) => { k.roll = v / DEG; })));
  const names = Object.keys(director.named);
  if (names.length) {
    const pick = make('select', { ariaLabel: 'Følg' }, make('option', { value: '', textContent: 'Følger ingen' }), ...names.map((n) => make('option', { value: n, textContent: `Følger ${n}`, selected: cam?.follow === n })));
    pick.onchange = () => follows(pick.value);
    lens.append(pick);
  }
  for (const f of worn ? lens.querySelectorAll('input, button, select') : []) f.disabled = true;
  parts.push(lens);

  const { fine, why } = judge(c);
  const vr = make('section', {}, make('h2', { textContent: 'I brillene' }), make('p', { className: fine ? 'light' : 'light mind', textContent: !cam ? 'Laget for brillene fra før' : fine ? 'Trygt, og likt som på skjerm' : 'Trygt, men roligere enn på skjerm' }));
  if (why.length) vr.append(make('ul', {}, ...why.map((t) => make('li', { textContent: t }))));
  if (cam?.keys.length > 1) {
    const set = (v) => () => { change('briller', () => { Object.assign(cam, { vr: v, mine: true }); }); rebuild(); };
    vr.append(make('div', { className: 'row' }, ...[['still', 'Stå stille'], ['glide', 'Gli sakte'], ['fly', 'Fly']].map(([v, t]) => pressed(button(t, set(v)), cam.vr === v))));
    if (cam.vr === 'fly' && cam.mine) vr.append(make('p', { className: 'quiet', textContent: 'Å fly er for bilder høyt over alt. Nær noe gir det kvalme.' }));
  }
  if (edit.clips.some((o, i) => i && o.join === 'cut')) vr.append(make('p', { className: 'quiet', textContent: 'Rette klipp blir et kort svart blunk i brillene.' }));
  parts.push(vr);

  parts.push(make('section', {}, make('h2', {}, 'Sett ovenfra', make('small', { textContent: 'dra i punktene' })), chart));
  $('side').replaceChildren(...parts);
  map();
}
$('side').addEventListener('pointerdown', (e) => { sliding = e.target.type === 'range'; });
addEventListener('pointerup', () => { if (sliding) { sliding = false; draw(); } });

function eases(soft) { change('fart', () => { clip().cam.soft = soft; judge(clip()); }); rebuild(); }
function dropKey() {
  const { cam } = clip();
  const i = cam ? cam.keys.indexOf(keyHere()) : -1;
  if (i < 0 || cam.keys.length < 2) return;
  change('slett punkt', () => { cam.keys.splice(i, 1); judge(clip()); });
  director.redraw();
  draw();
}

// --- Kartet: apene, veien til kameraet og det linsa ser ---

const chart = make('canvas', { id: 'map' });
let onMap = null; // regner fra kart til skjerm
function map() {
  const c = clip();
  const [w, h] = [chart.clientWidth, chart.clientHeight];
  if (!w) return;
  const dpr = devicePixelRatio;
  if (chart.width !== w * dpr) [chart.width, chart.height] = [w * dpr, h * dpr];
  const pen = chart.getContext('2d');
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
  const apes = Object.entries(director.named).map(([name, a]) => ({ name, ...{ x: a.chimp.x, z: a.chimp.z, heading: a.chimp.heading } }));
  const keys = c.cam?.keys ?? [];
  const here = { x: game.head.x, z: game.head.z };
  if (!dragged) {
    const all = [...apes, ...keys, here];
    const [x0, x1, z0, z1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x)), Math.min(...all.map((p) => p.z)), Math.max(...all.map((p) => p.z))];
    const scale = Math.min((w - 50) / Math.max(2.5, x1 - x0), (h - 44) / Math.max(2, z1 - z0));
    onMap = { scale, x: w / 2 - (scale * (x0 + x1)) / 2, z: h / 2 - (scale * (z0 + z1)) / 2 };
  }
  const at = (p) => [onMap.x + p.x * onMap.scale, onMap.z + p.z * onMap.scale];
  const { yaw } = pose();
  const wide = Math.atan(Math.tan(game.camera.fov / DEG / 2) * (16 / 9));
  const [hx, hz] = at(here);
  pen.fillStyle = '#e9cb5233';
  pen.beginPath();
  pen.moveTo(hx, hz);
  for (const s of [-1, 1]) pen.lineTo(hx - 400 * Math.sin(yaw + s * wide), hz - 400 * Math.cos(yaw + s * wide));
  pen.fill();
  if (keys.length > 1) {
    pen.strokeStyle = '#e9cb52';
    pen.lineWidth = 2;
    pen.beginPath();
    for (let i = 0; i <= 60; i++) pen.lineTo(...at(along(keys, keys[0].t + ((keys.at(-1).t - keys[0].t) * i) / 60)));
    pen.stroke();
  }
  pen.font = '600 12px ui-rounded, system-ui, sans-serif';
  pen.textAlign = 'center';
  for (const a of apes) {
    const [x, z] = at(a);
    pen.fillStyle = COLOURS[a.name] ?? '#ccc';
    pen.beginPath(); pen.arc(x, z, 6, 0, 7); pen.fill();
    pen.beginPath(); pen.arc(x + 7 * Math.sin(a.heading), z + 7 * Math.cos(a.heading), 2.5, 0, 7); pen.fill();
    pen.fillText(a.name, x, z - 11);
  }
  const mine = c.cam && keyHere();
  for (const k of keys) { const [x, z] = at(k); pen.fillStyle = k === mine ? '#e9cb52' : '#f1ecd6'; pen.fillRect(x - 4, z - 4, 8, 8); }
  pen.fillStyle = '#ff5b4a';
  pen.beginPath(); pen.arc(hx, hz, 4, 0, 7); pen.fill();
}
let dragged = null;
chart.addEventListener('pointerdown', (e) => {
  if (worn || !onMap) return;
  const [x, z] = [(e.offsetX - onMap.x) / onMap.scale, (e.offsetY - onMap.z) / onMap.scale];
  const c = clip();
  const k = c.cam?.keys.map((k) => ({ k, far: Math.hypot(k.x - x, k.z - z) * onMap.scale })).sort((a, b) => a.far - b.far)[0];
  if (!k || k.far > 14) return;
  go(startOf(chosen) + clamp(k.k.t - c.in, 0, longOf(c) - 0.002), false);
  dragged = { k: k.k, x: k.k.x - x, z: k.k.z - z };
  chart.setPointerCapture(e.pointerId);
});
chart.addEventListener('pointermove', (e) => {
  if (!dragged) return;
  change('kart', () => { dragged.k.x = (e.offsetX - onMap.x) / onMap.scale + dragged.x; dragged.k.z = (e.offsetY - onMap.z) / onMap.scale + dragged.z; });
  director.redraw();
  requestAnimationFrame(map);
});
chart.addEventListener('pointerup', () => { if (dragged) { dragged = null; judge(clip()); picture(chosen); draw(); } });

// --- Linja nederst ---

let perSecond = 40;
function line() {
  const w = $('line').clientWidth;
  perSecond = w / Math.max(6, total());
  $('line').style.setProperty('--second', `${perSecond}px`);
  $('clips').replaceChildren(...edit.clips.map((c, i) => {
    const on = i === chosen;
    const e = make('div', { className: `clip${on ? ' on' : ''}` }, make('b', { textContent: scene.takes[c.take] }));
    e.style.width = `${longOf(c) * perSecond}px`;
    const image = pictures.get(pictureOf(c)) ?? pictures.get(`t${c.take}`);
    if (image) e.style.backgroundImage = `url(${image})`;
    e.dataset.i = i;
    for (const [side, name] of [['l', 'in'], ['r', 'out']]) { const t = make('i', { className: `trim ${side}` }); t.dataset.trim = name; e.append(t); }
    for (const [n, k] of (c.cam?.keys.length > 1 ? c.cam.keys : []).entries()) if (k.t >= c.in - 0.01 && k.t <= c.out + 0.01) {
      const d = make('i', { className: `point${on && k === keyHere() ? ' on' : ''}`, title: `Punkt ${n + 1}. Dra for å flytte det i tid.` });
      d.style.left = `${clamp((k.t - c.in) * perSecond, 6, longOf(c) * perSecond - 6)}px`;
      d.dataset.key = n;
      e.append(d);
    }
    for (const [n, k] of (c.focus?.keys ?? []).entries()) if (n && k.t >= c.in - 0.01 && k.t <= c.out + 0.01) {
      const d = make('i', { className: `focus${on && k === shift_(c, inTake()) ? ' on' : ''}`, title: `Fokus skifter til: ${nameOf(k.at)}. Dra for å flytte det i tid.` });
      d.style.left = `${clamp((k.t - c.in) * perSecond, 0, longOf(c) * perSecond - 12)}px`;
      d.style.width = `${Math.max(12, Math.min(k.over, c.out - k.t) * perSecond)}px`;
      d.dataset.focus = n;
      e.append(d);
    }
    return e;
  }), ...edit.clips.slice(1).map((c, n) => {
    const i = n + 1;
    const b = make('button', { className: `join ${c.join}`, title: c.join === 'cut' ? 'Rett klipp. Trykk for å gå gjennom svart.' : 'Gjennom svart. Trykk for rett klipp.', ariaLabel: c.join === 'cut' ? 'Rett klipp' : 'Gjennom svart' });
    b.style.left = `${startOf(i) * perSecond}px`;
    b.onclick = () => { change('overgang', () => { c.join = c.join === 'cut' ? 'dark' : 'cut'; }); rebuild(Math.max(0, startOf(i))); };
    return b;
  }));
  needle();
}
function needle() { $('head').style.left = `${now() * perSecond}px`; $('clock').textContent = `${num(now())} av ${num(total())} s`; }

let pull = null;
$('line').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  stop();
  const box = e.target.closest('.clip');
  const i = box ? Number(box.dataset.i) : null;
  const { trim, key: point, focus: shifts } = e.target.dataset;
  $('line').setPointerCapture(e.pointerId);
  if (i !== null) chosen = i;
  if (trim) { const c = clip(); pull = { trim, x: e.clientX, was: c[trim], per: perSecond }; } else if (point !== undefined) {
    const c = clip();
    const k = c.cam.keys[point];
    pull = { k, x: e.clientX, was: k.t, per: perSecond };
    go(startOf(i) + clamp(k.t - c.in, 0, longOf(c) - 0.002), false);
    return;
  } else if (shifts !== undefined) {
    const k = clip().focus.keys[shifts];
    pull = { f: k, x: e.clientX, was: k.t, per: perSecond };
    go(startOf(i) + clamp(k.t - clip().in, 0, longOf(clip()) - 0.002), false);
    return;
  } else pull = { scrub: true };
  if (pull.scrub) scrub(e);
  draw();
});
const scrub = (e) => go((e.clientX - $('line').getBoundingClientRect().left) / perSecond);
$('line').addEventListener('pointermove', (e) => {
  if (!pull) return;
  if (pull.scrub) { scrub(e); return; }
  const by = (e.clientX - pull.x) / pull.per;
  const c = clip();
  if (pull.k) {
    const others = c.cam.keys.filter((k) => k !== pull.k);
    const [lo, hi] = [Math.max(c.in, ...others.filter((k) => k.t < pull.was).map((k) => k.t + 0.1)), Math.min(c.out, ...others.filter((k) => k.t > pull.was).map((k) => k.t - 0.1))];
    change('flytt punkt', () => { pull.k.t = clamp(pull.was + by, lo, hi); });
    go(startOf(chosen) + clamp(pull.k.t - c.in, 0, longOf(c) - 0.002), false);
    return;
  }
  if (pull.f) {
    const { keys } = c.focus;
    const n = keys.indexOf(pull.f);
    change('flytt fokus', () => { pull.f.t = clamp(pull.was + by, Math.max(c.in, keys[n - 1].t) + 0.1, Math.min(c.out, keys[n + 1]?.t ?? Infinity) - 0.1); });
    go(startOf(chosen) + clamp(pull.f.t - c.in, 0, longOf(c) - 0.002), false);
    return;
  }
  pull.moved = true;
  change('trim', () => {
    if (pull.trim === 'in') c.in = clamp(pull.was + by, 0, c.out - SHORTEST);
    else c.out = clamp(pull.was + by, c.in + SHORTEST, takes[c.take].long + OVER);
  });
  line();
});
const letGo = () => {
  if (!pull) return;
  const { trim, moved, k, f } = pull;
  pull = null;
  if (f) draw(); else if (k) { judge(clip()); draw(); } else if (moved) { judge(clip()); rebuild(trim === 'in' ? startOf(chosen) : startOf(chosen + 1) - 0.002); picture(chosen); }
};
$('line').addEventListener('pointerup', letGo);
$('line').addEventListener('pointercancel', letGo);

// Ett klipp blir to, i det sekundet du er. Handlingen går videre, og den andre halvdelen kan få sitt eget kamera.
function split() {
  stop();
  const c = clip();
  const t = inTake();
  if (t - c.in < SHORTEST || c.out - t < SHORTEST) { tip('For nær enden av klippet.'); return; }
  change('klipp', () => {
    const rest = { ...structuredClone(c), in: t, join: 'cut' };
    if (c.cam?.keys.length > 1) { // begge halvdelene får et punkt der de møtes, så veien blir den samme
      const k = { ...along(c.cam.keys, t, c.cam.soft), t };
      const [before, after] = [c.cam.keys.filter((o) => o.t < t - SAME), c.cam.keys.filter((o) => o.t > t + SAME)];
      c.cam.keys = [...before, k];
      rest.cam.keys = [{ ...k }, ...structuredClone(after)];
    }
    c.out = t;
    edit.clips.splice(chosen + 1, 0, rest);
  });
  rebuild(startOf(chosen + 1));
}

function remove() {
  if (edit.clips.length < 2) { tip('Filmen må ha minst ett klipp.'); return; }
  change('fjern', () => { edit.clips.splice(chosen, 1); });
  chosen = Math.min(chosen, edit.clips.length - 1);
  rebuild(startOf(chosen));
}

function moves(by) {
  const to = chosen + by;
  if (to < 0 || to >= edit.clips.length) return;
  change('rekkefølge', () => { const [c] = edit.clips.splice(chosen, 1); edit.clips.splice(to, 0, c); });
  rebuild(startOf(to));
}

function bank() {
  const box = $('box');
  box.replaceChildren(make('h2', { textContent: 'Legg til et bilde etter klippet du er på' }), make('div', { className: 'bank' }, ...takes.map((s, i) => {
    const b = button(`${scene.takes[i]}, ${num(s.long)} s`, () => {
      change('legg til', () => { edit.clips.splice(chosen + 1, 0, whole(i)); });
      box.close();
      rebuild(startOf(chosen + 1));
    });
    if (pictures.has(`t${i}`)) b.style.backgroundImage = `url(${pictures.get(`t${i}`)})`;
    return b;
  })), button('Lukk', () => box.close()));
  box.showModal();
}

// --- Små bilder ---

const pictureOf = (c) => `${c.take} ${c.in.toFixed(2)} ${JSON.stringify(c.cam?.keys[0] ?? null)}`;
function snap() {
  const small = make('canvas', { width: 256, height: 144 });
  const were = peaks;
  peaks = 0;
  game.renderer.render(game.scene, game.camera);
  small.getContext('2d').drawImage(game.renderer.domElement, 0, 0, 256, 144);
  peaks = were;
  return small.toDataURL('image/jpeg', 0.7);
}
let soon = 0;
function picture(i) { // litt etter at du er ferdig med å flytte på det
  clearTimeout(soon);
  soon = setTimeout(() => { if (playing() || worn || pull || i !== chosen || !clip()) return; game.veil.visible = false; pictures.set(pictureOf(clip()), snap()); line(); }, 250);
}

// --- Bildet: dra for å dreie, Shift for å flytte sidelengs, rull for å gå fram og tilbake ---

const touch = $('touch');
let saying = 0;
function tip(text) { $('tip').textContent = text; clearTimeout(saying); saying = setTimeout(() => { $('tip').textContent = ''; }, 2600); }

// Flytter kameraet i sin egen retning. Følger det noen, blir den stående der den er i bildet.
function shift(right, up, ahead) {
  const { yaw } = pose();
  steer('flytt', (k) => {
    k.x += right * Math.cos(yaw) - ahead * Math.sin(yaw);
    k.z += -right * Math.sin(yaw) - ahead * Math.cos(yaw);
    k.y += up;
  });
}
const reach = () => { // langt fra apene flytter hvert drag mer
  const all = Object.values(director.named).map((a) => { const p = a.at(0, 0.7, 0); return Math.hypot(p.x - game.head.x, p.y - game.head.y, p.z - game.head.z); });
  return clamp(all.length ? Math.min(...all) : 20, scene.marks ? 0.3 : 0.6, 20);
};
let hold = null;
touch.addEventListener('pointerdown', (e) => { stop(); if (worn) { tip('Bytt til Skjerm for å flytte kameraet.'); return; } touch.focus(); if (choosing) { pickAt(e); return; } hold = [e.clientX, e.clientY]; touch.setPointerCapture(e.pointerId); touch.classList.add('moving'); });
touch.addEventListener('pointermove', (e) => {
  if (!hold) return;
  const [dx, dy] = [e.clientX - hold[0], e.clientY - hold[1]];
  if (!dx && !dy) return;
  hold = [e.clientX, e.clientY];
  const per = game.camera.fov / DEG / touch.clientHeight; // et punkt i bildet følger musa
  if (e.shiftKey) { const m = per * reach(); shift(-dx * m, dy * m, 0); } else steer('drei', (k) => { k.yaw += dx * per; k.pitch = clamp(k.pitch + dy * per, -1.5, 1.5); });
});
const free = () => { hold = null; touch.classList.remove('moving'); };
touch.addEventListener('pointerup', free);
touch.addEventListener('pointercancel', free);
touch.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (worn) { tip('Bytt til Skjerm for å flytte kameraet.'); return; }
  if (e.altKey || e.ctrlKey) lensTo((mm) => clamp(mm * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), 12, 150));
  else shift(e.shiftKey ? 0 : e.deltaX * 0.0012 * reach(), 0, -e.deltaY * 0.0012 * reach());
}, { passive: false });

// --- Taster. Spillet skal ikke høre dem. ---

const DOWN = new Set();
const WALK = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] };
addEventListener('keydown', (e) => {
  if (!film || $('box').open) { e.stopImmediatePropagation(); return; }
  const typing = e.target.matches?.('input, select');
  if (!(typing && !e.metaKey)) {
    const act = {
      Space: () => (playing() ? stop() : play()), KeyK: () => { stop(); if (!worn) { change('punkt', () => { own(); addKey(); judge(clip()); }); draw(); } }, KeyC: split, Home: () => { stop(); go(0); }, End: () => { stop(); go(total()); },
      ArrowLeft: () => { stop(); go(now() - (e.shiftKey ? 1 : 1 / 25)); }, ArrowRight: () => { stop(); go(now() + (e.shiftKey ? 1 : 1 / 25)); },
      Backspace: remove, Delete: remove,
      KeyF: () => $('side').querySelector('[title=F]:not(:disabled)')?.click(),
    }[e.code];
    if (e.metaKey || e.ctrlKey) { if (e.code === 'KeyZ') { e.preventDefault(); (e.shiftKey ? () => step(undone.next, undone.back) : () => step(undone.back, undone.next))(); } if (e.code === 'KeyS') { e.preventDefault(); save(); } } else if (act) { e.preventDefault(); act(); } else if (WALK[e.code]) { e.preventDefault(); if (!DOWN.size) walk(); DOWN.add(e.code); }
  }
  e.stopImmediatePropagation();
}, true);
addEventListener('keyup', (e) => { DOWN.delete(e.code); e.stopImmediatePropagation(); }, true);
addEventListener('blur', () => DOWN.clear());
function walk() {
  let last = performance.now();
  const on = () => {
    const t = performance.now();
    const s = Math.min(0.05, (t - last) / 1000) * reach() * 0.45;
    last = t;
    if (!DOWN.size) return;
    const way = [0, 0, 0];
    for (const c of DOWN) WALK[c]?.forEach((v, i) => { way[i] += v; });
    shift(...way.map((v) => v * s));
    requestAnimationFrame(on);
  };
  requestAnimationFrame(on);
}

// --- Filer ---

function save() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(edit, null, 1)], { type: 'application/json' }));
  make('a', { href: url, download: `film-${key}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('saved').textContent = `film-${key}.json er lagret i Nedlastinger`;
}
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  let read = null;
  try { read = JSON.parse(await file.text()); } catch { /* sies fra om under */ }
  if (!valid(read)) { tip('Denne filen passer ikke til filmen.'); return; }
  change('åpne', () => { edit = read; });
  chosen = 0;
  rebuild(0);
});

for (const [id, on] of Object.entries({
  again: () => { change('på nytt', () => { edit = fresh(); chosen = 0; }); rebuild(0); picture(0); }, undo: () => step(undone.back, undone.next), redo: () => step(undone.next, undone.back), open: () => $('file').click(), save,
  first: () => { stop(); go(0); }, play: () => (playing() ? stop() : play()), split, add: () => { stop(); bank(); }, earlier: () => moves(-1), later: () => moves(1), remove,
  asscreen: () => wears(false), asworn: () => wears(true),
})) $(id).addEventListener('click', on);

function wears(on) {
  worn = on;
  touch.classList.toggle('worn', on);
  touch.classList.toggle('locked', on);
  pressed($('asscreen'), !on);
  pressed($('asworn'), on);
  if (on) tip('I brillene ser man seg rundt selv. Ringen er det man ser uten å snu hodet.');
  rebuild();
}

let waits = 0;
function draw() {
  cancelAnimationFrame(waits);
  waits = requestAnimationFrame(() => {
    line();
    if (!playing()) panel();
    $('play').textContent = playing() ? '❚❚ Stopp' : '▶ Spill av';
    $('undo').disabled = !undone.back.length;
    $('redo').disabled = !undone.next.length;
    $('earlier').disabled = !chosen;
    $('later').disabled = chosen >= edit.clips.length - 1;
  });
}

// --- Start ---

async function begin() {
  document.title = `${scene.name}, klippebordet`;
  $('films').replaceChildren(...Object.entries(SCENES).map(([k, s]) => make('option', { value: k, textContent: s.name, selected: s === scene })));
  $('films').onchange = () => { location.search = `?film=${$('films').value}`; };
  const bane = await loadMap(scene.map);
  game = new HuntGame($('view'));
  game.lock = () => {}; // musa er fri her
  game.onEnd = () => {};
  game.onBroken = (error) => { throw error; };
  game.resume = scene.trip;
  await game.open(bane);
  while (game.travelling || game.readying || !game.quest || scene.ready?.(game) === false) await wait(100);
  await wait(500);
  film = await scene.start(game, wait);
  takes = [...film.shots];
  try { edit = JSON.parse(KEPT.getItem(STORE)); } catch { edit = null; }
  if (!valid(edit) || (scene.before && JSON.stringify(edit.clips) === JSON.stringify([scene.before(takes[0].long)]))) edit = fresh();
  director = new Director(film, edit, { wears: () => worn });
  film.director = director;
  director.held = true;
  film.wantsOut = () => false;
  film.finish = () => { director.held = true; track?.pause(); film.time = film.long - 0.001; stop2(); };
  const { update } = Object.getPrototypeOf(film);
  film.update = function (delta) {
    update.call(film, delta);
    if (director.held) { game.veil.visible = false; game.note.visible = false; } else hear();
    if (worn && !game.inVR) { game.camera.fov = WORN; game.camera.updateProjectionMatrix(); }
  };
  if (scene.marks) {
    lens = new Lens(game.renderer);
    const paint = game.renderer.render.bind(game.renderer);
    game.renderer.render = (what, camera) => {
      const c = shownClip();
      const mm = mmOf(game.camera.fov);
      const free = what === game.scene && !game.renderer.getRenderTarget() && c?.focus && film.shot;
      if (what === game.scene) film.sets?.(free && worn ? clamp(40 * spread(depthOf(scene.marks.Skjermen), sharpAt(), mmOf(c.cam?.keys[0].fov ?? 40), c.focus.stop), 0, 1) : 0);
      if (!free || worn) { paint(what, camera); return; }
      lens.draw(paint, what, camera, { focus: sharpAt(), mm, stop: c.focus.stop, peak: playing() ? 0 : clamp((peaks - performance.now()) / 400, 0, 1) });
    };
  }
  game.quest.finale = film;
  while (!film.ready()) await wait(50);
  film.placed = true;
  film.mark();
  // Alle bildene tegnes én gang, så skjermkortet kjenner alt før du begynner.
  director.load(fresh());
  for (let i = 0; i < takes.length; i++) {
    $('loading').textContent = `Gjør klar bilde ${i + 1} av ${takes.length} …`;
    director.seek(director.starts[i] + takes[i].long / 2);
    const from = performance.now();
    do await wait(120); while (game.arrivals.waiting.length && performance.now() - from < 4000);
    pictures.set(`t${i}`, snap());
  }
  rebuild(0);
  $('cover').remove();
  store();
  game.sound?.context?.suspend?.();
  tip('Dra i bildet for å dreie kameraet. Rull for å gå nærmere.');
  setInterval(() => { if (playing()) { const i = under(now()); if (i !== chosen) { chosen = i; draw(); } else needle(); } }, 40);
  new ResizeObserver(draw).observe($('line'));
  window.klippebord = { game, film, director, get edit() { return edit; }, go, play, stop, get now() { return now(); }, lens };
}
function stop2() { game.sound?.context?.suspend?.(); film.hush(); draw(); }
begin().catch((error) => { console.error(error); $('loading').textContent = `Klippebordet startet ikke: ${error.message}. Last siden på nytt.`; });
