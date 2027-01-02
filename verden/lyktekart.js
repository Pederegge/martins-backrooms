// Hvor trehusene, portene, lysthuset og bruene i lyktebyen står, og det man kan stå på og støte borti der. Selve tegningen står i lyktebyen.js.
// villmark.js henter dette når skogen er plantet, så filen må ikke hente noe derfra.
const { cos, sin, PI, tan } = Math;
const EIGHTH = PI / 4;

// Trehusene: nummeret på treet, høyden på gulvet, hvilken av de åtte sidene døra er på, og de som har bru, lar rekkverket være åpent der.
const HOUSES = [[3, 14, 2], [2470, 14.2, 6], [1244, 13.4, 2], [575, 14.3, 6], [17, 15.2, 4], [1257, 15.8, 4], [704, 14.2, 2]];
export const DECK = 3.05;      // fra stammen og ut til kanten av gulvet
export const WALL = 2.3;       // og til veggen
export const HIGH = 1.75;      // så høy er veggen
export const HATCH = [0.05, 1.35, 0.72]; // luka ved siden av stammen: fra barken, bredden, og halve lengden
export const PAVILION = { x: 65.6, z: 88.6, r: 2.6, up: 0.3 };
// Portene over stiene: stedet og hvilken vei de står på tvers.
export const GATES = [{ x: 60.2, z: 81.1, turn: -1.107 }, { x: 97.5, z: 107, turn: 2.356 }, { x: 72.6, z: 67.2, turn: -0.464 }].map((g) => ({ ...g, wide: 2.4, tall: 4.6 }));

const piece = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', course: true, town: true, ...more });

// Hjørnet nummer i i en åttekant med flate sider i avstand far.
export const corner = (x, z, far, i) => { const a = (i - 0.5) * EIGHTH; const r = far / cos(EIGHTH / 2); return [x + r * cos(a), z + r * sin(a)]; };

export function town(trees, ground) {
  const houses = HOUSES.map(([seed, h, door]) => { const t = trees.find((q) => q.seed === seed); return t && { ...t, h, door, y: ground.at(t.x, t.z) }; }).filter(Boolean);
  const pieces = [];
  const half = DECK * tan(EIGHTH / 2);
  for (const { x, z, r, h } of houses) {
    const [a, b] = [x + r + HATCH[0], x + r + HATCH[1]];
    pieces.push(piece(x - DECK, z - HATCH[2], a, z + HATCH[2], h), piece(b, z - HATCH[2], x + DECK, z + HATCH[2], h));
    for (const s of [-1, 1]) {
      const strip = (from, to, wide) => piece(x - wide, Math.min(z + s * from, z + s * to), x + wide, Math.max(z + s * from, z + s * to), h);
      pieces.push(strip(HATCH[2], half, DECK), strip(half, 2.15, 2.15), strip(2.15, DECK, half));
    }
  }
  // Bruene går mellom to og to hus som står rett overfor hverandre.
  const bridges = [[0, 1], [2, 3]].filter(([i, j]) => houses[i] && houses[j]).map(([i, j]) => {
    const [a, b] = [houses[i], houses[j]];
    return { x: (a.x + b.x) / 2, z0: a.z + DECK - 0.1, z1: b.z - DECK + 0.1, h0: a.h, h1: b.h };
  });
  for (const { x, z0, z1, h0, h1 } of bridges) pieces.push({ ...piece(x - 0.75, z0, x + 0.75, z1, h0, { kind: 'bro' }), h1, along: 'z' });
  const { x, z, r, up } = PAVILION;
  const low = ground.at(x, z) + up;
  for (const [w, d] of [[r, r * 0.5], [r * 0.5, r], [r * 0.8, r * 0.8]]) pieces.push(piece(x - w, z - d, x + w, z + d, low));
  // Veggene i husene. Det er åpent der døra er.
  const walls = houses.flatMap((n) => Array.from({ length: 8 }, (_, i) => i).filter((i) => i !== n.door).map((i) => {
    const [[ax, az], [bx, bz]] = [corner(n.x, n.z, WALL, i), corner(n.x, n.z, WALL, i + 1)];
    return { ax, az, bx, bz, lo: n.h - 0.1, hi: n.h + HIGH };
  }));
  // Søylene og portene.
  const stems = [
    ...GATES.flatMap((g) => [-1, 1].map((s) => { const [gx, gz] = [g.x + s * g.wide * cos(g.turn), g.z + s * g.wide * sin(g.turn)]; return { x: gx, z: gz, r: 0.24, top: ground.at(gx, gz) + 3.2, tree: true }; })),
    ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 2 * PI; return { x: x + r * cos(a), z: z + r * sin(a), r: 0.12, top: low + 2.6, tree: true }; }),
  ];
  return { houses, bridges, pieces, walls, stems };
}

// Står det noe fra byen på bakken her? Da holder buskene avstand.
export const built = (x, z, far) => Math.hypot(x - PAVILION.x, z - PAVILION.z) < PAVILION.r + 0.9 + far || GATES.some((g) => [-1, 0, 1].some((s) => Math.hypot(x - g.x - s * g.wide * cos(g.turn), z - g.z - s * g.wide * sin(g.turn)) < 0.9 + far));

// Fjellet bak lagunen. Hver blokk: x fra og til, z fra og til, hvor høy den er, og hvor fossen renner ut.
export const PEAKS = [[38, 50, 5, 12, 13], [46, 58, 3, 10.5, 19, 53], [56, 66, 1, 8.5, 25, 61.5], [64, 71, 3, 9.5, 17], [70, 81, 0, 8, 22, 76], [79, 86, 3, 10, 16], [84, 95, 1, 9, 27, 90], [93, 103, 4, 11, 19, 98], [101, 110, 5, 12, 13]];
// Sidene av det, så du ikke går inn i steinen fra klippene foran. Det er for bratt til å klatre i.
export const mountainside = () => PEAKS.flatMap(([x0, x1, z0, z1, top]) => [[x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]].map(([ax, az, bx, bz], i) => {
  const [dx, dz] = [[0, 0.6], [-0.6, 0], [0.6, 0]][i];
  return { ax: ax + dx, az: az + dz, bx: bx + dx, bz: bz + dz, lo: 4, hi: top, leaf: true };
}));
