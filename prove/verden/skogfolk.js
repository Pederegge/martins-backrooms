// Apene ute i skogen: de som holder til ved tempelet og på de små stedene i skogrom.js. De leker, tuller og sover, og de merker at du kommer.
// Noen apes etter alt du gjør, noen jager hverandre, og ved tempelet danser hele gjengen når du er på toppen.
// Alle tegnes sammen, og bare de som er i nærheten. Landsbyen har sine egne, se landsby.js.
import { Throng, loadThrong } from './mylder.js';
import { GIANTS, NOOKS, PATHS, RUIN, STORY, ground, opening } from './villmark.js';
import { Ways } from './villvei.js';

const { sin, cos, PI, atan2, random, hypot, max, min } = Math;
const REACH = 18;             // lenger unna enn dette tegnes de ikke
const SIZES = { orang: 1.12, saki: 0.96, baby: 0.68 };
const [CRIES, HEARD] = [[1.6, 4], 11]; // så ofte sier en av dem noe, i sekunder, og så nær må den være
const TRICKS = [['hjul', 'klapp', 'dans'], ['haandstaa', 'rop', 'snurr'], ['bryst', 'snurr', 'klapp'], ['hopp', 'dans', 'vink']]; // det de viser deg når du kommer
export const ring = (x, z, r, up = null, many = 12) => Array.from({ length: many }, (_, i) => { const [a, b] = [x + r * sin((i / many) * 2 * PI), z + r * cos((i / many) * 2 * PI)]; return [a, up ?? ground.at(a, b), b]; });

const [LOG, CAP] = [0.4, 2.02]; // hvor høyt stokken og den store soppen er

const people = [];
const add = (kind, clip, at, face, more = {}) => people.push({ kind, clip, at, face, size: SIZES[kind], ...more });
const runs = (kind, clip, path, speed, more = {}) => people.push({ kind, clip, path, speed, size: SIZES[kind], ...more });

// Hvem som er på hvert slags sted. at(a, b) er a meter fram mot åpningen og b til siden. look er retningen ut mot stien.
const PLACES = {
  dam({ x, z, at, look, n }) {
    const y = ground.at(x, z) + 0.02;
    add(n % 2 ? 'saki' : 'orang', 'bade', [x - 0.35 * sin(look), y, z - 0.35 * cos(look)], look, { phase: 0.3 * n }); // karet flyter
    const p = at(1.1, -2.5);
    add('orang', 'fiske', p, atan2(x - p[0], z - p[2]), { greets: 3.5, stands: true });
    if (n % 2) add('baby', 'sjonglere', at(3.6, 0.9), look, { copies: true });
  },
  rot({ at, look, n }) {
    add('orang', 'henge', at(-0.35, -0.45, 2.75), look, { phase: 0.2 * n });
    add('saki', 'oppned', at(1.5, 0.5, 2.45), look, { phase: 0.4 });
    add('baby', 'spise', at(-1.6, 0.8), look, { tricks: TRICKS[n % 4], greets: 5 });
  },
  stokk({ x, z, axis, at, look, n }) {
    const y = ground.at(x, z) + 1.31;
    const p = (a) => (axis > 0.5 ? [x, y, z + a] : [x + a, y, z]);
    runs('saki', 'line', [p(-2.5), p(2.3)], 0.55, { start: 0.2 * n }); // går balansegang på stammen
    add('baby', 'sitte', at(2.6, -0.9), look, { copies: true });
  },
  steiner({ x, z }) {
    for (let i = 0; i < 4; i++) runs(['orang', 'saki', 'baby', 'saki'][i], 'konga', ring(x, z, 1.55), 0.7, { loop: true, start: i / 8, phase: 0.08 * i, chases: 1.7 });
  },
  leir({ x, z, look, n }) {
    const slant = look + (n % 2 ? 0.75 : -0.75);
    const out = (a, b, up) => { const [px, pz] = [x + sin(slant) * a - cos(slant) * b, z + cos(slant) * a + sin(slant) * b]; return [px, ground.at(px, pz) + up, pz]; };
    add(n % 2 ? 'saki' : 'orang', 'sove', out(1.45, 0.1, 0.02), slant, { greets: 3.4, tricks: ['rop', 'hopp', 'vink'] }); // har trillet ut av duken
    add('baby', 'balanse', out(2.3, -0.9, LOG), slant, { copies: n % 2 === 0, tricks: TRICKS[(n + 1) % 4], greets: 4.5 }); // oppå stokken
  },
  eng({ x, z, at, look, n }) {
    for (let i = 0; i < 2; i++) runs(i ? 'saki' : 'orang', 'lope', ring(x, z, 1.28), 1.5, { loop: true, start: i * 0.2, chases: 1.8 }); // leker sisten rundt stubben
    add(n % 2 ? 'baby' : 'saki', ['sprett', 'dans', 'snurr'][n % 3], at(2.1, 0, CAP), look, { tricks: TRICKS[n % 4], greets: 4 }); // oppå den store soppen
  },
};
for (const [n, [what, x, z, axis]] of NOOKS.entries()) {
  const [c, s] = opening(n);
  const at = (a, b, up = 0) => { const [px, pz] = [x + c * a - s * b, z + s * a + c * b]; return [px, (up > 1 ? ground.at(x, z) : ground.at(px, pz)) + up, pz]; };
  PLACES[what]({ x, z, axis, at, look: atan2(c, s), n });
}

