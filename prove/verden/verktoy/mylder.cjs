// Lager verden/modeller/mylder-2.bin, de lette apene i byen i jungelen. Kjør den på nytt når apene eller bevegelsene i mylder-klipp.js endres:
//   npm install --prefix /tmp/meshopt meshoptimizer@1.3.0 && node verden/verktoy/mylder.cjs
const fs = require('fs');
const path = require('path');
const { open, ROOT } = require('../../sperre/lib.cjs');

(async () => {
  const s = await open({ mode: 'jungel', quiet: true });
  try {
    const simplifier = fs.readFileSync(path.join(process.env.MESHOPT || '/tmp/meshopt/node_modules/meshoptimizer', 'meshopt_simplifier.js'), 'utf8');
    await s.page.addScriptTag({ type: 'module', content: `${simplifier}\nglobalThis.meshopt = { MeshoptSimplifier };` });
    await s.page.waitForFunction(() => globalThis.meshopt);
    const { data, info } = await s.ev(async () => (await import('/verden/verktoy/mylder-bak.js')).make());
    const file = path.join(ROOT, 'verden/modeller/mylder-2.bin');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(JSON.stringify(info), fs.statSync(file).size);
  } finally { await s.close(); }
})();
