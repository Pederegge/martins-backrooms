#!/usr/bin/env node
// Sperrene. Kjøres på en ferdig commit før den legges ut, og svarer GRØNT eller RØDT. Se LESMEG.md.
//   node sperre/sperre.cjs [commit]        alt, rundt seks minutter
//   node sperre/sperre.cjs --raskt [commit] bare filene, noen sekunder
const { execFileSync, spawn } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs'), path = require('path'), os = require('os');
const args = process.argv.slice(2), fast = args.includes('--raskt'), ref = args.find((a) => !a.startsWith('--')) || 'HEAD';
const rights = require('./rett.cjs');
const REPO = path.join(__dirname, '..'), STORE = process.env.SPERRE || '/tmp/sperre';
const LIMITS = JSON.parse(fs.readFileSync(path.join(__dirname, 'grenser.json'), 'utf8'));
const GAME = ['verden', 'monstre', 'vendor', 'room']; // mappene spillet består av
const FIXED = ['reserve/', 'trygg/'];                 // gamle utgaver som skal stå urørt
const BINARY = /\.(webp|png|jpe?g|glb|mp3|ogg|wav|flac|bin|ktx2|woff2?)$/i;
const PRIVATE = /\.(jpe?g|heic|mov|mp4|wav|m4a)$/i;   // slik kommer bilder og opptak fra telefoner
const BIG = 8, PAGES = 900;                           // MB per fil, og for hele nettstedet

const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 1e9 }).trim();
const red = [], look = [];
const stop = (gate, what) => { red.push(`${gate}: ${what}`); };

// Henter ut selve spillet fra en commit, uten de gamle utgavene.
function tree(sha) {
  const dir = path.join(STORE, 'tre', sha.slice(0, 10));
  if (!fs.existsSync(path.join(dir, 'ferdig'))) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('bash', ['-c', 'set -o pipefail; git -C "$1" archive "$2" verden monstre vendor room | tar -x -C "$3"', '-', REPO, sha, dir]);
    fs.writeFileSync(path.join(dir, 'ferdig'), '');
  }
  return dir;
}
// Kjører flere prøver samtidig. Hver er [navn, skript, argumenter, sekunder, ekstra miljø].
const run = (root, jobs) => Promise.all(jobs.map(([name, script, argv, limit, env = {}]) => new Promise((ok) => {
  const child = spawn('node', [path.join(__dirname, script), ...argv.map(String)], { env: { ...process.env, ROOT: root, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  child.stdout.on('data', (b) => { text += b; }); child.stderr.on('data', (b) => { text += b; });
  const clock = setTimeout(() => { text += '\nKRASJ brukte for lang tid'; child.kill('SIGKILL'); }, limit * 1000);
  child.on('close', () => { clearTimeout(clock); ok({ name, text }); });
})));

function files(now, before) {
  try { git('merge-base', '--is-ancestor', before, now); } catch { stop('Filer', 'siste main er ikke med. Slå sammen main først'); }
  const changes = git('diff', '--name-status', '--no-renames', `${before}...${now}`).split('\n').filter(Boolean).map((l) => l.split('\t'));
  for (const [how, file] of changes) {
    if (FIXED.some((f) => file.startsWith(f))) stop('Filer', `${file} er en gammel utgave som skal stå urørt`);
    if (!GAME.includes(file.split('/')[0])) continue;
    if (how === 'M' && BINARY.test(file)) stop('Filer', `${file} er byttet under samme navn. Brillene kan ha den gamle, så gi den nytt navn`);
    if (how === 'A' && PRIVATE.test(file)) stop('Filer', `${file} ser ut som et bilde eller opptak fra en telefon, og alt her er åpent for alle`);
    if (how !== 'D' && +git('cat-file', '-s', `${now}:${file}`) > BIG * 1e6) stop('Filer', `${file} er over ${BIG} MB`);
    if (how !== 'D' && /\.(js|mjs|html|css|json)$/.test(file)) {
      const text = execFileSync('git', ['-C', REPO, 'show', `${now}:${file}`], { encoding: 'utf8', maxBuffer: 1e9 });
      if (/^(<<<<<<<|>>>>>>>) /m.test(text)) stop('Filer', `${file} har rester etter en konflikt`);
      if (/\.m?js$/.test(file)) {
        const tmp = path.join(os.tmpdir(), `sperre-${process.pid}.mjs`); fs.writeFileSync(tmp, text);
        try { execFileSync('node', ['--check', tmp], { stdio: 'pipe' }); } catch (e) { stop('Filer', `${file} kan ikke leses: ${String(e.stderr).split('\n').find((l) => /Error/.test(l))}`); }
        fs.unlinkSync(tmp);
      }
      if (file.endsWith('.json')) try { JSON.parse(text); } catch { stop('Filer', `${file} er ikke gyldig JSON`); }
    }
  }
  const size = git('ls-tree', '-r', '-l', now).split('\n').reduce((n, l) => n + (+l.split(/\s+/)[3] || 0), 0) / 1e6;
  if (size > PAGES) stop('Filer', `nettstedet er ${size.toFixed(0)} MB, og grensen er ${PAGES}`);
  console.log(`Filer: ${changes.length} endret, nettstedet er ${size.toFixed(0)} MB`);
  const { found, count } = rights.game(now);
  for (const what of found) stop('Rettigheter', what);
  console.log(`Rettigheter: ${count} filer sett på, ${found.length || 'ingenting'} å rette`);
}

// Måler alle stedene i en utgave og tar bilder. Gjøres én gang per commit.
async function places(sha) {
  // Endres prøven, må det gamle måles på nytt med den nye.
  const how = createHash('sha1').update(['maal.cjs', 'lib.cjs', 'inni.js', 'briller.js'].map((f) => fs.readFileSync(path.join(__dirname, f))).join('')).digest('hex').slice(0, 6);
  const dir = path.join(STORE, 'bilder', `${sha.slice(0, 10)}-${how}`);
  if (fs.existsSync(path.join(dir, 'ferdig'))) return dir;
  fs.rmSync(dir, { recursive: true, force: true });
  const said = await run(tree(sha), [0, 1, 2, 3].map((part) => [part, 'maal.cjs', [part, 4, dir], 480]));
  const crashed = said.map((s) => s.text.trim()).filter(Boolean);
  if (crashed.length) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'krasj.txt'), crashed.join('\n')); } else fs.writeFileSync(path.join(dir, 'ferdig'), '');
  return dir;
}
const read = (dir) => new Map(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => { const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return [p.name, p]; }));

