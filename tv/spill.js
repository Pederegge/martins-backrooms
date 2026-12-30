// Kortspillet i APEduction TV: skjermene. Reglene er i kort.js, studioet i lager.js, og hva som går an i app.js. Her er bare det man ser og trykker på.
import { COMBOS, SKINS, crowdText, listOf, power, starsOf } from '../verden/tvting.js';
import { app, store } from './app.js';
import { CARDS, READY, RULES, autoDeck, card, deckOf, has, messageOf, wrong } from './kort.js';
import { rank, stars } from './lager.js';
import { I, back, body, costOf, face, kindOf, mon, nameOfCard, pic, priceToGet, saysOf } from './kortet.js';
import { Scene } from './scene.js';
import { album } from './avis.js';
import { at as frameAt, lasts } from './reprise.js';
import { themeOf } from '../verden/klestema.js';

const $ = (q, e = document) => e.querySelector(q); const $$ = (q, e = document) => [...e.querySelectorAll(q)];
const KEEP = 'apeduction.tv.kortspill'; const mine = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } })();
mine.shows ??= 0;
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(mine)); } catch { /* da huskes det ikke */ } };
const own = () => store.now.own; const purse = () => stars(store.now); const look = () => ({ coat: store.now.coat, entrance: store.now.entrance });
const buzz = (n) => { try { navigator.vibrate?.(n); } catch { /* ingen vibrasjon */ } };
const starry = (n) => `<span class="stjerner">${n}${I.stjerne}</span>`;

let chiefs = [], scene = null, late = [], had = new Set(), swapping = false, idle = 0, shown = [], d = null, held = false;
let stage = null, run = null, redeal = false;   // stedet scenen er bygget til, boka den hører til, og om en ny stokk skal deles ut
let link = { page() {}, leave() {}, plan: () => null }; // det tv.js gir oss
const clockNow = () => performance.now() / 1000;

// --- Kampen ---

const waitOf = (k, s) => (mon(k) ? s.x.s === 'slag' && !k.startsWith('b_') ? 'en' : 'neste' : k.startsWith('m_') ? s.x.s === 'slag' ? 'mutant' : 'neste' : k);
// Hvorfor kortet ikke går nå, eller null.
function stops(k) {
  const m = messageOf(k, d); if (typeof m === 'string') return m;
  if (['skall', 'raseri', 'reklame'].includes(k) && d.x.s !== 'slag') return 'Save it for the fight'; if (k.startsWith('m_') && d.x.s === 'slag' && !d.m.length) return 'Nobody to change yet';
  if (k === 'liv' && d.h >= 5) return 'The ape has enough lives'; if (k === 'skall' && d.j.length >= power(own(), 'skall', 'most')) return 'One peel at a time'; if (!d.l && !mon(k) && !k.startsWith('m_')) return 'Not right now';
  const w = d.c[waitOf(k, d)]; if (w > .3) return `Ready in ${Math.ceil(w)}`;
  const p = app.price(k); return p > d.w ? `${p - d.w} more coins` : null;
}
const suits = (want, k) => (want === 'm_' ? k.startsWith('m_') : want === k);
const pairs = (k) => COMBOS.some((c) => !had.has(c.k) && late.some((o) => (suits(c.cards[0], o.k) && suits(c.cards[1], k)) || (suits(c.cards[1], o.k) && suits(c.cards[0], k))));

const hint = (() => { let t; return (words, bad = false, ms = 2600) => { const h = $('#sier'); h.textContent = words; h.className = bad ? 'bad' : ''; clearTimeout(t); if (words) t = setTimeout(() => { h.textContent = ''; }, ms); }; })();

function hand() {
  if (!stage) return;
  const box = $('#haand'); const now = app.hand?.cards ?? [];
  now.forEach((k, i) => { const old = box.children[i]; if (old && shown[i] === k) return; const t = document.createElement('div'); t.innerHTML = k ? face(k, { cls: 'ny', own: own(), attr: `data-i="${i}" style="--n:${i - 2}" aria-label="${nameOfCard(k)}, ${costOf(k, own())} coins. ${saysOf(k)}"` }) : back(`style="--n:${i - 2}"`); if (old) old.replaceWith(t.firstChild); else box.append(t.firstChild); });
  shown = [...now]; dim();
}
function dim() {
  if (!d?.x || !app.hand) return; const tip = idle > 14 ? tipCard() : -1;
  $$('#haand .c').forEach((e, i) => { const k = app.hand.cards[i]; if (!k) return; e.classList.toggle('dyr2', !swapping && Boolean(stops(k))); e.classList.toggle('kombo', pairs(k)); e.classList.toggle('tips', i === tip && !swapping); });
}
// Det kortet vi peker på når ingen har gjort noe på en stund.
function tipCard() { const able = app.hand.cards.map((k, i) => [k, i]).filter(([k]) => k && !stops(k)); const want = d.x.s !== 'slag' ? (d.x.v?.length ? null : (k) => mon(k)) : (d.v ?? 0) > 40 || d.h <= 1 ? (k) => card(k).helps : d.v < -40 ? (k) => mon(k) || k.startsWith('m_') || k === 'raseri' : null; return want ? able.find(([k]) => want(k))?.[1] ?? -1 : -1; }

