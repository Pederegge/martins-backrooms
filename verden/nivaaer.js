// Nivåene. De følger alle poengene spilleren har tjent, og går aldri ned, heller ikke når man handler.
// Hvert nytt nivå gir et merke ved navnet og en ting i gave. Ingenting her gjør noen sterkere, og et nivå kan ikke kjøpes.
// Gavene deles ut i oppgaver.js. Navn, grenser og gaver endres bare her.
export const LEVELS = [
  { name: 'Sprout', from: 0, tint: '#7fce6a' },
  { name: 'Climber', from: 100, gift: 'band', tint: '#c98a4b' },
  { name: 'Swinger', from: 300, gift: 'and', tint: '#f2c230' },
  { name: 'Scout', from: 700, gift: 'stjernebriller', tint: '#ff7ab8' },
  { name: 'Brawler', from: 1500, gift: 'sabel', tint: '#ff5a4a' },
  { name: 'Captain', from: 3000, gift: 'is', tint: '#58c8ff' },
  { name: 'Champion', from: 6000, gift: 'robotdrakt', tint: '#b98cff' },
  { name: 'Jungle Boss', from: 10000, gift: 'junglekrone', tint: '#ffc94d' },
];

// Nummeret på nivået, fra 1.
export const levelOf = (total) => LEVELS.filter((l) => total >= l.from).length;

// Merket: en sekskant med nummeret i. x og y er midten, og r er størrelsen i punkter.
export function badge(pen, x, y, r, level) {
  const { tint } = LEVELS[level - 1];
  const six = (k) => { pen.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; pen.lineTo(x + k * Math.sin(a), y - k * Math.cos(a)); } pen.closePath(); };
  six(r);
  pen.fillStyle = tint;
  pen.fill();
  six(r * 0.82);
  pen.fillStyle = '#10201a';
  pen.fill();
  pen.fillStyle = tint;
  pen.font = `900 ${Math.round(r * 1.05)}px ui-rounded, system-ui, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(String(level), x, y + r * 0.06);
}

// Hvor langt du er kommet mot det neste nivået: merket, navnet og en strek. total er alt du har tjent. Svarer med nivået.
export function ladderBar(pen, total, { x, y, wide, size = 40, write }) {
  const level = levelOf(total);
  const [now, next] = [LEVELS[level - 1], LEVELS[level]];
  const left = x + size * 2.7;
  const long = wide - size * 2.7;
  badge(pen, x + size, y, size, level);
  write(now.name.toUpperCase(), left, y - size * 0.52, size * 0.95, now.tint, 'left', long * 0.45);
  write(next ? `${(next.from - total).toLocaleString('en')} TO LEVEL ${level + 1}` : 'THE TOP LEVEL!', x + wide, y - size * 0.52, size * 0.78, '#e8f7ff', 'right', long * 0.52);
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
