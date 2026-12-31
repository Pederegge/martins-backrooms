// Skjermen til spillkonsollen i lobbyen: 256 x 192 punkter, og hvert punkt er et nummer i paletten.
// Her er bare tall og ingen nettleser, så spillene kan også kjøres og prøves uten 3D.
export const [W, H] = [256, 192];

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

// Fargene alle spillene deler. Fra PLAYER ligger åtte farger til hver av de to spillerne, og dem bytter spillet selv.
const NAMES = {
  black: '#0b0a14', ink: '#1c1830', night: '#2a2550', dusk: '#4a3478', plum: '#7a3f7e', rose: '#c4526e', coral: '#f0795a', peach: '#ffb072',
  cream: '#ffe9c0', white: '#ffffff', grey: '#9a9db4', steel: '#5c6080', slate: '#3a3e5c', gold: '#ffcf3a', amber: '#e08a24', brown: '#8a5230',
  bark: '#573326', leaf: '#4fb04a', moss: '#2b7a45', deep: '#1a4a3c', lime: '#b5e550', sky: '#6cc7f0', blue: '#3a78d8', navy: '#24428f',
  red: '#e23b3b', wine: '#8a1f3c', teal: '#2fb8a4', sand: '#e6c07a', clay: '#c97a48', rust: '#9c4f34',
};
export const C = Object.fromEntries(Object.keys(NAMES).map((name, i) => [name, i + 1]));
export const PLAYER = 40;
export const COLOURS = 64;
// Fargene til en ape, i den rekkefølgen de ligger fra PLAYER.
export const [LINE, FUR, LIGHT, SHADE, SKIN, BLUSH, CLOTH, TRIM] = [0, 1, 2, 3, 4, 5, 6, 7];

// Bokstaver på 5 x 7 punkter. Hvert tall er en rad, og biten lengst til venstre er 16.
const GLYPHS = {
  A: 'EHHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHF', H: 'HHHVHHH', I: 'E44444E', J: '72222IC', K: 'HIKOKIH', L: 'GGGGGGV',
  M: 'HRLLHHH', N: 'HPLJHHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH', S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV',
  0: 'EHJLPHE', 1: '4C4444E', 2: 'EH1248V', 3: 'V2421HE', 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C',
  '.': '00000CC', ',': '00000C8', '!': '4444404', '?': 'EH12404', ':': '0CC0CC0', '-': '000E000', '+': '044V440', '/': '1224889', "'": '4400000', '>': '8421248', '<': '248G842', '*': '0AVVE40', '&': 'CIKOLID',
};
const FONT = Object.fromEntries(Object.entries(GLYPHS).map(([c, rows]) => [c, [...rows].map((r) => parseInt(r, 32))]));

export const widthOf = (words, size = 1) => String(words).length * 6 * size - size;

export class Pixels {
  constructor(w = W, h = H) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h);
    this.palette = new Uint8Array(COLOURS * 3);
    for (const [name, i] of Object.entries(C)) this.palette.set(hex(NAMES[name]), i * 3);
    this.changed = true; // paletten må sendes på nytt
    this.dx = this.dy = 0; // hele bildet kan ristes
  }

  // Fargene til en spiller, åtte stykker.
  dress(side, colours) {
    colours.forEach((c, i) => this.palette.set(hex(c), (PLAYER + side * 8 + i) * 3));
    this.changed = true;
  }

  clear(c = 0) { this.data.fill(c); }

  // Legger inn et ferdig bilde av hele skjermen.
  stamp(pixels) { this.data.set(pixels); }

  dot(x, y, c) {
    x = Math.round(x) + this.dx;
    y = Math.round(y) + this.dy;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }

  rect(x, y, w, h, c) {
    const [x0, y0] = [Math.max(0, Math.round(x) + this.dx), Math.max(0, Math.round(y) + this.dy)];
    const [x1, y1] = [Math.min(this.w, Math.round(x + w) + this.dx), Math.min(this.h, Math.round(y + h) + this.dy)];
    for (let j = y0; j < y1; j++) if (x1 > x0) this.data.fill(c, j * this.w + x0, j * this.w + x1);
  }

  frame(x, y, w, h, c) {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }

  // To farger blandet i et rutemønster. much går fra 0 til 1.
  dither(x, y, w, h, c, much) {
    const grid = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = typeof much === 'function' ? much(i / w, j / h) : much;
      if (k * 16 > grid[((y + j) & 3) * 4 + ((x + i) & 3)]) this.dot(x + i, y + j, c);
    }
  }

  disc(x, y, r, c) {
    for (let j = -Math.ceil(r); j <= r; j++) {
      const half = Math.sqrt(Math.max(0, r * r - j * j));
      if (Math.abs(j) <= r) this.rect(x - half, y + j, half * 2, 1, c);
    }
  }

  line(x0, y0, x1, y1, c) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }

  // align er left, center eller right. shadow er fargen under bokstavene, om noen.
  text(words, x, y, c = C.white, { size = 1, align = 'left', shadow = null } = {}) {
    words = String(words).toUpperCase();
    const wide = widthOf(words, size);
    x = Math.round(x - (align === 'center' ? wide / 2 : align === 'right' ? wide : 0));
    if (shadow !== null) this.text(words, x + size, y + size, shadow, { size });
    [...words].forEach((char, i) => FONT[char]?.forEach((bits, row) => {
      for (let k = 0; k < 5; k++) if (bits & (16 >> k)) this.rect(x + (i * 6 + k) * size, y + row * size, size, size, c);
    }));
  }
}