// Kort som legges på et sted. Skallet havner mellom apen og monsteret, og gavene litt til siden for apen. Er det ikke gulv der, prøver vi rundt.
const PUT = ['skall', 'liv', 'evne'];
function where(k) {
  const plan = link.plan(), [ax, az] = d.p[0] ?? [0, 0]; if (!plan) return { x: ax, z: az };
  const floor = (x, z) => { const i = Math.floor(x / 2) - plan.x0, j = Math.floor(z / 2) - plan.y0; return i >= 0 && j >= 0 && i < plan.w && j < plan.h && plan.f[j * plan.w + i] === '1'; };
  const foe = [...d.m].sort((a, b) => Math.hypot(a[0] - ax, a[1] - az) - Math.hypot(b[0] - ax, b[1] - az))[0]; const to = k === 'skall' && foe ? foe : [(plan.x0 + plan.w / 2) * 2, (plan.y0 + plan.h / 2) * 2];
  const turn = Math.atan2(to[1] - az, to[0] - ax) + (k === 'skall' ? 0 : .7); for (const far of k === 'skall' ? [2, 1.4, 3] : [3.2, 2.2, 4.5]) for (const more of [0, .6, -.6, 1.3, -1.3, 2.2, -2.2, 3.1]) { const x = ax + Math.cos(turn + more) * far, z = az + Math.sin(turn + more) * far; if (floor(x, z)) return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }; }
  return { x: ax, z: az };
}

function play(i, at = {}) {
  if (!app.live || !d?.x) return; const k = i === 'boss' ? app.boss : app.hand.cards[i]; if (!k) return; idle = 0;
  if (swapping) { swapMode(false); if (app.swap(i)) { buzz(10); return; } hint('You can swap again in a moment', true); return; }
  const why = stops(k); if (why) { hint(why, true); shake(i); return; }
  const e = i === 'boss' ? null : $$('#haand .c')[i]; if (app.play(i, PUT.includes(k) ? where(k) : at)) { e?.classList.add('gaar'); buzz(14); }
}
const shake = (i) => { const e = $$('#haand .c')[i]; if (!e?.animate) return; e.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 220); };
const swapMode = (on) => { swapping = on; document.body.classList.toggle('bytter', on); $('#bytt').setAttribute('aria-pressed', on); if (on) hint('Tap the card you want to swap', false, 6000); else if ($('#sier').textContent.startsWith('Tap the card you')) hint(''); dim(); };

