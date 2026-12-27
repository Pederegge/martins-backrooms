#!/usr/bin/env node
// Tar opp en film fra spillet: node sperre/opptak/ta-opp.mjs hentet ut-mappe [--prov] [--sek 2]
// Trenger bare node 22 eller nyere, Chrome og ffmpeg med libvpx-vp9. CHROME er stien til Chrome. --prov er lite og raskt, og flatt.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILMS } from './filmer.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..');
const [name, dir = '.', ...more] = process.argv.slice(2);
const film = FILMS[name];
if (!film) throw new Error(`Kjenner bare ${Object.keys(FILMS)}`);
const draft = more.includes('--prov');
const most = more.includes('--sek') ? +more[more.indexOf('--sek') + 1] : 90;
const every = more.includes('--hver') ? +more[more.indexOf('--hver') + 1] : 1; // bare hvert så mange bilder lagres, for å se fort over
const [w, h, times, spots] = draft ? [768, 322, 2, 6] : [1920, 804, 8, 12];
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const GPU = process.env.ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'swiftshader');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css' };
const MARK = "const game = new HuntGame($('view'));";
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (q.url.split('?')[0].endsWith('/')) f += 'index.html';
  if (!path.resolve(f).startsWith(path.resolve(ROOT))) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); r.end(); return; }
    if (f.endsWith('verden/side.js')) b = b.toString().replace(MARK, `${MARK} window.game = game; window.T.hook(game);`).replace('await fetchModes();\nHuntGame', 'await fetchModes(); window.T.side = { enter, get map() { return map; }, get saved() { return saved; } };\nHuntGame');
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  });
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'opptak-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, `--use-angle=${GPU}`, ...(GPU === 'swiftshader' ? ['--enable-unsafe-swiftshader', '--no-sandbox'] : ['--ignore-gpu-blocklist']), '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=960,402', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
process.on('exit', () => { chrome.kill('SIGKILL'); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.log('Slett gjerne', home); } });
const port = await new Promise((ok, no) => { let text = ''; chrome.stderr.on('data', (b) => { text += b; const m = text.match(/ws:\/\/[^:]+:(\d+)/); if (m) ok(m[1]); }); chrome.on('exit', () => no(new Error(`Chrome startet ikke:\n${text}`))); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => { socket.onopen = ok; });
let id = 0; const calls = new Map();
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.method === 'Runtime.exceptionThrown') console.log('FEIL', m.params.exceptionDetails.exception?.description?.slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('KONSOLL', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  const c = calls.get(m.id); if (!c) return;
  calls.delete(m.id); m.error ? c[1](new Error(m.error.message)) : c[0](m.result);
};
const send = (method, params = {}) => new Promise((ok, no) => { calls.set(++id, [ok, no]); socket.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const until = async (test, ms = 120000) => { for (const from = Date.now(); Date.now() - from < ms; await wait(200)) if (await ev(`Boolean(${test})`).catch(() => false)) return; throw new Error(`Kom aldri: ${test}`); };

await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 402, deviceScaleFactor: 1, mobile: false });
const saved = film.map ? { map: film.map, lives: 5, core: true, friends: null, skills: ['fart'], waiting: [], time: 0, route: 5, sword: { owned: false, power: 0, blaster: false } } : null;
await send('Page.addScriptToEvaluateOnNewDocument', { source: `${fs.readFileSync(path.join(HERE, '../inni.js'), 'utf8')};\nif (${Boolean(saved)}) localStorage.setItem('chimps.lagret', JSON.stringify(${JSON.stringify(saved)}));\nT.seed(2);\n${fs.readFileSync(path.join(HERE, 'kamera.js'), 'utf8')}` });
await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/verden/${film.jungle ? '?test' : ''}` });
if (film.jungle) {
  const button = "[...document.querySelectorAll('#stops button')].find((b) => /big jungle/i.test(b.textContent) && !b.disabled)";
  await until(button); await wait(1500); await ev(`${button}.click()`);
} else { await until('window.T?.side'); await ev('T.side.enter(T.side.saved.bane, T.side.saved.trip)'); }
await until('window.T?.game?.running && T.game.quest');
console.log(await ev(`(() => { const gl = T.game.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'ukjent skjermkort'; })()`));
const shots = film.list.map((s) => `{ ${Object.entries(s).map(([k, v]) => `${k}: ${v}`).join(', ')} }`).join(', ');
await ev(`(async () => { const g = T.game, q = g.quest; const real = (ms) => new Promise((ok) => { const from = T.real(); const look = () => (T.real() - from > ms ? ok() : requestAnimationFrame(look)); look(); });
  await T.run(1); window.SHOTS = { list: [${shots}] }; ${film.begin}; await real(2500); SHOTS.total = g.quest.finale.shots.length; window.TAKE = await KAMERA(${JSON.stringify({ w, h, times, spots, flat: draft })}); })()`);

fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${name}.webm`);
const pipe = every > 1 ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '24', '-i', '-', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-crf', draft ? '34' : '30', '-b:v', draft ? '0' : '4200k', '-maxrate', '6500k', '-bufsize', '9000k', '-g', '48', '-row-mt', '1', '-tile-columns', '3', '-threads', '8', '-cpu-used', '3', file], { stdio: ['pipe', 'inherit', 'inherit'] });
const from = Date.now(); let n = 0, last = 0;
for (; n < most * 24; n++) {
  const got = await ev('TAKE(SHOTS)');
  if (!got) break;
  last = got.at;
  const bytes = Buffer.from(got.picture, 'base64');
  if (pipe) { if (!pipe.stdin.write(bytes)) await new Promise((ok) => pipe.stdin.once('drain', ok)); }
  if (n % (every > 1 ? every : 24) === 0) { fs.writeFileSync(path.join(dir, `${name}-${String(n).padStart(4, '0')}.jpg`), bytes); console.log(`bilde ${n}, filmen er på ${got.at.toFixed(2)} s, ${((Date.now() - from) / (n + 1)).toFixed(0)} ms per bilde, mørke ${got.dark}, lys ${got.mean}`); }
}
if (pipe) { pipe.stdin.end(); await new Promise((ok) => pipe.on('close', ok)); console.log(file, (fs.statSync(file).size / 1e6).toFixed(1), 'MB'); }
console.log(`Ferdig: ${n} bilder, ${(n / 24).toFixed(2)} s. Klokka i filmen endte på ${last.toFixed(2)} s.`);
process.exit(0);
