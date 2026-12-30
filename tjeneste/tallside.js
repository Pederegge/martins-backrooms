// Siden med tallene fra spillet, bak det samme passordet som svarene.
import { locked, NAMES, shown, STYLE } from './svarside.js';
import { totals } from './tell.js';
import { dayOf } from '../verden/satser.js';
import { GAMES, GRADES, LOADS, PLAYED, SMALL, STEPS, STORY, WARES } from '../verden/tellinger.js';

const FEW = 5;       // er det færre besøk enn dette, vises bare antallet, for ellers kunne tallene handle om én du kjenner
const ENOUGH = 10;   // så mange må ha vært et sted før det nevnes øverst
const HERE = {
  ...NAMES, start: 'Begynte å spille', meny: 'Forsiden i spillet', apning: 'Åpningen i aperiket', topp: 'Toppen med vennene', film: 'Filmen i skipet', lobby: 'Lobbyen', ganger: 'De gule gangene', ruinbyen: 'Ruinbyen', storm: 'Stormen',
  flukt: 'Flukten', hjem: 'Hjemme igjen', butikk: 'Butikken', tennis: 'Tennis på TV-en', brawl: 'Slåsspillet på TV-en', frukt: 'Hungry Bo', klatre: 'Kiki Up', loype: 'Vine Dash', loype2: 'Sky Dash', mester: 'Mesterskapet i Coconut throw', romning: 'Escape',
};
const OTHER = ['lobby', 'butikk', 'ganger', 'jungel', 'krone', 'tretopp', 'klosser', 'lava', 'kjokken', 'takene', 'maane', 'meny', 'apning', 'topp', 'film'];
const MACHINES = { quest3: 'Quest 3', quest3s: 'Quest 3S', quest2: 'Quest 2', questpro: 'Quest Pro', quest: 'En annen Quest', mac: 'Mac', windows: 'Windows', mobil: 'Mobil', linux: 'Linux', annet: 'Annet' };
const LEVELS = { easy: 'Lett', medium: 'Middels', hard: 'Vanskelig', legend: 'Legende' };
const PERIODS = [[1, 'I dag'], [7, '7 dager'], [30, '30 dager'], [90, '90 dager'], [365, 'Alt']];
const KINDS = [['alle', 'Alle'], ['vr', 'Briller'], ['skjerm', 'Skjerm']];

const tidy = (n) => (n < 10 && n % 1 ? n.toFixed(1).replace('.', ',') : String(Math.round(n)));
const part = (n, of) => (of ? n / of : 0);
const share = (n, of) => `${Math.round(100 * part(n, of))} %`;
const bar = (n, of) => `<div class="bar"><i class="ok" style="flex:${n}"></i><i style="flex:${Math.max(0, of - n)}"></i></div>`;
const row = (name, n, of, says) => `<section><h3>${name}</h3>${bar(n, of)}<p>${says}</p></section>`;
const says = (...list) => list.filter(Boolean).join(', ');

