// Hør det siste minuttet av praten til spillere som er meldt. Bare for den voksne som følger med på meldingene.
// KONTROLL=<hemmeligheten> node tjeneste/rom/hor.mjs            viser lista
// KONTROLL=<hemmeligheten> node tjeneste/rom/hor.mjs <nummer>   lagrer lyden som <nummer>.ogg, som kan spilles av i nettleseren
// Slett fila når du er ferdig. På tjenesten slettes lyden av seg selv etter 30 dager.
import { writeFileSync } from 'node:fs';

const { KONTROLL: word, ROM: home = 'https://ape-rom.apeduction.workers.dev' } = process.env;
const REASONS = ['stygge ord', 'mobbing', 'spurte om private ting', 'voksenprat', 'noe annet']; // WHY i verden/romtavle.js
const FRAME = 2880; // punkter i hver pakke, 60 ms
const PAIR = 0xff;  // to pakker i én melding, se tale.js

const TABLE = Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
const sum = (bytes) => bytes.reduce((r, b) => ((r << 8) ^ TABLE[(r >>> 24) ^ b]) >>> 0, 0);

// En side i en Ogg-fil med én pakke. kind er 2 for den første og 4 for den siste.
function page(data, n, at, kind = 0) {
  const lengths = [...Array(Math.floor(data.length / 255)).fill(255), data.length % 255];
  const head = Buffer.alloc(27 + lengths.length);
  head.write('OggS', 0);
  head[5] = kind;
  head.writeBigUInt64LE(BigInt(at), 6);
  head.writeUInt32LE(1, 14);
  head.writeUInt32LE(n, 18);
  head[26] = lengths.length;
  head.set(lengths, 27);
  const all = Buffer.concat([head, data]);
  all.writeUInt32LE(sum(all), 22);
  return all;
}

// Pakkene slik Minute i aapent.js la dem etter hverandre, som en Ogg Opus-fil. Pausene mellom ordene er tatt bort.
function ogg(bytes) {
  const packets = [];
  for (let i = 0; i < bytes.length;) { const long = bytes.readUInt16BE(i + 4); const p = bytes.subarray(i + 6, i + 6 + long); const cut = p[0] === PAIR ? 3 + p.readUInt16BE(1) : 0; packets.push(...(cut ? [p.subarray(3, cut), p.subarray(cut)] : [p])); i += 6 + long; }
  const head = Buffer.from([...Buffer.from('OpusHead'), 1, 1, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0]);
  const tags = Buffer.concat([Buffer.from('OpusTags'), Buffer.alloc(8)]);
  return Buffer.concat([page(head, 0, 0, 2), page(tags, 1, 0), ...packets.map((p, i) => page(p, i + 2, (i + 1) * FRAME, i === packets.length - 1 ? 4 : 0))]);
}

const get = async (path) => {
  const answer = await fetch(`${home}/opptak${path}`, { headers: { 'x-kontroll': word ?? '' } });
  if (!answer.ok) { console.error(answer.status === 403 ? 'Feil hemmelighet, eller KONTROLL er ikke satt på tjenesten.' : 'Finnes ikke. Den kan være slettet.'); process.exit(1); }
  return answer;
};
const [key] = process.argv.slice(2);
if (key) {
  const file = `${key.replaceAll(':', '-')}.ogg`;
  writeFileSync(file, ogg(Buffer.from(await (await get(`/${key}`)).arrayBuffer())));
  console.log(file);
} else for (const { key: k, about, why, at } of await (await get('')).json()) console.log(`${new Date(at).toLocaleString('no')}  ${REASONS[why]}  spiller ${about}\n  node tjeneste/rom/hor.mjs ${k}`);
