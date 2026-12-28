// Ser du noe annet enn deg selv, og blir du der du er? Går gjennom stedene og modusene med det største dyret på skulderen, i et vindu som på en bærbar Mac eller i simulerte briller.
//   node syn.cjs <del> <av> [vr eller skjerm] [mappe til bilder]
// RØDT når din egen kropp eller det du har på deg, dekker for mye av bildet når du ser rett fram, og når ett skritt inn i portalen hjem avslutter runden i en modus.
const fs = require('fs'), path = require('path');
const { boot } = require('./modushjelp.cjs');
const [part, of] = [+process.argv[2] || 0, +process.argv[3] || 1];
const vr = process.argv[4] === 'vr', out = process.argv[5] || '/tmp/syn';
const MOST = [[0, 0.1], [-0.5, 0.15]];                    // hvor du ser, i radianer, og hvor mye som kan være dekket der
const GAITS = vr ? [[]] : [[], ['KeyW'], ['KeyW', 'ShiftLeft']];
fs.mkdirSync(out, { recursive: true });

(async () => {
  let red = 0; const say = (...what) => { red++; console.log('RØDT', ...what); };
  const s = await boot({ vr, seed: 5, w: 1280, h: 800 });
  await s.page.evaluate(fs.readFileSync(path.join(__dirname, 'dekke.js'), 'utf8'));
  const [stops, modes] = await s.ev(() => ['stops', 'modes'].map((id) => [...document.querySelectorAll(`#${id} button`)].map((b) => b.firstChild.textContent)));
  const places = [...stops.map((name, i) => ['stop', i + 1, name]).slice(1).filter(([, , name]) => !name.includes('flight')), ...modes.map((name, i) => ['mode', i, name])];
  for (const [n, [how, i, name]] of places.entries()) {
    if (n % of !== part) continue;
    await s[how](i, 3); await s.run(25, { until: '!game.trip' });
    await s.ev(async () => { const { worn } = await import('./oppgaver.js'); Object.assign(worn(), { suit: 'robotdrakt', hands: 'votter', face: 'briller', buddy: 'drage' }); });
    await s.run(1);
    let worst = 0;
    for (const keys of GAITS) for (const [pitch, most] of MOST) {
      await s.ev(([pitch, keys, vr]) => { if (vr) T.vr.look(0, pitch); T.each = () => { if (!vr) T.game.camera.rotation.x = pitch; T.keys(...keys); }; }, [pitch, keys, vr]);
      await s.run(0.5);
      const { by } = await s.ev(() => T.cover());
      // Hver del telles for seg, for streken rundt figuren ligger oppå figuren.
      const mine = Object.entries(by).filter(([part]) => part.startsWith('Scene/')).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
      worst = Math.max(worst, mine[1]);
      if (mine[1] <= most) continue;
      const file = `${out}/${vr ? 'briller' : 'skjerm'}-${how}-${i}-${keys.length}${pitch}.png`;
      await s.shot(file);
      say(`${name}: ${mine[0]} dekker ${Math.round(100 * mine[1])} % av bildet når du ${keys.length > 1 ? 'løper' : keys.length ? 'går' : 'står'}${pitch ? ' og ser litt ned' : ''}. ${file}`);
    }
    await s.ev(() => { T.each = null; T.keys(); });
    let stays = '';
    if (how === 'mode' && !vr) {
      await s.run(12); // de første sekundene er portalen stengt
      const gate = await s.ev(() => {
        const { bane, body, head } = T.game, t = bane.things.find((o) => o.type === 'portal' && o.to === 'martins-kart' && !T.game.isShut(o));
        if (!t || T.game.quest.chapter?.steering) return null;
        const [x, z] = [(t.x + 0.5) * 2, (t.y + 0.5) * 2];
        for (let k = 0; k < 8; k++) {
          const [a, b] = [x + 1.3 * Math.sin(k * Math.PI / 4), z + 1.3 * Math.cos(k * Math.PI / 4)];
          if (!bane.isInside(a, b) || bane.wallsBetween(a, b, x, z)) continue;
          body.position.x += a - head.x; body.position.z += b - head.z;
          return [x, z];
        }
        return null;
      });
      if (gate) {
        await s.ev((gate) => { T.each = () => { T.face(...gate); T.keys('KeyW'); }; }, gate);
        await s.run(0.45);
        await s.ev(() => { T.each = null; T.keys(); });
        stays = await s.ev(() => T.game.trip?.kind !== 'kart' && !T.game.travelling); // blir du slått ned, våkner du i den samme runden, og det er greit
        if (!stays) say(`${name}: ett skritt inn i portalen hjem, og runden er borte`);
      }
    }
    console.log(name, `| dekket ${Math.round(100 * worst)} %`, stays === '' ? '' : `| blir i runden: ${stays ? 'ja' : 'nei'}`);
    if (vr) await s.out();
  }
  if (s.errors.length) say('feil underveis', s.errors[0].slice(0, 300));
  if (!red) console.log('GRØNT');
  await s.close();
  process.exit(red ? 1 : 0);
})().catch((e) => { console.log('RØDT, prøven stoppet:', e.message.slice(0, 300)); process.exit(1); });