// Trykk spiller kortet, dra legger det der du vil, og hold viser det stort.
{ let g = null; const box = $('#haand');
  box.addEventListener('pointerdown', (e) => { const c = e.target.closest('.c[data-i]'); if (!c || !e.isPrimary) return; const i = Number(c.dataset.i); g = { c, i, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; held = false; g.t = setTimeout(() => { if (g && !g.moved) { held = true; g = null; one(app.hand.cards[i], 'spill'); } }, 480); });
  addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) > 9) { g.moved = true; clearTimeout(g.t); g.c.classList.add('dra'); if (app.hand.cards[g.i]?.startsWith('m_') && d.x.s === 'slag') scene.aim(true); } if (g.moved) g.c.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`; });
  const drop = (e) => { if (!g || e.pointerId !== g.id) return; clearTimeout(g.t); const { c, i, moved } = g; g = null; if (!moved) return; held = true; setTimeout(() => { held = false; }, 60); scene?.aim(false); c.classList.remove('dra'); c.style.transform = ''; if (e.type === 'pointerup' && e.clientY < box.getBoundingClientRect().top + 6) { const k = app.hand?.cards[i]; play(i, k?.startsWith('m_') && d.x.s === 'slag' ? { i: scene.at(e.clientX, e.clientY) } : {}); } };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  box.addEventListener('click', (e) => { const c = e.target.closest('.c[data-i]'); if (!c || held) return; play(Number(c.dataset.i)); });
  box.addEventListener('contextmenu', (e) => e.preventDefault()); }

function gate() {
  const calm = d.x.s !== 'slag' && !(d.x.s === 'premie' && performance.now() - since < 2600); $('#scenen').classList.toggle('valg', calm); if (!calm) { gate.key = ''; return; }
  const pause = d.x.s === 'pause'; $('#aapne').hidden = !pause;
  const v = d.x.v ?? []; $('#pt').textContent = d.x.b ? `Wave ${d.e + 1}: BOSS` : `Wave ${d.e + 1}`; $('#ps').textContent = d.z ? 'Paused' : pause ? `opens in ${d.x.w}` : d.x.s === 'sverd' ? 'when they pick up the sword' : 'when they pick a prize';
  const boss = app.boss, key = [v, d.x.m, d.x.y, d.x.b, boss, d.e].join('|'); if (key !== gate.key) {
    const old = (gate.key ?? '').split('|')[0].split(',').filter(Boolean); gate.key = key;
    $('#plasser').innerHTML = [0, 1, 2].map((i) => (v[i] ? `<div class="plass">${face(`a_${v[i]}`, { tag: 'span', cls: old.includes(v[i]) ? '' : 'ny' })}${d.x.m ? `<span class="merke ${d.x.m}">${nameOfCard(`m_${d.x.m}`)}</span>` : ''}</div>` : '<div class="plass tom">?</div>')).join('') + (d.x.b ? `<div class="plass sjef">${d.x.y ? face(`b_${d.x.y}`, { tag: 'span', cls: 'ny' }) : boss ? face(boss, { cls: 'tips', attr: 'data-boss' }) : `<span class="ukjent">${I.kort}</span>`}<span class="merke">${d.x.y ? 'Ready' : boss ? 'Tap me' : 'House boss'}</span></div>` : '');
    $('#po').textContent = v.length >= 3 ? 'The gate is full!' : v.length ? 'Add one more, or open the gate' : 'Tap a monster card to put it behind the gate';
  }
}

let since = 0;
// Alt om hvordan det står, fire ganger i sekundet.
function view(now) {
  const was = d; d = now;
  if (!now.x) { if (stage) { stage = null; scene = null; swapMode(false); } if (!now.g && !ending && (!open() || (open() === 'start' && front.key !== frontKey()))) front(); naa(); return; }
  if (!stage) { setting(); if (open() === 'start') page(null); }
  if (was?.x?.s !== d.x.s) since = performance.now();
  if (redeal && d.x.s !== 'slag') { redeal = false; app.hand = null; }
  if (d.x.c && d.x.c !== chiefs.at(-1)) chiefs.push(d.x.c); idle++; scene.show(d); gate(); dim(); naa();
  if (d.f) $('#seere').textContent = crowdText(d.f[0]); if (d.y) { const [, words, n] = d.y; $('#hvorfor').className = `hvorfor ${n < 0 ? 'ned' : ''}`; $('#hvorfor').innerHTML = ''; if (n) $('#hvorfor').append(Object.assign(document.createElement('b'), { textContent: `${n > 0 ? '+' : '−'}${crowdText(Math.abs(n))} ` })); $('#hvorfor').append(words); }
  $('#bolge').textContent = d.e ? `Wave ${d.e}` : 'Get ready'; const j = $('#jevn'); j.classList.toggle('fair', d.x.s === 'slag' && Math.abs(d.v ?? 0) < 45); $('i', j).style.left = `${50 + (d.v ?? 0) * .46}%`;
  $('#kraft').style.transform = `scaleX(${d.w / 100})`; $('#mynter').textContent = d.w; const b = $('#bytt'), rest = app.hand?.rest ?? 0; b.classList.toggle('venter', rest > 0); $('i', b).style.transform = `scaleX(${1 - rest / RULES.swaps})`;
  if (was?.x && d.x.s === 'premie' && was.x.s === 'slag') { scene.shout(was.x.c ? 'Boss down!' : `Wave ${d.e} done`, 'The ape picks a prize'); buzz(30); }
  if (was?.x && d.x.s === 'slag' && was.x.s !== 'slag') { scene.shout(d.x.c ? 'Here comes the boss!' : 'The gate is open!'); if (!mine.shows && d.e === 1) setTimeout(() => hint('Lay mutations on monsters. Help the ape if it gets too hard.', false, 6000), 2500); }
}

app.on('er', view); app.on('kort', () => { idle = 0; hand(); });
app.on('spilt', ({ k, ok, why }) => { if (!scene) return; $$('#haand .gaar').forEach((e) => e.classList.remove('gaar')); if (!ok) { hint(why, true); return; } late = [...late.filter((o) => clockNow() - o.t < 20), { k, t: clockNow() }]; const says = { liv: 'The extra life is next to the ape', evne: 'The power card is next to the ape', skall: 'Banana peel is out', raseri: 'Now they are angry!', jubel: 'Listen to that crowd!' }[k]; if (says) hint(says); else if (k.startsWith('m_') && d.x.s === 'slag') hint(`${nameOfCard(k)}! Look at it now`); else if (mon(k) && d.x.s === 'slag') hint(`${nameOfCard(k)} is coming in`); });
app.on('kombo', ({ k, fresh }) => { had.add(k); scene?.shout('Combo!', `${COMBOS.find((c) => c.k === k).name}${fresh ? '. New one: +1 star' : ''}`); buzz([20, 40, 20]); });
app.on('bok', (b) => { if (b.r !== run) { run = b.r; late = []; had = new Set(); chiefs = []; } const list = listOf(b); $('#fem').innerHTML = list.map((s) => `<i class="${s.much(b) >= 1 ? 'on' : ''}">${I.stjerne}</i>`).join(''); $('#side').innerHTML = `<h2>Tonight's stars</h2>${goals(b)}<h2>Combos</h2><ul class="komboer">${comboRows(true)}</ul>`; });
app.on('slutt', (s) => { mine.shows++; keep(); if (!s.real) return; ending = true; clearTimeout(ending.t); setTimeout(() => { ending = false; if (document.body.dataset.page === 'vent') return; after(s); }, leaving ? 0 : 1500); });
app.on('minne', () => { if (open() === 'start') front(); });
// Gjetningene: litt budsjett for å ha rett.
app.on('gjett', ({ what, words, answers, right }) => { const box = $('#gjett'); if (what === 'spor') { box.innerHTML = `<p>${words}</p><button type="button" data-ja>${answers[0]}</button><button type="button" data-nei>${answers[1]}</button>`; box.hidden = false; } else if (what === 'svart') { box.innerHTML = '<p>Let us see...</p>'; setTimeout(() => { box.hidden = true; }, 1500); } else { box.hidden = true; if (what === 'fasit' && scene) hint(right ? 'You guessed right! More coins' : 'Wrong guess this time'); } });
let ending = false, leaving = false;
const goals = (b) => `<ul class="maal">${listOf(b).map((s) => `<li class="${s.much(b) >= 1 ? 'on' : ''}">${I.stjerne}<span>${s.words}</span><b>${s.says(b)}</b></li>`).join('')}</ul>`;

