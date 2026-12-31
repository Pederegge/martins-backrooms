// Skiltene ute i banene: malte planker, emaljert metall, en papirlapp med teip, et flagg og et lysskilt.
// Alle har ordentlig form, slitte kanter og de samme bokstavene som i samleboka. sign() svarer med ett stykke, så et skilt koster ett tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { rollB as roll } from './smaatt.js';

const FACE = 'Skiltskrift';
export const FONT = `900 {}px ${FACE}, ui-rounded, system-ui, sans-serif`;
const DOTS = 1024; // punkter bortover bildet

// Bokstavene hentes første gang et skilt lages. Skilt som er laget før de er framme, males om igjen med whenLettered().
let [ready, here] = [null, false];
function letters() {
  ready ??= new FontFace(FACE, `url(${new URL('./skrift/caesar-dressing.woff2', import.meta.url).href})`, { unicodeRange: 'U+20-2E, U+3A-FF' }).load()
    .then((face) => { document.fonts.add(face); here = true; })
    .catch((error) => { ready = null; console.warn('Skiltene mangler bokstavene sine', error); });
  return ready;
}

// Kaller again når bokstavene er framme, hvis de ikke var det da bildet ble malt.
export function whenLettered(again) { if (!here) letters().then(again); }

const mixed = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const seedOf = (words) => [...words].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);

// Et bilde fra side til side og fra topp til bunn på alt som peker framover. Sidene får fargen fra kanten, bare mørkere.
function facing(g, wide, high) {
  const flat = g.index ? g.toNonIndexed() : g;
  const { position: p, normal: n } = flat.attributes;
  const uv = new Float32Array(p.count * 2);
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = THREE.MathUtils.clamp(p.getX(i) / wide + 0.5, 0.004, 0.996);
    uv[i * 2 + 1] = THREE.MathUtils.clamp(p.getY(i) / high + 0.5, 0.004, 0.996);
    const lit = n.getZ(i) > 0.9 ? 1 : 0.62 + 0.42 * n.getY(i) + 0.12 * n.getZ(i); // lyset kommer ovenfra
    color.fill(n.getZ(i) < -0.5 ? 0.42 : lit, i * 3, i * 3 + 3);
  }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  flat.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return flat;
}

const solid = (points, thick, edge) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -thick / 2);

function oval(wide, high, round) {
  const out = [];
  for (const [x, y, from] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]]) for (let i = 0; i <= 5; i++) { const a = (from + (i / 5) * 0.5) * Math.PI; out.push([x * (wide / 2 - round) + Math.cos(a) * round, y * (high / 2 - round) + Math.sin(a) * round]); }
  return out;
}

// --- Bokstavene ---

export function spell(pen, lines, { w, h, ink, font, size, line, dark, light, seed, shaky = 1, squeeze = 0.86 }) {
  Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
  if (new THREE.Color(ink).getHSL({}).l < 0.34) dark = null; // mørke bokstaver på lyst skilt trenger ingen kant
  lines.forEach((words, i) => {
    let big = size;
    pen.font = font.replace('{}', big);
    const wide = pen.measureText(words).width;
    if (wide > w * squeeze) { big *= (w * squeeze) / wide; pen.font = font.replace('{}', big); }
    pen.save();
    pen.translate(w / 2, h * line(i));
    pen.rotate((roll(seed + i * 5) - 0.5) * 0.035 * shaky);
    const y = big * 0.03;
    // En mørk kant under, malingen, og et lyst strøk øverst på hver bokstav.
    if (dark) { pen.lineWidth = big * 0.13; pen.strokeStyle = dark; pen.strokeText(words, big * 0.02, y + big * 0.045); }
    pen.fillStyle = ink;
    pen.fillText(words, 0, y);
    if (light) { const down = pen.createLinearGradient(0, y - big * 0.42, 0, y + big * 0.4); down.addColorStop(0, light); down.addColorStop(0.55, 'rgba(255,255,255,0)'); pen.fillStyle = down; pen.fillText(words, 0, y); }
    pen.restore();
  });
}

// Malingen har flasset av noen steder, og der synes det som er under.
function flakes(pen, w, h, seed, colour, many, { edge = 0, big = 14 } = {}) {
  pen.fillStyle = colour;
  for (let i = 0; i < many; i++) {
    let [x, y] = [w * roll(seed + i * 1.7), h * roll(seed + i * 3.3)];
    if (edge) { const s = i % 4; if (s < 2) y = s ? h - edge * roll(i) : edge * roll(i); else x = s > 2 ? w - edge * roll(i) : edge * roll(i); }
    const r = 1.5 + big * roll(seed + i * 5.1) ** 4;
    pen.beginPath();
    for (let k = 0; k < 7; k++) { const a = k * 0.9; const q = r * (0.6 + 0.8 * roll(seed + i * 7 + k)); pen.lineTo(x + Math.cos(a) * q * 1.6, y + Math.sin(a) * q); }
    pen.fill();
  }
}

