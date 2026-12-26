// Prøver tjenestene slik de ligger på nettet, med to spillere som slettes etterpå. Kjør: node tjeneste/ekte.mjs
import assert from 'node:assert/strict';

const KONTO = process.env.KONTO ?? 'https://ape-toppliste.apeduction.workers.dev';
const ROM = process.env.ROM ?? 'wss://ape-rom.apeduction.workers.dev';
const Origin = 'https://pederegge.github.io';
const PROTO = 1;

const post = async (path, body) => {
  const answer = await fetch(KONTO + path, { method: 'POST', headers: { Origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: answer.status, ...await answer.json() };
};

function join(path, again = '') {
  const all = [];
  const ws = new WebSocket(`${ROM}/rom/${path}?v=${PROTO}${again}`, { headers: { Origin } });
  let closed = null;
  ws.onmessage = ({ data }) => { if (typeof data === 'string' && data[0] === '{') all.push(JSON.parse(data)); };
  ws.onclose = ({ code }) => { closed = code; };
  const next = async (t, is = () => true) => {
    for (let i = 0; i < 200; i++) {
      const at = all.findIndex((m) => m.t === t && is(m));
      if (at >= 0) return all.splice(at, 1)[0];
      assert.equal(closed, null, `rommet lukket med ${closed}`);
      await new Promise((r) => { setTimeout(r, 50); });
    }
    throw new Error(`fikk ikke ${t}`);
  };
  return { ws, next, send: (m) => ws.send(JSON.stringify(m)) };
}

const made = [];
try {
  for (const n of [901, 902]) {
    const { status, code, id, key } = await post('/ny', { name: [0, 0, n % 100], ape: 'natt' });
    assert.equal(status, 200);
    assert.match(code, /^\d{12}$/);
    made.push({ id, key, code });
  }
  const [a, b] = made;
  assert.ok((await post('/inn', { code: a.code })).ok);
  const me = { id: a.id, key: a.key };
  assert.ok((await post('/lagring', { ...me, rev: 0, data: { prove: 1 } })).ok);
  assert.deepEqual((await post('/lagring', me)).data, { prove: 1 });
  const { pass } = await post('/bevis', me);
  assert.ok(pass);
  console.log('Kontoene virker.');

  if (!process.argv.includes('--uten-rom')) {
    const one = join('ny');
    const hi = await one.next('hei');
    const two = join(hi.code);
    await two.next('hei');
    one.send({ t: 'm', k: 'alle' });
    await two.next('m');
    two.send({ t: 'm', k: 'tilbake' });
    await one.next('m', (m) => m.k === 'tilbake');
    one.send({ t: 'bevis', b: pass });
    const named = await two.next('navn', (m) => m.f === hi.seat);
    assert.ok(named.name ?? named.n, `beviset ble ikke godtatt: ${JSON.stringify(named)}`);
    assert.ok(!named.talk, 'talen skal være av');
    const back = await post('/bevis', { id: b.id, key: b.key });
    assert.ok(back.pass);
    // Den andre mister nettet og kommer tilbake til det samme rommet
    two.ws.close();
    const again = join(hi.code, '&igjen');
    assert.equal((await again.next('hei')).code, hi.code);
    one.send({ t: 'm', k: 'velkommen' });
    await again.next('m', (m) => m.k === 'velkommen');
    one.ws.close(); again.ws.close();
    console.log('Rommene virker, og begge tjenestene har samme BEVIS.');
  }
} finally {
  for (const { id, key } of made) assert.equal((await post('/slett', { id, key })).status, 200, 'prøvespilleren ble ikke slettet');
  console.log('Prøvespillerne er slettet.');
}