// Scenen bygges når apen kommer inn i arenaen.
function setting() {
  stage = 'arena'; $('#scenen .bakgrunn')?.remove(); $$('#scenen .dyr, #scenen .skall, #scenen .rop').forEach((e) => e.remove()); late = []; shown = []; idle = 0; gate.key = ''; $('#haand').textContent = ''; $('#gjett').hidden = true; swapMode(false); hint('');
  $('#fem').innerHTML = `<i>${I.stjerne}</i>`.repeat(5); $('#side').innerHTML = `<h2>Combos</h2><ul class="komboer">${comboRows(true)}</ul>`;
  scene = new Scene($('#scenen'), look()); hand();
}
const open = () => $('.ark.paa')?.id ?? null;
// Apen er i kamp mens du ser på noe annet.
const naa = () => { $('#naa').hidden = !(d?.x?.s === 'slag' && ['kortene', 'replay', 'aviser', 'slutt'].includes(open())) || ending; };
const home = () => { if (!app.live) { page(null); link.page('kode'); } else if (d?.x) page(null); else front(); };

// --- Etter sendingen: reprise, aviser og stjerner ---

function after(s) {
  link.page('spill'); const clips = s.clips.filter((c) => c.frames.some((f) => f.d.x));
  if (!clips.length) { press(s); return; }
  const box = $('#replay'); box.innerHTML = `<header><h2>The best moments</h2><span class="nr"></span></header><div class="scenen"><span class="rep">Replay</span></div><footer><p><b></b></p><button type="button" class="quiet">Skip</button></footer>`; page('replay');
  const show = new Scene($('.scenen', box), look()); show.speed = .6; let c = 0, i = 0, stop = false; const done = () => { if (stop) return; stop = true; clearInterval(timer); press(s); };
  const start = () => { show.clear(); $('.nr', box).textContent = `${c + 1} of ${clips.length}`; const q = clips[c]; $('footer p', box).innerHTML = `<b></b><br>+${crowdText(q.gain)} viewers`; $('footer b', box).textContent = q.words; };
  let told = false; start(); const timer = setInterval(() => { const q = clips[c], now = i * .12; if (now < lasts(q)) { const f = frameAt(q, now); if (f.x) show.show(f); if (f.now && !told) { told = true; show.shout(q.words, `+${crowdText(q.gain)}`); } i++; } else if (now > lasts(q) + 1.4) { i = 0; told = false; if (++c >= clips.length) done(); else start(); } else i++; }, 120);
  $('footer button', box).onclick = done;
}
function press(s) {
  const box = $('#aviser'); const n = starsOf(s.book);
  box.innerHTML = `<header><h2>Tomorrow's papers</h2></header><div class="rull bunke">${s.pages.map((p, i) => `<article class="avis a${i}"><h3>${p.paper}</h3><p class="under"><span>${['All the news that peels', 'Printed on real leaves', 'Hard on the outside'][i % 3]}</span><span>1 coconut</span></p><h4>${p.head}</h4>${p.face ? `<figure><img class="bg" src="bilder/arena.webp" alt=""><img class="mo" src="bilder/h-${body(p.kind === 'boss' ? chiefs.at(-1) ?? p.face : p.face)}.webp" alt=""><img class="ap" src="bilder/side-ape.webp" alt=""></figure>` : ''}<p class="tekst">${p.sub}</p><p class="dom" aria-label="${n} of 5 bananas">${Array.from({ length: 5 }, (_, j) => `<i class="${j < n ? 'on' : ''}"></i>`).join('')}</p><ul>${p.small.slice(1).map((q) => `<li>${q}</li>`).join('')}</ul></article>`).join('')}</div><footer><button type="button" class="key">Next</button></footer>`;
  page('aviser'); $('footer .key', box).onclick = () => result(s);
}
function result(s) {
  const money = purse(); const locked = CARDS.filter((c) => (c.places.includes('arena') || c.kind === 'bosses') && !own()[c.k] && priceToGet(c.k)).sort((a, b) => priceToGet(a.k) - priceToGet(b.k)); const can = locked.filter((c) => priceToGet(c.k) <= money); const from = can.length >= 3 ? can : locked; const turn = (l, n) => l[(mine.shows + n) % Math.max(1, l.length)]; const three = [...new Set([turn(from.filter((c) => c.k.startsWith('a_')), 0), turn(from.filter((c) => !mon(c.k)), 0), turn(from.filter((c) => c.kind === 'bosses' && priceToGet(c.k) < 12), 0), ...from].filter(Boolean).map((c) => c.k))].slice(0, 3);
  const box = $('#slutt'); box.innerHTML = `<div class="rull"><div class="board"><h1>${s.got ? `${s.got} ${s.got === 1 ? 'star' : 'stars'} tonight` : 'Off the air'}</h1>${goals(s.book)}${s.awards.length ? `<p><b>New prize:</b> ${s.awards.map((w) => w.name).join(', ')}</p>` : ''}<p class="kasselinje">You have ${starry(money)}</p>${three.length ? `<h2>${can.length ? 'Pick a new card' : 'Coming up'}</h2><div class="tre">${three.map((k) => face(k, { get: true, cls: priceToGet(k) > money ? 'vent' : '' })).join('')}</div>` : ''}<button type="button" class="key" data-igjen>${app.live ? 'One more show' : 'Done'}</button><button type="button" class="quiet" data-hjem>My cards</button></div></div>`;
  page('slutt'); result.last = s; box.onclick = (e) => { const c = e.target.closest('.c'); if (c) one(c.dataset.k, 'slutt'); else if (e.target.closest('[data-igjen]')) home(); else if (e.target.closest('[data-hjem]')) deckPage('stokk'); };
}