// Ved tempelet: to trommer ved trappen, to later som de er farlige vakter, en rekke danser over hellene, og noen slår seg løs oppover trinnene.
{
  const { x: X, z: Z, base: Y } = RUIN;
  const front = Z - 15.6;
  for (const s of [-1, 1]) {
    add('orang', 'tromme', [X + s * 6.6, Y, front - 0.4], PI, { party: 'tromme', phase: s > 0 ? 0 : 0.5 });
    add('orang', 'bryst', [X + s * 2.1, Y, front - 1.3], PI, { tricks: ['bryst', 'bryst', 'snurr', 'klapp'], greets: 5, party: 'dans', stands: true });
  }
  for (let i = 0; i < 3; i++) runs(['saki', 'baby', 'saki'][i], 'konga', ring(X - 0.6, front - 3.6, 1.35, Y + 0.05), 0.7, { loop: true, start: i / 7, phase: 0.1 * i, chases: 1.6 });
  add('baby', 'haandstaa', [X - 5.2, Y + STORY, Z - 11.9], PI, { party: 'hopp' });
  add('saki', 'dans', [X + 6.2, Y + STORY, Z - 11.9], PI, { party: 'hjul' });
  add('saki', 'sjonglere', [X - 4.2, Y + STORY * 2, Z - 9.2], PI, { party: 'dans' });
  add('baby', 'sprett', [X + 4.4, Y + STORY * 3, Z - 6.7], PI, { party: 'hopp' });
  add('orang', 'sove', [X + 9.4, Y + STORY, Z - 6], PI / 2, { party: 'rop' });
}

