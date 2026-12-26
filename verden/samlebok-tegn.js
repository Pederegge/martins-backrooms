// Det som er malt i samleboka: det gamle papiret, tegnene, bladene og steinene rundt bildene. Selve sidene settes sammen i samlebok.js.
export const [W, H] = [1536, 960];          // de to sidene, i punkter
export const WHOLE = 2048;                  // hele tegningen. Til høyre for sidene ligger fanene og bladene som boka er pyntet med
export const [TAB, TALL, SIDE] = [190, 163, 5]; // så bred og høy er en fane, og hvor mange det er på hver side
export const tabAt = (i) => [W + Math.floor(i / SIDE) * TAB, (i % SIDE) * TALL];
// Bladene, først der de ligger i bilder/bok-blader.webp, så der de legges på tegningen.
export const LEAVES = {
  vine: [[0, 0, 149, 480], [W + 2 * TAB, 0, 132, 425]],
  fern: [[151, 0, 116, 300], [W + 2 * TAB + 8, 428, 116, 300]],
  bush: [[151, 302, 193, 180], [W, 5 * TALL + 6, 145, 135]],
};
export const GLOW = { green: [2030, 800], amber: [2030, 850] }; // to felt med én farge, til det som lyser
export const [INK, FAINT, GREEN, AMBER, DARK] = ['#f6e9c0', '#c9bd92', '#7dffc4', '#ffc45a', '#12140d'];
export const CARVED = '"Caesar Dressing", ui-rounded, "Trebuchet MS", system-ui, sans-serif';

// Tilfeldige tall som blir like hver gang, så boka ser lik ut fra gang til gang.
export function dice(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

export function sheet(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return [canvas, canvas.getContext('2d')];
}

// En ujevn, rund stein. Samme seed gir samme stein.
export function stone(pen, x, y, w, h, seed = 1, rough = 0.035) {
  const roll = dice(seed * 7919 + 13);
  const turns = [roll() * 6.3, roll() * 6.3, roll() * 6.3];
  const n = 40;
  const spots = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = 1 - rough + rough * (Math.sin(a * 3 + turns[0]) * 0.5 + Math.sin(a * 5 + turns[1]) * 0.3 + Math.sin(a * 9 + turns[2]) * 0.2);
    const k = 0.44; // mellom rund og firkantet
    return [x + w / 2 + (w / 2) * r * Math.sign(c) * Math.abs(c) ** k, y + h / 2 + (h / 2) * r * Math.sign(s) * Math.abs(s) ** k];
  });
  pen.beginPath();
  spots.forEach((p, i) => { const q = spots[(i + 1) % n]; pen[i ? 'quadraticCurveTo' : 'moveTo'](...(i ? [...p, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])); });
  pen.closePath();
}