// --- Apene ---

// En liten flate en ape tegnes på først, så den kan få en mørk kant rundt seg.
const [AW, AH] = [120, 112];
const FOOT = [60, 96];
const cel = new Uint8Array(AW * AH);

// En tykk strek med runde ender. Den er lys oppe til venstre og mørk nede. r kan være en annen i den andre enden.
function limb(x0, y0, x1, y1, r0, r1, [mid, light, dark]) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = dx * dx + dy * dy || 1e-6;
  const r = Math.max(r0, r1);
  const [left, right] = [Math.max(0, Math.floor(Math.min(x0, x1) - r)), Math.min(AW - 1, Math.ceil(Math.max(x0, x1) + r))];
  const [top, low] = [Math.max(0, Math.floor(Math.min(y0, y1) - r)), Math.min(AH - 1, Math.ceil(Math.max(y0, y1) + r))];
  for (let y = top; y <= low; y++) for (let x = left; x <= right; x++) {
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / long));
    const [ex, ey] = [x - x0 - dx * t, y - y0 - dy * t];
    const thick = r0 + (r1 - r0) * t;
    if (ex * ex + ey * ey > thick * thick + 0.3) continue;
    const lit = (-ex * 0.55 - ey * 0.85) / Math.max(1, thick);
    cel[y * AW + x] = lit > 0.55 ? light : lit < -0.45 ? dark : mid;
  }
}

function oval(x, y, a, b, [mid, light, dark]) {
  for (let j = Math.floor(y - b); j <= y + b; j++) for (let i = Math.floor(x - a); i <= x + a; i++) {
    if (i < 0 || j < 0 || i >= AW || j >= AH) continue;
    const [u, v] = [(i - x) / a, (j - y) / b];
    if (u * u + v * v > 1.02) continue;
    const lit = -u * 0.55 - v * 0.85;
    cel[j * AW + i] = lit > 0.6 ? light : lit < -0.5 ? dark : mid;
  }
}

// Albuen eller kneet mellom to punkter. bend er hvilken vei det bøyes.
function joint(x0, y0, x1, y1, a, b, bend) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const far = Math.min(Math.hypot(dx, dy), (a + b) * 0.999) || 0.001;
  const along = (far * far + a * a - b * b) / (2 * far);
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * bend;
  const [ux, uy] = [dx / (Math.hypot(dx, dy) || 1), dy / (Math.hypot(dx, dy) || 1)];
  return [x0 + ux * along - uy * out, y0 + uy * along + ux * out];
}

