// Lar en agent spille uten å se koden eller fasiten: bare bildet, beskjedene og hvilke lyder som høres hvorfra. Se LESMEG.md.
// Start:  node sperre/blind/spiller.cjs <port> <bane, modus:navn, flukt, ny, labyrint eller ruinbyen:{"stage":"strand"}> [bildemappe] [frø]
// Spill:  curl -s localhost:<port> -d 'turn 90, run 3, click, wait 2'
const http = require('http'), fs = require('fs'), path = require('path');
const { open } = require('../lib.cjs');
const [port, what, dir = `/tmp/blind/${what}`, seed = 1] = process.argv.slice(2);
const HELP = `forward/back/left/right <sek>, run <sek>, turn <grader, minus er venstre>, tilt <grader opp>, level, click, hold <sek>, rightclick, key <K> [sek], wait <sek>, follow <sek> (gå etter fuglen, bare når du ser den fly), around`;
const WALK = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD' };
const code = (k) => (/^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : /^\d$/.test(k) ? `Digit${k}` : { space: 'Space', shift: 'ShiftLeft', enter: 'Enter', esc: 'Escape' }[k.toLowerCase()] ?? k);
const MOST = 20;                     // sekunder i ett steg

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const [kind, name] = what === 'flukt' ? ['romskip'] : what.split(':');
  const s = await open({ ...(kind === 'modus' ? { mode: name } : what === 'ny' || what === 'labyrint' ? { fresh: true } : { map: kind, over: name ? JSON.parse(what.slice(kind.length + 1)) : {} }), seed: +seed, quiet: true });
  if (what === 'labyrint') await require('./hopp.cjs').skipFilm(s); // rett til lobbyen, som en ny spiller
  if (what === 'flukt') { await s.run(12); await s.ev(() => T.game.quest.launch()); } // flukten og hjemkomsten. Banen må være tonet helt inn først, ellers er flyturen svart
  // Lydene får retning og avstand, slik du ville hørt dem i brillene.
  await s.ev(() => {
    T.heard = []; T.frames = [];
    const g = T.game;
    const put = (n, at) => {
      let where = '';
      if (at) {
        const [x, , z] = Array.isArray(at) ? at : [at.x, 0, at.z];
        const [dx, dz] = [x - g.head.x, z - g.head.z], far = Math.hypot(dx, dz);
        if (far > 40) return;
        const f = g.forward, side = dx * -f.z + dz * f.x, ahead = dx * f.x + dz * f.z;
        const a = Math.atan2(side, ahead) * 180 / Math.PI;
        where = far < 1.2 ? ' (hos deg)' : ` (${Math.round(far)} m, ${Math.abs(a) < 35 ? 'foran' : Math.abs(a) > 145 ? 'bak' : a > 0 ? 'til høyre' : 'til venstre'})`;
      }
      T.heard.push(n + where);
    };
    const wrap = (o, f, at) => { const was = o[f]; if (was) o[f] = function (n, p, ...r) { if (typeof n === 'string') put(n, at ? p : null); return was.call(this, n, p, ...r); }; };
    T.ears = () => { const o = g.sound; if (!o || o.listened) return; o.listened = true; wrap(o, 'from', true); wrap(o, 'hold', true); wrap(o, 'once'); wrap(o, 'voiced'); };
    T.ears();
    // Monstrene har sin egen stemme utenom lydene over. Den høres når de er i gang i nærheten.
    T.near = () => { for (const h of g.hunters ?? []) { const far = Math.hypot(h.x - g.head.x, h.z - g.head.z); if (far < 12 && h.state !== 'ute' && !(h.wait > 0)) put(h.state === 'jager' ? 'monsteret knurrer og løper' : 'monsterskritt', { x: h.x, z: h.z }); } };
    T.snap = async () => { const i = new Image(); i.src = T.draw(); await i.decode(); T.frames.push(i); };
    // Alle bildene fra dette steget på ett ark, i rekkefølge.
    T.sheet = () => {
      const all = T.frames.splice(0), n = all.length, cols = n > 1 ? 2 : 1, w = n > 1 ? 640 : 960, h = w * 0.625;
      const c = Object.assign(document.createElement('canvas'), { width: cols * w, height: Math.ceil(n / cols) * h }), p = c.getContext('2d');
      all.forEach((im, i) => { const [x, y] = [(i % cols) * w, Math.floor(i / cols) * h]; p.drawImage(im, x, y, w, h); if (n > 1) { p.fillStyle = '#ff0'; p.font = '20px sans-serif'; p.fillText(i + 1, x + 8, y + 22); } });
      return c.toDataURL('image/jpeg', 0.8);
    };
    T.key = (type, code) => dispatchEvent(Object.defineProperty(new KeyboardEvent(type, { code, key: code, bubbles: true }), 'target', { value: document.body }));
    T.mouse = (type, button) => g.renderer.domElement.dispatchEvent(new MouseEvent(type, { button, bubbles: true }));
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => g.renderer.domElement });
  });
  let [n, said] = [0, 0], busy = Promise.resolve();
  const spend = async (sec, snaps) => { // går det lenge, tas det bilder underveis
    const parts = Math.max(1, Math.min(4, Math.round(sec / 3)));
    for (let i = 0; i < parts; i++) { await s.run(sec / parts); await s.ev(() => T.ears()); await s.ev(() => T.near()); if (snaps && i < parts - 1) await s.ev(() => T.snap()); }
  };
  const act = async (line) => {
    const [word, one, two] = line.trim().split(/\s+/);
    const sec = Math.min(MOST, Math.max(0.1, +one || 1));
    const press = async (keys, sec) => { for (const k of keys) await s.ev((k) => T.key('keydown', k), k); await spend(sec, true); for (const k of keys) await s.ev((k) => T.key('keyup', k), k); };
    const mouse = async (b, sec) => { await s.ev((b) => { T.mouse('mousedown', b); if (!b) T.mouse('click', 0); }, b); await spend(sec); await s.ev((b) => T.mouse('mouseup', b), b); await s.run(0.3); };
    if (WALK[word]) await press([WALK[word]], sec);
    else if (word === 'run') await press(['KeyW', 'ShiftLeft'], sec);
    // Går etter fuglen slik øynene dine ville gjort: bare så lenge du ser den.
    else if (word === 'follow') {
      const seen = await s.ev(() => { T.lost = 0; T.trailed = 0; T.each = (dt) => {
        const { head, forward, mate, bane, quest } = T.game, chase = quest?.seized?.leads, to = chase ? quest.seized.gate : mate?.at; // den som bærer Kiki, følger du også
        const far = to ? Math.hypot(to.x - head.x, to.z - head.z) : 99;
        const see = (chase || mate?.away) && far < 25 && ((to.x - head.x) * forward.x + (to.z - head.z) * forward.z) / (far || 1) > 0.55;
        T.lost = see ? 0 : T.lost + dt;
        if (!see) { if (T.lost > 0.6) T.keys(''); return; }
        T.trailed += dt; T.face(to.x, to.z, T.game.under ? to.y : null); T.stood = T.was && Math.hypot(head.x - T.was.x, head.z - T.was.z) < dt * 0.4 ? (T.stood ?? 0) + dt : Math.max(0, (T.stood ?? 0) - dt * 3); T.was = { x: head.x, z: head.z };
        if (T.stood > 0.5) { T.side = 1.1; T.dir = T.dir === 'KeyA' ? 'KeyD' : 'KeyA'; T.stood = 0; } // står du mot noe, går du til siden, slik du ville gjort
        T.side = (T.side ?? 0) - dt;
        const chased = (T.game.hunters ?? []).some((h) => h.state === 'jager');
        T.keys(far > 0.5 ? 'KeyW' : '', far > 3 || chased ? 'ShiftLeft' : '', T.side > 0 ? T.dir : '');
      }; return true; });
      await spend(sec, true);
      const t = await s.ev(() => { T.each = null; T.keys(''); return T.trailed; });
      if (t < 0.3) return 'Du ser ikke fuglen fly noe sted nå.';
    } else if (word === 'key') await press([code(one)], Math.min(MOST, +two || 0.15));
    else if (word === 'click') await mouse(0, 0.1);
    else if (word === 'hold') await mouse(0, sec);
    else if (word === 'rightclick') await mouse(2, 0.1);
    else if (word === 'wait') await spend(sec, true);
    else if (word === 'around') for (let i = 0; i < 4; i++) { if (i) await s.ev(() => { T.game.camera.rotation.y -= Math.PI / 2; }); await s.run(0.3); await s.ev(() => T.snap()); if (i === 3) await s.ev(() => { T.game.camera.rotation.y -= Math.PI / 2; }); }
    else if (['turn', 'tilt', 'level'].includes(word)) { await s.ev(([w, v]) => { const r = T.game.camera.rotation, k = Math.PI / 180; if (w === 'turn') r.y -= v * k; else r.x = w === 'level' ? 0 : Math.max(-1.45, Math.min(1.45, r.x + v * k)); }, [word, +one || 0]); await s.run(0.2); }
    else return `Kjenner ikke «${word}». Du kan bruke: ${HELP}`;
  };
  const step = async (body) => {
    const odd = [];
    for (const line of body.split(/[,\n]/).filter((l) => l.trim())) { const r = await act(line); if (r) odd.push(r); }
    if (!/around\s*$/.test(body)) await s.ev(() => T.snap());
    const file = path.join(dir, `${String(++n).padStart(3, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from((await s.ev(() => T.sheet())).split(',')[1], 'base64'));
    const { says, heard, t, place } = await s.ev(() => ({ says: T.says, heard: T.heard.splice(0), t: T.t, place: T.game.bane?.key }));
    const count = {}; for (const h of heard) count[h] = (count[h] ?? 0) + 1;
    const out = { bilde: file, sekunderSpilt: Math.round(t), beskjeder: says.slice(said).map(([at, text]) => `${Math.round(at)}s: ${text.replace(/\n/g, ' ')}`), lyder: Object.entries(count).sort((a, b) => a[1] - b[1]).slice(0, 14).map(([k, v]) => (v > 1 ? `${k} x${v}` : k)), ...(odd.length && { merk: odd }) };
    said = says.length;
    fs.appendFileSync(path.join(dir, 'logg.jsonl'), JSON.stringify({ gjorde: body, ...out, bane: place, feil: s.errors.splice(0) }) + '\n'); // for den som leser etterpå, ikke for spilleren
    return JSON.stringify(out, null, 1);
  };
  http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
    busy = busy.then(async () => { try { if (b.trim() === 'quit') { r.end('Ferdig\n'); await s.close(); process.exit(0); } r.end(await step(b) + '\n'); } catch (e) { r.end(`Feil i prøven: ${e.message.slice(0, 300)}\n`); } });
  }); }).listen(+port, () => console.log(`Klar på ${port}. ${HELP}`));
})();
