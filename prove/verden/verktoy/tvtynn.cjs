// Lager verden/tynne/: små utgaver av modellene til den skjulte kampen i appen (tvalene.html), som aldri tegnes. Skjelettet, bevegelsene og ytterpunktene er de samme, nesten alle trekantene og bildene er borte.
// node verden/verktoy/tvtynn.cjs   Kjør den på nytt når en av modellene får nytt navn. Mangler en, hentes den store som før.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), OUT = path.join(ROOT, 'verden/tynne');
const KEEP = 60; // punkter i hver del, i tillegg til ytterpunktene
const WIDE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, MANY = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ = { 5120: 'readInt8', 5121: 'readUInt8', 5122: 'readInt16LE', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' };
const DOT = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');

function thin(file) {
  const b = fs.readFileSync(file), long = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + long)), bin = b.subarray(28 + long);
  const A = j.accessors, parts = [], views = [];
  if (!A || A.some((a) => a.sparse) || j.extensionsRequired?.some((e) => /draco|meshopt/i.test(e))) return null;
  const add = (data, more = {}) => { const at = parts.reduce((n, p) => n + p.length, 0); parts.push(data, Buffer.alloc((4 - (data.length % 4)) % 4)); views.push({ buffer: 0, byteOffset: at, byteLength: data.length, ...more }); return views.length - 1; };
  const size = (a) => WIDE[a.componentType] * MANY[a.type];
  const row = (a, i) => { const v = j.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * (v.byteStride ?? size(a)); return bin.subarray(at, at + size(a)); };
  const done = new Map(); // gammel accessor og utvalg blir til ny
  const fresh = [];
  const move = (i, picks, kind) => {
    const key = `${i} ${kind}`;
    if (!done.has(key)) {
      const a = A[i];
      const rows = (picks ?? Array.from({ length: a.count }, (_, n) => n)).map((n) => row(a, n));
      const step = picks && size(a) % 4 ? size(a) + 4 - (size(a) % 4) : size(a); // punktene må ligge på hele fire
      const data = Buffer.concat(rows.map((r) => Buffer.concat([r, Buffer.alloc(step - size(a))])));
      fresh.push({ ...a, byteOffset: 0, count: rows.length, bufferView: add(data, step !== size(a) ? { byteStride: step } : {}) });
      done.set(key, fresh.length - 1);
    }
    return done.get(key);
  };
  let set = 0;
  for (const mesh of j.meshes ?? []) for (const p of mesh.primitives) {
    const a = A[p.attributes.POSITION], read = READ[a.componentType], wide = WIDE[a.componentType];
    const picks = new Set();
    for (let c = 0; c < 3; c++) { let [lo, hi] = [0, 0]; for (let n = 1; n < a.count; n++) { const v = row(a, n)[read](c * wide); if (v < row(a, lo)[read](c * wide)) lo = n; if (v > row(a, hi)[read](c * wide)) hi = n; } picks.add(lo).add(hi); }
    for (let n = 0; n < KEEP; n++) picks.add(Math.floor((n * a.count) / KEEP));
    const list = [...picks].sort((x, y) => x - y);
    while (list.length % 3) list.push(list[0]);
    const kind = `del ${set++}`;
    for (const at of [p.attributes, ...(p.targets ?? [])]) for (const k of Object.keys(at)) at[k] = move(at[k], list, kind);
    const order = Buffer.alloc(list.length * 2);
    list.forEach((_, n) => order.writeUInt16LE(n, n * 2));
    fresh.push({ bufferView: add(order), componentType: 5123, count: list.length, type: 'SCALAR' });
    p.indices = fresh.length - 1;
  }
  for (const s of j.skins ?? []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = move(s.inverseBindMatrices, null, 'alt');
  for (const s of (j.animations ?? []).flatMap((o) => o.samplers)) { s.input = move(s.input, null, 'alt'); s.output = move(s.output, null, 'alt'); }
  for (const i of j.images ?? []) if (i.bufferView !== undefined) { i.bufferView = add(DOT); i.mimeType = 'image/webp'; }
  Object.assign(j, { accessors: fresh, bufferViews: views });
  const body = Buffer.concat(parts);
  j.buffers = [{ byteLength: body.length }];
  let words = Buffer.from(JSON.stringify(j));
  words = Buffer.concat([words, Buffer.alloc((4 - (words.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + words.length + body.length, 8); head.writeUInt32LE(words.length, 12); head.write('JSON', 16);
  mid.writeUInt32LE(body.length, 0); mid.write('BIN\0', 4);
  return Buffer.concat([head, words, mid, body]);
}

const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'tv/filer.json')));
const old = fs.existsSync(path.join(OUT, 'liste.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'liste.json'))) : [];
const more = fs.readdirSync(path.join(ROOT, 'monstre/figurer')).filter((f) => /^(monster-|mutant|sagmann|skjold|ildmaker|spiller-|fange-|boss-|vakt|skjelett|bamse-3|romvesen|titan-lett|blekksprut-lett)/.test(f)).map((f) => `monstre/figurer/${f}`);
const shields = fs.readdirSync(path.join(ROOT, 'monstre/figurer')).filter((f) => /^ridderskjold/.test(f)).map((f) => `monstre/figurer/${f}`);
const files = [...new Set([...old, ...more, ...shields, ...Object.values(lists).flatMap((l) => [...l.kamp, ...l.bilde]).map(([f]) => f)])].filter((f) => f.endsWith('.glb') && !f.includes('/tynne/') && fs.existsSync(path.join(ROOT, f)));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const made = [];
let [was, now] = [0, 0];
for (const f of files) {
  const small = thin(path.join(ROOT, f));
  if (!small) { console.log('hoppet over', f); continue; }
  fs.writeFileSync(path.join(OUT, path.basename(f)), small);
  made.push(f); was += fs.statSync(path.join(ROOT, f)).size; now += small.length;
}
fs.writeFileSync(path.join(OUT, 'liste.json'), `${JSON.stringify(made, null, 1)}\n`);
console.log(made.length, 'modeller', (was / 1e6).toFixed(1), 'MB ble', (now / 1e6).toFixed(1));
