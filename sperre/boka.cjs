// Er alt som kan samles i spillet, med i samleboka? Sammenligner listene i spillet med verden/samlebok-liste.js.
// ROOT er mappen med spillet. Skriver MANGLER for hver ting som ikke er med, og BOKA OK når alt er der.
// Er noe utelatt med vilje, skrives det i SKIP med en grunn.
const fs = require('fs'), path = require('path');
const { open, ROOT } = require('./lib.cjs');

const SKIP = {
  'ting:liv': 'et ekstra liv brukes opp med en gang',
  'benk:piler': 'piler brukes opp',
};
// Det som ligger på banene, og hva det heter i boka. evne og nugget står i egne lister og telles der.
const ITEMS = { sverddel: 'utstyr-sverd', blaster: 'utstyr-pistol', skjold: 'utstyr-skjold1', bue: 'utstyr-bue', evne: 'evne-fart', nugget: 'gull-havet' };
const MADE = { bue: 'utstyr-bambusbue', spyd: 'utstyr-steinspyd' };                     // det man lager ved arbeidsbenken
const ARMS = { Pipe: 'utstyr-ror' };                                                    // våpen som er bygget på sverdet

(async () => {
  const s = await open({ query: '?test', quiet: true });
  const book = await s.ev(async () => {
    const load = (file) => import(new URL(file, location.href).href);
    const [list, bilder, monster, evner, moduser, topp, varer, hatter, deler, laaser, minne, lagret, liv, lett, skjult, horde] = await Promise.all(['samlebok-liste.js', 'samlebok-bilder.js', '../monstre/monster.js', '../monstre/evner.js', 'moduser.js', 'toppliste.js', 'varer.js', 'hatter.js', 'byggedeler.js', 'laaser.js', 'minne.js', 'lagret.js', 'apeliv.js', 'lett.js', 'skjult.js', 'horde.js'].map(load));
    const ids = (what, keys) => keys.map((k) => [what, `${what}-${k}`]);
    return {
      known: [...list.KNOWN],
      noPicture: list.ICONS.filter((id) => !bilder.SHOWN.includes(id)),
      wanted: [
        ...ids('monster', [...Object.keys(monster.KINDS), ...lett.BOSSES.order.map((b) => b.kind), ...Object.keys(horde.BREEDS)]),
        ...ids('evne', Object.keys(evner.SKILLS)), ...ids('pokal', [...moduser.MODES.map((m) => m.key), ...Object.keys(topp.LISTS)]),
        ...ids('ting', varer.GOODS.filter((g) => g.price && g.slot !== 'dog').map((g) => g.id)), ...ids('hatt', hatter.HATS.map((h) => h.kind)),
        ...ids('del', deler.PARTS.map((p) => p.kind)), ...ids('spill', Object.keys(laaser.LOCKS)), ...ids('minne', minne.MEMORIES),
        ...ids('sted', Object.keys(lagret.PLACES)), ...ids('venn', liv.FRIENDS.map((f) => f.name).filter((n) => n !== 'Momo')), ...ids('gull', Object.keys(skjult.NUGGETS)),
      ],
    };
  });
  await s.close();

  const known = new Set(book.known);
  const missing = book.wanted.filter(([, id]) => !known.has(id)).map(([, id]) => id);
  const text = ['verden', 'monstre'].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js')).map((f) => [f, fs.readFileSync(path.join(ROOT, dir, f), 'utf8')]));
  const has = (id) => known.has(id) || known.has(`${id}-0`);
  for (const [file, code] of text) {
    for (const [, id] of code.matchAll(/(?<![\w.])note\('([\w-]+)'\)/g)) if (!has(id)) missing.push(`${id} (skrives ned i ${file})`);
    for (const [, kind] of code.matchAll(/addItem\('(\w+)'/g)) if (!SKIP[`ting:${kind}`] && !has(ITEMS[kind] ?? `skatt-${kind}`)) missing.push(`skatt-${kind} (ligger på en bane i ${file})`);
    for (const [, name] of code.matchAll(/class (\w+) extends Sword\b/g)) if (!has(ARMS[name])) missing.push(`våpenet ${name} i ${file}`);
    if (file === 'smie.js') for (const [, key] of code.matchAll(/\{ key: '(\w+)', name:/g)) if (!SKIP[`benk:${key}`] && !has(MADE[key])) missing.push(`${key} fra arbeidsbenken`);
  }
  for (const id of new Set(missing)) console.log(`MANGLER ${id}`);
  for (const id of book.noPicture) console.log(`MANGLER bilde av ${id}`);
  if (!missing.length && !book.noPicture.length) console.log(`BOKA OK ${book.known.length}`);
})().catch((e) => { console.log(`KRASJ ${e.message.slice(0, 300)}`); process.exit(1); });
