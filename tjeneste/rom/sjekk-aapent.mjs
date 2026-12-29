// Sjekk av tjenesten når den er åpen for alle uten tale mellom fremmede: node tjeneste/rom/sjekk-aapent.mjs wss://ape-rom.apeduction.workers.dev
// Kunstige spillere går inn uten ord, og sender små pakker. Ingen mikrofon er i bruk. Kjøres når ingen spiller. STENGT=1 sjekker at det er stengt igjen.
const home = process.argv[2];
const Origin = process.env.FRA ?? 'https://apeduction.com';
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let bad = 0;
const ok = (c, w) => { console.log(c ? 'ok  ' : 'FEIL', w); if (!c) bad++; };
function go(path) {
  const p = { got: [], sound: [], end: null };
  const ws = new WebSocket(`${home}/rom/${path}`, { headers: { Origin } });
  ws.binaryType = 'arraybuffer';
  ws.onmessage = ({ data }) => { if (typeof data === 'string') p.got.push(JSON.parse(data)); else p.sound.push([...new Uint8Array(data)].slice(1).join()); };
  ws.onclose = (e) => { p.end = e.code; };
  ws.onerror = () => {};
  return Object.assign(p, { ws, hei: () => p.got.find((m) => m.t === 'hei'), send: (m) => ws.send(JSON.stringify(m)) });
}
if (process.env.STENGT) {
  const p = go('apen?v=1&sted=lobby'); await wait(2500);
  ok(p.end === 4009 && !p.hei(), `stengt (${p.end})`);
} else {
  const host = go('ny?v=1&tale=1'); await wait(2000);
  const code = host.hei()?.code;
  ok(code?.length === 6, 'rom med kode virker');
  for (const sted of ['lobby', 'sandbox', 'jungel', 'duell']) {
    // To venner fra det rommet, og to fremmede som ber om tale
    const all = [];
    for (const more of [`&flokk=${code}&vennetale=1`, `&flokk=${code}&vennetale=1`, '&tale=1', '&tale=1']) { all.push(go(`apen?v=1&sted=${sted}${more}`)); await wait(1200); }
    const [a, b, c, d] = all;
    ok(all.every((p) => p.hei()), `${sted}: alle slipper inn uten ord (${all.map((p) => p.end)})`);
    if (all.every((p) => p.hei())) {
      ok(new Set(all.map((p) => p.hei().tall)).size === 1, `${sted}: de er i samme rom`);
      ok(!c.hei().tale && !d.hei().tale, `${sted}: fremmede har ikke tale`);
      all.forEach((p, i) => p.send({ t: 'p', n: 1, h: [i, 1, 0, 0, 0, 0, 1], k: 'martins-kart' })); await wait(700);
      a.ws.send(new Uint8Array([1, 2, 3])); c.ws.send(new Uint8Array([9, 9])); await wait(1000);
      ok(b.sound.includes('1,2,3'), `${sted}: vennene hører hverandre`);
      ok(!c.sound.length && !d.sound.length && ![a, b].some((p) => p.sound.includes('9,9')), `${sted}: ingen fremmede hører noe`);
    }
    for (const p of all) p.ws.close();
    await wait(400);
  }
  host.ws.close();
}
console.log(bad ? `${bad} FEIL` : 'ALT OK');
process.exit(bad ? 1 : 0);
