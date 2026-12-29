#!/usr/bin/env node
// Leter etter det noen kan klage på eller saksøke for: filer uten kilde, navn andre eier, nye nettadresser, nøkler, adresser og løfter vi ikke holder.
//   node sperre/rett.cjs [commit]           spillet, noen sekunder. Kjøres også av sperre.cjs
//   node sperre/rett.cjs --sider <mappe>... sidene og butikkteksten, før de legges ut
// Kildene står i kilder.json. Den sier ikke at noe er lov, bare at ingen har glemt å spørre.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..');
const MEDIA = /\.(webp|png|jpe?g|gif|svg|avif|glb|gltf|bin|ktx2|mp3|ogg|wav|flac|m4a|webm|mp4|woff2?|ttf|otf)$/i;
const TEXT = /\.(m?js|html|css|json|md|txt|webmanifest)$/i;

// Navn andre eier. Spillet skal ikke vise dem, og vi skal ikke selge med dem.
const NAMES = /\b(back ?rooms?|gorilla ?tag|saw monster|roblox|minecraft|fortnite|freddy(?:'s)?|fnaf|huggy|poppy playtime|donkey kong|banjo|kazooie|super mario|nintendo|pok[eé]mon|sonic the|star wars|light ?sabers?|jedi|goldeneye|james bond|halo infinite|master chief|solid snake|metal gear|squid game|jigsaw|a24|oculus)\b/i;
const SELLING = /\b(gorillas?|meta approved|official meta|better than|number one|100 ?% safe|completely safe|loot ?box(?:es)?)\b/i; // bare på sidene
// Ekte fornavn på dem som lager og prøver spillet. Utad bruker vi kallenavn, se verden/kallenavn.js. Navnet på foretaket må stå på personvernsiden, og er unntatt der. Fornavnene i THANKED står i rulleteksten, og hentes bare fra verden/kallenavn.js.
const PEOPLE = /\b(Martin|Peder|Jonas|Lukas)s?\b/g, THANKED = /\b(Jonas|Lukas)\b/g, BUSINESS = /Peder Martin Rønneberg Egge Produksjoner/g;
const OLD = ['verden/gamlenavn.js', 'verden/flytting.js']; // leser lagringen fra den gang spillet het noe annet

// Hvem spillet og sidene får snakke med eller lenke til, og hvorfor. En ny må også stå på personvernsiden hvis den får vite noe om spilleren.
const HOSTS = {
  'apeduction.com': 'sidene våre', 'www.apeduction.com': 'sidene våre', 'pederegge.github.io': 'spillet i dag',
  'ape-rom.apeduction.workers.dev': 'rommene, tjeneste/rom', 'ape-toppliste.apeduction.workers.dev': 'topplista, tjeneste/',
  'quest.meta.com': 'butikken til Meta', 'docs.github.com': 'lenke', 'github.com': 'lenke', 'freesound.org': 'lenke', 'polyhaven.com': 'lenke', 'creativecommons.org': 'lenke', 'doi.org': 'lenke',
  'www.cloudflare.com': 'lenke', 'www.apache.org': 'lenke', 'musopen.org': 'lenke', 'www.youtube.com': 'lenke', 'scripts.sil.org': 'lenke', 'openfontlicense.org': 'lenke', 'www.kidswebservices.com': 'lenke', 'www.meta.com': 'lenke', 'developers.meta.com': 'lenke', 'www.datatilsynet.no': 'lenke', 'www.w3.org': 'navnerom',
};
const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}|\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|\bxox[abp]-[\w-]{10,}|\bAIza[\w-]{35}|\bOC\|\d{6,}\|\w{10,}/;
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.(?:com|no|net|org|io|dev|eu)\b/gi, OUR_MAIL = 'hello@apeduction.com';
const STREET = /\b[A-ZÆØÅ][a-zæøå]+(?:gata|gaten|gate|veien|vegen|vei)\s+\d{1,3}\b/g, OUR_STREET = 'Baneveien 18'; // bare adressen til foretaket er åpen

const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 1e9 });
const line = (text, at) => text.slice(0, at).split('\n').length;
// Bytter kommentarene i kode med mellomrom, så linjenumrene stemmer. Der skriver vi om hva noe ligner, og spilleren ser det ikke.
const shown = (file, text) => (/\.m?js$/.test(file) ? text.replace(/\/\*[\s\S]*?\*\/|(^|[\s;{}(),])\/\/[^\n]*/g, (all) => all.replace(/[^\n]/g, ' ')) : /\.html$/.test(file) ? text.replace(/<!--[\s\S]*?-->/g, (all) => all.replace(/[^\n]/g, ' ')) : text);