function weigh(dir, before) {
  const now = read(dir), old = read(before);
  if (fs.existsSync(path.join(dir, 'krasj.txt'))) stop('Steder', fs.readFileSync(path.join(dir, 'krasj.txt'), 'utf8').slice(0, 300));
  const bare = (name) => name.replace(/^\d+-/, ''); // nummeret er plassen på testsiden, og den kan byttes
  const here = new Set([...now.keys()].map(bare));
  for (const name of old.keys()) if (!here.has(bare(name))) stop('Steder', `${name} finnes ikke lenger. Er det meningen, si fra til den som legger ut`);
  for (const [name, p] of now) {
    if (p.errors.length) { stop('Steder', `${name} gir feil: ${p.errors[0].slice(0, 200)}`); if (p.calls === undefined) continue; }
    if (p.left === false) stop('Steder', `${name}: menyen kommer ikke tilbake når man går ut av brillene`);
    if (p.sunk > 0.1) stop('Steder', `${name}: kroppen står ${p.sunk} m nede i gulvet når man huker seg`);
    const most = LIMITS.steder[bare(name)] ?? LIMITS.nytt;
    if (p.calls > most.calls) stop('Tyngde', `${name} har ${p.calls} tegnekall, og grensen er ${most.calls}. Før: ${old.get(name)?.calls ?? 'nytt sted'}`);
    if (p.tris > most.tris) stop('Tyngde', `${name} har ${p.tris} trekanter, og grensen er ${most.tris}. Før: ${old.get(name)?.tris ?? 'nytt sted'}`);
  }
  const heavy = [...now.values()].filter((p) => p.calls).sort((a, b) => b.calls - a.calls)[0];
  console.log(`Steder: ${now.size} åpnet i simulerte briller. Tyngst er ${heavy?.name} med ${heavy?.calls} tegnekall`);
}

function pictures(dir, before, sheet) {
  const said = execFileSync('python3', [path.join(__dirname, 'bilder.py'), before, dir, sheet], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).map((l) => l.split(' '));
  for (const [name, , share, , flat] of said) {
    if (+share >= 12) look.push(`${name} (${share} %)`);
    if (flat === 'tomt') stop('Bilder', `${name} er helt ensfarget, og det var det ikke før`);
  }
  console.log(`Bilder: ${said.length} sammenlignet, ${look.length} er endret nok til å ses på`);
}