// --- Forsiden og kortene mine ---

const page = (id) => { if (id) link.page('spill'); $$('.ark').forEach((e) => e.classList.toggle('paa', e.id === id)); if (id) $(`#${id} .rull`)?.scrollTo(0, 0); $('#spill').inert = Boolean(id); naa(); };
const same = (a, b) => [...a].sort().join() === [...b].sort().join();
const readyDeck = (r) => autoDeck('arena', own(), r.mix); const deck = () => deckOf(store.now, 'arena');
const SAYS = { jevn: 'Monsters and help in balance. Start here.', fest: 'As many monsters as we could fit.', snill: 'Plenty of help for the ape.' };
const stand = { deck: null, tab: 'stokk', kind: 'all' };
const looks = (list, k) => { const u = [...new Set(list)], m = u.filter(mon), h = u.filter((q) => card(q).helps), x = u.filter((q) => q.startsWith('m_')); return (k === 'fest' ? [m[0], m[1], m[2]] : k === 'snill' ? [h[0], h[1], m[0]] : [m[0], x[0], h[0]]).filter(Boolean); };
const fan = (list, q) => `<span class="vifte">${looks(list, q).map((k, i) => face(k, { tag: 'span', attr: `style="--n:${i}"` })).join('')}</span>`;
const frontKey = () => `${Boolean(d?.g)}`;
function front() { front.key = frontKey();
  const now = deck(), r = rank(store.now); const list = READY.arena.map((q) => ({ ...q, deck: readyDeck(q) })); const own2 = store.now.decks.arena && !list.some((q) => same(q.deck, now)) ? [{ k: 'egen', name: 'My own deck', deck: now }] : []; const on = [...own2, ...list].find((q) => same(q.deck, now))?.k ?? 'jevn';
  const box = $('#start'); box.innerHTML = `<div class="rull"><div class="scene"><img class="logo" src="../verden/bilder/side-logo.webp" alt="APEduction"><div class="cast"><img src="../verden/bilder/side-ace.webp" alt=""><img src="../verden/bilder/side-kiki.webp" alt=""><img src="../verden/bilder/side-pip.webp" alt=""></div></div><div class="board"><h1>You are on air</h1><p class="venter"><i></i><span>${d?.g ? 'They are in another game right now.' : 'Waiting for the player.'} Ask them to walk into <b>Battle arena</b> and pick <b>Gladiator</b>.</span></p><p>Pick your cards while you wait. Tonight's theme: <b>${themeOf().name}</b></p><div class="stokker">${[...own2, ...list].map((q) => `<button type="button" data-stokk="${q.k}" aria-pressed="${q.k === on}">${fan(q.deck, q.k)}<span><b>${q.name}</b><small>${SAYS[q.k] ?? 'The one you built.'}</small></span></button>`).join('')}</div><div class="to"><button type="button" class="quiet" data-kort>My cards</button><button type="button" class="quiet" data-skinn>Looks</button></div><button type="button" class="quiet av" data-gaa>Leave the studio</button><p class="rang">${r.name}. You have ${starry(purse())}</p></div></div>`;
  page('start'); box.onclick = (e) => { const s = e.target.closest('[data-stokk]'); if (s) { const q = [...own2, ...list].find((o) => o.k === s.dataset.stokk); store.build('arena', q.deck); const y = $('.rull', box).scrollTop; if (q.k !== 'egen' && own2.length) mine.saved = own2[0].deck; front(); $('.rull', box).scrollTop = y; } else if (e.target.closest('[data-gaa]')) link.leave(); else if (e.target.closest('[data-kort]')) deckPage('stokk'); else if (e.target.closest('[data-skinn]')) deckPage('skinn'); };
}
const TABS = [['stokk', 'My deck'], ['kombo', 'Combos'], ['skinn', 'Looks'], ['avis', 'Papers']]; const KINDS = [['all', 'All'], ['enemy', 'Enemies'], ['mut', 'Mutations'], ['help', 'Help'], ['show', 'Show'], ['boss', 'Bosses']];
const comboRows = (few) => { const list = COMBOS.filter((c) => c.cards.every((k) => k === 'm_' || card(k)?.places.includes('arena'))); const known = (c) => store.now.combos.includes(c.k); return [...list].sort((a, b) => known(b) - known(a)).slice(0, few ? 5 : 99).map((c) => { const [a, b] = c.cards.map((k) => (k === 'm_' ? 'm_rask' : k)), k = known(c); return `<li class="${k ? '' : 'ukjent'}"><img src="${pic(a)}" alt="">${k ? `<img src="${pic(b)}" alt="">` : '<i class="bakside"></i>'}<span><b>${k ? c.name : '? ? ?'}</b>${c.cards.map((q, i) => (i && !k ? 'a secret card' : q === 'm_' ? 'any mutation' : nameOfCard(q))).join(' + ')}</span>${k ? '' : starry('+1 ')}</li>`; }).join(''); };
function deckPage(tab = stand.tab, y = 0) {
  if (!stand.deck) stand.deck = [...deck()]; stand.tab = tab; const list = stand.deck, bad = wrong('arena', list, own()), box = $('#kortene'); let body = '';
  if (tab === 'stokk') {
    const helps = list.filter((k) => card(k).helps).length, foes = list.filter((k) => k.startsWith('a_')).length; const at = (k) => list.filter((q) => q === k).length; const all = CARDS.filter((c) => (c.places.includes('arena') || c.kind === 'bosses') && (stand.kind === 'all' || kindOf(c.k) === stand.kind || (stand.kind === 'help' && c.helps))); const has1 = (k) => (k.startsWith('b_') ? own()[k] > 0 : has('arena', k, own())); all.sort((a, b) => has1(b.k) - has1(a.k));
    body = `<div class="stokk">${[...list].sort((a, b) => CARDS.findIndex((c) => c.k === b) - CARDS.findIndex((c) => c.k === a)).map((k) => face(k, { attr: 'data-ut' })).join('')}${'<span class="hull">+</span>'.repeat(Math.max(0, RULES.deck - list.length))}<div class="krav"><span class="${list.length === RULES.deck ? 'ja' : 'nei'}">${list.length} of ${RULES.deck}</span><span class="${foes >= RULES.trouble ? 'ja' : 'nei'}">${foes} enemies</span><span class="${helps >= RULES.helps ? 'ja' : 'nei'}">${helps} that help</span></div></div>
      <div class="faner">${KINDS.map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === stand.kind}">${n}</button>`).join('')}</div><div class="samling">${all.map(({ k }) => (has1(k) ? face(k, { cls: at(k) >= RULES.copies || (k.startsWith('b_') && app.boss === k) ? 'full' : '', attr: 'data-inn', more: at(k) ? `<span class="ant">${at(k)} in</span>` : k === store.now.boss ? '<span class="ant">Next boss</span>' : '' }) : face(k, { get: true, attr: 'data-se' }))).join('')}</div>`;
  } else if (tab === 'kombo') body = `<p class="om">Play two cards that belong together within 20 seconds. The viewers love it, and the first time you find one you get a star. In the hand, a link shows you a card that fits.</p><ul class="komboer">${comboRows(false)}</ul>`;
  else if (tab === 'avis') { const all = album(); body = all.length ? `<ul class="utklipp">${all.map((p) => `<li><small>${p.paper}, ${p.day}</small><b>${p.head}</b><span>${p.sub}</span></li>`).join('')}</ul>` : '<p class="om">Every show ends up in the papers. The front pages are kept here.</p>'; body += '<p class="om">Your cards, stars and papers are kept on this phone only.</p><button type="button" class="quiet" data-slett>Delete this studio</button>'; }
  else { const row = (l) => { const on = store.now[l.slot] === l.k, had = store.now.skins.includes(l.k); return `<button type="button" data-skin="${l.k}" aria-pressed="${on}"><span class="prove"><img src="bilder/arena.webp" class="bg" alt=""><img class="mo ${l.slot === 'coat' ? `pels-${l.k}` : ''}" src="bilder/h-${l.slot === 'coat' ? 'vanlig' : 'stor'}.webp" alt="">${l.slot === 'entrance' ? `<span class="drys ${l.k}">${'<i></i>'.repeat(14)}</span>` : ''}</span><b>${l.name}</b><em>${on ? 'On. Tap to take off' : had ? 'Put on' : starry(l.price)}</em></button>`; };
    body = `<p class="om">Dress up the monsters. It is only for fun and never makes them stronger.</p><h2>Colours</h2><div class="skinn">${SKINS.filter((l) => l.slot === 'coat').map(row).join('')}</div><h2>Entrances</h2><div class="skinn">${SKINS.filter((l) => l.slot === 'entrance').map(row).join('')}</div>`; }
  box.innerHTML = `<header><h2>My cards</h2>${starry(purse())}<button type="button" class="quiet" data-lukk>Close</button></header><div class="rull"><div class="faner smaa">${TABS.map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div>${body}</div>${tab === 'stokk' ? `<footer><p>${bad ?? 'Your deck is ready. Tap a card to take it out or put it in, hold to read it.'}</p>${bad ? '<button type="button" class="key" data-fyll>Fill it for me</button>' : '<button type="button" class="key" data-start>Use this deck</button>'}</footer>` : ''}`;
  if (!$('#kortene').classList.contains('paa')) page('kortene'); $('.rull', box).scrollTop = y;
}
{ const box = $('#kortene'); let t = null, long = false; box.addEventListener('pointerdown', (e) => { const c = e.target.closest('.c[data-k]'); long = false; clearTimeout(t); if (c) t = setTimeout(() => { long = true; one(c.dataset.k, 'kortene'); }, 480); }); for (const n of ['pointerup', 'pointercancel', 'pointermove']) box.addEventListener(n, (e) => { if (n !== 'pointermove' || Math.abs(e.movementY) > 3) clearTimeout(t); }); box.addEventListener('contextmenu', (e) => e.preventDefault());
  box.addEventListener('click', (e) => {
    if (long) { long = false; return; } const y = $('.rull', box).scrollTop, q = (s) => e.target.closest(s); const c = q('.c[data-k]'); const save = () => { if (!wrong('arena', stand.deck, own())) store.build('arena', stand.deck); deckPage('stokk', y); };
    if (q('[data-slett]')) { const b2 = q('[data-slett]'); if (b2.dataset.slett !== 'ja') { b2.dataset.slett = 'ja'; b2.textContent = 'Tap again to delete everything'; } else { app.forget(); mine.shows = 0; try { localStorage.removeItem(KEEP); } catch { /* da var det ingenting der */ } stand.deck = null; deckPage('avis'); } return; }
    if (q('[data-tab]')) deckPage(q('[data-tab]').dataset.tab); else if (q('[data-kind]')) { stand.kind = q('[data-kind]').dataset.kind; deckPage('stokk', y); } else if (q('[data-lukk]')) { stand.deck = null; home(); }
    else if (q('[data-start]')) { store.build('arena', stand.deck); stand.deck = null; redeal = true; const s = d?.x?.s; home(); if (s === 'slag') hint('Your new deck is ready after this wave', false, 4000); } else if (q('[data-fyll]')) { fill(); save(); }
    else if (q('[data-skin]')) wear(q('[data-skin]').dataset.skin, y);
    else if (c?.hasAttribute('data-ut')) { stand.deck.splice(stand.deck.indexOf(c.dataset.k), 1); save(); }
    else if (c?.hasAttribute('data-inn')) { const k = c.dataset.k; if (k.startsWith('b_')) { store.lead(k); deckPage('stokk', y); } else if (stand.deck.length >= RULES.deck) say('Take a card out first'); else if (stand.deck.filter((o) => o === k).length >= RULES.copies) say(`Only ${RULES.copies} of the same card`); else { stand.deck.push(k); save(); } }
    else if (c?.hasAttribute('data-se')) one(c.dataset.k, 'kortene');
  }); }
const say = (words) => { const p = $('#kortene footer p'); if (p) { p.textContent = words; p.animate?.([{ color: '#ffd06a' }, { color: '#fff2d4' }], 900); } };
// Fyller opp med det som mangler, og lar det du har valgt, ligge.
function fill() { const l = stand.deck; while (l.length > RULES.deck) l.pop(); const add = (f) => { for (let n = 1; n <= RULES.copies; n++) for (const k of autoDeck('arena', own())) if (f(k) && l.length < RULES.deck && l.filter((o) => o === k).length < n) { l.push(k); return true; } return false; }; const helps = (k) => card(k).helps, foe = (k) => k.startsWith('a_'); const short = (f, n) => n - l.filter(f).length; while (RULES.deck - l.length < Math.max(0, short(helps, 3)) + Math.max(0, short(foe, 3))) l.splice(l.findIndex((k) => !helps(k) && !foe(k)) >= 0 ? l.findIndex((k) => !helps(k) && !foe(k)) : l.findIndex((k) => (short(helps, 3) > 0 ? foe(k) : helps(k))), 1); while (short(helps, 3) > 0 && add(helps)); while (short(foe, 3) > 0 && add(foe)); while (l.length < RULES.deck && add(() => true)); }
function wear(k, y) { if (store.paint(k)) { buzz(12); deckPage('skinn', y); return; } const l = SKINS.find((q) => q.k === k); $(`[data-skin=${k}] em`).textContent = `${l.price - purse()} more to go`; }

// Ett kort, stort, med alt det kan.
function one(k, from) {
  if (!k) return; const has1 = k.startsWith('b_') ? own()[k] > 0 : has('arena', k, own()), p = priceToGet(k), box = $('#ett'); const fits = COMBOS.filter((c) => store.now.combos.includes(c.k) && c.cards.some((q) => suits(q, k))).map((c) => c.name);
  box.innerHTML = `<div class="midt">${face(k, { tag: 'span', own: own() })}<p>${saysOf(k)}${fits.length ? ` Combo: ${fits.join(', ')}.` : ''}</p><div class="kn">${has1 || from === 'spill' ? '' : p <= purse() ? `<button type="button" class="key" data-kjop>Get it for ${p} stars</button>` : `<p>${p - purse()} more ${p - purse() === 1 ? 'star' : 'stars'} to go. You get stars for good shows.</p>`}<button type="button" class="quiet" data-av>${has1 || from === 'spill' ? 'Close' : 'Not now'}</button></div></div>`;
  $$('.ark').forEach((e) => { if (e.id !== from) e.classList.remove('paa'); }); box.classList.add('paa'); $('#spill').inert = true;
  box.onclick = (e) => { if (e.target.closest('[data-kjop]')) { if (store.buy(k)) { if (k.startsWith('b_')) store.lead(k); if (stand.deck === null) stand.deck = [...deck()]; box.classList.remove('paa'); buzz([20, 40, 20]); if (from === 'slutt') { result(result.last); } else deckPage('stokk', $('#kortene .rull')?.scrollTop ?? 0); } return; } if (e.target.closest('[data-av]') || !e.target.closest('.midt > *')) { box.classList.remove('paa'); if (from === 'spill') { page(null); } } };
}
function menu() { const box = $('#ett'); box.innerHTML = `<div class="midt"><h2>The show goes on</h2><div class="kn"><button type="button" class="key" data-av>Back to the fight</button><button type="button" class="quiet" data-kort>My cards</button><button type="button" class="quiet" data-slutt>Leave the studio</button></div></div>`; box.classList.add('paa'); $('#spill').inert = true; box.onclick = (e) => { if (e.target.closest('[data-slutt]')) { box.classList.remove('paa'); page(null); link.leave(); } else if (e.target.closest('[data-kort]')) deckPage('stokk'); else if (e.target.closest('[data-av]')) page(null); }; }

$('#bytt').innerHTML = `${I.bytt}Swap<i></i>`; $('#meny').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
$('#bytt').onclick = () => { idle = 0; if (!swapping && app.hand?.rest > 0) { hint(`Ready in ${Math.ceil(app.hand.rest)}`, true); return; } swapMode(!swapping); }; $('#meny').onclick = menu; $('#aapne').onclick = () => { app.openGate(); buzz(20); };

$('#naa').onclick = () => { stand.deck = null; page(null); }; $('#gjett').onclick = (e) => { if (e.target.closest('[data-ja]')) app.calls?.answer(true); else if (e.target.closest('[data-nei]')) app.calls?.answer(false); };
// Et bilde som mangler, skal ikke stå som et tomt felt.
document.addEventListener('error', ({ target: e }) => { if (e.tagName === 'IMG' && /bilder\/[hm]-/.test(e.src) && !e.dataset.bytt) { e.dataset.bytt = 1; e.src = e.src.includes('/h-') ? 'bilder/h-stor.webp' : 'bilder/m-stor.webp'; } }, true);

export const spill = {
  link(what) { link = what; },
  // Sluppet inn, og ingen bane ennå.
  begin() { d = null; stage = null; scene = null; run = null; ending = leaving = false; front(); },
  // Siden før koden: kortene kan bygges uten at noen spiller.
  cards() { d = null; deckPage('stokk'); },
  get busy() { return ending || Boolean(open() && open() !== 'start'); },
  rest() { page(null, true); },
  shut() { leaving = true; stage = null; scene = null; d = null; page(null); },
  get scene() { return scene; }, after, front,
};

