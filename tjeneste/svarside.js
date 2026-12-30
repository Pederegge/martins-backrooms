// Siden der Peder leser hva spillerne synes og hva som er galt i spillet, bak et passord. Den er av til hemmeligheten TALL er satt.
import { same } from './bevis.js';
import { dayOf } from '../verden/satser.js';
import { FAULT, OPINIONS, REASONS, WISHES } from '../verden/feilord.js';

export const NAMES = {
  historien: 'Hele historien', 'front-page': 'Forsiden', 'own-room': 'Et eget rom', 'martins-kart': 'Lobbyen og starten', havet: 'Havet', bum: 'De skeive husene', ruinbyen: 'Ruinbyen og stormen', oya: 'Øya',
  kopiene: 'Kopiene', arena: 'Arenaen', romskip: 'Romskipet', jungel: 'Den store jungelen', krone: 'Over tretoppene', tretopp: 'Hemmelig: tretoppene', klosser: 'Hemmelig: klossene', lava: 'Hemmelig: lavaen',
  kjokken: 'Hemmelig: kjøkkenet', takene: 'Hemmelig: takene', maane: 'Hemmelig: månen', gladiator: 'Gladiator', duell: 'Gun Ape PvP', overlev: 'Build to survive', kokos: 'Coconut throw', ting: 'Be a statue',
  monsteret: 'Be the monster', uendelig: 'Endless halls', bossjakt: 'Boss rush', sandbox: 'Sandbox', gjemsel: 'Hide and seek',
};
const SAID = {
  elsker: 'Elsker det', greit: 'Greit', kjedelig: 'Ikke gøy',
  vanskelig: 'For vanskelig', lett: 'For lett', uklart: 'Skjønte ikke hva man skulle', rotete: 'For mye på en gang', skummelt: 'For skummelt', kort: 'For kort',
  bilde: 'Bildet stopper', fast: 'Står fast', lyd: 'Lyden er feil', rart: 'Noe ser rart ut', kvalm: 'Svimmel eller kvalm', annet: 'Noe annet', [FAULT]: 'Spillet merket det selv',
};
const WHY = ['Stygge ord', 'Mobbing', 'Spurte om private ting', 'Voksenprat', 'Noe annet']; // i samme rekkefølge som WHY i verden/romtavle.js
const PERIODS = [[1, 'I dag'], [7, '7 dager'], [30, '30 dager'], [90, 'Alt']];
const MOST = 60; // så mange feil vises

// Utseendet til denne siden og siden med tallene, tallside.js.
export const STYLE = `
:root{color-scheme:light dark;--ink:#1c1a16;--dim:#6b655a;--line:#ddd6c8;--back:#faf7f0;--good:#2f8f5b;--ok:#d9a22b;--bad:#c4473a}
@media(prefers-color-scheme:dark){:root{--ink:#efe9dc;--dim:#a49c8d;--line:#3a362e;--back:#171510;--good:#4fb87c;--ok:#e3b341;--bad:#e8705f}}
body{margin:0 auto;padding:24px 16px 64px;max-width:680px;background:var(--back);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
h1{font-size:26px;margin:0 0 12px}h2{font-size:20px;margin:36px 0 8px}h3{font-size:17px;margin:0 0 8px}p{margin:6px 0}.note{color:var(--dim)}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a{padding:10px 14px;border:1px solid var(--line);border-radius:8px;color:inherit;text-decoration:none}nav a[aria-current]{background:var(--ink);color:var(--back)}
section{padding:16px 0;border-bottom:1px solid var(--line)}.bar{display:flex;gap:2px;height:14px;border-radius:4px;overflow:hidden}.elsker{background:var(--good)}.greit{background:var(--ok)}.kjedelig{background:var(--bad)}
ul{list-style:none;margin:0;padding:0}li{padding:12px 0;border-bottom:1px solid var(--line)}code{font-size:13px;color:var(--dim);overflow-wrap:anywhere}
`;

const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nameOf = (place) => NAMES[place] ?? safe(place);
const dated = (day) => new Date(day * 864e5).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const times = (n) => (n === 1 ? '1 gang' : `${n} ganger`);

