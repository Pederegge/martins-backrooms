// Det som følger kontoen fra de ene brillene til de andre: poengene i pungen, tingene, samleboka, rekordene, låsene, trehytta og hvor langt man er i historien.
// gather lager pakken som lagres på nettet, og merge slår den sammen med det som ligger på brillene. nett.js bestemmer når.
// Har begge brillene endret noe, vinner det man har mest av. Ingenting man har samlet, kan bli borte.
// Bokstavene til spillerne sendes aldri. Rundene til de andre på de samme brillene blir igjen her.
import { freshen } from './friskt.js';
import { playing } from './navn.js';
import { flush } from './oppgaver.js';
import { profile } from './samlet.js';
import { TESTING } from './tester.js';
import { joinList } from './toppliste.js';
import { goodOf } from './varer.js';

const T = TESTING ? '.test' : '';
const ME = '*';          // står i stedet for nøkkelen til spilleren i pakken

const object = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const list = (l) => (Array.isArray(l) ? l : []);
// Rekkefølgen på feltene har ikke noe å si. Uten dette kunne to briller lagret fram og tilbake uten at noe var nytt.
const plain = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))) : o));
export const alike = (a, b) => plain(a) === plain(b);

// Måtene to utgaver slås sammen på. here er brillene, there er nettet, og base er det begge hadde sist. Første gang er base undefined.
// Den utgaven som er endret siden sist, også når endringen er at det er borte. Er begge endret, gjelder den på disse brillene.
const last = (here, there, base) => (base === undefined ? here ?? there : alike(here ?? null, base ?? null) ? there : here);
const all = (here, there) => [...new Set([...list(there), ...list(here)])].sort();
const any = (here, there) => here === true || there === true;
const both = (here, there) => here === true && there === true;
const each = (pick) => (here, there) => {
  const out = { ...object(there) };
  for (const [k, v] of Object.entries(object(here))) out[k] = k in out ? pick(v, out[k], k) : v;
  return out;
};
const fields = (rules) => (here, there, base) => {
  const out = { ...object(there), ...object(here) };
  for (const [k, rule] of Object.entries(rules)) out[k] = rule(object(here)[k], object(there)[k], base === undefined ? undefined : object(base)[k]);
  return out;
};
const most = (a, b) => Math.max(Number(a) || 0, Number(b) || 0);
// En rekord. I disse to er tiden best når den er lav.
const QUICK = ['bossjakt13', 'bossjakt15', 'ettliv'];
const records = each((a, b, mode) => each((x, y, k) => (k === 'time' && QUICK.includes(mode) ? Math.min(x, y) : most(x, y)))(a, b));

// Pungen: det man har pluss det tingene kostet. Slik kan ingen få igjen poengene ved å handle på det ene stedet og logge inn på det andre.
const worth = (p) => (Number(p?.points) || 0) + list(p?.owned).reduce((n, id) => n + (goodOf(id)?.price ?? 0), 0);
function purse(here, there, base) {
  if (!here) return there;
  if (!there) return here;
  const owned = all(here.owned, there.owned);
  const total = base ? worth(there) + worth(here) - worth(base) : Math.max(worth(here), worth(there));
  return {
    ...there, ...Object.fromEntries(Object.keys(here).map((k) => [k, last(here[k], there[k], base === undefined ? undefined : base?.[k])])), owned, points: Math.max(0, Math.floor(total - worth({ owned }))),
    ...(base === undefined && !list(here.owned).length ? { worn: there.worn } : {}),
    done: all(here.done, there.done), places: all(here.places, there.places), nuggets: most(here.nuggets, there.nuggets),
  };
}

// Lagrene som flyttes, og hvordan. Det som ikke står her, blir på brillene.
const STORES = {
  [`chimps.poeng${T}`]: purse,
  [`chimps.samlebok${T}`]: fields({ noted: all, seen: all }),
  [`chimps.laaser${T}`]: fields({ open: all, all: any, counts: each(most), time: most }),
  [`chimps.bananer${T}`]: all,
  [`chimps.stoff${T}`]: last,
  [`chimps.base${T}`]: last,
  [`chimps.lagret${T}`]: last,
  [`chimps.lagret.annen${T}`]: last,
  [`chimps.hjemme${T}`]: any,
  [`chimps.gjengen${T}`]: last,
  [`chimps.dyr${T}`]: last,
  [`chimps.ny${T}`]: both,
  [`chimps.sisten${T}`]: last,
  [`chimps.sperret${T}`]: last,
  'chimps.admin': last,
  'chimps.stab': last,
  [`chimps.figur${T}`]: last,
  'chimps.nivaa': last,
  'chimps.innstillinger': last,
  'chimps.nuggets': all,
  'chimps.rekorder': records,
  'apeduction.gladiator': each(most),
};
const LISTS = 'chimps.toppliste';

// Pakker fra før navnebyttet har rekorden i Gladiator under det gamle navnet.
const renamed = (pack) => {
  const { 'martins-backrooms.gladiator': old, ...stores } = object(pack?.stores);
  return old === undefined ? pack : { ...pack, stores: { 'apeduction.gladiator': old, ...stores } };
};

const get = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? undefined; } catch { return undefined; } };
const put = (key, value) => { try { if (value === undefined) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* da huskes det bare på nettet */ } };

const mine = (rows) => list(rows).filter((r) => r && typeof r === 'object' && (!r.who || r.who === playing())).map(({ who, ...r }) => (who ? { ...r, who: ME } : r));

export function gather() {
  flush();
  const stores = {};
  for (const key of Object.keys(STORES)) { const v = get(key); if (v !== undefined) stores[key.replace(/\.test$/, '')] = v; }
  const lists = Object.fromEntries(Object.entries(object(get(LISTS))).map(([key, rows]) => [key, mine(rows)]).filter(([, rows]) => rows.length));
  return { v: 1, stores, lists, weeks: profile()?.weeks ?? {} };
}

// Legger pakken fra nettet inn på brillene. base er pakken begge hadde sist, eller ingenting når man nettopp har logget inn.
export function merge(there, base) {
  if (there?.v !== 1) return;
  there = renamed(there);
  base = renamed(base);
  flush();
  for (const [key, rule] of Object.entries(STORES)) {
    const name = key.replace(/\.test$/, '');
    const theirs = object(there.stores)[name];
    if (theirs === undefined && rule !== last) continue;
    put(key, rule(get(key), theirs, base ? object(base.stores)[name] ?? null : undefined));
  }
  for (const [key, rows] of Object.entries(object(there.lists))) joinList(key, list(rows).filter((r) => r && typeof r === 'object').map((r) => (r.who ? { ...r, who: playing() } : r)));
  const p = profile();
  if (p) p.weeks = each(most)(p.weeks, there.weeks);
  freshen();
}
