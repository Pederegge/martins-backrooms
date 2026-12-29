// Meldingene om feil fra spillet og hva spillerne synes, se verden/varsel.js. Like meldinger samme dag blir én rad med et antall. Ingenting om hvem eller når på dagen.
import { checked } from '../verden/feilord.js';
import { dayOf } from '../verden/satser.js';

const ROWS = 500; // så mange ulike om dagen. Mer enn det er søppel

// Svarer med statusen.
export async function fault(env, body, now) {
  const m = checked(body);
  if (!m) return 400;
  // Alle deler den samme grensen, så ingen må gjenkjennes for å stoppe en som sender søppel.
  if (!(await env.FEIL.limit({ key: 'alle' })).success) return 429;
  const day = dayOf(now);
  const row = [day, m.version, m.place, m.machine, m.vr ? 1 : 0, m.what, m.text];
  const known = await env.DB.prepare('UPDATE feil SET antall = antall + 1 WHERE dag = ? AND utgave = ? AND sted = ? AND maskin = ? AND vr = ? AND hva = ? AND tekst = ? RETURNING antall').bind(...row).first();
  if (!known) await env.DB.prepare(`INSERT INTO feil (dag, utgave, sted, maskin, vr, hva, tekst, antall) SELECT ?, ?, ?, ?, ?, ?, ?, 1 WHERE (SELECT COUNT(*) FROM feil WHERE dag = ?) < ${ROWS}
    ON CONFLICT DO UPDATE SET antall = antall + 1`).bind(...row, day).run();
  return 200;
}
