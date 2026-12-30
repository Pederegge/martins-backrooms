// Godkjenningene på ett sted, og tellingen som bare begynner etter et ja. Tellingen slås på her, også når den er av i spillet, og tallene går til en liksomtjeneste på maskinen.
//   node sperre/telling.cjs [mappe til bilder]
const http = require('http'), fs = require('fs'), path = require('path');
const { open } = require('./lib.cjs');
const dir = process.argv[2]; if (dir) fs.mkdirSync(dir, { recursive: true });
const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
const bad = [];
const need = (ok, what) => { if (!ok) { bad.push(what); console.log('MANGLER', what); } };

(async () => {
  let sent = [], status = 200;
  const service = http.createServer((q, r) => {
    let text = '';
    q.on('data', (d) => { text += d; }).on('end', () => {
      if (q.method === 'POST' && q.url === '/tell' && status === 200) sent.push(JSON.parse(text));
      r.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }).end('{"ok":true}');
    });
  });
  await new Promise((go) => { service.listen(0, go); });
  const on = `globalThis.APE_TELL = true; globalThis.APE_SERVER = 'http://localhost:${service.address().port}';`;
  const sum = () => { const all = { vr: {}, skjerm: {} }; for (const p of sent) for (const [k, c] of Object.entries(p)) for (const [key, n] of Object.entries(c)) all[k][key] = (all[k][key] ?? 0) + n; return all; };
  const kept = (s, key = 'chimps.teller') => s.ev((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key);
  const answer = (s, where) => s.ev((where) => { const [, a, b] = document.querySelector(where).textContent.match(/answer to (\d+) × (\d+)/).map(Number); return String(a * b); }, where);
  const picture = async (s, name) => { if (dir) await s.page.screenshot({ path: path.join(dir, `${name}.png`) }); };
  const inside = async (s, name) => { if (dir) await s.shot(path.join(dir, `${name}.png`)); };
  const running = (s) => s.page.waitForFunction(() => T.game.running && T.game.quest, null, { timeout: 90000 });

  try {
    // Av: forsiden er som før, og ingenting er lagret
    let s = await open({ quiet: true, prepare: 'globalThis.APE_TELL = false;', health: true });
    need(await s.ev(() => document.querySelector('#helps').hidden && document.querySelector('#choices').hidden), 'valget vises selv om tellingen er av');
    await s.page.click('#play'); await running(s);
    need(await s.ev(() => !document.querySelector('#health') && !T.game.counter && !localStorage.getItem('chimps.teller')), 'noe er annerledes selv om tellingen er av');
    await s.close();

    // Lista med varer er den samme som i butikken
    s = await open({ quiet: true, health: true, prepare: on, w: 1100, h: 900, scale: dir ? 2 : 1 });
    need(await s.ev(async () => { const [a, b] = await Promise.all(['tellinger.js', 'varer.js'].map((f) => import(new URL(f, location.href).href))); return JSON.stringify(Object.entries(a.WARES)) === JSON.stringify(b.GOODS.filter((g) => g.price).map((g) => [g.id, g.name])); }), 'WARES i tellinger.js er ikke lik GOODS i varer.js');
    // Ny spiller på skjerm: alt på én side, to like knapper, og feil svar er ikke et ja
    await s.page.click('#play');
    await picture(s, 'spor');
    const same = await s.ev(() => { const [a, b] = [...document.querySelectorAll('#health .both button')].map((e) => ({ w: e.offsetWidth, h: e.offsetHeight, c: getComputedStyle(e).backgroundColor })); return JSON.stringify(a) === JSON.stringify(b); });
    need(same, 'knappene for ja og nei er ikke like');
    need(await s.ev(() => document.querySelectorAll('#health details:not([open])').length === 4), 'rullgardinene mangler');
    for (const d of await s.page.$$('#health summary')) await d.click();
    if (dir) { await s.ev(() => { document.querySelector('#health').style.maxHeight = 'none'; }); await s.page.setViewportSize({ width: 760, height: 1750 }); await picture(s, 'apnet'); await s.page.setViewportSize({ width: 1100, height: 900 }); await s.ev(() => { document.querySelector('#health').style.maxHeight = ''; }); }
    await s.page.click('#health button >> text=Play and help');
    const right = await answer(s, '#health');
    await picture(s, 'voksen');
    await s.ev((right) => [...document.querySelectorAll('#health .sum button')].find((b) => b.textContent !== right).click(), right);
    need(/Not quite/.test(await s.page.textContent('#health')) && !(await s.ev(() => localStorage.getItem('chimps.hjelp'))), 'feil svar ble tatt for et ja');
    await s.page.click(`#health .sum button >> text="${await answer(s, '#health')}"`);
    await running(s);
    need(await s.ev(() => localStorage.getItem('chimps.hjelp') === 'ja1' && localStorage.getItem('chimps.helse') && Boolean(T.game.counter)), 'jaet ble ikke husket');
    // Bare bilder av siden er tatt til nå. Så spilles det
    await s.run(20, { until: 'game.starts?.open' });
    need(await s.ev(() => T.game.starts?.constructor.name === 'StartMenu'), 'helsevarselet kom en gang til');
    await s.run(65, { dt: 1 / 60 }); // det første halve minuttet begynte mens klokka gikk grovere
    await s.ev(() => { T.game.setAsleep(true); }); await wait(300);
    let all = sum().skjerm;
    need(all.besok === 1 && all['ny-start'] === 1 && all['inn-meny'] === 1 && all['slutt-meny'] === 1 && all['jevn-meny'] >= 1 && !all.kjent, `den første turen er ikke talt riktig: ${JSON.stringify(all)}`);
    need(Object.keys(all).some((k) => k.startsWith('last-')) && Object.keys(all).some((k) => k.startsWith('maskin-')), 'lastetid og maskin mangler');
    await s.ev(() => { T.game.setAsleep(false); }); await s.run(1); await s.ev(() => { T.game.counter.send(true); }); await wait(300);
    need(sum().skjerm['igjen-meny'] === 1, 'den som fortsetter, telles som en som sluttet');
    // En modus, runder, butikken og I'M STUCK
    await s.ev(async () => { const bane = await (await import(new URL('bane.js', location.href).href)).loadMap('gladiator'); T.game.close(); await T.side.enter(bane); }); await running(s);
    await s.run(3);
    await s.ev(async () => { const load = (f) => import(new URL(f, location.href).href); const [o, h] = await Promise.all(['oppgaver.js', 'hendt.js'].map(load)); for (let i = 0; i < 3; i++) o.round('gladiator', { wave: 2 }); o.round('tennis', { wins: 1 }); o.saveFor('gull'); h.happened('prov', 'gull'); h.happened('prov', 'hemmelig'); T.game.menu.free(); T.game.counter.died(); T.game.counter.send(true); }); await wait(300);
    all = sum().skjerm;
    need(all['inn-gladiator'] === 1 && all['runde-gladiator'] === 3 && all['ferdig-gladiator'] === 1 && all['mer-gladiator'] === 1 && all['runde-tennis'] === 1 && all['spar-gull'] === 1 && all['prov-gull'] === 1 && all['fast-gladiator'] === 1 && all['dod-gladiator'] === 1, `modusen eller butikken er ikke talt: ${JSON.stringify(all)}`);
    need(!/hemmelig/.test(JSON.stringify(sent)), 'noe som ikke står på lista, ble sendt');
    need(sent.every((p) => Object.keys(p).every((k) => ['vr', 'skjerm'].includes(k)) && Object.values(p).every((c) => Object.values(c).every(Number.isInteger))), 'pakken har noe annet i seg enn tall');
    // Tjenesten er nede: tallene venter, og kommer med senere
    status = 500; const before = sent.length;
    await s.ev(() => { T.game.counter.died(); T.game.counter.send(true); }); await wait(300);
    need((await kept(s)).out.skjerm['dod-gladiator'] === 1 && sent.length === before, 'tallene ble borte da tjenesten var nede');
    status = 200;
    // Spillet stopper av seg selv: siden blir borte uten at noen lukket den
    const left = await kept(s);
    need(left.alive?.spot === 'gladiator', 'stedet spilleren er på, er ikke husket');
    await s.close();
    sent = [];
    s = await open({ quiet: true, prepare: `${on} if (!localStorage.getItem('chimps.hjelp.')) localStorage.setItem('chimps.teller', ${JSON.stringify(JSON.stringify({ ...left, first: left.first - 7, last: left.last - 7 }))}); localStorage.setItem('chimps.hjelp.', '1'); localStorage.setItem('chimps.hjelp', 'ja1');` });
    await s.page.click('#play'); await running(s); await s.run(20, { until: 'game.starts?.open' }); await s.run(1);
    need(await s.ev(() => !document.querySelector('#health')), 'det ble spurt på nytt');
    await s.ev(() => { T.game.counter.send(true); }); await wait(300);
    all = sum().skjerm;
    need(all['krasj-gladiator'] === 1 && all.kjent === 1 && all['kom-igjen'] === 1 && all['dag-7'] === 1 && !all['ny-start'] && all['dod-gladiator'] === 1, `krasjet eller den som kom tilbake, er ikke talt: ${JSON.stringify(all)}`);
    // Av igjen i innstillingene: alt slettes, og ingenting mer sendes
    await s.ev(() => { T.game.starts.press('SETTINGS'); }); await inside(s, 'innstillinger');
    await s.ev(() => { T.game.starts.press('HELP THE GAME'); }); await inside(s, 'hjelp');
    await s.ev(() => { T.game.starts.press('WHAT DO WE COUNT?'); }); await inside(s, 'telles');
    await s.ev(() => { T.game.starts.press('BACK'); T.game.starts.press('TURN IT OFF'); });
    const calm = sent.length; await s.run(3); await s.ev(() => { T.game.setAsleep(true); }); await wait(300);
    need(await s.ev(() => !T.game.counter && !localStorage.getItem('chimps.teller') && localStorage.getItem('chimps.hjelp') === 'nei1') && sent.length === calm, 'det telles etter et nei');
    need(!s.errors.length, `feil i konsollen: ${s.errors.join(' | ').slice(0, 300)}`);
    await s.close();

    // På forsiden: på med gangestykket, av med ett trykk. En nettleser som ber om å slippe, blir ikke spurt
    s = await open({ quiet: true, prepare: on, w: 1100, h: 1000, scale: dir ? 2 : 1 });
    await s.page.click('#helps'); await s.ev(() => document.querySelector('#choices').scrollIntoView()); await picture(s, 'forsiden');
    await s.page.click('#helpspanel button >> text=Turn on');
    await s.page.click(`#helpspanel .sum button >> text="${await answer(s, '#helpspanel')}"`);
    need(/on$/.test(await s.page.textContent('#helps')) && await s.ev(() => Boolean(T.game.counter)), 'kan ikke slås på fra forsiden');
    await s.page.click('#helps'); await s.page.click('#helpspanel button >> text=Turn off');
    need(/off$/.test(await s.page.textContent('#helps')) && await s.ev(() => !T.game.counter), 'kan ikke slås av fra forsiden');
    await s.close();
    s = await open({ quiet: true, health: true, prepare: `${on} Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }); localStorage.setItem('chimps.hjelp', 'ja1');` });
    need(await s.ev(() => document.querySelector('#helps').hidden && !T.game.counter), 'den som har bedt om å slippe, telles');
    await s.close();

    // I briller, slik appen starter: tavla inne i spillet spør, og avtrekkeren må peke på et svar
    sent = [];
    s = await open({ quiet: true, health: true, vr: true, prepare: on, w: 1200, h: 1200 });
    s.ev(() => { T.side.enter(T.side.map); }); await s.ev(() => { T.vr.move({ L: [-3, 0.2, 1], R: [3, 0.2, 1] }); }); await running(s); await s.run(2); // hendene peker forbi tavla
    const menu = () => s.ev(() => ({ page: T.game.starts?.page, names: T.game.starts?.list.map((l) => l.name), at: T.game.starts?.at }));
    need((await menu()).names?.[0] === 'PLAY AND HELP' && (await menu()).at === -1, `tavla spør ikke: ${JSON.stringify(await menu())}`);
    await inside(s, 'tavle');
    await s.ev(() => T.vr.press('R', 'trigger', 1)); await s.run(0.2); await s.ev(() => T.vr.press('R', 'trigger', 0)); await s.run(0.2);
    need(!(await s.ev(() => localStorage.getItem('chimps.hjelp'))) && (await menu()).page === 'root', 'et trykk ut i lufta ble tatt for et svar');
    for (const [name, file] of [['HEALTH', 'tavle-helse'], ['THE RULES', 'tavle-regler'], ['PRIVACY', 'tavle-personvern'], ['WHAT WE COUNT', 'tavle-telles']]) { await s.ev((name) => T.game.starts.press(name), name); await inside(s, file); await s.ev(() => T.game.starts.press('BACK')); need(await s.ev(() => T.game.starts.list.length > 0 && Object.values(T.game.starts.titles()).length > 5), 'overskriftene mangler'); need((await menu()).page === 'root', `BACK fra ${name}`); }
    await s.ev(() => T.game.starts.press('PLAY AND HELP')); await inside(s, 'tavle-voksen');
    need((await menu()).at === -1, 'et av svarene på gangestykket lyser på forhånd');
    await s.ev(() => { const b = T.game.starts; b.press(String(b.asked.answers.find((n) => n !== b.asked.right))); });
    need((await menu()).page === 'sum' && !(await s.ev(() => localStorage.getItem('chimps.hjelp'))), 'feil svar på tavla ble tatt for et ja');
    await s.ev(() => { const b = T.game.starts; b.press(String(b.asked.right)); });
    await s.run(20, { until: "game.starts?.constructor.name === 'StartMenu' && game.starts.open" }); await s.run(2);
    need(await s.ev(() => localStorage.getItem('chimps.hjelp') === 'ja1' && T.game.starts?.open), 'menyen kom ikke etter svaret');
    await s.ev(() => { T.game.counter.send(true); }); await wait(300);
    need(sum().vr.besok === 1 && !Object.keys(sum().skjerm).length, `briller og skjerm er blandet: ${JSON.stringify(sum())}`);
    need(!s.errors.length, `feil i konsollen i briller: ${s.errors.join(' | ').slice(0, 300)}`);
    await s.close();
  } catch (error) { bad.push(error.message); console.log('KRASJ', error.stack); }
  service.close();
  console.log(bad.length ? `TELLING: ${bad.length} feil` : 'TELLING OK');
  process.exit(bad.length ? 1 : 0);
})();
