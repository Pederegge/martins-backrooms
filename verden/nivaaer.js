// Nivåene. De følger alle poengene spilleren har tjent, og går aldri ned, heller ikke når man handler.
// Hvert nytt nivå gir et merke ved navnet og en ting i gave. Ingenting her gjør noen sterkere, og et nivå kan ikke kjøpes.
// Gavene deles ut i oppgaver.js. Navn, grenser og gaver endres bare her.
export const LEVELS = [
  { name: 'Baby Ape', from: 0, tint: '#7fce6a', wears: 'dott' },
  { name: 'Tree Ape', from: 100, gift: 'band', tint: '#c98a4b', wears: 'blad' },
  { name: 'Swing Ape', from: 300, gift: 'and', tint: '#f2c230', wears: 'band' },
  { name: 'Cheeky Ape', from: 700, gift: 'stjernebriller', tint: '#ff7ab8', wears: 'briller' },
  { name: 'Wild Ape', from: 1500, gift: 'sabel', tint: '#ff5a4a', wears: 'maling' },
  { name: 'Great Ape', from: 3000, gift: 'is', tint: '#58c8ff', wears: 'manke' },
  { name: 'Silverback', from: 6000, gift: 'robotdrakt', tint: '#c9b8ff', wears: 'panne' },
  { name: 'King Ape', from: 10000, gift: 'junglekrone', tint: '#ffc94d', wears: 'krone' },
];

// Nummeret på nivået, fra 1.
export const levelOf = (total) => LEVELS.filter((l) => total >= l.from).length;

// Det som skiller apene på merkene. Hodet har midten i 0, 0 og er omtrent 1 bredt til hver side. back tegnes bak hodet, front foran.
const line = (pen, points) => { pen.beginPath(); for (const p of points) pen.lineTo(...p); pen.closePath(); };
const oval = (pen, x, y, w, h = w) => { pen.beginPath(); pen.ellipse(x, y, w, h, 0, 0, 7); pen.fill(); };
const [DARK, SKIN] = ['#10201a', '#ffe3bd'];
const WEARS = {
  dott: { back: (pen) => { line(pen, [[-0.16, -0.5], [-0.2, -0.98], [0, -0.74], [0.18, -1.02], [0.16, -0.5]]); pen.fill(); } },
  blad: { front: (pen) => { pen.fillStyle = '#5fe07a'; for (const way of [-1, 1]) { pen.beginPath(); pen.moveTo(0, -0.54); pen.quadraticCurveTo(way * 0.12, -1, way * 0.66, -0.94); pen.quadraticCurveTo(way * 0.5, -0.52, 0, -0.54); pen.fill(); } } },
  band: { front: (pen) => { pen.fillStyle = '#ff4f3d'; line(pen, [[-0.63, -0.5], [0.63, -0.5], [0.68, -0.26], [-0.68, -0.26]]); pen.fill(); line(pen, [[0.6, -0.42], [1, -0.66], [0.94, -0.4], [1.02, -0.16]]); pen.fill(); } },
  briller: { front: (pen) => { pen.fillStyle = '#5a1f8a'; for (const x of [-0.3, 0.3]) { line(pen, Array.from({ length: 10 }, (_, i) => { const [a, r] = [(i / 10) * 2 * Math.PI, i % 2 ? 0.17 : 0.35]; return [x + r * Math.sin(a), -0.08 - r * Math.cos(a)]; })); pen.fill(); } } },
  maling: { front: (pen) => { pen.fillStyle = '#ffffff'; for (const way of [-1, 1]) for (const y of [0.16, 0.34]) { line(pen, [[way * 0.32, y], [way * 0.64, y - 0.08], [way * 0.62, y + 0.05], [way * 0.32, y + 0.1]]); pen.fill(); } } },
  manke: { back: (pen) => { line(pen, Array.from({ length: 26 }, (_, i) => { const [a, r] = [(i / 26) * 2 * Math.PI, i % 2 ? 0.8 : 1.04]; return [r * Math.sin(a), 0.04 - r * Math.cos(a)]; })); pen.fill(); } },
  panne: { front: (pen) => { pen.fillStyle = '#ffffff'; pen.beginPath(); pen.ellipse(0, -0.42, 0.52, 0.34, 0, Math.PI, 0); pen.fill(); pen.fillStyle = DARK; line(pen, [[-0.54, -0.44], [-0.08, -0.3], [0.08, -0.3], [0.54, -0.44], [0.5, -0.32], [0.08, -0.2], [-0.08, -0.2], [-0.5, -0.32]]); pen.fill(); } },
  krone: { front: (pen) => { pen.fillStyle = '#fff0a8'; line(pen, [[-0.52, -0.42], [-0.64, -1], [-0.28, -0.74], [0, -1.12], [0.28, -0.74], [0.64, -1], [0.52, -0.42]]); pen.fill(); pen.fillStyle = '#ff4f3d'; oval(pen, 0, -0.62, 0.1); } },
};