// Tegner en ape. x er midten og y bakken, way er 1 mot høyre og -1 mot venstre. Alle mål i pose er sett fra føttene, med y oppover,
// for en ape som ser mot høyre: hip, chest og head, og handF, handB, footF og footB, der F er den siden som er nærmest deg.
// looks: build (hvor kraftig), hat (band, cap, tuft, goggles eller beard) og head (hvor stort hodet er).
export function drawApe(screen, side, x, y, way, pose, looks = {}, { size = 1, flash = 0, spin = 0 } = {}) {
  const base = PLAYER + side * 8;
  const { build = 1, hat = '', big = 1 } = looks;
  cel.fill(0);
  const fur = [base + FUR, base + LIGHT, base + SHADE];
  const far = [base + SHADE, base + SHADE, base + SHADE];
  const skin = [base + SKIN, base + SKIN, base + BLUSH];
  const cloth = [base + CLOTH, base + CLOTH, base + TRIM];
  const [c, s] = [Math.cos(spin), Math.sin(spin)];
  const mid = (pose.hip[1] + pose.chest[1]) / 2;
  const at = ([px, py]) => {
    const [qx, qy] = [px * c - (py - mid) * s, px * s + (py - mid) * c + mid];
    return [FOOT[0] + qx * size, FOOT[1] - qy * size];
  };
  const [hip, chest, head, handF, handB, footF, footB] = ['hip', 'chest', 'head', 'handF', 'handB', 'footF', 'footB'].map((k) => at(pose[k]));
  const k = size * build;
  const arm = 9.5 * size;
  const leg = 7.5 * size;
  const reach = (from, to, long, r0, r1, bend, paint, tip, tr) => {
    const j = joint(...from, ...to, long, long, bend);
    limb(...from, ...j, r0, r1, paint);
    limb(...j, ...to, r1, r1 * 0.9, paint);
    limb(...to, to[0] + 1.2 * size, to[1], tr, tr, tip);
  };
  const back = [chest[0] - 2 * k, chest[1] - 1 * k];
  const front = [chest[0] + 2 * k, chest[1] - 0.5 * k];
  // Halen, og så det som er bakerst.
  const wag = pose.tail ?? 0;
  const tail = [[-4, -1], [-11, -3 + wag], [-15, 4 + wag], [-13, 9 + wag * 1.5]].map(([tx, ty]) => [hip[0] + tx * k, hip[1] - ty * k]);
  for (let i = 0; i < 3; i++) limb(...tail[i], ...tail[i + 1], 1.7 * k, 1.5 * k, far);
  reach(back, handB, arm, 2.9 * k, 2.4 * k, 1, far, [base + BLUSH, base + BLUSH, base + BLUSH], 2.8 * k);
  reach([hip[0] - 1.5 * k, hip[1]], footB, leg, 3.4 * k, 2.7 * k, -1, far, [base + BLUSH, base + BLUSH, base + BLUSH], 2.5 * k);
  limb(...hip, ...chest, 5.4 * k, 6.6 * k, fur);
  limb(hip[0] + 2.2 * k, hip[1] + 0.2 * k, chest[0] + 3 * k, chest[1] + 1.5 * k, 3.2 * k, 3.6 * k, skin);
  if (looks.vest) { limb(hip[0] - 1.5 * k, hip[1] - 1 * k, chest[0] - 2 * k, chest[1], 4.6 * k, 5.6 * k, cloth); }
  limb(hip[0] - 3.5 * k, hip[1] - 0.5 * k, hip[0] + 4 * k, hip[1] - 0.5 * k, 1.5 * k, 1.5 * k, cloth);
  reach([hip[0] + 1.5 * k, hip[1] + 1], footF, leg, 3.7 * k, 2.9 * k, -1, fur, skin, 2.6 * k);
  // Hodet: ører, pels, ansikt, øyne og munn.
  const h = 7.6 * size * big;
  const [hx, hy] = head;
  oval(hx - 6.5 * size * big, hy + 0.5 * size, 3.2 * size * big, 3.6 * size * big, skin);
  oval(hx, hy, h, h * 0.96, fur);
  if (hat === 'tuft') for (const [tx, ty] of [[-3, 9], [0, 11.5], [3.5, 9.5]]) limb(hx, hy - 5 * size, hx + tx * size, hy - ty * size, 2 * size, 0.8, [base + LIGHT, base + LIGHT, base + FUR]);
  if (hat === 'mane') for (let i = 0; i < 9; i++) { const a = 1.2 + i * 0.5; oval(hx + Math.cos(a) * h * 0.98, hy - Math.sin(a) * h * 0.98, 3.2 * size, 3.2 * size, [base + CLOTH, base + CLOTH, base + TRIM]); }
  oval(hx + 2.6 * size * big, hy - 1.6 * size, 4.7 * size * big, 3.7 * size * big, skin);
  oval(hx + 3.6 * size * big, hy + 2.6 * size, 4.7 * size * big, 3.4 * size * big, skin);
  const put = (px, py, w, hh, colour) => {
    for (let j = 0; j < Math.round(hh); j++) for (let i = 0; i < Math.round(w); i++) {
      const [u, v] = [Math.round(hx + px * size * big) + i, Math.round(hy + py * size * big) + j];
      if (u >= 0 && v >= 0 && u < AW && v < AH) cel[v * AW + u] = colour;
    }
  };
  const mood = pose.face ?? 'calm';
  const dark = base + LINE;
  const e = Math.max(1, 1.7 * size);
  if (mood === 'hurt') { for (const ex of [1, 5]) { put(ex - 0.6, -2.6, e * 1.4, 1, dark); put(ex, -1.6, e, 1, dark); } } else if (mood === 'out') { for (const ex of [0.4, 4.6]) put(ex, -1.6, e * 1.6, 1, dark); } else {
    for (const ex of [0.4, 4.4]) { put(ex, -4, e * 1.5, e * 2, C.white); put(ex + 1, mood === 'angry' ? -3 : -3.4, e, e * 1.5, dark); if (mood === 'angry') put(ex - 0.6, -4.8, e * 2, 1, dark); }
  }
  put(3.6, 0.4, 1, 1, dark);
  put(5.6, 0.4, 1, 1, dark);
  if (mood === 'angry' || mood === 'glad') { put(1.4, 2.6, 6 * size, 2 * size, dark); put(2, 2.6, 5 * size, 1, C.white); } else if (mood === 'hurt') put(3, 2.6, 3 * size, 2.4 * size, dark); else put(1.8, 3.2, 5 * size, 1, dark);
  if (hat === 'band') { limb(hx - h * 0.92, hy - 4.4 * size, hx + h * 0.86, hy - 5.4 * size, 1.5 * size, 1.5 * size, cloth); limb(hx - h, hy - 4 * size, hx - h - 7 * size, hy - (2 - wag * 0.6) * size, 1.3 * size, 0.8 * size, cloth); }
  if (hat === 'cap') { oval(hx - 0.5 * size, hy - 5 * size, 7.4 * size, 4.4 * size, cloth); limb(hx + 4 * size, hy - 4 * size, hx + 11 * size, hy - 3.6 * size, 1.4 * size, 1 * size, [base + TRIM, base + TRIM, base + TRIM]); }
  if (hat === 'goggles') { limb(hx - h * 0.9, hy - 5.6 * size, hx + h * 0.8, hy - 5.8 * size, 1 * size, 1 * size, [base + TRIM, base + TRIM, base + TRIM]); for (const gx of [0.5, 5]) oval(hx + gx * size, hy - 6 * size, 2.6 * size, 2.2 * size, cloth); }
  if (hat === 'beard') { oval(hx + 3 * size, hy + 6.4 * size, 4.6 * size, 4 * size, [C.cream, C.white, C.grey]); put(1.4, 2.6, 5 * size, 1, dark); put(-0.4, -5.4, 3 * size, 1, C.white); put(4, -5.4, 3 * size, 1, C.white); }
  // Racket eller annet i hånda, bak den fremste armen.
  if (pose.racket !== undefined) {
    const [rx, ry] = [handF[0] + Math.cos(pose.racket) * 10 * size, handF[1] - Math.sin(pose.racket) * 10 * size];
    limb(...handF, rx, ry, 0.9 * size, 0.9 * size, [C.amber, C.amber, C.brown]);
    const [ox, oy] = [handF[0] + Math.cos(pose.racket) * 14 * size, handF[1] - Math.sin(pose.racket) * 14 * size];
    oval(ox, oy, 5.4 * size, 5.4 * size, [C.red, C.red, C.wine]);
    oval(ox, oy, 3.8 * size, 3.8 * size, [C.cream, C.white, C.sand]);
  }
  reach(front, handF, arm, 3.2 * k, 2.7 * k, 1, fur, looks.gloves ? cloth : skin, (looks.gloves ? 3.9 : 3.1) * k);
  // Ut på skjermen, med kanten rundt.
  const [ox, oy] = [Math.round(x), Math.round(y)];
  for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) {
    const n = j * AW + i;
    let colour = cel[n];
    if (!colour) {
      if (!((i && cel[n - 1]) || (i < AW - 1 && cel[n + 1]) || (j && cel[n - AW]) || (j < AH - 1 && cel[n + AW]))) continue;
      colour = dark;
    } else if (flash) colour = flash;
    screen.dot(ox + (i - FOOT[0]) * way, oy + j - FOOT[1], colour);
  }
}

// Mellom to stillinger. t går fra 0 til 1.
export function blend(a, b, t) {
  const out = { ...b };
  for (const k of ['hip', 'chest', 'head', 'handF', 'handB', 'footF', 'footB']) out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t];
  if (a.racket !== undefined && b.racket !== undefined) out.racket = a.racket + (b.racket - a.racket) * t;
  return out;
}

// Tilfeldige tall som blir like hver gang med det samme frøet. Da kan to briller regne ut det samme spillet hver for seg.
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
