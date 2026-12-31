// Tegnene for rollene i den store butikken, se butikkrom.js. En rolle er bare et skilt under navnet, så tegnet er en ting og ikke noe apen får på seg.
// Hver form er [farge, bane] på et ark på 100 x 100, tegnet i rekkefølge med den samme mørke streken som ellers i butikken.
const [GOLD, RED, BLUE, WOOD, LIGHT, DARK, GREEN, PINK] = ['#ffc94d', '#e5483a', '#3f9be0', '#b0713a', '#f4f0e4', '#2b3640', '#58b85a', '#ff8fb8'];
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const star = (x, y, r, inner = 0.46, points = 5) => `M${Array.from({ length: 2 * points }, (_, i) => { const [a, k] = [(i * Math.PI) / points, i % 2 ? r * inner : r]; return `${(x + k * Math.sin(a)).toFixed(1)} ${(y - k * Math.cos(a)).toFixed(1)}`; }).join('L')}Z`;
const heart = 'M50 84C8 56 14 22 34 22c10 0 16 8 16 14c0-6 6-14 16-14c20 0 26 34-16 62Z';
const crown = 'M16 76L12 32l20 18L50 20l18 30l20-18l-4 44Z';

const SIGNS = {
  chief: [[WOOD, box(46, 20, 9, 68)], [RED, 'M50 28C30 6 14 26 30 46Z'], [GOLD, 'M52 28C72 6 88 26 70 46Z'], [GREEN, 'M50 34C36 4 64 4 50 34Z'], [GOLD, ring(50, 40, 10)]],
  explorer: [[GOLD, ring(50, 52, 36)], [LIGHT, ring(50, 52, 26)], [RED, 'M50 30l9 22H41Z'], [BLUE, 'M50 74l9-22H41Z']],
  cook: [[DARK, box(62, 46, 32, 10)], [DARK, 'M10 46h56c0 26-10 36-28 36S10 72 10 46Z'], [LIGHT, 'M20 44c0-20 36-20 36 0Z'], [GOLD, ring(38, 38, 7)]],
  guard: [[BLUE, 'M50 12l34 12c0 32-10 52-34 66C26 76 16 56 16 24Z'], [LIGHT, star(50, 46, 20)]],
  doctor: [[LIGHT, 'M22 26h56q10 0 10 10v40q0 10-10 10H22q-10 0-10-10V36q0-10 10-10Z'], [RED, 'M43 36h14v13h13v14H57v13H43V63H30V49h13Z'], [DARK, 'M36 26v-12h28v12h-7v-5H43v5Z']],
  sheriff: [[GOLD, star(50, 52, 40, 0.56, 6)], [WOOD, ring(50, 52, 12)]],
  hero: [[RED, 'M34 22h32l20 66q-36-14-72 0Z'], [GOLD, 'M30 14h40v14H30Z'], [GOLD, star(50, 56, 17)]],
  villain: [['#7a4fc0', 'M10 34c14 8 26 2 40 10c14-8 26-2 40-10c2 30-12 42-26 40c-8-2-10-10-14-10s-6 8-14 10C22 76 8 64 10 34Z'], [LIGHT, 'M22 48l20 7c-6 10-18 6-20-7Z'], [LIGHT, 'M78 48l-20 7c6 10 18 6 20-7Z']],
  king: [[GOLD, crown], [RED, ring(50, 62, 7)], [BLUE, ring(29, 64, 5)], [BLUE, ring(71, 64, 5)]],
  queen: [[PINK, 'M14 78Q50 64 86 78L92 40L70 56L50 14L30 56L8 40Z'], [LIGHT, ring(50, 58, 8)], [GOLD, ring(50, 14, 6)], [GOLD, ring(8, 40, 6)], [GOLD, ring(92, 40, 6)]],
  wizard: [[WOOD, 'M24 90l-8-7L60 34l8 7Z'], [GOLD, star(66, 32, 26)], [BLUE, star(24, 34, 10)], [PINK, star(80, 74, 9)]],
  pirate: [[WOOD, box(16, 10, 8, 82)], [DARK, 'M24 16q32-10 64 2v46q-32-10-64 0Z'], [LIGHT, ring(56, 36, 12)], [LIGHT, box(50, 44, 12, 9)], [DARK, ring(51, 36, 2.5)], [DARK, ring(61, 36, 2.5)]],
  mom: [[PINK, heart], [LIGHT, star(50, 46, 12, 0.6, 8)]],
  dad: [[LIGHT, 'M18 28h50v48q0 12-12 12H30q-12 0-12-12Z'], [WOOD, 'M68 38h8q14 0 14 14t-14 14h-8v-9h7q6 0 6-5t-6-5h-7Z'], [BLUE, 'M43 74C22 60 26 44 34 44c6 0 9 4 9 8c0-4 3-8 9-8c8 0 12 16-9 30Z']],
  baby: [[LIGHT, 'M32 38h36v42q0 10-10 10H42q-10 0-10-10Z'], [PINK, box(28, 28, 44, 12)], [GOLD, 'M40 28c0-10 4-8 4-14q6-6 12 0c0 6 4 4 4 14Z'], [BLUE, 'M36 58h28v20q0 8-8 8H44q-8 0-8-8Z']],
  pet: [[WOOD, 'M50 48c18 0 30 40 12 40c-6 0-8-4-12-4s-6 4-12 4c-18 0-6-40 12-40Z'], [WOOD, ring(22, 46, 10)], [WOOD, ring(40, 26, 11)], [WOOD, ring(62, 26, 11)], [WOOD, ring(80, 46, 10)]],
  robot: [[DARK, box(47, 8, 6, 18)], [RED, ring(50, 11, 7)], ['#9fb2bd', 'M24 26h52q8 0 8 8v44q0 8-8 8H24q-8 0-8-8V34q0-8 8-8Z'], ['#54e4ff', ring(36, 48, 9)], ['#54e4ff', ring(64, 48, 9)], [DARK, box(32, 68, 36, 7)]],
  ghost: [[LIGHT, 'M18 88V48a32 34 0 0 1 64 0v40l-11-9l-10 9l-11-9l-11 9l-10-9Z'], [DARK, ring(39, 46, 6)], [DARK, ring(61, 46, 6)], [DARK, ring(50, 62, 5)]],
  teacher: [[WOOD, box(8, 16, 84, 60)], ['#2f6b4f', box(15, 23, 70, 46)], [LIGHT, 'M26 56l9-24h7l9 24h-7l-2-6h-7l-2 6Z'], [GOLD, box(58, 40, 18, 5)], [GOLD, box(58, 50, 18, 5)], [LIGHT, box(40, 74, 22, 6)]],
};

export function roleSign(pen, id, x, y, size) {
  const shapes = SIGNS[id];
  if (!shapes) return false;
  pen.save();
  pen.translate(x + size * 0.1, y + size * 0.1);
  pen.scale(size * 0.008, size * 0.008);
  pen.lineJoin = 'round';
  pen.lineWidth = 5;
  pen.strokeStyle = '#101a22';
  for (const [colour, way] of shapes) {
    const path = new Path2D(way);
    pen.stroke(path);
    pen.fillStyle = colour;
    pen.fill(path);
  }
  pen.restore();
  return true;
}
