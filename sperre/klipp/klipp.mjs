#!/usr/bin/env node
// Gjør et opptak om til et ferdig, stående klipp på 1080x1920: utsnitt, tekst, logo til slutt og riktig lydnivå.
//   node sperre/klipp/klipp.mjs oppskrift.json ut.mp4
// Trenger node 22, ffmpeg og Chrome (tegner teksten). Virker på både Mac og Linux.
//
// Oppskriften: { "deler": [{ "fil": "opptak.mp4", "fra": 12.5, "til": 21, "midt": 0.5, "fart": 1 }],
//                "tekst": [{ "fra": 0, "til": 2.5, "ord": "They took my friends.", "hvor": 0.2 }],
//                "lyd": "spill" | "ingen" | "musikk.mp3", "stemmeAv": true, "logo": 1.6 }
// Er det prat i opptaket: bytt "stemmeAv" med "stemme": "grynt" (apelyder uten ord) eller "ape" (apestemme der ordene kan høres). Begge gjør om all lyden, så legg gjerne "musikk": "fil.mp3" under.
// En del kan ha "stille": [[31.2, 33]], tider i opptaket der lyden dempes, for eksempel et banneord eller et navn.
// midt er hvor i bredden et liggende bilde beskjæres, fra 0 til 1. hvor er høyden på teksten, fra 0 øverst til 1 nederst.
// Tekst legges mellom 0.12 og 0.65, for resten dekkes av knapper og tekst i appene.
// Opptak fra brillene kan ha stemmen til den som spiller. Derfor stopper verktøyet hvis lyden skal med, og verken stemmeAv er satt av en som har hørt gjennom, eller stemmen gjøres om.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { apeVoice } from './stemme.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [W, H, FPS, LOUD] = [1080, 1920, 30, -14];
const [file, out] = process.argv.slice(2);
if (!file || !out) throw new Error('Bruk: node klipp.mjs oppskrift.json ut.mp4');
const recipe = JSON.parse(fs.readFileSync(file, 'utf8'));
const { deler, tekst = [], lyd = 'spill', logo = 1.6 } = recipe;
const near = (f) => path.resolve(path.dirname(file), f);
const ape = lyd === 'spill' && ['ape', 'grynt'].includes(recipe.stemme);
if (recipe.stemme && !ape) throw new Error('"stemme" kan bare være "ape" eller "grynt", og bare når "lyd" er "spill".');
if (recipe.musikk && !ape) throw new Error('"musikk" legges bare under apestemmen. Bruk ellers "lyd": "fil.mp3".');
if (lyd === 'spill' && !ape && recipe.stemmeAv !== true) throw new Error('Lyden fra opptaket skal med, men "stemmeAv": true mangler. Hør gjennom opptaket først, eller bruk "stemme": "grynt", "lyd": "ingen" eller en musikkfil.');
for (const t of tekst) if ((t.hvor ?? 0.2) < 0.12 || (t.hvor ?? 0.2) > 0.65) throw new Error(`Teksten «${t.ord}» havner under knappene i appene. Bruk hvor fra 0.12 til 0.65.`);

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

