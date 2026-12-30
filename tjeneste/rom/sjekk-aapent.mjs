// Sjekk av tjenesten når den er åpen for alle, med tale mellom dem over 13: node tjeneste/rom/sjekk-aapent.mjs wss://ape-rom.apeduction.workers.dev
// Kunstige spillere går inn uten ord, og sender små pakker. Ingen mikrofon er i bruk. Kjøres når ingen spiller. STENGT=1 sjekker at det er stengt igjen.
// MELD=1 sender én prøvemelding og ser at den blir lagret, og at lyden kan høres med KONTROLL. Med ORD=<testordet> går det før noe åpnes.
const home = process.argv[2];
const Origin = process.env.FRA ?? 'https://apeduction.com';
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let bad = 0;
const ok = (c, w) => { console.log(c ? 'ok  ' : 'FEIL', w); if (!c) bad++; };
function go(path) {
  const p = { got: [], sound: [], end: null };
  const word = process.env.ORD && path.startsWith('apen') ? `&ord=${encodeURIComponent(process.env.ORD)}` : '';
  const ws = new WebSocket(`${home}/rom/${path}${word}`, { headers: { Origin } });
  ws.binaryType = 'arraybuffer';
  ws.onmessage = ({ data }) => { if (typeof data === 'string') p.got.push(JSON.parse(data)); else p.sound.push([...new Uint8Array(data)].slice(1).join()); };
  ws.onclose = (e) => { p.end = e.code; };
  ws.onerror = () => {};
  return Object.assign(p, { ws, hei: () => p.got.find((m) => m.t === 'hei'), send: (m) => ws.send(JSON.stringify(m)) });
}
if (process.env.STENGT) {
  const p = go('apen?v=1&sted=lobby'); await wait(2500);
  ok(p.end === 4009 && !p.hei(), `stengt (${p.end})`);
} else if (process.env.MELD) {
  const look = async () => (await fetch(`${home.replace(/^ws/, 'http')}/opptak`, { headers: { 'x-kontroll': process.env.KONTROLL ?? '' } }).then((a) => (a.ok ? a.json() : null)));
  const before = await look();
  ok(before, 'KONTROLL slipper inn til opptakene');
  const c = go('apen?v=1&sted=lobby&tale=1'); await wait(1200);
  const d = go('apen?v=1&sted=lobby&tale=1'); await wait(1500);
  ok(c.hei() && d.hei(), `to inne i lobbyen (${c.end} ${d.end})`);
  if (c.hei() && d.hei()) {
    [c, d].forEach((p, i) => p.send({ t: 'p', n: 1, h: [i, 1, 0, 0, 0, 0, 1], k: 'martins-kart' })); await wait(700);
    for (let i = 0; i < 5; i++) { c.ws.send(new Uint8Array([9, i])); await wait(60); }
    await wait(500);
    d.send({ t: 'meld', seat: c.hei().seat, why: 4 }); await wait(3000);
    ok(d.got.find((m) => m.t === 'meldt')?.ok === true, 'meldingen er lagret i databasen');
    const after = await look();
    ok(before && after?.length === before.length + 1, `lyden er lagret (${before?.length} før, ${after?.length} nå)`);
  }
  c.ws.close(); d.ws.close();
} else {
  const host = go('ny?v=1&tale=1'); await wait(2000);
  const code = host.hei()?.code;
  const crew = `&flokk=${code}&flokkbevis=${host.hei()?.flokk}&vennetale=1`;
  ok(code?.length === 6, 'rom med kode virker');
  for (const sted of ['lobby', 'sandbox', 'jungel', 'duell']) {
    // To venner fra det rommet som ikke kan snakke med fremmede (under 13), og to fremmede over 13
    const all = [];
    for (const more of [crew, crew, '&tale=1', '&tale=1']) { all.push(go(`apen?v=1&sted=${sted}${more}`)); await wait(1200); }
    const [a, b, c, d] = all;
    ok(all.every((p) => p.hei()), `${sted}: alle slipper inn uten ord (${all.map((p) => p.end)})`);
    if (all.every((p) => p.hei())) {
      ok(new Set(all.map((p) => p.hei().tall)).size === 1, `${sted}: de er i samme rom`);
      ok(all.every((p) => p.hei().tale), `${sted}: talen er på`);
      all.forEach((p, i) => p.send({ t: 'p', n: 1, h: [i, 1, 0, 0, 0, 0, 1], k: 'martins-kart' })); await wait(700);
      a.ws.send(new Uint8Array([1, 2, 3])); await wait(200); c.ws.send(new Uint8Array([9, 9])); await wait(1000);
      ok(b.sound.includes('1,2,3'), `${sted}: vennene hører hverandre`);
      ok(d.sound.includes('9,9'), `${sted}: fremmede over 13 hører hverandre`);
      ok(![c, d].some((p) => p.sound.includes('1,2,3')) && ![a, b].some((p) => p.sound.includes('9,9')), `${sted}: de under 13 og fremmede hører ikke hverandre`);
    }
    for (const p of all) p.ws.close();
    await wait(1500); // ett nett får ha fire inne, så de må være helt ute først
  }
  host.ws.close();
  const heard = await fetch(`${home.replace(/^ws/, 'http')}/opptak`, { headers: { 'x-kontroll': process.env.KONTROLL ?? 'feil' } });
  ok(heard.status === (process.env.KONTROLL ? 200 : 403), process.env.KONTROLL ? 'opptakene kan hentes med KONTROLL' : 'uten KONTROLL kommer ingen til opptakene');
}
if (process.env.KONTROLL) {
  await wait(3000);
  const use = await fetch(`${home.replace(/^ws/, 'http')}/opptak/bruk`, { headers: { 'x-kontroll': process.env.KONTROLL } }).then((r) => (r.ok ? r.json() : null));
  console.log('bruk', JSON.stringify(use));
  if (use?.inne || use?.venner) console.log('SE   noen står som inne. Er det ingen ekte der, skal begge være 0');
}
console.log(bad ? `${bad} FEIL` : 'ALT OK');
process.exit(bad ? 1 : 0);
