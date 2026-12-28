#!/usr/bin/env node
// Gjør et opptak om til et ferdig, stående klipp på 1080x1920: utsnitt, tekst, logo til slutt og riktig lydnivå.
//   node sperre/klipp/klipp.mjs oppskrift.json ut.mp4
// Trenger node 22, ffmpeg og Chrome (tegner teksten). Virker på både Mac og Linux.
//
// Oppskriften: { "deler": [{ "fil": "opptak.mp4", "fra": 12.5, "til": 21, "midt": 0.5, "fart": 1 }],
//                "tekst": [{ "fra": 0, "til": 2.5, "ord": "They took my friends.", "hvor": 0.2 }],
//                "lyd": "spill" | "spor" | "ingen" | "musikk.mp3", "stemmeAv": true, "logo": 1.6 }
// Er det prat i opptaket, brukes ikke lyden derfra slik den er. Å gjøre om hele lydsporet ble forstyrrende (Peder og Martin 27.12.2026).
// Da er "lyd": "spor", og lyden bygges av rene filer fra spillet. Alle tider er på tidslinja:
//   "musikk": [{ "fil": "a.mp3", "fra": 0, "til": 2.6, "start": 4, "fart": 0.7, "db": -4 }]   start er hvor i fila den begynner
//   "effekter": [{ "fil": "boing.mp3", "ved": 1.2, "start": 0, "lengde": 0.6, "db": -6 }]
//   "apelyder": som effekter, men på eget spor, noen få korte lyder
//   "stemme": [{ "fil": "stor.wav", "ved": 2.7, "start": 4.6, "lengde": 2.3, "ord": "Boom!", "hvor": 0.6 }]   lett forvrengt stemme fra stemme.py, bare når Peder har sagt ja. ord kommer i en boble. Musikk og effekter går ned mens den snakker
// "utgave": 2 gir lydsporene nye navn, så Premiere ikke blander dem med de gamle.
// En del kan ha "stille": [[31.2, 33]], tider i opptaket der lyden dempes, for eksempel et banneord eller et navn.
// Flytter motivet seg: bruk "sikte": [[11, 0.4], [12.5, 0.67]] i stedet for midt. Det er tid i opptaket og hvor i bredden motivet er, og utsnittet følger etter.
// "bredde": 760 tar med så mange piksler i bredden i stedet for å fylle hele høyden. Resten fylles med samme bilde, uskarpt.
// Et tredje ord i kommandoen er en mappe der hvert lag legges for seg til Premiere: klippeliste.json, tekst og logo som png, stemme og musikk som wav.
// Veldig lav "fart", som 0.04, fryser bildet. "logo": 0 for filmer under ti sekunder, så de går i ring.
// "start" er hvor råklippet begynner i hele filmen, i sekunder, og brukes bare i klippelista.
// midt er hvor i bredden et liggende bilde beskjæres, fra 0 til 1. hvor er høyden på teksten, fra 0 øverst til 1 nederst.
// "stor": true på en tekst dobler størrelsen. "plate": true gir en tekst mørk bakgrunn når bildet er lyst. "side": "left" eller "right" flytter en boble bort fra ansiktet.
// Tekst legges mellom 0.12 og 0.7, for resten dekkes av knapper og tekst i appene.
// Opptak fra brillene kan ha stemmen til den som spiller. Derfor stopper verktøyet hvis lyden skal med, og stemmeAv ikke er satt av en som har hørt gjennom.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [W, H, FPS, LOUD] = [1080, 1920, 30, -14];
const [file, out, layers] = process.argv.slice(2);
if (!file || !out) throw new Error('Bruk: node klipp.mjs oppskrift.json ut.mp4');
const recipe = JSON.parse(fs.readFileSync(file, 'utf8'));
const { deler, tekst = [], lyd = 'spill', logo = 1.6, logoLys = -0.22 } = recipe;
const near = (f) => path.resolve(path.dirname(file), f);
if (recipe.stemme && !Array.isArray(recipe.stemme)) throw new Error('"stemme" er nå en liste med lyder fra stemme.py.');
const tracks = lyd === 'spor' ? { musikk: recipe.musikk ?? [], effekter: recipe.effekter ?? [], apelyder: recipe.apelyder ?? [], stemme: recipe.stemme ?? [] } : null;
const replikker = (recipe.stemme ?? []).filter((r) => r.ord);
if (!tracks && (recipe.musikk || recipe.effekter || recipe.apelyder || recipe.stemme)) throw new Error('musikk, effekter, apelyder og stemme krever "lyd": "spor".');
if (lyd === 'spill' && recipe.stemmeAv !== true) throw new Error('Lyden fra opptaket skal med, men "stemmeAv": true mangler. Hør gjennom opptaket først, eller bruk "lyd": "spor", "ingen" eller en musikkfil.');
for (const t of [...tekst, ...replikker.map((r) => ({ hvor: 0.65, ...r }))]) if ((t.hvor ?? 0.2) < 0.12 || (t.hvor ?? 0.2) > 0.7) throw new Error(`Teksten «${t.ord}» havner under knappene i appene. Bruk hvor fra 0.12 til 0.7.`);