function page({ sum, visits: days }, before, period, kind) {
  const n = (key) => sum[key] ?? 0;
  const was = (key) => before[key] ?? 0;
  const link = (d, k) => `?dager=${d}&amp;slag=${k}`;
  const tab = (name, to, on) => `<a href="${to}"${on ? ' aria-current="page"' : ''}>${name}</a>`;
  const visits = n('besok');
  const parts = [];
  if (visits < FEW) parts.push(`<p>${visits} besøk i denne perioden. Resten vises når det er minst ${FEW}, så tallene ikke handler om én du kjenner.</p>`);
  else {
    const fresh = n('ny-start');
    const compares = period < 365 && was('besok') >= FEW;
    const of = (list, get = n) => list.reduce((all, key) => all + get(key), 0);
    const crashes = (get) => of([...STORY, ...GAMES, ...OTHER].map((s) => `krasj-${s}`), get);
    const tile = (name, value, old) => `<div><dt>${name}</dt><dd>${value}</dd>${compares ? `<dt>før: ${old}</dt>` : ''}</div>`;
    parts.push(`<dl>${tile('Besøk', visits, was('besok'))}${tile('Nye spillere', fresh, was('ny-start'))}${tile('Spilte minst et kvarter', share(n('min-15'), visits), share(was('min-15'), was('besok')))}${tile('Krasj per 100 besøk', tidy(100 * part(crashes(n), visits)), tidy(100 * part(crashes(was), was('besok'))))}</dl>`);

    const at = (s) => {
      const came = n(`inn-${s}`);
      const halves = n(`jevn-${s}`) + n(`hakk-${s}`);
      return { s, name: HERE[s], came, minutes: part(halves / 2, came), died: part(n(`dod-${s}`), came), left: Math.max(0, n(`slutt-${s}`) - n(`igjen-${s}`)), stuck: n(`fast-${s}`), crash: n(`krasj-${s}`), rough: part(n(`hakk-${s}`), halves), halves, with: n(`sammen-${s}`), done: n(`ferdig-${s}`), more: n(`mer-${s}`), rounds: n(`runde-${s}`) };
    };
    const [story, games, other] = [STORY, GAMES, OTHER].map((list) => list.map(at).filter((r) => r.came));
    games.sort((a, b) => b.came - a.came);

    // Det som skiller seg mest ut, så man slipper å lete.
    const first = (list, by, least, words) => { const [top] = list.filter((r) => r.came >= ENOUGH && by(r) >= least).sort((a, b) => by(b) - by(a)); return top ? `<li>${words(top)}</li>` : ''; };
    const all = [...story, ...games, ...other];
    const stands = [
      first(games, (r) => r.came, 1, (r) => `<b>${r.name}</b> er mest valgt av modusene, ${r.came} ganger.`),
      first(games.filter((r) => r.done >= FEW), (r) => part(r.more, r.done), 0.2, (r) => `<b>${r.name}</b> er den flest vil spille igjen. ${share(r.more, r.done)} tok en runde til.`),
      first([...story, ...games], (r) => part(r.left, r.came), 0.1, (r) => `<b>${r.name}</b> er der flest slutter. ${share(r.left, r.came)} gikk ut av spillet der.`),
      first(all, (r) => part(r.crash, r.came), 0.02, (r) => `<b>${r.name}</b> krasjer oftest, ${share(r.crash, r.came)} av gangene.`),
      first(all.filter((r) => r.halves >= ENOUGH), (r) => r.rough, 0.2, (r) => `<b>${r.name}</b> hakker mest, ${Math.round(100 * r.rough)} % av tiden.`),
      first(all, (r) => part(r.stuck, r.came), 0.05, (r) => `<b>${r.name}</b> er der flest står fast.`),
    ].join('');
    if (stands) parts.push(`<h2>Verdt å se på</h2><ul>${stands}</ul>`);

    const wide = (r) => says(`${r.came} ganger`, r.halves && `${tidy(r.minutes)} minutter hver gang`, r.done && `${share(r.done, r.came)} spilte en runde ferdig`, r.more && `${share(r.more, r.done)} av dem tok en til`, r.with && `${share(r.with, r.came)} spilte med andre`,
      r.died >= 0.05 && `døde ${tidy(r.died)} ganger hver gang`, r.left && `${share(r.left, r.came)} sluttet der`, r.stuck && `${r.stuck} sto fast`, r.crash && `<b>${r.crash} krasj</b>`, r.rough > 0.05 && `hakket ${Math.round(100 * r.rough)} % av tiden`);
    const spots = (title, list) => { if (list.length) parts.push(`<h2>${title}</h2>${list.map((r) => row(r.name, r.came, Math.max(...list.map((o) => o.came)), wide(r))).join('')}`); };
    spots('Modusene, de mest valgte først', games);

    if (fresh) {
      let last = null;
      const steps = STEPS.map((s) => {
        const here = n(`ny-${s}`);
        const lost = last === null || s === 'lobby' ? 0 : last - here; // man kan hoppe over toppen, så lobbyen kan ha flere
        last = here;
        return row(HERE[s], here, fresh, says(here === 1 ? '1 spiller' : `${here} spillere`, share(here, fresh), lost > 0 && `${lost} falt fra`));
      }).join('');
      parts.push(`<h2>Hvor langt nye spillere kommer</h2>${steps}<p class="note">${n('kom-igjen')} nye spillere kom tilbake en annen dag. ${n('dag-1')} spilte dagen etter den første, og ${n('dag-7')} spilte en uke etter. ${n('ny-jungel')} nye har vært i den store jungelen.</p>`);
    }
    spots('Banene i historien', story);

    const wares = Object.entries(WARES).map(([id, name]) => ({ name, tried: n(`prov-${id}`), saves: n(`spar-${id}`), got: n(`fikk-${id}`) })).filter((w) => w.tried || w.saves || w.got).sort((a, b) => b.got - a.got || b.tried - a.tried);
    if (wares.length) parts.push(`<h2>Butikken, det flest har skaffet seg først</h2>${wares.map((w) => row(w.name, w.got, Math.max(...wares.map((o) => o.got)), says(`${w.got} skaffet seg den`, `${w.tried} så på den`, w.saves && `${w.saves} sparer til den`))).join('')}`);

    const small = SMALL.map((s) => ({ s, rounds: n(`runde-${s}`) })).filter((r) => r.rounds);
    if (small.length) parts.push(`<h2>Småspillene</h2>${small.map((r) => row(HERE[r.s], r.rounds, Math.max(...small.map((o) => o.rounds)), `${r.rounds} runder`)).join('')}`);
    spots('Andre steder', other);

    const spread = (title, list) => { const whole = of(list.map(([key]) => key)); if (whole) parts.push(`<h2>${title}</h2>${list.filter(([key]) => n(key)).map(([key, name]) => row(name, n(key), whole, share(n(key), whole))).join('')}`); };
    parts.push(`<h2>Hvor lenge de spiller på en dag</h2>${PLAYED.map((m) => row(`Minst ${m} minutter`, n(`min-${m}`), visits, share(n(`min-${m}`), visits))).join('')}`);
    spread('Hvor lang tid det tar før spillet er klart', [...LOADS.map((s, i) => [`last-${s}`, i ? `${LOADS[i - 1]} til ${s} sekunder` : `Under ${s} sekunder`]), ['last-mer', `Mer enn ${LOADS.at(-1)} sekunder`]]);
    spread('Vanskelighetsgraden', GRADES.map((g) => [`grad-${g}`, LEVELS[g]]));
    spread('Hva de spiller på', Object.entries(MACHINES).map(([m, name]) => [`maskin-${m}`, name]));
    const top = Math.max(...days.values(), 1);
    if (days.size > 1) parts.push(`<h2>Besøk hver dag</h2>${[...days].map(([day, v]) => row(new Date(day * 864e5).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', timeZone: 'UTC' }), v, top, `${v} besøk`)).join('')}`);
    parts.push(`<p class="note">Tallene er bare fra dem som har sagt ja, så de viser hva som er vanlig, ikke hvor mange som spiller til sammen. Hver nettleser gir ett besøk om dagen. ${share(n('kjent'), visits)} av besøkene er fra noen som har spilt en tidligere dag. «Sluttet der» er de som tok av brillene eller lukket spillet, og ikke fortsatte. Det hakket når mer enn 2 % av bildene manglet. Koden er åpen, så noen kan sende falske tall. Alt slettes etter ett år.</p>`);
  }
  return `<!DOCTYPE html><html lang="nb"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Tallene fra APEduction</title><style>${STYLE}
nav+nav{margin-top:8px}.bar{background:var(--line);gap:0}.ok{background:var(--ok)}section{padding:12px 0}
dl{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:24px 0}dt{color:var(--dim);font-size:14px}dd{margin:0;font-size:30px;font-weight:700}
</style><h1>Tallene fra APEduction</h1><nav>${PERIODS.map(([d, name]) => tab(name, link(d, kind), d === period)).join('')}</nav><nav>${KINDS.map(([k, name]) => tab(name, link(period, k), k === kind)).join('')}<a href="/svar">Hva de synes</a></nav>${parts.join('')}</html>`;
}

export async function numbers(env, request, now, calm) {
  const no = await locked(env, request, calm);
  if (no) return no;
  const { searchParams: asked } = new URL(request.url);
  const period = PERIODS.find(([d]) => d === Number(asked.get('dager')))?.[0] ?? 7;
  const kind = KINDS.find(([k]) => k === asked.get('slag'))?.[0] ?? 'alle';
  const from = dayOf(now) - period + 1;
  return shown(page(await totals(env, from, dayOf(now) + 1, kind), (await totals(env, from - period, from, kind)).sum, period, kind));
}
