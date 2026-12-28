// Lager rom/filer.json: hva som trengs før startmenyen (start), og hvilke bilder, figurer og lyder hver bane i historien henter når du kommer dit. forut.js bruker lista.
// node verden/verktoy/filer.cjs   Kjør den på nytt når en bane får nye filer. En fil som mangler her, hentes som før når du kommer fram.
const fs = require('fs'), path = require('path');
const { open, ROOT } = require('../../sperre/lib.cjs');
const MAPS = ['start', 'jungel', 'martins-kart', 'havet', 'bum', 'ruinbyen', 'oya', 'kopiene', 'arena', 'romskip'];
const MEDIA = /\.(glb|webp|mp3|flac|jpg|png)$/;

async function filesOf(map) {
  const s = await open({ quiet: true });
  const sorted = (list) => list.filter((f) => fs.existsSync(path.join(ROOT, f))).sort((a, b) => fs.statSync(path.join(ROOT, b)).size - fs.statSync(path.join(ROOT, a)).size);
  try {
    const seen = new Set();
    s.page.on('request', (q) => { const { pathname } = new URL(q.url()); if (MEDIA.test(pathname)) seen.add(pathname.slice(1)); });
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(15, { until: 'game.starts?.open' });
    if (map === 'start') return sorted([...seen]);
    const first = new Set(seen);
    seen.clear();
    const target = { to: map, dark: true, ...(map === 'martins-kart' && { film: 'sett' }), ...(map === 'jungel' && { first: true }) };
    await s.ev((t) => { T.game.whisk(t); }, target);
    await s.run(60, { until: `!game.travelling && !game.readying && !game.cold && game.trip?.kind !== 'kart'` });
    await s.run(4);
    return sorted([...seen].filter((f) => !first.has(f)));
  } finally { await s.close(); }
}

(async () => {
  const lists = {};
  const left = [...MAPS];
  await Promise.all([0, 1, 2].map(async () => { for (let map = left.shift(); map; map = left.shift()) lists[map] = await filesOf(map); }));
  const file = path.join(ROOT, 'verden/rom/filer.json');
  fs.writeFileSync(file, `{\n${MAPS.map((map) => ` ${JSON.stringify(map)}: ${JSON.stringify(lists[map])}`).join(',\n')}\n}\n`);
  for (const map of MAPS) console.log(map, lists[map].length, 'filer', (lists[map].reduce((sum, f) => sum + fs.statSync(path.join(ROOT, f)).size, 0) / 1e6).toFixed(1), 'MB');
})();