async function play(root, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const story = (seed, env) => ['historien', 'hele.cjs', [seed, path.join(dir, 'historien')], 800, env];
  const [told, book, counts, ...modes] = await run(root, [story(212), ['boka', 'boka.cjs', [], 120], ['telling', 'telling.cjs', [path.join(dir, 'telling')], 420], ...[0, 1].map((part) => ['moduser', 'moduser.cjs', [part, 2, path.join(dir, 'moduser')], 240])]);
  // Roboten er ikke perfekt. Stopper den, får den to nye forsøk fra samme bane. Tre stopp på rad er spillet.
  let text = told.text, all = text;
  for (const seed of [213, 214]) {
    const at = text.match(/^STOPP (\S+)/m)?.[1];
    if (!at) break;
    [{ text }] = await run(root, [story(seed, { START: at })]);
    all += text;
  }
  const at = text.match(/^STOPP (\S+)/m)?.[1];
  if (at) stop('Historien', `roboten kommer ikke videre fra ${at} på tre forsøk. Se ${dir}/historien`);
  else if (!/^OK +romskip/m.test(text)) stop('Historien', `den kom ikke til slutten. ${text.match(/KRASJ[^\n]*/)?.[0].slice(0, 250) ?? ''}`);
  for (const m of all.matchAll(/^feil \[(.+)\]/gm)) stop('Historien', `feil underveis: ${m[1].slice(0, 250)}`);
  if (!/^BOKA OK/m.test(book.text)) stop('Samleboka', book.text.match(/^(MANGLER|KRASJ).*/gm)?.map((l) => l.replace('MANGLER ', '')).join(', ').slice(0, 600) || 'prøven kom ikke i gang');
  if (!/^TELLING OK/m.test(counts.text)) stop('Godkjenning og telling', counts.text.match(/^(MANGLER|KRASJ).*/gm)?.map((l) => l.replace('MANGLER ', '')).join(', ').slice(0, 600) || 'prøven kom ikke i gang');
  let n = 0;
  for (const { text } of modes) {
    if (/^KRASJ.*/m.test(text)) stop('Moduser', text.match(/^KRASJ.*/m)[0].slice(0, 250));
    if (/^feil [1-9].*/m.test(text)) stop('Moduser', text.match(/^feil [1-9].*/m)[0].slice(0, 250));
    for (const m of text.matchAll(/^MODUS (.+?) \| inn (\S+) \| hjem (\S+)/gm)) { n++; if (m[3] !== 'martins-kart' && m[2] !== 'martins-kart') stop('Moduser', `${m[1]}: man kommer ikke hjem til lobbyen (${m[3]})`); }
  }
  console.log(`Historien: ${[...all.matchAll(/^OK +(\S+)/gm)].map((m) => m[1]).join(', ')}\nModuser: ${n} startet fra tavla\nSamleboka: ${/^BOKA OK/m.test(book.text) ? 'alt er med' : 'noe mangler'}`);
  fs.writeFileSync(path.join(dir, 'sagt.txt'), [all, ...modes.map((m) => m.text)].join('\n'));
}

// Kommer man fram bare ved å følge Mango? Blir det nei to ganger, vet ikke en ny spiller hvor den skal.
async function guided(root) {
  const maps = ['martins-kart', 'havet', 'ruinbyen', 'oya', 'bum', 'kopiene', 'romskip'];
  let left = maps, said = [];
  for (const seed of [3, 6]) {
    if (!left.length) break;
    said = await run(root, left.map((map) => [map, 'blind/mango.cjs', [map, seed], 280]));
    left = said.filter((s) => !/^GRØNT/m.test(s.text)).map((s) => s.name);
  }
  for (const s of said) if (left.includes(s.name)) stop('Mango', s.text.match(/^RØDT.*/m)?.[0].slice(5) ?? `${s.name}: ${s.text.trim().slice(-200)}`);
  console.log(`Mango: viser vei på ${maps.length - left.length} av ${maps.length} baner`);
}