// Merket: en sekskant med apen for nivået i. x og y er midten, og r er størrelsen i punkter.
export function badge(pen, x, y, r, level) {
  const { tint, wears } = LEVELS[level - 1];
  const six = (k) => { pen.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; pen.lineTo(x + k * Math.sin(a), y - k * Math.cos(a)); } pen.closePath(); };
  six(r);
  pen.fillStyle = tint;
  pen.fill();
  six(r * 0.88);
  pen.fillStyle = DARK;
  pen.fill();
  const { back, front } = WEARS[wears];
  pen.save();
  pen.translate(x, y + r * 0.1);
  pen.scale(r * 0.73, r * 0.73);
  pen.fillStyle = tint;
  back?.(pen);
  for (const way of [-1, 1]) { pen.fillStyle = tint; oval(pen, way * 0.72, 0, 0.26); pen.fillStyle = SKIN; oval(pen, way * 0.74, 0, 0.14); }
  pen.fillStyle = tint;
  oval(pen, 0, 0, 0.7, 0.74);
  pen.fillStyle = SKIN;
  for (const way of [-1, 1]) oval(pen, way * 0.24, -0.1, 0.3, 0.32);
  oval(pen, 0, 0.34, 0.46, 0.34);
  pen.fillStyle = DARK;
  for (const way of [-1, 1]) { oval(pen, way * 0.23, -0.06, 0.12, 0.15); oval(pen, way * 0.07, 0.2, 0.035); }
  Object.assign(pen, { strokeStyle: DARK, lineWidth: 0.07, lineCap: 'round' });
  pen.beginPath(); pen.arc(0, 0.28, 0.24, 0.5, Math.PI - 0.5); pen.stroke();
  front?.(pen);
  pen.restore();
}

// Hvor langt du er kommet mot det neste nivået: merket, navnet og en strek. total er alt du har tjent. Svarer med nivået.
export function ladderBar(pen, total, { x, y, wide, size = 40, write }) {
  const level = levelOf(total);
  const [now, next] = [LEVELS[level - 1], LEVELS[level]];
  const left = x + size * 2.7;
  const long = wide - size * 2.7;
  badge(pen, x + size, y, size, level);
  write(now.name.toUpperCase(), left, y - size * 0.52, size * 0.95, now.tint, 'left', long * 0.45);
  write(next ? `${(next.from - total).toLocaleString('en')} TO ${next.name.toUpperCase()}` : 'TOP OF THE TREE!', x + wide, y - size * 0.52, size * 0.78, '#e8f7ff', 'right', long * 0.52);
  const [top, high] = [y + size * 0.15, size * 0.56];
  pen.fillStyle = 'rgba(84, 228, 255, 0.16)';
  pen.beginPath(); pen.roundRect(left, top, long, high, high / 2); pen.fill();
  const part = next ? (total - now.from) / (next.from - now.from) : 1;
  pen.save();
  Object.assign(pen, { fillStyle: now.tint, shadowColor: now.tint, shadowBlur: 16 });
  pen.beginPath(); pen.roundRect(left, top, Math.max(high, long * part), high, high / 2); pen.fill();
  pen.restore();
  return level;
}
