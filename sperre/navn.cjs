#!/usr/bin/env node
// Leter etter navn i koden som ikke finnes, og navn som er brukt to ganger i samme klasse. Prøvene legger game i vinduet, så en glemt this. foran game merkes ikke der, bare hos spilleren.
//   ROOT=<mappe> node sperre/navn.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
let Linter, globals;
try { ({ Linter } = require('eslint')); globals = require('globals'); } catch { console.log('RØDT eslint mangler. Kjør npm install i sperre/'); process.exit(1); }

const linter = new Linter();
const config = [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.serviceworker, ...globals.audioWorklet } }, rules: { 'no-undef': 'error', 'no-dupe-class-members': 'error', 'no-dupe-keys': 'error' } }];
const all = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(path.join(dir, f.name)) : f.name.endsWith('.js') ? [path.join(dir, f.name)] : []));
let seen = 0, bad = 0;
for (const file of ['verden', 'monstre'].flatMap((d) => all(path.join(ROOT, d)))) {
  seen++;
  const name = path.relative(ROOT, file);
  for (const m of linter.verify(fs.readFileSync(file, 'utf8'), config, { filename: name })) { bad++; console.log(`RØDT ${name}:${m.line} ${m.message}`); }
}
// Alt som hentes underveis, må også hentes mens forsiden er åpen, se holdAll i bane.js.
const read = (name) => fs.readFileSync(path.join(ROOT, 'verden', name), 'utf8');
const held = new Set([...read('bane.js').match(/export const MAPS = \{.*?\};/s)[0].matchAll(/'\.\/([\w-]+)\.js'/g), ...(read('bane.js').match(/const LATER = \[(.*?)\];/s)?.[1] ?? '').matchAll(/'([\w-]+)'/g)].map((m) => m[1]));
for (const name of fs.readdirSync(path.join(ROOT, 'verden')).filter((n) => n.endsWith('.js') && n !== 'oppstart.js')) {
  for (const [, late] of read(name).matchAll(/\bimport\('\.\/([\w-]+)\.js'\)/g)) if (!held.has(late)) { bad++; console.log(`RØDT verden/${name} henter ${late}.js underveis, men den står ikke i LATER i bane.js`); }
}
if (!bad) console.log(`GRØNT ${seen} filer`);
process.exit(bad ? 1 : 0);
