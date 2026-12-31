// Lager bilder/kulisser-1.webp: seks av banene, slik de står i hangaren bak arenaen (se kulisser.js).
// node verden/verktoy/kulisser.cjs   (trenger playwright)
const fs = require('fs'), path = require('path');
const { open, ROOT } = require('../../sperre/lib.cjs');

// Banen, hvor kameraet flyttes fra hodet, og hvor det ser. Rekkefølgen er plassen i arket, bortover og så nedover.
const VIEWS = [
  { map: 'havet', from: [0, -5, 0], way: [-0.35, -0.32, -1], wait: 6 },
  { map: 'bum', from: [0, 1.2, 0], way: [-0.25, 0.06, -1], wait: 4 },
  { map: 'ruinbyen', from: [0, 1, 0], way: [0, 0.08, -1], wait: 4 },
  { map: 'oya', from: [0, 1.4, 0], way: [0, 0.06, -1], wait: 16 },
  { map: 'kopiene', from: [0, 0, 0], way: [0, 0, -1], wait: 4 },
  { map: 'martins-kart', at: [40, 1.7, 17], to: [31, 1.5, 17], wait: 9 },
];
const [WIDE, HIGH] = [960, 600];

(async () => {
  const shots = [];
  for (const { map, from, way, at: spot, to: goal, wait } of VIEWS) {
    const s = await open({ map: spot ? 'havet' : map, quiet: true, w: WIDE, h: HIGH, seed: 5 });
    if (spot) { await s.run(1); await s.ev((to) => { T.game.whisk({ to, dark: true }); }, map); }
    await s.run(wait);
    shots.push(await s.ev(([from, way, spot, goal]) => {
      const { game } = T;
      const { head: h, forward: f } = game;
      const side = { x: -f.z, z: f.x };
      const away = [game.mate?.root, game.mate?.group, ...game.monsters.map((m) => m.root), game.me?.root, game.text, game.note, game.words, game.veil, game.quest.panel, game.skills?.panel, game.passage?.mesh].filter(Boolean);
      const was = away.map((o) => o.visible);
      for (const o of away) o.visible = false;
      const at = spot ?? [h.x + from[0], h.y + from[1], h.z + from[2]];
      const to = goal ?? [at[0] + 9 * (way[0] * side.x - way[2] * f.x), at[1] + 9 * way[1], at[2] + 9 * (way[0] * side.z - way[2] * f.z)];
      const url = T.look(...at, ...to);
      away.forEach((o, i) => { o.visible = was[i]; });
      return url;
    }, [from, way, spot, goal]));
    await s.close();
  }
  if (process.argv[2]) shots.forEach((url, i) => fs.writeFileSync(`${process.argv[2]}${i}.png`, Buffer.from(url.split(',')[1], 'base64')));
  const s = await open({ quiet: true });
  const sheet = await s.ev(async (shots) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 2048, height: 1024 });
    const pen = canvas.getContext('2d');
    for (const [i, url] of shots.entries()) {
      const image = new Image();
      image.src = url;
      await image.decode();
      pen.drawImage(image, (i % 3) * 683, Math.floor(i / 3) * 512, 683, 512);
    }
    return canvas.toDataURL('image/webp', 0.85);
  }, shots);
  const out = path.join(ROOT, 'verden/bilder/kulisser-1.webp');
  fs.writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64'));
  console.log(Math.round(fs.statSync(out).size / 1024), 'kB');
  await s.close();
})();