// Kan man komme bort til alt man skal hente? Møbler og ting står på nye steder hver gang, så hver bane prøves med flere oppsett.
async function reachable(root) {
  const said = await run(root, ['martins-kart', 'havet', 'oya', 'bum', 'kopiene', 'romskip', 'arena'].map((map) => [map, 'blind/fremme.cjs', [map, 4], 170]));
  for (const s of said) if (!/^GRØNT/m.test(s.text) || /^RØDT/m.test(s.text)) stop('Fremme', s.text.match(/^RØDT.*/m)?.[0].slice(5) ?? `${s.name}: ${s.text.trim().slice(-200)}`);
  console.log(`Fremme: alt kan nås på ${said.filter((s) => /^GRØNT/m.test(s.text) && !/^RØDT/m.test(s.text)).length} av ${said.length} baner`);
}

// Tar knappene trykket helt ut i hjørnene? Dekker din egen kropp bildet, og blir du i runden selv om du går et skritt inn i portalen hjem?
async function clear(root, dir) {
  const [starts] = await run(root, [['starter', 'starter.cjs', [], 240]]);
  const odd = starts.text.match(/^RØDT.*/gm) ?? (/^GRØNT/m.test(starts.text) ? [] : [starts.text.trim().slice(-200)]);
  for (const line of odd) stop('Starter', line.replace(/^RØDT,? /, '').slice(0, 300));
  console.log(`Starter: ${odd.length ? 'noen er på feil sted når du kommer en annen vei inn' : 'Mango, Kiki og tingene dine er riktige på alle fem veiene inn'}`);
  const parts = [0, 1, 2, 3];
  const [keys] = await run(root, [['knapper', 'knapper.cjs', [], 240]]);
  const wrong = /^GRØNT/m.test(keys.text) ? [] : keys.text.match(/^RØDT.*/gm) ?? [keys.text.trim().slice(-200)];
  for (const line of wrong) stop('Knapper', line.replace(/^RØDT,? /, ''));
  console.log(`Knapper: ${wrong.length ? 'noen tar ikke trykket' : 'alle tavlene tar trykket helt ut i hjørnene'}`);
  let bad = 0;
  for (const [how, extra] of [['på skjerm', 'skjerm'], ['i briller', 'vr']]) {
    for (const s of await run(root, parts.map((part) => [how, 'syn.cjs', [part, parts.length, extra, path.join(dir, 'syn')], 240]))) {
      if (/^GRØNT/m.test(s.text)) continue;
      bad++;
      for (const line of s.text.match(/^RØDT.*/gm) ?? [`${s.text.trim().slice(-200)}`]) stop('Syn', `${how}: ${line.replace(/^RØDT,? /, '')}`);
    }
  }
  console.log(`Syn: ${bad ? 'noe dekker bildet eller sender deg hjem' : 'kroppen dekker ikke bildet, og ett skritt i portalen avslutter ingen runde'}`);
}

// Er du i tunnelen hele veien gjennom en portal, og er stedet klart når det blir lyst?
async function through(root) {
  const parts = [0, 1, 2, 3, 4, 5];
  let bad = 0;
  // Tre om gangen. Hver av dem bruker over 2 GB, og med alle seks på en gang går maskinen tom for minne.
  const some = (list) => run(root, list.map((part) => ['portaler', 'portaler.cjs', [part, parts.length, 'vr'], 420]));
  const done = [...await some(parts.slice(0, 3)), ...await some(parts.slice(3))];
  for (const s of done) {
    if (/^GRØNT/m.test(s.text)) continue;
    bad++;
    for (const line of s.text.match(/^RØDT.*/gm) ?? [s.text.trim().slice(-200)]) stop('Portaler', line.replace(/^RØDT,? /, ''));
  }
  console.log(`Portaler: ${bad ? 'noe er ikke klart når du kommer fram' : 'tunnelen dekker hele veien, og stedet er klart når det blir lyst'}`);
}

// Kan spillet spilles på datamaskin med mus, styreflate, taster og håndkontroll? Ekte trykk i nettleseren.
async function desk(root) {
  const [{ text }] = await run(root, [['skjerm', 'skjerm/prove.cjs', [], 180]]);
  const wrong = /^Alt i orden/m.test(text) ? [] : text.match(/^FEIL.*/gm) ?? [text.trim().slice(-200)];
  for (const line of wrong) stop('Datamaskin', line.replace(/^FEIL /, '').slice(0, 300));
  console.log(`Datamaskin: ${wrong.length ? 'noe virker ikke med mus, taster eller håndkontroll' : 'mus, taster og håndkontroll virker'}`);
}

