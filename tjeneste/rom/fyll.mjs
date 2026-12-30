// Fyller et åpent sted med aper, så en full lobby kan prøves i brillene uten å åpne for noen.
// ORD=<ordet> node fyll.mjs [lobby|jungel] [antall] [minutter]. Gå inn på stedet selv først, så går de i ring rundt deg. Ctrl C stopper dem.
// ROM=ws://localhost:8898 bruker prøvetjenesten. Trenger pakken ws: npm install ws i en mappe, og MODULER=<mappen> foran.
import { createRequire } from 'node:module';

const WS = createRequire(`${process.env.MODULER ?? process.cwd()}/x.js`)('ws');
const [place = 'lobby', many = '23', minutes = '10'] = process.argv.slice(2);
const local = process.env.ROM?.includes('localhost');
const at = process.env.ROM ?? 'wss://ape-rom.apeduction.workers.dev';
const PAUSE = local ? 60 : 3500; // tjenesten tar 20 forsøk i minuttet fra samme nett
const APES = ['natt', 'baby', 'loeve', 'blaa', 'r3', 'r4', 'anime', 'stjerne'];
const bots = [];
let real = null; // der den første ekte spilleren er
let stopped = false;
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

function stop(words) {
  if (stopped) return;
  stopped = true;
  for (const b of bots) { clearInterval(b.beat); b.ws.close(); }
  console.log(words);
  setTimeout(() => process.exit(), 500);
}

function pose(i) {
  const a = i * 2.4 + Date.now() / 9000;
  const r = 1.5 + i * 0.3;
  const [x, y, z] = [real.h[0] + r * Math.cos(a), real.h[1], real.h[2] + r * Math.sin(a)];
  return { t: 'p', n: Date.now(), k: real.k, v: 1, g: real.g ?? y - 0.9, o: 3, h: [x, y, z, 0, 0, 0, 1], l: [x - 0.25, y - 0.35, z, 0, 0, -1, 0, 1, 0], r: [x + 0.25, y - 0.35, z, 0, 0, -1, 0, 1, 0] };
}

process.on('SIGINT', () => stop('Stoppet.'));
setTimeout(() => stop('Tiden er ute.'), Number(minutes) * 60e3);
console.log(`Setter inn ${many} i ${place}. Det tar ${Math.ceil((many * PAUSE) / 1000)} sekunder.`);
for (let i = 0; i < Number(many) && !stopped; i++) {
  const ws = new WS(`${at}/rom/apen?${new URLSearchParams({ v: 1, ord: process.env.ORD ?? '', sted: place })}`, { origin: local ? 'http://localhost:1' : 'https://apeduction.com', headers: { 'x-kontroll': process.env.KONTROLL ?? '' } });
  const bot = { ws, seat: null };
  bots.push(bot);
  ws.on('message', (data, binary) => {
    if (binary) return;
    const m = JSON.parse(data);
    if (m.t === 'hei') {
      bot.seat = m.seat;
      ws.send(JSON.stringify({ t: 'jeg', me: { ape: APES[i % APES.length], legs: true, wears: i % 2 ? { face: 'briller', buddy: 'and' } : {}, style: {} } }));
      bot.beat = setInterval(() => { if (real && ws.readyState === 1) ws.send(JSON.stringify(pose(i))); }, 100);
    }
    if (i === 0 && m.t === 'p' && !bots.some((b) => b.seat === m.f)) real = m;
  });
  ws.on('close', (code) => { clearInterval(bot.beat); if (!stopped) console.log(`Nummer ${i + 1} ble koblet fra (${code}).`); });
  ws.on('error', () => {});
  await wait(PAUSE);
}
console.log(`${bots.filter((b) => b.seat !== null && b.ws.readyState === 1).length} er inne. ${real ? 'De går rundt deg.' : 'Ingen ekte spiller er der ennå.'}`);
