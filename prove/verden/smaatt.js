// Små regnestykker som brukes mange steder. Ingen av dem vet noe om spillet.
export const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)); // en vinkel, mellom minus pi og pi
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); // langs bakken
export const between = (a, b) => a + Math.random() * (b - a);
export const within = ([a, b]) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
export const COMPASS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest

// Tilfeldige tall mellom 0 og 1 som blir de samme hver gang for samme n. De tre gir hver sin rekke. Byttes de om, flytter tingene på banene seg.
export const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
export const rollB = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
export const rollC = (n) => { const v = Math.sin(n * 78.233) * 43758.5453; return v - Math.floor(v); };

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Lar bildet slippe til mens noe stort bygges, når det har gått så mange millisekunder siden sist. Uten dette fryser bildet i brillene.
let paused = 0;
export async function breathe(most = 7) {
  if (performance.now() - paused < most) return;
  await new Promise((next) => setTimeout(next));
  paused = performance.now();
}