// Tegnene til fanene, risset i en firkant fra -1 til 1.
const arc = (p, x, y, r, a = 0, b = 6.3) => { p.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); p.arc(x, y, r, a, b); };
const line = (p, ...spots) => spots.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y));
const SIGNS = {
  // En spiral med fingre, som et håndavtrykk.
  bok: (p) => { for (let i = 0; i <= 40; i++) { const [a, r] = [i * 0.3, 0.03 + i * 0.0125]; p[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), 0.3 + r * Math.sin(a)); } for (const [x, y, u, v] of [[-0.62, 0, -0.78, -0.4], [-0.3, -0.3, -0.36, -0.82], [0.06, -0.36, 0.08, -0.92], [0.4, -0.22, 0.5, -0.72]]) line(p, [x, y], [u, v]); },
  // En maske med horn.
  monstre: (p) => { line(p, [-0.5, -0.4], [-0.86, -0.92]); line(p, [0.5, -0.4], [0.86, -0.92]); line(p, [-0.62, -0.42], [0.62, -0.42], [0.52, 0.4], [0, 0.9], [-0.52, 0.4], [-0.62, -0.42]); line(p, [-0.4, -0.14], [-0.12, 0.02]); line(p, [0.4, -0.14], [0.12, 0.02]); line(p, [-0.28, 0.38], [-0.14, 0.26], [0, 0.4], [0.14, 0.26], [0.28, 0.38]); },
  // Fjell med sol.
  steder: (p) => { line(p, [-0.92, 0.7], [-0.3, -0.3], [0.08, 0.3], [0.36, -0.06], [0.92, 0.7], [-0.92, 0.7]); arc(p, 0.42, -0.58, 0.22); },
  // En gullklump som stråler.
  gull: (p) => { line(p, [-0.44, 0.16], [-0.22, -0.3], [0.24, -0.34], [0.5, 0.06], [0.28, 0.46], [-0.26, 0.48], [-0.44, 0.16]); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; line(p, [0.72 * Math.cos(a), 0.06 + 0.72 * Math.sin(a)], [0.94 * Math.cos(a), 0.06 + 0.94 * Math.sin(a)]); } },
  // Et sverd over et skjold.
  utstyr: (p) => { line(p, [-0.6, -0.4], [0.6, -0.4], [0.5, 0.36], [0, 0.84], [-0.5, 0.36], [-0.6, -0.4]); line(p, [0, -0.94], [0, 0.5]); line(p, [-0.26, 0.14], [0.26, 0.14]); },
  // To aper side om side.
  venner: (p) => { for (const x of [-0.42, 0.42]) { arc(p, x, -0.3, 0.34); arc(p, x - 0.4, -0.38, 0.1, 1, 5.3); arc(p, x + 0.4, -0.38, 0.1, -2.1, 2.1); } line(p, [-0.86, 0.82], [-0.72, 0.3], [-0.42, 0.16], [0, 0.56], [0.42, 0.16], [0.72, 0.3], [0.86, 0.82]); },
  // Et palmetre.
  jungel: (p) => { p.moveTo(-0.3, 0.92); p.quadraticCurveTo(-0.2, 0.2, 0.1, -0.3); for (const [x, y, u, v] of [[-0.5, -0.62, -0.86, -0.06], [-0.3, -1, -0.62, -0.84], [0.3, -1.1, 0.66, -0.86], [0.7, -0.62, 0.94, -0.02], [0.3, 0, 0.4, 0.34]]) { p.moveTo(0.1, -0.3); p.quadraticCurveTo(x, y, u, v); } line(p, [-0.7, 0.92], [0.4, 0.92]); },
  // En spillkontroll.
  spill: (p) => { p.moveTo(-0.5, -0.36); p.lineTo(0.5, -0.36); p.bezierCurveTo(0.98, -0.36, 1.02, 0.66, 0.66, 0.62); p.quadraticCurveTo(0.44, 0.58, 0.3, 0.26); p.lineTo(-0.3, 0.26); p.quadraticCurveTo(-0.44, 0.58, -0.66, 0.62); p.bezierCurveTo(-1.02, 0.66, -0.98, -0.36, -0.5, -0.36); line(p, [-0.6, -0.04], [-0.26, -0.04]); line(p, [-0.43, -0.2], [-0.43, 0.12]); arc(p, 0.34, 0.06, 0.05); arc(p, 0.56, -0.12, 0.05); line(p, [0, -0.36], [0.1, -0.7], [0.3, -0.76]); },
  // En hatt med fjær.
  klar: (p) => { p.moveTo(-0.94, 0.42); p.quadraticCurveTo(0, 0.86, 0.94, 0.42); p.quadraticCurveTo(0, 0.24, -0.94, 0.42); line(p, [-0.48, 0.32], [-0.36, -0.36], [0.3, -0.36], [0.46, 0.32]); line(p, [0.3, -0.1], [0.66, -0.92]); line(p, [0.44, -0.4], [0.72, -0.4]); line(p, [0.52, -0.62], [0.8, -0.62]); },
  // En pokal.
  pokaler: (p) => { line(p, [-0.46, -0.8], [0.46, -0.8], [0.36, -0.06], [0, 0.26], [-0.36, -0.06], [-0.46, -0.8]); arc(p, -0.52, -0.42, 0.26, 1.7, 4.7); arc(p, 0.52, -0.42, 0.26, -1.55, 1.45); line(p, [0, 0.26], [0, 0.66]); line(p, [-0.42, 0.78], [0.42, 0.78]); },
};

