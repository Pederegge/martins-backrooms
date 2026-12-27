#!/usr/bin/env node
// Lager lydfiler av TV-spillet i lobbyen, siden lydene der lages mens man spiller og ikke finnes som filer.
//   node sperre/klipp/tvlyd.mjs UTMAPPE
// Gir én wav per lyd i verden/retro/pipelyd.js som trengs i klipp, og melodien fra slåsspillet.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
if (!out) throw new Error('Bruk: node tvlyd.mjs UTMAPPE');
fs.mkdirSync(out, { recursive: true });
const code = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../verden/retro/pipelyd.js'));
const server = createServer((q, a) => { const js = q.url === '/pipelyd.js'; a.setHeader('content-type', js ? 'text/javascript' : 'text/html'); a.end(js ? code : '<!doctype html>'); }).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
for (const [name, long] of [['light', 0.4], ['heavy', 0.5], ['jump', 0.4], ['thud', 0.4], ['guard', 0.3], ['ko', 1], ['round', 0.6], ['brawl', 12]]) {
  const samples = await page.evaluate(async ([name, long]) => {
    const { Pipes } = await import('/pipelyd.js');
    const context = new OfflineAudioContext(1, 48000 * long, 48000);
    let now = 0;
    Object.defineProperty(context, 'currentTime', { get: () => now });
    const pipes = new Pipes([0, 0, 0]);
    pipes.plug({ context, stopped: false, way: () => { const g = new GainNode(context, { gain: 1.6 }); g.connect(context.destination); return g; } });
    if (name === 'brawl') for (; now < long; now += 0.1) pipes.sing('brawl'); else pipes.play(name);
    return [...(await context.startRendering()).getChannelData(0)];
  }, [name, long]);
  const data = Buffer.alloc(samples.length * 2), head = Buffer.alloc(44);
  samples.forEach((x, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), i * 2));
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(48000, 24); head.writeUInt32LE(96000, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path.join(out, `tv-${name}.wav`), Buffer.concat([head, data]));
}
await browser.close();
server.close();
