// Tar bildene av banene man kan velge i Gun Ape PvP og Sandbox, i spillet slik det er nå. De vises på panelet ved portalen og på tavla inne på banen, se banebilde.js.
//     node verden/verktoy/banebilder.cjs                 alle banene, rundt to minutter
//     node verden/verktoy/banebilder.cjs oya bum         bare disse
//     node verden/verktoy/banebilder.cjs oya --prov /tmp/bilder     legger dem i en egen mappe og endrer ingenting
// Uten --prov får bildet et nytt nummer i navnet, og banebilde.js og sperre/kilder.json rettes. Trenger playwright og python3 med PIL.
//
// Kameraet står i x og z, så høyt som y, og ser mot turn, der 0 er mot større z og π/2 mot større x. ape er hvor langt foran og hvor langt til høyre en av apene står, i meter.
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '../..');
const { open } = require('../../sperre/lib.cjs');

const SHOTS = {
  bunker: { x: 46.5, z: 36.5, y: 3.05, turn: 1.57, ape: [3.4, 0.5] },
  betong: { x: 56.5, z: 38.5, y: 3.05, turn: 4.32, ape: [3.6, 0.6] },
  gule: { x: 38.5, z: 38.5, y: 3.05, turn: 2.75, ape: [4.4, -0.4] },
  romskip: { x: 50.5, z: 28.5, y: 1.9, turn: 1.18, ape: [3.6, -0.6] },
  kopiene: { x: 8.5, z: 26.5, y: 3.05, turn: 1.18, ape: [4.8, -1.4] },
  bum: { x: 13, z: 19.5, y: 2.9, turn: 1.0, up: -0.02, ape: [3.6, -0.6] },
  arena: { x: 36.5, z: 20.5, y: 1.9, turn: 5.89, ape: [4, -0.6] },
  jungelen: { x: 24.5, z: 32.5, y: 4.41, turn: 1.18, ape: [3.6, -0.9] },
  ruinbyen: { x: 41, z: 41.6, y: 1.7, turn: 1.62, ape: [2.8, -0.1] },
  oya: { x: 22.5, z: 12.5, y: 4.89, turn: 1.57, ape: [3.6, 0] },
  basseng: { x: 18.5, z: 24.5, y: 1.9, turn: 0, ape: [4, -1.5], mode: 'sandbox' },
  villmark: { x: 62, z: 82, y: 3.4, turn: 4.0, ape: [4, 0.8], mode: 'sandbox' },
};
const [WIDE, HIGH] = [560, 560]; // punkter
const SCALE = 2;                 // tegnes større enn det skal bli, så kantene blir jevne

