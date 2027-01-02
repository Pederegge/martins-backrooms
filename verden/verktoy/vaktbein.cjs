// Lager monstre/figurer/vaktbein-1.bin, stegene til vakten med spyd. Gi filen nytt nummer når den endres, og rett bein.js og sperre/kilder.json.
// Gangene er fra https://github.com/Mesh2Motion/mesh2motion-app, static/assets/human/animations (CC0). Legg dem i .m2m/ her, og så:
//   npm install --prefix /tmp/meshopt meshoptimizer@1.3.0 && node verden/verktoy/vaktbein.cjs
const fs = require('fs');
const path = require('path');
const { open, ROOT } = require('../../sperre/lib.cjs');

// Samme rekkefølge som GAITS i bein.js. go der er long ganger farten i way.
const LIST = [
  { name: 'walk', url: '/.m2m/rifle-walk.glb', lift: 1.15 },
  { name: 'run', url: '/.m2m/polearm-run.glb' },
  { name: 'back', url: '/.m2m/walk-backwards.glb' },
  { name: 'side', url: '/.m2m/strafe-left.glb' },
];

(async () => {
  const s = await open({ mode: 'sandbox', quiet: true });
  try {
    const decoder = fs.readFileSync(path.join(process.env.MESHOPT || '/tmp/meshopt/node_modules/meshoptimizer', 'meshopt_decoder.mjs'), 'utf8');
    await s.page.addScriptTag({ type: 'module', content: `${decoder}\nglobalThis.unpack = MeshoptDecoder;` });
    await s.page.waitForFunction(() => globalThis.unpack);
    const { data, info } = await s.ev(async (list) => (await import('/verden/verktoy/vaktbein-bak.js')).make(list, '/monstre/figurer/vakt-2.glb'), LIST);
    const file = path.join(ROOT, 'monstre/figurer/vaktbein-1.bin');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    for (const c of info.clips) console.log(JSON.stringify(c), 'go', (c.long * Math.hypot(...c.way)).toFixed(3));
    console.log(fs.statSync(file).size, 'byte');
  } finally { await s.close(); }
})();