export function sign(pen, key, x, y, size, colour, glow = 0) {
  const path = new Path2D();
  SIGNS[key](path);
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 2, size / 2);
  Object.assign(pen, { lineWidth: 0.15, lineCap: 'round', lineJoin: 'round', strokeStyle: colour, shadowColor: colour, shadowBlur: glow });
  pen.stroke(path);
  pen.restore();
}

// Papiret er mørkt og gammelt, med fibre, flekker, revne kanter og mose. Det males én gang.
export function paper(leaves) {
  const [canvas, pen] = sheet(W, H);
  const roll = dice(4711);
  for (const s of [0, 1]) {
    const mid = W * (0.25 + s * 0.5);
    const base = pen.createRadialGradient(mid, H * 0.46, 60, mid, H * 0.5, 640);
    for (const [at, c] of [[0, '#5b5236'], [0.45, '#443f2a'], [0.8, '#2b2b1d'], [1, '#191b12']]) base.addColorStop(at, c);
    pen.fillStyle = base;
    pen.fillRect(s * (W / 2), 0, W / 2, H);
  }
  // Fibrene i papiret, og gamle flekker.
  for (let i = 0; i < 1500; i++) {
    const [x, y, long] = [roll() * W, roll() * H, 20 + roll() * 110];
    pen.strokeStyle = roll() < 0.5 ? `rgba(12, 14, 6, ${0.05 + roll() * 0.13})` : `rgba(200, 180, 110, ${0.02 + roll() * 0.06})`;
    pen.lineWidth = 1 + roll() * 2;
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + long / 2, y + (roll() - 0.5) * 16, x + long, y + (roll() - 0.5) * 10); pen.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [roll() * W, roll() * H, 30 + roll() * 110];
    const spill = pen.createRadialGradient(x, y, r * 0.2, x, y, r);
    const c = roll() < 0.45 ? '36, 62, 34' : '14, 12, 4';
    for (const [at, a] of [[0, 0.16], [0.8, 0.24], [1, 0]]) spill.addColorStop(at, `rgba(${c}, ${a})`);
    pen.fillStyle = spill;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Ryggen er i skygge.
  const dark = pen.createLinearGradient(0, 0, W, 0);
  for (const [at, a] of [[0.43, 0], [0.485, 0.45], [0.5, 0.9], [0.515, 0.45], [0.57, 0]]) dark.addColorStop(at, `rgba(8, 9, 4, ${a})`);
  pen.fillStyle = dark;
  pen.fillRect(0, 0, W, H);
  // Små tegn langs ryggen og kanten nederst, som lyser svakt.
  pen.globalAlpha = 0.34;
  const keys = Object.keys(SIGNS);
  for (const s of [0, 1]) for (let i = 0; i < 9; i++) sign(pen, keys[(i * 3 + s * 2) % keys.length], W * (s * 0.5) + 178 + i * 51, H - 42, 26, GREEN, 8);
  pen.globalAlpha = 1;
  if (leaves) {
    const put = (name, x, y, w, h, turn, flip = 1, light = 0.8) => {
      const [from] = LEAVES[name];
      pen.save();
      pen.translate(x, y); pen.rotate(turn); pen.scale(flip, 1);
      Object.assign(pen, { shadowColor: 'rgba(0, 0, 0, .75)', shadowBlur: 18, shadowOffsetY: 8 });
      pen.filter = `brightness(${light})`;
      pen.drawImage(leaves, ...from, -w / 2, -h, w, h);
      pen.restore();
    };
    // Bregner og kvist i hjørnene ytterst, så midten er fri.
    for (const [x, m] of [[0, 1], [W, -1]]) {
      put('fern', x - m * 26, H + 34, 104, 250, m * 0.62, m, 0.7);
      put('fern', x - m * 30, H + 22, 92, 220, m * 1.12, m, 0.95);
      put('bush', x - m * 6, H + 38, 170, 150, m * 0.2, m, 0.85);
    }
  }
  // Kantene er revet.
  pen.globalCompositeOperation = 'destination-out';
  for (const [n, spot] of [[90, (t, r) => [t * W, r]], [90, (t, r) => [t * W, H - r]], [56, (t, r) => [r, t * H]], [56, (t, r) => [W - r, t * H]]]) {
    pen.beginPath();
    pen.moveTo(...spot(0, -20));
    for (let i = 0; i <= n; i++) pen.lineTo(...spot(i / n, 2 + roll() * 5 + (roll() < 0.12 ? roll() * 13 : 0)));
    pen.lineTo(...spot(1, -20));
    pen.fill();
  }
  pen.globalCompositeOperation = 'source-over';
  return canvas;
}