function page({ said, faults, told }, period) {
  const places = new Map();
  for (const { sted, hva, n } of said) places.set(sted, { ...places.get(sted), [hva]: n });
  const sum = (row, list) => Object.keys(list).reduce((n, what) => n + (row[what] ?? 0), 0);
  const rows = [...places].map(([place, row]) => ({ place, row, votes: sum(row, OPINIONS), all: sum(row, OPINIONS) + sum(row, WISHES) + sum(row, REASONS) })).sort((a, b) => b.all - a.all);
  const cards = rows.map(({ place, row, votes }) => {
    const part = (what) => (row[what] ? `<i class="${what}" style="flex:${row[what]}"></i>` : '');
    const list = (from) => Object.keys(from).filter((what) => row[what]).sort((a, b) => row[b] - row[a]).map((what) => `${SAID[what]}: ${row[what]}`).join(', ');
    const [wishes, wrong] = [list(WISHES), list(REASONS)];
    return `<section><h3>${nameOf(place)}</h3>${votes ? `<div class="bar">${Object.keys(OPINIONS).map(part).join('')}</div><p>${Object.keys(OPINIONS).map((what) => `${SAID[what]}: ${row[what] ?? 0}`).join(', ')}</p>` : ''}${wishes ? `<p><b>Vil ha endret.</b> ${wishes}</p>` : ''}${wrong ? `<p><b>Noe var galt.</b> ${wrong}</p>` : ''}</section>`;
  }).join('');
  const list = faults.map((f) => `<li><b>${nameOf(f.sted)}</b>, ${times(f.n)}, sist ${dated(f.sist)}, ${safe(f.maskin)}${f.vr ? ' i VR' : ''}<br>${SAID[f.hva] ?? safe(f.hva)}<br><code>${safe(f.tekst)}</code></li>`).join('');
  const about = told.map((t) => `<li>${dated(t.dag)}: ${WHY[t.grunn] ?? 'Ukjent grunn'}, ${times(t.n)}</li>`).join('');
  const tabs = PERIODS.map(([d, name]) => `<a href="?dager=${d}"${d === period ? ' aria-current="page"' : ''}>${name}</a>`).join('');
  return `<!DOCTYPE html><html lang="nb"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Svar fra spillerne</title><style>${STYLE}</style><h1>Svar fra spillerne</h1><nav>${tabs}<a href="/tall">Tallene</a></nav>
<h2>Hva de synes</h2>${cards || '<p class="note">Ingen svar i denne perioden.</p>'}
<h2>Meldinger om andre spillere</h2>${about ? `<ul>${about}</ul>` : '<p class="note">Ingen meldinger i denne perioden.</p>'}
<h2>Feil i spillet</h2>${list ? `<ul>${list}</ul>` : '<p class="note">Ingen feil med teknisk beskjed i denne perioden.</p>'}
<p class="note">Den samme spilleren kan svare flere ganger. Alt slettes etter 90 dager.</p></html>`;
}

async function read(env, from) {
  const [said, faults, told] = await env.DB.batch([
    env.DB.prepare('SELECT sted, hva, SUM(antall) AS n FROM feil WHERE dag >= ? AND hva <> ? GROUP BY sted, hva').bind(from, FAULT),
    env.DB.prepare(`SELECT sted, maskin, vr, hva, tekst, SUM(antall) AS n, MAX(dag) AS sist FROM feil WHERE dag >= ? AND tekst <> '' GROUP BY sted, maskin, vr, hva, tekst ORDER BY n DESC, sist DESC LIMIT ${MOST}`).bind(from),
    env.DB.prepare('SELECT tid / 86400000 AS dag, grunn, COUNT(*) AS n FROM melding WHERE tid >= ? GROUP BY 1, 2 ORDER BY 1 DESC, n DESC').bind(from * 864e5),
  ]);
  return { said: said.results, faults: faults.results, told: told.results };
}

const secure = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" };
export const shown = (html) => new Response(html, { headers: { ...secure, 'Content-Type': 'text/html; charset=utf-8' } });

// Svarer med avslaget når passordet mangler eller er feil, ellers null. calm stopper den som gjetter på det.
export async function locked(env, request, calm) {
  if (!env.TALL) return new Response('Finnes ikke', { status: 404 });
  let given = '';
  try { given = atob(/^Basic (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? ''); } catch { /* ikke noe passord */ }
  const word = given.slice(given.indexOf(':') + 1);
  if (word) await calm(env, request); // høyst ti forsøk i minuttet, også når det er riktig, så ingen kan gjette fritt
  if (word && same(word, env.TALL)) return null;
  return new Response('Skriv passordet.', { status: 401, headers: { ...secure, 'Content-Type': 'text/plain; charset=utf-8', 'WWW-Authenticate': 'Basic realm="Svar fra spillerne", charset="UTF-8"' } });
}

export async function answers(env, request, now, calm) {
  const no = await locked(env, request, calm);
  if (no) return no;
  const asked = Number(new URL(request.url).searchParams.get('dager'));
  const period = PERIODS.some(([d]) => d === asked) ? asked : 7;
  return shown(page(await read(env, dayOf(now) - period + 1), period));
}