async function take(key, file) {
  const shot = SHOTS[key];
  const done = JSON.stringify({ all: true });
  const s = await open({ mode: shot.mode ?? 'duell', seed: 7, w: WIDE * SCALE, h: HIGH * SCALE, scale: 1, quiet: true, prepare: `for (const end of ['', '.test']) localStorage.setItem('chimps.laaser' + end, '${done}'); localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.ny', 'false'); localStorage.setItem('chimps.duellbane', '${key}');` });
  try {
    await s.run(3);
    for (let i = 0; i < 40 && await s.ev(() => Boolean(T.game.trip || T.game.quest?.finale || T.game.readying)); i++) await s.run(1);
    for (let i = 0; i < 60 && !await s.ev(() => T.game.quest.chapter.apes?.bots.length); i++) { await s.run(0.3); await new Promise((r) => setTimeout(r, 200)); }
    const here = await s.ev(() => T.game.quest.chapter.ground.key);
    if (here !== key) throw new Error(`Kom til ${here}, ikke ${key}`);
    await s.ev(({ x, z, y, turn, ape: [far, aside] }) => {
      const g = T.game, { apes, bane } = g.quest.chapter, [b] = apes.bots;
      g.body.position.x += x - g.head.x; g.body.position.z += z - g.head.z;
      T.face(x + Math.sin(turn) * 9, z + Math.cos(turn) * 9);
      const at = { x: x + Math.sin(turn) * far - Math.cos(turn) * aside, z: z + Math.cos(turn) * far + Math.sin(turn) * aside };
      T.pose = () => { b.away = false; Object.assign(b.chimp, { ...at, ground: bane.floorFor(at.x, at.z, y - 1.3), heading: Math.atan2(x - at.x, z - at.z) - 0.35 * Math.sign(aside || 1) }); };
    }, shot);
    for (let i = 0; i < 10; i++) { await s.ev(() => { T.pose(); T.draw(); }); await s.run(0.2); }
    const url = await s.ev(({ x, z, y, turn, up = -0.2 }) => {
      const g = T.game, ch = g.quest.chapter, c = g.camera.clone().clear(), V = g.head.constructor;
      T.pose();
      ch.apes.bots[0].chimp.root.updateMatrixWorld(true);
      c.position.set(x, y, z);
      c.lookAt(new V(x + Math.sin(turn), y + up, z + Math.cos(turn)));
      c.projectionMatrix.makePerspective(-0.14, 0.14, 0.14, -0.14, 0.2, g.camera.far);
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld(true);
      // Bort med skiltene, navnene, de andre apene og det som bare er ditt.
      const mine = [ch.sign?.root, ch.board?.root, ch.gallery?.root, ...ch.apes.bots.map((b) => b.plate), ...ch.apes.bots.slice(1).map((b) => b.chimp.root), ...g.camera.children, ...g.body.children.filter((o) => o !== g.camera), g.me?.root, g.arms?.root, g.mate?.group, g.quest?.panel, g.blaster?.model, g.blaster?.root].filter((o) => o?.isObject3D);
      for (const o of g.scene.children) if (o.visible && o !== g.world.group && o !== g.quest?.group && !o.isLight && !o.userData.stays) mine.push(o);
      for (const o of mine) o.visible = false;
      for (const m of ch.apes.bots[0].chimp.figure.meshes) m.visible = true;
      g.scene.add(c); T.dry = false;
      g.screening?.showBehind?.(true); try { T.render(g.scene, c); return g.renderer.domElement.toDataURL('image/png'); } finally { T.dry = true; g.screening?.showBehind?.(false); g.scene.remove(c); }
    }, shot);
    fs.writeFileSync(`${file}.png`, Buffer.from(url.split(',')[1], 'base64'));
  } finally { await s.close(); }
  // Mørke baner løftes litt, så man ser hva det er på et lite bilde.
  execFileSync('python3', ['-c', `import sys
from PIL import Image, ImageStat
i = Image.open(sys.argv[1]).convert('RGB').resize((${WIDE}, ${HIGH}), Image.LANCZOS)
light = ImageStat.Stat(i.convert('L')).mean[0]
k = min(1.0, max(0.62, 0.45 + light / 160))
i.point([round(255 * (v / 255) ** k) for v in range(256)] * 3).save(sys.argv[2], quality=80, method=6)`, `${file}.png`, `${file}.webp`]);
  fs.unlinkSync(`${file}.png`);
}

(async () => {
  const args = process.argv.slice(2);
  const trial = args.includes('--prov') ? args.splice(args.indexOf('--prov'), 2)[1] : null;
  const code = path.join(ROOT, 'verden/banebilde.js');
  const keys = args.length ? args : Object.keys(SHOTS);
  for (const key of keys) if (!SHOTS[key]) throw new Error(`Kjenner ikke banen ${key}`);
  const folder = trial ?? path.join(ROOT, 'verden/bilder');
  fs.mkdirSync(folder, { recursive: true });
  const queue = [...keys];
  await Promise.all([0, 1, 2].map(async () => {
    for (let key = queue.shift(); key; key = queue.shift()) {
      if (trial) { await take(key, path.join(folder, key)); console.log(key); continue; }
      const old = Number(new RegExp(`\\b${key}: (\\d+)`).exec(fs.readFileSync(code, 'utf8'))[1]);
      const next = fs.existsSync(path.join(folder, `bane-${key}-${old}.webp`)) ? old + 1 : old;
      await take(key, path.join(folder, `bane-${key}-${next}`));
      console.log(`bane-${key}-${next}`);
      if (next === old) continue;
      fs.unlinkSync(path.join(folder, `bane-${key}-${old}.webp`));
      for (const [file, a, b] of [[code, new RegExp(`\\b${key}: ${old}\\b`), `${key}: ${next}`], [path.join(ROOT, 'sperre/kilder.json'), `bane-${key}-${old}.webp`, `bane-${key}-${next}.webp`]]) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(a, b));
    }
  }));
})().catch((e) => { console.error(e); process.exit(1); });