// Holder veggene når bildet hakker? Noen løper på måfå på hvert sted, og går de gjennom det man ser, sitter fast eller kastes av gårde, er det rødt.
async function solid(root) {
  const parts = [0, 1, 2, 3], said = await run(root, parts.map((part) => ['vegger', 'vegger.cjs', ['vakt', part, parts.length], 420]));
  let bad = 0;
  for (const s of said) {
    if (/^GRØNT/m.test(s.text)) continue;
    bad++;
    for (const line of s.text.match(/^RØDT.*/gm) ?? [s.text.trim().slice(-200)]) stop('Vegger', line.replace(/^RØDT,? /, ''));
  }
  console.log(`Vegger: ${bad ? 'man kommer gjennom noe, eller sitter fast' : 'ingen går gjennom noe eller sitter fast, selv om bildet hakker'}`);
}

// Tåler spillet sperret lagring, en feil i hvert bilde, tomme kontrollere og nett som ryker?
async function sturdy(root) {
  const parts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  let bad = 0;
  // Fire om gangen, ellers går maskinen tom for minne og en av dem krasjer.
  const some = (list) => run(root, list.map((part) => ['robust', 'robust.cjs', [part, parts.length], 240]));
  const done = [...await some(parts.slice(0, 4)), ...await some(parts.slice(4, 8)), ...await some(parts.slice(8))];
  for (const s of done) {
    if (/^GRØNT/m.test(s.text)) continue;
    bad++;
    for (const line of s.text.match(/^RØDT.*/gm) ?? [s.text.trim().slice(-200)]) stop('Robust', line.replace(/^RØDT,? /, ''));
  }
  console.log(`Robust: ${bad ? 'noe tåler ikke at det går galt' : 'spillet tåler sperret lagring, feil, tomme kontrollere og nett som ryker'}`);
}

// Finnes alle navnene koden bruker, og starter spillet når man trykker Play uten hjelp fra prøvene?
async function begins(root) {
  const [names, pressed] = await run(root, [['navn', 'navn.cjs', [], 60], ['trykk', 'trykk.cjs', [], 300]]);
  for (const [gate, { text }] of [['Navn', names], ['Play', pressed]]) {
    const wrong = text.match(/^RØDT.*/gm) ?? (/^GRØNT/m.test(text) && !/^KRASJ/m.test(text) ? [] : [text.trim().slice(-200)]);
    for (const line of wrong) stop(gate, line.replace(/^RØDT /, ''));
  }
  console.log(`Play: ${/^RØDT|^KRASJ/m.test(names.text + '\n' + pressed.text) ? 'spillet starter ikke for alle' : 'spillet starter for nye og gamle spillere, på skjerm og i briller'}`);
}

(async () => {
  const start = Date.now();
  git('fetch', '-q', 'origin', 'main');
  const now = git('rev-parse', `${ref}^{commit}`), before = git('rev-parse', 'origin/main');
  console.log(`Prøver ${now.slice(0, 7)} mot main ${before.slice(0, 7)}`);
  files(now, before);
  if (!fast && !red.length) {
    if (!fs.existsSync(path.join(__dirname, 'node_modules/iwer'))) execFileSync('npm', ['ci', '--silent'], { cwd: __dirname, stdio: 'inherit' });
    const old = await places(before), dir = await places(now), out = path.join(STORE, 'svar', now.slice(0, 10));
    fs.mkdirSync(out, { recursive: true });
    weigh(dir, old);
    pictures(dir, old, path.join(out, 'ark.jpg'));
    await begins(tree(now));
    await desk(tree(now));
    await play(tree(now), out);
    await guided(tree(now));
    await reachable(tree(now));
    await clear(tree(now), out);
    await through(tree(now));
    await solid(tree(now));
    await sturdy(tree(now));
    if (look.length) console.log(`SE PÅ ${out}/ark.jpg: ${look.join(', ')}`);
    fs.rmSync(path.join(STORE, 'tre'), { recursive: true, force: true });
    fs.writeFileSync(path.join(out, 'svar.json'), JSON.stringify({ now, before, tree: git('rev-parse', `${now}^{tree}`), red, look }, null, 1));
  }
  for (const r of red) console.log(`  STOPP ${r}`);
  console.log(`${red.length ? 'RØDT, skal ikke legges ut' : fast ? 'GRØNT for filene, resten er ikke prøvd' : 'GRØNT'} (${Math.round((Date.now() - start) / 1000)} s)`);
  process.exit(red.length ? 1 : 0);
})().catch((e) => { console.log(`RØDT, sperren selv stoppet: ${e.stack}`); process.exit(2); });
