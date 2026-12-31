// Lydene i appen. De er laget av ekte opptak, se sperre/kilder.json, og skal ikke pakkes en gang til. Lydknappen huskes på telefonen.
// Nettleseren slipper ikke til lyd før det første trykket, så alt hentes da.
const KEEP = 'apeduction.tv.lyd', LEVEL = .55;   // så høyt når alt er på
const FILES = ['trykk', 'tilbake', 'kan_ikke', 'kort_trekkes', 'kort_ut', 'monster_ut', 'bolge_starter', 'publikum_gisper', 'publikum_jubler', 'taarn_bygges', 'oppgradering', 'stjerne', 'ny_avis', 'seier', 'tap', 'foresporsel', 'godtatt'];
const GAP = { publikum_gisper: 2.5, publikum_jubler: 2.5, monster_ut: .4 };   // sekunder før den samme kan komme igjen
const made = {}, last = {}; let ctx = null, out = null, on = true;
try { on = localStorage.getItem(KEEP) !== 'av'; } catch { /* da er den på */ }

function wake() {
  if (!on || !globalThis.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = LEVEL; out.connect(ctx.destination);
    for (const n of FILES) fetch(new URL(`./lyd/${n}.mp3`, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then((b) => ctx.decodeAudioData(b)).then((b) => { made[n] = b; }).catch(() => { /* uten lyd går alt som før */ });
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => { /* prøver igjen ved neste trykk */ });
}
for (const what of ['pointerdown', 'keydown']) addEventListener(what, wake, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });

// wait er sekunder til den skal komme, og much er hvor sterk den er.
export function play(name, much = 1, wait = 0) {
  if (!on || !ctx || !made[name] || document.hidden) return; const t = ctx.currentTime + wait;
  if (t - (last[name] ?? -9) < (GAP[name] ?? .05)) return; last[name] = t;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = made[name]; s.playbackRate.value = name === 'stjerne' ? 1 : .97 + Math.random() * .06; g.gain.value = much; s.connect(g).connect(out); s.start(t); play.count = (play.count ?? 0) + 1;
}
export const sounds = () => on;
export function setSounds(yes) { on = yes; try { localStorage.setItem(KEEP, yes ? 'paa' : 'av'); } catch { /* huskes ikke */ } if (yes) wake(); else ctx?.suspend(); }
