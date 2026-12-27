// Sjekk av de åpne stedene på tjenesten, med ordet: node tjeneste/rom/sjekk.mjs wss://ape-rom.apeduction.workers.dev <ordet>
// To kunstige spillere går inn og sender små pakker. Ingen mikrofon er i bruk.
const [,, home, word] = process.argv;
const Origin = process.env.FRA ?? 'https://pederegge.github.io';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (c, w) => { console.log(c ? 'ok  ' : 'FEIL', w); if (!c) bad++; };
const go = (path) => { const p = { got: [], sound: [], end: null }; const ws = p.ws = new WebSocket(`${home}/rom/${path}`, { headers: { Origin } }); ws.binaryType = 'arraybuffer'; ws.onmessage = ({ data }) => (typeof data === 'string' ? p.got.push(JSON.parse(data)) : p.sound.push([...new Uint8Array(data)])); 
  ws.onclose = (e) => { p.end = e.code; }; ws.onerror = () => {}; 
  p.hei = () => p.got.find((m) => m.t === 'hei'); p.send = (m) => ws.send(JSON.stringify(m)); 
  return p;
};
const none = go('apen?v=1&sted=lobby'); const wrong = go('apen?v=1&sted=lobby&ord=feilord'); await wait(2500);
ok(none.end === 4009 && !none.hei(), `uten ordet er det stengt (${none.end})`); ok(wrong.end === 4009 && !wrong.hei(), `med feil ord er det stengt (${wrong.end})`);
const make = go('ny?v=1'); await wait(2000); ok(make.hei()?.code?.length === 6, 'rom med kode virker som før'); ok(!make.hei()?.who?.length, 'og er tomt'); make.ws.close();
for (const sted of ['lobby', 'sandbox', 'jungel']) {
  const [a] = [go(`apen?v=1&sted=${sted}&tale=1&ord=${word}`)]; await wait(2000); const b = go(`apen?v=1&sted=${sted}&tale=1&ord=${word}`); await wait(2000);
  ok(a.hei() && b.hei(), `${sted}: begge er inne (${a.end}, ${b.end})`); if (!a.hei() || !b.hei()) continue;
  ok(b.hei().who.length >= 1, `${sted}: de er i samme rom`); ok(a.hei().tale && b.hei().tale, `${sted}: tale er på`);
  for (const [p, x] of [[a, 0], [b, 3]]) p.send({ t: 'p', n: 1, h: [x, 1, 0, 0, 0, 0, 1], k: 'martins-kart' }); await wait(700);
  a.ws.send(new Uint8Array([1, 2, 3])); b.ws.send(new Uint8Array([4, 5])); await wait(1000);
  ok(b.sound.some((s) => s.slice(1).join() === '1,2,3') && a.sound.some((s) => s.slice(1).join() === '4,5'), `${sted}: lyden går begge veier`); a.ws.close(); b.ws.close(); await wait(500);
}
console.log(bad ? `${bad} FEIL` : 'ALT OK'); process.exit(bad ? 1 : 0);