// Der mange møtes, skal det være liv: leirplassen, stranden, brygga, soppskogen og dekkene i kjempetrærne. Noen er på vei mellom dem.
// Småstedene ute i skogen har de samme få som før, så det finnes steder der det er stille. Nye skal alltid sist, for navnene følger rekkefølgen, se bli-med.js.
{
  const by = (kind, clip, x, z, tx, tz, more = {}) => add(kind, clip, [x, ground.at(x, z) + (more.up ?? 0), z], atan2(tx - x, tz - z), more);
  // Langs en sti, litt til siden for midten, så du kan møte dem.
  const along = (n, side, from = 0) => PATHS[n].slice(from).flatMap(([x, z], i, all) => {
    const [a, b] = all[i + 1] ?? [];
    if (a === undefined) return [];
    const long = hypot(a - x, b - z);
    return Array.from({ length: Math.ceil(long / 2) }, (_, k) => { const t = (k * 2) / long; const [px, pz] = [x + (a - x) * t + (side * (b - z)) / long, z + (b - z) * t - (side * (a - x)) / long]; return [px, ground.at(px, pz), pz]; });
  });
  // Leirplassen
  by('orang', 'tromme', 69.6, 80.6, 76, 82);
  by('saki', 'dans', 71, 83.4, 76, 82, { copies: true });
  by('baby', 'hopp', 82.6, 80.8, 76, 82, { tricks: TRICKS[0], greets: 4 });
  by('saki', 'klapp', 80.8, 90.6, 78.6, 92, { greets: 4, tricks: TRICKS[3] }); // heier på dem som klatrer om kapp
  // Stranden og brygga
  by('orang', 'ball', 66, 57.4, 69, 60);
  by('saki', 'sjonglere', 70.6, 57.2, 70, 62, { copies: true });
  by('baby', 'haandstaa', 72.8, 58.6, 70, 62, { tricks: TRICKS[2], greets: 4.5 });
  by('orang', 'sove', 63, 58.4, 66, 62, { greets: 2.6, tricks: ['rop', 'hopp', 'vink'] });
  add('orang', 'fiske', [83.2, 0.5, 40.8], PI, { greets: 3.5 });
  add('baby', 'sitte', [79, 0.5, 40.8], PI, { copies: true });
  // Soppskogen
  by('saki', 'snurr', 112.6, 118.8, 108, 115, { tricks: TRICKS[1], greets: 5 });
  by('orang', 'klapp', 111.2, 120.4, 112.6, 118.8, { copies: true });
  by('baby', 'hjul', 121.4, 119.8, 118, 116, { greets: 4, tricks: TRICKS[2] });
  by('saki', 'spise', 117, 121.2, 114, 118, { greets: 4 });
  // Dekkene i kjempetrærne
  const deck = (n, kind, clip, a, b, more) => { const [x, z, h] = GIANTS[n]; add(kind, clip, [x + a, h, z + b], atan2(a, b), more); };
  deck(0, 'saki', 'vink', -2.8, 2.6, { copies: true });
  deck(1, 'baby', 'sjonglere', 2.6, -2.8, { copies: true });
  deck(2, 'orang', 'tromme', -2.7, -2.7);
  deck(2, 'saki', 'dans', 0.4, -3, { copies: true });
  deck(3, 'baby', 'haandstaa', -2.8, -2.6, { tricks: TRICKS[3], greets: 4 });
  deck(4, 'orang', 'sove', 2.8, -2.8, { greets: 2.8, tricks: ['rop', 'vink'] });
  deck(5, 'saki', 'bryst', 2.8, 2.6, { tricks: ['bryst', 'snurr', 'klapp'], greets: 5 });
  // De som er på vei et sted
  runs('orang', 'baere', along(1, 1.1), 0.75, { start: 0.3 });
  runs('saki', 'ga', along(4, 1.1, 2), 0.8, { start: 0.1 });
  runs('baby', 'ga', along(4, 1.1, 2), 0.8, { start: 0.125 });
  runs('orang', 'baere', along(3, -1.1), 0.75, { start: 0.5 });
  runs('saki', 'ga', along(0, 1.1), 0.8, { start: 0.6 });
}
export const FOREST = people;

// Det apene gjør når du er der. Brukes både her og i landsbyen.
export class Antics {
  constructor(game, throng) { Object.assign(this, { game, throng, wait: 2, high: game.head.y, still: 0, before: { x: game.head.x, z: game.head.z } }); }

  // Hva du holder på med akkurat nå, så de kan ape etter.
  watch(delta) {
    const { game, before } = this;
    const { head } = game;
    const up = (head.y - this.high) / max(delta, 0.001);
    const pace = hypot(head.x - before.x, head.z - before.z) / max(delta, 0.001);
    this.pace = (this.pace ?? 0) + (min(pace, 6) - (this.pace ?? 0)) * min(1, delta * 5);
    this.high = head.y;
    Object.assign(before, { x: head.x, z: head.z });
    this.leap = up > 1.6 && pace < 12 ? 0.9 : max(0, (this.leap ?? 0) - delta);
    if (this.leap) return 'hopp';
    if (game.inVR) {
      const { L, R } = game.hands();
      const [a, b] = [L?.position, R?.position];
      if (this.drums(delta, a, b)) return 'bryst';
      if (a?.y > head.y + 0.1 && b?.y > head.y + 0.1) return 'rop';
      if (a?.y > head.y + 0.05 || b?.y > head.y + 0.05) return 'vink';
      if (a && b && hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.16) return 'klapp';
    }
    return { wave: 'vink', five: 'vink', heart: 'vink', clap: 'klapp', chest: 'bryst', itch: 'dans', dab: 'dans' }[game.signs?.now?.id] ?? (this.pace > 0.8 ? 'dans' : null);
  }