function read(file, text, { page = false } = {}) {
  const found = [], at = (m, what) => found.push(`${file}:${line(text, m.index)} ${what}`);
  const plain = shown(file, text).replace(/martins-backrooms/g, '-'); // nettadressen fra den gang. Se navnebyttet
  if (!OLD.includes(file)) for (const m of plain.matchAll(new RegExp(NAMES, 'gi'))) at(m, `sier «${m[0]}», som andre har rett til`);
  if (!/\.md$/.test(file)) for (const m of plain.replace(/(privacy\.html|eier\.txt)$/.test(file) ? BUSINESS : /$^/, (all) => ' '.repeat(all.length)).replace(file === 'verden/kallenavn.js' ? THANKED : /$^/, (all) => ' '.repeat(all.length)).matchAll(PEOPLE)) at(m, `sier «${m[0]}». Bruk kallenavnet, se verden/kallenavn.js`);
  if (page) for (const m of plain.matchAll(new RegExp(SELLING, 'gi'))) at(m, `sier «${m[0]}», og det skal ikke stå på sidene`);
  for (const m of plain.matchAll(/\b(?:https?|wss?):\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!HOSTS[m[1].toLowerCase()]) at(m, `bruker ${m[1]}, som ikke står i HOSTS i sperre/rett.cjs`);
  const secret = text.match(SECRET); if (secret) at(secret, 'ser ut til å ha en nøkkel i seg');
  for (const m of text.matchAll(MAIL)) if (m[0].toLowerCase() !== OUR_MAIL) at(m, 'har en e-postadresse som ikke er hello@apeduction.com');
  for (const m of text.matchAll(STREET)) if (m[0] !== OUR_STREET) at(m, 'har en gateadresse som ikke er foretakets');
  return found;
}

// Har hver fil en kilde, og står navnene vi må nevne på Credits?
function sources(files, credits, groups) {
  const found = [], known = new Map(), bare = (file) => file.replace(/-?\d+(\.\w+)$/, '$1');
  for (const g of groups) {
    for (const key of ['navn', 'kilde', 'lisens', 'bevis']) if (!g[key]) found.push(`sperre/kilder.json: «${g.navn}» mangler ${key}`);
    for (const [dir, names] of Object.entries(g.filer)) for (const name of names.split(' ')) {
      if (known.has(`${dir}/${name}`)) found.push(`sperre/kilder.json: ${dir}/${name} står både i «${known.get(`${dir}/${name}`)}» og «${g.navn}»`);
      known.set(`${dir}/${name}`, g.navn);
    }
    for (const who of g.credits ?? []) if (!credits.includes(who)) found.push(`verden/credits.html nevner ikke ${who}, og det krever vi for «${g.navn}»`);
  }
  // En fil som byttes, får nytt nummer (bokbilder-11 blir bokbilder-13). Da er kilden den samme.
  const same = new Set([...known.keys()].map(bare));
  for (const file of files) if (MEDIA.test(file) && !same.has(bare(file))) found.push(`${file} har ingen kilde. Skriv den inn i sperre/kilder.json, med lisens og hvor du fant den`);
  return found;
}

function game(ref = 'HEAD') {
  const files = git('ls-tree', '-r', '--name-only', ref, '--', 'verden', 'monstre', 'room', 'vendor').split('\n').filter(Boolean);
  const show = (file) => git('show', `${ref}:${file}`);
  const found = sources(files, show('verden/credits.html'), JSON.parse(show('sperre/kilder.json')));
  const ours = files.filter((f) => TEXT.test(f) && !/^vendor\/|\/(verktoy|bibliotek|skrift)\/|LICENSE|README|^verden\/rom\//.test(f));
  // Alt på én gang, for et kall til git per fil tar et halvt minutt.
  const all = execFileSync('git', ['-C', REPO, 'cat-file', '--batch'], { input: ours.map((f) => `${ref}:${f}`).join('\n'), maxBuffer: 1e9 });
  let i = 0;
  for (const file of ours) {
    const end = all.indexOf(10, i), size = +all.toString('utf8', i, end).split(' ')[2];
    found.push(...read(file, all.toString('utf8', end + 1, end + 1 + size)));
    i = end + size + 2;
  }
  return { found, count: files.length };
}

// Tallene på personvernsiden skal være de samme som i tjenestene.
function promises(root) {
  const file = path.join(root, 'privacy.html');
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const code = (f) => fs.readFileSync(path.join(REPO, f), 'utf8'), days = (source, name) => +source.match(new RegExp(`const ${name} = (\\d+) \\*`))?.[1];
  const rooms = code('tjeneste/rom/aapent.js'), list = code('tjeneste/tjeneste.js'), found = [];
  const check = (needs, says, truth, what) => { if (needs.test(text) && !says.test(text)) found.push(`${file} sier noe annet om ${what} enn tjenesten, som har ${truth}`); };
  check(/last minute/i, new RegExp(`saved for up to ${days(rooms, 'KEPT')} days`), `${days(rooms, 'KEPT')} dager`, 'lyd som er meldt');
  check(/reports a player/i, new RegExp(`delete it after ${days(list, 'REPORTS')} days`), `${days(list, 'REPORTS')} dager`, 'meldinger om spillere');
  check(/shut out/i, days(rooms, 'FORGIVEN') === 365 ? /for a year/ : /^$/, `${days(rooms, 'FORGIVEN')} dager`, 'utestenging');
  return found;
}

function pages(roots) {
  const found = []; let count = 0;
  for (const root of roots) {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const file = path.join(dir, e.name);
      if (e.isDirectory()) return walk(file);
      if (!TEXT.test(e.name) || /LICENSE/.test(e.name)) return;
      count += 1; found.push(...read(file, fs.readFileSync(file, 'utf8'), { page: true }));
    });
    walk(root); found.push(...promises(root));
  }
  return { found, count };
}

module.exports = { game, pages, read, sources };
if (require.main === module) {
  const args = process.argv.slice(2), { found, count } = args[0] === '--sider' ? pages(args.slice(1)) : game(args[0]);
  for (const f of found) console.log(`RØDT ${f}`);
  console.log(found.length ? `${found.length} ting å rette` : `Rettigheter: ${count} filer sett på, ingenting å rette`);
  process.exitCode = found.length ? 1 : 0;
}