const CHROME = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium');
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`${path.basename(cmd)}: ${r.stderr.slice(-1500)}`); return r; };
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,duration:format=duration', '-of', 'json', f], { encoding: 'utf8' }));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'klipp-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const escape = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function picture(name, body) {
  const page = path.join(tmp, `${name}.html`), png = path.join(tmp, `${name}.png`);
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden}
    p{position:absolute;left:90px;right:90px;transform:translateY(-50%);text-align:center;font:800 84px/1.12 Arial,"Liberation Sans",sans-serif;color:#fff;-webkit-text-stroke:14px #10141c;paint-order:stroke fill;text-wrap:balance}
    img{position:absolute;left:140px;width:800px;top:430px}</style>${body}`);
  run(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', `--user-data-dir=${path.join(tmp, 'c')}`, `--window-size=${W},${H}`, `--screenshot=${png}`, pathToFileURL(page).href]);
  return png;
}

const inputs = [], graph = [], list = [];
let total = 0;
for (const [i, d] of deler.entries()) {
  const f = near(d.fil), info = probe(f), v = info.streams.find((s) => s.codec_type === 'video'), sound = info.streams.some((s) => s.codec_type === 'audio');
  const from = d.fra ?? 0, to = Math.min(d.til ?? Infinity, +info.format.duration), speed = d.fart ?? 1, long = (to - from) / speed;
  if (!(long > 0)) throw new Error(`${d.fil}: fra ${from} til ${to} er ingenting`);
  // Lyden av det siste opptaket får klinge ut under logoen.
  const tail = i === deler.length - 1 ? Math.min(logo, (+info.format.duration - to) / speed) : 0, heard = long + Math.max(0, tail);
  inputs.push('-ss', String(from), '-t', String(heard * speed), '-i', f);
  const wide = v.width / v.height > W / H, fill = wide ? v.height * W / H : v.width;
  if ((d.sikte || d.bredde) && !wide) throw new Error(`${d.fil}: sikte og bredde gjelder bare liggende opptak`);
  const seen = Math.min(v.width, Math.max(fill, d.bredde ?? fill)), even = (x) => Math.floor(x / 2) * 2;
  // midt er et punkt mellom ytterkantene av utsnittet, sikte er et punkt i bildet. Under regnes alt som venstre kant i piksler.
  const edge = (w) => (d.sikte ? d.sikte.map(([t, c]) => [t - from, Math.min(v.width - w, Math.max(0, c * v.width - w / 2))]) : [[0, (v.width - w) * (d.midt ?? 0.5)]]);
  const follow = (keys) => keys.reduceRight((rest, [t, x], k) => { const next = keys[k + 1]; const here = next ? `${x}+(t-${t})*${(next[1] - x) / (next[0] - t)}` : `${x}`; return next ? `if(lt(t,${next[0]}),${k ? here : `if(lt(t,${t}),${x},${here})`},${rest})` : here; }, '');
  // Hver del får nøyaktig så mange bilder som den skal, ellers kommer klippene litt for tidlig etter sakte bilder, og tekst og lyd kommer for sent.
  const frames = Math.round((total + long) * FPS) - Math.round(total * FPS);
  const start = `[${i}:v]trim=duration=${to - from},setpts=PTS-STARTPTS`, end = `setpts=PTS/${speed},fps=${FPS},tpad=stop_mode=clone:stop_duration=2,trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`;
  const [w, narrow] = [even(seen), even(fill)];
  if (!wide) graph.push(`${start},crop=iw:trunc(iw*${H}/${W}/2)*2:0:(ih-oh)/2,scale=${W}:${H}:flags=lanczos,${end}`);
  else if (w <= narrow) graph.push(`${start},crop=${narrow}:ih:x='${follow(edge(narrow))}':y=0,scale=${W}:${H}:flags=lanczos,${end}`);
  else graph.push(`${start},split[f${i}][g${i}]`, `[f${i}]crop=${w}:ih:x='${follow(edge(w))}':y=0,scale=${W}:-2:flags=lanczos[h${i}]`, `[g${i}]crop=${narrow}:ih:x='${follow(edge(narrow))}':y=0,scale=${W / 8}:${H / 8},gblur=sigma=7,scale=${W}:${H},eq=brightness=-0.12[k${i}]`, `[k${i}][h${i}]overlay=0:(H-h)/2,${end}`);
  const zoom = W / w;
  list.push({ fil: path.basename(f), fra: from, til: to, ...(d.start === undefined ? {} : { fraIHeleFilmen: +(d.start + from).toFixed(3), tilIHeleFilmen: +(d.start + to).toFixed(3) }), fart: speed, paaTidslinja: +total.toFixed(3), varighet: +long.toFixed(3), skala: +(zoom * 100).toFixed(2), utsnitt: edge(w).map(([t, x]) => ({ tidIOpptaket: +(t + from).toFixed(3), posisjonX: +(W / 2 + (v.width / 2 - x - w / 2) * zoom).toFixed(1), posisjonY: H / 2 })), bakgrunn: w > narrow ? { skala: +(H / v.height * 100).toFixed(2), merk: 'samme klipp under, uskarpt og litt mørkere' } : null, stille: d.stille ?? [] });
  const quiet = (d.stille ?? []).filter(([a, b]) => b > from && a < from + heard * speed).map(([a, b]) => `,volume=0:enable='between(t,${Math.max(0, a - from)},${b - from})'`).join('');
  graph.push(lyd === 'spill' && sound ? `[${i}:a]asetpts=PTS-STARTPTS${quiet},atempo=${speed},aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${heard},afade=t=in:d=0.02,afade=t=out:st=${tail > 0 ? long : Math.max(0, long - 0.03)}:d=${tail > 0 ? tail : 0.03}[a${i}]` : `anullsrc=r=48000:cl=stereo,atrim=0:${long}[a${i}]`);
  total += long;
}
let n = deler.length;
graph.push(`${deler.map((_, i) => `[v${i}]`).join('')}concat=n=${n}:v=1:a=0[pv]`, `${deler.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[pa]`);
// Logoen kommer over det siste bildet, som stanser og blir mørkt og uskarpt. "logoLys" er hvor mye mørkere, fra -1 til 0.
const all = total + logo;
graph.push(`[pv]tpad=stop_mode=clone:stop_duration=${logo}[long]`);
let last = 'long';
const pictures = [];
const over = (png, from, to, fade) => { pictures.push({ fil: path.basename(png), fra: +from.toFixed(3), til: +Math.min(to, all).toFixed(3), inntoning: fade }); inputs.push('-loop', '1', '-r', String(FPS), '-t', String(all), '-i', png); graph.push(`[${n}:v]format=rgba,${from > 0 ? `fade=t=in:st=${from}:d=${fade}:alpha=1,` : ''}fade=t=out:st=${Math.max(from, to - fade)}:d=${fade}:alpha=1[o${n}]`, `[${last}][o${n}]overlay=enable='between(t,${from},${to})'[l${n}]`); last = `l${n}`; n++; };
for (const [i, t] of tekst.entries()) over(picture(`t${i}`, `<p style="top:${(t.hvor ?? 0.2) * 100}%${t.stor ? ';font-size:150px' : ''}">${t.plate ? `<span style="display:inline-block;padding:14px 34px;border-radius:28px;background:#10141cd9">${escape(t.ord)}</span>` : escape(t.ord)}</p>`), t.fra ?? 0, t.til ?? total, t.fra ? 0.12 : 0.001);
// Replikker som varer inn i logoen, legges over den, ellers blir bobla med i det uskarpe bildet bak.
const bubble = (r, i) => over(picture(`r${i}`, `<p style="top:${(r.hvor ?? 0.65) * 100}%;text-align:${r.side ?? 'center'}"><span style="display:inline-block;max-width:820px;padding:16px 38px;border-radius:48px;border:8px solid #4d9be6;background:#fdf8ea;color:#2a2018;font-size:76px;-webkit-text-stroke:0">${escape(r.ord)}</span></p>`), r.ved, Math.min(all, r.til ?? r.ved + r.lengde + 0.35), 0.08);
const late = (r) => logo && (r.til ?? r.ved + r.lengde + 0.35) > total;
replikker.forEach((r, i) => { if (!late(r)) bubble(r, i); });
if (logo) {
  graph.push(`[${last}]split[b0][b1]`, `[b1]scale=${W / 8}:-2,gblur=sigma=5,scale=${W}:${H},eq=brightness=${logoLys}[b2]`, `[b0][b2]overlay=enable='gte(t,${total - 0.05})'[dim]`); last = 'dim';
  const art = `data:image/webp;base64,${fs.readFileSync(path.join(HERE, 'logo.webp')).toString('base64')}`;
  over(picture('logo', `<img src="${art}">`), total, all + 1, 0.15);
  replikker.forEach((r, i) => { if (late(r)) bubble(r, i); });
}
let sound = 'pa';
if (!['spill', 'ingen', 'spor'].includes(lyd)) { inputs.push('-i', near(lyd)); graph.push('[pa]anullsink', `[${n}:a]aresample=48000,aformat=channel_layouts=stereo[mu]`); sound = 'mu'; }
graph.push(`[${sound}]apad,atrim=0:${all},afade=t=out:st=${all - 0.5}:d=0.5[ut]`);

const raw = path.join(tmp, 'raa.mov');
run('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', graph.join(';'), '-map', `[${last}]`, '-map', '[ut]', '-t', String(all), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', String(FPS), '-c:a', 'pcm_s16le', raw]);
let mixed = raw;
const stems = [];
if (tracks) {
  for (const [name, sounds] of Object.entries(tracks)) {
    if (!sounds.length) continue;
    const wav = path.join(tmp, `${name}.wav`), chain = sounds.map((x, i) => {
      const at = x.ved ?? x.fra ?? 0, long = Math.min(x.lengde ?? (x.til === undefined ? Infinity : x.til - at), all - at), speed = x.fart ?? 1, end = Number.isFinite(long) ? `atrim=0:${long},afade=t=out:st=${Math.max(0, long - 0.06)}:d=0.06,` : '';
      return `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=${x.start ?? 0},asetpts=PTS-STARTPTS,asetrate=${48000 * speed},aresample=48000,afade=t=in:d=0.01,${end}volume=${x.db ?? 0}dB,adelay=${Math.round(at * 1000)}:all=1[s${i}]`;
    });
    run('ffmpeg', ['-y', '-loglevel', 'error', ...sounds.flatMap((x) => ['-i', near(x.fil)]), '-filter_complex', `${chain.join(';')};anullsrc=r=48000:cl=stereo,atrim=0:${all}[z];[z]${sounds.map((_, i) => `[s${i}]`).join('')}amix=inputs=${sounds.length + 1}:duration=longest:normalize=0,apad,atrim=0:${all},afade=t=out:st=${all - (logo ? 0.7 : 0.15)}:d=${logo ? 0.7 : 0.15},alimiter=limit=0.89:level=0[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', wav]);
    stems.push(wav);
  }
  if (!stems.length) throw new Error('"lyd": "spor" trenger musikk, effekter, apelyder eller stemme.');
  const talk = stems.find((f) => /stemme\.wav$/.test(f)), under = stems.filter((f) => /(musikk|effekter)\.wav$/.test(f));
  if (talk) for (const f of under) { const low = path.join(tmp, 'lav.wav'); run('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-i', talk, '-filter_complex', `[0:a][1:a]sidechaincompress=threshold=0.03:ratio=2:attack=40:release=500,apad,atrim=0:${all}[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', low]); fs.renameSync(low, f); }
  mixed = path.join(tmp, 'spor.mov');
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, ...stems.flatMap((f) => ['-i', f]), '-filter_complex', `${stems.map((_, i) => `[${i + 1}:a]`).join('')}amix=inputs=${stems.length}:duration=first:normalize=0,alimiter=limit=0.6:level=0:attack=2:release=60[o]`, '-map', '0:v', '-map', '[o]', '-c:v', 'copy', '-c:a', 'pcm_s24le', mixed]);
}
// Lyden måles først og rettes så i ett grep, så den ikke pumper.
const measure = (f) => { const { stderr } = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', `loudnorm=I=${LOUD}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-']); return JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1)); };
const m = measure(mixed), quiet = !Number.isFinite(+m.input_i);
const level = quiet ? 'anull' : `loudnorm=I=${LOUD}:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
run('ffmpeg', ['-y', '-loglevel', 'error', '-i', mixed, '-map_metadata', '-1', '-c:v', 'copy', '-af', `${level},aresample=48000`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
const end = probe(out), v = end.streams.find((s) => s.codec_type === 'video');
console.log(`${out}: ${v.width}x${v.height}, ${(+end.format.duration).toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, lyd ${quiet ? 'stille' : `${measure(out).input_i} LUFS`}`);
if (layers) {
  fs.mkdirSync(layers, { recursive: true });
  for (const p of pictures) fs.copyFileSync(path.join(tmp, p.fil), path.join(layers, p.fil));
  const sounds = [];
  for (const f of stems) { const name = path.basename(f).replace('.wav', recipe.utgave ? `-v${recipe.utgave}.wav` : '.wav'); fs.copyFileSync(f, path.join(layers, name)); sounds.push({ fil: name, fra: 0, innhold: tracks[path.basename(f, '.wav')].map((x) => ({ ...x, fil: path.basename(x.fil) })) }); }
  if (!['spill', 'ingen', 'spor'].includes(lyd)) { fs.copyFileSync(near(lyd), path.join(layers, path.basename(lyd))); sounds.push({ fil: path.basename(lyd), fra: 0 }); }
  const shown = (name) => pictures.find((p) => p.fil === `${name}.png`);
  const words = [...tekst.map((t, i) => ({ ...shown(`t${i}`), ord: t.ord, hvor: t.hvor ?? 0.2 })), ...replikker.map((t, i) => ({ ...shown(`r${i}`), ord: t.ord, hvor: t.hvor ?? 0.65, boble: true }))];
  fs.writeFileSync(path.join(layers, 'klippeliste.json'), JSON.stringify({ sekvens: { bredde: W, hoyde: H, bilderPerSekund: FPS, lengde: +all.toFixed(3) }, bilde: list, tekst: words, logo: logo ? { ...shown('logo'), bakgrunn: `siste bilde fryses fra ${total.toFixed(3)} s, uskarpt og mørkere` } : null, lyd: sounds, lydnivaa: `${LOUD} LUFS` }, null, 1));
  console.log(`lagene ligger i ${layers}`);
}
