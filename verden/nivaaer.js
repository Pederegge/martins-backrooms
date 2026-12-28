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
