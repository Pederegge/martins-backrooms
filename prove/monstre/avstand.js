// Holder monstrene fra hverandre, i hele spillet. De kan stå tett, men ikke inni hverandre.
// Hvor mye plass hver figur tar, er målt på figurene. Måleren ligger utenfor spillet, i verktoy/overlapp/.
// Den som slår, er på vei opp eller styres av en annen spiller, står. Da er det de andre som viker.

// Så langt ut fra midten kroppen går, ganget med størrelsen. Bein, vinger og klør som stikker langt ut, kan møtes litt.
const WIDE = {
  vanlig: 0.58, liten: 0.6, stor: 0.55, sag: 0.68, kriger: 0.68, kryper: 0.56, mutant: 0.5, sagmann: 0.66, vakt: 0.52, skjelett: 0.42, ildmaker: 0.56, bamse: 0.4, golem: 0.78,
  boddel: 0.55, mester: 0.62, edderkopp: 0.95, krabbe: 1.05, flaggermus: 1.0, bukk: 0.8, orm: 0.78, romvesen: 0.52,
};
const [PLAIN, WIDEST] = [0.58, 1.75];  // de som ikke står over, og så bred kan selv den største bli, i meter
const AIR = 1.1;                       // og så mye luft er det mellom to
const [SOFT, FIRM, FASTEST] = [0.8, 6, 4]; // farten de glir fra hverandre med: litt, mer jo tettere de står, og aldri fortere enn det siste
const TALL = 1.2;                      // er den ene så mye høyere oppe enn den andre, er de ikke i veien for hverandre
const ALOFT = 0.8;                     // så langt over eller under bakken er den i et hopp eller nede i sanden
const DEEP = 0.95;                     // så dypt i bakken synes den ikke ennå, og da kan den flyttes
const PATIENT = 0.8;                   // sekunder to som møtes i en gang, står og stanger før de klemmer seg forbi hverandre
const SQUEEZE = 0.5;                   // så lite plass tar de da
const FACE = 1.4;                      // ingen dyttes nærmere deg enn dette, i meter
const SIDES = [0, 1, -1, 1.6, -1.6];   // veiene den prøver når det står en vegg eller en søyle bak den, i radianer
const ROOMY = 0.9;                     // så mye ekstra luft er det mellom to når den ene kommer opp

export const wide = (kind) => Math.min(WIDEST, (WIDE[kind.figure ?? kind.moves?.[0] ?? kind.tricks?.[0]] ?? PLAIN) * kind.size);
export const between = (a, b) => AIR * (wide(a) + wide(b));
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const there = (m) => !(m.away > 0) && (m.tip ?? null) === null && m.hunter.state !== 'borte';
const aloft = (m) => Math.abs(m.attack?.lift ?? 0) > ALOFT;
// Hører den til hos en annen spiller, flyttes den bare der. placed settes av den som vet det, se verden/lekedyr.js.
const led = (m) => Boolean(m.twin) || (m.placed ?? Object.hasOwn(m.hunter, 'update'));
// Går den rett mot den andre?
const towards = ({ hunter }, o) => hunter.speed > 0.3 && Math.sin(hunter.turn) * (o.hunter.x - hunter.x) + Math.cos(hunter.turn) * (o.hunter.z - hunter.z) > 0.5 * gap(hunter, o.hunter);
const stands = (m) => led(m) || Boolean(m.entry) || m.sunk > 0 || m.frozen || Boolean(m.attack) || m.hunter.held;

// De som er oppe eller på vei opp, uten den ene.
export const others = (monsters, one) => monsters.filter((m) => m !== one && there(m) && (m.root?.visible ?? true));

// Hvor mye luft det er fra (x, z) til den nærmeste. Under 0 er de inni hverandre.
export const air = (at, kind, list) => list.reduce((least, m) => Math.min(least, gap(at, m.hunter) - between(kind, m.kind)), Infinity);

// Det nærmeste stedet med plass. fits sier om det går an å stå der. Er det fullt, blir det der det er mest luft.
export function clearSpot(at, kind, list, fits, far = 5) {
  let best = null, most = -Infinity;
  for (let r = 0; r <= far; r += 0.6) {
    const many = r ? 10 : 1;
    for (let i = 0; i < many; i++) {
      const a = (i / many) * 2 * Math.PI + r;
      const to = { x: at.x + r * Math.sin(a), z: at.z + r * Math.cos(a) };
      const free = air(to, kind, list);
      if (free <= most || (r && !fits(to))) continue;
      if (free >= ROOMY) return to;
      [best, most] = [to, free];
    }
    if (most >= 0 && r > 2.4) break; // nær nok, og det er plass
  }
  return best ?? at;
}

