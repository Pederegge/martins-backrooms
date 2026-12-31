// Satte rutene til soldekket inn på kartet 29.12.2026. Er kjørt, og skal ikke kjøres igjen.
// Etterpå: node verden/verktoy/sikt.cjs --lyset-gjelder
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '../rom/martins-kart.json');
const text = fs.readFileSync(file, 'utf8');
const map = JSON.parse(text);
const put = (key, wide, x, y, what) => { const n = y * wide + x; const s = map[key].padEnd(n + 1, '0'); map[key] = s.slice(0, n) + what + s.slice(n + 1); };
for (let y = 0; y < 3; y++) for (let x = 15; x < 22; x++) put('floor', 32, x, y, '9');
for (const x of [15, 16]) put('floor', 32, x, 3, '9');
for (const y of [0, 1, 2]) put('wallV', 33, 15, y, '1'); // endeveggen i hallen
put('wallV', 33, 17, 3, '1');                            // betongrommene ved siden av
for (const x of [17, 18]) put('wallH', 33, x, 3, '1');
put('wallH', 33, 16, 4, '1');
fs.writeFileSync(file, JSON.stringify(map, null, text.startsWith('{\n') ? (text.match(/\n( +)/)?.[1].length ?? 1) : 0) + (text.endsWith('\n') ? '\n' : ''));
