// Lydene i appen. De er laget av ekte opptak, se sperre/kilder.json, og skal ikke pakkes en gang til. Lydknappen huskes på telefonen.
// Nettleseren slipper ikke til lyd før det første trykket, så alt hentes da.
const KEEP = 'apeduction.tv.lyd', LEVEL = .85;   // så høyt når alt er på
const FILES = ['trykk', 'tilbake', 'kan_ikke', 'kort_trekkes', 'kort_ut', 'monster_ut', 'bolge_starter', 'publikum_gisper', 'publikum_jubler', 'taarn_bygges', 'oppgradering', 'stjerne', 'ny_avis', 'seier', 'tap', 'foresporsel', 'godtatt'];
// Fra spillet selv: slagene og skrikene i kampen, så man hører at det skjer noe der nede.
const GAME = { hogg1: 'verden/lyd/ftreff', hogg2: 'verden/lyd/ftreff-2', hogg3: 'verden/lyd/ftreff-3', hyl1: 'monstre/lyd/hyl', hyl2: 'monstre/lyd/hyl2', hyl3: 'monstre/lyd/hyl3', fall: 'monstre/lyd/dunk-2', au: 'monstre/lyd/klask' };
// Ringene som går under: musikken er romvesenklubben, delt i en rolig del og en til kampen. Begge har .12 sekunder ekstra i hver ende, så skjøten ikke høres.
const RINGS = { rolig: ['./lyd/musikk_rolig.mp3', 26.6667], kamp: ['./lyd/musikk_kamp.mp3', 17.7778], salen: ['../verden/lyd/publikum-sorl.mp3', 0] };
const MUSIC = .5, EDGE = .12, rings = {}; let wants = {};
const GAP = { publikum_gisper: 2.5, publikum_jubler: 2.5, monster_ut: .4, hyl1: .8, hyl2: .8, hyl3: .8, fall: .15 };   // sekunder før den samme kan komme igjen
const made = {}, last = {}; let ctx = null, out = null, on = true;
try { on = localStorage.getItem(KEEP) !== 'av'; } catch { /* da er den på */ }

// Lydene fra kampen og ringene hentes først når de skal brukes. Ellers tar de nettet fra banen som holder på å komme.
const asked = new Set();
function load(list) { for (const [n, from] of list) if (!asked.has(n)) { asked.add(n); fetch(new URL(from, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then((b) => ctx.decodeAudioData(b)).then((b) => { made[n] = b; if (RINGS[n]) blend(); }).catch(() => { /* uten lyd går alt som før */ }); } }
function wake() {
  if (!on || !globalThis.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = LEVEL; out.connect(ctx.destination);
    load([...FILES.map((o) => [o, `./lyd/${o}.mp3`])]);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => { /* prøver igjen ved neste trykk */ });
}
for (const what of ['pointerdown', 'keydown']) addEventListener(what, wake, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });

// Hvor sterkt hver ring skal gå nå, fra 0 til 1. De glir over i hverandre, og starter først når de er hentet.
export function under(now) { wants = now; blend(); }
function blend() {
  if (!ctx) return; const t = ctx.currentTime;
  for (const [n, [, long]] of Object.entries(RINGS)) {
    const to = (wants[n] ?? 0) * (n === 'salen' ? 1 : MUSIC); let r = rings[n];
    if (!r) { if (to) { load([[n, RINGS[n][0]]]); if (n !== 'rolig') load(Object.entries(GAME).map(([o, f]) => [o, `../${f}.mp3`])); } if (!to || !made[n]) continue; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = made[n]; s.loop = true; if (long) { s.loopStart = EDGE; s.loopEnd = EDGE + long; } g.gain.value = 0; s.connect(g).connect(out); s.start(t, long ? EDGE : 0); r = rings[n] = { s, g, to: 0 }; }
    if (r.to === to) continue; r.to = to; r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(to, t, .5);
    clearTimeout(r.off); if (!to) r.off = setTimeout(() => { r.s.stop(); if (rings[n] === r) delete rings[n]; }, 4000); // begynner forfra neste gang
  }
}

// wait er sekunder til den skal komme, og much er hvor sterk den er.
export function play(name, much = 1, wait = 0) {
  if (!on || !ctx || !made[name] || document.hidden) return; const t = ctx.currentTime + wait;
  if (t - (last[name] ?? -9) < (GAP[name] ?? .05)) return; last[name] = t;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = made[name]; s.playbackRate.value = name === 'stjerne' ? 1 : .97 + Math.random() * .06; g.gain.value = much; s.connect(g).connect(out); s.start(t); play.count = (play.count ?? 0) + 1;
}
export const sounds = () => on;
export function setSounds(yes) { on = yes; try { localStorage.setItem(KEEP, yes ? 'paa' : 'av'); } catch { /* huskes ikke */ } if (yes) wake(); else ctx?.suspend(); }