// Kan den stå der, og gå rett dit fra stedet den skulle kommet opp?
export const reaches = (hunter, from) => (to) => {
  const { x, z } = hunter;
  Object.assign(hunter, { x: from.x, z: from.z });
  const free = hunter.clear(to.x, to.z);
  Object.assign(hunter, { x, z });
  return free;
};

// Flytter den litt, og rundt det som står i veien.
function slide(m, dx, dz, go, player) {
  const { hunter } = m;
  for (const a of SIDES) {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const at = { x: hunter.x + (dx * c - dz * s) * go, z: hunter.z + (dx * s + dz * c) * go };
    if (player) { const near = gap(at, player); if (near < FACE && near < gap(hunter, player)) continue; }
    if (!hunter.clear(at.x, at.z)) continue;
    Object.assign(hunter, at);
    return;
  }
}

// Hvor lett den lar seg dytte. De små viker for de store, og den som er nærmest deg, står støest, så køen dytter den ikke inn i deg.
function yields(m, other, player) {
  const front = player && m.hunter.state === 'jager' && gap(m.hunter, player) < gap(other.hunter, player);
  return (front ? 0.2 : 1) * (m.hunter.stun > 0 ? 0.3 : 1) / m.kind.size ** 2;
}

// Alle sammen, hver gang bildet tegnes. player er deg, og hver av dem er { hunter, kind }.
export function keepApart(delta, monsters, player = null) {
  const up = monsters.filter((m) => there(m) && (m.root?.visible ?? true) && !aloft(m));
  for (const m of up) m.met = false;
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const [a, b] = [up[i], up[j]];
    const [p, q] = [a.hunter, b.hunter];
    let [dx, dz] = [p.x - q.x, p.z - q.z];
    let off = Math.hypot(dx, dz);
    let room = between(a.kind, b.kind);
    if (off >= room || Math.abs((p.y ?? 0) - (q.y ?? 0)) > TALL) continue;
    // Den som ikke har kommet opp ennå, kommer opp et annet sted.
    const deep = [b, a].find((m) => m.sunk > DEEP && !led(m) && !m.entry);
    if (deep) {
      const to = clearSpot(deep.hunter, deep.kind, up.filter((m) => m !== deep), reaches(deep.hunter, deep.hunter));
      Object.assign(deep.hunter, to);
      if (deep.hunter.lair) deep.hunter.lair = { ...to };
      continue;
    }
    if (a.sunk > DEEP || b.sunk > DEEP) continue;
    // Er de ikke etter deg begge to, kan de møtes i en gang. Er det for trangt der, klemmer de seg forbi.
    const same = p.state === 'jager' && q.state === 'jager';
    if (!same) {
      a.met = b.met = true;
      if (Math.max(a.jam ?? 0, b.jam ?? 0) > PATIENT) room *= SQUEEZE;
      if (off >= room) continue;
    }
    const [fixedA, fixedB] = [stands(a), stands(b)];
    if (fixedA && fixedB) continue;
    if (off < 0.02) { dx = Math.sin(i * 2.4 + j); dz = Math.cos(i * 2.4 + j); off = 1; }
    if (p.bane?.wallsBetween?.(p.x, p.z, q.x, q.z)) continue;
    [dx, dz] = [dx / off, dz / off];
    const deepIn = room - Math.min(off, room);
    const go = Math.min(deepIn, Math.min(FASTEST, SOFT + FIRM * deepIn) * delta);
    const [ya, yb] = [fixedA ? 0 : yields(a, b, player), fixedB ? 0 : yields(b, a, player)];
    const part = ya / (ya + yb);
    // Går den ene rett på den andre, viker begge samme vei rundt.
    const [sx, sz] = towards(a, b) || towards(b, a) ? [dz * 0.8, -dx * 0.8] : [0, 0];
    if (part > 0) slide(a, dx + sx, dz + sz, go * part, player);
    if (part < 1) slide(b, -dx - sx, -dz - sz, go * (1 - part), player);
  }
  // Hvor lenge den har stått og stanget mot noen uten å komme videre.
  for (const m of up) {
    const { hunter } = m;
    const was = (m.been ??= { x: hunter.x, z: hunter.z });
    const stuck = m.met && hunter.speed > 0.3 && gap(was, hunter) < 0.35 * hunter.speed * delta;
    m.jam = Math.max(0, Math.min(2.5, (m.jam ?? 0) + (stuck ? delta : m.met ? 0 : -delta)));
    Object.assign(was, { x: hunter.x, z: hunter.z });
  }
}
