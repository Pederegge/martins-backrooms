// Stemmer det du ser med det du går i? Leser alt som er tegnet på et sted, går over alt man kan stå på, og sammenligner.
// node sperre/vegger.cjs <sted> [frø]. Et sted er et kart (havet, bum …), en modus (gladiator …), lobby, eller duell:<bane>.
// node sperre/vegger.cjs vakt <del> <av> er den faste prøven i sperren.
// BILDE=<mappe> lager bilde av hvert funn. LANG=<sekunder> lar en spiller løpe på måfå i tillegg, og HAKK=1 gjør det med ti bilder i sekundet. KLATRE=1 hopper og klatrer den samtidig. BRILLER=1 løper med stikka i simulerte briller i stedet, og leser ikke kartet.
const fs = require('fs'), path = require('path');
const { open } = require('./lib.cjs');
const { skipFilm } = require('./blind/hopp.cjs');
const MODES = ['gladiator', 'duell', 'overlev', 'kokos', 'ting', 'monsteret', 'uendelig', 'bossjakt', 'sandbox', 'jungel', 'krone', 'tretopp', 'klosser', 'lava', 'kjokken', 'takene', 'maane'];

exports.enter = async (place, seed = 1, more = {}) => {
  const [map, ground] = place.split(':');
  let s;
  if (map === 'lobby') { s = await open({ fresh: true, seed, ...more }); await s.run(4); await skipFilm(s); }
  else if (MODES.includes(map)) s = await open({ mode: map, seed, ...more, prepare: ground ? `localStorage.setItem('chimps.duellbane', '${ground}')` : undefined });
  else s = await open({ map, seed, ...more, over: ground ? { stage: ground } : undefined });
  await s.run(6);
  await s.run(90, { until: '!game.trip && !game.scare && !game.travelling && !game.quest?.finale', dt: 0.1 }); await s.run(1); // filmen på vei inn
  await s.ev(fs.readFileSync(path.join(__dirname, 'vegger.js'), 'utf8'));
  return s;
};
// Samler treff som ligger inntil hverandre.
const groups = exports.groups = (list, name, near = 0.7) => {
  const out = [];
  for (const p of list) {
    const n = name(p); let g = out.find((o) => o.name === n && o.part === p[3] && o.pts.some((q) => Math.abs(q[0] - p[0]) < near && Math.abs(q[2] - p[2]) < near && Math.abs(q[1] - p[1]) < 1.2));
    if (!g) out.push(g = { name: n, part: p[3], pts: [] }); g.pts.push(p);
  }
  const eyes = (g) => g.pts.length + 1000 * g.pts.filter((p) => p[4] === 1 && p.length > 8).length;
  return out.sort((a, b) => eyes(b) - eyes(a));
};
const f1 = (p) => `(${p[0].toFixed(1)}, ${p[1].toFixed(1)}, ${p[2].toFixed(1)})`;

// Den faste prøven i sperren: løper på måfå på hvert sted med ti bilder i sekundet, for da er det lettest å gli gjennom noe.
// Et enkelt treff kan være et blad eller en figur som flytter seg. Flere enn det er spillet. I «ting» følger kameraet deg bakfra, så der måles det ikke.
const PLACES = ['lobby', 'havet', 'bum', 'ruinbyen', 'ruinbyen:strand', 'oya', 'kopiene', 'romskip', 'gladiator', 'duell', 'duell:bum', 'duell:bum i briller', 'duell:arena', 'overlev', 'kokos', 'monsteret', 'uendelig', 'bossjakt', 'sandbox', 'jungel', 'krone', 'tretopp', 'klosser', 'lava', 'kjokken', 'takene', 'maane'];
const MOST = { through: 5, under: 3, buried: 2, thrown: 1, stuck: 0 };
const LOOSE = { krone: 15 }; // her faller man ned mellom løv og grener
const SAID = { through: 'du går gjennom', under: 'du faller gjennom', buried: 'øynene er under', thrown: 'du kastes av gårde', stuck: 'du sitter fast' };
const guard = async (part, of) => {
  let red = 0;
  for (const place of PLACES.filter((_, i) => i % of === part)) {
    const [where, vr] = place.split(' i '); // i briller løper man inn i husene på bakkene, der øynene en gang havnet under gulvet
    const s = await exports.enter(where, 5, { quiet: true, vr: Boolean(vr) });
    await s.ev(() => V.gather());
    const o = await s.ev(() => V.roam(40, { dt: 0.1, seed: 5 }));
    for (const p of await s.ev(() => V.stuck(0.12))) { red++; console.log(`RØDT ${place}: ${p[0]} står inne i veggen (${p[5]}) ved ${f1(p.slice(1))}`); }
    console.log(`${place}: ${o.far.toFixed(0)} m, ${Object.keys(MOST).map((k) => `${k} ${o[k].length}`).join(', ')}`);
    for (const k in MOST) if (o[k].length > (k === 'through' && LOOSE[place] || MOST[k])) { red++; const p = o[k][0]; console.log(`RØDT ${place}: ${SAID[k]} ${k === 'stuck' ? '' : `${o[k].length} ganger, `}ved ${f1(p)} ${typeof p.at(-1) === 'string' ? p.at(-1) : ''}. Se nærmere med BILDE=/tmp/v LANG=40 HAKK=1 node sperre/vegger.cjs ${where} 5`); }
    await s.close();
  }
  if (!red) console.log('GRØNT');
};

