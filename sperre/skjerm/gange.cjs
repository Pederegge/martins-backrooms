// Måler hvordan det kjennes å gå på datamaskin: tid til full fart, tid til du står, hopp, og piltaster.
// Kjør: node sperre/skjerm/gange.cjs [alt|maal]. Rundt et halvt minutt. maal skriver bare tallene. Svarer med 1 om noe er galt.
const { open } = require('../lib.cjs');
const only = process.argv[2] === 'maal';
let bad = 0;
const tell = (ok, what, more) => { if (!only && !ok) bad++; console.log(`${only ? '    ' : ok ? 'ok  ' : 'FEIL'} ${what}  (${more})`); };
const F = 1 / 60;

(async () => {
  const s = await open({ quiet: true, w: 640, h: 400, seed: 1, mode: 'jungel' });
  const { run: raw } = s;
  s.run = (sec) => raw(sec - F / 10, { dt: F }); // like mange bilder i sekundet som på en vanlig skjerm
  await s.run(3);
  const spot = await s.ev(() => ({ x: T.game.body.position.x, z: T.game.body.position.z }));
  const home = () => s.ev((p) => { const { game } = T; game.body.position.x = p.x; game.body.position.z = p.z; game.keys.clear(); game.typing.clear?.(); game.gait?.reset(); }, spot);
  const key = (k, on) => s.ev(([k, on]) => { dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); }, [k, on]);
  const at = () => s.ev(() => { const { game } = T; game.camera.updateWorldMatrix(true, false); return [game.head.x, game.head.z, game.camera.rotation.y, game.low + game.camera.position.y, game.jumps ?? 0, game.low - game.baseAt(game.head.x, game.head.z)]; });
  // Farten i hvert bilde.
  const trace = async (n) => { const list = []; let a = await at(); for (let i = 0; i < n; i++) { await s.run(F); const b = await at(); list.push(Math.hypot(b[0] - a[0], b[1] - a[1]) / F); a = b; } return list; };
  for (const [name, run] of [['gå', false], ['løpe', true]]) {
    await home(); await s.run(0.5);
    if (run) await key('ShiftLeft', true);
    await key('KeyW', true);
    const go = await trace(30), top = Math.max(...go);
    await key('KeyW', false); await key('ShiftLeft', false);
    const stop = await trace(20);
    const up = go.findIndex((v) => v > 0.9 * top) + 1, down = stop.findIndex((v) => v < 0.1 * top) + 1;
    const slid = stop.reduce((sum, v) => sum + v * F, 0);
    tell(up > 3 && up < 16 && down > 1 && down < 12 && go[0] > 0.1, `${name}: myk start og rask stopp`, `${top.toFixed(1)} m/s, fart etter ${(up * F * 1000).toFixed(0)} ms, stopp etter ${(down * F * 1000).toFixed(0)} ms og ${(slid * 100).toFixed(0)} cm`);
  }
  // Hoppet: høyde, og et trykk like før du lander.
  await home(); await s.run(0.5);
  const base = (await at())[3];
  await key('Space', true); await s.run(0.1); await key('Space', false);
  let high = 0, time = 0, off = 0;
  for (let i = 0; i < 70; i++) { await s.run(F); const a = await at(); high = Math.max(high, a[3] - base); off = Math.max(off, a[5]); if (a[3] - base > 0.03) time = (i + 7) * F; }
  tell(high > 0.4 && off > 0.4, 'hopp: et ordentlig hopp', `${(high * 100).toFixed(0)} cm, av bakken ${(off * 100).toFixed(0)} cm, ${time.toFixed(2)} s`);
  const was = (await at())[4];
  await key('Space', true); await s.run(0.1); await key('Space', false);
  await s.run(Math.max(0.1, time - 0.2));
  await key('Space', true); await s.run(0.03); await key('Space', false); await s.run(0.5);
  const twice = (await at())[4] - was;
  tell(twice === 2, 'hopp: trykk like før du lander, gir et nytt', `${twice} hopp`);
  await s.run(1);
  // Piltasten: et kort trykk og et langt.
  const turned = async (sec) => { const a = (await at())[2]; await key('ArrowLeft', true); await s.run(sec); await key('ArrowLeft', false); await s.run(0.3); return ((await at())[2] - a) * 180 / Math.PI; };
  const [short, long] = [await turned(0.05), await turned(0.8)];
  tell(short < 6 && long > 80, 'piltast: kort trykk er lite, langt er raskt', `${short.toFixed(1)} og ${long.toFixed(0)} grader`);
  tell(!s.errors.length, 'ingen feil i konsollen', s.errors[0]?.slice(0, 200) ?? '');
  await s.close();
  process.exit(bad ? 1 : 0);
})();