// --- Slagene ---

const KINDS = {
  // Planker side om side, med ujevne ender og spiker. Én planke for hver linje, eller to når det bare er én linje på et høyt skilt.
  tre({ wide, high, lines, board, ink, font, seed }) {
    const many = lines.length > 1 ? lines.length : 1;
    const each = high / many;
    const parts = Array.from({ length: many }, (_, i) => {
      const [y0, y1] = [high / 2 - (i + 1) * each + each * 0.02, high / 2 - i * each - each * 0.02];
      const out = (s) => (wide / 2) * (1 - 0.05 * roll(seed + i * 3 + s)) ;
      const [l, r, bite] = [out(1), out(2), Math.min(0.09, wide * 0.05)];
      const steps = 6;
      const side = (s, x) => Array.from({ length: steps + 1 }, (_, k) => [s * (x - bite * roll(seed + i * 17 + k * 3 + s)), y0 + (y1 - y0) * (s > 0 ? k : steps - k) / steps]);
      return facing(solid([...side(1, r), ...side(-1, l)], 0.03, 0.012).rotateZ((roll(seed + i * 9) - 0.5) * 0.03).translate(0, 0, 0.012 * (i % 2)), wide, high);
    });
    // Tverrlistene bak, som plankene er spikret i.
    if (many > 1) for (const s of [-0.32, 0.32]) parts.push(facing(new THREE.BoxGeometry(0.08, high * 0.92, 0.03).translate(s * wide, 0, -0.045), wide * 40, high));
    const draw = (pen, w, h) => {
      const band = h / many;
      for (let i = 0; i < many; i++) {
        const tone = mixed(board, i % 2 ? '#1c0d04' : '#ffe2b0', 0.06 + 0.08 * roll(seed + i));
        const down = pen.createLinearGradient(0, i * band, 0, (i + 1) * band);
        down.addColorStop(0, mixed(tone, '#ffffff', 0.2)); down.addColorStop(0.12, tone); down.addColorStop(0.8, tone); down.addColorStop(1, mixed(tone, '#000000', 0.45));
        pen.fillStyle = down;
        pen.fillRect(0, i * band, w, band);
        pen.save();
        pen.beginPath(); pen.rect(0, i * band, w, band); pen.clip();
        // Årer som går rundt en kvist.
        const [kx, ky] = [w * (0.12 + 0.76 * roll(seed + i * 11)), (i + 0.3 + 0.4 * roll(seed + i * 13)) * band];
        for (let k = 0; k < 16; k++) {
          const y = (i + (k + 0.5) / 16) * band;
          pen.strokeStyle = k % 3 ? 'rgba(30, 12, 2, .2)' : 'rgba(255, 226, 170, .16)';
          pen.lineWidth = 2 + 3 * roll(seed + k * 3 + i);
          pen.beginPath();
          for (let x = 0; x <= w; x += 20) { const near = Math.exp(-(((x - kx) / 70) ** 2)); const away = y - ky; pen.lineTo(x, y + Math.sign(away || 1) * near * 22 * Math.exp(-Math.abs(away) / 40) + 5 * Math.sin(x * 0.006 + k * 0.4 + i)); }
          pen.stroke();
        }
        pen.fillStyle = 'rgba(38, 16, 4, .55)';
        pen.beginPath(); pen.ellipse(kx, ky, 15, 9, 0, 0, 7); pen.fill();
        // Mørkt i endene, der regnet trekker inn.
        for (const s of [0, 1]) { const end = pen.createLinearGradient(s * w, 0, s ? w - 90 : 90, 0); end.addColorStop(0, 'rgba(20, 8, 0, .5)'); end.addColorStop(1, 'rgba(20, 8, 0, 0)'); pen.fillStyle = end; pen.fillRect(0, i * band, w, band); }
        pen.restore();
      }
      const own = many === lines.length;
      spell(pen, lines, { w, h, ink, font, seed, size: Math.min(own ? band * 0.86 : (h * 0.8) / lines.length, 330), line: (i) => (own ? (i + 0.5) / many : 0.5 + (i - (lines.length - 1) / 2) * (0.84 / lines.length)), dark: mixed(board, '#0a0300', 0.78), light: 'rgba(255, 255, 255, .28)' });
      flakes(pen, w, h, seed, mixed(board, '#2a1204', 0.3), 60, { big: 9 });
      for (let i = 0; i < many; i++) for (const s of [0.18, 0.82]) {
        const [x, y] = [s * w, (i + 0.5) * band];
        if (many > 1) for (const [dx, c] of [[2.5, 'rgba(0,0,0,.6)'], [0, '#8d8a86']]) { pen.fillStyle = c; pen.beginPath(); pen.arc(x + dx, y - band * 0.3 + dx, 7, 0, 7); pen.fill(); }
      }
    };
    return { parts, draw };
  },

  // Emaljert plate med en stripe rundt, nagler i hjørnene og rust der den har fått støt.
  metall({ wide, high, lines, board, ink, font, seed }) {
    const round = Math.min(wide, high) * 0.13;
    const parts = [facing(solid(oval(wide, high, round), 0.022, 0.012), wide, high)];
    const spots = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (wide / 2 - round * 0.75), b * (high / 2 - round * 0.75)]);
    const r = Math.min(0.045, high * 0.035);
    for (const [x, y] of spots) { const g = facing(new THREE.SphereGeometry(r, 10, 5, 0, 7, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(x, y, 0.022), wide, high); g.attributes.uv.array.fill(0.004); parts.push(g); }
    const draw = (pen, w, h) => {
      const k = w / wide;
      const down = pen.createLinearGradient(0, 0, w * 0.25, h);
      down.addColorStop(0, mixed(board, '#ffffff', 0.24)); down.addColorStop(0.4, board); down.addColorStop(1, mixed(board, '#000000', 0.26));
      pen.fillStyle = down;
      pen.fillRect(0, 0, w, h);
      // Blankt: to brede striper av himmel på skrå.
      pen.fillStyle = 'rgba(255, 255, 255, .07)';
      for (const [x, b] of [[0.2, 0.12], [0.36, 0.04]]) { pen.beginPath(); pen.moveTo(w * x + h * 0.4, 0); pen.lineTo(w * (x + b) + h * 0.4, 0); pen.lineTo(w * (x + b) - h * 0.4, h); pen.lineTo(w * x - h * 0.4, h); pen.fill(); }
      const inset = round * k * 0.42;
      pen.lineWidth = Math.max(5, round * k * 0.13);
      pen.strokeStyle = ink;
      pen.beginPath(); pen.roundRect(inset, inset, w - inset * 2, h - inset * 2, round * k * 0.65); pen.stroke();
      const room = h - inset * 2.6;
      spell(pen, lines, { w, h, ink, font, seed, shaky: 0.2, squeeze: 0.86, size: Math.min((room / lines.length) * 1.08, 420), line: (i) => 0.5 + ((i - (lines.length - 1) / 2) * room) / lines.length / h, dark: mixed(board, '#000000', 0.5), light: 'rgba(255, 255, 255, .22)' });
      flakes(pen, w, h, seed, '#6b2f14', 46, { edge: 26, big: 22 });
      flakes(pen, w, h, seed + 5, 'rgba(60, 24, 10, .55)', 26, { big: 7 });
    };
    return { parts, draw };
  },

  // En lapp som bøyer seg ut nederst, med to biter teip.
  papir({ wide, high, lines, board, ink, font, seed }) {
    const g = new THREE.PlaneGeometry(wide, high, 8, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y] = [p.getX(i) / wide, 0.5 - p.getY(i) / high]; p.setZ(i, high * (0.16 * y ** 2.6 + 0.1 * Math.max(0, x + y - 0.95) ** 1.5)); }
    g.computeVertexNormals();
    const sheet = facing(g, wide, high);
    const { normal, color } = sheet.attributes;
    for (let i = 0; i < normal.count; i++) color.array.fill(0.86 + 0.5 * (normal.getY(i) + 0.05), i * 3, i * 3 + 3);
    const draw = (pen, w, h) => {
      pen.fillStyle = board;
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = 'rgba(90, 130, 170, .3)';
      pen.lineWidth = 4;
      for (let y = h * 0.16; y < h; y += h * 0.13) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke(); }
      const stain = pen.createRadialGradient(w * 0.8, h * 0.74, h * 0.12, w * 0.8, h * 0.74, h * 0.17);
      stain.addColorStop(0, 'rgba(130, 80, 30, .07)'); stain.addColorStop(0.75, 'rgba(130, 80, 30, .24)'); stain.addColorStop(1, 'rgba(130, 80, 30, 0)');
      pen.fillStyle = stain;
      pen.fillRect(0, 0, w, h);
      spell(pen, lines, { w, h, ink, font, seed, shaky: 2.2, size: Math.min((h * 0.78) / lines.length, 300), line: (i) => 0.53 + (i - (lines.length - 1) / 2) * (0.74 / lines.length) });
      for (const s of [0.13, 0.87]) { pen.save(); pen.translate(w * s, h * 0.04); pen.rotate(s < 0.5 ? -0.5 : 0.5); pen.fillStyle = 'rgba(214, 190, 120, .85)'; pen.fillRect(-85, -26, 170, 52); pen.fillStyle = 'rgba(255, 255, 255, .2)'; pen.fillRect(-85, -26, 170, 12); pen.restore(); }
    };
    return { parts: [sheet], draw };
  },

  // Et flagg som er stivet av, med folder og søm.
  duk({ wide, high, lines, board, ink, font, seed }) {
    const g = new THREE.PlaneGeometry(wide, high, 26, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y] = [p.getX(i) / wide + 0.5, p.getY(i) / high]; p.setZ(i, 0.055 * Math.sin(x * 15 + y * 2.2) * (0.3 + 0.7 * x)); p.setY(i, p.getY(i) + 0.03 * Math.sin(x * 9)); }
    g.computeVertexNormals();
    const cloth = facing(g, wide, high);
    const { normal, color } = cloth.attributes;
    for (let i = 0; i < normal.count; i++) color.array.fill(0.82 + 0.42 * normal.getX(i), i * 3, i * 3 + 3);
    const draw = (pen, w, h) => {
      pen.fillStyle = board;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = mixed(board, '#5a1c00', 0.3);
      pen.fillRect(0, 0, w, h * 0.1); pen.fillRect(0, h * 0.9, w, h * 0.1);
      pen.setLineDash([22, 14]); pen.lineWidth = 4; pen.strokeStyle = 'rgba(255, 240, 200, .75)';
      for (const y of [0.115, 0.885]) { pen.beginPath(); pen.moveTo(0, h * y); pen.lineTo(w, h * y); pen.stroke(); }
      pen.setLineDash([]);
      pen.fillStyle = 'rgba(0, 0, 0, .045)';
      for (let x = 0; x < w; x += 6) pen.fillRect(x, 0, 2, h);
      spell(pen, lines, { w, h, ink, font, seed, shaky: 0.4, size: Math.min((h * 0.74) / lines.length, 330), line: (i) => 0.5 + (i - (lines.length - 1) / 2) * (0.72 / lines.length), dark: 'rgba(90, 30, 0, .3)' });
    };
    return { parts: [cloth], draw };
  },

  // Et lysskilt: mørk kasse, bokstaver av lysrør og en rad med pærer rundt.
  lys({ wide, high, lines, board, ink, font, seed }) {
    const parts = [facing(solid(oval(wide, high, high * 0.16), 0.14, 0.03), wide, high)];
    const draw = (pen, w, h) => {
      const down = pen.createLinearGradient(0, 0, 0, h);
      down.addColorStop(0, mixed(board, '#ffffff', 0.12)); down.addColorStop(1, mixed(board, '#000000', 0.45));
      pen.fillStyle = down;
      pen.fillRect(0, 0, w, h);
      const [gap, n] = [h * 0.13, Math.round(w / (h * 0.24))];
      const bulbs = [...Array(n)].flatMap((_, i) => { const x = gap + ((w - gap * 2) * i) / (n - 1); return [[x, gap], [x, h - gap]]; });
      for (const [x, y] of bulbs) { pen.shadowColor = '#ffb040'; pen.shadowBlur = 22; pen.fillStyle = '#fff0c0'; pen.beginPath(); pen.arc(x, y, h * 0.032, 0, 7); pen.fill(); }
      Object.assign(pen, { shadowColor: ink, shadowBlur: h * 0.16 });
      spell(pen, lines, { w, h, ink, font, seed, shaky: 0, squeeze: 0.84, size: (h * 0.62) / lines.length, line: (i) => 0.5 + (i - (lines.length - 1) / 2) * (0.6 / lines.length) });
      pen.shadowBlur = 0;
      spell(pen, lines, { w, h, ink: mixed(ink, '#ffffff', 0.55), font, seed, shaky: 0, squeeze: 0.84, size: (h * 0.62) / lines.length, line: (i) => 0.5 + (i - (lines.length - 1) / 2) * (0.6 / lines.length) });
    };
    return { parts, draw };
  },
};

// lines er teksten, board og ink er fargen på skiltet og bokstavene, og kind er et av slagene over. bright er hvor lyst det er der det står.
export function sign(lines, { kind = 'tre', wide = 1.3, high = 0.7, board = '#7a5230', ink = '#f3e4bd', font = FONT, bright = 0.75, tilt = 0 } = {}) {
  const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: Math.round((DOTS * high) / wide) });
  const { parts, draw } = KINDS[kind]({ wide, high, lines: [...lines], board, ink, font, seed: seedOf(lines.join('')) });
  const pen = canvas.getContext('2d');
  draw(pen, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  whenLettered(() => { draw(pen, canvas.width, canvas.height); map.needsUpdate = true; });
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map, vertexColors: true, color: new THREE.Color(bright, bright, bright), side: kind === 'papir' || kind === 'duk' ? THREE.DoubleSide : THREE.FrontSide }));
  mesh.rotation.z = tilt;
  mesh.board = { wide, high };
  return mesh;
}