if (require.main === module && process.argv[2] === 'vakt') guard(+process.argv[3], +process.argv[4]).then(() => process.exit(0), (e) => { console.log('RØDT, prøven stoppet:', e.message.slice(0, 300)); process.exit(1); });
else if (require.main === module) (async () => {
  const [place, seed = 1] = process.argv.slice(2);
  const s = await exports.enter(place, +seed, process.env.BRILLER ? { vr: true } : {});
  if (process.env.BRILLER && !await s.ev(() => T.game.inVR)) throw new Error('kom ikke inn i brillene');
  if (process.env.BRILLER) await s.ev(() => V.gather()); else {
  const got = await s.ev(() => V.gather());
  console.log(`${place}: ${got.tris} trekanter`, got.odd.length ? `ikke lest: ${got.odd.map((o) => o.join(' x')).join(', ')}` : '');
  const r = await s.ev((o) => V.map(o), { step: +(process.env.STEG || 0.2) });
  console.log(`  ${r.nodes} punkter. Deler: ${r.parts.map(([n, m2, x, y, z]) => `${n}: ${m2.toFixed(0)} m² fra ${f1([x, y, z])}`).slice(0, 14).join(', ')}`);
  const shots = [];
  // Hvor stor delen er, så du vet hva som må bli fast.
  const size = async (i) => { const b = await s.ev((i) => V.piece(i), i), f = (v) => +v.toFixed(2); return `| ${b.round ? `rund ${f((b.x0 + b.x1) / 2)}, ${f((b.z0 + b.z1) / 2)} r ${b.round}` : `x ${f(b.x0)} til ${f(b.x1)}, z ${f(b.z0)} til ${f(b.z1)}`}, y ${f(b.y0)} til ${f(b.y1)}`; };
  const tell = async (title, list, name, show) => {
    const all = groups(list, name).filter((g) => g.pts.length > 1);
    console.log(`  ${title}: ${all.length} steder`);
    for (const g of all.slice(0, +(process.env.ANTALL || 25))) { const best = g.pts.filter((q) => q.length > 8 && q[4]), p = (best.length ? best : g.pts)[(best.length || g.pts.length) >> 1]; console.log(`    ${String(g.pts.length).padStart(4)}  del ${g.part}  ${f1(p)}  ${g.name}${show ? ' ' + show(p, g) : ''} ${p.length > 10 ? await size(p[10]) : title.startsWith('ØYNENE') ? await size(p[6]) : ''}`); shots.push([title.split(' ')[0], p, g]); }
  };
  await tell('GJENNOM noe som er tegnet', r.through, (p) => p[5], (p, g) => `retning ${p[6]},${p[7]} øyne ${g.pts.filter((q) => q[4]).length} høyder ${Math.max(...g.pts.map((q) => q[8]))}/5`);
  await tell('ØYNENE ER INNE I noe', r.inside, (p) => p[5], () => '');
  await tell('OPP GJENNOM TAKET, spillet stopper deg ikke der taket er tegnet', r.roof, (p) => p[5], (p) => `tegnet i ${p[4]}`);
  await tell('USYNLIG vegg', r.ghost, () => '', (p) => `mot ${p[4]},${p[5]}`);
  await tell('SVEVER over gulvet du ser, eller ikke noe gulv', r.floor, (p) => p[5], (p) => p[4].toFixed(2));
  await tell('NEDI gulvet du ser', r.sunk, (p) => p[5], (p) => p[4].toFixed(2));
  await tell('LØFTES brått', r.drop, (p) => p[5], (p) => p[4].toFixed(2));
  const z = await s.ev(() => V.flicker());
  const stuck = await s.ev(() => V.stuck()); console.log(`  TING INNE I VEGGEN: ${stuck.length}`); for (const p of stuck) console.log('    ', p.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' '));
  console.log(`  FLIMRER: ${z.length}`); for (const [n, a, at, nor] of z.slice(0, 15)) console.log(`    ${a} m² ${n} ved ${at} normal ${nor}`);
  if (process.env.BILDE) {
    fs.mkdirSync(process.env.BILDE, { recursive: true });
    for (const [i, [t, p, g]] of shots.slice(0, +(process.env.BILDER || 24)).entries()) {
      const d = t === 'GJENNOM' ? [p[6], p[7]] : t === 'USYNLIG' ? [p[4], p[5]] : [0.7, 0.7];
      const url = await s.ev(([p, d, t]) => { const low = t === 'GJENNOM' ? p[9] : p[1], g = T.game; if (g.note) g.note.visible = false; if (g.mate?.group) g.mate.group.visible = false; return T.look(p[0] - d[0] * 1.4, low + 1.05, p[2] - d[1] * 1.4, p[0], low + 0.5, p[2]); }, [p, d, t]);
      const file = `${process.env.BILDE}/${place.replace(':', '-')}-${String(i).padStart(2, '0')}-${t}.png`; fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(`  bilde ${file} ${f1(p)} ${g.name}`);
    }
  }
  }
  if (process.env.LANG) {
    const o = await s.ev(([n, dt, seed, climb]) => V.roam(n, { dt, seed, climb }), [+process.env.LANG, process.env.HAKK ? 0.1 : 1 / 30, +seed, Boolean(process.env.KLATRE)]);
    console.log(`  LØP ${o.far.toFixed(0)} m på ${o.t.toFixed(0)} s, endte på ${o.map}`);
    for (const k of ['inside', 'through', 'over', 'thrown', 'under', 'buried', 'stuck']) { console.log(`    ${k}: ${o[k].length}`); for (const p of o[k].slice(0, 8)) console.log('      ', p.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' ')); }
  }
  await s.close();
})().catch((e) => { console.error(e); process.exit(1); });
