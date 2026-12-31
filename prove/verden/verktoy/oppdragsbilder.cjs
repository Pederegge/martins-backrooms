// Tar de åtte bildene maleren i jungelen har glemt hvor er fra, se VIEWS i oppdragjungelspill2.js, og legger dem i ett ark: 4 bortover og 2 nedover.
// Kjør: node verden/verktoy/oppdragsbilder.cjs, og så python3 (PIL) slår dem sammen til bilder/oppdragsbilder-1.webp. Endres stedene, må arket få nytt navn.
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { open } = require('../../sperre/lib.cjs');
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'maler-'));
  const s = await open({ mode: 'jungel', seed: 5, w: 1152, h: 768 });
  await s.run(5);
  const many = await s.ev(async () => { window.V = (await import(new URL('oppdragjungelspill2.js', location.href).href)).VIEWS; return V.length; });
  for (let i = 0; i < many; i++) {
    const url = await s.ev(async (i) => {
      const { at: [x, y, z], look } = V[i];
      const { bane } = game;
      const keep = () => { game.low = y - 0.75; game.body.position.set(x, game.low, z); game.camera.position.set(0, 0.75, 0); T.face(look[0], look[2], look[1]); };
      game.place({ x: x / 2 - 0.5, y: z / 2 - 0.5, turn: 0 });
      for (let k = 0; k < 40; k++) { keep(); await T.run(0.05); }
      keep();
      game.scene.traverse((o) => { if (o.name === 'Skjelett' || o.name === 'papegøye') o.visible = false; });
      const { props, dots } = game.quest.chapter.favours;
      props.mesh.visible = dots.mesh.visible = false;
      return T.look(x, y, z, ...look);
    }, i);
    fs.writeFileSync(path.join(out, `${i}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await s.close();
  execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageEnhance
import sys
a = Image.new('RGB', (4 * 384, 2 * 256))
for i in range(8):
    p = Image.open(f'{sys.argv[1]}/{i}.png').convert('RGB').resize((384, 256), Image.LANCZOS)
    a.paste(ImageEnhance.Color(p).enhance(1.15), (i % 4 * 384, i // 4 * 256))
a.save(sys.argv[2], quality=84)`, out, path.join(__dirname, '../bilder/oppdragsbilder-1.webp')]);
})();