// En fane er et stort blad med et tegn på. side er -1 for dem til venstre.
export function tab(pen, i, { key, name, colour, count, full, on, fresh }) {
  const [x, y] = tabAt(i);
  const side = i < SIDE ? -1 : 1;
  pen.save();
  pen.clearRect(x, y, TAB, TALL);
  pen.beginPath(); pen.rect(x, y, TAB, TALL); pen.clip();
  pen.translate(x + TAB / 2, y + TALL / 2);
  pen.scale(1, TALL / TAB);
  const leaf = new Path2D();
  const [root, tip] = [-side * 95, side * 88];
  leaf.moveTo(root, -62);
  leaf.bezierCurveTo(side * -20, -92, side * 62, -84, tip, -18);
  leaf.bezierCurveTo(side * 84, 34, side * 50, 92, root, 74);
  leaf.closePath();
  const fill = pen.createLinearGradient(root, 0, tip, 0);
  for (const [at, c] of [[0, DARK], [0.4, colour], [1, colour]]) fill.addColorStop(at, c);
  pen.fillStyle = fill;
  pen.fill(leaf);
  if (!on) { pen.fillStyle = 'rgba(10, 14, 8, .42)'; pen.fill(leaf); }
  pen.save();
  pen.clip(leaf);
  pen.lineWidth = 3;
  pen.strokeStyle = on ? 'rgba(255, 245, 200, .3)' : 'rgba(255, 245, 200, .13)';
  for (let k = -3; k <= 3; k++) { pen.beginPath(); pen.moveTo(root, 8 + k * 6); pen.quadraticCurveTo(0, k * 26, tip, k * 40 - 14); pen.stroke(); }
  pen.restore();
  pen.lineWidth = on ? 7 : 4;
  pen.strokeStyle = on ? AMBER : 'rgba(8, 10, 5, .9)';
  pen.stroke(leaf);
  pen.restore();
  const mid = x + TAB / 2 - side * 4;
  sign(pen, key, mid, y + 53, 58, on ? '#fff4cf' : INK, on ? 14 : 0);
  Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 6, strokeStyle: 'rgba(10, 12, 6, .8)' });
  for (const [words, down, size, c] of [[name, 101, 31, on ? '#fff4cf' : INK], [count, 129, 25, full ? AMBER : on ? '#fff4cf' : '#d8cc9f']]) {
    pen.font = `400 ${size}px ${CARVED}`;
    const long = pen.measureText(words).width;
    if (long > 142) pen.font = `400 ${Math.floor((size * 142) / long)}px ${CARVED}`;
    pen.strokeText(words, mid, y + down);
    pen.fillStyle = c;
    pen.fillText(words, mid, y + down);
  }
  if (fresh) spark(pen, mid + side * 50, y + 40, 13);
}

// Den lille gnisten som sier at noe er nytt.
export function spark(pen, x, y, r) {
  pen.save();
  Object.assign(pen, { fillStyle: AMBER, shadowColor: '#ff9a2e', shadowBlur: 16 });
  pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.fill();
  pen.shadowBlur = 0;
  pen.fillStyle = '#fff6d8';
  pen.beginPath(); pen.arc(x, y, r * 0.5, 0, 7); pen.fill();
  pen.restore();
}