const inputs = [], graph = [];
let total = 0;
for (const [i, d] of deler.entries()) {
  const f = near(d.fil), info = probe(f), v = info.streams.find((s) => s.codec_type === 'video'), sound = info.streams.some((s) => s.codec_type === 'audio');
  const from = d.fra ?? 0, to = Math.min(d.til ?? Infinity, +info.format.duration), speed = d.fart ?? 1, long = (to - from) / speed;
  if (!(long > 0)) throw new Error(`${d.fil}: fra ${from} til ${to} er ingenting`);
  // Lyden av det siste opptaket får klinge ut under logoen.
  const tail = i === deler.length - 1 ? Math.min(logo, (+info.format.duration - to) / speed) : 0, heard = long + Math.max(0, tail);
  inputs.push('-ss', String(from), '-t', String(heard * speed), '-i', f);
  const wide = v.width / v.height > W / H;
  const crop = wide ? `crop=trunc(ih*${W}/${H}/2)*2:ih:(iw-ow)*${d.midt ?? 0.5}:0` : `crop=iw:trunc(iw*${H}/${W}/2)*2:0:(ih-oh)/2`;
  graph.push(`[${i}:v]trim=duration=${to - from},setpts=(PTS-STARTPTS)/${speed},${crop},scale=${W}:${H}:flags=lanczos,fps=${FPS},setsar=1,format=yuv420p[v${i}]`);
  const quiet = (d.stille ?? []).filter(([a, b]) => b > from && a < from + heard * speed).map(([a, b]) => `,volume=0:enable='between(t,${Math.max(0, a - from)},${b - from})'`).join('');
  graph.push(lyd === 'spill' && sound ? `[${i}:a]asetpts=PTS-STARTPTS${quiet},atempo=${speed},aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${heard},afade=t=in:d=0.02,afade=t=out:st=${tail > 0 ? long : Math.max(0, long - 0.03)}:d=${tail > 0 ? tail : 0.03}[a${i}]` : `anullsrc=r=48000:cl=stereo,atrim=0:${long}[a${i}]`);
  total += long;
}
let n = deler.length;
graph.push(`${deler.map((_, i) => `[v${i}]`).join('')}concat=n=${n}:v=1:a=0[pv]`, `${deler.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[pa]`);
// Logoen kommer over det siste bildet, som stanser og blir mørkt og uskarpt.
const all = total + logo;
graph.push(`[pv]tpad=stop_mode=clone:stop_duration=${logo}[long]`);
let last = 'long';
const over = (png, from, to, fade) => { inputs.push('-loop', '1', '-r', String(FPS), '-t', String(all), '-i', png); graph.push(`[${n}:v]format=rgba,fade=t=in:st=${from}:d=${fade}:alpha=1,fade=t=out:st=${Math.max(from, to - fade)}:d=${fade}:alpha=1[o${n}]`, `[${last}][o${n}]overlay=enable='between(t,${from},${to})'[l${n}]`); last = `l${n}`; n++; };
for (const [i, t] of tekst.entries()) over(picture(`t${i}`, `<p style="top:${(t.hvor ?? 0.2) * 100}%">${escape(t.ord)}</p>`), t.fra ?? 0, t.til ?? total, t.fra ? 0.12 : 0.001);
if (logo) {
  graph.push(`[${last}]split[b0][b1]`, `[b1]scale=${W / 8}:-2,gblur=sigma=5,scale=${W}:${H},eq=brightness=-0.22[b2]`, `[b0][b2]overlay=enable='gte(t,${total})'[dim]`); last = 'dim';
  const art = `data:image/webp;base64,${fs.readFileSync(path.join(HERE, 'logo.webp')).toString('base64')}`;
  over(picture('logo', `<img src="${art}">`), total, all + 1, 0.15);
}
let sound = 'pa';
if (!['spill', 'ingen'].includes(lyd)) { inputs.push('-i', near(lyd)); graph.push('[pa]anullsink', `[${n}:a]aresample=48000,aformat=channel_layouts=stereo[mu]`); sound = 'mu'; }
graph.push(`[${sound}]apad,atrim=0:${all},afade=t=out:st=${all - 0.5}:d=0.5[ut]`);

const raw = path.join(tmp, 'raa.mov');
run('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', graph.join(';'), '-map', `[${last}]`, '-map', '[ut]', '-t', String(all), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', String(FPS), '-c:a', 'pcm_s16le', raw]);
let mixed = raw;
if (ape) {
  const voice = path.join(tmp, 'ape.wav'), extra = recipe.musikk ? ['-stream_loop', '-1', '-i', near(recipe.musikk)] : [];
  apeVoice(raw, voice, recipe.stemme);
  mixed = path.join(tmp, 'ape.mov');
  const under = recipe.musikk ? `[2:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-26:TP=-3,aresample=48000[mu];[1:a][mu]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=${all - 0.5}:d=0.5[m]` : '[1:a]anull[m]';
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-i', voice, ...extra, '-filter_complex', under, '-map', '0:v', '-map', '[m]', '-c:v', 'copy', '-c:a', 'pcm_s16le', '-t', String(all), mixed]);
}
// Lyden måles først og rettes så i ett grep, så den ikke pumper.
const measure = (f) => { const { stderr } = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', `loudnorm=I=${LOUD}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-']); return JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1)); };
const m = measure(mixed), quiet = !Number.isFinite(+m.input_i);
const level = quiet ? 'anull' : `loudnorm=I=${LOUD}:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
run('ffmpeg', ['-y', '-loglevel', 'error', '-i', mixed, '-map_metadata', '-1', '-c:v', 'copy', '-af', `${level},aresample=48000`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
const end = probe(out), v = end.streams.find((s) => s.codec_type === 'video');
console.log(`${out}: ${v.width}x${v.height}, ${(+end.format.duration).toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, lyd ${quiet ? 'stille' : `${measure(out).input_i} LUFS`}`);
if (recipe.stemme === 'ape') console.log('Stemmen er gjort om, men ordene kan høres. Hør etter navn og steder før klippet legges ut.');