  // Slår du deg på brystet med begge hender? Hånda må ut igjen mellom hvert slag.
  drums(delta, a, b) {
    const { head, forward } = this.game;
    this.beats = (this.beats ?? []).map((t) => ({ ...t, age: t.age + delta })).filter((t) => t.age < 1.4);
    for (const [k, h] of [a, b].entries()) {
      const far = h ? hypot(h.x - head.x - 0.1 * forward.x, h.y - head.y + 0.46, h.z - head.z - 0.1 * forward.z) : 9;
      if (far > 0.54) (this.out ??= [])[k] = true;
      else if (far < 0.42 && this.out?.[k]) { this.out[k] = false; this.beats.push({ k, age: 0 }); }
    }
    return this.pace < 1.2 && this.beats.length > 2 && this.beats.some((t) => t.k) && this.beats.some((t) => !t.k);
  }

  update(delta, party = false) {
    const { game, throng } = this;
    const { head } = game;
    const does = this.watch(delta);
    for (const p of throng.people) {
      if (p.legs) { // de som jager hverandre eller går på rekke, får det travelt når du kommer, alle på likt
        p.hub ??= [0, 2].map((k) => p.path.reduce((sum, at) => sum + at[k], 0) / p.path.length);
        p.hurry += ((p.chases && hypot(p.hub[0] - head.x, p.hub[1] - head.z) < 4.5 ? p.chases : 1) - p.hurry) * min(1, delta * 1.5);
        continue;
      }
      if (p.gap > REACH || p.busy) continue; // busy: den er med på noe med deg, se bli-med.js
      if (p.copies && p.gap < 5.5) {
        throng.watch(p, head, delta);
        if (does) { p.last = does; p.keeps = 0.8; } else p.keeps = (p.keeps ?? 0) - delta;
        throng.play(p, p.keeps > 0 ? p.last : 'vink');
      } else if (p.party) throng.play(p, party ? p.party : p.clip);
      else if (p.copies) { throng.play(p, throng.usual(p, delta)); throng.face(p, p.face, delta); }
    }
    this.chatter(delta);
  }

  // En av dem ler eller roper i ny og ne.
  chatter(delta) {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = CRIES[0] + (CRIES[1] - CRIES[0]) * random();
    const near = this.throng.people.filter((p) => p.gap < HEARD && p.doing !== 'sove');
    if (!near.length) return;
    const p = near[Math.floor(random() * near.length)];
    this.game.sound?.from(['sjimp-glad', 'sjimp-glad', 'sjimp-rop', 'sjimp-klynk2'][Math.floor(random() * 4)], [p.x, p.h + 0.7, p.z], { level: 0.26, rate: 0.95 + (p.size < 0.8 ? 0.35 : 0) + 0.3 * random(), reach: 4 });
  }
}

// Der apene står og går, skal det ikke vokse noe høyt. Uten list er det dem i skogen. wide er hvor bred planten er.
export const trodden = (x, z, wide, list = people) => list.some((p) => {
  const [far, way] = [0.34 + wide, p.path ?? [p.at]];
  return way.some(([ax, , az], i) => {
    const [bx, , bz] = way[i + 1] ?? (p.loop ? way[0] : way[i]);
    const [dx, dz] = [bx - ax, bz - az];
    const t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return hypot(ax + t * dx - x, az + t * dz - z) < far;
  });
});

export class ForestFolk {
  constructor({ game, bane, group }) {
    Object.assign(this, { game, bane });
    this.posts = people.filter((p) => p.stands).map(({ at: [x, h, z] }) => ({ x, z, r: 0.27, top: h + 1, low: h, post: true }));
    for (const t of this.posts) bane.plant(t);
    loadThrong().then((data) => {
      if (this.gone) return;
      this.throng = new Throng(data, people, game.figureLight, { near: 4.5, most: 2, reach: REACH, joined: { speck: 9, trifles: 20 } });
      this.antics = new Antics(game, this.throng);
      group.add(this.throng.group);
      game.cold = true;
    }).catch((error) => console.warn('apene i skogen', error)); // da er stedene der uten dem
  }

  update(delta, shown) {
    const { throng, game: { head, forward } } = this;
    if (!throng) return;
    throng.group.visible = shown;
    if (!shown) return;
    throng.mend(this.ways ??= new Ways(this.bane));
    throng.update(delta, head, forward);
    const on = hypot(head.x - RUIN.x, head.z - RUIN.z) < 4 && head.y > RUIN.base + STORY * 4; // du er på toppen av tempelet
    this.antics.update(delta, on);
  }

  leave() {
    this.gone = true;
    this.throng?.dispose();
    for (const t of this.posts) this.bane.plant(t, true);
  }
}
