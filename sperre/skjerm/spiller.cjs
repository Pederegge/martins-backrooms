// Lar en agent spille på datamaskin slik et menneske gjør: ekte taster, ekte mus og hele skjermbildet, også linja nederst og sidene rundt spillet. Se LESMEG.md.
// Start:  node sperre/skjerm/spiller.cjs <port> <forside, lobby, bane eller modus:navn> <mus, flate, taster eller kontroll> [bildemappe] [frø]
// Spill:  curl -s localhost:<port> -d 'hold W 2, look 90, click, wait 1'
const http = require('http'), fs = require('fs'), path = require('path');
const { open } = require('../lib.cjs');
const { fakePad: prepare } = require('./kontroll.cjs');
const [port, what, device = 'mus', dir = `/tmp/skjerm/${what}`, seed = 1] = process.argv.slice(2);
const [W, H] = [1280, 800];
const DEGREE = 0.0022 * 180 / Math.PI;       // så mange grader gir én piksel med vanlig fart
const SWIPE = { mus: [900, 0.12], flate: [380, 0.22] }[device] ?? [380, 0.22]; // så langt kommer du før du må løfte, og hvor lang tid det tar
const SECRET = ['jungel', 'krone'];         // kart uten plass i historien. De åpnes som en modus
const MOST = 20;                             // sekunder i ett steg
const PADS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
const NAMES = { space: 'Space', shift: 'ShiftLeft', enter: 'Enter', esc: 'Escape', tab: 'Tab', ctrl: 'ControlLeft', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', backspace: 'Backspace' };
const code = (k) => (/^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : /^\d$/.test(k) ? `Digit${k}` : NAMES[k.toLowerCase()] ?? k);
const HELP = device === 'kontroll'
  ? 'stick <x> <y> <sek> (venstre stikke, -1 til 1, y 1 er fram), aim <x> <y> <sek> (høyre stikke), both <x> <y> <x2> <y2> <sek>, press <a b x y lb rb lt rt view menu l3 r3 up down left right> [sek], wait <sek>, around'
  : `hold <taster med + mellom, W+D> <sek>, tap <tast>, twice <tast> <sek> (to raske trykk, og hold), look <grader, minus er venstre> [grader opp], walklook <taster> <sek> <grader> [grader opp] (går mens du snur deg), point <x> <y> (musepekeren når den er fri, av ${W}x${H}), click, press <sek> (holder museknappen), rightclick, scroll <hakk>, wait <sek>, around`;

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const [kind, name] = what.split(':');
  const how = what === 'forside' ? {} : what === 'lobby' ? { fresh: true } : kind === 'modus' || SECRET.includes(kind) ? { mode: name ?? kind } : kind === 'storm' ? { map: 'ruinbyen', over: { stage: 'båt' } } : { map: kind === 'flukt' ? 'romskip' : kind, over: name ? JSON.parse(what.slice(kind.length + 1)) : {} };
  const s = await open({ ...how, seed: +seed, quiet: true, w: W, h: H, prepare });
  const { page } = s;
  if (what === 'lobby') await require('../blind/hopp.cjs').skipFilm(s);
  if (what === 'flukt') { await s.run(12); await s.ev(() => T.game.quest.launch()); }
  await s.ev((pad) => { delete T.game.lock; T.frames = []; if (pad) { PAD.on = true; dispatchEvent(new Event('gamepadconnected')); } }, device === 'kontroll');
  let [n, said] = [0, 0], busy = Promise.resolve();
  let mouse = [W / 2, H / 2];
  await page.mouse.move(...mouse);
  const running = () => s.ev(() => Boolean(T.game.running));
  const pass = async (sec) => { if (await running()) await s.run(sec); else await page.waitForTimeout(sec * 1000); };
  const picture = async () => { if (await running()) await s.ev(() => { T.draw(); }); await page.waitForTimeout(40); return page.screenshot({ type: 'jpeg', quality: 80 }); };
  const keep = async () => { const b = await picture(); await s.ev(async (u) => { const i = new Image(); i.src = u; await i.decode(); T.frames.push(i); }, `data:image/jpeg;base64,${b.toString('base64')}`); };
  const spend = async (sec, snaps = true) => { const parts = Math.max(1, Math.min(4, Math.round(sec / 3))); for (let i = 0; i < parts; i++) { await pass(sec / parts); if (snaps && i < parts - 1) await keep(); } };
  // Snur blikket i små bevegelser, slik hånden gjør. Er pekeren ikke låst, skjer det ingenting, akkurat som på ordentlig.
  const look = async (right, up, least = 0) => {
    let [dx, dy] = [right / DEGREE, -up / DEGREE];
    if (device === 'taster') { for (const [d, a, b] of [[right, 'ArrowLeft', 'ArrowRight'], [up, 'ArrowDown', 'ArrowUp']]) if (d) { await page.keyboard.down(d < 0 ? a : b); await pass(Math.abs(d) / (b === 'ArrowUp' ? 74 : 115)); await page.keyboard.up(d < 0 ? a : b); } return; }
    const sweeps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / SWIPE[0])), each = 8, wait = Math.max(least / sweeps, SWIPE[1]);
    for (let i = 0; i < sweeps * each; i++) {
      await s.ev(([x, y]) => (document.pointerLockElement ?? document.body).dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true })), [dx / sweeps / each, dy / sweeps / each]);
      await pass(wait / each);
    }
  };
  const pad = (o) => s.ev((o) => { Object.assign(PAD, o); }, o);
  const act = async (line) => {
    const [word, ...rest] = line.trim().split(/\s+/);
    const num = rest.map(Number), sec = (i, usual = 0.15) => Math.min(MOST, Math.max(0.05, num[i] || usual));
    const keys = () => rest[0].split('+').map(code);
    const down = async (list) => { for (const k of list) await page.keyboard.down(k); }, up = async (list) => { for (const k of list) await page.keyboard.up(k); };
    if (word === 'wait') await spend(sec(0, 1));
    else if (word === 'around') for (let i = 0; i < 4; i++) { if (device === 'kontroll') { await keep(); await pad({ axes: [0, 0, 1, 0] }); await pass(0.6); await pad({ axes: [0, 0, 0, 0] }); } else { await keep(); await look(90, 0); } }
    else if (device === 'kontroll') {
      if (word === 'stick' || word === 'aim' || word === 'both') {
        const [a, b, c, d] = word === 'both' ? num : word === 'aim' ? [0, 0, ...num] : [...num.slice(0, 2), 0, 0];
        await pad({ axes: [a, -b, c, -d] }); await spend(sec(word === 'both' ? 4 : 2, 0.5)); await pad({ axes: [0, 0, 0, 0] }); await pass(0.05);
      } else if (word === 'press' && rest[0]?.toLowerCase() in PADS) { const b = PADS[rest[0].toLowerCase()]; await s.ev((b) => { PAD.down[b] = true; }, b); await spend(sec(1)); await s.ev((b) => { PAD.down[b] = false; }, b); await pass(0.1); } else return `Kjenner ikke «${line}». ${HELP}`;
    } else if (word === 'tap' && rest[0]?.toLowerCase() === 'esc' && await s.ev(() => Boolean(document.pointerLockElement))) { await s.ev(() => document.exitPointerLock()); await page.waitForTimeout(200); await pass(0.3); } // nettleseren tar det første trykket på Esc og slipper musa, og spillet får det ikke
    else if (word === 'hold') { const k = keys(); await down(k); await spend(sec(1, 1)); await up(k); }
    else if (word === 'tap') { const k = keys(); await down(k); await pass(0.12); await up(k); await pass(0.2); }
    else if (word === 'twice') { const k = keys(); await down(k); await pass(0.08); await up(k); await pass(0.08); await down(k); await spend(sec(1, 1)); await up(k); }
    else if (word === 'look') await look(num[0] || 0, num[1] || 0);
    else if (word === 'walklook') { const k = keys(); await down(k); await look(num[2] || 0, num[3] || 0, sec(1, 1)); await up(k); }
    else if (word === 'point') { mouse = [num[0], num[1]]; await page.mouse.move(...mouse); await pass(0.1); }
    else if (word === 'click') { await page.mouse.down(); await pass(0.1); await page.mouse.up(); await page.waitForTimeout(150); await pass(0.3); }
    else if (word === 'press') { await page.mouse.down(); await spend(sec(0, 1)); await page.mouse.up(); await pass(0.2); }
    else if (word === 'rightclick') { await page.mouse.down({ button: 'right' }); await pass(0.1); await page.mouse.up({ button: 'right' }); await pass(0.3); }
    else if (word === 'scroll') for (let i = 0; i < Math.min(20, Math.abs(num[0] || 1)); i++) { await page.mouse.wheel(0, Math.sign(num[0] || 1) * 100); await pass(0.3); }
    else return `Kjenner ikke «${word}». ${HELP}`;
  };
  const step = async (body) => {
    const odd = [], from = await s.ev(() => T.t);
    for (const line of body.split(/[,\n]/).filter((l) => l.trim())) {
      const r = await act(line); if (r) odd.push(r);
      // Åpner et trykk spillet, må vi vente på at stedet lastes.
      if (await s.ev(() => Boolean(!T.game.running && document.getElementById('menu').hidden))) await page.waitForFunction(() => T.game.running || !document.getElementById('menu').hidden, null, { timeout: 90000 }).catch(() => {});
    }
    const file = path.join(dir, `${String(++n).padStart(3, '0')}.jpg`);
    if (await s.ev(() => T.frames.length)) {
      if (!/around\s*$/.test(body)) await keep();
      const url = await s.ev(() => { const all = T.frames.splice(0), w = 800, h = 500, c = Object.assign(document.createElement('canvas'), { width: 2 * w, height: Math.ceil(all.length / 2) * h }), p = c.getContext('2d'); all.forEach((im, i) => { const [x, y] = [(i % 2) * w, Math.floor(i / 2) * h]; p.drawImage(im, x, y, w, h); p.fillStyle = '#ff0'; p.font = '20px sans-serif'; p.fillText(i + 1, x + 8, y + 22); }); return c.toDataURL('image/jpeg', 0.8); });
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    } else fs.writeFileSync(file, await picture());
    const { says, t, place, locked } = await s.ev(() => ({ says: T.says, t: T.t, place: T.game.bane?.key, locked: Boolean(document.pointerLockElement) }));
    const out = { bilde: file, tid: +(t - from).toFixed(1), sekunderSpilt: Math.round(t), ...(device === 'mus' || device === 'flate' ? { pekeren: locked ? 'låst til spillet' : 'fri' } : {}), beskjeder: says.slice(said).map(([at, text]) => `${Math.round(at)}s: ${text.replace(/\n/g, ' ')}`), ...(odd.length && { merk: odd }) };
    said = says.length;
    fs.appendFileSync(path.join(dir, 'logg.jsonl'), JSON.stringify({ gjorde: body, ...out, bane: place, feil: s.errors.splice(0) }) + '\n'); // for den som leser etterpå, ikke for spilleren
    return JSON.stringify(out, null, 1);
  };
  http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
    busy = busy.then(async () => { try { if (b.trim() === 'quit') { r.end('Ferdig\n'); await s.close(); process.exit(0); } r.end(await step(b) + '\n'); } catch (e) { r.end(`Feil i prøven: ${e.message.slice(0, 300)}\n`); } });
  }); }).listen(+port, () => console.log(`Klar på ${port}. ${HELP}`));
})();
