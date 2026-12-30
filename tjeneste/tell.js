// Tellingen fra spillet, se verden/teller.js. For hver dag lagres summene, delt på briller og skjerm, og ingenting om hvem eller når på dagen.
import { dayOf } from '../verden/satser.js';
import { countable, KEYS, KINDSOF, LONG, MOST } from '../verden/tellinger.js';

const FULL = 20000; // så mange pakker om dagen for hvert slag. Mer enn det er søppel, og databasen har et tak på hvor mye som kan skrives gratis

// Legger pakken til i summene for dagen. Bare det som står i tellinger.js slipper inn. Svarer med statusen.
export async function tell(env, long, body, now) {
  if (long > LONG) return 413;
  const kept = KINDSOF.map((kind) => [kind, Object.entries(Object(body[kind])).slice(0, KEYS).filter(([key, n]) => countable(key) && Number.isInteger(n) && n > 0).map(([key, n]) => [key, Math.min(MOST, n)])]).filter(([, counts]) => counts.length);
  if (!kept.length) return 400;
  // Alle deler den samme grensen, så ingen må gjenkjennes for å stoppe en som sender søppel.
  if (!(await env.TELLING.limit({ key: 'alle' })).success) return 429;
  await env.DB.batch(kept.map(([kind, counts]) => env.DB.prepare(`INSERT INTO telling (dag, slag, summer) VALUES (?, ?, ?) ON CONFLICT (dag, slag) DO UPDATE SET pakker = pakker + 1, summer = (
    SELECT json_group_object(key, n) FROM (SELECT key, SUM(value) AS n FROM (
      SELECT key, value FROM json_each(telling.summer) UNION ALL SELECT key, value FROM json_each(excluded.summer)) GROUP BY key)) WHERE telling.pakker < ${FULL}`)
    .bind(dayOf(now), kind, JSON.stringify(Object.fromEntries(counts)))));
  return 200;
}

// Summene fra og med en dag til en annen, lagt sammen, og besøkene dag for dag. kind er vr eller skjerm, ellers begge.
export async function totals(env, from, to, kind) {
  const { results } = await env.DB.prepare('SELECT dag, slag, summer FROM telling WHERE dag >= ? AND dag < ? ORDER BY dag').bind(from, to).all();
  const [sum, visits] = [{}, new Map()];
  for (const { dag, slag, summer } of results) {
    if (KINDSOF.includes(kind) && slag !== kind) continue;
    const counts = JSON.parse(summer);
    for (const [key, n] of Object.entries(counts)) sum[key] = (sum[key] ?? 0) + n;
    visits.set(dag, (visits.get(dag) ?? 0) + (counts.besok ?? 0));
  }
  return { sum, visits };
}
